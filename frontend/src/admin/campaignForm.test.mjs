import {
  blankCampaign,
  blankReward,
  blankTier,
  campaignFromApi,
  campaignGiveawaySummary,
  campaignStatus,
  rewardGiveaway,
  toApiPayload,
  toCampaignProductPayload,
  validateCampaign,
  validateCampaignProduct,
  REWARD_DISCOUNT,
  REWARD_GIFT,
  DISCOUNT_PERCENT,
  DISCOUNT_FIXED,
  REWARD_PRODUCT_KIND,
  TECHNICAL_PRODUCT_KINDS,
  REWARD_MODE_PRODUCT_DISCOUNT,
  REWARD_MODE_QUOTE_DISCOUNT,
  patchRewardMode,
  rewardModeOf,
} from './campaignForm.js'

let hata = 0
const kontrol = (ad, kosul, ek = '') => {
  console.log(`${kosul ? '  ✓' : '  ✗'} ${ad}${ek ? '  ' + ek : ''}`)
  if (!kosul) hata++
}

const catalog = {
  campaign_product: [
    { id: 11, kind: 'campaign_product', name: '50 inç ekran', price: 400, imageUrl: '/50.png', isActive: true, model: '50"' },
  ],
  mini_pc: [{ id: 11, kind: 'mini_pc', name: 'TBBox', price: 400, imageUrl: '', isActive: true }],
  cabin: [{ id: 2, kind: 'cabin', name: 'P2.5', price: 1000, imageUrl: '/p.png', isActive: true }],
}

console.log('Kampanya formu doğrulama')

kontrol('yeni ödül kampanya ürünü', blankReward().productKind === REWARD_PRODUCT_KIND)
kontrol('teknik türler hediye varsayılanı değil', !TECHNICAL_PRODUCT_KINDS.includes(blankReward().productKind))

{
  const form = blankCampaign()
  const errors = validateCampaign(form, catalog)
  kontrol('boş ad reddedilir', errors.some((e) => /Kampanya adı/.test(e)))
}

{
  const form = blankCampaign()
  form.name = 'Yaz'
  form.tiers[0].basePrice = -10
  form.tiers[0].rewards[0].productId = 11
  const errors = validateCampaign(form, catalog)
  kontrol('negatif taban fiyat reddedilir', errors.some((e) => /negatif/.test(e)))
}

{
  const form = blankCampaign()
  form.name = 'Yaz'
  form.startsAt = '2026-06-10T10:00'
  form.endsAt = '2026-06-01T10:00'
  form.tiers[0].basePrice = 1000
  form.tiers[0].rewards[0].productId = 11
  const errors = validateCampaign(form, catalog)
  kontrol('başlangıç bitişten sonra olamaz', errors.some((e) => /Başlangıç tarihi bitiş/.test(e)))
}

{
  const form = blankCampaign()
  form.name = 'Yaz'
  form.tiers[0].basePrice = 1000
  const errors = validateCampaign(form, catalog)
  kontrol('ürünsüz hediye reddedilir', errors.some((e) => /hediye ürünü seçilmeden/i.test(e)))
}

{
  const form = blankCampaign()
  form.name = 'Yaz'
  form.tiers[0].basePrice = 1000
  form.tiers[0].rewards[0].productKind = 'mini_pc'
  form.tiers[0].rewards[0].productId = 11
  const errors = validateCampaign(form, catalog)
  kontrol('teknik Mini PC hediye olarak reddedilir', errors.some((e) => /Kampanya Ürünleri/.test(e)))
}

{
  const form = blankCampaign()
  form.name = 'Yaz'
  form.tiers[0].basePrice = 1000
  form.tiers[0].rewards[0].productKind = 'power_supply'
  form.tiers[0].rewards[0].productId = 1
  const errors = validateCampaign(form, catalog)
  kontrol('PSU hediye olarak reddedilir', errors.some((e) => /Kampanya Ürünleri/.test(e)))
}

{
  const form = blankCampaign()
  form.name = 'Yaz'
  form.tiers[0].basePrice = 1000
  form.tiers[0].rewards[0].productId = 11
  form.tiers[0].rewards[0].rewardType = REWARD_DISCOUNT
  form.tiers[0].rewards[0].discountType = DISCOUNT_PERCENT
  form.tiers[0].rewards[0].discountValue = 150
  const errors = validateCampaign(form, catalog)
  kontrol('yüzde 100 üstü reddedilir', errors.some((e) => /100/.test(e)))
}

{
  const form = blankCampaign()
  form.name = 'Yaz'
  form.tiers[0].basePrice = 1000
  form.tiers[0].rewards[0].productId = 11
  form.tiers[0].rewards[0].rewardType = REWARD_DISCOUNT
  form.tiers[0].rewards[0].discountType = DISCOUNT_FIXED
  form.tiers[0].rewards[0].discountValue = 500
  const errors = validateCampaign(form, catalog)
  kontrol('sabit indirim liste fiyatını aşamaz', errors.some((e) => /ürün fiyatını/.test(e)))
}

{
  const form = blankCampaign()
  form.name = 'Yaz'
  form.tiers = [blankTier(0), blankTier(1)]
  form.tiers[0].basePrice = 1000
  form.tiers[0].rewards[0].productId = 11
  form.tiers[1].name = 'Gümüş'
  form.tiers[1].basePrice = 1000
  form.tiers[1].rewards[0].productId = 11
  const errors = validateCampaign(form, catalog)
  kontrol('tekrarlanan eşik reddedilir', errors.some((e) => /tekrarlanan taban/.test(e)))
}

{
  const form = blankCampaign()
  form.name = 'Yaz kampanyası'
  form.tiers[0].name = 'Bronz'
  form.tiers[0].basePrice = 1000
  form.tiers[0].rewards[0].productId = 11
  const errors = validateCampaign(form, catalog)
  kontrol('geçerli form kabul edilir', errors.length === 0, errors.join(' | '))
}

{
  const form = blankCampaign()
  form.name = 'Yaz'
  form.tiers[0].basePrice = 1000
  form.tiers[0].rewards[0].rewardType = REWARD_DISCOUNT
  form.tiers[0].rewards[0].productId = ''
  form.tiers[0].rewards[0].discountType = DISCOUNT_PERCENT
  form.tiers[0].rewards[0].discountValue = 10
  const errors = validateCampaign(form, catalog)
  kontrol('toplam indirimde ürün zorunlu değil', errors.length === 0, errors.join(' | '))
  const payload = toApiPayload(form)
  kontrol('toplam indirimde ürün kimliği yok', payload.tiers[0].rewards[0].productId == null)
  kontrol('toplam indirim kipi', rewardModeOf(form.tiers[0].rewards[0]) === REWARD_MODE_QUOTE_DISCOUNT)
}

{
  const form = blankCampaign()
  form.name = 'Yaz'
  form.tiers[0].basePrice = 5000
  const patched = patchRewardMode(form.tiers[0].rewards[0], REWARD_MODE_PRODUCT_DISCOUNT)
  patched.discountType = DISCOUNT_PERCENT
  patched.discountValue = 50
  form.tiers[0].rewards[0] = patched
  const missing = validateCampaign(form, catalog)
  kontrol('üründe indirimde ürün zorunlu', missing.some((e) => /indirimli hediye ürünü/i.test(e)))
  patched.productId = 11
  form.tiers[0].rewards[0] = patched
  const ok = validateCampaign(form, catalog)
  kontrol('üründe indirim geçerli', ok.length === 0, ok.join(' | '))
  const body = toApiPayload(form)
  kontrol('üründe indirim Gift değil', body.tiers[0].rewards[0].rewardType === REWARD_DISCOUNT)
  kontrol('üründe indirim ürünü gider', body.tiers[0].rewards[0].productId === 11)
  kontrol('üründe indirim %50', body.tiers[0].rewards[0].discountValue === 50)
}

{
  const form = blankCampaign()
  form.name = 'Yaz'
  form.tiers[0].basePrice = 1000
  form.tiers[0].rewards[0].productId = 11
  const payload = toApiPayload(form)
  kontrol('API gövdesinde Gift indirim alanları null', payload.tiers[0].rewards[0].discountType === null)
  kontrol('API gövdesinde istemci indirim tutarı yok', !('discountAmount' in payload.tiers[0].rewards[0]))
  kontrol('kampanya adı kırpılır', payload.name === 'Yaz')
}

{
  kontrol('hediye verilen değer = liste fiyatı', rewardGiveaway({ rewardType: REWARD_GIFT }, 400) === 400)
  kontrol(
    'yüzde 10 verilen değer katalogdan',
    rewardGiveaway({ rewardType: REWARD_DISCOUNT, discountType: DISCOUNT_PERCENT, discountValue: 10 }, 400) === 40,
  )
}

{
  const form = blankCampaign()
  form.tiers[0].name = 'Bronz'
  form.tiers[0].rewards[0].productKind = REWARD_PRODUCT_KIND
  form.tiers[0].rewards[0].productId = 11
  form.tiers[0].rewards[0].rewardType = REWARD_GIFT
  const rows = campaignGiveawaySummary(form, catalog)
  kontrol('yönetici verilen değer özeti', rows[0].giveaway === 400 && rows[0].productName === '50 inç ekran')
}

{
  const now = new Date('2026-06-01T12:00:00Z')
  kontrol('arşiv durumu', campaignStatus({ isArchived: true, isActive: true }, now).key === 'archived')
  kontrol('pasif durumu', campaignStatus({ isArchived: false, isActive: false }, now).key === 'inactive')
  kontrol(
    'planlandı durumu',
    campaignStatus({ isActive: true, startsAt: '2026-07-01T00:00:00Z' }, now).key === 'scheduled',
  )
}

{
  const mapped = campaignFromApi({
    id: 4,
    name: 'Kademeli',
    currency: 'USD',
    isActive: true,
    version: 3,
    usageCount: 2,
    tiers: [
      {
        id: 10,
        name: 'Bronz',
        basePrice: 1000,
        sortOrder: 0,
        rewards: [{ id: 101, productKind: 'campaign_product', productId: 11, rewardType: 'Gift', isActive: true }],
      },
    ],
  })
  kontrol('API kaydı forma map edilir', mapped.name === 'Kademeli' && mapped.tiers[0].rewards[0].productId === 11)
  kontrol('ödül türü kampanya ürünü', mapped.tiers[0].rewards[0].productKind === REWARD_PRODUCT_KIND)
  kontrol('kullanım sayısı korunur', mapped.usageCount === 2)
}

{
  const payload = toApiPayload({
    name: '  Yaz  ',
    currency: 'USD',
    isActive: true,
    version: 1,
    totalUsageLimit: '',
    perCustomerUsageLimit: '',
    tiers: [{
      name: 'Bronz',
      basePrice: 50000,
      sortOrder: 0,
      rewards: [{ productKind: REWARD_PRODUCT_KIND, productId: '11', rewardType: REWARD_GIFT, isActive: true }],
    }],
  })
  kontrol('API gövdesi campaign_product', payload.tiers[0].rewards[0].productKind === REWARD_PRODUCT_KIND)
}

{
  kontrol('kampanya ürünü adı zorunlu', validateCampaignProduct({ name: '', listPrice: 10 }).some((e) => /Ürün adı/.test(e)))
  kontrol('negatif katalog fiyatı reddedilir', validateCampaignProduct({ name: '55 inç', listPrice: -1 }).some((e) => /negatif/.test(e)))
  const body = toCampaignProductPayload({ name: ' 55 inç ', description: '', category: 'Ekran', model: '55', imageUrl: '', listPrice: 1200, isActive: true })
  kontrol('kampanya ürünü gövdesi', body.name === '55 inç' && body.listPrice === 1200 && body.category === 'Ekran')
}

if (hata) {
  console.error(`\nKAMPANYA FORM TESTİ DÜŞTÜ: ${hata} hata`)
  process.exit(1)
}
console.log('\nKampanya form testleri geçti.')
