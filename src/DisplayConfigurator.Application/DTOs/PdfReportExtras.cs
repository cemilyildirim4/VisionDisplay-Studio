namespace DisplayConfigurator.Application.DTOs;

/// <summary>
/// Teklif / iletişim bilgileri — yapılandırma hesabına karışmaz, yalnızca PDF üst özetinde basılır.
/// </summary>
public class PdfReportExtras
{
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? Message { get; set; }
    public string? ScreenType { get; set; }
    public string? Resolution { get; set; }
    public string? ScreensSummary { get; set; }
    public decimal? WallWidthM { get; set; }
    public decimal? WallHeightM { get; set; }
    public string? ScreenMode { get; set; }

    /// <summary>Canlı tuval önizlemesi (jpeg/png baytları). Yoksa görsel sayfası basılmaz.</summary>
    public byte[]? PreviewImage { get; set; }

    /// <summary>
    /// Mekân kareleri: kamerada kaydedilen kare ve kullanıcının rapora eklediği
    /// fotoğraflar. Her biri ayrı bir "Mekânda Görünüm" sayfası olur; liste
    /// boşsa o sayfalar hiç basılmaz.
    /// </summary>
    public List<byte[]> ArImages { get; set; } = new();

    /// <summary>TCMB forex satış. Yalnızca admin PDF dipnotunda basılır.</summary>
    public decimal? UsdTryRate { get; set; }

    /// <summary>Teklif revizyonunun kampanya snapshot'ı. Canlı katalog okunmaz.</summary>
    public PdfCampaignReward? Campaign { get; set; }
}

/// <summary>PDF kampanya bloğu. Alış maliyeti ve marj yoktur.</summary>
public class PdfCampaignReward
{
    public string CampaignName { get; set; } = string.Empty;
    public string TierName { get; set; } = string.Empty;
    public decimal BasePrice { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string RewardType { get; set; } = string.Empty;
    public string? DiscountType { get; set; }
    public decimal? DiscountRate { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal ListPrice { get; set; }
    public decimal GiftValue { get; set; }
    public decimal CustomerAmount { get; set; }
}
