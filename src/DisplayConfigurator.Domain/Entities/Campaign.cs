namespace DisplayConfigurator.Domain.Entities;

public class Campaign
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Currency { get; set; } = "USD";
    public DateTime? StartsAt { get; set; }
    public DateTime? EndsAt { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsArchived { get; set; }
    public int? TotalUsageLimit { get; set; }
    public int? PerCustomerUsageLimit { get; set; }
    public int Version { get; set; } = 1;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    /// <summary>Veritabanı sütunu değil; liste/detayda kullanım sayısı.</summary>
    public int UsageCount { get; set; }
    public List<CampaignTier> Tiers { get; set; } = [];
}

public class CampaignTier
{
    public int Id { get; set; }
    public int CampaignId { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal BasePrice { get; set; }
    public int SortOrder { get; set; }
    public List<CampaignRewardOption> Rewards { get; set; } = [];
}

public class CampaignRewardOption
{
    public int Id { get; set; }
    public int CampaignTierId { get; set; }
    public string ProductKind { get; set; } = string.Empty;
    public int ProductId { get; set; }
    public string RewardType { get; set; } = CampaignRewardTypes.Gift;
    public string? DiscountType { get; set; }
    public decimal? DiscountValue { get; set; }
    public bool IsActive { get; set; } = true;
}

public class CampaignUsage
{
    public int Id { get; set; }
    public int CampaignId { get; set; }
    public int? QuoteId { get; set; }
    public int? UserId { get; set; }
    public string CustomerKey { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class QuoteCampaignSnapshot
{
    public int Id { get; set; }
    public int QuoteId { get; set; }
    public int Revision { get; set; } = 1;
    public int? CampaignId { get; set; }
    public string CampaignName { get; set; } = string.Empty;
    public int CampaignVersion { get; set; }
    public int? TierId { get; set; }
    public string TierName { get; set; } = string.Empty;
    public decimal BasePrice { get; set; }
    public int? RewardOptionId { get; set; }
    public string ProductKind { get; set; } = string.Empty;
    public int ProductId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public decimal ListPrice { get; set; }
    public string RewardType { get; set; } = string.Empty;
    public string? DiscountType { get; set; }
    public decimal? DiscountRate { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal GiftValue { get; set; }
    public decimal CustomerAmount { get; set; }
    public DateTime AppliedAt { get; set; } = DateTime.UtcNow;
    public string Currency { get; set; } = "USD";
    public decimal? FxRate { get; set; }
    public decimal NetSubtotal { get; set; }
}

public static class CampaignRewardTypes
{
    public const string Gift = "Gift";
    public const string Discount = "Discount";
}

public static class CampaignDiscountTypes
{
    public const string Percentage = "Percentage";
    public const string FixedAmount = "FixedAmount";
}

public static class CampaignProductKinds
{
    public const string Cabin = "cabin";
    public const string MiniPc = "mini_pc";
    public const string PowerSupply = "power_supply";
    public const string PatchCable = "patch_cable";
    public const string ReceivingCard = "receiving_card";
    public const string Processor = "processor";
    public const string CampaignProduct = "campaign_product";

    public static readonly string[] All =
    [
        Cabin, MiniPc, PowerSupply, PatchCable, ReceivingCard, Processor, CampaignProduct,
    ];

    public static readonly string[] Technical =
    [
        Cabin, MiniPc, PowerSupply, PatchCable, ReceivingCard, Processor,
    ];
}

/// <summary>Kampanya hediyesi / indirim SKU. Konfigürasyon donanımı değildir.</summary>
public class CampaignProduct
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Category { get; set; }
    public string? Model { get; set; }
    public string? ImageUrl { get; set; }
    public decimal ListPrice { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsArchived { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
