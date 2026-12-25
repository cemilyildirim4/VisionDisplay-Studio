using System.Globalization;
using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Application.Engine;

/// <summary>
/// Kademeli kampanya matematiği. KDV yok, hediye satış tutarına girmez.
/// Net ara toplam = donanım ara toplamı + işçilik (kampanya öncesi).
/// </summary>
public static class CampaignCalculator
{
    public const string Usd = "USD";
    public const string Try = "TRY";

    public static decimal RoundMoney(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero);

    public static decimal NetSubtotal(decimal hardwareSubtotal, decimal laborCost)
    {
        if (hardwareSubtotal < 0 || laborCost < 0)
            throw new CampaignException("Donanım ve işçilik tutarı negatif olamaz.");
        return RoundMoney(hardwareSubtotal + laborCost);
    }

    public static string? MiniPcSelectionError(bool hasMiniPc, int? miniPcId) =>
        hasMiniPc && miniPcId is not > 0
            ? "Mini PC dahil edilecekse katalogdan bir Mini PC modeli seçin."
            : null;

    public static bool IsLive(Campaign campaign, DateTime utcNow)
    {
        if (campaign.IsArchived || !campaign.IsActive) return false;
        if (campaign.StartsAt is { } start && utcNow < start) return false;
        if (campaign.EndsAt is { } end && utcNow > end) return false;
        return true;
    }

    /// <summary>Canlı değilse nedeni; canlıysa null. Simülasyon teklif kaydı yazmaz.</summary>
    public static string? NotLiveReason(Campaign campaign, DateTime utcNow)
    {
        if (campaign.IsArchived) return "Kampanya arşivlenmiş.";
        if (!campaign.IsActive) return "Kampanya pasif.";
        if (campaign.StartsAt is { } start && utcNow < start) return "Kampanya henüz başlamadı.";
        if (campaign.EndsAt is { } end && utcNow > end) return "Kampanya süresi doldu.";
        return null;
    }

    public static string LiveStatus(Campaign campaign, DateTime utcNow)
    {
        if (campaign.IsArchived) return "archived";
        if (!campaign.IsActive) return "inactive";
        if (campaign.StartsAt is { } start && utcNow < start) return "scheduled";
        if (campaign.EndsAt is { } end && utcNow > end) return "ended";
        return "active";
    }

    public static decimal ToUsd(decimal amount, string currency, decimal? usdTryRate)
    {
        var cur = NormalizeCurrency(currency);
        if (cur == Usd) return RoundMoney(amount);
        if (usdTryRate is not > 0)
            throw new CampaignException("TRY kampanyası için USD/TRY kuru alınamadı.");
        return RoundMoney(amount / usdTryRate.Value);
    }

    public static string NormalizeCurrency(string? currency)
    {
        var cur = (currency ?? Usd).Trim().ToUpperInvariant();
        if (cur == Usd || cur == Try) return cur;
        throw new CampaignException("Para birimi USD veya TRY olmalıdır.");
    }

    /// <summary>Taban fiyat kampanya para birimindedir; karşılaştırma USD net ara toplamladır.</summary>
    public static CampaignTier? SelectHighestTier(
        IEnumerable<CampaignTier> tiers,
        decimal netSubtotalUsd,
        string campaignCurrency,
        decimal? usdTryRate)
    {
        CampaignTier? best = null;
        decimal bestBaseUsd = decimal.MinValue;
        foreach (var tier in tiers)
        {
            var baseUsd = ToUsd(tier.BasePrice, campaignCurrency, usdTryRate);
            if (netSubtotalUsd < baseUsd) continue;
            if (best is null
                || baseUsd > bestBaseUsd
                || (baseUsd == bestBaseUsd && tier.SortOrder > best.SortOrder))
            {
                best = tier;
                bestBaseUsd = baseUsd;
            }
        }

        return best;
    }

    /// <summary>Net ara toplamın henüz ulaşmadığı en yakın üst kademe.</summary>
    public static CampaignTier? SelectNextHigherTier(
        IEnumerable<CampaignTier> tiers,
        decimal netSubtotalUsd,
        string campaignCurrency,
        decimal? usdTryRate)
    {
        CampaignTier? next = null;
        decimal nextBaseUsd = decimal.MaxValue;
        foreach (var tier in tiers)
        {
            var baseUsd = ToUsd(tier.BasePrice, campaignCurrency, usdTryRate);
            if (netSubtotalUsd >= baseUsd) continue;
            if (next is null
                || baseUsd < nextBaseUsd
                || (baseUsd == nextBaseUsd && tier.SortOrder < next.SortOrder))
            {
                next = tier;
                nextBaseUsd = baseUsd;
            }
        }

        return next;
    }

    public static decimal RemainingToTier(decimal netSubtotalUsd, decimal nextBaseUsd) =>
        RoundMoney(Math.Max(0m, nextBaseUsd - netSubtotalUsd));

    public static string FormatUsdMoney(decimal amount)
    {
        var rounded = RoundMoney(amount);
        return "$" + rounded.ToString("N0", CultureInfo.GetCultureInfo("tr-TR"));
    }

    public static string? BuildUpsellMessage(
        bool qualified,
        decimal? currentTierBaseUsd,
        CampaignTier? nextTier,
        decimal remainingUsd,
        string? nextRewardLabel,
        decimal? quoteTotalUsd = null)
    {
        if (nextTier is null) return null;
        var remain = FormatUsdMoney(remainingUsd);
        var nextLabel = FormatOpportunityLabel(nextRewardLabel, nextTier.Name);
        var quotePrefix = quoteTotalUsd is decimal quote
            ? $"Teklif tutarınız {FormatUsdMoney(quote)}. "
            : "";
        if (qualified && currentTierBaseUsd is decimal currentBase)
        {
            return $"{quotePrefix}Şu an {FormatUsdMoney(currentBase)} kampanyasına hak kazandınız! Teklifinize {remain} daha eklerseniz {nextLabel} fırsatını yakalayabilirsiniz.";
        }

        return $"{quotePrefix}Teklifinize {remain} daha eklerseniz {nextLabel} fırsatını yakalayabilirsiniz.";
    }

    public static bool IsGiftReward(CampaignRewardOption option) =>
        string.Equals(option.RewardType, CampaignRewardTypes.Gift, StringComparison.OrdinalIgnoreCase);

    public static bool IsQuoteDiscount(CampaignRewardOption option) =>
        string.Equals(option.RewardType, CampaignRewardTypes.Discount, StringComparison.OrdinalIgnoreCase)
        && option.ProductId <= 0;

    public static bool IsProductDiscount(CampaignRewardOption option) =>
        string.Equals(option.RewardType, CampaignRewardTypes.Discount, StringComparison.OrdinalIgnoreCase)
        && option.ProductId > 0;

    /// <summary>Hediye / üründe indirim / toplam tutardan indirim etiketı.</summary>
    public static string DescribeReward(CampaignRewardOption option, string? productName)
    {
        var name = (productName ?? "").Trim();
        var discount = DescribeDiscountPhrase(option, quote: IsQuoteDiscount(option));
        if (IsGiftReward(option))
            return string.IsNullOrEmpty(name) ? "Hediye ürün" : $"{name} HEDİYE";
        if (IsQuoteDiscount(option))
            return string.IsNullOrEmpty(discount) ? "Toplam tutardan indirim" : $"Toplam tutardan {discount}";
        if (string.IsNullOrEmpty(name))
            return string.IsNullOrEmpty(discount) ? "Hediye üründe indirim" : discount;
        return string.IsNullOrEmpty(discount) ? $"{name} indirimli" : $"{name} {discount}";
    }

    static string DescribeDiscountPhrase(CampaignRewardOption option, bool quote)
    {
        var suffix = quote ? "indirim" : "indirimli";
        if (string.Equals(option.DiscountType, CampaignDiscountTypes.Percentage, StringComparison.OrdinalIgnoreCase)
            && option.DiscountValue is decimal percent)
            return $"%{percent.ToString("0.##", CultureInfo.GetCultureInfo("tr-TR"))} {suffix}";
        if (string.Equals(option.DiscountType, CampaignDiscountTypes.FixedAmount, StringComparison.OrdinalIgnoreCase)
            && option.DiscountValue is decimal amount)
            return $"{FormatUsdMoney(amount)} {suffix}";
        return "";
    }

    public static string FormatOpportunityLabel(string? rewardLabel, string fallbackName)
    {
        var raw = (rewardLabel ?? "").Trim();
        if (string.IsNullOrEmpty(raw))
            raw = (fallbackName ?? "").Trim();
        if (string.IsNullOrEmpty(raw)) return "kampanya";
        var upper = raw.ToUpperInvariant();
        if (upper.Contains("HEDİYE", StringComparison.Ordinal)
            || upper.Contains("HEDIYE", StringComparison.Ordinal)
            || upper.Contains("İNDİRİM", StringComparison.Ordinal)
            || upper.Contains("INDIRIM", StringComparison.Ordinal))
            return raw;
        return $"{raw} HEDİYE";
    }

    public static CampaignReward ComputeReward(
        CampaignRewardOption option,
        decimal listPrice)
    {
        if (listPrice < 0)
            throw new CampaignException("Katalog fiyatı negatif olamaz.");

        var price = RoundMoney(listPrice);
        if (string.Equals(option.RewardType, CampaignRewardTypes.Gift, StringComparison.OrdinalIgnoreCase))
        {
            return new CampaignReward(
                CampaignRewardTypes.Gift,
                DiscountType: null,
                DiscountRate: null,
                DiscountAmount: price,
                GiftValue: price,
                CustomerAmount: 0m);
        }

        if (!string.Equals(option.RewardType, CampaignRewardTypes.Discount, StringComparison.OrdinalIgnoreCase))
            throw new CampaignException("Ödül türü Gift veya Discount olmalıdır.");

        var dtype = option.DiscountType ?? "";
        var raw = option.DiscountValue ?? 0m;
        if (raw < 0)
            throw new CampaignException("İndirim değeri negatif olamaz.");

        decimal amount;
        decimal? rate = null;
        if (string.Equals(dtype, CampaignDiscountTypes.Percentage, StringComparison.OrdinalIgnoreCase))
        {
            if (raw > 100m)
                throw new CampaignException("Yüzdesel indirim 100'ü aşamaz.");
            rate = raw;
            amount = RoundMoney(price * (raw / 100m));
        }
        else if (string.Equals(dtype, CampaignDiscountTypes.FixedAmount, StringComparison.OrdinalIgnoreCase))
        {
            amount = RoundMoney(raw);
        }
        else
        {
            throw new CampaignException("İndirim türü Percentage veya FixedAmount olmalıdır.");
        }

        if (amount > price) amount = price;
        if (amount < 0) amount = 0;
        return new CampaignReward(
            CampaignRewardTypes.Discount,
            dtype,
            rate,
            amount,
            GiftValue: 0m,
            CustomerAmount: RoundMoney(price - amount));
    }
}

public readonly record struct CampaignReward(
    string RewardType,
    string? DiscountType,
    decimal? DiscountRate,
    decimal DiscountAmount,
    decimal GiftValue,
    decimal CustomerAmount);

public class CampaignException : ArgumentException
{
    public CampaignException(string message) : base(message) { }
}

public sealed class CampaignConcurrencyException : CampaignException
{
    public CampaignConcurrencyException(string message = "Kampanya başka bir işlem tarafından güncellendi. Sayfayı yenileyip tekrar deneyin.")
        : base(message) { }
}
