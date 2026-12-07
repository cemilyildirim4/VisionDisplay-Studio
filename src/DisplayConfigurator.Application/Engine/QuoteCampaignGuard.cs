using DisplayConfigurator.Domain.Entities;

namespace DisplayConfigurator.Application.Engine;

/// <summary>
/// Teklif durumuna göre kampanya uygulama kuralları.
/// Taslak konfigüratörde canlı hesaplanır; gönderilmiş teklif insert-only
/// yeni satırdır; kabul edilmiş teklifin kampanyası otomatik geri alınmaz.
/// </summary>
public static class QuoteCampaignGuard
{
    public const string Pending = "Beklemede";
    public const string Accepted = "Onaylandı";
    public const string Rejected = "Reddedildi";
    public const string AcceptedLockedCode = "ACCEPTED_QUOTE_LOCKED";

    public const string AcceptedLockedMessage =
        "Kabul edilmiş teklifin kampanyası otomatik geri alınamaz. Yeni revizyon ve yönetici onayı gerekir.";

    public static bool IsAccepted(string? status) =>
        string.Equals(status, Accepted, StringComparison.OrdinalIgnoreCase);

    public static bool IsPending(string? status) =>
        string.Equals(status, Pending, StringComparison.OrdinalIgnoreCase);

    public static int NextRevision(Quote? source) =>
        source is null || source.Revision < 1 ? 1 : source.Revision + 1;

    /// <summary>
    /// Kabul edilmiş kaynaktan kampanya uygulanacaksa yönetici onayı şart.
    /// Kampanya gönderilmiyorsa (kampanyasız yeni satır) kilit yok.
    /// </summary>
    public static string? BlockCampaignApply(Quote? source, bool isAdmin, bool confirmAcceptedRevision)
    {
        if (source is null || !IsAccepted(source.Status)) return null;
        if (isAdmin && confirmAcceptedRevision) return null;
        return AcceptedLockedMessage;
    }
}
