/** Teklif kampanyası — gönderim ve gösterim kuralları. Sunucu nihai kararı verir. */

export const QUOTE_PENDING = 'Beklemede'
export const QUOTE_ACCEPTED = 'Onaylandı'
export const QUOTE_REJECTED = 'Reddedildi'
export const ACCEPTED_LOCKED_CODE = 'ACCEPTED_QUOTE_LOCKED'

export function formatUsdMoney(amount) {
  const n = Math.round(Number(amount) || 0)
  return `$${n.toLocaleString('tr-TR')}`
}

export function formatUpsellMessage({ qualified, currentBaseUsd, remainingUsd, nextRewardLabel, quoteTotalUsd }) {
  if (remainingUsd == null || Number(remainingUsd) <= 0) return null
  const remain = formatUsdMoney(remainingUsd)
  const raw = (nextRewardLabel || '').trim()
  if (!raw) return null
  const upper = raw.toLocaleUpperCase('tr-TR')
  const next = upper.includes('HEDİYE') || upper.includes('İNDİRİM') || upper.includes('INDIRIM')
    ? raw
    : `${raw} HEDİYE`
  const quote = Number.isFinite(Number(quoteTotalUsd)) && quoteTotalUsd != null
    ? `Teklif tutarınız ${formatUsdMoney(quoteTotalUsd)}. `
    : ''
  if (qualified && currentBaseUsd != null) {
    return `${quote}Şu an ${formatUsdMoney(currentBaseUsd)} kampanyasına hak kazandınız! Teklifinize ${remain} daha eklerseniz ${next} fırsatını yakalayabilirsiniz.`
  }
  return `${quote}Teklifinize ${remain} daha eklerseniz ${next} fırsatını yakalayabilirsiniz.`
}

export function quoteCampaignBlocked(sourceStatus, isAdmin, confirmAccepted = false) {
  if (sourceStatus !== QUOTE_ACCEPTED) return false
  return !(isAdmin && confirmAccepted)
}

export function canSubmitCampaign(preview, rewardId, sourceStatus, isAdmin, confirmAccepted = false) {
  if (quoteCampaignBlocked(sourceStatus, isAdmin, confirmAccepted)) return false
  if (!preview?.qualified || preview.locked) return false
  if (preview.needsRewardSelection && !(rewardId || preview.selectedReward?.id)) return false
  const id = rewardId || preview.selectedReward?.id
  return !!(preview.campaign?.id && id)
}

export function campaignQuotePayload(
  preview,
  rewardId,
  { sourceQuoteId, sourceStatus, isAdmin, confirmAccepted } = {},
) {
  const source = sourceQuoteId || null
  if (!canSubmitCampaign(preview, rewardId, sourceStatus, isAdmin, confirmAccepted)) {
    return {
      campaignId: null,
      rewardOptionId: null,
      sourceQuoteId: source,
      confirmAcceptedRevision: false,
    }
  }
  return {
    campaignId: preview.campaign.id,
    rewardOptionId: rewardId || preview.selectedReward?.id || null,
    sourceQuoteId: source,
    confirmAcceptedRevision: !!(isAdmin && sourceStatus === QUOTE_ACCEPTED && confirmAccepted),
  }
}

export function nextQuoteRevision(sourceRevision) {
  const n = Number(sourceRevision)
  return Number.isFinite(n) && n >= 1 ? n + 1 : 1
}

export function isQuoteDiscount(choice) {
  return choice?.rewardType === 'Discount' && !(Number(choice.productId) > 0)
}

export function isProductDiscount(choice) {
  return choice?.rewardType === 'Discount' && Number(choice.productId) > 0
}

export function rewardKindLabel(choice) {
  if (!choice) return ''
  if (choice.rewardType === 'Gift') return 'Hediye ürün'
  if (isProductDiscount(choice)) {
    if (choice.discountType === 'Percentage') {
      return choice.productName
        ? `${choice.productName} %${choice.discountValue} indirimli`
        : `%${choice.discountValue} ürün indirimi`
    }
    if (choice.discountType === 'FixedAmount') {
      return choice.productName
        ? `${choice.productName} ${formatUsdMoney(choice.discountValue)} indirimli`
        : `${formatUsdMoney(choice.discountValue)} ürün indirimi`
    }
    return choice.productName ? `${choice.productName} indirimli` : 'Hediye üründe indirim'
  }
  if (choice.discountType === 'Percentage') return `Toplam tutardan %${choice.discountValue} indirim`
  if (choice.discountType === 'FixedAmount') return `Toplam tutardan ${formatUsdMoney(choice.discountValue)} indirim`
  return 'Toplam tutardan indirim'
}

export function displayUpsell(preview) {
  if (!preview || preview.locked) return null
  if (preview.upsellMessage) return preview.upsellMessage
  const currentBase = preview.tier?.basePrice
  return formatUpsellMessage({
    qualified: !!preview.qualified,
    currentBaseUsd: currentBase,
    remainingUsd: preview.amountToNextTier,
    nextRewardLabel: preview.nextRewardLabel,
    quoteTotalUsd: preview.netSubtotal,
  })
}

function giftFromLabel(name, imageUrl, rewardType = 'Gift') {
  const n = (name || '').trim()
  if (!n && !imageUrl) return null
  return { productName: n, productImageUrl: imageUrl || null, rewardType }
}

/** En yakın üst kademeye kalan tutar üzerinden ilerleme. Hedef = mevcut + kalan. */
export function nextTierProgress(preview) {
  if (!preview) return null
  const current = Number(preview.netSubtotal)
  if (!Number.isFinite(current) || current < 0) return null
  const remaining = preview.amountToNextTier == null ? null : Number(preview.amountToNextTier)
  if (remaining == null || !Number.isFinite(remaining) || remaining <= 0) return null
  const target = current + remaining
  const percent = target > 0 ? Math.min(100, Math.max(0, (current / target) * 100)) : 0
  return { current, target, remaining, percent, complete: false }
}

export function currentTierProgress(preview) {
  if (!preview?.qualified) return null
  const current = Number(preview.netSubtotal)
  if (!Number.isFinite(current) || current < 0) return null
  const base = Number(preview.tier?.basePrice)
  const target = Number.isFinite(base) && base > 0 ? Math.max(base, current) : current
  return { current, target, remaining: 0, percent: 100, complete: true }
}

export function campaignProgress(preview) {
  return nextTierProgress(preview) || currentTierProgress(preview)
}

export function nextGiftChoice(preview) {
  if (!preview) return null
  const choices = Array.isArray(preview.nextRewardChoices) ? preview.nextRewardChoices : []
  const gift = choices.find((c) => c.rewardType === 'Gift') || choices[0]
  if (gift) return gift
  return giftFromLabel(
    preview.nextProductName || preview.nextRewardLabel,
    preview.nextProductImageUrl,
  )
}

export function wonGiftChoice(preview, rewardOptionId) {
  if (!preview?.qualified) return null
  const choices = Array.isArray(preview.rewardChoices) && preview.rewardChoices.length > 0
    ? preview.rewardChoices
    : (preview.eligibleRewards || []).map((r) => ({ ...r, productName: r.productName || '' }))
  const selectedId = rewardOptionId || preview.selectedReward?.id || null
  const selected = choices.find((c) => c.id === selectedId) || preview.selectedReward
  if (selected) {
    return {
      ...selected,
      productName: selected.productName || preview.productName || '',
      productImageUrl: selected.productImageUrl || preview.productImageUrl || null,
      rewardType: selected.rewardType || preview.rewardType || 'Gift',
    }
  }
  return giftFromLabel(preview.productName, preview.productImageUrl, preview.rewardType || 'Gift')
}

export function catalogChoices(preview, { next = false } = {}) {
  if (!preview) return []
  if (next) {
    const listed = Array.isArray(preview.nextRewardChoices) ? preview.nextRewardChoices : []
    if (listed.length) return listed
    const gift = nextGiftChoice(preview)
    return gift ? [gift] : []
  }
  if (Array.isArray(preview.rewardChoices) && preview.rewardChoices.length > 0) {
    return preview.rewardChoices
  }
  return preview.eligibleRewards || []
}
