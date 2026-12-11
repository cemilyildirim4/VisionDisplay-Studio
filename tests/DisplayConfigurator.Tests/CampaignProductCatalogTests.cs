using System.Reflection;
using DisplayConfigurator.Api.Controllers;
using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Application.Engine;
using DisplayConfigurator.Domain.Entities;
using DisplayConfigurator.Infrastructure.Services;
using DisplayConfigurator.Tests.Fakes;

namespace DisplayConfigurator.Tests;

public class CampaignProductCatalogTests
{
    [Fact]
    public async Task Lookup_ResolvesCampaignProduct_NotTechnicalHardware()
    {
        var catalog = new InMemoryCampaignProductRepository();
        catalog.Seed(new CampaignProduct
        {
            Id = 7,
            Name = "55 inç ekran",
            Model = "55\"",
            ListPrice = 890m,
            ImageUrl = "/55.png",
            IsActive = true,
        });
        var hardware = new InMemoryHardwareCatalogRepository();
        hardware.MiniPcs[7] = new MiniPc { Id = 7, Name = "OPS", Price = 250m, IsActive = true };
        var lookup = new CampaignProductLookup(new InMemoryCabinRepository(), hardware, catalog);

        var gift = await lookup.FindAsync(CampaignProductKinds.CampaignProduct, 7);
        Assert.NotNull(gift);
        Assert.Equal("55 inç ekran (55\")", gift!.Name);
        Assert.Equal(890m, gift.ListPrice);
        Assert.Equal("/55.png", gift.ImageUrl);
        Assert.True(gift.IsActive);

        var mini = await lookup.FindAsync(CampaignProductKinds.MiniPc, 7);
        Assert.Equal("OPS", mini!.Name);
        Assert.Equal(250m, mini.ListPrice);
    }

    [Fact]
    public async Task Simulate_GiftComesFromCampaignProductCatalog()
    {
        var (svc, campaigns, _, products) = CreateSut();
        products.Seed(Screen(21, "50 inç ekran", "50\"", 499m, "/50.png"));
        campaigns.Seed(LiveCampaignProduct(3, 1000m, 21));

        var result = await svc.SimulateAllAsync(FakePreview(5000m), null);
        var item = result.Campaigns.Single();
        Assert.True(item.Qualified);
        Assert.Equal("50 inç ekran (50\")", item.ProductName);
        Assert.Equal("/50.png", item.ProductImageUrl);
        Assert.Equal(499m, item.ListPrice);
        Assert.Equal(499m, item.GiftValue);
        Assert.Equal(0m, item.CustomerAmount);
        Assert.Equal(CampaignRewardTypes.Gift, item.RewardType);
    }

    [Fact]
    public async Task Snapshot_SurvivesCampaignProductArchiveAndEdit()
    {
        var (svc, campaigns, _, products) = CreateSut();
        products.Seed(Screen(9, "65 inç ekran", "65\"", 1200m, "/65.png"));
        campaigns.Seed(LiveCampaignProduct(4, 1000m, 9));

        var snap = await svc.ApplyToQuoteAsync(11, 1, 1, "a@x.com", new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 4000m,
            LaborCost = 0m,
            CampaignId = 4,
        });
        Assert.Equal("65 inç ekran (65\")", snap.ProductName);
        Assert.Equal(1200m, snap.ListPrice);
        Assert.Equal(0m, snap.CustomerAmount);

        await products.UpdateAsync(new CampaignProduct
        {
            Id = 9,
            Name = "DEĞİŞTİ",
            Model = "X",
            ListPrice = 1m,
            ImageUrl = "/x.png",
            IsActive = true,
        });
        Assert.True(await products.ArchiveAsync(9));

        var stored = await campaigns.GetSnapshotAsync(11, 1);
        Assert.NotNull(stored);
        Assert.Equal("65 inç ekran (65\")", stored!.ProductName);
        Assert.Equal(1200m, stored.ListPrice);
        Assert.Equal(CampaignProductKinds.CampaignProduct, stored.ProductKind);
        Assert.Equal(9, stored.ProductId);
    }

    [Fact]
    public async Task Simulate_MultiGift_RequiresSingleChoice()
    {
        var (svc, campaigns, _, products) = CreateSut();
        products.Seed(Screen(1, "50 inç", null, 400m, "/50.png"));
        products.Seed(Screen(2, "55 inç", null, 500m, "/55.png"));
        campaigns.Seed(new Campaign
        {
            Id = 8,
            Name = "Çoklu hediye",
            Currency = "USD",
            IsActive = true,
            Tiers =
            [
                new CampaignTier
                {
                    Id = 80,
                    Name = "Bronz",
                    BasePrice = 1000m,
                    SortOrder = 1,
                    Rewards =
                    [
                        Gift(801, 1),
                        Gift(802, 2),
                    ],
                },
            ],
        });

        var need = await svc.SimulateAllAsync(FakePreview(2000m), null);
        var item = need.Campaigns.Single();
        Assert.True(item.NeedsRewardSelection);
        Assert.Equal(2, item.RewardChoices.Count);
        Assert.All(item.RewardChoices, c => Assert.Equal(0m, c.CustomerAmount));

        var picked = await svc.SimulateAllAsync(FakePreview(2000m), 802);
        Assert.Equal("55 inç", picked.Campaigns.Single().ProductName);
        Assert.Equal("/55.png", picked.Campaigns.Single().ProductImageUrl);
        Assert.False(picked.Campaigns.Single().NeedsRewardSelection);
    }

    [Fact]
    public void MiniPcSelection_RequiredOnlyWhenIncluded()
    {
        Assert.NotNull(CampaignCalculator.MiniPcSelectionError(true, null));
        Assert.NotNull(CampaignCalculator.MiniPcSelectionError(true, 0));
        Assert.Null(CampaignCalculator.MiniPcSelectionError(true, 4));
        Assert.Null(CampaignCalculator.MiniPcSelectionError(false, null));
        Assert.Null(CampaignCalculator.MiniPcSelectionError(false, 9));
    }

    [Fact]
    public void CampaignProductsController_IsAdminOnly()
    {
        Assert.Contains(
            typeof(CampaignProductsController).GetCustomAttributes(),
            a => a.GetType().Name == "AdminOnlyAttribute");
        foreach (var name in new[] { "List", "GetById", "Create", "Update", "SetActive", "Archive" })
        {
            Assert.NotNull(typeof(CampaignProductsController).GetMethod(name, BindingFlags.Instance | BindingFlags.Public));
        }

        Assert.Contains(CampaignProductKinds.MiniPc, CampaignProductKinds.Technical);
        Assert.DoesNotContain(CampaignProductKinds.CampaignProduct, CampaignProductKinds.Technical);
        Assert.Contains(CampaignProductKinds.CampaignProduct, CampaignProductKinds.All);
    }

    [Fact]
    public async Task Preview_CabinModelsAndMiniPcOnOff()
    {
        var config = CampaignSimulateTests.CreateConfigService(out var cabins, out var hardware);
        cabins.Seed(new Cabin
        {
            Id = 2,
            Name = "P3.9 Kabin",
            ModelCode = "P3.9-CABINET",
            ProductType = "CABINET",
            DefaultModulesPerCard = 10,
            Price = 2500m,
            WidthMm = 500,
            HeightMm = 500,
            PixelWidth = 200,
            PixelHeight = 200,
            WeightKg = 6.5m,
            PowerTypicalWatts = 200m,
            PowerMaxWatts = 600m,
            SupplyVoltage = 5m,
        });
        hardware.MiniPcs[2] = new MiniPc
        {
            Id = 2,
            Name = "OPS Pro",
            Price = 320m,
            IsActive = true,
            MaxSupportedResolution = "3840x2160",
        };

        var a = await config.PreviewAsync(new CreateConfigurationDto
        {
            ProjectName = "Sim",
            CabinId = 1,
            Cols = 4,
            Rows = 3,
            HasMiniPc = false,
        });
        var b = await config.PreviewAsync(new CreateConfigurationDto
        {
            ProjectName = "Sim",
            CabinId = 2,
            Cols = 4,
            Rows = 3,
            HasMiniPc = false,
        });
        Assert.Equal(12, a.Cols * a.Rows);
        Assert.Equal(1000m, a.HardwareBreakdown.Single(l => l.Key == "module").UnitPrice);
        Assert.Equal(2500m, b.HardwareBreakdown.Single(l => l.Key == "module").UnitPrice);
        Assert.Equal(0, a.HardwareBreakdown.Single(l => l.Key == "miniPc").Quantity);
        Assert.True(a.HardwareBreakdown.Single(l => l.Key == "powerSupply").Quantity >= 1);
        Assert.True(a.HardwareBreakdown.Single(l => l.Key == "receivingCard").Quantity >= 1);

        var withPc = await config.PreviewAsync(new CreateConfigurationDto
        {
            ProjectName = "Sim",
            CabinId = 1,
            Cols = 4,
            Rows = 3,
            HasMiniPc = true,
            MiniPcId = 2,
        });
        var mini = withPc.HardwareBreakdown.Single(l => l.Key == "miniPc");
        Assert.Equal(1, mini.Quantity);
        Assert.Equal(320m, mini.UnitPrice);
        Assert.True(withPc.HardwareSubtotal > a.HardwareSubtotal);
        Assert.Equal(a.HardwareSubtotal + 320m, withPc.HardwareSubtotal);
    }

    private static (
        CampaignCalculationService Svc,
        InMemoryCampaignRepository Campaigns,
        InMemoryHardwareCatalogRepository Hardware,
        InMemoryCampaignProductRepository Products)
        CreateSut()
    {
        var campaigns = new InMemoryCampaignRepository();
        var hardware = new InMemoryHardwareCatalogRepository();
        var products = new InMemoryCampaignProductRepository();
        var lookup = new CampaignProductLookup(new InMemoryCabinRepository(), hardware, products);
        return (new CampaignCalculationService(campaigns, lookup), campaigns, hardware, products);
    }

    private static ConfigurationResponseDto FakePreview(decimal hardware) =>
        new()
        {
            CabinId = 1,
            CabinModelName = "P2.5",
            Cols = 5,
            Rows = 20,
            HardwareSubtotal = hardware,
            LaborCost = 0m,
            TotalPrice = hardware,
        };

    private static Campaign LiveCampaignProduct(int id, decimal basePrice, int productId) => new()
    {
        Id = id,
        Name = "Ekran hediyesi",
        Currency = "USD",
        IsActive = true,
        Version = 1,
        Tiers =
        [
            new CampaignTier
            {
                Id = id * 10,
                Name = "Bronz",
                BasePrice = basePrice,
                SortOrder = 1,
                Rewards = [Gift(id * 100 + 1, productId)],
            },
        ],
    };

    private static CampaignRewardOption Gift(int id, int productId) => new()
    {
        Id = id,
        ProductKind = CampaignProductKinds.CampaignProduct,
        ProductId = productId,
        RewardType = CampaignRewardTypes.Gift,
        IsActive = true,
    };

    private static CampaignProduct Screen(int id, string name, string? model, decimal price, string image) => new()
    {
        Id = id,
        Name = name,
        Model = model,
        ListPrice = price,
        ImageUrl = image,
        Category = "Ekran",
        IsActive = true,
    };
}
