import { useCallback, useEffect, useState } from 'react'
import { API_URL, apiFetch } from '../apiClient.js'
import {
  REWARD_PRODUCT_KIND,
  REWARD_CATALOG_KIND,
  SIM_CATALOG_KINDS,
  REWARD_DISCOUNT,
  REWARD_GIFT,
  DISCOUNT_PERCENT,
  DISCOUNT_FIXED,
  blankCampaign,
  blankReward,
  blankTier,
  campaignFromApi,
  campaignGiveawaySummary,
  campaignStatus,
  findProduct,
  money,
  normalizeProduct,
  toApiPayload,
  validateCampaign,
} from './campaignForm.js'
import CampaignSimulatePanel from './CampaignSimulatePanel.jsx'
import CampaignProductsPanel from './CampaignProductsPanel.jsx'

const SUBNAV = [
  { key: 'list', label: 'Kampanya Listesi' },
  { key: 'create', label: 'Kampanya Oluştur' },
  { key: 'products', label: 'Kampanya Ürünleri' },
  { key: 'simulate', label: 'Kampanya Simülasyonu' },
]

const inputCls =
  'w-full max-w-full border border-neutral-300 dark:border-[#39414f] dark:bg-[#121821] dark:text-neutral-100 rounded-lg px-2.5 py-2 min-h-[44px] text-sm text-neutral-800 focus:outline-none focus:border-brand'

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-neutral-400 dark:text-neutral-500 mt-1">{hint}</span>}
    </label>
  )
}

function Banner({ message }) {
  if (!message) return null
  const ok = message.type === 'ok'
  return (
    <div
      className={`mb-4 rounded-lg border px-4 py-3 text-sm ${
        ok
          ? 'border-green-200 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950/40 dark:text-green-200'
          : 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200'
      }`}
    >
      {message.text}
    </div>
  )
}

function StatusPill({ campaign }) {
  const status = campaignStatus(campaign)
  const cls =
    status.key === 'active'
      ? 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-300 dark:border-green-800'
      : status.key === 'archived'
        ? 'bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-[#222833] dark:text-neutral-300 dark:border-[#39414f]'
        : status.key === 'inactive'
          ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800'
          : 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-200 dark:border-sky-800'
  return <span className={`rounded-full px-2 py-0.5 text-xs border whitespace-nowrap ${cls}`}>{status.label}</span>
}

function formatRange(campaign) {
  const start = campaign.startsAt ? new Date(campaign.startsAt) : null
  const end = campaign.endsAt ? new Date(campaign.endsAt) : null
  const fmt = (d) =>
    d && !Number.isNaN(d.getTime())
      ? d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' })
      : null
  const a = fmt(start)
  const b = fmt(end)
  if (!a && !b) return 'Süresiz'
  if (a && b) return `${a} – ${b}`
  if (a) return `${a} →`
  return `→ ${b}`
}

function ProductPreview({ product, currency, compact = false }) {
  if (!product) {
    return <p className="text-xs text-neutral-400 dark:text-neutral-500 m-0">Ürün seçildiğinde görsel, ad ve liste fiyatı görünür.</p>
  }
  return (
    <div className={`flex items-center gap-3 ${compact ? '' : 'mt-2'} rounded-lg border border-neutral-200 dark:border-[#2c333f] p-2`}>
      {product.imageUrl ? (
        <img src={product.imageUrl} alt="" className="h-14 w-14 rounded-md object-cover bg-neutral-100 dark:bg-[#1b2029]" />
      ) : (
        <div className="h-14 w-14 rounded-md bg-neutral-100 dark:bg-[#1b2029] text-neutral-400 text-xs font-semibold flex items-center justify-center">
          Görsel yok
        </div>
      )}
      <div className="min-w-0">
        <div className="text-sm font-semibold truncate">{product.name}</div>
        {product.model ? <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">{product.model}</div> : null}
        <div className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5">Liste fiyatı: {money(product.price, currency)}</div>
      </div>
    </div>
  )
}

function readError(payload, fallback) {
  if (!payload) return fallback
  if (payload.message) return payload.message
  const fieldErrors = payload.errors && typeof payload.errors === 'object'
    ? Object.values(payload.errors).flat().filter(Boolean)
    : []
  if (fieldErrors.length) return fieldErrors[0]
  return payload.title || payload.detail || fallback
}

export default function CampaignsSection({ oturumDustu, askConfirm }) {
  const [items, setItems] = useState([])
  const [catalog, setCatalog] = useState({})
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState(null)
  const [filter, setFilter] = useState('all')
  const [form, setForm] = useState(null)
  const [readOnly, setReadOnly] = useState(false)
  const [saving, setSaving] = useState(false)
  const [view, setView] = useState('list')

  const loadCatalog = useCallback(async () => {
    const kinds = [...SIM_CATALOG_KINDS, REWARD_CATALOG_KIND]
    const entries = await Promise.all(
      kinds.map(async (meta) => {
        const res = await apiFetch(`${API_URL}${meta.endpoint}`, { auth: true })
        if (res.status === 401) {
          oturumDustu()
          return [meta.kind, []]
        }
        if (!res.ok) throw new Error(`${meta.label} kataloğu alınamadı.`)
        const data = await res.json()
        const list = Array.isArray(data) ? data : data.items || []
        return [meta.kind, list.map((item) => normalizeProduct(meta.kind, item)).filter(Boolean)]
      }),
    )
    return Object.fromEntries(entries)
  }, [oturumDustu])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [listRes, catalogResult] = await Promise.allSettled([
        apiFetch(`${API_URL}/api/campaigns?includeArchived=true`, { auth: true }),
        loadCatalog(),
      ])
      if (catalogResult.status === 'fulfilled') setCatalog(catalogResult.value)
      if (listRes.status === 'rejected') throw listRes.reason
      const res = listRes.value
      if (res.status === 401) {
        oturumDustu()
        return
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(readError(err, 'Kampanyalar alınamadı.'))
      }
      const data = await res.json()
      setItems(Array.isArray(data) ? data : [])
    } catch (e) {
      setMessage({ type: 'err', text: e.message })
    } finally {
      setLoading(false)
    }
  }, [loadCatalog, oturumDustu])

  useEffect(() => {
    load()
  }, [load])

  const visible = items.filter((c) => {
    if (filter === 'active') return !c.isArchived && c.isActive
    if (filter === 'inactive') return !c.isArchived && !c.isActive
    if (filter === 'archived') return c.isArchived
    return true
  })

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }))
  const setTier = (index, patch) =>
    setForm((f) => ({
      ...f,
      tiers: f.tiers.map((tier, i) => (i === index ? { ...tier, ...patch } : tier)),
    }))
  const setReward = (ti, ri, patch) =>
    setForm((f) => ({
      ...f,
      tiers: f.tiers.map((tier, i) =>
        i === ti
          ? { ...tier, rewards: tier.rewards.map((reward, j) => (j === ri ? { ...reward, ...patch } : reward)) }
          : tier,
      ),
    }))

  const openNew = () => {
    setReadOnly(false)
    setForm(blankCampaign())
    setView('create')
    setMessage(null)
  }

  const openEdit = async (row, viewOnly) => {
    setMessage(null)
    try {
      const res = await apiFetch(`${API_URL}/api/campaigns/${row.id}`, { auth: true })
      if (res.status === 401) {
        oturumDustu()
        return
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(readError(err, 'Kampanya detayı alınamadı.'))
      }
      const data = await res.json()
      setReadOnly(viewOnly || !!data.isArchived)
      setForm(campaignFromApi(data))
      setView('create')
    } catch (e) {
      setMessage({ type: 'err', text: e.message })
    }
  }

  const save = async () => {
    const errors = validateCampaign(form, catalog)
    if (errors.length) {
      setMessage({ type: 'err', text: errors[0] })
      return
    }
    setSaving(true)
    setMessage(null)
    try {
      const url = form.id ? `${API_URL}/api/campaigns/${form.id}` : `${API_URL}/api/campaigns`
      const res = await apiFetch(url, {
        method: form.id ? 'PUT' : 'POST',
        auth: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toApiPayload(form)),
      })
      if (res.status === 401) {
        oturumDustu()
        return
      }
      const err = res.ok ? null : await res.json().catch(() => ({}))
      if (res.status === 409) throw new Error(readError(err, 'Kampanya başka bir işlem tarafından güncellendi.'))
      if (!res.ok) throw new Error(readError(err, 'Kampanya kaydedilemedi.'))
      setForm(null)
      setView('list')
      setMessage({ type: 'ok', text: form.id ? 'Kampanya güncellendi.' : 'Kampanya oluşturuldu.' })
      await load()
    } catch (e) {
      setMessage({ type: 'err', text: e.message })
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = (row) => {
    const next = !row.isActive
    askConfirm(
      next ? 'Kampanyayı aktifleştir' : 'Kampanyayı pasifleştir',
      `"${row.name}" ${next ? 'aktif' : 'pasif'} yapılacak.`,
      async () => {
        try {
          const res = await apiFetch(`${API_URL}/api/campaigns/${row.id}/active`, {
            method: 'PUT',
            auth: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ version: row.version, isActive: next }),
          })
          if (res.status === 401) {
            oturumDustu()
            return
          }
          const err = res.ok ? null : await res.json().catch(() => ({}))
          if (!res.ok) throw new Error(readError(err, 'Durum güncellenemedi.'))
          setMessage({ type: 'ok', text: next ? 'Kampanya aktifleştirildi.' : 'Kampanya pasifleştirildi.' })
          await load()
        } catch (e) {
          setMessage({ type: 'err', text: e.message })
        }
      },
      next ? 'Aktifleştir' : 'Pasifleştir',
    )
  }

  const archive = (row) => {
    askConfirm(
      'Kampanyayı arşivle',
      `"${row.name}" arşivlenecek. Geçmiş teklif snapshot'ları korunur; kampanya silinmez.`,
      async () => {
        try {
          const res = await apiFetch(`${API_URL}/api/campaigns/${row.id}/archive`, {
            method: 'POST',
            auth: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ version: row.version }),
          })
          if (res.status === 401) {
            oturumDustu()
            return
          }
          const err = res.ok ? null : await res.json().catch(() => ({}))
          if (!res.ok) throw new Error(readError(err, 'Arşivlenemedi.'))
          setMessage({ type: 'ok', text: 'Kampanya arşivlendi.' })
          await load()
        } catch (e) {
          setMessage({ type: 'err', text: e.message })
        }
      },
      'Arşivle',
    )
  }

  const giveaway = form ? campaignGiveawaySummary(form, catalog) : []
  const disabled = readOnly || saving
  const campaignProducts = (catalog[REWARD_PRODUCT_KIND] || []).filter((p) => !p.isArchived)

  const go = (key) => {
    if (key === 'create') {
      openNew()
      return
    }
    if (key !== 'create') setForm(null)
    setView(key)
    setMessage(null)
  }

  return (
    <div>
      <div className="flex flex-wrap gap-1 mb-4">
        {SUBNAV.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => go(item.key)}
            className={`rounded-full px-3 py-2 min-h-[44px] text-[12px] font-semibold border ${
              view === item.key
                ? 'btn-selected border'
                : 'border-neutral-300 dark:border-[#39414f] text-neutral-600 dark:text-neutral-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {!form && view !== 'products' && <Banner message={message} />}
      {view === 'simulate' && <CampaignSimulatePanel catalog={catalog} oturumDustu={oturumDustu} />}
      {view === 'products' && (
        <CampaignProductsPanel
          oturumDustu={oturumDustu}
          askConfirm={askConfirm}
          onCatalogChanged={load}
        />
      )}
      {view === 'list' && (

      <div className="bg-white dark:bg-[#161a21] border border-neutral-200 dark:border-[#2c333f] rounded-xl overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-5 py-4 border-b border-neutral-100 dark:border-[#242b36]">
          <div>
            <h2 className="text-sm font-semibold m-0">Kampanyalar</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 m-0 mt-1">
              {loading ? 'Yükleniyor…' : `${visible.length} kampanya`} — kademeli hediye / indirim
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex flex-wrap gap-1">
              {[
                { key: 'all', label: 'Tümü' },
                { key: 'active', label: 'Aktif' },
                { key: 'inactive', label: 'Pasif' },
                { key: 'archived', label: 'Arşiv' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`rounded-full px-3 py-2 min-h-[44px] text-[12px] font-semibold border ${
                    filter === f.key
                      ? 'btn-selected border'
                      : 'border-neutral-300 dark:border-[#39414f] text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={openNew}
              className="rounded-full bg-brand text-white text-sm font-semibold px-5 py-2 min-h-[44px] hover:bg-brand-dark w-full sm:w-auto"
            >
              + Yeni kampanya
            </button>
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 dark:bg-[#1b2029] text-neutral-500 dark:text-neutral-400 text-xs">
              <tr>
                {['Ad', 'Açıklama', 'Tarih', 'Kademe', 'Durum', 'Kullanım', ''].map((h) => (
                  <th key={h} className="text-left font-medium px-4 py-2.5 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id} className="border-t border-neutral-100 dark:border-[#242b36] hover:bg-neutral-50 dark:hover:bg-[#1b2029] align-top">
                  <td className="px-4 py-2.5 font-medium">{row.name}</td>
                  <td className="px-4 py-2.5 text-neutral-500 dark:text-neutral-400 max-w-[240px]">
                    <span className="line-clamp-2">{row.description || '—'}</span>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{formatRange(row)}</td>
                  <td className="px-4 py-2.5">{(row.tiers || []).length}</td>
                  <td className="px-4 py-2.5"><StatusPill campaign={row} /></td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {row.usageCount ?? 0}
                    {row.totalUsageLimit ? ` / ${row.totalUsageLimit}` : ''}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-right">
                    <button type="button" onClick={() => openEdit(row, true)} className="text-brand dark:text-brand-light hover:underline inline-flex items-center min-h-[44px] px-2">
                      Görüntüle
                    </button>
                    {!row.isArchived && (
                      <>
                        <button type="button" onClick={() => openEdit(row, false)} className="text-brand dark:text-brand-light hover:underline inline-flex items-center min-h-[44px] px-2">
                          Düzenle
                        </button>
                        <button type="button" onClick={() => toggleActive(row)} className="text-neutral-700 dark:text-neutral-300 hover:underline inline-flex items-center min-h-[44px] px-2">
                          {row.isActive ? 'Pasifleştir' : 'Aktifleştir'}
                        </button>
                        <button type="button" onClick={() => archive(row)} className="text-red-600 hover:underline inline-flex items-center min-h-[44px] px-2">
                          Arşivle
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && visible.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-neutral-400 dark:text-neutral-500">
                    {items.length === 0
                      ? 'Henüz kampanya yok. “Yeni kampanya” ile kademeli hediye veya indirim tanımlayın.'
                      : 'Bu süzgeçte kampanya yok.'}
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-neutral-400 dark:text-neutral-500">Yükleniyor…</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {form && view === 'create' && (
        <div
          className="fixed inset-0 z-[90] bg-[#001334]/45 flex items-start justify-center p-0 sm:p-4 overflow-y-auto"
          onClick={() => {
            if (saving) return
            setForm(null)
            setView('list')
          }}
        >
          <div
            className="bg-white dark:bg-[#161a21] rounded-none sm:rounded-2xl w-full sm:max-w-3xl sm:my-8 p-4 md:p-6 shadow-2xl border border-neutral-200 dark:border-[#2c333f]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold m-0 text-neutral-900 dark:text-neutral-100">
                  {readOnly ? 'Kampanya' : form.id ? `Kampanyayı düzenle (#${form.id})` : 'Yeni kampanya'}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 m-0 mt-1">
                  {readOnly ? 'Salt okunur görünüm.' : 'Kademeler birleştirilmez; teklifte en yüksek uygun kademenin tek ödülü uygulanır.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (saving) return
                  setForm(null)
                  setView('list')
                }}
                className="text-sm text-neutral-500 min-h-[44px] px-2"
              >
                Kapat
              </button>
            </div>

            <div className="mt-4">
              <Banner message={message} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <Field label="Kampanya adı">
                <input value={form.name} disabled={disabled} onChange={(e) => setField('name', e.target.value)} className={inputCls} />
              </Field>
              <Field label="Para birimi">
                <select value={form.currency} disabled={disabled} onChange={(e) => setField('currency', e.target.value)} className={inputCls}>
                  <option value="USD">USD</option>
                  <option value="TRY">TRY</option>
                </select>
              </Field>
              <Field label="Açıklama">
                <textarea
                  value={form.description}
                  disabled={disabled}
                  onChange={(e) => setField('description', e.target.value)}
                  className={`${inputCls} min-h-[88px]`}
                  rows={3}
                />
              </Field>
              <div className="grid grid-cols-1 gap-4">
                <Field label="Başlangıç">
                  <input type="datetime-local" value={form.startsAt} disabled={disabled} onChange={(e) => setField('startsAt', e.target.value)} className={inputCls} />
                </Field>
                <Field label="Bitiş">
                  <input type="datetime-local" value={form.endsAt} disabled={disabled} onChange={(e) => setField('endsAt', e.target.value)} className={inputCls} />
                </Field>
              </div>
              <Field label="Toplam kullanım limiti" hint="Boş = limitsiz">
                <input type="number" min="1" value={form.totalUsageLimit} disabled={disabled} onChange={(e) => setField('totalUsageLimit', e.target.value)} className={inputCls} />
              </Field>
              <Field label="Müşteri başına limit" hint="Boş = limitsiz">
                <input type="number" min="1" value={form.perCustomerUsageLimit} disabled={disabled} onChange={(e) => setField('perCustomerUsageLimit', e.target.value)} className={inputCls} />
              </Field>
              <div>
                <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Aktiflik</span>
                <label className="flex items-center gap-2 min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={form.isActive !== false}
                    disabled={disabled}
                    onChange={(e) => setField('isActive', e.target.checked)}
                  />
                  <span className="text-sm">Kampanya yayında olsun</span>
                </label>
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h4 className="text-sm font-semibold m-0">Kademeler</h4>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, tiers: [...f.tiers, blankTier(f.tiers.length)] }))}
                    className="text-sm text-brand dark:text-brand-light hover:underline min-h-[44px]"
                  >
                    + Kademe ekle
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-4">
                {form.tiers.map((tier, ti) => (
                  <div key={tier.key} className="rounded-xl border border-neutral-200 dark:border-[#2c333f] p-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Field label="Kademe adı">
                        <input value={tier.name} disabled={disabled} onChange={(e) => setTier(ti, { name: e.target.value })} className={inputCls} />
                      </Field>
                      <Field label={`Taban fiyat (${form.currency})`}>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={tier.basePrice}
                          disabled={disabled}
                          onChange={(e) => setTier(ti, { basePrice: e.target.value })}
                          className={inputCls}
                        />
                      </Field>
                      <div className="flex items-end">
                        {!readOnly && form.tiers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, tiers: f.tiers.filter((_, i) => i !== ti) }))}
                            className="text-sm text-red-600 hover:underline min-h-[44px]"
                          >
                            Kademeyi sil
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">Ödül alternatifleri</span>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => setTier(ti, { rewards: [...tier.rewards, blankReward()] })}
                            className="text-xs text-brand dark:text-brand-light hover:underline min-h-[44px]"
                          >
                            + Alternatif ekle
                          </button>
                        )}
                      </div>
                      <div className="flex flex-col gap-3">
                        {tier.rewards.map((reward, ri) => {
                          const product = findProduct(catalog, REWARD_PRODUCT_KIND, reward.productId)
                            || findProduct(catalog, reward.productKind, reward.productId)
                          const products = campaignProducts.filter(
                            (p) => p.isActive !== false || p.id === Number(reward.productId),
                          )
                          const legacyTechnical = reward.productKind && reward.productKind !== REWARD_PRODUCT_KIND
                          return (
                            <div key={reward.key} className="rounded-lg bg-neutral-50 dark:bg-[#1b2029] p-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <Field
                                  label="Ödül türü"
                                  hint="Önce hediye ürünü mü indirim mi istediğinizi seçin. İkisi aynı anda uygulanmaz."
                                >
                                  <select
                                    value={reward.rewardType}
                                    disabled={disabled}
                                    onChange={(e) => {
                                      const rewardType = e.target.value
                                      if (rewardType === REWARD_DISCOUNT) {
                                        setReward(ti, ri, {
                                          rewardType,
                                          productKind: REWARD_PRODUCT_KIND,
                                          productId: '',
                                          discountType: reward.discountType || DISCOUNT_PERCENT,
                                        })
                                        return
                                      }
                                      setReward(ti, ri, {
                                        rewardType: REWARD_GIFT,
                                        discountType: DISCOUNT_PERCENT,
                                        discountValue: '',
                                      })
                                    }}
                                    className={inputCls}
                                  >
                                    <option value={REWARD_GIFT}>Hediye ürünü (müşteri 0 {form.currency})</option>
                                    <option value={REWARD_DISCOUNT}>İndirim</option>
                                  </select>
                                </Field>
                                {reward.rewardType === REWARD_GIFT && (
                                  <Field
                                    label="Hediye ürünü"
                                    hint="Kampanya Ürünleri kataloğundan seçilir; teknik donanım burada yoktur."
                                  >
                                    <select
                                      value={reward.productKind === REWARD_PRODUCT_KIND ? reward.productId : ''}
                                      disabled={disabled}
                                      onChange={(e) => setReward(ti, ri, {
                                        productKind: REWARD_PRODUCT_KIND,
                                        productId: e.target.value,
                                      })}
                                      className={inputCls}
                                    >
                                      <option value="">
                                        {legacyTechnical ? 'Teknik katalog ürünü — hediye ürünü seçin' : 'Seçin'}
                                      </option>
                                      {products.map((p) => (
                                        <option key={p.id} value={p.id}>
                                          {p.name}
                                          {p.model ? ` (${p.model})` : ''} — {money(p.price, form.currency)}
                                        </option>
                                      ))}
                                    </select>
                                  </Field>
                                )}
                                {reward.rewardType === REWARD_DISCOUNT ? (
                                  <div className="grid grid-cols-2 gap-2 sm:col-span-2">
                                    <Field label="İndirim tipi">
                                      <select
                                        value={reward.discountType}
                                        disabled={disabled}
                                        onChange={(e) => setReward(ti, ri, { discountType: e.target.value })}
                                        className={inputCls}
                                      >
                                        <option value={DISCOUNT_PERCENT}>Yüzde</option>
                                        <option value={DISCOUNT_FIXED}>Sabit tutar</option>
                                      </select>
                                    </Field>
                                    <Field label={reward.discountType === DISCOUNT_FIXED ? `Tutar (${form.currency})` : 'Oran (%)'}>
                                      <input
                                        type="number"
                                        min="0"
                                        max={reward.discountType === DISCOUNT_PERCENT ? 100 : undefined}
                                        step="0.01"
                                        value={reward.discountValue}
                                        disabled={disabled}
                                        onChange={(e) => setReward(ti, ri, { discountValue: e.target.value })}
                                        className={inputCls}
                                      />
                                    </Field>
                                  </div>
                                ) : null}
                              </div>
                              {reward.rewardType === REWARD_GIFT && (
                                <ProductPreview product={product} currency={form.currency} />
                              )}
                              <label className="flex items-center gap-2 min-h-[44px] mt-2">
                                <input
                                  type="checkbox"
                                  checked={reward.isActive !== false}
                                  disabled={disabled}
                                  onChange={(e) => setReward(ti, ri, { isActive: e.target.checked })}
                                />
                                <span className="text-sm">Bu alternatif seçilebilir</span>
                              </label>
                              {!readOnly && tier.rewards.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => setTier(ti, { rewards: tier.rewards.filter((_, j) => j !== ri) })}
                                  className="text-xs text-red-600 hover:underline min-h-[44px] mt-1"
                                >
                                  Alternatifi sil
                                </button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-dashed border-neutral-300 dark:border-[#39414f] p-4">
              <h4 className="text-sm font-semibold m-0">Kampanya maliyeti (yönetici)</h4>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 m-0 mt-1">
                Katalogda alış maliyeti olmadığı için kâr marjı hesaplanmaz. Aşağıdaki tutar, liste fiyatı üzerinden müşteriye verilen tahmini değerdir; müşteri ekranına aktarılmaz.
              </p>
              <ul className="m-0 mt-3 pl-4 text-sm space-y-1">
                {giveaway.map((row, i) => (
                  <li key={i}>
                    {row.tierName}: {row.productName}
                    {row.giveaway == null ? ' — ürün seçin' : ` — verilen değer ${money(row.giveaway, form.currency)}`}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => {
                  setForm(null)
                  setView('list')
                }}
                disabled={saving}
                className="rounded-full border border-neutral-300 dark:border-[#39414f] px-4 py-2 min-h-[44px] text-sm font-semibold hover:bg-neutral-50 dark:hover:bg-[#1b2029] w-full sm:w-auto"
              >
                {readOnly ? 'Kapat' : 'Vazgeç'}
              </button>
              {!readOnly && (
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="rounded-full bg-brand text-white px-4 py-2 min-h-[44px] text-sm font-semibold hover:bg-brand-dark disabled:bg-neutral-300 w-full sm:w-auto"
                >
                  {saving ? 'Kaydediliyor…' : form.id ? 'Güncelle' : 'Kaydet'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
