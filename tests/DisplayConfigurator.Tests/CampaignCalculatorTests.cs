using DisplayConfigurator.Application.Engine;
using DisplayConfigurator.Domain.Entities;
using Xunit;

namespace DisplayConfigurator.Tests;

public class CampaignCalculatorTests
{
    [Fact]
    public void NetSubtotal_IsHardwarePlusLabor_ExVatAndGift()
    {
        Assert.Equal(12500.50m, CampaignCalculator.NetSubtotal(12000.25m, 500.25m));
    }

    [Fact]
    public void NetSubtotal_RejectsNegative()
    {
        Assert.Throws<CampaignException>(() => CampaignCalculator.NetSubtotal(-1m, 0m));
        Assert.Throws<CampaignException>(() => CampaignCalculator.NetSubtotal(0m, -0.01m));
    }

    [Fact]
    public void Gift_CustomerPaysZero_AndStoresCatalogValue()
    {
        var option = new CampaignRewardOption
        {
            RewardType = CampaignRewardTypes.Gift,
            ProductKind = CampaignProductKinds.MiniPc,
            ProductId = 7,
        };
        var reward = CampaignCalculator.ComputeReward(option, 450.00m);
        Assert.Equal(CampaignRewardTypes.Gift, reward.RewardType);
        Assert.Equal(0m, reward.CustomerAmount);
        Assert.Equal(450.00m, reward.GiftValue);
        Assert.Equal(450.00m, reward.DiscountAmount);
    }

    [Fact]
    public void ProductDiscount_CustomerPaysRemainderOfCatalogPrice()
    {
        var option = new CampaignRewardOption
        {
            RewardType = CampaignRewardTypes.Discount,
            ProductId = 11,
            DiscountType = CampaignDiscountTypes.Percentage,
            DiscountValue = 50m,
        };
        var reward = CampaignCalculator.ComputeReward(option, 400m);
        Assert.True(CampaignCalculator.IsProductDiscount(option));
        Assert.False(CampaignCalculator.IsQuoteDiscount(option));
        Assert.Equal(200m, reward.DiscountAmount);
        Assert.Equal(200m, reward.CustomerAmount);
        Assert.Equal("Iiyama 43 %50 indirimli", CampaignCalculator.DescribeReward(option, "Iiyama 43"));
    }

    [Fact]
    public void QuoteDiscount_HasNoProduct()
    {
        var option = new CampaignRewardOption
        {
            RewardType = CampaignRewardTypes.Discount,
            ProductId = 0,
            DiscountType = CampaignDiscountTypes.Percentage,
            DiscountValue = 10m,
        };
        Assert.True(CampaignCalculator.IsQuoteDiscount(option));
        Assert.Equal("Toplam tutardan %10 indirim", CampaignCalculator.DescribeReward(option, null));
        var reward = CampaignCalculator.ComputeReward(option, 5000m);
        Assert.Equal(500m, reward.DiscountAmount);
        Assert.Equal(4500m, reward.CustomerAmount);
    }

    [Fact]
    public void PercentDiscount_UsesCatalogPrice()
    {
        var option = new CampaignRewardOption
        {
            RewardType = CampaignRewardTypes.Discount,
            DiscountType = CampaignDiscountTypes.Percentage,
            DiscountValue = 10m,
        };
        var reward = CampaignCalculator.ComputeReward(option, 200m);
        Assert.Equal(20m, reward.DiscountAmount);
        Assert.Equal(180m, reward.CustomerAmount);
        Assert.Equal(0m, reward.GiftValue);
        Assert.Equal(10m, reward.DiscountRate);
    }

    [Fact]
    public void FixedDiscount_CannotExceedCatalogPrice_OrGoNegative()
    {
        var option = new CampaignRewardOption
        {
            RewardType = CampaignRewardTypes.Discount,
            DiscountType = CampaignDiscountTypes.FixedAmount,
            DiscountValue = 250m,
        };
        var reward = CampaignCalculator.ComputeReward(option, 200m);
        Assert.Equal(200m, reward.DiscountAmount);
        Assert.Equal(0m, reward.CustomerAmount);
    }

    [Fact]
    public void PercentDiscount_RejectsOver100()
    {
        var option = new CampaignRewardOption
        {
            RewardType = CampaignRewardTypes.Discount,
            DiscountType = CampaignDiscountTypes.Percentage,
            DiscountValue = 101m,
        };
        Assert.Throws<CampaignException>(() => CampaignCalculator.ComputeReward(option, 100m));
    }

    [Fact]
    public void SelectHighestTier_PicksOnlyTheBestMatch()
    {
        var tiers = new[]
        {
            Tier(1, "Bronz", 1000m, 1),
            Tier(2, "Gümüş", 5000m, 2),
            Tier(3, "Altın", 10000m, 3),
        };
        var selected = CampaignCalculator.SelectHighestTier(tiers, 6000m, "USD", null);
        Assert.NotNull(selected);
        Assert.Equal(2, selected!.Id);
        Assert.Equal("Gümüş", selected.Name);
    }

    [Fact]
    public void SelectHighestTier_DoesNotQualifyBelowBase()
    {
        var tiers = new[] { Tier(1, "Bronz", 1000m, 1) };
        Assert.Null(CampaignCalculator.SelectHighestTier(tiers, 999.99m, "USD", null));
    }

    [Fact]
    public void SelectNextHigherTier_ReturnsNearestUnreachedBase()
    {
        var tiers = new[]
        {
            Tier(1, "20k", 20000m, 1),
            Tier(2, "50k", 50000m, 2),
            Tier(3, "65k", 65000m, 3),
        };
        var next = CampaignCalculator.SelectNextHigherTier(tiers, 44000m, "USD", null);
        Assert.NotNull(next);
        Assert.Equal(2, next!.Id);
        Assert.Equal(6000m, CampaignCalculator.RemainingToTier(44000m, 50000m));
        Assert.Null(CampaignCalculator.SelectNextHigherTier(tiers, 65000m, "USD", null));
    }

    [Fact]
    public void BuildUpsellMessage_HidesAtTopTier_AndUsesCurrentBase()
    {
        var next = Tier(2, "55 inç", 50000m, 2);
        var msg = CampaignCalculator.BuildUpsellMessage(true, 20000m, next, 6000m, "55 inç ekran");
        Assert.Equal(
            "Şu an $20.000 kampanyasına hak kazandınız! Teklifinize $6.000 daha eklerseniz 55 inç ekran HEDİYE fırsatını yakalayabilirsiniz.",
            msg);
        Assert.Equal(
            "Teklif tutarınız $44.000. Şu an $20.000 kampanyasına hak kazandınız! Teklifinize $6.000 daha eklerseniz 55 inç ekran HEDİYE fırsatını yakalayabilirsiniz.",
            CampaignCalculator.BuildUpsellMessage(true, 20000m, next, 6000m, "55 inç ekran", 44000m));
        Assert.StartsWith(
            "Teklif tutarınız $9.000.",
            CampaignCalculator.BuildUpsellMessage(false, null, next, 41000m, "55 inç ekran", 9000m));
        Assert.Null(CampaignCalculator.BuildUpsellMessage(true, 65000m, null, 0m, "65 inç"));
    }

    [Fact]
    public void TryCampaign_ConvertsBasePriceWithUsdTryRate()
    {
        var tiers = new[] { Tier(1, "TRY eşik", 40000m, 1) };
        var selected = CampaignCalculator.SelectHighestTier(tiers, 1000m, "TRY", 40m);
        Assert.NotNull(selected);
        Assert.Null(CampaignCalculator.SelectHighestTier(tiers, 999m, "TRY", 40m));
    }

    [Fact]
    public void IsLive_RespectsArchiveActiveAndDates()
    {
        var now = new DateTime(2026, 6, 1, 0, 0, 0, DateTimeKind.Utc);
        var live = new Campaign { IsActive = true, StartsAt = now.AddDays(-1), EndsAt = now.AddDays(1) };
        Assert.True(CampaignCalculator.IsLive(live, now));
        Assert.False(CampaignCalculator.IsLive(new Campaign { IsActive = false }, now));
        Assert.False(CampaignCalculator.IsLive(new Campaign { IsActive = true, IsArchived = true }, now));
        Assert.False(CampaignCalculator.IsLive(new Campaign { IsActive = true, StartsAt = now.AddDays(1) }, now));
        Assert.False(CampaignCalculator.IsLive(new Campaign { IsActive = true, EndsAt = now.AddSeconds(-1) }, now));
        Assert.Equal("Kampanya pasif.", CampaignCalculator.NotLiveReason(new Campaign { IsActive = false }, now));
        Assert.Equal("Kampanya arşivlenmiş.", CampaignCalculator.NotLiveReason(new Campaign { IsActive = true, IsArchived = true }, now));
        Assert.Equal("Kampanya henüz başlamadı.", CampaignCalculator.NotLiveReason(new Campaign { IsActive = true, StartsAt = now.AddDays(1) }, now));
        Assert.Equal("Kampanya süresi doldu.", CampaignCalculator.NotLiveReason(new Campaign { IsActive = true, EndsAt = now.AddSeconds(-1) }, now));
        Assert.Null(CampaignCalculator.NotLiveReason(live, now));
        Assert.Equal("ended", CampaignCalculator.LiveStatus(new Campaign { IsActive = true, EndsAt = now.AddSeconds(-1) }, now));
    }

    [Fact]
    public void NormalizeCurrency_RejectsUnknown()
    {
        Assert.Equal("USD", CampaignCalculator.NormalizeCurrency("usd"));
        Assert.Equal("TRY", CampaignCalculator.NormalizeCurrency("try"));
        Assert.Throws<CampaignException>(() => CampaignCalculator.NormalizeCurrency("EUR"));
    }

    private static CampaignTier Tier(int id, string name, decimal basePrice, int sort) => new()
    {
        Id = id,
        Name = name,
        BasePrice = basePrice,
        SortOrder = sort,
    };
}
