using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Application.Engine;
using DisplayConfigurator.Application.Interfaces;
using DisplayConfigurator.Domain.Entities;
using DisplayConfigurator.Infrastructure.Services;
using DisplayConfigurator.Tests.Fakes;
using Xunit;

namespace DisplayConfigurator.Tests;

public class CampaignCalculationServiceTests
{
    [Fact]
    public async Task Evaluate_UsesHighestTierAndServerCatalogPrice()
    {
        var (svc, _, hardware) = CreateSut();
        hardware.MiniPcs[11] = new MiniPc { Id = 11, Name = "TBBox", Price = 400m, IsActive = true };

        var result = await svc.EvaluateAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 9000m,
            LaborCost = 1000m,
            CampaignId = 1,
            RewardOptionId = 102,
        }, requireReward: true);

        Assert.True(result.Qualified);
        Assert.Equal(10000m, result.NetSubtotal);
        Assert.Equal("Gümüş", result.Tier!.Name);
        Assert.Equal(400m, result.ListPrice);
        Assert.Equal(40m, result.DiscountAmount);
        Assert.Equal(360m, result.CustomerAmount);
        Assert.Equal(0m, result.GiftValue);
        Assert.DoesNotContain(result.EligibleRewards, r => r.Id == 201);
    }

    [Fact]
    public async Task Evaluate_GiftStoresValueAndZerosCustomerAmount()
    {
        var (svc, _, hardware) = CreateSut();
        hardware.MiniPcs[11] = new MiniPc { Id = 11, Name = "TBBox", Price = 400m, IsActive = true };

        var result = await svc.EvaluateAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 4000m,
            LaborCost = 200m,
            CampaignId = 1,
            RewardOptionId = 101,
        }, requireReward: true);

        Assert.Equal("Bronz", result.Tier!.Name);
        Assert.Equal(0m, result.CustomerAmount);
        Assert.Equal(400m, result.GiftValue);
        Assert.Equal("TBBox", result.ProductName);
    }

    [Fact]
    public async Task Evaluate_RejectsInactiveCatalogProduct()
    {
        var (svc, _, hardware) = CreateSut();
        hardware.MiniPcs[11] = new MiniPc { Id = 11, Name = "TBBox", Price = 400m, IsActive = false };

        var ex = await Assert.ThrowsAsync<CampaignException>(() => svc.EvaluateAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 4000m,
            LaborCost = 0m,
            CampaignId = 1,
            RewardOptionId = 101,
        }, requireReward: true));
        Assert.Contains("pasif", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Evaluate_DoesNotTrustMissingRewardWhenRequired()
    {
        var (svc, campaigns, hardware) = CreateSut();
        hardware.MiniPcs[11] = new MiniPc { Id = 11, Name = "TBBox", Price = 400m, IsActive = true };
        hardware.MiniPcs[12] = new MiniPc { Id = 12, Name = "OPS", Price = 500m, IsActive = true };
        campaigns.Seed(MultiRewardCampaign());

        await Assert.ThrowsAsync<CampaignException>(() => svc.EvaluateAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 4000m,
            LaborCost = 0m,
            CampaignId = 2,
        }, requireReward: true));
    }

    [Fact]
    public async Task Evaluate_AutoSelectsSingleRewardWhenRequired()
    {
        var (svc, _, hardware) = CreateSut();
        hardware.MiniPcs[11] = new MiniPc { Id = 11, Name = "TBBox", Price = 400m, IsActive = true };

        var result = await svc.EvaluateAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 4000m,
            LaborCost = 0m,
            CampaignId = 1,
        }, requireReward: true);

        Assert.True(result.Qualified);
        Assert.True(result.AutoSelected);
        Assert.Equal(101, result.SelectedReward!.Id);
    }

    [Fact]
    public async Task Evaluate_TryCampaign_PersistsFxRateOnSnapshot()
    {
        var (svc, campaigns, hardware) = CreateSut(usdTry: 40m);
        hardware.MiniPcs[11] = new MiniPc { Id = 11, Name = "TBBox", Price = 400m, IsActive = true };
        campaigns.Seed(TryCampaign());

        var snapshot = await svc.ApplyToQuoteAsync(
            quoteId: 9,
            revision: 1,
            userId: 3,
            customerKey: "bayi@example.com",
            request: new CampaignEvaluateRequestDto
            {
                HardwareSubtotal = 900m,
                LaborCost = 100m,
                CampaignId = 8,
                RewardOptionId = 801,
            });

        Assert.Equal(40m, snapshot.FxRate);
        Assert.Equal("TRY", snapshot.Currency);
        Assert.Equal(1000m, snapshot.NetSubtotal);
        Assert.Equal(8, snapshot.CampaignVersion);
        Assert.Equal("Kademeli TRY", snapshot.CampaignName);
        Assert.Equal("TBBox", snapshot.ProductName);
        Assert.Equal(40m, snapshot.DiscountAmount);
    }

    [Fact]
    public async Task ApplyToQuote_EnforcesTotalUsageLimit()
    {
        var (svc, campaigns, hardware) = CreateSut();
        hardware.MiniPcs[11] = new MiniPc { Id = 11, Name = "TBBox", Price = 400m, IsActive = true };
        var campaign = SampleCampaign();
        campaign.TotalUsageLimit = 1;
        campaigns.Seed(campaign);

        var request = new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 4000m,
            LaborCost = 0m,
            CampaignId = 1,
            RewardOptionId = 101,
        };
        await svc.ApplyToQuoteAsync(1, 1, 1, "a@x.com", request);
        var ex = await Assert.ThrowsAsync<CampaignException>(() =>
            svc.ApplyToQuoteAsync(2, 1, 1, "b@x.com", request));
        Assert.Contains("toplam kullanım", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task ApplyToQuote_SnapshotSurvivesCatalogDelete()
    {
        var (svc, campaigns, hardware) = CreateSut();
        hardware.MiniPcs[11] = new MiniPc { Id = 11, Name = "TBBox", Price = 400m, IsActive = true };
        var snapshot = await svc.ApplyToQuoteAsync(15, 1, 4, "c@x.com", new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 4000m,
            LaborCost = 0m,
            CampaignId = 1,
            RewardOptionId = 101,
        });
        hardware.MiniPcs.Remove(11);

        var stored = await campaigns.GetSnapshotAsync(15, 1);
        Assert.NotNull(stored);
        Assert.Equal("TBBox", stored!.ProductName);
        Assert.Equal(400m, stored.GiftValue);
        Assert.Equal(snapshot.ListPrice, stored.ListPrice);
    }

    [Fact]
    public async Task Preview_NoLiveCampaign_IsUnqualified()
    {
        var (svc, campaigns, _) = CreateSut();
        campaigns.Clear();
        campaigns.Seed(new Campaign { Id = 9, Name = "Pasif", IsActive = false, Tiers = [] });

        var result = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 44000m,
            LaborCost = 0m,
        });

        Assert.False(result.Qualified);
        Assert.Null(result.Campaign);
        Assert.Equal(44000m, result.NetSubtotal);
        Assert.Null(result.UpsellMessage);
    }

    [Fact]
    public async Task Preview_EachThreshold_SelectsOnlyHighestTier()
    {
        var (svc, campaigns, hardware) = CreateSut();
        SeedDecor(campaigns, hardware);

        var bronze = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 20000m,
            LaborCost = 0m,
        });
        Assert.Equal("20 inç", bronze.Tier!.Name);
        Assert.Equal(301, bronze.SelectedReward!.Id);
        Assert.Equal(0m, bronze.CustomerAmount);
        Assert.Equal(800m, bronze.GiftValue);

        var mid = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 55000m,
            LaborCost = 0m,
        });
        Assert.Equal("55 inç", mid.Tier!.Name);
        Assert.Equal("55 inç ekran", mid.ProductName);
        Assert.DoesNotContain(mid.EligibleRewards, r => r.Id == 301);

        var top = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 65000m,
            LaborCost = 0m,
        });
        Assert.Equal("65 inç", top.Tier!.Name);
        Assert.Equal("65 inç iiyama", top.ProductName);
        Assert.Null(top.UpsellMessage);
        Assert.Null(top.AmountToNextTier);
    }

    [Fact]
    public async Task Preview_UpgradeReplacesPreviousGift()
    {
        var (svc, campaigns, hardware) = CreateSut();
        SeedDecor(campaigns, hardware);

        var result = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 65000m,
            LaborCost = 0m,
            RewardOptionId = 302,
            PreviousTierId = 50,
        });

        Assert.Equal("upgrade", result.ChangeKind);
        Assert.Equal(303, result.SelectedReward!.Id);
        Assert.Equal("65 inç iiyama", result.ProductName);
        Assert.Contains("değiştirildi", result.ChangeMessage, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(result.EligibleRewards, r => r.Id == 302);
    }

    [Fact]
    public async Task Preview_DowngradeInvalidatesHigherTier_AndAsksNewSelection()
    {
        var (svc, campaigns, hardware) = CreateSut();
        SeedDecor(campaigns, hardware);

        var result = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 40000m,
            LaborCost = 4000m,
            RewardOptionId = 302,
            PreviousTierId = 50,
        });

        Assert.Equal(44000m, result.NetSubtotal);
        Assert.Equal("downgrade", result.ChangeKind);
        Assert.Equal("20 inç", result.Tier!.Name);
        Assert.Equal(301, result.SelectedReward!.Id);
        Assert.Contains("geçersiz", result.ChangeMessage, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("$50.000", result.ChangeMessage);
        Assert.Equal(6000m, result.AmountToNextTier);
        Assert.Contains("55 inç ekran HEDİYE", result.UpsellMessage);
        Assert.Contains("$20.000", result.UpsellMessage);
        Assert.Contains("$6.000", result.UpsellMessage);
        Assert.Contains("$44.000", result.UpsellMessage);
        Assert.Contains("Teklif tutarınız", result.UpsellMessage);
    }

    [Fact]
    public async Task Preview_MultiOptionRequiresUserChoice()
    {
        var (svc, campaigns, hardware) = CreateSut();
        hardware.MiniPcs[11] = new MiniPc { Id = 11, Name = "TBBox", Price = 400m, IsActive = true };
        hardware.MiniPcs[12] = new MiniPc { Id = 12, Name = "OPS", Price = 500m, IsActive = true };
        campaigns.Seed(MultiRewardCampaign());

        var result = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 4000m,
            LaborCost = 0m,
            CampaignId = 2,
        });

        Assert.True(result.Qualified);
        Assert.True(result.NeedsRewardSelection);
        Assert.Null(result.SelectedReward);
        Assert.Equal(2, result.RewardChoices.Count);
        Assert.Contains(result.RewardChoices, r => r.ProductName == "OPS" && r.RewardType == CampaignRewardTypes.Gift);
    }

    [Fact]
    public async Task Preview_SingleOptionAutoSelects()
    {
        var (svc, campaigns, hardware) = CreateSut();
        SeedDecor(campaigns, hardware);

        var result = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 20000m,
            LaborCost = 0m,
        });

        Assert.True(result.AutoSelected);
        Assert.False(result.NeedsRewardSelection);
        Assert.Equal(301, result.SelectedReward!.Id);
        Assert.Equal("20 inç ekran", result.ProductName);
    }

    [Fact]
    public async Task Snapshot_IgnoresLaterCatalogRename()
    {
        var (svc, campaigns, hardware) = CreateSut();
        SeedDecor(campaigns, hardware);
        var snapshot = await svc.ApplyToQuoteAsync(40, 1, 8, "d@x.com", new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 55000m,
            LaborCost = 0m,
            CampaignId = 4,
            RewardOptionId = 302,
        });
        hardware.MiniPcs[22] = new MiniPc { Id = 22, Name = "Yeni ad", Price = 1m, IsActive = true };

        var stored = await svc.GetSnapshotAsync(40, 1);
        Assert.NotNull(stored);
        Assert.Equal("55 inç ekran", stored!.ProductName);
        Assert.Equal(snapshot.GiftValue, stored.GiftValue);
        Assert.Equal(55000m, stored.NetSubtotal);
        Assert.Equal(4, stored.CampaignVersion);
    }

    private static void SeedDecor(InMemoryCampaignRepository campaigns, InMemoryHardwareCatalogRepository hardware)
    {
        campaigns.Clear();
        hardware.MiniPcs[21] = new MiniPc { Id = 21, Name = "20 inç ekran", Price = 800m, IsActive = true };
        hardware.MiniPcs[22] = new MiniPc { Id = 22, Name = "55 inç ekran", Price = 1200m, IsActive = true };
        hardware.MiniPcs[23] = new MiniPc { Id = 23, Name = "65 inç iiyama", Price = 1800m, IsActive = true };
        campaigns.Seed(DecorCampaign());
    }

    private static Campaign MultiRewardCampaign() => new()
    {
        Id = 2,
        Name = "Çoklu ödül",
        Currency = "USD",
        IsActive = true,
        Version = 1,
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
    };

    private static Campaign DecorCampaign() => new()
    {
        Id = 4,
        Name = "DecorLED 2026",
        Currency = "USD",
        IsActive = true,
        Version = 4,
        Tiers =
        [
            new CampaignTier
            {
                Id = 20,
                Name = "20 inç",
                BasePrice = 20000m,
                SortOrder = 1,
                Rewards =
                [
                    new CampaignRewardOption
                    {
                        Id = 301,
                        ProductKind = CampaignProductKinds.MiniPc,
                        ProductId = 21,
                        RewardType = CampaignRewardTypes.Gift,
                        IsActive = true,
                    },
                ],
            },
            new CampaignTier
            {
                Id = 50,
                Name = "55 inç",
                BasePrice = 50000m,
                SortOrder = 2,
                Rewards =
                [
                    new CampaignRewardOption
                    {
                        Id = 302,
                        ProductKind = CampaignProductKinds.MiniPc,
                        ProductId = 22,
                        RewardType = CampaignRewardTypes.Gift,
                        IsActive = true,
                    },
                ],
            },
            new CampaignTier
            {
                Id = 65,
                Name = "65 inç",
                BasePrice = 65000m,
                SortOrder = 3,
                Rewards =
                [
                    new CampaignRewardOption
                    {
                        Id = 303,
                        ProductKind = CampaignProductKinds.MiniPc,
                        ProductId = 23,
                        RewardType = CampaignRewardTypes.Gift,
                        IsActive = true,
                    },
                ],
            },
        ],
    };

    private static (CampaignCalculationService Svc, InMemoryCampaignRepository Campaigns, InMemoryHardwareCatalogRepository Hardware)
        CreateSut(decimal? usdTry = null)
    {
        var campaigns = new InMemoryCampaignRepository();
        campaigns.Seed(SampleCampaign());
        var cabins = new InMemoryCabinRepository();
        var hardware = new InMemoryHardwareCatalogRepository();
        var lookup = new CampaignProductLookup(cabins, hardware);
        IUsdTryRateSource? fx = usdTry is > 0 ? new FixedUsdTryRateSource(usdTry.Value) : null;
        var svc = new CampaignCalculationService(campaigns, lookup, fx);
        return (svc, campaigns, hardware);
    }

    private static Campaign SampleCampaign() => new()
    {
        Id = 1,
        Name = "Kademeli 2026",
        Currency = "USD",
        IsActive = true,
        Version = 3,
        Tiers =
        [
            new CampaignTier
            {
                Id = 10,
                Name = "Bronz",
                BasePrice = 1000m,
                SortOrder = 1,
                Rewards =
                [
                    new CampaignRewardOption
                    {
                        Id = 101,
                        ProductKind = CampaignProductKinds.MiniPc,
                        ProductId = 11,
                        RewardType = CampaignRewardTypes.Gift,
                        IsActive = true,
                    },
                ],
            },
            new CampaignTier
            {
                Id = 20,
                Name = "Gümüş",
                BasePrice = 5000m,
                SortOrder = 2,
                Rewards =
                [
                    new CampaignRewardOption
                    {
                        Id = 102,
                        ProductKind = CampaignProductKinds.MiniPc,
                        ProductId = 11,
                        RewardType = CampaignRewardTypes.Discount,
                        DiscountType = CampaignDiscountTypes.Percentage,
                        DiscountValue = 10m,
                        IsActive = true,
                    },
                ],
            },
            new CampaignTier
            {
                Id = 30,
                Name = "Altın",
                BasePrice = 20000m,
                SortOrder = 3,
                Rewards =
                [
                    new CampaignRewardOption
                    {
                        Id = 201,
                        ProductKind = CampaignProductKinds.MiniPc,
                        ProductId = 11,
                        RewardType = CampaignRewardTypes.Discount,
                        DiscountType = CampaignDiscountTypes.FixedAmount,
                        DiscountValue = 100m,
                        IsActive = true,
                    },
                ],
            },
        ],
    };

    private static Campaign TryCampaign() => new()
    {
        Id = 8,
        Name = "Kademeli TRY",
        Currency = "TRY",
        IsActive = true,
        Version = 8,
        Tiers =
        [
            new CampaignTier
            {
                Id = 80,
                Name = "TRY Bronz",
                BasePrice = 35000m,
                SortOrder = 1,
                Rewards =
                [
                    new CampaignRewardOption
                    {
                        Id = 801,
                        ProductKind = CampaignProductKinds.MiniPc,
                        ProductId = 11,
                        RewardType = CampaignRewardTypes.Discount,
                        DiscountType = CampaignDiscountTypes.Percentage,
                        DiscountValue = 10m,
                        IsActive = true,
                    },
                ],
            },
        ],
    };

    private sealed class FixedUsdTryRateSource : IUsdTryRateSource
    {
        private readonly decimal _rate;
        public FixedUsdTryRateSource(decimal rate) => _rate = rate;
        public Task<decimal?> TryGetAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<decimal?>(_rate);
    }
}
