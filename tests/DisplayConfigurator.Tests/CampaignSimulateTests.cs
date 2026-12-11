using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Application.Engine;
using DisplayConfigurator.Domain.Entities;
using DisplayConfigurator.Infrastructure.Services;
using DisplayConfigurator.Tests.Fakes;
using Xunit;

namespace DisplayConfigurator.Tests;

public class CampaignSimulateTests
{
    [Fact]
    public async Task Simulate_DoesNotWriteUsageQuoteOrPdf()
    {
        var (svc, campaigns, hardware) = CreateSut();
        hardware.MiniPcs[31] = Pc(31, "Hediye", 200m);
        campaigns.Seed(LiveGift(5, 10000m, 31));

        var preview = FakePreview(10000m, 0m, cols: 5, rows: 20);
        var first = await svc.SimulateAllAsync(preview, null);
        var second = await svc.SimulateAllAsync(preview, null);

        Assert.Equal(0, await campaigns.CountUsagesAsync(5));
        Assert.Null(await campaigns.GetSnapshotAsync(1, 1));
        Assert.Equal(10000m, first.ExVatTotal);
        Assert.Equal(0m, first.VatRate);
        Assert.Equal(0m, first.VatAmount);
        Assert.Equal(first.ExVatTotal, first.GrandTotal);
        Assert.Equal(100, first.PanelCount);
        Assert.Equal(first.SuggestedCampaignId, second.SuggestedCampaignId);
        Assert.Contains(CampaignSimulateResultDto.DefaultVatNote, first.VatNote);
    }

    [Theory]
    [InlineData(9000, false, "Birinci")]
    [InlineData(10000, true, "Birinci")]
    [InlineData(20000, true, "İkinci")]
    [InlineData(44000, true, "İkinci")]
    [InlineData(50000, true, "Üçüncü")]
    [InlineData(100000, true, "Beşinci")]
    public async Task Simulate_MatchesCampaignEngineTiers(decimal net, bool qualified, string tier)
    {
        var (svc, campaigns, hardware) = CreateSut();
        SeedFiveTier(campaigns, hardware);

        var result = await svc.SimulateAllAsync(FakePreview(net, 0m), null);
        var item = result.Campaigns.Single(c => c.Id == 5);
        Assert.Equal(qualified, item.Qualified);
        Assert.Equal(qualified ? tier : null, item.TierName);
        Assert.Equal(qualified ? 5 : (int?)null, result.SuggestedCampaignId);
        if (!qualified)
            Assert.False(string.IsNullOrWhiteSpace(item.Reason));
        if (net == 44000m)
        {
            Assert.Equal(6000m, item.AmountToNextTier);
            Assert.False(string.IsNullOrWhiteSpace(item.UpsellMessage ?? item.Reason));
        }
        if (net == 100000m)
            Assert.Null(item.AmountToNextTier);
    }

    [Fact]
    public async Task Simulate_ListsExpiredInactiveArchivedWithReasons()
    {
        var (svc, campaigns, hardware) = CreateSut();
        hardware.MiniPcs[31] = Pc(31, "Hediye", 200m);
        campaigns.Seed(LiveGift(1, 1000m, 31));
        campaigns.Seed(new Campaign
        {
            Id = 2,
            Name = "Pasif",
            Currency = "USD",
            IsActive = false,
            Tiers = [GiftTier(20, "Bronz", 1000m, 201, 31)],
        });
        campaigns.Seed(new Campaign
        {
            Id = 3,
            Name = "Süresi doldu",
            Currency = "USD",
            IsActive = true,
            EndsAt = DateTime.UtcNow.AddMinutes(-1),
            Tiers = [GiftTier(30, "Bronz", 1000m, 301, 31)],
        });
        var archived = LiveGift(4, 1000m, 31);
        archived.Name = "Arşiv";
        campaigns.Seed(archived);
        await campaigns.ArchiveAsync(4, 1);

        var result = await svc.SimulateAllAsync(FakePreview(5000m, 0m), null);
        Assert.True(result.Campaigns.Single(c => c.Id == 1).Qualified);
        Assert.Equal("Kampanya pasif.", result.Campaigns.Single(c => c.Id == 2).Reason);
        Assert.Equal("Kampanya süresi doldu.", result.Campaigns.Single(c => c.Id == 3).Reason);
        Assert.Equal("Kampanya arşivlenmiş.", result.Campaigns.Single(c => c.Id == 4).Reason);
        Assert.False(result.Campaigns.Single(c => c.Id == 2).IsLive);
        Assert.Equal(1, result.SuggestedCampaignId);
    }

    [Fact]
    public async Task Simulate_MultiRewardAndMissingCatalog()
    {
        var (svc, campaigns, hardware) = CreateSut();
        hardware.MiniPcs[11] = Pc(11, "A", 400m);
        hardware.MiniPcs[12] = Pc(12, "B", 500m);
        campaigns.Seed(new Campaign
        {
            Id = 2,
            Name = "Çoklu",
            Currency = "USD",
            IsActive = true,
            Tiers =
            [
                new CampaignTier
                {
                    Id = 40,
                    Name = "Bronz",
                    BasePrice = 1000m,
                    SortOrder = 1,
                    Rewards =
                    [
                        new CampaignRewardOption
                        {
                            Id = 401,
                            ProductKind = CampaignProductKinds.MiniPc,
                            ProductId = 11,
                            RewardType = CampaignRewardTypes.Gift,
                            IsActive = true,
                        },
                        new CampaignRewardOption
                        {
                            Id = 402,
                            ProductKind = CampaignProductKinds.MiniPc,
                            ProductId = 12,
                            RewardType = CampaignRewardTypes.Gift,
                            IsActive = true,
                        },
                    ],
                },
            ],
        });

        var needPick = await svc.SimulateAllAsync(FakePreview(4000m, 0m), null);
        var multi = needPick.Campaigns.Single();
        Assert.True(multi.Qualified);
        Assert.True(multi.NeedsRewardSelection);
        Assert.Equal(2, multi.RewardChoices.Count);

        var picked = await svc.SimulateAllAsync(FakePreview(4000m, 0m), 402);
        Assert.Equal("B", picked.Campaigns.Single().ProductName);
        Assert.False(picked.Campaigns.Single().NeedsRewardSelection);

        hardware.MiniPcs[31] = Pc(31, "Tek", 10m);
        campaigns.Seed(LiveGift(8, 1000m, 31));
        hardware.MiniPcs.Remove(31);
        var missing = await svc.SimulateAllAsync(FakePreview(4000m, 0m), null);
        var gone = missing.Campaigns.Single(c => c.Id == 8);
        Assert.True(string.IsNullOrWhiteSpace(gone.ProductName));
        Assert.False(string.IsNullOrWhiteSpace(gone.Reason));
    }

    [Fact]
    public async Task Simulate_UsageLimitFlag_DoesNotConsume()
    {
        var (svc, campaigns, hardware) = CreateSut();
        hardware.MiniPcs[31] = Pc(31, "Hediye", 200m);
        var campaign = LiveGift(5, 1000m, 31);
        campaign.TotalUsageLimit = 1;
        campaigns.Seed(campaign);
        await svc.ApplyToQuoteAsync(1, 1, 1, "a@x.com", new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 1000m,
            LaborCost = 0m,
            CampaignId = 5,
            RewardOptionId = 501,
        });

        var sim = await svc.SimulateAllAsync(FakePreview(2000m, 0m), 501);
        var item = sim.Campaigns.Single();
        Assert.True(item.Qualified);
        Assert.True(item.UsageLimitReached);
        Assert.Equal(1, await campaigns.CountUsagesAsync(5));
        Assert.Contains("Simülasyon kotayı tüketmez", item.Reason);
    }

    [Fact]
    public async Task Preview_MinAndHighGrid_UsesRealMatcher_MiniPcOptional()
    {
        var config = CreateConfigService(out _, out var hardware);
        hardware.MiniPcs[1] = new MiniPc
        {
            Id = 1,
            Name = "OPS Mini",
            Price = 250m,
            IsActive = true,
            MaxSupportedResolution = "3840x2160",
        };

        var min = await config.PreviewAsync(new CreateConfigurationDto
        {
            ProjectName = "Sim",
            CabinId = 1,
            Cols = 1,
            Rows = 1,
            HasMiniPc = false,
        });
        Assert.Equal(1, min.Cols * min.Rows);
        Assert.Contains(min.HardwareBreakdown, l => l.Key == "module" && l.Quantity == 1);
        Assert.Contains(min.HardwareBreakdown, l => l.Key == "miniPc" && l.Quantity == 0);
        Assert.Equal(min.HardwareSubtotal + min.LaborCost, min.TotalPrice);

        var high = await config.PreviewAsync(new CreateConfigurationDto
        {
            ProjectName = "Sim",
            CabinId = 1,
            Cols = 10,
            Rows = 10,
            HasMiniPc = true,
            MiniPcId = 1,
        });
        Assert.Equal(100, high.Cols * high.Rows);
        Assert.Contains(high.HardwareBreakdown, l => l.Key == "module" && l.Quantity == 100);
        Assert.Contains(high.HardwareBreakdown, l => l.Key == "miniPc" && l.Quantity == 1 && l.UnitPrice == 250m);
        Assert.True(high.HardwareBreakdown.Single(l => l.Key == "processor").Quantity >= 1);
        Assert.True(high.TotalPrice > min.TotalPrice);

        var empty = CreateConfigService(out _, out _, seedHardware: false);
        await Assert.ThrowsAsync<HardwareMatchException>(() => empty.PreviewAsync(new CreateConfigurationDto
        {
            ProjectName = "Sim",
            CabinId = 1,
            Cols = 2,
            Rows = 2,
        }));
    }

    private static ConfigurationResponseDto FakePreview(decimal hardware, decimal labor, int cols = 5, int rows = 20) =>
        new()
        {
            CabinId = 1,
            CabinModelName = "P2.5",
            Cols = cols,
            Rows = rows,
            HardwareSubtotal = hardware,
            LaborCost = labor,
            TotalPrice = hardware + labor,
            HardwareBreakdown =
            [
                new HardwareLineItemDto
                {
                    Key = "module",
                    Name = "P2.5",
                    Quantity = cols * rows,
                    UnitPrice = hardware > 0 ? CampaignCalculator.RoundMoney(hardware / (cols * rows)) : 0m,
                    LineTotal = hardware,
                },
            ],
        };

    private static (CampaignCalculationService Svc, InMemoryCampaignRepository Campaigns, InMemoryHardwareCatalogRepository Hardware)
        CreateSut()
    {
        var campaigns = new InMemoryCampaignRepository();
        var hardware = new InMemoryHardwareCatalogRepository();
        var lookup = new CampaignProductLookup(new InMemoryCabinRepository(), hardware);
        return (new CampaignCalculationService(campaigns, lookup), campaigns, hardware);
    }

    internal static ConfigurationService CreateConfigService(
        out InMemoryCabinRepository cabins,
        out InMemoryHardwareCatalogRepository hardware,
        bool seedHardware = true)
    {
        cabins = new InMemoryCabinRepository();
        cabins.Seed(new Cabin
        {
            Id = 1,
            ModelCode = "P2.5-CABINET",
            ProductType = "CABINET",
            DefaultModulesPerCard = 10,
            Price = 1000m,
            WidthMm = 500,
            HeightMm = 500,
            PixelWidth = 200,
            PixelHeight = 200,
            WeightKg = 6.5m,
            PowerTypicalWatts = 200m,
            PowerMaxWatts = 600m,
            SupplyVoltage = 5m,
        });
        hardware = new InMemoryHardwareCatalogRepository();
        if (seedHardware)
        {
            hardware.PowerSupplies[1] = new PowerSupply
            {
                Id = 1,
                Name = "PSU",
                Price = 0m,
                IsActive = true,
                OutputVoltage = 5m,
                MaxPowerOutputWatt = 4000m,
                Amperage = 800m,
                EfficiencyRatio = 1m,
            };
            hardware.ReceivingCards[1] = new ReceivingCard
            {
                Id = 1,
                Name = "Card",
                Price = 0m,
                IsActive = true,
                MaxPixelWidth = 1920,
                MaxPixelHeight = 1080,
            };
            hardware.Processors[1] = new Processor
            {
                Id = 1,
                Name = "VX1000",
                Price = 0m,
                IsActive = true,
                EthernetPortCount = 10,
                MaxPixelCapacityPerPort = 650_000,
                MaxPortWidth = 4096,
                MaxPortHeight = 4096,
            };
            hardware.PatchCables[1] = new PatchCable
            {
                Id = 1,
                Name = "Cat6",
                Price = 0m,
                IsActive = true,
                CableType = "Cat6",
                ConnectorType = "RJ45",
                LengthMeters = 1m,
            };
        }

        return new ConfigurationService(
            new InMemoryConfigurationRepository(),
            cabins,
            hardware,
            new InMemorySystemSettingsRepository(),
            new StubPdf());
    }

    private sealed class StubPdf : DisplayConfigurator.Application.Interfaces.IPdfReportService
    {
        public byte[] Generate(
            ConfigurationResponseDto config,
            PdfReportExtras? extras = null,
            Cabin? cabin = null,
            PdfReportKind kind = PdfReportKind.Client) =>
            throw new InvalidOperationException("Simülasyon PDF üretmez.");
    }

    private static void SeedFiveTier(InMemoryCampaignRepository campaigns, InMemoryHardwareCatalogRepository hardware)
    {
        hardware.MiniPcs[31] = Pc(31, "10k", 199m);
        hardware.MiniPcs[32] = Pc(32, "20k", 250m);
        hardware.MiniPcs[33] = Pc(33, "50k", 100m);
        hardware.MiniPcs[35] = Pc(35, "100k", 400m);
        campaigns.Seed(new Campaign
        {
            Id = 5,
            Name = "5 kademe",
            Currency = "USD",
            IsActive = true,
            Tiers =
            [
                GiftTier(51, "Birinci", 10000m, 501, 31),
                GiftTier(52, "İkinci", 20000m, 502, 32),
                new CampaignTier
                {
                    Id = 53,
                    Name = "Üçüncü",
                    BasePrice = 50000m,
                    SortOrder = 3,
                    Rewards =
                    [
                        new CampaignRewardOption
                        {
                            Id = 503,
                            ProductKind = CampaignProductKinds.MiniPc,
                            ProductId = 33,
                            RewardType = CampaignRewardTypes.Discount,
                            DiscountType = CampaignDiscountTypes.Percentage,
                            DiscountValue = 10m,
                            IsActive = true,
                        },
                    ],
                },
                GiftTier(54, "Dördüncü", 60000m, 504, 35),
                GiftTier(55, "Beşinci", 100000m, 505, 35),
            ],
        });
    }

    private static Campaign LiveGift(int id, decimal basePrice, int productId) => new()
    {
        Id = id,
        Name = "Canlı",
        Currency = "USD",
        IsActive = true,
        Version = 1,
        Tiers = [GiftTier(id * 10, "Bronz", basePrice, id * 100 + 1, productId)],
    };

    private static CampaignTier GiftTier(int id, string name, decimal basePrice, int rewardId, int productId) => new()
    {
        Id = id,
        Name = name,
        BasePrice = basePrice,
        SortOrder = id,
        Rewards =
        [
            new CampaignRewardOption
            {
                Id = rewardId,
                ProductKind = CampaignProductKinds.MiniPc,
                ProductId = productId,
                RewardType = CampaignRewardTypes.Gift,
                IsActive = true,
            },
        ],
    };

    private static MiniPc Pc(int id, string name, decimal price) => new()
    {
        Id = id,
        Name = name,
        Price = price,
        IsActive = true,
    };
}
