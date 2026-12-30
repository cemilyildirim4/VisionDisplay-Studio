using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Application.Engine;
using DisplayConfigurator.Application.Interfaces;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Infrastructure.Services;

public class ConfigurationService : IConfigurationService
{
    private readonly IConfigurationRepository _configurationRepository;
    private readonly ICabinRepository _cabinRepository;
    private readonly IHardwareCatalogRepository _hardwareCatalogRepository;
    private readonly ISystemSettingsRepository _systemSettingsRepository;
    private readonly IPdfReportService _pdfReportService;
    private readonly IUsdTryRateSource? _usdTry;

    public ConfigurationService(
        IConfigurationRepository configurationRepository,
        ICabinRepository cabinRepository,
        IHardwareCatalogRepository hardwareCatalogRepository,
        ISystemSettingsRepository systemSettingsRepository,
        IPdfReportService pdfReportService,
        IUsdTryRateSource? usdTry = null)
    {
        _configurationRepository = configurationRepository;
        _cabinRepository = cabinRepository;
        _hardwareCatalogRepository = hardwareCatalogRepository;
        _systemSettingsRepository = systemSettingsRepository;
        _pdfReportService = pdfReportService;
        _usdTry = usdTry;
    }

    public async Task<PagedResultDto<ConfigurationResponseDto>> GetPagedAsync(PagedQueryDto query)
    {
        var paged = await _configurationRepository.GetPagedAsync(query);
        var items = paged.Items.Select(c => MapToResponseDto(c, c.Cabin)).ToList();

        return new PagedResultDto<ConfigurationResponseDto>
        {
            Items = items,
            TotalCount = paged.TotalCount,
            Page = paged.Page,
            PageSize = paged.PageSize,
        };
    }

    public async Task<IEnumerable<ConfigurationResponseDto>> GetByUserIdAsync(int userId)
    {
        var configurations = await _configurationRepository.GetByUserIdAsync(userId);
        return configurations.Select(c => MapToResponseDto(c, c.Cabin)).ToList();
    }

    public async Task<ConfigurationResponseDto?> GetByIdAsync(int id)
    {
        var config = await _configurationRepository.GetByIdAsync(id);
        if (config == null) return null;

        Cabin? cabin = null;
        if (config.CabinId > 0)
        {
            cabin = await _cabinRepository.GetByIdAsync(config.CabinId);
        }

        return MapToResponseDto(config, cabin);
    }

    public async Task<ConfigurationResponseDto> CreateAsync(CreateConfigurationDto dto, int? userId = null)
    {
        var cabin = await _cabinRepository.GetByIdAsync(dto.CabinId);
        if (cabin == null)
            throw new ArgumentException("Seçilen kabin veya modül modeli bulunamadı.");

        var (hardware, unmet) = await ResolveHardwareAsync(dto, cabin, requireComplete: true);
        dto.LaborCostMultiplier ??= await _systemSettingsRepository.GetLaborCostMultiplierAsync();
        var responseDto = CalculateConfigurationDto(dto, cabin, hardware, requireComplete: true, unmet);

        var entity = new Configuration
        {
            ProjectName = responseDto.ProjectName,
            CustomerName = FirstNonEmpty(dto.Customer?.Name, dto.CustomerName),
            Phone = FirstNonEmpty(dto.Customer?.Phone, dto.Phone),
            Email = FirstNonEmpty(dto.Customer?.Email, dto.Email),
            WallWidthM = dto.WallWidthM,
            WallHeightM = dto.WallHeightM,
            ScreenMode = dto.ScreenMode,
            CabinId = dto.CabinId,
            AssemblyType = responseDto.AssemblyType,
            ModulesPerCard = responseDto.ModulesPerCard,
            ReceivingCardCount = responseDto.ReceivingCardCount,
            RequiredRj45Ports = responseDto.RequiredRj45Ports,
            RecommendedProcessor = responseDto.RecommendedProcessor,
            Cols = dto.Cols,
            Rows = dto.Rows,
            TotalWidthMm = responseDto.TotalWidthMm,
            TotalHeightMm = responseDto.TotalHeightMm,
            TotalResolution = responseDto.TotalResolution,
            TotalWeightKg = responseDto.TotalWeightKg,
            TotalMaxPowerKw = responseDto.TotalMaxPowerKw,
            TotalAvgPowerKw = responseDto.TotalAvgPowerKw,
            AspectRatio = responseDto.AspectRatio,
            IsFullHd = responseDto.IsFullHd,
            Is4K = responseDto.Is4K,
            TotalPrice = responseDto.TotalPrice,
            HasMiniPc = dto.HasMiniPc,
            ConnectionType = responseDto.ConnectionType ?? "",
            LaborCostMultiplier = dto.LaborCostMultiplier ?? 1m,
            PowerSupplyId = responseDto.PowerSupplyId,
            MiniPcId = responseDto.MiniPcId,
            PatchCableId = responseDto.PatchCableId,
            ReceivingCardId = responseDto.ReceivingCardId,
            ProcessorId = responseDto.ProcessorId,
            Status = "Beklemede",
            Revision = 1,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        };

        int createdId = await _configurationRepository.CreateAsync(entity);
        var preview = PreviewImageCodec.Decode(dto.PreviewImageBase64);
        if (preview != null)
            await _configurationRepository.SetPreviewImageAsync(createdId, preview);
        responseDto.Id = createdId;
        responseDto.UserId = userId;
        responseDto.Status = entity.Status;
        responseDto.Revision = entity.Revision;
        return responseDto;
    }

    public async Task<bool> DeleteAsync(int id)
    {
        return await _configurationRepository.DeleteAsync(id);
    }

    public async Task<bool> UpdateStatusAsync(int id, string status)
    {
        return await _configurationRepository.UpdateStatusAsync(id, status);
    }

    public async Task<ConfigurationResponseDto> PreviewAsync(CreateConfigurationDto dto)
    {
        var cabin = await _cabinRepository.GetByIdAsync(dto.CabinId);
        if (cabin == null)
            throw new ArgumentException("Seçilen kabin veya modül modeli bulunamadı.");

        dto.LaborCostMultiplier ??= await _systemSettingsRepository.GetLaborCostMultiplierAsync();
        if (CokluEkranlar(dto) is { } ekranlarOn)
            return await CokluHesaplaAsync(dto, ekranlarOn, cabin, requireComplete: true);
        var (hardware, unmet) = await ResolveHardwareAsync(dto, cabin, requireComplete: true);
        return CalculateConfigurationDto(dto, cabin, hardware, requireComplete: true, unmet);
    }

    public async Task<byte[]?> GenerateSpecSheetPdfAsync(int id, PdfReportKind kind = PdfReportKind.Client)
    {
        var entity = await _configurationRepository.GetByIdAsync(id);
        if (entity == null) return null;

        Cabin? cabin = entity.CabinId > 0
            ? await _cabinRepository.GetByIdAsync(entity.CabinId)
            : null;
        if (cabin == null) return null;

        var dto = ToCreateDto(entity);
        var (hardware, unmet) = await ResolveHardwareAsync(dto, cabin, requireComplete: false);
        dto.LaborCostMultiplier ??= await _systemSettingsRepository.GetLaborCostMultiplierAsync();
        var configDto = CalculateConfigurationDto(dto, cabin, hardware, requireComplete: false, unmet);
        configDto.Id = entity.Id;
        configDto.UserId = entity.UserId;
        configDto.Status = entity.Status;
        configDto.Revision = entity.Revision;
        configDto.CreatedAt = entity.CreatedAt;
        var extras = new PdfReportExtras
        {
            Phone = entity.Phone,
            Email = entity.Email,
            WallWidthM = entity.WallWidthM,
            WallHeightM = entity.WallHeightM,
            ScreenMode = entity.ScreenMode,
            PreviewImage = await _configurationRepository.GetPreviewImageAsync(id),
        };
        await ApplyAdminRateAsync(extras, kind);
        return _pdfReportService.Generate(configDto, extras, cabin, kind);
    }

    public async Task<byte[]> GenerateSpecSheetPdfFromDtoAsync(
        CreateConfigurationDto dto,
        PdfReportExtras? extras = null,
        PdfReportKind kind = PdfReportKind.Client,
        DateTime? createdAt = null)
    {
        var cabin = await _cabinRepository.GetByIdAsync(dto.CabinId);
        if (cabin == null)
            throw new ArgumentException("Seçilen kabin veya modül modeli bulunamadı.");

        dto.LaborCostMultiplier ??= await _systemSettingsRepository.GetLaborCostMultiplierAsync();
        ConfigurationResponseDto configDto;
        if (CokluEkranlar(dto) is { } ekranlar)
        {
            configDto = await CokluHesaplaAsync(dto, ekranlar, cabin, requireComplete: false);
        }
        else
        {
            var (hardware, unmet) = await ResolveHardwareAsync(dto, cabin, requireComplete: false);
            configDto = CalculateConfigurationDto(dto, cabin, hardware, requireComplete: false, unmet);
        }
        if (createdAt is { } kayit && kayit != default)
            configDto.CreatedAt = kayit;
        extras ??= new PdfReportExtras();
        await ApplyAdminRateAsync(extras, kind);
        return _pdfReportService.Generate(configDto, extras, cabin, kind);
    }

    /// <summary>Raporda birden fazla geçerli ekran varsa listesi; yoksa null (tek ekran yolu).</summary>
    private static List<PdfScreenGridDto>? CokluEkranlar(CreateConfigurationDto dto)
    {
        var liste = (dto as PdfReportRequestDto)?.Screens?
            .Where(s => s is { Cols: > 0, Rows: > 0 })
            .ToList();
        return liste is { Count: > 1 } ? liste : null;
    }

    private static CreateConfigurationDto EkranKopyasi(
        CreateConfigurationDto dto, int cols, int rows, bool portrait, bool hasMiniPc) => new()
    {
        ProjectName = dto.ProjectName,
        CustomerName = dto.CustomerName,
        Customer = dto.Customer,
        CabinId = dto.CabinId,
        Cols = cols,
        Rows = rows,
        Portrait = portrait,
        AssemblyType = dto.AssemblyType,
        ModulesPerCard = dto.ModulesPerCard,
        HasMiniPc = hasMiniPc,
        ConnectionType = dto.ConnectionType,
        LaborCostMultiplier = dto.LaborCostMultiplier,
        PowerSupplyId = dto.PowerSupplyId,
        MiniPcId = dto.MiniPcId,
        PatchCableId = dto.PatchCableId,
        ReceivingCardId = dto.ReceivingCardId,
        ProcessorId = dto.ProcessorId,
    };

    /// <summary>
    /// ÇOKLU EKRAN (L/U/Küp) TOPLAMI.
    ///
    /// Rapor eskiden yalnızca elde duran ekranın Cols × Rows'unu hesaplıyordu;
    /// yan ekranlar ölçüye, kabin adedine, alana ve fiyata girmiyordu. Burada
    /// her ekran kendi ızgarasıyla ayrı hesaplanıyor (modül, güç kaynağı, alıcı
    /// kart, patch kablo, ağırlık, güç, alan, işçilik) ve toplanıyor. İşlemci ve
    /// mini PC ise bütün ekranları süren TEK tuval için bir kez seçiliyor:
    /// tuvalin eni ekranların piksel enlerinin toplamı, boyu en yüksek ekranınki.
    /// </summary>
    private async Task<ConfigurationResponseDto> CokluHesaplaAsync(
        CreateConfigurationDto dto,
        List<PdfScreenGridDto> ekranlar,
        Cabin cabin,
        bool requireComplete)
    {
        var parcalar = new List<ConfigurationResponseDto>();
        var eksikler = new List<string>();
        foreach (var e in ekranlar)
        {
            var kopya = EkranKopyasi(dto, e.Cols, e.Rows, e.Portrait, hasMiniPc: false);
            var (hw, unmet) = await ResolveHardwareAsync(kopya, cabin, requireComplete);
            parcalar.Add(CalculateConfigurationDto(kopya, cabin, hw, requireComplete, unmet));
            eksikler.AddRange(unmet);
        }

        int ParseW(string r) => int.TryParse(r.Split('x')[0], out var v) ? v : 0;
        int ParseH(string r) => r.Split('x') is { Length: 2 } p && int.TryParse(p[1], out var v) ? v : 0;
        int tuvalPxW = parcalar.Sum(p => ParseW(p.TotalResolution));
        int tuvalPxH = parcalar.Max(p => ParseH(p.TotalResolution));
        int tuvalCols = Math.Max(1, (int)Math.Ceiling(tuvalPxW / (double)Math.Max(1, cabin.PixelWidth)));
        int tuvalRows = Math.Max(1, (int)Math.Ceiling(tuvalPxH / (double)Math.Max(1, cabin.PixelHeight)));
        var tuvalDto = EkranKopyasi(dto, tuvalCols, tuvalRows, portrait: false, dto.HasMiniPc);
        var (tuvalHw, tuvalUnmet) = await ResolveHardwareAsync(tuvalDto, cabin, requireComplete);
        var tuval = CalculateConfigurationDto(tuvalDto, cabin, tuvalHw, requireComplete, tuvalUnmet);
        eksikler.AddRange(tuvalUnmet);

        /* Ekran başına seçilen işlemcinin gücü toplamdan düşülüyor; yerine tuvalinki ekleniyor. */
        decimal IslemciWatt(ConfigurationResponseDto p)
        {
            var satir = p.HardwareBreakdown.FirstOrDefault(x => x.Key == "processor");
            var w = (satir?.Quantity ?? 0) * (tuvalHw.Processor?.PowerDrawWatt ?? 0m);
            return ConfigurationCalculator.ApplyPsuLosses(w, p.PsuEfficiencyRatio ?? 1m);
        }
        decimal tuvalEk =
            (tuval.HardwareBreakdown.FirstOrDefault(x => x.Key == "processor")?.Quantity ?? 0) * (tuvalHw.Processor?.PowerDrawWatt ?? 0m)
            + (tuval.HardwareBreakdown.FirstOrDefault(x => x.Key == "miniPc")?.Quantity ?? 0) * (tuvalHw.MiniPc?.PowerDrawWatt ?? 0m);
        decimal tuvalEkWatt = ConfigurationCalculator.ApplyPsuLosses(tuvalEk, tuval.PsuEfficiencyRatio ?? 1m);
        decimal maxW = parcalar.Sum(p => p.MaxGridWatts - IslemciWatt(p)) + tuvalEkWatt;
        decimal avgW = parcalar.Sum(p => p.AvgGridWatts - IslemciWatt(p)) + tuvalEkWatt;

        var satirlar = new List<HardwareLineItemDto>();
        foreach (var anahtar in parcalar[0].HardwareBreakdown.Select(x => x.Key))
        {
            HardwareLineItemDto Topla(IEnumerable<ConfigurationResponseDto> kaynak)
            {
                var hepsi = kaynak.SelectMany(p => p.HardwareBreakdown).Where(x => x.Key == anahtar).ToList();
                var ilk = hepsi.FirstOrDefault(x => x.Quantity > 0) ?? hepsi[0];
                int adet = hepsi.Sum(x => x.Quantity);
                return new HardwareLineItemDto
                {
                    Key = anahtar,
                    Name = ilk.Name,
                    Quantity = adet,
                    UnitPrice = ilk.UnitPrice,
                    LineTotal = Math.Round(hepsi.Sum(x => x.LineTotal), 2),
                };
            }
            satirlar.Add(anahtar is "processor" or "miniPc" ? Topla([tuval]) : Topla(parcalar));
        }

        decimal hardwareSubtotal = Math.Round(satirlar.Sum(x => x.LineTotal), 2);
        decimal alan = Math.Round(parcalar.Sum(p => p.ScreenAreaM2), 4);
        decimal labor = Math.Round(parcalar.Sum(p => p.LaborCost), 2);
        int widthMm = parcalar.Sum(p => p.TotalWidthMm);
        int heightMm = parcalar.Max(p => p.TotalHeightMm);
        int kabin = parcalar.Sum(p => p.TotalCabinets);
        var eksikTekil = eksikler.Distinct().ToList();

        var sonuc = parcalar[0];
        sonuc.Cols = parcalar.Sum(p => p.Cols);
        sonuc.Rows = parcalar.Max(p => p.Rows);
        sonuc.PanelCount = kabin;
        sonuc.GridText = string.Join(" + ", parcalar.Select(p => $"{p.Cols} × {p.Rows}"));
        sonuc.TotalWidthMm = widthMm;
        sonuc.TotalHeightMm = heightMm;
        sonuc.TotalResolution = $"{tuvalPxW}x{tuvalPxH}";
        sonuc.AspectRatio = ConfigurationCalculator.CalculateAspectRatio(widthMm, heightMm);
        sonuc.IsFullHd = tuvalPxW >= 1920 && tuvalPxH >= 1080;
        sonuc.Is4K = tuvalPxW >= 3840 && tuvalPxH >= 2160;
        sonuc.TotalWeightKg = Math.Round(parcalar.Sum(p => p.TotalWeightKg), 2);
        sonuc.TotalMaxPowerWatts = maxW;
        sonuc.TotalAvgPowerWatts = avgW;
        sonuc.TotalMaxPowerKw = maxW / 1000m;
        sonuc.TotalAvgPowerKw = avgW / 1000m;
        sonuc.ModuleHeatDissipationBtu = parcalar.Sum(p => p.ModuleHeatDissipationBtu);
        sonuc.ReceivingCardCount = parcalar.Sum(p => p.ReceivingCardCount);
        sonuc.RequiredRj45Ports = tuval.RequiredRj45Ports;
        sonuc.RecommendedProcessor = tuval.RecommendedProcessor;
        sonuc.AlternativeProcessor = tuval.AlternativeProcessor;
        sonuc.AlternativeProcessorQuantity = tuval.AlternativeProcessorQuantity;
        sonuc.ProcessorId = tuval.ProcessorId;
        sonuc.MiniPcId = tuval.MiniPcId;
        sonuc.HasMiniPc = dto.HasMiniPc;
        /* Kart planı tek ızgara içindir; birden fazla ekranda yanıltıcı olur. */
        sonuc.LoopCardPlan = null;
        sonuc.ModuleCardPlan = null;
        sonuc.ScreenAreaM2 = alan;
        sonuc.LaborCost = labor;
        sonuc.HardwareBreakdown = satirlar;
        sonuc.HardwareSubtotal = hardwareSubtotal;
        sonuc.TotalPrice = Math.Round(hardwareSubtotal + labor, 2);
        sonuc.HasUnmetHardwareRequirements = eksikTekil.Count > 0;
        sonuc.UnmetHardwareDetails = eksikTekil.Count > 0 ? string.Join(", ", eksikTekil) : null;
        return sonuc;
    }

    private async Task ApplyAdminRateAsync(PdfReportExtras extras, PdfReportKind kind)
    {
        if (kind != PdfReportKind.Admin || _usdTry == null) return;
        extras.UsdTryRate = await _usdTry.TryGetAsync();
    }

    private static CreateConfigurationDto ToCreateDto(Configuration entity) => new()
    {
        ProjectName = entity.ProjectName,
        CustomerName = entity.CustomerName,
        Phone = entity.Phone,
        Email = entity.Email,
        WallWidthM = entity.WallWidthM,
        WallHeightM = entity.WallHeightM,
        ScreenMode = entity.ScreenMode,
        CabinId = entity.CabinId,
        Cols = entity.Cols,
        Rows = entity.Rows,
        AssemblyType = entity.AssemblyType,
        ModulesPerCard = entity.ModulesPerCard,
        HasMiniPc = entity.HasMiniPc,
        ConnectionType = string.IsNullOrWhiteSpace(entity.ConnectionType) ? null : entity.ConnectionType,
        LaborCostMultiplier = entity.LaborCostMultiplier,
        PowerSupplyId = entity.PowerSupplyId,
        MiniPcId = entity.MiniPcId,
        PatchCableId = entity.PatchCableId,
        ReceivingCardId = entity.ReceivingCardId,
        ProcessorId = entity.ProcessorId,
    };

    private static ConfigurationResponseDto CalculateConfigurationDto(
        CreateConfigurationDto dto,
        Cabin cabin,
        HardwareCatalogItems? hardware,
        bool requireComplete,
        IReadOnlyList<string> unmet)
        => ConfigurationCalculator.Calculate(dto, cabin, hardware, requireComplete, unmet);

    private async Task<(HardwareCatalogItems Items, IReadOnlyList<string> Unmet)> ResolveHardwareAsync(
        CreateConfigurationDto dto,
        Cabin cabin,
        bool requireComplete)
    {
        var snapshot = new HardwareCatalogSnapshot
        {
            PowerSupplies = (await _hardwareCatalogRepository.GetPowerSuppliesAsync()).ToList(),
            ReceivingCards = (await _hardwareCatalogRepository.GetReceivingCardsAsync()).ToList(),
            Processors = (await _hardwareCatalogRepository.GetProcessorsAsync()).ToList(),
            PatchCables = (await _hardwareCatalogRepository.GetPatchCablesAsync()).ToList(),
            MiniPcs = (await _hardwareCatalogRepository.GetMiniPcsAsync()).ToList(),
        };

        HardwareCatalogItems? requested = null;
        if (dto.PowerSupplyId is > 0 || dto.ReceivingCardId is > 0 || dto.ProcessorId is > 0
            || dto.PatchCableId is > 0 || dto.MiniPcId is > 0)
        {
            requested = new HardwareCatalogItems
            {
                PowerSupply = dto.PowerSupplyId is > 0
                    ? await _hardwareCatalogRepository.GetPowerSupplyByIdAsync(dto.PowerSupplyId.Value)
                        ?? throw new ArgumentException("Seçilen güç kaynağı bulunamadı.")
                    : null,
                ReceivingCard = dto.ReceivingCardId is > 0
                    ? await _hardwareCatalogRepository.GetReceivingCardByIdAsync(dto.ReceivingCardId.Value)
                        ?? throw new ArgumentException("Seçilen alıcı kart bulunamadı.")
                    : null,
                Processor = dto.ProcessorId is > 0
                    ? await _hardwareCatalogRepository.GetProcessorByIdAsync(dto.ProcessorId.Value)
                        ?? throw new ArgumentException("Seçilen işlemci bulunamadı.")
                    : null,
                PatchCable = dto.PatchCableId is > 0
                    ? await _hardwareCatalogRepository.GetPatchCableByIdAsync(dto.PatchCableId.Value)
                        ?? throw new ArgumentException("Seçilen patch kablosu bulunamadı.")
                    : null,
                MiniPc = dto.MiniPcId is > 0
                    ? await _hardwareCatalogRepository.GetMiniPcByIdAsync(dto.MiniPcId.Value)
                        ?? throw new ArgumentException("Seçilen mini PC bulunamadı.")
                    : null,
            };
        }

        var demand = HardwareMatcher.DemandFrom(cabin, dto.Cols, dto.Rows, dto.Portrait);
        var matched = HardwareMatcher.TryMatch(demand, dto.HasMiniPc, snapshot, requested);
        if (requireComplete && !matched.IsComplete)
            throw new HardwareMatchException(matched.MissingMessages[0]);
        return (matched.Items, matched.MissingPartLabels);
    }

    private static ConfigurationResponseDto MapToResponseDto(Configuration c, Cabin? cabin = null)
    {
        int totalUnits = c.Cols * c.Rows;

        decimal maxPowerKw = c.TotalMaxPowerKw;
        decimal avgPowerKw = c.TotalAvgPowerKw;

        if (maxPowerKw == 0 && cabin != null && cabin.PowerMaxWatts > 0)
        {
            maxPowerKw = Math.Round((totalUnits * cabin.PowerMaxWatts) / 1000m, 2);
            avgPowerKw = cabin.PowerTypicalWatts > 0 
                ? Math.Round((totalUnits * cabin.PowerTypicalWatts) / 1000m, 2)
                : Math.Round(maxPowerKw * 0.35m, 2);
        }

        decimal widthM = c.TotalWidthMm / 1000m;
        decimal heightM = c.TotalHeightMm / 1000m;
        decimal screenAreaM2 = Math.Round(widthM * heightM, 4);
        decimal laborMultiplier = c.LaborCostMultiplier;
        decimal laborCost = Math.Round(screenAreaM2 * laborMultiplier, 2);
        decimal moduleMaxWatts = totalUnits * (cabin?.PowerMaxWatts ?? 0m);
        decimal moduleHeatBtu = Math.Round(moduleMaxWatts * ConfigurationCalculator.WattsToBtu, 2);

        return new ConfigurationResponseDto
        {
            Id = c.Id,
            ProjectName = string.IsNullOrWhiteSpace(c.ProjectName) ? "Taslak Proje" : c.ProjectName,
            CustomerName = string.IsNullOrWhiteSpace(c.CustomerName) ? null : c.CustomerName,
            Phone = c.Phone,
            Email = c.Email,
            WallWidthM = c.WallWidthM,
            WallHeightM = c.WallHeightM,
            ScreenMode = c.ScreenMode,
            UserId = c.UserId,
            CabinId = c.CabinId,
            CabinModelName = cabin?.ModelCode ?? c.Cabin?.ModelCode ?? "Bilinmeyen Model",
            AssemblyType = c.AssemblyType,
            ModulesPerCard = c.ModulesPerCard,
            ReceivingCardCount = c.ReceivingCardCount,
            RequiredRj45Ports = c.RequiredRj45Ports,
            RecommendedProcessor = c.RecommendedProcessor,
            Cols = c.Cols,
            Rows = c.Rows,
            TotalWidthMm = c.TotalWidthMm,
            TotalHeightMm = c.TotalHeightMm,
            TotalResolution = c.TotalResolution,
            TotalWeightKg = c.TotalWeightKg,
            TotalMaxPowerKw = maxPowerKw,
            TotalAvgPowerKw = avgPowerKw,
            ModuleHeatDissipationBtu = moduleHeatBtu,
            AspectRatio = c.AspectRatio,
            IsFullHd = c.IsFullHd,
            Is4K = c.Is4K,
            HasMiniPc = c.HasMiniPc,
            ConnectionType = cabin != null
                ? ConfigurationCalculator.ModuleConnectionCode(cabin)
                : (ConfigurationCalculator.IsModule(c.AssemblyType) && !string.IsNullOrWhiteSpace(c.ConnectionType)
                    ? c.ConnectionType
                    : null),
            LaborCostMultiplier = laborMultiplier,
            ScreenAreaM2 = screenAreaM2,
            LaborCost = laborCost,
            HardwareSubtotal = Math.Round(c.TotalPrice - laborCost, 2),
            PowerSupplyId = c.PowerSupplyId,
            MiniPcId = c.MiniPcId,
            PatchCableId = c.PatchCableId,
            ReceivingCardId = c.ReceivingCardId,
            ProcessorId = c.ProcessorId,
            TotalPrice = c.TotalPrice,
            Status = string.IsNullOrWhiteSpace(c.Status) ? "Taslak" : c.Status,
            Revision = c.Revision <= 0 ? 1 : c.Revision,
            CreatedAt = c.CreatedAt
        };
    }

    private static string? FirstNonEmpty(string? a, string? b) =>
        !string.IsNullOrWhiteSpace(a) ? a : (!string.IsNullOrWhiteSpace(b) ? b : null);
}