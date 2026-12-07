namespace DisplayConfigurator.Application.Interfaces;

public sealed record CampaignProductRef(
    string Kind,
    int Id,
    string Name,
    decimal ListPrice,
    bool IsActive,
    string? ImageUrl = null);

public interface ICampaignProductLookup
{
    Task<CampaignProductRef?> FindAsync(string productKind, int productId);
}
