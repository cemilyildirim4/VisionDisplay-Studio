namespace DisplayConfigurator.Application.Interfaces;

public sealed record CampaignProductRef(string Kind, int Id, string Name, decimal ListPrice, bool IsActive);

public interface ICampaignProductLookup
{
    Task<CampaignProductRef?> FindAsync(string productKind, int productId);
}
