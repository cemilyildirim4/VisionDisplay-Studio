/**
 * KİOSK MODELLERİ — kullanıcının gönderdiği üç ürün fotoğrafı.
 *
 * Önce katalogdan (2026, s. 31-35) on dört gövde türetilmişti. O liste
 * kaldırıldı: istenen, kataloğun tamamı değil fotoğrafı gönderilen ÜÇ
 * ürün. Uzun liste seçimi zorlaştırıyor ve gerçekte satılmayan gövdeleri
 * teklife sokuyordu.
 *
 * Buradaki üç kayıt fotoğraflardaki ürünlerin karşılığı:
 *   totem-ince   — mağaza girişindeki ince siyah dikey totem
 *   totem-genis  — AVM koridorundaki geniş siyah yönlendirme totemi
 *   pult         — kırmızı, ekranı geriye yatık dokunmatik sıra pultu
 *
 * KOORDİNAT SİSTEMİ. Ekranın sol üst köşesi (0, 0), sağ alt köşesi
 * (1, 1). Eksi değerler ekranın solunda/üstünde, 1'den büyükler
 * sağında/altında. `taban`, zeminin ekran alt kenarından kaç ekran boyu
 * aşağıda olduğunu söylüyor.
 *
 * ŞEKİL ORAN, ÖLÇÜ SANTİM. Parçaların yeri ekrana oranlı yazılı; gövdenin
 * kaç santim olduğu ise `olcu` alanında. Ekranın gerçek ölçüsü ikisinden
 * türüyor (bkz. kioskEkranOlcusu), yani gövde ile ekran hiçbir zaman
 * birbirinden ayrışmıyor.
 *
 * PARÇA TÜRLERİ
 *   kutu  — dikdörtgen (kose ile yuvarlatılır)
 *   yamuk — dört köşesi tek tek verilen dörtgen
 *   aygit — kart okuyucu gibi küçük parçalar
 *
 * Parçalar yazıldıkları sırada çiziliyor: önce arkada kalanlar.
 */

/* Gövde renkleri — fotoğraflardaki yüzeylerden. */
const SIYAH = '#1b1d1f'
const SIYAH_ACIK = '#2b2e31'
const ANTRASIT_KOYU = '#2a2e31'
const KIRMIZI = '#c8352c'
const KIRMIZI_KOYU = '#9c2820'
const BEYAZ = '#e8eaec'

export const KIOSK_MODELLERI = [
  {
    /*
     * İNCE TOTEM (1. fotoğraf).
     *
     * Dikey ekran gövdenin üst yarısında; altında kasanın düz siyah yüzü
     * devam ediyor ve en altta zemine yayılan ince bir taban plakası var.
     * Kasa ekrandan yalnızca bir parmak geniş: ürünün ince duruşu bundan.
     */
    kod: 'totem-ince',
    ad: 'kiosk.totemInce',
    zemin: true,
    taban: 0.98,
    /* 43 inç dikey ekranlı totem: 68 × 198 × 11 cm. */
    olcu: { enCm: 68, boyCm: 198, derinlikCm: 11 },
    parcalar: [
      { tur: 'kutu', x: -0.08, y: -0.1, en: 1.16, boy: 2.0, renk: SIYAH, kose: 0.015 },
      { tur: 'kutu', x: -0.14, y: 1.9, en: 1.28, boy: 0.08, renk: ANTRASIT_KOYU, kose: 0.01 },
      { tur: 'kutu', x: -0.03, y: -0.04, en: 1.06, boy: 1.08, renk: SIYAH_ACIK, kose: 0.01 },
    ],
  },
  {
    /*
     * GENİŞ TOTEM (3. fotoğraf).
     *
     * AVM yönlendirme totemi: ekran yine dikey ama kasa belirgin biçimde
     * geniş — yanlarda kalın siyah yüzeyler, altta logo alanı. Kasa
     * doğrudan zemine iniyor, ayrı bir taban plakası yok.
     */
    kod: 'totem-genis',
    ad: 'kiosk.totemGenis',
    zemin: true,
    taban: 0.54,
    /* 55 inç dikey ekranlı totem: 92 × 200 × 18 cm. */
    olcu: { enCm: 92, boyCm: 200, derinlikCm: 18 },
    parcalar: [
      { tur: 'kutu', x: -0.18, y: -0.12, en: 1.36, boy: 1.66, renk: SIYAH, kose: 0.02 },
      { tur: 'kutu', x: -0.03, y: -0.03, en: 1.06, boy: 1.06, renk: SIYAH_ACIK, kose: 0.01 },
    ],
  },
  {
    /*
     * DOKUNMATİK PULT (2. fotoğraf).
     *
     * Sıra numarası / karşılama pultu: yatık duran yatay ekran, altında
     * ince dikdörtgen bir sütun, sütunun ortasında kart okuyucu ve en
     * altta zemine basan plaka.
     *
     * YATIKLIK ÇİZİLMİYOR. Ekran gerçekte geriye yatık; buradaki çizim
     * ürüne karşıdan bakıyor, o yüzden çerçeve düz bir dikdörtgen.
     */
    kod: 'pult',
    ad: 'kiosk.pult',
    zemin: true,
    taban: 4.46,
    /* Masa yüksekliğinde dokunmatik pult: 41 × 112 × 42 cm. */
    olcu: { enCm: 41, boyCm: 112, derinlikCm: 42 },
    parcalar: [
      { tur: 'kutu', x: 0.26, y: 1.3, en: 0.48, boy: 4.1, renk: KIRMIZI },
      { tur: 'kutu', x: -0.08, y: -0.14, en: 1.16, boy: 1.46, renk: KIRMIZI, kose: 0.035 },
      { tur: 'aygit', x: 0.42, y: 2.4, en: 0.16, boy: 0.1, renk: BEYAZ },
      { tur: 'kutu', x: 0.06, y: 5.32, en: 0.88, boy: 0.14, renk: KIRMIZI_KOYU, kose: 0.01 },
      { tur: 'kutu', x: -0.025, y: -0.03, en: 1.05, boy: 1.06, renk: SIYAH, kose: 0.015 },
    ],
  },
]

/*
 * ═══════════════════════════════════════════════════════════════════════
 * KİOSKUN DERİNLİĞİ — ÜÇÜNCÜ BOYUT.
 *
 * Tablodaki şekil ekranın ÖNÜNDEN bakıldığı hâliyle yazılı: en ve boy
 * var, derinlik yok. Gövde de o yüzden düz bir levha gibi çiziliyordu;
 * döndürülünce arkasında hiçbir şey olmadığı görülüyordu.
 *
 * Derinlik de tablonun kendi birimiyle: ekranın GENİŞLİĞİNİN katı. Her
 * modelin kendi santim derinliği `olcu.derinlikCm` alanında; buradaki
 * çevrim onu ekran genişliğine oranlıyor ki gövde hangi ölçekte çizilirse
 * çizilsin kalınlığı doğru kalsın.
 * ═══════════════════════════════════════════════════════════════════════
 */

/** Gövdenin dış ölçüsü (cm). */
export const kioskOlcusu = (m) => m?.olcu || KIOSK_MODELLERI[0].olcu

/**
 * EKRANIN GERÇEK ÖLÇÜSÜ (cm) — gövdenin ölçüsünden türüyor.
 *
 * Tablodaki her şey ekranın birim karesine göre yazılı; gövde o karenin
 * kaç katıysa, ekran da gövdenin o kadarda biri. Böylece tek bir gerçek
 * ölçüden (gövdenin eni ve boyu) ekranın ölçüsü kendiliğinden çıkıyor ve
 * ikisi birbiriyle tutarlı kalıyor.
 *
 * @param {object} m       model kaydı
 * @param {object} sinir   govdeSinirlari(m) sonucu
 */
export const kioskEkranOlcusu = (m, sinir) => {
  const o = kioskOlcusu(m)
  const en = (sinir?.sagE ?? 1) - (sinir?.solE ?? 0)
  const boy = (sinir?.altE ?? 1) - (sinir?.ustE ?? 0)
  if (!(en > 0) || !(boy > 0)) return null
  return { enCm: o.enCm / en, boyCm: o.boyCm / boy }
}

/**
 * Modelin derinliği — ekran genişliğinin katı.
 *
 * Gövdenin santim derinliği, ekranın santim genişliğine bölünüyor; çizim
 * ekran birimiyle çalıştığı için derinlik de o birime çevrilmiş oluyor.
 */
export const kioskDerinligi = (m, sinir) => {
  const o = kioskOlcusu(m)
  const ekran = kioskEkranOlcusu(m, sinir)
  if (!ekran?.enCm || !(o?.derinlikCm > 0)) return 0.3
  return o.derinlikCm / ekran.enCm
}

/** Kod ile model; bulunamazsa ilki (eski kayıtlardaki kodlar için). */
export const kioskModeli = (kod) => KIOSK_MODELLERI.find((m) => m.kod === kod) || KIOSK_MODELLERI[0]
