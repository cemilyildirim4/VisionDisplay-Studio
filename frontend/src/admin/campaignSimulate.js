/** Kampanya simülasyonu — yalnızca gösterim. Nihai tutar sunucudan gelir. */

export const DEFAULT_COLS = 5
export const DEFAULT_ROWS = 20

export const HARDWARE_LABELS = {
  module: 'LED panel / kabin',
  powerSupply: 'Güç kaynağı',
  receivingCard: 'Alıcı kart',
  patchCable: 'Patch kablosu',
  processor: 'İşlemci',
  miniPc: 'Mini PC',
}

export function totalPanels(cols, rows) {
  const c = Number(cols)
  const r = Number(rows)
  if (!Number.isFinite(c) || !Number.isFinite(r) || c < 1 || r < 1) return 0
  return Math.round(c) * Math.round(r)
}

export function clampGrid(n, min = 1, max = 50) {
  const v = Number(n)
  if (!Number.isFinite(v)) return min
  return Math.min(max, Math.max(min, Math.round(v)))
}

export function pickDefaultCabin(list) {
  const rows = Array.isArray(list) ? list.filter((c) => c && c.id) : []
  if (!rows.length) return null
  const featured = rows.filter((c) => c.featured)
  const pool = featured.length ? featured : rows
  return [...pool].sort((a, b) => a.id - b.id)[0]
}

export function simulatePayload({ cabinId, cols, rows, hasMiniPc, miniPcId, rewardOptionId }) {
  return {
    cabinId: Number(cabinId) || 0,
    cols: clampGrid(cols),
    rows: clampGrid(rows),
    hasMiniPc: !!hasMiniPc,
    miniPcId: hasMiniPc && miniPcId ? Number(miniPcId) : null,
    rewardOptionId: rewardOptionId ? Number(rewardOptionId) : null,
  }
}

export function simulateReadyError({ cabinId, hasMiniPc, miniPcId }) {
  if (!cabinId) return 'LED panel modeli seçin.'
  if (hasMiniPc && !Number(miniPcId)) return 'Mini PC dahil edilecekse katalogdan bir Mini PC modeli seçin.'
  return null
}

export function statusLabel(status) {
  return (
    {
      active: 'Aktif',
      inactive: 'Pasif',
      archived: 'Arşiv',
      scheduled: 'Planlandı',
      ended: 'Süresi doldu',
    }[status] || status || '—'
  )
}

export function rewardSummary(item) {
  if (!item?.qualified) return null
  if (item.needsRewardSelection) return 'Ödül seçimi gerekli'
  if (item.rewardType === 'Gift') {
    return item.productName ? `${item.productName} HEDİYE` : 'Hediye ürün'
  }
  if (item.rewardType === 'Discount' && item.productName && Number(item.productId) > 0) {
    return `${item.productName} indirimli`
  }
  if (item.discountAmount > 0) {
    return item.productName && !/^Toplam tutardan/i.test(item.productName)
      ? `${item.productName} indirimli`
      : 'Toplam tutardan indirim'
  }
  return item.productName || null
}

export function suggestedItem(result) {
  if (!result?.suggestedCampaignId || !Array.isArray(result.campaigns)) return null
  return result.campaigns.find((c) => c.id === result.suggestedCampaignId) || null
}
