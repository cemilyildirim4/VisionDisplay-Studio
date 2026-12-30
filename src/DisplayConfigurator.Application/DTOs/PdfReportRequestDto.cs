using System.ComponentModel.DataAnnotations;

namespace DisplayConfigurator.Application.DTOs;

/// <summary>
/// Canlı yapılandırma + teklif bilgisi. CreateConfigurationDto alanları hesap motoruna gider.
/// </summary>
public class PdfReportRequestDto : CreateConfigurationDto
{
    /// <summary>
    /// Adres ve mesaj raporda varsa yazılır. Dışa aktarma formu bunları artık
    /// sormuyor; boş gitmeleri doğrulama hatası değildir.
    /// </summary>
    [StringLength(500)]
    public string? Address { get; set; }

    [StringLength(2000)]
    public string? Message { get; set; }

    /// <summary>admin veya client. Admin olmayan çağrıda yok sayılır.</summary>
    [StringLength(20)]
    public string? Kind { get; set; }

    [StringLength(20)]
    public string? ScreenType { get; set; }

    [StringLength(10)]
    public string? Resolution { get; set; }

    [StringLength(4000)]
    public string? ScreensSummary { get; set; }

    /// <summary>
    /// Kamerada ("Nasıl Görüneceğini Gör") çekilip KAYDEDİLEN kare. Varsa
    /// rapora "Mekânda Görünüm" sayfası olarak eklenir; yoksa o sayfa hiç
    /// basılmaz. Önizleme görseliyle aynı biçim ve aynı boyut sınırı.
    /// </summary>
    public string? ArImageBase64 { get; set; }

    /// <summary>
    /// Kullanıcının rapora ELİYLE eklediği mekân fotoğrafları.
    ///
    /// iPhone'da AR (Quick Look) içindeki deklanşör Apple'ın kendi düğmesi:
    /// çektiği kare doğrudan Fotoğraflar'a gidiyor, sayfa onu hiç göremiyor.
    /// Bu alan o kareleri (ya da herhangi bir mekân fotoğrafını) rapora
    /// sokmanın yolu. Her biri ayrı bir "Mekânda Görünüm" sayfası olur.
    /// </summary>
    public List<string>? ArImagesBase64 { get; set; }

    /// <summary>
    /// Çoklu ekranda (L/U/Küp) her ekranın kendi ızgarası. Birden fazla ekran
    /// geldiğinde ölçü, kabin, alan ve fiyat hepsinin toplamından hesaplanır;
    /// boş ya da tek ekransa eski yol (Cols × Rows) geçerli.
    /// </summary>
    public List<PdfScreenGridDto>? Screens { get; set; }

    /// <summary>PDF anındaki kampanya. İndirim tutarı istemciden alınmaz.</summary>
    public int? CampaignId { get; set; }

    /// <summary>Seçilen kademe ödülü. Sunucu yeniden hesaplar.</summary>
    public int? RewardOptionId { get; set; }

    public PdfReportExtras ToExtras() => new()
    {
        Phone = Phone,
        Email = Email,
        Address = Address,
        Message = Message,
        ScreenType = ScreenType,
        Resolution = Resolution,
        ScreensSummary = ScreensSummary,
        WallWidthM = WallWidthM,
        WallHeightM = WallHeightM,
        ScreenMode = ScreenMode,
        PreviewImage = DecodePreview(PreviewImageBase64),
        ArImages = DecodeAll(ArImageBase64, ArImagesBase64),
    };

    private const int MaxPreviewBytes = 6 * 1024 * 1024;

    /// <summary>Rapora en çok bu kadar mekân karesi girer — PDF şişmesin.</summary>
    private const int MaxArImages = 6;

    /// <summary>
    /// Otomatik kaydedilen kare ile elle eklenenleri tek listede birleştirir.
    /// Çözülemeyen ya da boş olanlar sessizce atlanır: tek bozuk fotoğraf
    /// yüzünden raporun tamamı düşmemeli.
    /// </summary>
    private static List<byte[]> DecodeAll(string? tek, List<string>? liste)
    {
        var sonuc = new List<byte[]>();
        var bytes = DecodePreview(tek);
        if (bytes != null) sonuc.Add(bytes);

        foreach (var ham in liste ?? new List<string>())
        {
            if (sonuc.Count >= MaxArImages) break;
            var b = DecodePreview(ham);
            if (b != null) sonuc.Add(b);
        }

        return sonuc;
    }

    private static byte[]? DecodePreview(string? raw) =>
        PreviewImageCodec.Decode(raw, MaxPreviewBytes);
}

/// <summary>Çoklu ekran raporunda tek bir ekranın ızgarası.</summary>
public class PdfScreenGridDto
{
    [Range(1, 50)]
    public int Cols { get; set; }

    [Range(1, 50)]
    public int Rows { get; set; }

    public bool Portrait { get; set; }
}
