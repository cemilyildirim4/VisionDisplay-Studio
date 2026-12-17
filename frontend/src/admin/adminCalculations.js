/** Yönetim paneli sayısal konfigürasyon hesabı — görsel üretmez. */

import { clampGrid } from './campaignSimulate.js'

export function metersToMm(meters) {
  const n = Number(meters)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.round(n * 1000)
}

/** Ekran ölçüsü / panel ölçüsü, yukarı yuvarlanır. Mevcut motorla aynı. */
export function modulesAlong(screenM, moduleMm) {
  const screenMm = metersToMm(screenM)
  const mod = Math.max(1, Number(moduleMm) || 1)
  if (screenMm <= 0) return 1
  return clampGrid(Math.ceil(screenMm / mod))
}

/** Duvara sığan en çok panel; en az 1. */
export function modulesAlongFit(limitM, moduleMm) {
  const limitMm = metersToMm(limitM)
  const mod = Math.max(1, Number(moduleMm) || 1)
  if (limitMm <= 0) return 1
  return clampGrid(Math.max(1, Math.floor(limitMm / mod)))
}

export function gridFromScreen(screenWidthM, screenHeightM, cabin, wallW, wallH) {
  const wMm = Number(cabin?.widthMm) || 500
  const hMm = Number(cabin?.heightMm) || 500
  const ww = Number(wallW)
  const wh = Number(wallH)
  const capW = ww > 0 ? Math.min(Number(screenWidthM), ww) : Number(screenWidthM)
  const capH = wh > 0 ? Math.min(Number(screenHeightM), wh) : Number(screenHeightM)
  let cols = modulesAlong(capW, wMm)
  let rows = modulesAlong(capH, hMm)
  if (ww > 0) cols = Math.min(cols, modulesAlongFit(ww, wMm))
  if (wh > 0) rows = Math.min(rows, modulesAlongFit(wh, hMm))
  return { cols, rows }
}

export function capToWall(value, wall) {
  const n = Number(value)
  const w = Number(wall)
  if (!Number.isFinite(n) || n <= 0) return value
  if (!Number.isFinite(w) || !(w > 0)) return value
  if (n > w) return String(w)
  return value
}

/** Ortalanmış LED ile duvar arasında kalan pay (mm). */
export function wallGapsMm(wallW, wallH, screenW, screenH) {
  const ww = Number(wallW)
  const wh = Number(wallH)
  const sw = Number(screenW)
  const sh = Number(screenH)
  if (![ww, wh, sw, sh].every((n) => Number.isFinite(n) && n > 0)) return null
  const leftoverW = Math.max(0, Math.round((ww - sw) * 1000))
  const leftoverH = Math.max(0, Math.round((wh - sh) * 1000))
  const leftMm = Math.floor(leftoverW / 2)
  const topMm = Math.floor(leftoverH / 2)
  return {
    leftMm,
    rightMm: leftoverW - leftMm,
    topMm,
    bottomMm: leftoverH - topMm,
  }
}

export function actualScreenM(cols, rows, cabin) {
  const wMm = Number(cabin?.widthMm) || 0
  const hMm = Number(cabin?.heightMm) || 0
  return {
    widthM: (cols * wMm) / 1000,
    heightM: (rows * hMm) / 1000,
  }
}

export function screenFitsWall(screenW, screenH, wallW, wallH) {
  const sw = Number(screenW)
  const sh = Number(screenH)
  const ww = Number(wallW)
  const wh = Number(wallH)
  if (![sw, sh, ww, wh].every((n) => Number.isFinite(n) && n > 0)) return null
  const eps = 0.005
  return sw <= ww + eps && sh <= wh + eps
}

export function calculationsReadyError({ cabinId, wallW, wallH, screenW, screenH, hasMiniPc, miniPcId }) {
  if (!Number(cabinId)) return 'LED panel modeli seçin.'
  if (!(Number(wallW) > 0) || !(Number(wallH) > 0)) return 'Duvar genişlik ve yüksekliğini metre cinsinden girin.'
  if (!(Number(screenW) > 0) || !(Number(screenH) > 0)) return 'LED ekran genişlik ve yüksekliğini metre cinsinden girin.'
  if (hasMiniPc && !Number(miniPcId)) return 'Mini PC dahil edilecekse katalogdan bir Mini PC modeli seçin.'
  return null
}

export function fmtNum(n, digits = 2) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '—'
  return v.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function fmtMm(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '—'
  return `${Math.round(v).toLocaleString('tr-TR')} mm`
}

export function powerPair(watts) {
  const w = Number(watts)
  if (!Number.isFinite(w) || w <= 0) return '—'
  return `${fmtNum(w, 0)} W (${fmtNum(w / 1000, 2)} kW)`
}

export function btuText(watts) {
  const w = Number(watts)
  if (!Number.isFinite(w) || w <= 0) return '—'
  return `${fmtNum(w * 3.412, 0)} BTU/saat`
}

/** Duvarı tuvale sığdırır; 1. ekran önizlemesindeki dolulukla aynı fikir. */
export function fitPreview({ wallW, wallH, boxW, boxH, pad = 56 }) {
  const ww = Number(wallW)
  const wh = Number(wallH)
  const bw = Number(boxW)
  const bh = Number(boxH)
  if (!(ww > 0) || !(wh > 0) || !(bw > 40) || !(bh > 40)) return null
  const availW = Math.max(40, bw - pad * 2)
  const availH = Math.max(40, bh - pad * 2)
  const pxPerM = Math.min(availW / ww, availH / wh)
  if (!(pxPerM > 0)) return null
  return {
    pxPerM,
    wallPxW: ww * pxPerM,
    wallPxH: wh * pxPerM,
  }
}
