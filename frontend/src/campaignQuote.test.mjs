import {
  ACCEPTED_LOCKED_CODE,
  QUOTE_ACCEPTED,
  QUOTE_PENDING,
  campaignQuotePayload,
  canSubmitCampaign,
  displayUpsell,
  formatUsdMoney,
  formatUpsellMessage,
  nextQuoteRevision,
  quoteCampaignBlocked,
  rewardKindLabel,
} from './campaignQuote.js'

let hata = 0
const kontrol = (ad, kosul, ek = '') => {
  console.log(`${kosul ? '  ✓' : '  ✗'} ${ad}${ek ? '  ' + ek : ''}`)
  if (!kosul) hata++
}

console.log('Teklif kampanyası kuralları')

kontrol('USD binlik ayracı Türkçe', formatUsdMoney(6000) === '$6.000')
kontrol(
  'upsell mesajı',
  formatUpsellMessage({
    qualified: true,
    currentBaseUsd: 20000,
    remainingUsd: 6000,
    nextRewardLabel: '55 inç ekran',
  }) ===
    'Şu an $20.000 kampanyasına hak kazandınız! Teklifinize $6.000 daha eklerseniz 55 inç ekran HEDİYE fırsatını yakalayabilirsiniz.',
)
kontrol('en üst kademede upsell yok', formatUpsellMessage({
  qualified: true,
  currentBaseUsd: 65000,
  remainingUsd: 0,
  nextRewardLabel: '65 inç',
}) === null)

const qualified = {
  qualified: true,
  campaign: { id: 4 },
  selectedReward: { id: 301 },
  needsRewardSelection: false,
  tier: { basePrice: 20000 },
  amountToNextTier: 6000,
  nextRewardLabel: '55 inç ekran',
  upsellMessage:
    'Şu an $20.000 kampanyasına hak kazandınız! Teklifinize $6.000 daha eklerseniz 55 inç ekran HEDİYE fırsatını yakalayabilirsiniz.',
}

kontrol('kampanyasız teklif gönderilebilir', !canSubmitCampaign({ qualified: false }, null, null, false))
kontrol('tek seçenek gönderilir', canSubmitCampaign(qualified, 301, null, false))
kontrol(
  'çoklu seçenekte seçim şart',
  !canSubmitCampaign({ ...qualified, needsRewardSelection: true, selectedReward: null }, null, null, false),
)
kontrol(
  'çoklu seçenekte seçimle gönderilir',
  canSubmitCampaign({ ...qualified, needsRewardSelection: true, selectedReward: null }, 402, null, false),
)

kontrol('taslak kilitlenmez', !quoteCampaignBlocked(null, false))
kontrol('gönderilmiş kilitlenmez', !quoteCampaignBlocked(QUOTE_PENDING, false))
kontrol('kabul edilmiş bayi kilitlenir', quoteCampaignBlocked(QUOTE_ACCEPTED, false, false))
kontrol('kabul edilmiş admin onaysız kilitlenir', quoteCampaignBlocked(QUOTE_ACCEPTED, true, false))
kontrol('kabul edilmiş admin onaylı açılır', !quoteCampaignBlocked(QUOTE_ACCEPTED, true, true))

const lockedPayload = campaignQuotePayload(qualified, 301, {
  sourceQuoteId: 9,
  sourceStatus: QUOTE_ACCEPTED,
  isAdmin: false,
})
kontrol('kabul edilmiş teklife kampanya gitmez', lockedPayload.campaignId === null && lockedPayload.sourceQuoteId === 9)

const sentPayload = campaignQuotePayload(qualified, 301, {
  sourceQuoteId: 3,
  sourceStatus: QUOTE_PENDING,
  isAdmin: false,
})
kontrol('gönderilmiş teklif yeni kampanyayla revize edilir', sentPayload.campaignId === 4 && sentPayload.rewardOptionId === 301)
kontrol('revizyon artar', nextQuoteRevision(1) === 2 && nextQuoteRevision(null) === 1)
kontrol('hediye etiketi', rewardKindLabel({ rewardType: 'Gift' }) === 'Hediye')
kontrol('sunucu upsell metni kullanılır', displayUpsell(qualified)?.includes('$6.000'))
kontrol('kilit kodu sabit', ACCEPTED_LOCKED_CODE === 'ACCEPTED_QUOTE_LOCKED')

if (hata) {
  console.error(`\n${hata} test başarısız.`)
  process.exit(1)
}
console.log('\nTümü geçti.')
