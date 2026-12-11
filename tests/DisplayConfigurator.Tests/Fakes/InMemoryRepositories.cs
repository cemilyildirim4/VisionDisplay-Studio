using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Application.Engine;
using DisplayConfigurator.Application.Interfaces;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Tests.Fakes;

/// <summary>
/// Gerçek bir Postgres bağlantısı kurmadan servis katmanını test edebilmek
/// için bellek içi sahte (in-memory fake) repository'ler. Dapper/SQL'i test
/// etmiyoruz — bu Infrastructure'ın işi; burada yalnızca ConfigurationService'in
/// motoru doğru çağırıp doğru şekilde kaydettiğini doğruluyoruz.
/// </summary>
public class InMemoryCabinRepository : ICabinRepository
{
    private readonly Dictionary<int, Cabin> _cabins = new();

    public void Seed(Cabin cabin) => _cabins[cabin.Id] = cabin;

    public Task<IEnumerable<Cabin>> GetAllAsync(string? category = null, string? productType = null) =>
        Task.FromResult<IEnumerable<Cabin>>(_cabins.Values
            .Where(c => category == null || c.Category == category)
            .Where(c => productType == null || string.Equals(c.ProductType, productType, StringComparison.OrdinalIgnoreCase))
            .ToList());

    public Task<Cabin?> GetByIdAsync(int id) =>
        Task.FromResult(_cabins.TryGetValue(id, out var c) ? c : null);

    public Task<Cabin?> GetByModelCodeAsync(string modelCode) =>
        Task.FromResult(_cabins.Values.FirstOrDefault(c =>
            string.Equals(c.ModelCode, modelCode, StringComparison.OrdinalIgnoreCase)));

    public Task<IEnumerable<Cabin>> GetBySeriesIdAsync(int seriesId) =>
        Task.FromResult<IEnumerable<Cabin>>(_cabins.Values.Where(c => c.SeriesId == seriesId).ToList());

    public Task<Cabin> CreateAsync(Cabin cabin)
    {
        cabin.Id = _cabins.Count + 1;
        _cabins[cabin.Id] = cabin;
        return Task.FromResult(cabin);
    }

    public Task<bool> UpdateAsync(Cabin cabin)
    {
        _cabins[cabin.Id] = cabin;
        return Task.FromResult(true);
    }

    public Task<bool> DeleteAsync(int id) => Task.FromResult(_cabins.Remove(id));

    public Task<int> CountConfigurationsAsync(int cabinId) => Task.FromResult(0);

    public Task<bool> ModelCodeExistsAsync(string modelCode, int? excludeId) =>
        Task.FromResult(_cabins.Values.Any(c => c.ModelCode == modelCode && c.Id != excludeId));
}

public class InMemoryConfigurationRepository : IConfigurationRepository
{
    private readonly List<Configuration> _configurations = new();
    private readonly Dictionary<int, byte[]> _previews = new();

    public Task<PagedResultDto<Configuration>> GetPagedAsync(PagedQueryDto query) =>
        Task.FromResult(new PagedResultDto<Configuration>
        {
            Items = _configurations,
            TotalCount = _configurations.Count,
            Page = query.Page,
            PageSize = query.PageSize,
        });

    public Task<IEnumerable<Configuration>> GetByUserIdAsync(int userId) =>
        Task.FromResult<IEnumerable<Configuration>>(_configurations.Where(c => c.UserId == userId).ToList());

    public Task<Configuration?> GetByIdAsync(int id) =>
        Task.FromResult(_configurations.FirstOrDefault(c => c.Id == id));

    public Task<int> CreateAsync(Configuration configuration)
    {
        configuration.Id = _configurations.Count + 1;
        _configurations.Add(configuration);
        return Task.FromResult(configuration.Id);
    }

    public Task SetPreviewImageAsync(int id, byte[] image)
    {
        _previews[id] = image;
        return Task.CompletedTask;
    }

    public Task<byte[]?> GetPreviewImageAsync(int id) =>
        Task.FromResult(_previews.TryGetValue(id, out var image) ? image : null);

    public Task<bool> DeleteAsync(int id)
    {
        var item = _configurations.FirstOrDefault(c => c.Id == id);
        if (item == null) return Task.FromResult(false);
        _configurations.Remove(item);
        return Task.FromResult(true);
    }

    public Task<bool> UpdateStatusAsync(int id, string status)
    {
        var item = _configurations.FirstOrDefault(c => c.Id == id);
        if (item == null) return Task.FromResult(false);
        item.Status = status;
        item.Revision += 1;
        return Task.FromResult(true);
    }
}

public class InMemoryHardwareCatalogRepository : IHardwareCatalogRepository
{
    public Dictionary<int, PowerSupply> PowerSupplies { get; } = new();
    public Dictionary<int, MiniPc> MiniPcs { get; } = new();
    public Dictionary<int, PatchCable> PatchCables { get; } = new();
    public Dictionary<int, ReceivingCard> ReceivingCards { get; } = new();
    public Dictionary<int, Processor> Processors { get; } = new();

    public Task<IEnumerable<PowerSupply>> GetPowerSuppliesAsync() =>
        Task.FromResult<IEnumerable<PowerSupply>>(PowerSupplies.Values);
    public Task<PowerSupply?> GetPowerSupplyByIdAsync(int id) =>
        Task.FromResult(PowerSupplies.TryGetValue(id, out var x) ? x : null);

    public Task<IEnumerable<MiniPc>> GetMiniPcsAsync() =>
        Task.FromResult<IEnumerable<MiniPc>>(MiniPcs.Values);
    public Task<MiniPc?> GetMiniPcByIdAsync(int id) =>
        Task.FromResult(MiniPcs.TryGetValue(id, out var x) ? x : null);

    public Task<IEnumerable<PatchCable>> GetPatchCablesAsync() =>
        Task.FromResult<IEnumerable<PatchCable>>(PatchCables.Values);
    public Task<PatchCable?> GetPatchCableByIdAsync(int id) =>
        Task.FromResult(PatchCables.TryGetValue(id, out var x) ? x : null);

    public Task<IEnumerable<ReceivingCard>> GetReceivingCardsAsync() =>
        Task.FromResult<IEnumerable<ReceivingCard>>(ReceivingCards.Values);
    public Task<ReceivingCard?> GetReceivingCardByIdAsync(int id) =>
        Task.FromResult(ReceivingCards.TryGetValue(id, out var x) ? x : null);

    public Task<IEnumerable<Processor>> GetProcessorsAsync() =>
        Task.FromResult<IEnumerable<Processor>>(Processors.Values);
    public Task<Processor?> GetProcessorByIdAsync(int id) =>
        Task.FromResult(Processors.TryGetValue(id, out var x) ? x : null);

    public Task<PowerSupply> CreatePowerSupplyAsync(PowerSupply item) => Create(PowerSupplies, item);
    public Task<bool> UpdatePowerSupplyAsync(PowerSupply item) => Update(PowerSupplies, item);
    public Task<bool> DeletePowerSupplyAsync(int id) => Task.FromResult(PowerSupplies.Remove(id));
    public Task<int> CountPowerSupplyReferencesAsync(int id) => Task.FromResult(0);

    public Task<MiniPc> CreateMiniPcAsync(MiniPc item) => Create(MiniPcs, item);
    public Task<bool> UpdateMiniPcAsync(MiniPc item) => Update(MiniPcs, item);
    public Task<bool> DeleteMiniPcAsync(int id) => Task.FromResult(MiniPcs.Remove(id));
    public Task<int> CountMiniPcReferencesAsync(int id) => Task.FromResult(0);

    public Task<PatchCable> CreatePatchCableAsync(PatchCable item) => Create(PatchCables, item);
    public Task<bool> UpdatePatchCableAsync(PatchCable item) => Update(PatchCables, item);
    public Task<bool> DeletePatchCableAsync(int id) => Task.FromResult(PatchCables.Remove(id));
    public Task<int> CountPatchCableReferencesAsync(int id) => Task.FromResult(0);

    public Task<ReceivingCard> CreateReceivingCardAsync(ReceivingCard item) => Create(ReceivingCards, item);
    public Task<bool> UpdateReceivingCardAsync(ReceivingCard item) => Update(ReceivingCards, item);
    public Task<bool> DeleteReceivingCardAsync(int id) => Task.FromResult(ReceivingCards.Remove(id));
    public Task<int> CountReceivingCardReferencesAsync(int id) => Task.FromResult(0);

    public Task<Processor> CreateProcessorAsync(Processor item) => Create(Processors, item);
    public Task<bool> UpdateProcessorAsync(Processor item) => Update(Processors, item);
    public Task<bool> DeleteProcessorAsync(int id) => Task.FromResult(Processors.Remove(id));
    public Task<int> CountProcessorReferencesAsync(int id) => Task.FromResult(0);

    private static Task<T> Create<T>(Dictionary<int, T> store, T item) where T : HardwareComponent
    {
        item.Id = store.Count == 0 ? 1 : store.Keys.Max() + 1;
        store[item.Id] = item;
        return Task.FromResult(item);
    }

    private static Task<bool> Update<T>(Dictionary<int, T> store, T item) where T : HardwareComponent
    {
        if (!store.ContainsKey(item.Id)) return Task.FromResult(false);
        store[item.Id] = item;
        return Task.FromResult(true);
    }
}

public class InMemorySystemSettingsRepository : ISystemSettingsRepository
{
    public decimal LaborCostMultiplier { get; set; } = 1m;

    public Task<decimal> GetLaborCostMultiplierAsync() => Task.FromResult(LaborCostMultiplier);

    public Task SetLaborCostMultiplierAsync(decimal value)
    {
        LaborCostMultiplier = value;
        return Task.CompletedTask;
    }
}

public class InMemoryCampaignRepository : ICampaignRepository
{
    private readonly Dictionary<int, Campaign> _campaigns = new();
    private readonly List<CampaignUsage> _usages = [];
    private readonly List<QuoteCampaignSnapshot> _snapshots = [];
    private int _campaignSeq = 1;
    private int _tierSeq = 1;
    private int _rewardSeq = 1;
    private int _usageSeq = 1;
    private int _snapshotSeq = 1;

    public void Clear()
    {
        _campaigns.Clear();
        _usages.Clear();
        _snapshots.Clear();
    }

    public void Seed(Campaign campaign)
    {
        if (campaign.Id <= 0) campaign.Id = _campaignSeq++;
        else _campaignSeq = Math.Max(_campaignSeq, campaign.Id + 1);
        AssignChildren(campaign);
        _campaigns[campaign.Id] = Clone(campaign);
    }

    public Task<IReadOnlyList<Campaign>> ListAsync(bool includeArchived, bool activeOnly)
    {
        var items = _campaigns.Values
            .Where(c => includeArchived || !c.IsArchived)
            .Where(c => !activeOnly || c.IsActive)
            .Select(Clone)
            .ToList();
        return Task.FromResult<IReadOnlyList<Campaign>>(items);
    }

    public Task<Campaign?> GetByIdAsync(int id) =>
        Task.FromResult(_campaigns.TryGetValue(id, out var c) ? Clone(c) : null);

    public Task<Campaign> CreateAsync(Campaign campaign)
    {
        campaign.Id = _campaignSeq++;
        campaign.Version = 1;
        campaign.CreatedAt = DateTime.UtcNow;
        campaign.UpdatedAt = campaign.CreatedAt;
        AssignChildren(campaign);
        _campaigns[campaign.Id] = Clone(campaign);
        return Task.FromResult(Clone(campaign));
    }

    public Task<Campaign?> UpdateAsync(Campaign campaign, int expectedVersion)
    {
        if (!_campaigns.TryGetValue(campaign.Id, out var existing)) return Task.FromResult<Campaign?>(null);
        if (existing.IsArchived || existing.Version != expectedVersion) return Task.FromResult<Campaign?>(null);
        campaign.Version = existing.Version + 1;
        campaign.CreatedAt = existing.CreatedAt;
        campaign.UpdatedAt = DateTime.UtcNow;
        AssignChildren(campaign);
        _campaigns[campaign.Id] = Clone(campaign);
        return Task.FromResult<Campaign?>(Clone(campaign));
    }

    public Task<bool> SetActiveAsync(int id, bool isActive, int expectedVersion)
    {
        if (!_campaigns.TryGetValue(id, out var existing) || existing.IsArchived || existing.Version != expectedVersion)
            return Task.FromResult(false);
        existing.IsActive = isActive;
        existing.Version++;
        existing.UpdatedAt = DateTime.UtcNow;
        return Task.FromResult(true);
    }

    public Task<bool> ArchiveAsync(int id, int expectedVersion)
    {
        if (!_campaigns.TryGetValue(id, out var existing) || existing.Version != expectedVersion)
            return Task.FromResult(false);
        existing.IsArchived = true;
        existing.IsActive = false;
        existing.Version++;
        existing.UpdatedAt = DateTime.UtcNow;
        return Task.FromResult(true);
    }

    public Task<int> CountUsagesAsync(int campaignId) =>
        Task.FromResult(_usages.Count(u => u.CampaignId == campaignId));

    public Task<int> CountUsagesForCustomerAsync(int campaignId, string customerKey) =>
        Task.FromResult(_usages.Count(u => u.CampaignId == campaignId && u.CustomerKey == customerKey));

    public Task<QuoteCampaignSnapshot> SaveSnapshotWithUsageAsync(
        QuoteCampaignSnapshot snapshot,
        CampaignUsage usage,
        int? totalUsageLimit,
        int? perCustomerLimit)
    {
        if (!_campaigns.ContainsKey(usage.CampaignId))
            throw new CampaignException("Kampanya bulunamadı.");
        var total = _usages.Count(u => u.CampaignId == usage.CampaignId);
        if (totalUsageLimit is > 0 && total >= totalUsageLimit.Value)
            throw new CampaignException("Kampanya toplam kullanım limitine ulaşıldı.");
        var perCustomer = _usages.Count(u => u.CampaignId == usage.CampaignId && u.CustomerKey == usage.CustomerKey);
        if (perCustomerLimit is > 0 && perCustomer >= perCustomerLimit.Value)
            throw new CampaignException("Bu müşteri için kampanya kullanım limitine ulaşıldı.");

        snapshot.Id = _snapshotSeq++;
        snapshot.AppliedAt = DateTime.UtcNow;
        _snapshots.Add(snapshot);
        usage.Id = _usageSeq++;
        usage.CreatedAt = DateTime.UtcNow;
        _usages.Add(usage);
        return Task.FromResult(snapshot);
    }

    public Task<QuoteCampaignSnapshot?> GetSnapshotAsync(int quoteId, int revision) =>
        Task.FromResult(_snapshots.FirstOrDefault(s => s.QuoteId == quoteId && s.Revision == revision));

    private void AssignChildren(Campaign campaign)
    {
        foreach (var tier in campaign.Tiers)
        {
            if (tier.Id <= 0) tier.Id = _tierSeq++;
            tier.CampaignId = campaign.Id;
            foreach (var reward in tier.Rewards)
            {
                if (reward.Id <= 0) reward.Id = _rewardSeq++;
                reward.CampaignTierId = tier.Id;
            }
        }
    }

    private Campaign Clone(Campaign c) => new()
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
        UsageCount = _usages.Count(u => u.CampaignId == c.Id),
        Tiers = c.Tiers.Select(t => new CampaignTier
        {
            Id = t.Id,
            CampaignId = t.CampaignId,
            Name = t.Name,
            BasePrice = t.BasePrice,
            SortOrder = t.SortOrder,
            Rewards = t.Rewards.Select(r => new CampaignRewardOption
            {
                Id = r.Id,
                CampaignTierId = r.CampaignTierId,
                ProductKind = r.ProductKind,
                ProductId = r.ProductId,
                RewardType = r.RewardType,
                DiscountType = r.DiscountType,
                DiscountValue = r.DiscountValue,
                IsActive = r.IsActive,
            }).ToList(),
        }).ToList(),
    };
}

public class InMemoryCampaignProductRepository : ICampaignProductRepository
{
    private readonly Dictionary<int, CampaignProduct> _items = new();
    private int _seq = 1;

    public void Seed(CampaignProduct product)
    {
        if (product.Id <= 0) product.Id = _seq++;
        else _seq = Math.Max(_seq, product.Id + 1);
        _items[product.Id] = Clone(product);
    }

    public Task<IReadOnlyList<CampaignProduct>> ListAsync(bool includeArchived, bool activeOnly)
    {
        var rows = _items.Values
            .Where(p => includeArchived || !p.IsArchived)
            .Where(p => !activeOnly || (p.IsActive && !p.IsArchived))
            .OrderBy(p => p.Name)
            .ThenBy(p => p.Id)
            .Select(Clone)
            .ToList();
        return Task.FromResult<IReadOnlyList<CampaignProduct>>(rows);
    }

    public Task<CampaignProduct?> GetByIdAsync(int id) =>
        Task.FromResult(_items.TryGetValue(id, out var p) ? Clone(p) : null);

    public Task<CampaignProduct> CreateAsync(CampaignProduct product)
    {
        product.Id = _seq++;
        product.IsArchived = false;
        product.CreatedAt = DateTime.UtcNow;
        product.UpdatedAt = product.CreatedAt;
        _items[product.Id] = Clone(product);
        return Task.FromResult(Clone(product));
    }

    public Task<CampaignProduct?> UpdateAsync(CampaignProduct product)
    {
        if (!_items.TryGetValue(product.Id, out var existing) || existing.IsArchived)
            return Task.FromResult<CampaignProduct?>(null);
        product.IsArchived = existing.IsArchived;
        product.CreatedAt = existing.CreatedAt;
        product.UpdatedAt = DateTime.UtcNow;
        _items[product.Id] = Clone(product);
        return Task.FromResult<CampaignProduct?>(Clone(product));
    }

    public Task<bool> SetActiveAsync(int id, bool isActive)
    {
        if (!_items.TryGetValue(id, out var existing) || existing.IsArchived)
            return Task.FromResult(false);
        existing.IsActive = isActive;
        existing.UpdatedAt = DateTime.UtcNow;
        return Task.FromResult(true);
    }

    public Task<bool> ArchiveAsync(int id)
    {
        if (!_items.TryGetValue(id, out var existing) || existing.IsArchived)
            return Task.FromResult(false);
        existing.IsArchived = true;
        existing.IsActive = false;
        existing.UpdatedAt = DateTime.UtcNow;
        return Task.FromResult(true);
    }

    private static CampaignProduct Clone(CampaignProduct p) => new()
    {
        Id = p.Id,
        Name = p.Name,
        Description = p.Description,
        Category = p.Category,
        Model = p.Model,
        ImageUrl = p.ImageUrl,
        ListPrice = p.ListPrice,
        IsActive = p.IsActive,
        IsArchived = p.IsArchived,
        CreatedAt = p.CreatedAt,
        UpdatedAt = p.UpdatedAt,
    };
}
