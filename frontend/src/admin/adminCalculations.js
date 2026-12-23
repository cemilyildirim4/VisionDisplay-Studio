/** Yönetim paneli sayısal konfigürasyon hesabı — görsel üretmez. */

import { clampGrid } from './campaignSimulate.js'

export function metersToMm(meters) {
  const n = Number(meters)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.round(n * 1000)
}

/** cm → mm. 0 ve eksi boşluk 0 sayılır. */
export function cmToMm(cm) {
  const n = Number(cm)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.round(n * 10)
}

/**
 * LED ölçüsü + sol/sağ/üst/alt boşluk (cm) → duvar (metre) ve kenar payları (mm).
 * Duvar = LED + boşluklar; küçülebileceği kadar küçülür, verilen pay kadar büyür.
 */
export function wallSizeFromLedAndPads({ screenWmm, screenHmm, padLcm = 0, padRcm = 0, padTcm = 0, padBcm = 0 }) {
  const sw = Math.max(0, Math.round(Number(screenWmm) || 0))
  const sh = Math.max(0, Math.round(Number(screenHmm) || 0))
  const leftMm = cmToMm(padLcm)
  const rightMm = cmToMm(padRcm)
  const topMm = cmToMm(padTcm)
  const bottomMm = cmToMm(padBcm)
  const wallWmm = sw + leftMm + rightMm
  const wallHmm = sh + topMm + bottomMm
  return {
    wallWmm,
    wallHmm,
    wallW: wallWmm / 1000,
    wallH: wallHmm / 1000,
    leftMm,
    rightMm,
    topMm,
    bottomMm,
    leftoverWmm: leftMm + rightMm,
    leftoverHmm: topMm + bottomMm,
    screenWmm: sw,
    screenHmm: sh,
  }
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

export function cabinModuleMm(cabin) {
  const w = Number(cabin?.widthMm)
  const h = Number(cabin?.heightMm)
  return {
    widthMm: w > 0 ? w : 500,
    heightMm: h > 0 ? h : 500,
  }
}

/** Dikey dizilimde kabin 90° döner. */
export function orientedCabin(cabin, portrait) {
  if (!cabin) return null
  if (!portrait) return cabin
  return {
    ...cabin,
    widthMm: cabin.heightMm,
    heightMm: cabin.widthMm,
    pixelWidth: cabin.pixelHeight,
    pixelHeight: cabin.pixelWidth,
  }
}

/** Duvara sığan yatay / dikey dizilim — ana arayüzle aynı kural. */
export function yerlesimSecenekleri(cabin, wallW, wallH) {
  if (!cabin) return null
  const ww = Number(wallW)
  const wh = Number(wallH)
  if (!(ww > 0) || !(wh > 0)) return null
  const { widthMm: gW, heightMm: gH } = cabinModuleMm(cabin)
  const pW = Number(cabin.pixelWidth) || 0
  const pH = Number(cabin.pixelHeight) || 0
  const EPSILON = 1e-9
  const hesapla = (kabinWmm, kabinHmm) => {
    const hamC = Math.floor(ww / (kabinWmm / 1000) + EPSILON)
    const hamR = Math.floor(wh / (kabinHmm / 1000) + EPSILON)
    const c = Math.max(1, hamC)
    const r = Math.max(1, hamR)
    return {
      cols: clampGrid(c),
      rows: clampGrid(r),
      piksel: c * r * pW * pH,
      sigar: hamC >= 1 && hamR >= 1,
    }
  }
  return { yatay: hesapla(gW, gH), dikey: hesapla(gH, gW) }
}

export function enIyiYerlesim(secenek) {
  if (!secenek) return 'yatay'
  const { yatay, dikey } = secenek
  if (yatay.sigar !== dikey.sigar) return yatay.sigar ? 'yatay' : 'dikey'
  if (dikey.piksel === yatay.piksel) return 'esit'
  return dikey.piksel > yatay.piksel ? 'dikey' : 'yatay'
}

export function dizilimKartlari(cabin, wallW, wallH) {
  const s = yerlesimSecenekleri(cabin, wallW, wallH)
  if (!s) return null
  const { widthMm: gW, heightMm: gH } = cabinModuleMm(cabin)
  const pW = Number(cabin?.pixelWidth) || 0
  const pH = Number(cabin?.pixelHeight) || 0
  const ayrinti = (d, kW, kH, kpW, kpH) => ({
    ...d,
    enCm: (d.cols * kW) / 10,
    boyCm: (d.rows * kH) / 10,
    resW: d.cols * kpW,
    resH: d.rows * kpH,
  })
  return {
    duvarEnCm: Number(wallW) * 100,
    duvarBoyCm: Number(wallH) * 100,
    yatay: ayrinti(s.yatay, gW, gH, pW, pH),
    dikey: ayrinti(s.dikey, gH, gW, pH, pW),
    kazanan: enIyiYerlesim(s),
  }
}

export function fmtCm(cm) {
  const v = Number(cm)
  if (!Number.isFinite(v)) return '—'
  const d = Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1
  return `${v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d })} cm`
}

export function fmtPx(n) {
  const v = Math.round(Number(n) || 0)
  return v.toLocaleString('tr-TR')
}

export function gridFromScreen(screenWidthM, screenHeightM, cabin, wallW, wallH) {
  const { widthMm: wMm, heightMm: hMm } = cabinModuleMm(cabin)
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

export function actualScreenMm(cols, rows, cabin) {
  const { widthMm: wMm, heightMm: hMm } = cabinModuleMm(cabin)
  const c = Math.max(0, Number(cols) || 0)
  const r = Math.max(0, Number(rows) || 0)
  return {
    widthMm: c * wMm,
    heightMm: r * hMm,
  }
}

export function actualScreenM(cols, rows, cabin) {
  const mm = actualScreenMm(cols, rows, cabin)
  return {
    widthM: mm.widthMm / 1000,
    heightM: mm.heightMm / 1000,
  }
}

/**
 * Duvar, LED ve fark tek mm hesabından.
 * LED + yatay boşluk = duvar genişliği, LED + dikey boşluk = duvar yüksekliği.
 */
export function wallScreenDiffMm({
  wallW,
  wallH,
  screenWmm,
  screenHmm,
  padLcm,
  padRcm,
  padTcm,
  padBcm,
}) {
  const wallWmm = metersToMm(wallW)
  const wallHmm = metersToMm(wallH)
  const sw = Math.max(0, Math.round(Number(screenWmm) || 0))
  const sh = Math.max(0, Math.round(Number(screenHmm) || 0))
  if (!(wallWmm > 0) || !(wallHmm > 0) || !(sw > 0) || !(sh > 0)) return null
  const leftoverWmm = Math.max(0, wallWmm - sw)
  const leftoverHmm = Math.max(0, wallHmm - sh)
  const wantL = cmToMm(padLcm)
  const wantR = cmToMm(padRcm)
  const wantT = cmToMm(padTcm)
  const wantB = cmToMm(padBcm)
  let leftMm
  let rightMm
  let topMm
  let bottomMm
  if (wantL + wantR === 0) {
    leftMm = Math.floor(leftoverWmm / 2)
    rightMm = leftoverWmm - leftMm
  } else {
    leftMm = Math.min(leftoverWmm, wantL)
    rightMm = leftoverWmm - leftMm
  }
  if (wantT + wantB === 0) {
    topMm = Math.floor(leftoverHmm / 2)
    bottomMm = leftoverHmm - topMm
  } else {
    topMm = Math.min(leftoverHmm, wantT)
    bottomMm = leftoverHmm - topMm
  }
  return {
    wallWmm,
    wallHmm,
    screenWmm: sw,
    screenHmm: sh,
    leftoverWmm,
    leftoverHmm,
    leftMm,
    rightMm,
    topMm,
    bottomMm,
  }
}

/** Ortalanmış LED ile duvar arasında kalan pay (mm). Metre girişini mm'ye çevirir. */
export function wallGapsMm(wallW, wallH, screenW, screenH) {
  return wallScreenDiffMm({
    wallW,
    wallH,
    screenWmm: metersToMm(screenW),
    screenHmm: metersToMm(screenH),
  })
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

export function calculationsReadyError({ cabinId, wallW, wallH, screenW, screenH, cols, rows, hasMiniPc, miniPcId }) {
  if (!Number(cabinId)) return 'LED panel modeli seçin.'
  if (!(Number(wallW) > 0) || !(Number(wallH) > 0)) return 'Duvar genişlik ve yüksekliğini metre cinsinden girin.'
  const hasMeters = Number(screenW) > 0 && Number(screenH) > 0
  const hasGrid = Number(cols) > 0 && Number(rows) > 0
  if (!hasMeters && !hasGrid) return 'LED ekran genişlik ve yüksekliğini metre cinsinden girin.'
  if (hasMiniPc && !Number(miniPcId)) return 'Mini PC dahil edilecekse katalogdan bir Mini PC modeli seçin.'
  return null
}

export function fmtNum(n, digits = 2) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '—'
  return v.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** mm değeri, gruplamasız cm yazısı (2880 mm → "288 cm"). */
export function cmSayi(mm) {
  const v = Number(mm)
  if (!Number.isFinite(v)) return '—'
  const cm = v / 10
  const d = Math.abs(cm - Math.round(cm)) < 0.05 ? 0 : 1
  return cm.toLocaleString('tr-TR', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
    useGrouping: false,
  })
}

export function fmtMm(n) {
  const s = cmSayi(n)
  return s === '—' ? '—' : `${s} cm`
}

/** Duvar / LED tam ölçü: metre ve santimetre birlikte. */
export function fmtWh(wMm, hMm) {
  const w = Math.round(Number(wMm) || 0)
  const h = Math.round(Number(hMm) || 0)
  return {
    m: `${fmtNum(w / 1000, 2)} × ${fmtNum(h / 1000, 2)} m`,
    mm: `${cmSayi(w)} × ${cmSayi(h)} cm`,
    cm: `${cmSayi(w)} × ${cmSayi(h)} cm`,
  }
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
