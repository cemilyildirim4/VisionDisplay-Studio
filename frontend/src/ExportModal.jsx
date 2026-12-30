import { useId, useState } from 'react'
import Onay from './Onay.jsx'
import { useGovdeKilidi } from './hooks/useGovdeKilidi.js'
import html2canvas from 'html2canvas-pro'
import { useLang } from './useLang.js'
import { fmt } from './specsData.js'
import { birimSozcugu } from './productType.js'
import { viewingDistanceFor } from './viewingDistance.js'
import { kioskModeli } from './kioskModelleri.js'
import PrivacyModal from './PrivacyModal.jsx'
import { API_URL, apiFetch } from './apiClient.js'
import { rowsToXlsxBlob } from './xlsx.js'
import { useSession } from './SessionContext.jsx'
import { CONTACT } from './contactInfo.js'
import {
  compactPhone,
  parseProblemErrors,
  validateContactValue,
} from './contactFormValidation.js'
import { istanbulSimdi, turkiyeTarihSaat } from './turkiyeSaati.js'
import CampaignQuoteCard from './CampaignQuoteCard.jsx'
import { ACCEPTED_LOCKED_CODE, campaignQuotePayload } from './campaignQuote.js'
import { PDF_3B_YUZLER } from './featureFlags.js'

function snapshotWebglCanvases(root) {
  const snaps = []
  for (const canvas of root.querySelectorAll('canvas')) {
    /* 3B katman html2canvas klonunda boş kalır; düz yüz ayrı açılır. */
    if (canvas.closest('[data-pdf-3d]')) continue
    try {
      const url = canvas.toDataURL('image/png')
      if (!url || url.length < 32) continue
      const img = document.createElement('img')
      img.src = url
      img.setAttribute('data-pdf-canvas-snap', '')
      img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;z-index:4'
      const parent = canvas.parentElement
      if (!parent) continue
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative'
      parent.appendChild(img)
      snaps.push(img)
    } catch {
      /* WebGL preserveDrawingBuffer kapalıysa boş döner; html2canvas DOM katmanına düşer. */
    }
  }
  return () => snaps.forEach((n) => n.remove())
}

const dataUrlOnbellegi = new Map()

async function urlToDataUrl(url) {
  if (!url || url.startsWith('data:') || url.startsWith('#') || url.startsWith('about:')) return url
  if (dataUrlOnbellegi.has(url)) return dataUrlOnbellegi.get(url)
  const is = fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`görsel alınamadı (${res.status})`)
      const blob = await res.blob()
      return await new Promise((resolve, reject) => {
        const r = new FileReader()
        r.onload = () => resolve(r.result)
        r.onerror = reject
        r.readAsDataURL(blob)
      })
    })
  dataUrlOnbellegi.set(url, is)
  try {
    return await is
  } catch (err) {
    dataUrlOnbellegi.delete(url)
    throw err
  }
}

function arkaPlanUrlListesi(bg) {
  if (!bg || bg === 'none') return []
  return [...String(bg).matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)].map((m) => m[2]).filter(Boolean)
}

/*
 * ÖZEL FOTOĞRAF + html2canvas.
 *
 * "Kendi fotoğrafımı kullan" görseli blob: adresiyle <img> ve CSS
 * background-image olarak duruyor. html2canvas DOM'u klonlarken
 * useCORS:true o adrese anonymous CORS yüklemesi bağlar; blob: URL
 * bu yüklemede taint olur veya sessizce atlanır. toDataURL SecurityError
 * verince yakalama null döner ve PDF görseli boş kalır. Aynı src cache'i
 * sonraki tasarım değişikliklerinde de eski/boş kareyi kilitler.
 *
 * Çözüm: her dışa aktarmada canlı DOM'daki img + arka plan URL'lerini
 * data URL'e çevirmek, 2B yüz gizlenmişse (3B üstteyken) ve WebGL
 * karesi yoksa onu geçici göstermek.
 */
async function hazirlaPdfYakalamasi(root) {
  const restores = []
  /*
   * 3B katman (Mekan3D) açıkken düz ekran opacity:0. html2canvas WebGL
   * tuvalini kopyalayamaz; yakalama gri/boş JPEG olur ve PDF'e görsel
   * düşmez. PDF için 3B gizlenir, düz tasarım yüzü zorunlu açılır.
   */
  for (const el of root.querySelectorAll('[data-pdf-3d]')) {
    const prev = el.style.visibility
    el.style.visibility = 'hidden'
    restores.push(() => {
      el.style.visibility = prev
    })
  }
  for (const el of root.querySelectorAll('[data-pdf-yuz]')) {
    if (getComputedStyle(el).visibility === 'hidden') {
      const prev = el.style.visibility
      el.style.visibility = 'visible'
      restores.push(() => {
        el.style.visibility = prev
      })
    }
  }
  for (const el of root.querySelectorAll('[data-tasarim-yuz], [data-birlesim-yuz]')) {
    const prev = el.style.opacity
    el.style.opacity = '1'
    restores.push(() => {
      el.style.opacity = prev
    })
  }

  for (const img of root.querySelectorAll('img')) {
    const src = img.currentSrc || img.getAttribute('src') || ''
    if (!src || src.startsWith('data:')) continue
    try {
      const data = await urlToDataUrl(src)
      const prevSrc = img.getAttribute('src')
      const prevCo = img.getAttribute('crossorigin')
      img.removeAttribute('crossorigin')
      img.src = data
      restores.push(() => {
        if (prevSrc != null) img.setAttribute('src', prevSrc)
        else img.removeAttribute('src')
        if (prevCo != null) img.setAttribute('crossorigin', prevCo)
        else img.removeAttribute('crossorigin')
      })
      await img.decode?.().catch(() => {})
    } catch {
      /* Orijinal src kalsın; html2canvas yine denesin. */
    }
  }

  for (const el of root.querySelectorAll('*')) {
    const inlineBg = el.style.backgroundImage
    const bg = inlineBg || getComputedStyle(el).backgroundImage
    const urls = arkaPlanUrlListesi(bg)
    if (!urls.length) continue
    let next = bg
    let changed = false
    for (const u of urls) {
      if (!u || u.startsWith('data:') || u.startsWith('#')) continue
      try {
        const data = await urlToDataUrl(u)
        next = next.split(u).join(data)
        changed = true
      } catch {
        /* Dilim atlanır; diğerleri yine yazılır. */
      }
    }
    if (!changed) continue
    const prev = el.style.backgroundImage
    el.style.backgroundImage = next
    restores.push(() => {
      el.style.backgroundImage = prev
    })
  }

  return () => {
    for (let i = restores.length - 1; i >= 0; i--) restores[i]()
  }
}

function yakalamaOlcegi(el) {
  const w = Math.max(1, el.clientWidth || 800)
  const h = Math.max(1, el.clientHeight || 600)
  return Math.min(2, 1600 / Math.max(w, h), 4096 / w, 4096 / h)
}

function jpegDataUrl(canvas, startQuality = 0.88) {
  const limit = 5_500_000
  let quality = startQuality
  let source = canvas
  let url = source.toDataURL('image/jpeg', quality)
  while (url.length > limit && quality > 0.28) {
    quality = Math.max(0.28, quality - 0.12)
    url = source.toDataURL('image/jpeg', quality)
  }
  let shrink = 0
  while (url.length > limit && shrink < 3) {
    const next = document.createElement('canvas')
    const f = 0.72
    next.width = Math.max(320, Math.round(source.width * f))
    next.height = Math.max(240, Math.round(source.height * f))
    next.getContext('2d').drawImage(source, 0, 0, next.width, next.height)
    source = next
    quality = Math.max(0.4, quality)
    url = source.toDataURL('image/jpeg', quality)
    shrink++
  }
  return url.length > limit ? null : url
}

/*
 * 3B YÜZLER (L/U/Küp yan ekranları, köşe duvarları).
 *
 * Bu çizimler tarayıcının 3B dönüşümüyle (preserve-3d + rotateY) duruyor;
 * html2canvas 3B dönüşümü çizemiyor, yan yüzler PDF görselinde kayboluyordu.
 * Çözüm: her yüz (3B bağlamdaki düz levha) dönüşümsüz hâliyle ayrı çekiliyor,
 * ekrandaki dört köşesi tarayıcının kendisine ölçtürülüyor (köşelere konan
 * sıfır boyutlu işaretler) ve görüntü o dörtgene perspektifli bükülerek ana
 * görselin üstüne çiziliyor.
 */
function ucBoyutluYuzler(root) {
  if (!PDF_3B_YUZLER) return []
  const adaylar = []
  for (const el of root.querySelectorAll('*')) {
    const ust = el.parentElement
    if (!ust || getComputedStyle(ust).transformStyle !== 'preserve-3d') continue
    const cs = getComputedStyle(el)
    if (cs.transformStyle === 'preserve-3d') continue
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue
    if (el.closest('[data-pdf-gizle], [data-pdf-3d]')) continue
    if (el.offsetWidth < 2 || el.offsetHeight < 2) continue
    adaylar.push(el)
  }
  /* Başka bir yüzün içindeki yüz o yüzle birlikte çekiliyor. */
  return adaylar.filter((el) => !adaylar.some((o) => o !== el && o.contains(el)))
}

function yuzKoseleri(el, kokRect, olcek) {
  const cs = getComputedStyle(el)
  const eskiPos = el.style.position
  if (cs.position === 'static' && cs.transform === 'none') el.style.position = 'relative'
  const w = el.offsetWidth
  const h = el.offsetHeight
  const bl = el.clientLeft
  const bt = el.clientTop
  const noktalar = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ].map(([x, y]) => {
    const m = document.createElement('div')
    m.style.cssText = `position:absolute;left:${x - bl}px;top:${y - bt}px;width:0;height:0;margin:0;padding:0;border:0`
    el.appendChild(m)
    const r = m.getBoundingClientRect()
    m.remove()
    return [(r.left - kokRect.left) * olcek, (r.top - kokRect.top) * olcek]
  })
  el.style.position = eskiPos
  return noktalar
}

/* Birim kareden dörtgene perspektif eşlemesi (köşe sırası: sol üst, sağ üst, sağ alt, sol alt). */
function kareDortgen(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q
  const dx1 = x1 - x2
  const dx2 = x3 - x2
  const dy1 = y1 - y2
  const dy2 = y3 - y2
  const sx = x0 - x1 + x2 - x3
  const sy = y0 - y1 + y2 - y3
  let g = 0
  let hh = 0
  if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) {
    const det = dx1 * dy2 - dx2 * dy1
    if (Math.abs(det) > 1e-12) {
      g = (sx * dy2 - dx2 * sy) / det
      hh = (dx1 * sy - sx * dy1) / det
    }
  }
  const a = x1 - x0 + g * x1
  const b = x3 - x0 + hh * x3
  const d = y1 - y0 + g * y1
  const e = y3 - y0 + hh * y3
  return (u, v) => {
    const W = g * u + hh * v + 1
    return [(a * u + b * v + x0) / W, (d * u + e * v + y0) / W]
  }
}

function ucgenCiz(ctx, img, s, d) {
  const [s0, s1, s2] = s
  const [d0, d1, d2] = d
  const u1x = s1[0] - s0[0]
  const u1y = s1[1] - s0[1]
  const u2x = s2[0] - s0[0]
  const u2y = s2[1] - s0[1]
  const det = u1x * u2y - u2x * u1y
  if (Math.abs(det) < 1e-9) return
  const v1x = d1[0] - d0[0]
  const v1y = d1[1] - d0[1]
  const v2x = d2[0] - d0[0]
  const v2y = d2[1] - d0[1]
  const a = (v1x * u2y - v2x * u1y) / det
  const c = (v2x * u1x - v1x * u2x) / det
  const b = (v1y * u2y - v2y * u1y) / det
  const dd = (v2y * u1x - v1y * u2x) / det
  const e = d0[0] - (a * s0[0] + c * s0[1])
  const f = d0[1] - (b * s0[0] + dd * s0[1])
  /* Dikiş görünmesin diye kırpma üçgeni ağırlık merkezinden yarım piksel büyütülüyor. */
  const mx = (d0[0] + d1[0] + d2[0]) / 3
  const my = (d0[1] + d1[1] + d2[1]) / 3
  const buyut = (p) => {
    const vx = p[0] - mx
    const vy = p[1] - my
    const l = Math.hypot(vx, vy) || 1
    return [p[0] + (vx / l) * 0.6, p[1] + (vy / l) * 0.6]
  }
  const [k0, k1, k2] = [buyut(d0), buyut(d1), buyut(d2)]
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(k0[0], k0[1])
  ctx.lineTo(k1[0], k1[1])
  ctx.lineTo(k2[0], k2[1])
  ctx.closePath()
  ctx.clip()
  ctx.setTransform(a, b, c, dd, e, f)
  ctx.drawImage(img, 0, 0)
  ctx.restore()
}

function dortgeneBuk(ctx, img, q, N = 12) {
  const H = kareDortgen(q)
  const W = img.width
  const Hh = img.height
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const u0 = i / N
      const u1 = (i + 1) / N
      const v0 = j / N
      const v1 = (j + 1) / N
      const s00 = [u0 * W, v0 * Hh]
      const s10 = [u1 * W, v0 * Hh]
      const s11 = [u1 * W, v1 * Hh]
      const s01 = [u0 * W, v1 * Hh]
      const d00 = H(u0, v0)
      const d10 = H(u1, v0)
      const d11 = H(u1, v1)
      const d01 = H(u0, v1)
      ucgenCiz(ctx, img, [s00, s10, s11], [d00, d10, d11])
      ucgenCiz(ctx, img, [s00, s11, s01], [d00, d11, d01])
    }
  }
}

function alanIsareti(q) {
  let t = 0
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = q[i]
    const [x2, y2] = q[(i + 1) % 4]
    t += x1 * y2 - x2 * y1
  }
  return t / 2
}

async function yuzleriYapistir(canvas, root, yuzler, olcek, opts) {
  if (!yuzler.length) return
  const kokRect = root.getBoundingClientRect()
  const ctx = canvas.getContext('2d')
  for (const el of yuzler) {
    try {
      const q = yuzKoseleri(el, kokRect, olcek)
      if (q.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) continue
      const alan = alanIsareti(q)
      if (Math.abs(alan) < 4) continue
      if (alan < 0 && getComputedStyle(el).backfaceVisibility === 'hidden') continue
      const yuzCanvas = await html2canvas(el, {
        ...opts,
        backgroundColor: null,
        scale: olcek,
        ignoreElements: (n) =>
          n.hasAttribute?.('data-pdf-gizle')
          || n.hasAttribute?.('data-pdf-3d')
          || !!n.closest?.('[data-pdf-3d]'),
        onclone: (doc, kopya) => {
          opts.onclone?.(doc, kopya)
          /* Kopyada yüz ve ataları dönüşümsüz: yüz kendi düz hâliyle çiziliyor. */
          for (let n = kopya; n && n !== doc.documentElement; n = n.parentElement) {
            n.style.transform = 'none'
            n.style.perspective = 'none'
            n.style.transformStyle = 'flat'
          }
        },
      })
      dortgeneBuk(ctx, yuzCanvas, q)
    } catch {
      /* Tek yüz çekilemezse görselin geri kalanı yine basılıyor. */
    }
  }
}

export async function captureScreenPreview() {
  const el = document.getElementById('pdf-onizleme')
  if (!el) return null
  const modal = document.getElementById('export-modal-root')
  const prevVis = modal?.style.visibility
  if (modal) modal.style.visibility = 'hidden'
  const restoreSnaps = snapshotWebglCanvases(el)
  let restoreMedia = () => {}
  try {
    restoreMedia = await hazirlaPdfYakalamasi(el)
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const opts = {
      backgroundColor: '#f4f4f4',
      useCORS: false,
      allowTaint: false,
      logging: false,
      imageTimeout: 15000,
      cacheBust: true,
      ignoreElements: (n) =>
        n.hasAttribute?.('data-pdf-gizle')
        || n.hasAttribute?.('data-pdf-3d')
        || !!n.closest?.('[data-pdf-3d]'),
      onclone: (doc, cloned) => {
        const kok = cloned || doc
        kok.querySelectorAll?.('img')?.forEach((img) => img.removeAttribute('crossorigin'))
      },
    }
    /* 3B yüzler ana çekimde atlanıyor; aşağıda bükülerek yerine konuyor. */
    const yuzler = ucBoyutluYuzler(el)
    yuzler.forEach((y) => y.setAttribute('data-pdf-yuz3d', ''))
    const anaOpts = yuzler.length
      ? { ...opts, ignoreElements: (n) => opts.ignoreElements(n) || n.hasAttribute?.('data-pdf-yuz3d') }
      : opts
    const cek = async (olcek) => {
      const c = await html2canvas(el, { ...anaOpts, scale: olcek })
      await yuzleriYapistir(c, el, yuzler, olcek, opts)
      return c
    }
    let canvas
    let url
    try {
      canvas = await cek(yakalamaOlcegi(el))
      url = jpegDataUrl(canvas)
      if (!url) {
        canvas = await cek(Math.min(1, yakalamaOlcegi(el)))
        url = jpegDataUrl(canvas, 0.72)
      }
    } finally {
      yuzler.forEach((y) => y.removeAttribute('data-pdf-yuz3d'))
    }
    return url
  } catch (err) {
    console.error('Ekran önizlemesi yakalanamadı:', err)
    return null
  } finally {
    restoreMedia()
    restoreSnaps()
    if (modal) modal.style.visibility = prevVis || ''
  }
}

export function MiniPcSecimi({ deger, onChange, compact = false }) {
  const { t } = useLang()
  const grup = useId()
  const [acik, setAcik] = useState(false)
  const hap = (secili) =>
    `min-h-[32px] rounded-full px-3 text-[13px] font-semibold transition-colors ${
      secili
        ? 'bg-brand text-white'
        : 'text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-[#1c222c]'
    }`
  if (compact) {
    return (
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="min-w-0 truncate text-[13px] font-medium text-neutral-700 dark:text-neutral-200">
            {t('minipc.ask')}
          </span>
          <button
            type="button"
            aria-expanded={acik}
            aria-label={t('minipc.info')}
            title={t('minipc.info')}
            onClick={() => setAcik((v) => !v)}
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-neutral-300 text-[11px] font-bold leading-none text-neutral-500 hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
          >
            ?
          </button>
          <div className="ml-auto flex shrink-0 rounded-full border border-neutral-200 p-0.5 dark:border-[#2c333f]">
            <button type="button" className={hap(deger === true)} onClick={() => onChange(true)}>
              {t('common.yes')}
            </button>
            <button type="button" className={hap(deger === false)} onClick={() => onChange(false)}>
              {t('common.no')}
            </button>
          </div>
        </div>
        {acik && (
          <p className="mt-1.5 text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">{t('minipc.info')}</p>
        )}
      </div>
    )
  }
  const kart = (secili) =>
    `flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[14px] font-medium leading-snug transition-colors ${
      secili
        ? 'border-brand bg-brand-tint text-neutral-900 dark:text-neutral-100'
        : 'border-neutral-200 text-neutral-800 hover:border-brand/40 dark:border-[#2c333f] dark:text-neutral-100'
    }`
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className="text-[15px] font-semibold text-neutral-800 dark:text-neutral-100">{t('minipc.ask')}</span>
        <button
          type="button"
          aria-expanded={acik}
          aria-label={t('minipc.info')}
          title={t('minipc.info')}
          onClick={() => setAcik((v) => !v)}
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-neutral-300 text-[12px] font-bold leading-none text-neutral-500 hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
        >
          ?
        </button>
      </div>
      {acik && (
        <p className="mb-2 text-[13px] leading-snug text-neutral-600 dark:text-neutral-300">{t('minipc.info')}</p>
      )}
      <div className="flex flex-col gap-1.5">
        <label className={kart(deger === true)}>
          <input
            type="radio"
            name={grup}
            checked={deger === true}
            onChange={() => onChange(true)}
            className="h-4 w-4 shrink-0 accent-[#2962ad]"
          />
          {t('minipc.yes')}
        </label>
        <label className={kart(deger === false)}>
          <input
            type="radio"
            name={grup}
            checked={deger === false}
            onChange={() => onChange(false)}
            className="h-4 w-4 shrink-0 accent-[#2962ad]"
          />
          {t('minipc.no')}
        </label>
      </div>
    </div>
  )
}

function Field({ label, error, children }) {
  return (
    <label className="block mb-4 max-w-full">
      <span className="text-xs text-neutral-500 dark:text-neutral-400">{label}</span>
      {children}
      {error ? <span className="text-red-500 text-xs mt-1 block">{error}</span> : null}
    </label>
  )
}

const inputCls =
  'w-full max-w-full mt-1 border-b border-neutral-300 dark:border-[#39414f] py-2 min-h-[44px] text-sm text-neutral-800 dark:text-neutral-200 bg-transparent focus:outline-none focus:border-neutral-800 dark:focus:border-brand placeholder:text-neutral-400'

const inputErrorCls =
  'w-full max-w-full mt-1 border-b border-red-500 py-2 min-h-[44px] text-sm text-neutral-800 dark:text-neutral-200 bg-transparent focus:outline-none focus:border-red-500 placeholder:text-neutral-400'

const textareaCls =
  'w-full max-w-full mt-1 border border-neutral-300 dark:border-[#39414f] rounded-lg p-2 text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-neutral-800 resize-none'

const textareaErrorCls =
  'w-full max-w-full mt-1 border border-red-500 rounded-lg p-2 text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-red-500 resize-none'

function clampGrid(n) {
  const v = Math.max(1, Number(n) || 1)
  return Math.min(50, v)
}

/** Mini PC seçiliyse katalogdaki ilk kaydı hesaplamaya bağlar; değilse işlemci-only. */
async function resolveMiniPcFields(hasMiniPc) {
  if (!hasMiniPc) return { hasMiniPc: false, miniPcId: null }
  try {
    const res = await apiFetch(`${API_URL}/api/hardware/mini-pcs`)
    if (!res.ok) return { hasMiniPc: true, miniPcId: null }
    const list = await res.json()
    const id = Array.isArray(list) && list[0]?.id ? Number(list[0].id) : null
    return { hasMiniPc: true, miniPcId: Number.isFinite(id) ? id : null }
  } catch {
    return { hasMiniPc: true, miniPcId: null }
  }
}

export default function ExportModal({
  open,
  onClose,
  /* PDF görseli için tasarım ekranına geçer; geri dönüş fonksiyonu döndürür (bkz. PDF_IKI_GORUNUM). */
  tasarimEkraninaGec = null,
  summary,
  onMiniPc,
  campaignPreview = null,
  campaignRewardId = null,
  onCampaignReward,
  campaignLoading = false,
  campaignLocked = false,
  sourceQuoteId = null,
  sourceQuoteStatus = null,
  confirmAcceptedRevision = false,
  onConfirmAcceptedRevision,
}) {
  const { t } = useLang()
  const { isAuthenticated, isAdmin, session, displayName, email: accountEmail } = useSession()
  /*
   * FİRMA BİLGİLERİ ARTIK BURADA SORULMUYOR.
   *
   * Ad, telefon, e-posta ve not davet kodu üretilirken bir kez giriliyor;
   * giriş yapıldığında oturuma taşınıyor. Aynı bilgileri her rapor öncesi
   * tekrar yazdırmak hem yavaştı hem de yazım farkları yüzünden aynı firma
   * farklı kayıtlar oluşturuyordu. Bu ekranda yalnızca RAPORA ÖZGÜ iki şey
   * kaldı: model onayı ve aydınlatma metni.
   */
  const customer = isAdmin
    ? (displayName || 'Admin')
    : (session?.firma || session?.displayName || '')
  const phone = isAdmin ? CONTACT.phoneDisplay : (session?.firmaTelefon || '')
  const email = isAdmin ? (accountEmail || CONTACT.email) : (session?.firmaEposta || session?.email || '')
  const address = isAdmin ? CONTACT.address : ''
  const message = isAdmin
    ? 'İç kullanım raporu. Alanlar admin oturumuna göre otomatik dolduruldu.'
    : (session?.firmaNot || '')
  // Model seçimi onayı — zorunlu, yalnızca PDF'e not olarak geçer ('yes' | 'no')
  const [modelOnay, setModelOnay] = useState('')
  const [consent, setConsent] = useState(false)
  /* Tarayıcının uyarı penceresi yerine uygulamanın kendi kutusu. */
  const [uyari, setUyari] = useState(null)
  const [busy, setBusy] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  // Pencere açıkken arkadaki sayfa kaymasın (mobilde kaydırma devri)
  useGovdeKilidi(open)

  if (!open) return null

  const model = summary.model
  /*
   * MİNİ PC KARARI BU PENCERENİN İLK ADIMI.
   *
   * Soru sol paneldeki ekran kartındaydı: kart her ekran için bir kez
   * çizildiğinden aynı soru ekran sayısınca tekrarlıyordu, oysa cevap
   * tasarımın tamamı için tek. Kararın tek sonucu bu rapor — donanım
   * listesine ve fiyata o giriyor — bu yüzden sorulduğu yer de burası.
   */
  const miniPcSecili = summary.hasMiniPc === true || summary.hasMiniPc === false
  const kabinW = (model?.widthMm || 0) / 1000
  const kabinH = (model?.heightMm || 0) / 1000
  const coklu = summary.screenMode === 'multi' && summary.screens?.length > 0

  const liste = (coklu ? summary.screens : [{ cols: summary.cols, rows: summary.rows, type: summary.screenType }]).map(
    (s) => ({
      cols: Math.max(1, Number(s.cols) || 1),
      rows: Math.max(1, Number(s.rows) || 1),
      type: s.type || 'flat',
      leftCols: s.leftCols,
      rightCols: s.rightCols,
      /* Hazır gelen ölçüler (bkz. raporEkranlari); eski kayıtlarda yok. */
      wm: Number(s.wm) > 0 ? Number(s.wm) : null,
      hm: Number(s.hm) > 0 ? Number(s.hm) : null,
      resW: Number(s.resW) > 0 ? Number(s.resW) : null,
      resH: Number(s.resH) > 0 ? Number(s.resH) : null,
    }),
  )
  const olculu = liste.map((s) => ({
    ...s,
    wm: s.wm ?? s.cols * kabinW,
    hm: s.hm ?? s.rows * kabinH,
    adet: s.cols * s.rows,
  }))
  const toplamWm = olculu.reduce((a, s) => a + s.wm, 0)
  const enYuksekHm = Math.max(...olculu.map((s) => s.hm))
  const toplamKabin = olculu.reduce((a, s) => a + s.adet, 0)
  const toplamAlan = olculu.reduce((a, s) => a + s.wm * s.hm, 0)
  const agirlik = toplamKabin * (model?.weightKg || 0)
  const gucMax = toplamKabin * (model?.powerMaxWatts || 0)
  const gucTip = toplamKabin * (model?.powerTypicalWatts || 0)
  const isi = gucMax * 3.412
  const pikselW = olculu.reduce((a, s) => a + (s.resW ?? s.cols * (model?.pixelWidth || 0)), 0)
  const pikselH = Math.max(...olculu.map((s) => s.resH ?? s.rows * (model?.pixelHeight || 0)))
  const enBuyuk = olculu.reduce((a, s) => (s.wm * s.hm > a.wm * a.hm ? s : a), olculu[0])
  const izleme = model ? viewingDistanceFor(model, enBuyuk.cols, enBuyuk.rows) : null

  const simdi = istanbulSimdi()
  const belgeNo = `${simdi.year}${simdi.month}${simdi.day}-${simdi.hour}${simdi.minute}`
  const tarih = turkiyeTarihSaat(new Date().toISOString(), { withTime: false })

  const screensText =
    coklu
      ? summary.screens.map((s, i) =>
          s.type === 'lshape'
            ? `${t('screen.label')} ${String(i + 1).padStart(2, '0')}: ${t('mse.leftWing')} ${s.leftCols || Math.ceil((s.cols || 2) / 2)} + ${t('mse.rightWing')} ${s.rightCols || Math.floor((s.cols || 2) / 2)} ${t('screen.columns')} × ${s.rows} ${t('screen.rows')} (${t('screen.lshape')})`
            : `${t('screen.label')} ${String(i + 1).padStart(2, '0')}: ${s.cols} ${t('screen.columns')} × ${s.rows} ${t('screen.rows')} (${t(`screen.${s.type}`)})${
                Number(s.wm) > 0 ? ` — ${fmt(s.wm, 2)} × ${fmt(s.hm, 2)} m, ${fmt(s.adet ?? s.cols * s.rows)} ${birimSozcugu(summary.productType, t)}` : ''
              }`,
        )
      : [`${summary.cols} ${t('screen.columns')} × ${summary.rows} ${t('screen.rows')} (${t(`screen.${summary.screenType}`)})`]

  // Ekran t\u00FCr\u00FC ve \u0131zgara: tabloda kendi sat\u0131rlar\u0131n\u0131 alacak bi\u00E7imde
  const screenTypesText = coklu
    ? summary.screens.map((s) => t(`screen.${s.type || 'flat'}`)).join(' \u00B7 ')
    : t(`screen.${summary.screenType || 'flat'}`)
  const gridText = liste.map((s) => `${s.cols} x ${s.rows}`).join(' \u00B7 ')

  /*
   * TEKN\u0130K \u00D6ZELL\u0130K TABLOSU \u2014 .xlsx.
   *
   * Eskiden CSV'ydi ve m\u00FC\u015Fteri bilgileriyle (ad, telefon, e-posta, adres)
   * ba\u015Fl\u0131yordu. Bu dosya ERP'ye/teknik ekibe giden bir \u015Fartname; ki\u015Fisel
   * veriyi oraya ta\u015F\u0131man\u0131n bir gere\u011Fi yok, teklif bilgileri zaten PDF'te.
   * Art\u0131k yaln\u0131zca teknik sat\u0131rlar var ve dosya ger\u00E7ek bir Excel dosyas\u0131 \u2014
   * Excel'in "bu bi\u00E7imde \u00F6zellikler kaybolabilir" uyar\u0131s\u0131 da b\u00F6ylece ge\u00E7ti.
   */
  /*
   * Not metni PDF'in mesaj alanına eklenir: "Model seçimi onayı: Evet/Hayır".
   * Müşterinin kendi mesajı varsa altında, olduğu gibi korunur.
   */
  const onayNotu = modelOnay ? `${t('exp.modelSureNote')}: ${modelOnay === 'yes' ? t('common.yes') : t('common.no')}` : ''
  const mesajNotlu = isAdmin ? message : [onayNotu, message.trim()].filter(Boolean).join('\n')
  // Admin raporu form beklemez. Bayi tarafında KVKK + model onayı + oturum gerekir.
  const hazir = isAuthenticated && miniPcSecili && (isAdmin || (consent && !!modelOnay))
  /*
   * NEDEN KAPALI OLDUĞUNU SÖYLE.
   *
   * Düğme koşullar tamamlanmadan kilitli; ama kilitli düğmeye basınca
   * hiçbir şey olmuyordu ve kullanıcı "çalışmıyor" diye düşünüyordu.
   * Eksik olan ne varsa artık düğmenin hemen altında yazıyor.
   */
  const eksikler = isAdmin
    ? [!miniPcSecili && t('exp.missingMiniPc'), !isAuthenticated && t('exp.missingLogin')].filter(Boolean)
    : [
        !miniPcSecili && t('exp.missingMiniPc'),
        !modelOnay && t('exp.missingModel'),
        !consent && t('exp.missingConsent'),
        !isAuthenticated && t('exp.missingLogin'),
      ].filter(Boolean)

  /**
   * İndirme kaydını sunucuya bildirir.
   *
   * CSV dosyası tamamen tarayıcıda üretiliyor; bildirilmezse panelde
   * "kim ne indirdi" hiç görünmüyor. Kayıt başarısız olsa bile indirme
   * etkilenmiyor — bu yüzden hata yutuluyor.
   */
  const indirmeyiBildir = (kind) => {
    apiFetch(`${API_URL}/api/export-logs`, {
      method: 'POST',
      auth: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind,
        modelCode: summary.modelCode || null,
        companyName: customer || null,
      }),
    }).catch(() => {})
  }

  const handleExcelExport = () => {
    const rows = [
      [t('sp.title'), ''],
      [t('sp.model'), summary.modelCode || ''],
      [t('exp.layout'), coklu ? `${t('exp.multi')} (${liste.length})` : t('exp.single')],
      [t('screen.type'), screenTypesText],
      [t('sp.screenConfig'), gridText],
      [t('exp.screenSize'), `${fmt(toplamWm, 2)} x ${fmt(enYuksekHm, 2)} m`],
      [t('exp.signal'), summary.resolution || ''],
      [t('exp.pixels'), `${fmt(pikselW)} x ${fmt(pikselH)}`],
      [t('sp.totalCabinets'), toplamKabin],
      [t('sp.area'), `${fmt(toplamAlan, 2)} m2`],
      /*
       * Kiosk gövdesi seçilmediyse satır yok. Yazan şey ürünün ADI:
       * kod ('totem-ince') kayıtta tutuluyor ama müşteriye giden
       * teklifte bir anlamı yok.
       */
      ...(summary.kioskKod
        ? [[t('kiosk.model'), t(kioskModeli(summary.kioskKod).ad)]]
        : []),
      /* Kalınlık bilgisi olmayan modelde satır yok: tahmin edilmiyor. */
      ...(summary.model?.depthMm > 0 ? [[t('sp.depth'), `${fmt(summary.model.depthMm)} mm`]] : []),
      [t('sp.weight'), `${fmt(agirlik, 1)} kg`],
      [t('sp.viewingDistance'), izleme ? `${fmt(izleme, 1)} m` : ''],
      ...(isAdmin
        ? [
            [`${t('sp.power')} (${t('sp.max')})`, `${fmt(gucMax)} W`],
            [`${t('sp.power')} (${t('sp.typical')})`, `${fmt(gucTip)} W`],
            [`${t('sp.heat')} (${t('sp.max')})`, `${fmt(isi)} BTU/h`],
          ]
        : []),
      [t('exp.docNo'), belgeNo],
      [t('exp.date'), tarih],
    ]
    const blob = rowsToXlsxBlob(rows, { sheetName: t('sp.title'), colWidths: [34, 42] })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `teknik-ozellikler-${belgeNo}.xlsx`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    indirmeyiBildir('csv')
  }

  const handleExport = async () => {
    if (busy) return
    /* Mini PC kararı donanım hesabına giriyor: cevapsız rapor üretilmiyor. */
    if (!miniPcSecili) {
      setUyari(t('minipc.need'))
      return
    }
    // Zorunlu alan: düğme zaten kilitli, bu ikinci koruma (klavye/otomasyon)
    if (!isAdmin && !modelOnay) {
      setUyari(t('exp.modelSureMissing'))
      return
    }
    if (!isAuthenticated) {
      setUyari(t('exp.needLogin'))
      window.location.hash = '#hesap?tab=session'
      return
    }
    if (!model?.id) {
      setUyari(t('exp.error'))
      return
    }

    setBusy(true)
    setErrors({})
    setFormError(null)
    try {
      const projectName = (customer ? `${customer} - ${summary.modelCode || ''}` : `Taslak - ${belgeNo}`).slice(0, 100)
      const geriDon = tasarimEkraninaGec ? await tasarimEkraninaGec() : null
      let previewImageBase64 = null
      try {
        previewImageBase64 = await captureScreenPreview()
      } finally {
        geriDon?.()
      }
      const miniPc = await resolveMiniPcFields(Boolean(summary.hasMiniPc))
      const campaignPdf = campaignQuotePayload(campaignPreview, campaignRewardId, {
        sourceQuoteId: null,
        sourceStatus: null,
        isAdmin,
        confirmAccepted: false,
      })
      const res = await apiFetch(`${API_URL}/api/configurations/export-pdf`, {
        method: 'POST',
        auth: true,
        headers: { 'Content-Type': 'application/json' },
        timeoutMs: 45000,
        body: JSON.stringify({
          projectName,
          customerName: customer.trim() || null,
          cabinId: model.id,
          cols: clampGrid(summary.cols),
          rows: clampGrid(summary.rows),
          assemblyType: model.productType || 'CABINET',
          modulesPerCard: 0,
          hasMiniPc: miniPc.hasMiniPc,
          miniPcId: miniPc.miniPcId,
          phone: compactPhone(phone) || null,
          email: email.trim() || null,
          address: address.trim() || null,
          message: mesajNotlu || null,
          kind: isAdmin ? 'admin' : 'client',
          screenType: summary.screenType || null,
          resolution: summary.resolution || null,
          screensSummary: screensText.join(' · '),
          wallWidthM: Number(summary.width) || null,
          wallHeightM: Number(summary.height) || null,
          screenMode: summary.screenMode || 'single',
          /*
           * Çoklu ekranda (L/U/Küp) her ekranın ızgarası: sunucu ölçü, kabin,
           * alan ve fiyatı hepsinin toplamından hesaplıyor (bkz. CokluHesaplaAsync).
           */
          screens: coklu
            ? summary.screens.map((s) => ({
                cols: clampGrid(s.cols),
                rows: clampGrid(s.rows),
                portrait: s.orientation === 'portrait',
              }))
            : null,
          campaignId: campaignPdf.campaignId,
          rewardOptionId: campaignPdf.rewardOptionId,
          previewImageBase64,
          /*
           * Kamerada "Kaydet" denen kare. Yoksa alan boş gider ve rapora o
           * sayfa hiç eklenmez — akış değişmez.
           */
          /*
           * Kamerada ve AR'de kaydedilen kareler. Her biri raporda ayrı bir
           * "Mekânda Görünüm" sayfası olur. Liste boşsa o sayfalar hiç
           * basılmaz; yapılandırma görseli sayfası ise HER ZAMAN basılır.
           */
          arImagesBase64: summary.arFotolar || [],
        }),
      })
      if (!res.ok) {
        if (res.status === 401) throw new Error(t('exp.needLogin'))
        const err = await res.json().catch(() => ({}))
        const fieldErrors = parseProblemErrors(err)
        if (Object.keys(fieldErrors).length > 0) {
          setErrors(fieldErrors)
          setFormError(Object.values(fieldErrors).join(' '))
          return
        }
        throw new Error(err.detail || (err.title && err.title !== 'Doğrulama Hatası' ? err.title : null) || t('exp.error'))
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${isAdmin ? 'Ic_Rapor' : 'Musteri_Rapor'}_${summary.modelCode || belgeNo}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      indirmeyiBildir('pdf')
      URL.revokeObjectURL(url)

      /*
       * auth: true — kaydın SAHİBİ olması için. Sunucu teklifi yazarken
       * UserId'yi jetondaki kimlikten alıyor; bu istek imzasız gittiği için
       * kayıtlar sahipsiz (UserId = null) düşüyor ve "Tekliflerim" listesi
       * (GET /api/quotes/mine kullanıcıya göre süzüyor) hep boş kalıyordu.
       *
       * BETA_ENABLED=false iken sunucu PII (ad/telefon/e-posta/adres/mesaj)
       * kabul etmez (403 PII_DISABLED). O durumda teknik özet PII'siz tekrar gönderilir.
       */
      const quotePayload = {
        customerName: customer.trim() || null,
        phone: compactPhone(phone) || null,
        email: email.trim() || null,
        address: address.trim() || null,
        message: mesajNotlu || null,
        modelCode: summary.modelCode || null,
        wallWidthM: Number(summary.width) || null,
        wallHeightM: Number(summary.height) || null,
        screenMode: summary.screenMode || 'single',
        columns: Number(summary.cols) || null,
        rows: Number(summary.rows) || null,
        screenType: summary.screenType || null,
        resolution: summary.resolution || null,
        screensSummary: screensText.join(' · '),
        /*
         * Tasarımın tamamı. screensSummary yalnızca insan okusun diye yazılmış
         * bir cümle; buradaki JSON ise makineye geri verilebilir hâli ve
         * "Tekliflerim → Düzenle" tasarımı bundan birebir açıyor.
         */
        configJson: summary.tasarim ? JSON.stringify(summary.tasarim) : null,
        hasMiniPc: miniPc.hasMiniPc,
        miniPcId: miniPc.miniPcId,
        cabinId: model.id,
        previewImageBase64,
        ...campaignQuotePayload(campaignPreview, campaignRewardId, {
          sourceQuoteId,
          sourceStatus: sourceQuoteStatus,
          isAdmin,
          confirmAccepted: confirmAcceptedRevision,
        }),
      }
      const sendQuote = (body) =>
        apiFetch(`${API_URL}/api/quotes`, {
          method: 'POST',
          auth: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      sendQuote(quotePayload)
        .then(async (quoteRes) => {
          if (quoteRes.ok) return
          const err = await quoteRes.json().catch(() => ({}))
          if (quoteRes.status === 403 && err.code === 'PII_DISABLED') {
            await sendQuote({
              ...quotePayload,
              customerName: null,
              phone: null,
              email: null,
              address: null,
              message: null,
            })
            return
          }
          if (quoteRes.status === 409 && err.code === ACCEPTED_LOCKED_CODE) {
            setUyari(err.message || t('cq.acceptedLock'))
            return
          }
          console.error('Teklif kaydı gönderilemedi (PDF yine de indirildi):', err.message || quoteRes.status)
        })
        .catch((e) => console.error('Teklif kaydı gönderilemedi (PDF yine de indirildi):', e))

      if (summary.screenMode !== 'multi' && model.id) {
        apiFetch(`${API_URL}/api/configurations`, {
          method: 'POST',
          auth: true,
          headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
            projectName,
            customerName: customer || null,
            phone: compactPhone(phone) || null,
            email: email.trim() || null,
            wallWidthM: Number(summary.width) || null,
            wallHeightM: Number(summary.height) || null,
            screenMode: summary.screenMode || 'single',
            cabinId: model.id,
            cols: clampGrid(summary.cols),
            rows: clampGrid(summary.rows),
            assemblyType: model.productType || 'CABINET',
            modulesPerCard: 0,
            hasMiniPc: miniPc.hasMiniPc,
            miniPcId: miniPc.miniPcId,
            previewImageBase64,
          }),
        }).catch((e) => console.error('Proje kaydı gönderilemedi (PDF yine de indirildi):', e))
      }

      onClose()
    } catch (err) {
      console.error('PDF oluşturulamadı:', err)
      setUyari(err.message || t('exp.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div id="export-modal-root" className="fixed inset-0 z-50 bg-[#001334]/45 flex items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div
        className="bg-white dark:bg-[#161a21] rounded-2xl w-full max-w-[calc(100%-2rem)] mx-4 md:mx-auto md:max-w-[440px] max-h-[88vh] overflow-y-auto p-5 relative shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <h2 className="text-[17px] font-bold m-0">{t('pdf.professional')}</h2>
          <button type="button" onClick={onClose} aria-label={t('exp.close')} className="text-neutral-500 dark:text-neutral-400 hover:text-brand inline-flex items-center justify-center min-h-[36px] min-w-[36px] -mr-1 -mt-1 shrink-0">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </button>
        </div>

        {/*
          Mini PC buradadır: teklif/BOM kararı, LED tuvali veya modül
          seçimi değil. Kompakt satır yer kaplamaz; cevaplanmadan
          indirme açılmaz (bkz. hazir → miniPcSecili).
        */}
        {onMiniPc && (
          <div className="mb-4 rounded-xl border border-neutral-200 dark:border-[#2c333f] px-3.5 py-2.5">
            <MiniPcSecimi compact deger={summary.hasMiniPc} onChange={onMiniPc} />
          </div>
        )}

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            handleExport()
          }}
        >

        {/*
          Firma bilgisi girişi kaldırıldı: değerler davet kodundan geliyor.
          Kullanıcı kimin adına rapor aldığını görsün diye özet satır olarak
          gösteriliyor, düzenlenmiyor.
        */}
        {(campaignPreview || campaignLocked || campaignLoading) && (
          <div className="mb-4">
            <CampaignQuoteCard
              compact
              preview={campaignPreview}
              rewardOptionId={campaignRewardId}
              onSelectReward={onCampaignReward}
              loading={campaignLoading}
              locked={campaignLocked}
              isAdmin={isAdmin}
              confirmAccepted={confirmAcceptedRevision}
              onConfirmAccepted={onConfirmAcceptedRevision}
            />
          </div>
        )}

        {(customer || phone || email) && (
          <div className="mb-4 rounded-xl border border-neutral-200 dark:border-[#2c333f] px-3.5 py-2.5">
            <div className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400 dark:text-neutral-500">
              {isAdmin ? 'Admin raporu' : t('exp.company')}
            </div>
            <div className="mt-0.5 text-[14px] font-semibold text-neutral-900 dark:text-neutral-100">{customer || '—'}</div>
            {(phone || email) && (
              <div className="mt-0.5 text-[13px] text-neutral-500 dark:text-neutral-400">
                {[phone, email].filter(Boolean).join(' · ')}
              </div>
            )}
            {isAdmin && address && (
              <div className="mt-0.5 text-[13px] text-neutral-500 dark:text-neutral-400">{address}</div>
            )}
            {isAdmin && (
              <p className="mt-1.5 mb-0 text-[12.5px] text-neutral-500 dark:text-neutral-400">
                Alanlar admin oturumuna göre doldurulur. Ek bilgi girmeniz gerekmez.
              </p>
            )}
          </div>
        )}
        {!isAdmin && (
        <>
        <div className="mb-4">
          <span className="text-[12.5px] text-neutral-500 dark:text-neutral-400">
            {t('exp.modelSure')} <span className="text-brand">*</span>
          </span>
          <div className="mt-1.5 flex gap-2" role="radiogroup" aria-label={t('exp.modelSure')}>
            {[
              ['yes', t('common.yes')],
              ['no', t('common.no')],
            ].map(([deger, etiket]) => (
              <button
                key={deger}
                type="button"
                role="radio"
                aria-checked={modelOnay === deger}
                onClick={() => setModelOnay(deger)}
                className={`flex-1 rounded-full py-2 text-[13.5px] font-semibold border transition-colors ${
                  modelOnay === deger
                    ? 'bg-brand text-white border-brand'
                    : 'border-neutral-300 dark:border-[#39414f] text-neutral-700 dark:text-neutral-300 hover:border-brand hover:text-brand'
                }`}
              >
                {etiket}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-start gap-2 text-xs text-neutral-600 dark:text-neutral-400 mb-1.5 cursor-pointer">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-brand" />
          {t('exp.consent')}
        </label>
        <button type="button" onClick={() => setPrivacyOpen(true)} className="block text-[12px] text-brand hover:underline mb-4 ml-6 min-h-[32px]">
          {t('privacy.readMore')}
        </button>

        <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
        </>
        )}

        {!hazir && eksikler.length > 0 && (
          <p className="mb-4 m-0 text-[13px] leading-relaxed text-amber-600 dark:text-amber-400">
            {t('exp.missingIntro')} {eksikler.join(' · ')}
          </p>
        )}

        {formError && (
          <p className="text-[13px] text-red-600 dark:text-red-400 mb-4 m-0 leading-relaxed" role="alert">
            {formError}
          </p>
        )}

        {!isAuthenticated && (
          <p className="text-[13px] text-neutral-600 dark:text-neutral-300 mb-4 m-0 leading-relaxed">
            {t('exp.needLogin')}{' '}
            <a href="#hesap?tab=session" className="font-semibold text-brand hover:underline">
              {t('profile.signIn')}
            </a>
          </p>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <button
            type="submit"
            disabled={!hazir || busy}
            className={`flex-1 rounded-full py-2.5 min-h-[44px] text-[14px] font-semibold transition-colors w-full sm:w-auto ${
              hazir && !busy ? 'bg-brand text-white hover:bg-brand-dark' : 'bg-neutral-100 dark:bg-[#222833] text-neutral-400 dark:text-neutral-500 cursor-not-allowed'
            }`}
          >
            {busy ? t('exp.generating') : t('pdf.professional')}
          </button>
          <button
            type="button"
            disabled={!hazir || busy}
            onClick={handleExcelExport}
            title={t('exp.csvHint')}
            className={`rounded-full px-4 py-3 min-h-[44px] text-sm font-semibold border transition-colors w-full sm:w-auto ${
              hazir && !busy
                ? 'border-neutral-300 dark:border-[#39414f] text-neutral-700 dark:text-neutral-300 hover:border-brand hover:text-brand'
                : 'border-neutral-200 dark:border-[#242b36] text-neutral-400 dark:text-neutral-500 cursor-not-allowed'
            }`}
          >
            {t('exp.csv')}
          </button>
        </div>
        </form>
      </div>
      {/* Tarayıcının uyarı penceresi yerine uygulamanın kendi kutusu. */}
      <Onay
        acik={!!uyari}
        baslik={t('onay.bilgi')}
        metin={uyari || ''}
        onayEtiketi={t('common.ok')}
        bilgi
        onVazgec={() => setUyari(null)}
      />
    </div>
  )
}
