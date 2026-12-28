import { varlik } from './varlik.js'
import { ORNEK_CANLI, ORNEK_KURE_SETI, ORNEK_TEK_DOSYA, ORNEK_ORANA_KIRP, ORNEK_YON_GORSEL } from './featureFlags.js'
import { ornekOraniniAyarla, ornekKirpKutusu } from './ornekKirp.js'
/**
 * Yüklenen GÖRSELİN üst sınırı (MB).
 *
 * Görsel sunucuya gitmiyor; videoda olduğu gibi tarayıcıda bir blob adresi
 * olarak tutuluyor, yani sınır ağ değil bellek kaynaklı. 3 MB bugünün
 * dosyaları için çok düşüktü: telefonla çekilmiş tek bir fotoğraf ya da
 * ajanstan gelen basılı çözünürlükte bir görsel bile geçemiyordu.
 * 60 MB, video için kabul ettiğimiz 250 MB'ın yanında rahat kalıyor.
 */
export const IMAGE_MAX_MB = 60

/*
 * ÖRNEK GÖRSEL — HAZIR BOYUT SETİ.
 *
 * Örnek görsel (dünya + logo) tek dosya değil, oranlara göre önceden
 * hazırlanmış bir set: public/ornek/kure-N.jpg. KIRPMA YOK: her dosyada
 * görselin tamamı ortada, logo ve dünya hiç kesilmiyor. Tasarımın oranına
 * EN YAKIN dosya seçiliyor (bkz. ornekGorseliSec). Dev ekranlarda biraz
 * yumuşayabilir (Rabia bunu kabul etti).
 *
 * DEFAULT_CONTENT_SRC "let": seçim değişince bütün içe aktaranlar yeni
 * adresi görüyor (ES modül bağı canlı). ORNEK_KURE_SETI false olursa eski
 * Kız Kulesi görseli (default-content.jpg) geri geliyor.
 */
/*
 * Set sık: 8:1'den 1:3'e kadar her adım bir öncekinden %5 dar (66 dosya,
 * bkz. _y15 üretimi). Dosyalarda görselin TAMAMI var, hiç kırpılmıyor;
 * oranı tutmayan kısım uzayın/dünyanın devamıyla dolduruluyor. En yakın
 * dosya seçildiğinde kalan fark en çok %2,5: göze esneme görünmüyor.
 */
const ORNEK_SETI = Array.from({ length: 66 }, (_, i) => ({ oran: 8 / 1.05 ** i, src: varlik('ornek/kure-' + i + '.jpg') }))
export let DEFAULT_CONTENT_SRC = ORNEK_YON_GORSEL ? varlik('ornek/yatay.jpg') : ORNEK_CANLI ? varlik('ornek/canli.jpg') : ORNEK_KURE_SETI ? ORNEK_SETI[29].src : varlik('default-content.jpg')
/*
 * Panel küçük resmi hep aynı, KÜÇÜK dosya (~100 KB): seçim değişince küçük
 * resim oynamasın ve 1 MB'lık büyük dosyayı beklemeden hemen görünsün.
 */
export const ORNEK_KAPAK = ORNEK_YON_GORSEL ? varlik('ornek/yatay-kapak.jpg') : ORNEK_CANLI ? varlik('ornek/canli-kapak.jpg') : ORNEK_KURE_SETI ? varlik('ornek/kure-kapak.jpg') : DEFAULT_CONTENT_SRC

/*
 * SİYAH ARA KARE YOK.
 *
 * Ekranın oranı değişince yeni dosya (~1 MB) inene kadar çizim boş/siyah
 * kalıyordu. Artık yeni dosya ARKADA indiriliyor ve çözülüyor; hazır olana
 * kadar elde zaten yüklü olan en yakın dosya gösteriliyor, hazır olunca
 * dinleyiciler (App) haber alıp yeniden çiziyor.
 */
const hazirlar = new Set()
const inenler = new Set()
const dinleyiciler = new Set()
function indir(src) {
  if (hazirlar.has(src) || inenler.has(src) || typeof Image === 'undefined') return
  inenler.add(src)
  const img = new Image()
  img.src = src
  const bitti = () => {
    inenler.delete(src)
    hazirlar.add(src)
    for (const f of dinleyiciler) f()
  }
  ;(img.decode ? img.decode() : Promise.reject()).then(bitti, () => { if (img.complete && img.naturalWidth) bitti(); else img.onload = bitti })
}
/* Yeni dosya hazır olunca çağrılacak fonksiyonu kaydeder; kaldırıcıyı döndürür. */
export function ornekYuklenince(f) {
  dinleyiciler.add(f)
  return () => dinleyiciler.delete(f)
}
if (ORNEK_KURE_SETI) indir(DEFAULT_CONTENT_SRC)

/*
 * KIRPILMIŞ KOPYALAR (ORNEK_ORANA_KIRP): canli.jpg tasarımın oranına göre
 * ortadan kırpılıp tarayıcıda bir kopya (blob) olarak üretiliyor. Oran %1'lik
 * adımlara yuvarlanıyor; aynı orana ikinci kez gerek olunca hazırı kullanılıyor.
 * Kopya hazır olana kadar elde olan son görsel duruyor (siyah kare yok).
 */
/* Dikey tasarıma dikey, yatay ya da kare tasarıma yatay kaynak (ORNEK_YON_GORSEL). */
const ornekKaynagi = (oran) =>
  ORNEK_YON_GORSEL ? varlik(oran < 1 ? 'ornek/dikey.jpg' : 'ornek/yatay.jpg') : varlik('ornek/canli.jpg')
const kirpilmislar = new Map()
const uretilenler = new Set()
const kaynakGorseller = new Map()
function kirpilmisUret(anahtar, oran) {
  if (uretilenler.has(anahtar) || typeof document === 'undefined') return
  uretilenler.add(anahtar)
  const kaynakSrc = ornekKaynagi(oran)
  let kaynakGorsel = kaynakGorseller.get(kaynakSrc)
  const yap = () => {
    const im = kaynakGorsel
    const k = ornekKirpKutusu(im.naturalWidth, im.naturalHeight, oran)
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(k.sw))
    c.height = Math.max(1, Math.round(k.sh))
    const g = c.getContext('2d')
    if (!g) return uretilenler.delete(anahtar)
    g.imageSmoothingQuality = 'high'
    g.drawImage(im, k.sx, k.sy, k.sw, k.sh, 0, 0, c.width, c.height)
    c.toBlob((b) => {
      if (!b) return uretilenler.delete(anahtar)
      kirpilmislar.set(anahtar, URL.createObjectURL(b))
      for (const f of dinleyiciler) f()
    }, 'image/jpeg', 0.93)
  }
  if (!kaynakGorsel) {
    kaynakGorsel = new Image()
    kaynakGorsel.src = kaynakSrc
    kaynakGorseller.set(kaynakSrc, kaynakGorsel)
  }
  if (kaynakGorsel.complete && kaynakGorsel.naturalWidth > 0) yap()
  else {
    kaynakGorsel.addEventListener('load', yap, { once: true })
    kaynakGorsel.addEventListener('error', () => uretilenler.delete(anahtar), { once: true })
  }
}

/* Oranı (en / boy) verilen alana en yakın örnek dosyayı seçiyor. */
export function ornekGorseliSec(oran) {
  if (ORNEK_ORANA_KIRP && (ORNEK_CANLI || ORNEK_YON_GORSEL) && oran > 0 && Number.isFinite(oran)) {
    ornekOraniniAyarla(oran)
    const anahtar = Math.round(Math.log(oran) * 100)
    const hazir = kirpilmislar.get(anahtar)
    if (hazir) DEFAULT_CONTENT_SRC = hazir
    else kirpilmisUret(anahtar, Math.exp(anahtar / 100))
    return DEFAULT_CONTENT_SRC
  }
  /* Tek dosya: ekran oranı ne olursa olsun aynı görsel (bkz. ORNEK_TEK_DOSYA). */
  if (ORNEK_TEK_DOSYA || !ORNEK_KURE_SETI || !(oran > 0) || !Number.isFinite(oran)) return DEFAULT_CONTENT_SRC
  const uzak = (o) => Math.abs(Math.log(o.oran / oran))
  let enIyi = ORNEK_SETI[0]
  for (const o of ORNEK_SETI) if (uzak(o) < uzak(enIyi)) enIyi = o
  if (hazirlar.has(enIyi.src)) {
    DEFAULT_CONTENT_SRC = enIyi.src
  } else {
    indir(enIyi.src)
    /* Beklerken: yüklü olanların en yakını (hiçbiri yoksa eski seçim). */
    let yedek = null
    for (const o of ORNEK_SETI) if (hazirlar.has(o.src) && (!yedek || uzak(o) < uzak(yedek))) yedek = o
    if (yedek) DEFAULT_CONTENT_SRC = yedek.src
  }
  return DEFAULT_CONTENT_SRC
}

/*
 * KAVİS DERİNLİĞİ — TEK GERÇEK HESAP, İKİ YÖN.
 *
 * Eskiden iki tipin AYRI derinlik oranı vardı (içe 0,13 · dışa 0,16) ve bu
 * "görsel denge" gerekçesiyle konmuştu. İki sonucu oldu:
 *   • Aynı açıda iki tip farklı derinlikte çiziliyordu, yani içe kavisli
 *     dışa kavislinin aynadaki görüntüsü değildi.
 *   • Açı listesi derinlikten türediği için içe kavisde en çok 58° çıkıyordu;
 *     64° düğmesi vardı ama seçilemiyordu — basınca çizim değişiyor, yazı
 *     32°'de kalıyordu (ölçüldü).
 *
 * Artık tek fiziksel model var. LED kabinleri bükülünce YÜZEY UZUNLUĞU
 * değişmiyor, yani ekranın genişliği yayın uzunluğudur:
 *
 *   R = W / θ                (θ radyan)
 *   d = R · (1 − cos(θ/2))   (sagitta — yayın derinliği)
 *
 * İki tip aynı d'yi kullanıyor; fark yalnızca yönde (bkz. curvedRenderer →
 * edgeAt: konkavda orta KISALIR, konveksde UZAR).
 */

/** Kurulabilen en büyük yay açısı (derece) — kavis yüzdesi 100 bunu verir. */
export const KAVIS_EN_COK_ACI = 64

/** Yay açısının (derece) karşılığı olan derinlik / genişlik oranı. */
function yayDerinlikOrani(aciDerece) {
  const t = (Number(aciDerece) || 0) * (Math.PI / 180)
  if (!(t > 0)) return 0
  const R = 1 / t // W = 1 alınmış hâli
  return R * (1 - Math.cos(t / 2))
}

/** %100 kavisin derinlik oranı (≈ 0,136). İki tip için de aynı. */
export const KAVIS_DERINLIK_ORANI = yayDerinlikOrani(KAVIS_EN_COK_ACI)

/**
 * Ekran tipine göre kavis derinliği oranı.
 * Parametre, çağıranların imzası bozulmasın diye duruyor; iki yön de aynı.
 */
export const curveDepthFor = () => KAVIS_DERINLIK_ORANI

/** Kavis yüzdesinin karşılığı olan yay açısı (radyan). */
function yayAcisiRad(curveAmount) {
  const p = Math.max(0, Math.min(100, Number(curveAmount) || 0)) / 100
  const hedef = p * KAVIS_DERINLIK_ORANI
  if (!(hedef > 0)) return 0
  /*
   * d(θ) kapalı biçimde ters çevrilemiyor ama θ arttıkça d de sürekli
   * artıyor; 40 adım ikiye bölme mikron altı hassasiyet veriyor.
   */
  let alt = 0
  let ust = KAVIS_EN_COK_ACI * (Math.PI / 180)
  for (let i = 0; i < 40; i++) {
    const orta = (alt + ust) / 2
    if ((1 - Math.cos(orta / 2)) / orta < hedef) alt = orta
    else ust = orta
  }
  return (alt + ust) / 2
}

/**
 * Kavis yüzdesinin karşılığı olan TOPLAM YAY AÇISI (derece).
 *
 * Yüzde doğrudan açı değildir: önce derinliğe (sagitta) çevrilir, açı ondan
 * türer. Genişlik sadeleştiği için sonuç ekran boyutundan bağımsızdır —
 * 3 kabinlik ve 12 kabinlik duvar aynı yüzdede aynı açıyı verir.
 *
 *   d = (%/100) × W × oran      R = W²/(8d) + d/2      açı = 2·asin(W/2R)
 *
 * Bu, Scene3D'deki `yayOlculeri` ile AYNI formül; burada yalnızca kullanıcıya
 * gösterilecek sayıyı üretiyor (W = 1 alınmış hâli).
 */
export function curveArcDegrees(curveAmount) {
  return Math.round((yayAcisiRad(curveAmount) * 180) / Math.PI)
}

/**
 * KAVİS ÇAPI ↔ KAVİS YÜZDESİ.
 *
 * Kullanıcı montajı çapla düşünüyor: "3 metre çapında bir silindir".
 * Yüzde ise derinliği (sagitta) ölçüyor. İkisi aynı geometrinin iki yüzü;
 * kiriş (ekran genişliği) W, derinlik d ve yarıçap R arasında
 *
 *   R = W² / (8d) + d/2        d = R − √(R² − W²/4)
 *
 * bağıntısı var. Aşağıdaki iki işlev bu bağıntının iki yönü.
 */

/** Verilen kavis yüzdesinin karşılığı olan çap (metre). */
export function curveDiameterM(curveAmount, concave, genislikM) {
  const W = Number(genislikM) || 0
  const t = yayAcisiRad(curveAmount)
  if (!(W > 0) || !(t > 0)) return null
  return (2 * W) / t
}

/** Verilen çapın karşılığı olan kavis yüzdesi (0–100). */
export function curveAmountForDiameter(capM, concave, genislikM) {
  const W = Number(genislikM) || 0
  const R = (Number(capM) || 0) / 2
  if (!(W > 0) || !(R > 0)) return 0
  /* θ = W / R — yay uzunluğu ekran genişliği olduğu için doğrudan. */
  const aci = (W / R) * (180 / Math.PI)
  return Math.round(curveAmountForArc(aci))
}

/**
 * LED panel görünümü — kapalı (görüntüsüz) gerçek panel gibi.
 * Neredeyse siyah yüzey; hafif degrade yalnızca panelin ışığa göre parlamasını taklit eder.
 */
export const LED_GRADIENT =
  'linear-gradient(160deg, #1a1a1e 0%, #101013 45%, #17171b 75%, #0d0d10 100%)'

/** LED nokta dokusunun varsayılan hücre boyutu (px) — küçük önizlemeler için. */
export const LED_DOT_SIZE = 5

/**
 * TEK KABİNDEKİ diyot sayısı (temsili).
 * Gerçek bir 320 × 160 mm kabinde binlerce diyot var; ekranda o yoğunluk
 * ayırt edilemeyeceği için desen bu sayıda temsil ediliyor. Önemli olan
 * diyotların KABİNE ait olması: kabin eklendikçe aynı desen tekrarlanır.
 */
export const LEDS_PER_CABINET_X = 16
export const LEDS_PER_CABINET_Y = 8

/** Bir diyot hücresi bundan küçükse desen çizilmez (nokta nokta seçilemez, kir gibi durur). */
export const MIN_DOT_PX = 3

/**
 * Panel yüzeyindeki LED diyotları.
 * Siyah zeminde açık noktalar (diyot mercekleri), aralarında koyu boşluk.
 * Fotoğraf/video içerikte de aynı doku biner — gerçek panelde de öyle görünür.
 */
export const ledDotsStyle = (dotW = LED_DOT_SIZE, dotH = dotW) => {
  const r = Math.max(0.4, Math.min(dotW, dotH) * 0.15)
  return {
    backgroundImage: `radial-gradient(circle, rgba(185,192,205,0.13) ${r}px, rgba(0,0,0,0.22) ${r * 1.35}px)`,
    backgroundSize: `${dotW}px ${dotH}px`,
  }
}

/**
 * Bir kabinin piksel ölçüsünden tek diyot hücresinin en/boyunu verir.
 * Canvas ile çizen bileşenler bunu kullanır. Diyotlar ayırt edilemeyecek
 * kadar sıklaşırsa null döner.
 */
export function ledDotSize(cellW, cellH) {
  const dotW = cellW / LEDS_PER_CABINET_X
  const dotH = cellH / LEDS_PER_CABINET_Y
  if (!Number.isFinite(dotW) || !Number.isFinite(dotH)) return null
  if (Math.min(dotW, dotH) < MIN_DOT_PX) return null
  return { dotW, dotH }
}

/**
 * Görüntü YAYINDAYKEN panele uygulanan "ışık saçan ekran" etkisi.
 * LED ekran kendi ışığını üretir: renkler daha doygun, parlaklık daha yüksek
 * görünür. Diyot aralarındaki koyu boşluk görüntüyü söndürdüğü için burada
 * bir miktar telafi de yapılır — aksi halde fotoğraf soluk kalıyor.
 */
export const LED_CANLILIK = { doygunluk: 1.3, parlaklik: 1.18, karsitlik: 1.06 }
export const LED_LIT_FILTER = `saturate(${LED_CANLILIK.doygunluk}) brightness(${LED_CANLILIK.parlaklik}) contrast(${LED_CANLILIK.karsitlik})`

/**
 * Panel yüzeyindeki cam parlaması — üstten gelen ışığın yansıması.
 * Çok hafif; ekranın camlı bir yüzeyi olduğunu sezdirir.
 */
export const LED_SHEEN =
  'linear-gradient(168deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 18%, rgba(255,255,255,0) 42%)'

/**
 * VİDEO DUVARI çerçeve payı (bezel).
 *
 * Video duvarında paneller arasında fiziksel bir çerçeve vardır; görüntü bu
 * çizgilerle bölünür. LED duvarı video duvarından ayıran en belirgin fark budur.
 *
 * ÖLÇEK NOTU: Gerçek ölçekte 1,74 mm'lik bir çerçeve ekranda ~0,3 piksel eder,
 * yani hiç görünmez. Bu yüzden — haritalardaki yol çizgileri gibi — görünürlük
 * için abartılır. Oran korunur: 1,74 mm'lik çerçeve, 0,88 mm'likten belirgin
 * şekilde kalın çizilir, böylece modeller kıyaslanabilir.
 */
export const BEZEL_EXAGGERATION = 10
export const BEZEL_COLOR = '#0b0b0d'

/** Panel ölçüsünden çerçeve payının piksel karşılığını verir (abartılı, 1–6 px arası). */
export function bezelPxFor(bezelMm, cellW, panelWidthMm) {
  if (!bezelMm || !panelWidthMm || !Number.isFinite(cellW)) return null
  const pxPerMm = cellW / panelWidthMm
  return Math.min(6, Math.max(1, bezelMm * pxPerMm * BEZEL_EXAGGERATION))
}

/** Paneller arasındaki koyu çerçeve boşluğu (kabin ızgarasının video duvarı karşılığı). */
export const bezelGapStyle = (cellW, cellH, gapPx, color = BEZEL_COLOR) => ({
  backgroundImage: `linear-gradient(to right, ${color} ${gapPx}px, transparent ${gapPx}px), linear-gradient(to bottom, ${color} ${gapPx}px, transparent ${gapPx}px)`,
  backgroundSize: `${cellW}px ${cellH}px`,
})

/**
 * İç L tipi ekranda dikişe doğru kanadın içeri girme oranı (%).
 * Hem ekranın kırpımı (WallPreview) hem mekândaki kasa (Salon/Cephe) bu
 * değeri kullanır; ikisi ayrışırsa çerçeve ekranı tutmaz.
 */
/*
 * L KÖŞESİNİN DERİNLİĞİ.
 *
 * Kısa kenarın üstten ve alttan içeri girme oranı. Yakın kenar uzak
 * kenardan yaklaşık %17 uzun görünür — köşe okunur, perspektif abartılı
 * değil.
 */
/*
 * L KÖŞESİNDE KENARIN KISALMA PAYI (%).
 *
 * 8 iken köşe okunmuyordu: iki kanat karşıdan bakınca sıkışmış tek bir
 * şerit gibi duruyordu. Pay derinleşince kanatların biri öne, biri geriye
 * gidiyor ve 90 derecelik köşe tek bakışta anlaşılıyor.
 */
export const L_KIRILMA_PCT = 15

/*
 * UZAKLAŞAN KANADIN KISALMA ORANI.
 *
 * TAM ÇAPRAZDAN (45°) bakışta İKİ yüz de aynı oranda kısalır: cos45.
 * Simetri köşenin okunması için şart — bir yüz ötekinden büyük çizilince
 * ne iç ne dış köşeye benziyordu. Yüzlerin gerçek ölçüsü değişmiyor.
 */
export const L_KACIS_ORANI = 0.71

/*
 * KAVİS AÇISI 32°'NİN KATLARINDA.
 *
 * Kabinler sabit açılı kilitlerle birleştiği için üretimde her yay açısı
 * kurulamıyor; toplam yay 32°'nin katı olmak zorunda. Yüzde ve çap
 * alanları kullanıcı için kalıyor, ama ikisi de bu duraklardan birine
 * oturuyor — arada bir değer seçilemiyor.
 */
export const KAVIS_ACI_ADIMI = 32

/** Verilen yay açısının (derece) karşılığı olan kavis yüzdesi. */
export function curveAmountForArc(aci) {
  const d = yayDerinlikOrani(aci)
  if (!(d > 0)) return 0
  return Math.max(0, Math.min(100, (d / KAVIS_DERINLIK_ORANI) * 100))
}

/** Bu kavis türünde kurulabilen yay açıları: 0, 32, 64 … (dereceler). */
export function kavisAciSecenekleri() {
  /* İki tip aynı derinlik modelini kullandığı için liste de aynı: 0 · 32 · 64. */
  const liste = []
  for (let a = 0; a <= KAVIS_EN_COK_ACI; a += KAVIS_ACI_ADIMI) liste.push(a)
  return liste
}

/** Yüzdeyi, en yakın kurulabilir açının yüzdesine oturtur. */
export function kavisYuzdesiniOturt(curveAmount, concave) {
  const aci = curveArcDegrees(curveAmount, concave)
  const secenekler = kavisAciSecenekleri()
  let enYakin = secenekler[0]
  for (const a of secenekler) if (Math.abs(a - aci) < Math.abs(enYakin - aci)) enYakin = a
  return Math.round(curveAmountForArc(enYakin))
}
