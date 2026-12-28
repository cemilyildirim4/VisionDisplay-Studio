import { useCallback, useEffect, useRef } from 'react'
import { drawCurvedScreen } from './renderers/curvedRenderer.js'
import { DEFAULT_CONTENT_SRC, curveDepthFor } from './content.js'
import { videoSrcFor, paylasilanVideo, paylasilanVideoyuBirak, sourceSize, kaynakKutusu, videoKapakGorseli } from './videoContent.js'
import { ornekKirpKutusu } from './ornekKirp.js'

/**
 * Kavisli ekranı 2D Canvas ile çizen bileşen.
 * - Görsel yüklemesini yönetir (önbellekli).
 * - DPR'ye göre keskin çizer.
 * - Mount'ta 0 → hedef kavis (curveAmount) 300 ms ease-in-out animasyonu yapar.
 * - Fiziksel ölçüleri değiştirmez; yalnız görsel temsili üretir.
 *
 * spanW/spanH/offsetX/offsetY verilirse içerik global boyutta düşünülüp bu ekranın
 * dilimi çizilir (çoklu ekranda tek görselin bölünmesiyle uyumlu).
 */

const imgCache = {}

function contentSrc(content, contentUrl) {
  if (content === 'photo') return DEFAULT_CONTENT_SRC
  if (content === 'upload' && contentUrl) return contentUrl
  return null
}

function contentTypeOf(content) {
  if (content === 'none') return 'none'
  if (content === 'led') return 'led'
  return 'image' // photo | upload | sample (video) | video
}

/* Kavisli tuvalin en fazla piksel sayısı (~16 milyon; 4K'nın iki katı). */
const KAVIS_PIKSEL_TAVANI = 16e6

/** Tuvalin ekranda göründüğü genişliğin kendi CSS genişliğine oranı (ata ölçekleri dahil). */
function gorunenOlcek(canvas) {
  const cw = canvas.clientWidth
  if (!(cw > 0)) return 1
  const r = canvas.getBoundingClientRect()
  const g = r.width / cw
  return Number.isFinite(g) && g > 0 ? g : 1
}

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

/** Dokunmatik (telefon/tablet) cihaz mı? Kare bütçesi orada çok daha dar. */
const KABA_CIHAZ =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(pointer: coarse)').matches

export default function CurvedScreen({
  wPx,
  hPx,
  cols,
  rows,
  resolution = 'FHD',
  content = 'led',
  contentUrl = null,
  curveAmount = 60,
  concave = false,
  hideRegions = false,
  spanW,
  spanH,
  offsetX = 0,
  offsetY = 0,
}) {
  const canvasRef = useRef(null)
  const imgRef = useRef(null)
  const videoRef = useRef(null)
  const curveRef = useRef(0)
  const rafRef = useRef(0)
  const videoRafRef = useRef(0)
  const olcekRef = useRef(1)

  const nCols = Math.max(1, cols)
  const nRows = Math.max(1, rows)
  const gw = spanW || wPx
  const gh = spanH || hPx
  const clampedAmount = Math.max(0, Math.min(100, curveAmount))
  // Kavis derinliği ekran tipine göre (bkz. content.js → curveDepthFor)
  const maxD = (clampedAmount / 100) * wPx * curveDepthFor(concave)
  const type = contentTypeOf(content)

  const paint = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    /*
     * DPR TAVANI 2.
     *
     * Telefonlarda devicePixelRatio 3 (hatta 3.5) olabiliyor; tuvalin piksel
     * sayısı 3× yerine 2× tutulunca doldurulacak alan yarıya iniyor ve panel
     * gözle ayırt edilemeyecek kadar az yumuşuyor. Kavis animasyonunun ve
     * video karelerinin mobilde takılmasının bir sebebi buydu.
     */
    const cihazDpr = Math.min(2, window.devicePixelRatio || 1)
    /*
     * KAVİSLİ EKRAN DÜZ EKRAN KADAR KESKİN (Rabia, 25 Ara 2026).
     *
     * Düz ekranın görseli CSS arka planı: tarayıcı onu ekranda göründüğü
     * son boyutta çiziyor, büyütülse de keskin kalıyor. Kavisli ekran ise
     * bir TUVAL; tuval kutunun temel boyutunda hazırlanınca görünüm
     * büyütüldüğünde (yakınlaştırma, sahne, mekân) gerilip bulanıklaşıyordu.
     *
     * Tuval artık ekranda GÖRÜNDÜĞÜ boyuta göre hazırlanıyor (atadaki
     * ölçekler dahil) ve görselde 1,5 kat fazladan örnekleniyor: görsel
     * önce ara yüzeye, oradan dilim dilim hedefe kopyalandığı için iki
     * kez yeniden örnekleniyor, fazladan çözünürlük bu kaybı kapatıyor.
     * Videoda her kare yeniden çizildiği için fazladan örnekleme yok.
     * Bellek için üst sınır var (bkz. KAVIS_PIKSEL_TAVANI).
     */
    const gorunen = gorunenOlcek(canvas)
    olcekRef.current = gorunen
    const ekOrnek = videoRef.current ? 1 : 1.5
    let dpr = Math.min(KABA_CIHAZ ? 3 : 4, cihazDpr * Math.max(1, gorunen) * ekOrnek)
    const totalH = hPx + maxD
    const alan = wPx * totalH * dpr * dpr
    if (alan > KAVIS_PIKSEL_TAVANI) dpr *= Math.sqrt(KAVIS_PIKSEL_TAVANI / alan)
    dpr = Math.max(cihazDpr, dpr)
    const pw = Math.max(1, Math.round(wPx * dpr))
    const ph = Math.max(1, Math.round(totalH * dpr))
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'

    // Kaynak görsel VEYA video olabilir; ölçüsü tek yerden okunur.
    /* Video ilk karesini verene kadar örnek videonun kapak karesi (siyah yok). */
    const vid = videoRef.current
    const kapak = vid && vid.readyState < 2 ? videoKapakGorseli(vid.getAttribute('src')) : null
    const img = kapak || vid || imgRef.current
    let imgSX = 0
    let imgSY = 0
    let imgSW = 0
    let imgSH = 0
    /* Videoda örnekse tasarımın oranına kırpılmış dikdörtgen (bkz. ornekKirp.js). */
    const size = sourceSize(img)
    const k = kapak
      ? ornekKirpKutusu(size.w, size.h)
      : vid
        ? kaynakKutusu(img)
        : size && { sx: 0, sy: 0, sw: size.w, sh: size.h }
    if (k) {
      imgSX = k.sx + (offsetX / gw) * k.sw
      imgSW = (wPx / gw) * k.sw
      imgSY = k.sy + (offsetY / gh) * k.sh
      imgSH = (hPx / gh) * k.sh
    }

    drawCurvedScreen(ctx, {
      w: wPx,
      h: hPx,
      maxD,
      curve: curveRef.current,
      contentType: type,
      img,
      imgSX,
      imgSY,
      imgSW,
      imgSH,
      cols: nCols,
      rows: nRows,
      hideRegions,
      resolution,
      // Ara tuval ekranla aynı piksel yoğunluğunda hazırlanır (bkz. dpr tavanı)
      bufferScale: dpr,
      concave,
    })
  }, [wPx, hPx, maxD, offsetX, offsetY, gw, gh, type, nCols, nRows, hideRegions, resolution, concave])

  // Tween içinden en güncel paint'e erişim
  const paintRef = useRef(paint)
  paintRef.current = paint

  /*
   * Görünüm büyütülüp küçültülünce (yakınlaştırma, sahne kadrajı) tuvalin
   * kutusu değişmiyor, yalnızca atanın ölçeği değişiyor; bu bir olay
   * üretmiyor. Yarım saniyede bir görünen ölçeğe bakılıyor, belirgin
   * değiştiyse tuval yeni ölçekte yeniden çiziliyor.
   */
  useEffect(() => {
    const id = setInterval(() => {
      const c = canvasRef.current
      if (!c || document.hidden || videoRef.current) return
      const g = gorunenOlcek(c)
      const once = olcekRef.current || 1
      if (Math.abs(g - once) / once > 0.12) paintRef.current()
    }, 500)
    return () => clearInterval(id)
  }, [])

  /*
   * VİDEO içerik: DOM'a eklenmeyen bir <video> öğesi oynatılır ve her ekran
   * karesinde tuvale yeniden çizilir. Görselden farkı sürekli değişmesi;
   * bu yüzden kendi requestAnimationFrame döngüsü var.
   */
  useEffect(() => {
    const src = videoSrcFor(content, contentUrl)
    if (!src) {
      videoRef.current = null
      return
    }
    /* Paylaşılan öğe: 2D ile aynı kod çözücü, örnekte ısıtılmış hazır video. */
    const v = paylasilanVideo(src)
    videoRef.current = v

    /*
     * KARE SINIRI
     *
     * Kavisli ekranda her video karesi tuvale yeniden warp ediliyor. 60 Hz'de
     * bu, mobilde bütün kare bütçesini yiyor ve arayüz (kaydırma, düğmeler)
     * takılıyordu — "örnek video aşırı kasıyor" şikâyeti buydu. Dokunmatik
     * cihazda saniyede 24, masaüstünde 30 kare fazlasıyla yeterli: kaynak
     * videolar zaten 24–30 fps ve panel küçük görünüyor.
     *
     * Sekme/uygulama arka plandayken hiç çizilmiyor: görünmeyen bir tuval için
     * pil harcamanın anlamı yok.
     */
    const araKare = 1000 / (KABA_CIHAZ ? 24 : 30)
    let sonKare = 0

    const tick = (now) => {
      videoRafRef.current = requestAnimationFrame(tick)
      if (document.hidden) return
      if (now - sonKare < araKare) return
      sonKare = now
      paintRef.current()
    }
    videoRafRef.current = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(videoRafRef.current)
      paylasilanVideoyuBirak(src)
      videoRef.current = null
    }
  }, [content, contentUrl])

  /* Örnek görselin adresi orana göre değişebiliyor (bkz. ornekKirp.js). */
  const gorselSrc = contentSrc(content, contentUrl)
  // Görsel yükleme (önbellekli) + parametre değişince yeniden çiz
  useEffect(() => {
    const src = gorselSrc
    if (!src) {
      imgRef.current = null
      paint()
      return
    }
    const cached = imgCache[src]
    if (cached && cached.complete && cached.naturalWidth > 0) {
      imgRef.current = cached
      paint()
      return
    }
    const im = new Image()
    im.onload = () => {
      imgCache[src] = im
      imgRef.current = im
      paint()
    }
    im.src = src
    imgRef.current = cached || null
    paint()
  }, [gorselSrc, paint])

  // Mount / curveAmount değişince: mevcut kavisten hedefe 300 ms ease-in-out
  useEffect(() => {
    const target = clampedAmount / 100
    const from = curveRef.current
    const dur = 300
    const start = performance.now()
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur)
      curveRef.current = from + (target - from) * easeInOut(p)
      paintRef.current()
      if (p < 1) rafRef.current = requestAnimationFrame(tick)
    }
    cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [clampedAmount])

  /*
   * GÖLGE YOK.
   *
   * Kavisli ekranın altına ekranın hattını izleyen bir gölge çiziliyordu;
   * tasarımda ekranın altında gri bir iz bırakıyordu ve istenmiyor.
   * Kavis zaten kendi ışık geçişiyle okunuyor.
   */

  return (
    <div className="relative shrink-0 max-w-full" style={{ width: wPx, height: hPx, overflow: 'visible' }}>
      {/* Tuval kutudan maxD kadar uzun; -maxD/2 ile ortalanır → kavis üstte ve altta
          eşit taşar, ekranın görsel merkezi kutunun merkeziyle çakışır. */}
      <canvas ref={canvasRef} style={{ position: 'absolute', top: -maxD / 2, left: 0, width: wPx, height: hPx + maxD }} />
    </div>
  )
}
