using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Reflection;
using System.Text;
using System.Text.Json;
using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Application.Engine;
using DisplayConfigurator.Domain.Entities;
using DisplayConfigurator.Infrastructure.Pdf;
using DisplayConfigurator.Infrastructure.Services;
using DisplayConfigurator.Tests.Fakes;
using QuestPDF.Infrastructure;
using Xunit;

namespace DisplayConfigurator.Tests;

/// <summary>
/// Aşama 5: kademe, ödül, upsell, teklif, snapshot, gizlilik, PDF ve kullanım limiti.
/// Stok tablosu yoktur; sahte stok düşümü yapılmaz.
/// </summary>
public class CampaignStage5Tests
{
    static CampaignStage5Tests()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    [Theory]
    [InlineData(9000, false, null)]
    [InlineData(10000, true, "Birinci")]
    [InlineData(20000, true, "İkinci")]
    [InlineData(44000, true, "İkinci")]
    [InlineData(50000, true, "Üçüncü")]
    [InlineData(60000, true, "Dördüncü")]
    [InlineData(100000, true, "Beşinci")]
    public async Task FiveTiers_SelectHighestOnly(decimal net, bool qualified, string? tier)
    {
        var (svc, _, _) = CreateFiveTier();
        var result = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = net,
            LaborCost = 0m,
            CampaignId = 5,
        });

        Assert.Equal(net, result.NetSubtotal);
        Assert.Equal(qualified, result.Qualified);
        Assert.Equal(tier, result.Tier?.Name);
        if (qualified)
            Assert.DoesNotContain(result.EligibleRewards, r => r.Id != result.SelectedReward!.Id && r.Id < 500);
    }

    [Fact]
    public async Task Reward_Gift_Percent_Fixed_Multi_AndMissingCatalog()
    {
        var (svc, campaigns, hardware) = CreateFiveTier();

        var gift = await svc.EvaluateAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 10000m,
            LaborCost = 0m,
            CampaignId = 5,
            RewardOptionId = 501,
        }, requireReward: true);
        Assert.Equal(CampaignRewardTypes.Gift, gift.RewardType);
        Assert.Equal(0m, gift.CustomerAmount);
        Assert.Equal("10k hediye", gift.ProductName);
        Assert.Equal(gift.ListPrice, gift.GiftValue);

        var percent = await svc.EvaluateAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 50000m,
            LaborCost = 0m,
            CampaignId = 5,
            RewardOptionId = 503,
        }, requireReward: true);
        Assert.Equal(CampaignDiscountTypes.Percentage, percent.DiscountType);
        Assert.Equal(10m, percent.DiscountRate);
        Assert.Equal(90m, percent.CustomerAmount);
        Assert.Equal(10m, percent.DiscountAmount);

        var fixedAmt = await svc.EvaluateAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 60000m,
            LaborCost = 0m,
            CampaignId = 5,
            RewardOptionId = 504,
        }, requireReward: true);
        Assert.Equal(CampaignDiscountTypes.FixedAmount, fixedAmt.DiscountType);
        Assert.Equal(100m, fixedAmt.DiscountAmount);
        Assert.Equal(50m, fixedAmt.CustomerAmount);

        hardware.MiniPcs[11] = new MiniPc { Id = 11, Name = "A", Price = 400m, IsActive = true };
        hardware.MiniPcs[12] = new MiniPc { Id = 12, Name = "B", Price = 500m, IsActive = true };
        campaigns.Seed(MultiRewardCampaign());
        var multi = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 4000m,
            LaborCost = 0m,
            CampaignId = 2,
        });
        Assert.True(multi.NeedsRewardSelection);
        Assert.Equal(2, multi.RewardChoices.Count);

        hardware.MiniPcs.Remove(31);
        var missing = await Assert.ThrowsAsync<CampaignException>(() => svc.EvaluateAsync(
            new CampaignEvaluateRequestDto
            {
                HardwareSubtotal = 10000m,
                LaborCost = 0m,
                CampaignId = 5,
                RewardOptionId = 501,
            }, requireReward: true));
        Assert.Contains("katalogda bulunamadı", missing.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Upsell_RemainingNextReward_HiddenAtTop()
    {
        var (svc, _, _) = CreateFiveTier();

        var below = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 9000m,
            LaborCost = 0m,
            CampaignId = 5,
        });
        Assert.False(below.Qualified);
        Assert.Equal(1000m, below.AmountToNextTier);
        Assert.Equal("10k hediye", below.NextProductName);
        Assert.Contains("10k hediye", below.UpsellMessage);
        Assert.Contains("Teklif tutarınız $9.000", below.UpsellMessage);

        var mid = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 44000m,
            LaborCost = 0m,
            CampaignId = 5,
        });
        Assert.Equal("İkinci", mid.Tier!.Name);
        Assert.Equal(6000m, mid.AmountToNextTier);
        Assert.Contains("$6.000", mid.UpsellMessage);
        Assert.Contains("50k indirim", mid.UpsellMessage);
        Assert.Contains("Teklif tutarınız $44.000", mid.UpsellMessage);

        var top = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 100000m,
            LaborCost = 0m,
            CampaignId = 5,
        });
        Assert.Equal("Beşinci", top.Tier!.Name);
        Assert.Null(top.AmountToNextTier);
        Assert.Null(top.UpsellMessage);
        Assert.Null(top.NextTier);
    }

    [Fact]
    public async Task Quote_AmountChange_DraftSentAccepted()
    {
        var (svc, _, _) = CreateFiveTier();

        var up = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 50000m,
            LaborCost = 0m,
            CampaignId = 5,
            PreviousTierId = 52,
            RewardOptionId = 502,
        });
        Assert.Equal("upgrade", up.ChangeKind);
        Assert.Equal("Üçüncü", up.Tier!.Name);

        var down = await svc.PreviewForQuoteAsync(new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 20000m,
            LaborCost = 0m,
            CampaignId = 5,
            PreviousTierId = 53,
            RewardOptionId = 503,
        });
        Assert.Equal("downgrade", down.ChangeKind);
        Assert.Equal("İkinci", down.Tier!.Name);

        Assert.Equal(1, QuoteCampaignGuard.NextRevision(null));
        Assert.Equal(2, QuoteCampaignGuard.NextRevision(new Quote { Revision = 1, Status = QuoteCampaignGuard.Pending }));
        Assert.Null(QuoteCampaignGuard.BlockCampaignApply(
            new Quote { Status = QuoteCampaignGuard.Pending }, isAdmin: false, confirmAcceptedRevision: false));
        Assert.Equal(
            QuoteCampaignGuard.AcceptedLockedMessage,
            QuoteCampaignGuard.BlockCampaignApply(
                new Quote { Status = QuoteCampaignGuard.Accepted }, isAdmin: false, confirmAcceptedRevision: false));
    }

    [Fact]
    public async Task Snapshot_SurvivesCampaignArchivePriceChangeAndDelete()
    {
        var (svc, campaigns, hardware) = CreateFiveTier();
        var snapshot = await svc.ApplyToQuoteAsync(70, 1, 3, "bayi@x.com", new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 20000m,
            LaborCost = 0m,
            CampaignId = 5,
            RewardOptionId = 502,
        });
        Assert.Equal("20k hediye", snapshot.ProductName);
        Assert.Equal(250m, snapshot.GiftValue);
        Assert.Equal(0m, snapshot.CustomerAmount);

        var live = await campaigns.GetByIdAsync(5);
        live!.Name = "Yeni isim";
        var renamed = await campaigns.UpdateAsync(Clone(live), live.Version);
        Assert.NotNull(renamed);
        hardware.MiniPcs[32].Price = 1m;
        hardware.MiniPcs[32].Name = "Yeni ürün";
        Assert.True(await campaigns.ArchiveAsync(5, renamed!.Version));
        hardware.MiniPcs.Remove(32);

        var stored = await svc.GetSnapshotAsync(70, 1);
        Assert.NotNull(stored);
        Assert.Equal("DecorLED 5 kademe", stored!.CampaignName);
        Assert.Equal(1, stored.CampaignVersion);
        Assert.Equal("20k hediye", stored.ProductName);
        Assert.Equal(250m, stored.ListPrice);
        Assert.Equal(snapshot.GiftValue, stored.GiftValue);

        var pdfReward = CampaignPdf.FromSnapshot(stored);
        Assert.Equal(CampaignPdf.GiftBadge, CampaignPdf.ClientLines(pdfReward).Single(l => l.Label == "Durum").Value);
        Assert.Equal("$0.00", CampaignPdf.ClientLines(pdfReward).Single(l => l.Label == "Müşteri tutarı").Value);

        var archivedEval = await Assert.ThrowsAsync<CampaignException>(() => svc.EvaluateAsync(
            new CampaignEvaluateRequestDto
            {
                HardwareSubtotal = 20000m,
                LaborCost = 0m,
                CampaignId = 5,
                RewardOptionId = 502,
            }, requireReward: true));
        Assert.Contains("aktif değil", archivedEval.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task UsageLimit_IsEnforced_AndCatalogStockIsUnchanged()
    {
        var (svc, campaigns, hardware) = CreateFiveTier();
        var campaign = await campaigns.GetByIdAsync(5);
        campaign!.TotalUsageLimit = 1;
        campaign.PerCustomerUsageLimit = 1;
        campaign = await campaigns.UpdateAsync(Clone(campaign), campaign.Version);
        Assert.NotNull(campaign);
        var priceBefore = hardware.MiniPcs[31].Price;

        var request = new CampaignEvaluateRequestDto
        {
            HardwareSubtotal = 10000m,
            LaborCost = 0m,
            CampaignId = 5,
            RewardOptionId = 501,
        };
        await svc.ApplyToQuoteAsync(1, 1, 1, "a@x.com", request);

        var total = await Assert.ThrowsAsync<CampaignException>(() =>
            svc.ApplyToQuoteAsync(2, 1, 2, "b@x.com", request));
        Assert.Contains("toplam kullanım", total.Message, StringComparison.OrdinalIgnoreCase);

        campaign!.TotalUsageLimit = 10;
        campaign = await campaigns.UpdateAsync(Clone(campaign), campaign.Version);
        Assert.NotNull(campaign);
        var perCustomer = await Assert.ThrowsAsync<CampaignException>(() =>
            svc.ApplyToQuoteAsync(3, 1, 1, "a@x.com", request));
        Assert.Contains("müşteri için kampanya kullanım", perCustomer.Message, StringComparison.OrdinalIgnoreCase);

        Assert.Equal(priceBefore, hardware.MiniPcs[31].Price);
        Assert.Null(typeof(HardwareComponent).GetProperty("Quantity"));
        Assert.Null(typeof(HardwareComponent).GetProperty("Stock"));
        Assert.Null(typeof(MiniPc).GetProperty("Inventory"));
    }

    [Fact]
    public void Pdf_GiftAndDiscount_NeverDoubleCountGift_AndHideSecretsFromClient()
    {
        var gift = new PdfCampaignReward
        {
            CampaignName = "DecorLED",
            TierName = "Birinci",
            BasePrice = 10000m,
            ProductName = "10k hediye",
            RewardType = CampaignRewardTypes.Gift,
            ListPrice = 199.99m,
            GiftValue = 199.99m,
            CustomerAmount = 0m,
        };
        var discount = new PdfCampaignReward
        {
            CampaignName = "DecorLED",
            TierName = "Üçüncü",
            BasePrice = 50000m,
            ProductName = "50k indirim",
            RewardType = CampaignRewardTypes.Discount,
            DiscountType = CampaignDiscountTypes.Percentage,
            DiscountRate = 10m,
            DiscountAmount = 10m,
            ListPrice = 100m,
            CustomerAmount = 90m,
        };

        var quoteCut = new PdfCampaignReward
        {
            CampaignName = "DecorLED",
            RewardType = CampaignRewardTypes.Discount,
            DiscountType = CampaignDiscountTypes.Percentage,
            DiscountRate = 10m,
            DiscountAmount = 2000m,
            ListPrice = 20000m,
            CustomerAmount = 18000m,
        };
        Assert.Equal(20000m, CampaignPdf.SalesTotal(15000m, 5000m, gift));
        Assert.Equal(20000m, CampaignPdf.SalesTotal(15000m, 5000m, discount));
        Assert.Equal(18000m, CampaignPdf.SalesTotal(15000m, 5000m, quoteCut));
        Assert.Equal(20000m, CampaignPdf.SalesTotal(15000m, 5000m, null));

        var giftClient = CampaignPdf.ClientLines(gift);
        Assert.Contains(giftClient, l => l.Label == "Ürün" && l.Value == "10k hediye");
        Assert.Contains(giftClient, l => l.Value == CampaignPdf.GiftBadge);
        Assert.Contains(giftClient, l => l.Label == "Müşteri tutarı" && l.Value == "$0.00");
        Assert.DoesNotContain(giftClient, l => l.Label.Contains("iç", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(CampaignPdf.ClientPriceHighlights(gift), l => l.Label == "Hediye ürün" && l.Value == "10k hediye");
        Assert.DoesNotContain(CampaignPdf.ClientPriceHighlights(gift), l => l.Label == "Aldığınız indirim");

        var discClient = CampaignPdf.ClientLines(discount);
        Assert.Contains(discClient, l => l.Label == "Liste fiyatı" && l.Value == "$100.00");
        Assert.Contains(discClient, l => l.Label == "İndirim" && l.Value.Contains("%10"));
        Assert.Contains(discClient, l => l.Label == "İndirimli fiyat" && l.Value == "$90.00");
        Assert.Contains(CampaignPdf.ClientPriceHighlights(discount), l => l.Label == "Aldığınız indirim" && l.Value.Contains("%10"));
        Assert.DoesNotContain(CampaignPdf.ClientPriceHighlights(discount), l => l.Label == "Hediye ürün");

        Assert.Contains(CampaignPdf.AdminLines(gift), l => l.Label == "Katalog değeri (iç)");
        Assert.True(CampaignPdf.ContainsCustomerSecret("Katalog değeri (iç)"));
        Assert.True(CampaignPdf.ContainsCustomerSecret("İşçilik çarpanı"));
        Assert.True(CampaignPdf.ContainsCustomerSecret("TCMB Dolar Kuru"));
        Assert.False(CampaignPdf.ContainsCustomerSecret(string.Join(' ', giftClient.Select(l => l.Label + l.Value))));

        var config = SamplePdfConfig(15000m, 5000m);
        var clientPdf = new PdfReportService().Generate(
            config,
            new PdfReportExtras { Campaign = gift },
            kind: PdfReportKind.Client);
        var adminPdf = new PdfReportService().Generate(
            config,
            new PdfReportExtras { Campaign = gift, UsdTryRate = 40.12m },
            kind: PdfReportKind.Admin);

        Assert.True(clientPdf.Length > 500);
        Assert.True(adminPdf.Length > 500);
        Assert.Equal("%PDF", Encoding.ASCII.GetString(clientPdf, 0, 4));
        Assert.Equal("%PDF", Encoding.ASCII.GetString(adminPdf, 0, 4));
        Assert.NotEqual(clientPdf.Length, adminPdf.Length);
        Assert.DoesNotContain("TCMB", PdfHaystack(clientPdf), StringComparison.Ordinal);
    }

    [Fact]
    public void Security_NegativeInvalidNonFiniteAndPrivacy()
    {
        Assert.Throws<CampaignException>(() => CampaignCalculator.NetSubtotal(-1m, 0m));
        Assert.Throws<CampaignException>(() => CampaignCalculator.ComputeReward(
            new CampaignRewardOption { RewardType = CampaignRewardTypes.Gift }, -0.01m));
        Assert.Throws<CampaignException>(() => CampaignCalculator.ComputeReward(
            new CampaignRewardOption
            {
                RewardType = CampaignRewardTypes.Discount,
                DiscountType = CampaignDiscountTypes.Percentage,
                DiscountValue = 101m,
            }, 100m));
        Assert.Throws<CampaignException>(() => CampaignCalculator.ComputeReward(
            new CampaignRewardOption
            {
                RewardType = CampaignRewardTypes.Discount,
                DiscountType = CampaignDiscountTypes.Percentage,
                DiscountValue = -1m,
            }, 100m));
        Assert.Throws<CampaignException>(() => CampaignCalculator.ComputeReward(
            new CampaignRewardOption
            {
                RewardType = CampaignRewardTypes.Discount,
                DiscountType = "Nope",
                DiscountValue = 1m,
            }, 100m));

        Assert.Equal(10.01m, CampaignCalculator.RoundMoney(10.005m));
        var percent = CampaignCalculator.ComputeReward(new CampaignRewardOption
        {
            RewardType = CampaignRewardTypes.Discount,
            DiscountType = CampaignDiscountTypes.Percentage,
            DiscountValue = 10m,
        }, 33.33m);
        Assert.Equal(3.33m, percent.DiscountAmount);
        Assert.Equal(30.00m, percent.CustomerAmount);

        Assert.False(decimal.TryParse("NaN", NumberStyles.Float, CultureInfo.InvariantCulture, out _));
        Assert.False(decimal.TryParse("Infinity", NumberStyles.Float, CultureInfo.InvariantCulture, out _));

        var campaign = new Campaign
        {
            Id = 1,
            Name = "Gizli kota",
            Description = "Bayi metni",
            Currency = "USD",
            IsActive = true,
            IsArchived = true,
            TotalUsageLimit = 3,
            PerCustomerUsageLimit = 1,
            UsageCount = 2,
            Tiers = [],
        };
        var dealer = CampaignPrivacy.ForDealer(campaign);
        Assert.Null(dealer.TotalUsageLimit);
        Assert.Null(dealer.PerCustomerUsageLimit);
        Assert.Equal(0, dealer.UsageCount);
        Assert.False(dealer.IsArchived);

        var eval = CampaignPrivacy.ForDealer(new CampaignEvaluateResultDto
        {
            FxRate = 41.123456m,
            Campaign = campaign,
            GiftValue = 250m,
        });
        Assert.Null(eval.FxRate);
        Assert.Null(eval.Campaign!.TotalUsageLimit);
        Assert.Equal(250m, eval.GiftValue);

        var snapshot = new QuoteCampaignSnapshot
        {
            CampaignName = "DecorLED",
            ProductName = "10k hediye",
            GiftValue = 199.99m,
            FxRate = 40.5m,
            NetSubtotal = 10000m,
        };
        var customerSnap = CampaignPrivacy.ForViewer(snapshot, isAdmin: false);
        var adminSnap = CampaignPrivacy.ForViewer(snapshot, isAdmin: true);
        Assert.Null(customerSnap.FxRate);
        Assert.Equal(40.5m, adminSnap.FxRate);
        Assert.Equal(199.99m, customerSnap.GiftValue);

        var json = JsonSerializer.Serialize(customerSnap);
        Assert.False(CampaignPrivacy.CustomerJsonLooksSecret(json));
        Assert.DoesNotContain("fxRate\":40.5", json, StringComparison.OrdinalIgnoreCase);

        var dtoNames = typeof(CampaignSnapshotDto).GetProperties().Select(p => p.Name);
        Assert.DoesNotContain("PurchasePrice", dtoNames);
        Assert.DoesNotContain("ProfitMargin", dtoNames);
        Assert.DoesNotContain("CostPrice", dtoNames);
        Assert.DoesNotContain("InternalNote", dtoNames);
        Assert.DoesNotContain("LaborCostMultiplier", dtoNames);

        Assert.Contains(
            typeof(DisplayConfigurator.Api.Controllers.CampaignsController)
                .GetMethod(nameof(DisplayConfigurator.Api.Controllers.CampaignsController.Create))!
                .GetCustomAttributes(),
            a => a.GetType().Name == "AdminOnlyAttribute");
        Assert.Contains(
            typeof(DisplayConfigurator.Api.Controllers.CampaignsController)
                .GetMethod(nameof(DisplayConfigurator.Api.Controllers.CampaignsController.Update))!
                .GetCustomAttributes(),
            a => a.GetType().Name == "AdminOnlyAttribute");
        Assert.Contains(
            typeof(DisplayConfigurator.Api.Controllers.CampaignsController)
                .GetMethod(nameof(DisplayConfigurator.Api.Controllers.CampaignsController.Archive))!
                .GetCustomAttributes(),
            a => a.GetType().Name == "AdminOnlyAttribute");
        Assert.DoesNotContain(
            typeof(DisplayConfigurator.Api.Controllers.CampaignsController)
                .GetMethod(nameof(DisplayConfigurator.Api.Controllers.CampaignsController.Evaluate))!
                .GetCustomAttributes(),
            a => a.GetType().Name == "AdminOnlyAttribute");
        Assert.Contains(
            typeof(DisplayConfigurator.Api.Controllers.CampaignsController)
                .GetMethod(nameof(DisplayConfigurator.Api.Controllers.CampaignsController.Simulate))!
                .GetCustomAttributes(),
            a => a.GetType().Name == "AdminOnlyAttribute");
    }

    [Fact]
    public void CampaignRewardInput_IndirimdeUrunYokkenModelGecerli()
    {
        foreach (int? productId in new int?[] { null, 0 })
        {
            var dto = new CampaignRewardInputDto
            {
                ProductKind = "campaign_product",
                ProductId = productId,
                RewardType = CampaignRewardTypes.Discount,
                DiscountType = CampaignDiscountTypes.Percentage,
                DiscountValue = 10,
            };
            var results = new List<ValidationResult>();
            Assert.True(
                Validator.TryValidateObject(dto, new ValidationContext(dto), results, true),
                string.Join("; ", results.Select(r => r.ErrorMessage)));
        }
    }

    [Fact]
    public void PdfRequest_CarriesCampaignIds()
    {
        var dto = new PdfReportRequestDto { CampaignId = 5, RewardOptionId = 501 };
        Assert.Equal(5, dto.CampaignId);
        Assert.Equal(501, dto.RewardOptionId);
        Assert.Null(dto.ToExtras().Campaign);
    }

    private static (CampaignCalculationService Svc, InMemoryCampaignRepository Campaigns, InMemoryHardwareCatalogRepository Hardware)
        CreateFiveTier()
    {
        var campaigns = new InMemoryCampaignRepository();
        var hardware = new InMemoryHardwareCatalogRepository();
        hardware.MiniPcs[31] = new MiniPc { Id = 31, Name = "10k hediye", Price = 199.99m, IsActive = true };
        hardware.MiniPcs[32] = new MiniPc { Id = 32, Name = "20k hediye", Price = 250m, IsActive = true };
        hardware.MiniPcs[33] = new MiniPc { Id = 33, Name = "50k indirim", Price = 100m, IsActive = true };
        hardware.MiniPcs[34] = new MiniPc { Id = 34, Name = "60k sabit", Price = 150m, IsActive = true };
        hardware.MiniPcs[35] = new MiniPc { Id = 35, Name = "100k hediye", Price = 400m, IsActive = true };
        campaigns.Seed(FiveTierCampaign());
        var lookup = new CampaignProductLookup(new InMemoryCabinRepository(), hardware);
        return (new CampaignCalculationService(campaigns, lookup), campaigns, hardware);
    }

    private static Campaign FiveTierCampaign() => new()
    {
        Id = 5,
        Name = "DecorLED 5 kademe",
        Currency = "USD",
        IsActive = true,
        Version = 1,
        Tiers =
        [
            Tier(51, "Birinci", 10000m, 1, 501, 31, CampaignRewardTypes.Gift),
            Tier(52, "İkinci", 20000m, 2, 502, 32, CampaignRewardTypes.Gift),
            Tier(53, "Üçüncü", 50000m, 3, 503, 33, CampaignRewardTypes.Discount, CampaignDiscountTypes.Percentage, 10m),
            Tier(54, "Dördüncü", 60000m, 4, 504, 34, CampaignRewardTypes.Discount, CampaignDiscountTypes.FixedAmount, 100m),
            Tier(55, "Beşinci", 100000m, 5, 505, 35, CampaignRewardTypes.Gift),
        ],
    };

    private static CampaignTier Tier(
        int id,
        string name,
        decimal basePrice,
        int sort,
        int rewardId,
        int productId,
        string rewardType,
        string? discountType = null,
        decimal? discountValue = null) => new()
    {
        Id = id,
        Name = name,
        BasePrice = basePrice,
        SortOrder = sort,
        Rewards =
        [
            new CampaignRewardOption
            {
                Id = rewardId,
                ProductKind = CampaignProductKinds.MiniPc,
                ProductId = productId,
                RewardType = rewardType,
                DiscountType = discountType,
                DiscountValue = discountValue,
                IsActive = true,
            },
        ],
    };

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

    private static Campaign Clone(Campaign c) => new()
    {
        Id = c.Id,
        Name = c.Name,
        Description = c.Description,
        Currency = c.Currency,
        StartsAt = c.StartsAt,
        EndsAt = c.EndsAt,
        IsActive = c.IsActive,
        IsArchived = c.IsArchived,
        TotalUsageLimit = c.TotalUsageLimit,
        PerCustomerUsageLimit = c.PerCustomerUsageLimit,
        Version = c.Version,
        Tiers = c.Tiers,
    };

    private static ConfigurationResponseDto SamplePdfConfig(decimal hardware, decimal labor) => new()
    {
        ProjectName = "Kampanya PDF",
        CabinModelName = "P2.5",
        Cols = 2,
        Rows = 2,
        TotalWidthMm = 1000,
        TotalHeightMm = 1000,
        TotalResolution = "400x400",
        HardwareSubtotal = hardware,
        LaborCost = labor,
        TotalPrice = hardware + labor,
        HardwareBreakdown = [],
    };

    private static string PdfHaystack(byte[] pdf) =>
        Encoding.UTF8.GetString(pdf) + "\n" + Encoding.Latin1.GetString(pdf);
}
