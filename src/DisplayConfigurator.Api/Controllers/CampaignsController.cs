using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using DisplayConfigurator.Api.ExceptionHandling;
using DisplayConfigurator.Api.Security;
using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Application.Engine;
using DisplayConfigurator.Application.Interfaces;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Api.Controllers;

[ApiController]
[Route("api/campaigns")]
[Authorize]
public class CampaignsController : ControllerBase
{
    private readonly ICampaignRepository _campaigns;
    private readonly ICampaignCalculationService _calculator;
    private readonly ICampaignProductLookup _products;
    private readonly IConfigurationService _configurations;

    public CampaignsController(
        ICampaignRepository campaigns,
        ICampaignCalculationService calculator,
        ICampaignProductLookup products,
        IConfigurationService configurations)
    {
        _campaigns = campaigns;
        _calculator = calculator;
        _products = products;
        _configurations = configurations;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<Campaign>>> List(
        [FromQuery] bool includeArchived = false,
        [FromQuery] bool activeOnly = false)
    {
        var admin = IsAdmin();
        var items = await _campaigns.ListAsync(
            includeArchived: admin && includeArchived,
            activeOnly: !admin || activeOnly);
        if (!admin)
        {
            var now = DateTime.UtcNow;
            items = items
                .Where(c => CampaignCalculator.IsLive(c, now))
                .Select(CampaignPrivacy.ForDealer)
                .ToList();
        }

        return Ok(items);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Campaign>> GetById(int id)
    {
        var campaign = await _campaigns.GetByIdAsync(id);
        if (campaign is null) return NotFound(new { message = "Kampanya bulunamadı." });
        if (!IsAdmin() && !CampaignCalculator.IsLive(campaign, DateTime.UtcNow))
            return NotFound(new { message = "Kampanya bulunamadı." });
        return Ok(IsAdmin() ? campaign : CampaignPrivacy.ForDealer(campaign));
    }

    [AdminOnly]
    [EnableRateLimiting("write")]
    [HttpPost]
    [ProducesResponseType(typeof(Campaign), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Create([FromBody] CampaignInputDto input)
    {
        if (!ModelState.IsValid)
            return ValidationProblemFactory.Create(ControllerContext);

        var error = await ValidateInputAsync(input);
        if (error is not null) return BadRequest(new { message = error });

        var created = await _campaigns.CreateAsync(Map(input));
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [AdminOnly]
    [EnableRateLimiting("write")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] CampaignInputDto input)
    {
        if (!ModelState.IsValid)
            return ValidationProblemFactory.Create(ControllerContext);

        var existing = await _campaigns.GetByIdAsync(id);
        if (existing is null) return NotFound(new { message = "Kampanya bulunamadı." });
        if (existing.IsArchived)
            return BadRequest(new { message = "Arşivlenmiş kampanya düzenlenemez." });

        var error = await ValidateInputAsync(input);
        if (error is not null) return BadRequest(new { message = error });

        var expectedVersion = input.Version ?? existing.Version;
        var mapped = Map(input);
        mapped.Id = id;
        var updated = await _campaigns.UpdateAsync(mapped, expectedVersion);
        if (updated is null)
            return Conflict(new { message = "Kampanya başka bir işlem tarafından güncellendi. Sayfayı yenileyip tekrar deneyin." });
        return Ok(updated);
    }

    [AdminOnly]
    [EnableRateLimiting("write")]
    [HttpPut("{id:int}/active")]
    public async Task<IActionResult> SetActive(int id, [FromBody] CampaignVersionDto input)
    {
        var existing = await _campaigns.GetByIdAsync(id);
        if (existing is null) return NotFound(new { message = "Kampanya bulunamadı." });
        if (existing.IsArchived)
            return BadRequest(new { message = "Arşivlenmiş kampanya aktifleştirilemez." });

        var ok = await _campaigns.SetActiveAsync(id, input.IsActive, input.Version);
        if (!ok)
            return Conflict(new { message = "Kampanya başka bir işlem tarafından güncellendi. Sayfayı yenileyip tekrar deneyin." });
        return Ok(await _campaigns.GetByIdAsync(id));
    }

    [AdminOnly]
    [EnableRateLimiting("write")]
    [HttpPost("{id:int}/archive")]
    public async Task<IActionResult> Archive(int id, [FromBody] CampaignVersionDto input)
    {
        var existing = await _campaigns.GetByIdAsync(id);
        if (existing is null) return NotFound(new { message = "Kampanya bulunamadı." });
        if (existing.IsArchived)
            return Ok(existing);

        var ok = await _campaigns.ArchiveAsync(id, input.Version);
        if (!ok)
            return Conflict(new { message = "Kampanya başka bir işlem tarafından güncellendi. Sayfayı yenileyip tekrar deneyin." });
        return Ok(await _campaigns.GetByIdAsync(id));
    }

    /// <summary>
    /// Yönetim simülasyonu: konfigürasyon önizlemesi + tüm kampanyalar.
    /// Teklif, müşteri, PDF ve kullanım kotası yazılmaz.
    /// </summary>
    [AdminOnly]
    [EnableRateLimiting("write")]
    [HttpPost("simulate")]
    public async Task<IActionResult> Simulate([FromBody] CampaignSimulateRequestDto input)
    {
        if (!ModelState.IsValid)
            return ValidationProblemFactory.Create(ControllerContext);
        var miniPcError = CampaignCalculator.MiniPcSelectionError(input.HasMiniPc, input.MiniPcId);
        if (miniPcError is not null)
            return BadRequest(new { message = miniPcError });
        try
        {
            var preview = await _configurations.PreviewAsync(new CreateConfigurationDto
            {
                ProjectName = "Kampanya simülasyonu",
                CabinId = input.CabinId,
                Cols = input.Cols,
                Rows = input.Rows,
                HasMiniPc = input.HasMiniPc,
                MiniPcId = input.MiniPcId,
            });
            return Ok(await _calculator.SimulateAllAsync(preview, input.RewardOptionId));
        }
        catch (HardwareMatchException ex)
        {
            return BadRequest(new { message = ex.Message, code = "HARDWARE_MISMATCH" });
        }
        catch (CampaignException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [EnableRateLimiting("write")]
    [HttpPost("evaluate")]
    [HttpPost("quote-preview")]
    public async Task<IActionResult> Evaluate([FromBody] CampaignEvaluateRequestDto input)
    {
        if (!ModelState.IsValid)
            return ValidationProblemFactory.Create(ControllerContext);
        try
        {
            var result = await _calculator.PreviewForQuoteAsync(input);
            return Ok(IsAdmin() ? result : CampaignPrivacy.ForDealer(result));
        }
        catch (CampaignException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [EnableRateLimiting("write")]
    [HttpPost("validate")]
    public async Task<IActionResult> Validate([FromBody] CampaignEvaluateRequestDto input)
    {
        if (!ModelState.IsValid)
            return ValidationProblemFactory.Create(ControllerContext);
        try
        {
            var result = await _calculator.EvaluateAsync(input, requireReward: true);
            if (!result.Qualified)
                return BadRequest(new { message = "Kampanya bu teklif tutarına uygulanamıyor." });
            return Ok(IsAdmin() ? result : CampaignPrivacy.ForDealer(result));
        }
        catch (CampaignException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    private bool IsAdmin()
    {
        if (User.Identity?.IsAuthenticated != true) return false;
        var role = User.FindFirstValue(ClaimTypes.Role) ?? User.FindFirstValue("role");
        return string.Equals(role, "Admin", StringComparison.OrdinalIgnoreCase);
    }

    private async Task<string?> ValidateInputAsync(CampaignInputDto input)
    {
        try
        {
            CampaignCalculator.NormalizeCurrency(input.Currency);
        }
        catch (CampaignException ex)
        {
            return ex.Message;
        }

        if (input.StartsAt is { } start && input.EndsAt is { } end && end < start)
            return "Bitiş tarihi başlangıçtan önce olamaz.";
        if (input.TotalUsageLimit is <= 0)
            return "Toplam kullanım limiti pozitif olmalıdır.";
        if (input.PerCustomerUsageLimit is <= 0)
            return "Müşteri başına kullanım limiti pozitif olmalıdır.";
        if (input.Tiers.Count == 0)
            return "En az bir kademe tanımlayın.";

        foreach (var tier in input.Tiers)
        {
            if (string.IsNullOrWhiteSpace(tier.Name))
                return "Kademe adı boş olamaz.";
            if (tier.BasePrice < 0)
                return "Taban fiyat negatif olamaz.";
            if (tier.Rewards.Count == 0)
                return $"'{tier.Name}' kademesi için en az bir ödül alternatifi tanımlayın.";

            foreach (var reward in tier.Rewards)
            {
                var type = (reward.RewardType ?? "").Trim();
                var isGift = string.Equals(type, CampaignRewardTypes.Gift, StringComparison.OrdinalIgnoreCase);
                var isDiscount = string.Equals(type, CampaignRewardTypes.Discount, StringComparison.OrdinalIgnoreCase);
                if (!isGift && !isDiscount)
                    return "Ödül türü Gift veya Discount olmalıdır.";

                var kind = (reward.ProductKind ?? "").Trim().ToLowerInvariant();
                var productId = reward.ProductId ?? 0;
                if (isGift || productId > 0)
                {
                    if (!CampaignProductKinds.All.Contains(kind))
                        return "Geçersiz ürün türü.";
                    if (kind != CampaignProductKinds.CampaignProduct)
                        return "Ödül ürünü Kampanya Ürünleri kataloğundan seçilmelidir.";
                    if (productId <= 0)
                        return "Geçersiz ürün kimliği.";

                    var product = await _products.FindAsync(kind, productId);
                    if (product is null)
                        return "Ödül ürünü katalogda bulunamadı.";
                    if (!product.IsActive)
                        return $"Ödül ürünü pasif: {product.Name}.";
                }

                if (isGift)
                {
                    if (reward.DiscountType is not null || reward.DiscountValue is not null)
                        return "Hediye ödülünde indirim tipi/değeri olamaz.";
                    continue;
                }
                if (string.Equals(reward.DiscountType, CampaignDiscountTypes.Percentage, StringComparison.OrdinalIgnoreCase))
                {
                    if (reward.DiscountValue is null or < 0 or > 100)
                        return "Yüzdesel indirim 0 ile 100 arasında olmalıdır.";
                }
                else if (string.Equals(reward.DiscountType, CampaignDiscountTypes.FixedAmount, StringComparison.OrdinalIgnoreCase))
                {
                    if (reward.DiscountValue is null or < 0)
                        return "Sabit indirim negatif olamaz.";
                }
                else
                {
                    return "İndirim türü Percentage veya FixedAmount olmalıdır.";
                }
            }
        }

        return null;
    }

    private static Campaign Map(CampaignInputDto input)
    {
        var currency = CampaignCalculator.NormalizeCurrency(input.Currency);
        return new Campaign
        {
            Name = input.Name.Trim(),
            Description = string.IsNullOrWhiteSpace(input.Description) ? null : input.Description.Trim(),
            Currency = currency,
            StartsAt = input.StartsAt,
            EndsAt = input.EndsAt,
            IsActive = input.IsActive,
            TotalUsageLimit = input.TotalUsageLimit,
            PerCustomerUsageLimit = input.PerCustomerUsageLimit,
            Tiers = input.Tiers.Select((tier, index) => new CampaignTier
            {
                Name = tier.Name.Trim(),
                BasePrice = CampaignCalculator.RoundMoney(tier.BasePrice),
                SortOrder = tier.SortOrder != 0 ? tier.SortOrder : index,
                Rewards = tier.Rewards.Select(reward => new CampaignRewardOption
                {
                    ProductKind = (reward.ProductKind ?? "").Trim().ToLowerInvariant(),
                    ProductId = reward.ProductId ?? 0,
                    RewardType = NormalizeRewardType(reward.RewardType),
                    DiscountType = string.Equals(reward.RewardType, CampaignRewardTypes.Gift, StringComparison.OrdinalIgnoreCase)
                        ? null
                        : reward.DiscountType,
                    DiscountValue = string.Equals(reward.RewardType, CampaignRewardTypes.Gift, StringComparison.OrdinalIgnoreCase)
                        ? null
                        : reward.DiscountValue,
                    IsActive = reward.IsActive,
                }).ToList(),
            }).ToList(),
        };
    }

    private static string NormalizeRewardType(string value) =>
        string.Equals(value, CampaignRewardTypes.Gift, StringComparison.OrdinalIgnoreCase)
            ? CampaignRewardTypes.Gift
            : CampaignRewardTypes.Discount;
}
