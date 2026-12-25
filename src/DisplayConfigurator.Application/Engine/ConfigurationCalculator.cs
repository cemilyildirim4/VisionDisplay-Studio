using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Application.Engine;

/// <summary>
/// LED ekran yapılandırma HESAPLAMA MOTORU.
///
/// Donanım adetleri ve fiyatları veritabanındaki gerçek katalog kayıtlarından
/// gelir. Katalog parçası yoksa jenerik modele düşülmez; <see cref="HardwareMatchException"/>.
/// Saf (side-effect'siz) statik sınıf — birim testlerle doğrudan doğrulanır.
/// </summary>
public static class ConfigurationCalculator
{
    /// <summary>Katalogda marka/model yoksa raporda gösterilen ibare.</summary>
    public const string MissingCatalogItem = "Mevcut item yok";

    /// <summary>1 RJ45 portunun güvenli piksel tavanı (işlemci port bütçesi).</summary>
    public const int MaxPixelsPerPort = 650000;

    /// <summary>Watt → BTU/saat dönüşüm katsayısı.</summary>
    public const decimal WattsToBtu = 3.412m;

    public static ConfigurationResponseDto Calculate(CreateConfigurationDto dto, Cabin cabin)
        => Calculate(dto, cabin, hardware: null);

    public static ConfigurationResponseDto Calculate(
        CreateConfigurationDto dto,
        Cabin cabin,
        HardwareCatalogItems? hardware)
        => Calculate(dto, cabin, hardware, requireCompleteMatch: true, unmetHardware: null);

    public static ConfigurationResponseDto Calculate(
        CreateConfigurationDto dto,
        Cabin cabin,
        HardwareCatalogItems? hardware,
        bool requireCompleteMatch,
        IReadOnlyList<string>? unmetHardware)
    {
        if (dto.Cols <= 0 || dto.Rows <= 0)
            throw new ArgumentException("Sütun ve satır sayısı 0'dan büyük olmalıdır.");
        if (cabin.WidthMm <= 0 || cabin.HeightMm <= 0)
            throw new ArgumentException("Modül genişliği ve yüksekliği 0'dan büyük olmalıdır.");

        var hw = hardware ?? new HardwareCatalogItems();
        var unmet = unmetHardware ?? [];

        int moduleWmm = cabin.WidthMm;
        int moduleHmm = cabin.HeightMm;
        int modulePxW = cabin.PixelWidth;
        int modulePxH = cabin.PixelHeight;
        if (dto.Portrait)
        {
            (moduleWmm, moduleHmm) = (moduleHmm, moduleWmm);
            (modulePxW, modulePxH) = (modulePxH, modulePxW);
        }

        int screenWidthMm = dto.Cols * moduleWmm;
        int screenHeightMm = dto.Rows * moduleHmm;
        int horizontalModules = CountHorizontalModules(screenWidthMm, moduleWmm);
        int verticalModules = CountVerticalModules(screenHeightMm, moduleHmm);
        int totalModules = horizontalModules * verticalModules;

        int totalResW = horizontalModules * modulePxW;
        int totalResH = verticalModules * modulePxH;

        long totalPixelsLong = (long)totalResW * totalResH;
        if (totalPixelsLong > int.MaxValue)
            throw new ArgumentException("Seçilen ızgara boyutu çok büyük — toplam piksel sayısı hesaplama sınırını aşıyor.");
        int totalPixels = (int)totalPixelsLong;
        string totalResolution = $"{totalResW}x{totalResH}";

        string assemblyType = !string.IsNullOrWhiteSpace(dto.AssemblyType)
            ? dto.AssemblyType
            : (string.IsNullOrWhiteSpace(cabin.ProductType) ? "MODULE" : cabin.ProductType);

        int modulesPerCard = dto.ModulesPerCard > 0
            ? dto.ModulesPerCard
            : (cabin.DefaultModulesPerCard > 0 ? cabin.DefaultModulesPerCard : 10);

        decimal maxWattsPerUnit = cabin.PowerMaxWatts;
        decimal avgWattsPerUnit = cabin.PowerTypicalWatts > 0
            ? cabin.PowerTypicalWatts
            : maxWattsPerUnit * 0.35m;
        decimal moduleMaxWatts = totalModules * maxWattsPerUnit;
        decimal moduleAvgWatts = totalModules * avgWattsPerUnit;

        if (requireCompleteMatch)
        {
            if (hw.PowerSupply == null)
                throw new HardwareMatchException(
                    "Seçilen konfigürasyon için veritabanında uygun Güç Kaynağı bulunamadı.");
            if (hw.ReceivingCard == null)
                throw new HardwareMatchException(
                    "Seçilen konfigürasyon için veritabanında uygun Alıcı Kart bulunamadı.");
            if (hw.Processor == null)
                throw new HardwareMatchException(
                    "Seçilen konfigürasyon için veritabanında uygun İşlemci bulunamadı.");
        }

        int powerSupplyQty = hw.PowerSupply != null
            ? CountPowerSupplies(totalModules, hw.PowerSupply, maxWattsPerUnit)
            : 0;
        if (requireCompleteMatch && powerSupplyQty <= 0)
            throw new HardwareMatchException(
                "Seçilen konfigürasyon için veritabanında uygun Güç Kaynağı bulunamadı.");

        var loopPlan = PlanLoopableCards(
            horizontalModules, verticalModules, modulePxW, modulePxH, hw.ReceivingCard);
        var moduleCardPlan = PlanModuleCards(
            horizontalModules, verticalModules, modulePxW, modulePxH,
            cabin.ProductType, cabin.IsLoopable, hw.ReceivingCard);
        int receivingCardQty = CountReceivingCards(
            totalResW, totalResH, totalPixels, hw.ReceivingCard, totalModules,
            cabin.ProductType, cabin.IsLoopable, modulePxW, modulePxH);
        int processorQty = hw.Processor != null
            ? CountProcessors(totalPixels, totalResW, totalResH, hw.Processor, out int requiredPorts)
            : CountProcessors(totalPixels, totalResW, totalResH, processor: null, out requiredPorts);
        if (hw.Processor == null)
            processorQty = 0;
        int patchCableQty = CountPatchCables(receivingCardQty, requiredPorts);
        int miniPcQty = dto.HasMiniPc && hw.MiniPc != null ? 1 : 0;

        if (requireCompleteMatch)
        {
            if (patchCableQty > 0 && hw.PatchCable == null)
                throw new HardwareMatchException(
                    "Seçilen konfigürasyon için veritabanında uygun Patch Kablosu bulunamadı.");
            if (dto.HasMiniPc && hw.MiniPc == null)
                throw new HardwareMatchException(
                    "Seçilen konfigürasyon için veritabanında uygun Mini PC bulunamadı.");
        }

        string recommendedProcessor = CatalogItemName(hw.Processor);
        string? alternativeProcessor = hw.AlternativeProcessorQuantity > 0 && hw.AlternativeProcessor != null
            ? CatalogItemName(hw.AlternativeProcessor)
            : null;

        var breakdown = new List<HardwareLineItemDto>
        {
            Line("module", ModuleDisplayName(cabin), totalModules, cabin.Price),
            Line("processor", CatalogItemName(hw.Processor),
                processorQty, hw.Processor?.Price ?? 0m),
            Line("powerSupply", CatalogItemName(hw.PowerSupply),
                powerSupplyQty, hw.PowerSupply?.Price ?? 0m),
            Line("miniPc", CatalogItemName(hw.MiniPc),
                miniPcQty, hw.MiniPc?.Price ?? 0m),
            Line("patchCable", CatalogItemName(hw.PatchCable),
                patchCableQty, hw.PatchCable?.Price ?? 0m),
            Line("receivingCard", CatalogItemName(hw.ReceivingCard),
                receivingCardQty, hw.ReceivingCard?.Price ?? 0m),
        };

        decimal hardwareSubtotal = Math.Round(breakdown.Sum(x => x.LineTotal), 2);

        decimal efficiency = hw.PowerSupply is { EfficiencyRatio: > 0 }
            ? hw.PowerSupply.EfficiencyRatio
            : 1m;

        decimal accessoryWatts =
            receivingCardQty * (hw.ReceivingCard?.PowerDrawWatt ?? 0m)
            + processorQty * (hw.Processor?.PowerDrawWatt ?? 0m)
            + miniPcQty * (hw.MiniPc?.PowerDrawWatt ?? 0m);

        decimal totalMaxWatts = ApplyPsuLosses(moduleMaxWatts + accessoryWatts, efficiency);
        decimal totalAvgWatts = ApplyPsuLosses(moduleAvgWatts + accessoryWatts, efficiency);

        // kW ve BTU burada yuvarlanmaz. PDF ve arayüz gösterirken yuvarlar.
        decimal maxPowerKw = totalMaxWatts / 1000m;
        decimal avgPowerKw = totalAvgWatts / 1000m;
        decimal moduleHeatBtu = moduleMaxWatts * WattsToBtu;
        decimal totalWeightKg = Math.Round(totalModules * (cabin.WeightKg ?? 0m), 2);

        decimal widthM = screenWidthMm / 1000m;
        decimal heightM = screenHeightMm / 1000m;
        decimal screenAreaM2 = Math.Round(widthM * heightM, 4);
        decimal laborMultiplier = dto.LaborCostMultiplier ?? 1m;
        decimal laborCost = Math.Round(screenAreaM2 * laborMultiplier, 2);
        decimal adminTotal = Math.Round(hardwareSubtotal + laborCost, 2);

        string aspectRatio = CalculateAspectRatio(screenWidthMm, screenHeightMm);
        bool isFullHd = totalResW >= 1920 && totalResH >= 1080;
        bool is4K = totalResW >= 3840 && totalResH >= 2160;

        bool hasUnmet = unmet.Count > 0;
        string? unmetDetails = hasUnmet ? string.Join(", ", unmet) : null;

        return new ConfigurationResponseDto
        {
            ProjectName = string.IsNullOrWhiteSpace(dto.ProjectName) ? "Taslak Proje" : dto.ProjectName,
            CustomerName = string.IsNullOrWhiteSpace(dto.Customer?.Name)
                ? (string.IsNullOrWhiteSpace(dto.CustomerName) ? "Müşteri Belirtilmedi" : dto.CustomerName)
                : dto.Customer.Name,
            CabinId = dto.CabinId,
            CabinModelName = ModuleDisplayName(cabin),
            AssemblyType = assemblyType,
            ModulesPerCard = modulesPerCard,
            ConnectionType = ModuleConnectionCode(cabin),
            ReceivingCardCount = receivingCardQty,
            LoopCardPlan = IsModule(cabin.ProductType) && cabin.IsLoopable == true ? loopPlan : null,
            ModuleCardPlan = moduleCardPlan,
            RequiredRj45Ports = requiredPorts,
            RecommendedProcessor = recommendedProcessor,
            AlternativeProcessor = alternativeProcessor,
            AlternativeProcessorQuantity = alternativeProcessor == null ? 0 : hw.AlternativeProcessorQuantity,
            Cols = horizontalModules,
            Rows = verticalModules,
            TotalWidthMm = screenWidthMm,
            TotalHeightMm = screenHeightMm,
            TotalResolution = totalResolution,
            TotalWeightKg = totalWeightKg,
            TotalMaxPowerKw = maxPowerKw,
            TotalAvgPowerKw = avgPowerKw,
            TotalMaxPowerWatts = totalMaxWatts,
            TotalAvgPowerWatts = totalAvgWatts,
            ModuleHeatDissipationBtu = moduleHeatBtu,
            AspectRatio = aspectRatio,
            IsFullHd = isFullHd,
            Is4K = is4K,
            HasMiniPc = dto.HasMiniPc,
            LaborCostMultiplier = laborMultiplier,
            ScreenAreaM2 = screenAreaM2,
            LaborCost = laborCost,
            HardwareSubtotal = hardwareSubtotal,
            PowerSupplyId = hw.PowerSupply?.Id,
            MiniPcId = hw.MiniPc?.Id,
            PatchCableId = hw.PatchCable?.Id,
            ReceivingCardId = hw.ReceivingCard?.Id,
            ProcessorId = hw.Processor?.Id,
            HardwareBreakdown = breakdown,
            HasUnmetHardwareRequirements = hasUnmet,
            UnmetHardwareDetails = unmetDetails,
            PsuEfficiencyRatio = efficiency,
            TotalPrice = adminTotal,
            Status = "Beklemede",
            Revision = 1,
            CreatedAt = DateTime.UtcNow,
        };
    }

    /// <summary>Yatay modül = ekran genişliği / modül genişliği (yukarı yuvarlanır).</summary>
    public static int CountHorizontalModules(int screenWidthMm, int moduleWidthMm) =>
        Math.Max(1, (int)Math.Ceiling(screenWidthMm / (double)Math.Max(1, moduleWidthMm)));

    /// <summary>Dikey modül = ekran yüksekliği / modül yüksekliği (yukarı yuvarlanır).</summary>
    public static int CountVerticalModules(int screenHeightMm, int moduleHeightMm) =>
        Math.Max(1, (int)Math.Ceiling(screenHeightMm / (double)Math.Max(1, moduleHeightMm)));

    /// <summary>
    /// Bir güç kaynağının beslediği modül sayısı. 40 A → 6, 60 A → 8.
    /// 60 A üstü 8/60, 40 A altı 6/40 yoğunluğuyla ölçeklenir.
    /// </summary>
    public static int ModulesPerPowerSupply(decimal amperage)
    {
        if (amperage <= 0) return 0;
        if (Math.Abs(amperage - 40m) <= 0.5m) return 6;
        if (Math.Abs(amperage - 60m) <= 0.5m) return 8;
        if (amperage > 60m)
            return Math.Max(8, (int)Math.Floor((double)(amperage / 60m * 8m)));
        return Math.Max(1, (int)Math.Floor((double)(amperage / 40m * 6m)));
    }

    /// <summary>
    /// Sürekli yükte PSU etiket gücünün kullanılabilir payı (IEC/şantiye derating).
    /// </summary>
    public const decimal PsuContinuousDerate = 0.8m;

    /// <summary>
    /// Güç kaynağı adedi = max(akım kuralı, watt kuralı).
    /// Akım: 40 A → 6, 60 A → 8 modül. Watt: etiket × 0,8 / modül maks. W.
    /// İkisi de yoksa 0 — çağıran hata üretir.
    /// </summary>
    public static int CountPowerSupplies(int totalModules, PowerSupply psu, decimal wattsPerModule = 0)
    {
        if (totalModules <= 0) return 0;

        int ampCapacity = ModulesPerPowerSupply(psu.Amperage);
        int byAmp = ampCapacity > 0
            ? (int)Math.Ceiling(totalModules / (double)ampCapacity)
            : 0;

        decimal wattCap = HardwareMatcher.EffectiveWattCapacity(psu) * PsuContinuousDerate;
        int byWatt = 0;
        if (wattCap > 0 && wattsPerModule > 0)
        {
            int modulesPerPsu = Math.Max(1, (int)Math.Floor((double)(wattCap / wattsPerModule)));
            byWatt = (int)Math.Ceiling(totalModules / (double)modulesPerPsu);
        }

        if (byAmp <= 0) return byWatt;
        if (byWatt <= 0) return byAmp;
        return Math.Max(byAmp, byWatt);
    }

    /// <summary>
    /// Alıcı kart: toplam çözünürlük (px) / kart piksel kapasitesi (W×H).
    /// Kapasitesi 0 olan kart kullanılamaz (0 döner).
    /// </summary>
    public const int LoopableEdgePixels = 512;
    public const int RecommendedMaxLoopModules = 3;
    public const int LooplessMaxLoopAxis = 4;
    public const int DefaultModuleSockets = 16;

    /// <summary>
    /// Loop yalnızca kısa kenardan. Uzun kenar yataydaysa (ör. 128×64) loop X;
    /// dikey dizilimde kenarlar yer değişince (64×128) loop Y.
    /// </summary>
    public static bool LoopAlongX(int modulePixelWidth, int modulePixelHeight)
    {
        ModuleAxisCaps(modulePixelWidth, modulePixelHeight, LoopableEdgePixels, RecommendedMaxLoopModules,
            out bool alongX, out _, out _, out _, out _);
        return alongX;
    }

    /// <summary>
    /// Kısa kenar = min(px), uzun kenar = max(px). Loop kısa kenardan, zincir uzun kenar boyunca.
    /// Uzun kenara 512/64=8 asla yazılmaz; orada en fazla 512/128=4 (looplu 3).
    /// </summary>
    public static void ModuleAxisCaps(
        int pxW,
        int pxH,
        int edgeLimit,
        int loopAxisMax,
        out bool loopAlongX,
        out int maxX,
        out int maxY,
        out int shortPx,
        out int longPx)
    {
        pxW = Math.Max(0, pxW);
        pxH = Math.Max(0, pxH);
        edgeLimit = edgeLimit > 0 ? edgeLimit : LoopableEdgePixels;
        if (pxW > 0 && pxH > 0)
        {
            shortPx = Math.Min(pxW, pxH);
            longPx = Math.Max(pxW, pxH);
        }
        else
        {
            shortPx = longPx = Math.Max(pxW, pxH);
        }

        loopAlongX = pxW >= pxH;
        int alongLong = longPx > 0 ? Math.Max(1, edgeLimit / longPx) : 1;
        int alongShort = shortPx > 0 ? Math.Max(1, edgeLimit / shortPx) : 1;
        int loopCap = Math.Min(Math.Max(1, loopAxisMax), alongLong);
        maxX = loopAlongX ? loopCap : alongShort;
        maxY = loopAlongX ? alongShort : loopCap;
    }

    public static bool IsModule(string? productType) =>
        string.Equals(productType, "MODULE", StringComparison.OrdinalIgnoreCase);

    public static bool IsLooplessConnection(string? connectionType) =>
        string.Equals(connectionType, "loopless", StringComparison.OrdinalIgnoreCase)
        || string.Equals(connectionType, "loopsuz", StringComparison.OrdinalIgnoreCase);

    /// <summary>Modül değilse boş. Looplamalı modül "loop", aksi "loopless".</summary>
    public static string? ModuleConnectionCode(Cabin? cabin)
    {
        if (cabin == null || !IsModule(cabin.ProductType)) return null;
        return cabin.IsLoopable == true ? "loop" : "loopless";
    }

    public static string? ConnectionTypeLabel(string? connectionType)
    {
        if (string.IsNullOrWhiteSpace(connectionType)) return null;
        return IsLooplessConnection(connectionType) ? "Loopsuz" : "Looplamalı";
    }

    /// <summary>
    /// Kabin: kartın kendi piksel ve en/boy tavanı. Soket kuralı yok.
    /// Looplamalı modül: önerilen kullanım (yatayda en fazla 3'lü/2'li loop,
    /// dikeyde 512 px) kart adedini belirler. 512×512 tam kapasite ayrı raporda durur.
    /// Loopsuz modül: max(piksel kartı, yukarı yuvarla(modül / soket)). Soket boşsa 16.
    /// </summary>
    public static int CountReceivingCards(
        int totalResW,
        int totalResH,
        int totalPixels,
        ReceivingCard? card,
        int totalModules = 0,
        string? productType = null,
        bool? isLoopable = null,
        int modulePixelWidth = 0,
        int modulePixelHeight = 0)
    {
        if (card == null) return 0;
        long capacity = HardwareMatcher.PixelCapacity(card);
        if (capacity <= 0) return 0;

        int byPixels = Math.Max(1, (int)Math.Ceiling(Math.Max(0, totalPixels) / (double)capacity));

        int byGeometry = byPixels;
        if (card.MaxPixelWidth > 0 && card.MaxPixelHeight > 0 && totalResW > 0 && totalResH > 0)
        {
            int byWidth = (int)Math.Ceiling(totalResW / (double)card.MaxPixelWidth);
            int byHeight = (int)Math.Ceiling(totalResH / (double)card.MaxPixelHeight);
            byGeometry = Math.Max(byPixels, Math.Max(1, Math.Max(byWidth, byHeight)));
        }

        if (!IsModule(productType)) return byGeometry;

        int cols = GridCols(totalResW, modulePixelWidth, totalModules, totalResH, modulePixelHeight);
        int rows = GridRows(totalResH, modulePixelHeight, totalModules, cols);

        if (isLoopable == true)
        {
            var plan = PlanLoopableCards(cols, rows, modulePixelWidth, modulePixelHeight, card);
            if (plan.RecommendedCardCount > 0)
                return Math.Max(byPixels, plan.RecommendedCardCount);

            int limitW = card.MaxPixelWidth > 0 ? Math.Min(LoopableEdgePixels, card.MaxPixelWidth) : LoopableEdgePixels;
            int limitH = card.MaxPixelHeight > 0 ? Math.Min(LoopableEdgePixels, card.MaxPixelHeight) : LoopableEdgePixels;
            int tilesX = totalResW > 0 ? (int)Math.Ceiling(totalResW / (double)limitW) : 1;
            int tilesY = totalResH > 0 ? (int)Math.Ceiling(totalResH / (double)limitH) : 1;
            return Math.Max(byPixels, Math.Max(1, tilesX * tilesY));
        }

        if (cols > 0 && rows > 0 && modulePixelWidth > 0 && modulePixelHeight > 0)
        {
            var loose = PlanLooplessCards(cols, rows, modulePixelWidth, modulePixelHeight, card);
            if (loose.CardCount > 0)
                return Math.Max(byGeometry, loose.CardCount);
        }

        int sockets = card.HubPortCount > 0 ? card.HubPortCount : DefaultModuleSockets;
        if (totalModules <= 0) return byGeometry;
        int bySockets = (int)Math.Ceiling(totalModules / (double)sockets);
        return Math.Max(byGeometry, bySockets);
    }

    static int GridCols(int totalResW, int modulePixelWidth, int totalModules, int totalResH, int modulePixelHeight)
    {
        if (modulePixelWidth > 0 && totalResW > 0)
            return Math.Max(1, (int)Math.Ceiling(totalResW / (double)modulePixelWidth));
        int rows = modulePixelHeight > 0 && totalResH > 0
            ? Math.Max(1, (int)Math.Ceiling(totalResH / (double)modulePixelHeight))
            : 0;
        if (totalModules > 0 && rows > 0)
            return Math.Max(1, (int)Math.Ceiling(totalModules / (double)rows));
        return 0;
    }

    static int GridRows(int totalResH, int modulePixelHeight, int totalModules, int cols)
    {
        if (modulePixelHeight > 0 && totalResH > 0)
            return Math.Max(1, (int)Math.Ceiling(totalResH / (double)modulePixelHeight));
        if (totalModules > 0 && cols > 0)
            return Math.Max(1, (int)Math.Ceiling(totalModules / (double)cols));
        return 0;
    }

    /// <summary>512 px tavanını doldurur; son grup 1 olabilir (4+1).</summary>
    public static IReadOnlyList<int> SplitCapacityGroups(int count, int maxGroup)
    {
        if (count <= 0) return [];
        maxGroup = Math.Max(1, maxGroup);
        var groups = new List<int>();
        int remaining = count;
        while (remaining > 0)
        {
            int take = Math.Min(maxGroup, remaining);
            groups.Add(take);
            remaining -= take;
        }

        return groups;
    }

    /// <summary>
    /// 1'li artık bırakmamaya çalışır: 4 → 2+2, 7 → 3+2+2, 5 → 3+2.
    /// </summary>
    public static IReadOnlyList<int> SplitLoopGroups(int count, int maxGroup = RecommendedMaxLoopModules)
        => SplitEvenGroups(count, maxGroup);

    /// <summary>
    /// En az grup sayısı (ceil(n/max)) ve grupları mümkün olduğunca eşitler.
    /// 20 / 8 → 7+7+6; 10 / 3 → 3+3+2+2.
    /// </summary>
    public static IReadOnlyList<int> SplitEvenGroups(int count, int maxGroup)
    {
        if (count <= 0) return [];
        maxGroup = Math.Max(1, maxGroup);
        int n = (int)Math.Ceiling(count / (double)maxGroup);
        n = Math.Max(1, n);
        int baseSize = count / n;
        int extra = count % n;
        var groups = new List<int>(n);
        for (int i = 0; i < n; i++)
            groups.Add(baseSize + (i < extra ? 1 : 0));
        return groups;
    }

    public static LoopCardPlanDto PlanLoopableCards(
        int cols,
        int rows,
        int modulePixelWidth,
        int modulePixelHeight,
        ReceivingCard? card = null)
    {
        int limitW = card is { MaxPixelWidth: > 0 }
            ? Math.Min(LoopableEdgePixels, card.MaxPixelWidth)
            : LoopableEdgePixels;
        int limitH = card is { MaxPixelHeight: > 0 }
            ? Math.Min(LoopableEdgePixels, card.MaxPixelHeight)
            : LoopableEdgePixels;

        int pxW = Math.Max(0, modulePixelWidth);
        int pxH = Math.Max(0, modulePixelHeight);
        int edge = Math.Min(limitW, limitH);
        ModuleAxisCaps(pxW, pxH, edge, LooplessMaxLoopAxis, out _, out int maxModsX, out int maxModsY, out _, out _);
        ModuleAxisCaps(pxW, pxH, edge, RecommendedMaxLoopModules, out bool alongX, out int recMaxX, out int recMaxY, out _, out _);

        cols = Math.Max(0, cols);
        rows = Math.Max(0, rows);
        var maxH = SplitCapacityGroups(cols, maxModsX);
        var recH = SplitEvenGroups(cols, recMaxX);
        var recV = SplitEvenGroups(rows, recMaxY);
        int vMax = recV.Count;
        int maxVCount = rows <= 0 ? 0 : (int)Math.Ceiling(rows / (double)maxModsY);
        int maxCards = maxH.Count == 0 || maxVCount == 0 ? 0 : maxH.Count * maxVCount;
        int recCards = recH.Count == 0 || recV.Count == 0 ? 0 : recH.Count * recV.Count;
        var regions = BuildGridRegions(recH, recV);

        string Join(IReadOnlyList<int> g) => g.Count == 0 ? "—" : string.Join(" + ", g);

        return new LoopCardPlanDto
        {
            MaxCapacityCardCount = maxCards,
            RecommendedCardCount = recCards,
            MaxModulesPerCardX = maxModsX,
            MaxModulesPerCardY = maxModsY,
            RecommendedMaxLoop = RecommendedMaxLoopModules,
            LoopAlongX = alongX,
            ModulePixelWidth = pxW,
            ModulePixelHeight = pxH,
            EdgePixels = LoopableEdgePixels,
            MaxHorizontalGroups = maxH,
            RecommendedHorizontalGroups = recH,
            RecommendedVerticalGroups = recV,
            Regions = regions,
            SizeSummary = SummarizeRegionSizes(regions),
            MaxCapacityLabel =
                $"{limitW}×{limitH} px · yatay {maxModsX}×{pxW} px, dikey {maxModsY}×{pxH} px · {Join(maxH)} / {vMax} sıra → {maxCards} kart",
            RecommendedLabel =
                $"kısa kenar loop {(alongX ? "yatay" : "dikey")} en fazla {RecommendedMaxLoopModules} · yatay {Join(recH)} · dikey {Join(recV)} → {recCards} kart",
        };
    }

    /// <summary>
    /// Loopsuz: 512 px ve soket tavanında kart sayısını en aza indiren şerit döşeme.
    /// 2×8 / 3×5 / 4×4 adayları soket×piksel sığdığı ölçüde seçilir.
    /// </summary>
    public static ModuleCardPlanDto PlanLooplessCards(
        int cols,
        int rows,
        int modulePixelWidth,
        int modulePixelHeight,
        ReceivingCard? card = null)
    {
        int sockets = card is { HubPortCount: > 0 } ? card.HubPortCount : DefaultModuleSockets;
        int limitW = card is { MaxPixelWidth: > 0 }
            ? Math.Min(LoopableEdgePixels, card.MaxPixelWidth)
            : LoopableEdgePixels;
        int limitH = card is { MaxPixelHeight: > 0 }
            ? Math.Min(LoopableEdgePixels, card.MaxPixelHeight)
            : LoopableEdgePixels;
        int pxW = Math.Max(0, modulePixelWidth);
        int pxH = Math.Max(0, modulePixelHeight);
        int edge = Math.Min(limitW, limitH);
        ModuleAxisCaps(pxW, pxH, edge, LooplessMaxLoopAxis, out bool alongX, out int maxModsX, out int maxModsY, out _, out _);
        cols = Math.Max(0, cols);
        rows = Math.Max(0, rows);
        if (cols <= 0 || rows <= 0)
            return new ModuleCardPlanDto
            {
                Kind = "loopless",
                Sockets = sockets,
                MaxModulesX = maxModsX,
                MaxModulesY = maxModsY,
                LoopAlongX = alongX,
            };

        int MaxW(int h)
        {
            if (h <= 0) return 0;
            int bySocket = sockets / h;
            return Math.Min(maxModsX, Math.Max(0, bySocket));
        }

        var dp = new int[rows + 1];
        var choice = new int[rows + 1];
        const int Inf = 1_000_000;
        dp[0] = 0;
        for (int r = 1; r <= rows; r++)
        {
            int best = Inf;
            int bestH = 1;
            int hMax = Math.Min(maxModsY, r);
            for (int h = hMax; h >= 1; h--)
            {
                int w = MaxW(h);
                if (w < 1) continue;
                int band = (int)Math.Ceiling(cols / (double)w);
                int total = dp[r - h] + band;
                if (total < best)
                {
                    best = total;
                    bestH = h;
                }
            }
            dp[r] = best;
            choice[r] = bestH;
        }

        var heights = new List<int>();
        for (int r = rows; r > 0; r -= Math.Max(1, choice[r]))
            heights.Add(choice[r]);
        heights.Reverse();

        var regions = new List<ModuleCardRegionDto>();
        int y = 0;
        int index = 0;
        var vGroups = new List<int>();
        foreach (int h in heights)
        {
            vGroups.Add(h);
            int wMax = Math.Max(1, MaxW(h));
            var widths = SplitEvenGroups(cols, wMax);
            int x = 0;
            foreach (int w in widths)
            {
                regions.Add(new ModuleCardRegionDto
                {
                    CardIndex = index++,
                    Col = x,
                    Row = y,
                    Width = w,
                    Height = h,
                });
                x += w;
            }
            y += h;
        }

        return new ModuleCardPlanDto
        {
            Kind = "loopless",
            CardCount = regions.Count,
            Sockets = sockets,
            MaxModulesX = maxModsX,
            MaxModulesY = maxModsY,
            HorizontalGroups = heights.Count > 0 ? SplitEvenGroups(cols, Math.Max(1, MaxW(heights[0]))) : [],
            VerticalGroups = vGroups,
            Regions = regions,
            SizeSummary = SummarizeRegionSizes(regions),
            LoopAlongX = alongX,
            Label = $"loopsuz · soket {sockets} · 512 px · kısa kenar {(alongX ? "yatay" : "dikey")} max {LooplessMaxLoopAxis} · {SummarizeRegionSizes(regions)} → {regions.Count} kart",
        };
    }

    public static ModuleCardPlanDto? PlanModuleCards(
        int cols,
        int rows,
        int modulePixelWidth,
        int modulePixelHeight,
        string? productType,
        bool? isLoopable,
        ReceivingCard? card = null)
    {
        if (!IsModule(productType)) return null;
        if (isLoopable == true)
        {
            var loop = PlanLoopableCards(cols, rows, modulePixelWidth, modulePixelHeight, card);
            return new ModuleCardPlanDto
            {
                Kind = "loop",
                CardCount = loop.RecommendedCardCount,
                Sockets = card is { HubPortCount: > 0 } ? card.HubPortCount : DefaultModuleSockets,
                MaxModulesX = loop.MaxModulesPerCardX,
                MaxModulesY = loop.MaxModulesPerCardY,
                HorizontalGroups = loop.RecommendedHorizontalGroups,
                VerticalGroups = loop.RecommendedVerticalGroups,
                Regions = loop.Regions,
                SizeSummary = loop.SizeSummary,
                LoopAlongX = loop.LoopAlongX,
                Label = loop.RecommendedLabel,
            };
        }

        return PlanLooplessCards(cols, rows, modulePixelWidth, modulePixelHeight, card);
    }

    static List<ModuleCardRegionDto> BuildGridRegions(IReadOnlyList<int> horizontal, IReadOnlyList<int> vertical)
    {
        var regions = new List<ModuleCardRegionDto>();
        int y = 0;
        int index = 0;
        foreach (int h in vertical)
        {
            int x = 0;
            foreach (int w in horizontal)
            {
                regions.Add(new ModuleCardRegionDto
                {
                    CardIndex = index++,
                    Col = x,
                    Row = y,
                    Width = w,
                    Height = h,
                });
                x += w;
            }
            y += h;
        }
        return regions;
    }

    static string SummarizeRegionSizes(IReadOnlyList<ModuleCardRegionDto> regions)
    {
        if (regions.Count == 0) return "—";
        var order = new List<string>();
        var counts = new Dictionary<string, int>();
        foreach (var r in regions)
        {
            string key = $"{r.Width}×{r.Height}";
            if (counts.TryAdd(key, 1)) order.Add(key);
            else counts[key]++;
        }
        return string.Join(", ", order.Select(k => counts[k] == 1 ? k : $"{k} ×{counts[k]}"));
    }

    /// <summary>
    /// Tek port: alıcı kart − 1. Birden fazla port: alıcı kart − port sayısı. Alt sınır 0.
    /// </summary>
    public static int CountPatchCables(int receivingCardCount, int portCount)
    {
        if (receivingCardCount <= 0) return 0;
        int raw = portCount <= 1
            ? receivingCardCount - 1
            : receivingCardCount - portCount;
        return Math.Max(0, raw);
    }

    /// <summary>
    /// İşlemci adedi: toplam piksel, port başı kapasite ve port genişlik/yükseklik tavanı.
    /// Toplam kapasite = EthernetPortCount × MaxPixelCapacityPerPort.
    /// </summary>
    public static int CountProcessors(int totalPixels, Processor? processor, out int requiredPorts)
        => CountProcessors(totalPixels, totalResW: 0, totalResH: 0, processor, out requiredPorts);

    public static int CountProcessors(
        int totalPixels,
        int totalResW,
        int totalResH,
        Processor? processor,
        out int requiredPorts)
    {
        int portsOnUnit = processor is { EthernetPortCount: > 0 }
            ? processor.EthernetPortCount
            : 1;

        int pixelsPerPort = PixelsPerPort(processor);
        int byPixels = Math.Max(1, (int)Math.Ceiling(Math.Max(0, totalPixels) / (double)pixelsPerPort));

        int byWidth = 0;
        if (processor is { MaxPortWidth: > 0 } && totalResW > 0)
            byWidth = (int)Math.Ceiling(totalResW / (double)processor.MaxPortWidth);

        int byHeight = 0;
        if (processor is { MaxPortHeight: > 0 } && totalResH > 0)
            byHeight = (int)Math.Ceiling(totalResH / (double)processor.MaxPortHeight);

        requiredPorts = Math.Max(1, Math.Max(byPixels, Math.Max(byWidth, byHeight)));

        int byPorts = (int)Math.Ceiling(requiredPorts / (double)portsOnUnit);
        long totalCapacity = (long)portsOnUnit * pixelsPerPort;
        int byTotalCapacity = totalCapacity > 0
            ? (int)Math.Ceiling(Math.Max(0, totalPixels) / (double)totalCapacity)
            : 1;

        return Math.Max(1, Math.Max(byPorts, byTotalCapacity));
    }

    /// <summary>Port başı piksel; katalog 0 ise 650.000 varsayılanı.</summary>
    public static int PixelsPerPort(Processor? processor) =>
        processor is { MaxPixelCapacityPerPort: > 0 }
            ? processor.MaxPixelCapacityPerPort
            : MaxPixelsPerPort;

    /// <summary>
    /// Toplam Watt = Modül Gücü + (Güç Kaynağı Kayıpları / EfficiencyRatio).
    /// Kayıp = yük × (1 − η); η=1 iken (PSU yok) sonuç salt modül gücüdür.
    /// </summary>
    public static decimal ApplyPsuLosses(decimal moduleWatts, decimal efficiencyRatio)
    {
        var eta = efficiencyRatio > 0 ? efficiencyRatio : 1m;
        var psuLosses = moduleWatts * (1m - eta);
        return moduleWatts + (psuLosses / eta);
    }

    /// <summary>
    /// En yakın izleme mesafesi (m): pitch (mm) kadar metre — sektör kuralı.
    /// Katalogdaki eski 2,5× değerleri yok sayılır; pitch yoksa katalog kullanılır.
    /// Önerilen mesafe: bununla ekran köşegeninin büyüğü (arayüzle aynı).
    /// </summary>
    public const decimal ViewingDistancePitchFactor = 1.0m;

    public static decimal ViewingDistanceM(Cabin cabin, int cols, int rows)
    {
        decimal pitchBase = cabin.PixelPitchMm > 0
            ? Math.Round(cabin.PixelPitchMm * ViewingDistancePitchFactor, 2)
            : (cabin.ViewingDistanceM is > 0 ? cabin.ViewingDistanceM.Value : 0m);

        if (cols <= 0 || rows <= 0) return pitchBase;

        var widthM = cols * (cabin.WidthMm / 1000m);
        var heightM = rows * (cabin.HeightMm / 1000m);
        var diagonalM = (decimal)Math.Sqrt((double)(widthM * widthM + heightM * heightM));
        return Math.Max(pitchBase, diagonalM);
    }

    private static HardwareLineItemDto Line(string key, string name, int quantity, decimal unitPrice) =>
        new()
        {
            Key = key,
            Name = name,
            Quantity = quantity,
            UnitPrice = Math.Round(unitPrice, 2),
            LineTotal = Math.Round(quantity * unitPrice, 2),
        };

    private static string ModuleDisplayName(Cabin cabin)
    {
        if (!string.IsNullOrWhiteSpace(cabin.Name)) return cabin.Name;
        if (!string.IsNullOrWhiteSpace(cabin.ModelCode)) return cabin.ModelCode;
        return "Modül";
    }

    /// <summary>Katalog kaydının adı; marka/model yoksa "Mevcut item yok".</summary>
    public static string CatalogItemName(HardwareComponent? component)
    {
        if (component == null) return MissingCatalogItem;
        if (!string.IsNullOrWhiteSpace(component.Name)) return component.Name;
        if (!string.IsNullOrWhiteSpace(component.Model)) return component.Model;
        return MissingCatalogItem;
    }

    public static string DetermineProcessor(int totalPixels, int requiredPorts)
    {
        if (totalPixels <= 1300000 && requiredPorts <= 2)
            return "NovaStar TB40 (2 Port / Multi-Card)";
        if (totalPixels <= 2300000 && requiredPorts <= 2)
            return "NovaStar TB60 (2 Port)";
        if (requiredPorts <= 4 && totalPixels <= 2600000)
            return "NovaStar VX400 (4 Port)";
        if (requiredPorts <= 6 && totalPixels <= 3900000)
            return "NovaStar VX600 (6 Port)";
        if (requiredPorts <= 10 && totalPixels <= 6500000)
            return "NovaStar VX1000 (10 Port)";
        if (requiredPorts <= 16)
            return "NovaStar MCTRL4K (16 Port / 4K Pro)";

        int unitsNeeded = (int)Math.Ceiling(requiredPorts / 16.0);
        return $"NovaStar MCTRL4K x{unitsNeeded} (senkronize çoklu işlemci — {requiredPorts} port gerekli)";
    }

    public static string CalculateAspectRatio(int width, int height)
    {
        if (height == 0) return "16:9";

        int gcd = FindGcd(width, height);
        int ratioW = width / gcd;
        int ratioH = height / gcd;

        double ratioDecimal = (double)width / height;
        if (Math.Abs(ratioDecimal - (16.0 / 9.0)) < 0.05) return "16:9";
        if (Math.Abs(ratioDecimal - (32.0 / 9.0)) < 0.05) return "32:9";
        if (Math.Abs(ratioDecimal - (4.0 / 3.0)) < 0.05) return "4:3";

        return $"{ratioW}:{ratioH}";
    }

    private static int FindGcd(int a, int b)
    {
        while (b != 0)
        {
            int temp = b;
            b = a % b;
            a = temp;
        }
        return a;
    }
}
