using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Application.Engine;

/// <summary>
/// Müşteri/bayi yanıtlarında alış maliyeti, marj, kullanım kotası ve kur gizlenir.
/// </summary>
public static class CampaignPrivacy
{
    public static Campaign ForDealer(Campaign campaign) => new()
    {
        Id = campaign.Id,
        Name = campaign.Name,
        Description = campaign.Description,
        Currency = campaign.Currency,
        StartsAt = campaign.StartsAt,
        EndsAt = campaign.EndsAt,
        IsActive = campaign.IsActive,
        IsArchived = false,
        TotalUsageLimit = null,
        PerCustomerUsageLimit = null,
        Version = campaign.Version,
        CreatedAt = campaign.CreatedAt,
        UpdatedAt = campaign.UpdatedAt,
        UsageCount = 0,
        Tiers = campaign.Tiers,
    };

    public static CampaignEvaluateResultDto ForDealer(CampaignEvaluateResultDto eval)
    {
        eval.FxRate = null;
        if (eval.Campaign is not null)
            eval.Campaign = ForDealer(eval.Campaign);
        return eval;
    }

    public static CampaignSnapshotDto ForViewer(QuoteCampaignSnapshot snapshot, bool isAdmin) => new()
    {
        QuoteId = snapshot.QuoteId,
        Revision = snapshot.Revision,
        CampaignId = snapshot.CampaignId,
        CampaignName = snapshot.CampaignName,
        CampaignVersion = snapshot.CampaignVersion,
        TierId = snapshot.TierId,
        TierName = snapshot.TierName,
        BasePrice = snapshot.BasePrice,
        RewardOptionId = snapshot.RewardOptionId,
        ProductKind = snapshot.ProductKind,
        ProductId = snapshot.ProductId,
        ProductName = snapshot.ProductName,
        ListPrice = snapshot.ListPrice,
        RewardType = snapshot.RewardType,
        DiscountType = snapshot.DiscountType,
        DiscountRate = snapshot.DiscountRate,
        DiscountAmount = snapshot.DiscountAmount,
        GiftValue = snapshot.GiftValue,
        CustomerAmount = snapshot.CustomerAmount,
        AppliedAt = snapshot.AppliedAt,
        Currency = snapshot.Currency,
        FxRate = isAdmin ? snapshot.FxRate : null,
        NetSubtotal = snapshot.NetSubtotal,
    };

    public static bool CustomerJsonLooksSecret(string json)
    {
        if (string.IsNullOrEmpty(json)) return false;
        ReadOnlySpan<string> secrets =
        [
            "alış fiyatı",
            "kâr marjı",
            "kar marji",
            "purchasePrice",
            "profitMargin",
            "costPrice",
            "internalNote",
            "LaborCostMultiplier",
        ];
        foreach (var secret in secrets)
        {
            if (json.Contains(secret, StringComparison.OrdinalIgnoreCase))
                return true;
        }

        return false;
    }
}
