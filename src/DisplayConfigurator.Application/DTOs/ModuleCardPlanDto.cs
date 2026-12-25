namespace DisplayConfigurator.Application.DTOs;

/// <summary>Bir alıcı karta düşen dikdörtgen modül grubu (sütun/satır, 0 tabanlı).</summary>
public class ModuleCardRegionDto
{
    public int CardIndex { get; set; }
    public int Col { get; set; }
    public int Row { get; set; }
    public int Width { get; set; }
    public int Height { get; set; }
}

/// <summary>
/// Modül ızgarasının alıcı kartlara bölünmesi (looplamalı veya loopsuz).
/// </summary>
public class ModuleCardPlanDto
{
    /// <summary>loop | loopless</summary>
    public string Kind { get; set; } = string.Empty;
    public int CardCount { get; set; }
    public int Sockets { get; set; }
    public int MaxModulesX { get; set; }
    public int MaxModulesY { get; set; }

    /// <summary>Loop kısa kenardan: true ise yatay (uzun kenar X), false ise dikey.</summary>
    public bool LoopAlongX { get; set; } = true;
    public IReadOnlyList<int> HorizontalGroups { get; set; } = [];
    public IReadOnlyList<int> VerticalGroups { get; set; } = [];
    public IReadOnlyList<ModuleCardRegionDto> Regions { get; set; } = [];
    public string SizeSummary { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
}
