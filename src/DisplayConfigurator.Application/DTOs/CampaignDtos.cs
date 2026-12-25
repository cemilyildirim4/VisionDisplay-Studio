using System.ComponentModel.DataAnnotations;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Application.DTOs;

public class CampaignInputDto
{
    [Required, StringLength(200)]
    public string Name { get; set; } = string.Empty;

    [StringLength(4000)]
    public string? Description { get; set; }

    [StringLength(3)]
    public string Currency { get; set; } = "USD";

    public DateTime? StartsAt { get; set; }
    public DateTime? EndsAt { get; set; }
    public bool IsActive { get; set; } = true;
    public int? TotalUsageLimit { get; set; }
    public int? PerCustomerUsageLimit { get; set; }
    public int? Version { get; set; }
    public List<CampaignTierInputDto> Tiers { get; set; } = [];
}

public class CampaignTierInputDto
{
    [Required, StringLength(150)]
    public string Name { get; set; } = string.Empty;

    [Range(0, 999999999)]
    public decimal BasePrice { get; set; }

    public int SortOrder { get; set; }
    public List<CampaignRewardInputDto> Rewards { get; set; } = [];
}

public class CampaignRewardInputDto
{
    [StringLength(32)]
    public string ProductKind { get; set; } = string.Empty;

    /// <summary>Hediye için zorunlu. Yalnızca teklif indiriminde 0 / null olabilir.</summary>
    public int? ProductId { get; set; }

    [Required, StringLength(20)]
    public string RewardType { get; set; } = CampaignRewardTypes.Gift;

    [StringLength(20)]
    public string? DiscountType { get; set; }

    [Range(0, 1000000)]
    public decimal? DiscountValue { get; set; }

    public bool IsActive { get; set; } = true;
}

public class CampaignSimulateRequestDto
{
    [Range(1, int.MaxValue, ErrorMessage = "Geçerli bir kabin seçilmelidir.")]
    public int CabinId { get; set; }

    [Range(1, 50, ErrorMessage = "Yatay panel sayısı 1 ile 50 arasında olmalıdır.")]
    public int Cols { get; set; } = 5;

    [Range(1, 50, ErrorMessage = "Dikey panel sayısı 1 ile 50 arasında olmalıdır.")]
    public int Rows { get; set; } = 20;

    public bool HasMiniPc { get; set; }

    public int? MiniPcId { get; set; }

    /// <summary>Çoklu ödül kademesinde seçilen alternatif. Sunucu hesabı.</summary>
    public int? RewardOptionId { get; set; }
}

public class CampaignSimulateResultDto
{
    public int CabinId { get; set; }
    public string CabinModelName { get; set; } = string.Empty;
    public int Cols { get; set; }
    public int Rows { get; set; }
    public int PanelCount { get; set; }
    public bool HasMiniPc { get; set; }
    public bool HasUnmetHardwareRequirements { get; set; }
    public string? UnmetHardwareDetails { get; set; }
    public IReadOnlyList<HardwareLineItemDto> HardwareBreakdown { get; set; } = [];
    public decimal HardwareSubtotal { get; set; }
    public decimal LaborCost { get; set; }
    public decimal LaborCostMultiplier { get; set; }
    public decimal ScreenAreaM2 { get; set; }
    /// <summary>KDV hariç; kampanya eşiği bu tutara bakılır (donanım + işçilik).</summary>
    public decimal ExVatTotal { get; set; }
    /// <summary>Teklif motoru KDV hesaplamaz.</summary>
    public decimal VatRate { get; set; }
    public decimal VatAmount { get; set; }
    public decimal GrandTotal { get; set; }
    public string Currency { get; set; } = "USD";
    public string VatNote { get; set; } = DefaultVatNote;
    public int? SuggestedCampaignId { get; set; }
    public IReadOnlyList<CampaignSimulateItemDto> Campaigns { get; set; } = [];

    public const string DefaultVatNote =
        "Mevcut teklif motoru KDV hesaplamaz. Kampanya eşikleri KDV hariç, indirim öncesi donanım+işçilik ara toplamına bakılır.";
}

public class CampaignSimulateItemDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Currency { get; set; } = "USD";
    public bool IsLive { get; set; }
    public bool Qualified { get; set; }
    public string Status { get; set; } = "inactive";
    public string? Reason { get; set; }
    public bool UsageLimitReached { get; set; }
    public int UsageCount { get; set; }
    public int? TotalUsageLimit { get; set; }
    public string? TierName { get; set; }
    public decimal? TierBasePrice { get; set; }
    public string? RewardType { get; set; }
    public string? ProductName { get; set; }
    public string? ProductImageUrl { get; set; }
    public decimal? ListPrice { get; set; }
    public decimal GiftValue { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal CustomerAmount { get; set; }
    public bool NeedsRewardSelection { get; set; }
    public decimal? AmountToNextTier { get; set; }
    public string? NextRewardLabel { get; set; }
    public string? UpsellMessage { get; set; }
    public IReadOnlyList<CampaignRewardChoiceDto> RewardChoices { get; set; } = [];
}

public class CampaignEvaluateRequestDto
{
    [Range(0, 999999999)]
    public decimal HardwareSubtotal { get; set; }

    [Range(0, 999999999)]
    public decimal LaborCost { get; set; }

    public int? CampaignId { get; set; }
    public int? RewardOptionId { get; set; }

    /// <summary>Önceki kademe. Yükselme/düşüş uyarısı için.</summary>
    public int? PreviousTierId { get; set; }
}

public class CampaignRewardChoiceDto
{
    public int Id { get; set; }
    public string ProductKind { get; set; } = string.Empty;
    public int ProductId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string? ProductImageUrl { get; set; }
    public decimal ListPrice { get; set; }
    public string RewardType { get; set; } = string.Empty;
    public string? DiscountType { get; set; }
    public decimal? DiscountValue { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal GiftValue { get; set; }
    public decimal CustomerAmount { get; set; }
    public bool IsActive { get; set; } = true;
}

public class CampaignEvaluateResultDto
{
    public decimal NetSubtotal { get; set; }
    public string Currency { get; set; } = "USD";
    public decimal? FxRate { get; set; }
    public bool Qualified { get; set; }
    public Campaign? Campaign { get; set; }
    public CampaignTier? Tier { get; set; }
    public CampaignRewardOption? SelectedReward { get; set; }
    public string? ProductName { get; set; }
    public string? ProductImageUrl { get; set; }
    public decimal? ListPrice { get; set; }
    public string? RewardType { get; set; }
    public string? DiscountType { get; set; }
    public decimal? DiscountRate { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal GiftValue { get; set; }
    public decimal CustomerAmount { get; set; }
    public bool AutoSelected { get; set; }
    public bool NeedsRewardSelection { get; set; }
    public string? ChangeKind { get; set; }
    public string? ChangeMessage { get; set; }
    public CampaignTier? NextTier { get; set; }
    public decimal? AmountToNextTier { get; set; }
    public string? NextRewardLabel { get; set; }
    public string? NextProductName { get; set; }
    public string? NextProductImageUrl { get; set; }
    public string? UpsellMessage { get; set; }
    public IReadOnlyList<CampaignRewardOption> EligibleRewards { get; set; } = [];
    public IReadOnlyList<CampaignRewardChoiceDto> RewardChoices { get; set; } = [];
    public IReadOnlyList<CampaignRewardChoiceDto> NextRewardChoices { get; set; } = [];
}

public class CampaignVersionDto
{
    [Range(1, int.MaxValue)]
    public int Version { get; set; } = 1;

    public bool IsActive { get; set; }
}

public class CampaignSnapshotDto
{
    public int QuoteId { get; set; }
    public int Revision { get; set; }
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
    public DateTime AppliedAt { get; set; }
    public string Currency { get; set; } = "USD";
    public decimal? FxRate { get; set; }
    public decimal NetSubtotal { get; set; }
}

public class CampaignProductInputDto
{
    [Required, StringLength(200)]
    public string Name { get; set; } = string.Empty;

    [StringLength(4000)]
    public string? Description { get; set; }

    [StringLength(80)]
    public string? Category { get; set; }

    [StringLength(120)]
    public string? Model { get; set; }

    public string? ImageUrl { get; set; }

    [Range(0, 999999999)]
    public decimal ListPrice { get; set; }

    public bool IsActive { get; set; } = true;
}

public class CampaignProductActiveDto
{
    public bool IsActive { get; set; }
}
