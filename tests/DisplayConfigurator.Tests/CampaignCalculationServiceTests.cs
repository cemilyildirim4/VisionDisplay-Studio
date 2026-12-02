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
        var (svc, _, hardware) = CreateSut();
        hardware.MiniPcs[11] = new MiniPc { Id = 11, Name = "TBBox", Price = 400m, IsActive = true };

        await Assert.ThrowsAsync<CampaignException>(() => svc.EvaluateAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 4000m,
            LaborCost = 0m,
            CampaignId = 1,
        }, requireReward: true));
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
