using DisplayConfigurator.Application.Interfaces;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Infrastructure.Services;

public sealed class CampaignProductLookup : ICampaignProductLookup
{
    private readonly ICabinRepository _cabins;
    private readonly IHardwareCatalogRepository _hardware;
    private readonly ICampaignProductRepository? _campaignProducts;

    public CampaignProductLookup(
        ICabinRepository cabins,
        IHardwareCatalogRepository hardware,
        ICampaignProductRepository? campaignProducts = null)
    {
        _cabins = cabins;
        _hardware = hardware;
        _campaignProducts = campaignProducts;
    }

    public async Task<CampaignProductRef?> FindAsync(string productKind, int productId)
    {
        var kind = (productKind ?? "").Trim().ToLowerInvariant();
        return kind switch
        {
            CampaignProductKinds.Cabin => MapCabin(await _cabins.GetByIdAsync(productId)),
            CampaignProductKinds.MiniPc => MapHw(kind, await _hardware.GetMiniPcByIdAsync(productId)),
            CampaignProductKinds.PowerSupply => MapHw(kind, await _hardware.GetPowerSupplyByIdAsync(productId)),
            CampaignProductKinds.PatchCable => MapHw(kind, await _hardware.GetPatchCableByIdAsync(productId)),
            CampaignProductKinds.ReceivingCard => MapHw(kind, await _hardware.GetReceivingCardByIdAsync(productId)),
            CampaignProductKinds.Processor => MapHw(kind, await _hardware.GetProcessorByIdAsync(productId)),
            CampaignProductKinds.CampaignProduct => MapCampaignProduct(
                _campaignProducts is null ? null : await _campaignProducts.GetByIdAsync(productId)),
            _ => null,
        };
    }

    private static CampaignProductRef? MapCabin(Cabin? cabin) =>
        cabin is null
            ? null
            : new CampaignProductRef(
                CampaignProductKinds.Cabin,
                cabin.Id,
                string.IsNullOrWhiteSpace(cabin.Name) ? cabin.ModelCode : cabin.Name,
                cabin.Price,
                IsActive: true,
                cabin.ImageUrl);

    private static CampaignProductRef? MapHw(string kind, HardwareComponent? item) =>
        item is null
            ? null
            : new CampaignProductRef(kind, item.Id, item.Name, item.Price, item.IsActive);

    private static CampaignProductRef? MapCampaignProduct(CampaignProduct? item)
    {
        if (item is null) return null;
        var name = item.Name;
        if (!string.IsNullOrWhiteSpace(item.Model)
            && name.IndexOf(item.Model, StringComparison.OrdinalIgnoreCase) < 0)
        {
            name = $"{item.Name} ({item.Model})";
        }

        return new CampaignProductRef(
            CampaignProductKinds.CampaignProduct,
            item.Id,
            name,
            item.ListPrice,
            item.IsActive && !item.IsArchived,
            item.ImageUrl);
    }
}
