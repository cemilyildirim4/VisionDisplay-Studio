using System.Globalization;
using DisplayConfigurator.Application.DTOs;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Application.Engine;

/// <summary>
/// Teklif PDF kampanya metni. Hediye satış toplamına eklenmez; alış/marj yoktur.
/// </summary>
public static class CampaignPdf
{
    public const string GiftBadge = "HEDİYE";
    private static readonly CultureInfo Money = CultureInfo.GetCultureInfo("en-US");

    public static string MoneyUsd(decimal amount) =>
        "$" + CampaignCalculator.RoundMoney(amount).ToString("N2", Money);

    public static bool IsGift(PdfCampaignReward reward) =>
        string.Equals(reward.RewardType, CampaignRewardTypes.Gift, StringComparison.OrdinalIgnoreCase);

    public static PdfCampaignReward FromSnapshot(QuoteCampaignSnapshot snapshot) => new()
    {
        CampaignName = snapshot.CampaignName,
        TierName = snapshot.TierName,
        BasePrice = snapshot.BasePrice,
        ProductName = snapshot.ProductName,
        RewardType = snapshot.RewardType,
        DiscountType = snapshot.DiscountType,
        DiscountRate = snapshot.DiscountRate,
        DiscountAmount = snapshot.DiscountAmount,
        ListPrice = snapshot.ListPrice,
        GiftValue = snapshot.GiftValue,
        CustomerAmount = snapshot.CustomerAmount,
    };

    public static PdfCampaignReward? FromEvaluate(CampaignEvaluateResultDto eval)
    {
        if (!eval.Qualified || eval.SelectedReward is null || eval.NeedsRewardSelection)
            return null;
        if (eval.Campaign is null || eval.Tier is null)
            return null;
        return new PdfCampaignReward
        {
            CampaignName = eval.Campaign.Name,
            TierName = eval.Tier.Name,
            BasePrice = eval.Tier.BasePrice,
            ProductName = eval.ProductName ?? "",
            RewardType = eval.SelectedReward.RewardType,
            DiscountType = eval.DiscountType ?? eval.SelectedReward.DiscountType,
            DiscountRate = eval.DiscountRate,
            DiscountAmount = eval.DiscountAmount,
            ListPrice = eval.ListPrice ?? 0m,
            GiftValue = eval.GiftValue,
            CustomerAmount = eval.CustomerAmount,
        };
    }

    /// <summary>Hediye liste fiyatı teklif toplamına ikinci kez eklenmez.</summary>
    public static decimal SalesTotal(decimal hardwareSubtotal, decimal laborCost, PdfCampaignReward? campaign)
    {
        var baseTotal = CampaignCalculator.NetSubtotal(hardwareSubtotal, laborCost);
        if (campaign is null || IsGift(campaign))
            return baseTotal;
        /*
         * Ürünsüz (teklif) indirimi nihai fiyattan düşülür. Katalog SKU
         * indirimi LED toplamına karışmaz; o satır fiyat kutusunda ayrıca durur.
         */
        if (string.IsNullOrWhiteSpace(campaign.ProductName) && campaign.DiscountAmount > 0)
            return CampaignCalculator.RoundMoney(Math.Max(0m, baseTotal - campaign.DiscountAmount));
        return baseTotal;
    }

    /// <summary>Müşteri fiyat kutusunda hediye (üstte) ve alınan indirim.</summary>
    public static IReadOnlyList<(string Label, string Value)> ClientPriceHighlights(PdfCampaignReward? reward)
    {
        var lines = new List<(string, string)>();
        if (reward is null) return lines;
        if (IsGift(reward) && !string.IsNullOrWhiteSpace(reward.ProductName))
            lines.Add(("Hediye ürün", reward.ProductName));
        if (!IsGift(reward) && reward.DiscountAmount > 0)
            lines.Add(("Aldığınız indirim", DiscountLabel(reward)));
        return lines;
    }

    public static IReadOnlyList<(string Label, string Value)> ClientLines(PdfCampaignReward reward)
    {
        var lines = new List<(string, string)>
        {
            ("Kampanya", reward.CampaignName),
            ("Kademe", string.IsNullOrWhiteSpace(reward.TierName)
                ? CampaignCalculator.FormatUsdMoney(reward.BasePrice)
                : $"{reward.TierName} ({CampaignCalculator.FormatUsdMoney(reward.BasePrice)})"),
        };
        if (!string.IsNullOrWhiteSpace(reward.ProductName))
            lines.Add(("Ürün", reward.ProductName));
        if (IsGift(reward))
        {
            lines.Add(("Tür", "Hediye ürün"));
            lines.Add(("Durum", GiftBadge));
            lines.Add(("Müşteri tutarı", MoneyUsd(0m)));
        }
        else if (string.IsNullOrWhiteSpace(reward.ProductName))
        {
            lines.Add(("Tür", "Toplam tutardan indirim"));
            lines.Add(("İndirim", DiscountLabel(reward)));
            lines.Add(("İndirimli teklif", MoneyUsd(reward.CustomerAmount)));
        }
        else
        {
            lines.Add(("Tür", "Hediye üründe indirim"));
            lines.Add(("Liste fiyatı", MoneyUsd(reward.ListPrice)));
            lines.Add(("İndirim", DiscountLabel(reward)));
            lines.Add(("İndirimli fiyat", MoneyUsd(reward.CustomerAmount)));
        }

        return lines;
    }

    public static IReadOnlyList<(string Label, string Value)> AdminLines(PdfCampaignReward reward)
    {
        var lines = ClientLines(reward).ToList();
        if (IsGift(reward))
            lines.Add(("Katalog değeri (iç)", MoneyUsd(reward.GiftValue > 0 ? reward.GiftValue : reward.ListPrice)));
        return lines;
    }

    public static string DiscountLabel(PdfCampaignReward reward)
    {
        if (string.Equals(reward.DiscountType, CampaignDiscountTypes.Percentage, StringComparison.OrdinalIgnoreCase)
            && reward.DiscountRate is decimal rate)
            return $"%{rate.ToString("0.##", Money)} ({MoneyUsd(reward.DiscountAmount)})";
        if (string.Equals(reward.DiscountType, CampaignDiscountTypes.FixedAmount, StringComparison.OrdinalIgnoreCase))
            return MoneyUsd(reward.DiscountAmount);
        return MoneyUsd(reward.DiscountAmount);
    }

    public static bool ContainsCustomerSecret(string text)
    {
        if (string.IsNullOrEmpty(text)) return false;
        ReadOnlySpan<string> secrets =
        [
            "İşçilik çarpanı",
            "Donanım dökümü (iç)",
            "TCMB Dolar Kuru",
            "İÇ RAPOR",
            "Katalog değeri (iç)",
            "alış fiyatı",
            "kâr marjı",
            "kar marji",
            "UsageCount",
            "PerCustomerUsageLimit",
            "TotalUsageLimit",
        ];
        foreach (var secret in secrets)
        {
            if (text.Contains(secret, StringComparison.OrdinalIgnoreCase))
                return true;
        }

        return false;
    }
}
