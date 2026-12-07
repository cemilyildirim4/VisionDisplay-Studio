using System.ComponentModel.DataAnnotations;
using DisplayConfigurator.Application.Validation;

namespace DisplayConfigurator.Application.DTOs;

/// <summary>
/// "PDF olarak dışa aktar" formundan gelen teklif isteğinin gövdesi.
/// Entity'yi doğrudan [FromBody] almak yerine ayrı bir DTO kullanılır ki
/// kullanıcı Status/Revision/Id gibi alanları isteğe ekleyip "override-posting"
/// yapamasın (yalnızca burada tanımlı alanlar bağlanır).
/// </summary>
public class QuoteInputDto
{
    [StringLength(150)]
    public string? CustomerName { get; set; }

    /// <summary>İç içe müşteri (<c>customer.name</c> vb.). Kök alanlar boşsa buradan alınır.</summary>
    public CustomerContactDto? Customer { get; set; }

    [ContactPhone(AllowEmpty = true), StringLength(50)]
    public string? Phone { get; set; }

    [ContactEmail(AllowEmpty = true), StringLength(150)]
    public string? Email { get; set; }

    [StringLength(500)]
    public string? Address { get; set; }

    [StringLength(2000)]
    public string? Message { get; set; }

    [StringLength(100)]
    public string? ModelCode { get; set; }

    [Range(0, 1000)]
    public decimal? WallWidthM { get; set; }

    [Range(0, 1000)]
    public decimal? WallHeightM { get; set; }

    [StringLength(20)]
    public string? ScreenMode { get; set; }

    [Range(0, 1000)]
    public int? Columns { get; set; }

    [Range(0, 1000)]
    public int? Rows { get; set; }

    [StringLength(20)]
    public string? ScreenType { get; set; }

    [StringLength(10)]
    public string? Resolution { get; set; }

    [StringLength(4000)]
    public string? ScreensSummary { get; set; }

    /// <summary>
    /// Teklif anındaki tasarımın TAMAMI (JSON). Özet alanları tasarımı
    /// göstermeye yetiyor ama geri AÇMAYA yetmiyor; "Tekliflerim → Düzenle"
    /// bu alanı okur. Boş bırakılabilir (eski istemciler, misafir akışı).
    /// </summary>
    [StringLength(20000)]
    public string? ConfigJson { get; set; }

    /// <summary>Mini PC pakete dahil mi. Kapalıysa görüntü işlemci üzerinden yürür.</summary>
    public bool HasMiniPc { get; set; }

    public int? MiniPcId { get; set; }

    /// <summary>Seçilen kabin. Tekliften PDF yeniden üretilirken bu kimlik gerekir.</summary>
    public int? CabinId { get; set; }

    /// <summary>Uygulanacak kampanya. İndirim tutarı istemciden alınmaz; sunucu yeniden hesaplar.</summary>
    public int? CampaignId { get; set; }

    /// <summary>Seçilen kademe ödül alternatifi.</summary>
    public int? RewardOptionId { get; set; }

    /// <summary>Düzenlenen önceki teklif. Yeni satır bu kaydın revizyonudur.</summary>
    public int? SourceQuoteId { get; set; }

    /// <summary>Kabul edilmiş tekliften kampanyalı revizyon için yönetici onayı.</summary>
    public bool ConfirmAcceptedRevision { get; set; }

    /// <summary>Tuval görüntüsü. Listeye yazılmaz; teklif kaydında saklanır.</summary>
    public string? PreviewImageBase64 { get; set; }
}
