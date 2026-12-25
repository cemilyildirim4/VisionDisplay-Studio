/**
 * Kampanya yönetim formu — doğrulama ve API gövdesi.
 * Katalogda alış maliyeti yok; verilen değer liste fiyatı üzerinden hesaplanır.
 * Hediye/indirim ürünleri Kampanya Ürünleri kataloğundandır; teknik donanım ayrıdır.
 */

export const REWARD_PRODUCT_KIND = 'campaign_product'

export const SIM_CATALOG_KINDS = [
  { kind: 'cabin', label: 'Kabin / Modül', endpoint: '/api/cabinets' },
  { kind: 'mini_pc', label: 'Mini PC', endpoint: '/api/hardware/mini-pcs' },
]

export const REWARD_CATALOG_KIND = {
  kind: REWARD_PRODUCT_KIND,
  label: 'Kampanya ürünü',
  endpoint: '/api/campaign-products?includeArchived=true',
}

/** @deprecated Teknik türler hediye seçiminde kullanılmaz; simülasyon LED/Mini PC için SIM_CATALOG_KINDS. */
export const PRODUCT_KINDS = SIM_CATALOG_KINDS

export const TECHNICAL_PRODUCT_KINDS = [
  'cabin',
  'mini_pc',
  'power_supply',
  'patch_cable',
  'receiving_card',
  'processor',
]

export const REWARD_GIFT = 'Gift'
export const REWARD_DISCOUNT = 'Discount'
export const DISCOUNT_PERCENT = 'Percentage'
export const DISCOUNT_FIXED = 'FixedAmount'

export const REWARD_MODE_GIFT = 'gift'
export const REWARD_MODE_PRODUCT_DISCOUNT = 'product_discount'
export const REWARD_MODE_QUOTE_DISCOUNT = 'quote_discount'

export function rewardModeOf(reward) {
  if (reward?.rewardType === REWARD_GIFT) return REWARD_MODE_GIFT
  if (Number(reward?.productId) > 0) return REWARD_MODE_PRODUCT_DISCOUNT
  if (reward?.rewardMode === REWARD_MODE_PRODUCT_DISCOUNT) return REWARD_MODE_PRODUCT_DISCOUNT
  if (reward?.rewardType === REWARD_DISCOUNT) return REWARD_MODE_QUOTE_DISCOUNT
  if (reward?.rewardMode === REWARD_MODE_QUOTE_DISCOUNT) return REWARD_MODE_QUOTE_DISCOUNT
  return REWARD_MODE_GIFT
}

export function patchRewardMode(reward, mode) {
  if (mode === REWARD_MODE_GIFT) {
    return {
      ...reward,
      rewardMode: REWARD_MODE_GIFT,
      rewardType: REWARD_GIFT,
      discountType: DISCOUNT_PERCENT,
      discountValue: '',
    }
  }
  if (mode === REWARD_MODE_QUOTE_DISCOUNT) {
    return {
      ...reward,
      rewardMode: REWARD_MODE_QUOTE_DISCOUNT,
      rewardType: REWARD_DISCOUNT,
      productKind: REWARD_PRODUCT_KIND,
      productId: '',
      discountType: reward.discountType || DISCOUNT_PERCENT,
    }
  }
  return {
    ...reward,
    rewardMode: REWARD_MODE_PRODUCT_DISCOUNT,
    rewardType: REWARD_DISCOUNT,
    productKind: REWARD_PRODUCT_KIND,
    discountType: reward.discountType || DISCOUNT_PERCENT,
  }
}

let seq = 0
const nextKey = () => `k${Date.now().toString(36)}-${++seq}`

export function blankReward() {
  return {
    key: nextKey(),
    productKind: REWARD_PRODUCT_KIND,
    productId: '',
    rewardMode: REWARD_MODE_GIFT,
    rewardType: REWARD_GIFT,
    discountType: DISCOUNT_PERCENT,
    discountValue: '',
    isActive: true,
  }
}

export function blankTier(index = 0) {
  return {
    key: nextKey(),
    name: index === 0 ? 'Bronz' : index === 1 ? 'Gümüş' : index === 2 ? 'Altın' : `Kademe ${index + 1}`,
    basePrice: '',
    sortOrder: index,
    rewards: [blankReward()],
  }
}

export function blankCampaign() {
  return {
    name: '',
    description: '',
    currency: 'USD',
    startsAt: '',
    endsAt: '',
    isActive: true,
    totalUsageLimit: '',
    perCustomerUsageLimit: '',
    version: 1,
    tiers: [blankTier(0)],
  }
}

export function money(value, currency = 'USD') {
  if (value === null || value === undefined || value === '') return '—'
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  const formatted = n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return currency === 'TRY' ? `${formatted} ₺` : `$${formatted} USD`
}

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

export function toLocalInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function toApiDate(value) {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

export function normalizeProduct(kind, item) {
  if (!item) return null
  const name = item.name || item.modelCode || item.model || `#${item.id}`
  const price = Number(item.listPrice ?? item.price) || 0
  return {
    id: item.id,
    kind,
    name,
    price,
    imageUrl: item.imageUrl || item.imageURL || '',
    isActive: item.isActive !== false,
    isArchived: !!item.isArchived,
    model: item.model || item.modelCode || '',
    category: item.category || '',
    description: item.description || '',
    featured: !!item.featured,
    widthMm: Number(item.widthMm) || 0,
    heightMm: Number(item.heightMm) || 0,
    pixelWidth: Number(item.pixelWidth) || 0,
    pixelHeight: Number(item.pixelHeight) || 0,
    pixelPitchMm: Number(item.pixelPitchMm) || 0,
    weightKg: Number(item.weightKg) || 0,
    powerMaxWatts: Number(item.powerMaxWatts) || 0,
    powerTypicalWatts: Number(item.powerTypicalWatts) || 0,
    depthMm: Number(item.depthMm) || 0,
  }
}

export function findProduct(catalog, kind, productId) {
  if (!kind || !productId) return null
  const id = Number(productId)
  const list = catalog[kind] || []
  return list.find((p) => p.id === id) || null
}

export function rewardGiveaway(reward, listPrice) {
  const price = roundMoney(listPrice)
  if (price < 0) return 0
  if (reward.rewardType === REWARD_GIFT) return price
  const raw = Number(reward.discountValue)
  if (!Number.isFinite(raw) || raw < 0) return 0
  if (reward.discountType === DISCOUNT_PERCENT) {
    const rate = Math.min(100, raw)
    return roundMoney(price * (rate / 100))
  }
  return roundMoney(Math.min(price, raw))
}

export function campaignGiveawaySummary(form, catalog) {
  const rows = []
  for (const tier of form.tiers || []) {
    for (const reward of tier.rewards || []) {
      const product = findProduct(catalog, reward.productKind, reward.productId)
      const listPrice = product?.price ?? 0
      rows.push({
        tierName: tier.name || 'Kademe',
        productName: product?.name
          || (rewardModeOf(reward) === REWARD_MODE_QUOTE_DISCOUNT ? 'Toplam tutardan indirim' : 'Ürün seçilmedi'),
        listPrice,
        giveaway: product ? rewardGiveaway(reward, listPrice) : null,
        rewardType: reward.rewardType,
      })
    }
  }
  return rows
}

export function campaignStatus(campaign, now = new Date()) {
  if (campaign?.isArchived) return { key: 'archived', label: 'Arşiv' }
  if (campaign?.isActive === false) return { key: 'inactive', label: 'Pasif' }
  const start = campaign?.startsAt ? new Date(campaign.startsAt) : null
  const end = campaign?.endsAt ? new Date(campaign.endsAt) : null
  if (start && !Number.isNaN(start.getTime()) && now < start) return { key: 'scheduled', label: 'Planlandı' }
  if (end && !Number.isNaN(end.getTime()) && now > end) return { key: 'ended', label: 'Sona erdi' }
  return { key: 'active', label: 'Aktif' }
}

export function campaignFromApi(api) {
  const tiers = (api.tiers || api.Tiers || []).map((tier, i) => ({
    key: `tier-${tier.id || i}`,
    id: tier.id,
    name: tier.name || '',
    basePrice: tier.basePrice ?? '',
    sortOrder: tier.sortOrder ?? i,
    rewards: (tier.rewards || tier.Rewards || []).map((reward, ri) => ({
      key: `reward-${reward.id || ri}`,
      id: reward.id,
      productKind: reward.productKind || REWARD_PRODUCT_KIND,
      productId: reward.productId ?? '',
      rewardType: reward.rewardType === REWARD_DISCOUNT ? REWARD_DISCOUNT : REWARD_GIFT,
      rewardMode: reward.rewardType === REWARD_DISCOUNT
        ? (Number(reward.productId) > 0 ? REWARD_MODE_PRODUCT_DISCOUNT : REWARD_MODE_QUOTE_DISCOUNT)
        : REWARD_MODE_GIFT,
      discountType: reward.discountType || DISCOUNT_PERCENT,
      discountValue: reward.discountValue ?? '',
      isActive: reward.isActive !== false,
    })),
  }))
  return {
    id: api.id,
    name: api.name || '',
    description: api.description || '',
    currency: api.currency === 'TRY' ? 'TRY' : 'USD',
    startsAt: toLocalInput(api.startsAt),
    endsAt: toLocalInput(api.endsAt),
    isActive: api.isActive !== false,
    isArchived: !!api.isArchived,
    totalUsageLimit: api.totalUsageLimit ?? '',
    perCustomerUsageLimit: api.perCustomerUsageLimit ?? '',
    version: api.version ?? 1,
    usageCount: api.usageCount ?? 0,
    tiers: tiers.length ? tiers : [blankTier(0)],
  }
}

function optionalLimit(value) {
  if (value === '' || value === null || value === undefined) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

export function toApiPayload(form) {
  return {
    name: (form.name || '').trim(),
    description: (form.description || '').trim() || null,
    currency: form.currency === 'TRY' ? 'TRY' : 'USD',
    startsAt: toApiDate(form.startsAt),
    endsAt: toApiDate(form.endsAt),
    isActive: form.isActive !== false,
    totalUsageLimit: optionalLimit(form.totalUsageLimit),
    perCustomerUsageLimit: optionalLimit(form.perCustomerUsageLimit),
    version: form.version ?? 1,
    tiers: (form.tiers || []).map((tier, i) => ({
      name: (tier.name || '').trim(),
      basePrice: roundMoney(tier.basePrice),
      sortOrder: Number.isFinite(Number(tier.sortOrder)) ? Number(tier.sortOrder) : i,
      rewards: (tier.rewards || []).map((reward) => {
        const mode = rewardModeOf(reward)
        const gift = mode === REWARD_MODE_GIFT
        const quote = mode === REWARD_MODE_QUOTE_DISCOUNT
        const productId = Number(reward.productId)
        const hasProduct = !quote && Number.isFinite(productId) && productId > 0
        return {
          productKind: gift || hasProduct ? reward.productKind : REWARD_PRODUCT_KIND,
          productId: hasProduct ? productId : null,
          rewardType: gift ? REWARD_GIFT : REWARD_DISCOUNT,
          discountType: gift ? null : reward.discountType,
          discountValue: gift ? null : Number(reward.discountValue),
          isActive: reward.isActive !== false,
        }
      }),
    })),
  }
}

export function validateCampaign(form, catalog = {}) {
  const errors = []
  const name = (form.name || '').trim()
  if (!name) errors.push('Kampanya adı boş olamaz.')

  const start = form.startsAt ? new Date(form.startsAt) : null
  const end = form.endsAt ? new Date(form.endsAt) : null
  if (start && Number.isNaN(start.getTime())) errors.push('Başlangıç tarihi geçersiz.')
  if (end && Number.isNaN(end.getTime())) errors.push('Bitiş tarihi geçersiz.')
  if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start > end) {
    errors.push('Başlangıç tarihi bitiş tarihinden sonra olamaz.')
  }

  const totalLimit = optionalLimit(form.totalUsageLimit)
  const perLimit = optionalLimit(form.perCustomerUsageLimit)
  if (form.totalUsageLimit !== '' && (totalLimit === null || totalLimit <= 0)) {
    errors.push('Toplam kullanım limiti pozitif bir sayı olmalıdır.')
  }
  if (form.perCustomerUsageLimit !== '' && (perLimit === null || perLimit <= 0)) {
    errors.push('Müşteri başına kullanım limiti pozitif bir sayı olmalıdır.')
  }

  const tiers = form.tiers || []
  if (tiers.length === 0) errors.push('En az bir kademe tanımlayın.')

  const bases = []
  tiers.forEach((tier, ti) => {
    const label = (tier.name || '').trim() || `Kademe ${ti + 1}`
    if (!(tier.name || '').trim()) errors.push(`${label}: kademe adı boş olamaz.`)
    const base = Number(tier.basePrice)
    if (!Number.isFinite(base)) errors.push(`${label}: taban fiyat sayı olmalıdır.`)
    else if (base < 0) errors.push(`${label}: taban fiyat negatif olamaz.`)
    else bases.push(roundMoney(base))

    const rewards = tier.rewards || []
    if (rewards.length === 0) errors.push(`${label}: en az bir ödül alternatifi tanımlayın.`)
    rewards.forEach((reward, ri) => {
      const rlabel = `${label} / ödül ${ri + 1}`
      const mode = rewardModeOf(reward)
      if (mode !== REWARD_MODE_GIFT && mode !== REWARD_MODE_PRODUCT_DISCOUNT && mode !== REWARD_MODE_QUOTE_DISCOUNT) {
        errors.push(`${rlabel}: hediye ürünü, üründe indirim veya toplam tutardan indirim seçin.`)
        return
      }
      const needsProduct = mode === REWARD_MODE_GIFT || mode === REWARD_MODE_PRODUCT_DISCOUNT
      if (needsProduct && (!reward.productKind || !reward.productId)) {
        errors.push(mode === REWARD_MODE_GIFT
          ? `${rlabel}: hediye ürünü seçilmeden ödül kaydedilemez.`
          : `${rlabel}: indirimli hediye ürünü seçilmeden ödül kaydedilemez.`)
        return
      }
      if (reward.productKind && TECHNICAL_PRODUCT_KINDS.includes(reward.productKind)) {
        errors.push(`${rlabel}: ödül Kampanya Ürünleri kataloğundan seçilmelidir.`)
        return
      }
      if (needsProduct && reward.productKind !== REWARD_PRODUCT_KIND) {
        errors.push(`${rlabel}: geçersiz ürün türü.`)
        return
      }
      const product = findProduct(catalog, reward.productKind, reward.productId)
      if (needsProduct && !product) {
        errors.push(`${rlabel}: seçilen ürün katalogda bulunamadı.`)
        return
      }
      if (mode === REWARD_MODE_PRODUCT_DISCOUNT || mode === REWARD_MODE_QUOTE_DISCOUNT) {
        const raw = Number(reward.discountValue)
        if (!Number.isFinite(raw) || raw < 0) {
          errors.push(`${rlabel}: indirim değeri geçersiz.`)
          return
        }
        if (reward.discountType === DISCOUNT_PERCENT) {
          if (raw > 100) errors.push(`${rlabel}: yüzdesel indirim 100'ü aşamaz.`)
        } else if (reward.discountType === DISCOUNT_FIXED) {
          if (product && raw > product.price) {
            errors.push(`${rlabel}: indirim tutarı ürün fiyatını (${money(product.price, form.currency)}) aşamaz.`)
          }
        } else {
          errors.push(`${rlabel}: indirim türü Percentage veya FixedAmount olmalıdır.`)
        }
      }
    })
  })

  const seen = new Set()
  for (const base of bases) {
    if (seen.has(base)) {
      errors.push('Aynı kampanya içinde tekrarlanan taban fiyat (eşik) olamaz.')
      break
    }
    seen.add(base)
  }

  return errors
}

export function blankCampaignProduct() {
  return {
    name: '',
    description: '',
    category: '',
    model: '',
    imageUrl: '',
    listPrice: '',
    isActive: true,
  }
}

export function campaignProductFromApi(item) {
  return {
    id: item.id,
    name: item.name || '',
    description: item.description || '',
    category: item.category || '',
    model: item.model || '',
    imageUrl: item.imageUrl || item.imageURL || '',
    listPrice: item.listPrice ?? '',
    isActive: item.isActive !== false,
    isArchived: !!item.isArchived,
  }
}

export function toCampaignProductPayload(form) {
  return {
    name: (form.name || '').trim(),
    description: (form.description || '').trim() || null,
    category: (form.category || '').trim() || null,
    model: (form.model || '').trim() || null,
    imageUrl: (form.imageUrl || '').trim() || null,
    listPrice: roundMoney(form.listPrice),
    isActive: form.isActive !== false,
  }
}

export function validateCampaignProduct(form) {
  const errors = []
  if (!(form.name || '').trim()) errors.push('Ürün adı boş olamaz.')
  const price = Number(form.listPrice)
  if (form.listPrice === '' || !Number.isFinite(price)) errors.push('Liste fiyatı sayı olmalıdır.')
  else if (price < 0) errors.push('Liste fiyatı negatif olamaz.')
  return errors
}
