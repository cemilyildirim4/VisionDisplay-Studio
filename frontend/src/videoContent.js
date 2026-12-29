import { varlik } from './varlik.js'
import { ORNEK_CANLI, ORNEK_LED_VIDEO, ORNEK_TEK_DOSYA, ORNEK_ORANA_KIRP, ORNEK_ILK_VIDEO, ORNEK_IKINCI_VIDEO, ORNEK_UCUNCU_VIDEO } from './featureFlags.js'
import { ornekOraniniAyarla, ornekKirpKutusu } from './ornekKirp.js'
/**
 * Video içerik yardımcıları.
 *
 * İki video kaynağı var:
 *   'sample' → public/sample-video.mp4 (örnek video)
 *   'video'  → kullanıcının yüklediği dosya (blob adresi)
 *
 * Fotoğraftan farkı: video canlı akar, bu yüzden hem DOM'da <video> öğesi
 * olarak (düz ve L tipi ekranlar) hem de tuvale kare kare çizilerek
 * (kavisli ekran) kullanılır.
 */

/*
 * ÖRNEK VİDEO — HAZIR BOYUT SETİ (örnek görseldeki kuralın aynısı).
 *
 * public/ornek-video/led-N.mp4: oranı 8/1,05^N olan 66 dosya. Videonun
 * tamamı her dosyada var, hiç kırpılmıyor; uzun ekranlarda eklenen yer
 * üstte (karenin siyah üst bandı), geniş ekranlarda sağda (logosuz düz
 * metal). SAMPLE_VIDEO_SRC "let": seçim değişince içe aktaranlar yeni
 * adresi görüyor.
 */
const VIDEO_SETI = Array.from({ length: 66 }, (_, i) => ({ oran: 8 / 1.05 ** i, src: varlik('ornek-video/led-' + i + '.mp4') }))
export let SAMPLE_VIDEO_SRC = ORNEK_CANLI ? varlik('ornek-video/dunya-canli.mp4') : ORNEK_LED_VIDEO ? VIDEO_SETI[29].src : varlik('sample-video.mp4')
/* Panel küçük resmi hep aynı dosyadan: seçim değişince oynamasın. */
export const ORNEK_VIDEO_KAPAK = SAMPLE_VIDEO_SRC
/*
 * Panel küçük resmi için SABİT KARE: videonun ilk karesi neredeyse tamamen
 * karanlık (LED'ler henüz yanmıyor), küçük resim siyah görünüyordu. LED'lerin
 * yandığı bir kare ayrı dosya olarak duruyor.
 */
/* İkinci örnek video (bkz. featureFlags ORNEK_IKINCI_VIDEO). */
export const ORNEK_VIDEO2_SRC = varlik('ornek-video/led-canli.mp4')
export const ORNEK_VIDEO2_POSTER = varlik('ornek-video/led-canli-kapak.jpg')
/* Üçüncü örnek video (bkz. featureFlags ORNEK_UCUNCU_VIDEO). */
export const ORNEK_VIDEO3_SRC = varlik('ornek-video/dunya-dongu-v4.mp4')
export const ORNEK_VIDEO3_POSTER = varlik('ornek-video/dunya-dongu-v4-kapak.jpg')
export const ORNEK_VIDEO_POSTER = ORNEK_CANLI ? varlik('ornek-video/dunya-kapak.jpg') : ORNEK_LED_VIDEO ? varlik('ornek-video/led-kapak.jpg') : null

/*
 * SİYAH ARA KARE YOK: yeni ölçünün dosyası arkada oynatılabilir hâle
 * gelene kadar elde hazır olan en yakın dosya gösteriliyor; hazır olunca
 * dinleyiciler (App) haber alıp yeniden çiziyor.
 */
const hazirVideolar = new Set()
const inenVideolar = new Set()
const videoDinleyicileri = new Set()
function videoIndir(src) {
  if (hazirVideolar.has(src) || inenVideolar.has(src) || typeof document === 'undefined') return
  inenVideolar.add(src)
  const v = document.createElement('video')
  v.muted = true
  v.preload = 'auto'
  const bitti = () => {
    v.removeAttribute('src')
    v.load()
    inenVideolar.delete(src)
    hazirVideolar.add(src)
    for (const f of videoDinleyicileri) f()
  }
  v.addEventListener('canplaythrough', bitti, { once: true })
  v.addEventListener('error', () => inenVideolar.delete(src), { once: true })
  v.src = src
}
/* Yeni dosya hazır olunca çağrılacak fonksiyonu kaydeder; kaldırıcıyı döndürür. */
export function ornekVideoYuklenince(f) {
  videoDinleyicileri.add(f)
  return () => videoDinleyicileri.delete(f)
}
if (ORNEK_LED_VIDEO) hazirVideolar.add(SAMPLE_VIDEO_SRC)

/* Oranı (en / boy) verilen alana en yakın örnek videoyu seçiyor. */
export function ornekVideoSec(oran) {
  if (ORNEK_ORANA_KIRP) ornekOraniniAyarla(oran)
  /* Tek dosya: ekran oranı ne olursa olsun aynı video (bkz. ORNEK_TEK_DOSYA). */
  if (ORNEK_TEK_DOSYA || !ORNEK_LED_VIDEO || !(oran > 0) || !Number.isFinite(oran)) return SAMPLE_VIDEO_SRC
  const uzak = (o) => Math.abs(Math.log(o.oran / oran))
  let enIyi = VIDEO_SETI[0]
  for (const o of VIDEO_SETI) if (uzak(o) < uzak(enIyi)) enIyi = o
  if (hazirVideolar.has(enIyi.src)) {
    SAMPLE_VIDEO_SRC = enIyi.src
  } else {
    videoIndir(enIyi.src)
    let yedek = null
    for (const o of VIDEO_SETI) if (hazirVideolar.has(o.src) && (!yedek || uzak(o) < uzak(yedek))) yedek = o
    if (yedek) SAMPLE_VIDEO_SRC = yedek.src
  }
  return SAMPLE_VIDEO_SRC
}

/** Bu içerik türü video mu? Video ise kaynağını verir, değilse null. */
/** Örnek videonun sabit kapak karesi (yüklenen videoda null). */
export function videoKapagi(src) {
  if (src === SAMPLE_VIDEO_SRC) return ORNEK_VIDEO_POSTER
  if (src === ORNEK_VIDEO2_SRC) return ORNEK_VIDEO2_POSTER
  if (src === ORNEK_VIDEO3_SRC) return ORNEK_VIDEO3_POSTER
  return null
}

export function videoSrcFor(content, contentUrl) {
  if (content === 'sample') return SAMPLE_VIDEO_SRC
  if (content === 'sample2') return ORNEK_VIDEO2_SRC
  if (content === 'sample3') return ORNEK_VIDEO3_SRC
  if (content === 'video' && contentUrl) return contentUrl
  return null
}

/** Yüklemede kabul edilen video türleri */
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/ogg']

/**
 * Yüklenen videonun üst sınırı (MB).
 *
 * Video sunucuya gitmiyor; tarayıcıda bir blob URL olarak tutulup doğrudan
 * oynatılıyor, yani sınır ağ değil bellek kaynaklı. 100 MB fazla düşüktü —
 * kısa bir 4K tanıtım filmi bile geçemiyordu. 250 MB masaüstü tarayıcılarda
 * rahat taşınıyor; bunun üstü mobilde sekme çökmesi riskini artırıyor.
 */
export const VIDEO_MAX_MB = 250

/**
 * Bir görsel VEYA video öğesinin kaynak ölçüsü.
 * Görselde naturalWidth, videoda videoWidth kullanılır; tuvale çizen kod
 * ikisini ayırt etmek zorunda kalmasın diye tek yerden okunur.
 */
export function sourceSize(el) {
  if (!el) return null
  const w = el.videoWidth || el.naturalWidth || 0
  const h = el.videoHeight || el.naturalHeight || 0
  if (!w || !h) return null
  return { w, h }
}

/**
 * Çizilecek KAYNAK DİKDÖRTGENİ: örnek videolarda tasarımın oranına ortadan
 * kırpılmış (bkz. ornekKirp.js), yüklenen videoda karenin tamamı.
 * Ölçü henüz yoksa null.
 */
export function kaynakKutusu(el) {
  const size = sourceSize(el)
  if (!size) return null
  const s = el.getAttribute?.('src') || ''
  if (ORNEK_ORANA_KIRP && s && (s === SAMPLE_VIDEO_SRC || s === ORNEK_VIDEO2_SRC || s === ORNEK_VIDEO3_SRC)) return ornekKirpKutusu(size.w, size.h)
  return { sx: 0, sy: 0, sw: size.w, sh: size.h }
}

/**
 * Tuvale çizilebilir mi? Görselde yüklenmiş olması, videoda ilk karenin
 * hazır olması (readyState >= 2) gerekir.
 */
export function isDrawable(el) {
  if (!el) return false
  if (el.tagName === 'VIDEO') return el.readyState >= 2
  return el.complete && el.naturalWidth > 0
}

/**
 * Verilen kaynak için oynatılmaya hazır bir <video> öğesi üretir.
 * DOM'a eklenmez — tuvale çizmek için kullanılır.
 */
export function createVideoElement(src) {
  const v = document.createElement('video')
  v.src = src
  v.loop = true
  v.muted = true // sessiz olmadan tarayıcı otomatik oynatmaya izin vermez
  v.defaultMuted = true
  v.playsInline = true
  v.autoplay = true
  v.preload = 'auto'
  /*
   * Öğe DOM'a eklenmediği için React değil, ETİKETLERİ elle yazıyoruz:
   * iOS otomatik oynatma iznini "muted" ve "playsinline" etiketlerine
   * bakarak veriyor, yalnızca JavaScript özelliğine bakmıyor.
   */
  v.setAttribute('muted', '')
  v.setAttribute('playsinline', '')
  v.play().catch(() => {}) // sekme arka plandaysa reddedilebilir, sorun değil
  /*
   * Kamera açıldığında iOS oynayan videoları duraklatıyor; kavisli ekran
   * o anda tuvale çizecek kare bulamayıp siyah kalıyordu. Duraklarsa
   * yeniden başlat.
   */
  /* Bekletilen (ısıtılmış) örnek video kendiliğinden yeniden başlamasın. */
  v.addEventListener('pause', () => { if (v.dataset.bekle !== '1') v.play().catch(() => {}) })
  return v
}

/*
 * ═══════════════════════════════════════════════════════════════════════
 * AYNI VİDEO = TEK KOD ÇÖZÜCÜ.
 *
 * Her ekran kendi <video> öğesini kuruyordu. Üç ekranlı bir tasarımda
 * tarayıcı aynı dosyayı ÜÇ KEZ çözüyor; kavisli ekran ve 3B görünüm de
 * eklenince sayı daha da artıyordu. Tarayıcıların aynı anda çalıştırabildiği
 * kod çözücü sayısı sınırlı ve her biri kendi başına pahalı: tasarım
 * takılıyor, ekranlar birbirinden kayıyor, bazıları hiç başlamıyordu.
 * ("Tasarım videosu kasıyor" şikâyeti buydu.)
 *
 * Artık kaynak başına TEK öğe var, kaç ekran kullanırsa kullansın. Öğeyi
 * alanlar sayılıyor; sonuncusu bırakınca öğe kapatılıp bellek veriliyor.
 *
 * SENKRON KENDİLİĞİNDEN ÇÖZÜLDÜ. Eskiden ayrı öğeler zamanla birbirinden
 * kayıyordu ve saniyede bir eşitleyen bir defter vardı (senkronaKatil).
 * Tek öğeden okuyan bütün ekranlar aynı kareyi gösteriyor; defter de,
 * zamanlayıcısı da gereksiz kaldığı için kaldırıldı.
 * ═══════════════════════════════════════════════════════════════════════
 */
const paylasilanlar = new Map() // kaynak → { el, sayac }

/** Kaynağın paylaşılan öğesi. Her çağrı bir "bırakma" borcu doğurur. */
export function paylasilanVideo(src) {
  if (!src) return null
  const kayit = paylasilanlar.get(src)
  if (kayit) {
    kayit.sayac++
    if (kayit.el.dataset.bekle === '1') {
      kayit.el.dataset.bekle = ''
      kayit.el.play().catch(() => {})
    }
    return kayit.el
  }
  const el = createVideoElement(src)
  paylasilanlar.set(src, { el, sayac: 1 })
  return el
}

function ornekVideoMu(src) {
  return !!src && (src === SAMPLE_VIDEO_SRC || src === ORNEK_VIDEO2_SRC || src === ORNEK_VIDEO3_SRC)
}

/*
 * ÖRNEK VİDEOLARI ISIT: sayfa açıldıktan biraz sonra iki örnek video arkada
 * indirilip ilk kareleri hazırlanıyor (oynatılmadan). Kullanıcı seçtiğinde
 * hazır öğe anında oynuyor; siyah ara kare ve takılma olmuyor.
 */
export function ornekVideolariIsit() {
  if (typeof document === 'undefined') return
  /* Gizli örnekler arkada indirilmiyor (bkz. featureFlags). */
  for (const src of [ORNEK_ILK_VIDEO && SAMPLE_VIDEO_SRC, ORNEK_IKINCI_VIDEO && ORNEK_VIDEO2_SRC, ORNEK_UCUNCU_VIDEO && ORNEK_VIDEO3_SRC].filter(Boolean)) {
    if (paylasilanlar.has(src)) continue
    const el = createVideoElement(src)
    el.dataset.bekle = '1'
    el.autoplay = false
    el.pause()
    paylasilanlar.set(src, { el, sayac: 0 })
  }
}

/*
 * KAPAK KARESİ ÖNBELLEĞİ: video ilk karesini verene kadar tuvale bu çiziliyor.
 */
const kapakGorselleri = new Map()
export function videoKapakGorseli(src) {
  const url = videoKapagi(src)
  if (!url || typeof Image === 'undefined') return null
  let im = kapakGorselleri.get(url)
  if (!im) {
    im = new Image()
    im.src = url
    kapakGorselleri.set(url, im)
  }
  return im.complete && im.naturalWidth > 0 ? im : null
}

/** Paylaşılan öğeyi bırakır; kimse kalmadıysa kod çözücü kapanıyor. */
export function paylasilanVideoyuBirak(src) {
  const kayit = paylasilanlar.get(src)
  if (!kayit) return
  kayit.sayac--
  if (kayit.sayac > 0) return
  /*
   * ÖRNEK VİDEOLAR KAPATILMIYOR, BEKLETİLİYOR: tekrar seçilince indirme
   * ve ilk kare beklenmesin, ekran siyah kalmasın (Rabia: "videoya
   * tıklayınca siyah geliyor"). Duraklatılıyor; kod çözücü boşta kalıyor.
   */
  if (ornekVideoMu(src)) {
    kayit.sayac = 0
    kayit.el.dataset.bekle = '1'
    kayit.el.pause()
    return
  }
  paylasilanlar.delete(src)
  const el = kayit.el
  el.pause()
  el.removeAttribute('src')
  el.load() /* indirmeyi durdur, belleği bırak */
}
