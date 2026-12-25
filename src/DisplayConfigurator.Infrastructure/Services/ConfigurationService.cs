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

        var (hardware, unmet) = await ResolveHardwareAsync(dto, cabin, requireComplete: true);
        dto.LaborCostMultiplier ??= await _systemSettingsRepository.GetLaborCostMultiplierAsync();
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

        var (hardware, unmet) = await ResolveHardwareAsync(dto, cabin, requireComplete: false);
        dto.LaborCostMultiplier ??= await _systemSettingsRepository.GetLaborCostMultiplierAsync();
        var configDto = CalculateConfigurationDto(dto, cabin, hardware, requireComplete: false, unmet);
        if (createdAt is { } kayit && kayit != default)
            configDto.CreatedAt = kayit;
        extras ??= new PdfReportExtras();
        await ApplyAdminRateAsync(extras, kind);
        return _pdfReportService.Generate(configDto, extras, cabin, kind);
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