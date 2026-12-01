import { useState } from 'react'

/**
 * ÖLÇÜ SİHİRBAZI — sağ panelde, adım adım.
 *
 * Referans ölçü ve ölçü kutusu akışı önce tek bir blok hâlindeydi: dört ayrı
 * iş (noktaları işaretle, uzunluğu yaz, kutuyu kur, kutuyu yerleştir) aynı
 * anda ekrandaydı ve sırası anlaşılmıyordu. Sonra fotoğrafın üstünde yüzen
 * bir kart denendi; o da tuvalin önemli bir kısmını kapatıp tam da yapılması
 * istenen işi (nokta koyma, kutu taşıma) engelledi.
 *
 * Şimdi kart SAĞ PANELİN İÇİNDE: tuval tamamen serbest, ayarlar tek yerde.
 * Adım değişince kart kısa bir geçişle yenileniyor (bkz. .sih-adim, index.css)
 * — kullanıcı neyin değiştiğini görüyor.
 *
 * KART BİLEREK ÖNE ÇIKIYOR. Panelin geri kalanıyla aynı görünümdeyken
 * kullanıcı işini orada yapacağını fark etmiyordu: kalın marka kenarlığı,
 * renkli başlık şeridi, gölge ve "ŞİMDİ BURADA" rozeti bunun için.
 *
 * Bileşen durum tutmuyor: hangi adımda olunduğu ve veriler App.jsx'ten
 * geliyor, düğmeler oradaki işlevleri çağırıyor. Sihirbaz yalnızca bir SUNUM
 * katmanı; ölçek ve kutu mantığı tek yerde kalıyor.
 */

/*
 * ADIM SAYISI EKRAN TÜRÜNE GÖRE.
 *
 * Düz ekranda dört adım: referansı işaretle, gerçek uzunluğu yaz, yerleşim
 * alanını kur, konumlandır. L tipinde ikisi düşüyor — ölçek referanstan değil
 * KÖŞE ÇİZGİSİNİN kendisinden geliyor (işaretlenen uzunluk / yazılan santim),
 * yerleşim alanı da yok. Geriye iki adım kalıyor: çizgiyi işaretle, ölçüleri
 * yaz.
 */
const ADIM_SAYISI = 4
const L_ADIM_SAYISI = 3

function Nokta({ dolu, etkin }) {
  return (
    <span
      className={`inline-block h-2 rounded-full transition-all duration-200 ${
        etkin ? 'w-5 bg-white' : dolu ? 'w-2 bg-white/70' : 'w-2 bg-white/35'
      }`}
    />
  )
}

import { PANEL } from './panelOzellikleri.js'

export default function OlcuSihirbazi(props) {
  return <SihirbazKart {...props} />
}

function SihirbazKart({
  adim,
  t,
  /* 1. adım */
  refNoktaSayisi = 0,
  onIsaretle,
  /* 2. adım */
  refUzunlukCm,
  setRefUzunlukCm,
  refOlcek,
  refPxCm,
  refAci,
  refAciKullan,
  setRefAciKullan,
  refTur,
  setRefTur,
  refBoyCm,
  setRefBoyCm,
  refDuzlem,
  /*
   * L TİPİNDE 3. ADIM BAŞKA: KUTU DEĞİL KÖŞE ÇİZGİSİ.
   *
   * Düz ekranda yerleşim bir ALAN (dikdörtgen ölçü kutusu). L'de yerleşimi
   * belirleyen şey alan değil, ekranın kırıldığı yer — mekânın köşesi. Bu
   * yüzden L seçiliyken 3. adım köşenin iki ucunu ve gerçek yüksekliğini
   * soruyor; kutu hiç kurulmuyor.
   *
   * Bayrak yanlışsa hiçbir şey değişmiyor: lKose verilmezse eski akış.
   */
  lKose = false,
  lKoseNoktaSayisi = 0,
  lKoseBoyCm,
  setLKoseBoyCm,
  /* Sütun sayısından hesaplanan kanat genişlikleri — yalnızca gösteriliyor. */
  lKoseKabinSolCm = 0,
  lKoseKabinSagCm = 0,
  lKoseIsaretle,
  /* ÖLÇÜM İLE AYARLA — dört noktayla yerleşim alanı (bkz. App.jsx alanKipi). */
  alanKipi = false,
  alanNoktaSayisi = 0,
  alanVar = false,
  /* Düzenlemede referans adımlarına dönülmüyor. */
  duzenlemede = false,
  onAlanTemizle = null,
  /* İşaretleme geçerli mi (içe çökmüş dörtgen kabul edilmiyor). */
  alanGecerli = true,
  /* GÖRÜNMEYEN KÖŞE — iki kenardan bulunuyor. */
  /* Kenar çizimi alt kipi açık mı (köşe görünmediğinde). */
  kenarCizim = false,
  /* Kaç kenar çizgisi tamamlandı (0–4). */
  kenarCizgiSayisi = 0,
  /* Dört çizgi tamam ve kesişimleri bir alan veriyor mu. */
  kenarAlaniHazir = false,
  onKenarCizimeGec = null,
  onKenarVazgec = null,
  onKenarlardanKur = null,
  /* Kenar çizgilerini yeniden açar: uçları sürüklenebilir olur. */
  /*
   * YERLEŞTİRMEYİ ONAYLA — adımın ana düğmesi.
   * Dört köşe konmadan etkin değil; basınca sıradaki ekrana geçiliyor.
   */
  onYerOnayla = null,
  yerOnayHazir = false,
  /*
   * SIRA KARTI — yalnızca o anki ekran açık, ötekiler tek satır.
   * Hepsi App.jsx'te hesaplanıp hazır metin olarak geliyor: sihirbaz
   * ölçü/kabin hesabı yapmıyor, yalnızca gösteriyor.
   */
  yerSayi = 0,
  yerToplam = 0,
  yerKoseSayisi = 0,
  yerAktifOlcu = '',
  yerAktifKabin = '',
  yerAlanYazi = '',
  yerYerlestirNot = '',
  yerSigdirNot = '',
  /* Ölçü kendi düzleminden değil düz hesaptan geldiyse dolu gelir. */
  yerOlcuUyarisi = '',
  /* Duvarın kendi ölçüsünü girme — referansın yetmediği yüzeyler için. */
  duvarKipi = false,
  duvarKoseSayisi = 0,
  duvarEn = '',
  duvarBoy = '',
  duvarSayisi = 0,
  onDuvarEn,
  onDuvarBoy,
  onDuvarBasla,
  onDuvarVazgec,
  onDuvarKaydet,
  yerSigdirHazir = false,
  /* Kenarlardan köşe bulma — yerleştirme adımının kendi alt kipi. */
  yerKenarKipi = false,
  yerKenarSayisi = 0,
  yerKenarHazir = false,
  onYerKenarBasla = null,
  onYerKenarVazgec = null,
  onKoseGeriAl = null,
  onYerKenardanKur = null,
  onYerSigdir = null,
  yerBitirHazir = false,
  /* Sıradaki ekranın yönergesi ve konan köşe sayısı — tuvalde değil burada. */
  /* Yerleşimi bitir: ölçüm katmanlarını kapatıyor (bkz. App → yerlesimBitti). */
  onYerBitir = null,
  /* Her ekran için bir düğme: yerleştir ya da düzenle. */
  yerListe = [],
  onYerSec = null,
  /* Alan zaten işaretliyse yeniden işaretlemeden yerleştirmeye dönülüyor. */
  onYerlesim = null,
  /* İKİNCİ REFERANS — odak tahmin ediliyorsa ölçümü kesinleştiriyor. */
  odakTahminMi = false,
  odakCozuldu = false,
  odakExiften = false,
  ref2Kipi = false,
  ref2NoktaSayisi = 0,
  ref2UzunlukCm = '',
  setRef2UzunlukCm = null,
  onRef2Isaretle = null,
  onRef2Bitir = null,
  alanOlculenEn = null,
  alanOlculenBoy = null,
  alanElleEn = '',
  alanElleBoy = '',
  setAlanElleEn = null,
  setAlanElleBoy = null,
  onAlanIsaretle = null,
  /*
   * DUVAR DİBİ ADIMI — 3. adımın yeni içeriği.
   * Yönergeyi ve sayacı App hesaplıyor; burada yalnızca gösteriliyor.
   */
  onDuvarIsaretle = null,
  duvarYonergeMetni = '',
  duvarKonan = 0,
  duvarGereken = 2,
  onAlanBitir = null,
  onAlanSigdir = null,
  /* L'nin son adımında çizilen kanat şekli tuşları (bkz. App.jsx). */
  kanatSekli,
  setManuelNot,
  lKoseOran = null,
  /* İşaretlenen çizgi dik mi — yatay bir çizgiden köşe çıkmaz. */
  lKoseDikMi = true,
  /* 3. adım */
  kutuEn,
  setKutuEn,
  kutuBoy,
  setKutuBoy,
  kutuMesaj,
  /* 4. adım — eğim düğmesi: eğim varsa sıfırlar, yoksa referans eğimini uygular */
  onEgim,
  egimVar = false,
  /* 4. adım — çekim mesafesi: perspektifin sertliği (kameranın uzaklığı) */
  mesafeM,
  onMesafe,
  mesafeKilitli = false,
  /* eylemler */
  onGeri,
  onIleri,
  onKutuKur,
  /* Manuel yol: köşe işaretlemeden doğrudan yerleştirme adımına. */
  onElleDuzenle,
  onBitir,
  onKapat,
}) {
  /*
   * ───────────────────────────────────────────────────────────────────────
   * DURUMLAR EN ÜSTTE — HEPSİ, İSTİSNASIZ.
   *
   * Bu dosyada aynı tuzağa dört kez düşüldü: bir durum (useState) ihtiyaç
   * duyulan yerin yanına yazıldı, ama onu okuyan JSX bir const'un içinde
   * DAHA YUKARIDA kuruluyordu. Const'lar yukarıdan aşağı çalıştığı için
   * henüz tanımlanmamış bir değeri okumak çalışma anında hata veriyor
   * (TDZ) ve kart çizilirken uygulama hata ekranına düşüyor.
   *
   * Belirtisi her seferinde aynıydı: bir adımda her şey yolunda, sonraki
   * adımda "Bir şeyler ters gitti".
   *
   * Kural: useState / useRef / useMemo yalnızca buraya yazılır. Nerede
   * kullanıldığının bir önemi yok; tanım her zaman en üstte.
   * eslint "no-use-before-define" bunu artık derlemeden önce yakalıyor.
   * ───────────────────────────────────────────────────────────────────────
   */

  /*
   * AYRINTILAR "?" ARKASINDA.
   *
   * Kartta adım başına dört paragrafa kadar yazı birikmişti; kullanıcı
   * yapılacak işi aramak zorunda kalıyordu. Her adımda bir cümle duruyor,
   * gerisi başlıktaki "?" ile açılıyor. Tercih kart boyunca hatırlanıyor:
   * ayrıntıyı isteyen her adımda yeniden açmak zorunda kalmasın.
   */
  const [detayAcik, setDetayAcik] = useState(false)

  /*
   * MESAFE YAZARKEN ALAN KENDİ METNİNİ GÖSTERİYOR: aradaki yarım
   * yazımlar — "6," gibi — sayıya çevrilip geri yazılsaydı imleç kayardı.
   */
  const [mesafeYazi, setMesafeYazi] = useState(null)
  /*
   * ADIM 0'DA DA ÇİZİLİYOR — ALAN İŞARETLENİYORSA.
   *
   * "Ekran ekle" akış bittikten sonra (adım 0) yeni bir alan işaretlemesi
   * başlatıyor. Burada koşulsuz null dönünce pencere boş çıkıyordu:
   * kullanıcı dört köşeyi işaretliyor ama ne yönerge ne "Alanı onayla"
   * düğmesi görüyordu.
   */
  /*
   * İŞARETLEME SÜRERKEN KART YALNIZCA ONU GÖSTERİYOR.
   *
   * Önce yalnızca "adım yokken" böyleydi. Oysa alan 2. adımdan açılıyor ve
   * adım 2'de kalıyordu: kullanıcı dört köşeyi işaretlerken kartta hâlâ
   * "Referans ölçüyü yazın" başlığı, o adımın düğmeleri ve İKİNCİ bir
   * "Geri" duruyordu. Kart kendini tekrar ediyormuş gibi görünmesinin
   * sebebi buydu.
   */
  const alanTekBasina = !!alanKipi
  /* Yol seçimi: adım da işaretleme de yokken kart yine de duruyor. */
  if (!adim && !alanKipi) return null

  const girdi =
    'w-full min-w-0 rounded-md border border-neutral-300 px-2.5 py-2 text-[15px] text-neutral-800 dark:border-[#39414f] dark:bg-[#1b2029] dark:text-neutral-100'
  const ana =
    'flex-1 rounded-lg px-3 py-2.5 text-[14.5px] font-semibold text-white bg-brand hover:opacity-90 transition-opacity disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed dark:disabled:bg-[#232936] dark:disabled:text-neutral-600'
  const yan =
    'rounded-lg px-3 py-2.5 text-[14px] font-medium text-neutral-500 hover:text-brand transition-colors dark:text-neutral-400'
  const aciklama = 'mt-2 mb-0 text-[13.5px] leading-snug text-neutral-700 dark:text-neutral-300'
  const kucuk = 'mt-1.5 mb-0 text-[13px] leading-snug'

  const basliklar = lKose
    ? { 1: t('sihL.3.baslik'), 2: t('sihL.2.baslik') }
    : {
        1: t('sih.1.baslik'),
        2: t('sih.2.baslik'),
        3: t('yer.baslik'),
        4: t('sih.4.baslik'),
      }
  const adimSayisi = lKose ? L_ADIM_SAYISI : ADIM_SAYISI

  /*
   * ALANIN ÖLÇÜSÜ — tek yerde kurulup iki yerde çiziliyor.
   * Önce yalnızca 4. adımda vardı; akış bitince kaybolyordu ve kullanıcı
   * ölçüyü hiç göremiyordu.
   */
  const alanOlcuAlani = (
    <>
                {/*
                  ALANIN ÖLÇÜSÜ — ölçülen yazılı, elle düzeltilebiliyor.
                  Yazılan değer dörtgeni değiştirmiyor; yalnızca o
                  dörtgenin kaç santim olduğunu söylüyor, kabin hesabı
                  da ona göre yeniden kuruluyor.
                */}
                {(alanOlculenEn > 0 || alanVar) && setAlanElleEn && (
                  <div className="mt-2 rounded-lg border border-neutral-200 dark:border-[#2c333f] px-2.5 py-2">
                    <div className="text-[13px] font-medium text-neutral-700 dark:text-neutral-200">
                      {alanOlculenEn > 0 ? t('sih.alanOlculen') : t('sih.alanGercekOlcu')}
                    </div>
                    {/*
                      OLCULEN DEGER DUZ YAZI OLARAK DA DURUYOR: yalnizca
                      kutularin yer tutucusunda gri gorununce "hicbir sey
                      yazmiyor" izlenimi birakiyordu.
                    */}
                    <div className="mt-0.5 text-[13.5px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {alanOlculenEn} × {alanOlculenBoy} cm
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={alanElleEn}
                        onChange={(e) => setAlanElleEn(e.target.value)}
                        placeholder={t('ref.en')}
                        className={girdi}
                      />
                      <span className="text-[14px] text-neutral-400">×</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={alanElleBoy}
                        onChange={(e) => setAlanElleBoy && setAlanElleBoy(e.target.value)}
                        placeholder={t('ref.boy')}
                        className={girdi}
                      />
                      <span className="text-[14px] font-semibold text-neutral-500 dark:text-neutral-400">cm</span>
                    </div>
                    {detayAcik && (
                      <p className={`${kucuk} text-neutral-500 dark:text-neutral-400`}>
                        {t('sih.alanOlcuIpucu')}
                      </p>
                    )}
                  </div>
                )}
    </>
  )

  /*
   * MESAFE YAZILABİLİR.
   *
   * Yalnızca + / − vardı; 0,1'lik adımlarla 6,2 metreye ulaşmak altmış
   * tıklama demekti. Artık doğrudan yazılıyor, düğmeler ince ayar için
   * duruyor.
   *
   * Yazarken alan KENDİ metnini gösteriyor (mesafeYazi): aradaki yarım
   * yazımlar — "6," gibi — sayıya çevrilip geri yazılsaydı imleç kayardı.
   * Düğmeye basınca ya da alandan çıkınca yerel metin bırakılıyor ve
   * gösterilen değer yine dışarıdan geliyor.
   */
  const mesafeGoster =
    mesafeYazi ?? (mesafeM == null ? '' : Number(mesafeM).toFixed(1).replace('.', ','))
  const mesafeYaz = (metin) => {
    setMesafeYazi(metin)
    const n = Number(String(metin).replace(',', '.'))
    if (onMesafe && Number.isFinite(n) && n >= 0.2) onMesafe(Math.round(n * 100) / 100)
  }

  /* Mesafe adımı: + / − ile 0,1 m, alt sınır 0,2 m. */
  const mesafeDegis = (fark) => {
    if (!onMesafe) return
    setMesafeYazi(null)
    const v = Math.max(0.2, Math.round(((Number(mesafeM) || 0) + fark) * 10) / 10)
    onMesafe(v)
  }

  return (
    <div className="overflow-hidden rounded-xl border-2 border-brand shadow-[0_4px_16px_rgba(41,98,173,0.18)]">
      {/* Başlık şeridi dolu renkte: panelde göz önce buraya gelsin. */}
      <div className="bg-brand px-2.5 py-2 text-white">
        {/*
          İLERLEME — akışın tamamı tek bakışta.

          Önce adım noktaları ve "2/4" vardı; köşe işaretleme adımında ise
          hiçbir gösterge yoktu ve kullanıcı nerede olduğunu kaybediyordu.
          Üstelik "4 adım" sayısı yola göre değişiyor: "alanım var" yolunda
          referans adımı hiç yok.
        */}
        {!lKose && (
          <span className="mb-1 flex items-center gap-1">
            {['referans', 'yerlesim'].map((ad, i, hepsi) => {
              /* İki adım kaldı: ölçeği al, sonra yerleştir. */
              const suAn = adim >= 3 ? 'yerlesim' : 'referans'
              const sira = hepsi.indexOf(suAn)
              const etkin = i === sira
              const bitti = i < sira
              return (
                <span key={ad} className="flex items-center gap-1">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                      etkin ? 'bg-white text-brand' : bitti ? 'bg-white/35 text-white' : 'bg-white/15 text-white/70'
                    }`}
                  >
                    {t('sih.ilerle.' + ad)}
                  </span>
                  {i < hepsi.length - 1 && <span className="text-white/40 text-[10px]">›</span>}
                </span>
              )
            })}
          </span>
        )}
        {/*
          BAŞLIK KENDİ SATIRINDA.

          Önce ilerleme çubuğuyla YAN YANA duruyordu; panel dar olduğu için
          başlığa kalan sütun bir iki kelime genişliğindeydi ve başlık üç
          dört satıra bölünüyordu. Şimdi ilerleme üstte, başlık altında ve
          şeridin tamamını kullanıyor.
        */}
        <div className="flex items-start gap-2">
          <span className="flex-1 text-[14.5px] font-bold leading-tight">
            {alanTekBasina ? t('sih.alanBaslik') : basliklar[adim]}
          </span>
          {/* Ayrıntılar bunun arkasında: kart kalabalıklaşmasın. */}
          <button
            type="button"
            onClick={() => setDetayAcik((o) => !o)}
            aria-label={t('sih.detay')}
            title={t('sih.detay')}
            className={`mt-0.5 shrink-0 h-6 w-6 rounded-full text-[13px] font-bold leading-none transition-colors ${
              detayAcik ? 'bg-white text-brand' : 'bg-white/20 text-white hover:bg-white/30'
            }`}
          >
            ?
          </button>
        </div>
        {/*
          KAPATMA DÜĞMESİ YOK.

          × ile kapatılınca referans verilmemiş oluyor, tasarım hiç
          görünmüyor ve kullanıcının elinde hiçbir yol kalmıyordu. Ölçek
          kurulmadan yapılacak bir iş yok; adım atlanamaz.
          "Baştan başla" sağ panelde duruyor.
        */}
      </div>

      <div className="bg-brand/[0.05] px-2.5 pb-2.5 pt-1 dark:bg-brand/[0.1]">
        {/* key={adim}: adım değişince geçiş yeniden oynasın. */}
        <div key={adim} className="sih-adim">
          {/* L 1 — KÖŞE ÇİZGİSİ */}
          {!alanKipi && lKose && adim === 1 && (
            <>
              <p className={aciklama}>{t('sihL.3.aciklama')}</p>
              <p className={`${kucuk} text-neutral-500 dark:text-neutral-400`}>{t('sihL.3.gizli')}</p>
              <p className="mt-2 mb-0 rounded-md bg-brand/15 px-2 py-1.5 text-[13.5px] font-semibold text-brand dark:bg-brand/25">
                {lKoseNoktaSayisi === 0
                  ? t('sihL.3.durum0')
                  : lKoseNoktaSayisi === 1
                    ? t('sihL.3.durum1')
                    : t('sihL.3.durum2')}
              </p>
              {/* Yatay çizgi uyarısı: sebebiyle birlikte, devam da kapalı. */}
              {lKoseNoktaSayisi >= 2 && !lKoseDikMi && (
                <p className={`${kucuk} text-amber-600 dark:text-amber-400`}>{t('sihL.3.dikDegil')}</p>
              )}
              <div className="mt-2 flex items-center gap-1.5">
                {lKoseNoktaSayisi > 0 && (
                  <button type="button" onClick={lKoseIsaretle} className={yan}>
                    {t('sihL.3.tekrar')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onIleri}
                  disabled={lKoseNoktaSayisi < 2 || !lKoseDikMi}
                  className={ana}
                >
                  {t('sih.devam')}
                </button>
              </div>
            </>
          )}

          {/* L 2 — ÖLÇÜLER */}
          {!alanKipi && lKose && adim === 2 && (
            <>
              <p className={aciklama}>{t('sihL.2.aciklama')}</p>
              <label className="mt-2 block text-[13px] font-semibold text-neutral-600 dark:text-neutral-400">
                {t('sihL.kose')}
              </label>
              <div className="mt-1 flex items-center gap-1.5">
                <input
                  type="number"
                  min="1"
                  step="1"
                  autoFocus
                  value={lKoseBoyCm}
                  onChange={(e) => setLKoseBoyCm(e.target.value)}
                  placeholder={t('sihL.3.boyPh')}
                  className={girdi}
                />
                <span className="text-[14px] font-semibold text-neutral-500 dark:text-neutral-400">cm</span>
              </div>
              {/*
                KANAT GENİŞLİKLERİ SORULMUYOR, HESAPLANIYOR.

                Sütun sayısı ve kabin ölçüsü zaten biliniyor: sol kanat kaç
                kabinse o kadar geniş. Kullanıcıya sormak aynı sayıyı ikinci
                kez istemek olurdu. Yine de yazılıyor — neyin yerleştiği
                görünsün.
              */}
              <p className={`${kucuk} text-neutral-500 dark:text-neutral-400`}>
                {t('sihL.kanatlar')}: {Math.round(lKoseKabinSolCm)} + {Math.round(lKoseKabinSagCm)} cm
              </p>
              {lKoseOran > 0 ? (
                lKoseOran > 1 ? (
                  <p className={`${kucuk} text-amber-600 dark:text-amber-400`}>{t('sihL.3.tasiyor')}</p>
                ) : lKoseOran < 0.2 ? (
                  /*
                    Ekran köşenin beşte birinden küçükse yazılan santim büyük
                    ihtimalle yanlış (metre yerine santim, ya da duvarın eni).
                    Ekran o oranda minicik çiziliyor ve köşe hiç okunmuyor.
                  */
                  <p className={`${kucuk} text-amber-600 dark:text-amber-400`}>
                    {t('sihL.3.hazir')} <strong>%{Math.round(lKoseOran * 100)}</strong> —{' '}
                    {t('sihL.3.cokKucuk')}
                  </p>
                ) : (
                  <p className={`${kucuk} text-emerald-700 dark:text-emerald-400`}>
                    {t('sihL.3.hazir')} <strong>%{Math.round(lKoseOran * 100)}</strong>
                  </p>
                )
              ) : (
                <p className={`${kucuk} text-amber-600 dark:text-amber-400`}>{t('sihL.3.eksik')}</p>
              )}
              <div className="mt-2 flex items-center gap-1.5">
                <button type="button" onClick={onGeri} className={yan}>
                  {t('sih.geri')}
                </button>
                {/*
                  Ölçüden sonra akış BİTMİYOR: kanat şekli de kurulumun bir
                  parçası. Ayrı bir düğmenin arkasına koymak, biten bir işin
                  üstüne ikinci bir iş eklemek gibi duruyordu.
                */}
                <button type="button" onClick={onIleri} disabled={!(lKoseOran > 0)} className={ana}>
                  {t('sih.devam')}
                </button>
              </div>
            </>
          )}

          {/* L3 — KANAT ŞEKLİ */}
          {!alanKipi && lKose && adim === 3 && (
            <>
              <p className={aciklama}>{t('sihL.3.sekilAciklama')}</p>
              {kanatSekli}
              <div className="mt-2 flex items-center gap-1.5">
                <button type="button" onClick={onGeri} className={yan}>
                  {t('sih.geri')}
                </button>
                <button type="button" onClick={onBitir} className={ana}>
                  {t('sihL.bitir')}
                </button>
              </div>
            </>
          )}

          {/* 1 — İKİ NOKTA */}
          {!alanKipi && !lKose && adim === 1 && (
            <>
              {detayAcik && (
                <p className={`${kucuk} text-neutral-500 dark:text-neutral-400`}>{t('sih.1.detay')}</p>
              )}
              {/*
                REFERANS TÜRÜ SEÇİMİ KALDIRILDI.

                Tek tür var: iki nokta. Perspektif alanın kendi dört
                köşesinden ve gerçek ölçüsünden çıkıyor; referansın işi
                yalnızca santim ölçeğini vermek. İki seçenek kullanıcıya
                gereksiz bir karar sorduruyordu (bkz. App.jsx refTur).
              */}
              <p className={aciklama}>
                {refTur === 'dortgen' ? t('sih.1.aciklamaDort') : t('sih.1.aciklama')}
              </p>
              {/* Aynı duvar uyarısı ayrıntıya taşındı (bkz. sih.1.detay). */}
              {/* Sıradaki iş: fotoğrafa tıklamak. Belirgin dursun. */}
              <p className="mt-2 mb-0 rounded-md bg-brand/15 px-2 py-1.5 text-[13.5px] font-semibold text-brand dark:bg-brand/25">
                {refTur === 'dortgen'
                  ? refNoktaSayisi < 4
                    ? t('sih.1.durumDort') + ' ' + (refNoktaSayisi + 1) + '/4'
                    : /* Dört köşe kipinde iki nokta kipinin yazısı çıkıyordu. */
                      t('sih.1.durumDortHazir')
                  : refNoktaSayisi === 0
                    ? t('sih.1.durum0')
                    : refNoktaSayisi === 1
                      ? t('sih.1.durum1')
                      : t('sih.1.durum2')}
              </p>
              <div className="mt-2 flex items-center gap-1.5">
                {refNoktaSayisi > 0 && (
                  <button type="button" onClick={onIsaretle} className={yan}>
                    {t('sih.1.tekrar')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onIleri}
                  disabled={refNoktaSayisi < (refTur === 'dortgen' ? 4 : 2)}
                  className={ana}
                >
                  {t('sih.devam')}
                </button>
              </div>
            </>
          )}

          {/* 2 — GERÇEK UZUNLUK */}
          {!alanKipi && !lKose && adim === 2 && (
            <>
              <p className={aciklama}>
                {refTur === 'dortgen' ? t('sih.2.aciklamaDort') : t('sih.2.aciklama')}
              </p>
              {detayAcik && (
                <p className={`${kucuk} text-neutral-500 dark:text-neutral-400`}>{t('sih.2.detay')}</p>
              )}
              <div className="mt-2 flex items-center gap-1.5">
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  autoFocus
                  value={refUzunlukCm}
                  onChange={(e) => setRefUzunlukCm(e.target.value)}
                  placeholder={refTur === 'dortgen' ? t('ref.en') : t('ref2.uzunlukPh')}
                  className={girdi}
                />
                {refTur === 'dortgen' && (
                  <>
                    <span className="text-[14px] text-neutral-400">×</span>
                    <input
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={refBoyCm}
                      onChange={(e) => setRefBoyCm(e.target.value)}
                      placeholder={t('ref.boy')}
                      className={girdi}
                    />
                  </>
                )}
                <span className="text-[14px] font-semibold text-neutral-500 dark:text-neutral-400">cm</span>
              </div>
              {refTur === 'dortgen' ? (
                refDuzlem ? (
                  <p className={`${kucuk} text-emerald-700 dark:text-emerald-400`}>
                    {t('sih.duzlemHazir')} — {refDuzlem.enCm} × {refDuzlem.boyCm} cm
                  </p>
                ) : (
                  <p className={`${kucuk} text-amber-600 dark:text-amber-400`}>{t('sih.duzlemYok')}</p>
                )
              ) : refPxCm ? (
                /*
                  ÖLÇEK SATIRI SADE.

                  "388 px / 210 cm = 1,849 px/cm · eğim 90,0°" müşteriye
                  hiçbir şey anlatmıyor, teknik bir ayrıntı. Yerine olup
                  bittiğini söyleyen tek bir satır.
                */
                <p className={`${kucuk} text-emerald-700 dark:text-emerald-400`}>
                  {t('sih.olcekAlindi')}
                </p>
              ) : refOlcek?.sebep === 'cokKisa' ? (
                <p className={`${kucuk} text-amber-600 dark:text-amber-400`}>{t('ref2.cokKisa')}</p>
              ) : null}
              {/*
                BU KART YALNIZCA ÖLÇEĞİ KURUYOR.

                Santim kutusu ile "ne yapalım" seçimi aynı kartta duruyordu;
                kullanıcı ölçüyü yazmadan seçeneklere bakıyor, iki ayrı işi
                aynı anda okumak zorunda kalıyordu. Seçim kendi adımına
                (3) taşındı.
              */}
              <div className="mt-2 flex items-center gap-1.5">
                <button type="button" onClick={onGeri} className={yan}>
                  {t('sih.geri')}
                </button>
                <button
                  type="button"
                  onClick={onIleri}
                  disabled={refTur === 'dortgen' ? !refDuzlem : !refPxCm}
                  className={ana}
                >
                  {t('sih.devam')}
                </button>
              </div>
            </>
          )}

          {/*
            ALAN İŞARETLEME — dört nokta konurken sağ panelde duran kart.

            Tuvalin üstüne yönerge şeridi konmuyor; aynı gerekçe referans
            adımındaki gibi: fotoğrafın üstü temiz kalsın, yönerge burada.
          */}
          {/*
            KENAR ÇİZİMİ — köşe görünmediğinde açılan alt kip.

            Dört kenara birer çizgi çekiliyor, köşeler kesişimlerden
            kuruluyor ve kip kapanıyor; ince ayar yine köşelerden yapılıyor.
          */}
          {alanKipi && kenarCizim && (
            <>
              <p className={aciklama}>{t('sih.kenarAciklama')}</p>
              {detayAcik && (
                <p className={`${kucuk} text-neutral-500 dark:text-neutral-400`}>{t('sih.kenarDetay')}</p>
              )}
              <p
                className={`${kucuk} ${
                  kenarAlaniHazir
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {kenarCizgiSayisi} / 2 {t('sih.kenarSayac')}
              </p>
              <div className="mt-2 flex items-center gap-1.5">
                <button type="button" onClick={onKenarVazgec} className={yan}>
                  {t('sih.vazgec')}
                </button>
                <button
                  type="button"
                  onClick={onKenarlardanKur}
                  disabled={!kenarAlaniHazir}
                  className={ana}
                >
                  {t('sih.kenarKur')}
                </button>
              </div>
              {kenarCizgiSayisi >= 2 && !kenarAlaniHazir && (
                <p className={`${kucuk} text-amber-600 dark:text-amber-400`}>{t('sih.kenarKesismedi')}</p>
              )}
            </>
          )}

          {alanKipi && !kenarCizim && (
            <>
              <p className={aciklama}>{t('sih.alanAciklama')}</p>
              {detayAcik && (
                <p className={`${kucuk} text-neutral-500 dark:text-neutral-400`}>{t('sih.alanDetay')}</p>
              )}
              <p
                className={`${kucuk} ${
                  alanNoktaSayisi >= 4
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {alanNoktaSayisi} / 4
              </p>
              <div className="mt-2 flex items-center gap-1.5">
                {/*
                  İLK KURULUMDA geri referansa döner. DÜZENLEMEDE referansa
                  hiç girilmiyor; sıfırdan işaretlemek isteyen "Temizle"
                  kullanıyor (bkz. App.jsx duzenlemede).
                */}
                {!duzenlemede && adim > 0 && (
                  <button type="button" onClick={onGeri} className={yan}>
                    {t('sih.geri')}
                  </button>
                )}
                {onAlanTemizle && alanNoktaSayisi > 0 && (
                  <button type="button" onClick={onAlanTemizle} className={yan}>
                    {t('sih.alanTemizle')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onAlanBitir}
                  disabled={alanNoktaSayisi < 4 || !alanGecerli}
                  className={ana}
                >
                  {t('sih.alanBitir')}
                </button>
              </div>
              {/* İçe çökmüş dörtgen hiçbir dikdörtgenin görüntüsü değil. */}
              {alanNoktaSayisi === 4 && !alanGecerli && (
                <p className={`${kucuk} text-amber-600 dark:text-amber-400`}>{t('sih.alanGecersiz')}</p>
              )}
              {/*
                KÖŞE GÖRÜNMÜYORSA KENARLARDAN.

                Köşe kadrajın dışında, bir eşyanın arkasında ya da duvar
                orada bitmiyorsa tıklanacak bir köşe yok. O zaman dört
                kenara çizgi çekiliyor ve köşeler kesişimlerden kuruluyor.
              */}
              {/*
                İSTENEN KADAR GÖRÜNMEYEN KÖŞE.

                Düğme dört köşe tamamlanana kadar duruyor: bir fotoğrafta
                birden çok köşe görünmeyebiliyor (iki duvarın arkası, kadrajın
                iki yanı). Her basışta bir köşe ekleniyor ve köşe seçmeye
                dönülüyor; kalanları normal tıklamak da serbest.
              */}
              {onKenarCizimeGec && alanNoktaSayisi < 4 && (
                <button
                  type="button"
                  onClick={onKenarCizimeGec}
                  className="mt-1.5 w-full py-2 rounded-lg text-[14px] font-medium border border-neutral-200 dark:border-[#2c333f] text-neutral-600 dark:text-neutral-400 hover:border-brand hover:text-brand transition-colors"
                >
                  {t('sih.kenarBasla')}
                </button>
              )}
            </>
          )}

          {/*
            ALAN KURULDUKTAN SONRA — sığdırma ve taşıma her an elin altında.
            Sihirbazın hangi adımında olunursa olunsun görünüyor; alan bir kez
            işaretlendikten sonra bunlar kurulumun değil, ayarın parçası.
          */}
          {/*
            SIĞDIRMA VE ALAN ÖLÇÜSÜ YALNIZCA 4. ADIMDA.

            Önce ötekiler dışında her adımda çiziliyordu: referans
            işaretlenirken ya da santim yazılırken kartın altında bir de
            "Tasarımı ölçüye sığdır" ve alan ölçüsü kutuları duruyordu.
            O adımlarda yapılacak iş bu değil; kart kalabalık görünüyor ve
            aynı şeyleri yineliyordu. Yeri 4. adım: kutunun yerine konduğu,
            ölçünün düzeltildiği adım.
          */}

          {/* 3 — KUTU ÖLÇÜSÜ */}
          {/*
            3 — NASIL YERLEŞTİRELİM.

            Ölçek kurulduktan sonra geriye tek soru kalıyor: ekranın yeri
            işaretlenerek mi belirlenecek, yoksa kullanıcı tasarımı kendisi
            mi taşıyacak. Kartın başka işi yok.

            Burada eskiden "yerleşim alanının santimi" yazılıyor ve kutu
            kuruluyordu; o kutu kurma düğmesi kapalı olduğu için (PANEL
            .olcuKutusu) adım çıkmaz sokaktı.
          */}
          {!alanKipi && adim === 3 && !lKose && (
            <>
              {/*
                ───────────────────────────────────────────────────────────
                YERLEŞTİRME — SIRASI GELEN EKRAN AÇIK, ÖTEKİLER TEK SATIR.

                Önce hepsi aynı görünüyordu: alt alta üç "N. ekranı
                yerleştir" düğmesi, üstünde de tek bir yönerge. Kullanıcı
                hangi ekranda olduğunu, o ekranın kaç metre olduğunu ve
                köşelerin kaçını işaretlediğini bir arada göremiyordu.

                Artık sırası gelen ekran AÇIK KART: adı, kabin sayısı,
                gerçek ölçüsü, dört köşenin kaçı dolu ve işaretlenen alanın
                ölçüsü orada. Ötekiler tek satır — yerleşmiş olan yeşil ve
                ölçüsüyle, yerleşmemiş olan soluk ve "bekliyor".
                ───────────────────────────────────────────────────────────
              */}
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-500 dark:text-neutral-400">
                  {t('yer.bolum')}
                </span>
                {yerToplam > 0 && (
                  <span className="rounded-full bg-brand-tint px-2.5 py-0.5 text-[12px] font-semibold tabular-nums text-brand">
                    {yerSayi} / {yerToplam}
                  </span>
                )}
              </div>

              {/*
                ───────────────────────────────────────────────────────────
                SIRASI GELEN KART SABİT, ÖTEKİLER KAYDIRILIYOR.

                Liste tek bir yığındı ve ekran sayısı arttıkça kart aşağı
                doğru büyüyordu: üç ekranda "Geri" panelin dışında kalıyor,
                beş ekranda "Yerleşimi bitir" de görünmüyordu — yani
                kullanıcı o an yapması gereken işi göremiyordu.

                İkiye ayrıldı: sırası gelen ekranın kartı HER ZAMAN görünür
                (işin kendisi orada), öteki ekranlar üçten fazlaysa kendi
                kaydırma kutusuna giriyor. Böylece kartın boyu ekran
                sayısından bağımsız.
                ───────────────────────────────────────────────────────────
              */}
              <div className="mt-2 flex flex-col gap-1.5">
                {yerListe.filter((x) => x.aktif).map((x) => (
                    /* SIRASI GELEN EKRAN — açık kart. */
                    <div
                      key={x.id}
                      /*
                        AÇIK KART BEYAZ, MAVİ DEĞİL.

                        Sihirbazın gövdesi zaten brand-tint; kartı da aynı
                        tonla boyayınca sırası gelen ekran arka plandan
                        ayrışmıyor, öteki satırlarla aynı ağırlıkta
                        görünüyordu. Beyaz zemin ve kalın kenar, "şu an
                        burasıyla uğraşıyorsun" demenin en sessiz yolu.
                      */
                      className="rounded-lg border-2 border-brand bg-white p-3 dark:bg-[#1b2029]"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[15px] font-semibold text-neutral-800 dark:text-neutral-100">
                          {t('yer.ekranN').replace('{0}', String(x.sira))}
                        </span>
                        <span className="text-[12px] tabular-nums text-neutral-600 dark:text-neutral-300">
                          {yerAktifKabin}
                          {yerAktifKabin && yerAktifOlcu ? ' · ' : ''}
                          {yerAktifOlcu}
                        </span>
                      </div>

                      {yerKoseSayisi < 4 && (
                        <p className="mt-1.5 mb-0 text-[13px] leading-snug text-neutral-700 dark:text-neutral-300">
                          {t('yer.koseTikla')}
                        </p>
                      )}

                      {/* Dört köşenin kaçı dolu — noktalar ve sayı. */}
                      <div className="mt-2 flex items-center gap-2 rounded-lg border border-brand/40 bg-white px-3 py-2 dark:border-[#2c333f] dark:bg-[#1b2029]">
                        {[0, 1, 2, 3].map((i) => (
                          <span
                            key={i}
                            aria-hidden="true"
                            className={`h-2.5 w-2.5 rounded-full ${
                              i < yerKoseSayisi
                                ? 'bg-brand'
                                : 'border border-neutral-400 dark:border-neutral-600'
                            }`}
                          />
                        ))}
                        <span className="ml-0.5 text-[12px] font-medium tabular-nums text-neutral-600 dark:text-neutral-300">
                          {t('yer.kose').replace('{0}', String(yerKoseSayisi))}
                          {yerAlanYazi ? ' · ' + yerAlanYazi : ''}
                        </span>
                      </div>

                      {/*
                        ───────────────────────────────────────────────────
                        KÖŞE GÖRÜNMÜYORSA KENARLARDAN.

                        Duvarın köşesi bir kolonun arkasında kalıyor,
                        kadrajın dışına düşüyor ya da duvar orada hiç
                        bitmiyorsa tıklanacak bir köşe yok. O zaman o
                        köşeye bakan İKİ KENARA birer çizgi çekiliyor ve
                        köşe kesişimlerinden kuruluyor.

                        Araç alan işaretlemede zaten vardı; sırayla
                        yerleştirmeye geçince oraya bağlanmamıştı
                        (bkz. App.jsx yerKenarCizimeGec).
                        ───────────────────────────────────────────────────
                      */}
                      {yerKenarKipi ? (
                        <>
                          <p className="mt-2 mb-0 text-[13px] leading-snug text-neutral-700 dark:text-neutral-300">
                            {t('sih.kenarAciklama')}
                          </p>
                          <p
                            className={`${kucuk} tabular-nums ${
                              yerKenarHazir
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-neutral-500 dark:text-neutral-400'
                            }`}
                          >
                            {yerKenarSayisi} / 2 {t('sih.kenarSayac')}
                            {yerKenarHazir ? ' · ' + t('sih.kesisimHazir') : ''}
                          </p>
                          <div className="mt-2 flex items-center gap-1.5">
                            <button type="button" onClick={onYerKenarVazgec} className={yan}>
                              {t('sih.vazgec')}
                            </button>
                            <button
                              type="button"
                              onClick={onYerKenardanKur}
                              disabled={!yerKenarHazir}
                              className={ana}
                            >
                              {t('sih.kenarKur')}
                            </button>
                          </div>
                          {yerKenarSayisi >= 2 && !yerKenarHazir && (
                            <p className={`${kucuk} text-amber-600 dark:text-amber-400`}>
                              {t('sih.kenarKesismedi')}
                            </p>
                          )}
                        </>
                      ) : (
                      <>
                      {/* ÖLÇÜYÜ KORUYAN YOL. */}
                      {onYerOnayla && (
                        <>
                          <button
                            type="button"
                            onClick={onYerOnayla}
                            disabled={!yerOnayHazir}
                            className={`mt-2 w-full ${ana} disabled:opacity-40`}
                          >
                            {t('yer.onayla')}
                          </button>
                          {yerYerlestirNot && (
                            <p className="mt-1 mb-0 text-[11.5px] leading-snug text-neutral-600 dark:text-neutral-400">
                              {yerYerlestirNot}
                            </p>
                          )}
                        </>
                      )}

                      {/* ÖLÇÜYÜ BÜYÜTEN YOL — ikisi yan yana, farkı yazıyor. */}
                      {onYerSigdir && (
                        <>
                          <button
                            type="button"
                            onClick={onYerSigdir}
                            disabled={!yerSigdirHazir}
                            className="mt-2 w-full rounded-lg border border-brand bg-white px-3 py-2.5 text-[14px] font-semibold text-brand transition-colors hover:bg-brand-tint disabled:cursor-not-allowed disabled:border-neutral-300 disabled:bg-transparent disabled:text-neutral-400 dark:bg-transparent dark:hover:bg-[#1b2436] dark:disabled:border-[#2c333f] dark:disabled:text-neutral-600"
                          >
                            {t('ekran.alanaSigdir')}
                          </button>
                          {yerSigdirNot && (
                            <p className="mt-1 mb-0 text-[11.5px] leading-snug text-neutral-600 dark:text-neutral-400">
                              {yerSigdirNot}
                            </p>
                          )}
                          {/*
                            ÖLÇÜ YAKLAŞIKSA UYARI — turuncu, sayının hemen altında.
                            Alan referansın ölçüldüğü yüzeyde değilse
                            perspektif hesabı kurulamıyor ve ölçü düz
                            hesaptan geliyor (bkz. alanOlcu.js).
                          */}
                          {yerOlcuUyarisi && (
                            <p className="mt-1 mb-0 text-[11.5px] leading-snug text-amber-600 dark:text-amber-400">
                              {yerOlcuUyarisi}
                            </p>
                          )}
                        </>
                      )}

                      {/*
                        ───────────────────────────────────────────────────
                        DUVARIN KENDİ ÖLÇÜSÜ.

                        Referans tek bir yüzeyin ölçeğini veriyor:
                        fotoğrafta 1 metre her yerde aynı pikseli etmiyor.
                        Başka bir duvardaki alan o referanstan ölçülemez.

                        Kullanıcı o duvarın dört köşesini işaretleyip
                        gerçek en ve boyunu yazınca duvar kendi ölçeğini
                        kazanıyor; içindeki her alan kesin ölçülüyor.

                        Zorunlu değil — girilmezse ölçü yaklaşık kalıyor
                        ve yukarıdaki turuncu satır bunu söylüyor.
                        ───────────────────────────────────────────────────
                      */}
                      {duvarKipi ? (
                        <div className="mt-2 rounded-lg border border-brand bg-brand-tint p-2">
                          <p className={kucuk}>
                            {t('dolcu.koseTikla')}
                            {' · '}
                            {t('dolcu.kose').replace('{0}', String(duvarKoseSayisi))}
                          </p>
                          {duvarKoseSayisi === 4 && (
                            <div className="mt-2 flex items-center gap-2">
                              <label className="flex min-w-0 flex-1 flex-col gap-0.5 text-[12px] text-neutral-600 dark:text-neutral-300">
                                {t('dolcu.en')}
                                <input
                                  type="number"
                                  min="0"
                                  step="0.1"
                                  inputMode="decimal"
                                  value={duvarEn}
                                  onChange={(e) => onDuvarEn && onDuvarEn(e.target.value)}
                                  className="w-full min-w-0 rounded border border-neutral-300 px-1.5 py-1 text-[13px] tabular-nums dark:border-[#39414f] dark:bg-[#141922]"
                                />
                              </label>
                              <label className="flex min-w-0 flex-1 flex-col gap-0.5 text-[12px] text-neutral-600 dark:text-neutral-300">
                                {t('dolcu.boy')}
                                <input
                                  type="number"
                                  min="0"
                                  step="0.1"
                                  inputMode="decimal"
                                  value={duvarBoy}
                                  onChange={(e) => onDuvarBoy && onDuvarBoy(e.target.value)}
                                  className="w-full min-w-0 rounded border border-neutral-300 px-1.5 py-1 text-[13px] tabular-nums dark:border-[#39414f] dark:bg-[#141922]"
                                />
                              </label>
                            </div>
                          )}
                          <div className="mt-2 flex items-center gap-1.5">
                            <button type="button" onClick={onDuvarVazgec} className={yan}>
                              {t('sih.vazgec')}
                            </button>
                            <button
                              type="button"
                              onClick={onDuvarKaydet}
                              disabled={!onDuvarKaydet}
                              className={ana + ' disabled:opacity-40'}
                            >
                              {t('dolcu.kaydet')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        onDuvarBasla && (
                          <>
                            <button
                              type="button"
                              onClick={onDuvarBasla}
                              className="mt-2 w-full rounded-lg border border-dashed border-neutral-300 px-3 py-2 text-[13px] font-medium text-neutral-600 transition-colors hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
                            >
                              {t('dolcu.gir')}
                            </button>
                            <p className="mt-1 mb-0 text-[11.5px] leading-snug text-neutral-500 dark:text-neutral-400">
                              {duvarSayisi > 0
                                ? t('dolcu.kayitli').replace('{0}', String(duvarSayisi))
                                : t('dolcu.aciklama')}
                            </p>
                          </>
                        )
                      )}

                      {/*
                        ───────────────────────────────────────────────────
                        "KÖŞELERİ DÜZELT" DÜĞMESİ KALDIRILDI.

                        Düğme adında "düzelt" yazıyor ama yaptığı şey dört
                        işareti birden SİLMEKTİ: basan kullanıcı fotoğrafı
                        bomboş buluyor ve dördünü yeniden tıklamak zorunda
                        kalıyordu. Düzeltmek isteyen biri için bu bir işlev
                        değil, yaptığı işin kaybı.

                        Üstelik gereksizdi: köşeler konduğu andan itibaren
                        zaten sürüklenebilir tutamak (bkz. ReferansSecici).
                        Yanlış konan bir köşe tutulup doğru yere çekiliyor,
                        ötekilere dokunmadan. Düğmenin vaat ettiği şey
                        halihazırda vardı; eksik olan tek şey bunun
                        SÖYLENMESİYDİ.
                        ───────────────────────────────────────────────────
                      */}
                      {/*
                        GERİ AL — yanlış konan köşeyi silmek.
                        Sürükleyerek düzeltmek ince ayar için; bu ise
                        "buraya hiç olmadı" demenin yolu. Basıldıkça bir
                        köşe gidiyor, dördü de silinebiliyor.
                      */}
                      {onKoseGeriAl && (
                        <button
                          type="button"
                          onClick={onKoseGeriAl}
                          className="mt-1.5 w-full rounded-lg px-3 py-1.5 text-[13px] font-medium text-brand transition-colors hover:opacity-80"
                        >
                          {t('yer.geriAl')}
                        </button>
                      )}

                      {/*
                        Köşe tamamlanana kadar kenar yolu açık: bir
                        fotoğrafta birden çok köşe görünmeyebiliyor.
                      */}
                      {onYerKenarBasla && (
                        <button
                          type="button"
                          onClick={onYerKenarBasla}
                          className="mt-1.5 w-full rounded-lg border border-neutral-200 px-3 py-2 text-[13.5px] font-medium text-neutral-600 transition-colors hover:border-brand hover:text-brand dark:border-[#2c333f] dark:text-neutral-400"
                        >
                          {t('sih.kenarBasla')}
                        </button>
                      )}

                      {/*
                        "KÖŞELERİ DÜZELT" AYRI BİR DÜĞME DEĞİL.

                        İki düğme üst üste duruyordu ve kullanıcı ikisine
                        peş peşe basıyordu: önce "Köşeleri düzelt" (işaretler
                        siliniyor), sonra ortaya çıkan "Köşe görünmüyor"
                        (kenar kipi açılıyor). Oysa yapmak istediği tek şey
                        vardı — kenarlardan köşe bulmak.

                        Tek düğme kaldı ve doğrudan kenar çizimini açıyor;
                        tek bir köşeyi düzeltmek için zaten düğme gerekmiyor,
                        konan köşeler sürüklenebilir tutamak.
                      */}
                      </>
                      )}
                    </div>
                ))}
              </div>

              {/*
                ÖTEKİ EKRANLAR — HER BİRİ TEK SATIR.

                Satırlar iki satırlıktı (ad + altında durum); ekran başına
                46 piksel ediyordu. Aynı bilgi tek satıra sığıyor: solda
                adı, sağda durumu ya da ölçüsü. Üçten fazla ekranda kutu
                kendi içinde kayıyor, kart uzamıyor.
              */}
              {yerListe.some((x) => !x.aktif) && (
                <div
                  className={`mt-1.5 flex flex-col gap-1 ${
                    yerListe.filter((x) => !x.aktif).length > 3
                      ? 'max-h-[116px] overflow-y-auto pr-1'
                      : ''
                  }`}
                >
                  {yerListe
                    .filter((x) => !x.aktif)
                    .map((x) => (
                      <div
                        key={x.id}
                        className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${
                          x.yerlesti
                            ? 'border border-emerald-200 bg-emerald-50/70 dark:border-[#24402f] dark:bg-[#15241c]'
                            : 'border border-neutral-200 dark:border-[#2c333f]'
                        }`}
                      >
                        {x.yerlesti && (
                          <span
                            aria-hidden="true"
                            className="text-[12px] font-bold text-emerald-700 dark:text-emerald-400"
                          >
                            ✓
                          </span>
                        )}
                        <span className="shrink-0 text-[13px] font-medium text-neutral-700 dark:text-neutral-200">
                          {t('yer.ekranN').replace('{0}', String(x.sira))}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-right text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
                          {x.yerlesti ? x.bilgi || t('yer.yerlesti') : t('yer.bekliyor')}
                        </span>
                        {x.yerlesti && onYerSec && (
                          <button
                            type="button"
                            onClick={() => onYerSec(x.sira)}
                            className="shrink-0 rounded-md border border-neutral-300 bg-white px-2 py-0.5 text-[11.5px] font-semibold text-brand transition-colors hover:border-brand dark:border-[#2c333f] dark:bg-[#1b2029]"
                          >
                            {t('yer.duzenleKisa')}
                          </button>
                        )}
                      </div>
                    ))}
                </div>
              )}

              {yerListe.some((x) => x.yerlesti) && (
                <p className={`${kucuk} text-neutral-500 dark:text-neutral-400`}>
                  {t('yer.duzenleNot')}
                </p>
              )}

              {/*
                YERLEŞİMİ BİTİR — ölçümle ilgili ne varsa gizleniyor.
                Hepsi yerleşmeden pasif: yarım bir yerleşimi "bitti" saymak
                kullanıcıyı eksik bir tasarımla baş başa bırakıyordu.
              */}
              {onYerBitir && (
                <button
                  type="button"
                  onClick={onYerBitir}
                  disabled={!yerBitirHazir}
                  className={`mt-2 w-full ${ana} disabled:opacity-40`}
                >
                  {t('yer.bitir')}
                </button>
              )}
              {kutuMesaj && (
                <p className={`${kucuk} text-amber-600 dark:text-amber-400`}>{kutuMesaj}</p>
              )}
              {/* Geri: referansın santimini düzeltmek için. */}
              <div className="mt-2 flex items-center gap-1.5">
                <button type="button" onClick={onGeri} className={yan}>
                  {t('sih.geri')}
                </button>
              </div>
              {/*
                SIFIRLAMANIN BEDELİ YAZIYOR.

                "Baştan başla" paneldeki tek sessiz düğme ama en pahalısı:
                referansı ve bütün yerleşimleri birden siliyor. Ne olacağı
                yazmazken kullanıcı onu "sıradaki ekrana geç" sanıp
                basıyordu.
              */}
              <p className="mt-1 mb-0 text-center text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
                {t('yer.sifirlaNot')}
              </p>
            </>
          )}

          {/* 4 — KONUMLANDIR */}
          {!alanKipi && !lKose && adim === 4 && (
            <>
              <p className={aciklama}>
                {lKose ? t('sihL.4.aciklama') : refDuzlem ? t('sih.4.aciklamaDuzlem') : t('sih.4.aciklama')}
              </p>
              {/* Kutu ipucu L'de yanlış: orada taşınacak bir kutu yok. */}
              {detayAcik && !lKose && (
                <p className={`${kucuk} text-neutral-500 dark:text-neutral-400`}>{t('sih.4.ipucu')}</p>
              )}

              {/*
                TASARIMI SIĞDIR — yalnızca işaretlenmiş bir alan varken.

                Alan işaretlendiğinde tasarım kendi SANTİM ölçüsüyle alanın
                içine giriyor; bu düğme onu alanı dolduracak şekilde büyütüyor
                (montaj payı bırakarak, bkz. sigdirDortgen). İkisi ayrı şey:
                biri gerçek ölçü, öteki "şurayı kaplasın".
              */}
              {/*
                ALANI DÜZENLE.

                Tutamaklar tuvalde kendiliğinden durmuyor (tasarımın üstünü
                kapatıyorlardı); kullanıcı isteyince açılıyor. Açıkken
                tasarım gizleniyor, kapanınca geri geliyor.
              */}
              {/*
                ALAN YOKKEN (manuel yol) ÖLÇÜ KABİN SAYISIYLA DEĞİŞİYOR.
                Kutuyu köşelerinden çekmek yalnızca duruşunu veriyor; santim
                ölçüsü soldaki sütun/satır sayısından geliyor. Sığdırma
                düğmesi burada yok, çünkü sığdırılacak bir alan yok.
              */}
              {!alanVar && (
                <p className={`${kucuk} text-neutral-500 dark:text-neutral-400`}>
                  {t('sih.elleOlcuNot')}
                </p>
              )}
              {alanVar && onAlanSigdir && (
                <>
                  {/*
                    Ölçü kesin değilken sığdırma açılmıyor: yanlış bir ölçüye
                    sığdırmak yanlış kabin sayısı demek (bkz. sih.olcuKesinDegil).
                  */}
                  {odakCozuldu && (
                  <button
                    type="button"
                    onClick={onAlanSigdir}
                    className="mt-2 w-full py-2 rounded-lg text-[14px] font-semibold bg-brand text-white hover:opacity-90 transition-opacity"
                  >
                    {t('sih.alanSigdir')}
                  </button>
                  )}
                  {alanOlcuAlani}

                  {/*
                    İKİNCİ REFERANS.

                    Ölçüm tahmini bir odak uzaklığına dayanıyorsa (kamera düz
                    tutulmuş, dikey kenarlar paralel) burada haber veriliyor ve
                    ikinci bir bilinen uzunluk isteniyor. Hesaplandıktan sonra
                    teklif kalkıyor; yeniden sorulmuyor.
                  */}
                  {ref2Kipi ? (
                    <div className="mt-2 rounded-lg border border-brand/50 px-2.5 py-2">
                      <p className={aciklama}>{t('sih.ref2Aciklama')}</p>
                      <p
                        className={`${kucuk} ${
                          ref2NoktaSayisi >= 2
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-neutral-500 dark:text-neutral-400'
                        }`}
                      >
                        {ref2NoktaSayisi} / 2
                      </p>
                      {ref2NoktaSayisi >= 2 && setRef2UzunlukCm && (
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0.1"
                            step="0.1"
                            autoFocus
                            value={ref2UzunlukCm}
                            onChange={(e) => setRef2UzunlukCm(e.target.value)}
                            placeholder={t('ref2.uzunlukPh')}
                            className={girdi}
                          />
                          <span className="text-[14px] font-semibold text-neutral-500 dark:text-neutral-400">
                            cm
                          </span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={onRef2Bitir}
                        disabled={ref2NoktaSayisi < 2 || !(Number(String(ref2UzunlukCm).replace(',', '.')) > 0)}
                        className={`mt-2 w-full ${ana}`}
                      >
                        {t('sih.ref2Bitir')}
                      </button>
                    </div>
                  ) : odakCozuldu ? (
                    <p className={`${kucuk} text-emerald-700 dark:text-emerald-400`}>
                      {odakExiften ? t('sih.odakExif') : t('sih.ref2Hazir')}
                    </p>
                  ) : odakTahminMi && onRef2Isaretle ? (
                    <div className="mt-2 rounded-lg border border-brand/50 px-2.5 py-2">
                      <p className={aciklama}>{t('sih.olcuKesinDegil')}</p>
                      <button
                        type="button"
                        onClick={onRef2Isaretle}
                        className={`mt-2 w-full ${ana}`}
                      >
                        {t('sih.ref2Ekle')}
                      </button>
                      <p className={`${kucuk} text-neutral-500 dark:text-neutral-400`}>{t('sih.olcuKesinNot')}</p>
                    </div>
                  ) : null}

                  {detayAcik && (
                    <p className={`${kucuk} text-neutral-500 dark:text-neutral-400`}>
                      {t('sih.alanTasi')}
                    </p>
                  )}
                </>
              )}

              {/*
                ÇEKİM MESAFESİ — ölçeği DEĞİL perspektifi etkiliyor.

                Ölçek referanstan geliyor, bu sayı ona hiç karışmıyor. İşi
                kameranın kutudan ne kadar uzakta durduğunu söylemek: aynı
                açıda çevrilen bir dikdörtgen yakından çok, uzaktan az yamuk
                görünür (bkz. durusKutusu.js). Bu yüzden artık kilitli değil.
              */}
              {PANEL.mesafe && mesafeM != null && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-neutral-200 bg-white px-2 py-1.5 dark:border-[#2c333f] dark:bg-[#1b2029]">
                  <span className="text-[13.5px] text-neutral-600 dark:text-neutral-400">
                    {t('scene.viewDist')}
                  </span>
                  {mesafeKilitli || !onMesafe ? (
                    <span className="text-[14px] font-semibold tabular-nums text-neutral-800 dark:text-neutral-200">
                      {Number(mesafeM).toFixed(2).replace('.', ',')} m
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => mesafeDegis(-0.1)}
                        className="h-7 w-7 rounded-md border border-neutral-300 text-[16px] leading-none text-neutral-600 hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
                      >
                        −
                      </button>
                      <span className="flex items-center gap-1">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={mesafeGoster}
                          onChange={(e) => mesafeYaz(e.target.value)}
                          onBlur={() => setMesafeYazi(null)}
                          className="w-14 rounded-md border border-neutral-300 bg-white px-1.5 py-1 text-center text-[14px] font-semibold tabular-nums text-neutral-800 outline-none focus:border-brand dark:border-[#39414f] dark:bg-[#232936] dark:text-neutral-200"
                        />
                        <span className="text-[13.5px] font-semibold text-neutral-500 dark:text-neutral-400">m</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => mesafeDegis(0.1)}
                        className="h-7 w-7 rounded-md border border-neutral-300 text-[16px] leading-none text-neutral-600 hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
                      >
                        +
                      </button>
                    </span>
                  )}
                </div>
              )}

              {/*
                EĞİM DÜĞMESİ İKİ YÖNLÜ.
                Eğimli kutuda "sıfırla", düz kutuda "ayarla" yazıyor; ikincisi
                referansın ölçülen eğimini geri veriyor. Tek yönlü olduğunda
                sıfırladıktan sonra geri dönmenin yolu yoktu.
                Düzlem kipinde hiç yok: orada perspektif ölçülmüş oluyor.
              */}
              {/* Eğim kutuyu düzeltiyor; L'de kutu yok, köşe çizgisi var. */}
              {PANEL.egim && onEgim && !lKose && (
                <button
                  type="button"
                  onClick={onEgim}
                  className="mt-2 w-full rounded-md border border-neutral-300 bg-white py-2 text-[13.5px] font-medium text-neutral-600 hover:border-brand hover:text-brand dark:border-[#39414f] dark:bg-[#1b2029] dark:text-neutral-300"
                >
                  {egimVar
                    ? t('sih.egimSifirla')
                    : /* Düzlemde geri dönüş ÖLÇÜLEN perspektife; iki noktada referans eğimine. */
                      refDuzlem
                      ? t('sih.egimDuzleme')
                      : t('sih.egimAyarla') +
                        ': ' +
                        (((refAci?.kutuAci || 0) * 180) / Math.PI).toFixed(1).replace('.', ',') +
                        '°'}
                </button>
              )}
              <div className="mt-2 flex items-center gap-1.5">
                <button type="button" onClick={onGeri} className={yan}>
                  {t('sih.geri')}
                </button>
                <button type="button" onClick={onBitir} className={ana}>
                  {t('sih.4.bitir')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
