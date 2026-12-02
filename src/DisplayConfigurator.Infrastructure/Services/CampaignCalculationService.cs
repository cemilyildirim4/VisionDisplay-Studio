using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Application.Engine;
using DisplayConfigurator.Application.Interfaces;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Infrastructure.Services;

public sealed class CampaignCalculationService : ICampaignCalculationService
{
    private readonly ICampaignRepository _campaigns;
    private readonly ICampaignProductLookup _products;
    private readonly IUsdTryRateSource? _fx;

    public CampaignCalculationService(
        ICampaignRepository campaigns,
        ICampaignProductLookup products,
        IUsdTryRateSource? fx = null)
    {
        _campaigns = campaigns;
        _products = products;
        _fx = fx;
    }

    public async Task<CampaignEvaluateResultDto> EvaluateAsync(
        CampaignEvaluateRequestDto request,
        bool requireReward,
        CancellationToken cancellationToken = default)
    {
        var net = CampaignCalculator.NetSubtotal(request.HardwareSubtotal, request.LaborCost);
        if (request.CampaignId is not > 0)
            throw new CampaignException("Kampanya seçilmedi.");

        var campaign = await _campaigns.GetByIdAsync(request.CampaignId.Value)
            ?? throw new CampaignException("Kampanya bulunamadı.");
        var now = DateTime.UtcNow;
        if (!CampaignCalculator.IsLive(campaign, now))
            throw new CampaignException("Kampanya aktif değil veya tarih aralığı dışında.");

        decimal? rate = null;
        if (CampaignCalculator.NormalizeCurrency(campaign.Currency) == CampaignCalculator.Try)
        {
            rate = await (_fx?.TryGetAsync(cancellationToken) ?? Task.FromResult<decimal?>(null));
            if (rate is not > 0)
                throw new CampaignException("TRY kampanyası için USD/TRY kuru alınamadı.");
        }

        var netUsd = CampaignCalculator.ToUsd(net, CampaignCalculator.Usd, rate);
        var tier = CampaignCalculator.SelectHighestTier(campaign.Tiers, netUsd, campaign.Currency, rate);
        if (tier is null)
        {
            return new CampaignEvaluateResultDto
            {
                NetSubtotal = net,
                Currency = campaign.Currency,
                FxRate = rate,
                Qualified = false,
                Campaign = PublicCampaign(campaign),
            };
        }

        var eligible = tier.Rewards.Where(r => r.IsActive).ToList();
        CampaignRewardOption? selected = null;
        if (request.RewardOptionId is > 0)
        {
            selected = eligible.FirstOrDefault(r => r.Id == request.RewardOptionId.Value)
                ?? throw new CampaignException("Seçilen ödül bu kademeye ait değil veya pasif.");
        }
        else if (requireReward)
        {
            throw new CampaignException("Bu kademe için bir ödül alternatifi seçin.");
        }

        decimal listPrice = 0;
        string? productName = null;
        decimal discount = 0, gift = 0, customer = 0;
        if (selected is not null)
        {
            var product = await _products.FindAsync(selected.ProductKind, selected.ProductId)
                ?? throw new CampaignException("Ödül ürünü katalogda bulunamadı.");
            if (!product.IsActive)
                throw new CampaignException("Ödül ürünü katalogda pasif.");
            listPrice = CampaignCalculator.RoundMoney(product.ListPrice);
            productName = product.Name;
            var money = CampaignCalculator.ComputeReward(selected, listPrice);
            discount = money.DiscountAmount;
            gift = money.GiftValue;
            customer = money.CustomerAmount;
        }

        return new CampaignEvaluateResultDto
        {
            NetSubtotal = net,
            Currency = campaign.Currency,
            FxRate = rate,
            Qualified = true,
            Campaign = PublicCampaign(campaign),
            Tier = tier,
            SelectedReward = selected,
            ProductName = productName,
            ListPrice = selected is null ? null : listPrice,
            DiscountAmount = discount,
            GiftValue = gift,
            CustomerAmount = customer,
            EligibleRewards = eligible,
        };
    }

    public async Task<QuoteCampaignSnapshot> ApplyToQuoteAsync(
        int quoteId,
        int revision,
        int? userId,
        string customerKey,
        CampaignEvaluateRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var eval = await EvaluateAsync(request, requireReward: true, cancellationToken);
        if (!eval.Qualified || eval.Campaign is null || eval.Tier is null || eval.SelectedReward is null)
            throw new CampaignException("Kampanya bu teklif tutarına uygulanamıyor.");

        var reward = eval.SelectedReward;
        var snapshot = new QuoteCampaignSnapshot
        {
            QuoteId = quoteId,
            Revision = revision,
            CampaignId = eval.Campaign.Id,
            CampaignName = eval.Campaign.Name,
            CampaignVersion = eval.Campaign.Version,
            TierId = eval.Tier.Id,
            TierName = eval.Tier.Name,
            BasePrice = eval.Tier.BasePrice,
            RewardOptionId = reward.Id,
            ProductKind = reward.ProductKind,
            ProductId = reward.ProductId,
            ProductName = eval.ProductName ?? "",
            ListPrice = eval.ListPrice ?? 0m,
            RewardType = reward.RewardType,
            DiscountType = reward.DiscountType,
            DiscountRate = string.Equals(reward.DiscountType, CampaignDiscountTypes.Percentage, StringComparison.OrdinalIgnoreCase)
                ? reward.DiscountValue
                : null,
            DiscountAmount = eval.DiscountAmount,
            GiftValue = eval.GiftValue,
            CustomerAmount = eval.CustomerAmount,
            AppliedAt = DateTime.UtcNow,
            Currency = eval.Currency,
            FxRate = eval.FxRate,
            NetSubtotal = eval.NetSubtotal,
        };

        var usage = new CampaignUsage
        {
            CampaignId = eval.Campaign.Id,
            QuoteId = quoteId,
            UserId = userId,
            CustomerKey = customerKey,
        };

        return await _campaigns.SaveSnapshotWithUsageAsync(
            snapshot,
            usage,
            eval.Campaign.TotalUsageLimit,
            eval.Campaign.PerCustomerUsageLimit);
    }

    private static Campaign PublicCampaign(Campaign c) => new()
    {
        Id = c.Id,
        Name = c.Name,
        Description = c.Description,
        Currency = c.Currency,
        StartsAt = c.StartsAt,
        EndsAt = c.EndsAt,
        IsActive = c.IsActive,
        IsArchived = c.IsArchived,
        TotalUsageLimit = c.TotalUsageLimit,
        PerCustomerUsageLimit = c.PerCustomerUsageLimit,
        Version = c.Version,
        CreatedAt = c.CreatedAt,
        UpdatedAt = c.UpdatedAt,
        Tiers = c.Tiers,
    };
}
