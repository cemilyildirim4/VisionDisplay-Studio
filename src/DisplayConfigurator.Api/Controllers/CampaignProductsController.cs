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
[Route("api/campaign-products")]
[Authorize]
[AdminOnly]
public class CampaignProductsController : ControllerBase
{
    private const int MaxImageChars = 1_500_000;
    private readonly ICampaignProductRepository _products;

    public CampaignProductsController(ICampaignProductRepository products) => _products = products;

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<CampaignProduct>>> List(
        [FromQuery] bool includeArchived = false,
        [FromQuery] bool activeOnly = false)
    {
        return Ok(await _products.ListAsync(includeArchived, activeOnly));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<CampaignProduct>> GetById(int id)
    {
        var item = await _products.GetByIdAsync(id);
        return item is null ? NotFound(new { message = "Kampanya ürünü bulunamadı." }) : Ok(item);
    }

    [EnableRateLimiting("write")]
    [HttpPost]
    [RequestSizeLimit(2_000_000)]
    public async Task<IActionResult> Create([FromBody] CampaignProductInputDto input)
    {
        if (!ModelState.IsValid)
            return ValidationProblemFactory.Create(ControllerContext);
        var error = Validate(input);
        if (error is not null) return BadRequest(new { message = error });
        var created = await _products.CreateAsync(Map(input));
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [EnableRateLimiting("write")]
    [HttpPut("{id:int}")]
    [RequestSizeLimit(2_000_000)]
    public async Task<IActionResult> Update(int id, [FromBody] CampaignProductInputDto input)
    {
        if (!ModelState.IsValid)
            return ValidationProblemFactory.Create(ControllerContext);
        var existing = await _products.GetByIdAsync(id);
        if (existing is null) return NotFound(new { message = "Kampanya ürünü bulunamadı." });
        if (existing.IsArchived)
            return BadRequest(new { message = "Arşivlenmiş ürün düzenlenemez." });
        var error = Validate(input);
        if (error is not null) return BadRequest(new { message = error });
        var mapped = Map(input);
        mapped.Id = id;
        var updated = await _products.UpdateAsync(mapped);
        return updated is null
            ? BadRequest(new { message = "Kampanya ürünü güncellenemedi." })
            : Ok(updated);
    }

    [EnableRateLimiting("write")]
    [HttpPut("{id:int}/active")]
    public async Task<IActionResult> SetActive(int id, [FromBody] CampaignProductActiveDto input)
    {
        var existing = await _products.GetByIdAsync(id);
        if (existing is null) return NotFound(new { message = "Kampanya ürünü bulunamadı." });
        if (existing.IsArchived)
            return BadRequest(new { message = "Arşivlenmiş ürün aktifleştirilemez." });
        if (!await _products.SetActiveAsync(id, input.IsActive))
            return BadRequest(new { message = "Durum güncellenemedi." });
        return Ok(await _products.GetByIdAsync(id));
    }

    [EnableRateLimiting("write")]
    [HttpPost("{id:int}/archive")]
    public async Task<IActionResult> Archive(int id)
    {
        var existing = await _products.GetByIdAsync(id);
        if (existing is null) return NotFound(new { message = "Kampanya ürünü bulunamadı." });
        if (existing.IsArchived) return Ok(existing);
        if (!await _products.ArchiveAsync(id))
            return BadRequest(new { message = "Ürün arşivlenemedi." });
        return Ok(await _products.GetByIdAsync(id));
    }

    private static string? Validate(CampaignProductInputDto input)
    {
        if (string.IsNullOrWhiteSpace(input.Name))
            return "Ürün adı boş olamaz.";
        if (input.ListPrice < 0)
            return "Liste fiyatı negatif olamaz.";
        if (input.ImageUrl is { Length: > MaxImageChars })
            return "Görsel çok büyük (en fazla 1,5 MB).";
        return null;
    }

    private static CampaignProduct Map(CampaignProductInputDto input) => new()
    {
        Name = input.Name.Trim(),
        Description = string.IsNullOrWhiteSpace(input.Description) ? null : input.Description.Trim(),
        Category = string.IsNullOrWhiteSpace(input.Category) ? null : input.Category.Trim(),
        Model = string.IsNullOrWhiteSpace(input.Model) ? null : input.Model.Trim(),
        ImageUrl = string.IsNullOrWhiteSpace(input.ImageUrl) ? null : input.ImageUrl.Trim(),
        ListPrice = CampaignCalculator.RoundMoney(input.ListPrice),
        IsActive = input.IsActive,
    };
}
