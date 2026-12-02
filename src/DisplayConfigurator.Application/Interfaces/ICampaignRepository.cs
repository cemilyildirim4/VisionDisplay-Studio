using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Application.Interfaces;

public interface ICampaignRepository
{
    Task<IReadOnlyList<Campaign>> ListAsync(bool includeArchived, bool activeOnly);
    Task<Campaign?> GetByIdAsync(int id);
    Task<Campaign> CreateAsync(Campaign campaign);
    Task<Campaign?> UpdateAsync(Campaign campaign, int expectedVersion);
    Task<bool> SetActiveAsync(int id, bool isActive, int expectedVersion);
    Task<bool> ArchiveAsync(int id, int expectedVersion);
    Task<int> CountUsagesAsync(int campaignId);
    Task<int> CountUsagesForCustomerAsync(int campaignId, string customerKey);
    Task<QuoteCampaignSnapshot> SaveSnapshotWithUsageAsync(
        QuoteCampaignSnapshot snapshot,
        CampaignUsage usage,
        int? totalUsageLimit,
        int? perCustomerLimit);
    Task<QuoteCampaignSnapshot?> GetSnapshotAsync(int quoteId, int revision);
}
