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

    public static bool IsLive(Campaign campaign, DateTime utcNow)
    {
        if (campaign.IsArchived || !campaign.IsActive) return false;
        if (campaign.StartsAt is { } start && utcNow < start) return false;
        if (campaign.EndsAt is { } end && utcNow > end) return false;
        return true;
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
