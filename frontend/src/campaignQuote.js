/** Teklif kampanyası — gönderim ve gösterim kuralları. Sunucu nihai kararı verir. */

export const QUOTE_PENDING = 'Beklemede'
export const QUOTE_ACCEPTED = 'Onaylandı'
export const QUOTE_REJECTED = 'Reddedildi'
export const ACCEPTED_LOCKED_CODE = 'ACCEPTED_QUOTE_LOCKED'

export function formatUsdMoney(amount) {
  const n = Math.round(Number(amount) || 0)
  return `$${n.toLocaleString('tr-TR')}`
}

export function formatUpsellMessage({ qualified, currentBaseUsd, remainingUsd, nextRewardLabel }) {
  if (remainingUsd == null || Number(remainingUsd) <= 0) return null
  const remain = formatUsdMoney(remainingUsd)
  const raw = (nextRewardLabel || '').trim()
  if (!raw) return null
  const next = raw.toLocaleUpperCase('tr-TR').includes('HEDİYE') ? raw : `${raw} HEDİYE`
  if (qualified && currentBaseUsd != null) {
    return `Şu an ${formatUsdMoney(currentBaseUsd)} kampanyasına hak kazandınız! Teklifinize ${remain} daha eklerseniz ${next} fırsatını yakalayabilirsiniz.`
  }
  return `Teklifinize ${remain} daha eklerseniz ${next} fırsatını yakalayabilirsiniz.`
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

export function rewardKindLabel(choice) {
  if (!choice) return ''
  if (choice.rewardType === 'Gift') return 'Hediye'
  if (choice.discountType === 'Percentage') return `%${choice.discountValue} indirim`
  if (choice.discountType === 'FixedAmount') return `${formatUsdMoney(choice.discountValue)} indirim`
  return 'İndirim'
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
  })
}
