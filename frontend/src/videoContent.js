import { varlik } from './varlik.js'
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

export const SAMPLE_VIDEO_SRC = varlik('sample-video.mp4')

/** Bu içerik türü video mu? Video ise kaynağını verir, değilse null. */
export function videoSrcFor(content, contentUrl) {
  if (content === 'sample') return SAMPLE_VIDEO_SRC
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
  v.addEventListener('pause', () => { v.play().catch(() => {}) })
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
    return kayit.el
  }
  const el = createVideoElement(src)
  paylasilanlar.set(src, { el, sayac: 1 })
  return el
}

/** Paylaşılan öğeyi bırakır; kimse kalmadıysa kod çözücü kapanıyor. */
export function paylasilanVideoyuBirak(src) {
  const kayit = paylasilanlar.get(src)
  if (!kayit) return
  kayit.sayac--
  if (kayit.sayac > 0) return
  paylasilanlar.delete(src)
  const el = kayit.el
  el.pause()
  el.removeAttribute('src')
  el.load() /* indirmeyi durdur, belleği bırak */
}
