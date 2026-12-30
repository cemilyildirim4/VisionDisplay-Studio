namespace DisplayConfigurator.Application.DTOs;

public class ConfigurationResponseDto
{
    public int Id { get; set; }
    public string ProjectName { get; set; } = string.Empty;
    public string? CustomerName { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public decimal? WallWidthM { get; set; }
    public decimal? WallHeightM { get; set; }
    public string? ScreenMode { get; set; }

    /// <summary>Tablo/JSON için iç içe müşteri: <c>customer.name</c>, <c>customer.phone</c>, <c>customer.email</c>.</summary>
    public CustomerContactDto Customer => new()
    {
        Name = CustomerName,
        Phone = Phone,
        Email = Email,
    };

    /// <summary>Kaydeden kullanıcı; yoksa (eski/misafir kayıt) yalnızca Admin okuyabilir.</summary>
    public int? UserId { get; set; }
    public int CabinId { get; set; }
    public string CabinModelName { get; set; } = string.Empty;

    // --- DONANIM & MONTAJ BİLGİLERİ ---
    public string AssemblyType { get; set; } = string.Empty; // "MODULE" veya "CABINET"
    public int ModulesPerCard { get; set; }

    /// <summary>Yalnızca modül: loop veya loopless. Kabinde boş.</summary>
    public string? ConnectionType { get; set; }
    public int ReceivingCardCount { get; set; }

    /// <summary>Looplamalı modülde 512×512 tam kapasite ve önerilen 3'lü/2'li dağılım. Diğerlerinde boş.</summary>
    public LoopCardPlanDto? LoopCardPlan { get; set; }

    /// <summary>Modül ızgarasının alıcı kartlara bölünmesi (loop / loopsuz). Kabinde boş.</summary>
    public ModuleCardPlanDto? ModuleCardPlan { get; set; }
    public int RequiredRj45Ports { get; set; }
    public string RecommendedProcessor { get; set; } = string.Empty;

    /// <summary>Çoklu giriş seviyesi kurulum. Önerilen tek cihazdan farklıysa dolu.</summary>
    public string? AlternativeProcessor { get; set; }

    public int AlternativeProcessorQuantity { get; set; }

    // Matris & Adet
    public int Cols { get; set; }
    public int Rows { get; set; }
    /// <summary>
    /// Çoklu ekranda (L/U/Küp) bütün ekranların toplam kabin adedi. 0 ise
    /// tek ekran: adet Cols × Rows. Çoklu ekranda Cols toplam sütun, Rows en
    /// yüksek ekranın satırı olduğu için çarpım adedi vermiyor.
    /// </summary>
    public int PanelCount { get; set; }

    /// <summary>Çoklu ekranda dizilim yazısı ("4 × 3 + 6 × 3"); tek ekranda boş.</summary>
    public string? GridText { get; set; }

    public int TotalCabinets => PanelCount > 0 ? PanelCount : Cols * Rows;

    // Fiziksel Ölçüler
    public int TotalWidthMm { get; set; }
    public int TotalHeightMm { get; set; }
    
    // Otomatik Türetilen Ölçüler (PDF & UI için)
    public double TotalWidthM => TotalWidthMm / 1000.0;
    public double TotalHeightM => TotalHeightMm / 1000.0;
    public double DiagonalInches => Math.Round(Math.Sqrt(Math.Pow(TotalWidthMm, 2) + Math.Pow(TotalHeightMm, 2)) / 25.4);

    // Çözünürlük & Standartlar
    public string TotalResolution { get; set; } = string.Empty; // Örn: "2800x1800"
    public string AspectRatio { get; set; } = string.Empty;
    public bool IsFullHd { get; set; }
    public bool Is4K { get; set; }

    // Otomatik Hesaplansın: Mpx (MegaPiksel)
    public double TotalPixelsMpx
    {
        get
        {
            if (string.IsNullOrWhiteSpace(TotalResolution) || !TotalResolution.Contains('x'))
                return 0;

            var parts = TotalResolution.ToLower().Replace(" ", "").Split('x');
            if (parts.Length == 2 && double.TryParse(parts[0], out double w) && double.TryParse(parts[1], out double h))
            {
                return Math.Round((w * h) / 1_000_000.0, 2);
            }

            return 0;
        }
    }

    // Teknik Özellikler
    public decimal TotalWeightKg { get; set; }
    public decimal TotalMaxPowerKw { get; set; }
    public decimal TotalAvgPowerKw { get; set; }

    /// <summary>Modül maksimum watt × 3,412. Bilgi satırıdır; toplam ısıya eklenmez.</summary>
    public decimal ModuleHeatDissipationBtu { get; set; }

    /// <summary>Şebeke maksimum watt. Yuvarlanmamış. PDF bunu kW ve BTU'ya çevirir.</summary>
    public decimal TotalMaxPowerWatts { get; set; }

    /// <summary>Şebeke tipik watt. Yuvarlanmamış.</summary>
    public decimal TotalAvgPowerWatts { get; set; }

    /// <summary>Toplam ısı = ham maksimum watt × 3,412. Gösterimde yuvarlanır.</summary>
    public decimal HeatDissipationBtu => MaxGridWatts * 3.412m;

    /// <summary>Kayıtlı kW yuvarlanmış olsa bile canlı hesap wattı önceliklidir.</summary>
    public decimal MaxGridWatts => TotalMaxPowerWatts > 0 ? TotalMaxPowerWatts : TotalMaxPowerKw * 1000m;

    public decimal AvgGridWatts => TotalAvgPowerWatts > 0 ? TotalAvgPowerWatts : TotalAvgPowerKw * 1000m;

    public bool HasMiniPc { get; set; }
    public decimal LaborCostMultiplier { get; set; } = 1m;
    public decimal ScreenAreaM2 { get; set; }
    public decimal LaborCost { get; set; }
    public decimal HardwareSubtotal { get; set; }

    public int? PowerSupplyId { get; set; }
    public int? MiniPcId { get; set; }
    public int? PatchCableId { get; set; }
    public int? ReceivingCardId { get; set; }
    public int? ProcessorId { get; set; }

    public IReadOnlyList<HardwareLineItemDto> HardwareBreakdown { get; set; } = [];

    /// <summary>Katalogdaki aktif kayıtlar ekran ihtiyacını tam karşılamıyorsa.</summary>
    public bool HasUnmetHardwareRequirements { get; set; }

    /// <summary>Eksik kalem adları (ör. "Güç Kaynağı, İşlemci"). Müşteri PDF'de gösterilmez.</summary>
    public string? UnmetHardwareDetails { get; set; }

    /// <summary>Seçili PSU verim oranı (0–1). Admin PDF güç tablosu için.</summary>
    public decimal? PsuEfficiencyRatio { get; set; }

    // Fiyat & Tarih
    public decimal TotalPrice { get; set; }
    public DateTime CreatedAt { get; set; }

    // Süreç takibi
    public string Status { get; set; } = "Taslak";
    public int Revision { get; set; } = 1;
}