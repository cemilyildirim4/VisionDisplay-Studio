import {
  ACCEPTED_LOCKED_CODE,
  QUOTE_ACCEPTED,
  QUOTE_PENDING,
  campaignProgress,
  campaignQuotePayload,
  canSubmitCampaign,
  currentTierProgress,
  displayUpsell,
  formatUsdMoney,
  formatUpsellMessage,
  nextGiftChoice,
  nextQuoteRevision,
  nextTierProgress,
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
kontrol(
  'upsell teklif tutarını yazar',
  formatUpsellMessage({
    qualified: true,
    currentBaseUsd: 20000,
    remainingUsd: 6000,
    nextRewardLabel: '55 inç ekran',
    quoteTotalUsd: 44000,
  }) ===
    'Teklif tutarınız $44.000. Şu an $20.000 kampanyasına hak kazandınız! Teklifinize $6.000 daha eklerseniz 55 inç ekran HEDİYE fırsatını yakalayabilirsiniz.',
)
kontrol(
  'upsell toplam indirime HEDİYE eklemez',
  formatUpsellMessage({
    qualified: true,
    currentBaseUsd: 5000,
    remainingUsd: 5000,
    nextRewardLabel: 'Toplam tutardan %10 indirim',
  }) ===
    'Şu an $5.000 kampanyasına hak kazandınız! Teklifinize $5.000 daha eklerseniz Toplam tutardan %10 indirim fırsatını yakalayabilirsiniz.',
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
kontrol('hediye etiketi', rewardKindLabel({ rewardType: 'Gift' }) === 'Hediye ürün')
kontrol(
  'yüzdesel toplam indirim etiketi',
  rewardKindLabel({ rewardType: 'Discount', discountType: 'Percentage', discountValue: 10 }) === 'Toplam tutardan %10 indirim',
)
kontrol(
  'sabit toplam indirim etiketi',
  rewardKindLabel({ rewardType: 'Discount', discountType: 'FixedAmount', discountValue: 100 }) === 'Toplam tutardan $100 indirim',
)
kontrol(
  'üründe indirim etiketi',
  rewardKindLabel({
    rewardType: 'Discount',
    productId: 11,
    productName: 'Iiyama 43',
    discountType: 'Percentage',
    discountValue: 50,
  }) === 'Iiyama 43 %50 indirimli',
)
kontrol('sunucu upsell metni kullanılır', displayUpsell(qualified)?.includes('$6.000'))
kontrol(
  'sunucu metni yoksa teklif tutarı yazılır',
  displayUpsell({
    qualified: true,
    netSubtotal: 44000,
    tier: { basePrice: 20000 },
    amountToNextTier: 6000,
    nextRewardLabel: '55 inç ekran',
  })?.startsWith('Teklif tutarınız $44.000'),
)
kontrol('kilit kodu sabit', ACCEPTED_LOCKED_CODE === 'ACCEPTED_QUOTE_LOCKED')
kontrol(
  '9.000 kalan tutar',
  formatUpsellMessage({ qualified: false, remainingUsd: 1000, nextRewardLabel: '10k hediye' })?.includes('$1.000'),
)
kontrol(
  'en üst kademede gizlenir',
  formatUpsellMessage({ qualified: true, currentBaseUsd: 100000, remainingUsd: 0, nextRewardLabel: '100k' }) === null,
)

const pdfPayload = campaignQuotePayload(qualified, 301, { sourceQuoteId: null, sourceStatus: null, isAdmin: false })
kontrol('PDF kampanya kimliği gider', pdfPayload.campaignId === 4 && pdfPayload.rewardOptionId === 301)
kontrol('PDF kaynak teklif taşımaz', pdfPayload.sourceQuoteId === null)

const below = { qualified: false, netSubtotal: 9000, amountToNextTier: 1000, nextProductName: 'IIYAMA Ekran (55 inç)', nextProductImageUrl: '/55.png' }
const belowProg = campaignProgress(below)
kontrol('kademe altı hedef mevcut+kalan', belowProg.target === 10000 && belowProg.remaining === 1000)
kontrol('kademe altı yüzde gerçek tutardan', Math.round(belowProg.percent) === 90)
kontrol('sonraki hediye görseli katalogdan', nextGiftChoice(below)?.productImageUrl === '/55.png')
kontrol('kalan yokken sonraki ilerleme yok', nextTierProgress({ ...qualified, amountToNextTier: 0 }) === null)
kontrol('kazanılmış kademe yüzde 100', currentTierProgress({ qualified: true, netSubtotal: 65000, tier: { basePrice: 20000 } })?.percent === 100)
kontrol('üst kademe tamamlandı', campaignProgress({ qualified: true, netSubtotal: 100000, tier: { basePrice: 100000 } })?.complete === true)
kontrol(
  'kalan varsa yüzde sabit değil',
  campaignProgress({ qualified: true, netSubtotal: 44000, amountToNextTier: 6000 })?.percent !== 100
  && Math.round(campaignProgress({ qualified: true, netSubtotal: 44000, amountToNextTier: 6000 }).percent) === 88,
)

if (hata) {
  console.error(`\n${hata} test başarısız.`)
  process.exit(1)
}
console.log('\nTümü geçti.')
