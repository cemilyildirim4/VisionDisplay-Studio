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

export const LOOPABLE_EDGE_PX = 512
export const RECOMMENDED_MAX_LOOP = 3
export const LOOPLESS_MAX_LOOP_AXIS = 4
export const DEFAULT_MODULE_SOCKETS = 16

/**
 * Kısa kenar min(px), uzun kenar max(px). Loop kısa kenardan; zincir uzun kenar boyunca.
 * Uzun kenara 8 modül yazılmaz (8×128=1024 > 512).
 */
export function moduleAxisCaps(pxW, pxH, edgeLimit = LOOPABLE_EDGE_PX, loopAxisMax = RECOMMENDED_MAX_LOOP) {
  const w = Math.max(0, Math.round(Number(pxW) || 0))
  const h = Math.max(0, Math.round(Number(pxH) || 0))
  const edge = edgeLimit > 0 ? edgeLimit : LOOPABLE_EDGE_PX
  const shortPx = w > 0 && h > 0 ? Math.min(w, h) : Math.max(w, h)
  const longPx = Math.max(w, h)
  const loopAlongX = w >= h
  const alongLong = longPx > 0 ? Math.max(1, Math.floor(edge / longPx)) : 1
  const alongShort = shortPx > 0 ? Math.max(1, Math.floor(edge / shortPx)) : 1
  const loopCap = Math.min(Math.max(1, loopAxisMax), alongLong)
  return {
    shortPx,
    longPx,
    loopAlongX,
    maxX: loopAlongX ? loopCap : alongShort,
    maxY: loopAlongX ? alongShort : loopCap,
  }
}

export function loopAlongX(pxW, pxH) {
  return moduleAxisCaps(pxW, pxH).loopAlongX
}

export const KART_RENKLER = [
  '#38bdf8',
  '#fb923c',
  '#a78bfa',
  '#34d399',
  '#f472b6',
  '#facc15',
  '#22d3ee',
  '#f87171',
  '#c084fc',
  '#4ade80',
  '#e879f9',
  '#60a5fa',
]

export function kartRenk(i) {
  return KART_RENKLER[Math.abs(Number(i) || 0) % KART_RENKLER.length]
}

/** Modül ise Looplamalı / Loopsuz; kabinde boş. */
export function baglantiEtiketi(cabin) {
  if (String(cabin?.productType || '').toUpperCase() !== 'MODULE') return null
  return cabin?.isLoopable === true ? 'Looplamalı' : 'Loopsuz'
}

export function splitCapacityGroups(count, maxGroup) {
  const n = Math.max(0, Math.round(Number(count) || 0))
  const max = Math.max(1, Math.round(Number(maxGroup) || 1))
  if (n <= 0) return []
  const groups = []
  let remaining = n
  while (remaining > 0) {
    const take = Math.min(max, remaining)
    groups.push(take)
    remaining -= take
  }
  return groups
}

/** En az grup, yük eşit: 20/8 → 7+7+6; 10/3 → 3+3+2+2. */
export function splitEvenGroups(count, maxGroup) {
  const n = Math.max(0, Math.round(Number(count) || 0))
  const max = Math.max(1, Math.round(Number(maxGroup) || 1))
  if (n <= 0) return []
  const parts = Math.max(1, Math.ceil(n / max))
  const base = Math.floor(n / parts)
  const extra = n % parts
  return Array.from({ length: parts }, (_, i) => base + (i < extra ? 1 : 0))
}

function joinGroups(g) {
  return !g?.length ? '—' : g.join(' + ')
}

function summarizeRegionSizes(regions) {
  if (!regions?.length) return '—'
  const order = []
  const counts = {}
  for (const r of regions) {
    const key = `${r.width}×${r.height}`
    if (!counts[key]) {
      counts[key] = 0
      order.push(key)
    }
    counts[key] += 1
  }
  return order.map((k) => (counts[k] === 1 ? k : `${k} ×${counts[k]}`)).join(', ')
}

function buildGridRegions(horizontal, vertical) {
  const regions = []
  let y = 0
  let index = 0
  for (const h of vertical) {
    let x = 0
    for (const w of horizontal) {
      regions.push({ cardIndex: index, col: x, row: y, width: w, height: h })
      index += 1
      x += w
    }
    y += h
  }
  return regions
}

function pixelLimits(card) {
  const capW = Number(card?.maxPixelWidth) > 0 ? Number(card.maxPixelWidth) : LOOPABLE_EDGE_PX
  const capH = Number(card?.maxPixelHeight) > 0 ? Number(card.maxPixelHeight) : LOOPABLE_EDGE_PX
  return {
    limitW: Math.min(LOOPABLE_EDGE_PX, capW),
    limitH: Math.min(LOOPABLE_EDGE_PX, capH),
    sockets: Number(card?.hubPortCount) > 0 ? Number(card.hubPortCount) : DEFAULT_MODULE_SOCKETS,
  }
}

export function planLoopableCards(cols, rows, modulePixelWidth, modulePixelHeight, card = null) {
  const { limitW, limitH, sockets } = pixelLimits(card)
  const pxW = Math.max(0, Math.round(Number(modulePixelWidth) || 0))
  const pxH = Math.max(0, Math.round(Number(modulePixelHeight) || 0))
  const edge = Math.min(limitW, limitH)
  const rec = moduleAxisCaps(pxW, pxH, edge, RECOMMENDED_MAX_LOOP)
  const full = moduleAxisCaps(pxW, pxH, edge, LOOPLESS_MAX_LOOP_AXIS)
  const maxModsX = full.maxX
  const maxModsY = full.maxY
  const alongX = rec.loopAlongX
  const recMaxX = rec.maxX
  const recMaxY = rec.maxY
  const c = Math.max(0, Math.round(Number(cols) || 0))
  const r = Math.max(0, Math.round(Number(rows) || 0))
  const recH = splitEvenGroups(c, recMaxX)
  const recV = splitEvenGroups(r, recMaxY)
  const regions = buildGridRegions(recH, recV)
  return {
    kind: 'loop',
    cardCount: recH.length && recV.length ? recH.length * recV.length : 0,
    sockets,
    maxModulesX: maxModsX,
    maxModulesY: maxModsY,
    loopAlongX: alongX,
    pixelWidth: pxW,
    pixelHeight: pxH,
    horizontalGroups: recH,
    verticalGroups: recV,
    regions,
    sizeSummary: summarizeRegionSizes(regions),
    label: `kısa kenar loop ${alongX ? 'yatay' : 'dikey'} en fazla ${RECOMMENDED_MAX_LOOP} · yatay ${joinGroups(recH)} · dikey ${joinGroups(recV)} → ${regions.length} kart`,
  }
}

export function planLooplessCards(cols, rows, modulePixelWidth, modulePixelHeight, card = null) {
  const { limitW, limitH, sockets } = pixelLimits(card)
  const pxW = Math.max(0, Math.round(Number(modulePixelWidth) || 0))
  const pxH = Math.max(0, Math.round(Number(modulePixelHeight) || 0))
  const edge = Math.min(limitW, limitH)
  const caps = moduleAxisCaps(pxW, pxH, edge, LOOPLESS_MAX_LOOP_AXIS)
  const alongX = caps.loopAlongX
  const maxModsX = caps.maxX
  const maxModsY = caps.maxY
  const c = Math.max(0, Math.round(Number(cols) || 0))
  const r = Math.max(0, Math.round(Number(rows) || 0))
  if (c <= 0 || r <= 0) {
    return {
      kind: 'loopless',
      cardCount: 0,
      sockets,
      maxModulesX: maxModsX,
      maxModulesY: maxModsY,
      loopAlongX: alongX,
      pixelWidth: pxW,
      pixelHeight: pxH,
      horizontalGroups: [],
      verticalGroups: [],
      regions: [],
      sizeSummary: '—',
      label: '',
    }
  }
  const maxW = (h) => {
    if (h <= 0) return 0
    return Math.min(maxModsX, Math.max(0, Math.floor(sockets / h)))
  }
  const Inf = 1e6
  const dp = Array(r + 1).fill(Inf)
  const choice = Array(r + 1).fill(1)
  dp[0] = 0
  for (let row = 1; row <= r; row += 1) {
    let best = Inf
    let bestH = 1
    const hMax = Math.min(maxModsY, row)
    for (let h = hMax; h >= 1; h -= 1) {
      const w = maxW(h)
      if (w < 1) continue
      const band = Math.ceil(c / w)
      const total = dp[row - h] + band
      if (total < best) {
        best = total
        bestH = h
      }
    }
    dp[row] = best
    choice[row] = bestH
  }
  const heights = []
  for (let row = r; row > 0; row -= Math.max(1, choice[row])) heights.push(choice[row])
  heights.reverse()
  const regions = []
  const vGroups = []
  let y = 0
  let index = 0
  for (const h of heights) {
    vGroups.push(h)
    const widths = splitEvenGroups(c, Math.max(1, maxW(h)))
    let x = 0
    for (const w of widths) {
      regions.push({ cardIndex: index, col: x, row: y, width: w, height: h })
      index += 1
      x += w
    }
    y += h
  }
  return {
    kind: 'loopless',
    cardCount: regions.length,
    sockets,
    maxModulesX: maxModsX,
    maxModulesY: maxModsY,
    horizontalGroups: heights.length ? splitEvenGroups(c, Math.max(1, maxW(heights[0]))) : [],
    verticalGroups: vGroups,
    regions,
    sizeSummary: summarizeRegionSizes(regions),
    loopAlongX: alongX,
    pixelWidth: pxW,
    pixelHeight: pxH,
    label: `loopsuz · soket ${sockets} · kısa kenar ${alongX ? 'yatay' : 'dikey'} max ${LOOPLESS_MAX_LOOP_AXIS} · ${summarizeRegionSizes(regions)} → ${regions.length} kart`,
  }
}

export function planModuleCards({
  cols,
  rows,
  pixelWidth,
  pixelHeight,
  productType,
  isLoopable,
  card = null,
}) {
  if (String(productType || '').toUpperCase() !== 'MODULE') return null
  if (isLoopable === true) return planLoopableCards(cols, rows, pixelWidth, pixelHeight, card)
  return planLooplessCards(cols, rows, pixelWidth, pixelHeight, card)
}

function asList(v) {
  return Array.isArray(v) ? v : []
}

/** API (Pascal/camel) veya yerel planı tek biçime çevirir. */
export function normalizeKartPlan(raw) {
  if (!raw || typeof raw !== 'object') return null
  const loop = raw.loopCardPlan || raw.LoopCardPlan
  const src = raw.moduleCardPlan || raw.ModuleCardPlan || raw
  const regionsRaw = asList(src.regions || src.Regions)
  const regions = regionsRaw
    .map((r, i) => ({
      cardIndex: Number(r.cardIndex ?? r.CardIndex ?? i) || 0,
      col: Number(r.col ?? r.Col) || 0,
      row: Number(r.row ?? r.Row) || 0,
      width: Number(r.width ?? r.Width) || 0,
      height: Number(r.height ?? r.Height) || 0,
    }))
    .filter((r) => r.width > 0 && r.height > 0)
  const kindRaw = String(src.kind || src.Kind || (loop ? 'loop' : '')).toLowerCase()
  const kind = kindRaw === 'loop' ? 'loop' : kindRaw === 'loopless' ? 'loopless' : regions.length ? kindRaw || null : null
  const horizontal = asList(
    src.horizontalGroups || src.HorizontalGroups || src.recommendedHorizontalGroups || src.RecommendedHorizontalGroups,
  )
  const vertical = asList(
    src.verticalGroups || src.VerticalGroups || src.recommendedVerticalGroups || src.RecommendedVerticalGroups,
  )
  const cardCount = Number(src.cardCount ?? src.CardCount ?? src.recommendedCardCount ?? src.RecommendedCardCount) || regions.length
  if (!cardCount && !regions.length) return null
  const pxW = Number(src.pixelWidth ?? src.PixelWidth ?? src.modulePixelWidth ?? src.ModulePixelWidth) || 0
  const pxH = Number(src.pixelHeight ?? src.PixelHeight ?? src.modulePixelHeight ?? src.ModulePixelHeight) || 0
  const alongX = src.loopAlongX ?? src.LoopAlongX
  return {
    kind: kind || (loop ? 'loop' : 'loopless'),
    cardCount,
    horizontalGroups: horizontal.map(Number).filter((n) => n > 0),
    verticalGroups: vertical.map(Number).filter((n) => n > 0),
    regions,
    sizeSummary: src.sizeSummary || src.SizeSummary || '',
    label: src.label || src.Label || src.recommendedLabel || src.RecommendedLabel || '',
    loopAlongX: typeof alongX === 'boolean' ? alongX : loopAlongX(pxW, pxH),
    pixelWidth: pxW,
    pixelHeight: pxH,
  }
}

/** Önizleme Döndür: 90° saat yönü. Aynı dizilim, kısa/uzun kenar yer değiştirir. */
export function rotateKartPlan(plan, cols, rows) {
  if (!plan) return null
  const c = Math.max(1, Number(cols) || 1)
  const r = Math.max(1, Number(rows) || 1)
  const regions = (plan.regions || []).map((reg) => ({
    ...reg,
    col: r - reg.row - reg.height,
    row: reg.col,
    width: reg.height,
    height: reg.width,
  }))
  return {
    ...plan,
    loopAlongX: !plan.loopAlongX,
    pixelWidth: plan.pixelHeight,
    pixelHeight: plan.pixelWidth,
    horizontalGroups: plan.verticalGroups || [],
    verticalGroups: plan.horizontalGroups || [],
    regions,
    sizeSummary: summarizeRegionSizes(regions),
  }
}
