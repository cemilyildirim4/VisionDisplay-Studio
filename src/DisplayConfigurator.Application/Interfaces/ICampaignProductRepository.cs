using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Application.Interfaces;

public interface ICampaignProductRepository
{
    Task<IReadOnlyList<CampaignProduct>> ListAsync(bool includeArchived, bool activeOnly);
    Task<CampaignProduct?> GetByIdAsync(int id);
    Task<CampaignProduct> CreateAsync(CampaignProduct product);
    Task<CampaignProduct?> UpdateAsync(CampaignProduct product);
    Task<bool> SetActiveAsync(int id, bool isActive);
    Task<bool> ArchiveAsync(int id);
}
