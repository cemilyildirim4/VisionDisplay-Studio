import { useCallback, useEffect, useState } from 'react'
import { API_URL, apiFetch } from '../apiClient.js'
import {
  blankCampaignProduct,
  campaignProductFromApi,
  money,
  toCampaignProductPayload,
  validateCampaignProduct,
} from './campaignForm.js'

const inputCls =
  'w-full max-w-full border border-neutral-300 dark:border-[#39414f] dark:bg-[#121821] dark:text-neutral-100 rounded-lg px-2.5 py-2 min-h-[44px] text-sm text-neutral-800 focus:outline-none focus:border-brand'

const CATEGORY_HINTS = ['Ekran', 'Hediye', 'Aksesuar']

function readError(payload, fallback) {
  if (!payload) return fallback
  return payload.message || payload.title || payload.detail || fallback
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

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-neutral-400 dark:text-neutral-500 mt-1">{hint}</span>}
    </label>
  )
}

export default function CampaignProductsPanel({ oturumDustu, askConfirm, onCatalogChanged }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState(null)
  const [filter, setFilter] = useState('active')
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch(`${API_URL}/api/campaign-products?includeArchived=true`, { auth: true })
      if (res.status === 401) {
        oturumDustu()
        return
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(readError(err, 'Kampanya ürünleri alınamadı.'))
      }
      const data = await res.json()
      setItems(Array.isArray(data) ? data : [])
      onCatalogChanged?.()
    } catch (e) {
      setMessage({ type: 'err', text: e.message })
    } finally {
      setLoading(false)
    }
  }, [onCatalogChanged, oturumDustu])

  useEffect(() => {
    load()
  }, [load])

  const visible = items.filter((p) => {
    if (filter === 'active') return !p.isArchived && p.isActive
    if (filter === 'inactive') return !p.isArchived && !p.isActive
    if (filter === 'archived') return p.isArchived
    return true
  })

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  const save = async () => {
    const errors = validateCampaignProduct(form)
    if (errors.length) {
      setMessage({ type: 'err', text: errors[0] })
      return
    }
    setSaving(true)
    setMessage(null)
    try {
      const url = form.id
        ? `${API_URL}/api/campaign-products/${form.id}`
        : `${API_URL}/api/campaign-products`
      const res = await apiFetch(url, {
        method: form.id ? 'PUT' : 'POST',
        auth: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toCampaignProductPayload(form)),
      })
      if (res.status === 401) {
        oturumDustu()
        return
      }
      const err = res.ok ? null : await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(readError(err, 'Kampanya ürünü kaydedilemedi.'))
      setForm(null)
      setMessage({ type: 'ok', text: form.id ? 'Kampanya ürünü güncellendi.' : 'Kampanya ürünü eklendi.' })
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
      next ? 'Ürünü aktifleştir' : 'Ürünü pasifleştir',
      `"${row.name}" ${next ? 'aktif' : 'pasif'} yapılacak.`,
      async () => {
        try {
          const res = await apiFetch(`${API_URL}/api/campaign-products/${row.id}/active`, {
            method: 'PUT',
            auth: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isActive: next }),
          })
          if (res.status === 401) {
            oturumDustu()
            return
          }
          const err = res.ok ? null : await res.json().catch(() => ({}))
          if (!res.ok) throw new Error(readError(err, 'Durum güncellenemedi.'))
          setMessage({ type: 'ok', text: next ? 'Ürün aktifleştirildi.' : 'Ürün pasifleştirildi.' })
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
      'Kampanya ürününü arşivle',
      `"${row.name}" arşivlenecek. Daha önce oluşturulmuş teklif snapshot'ları korunur.`,
      async () => {
        try {
          const res = await apiFetch(`${API_URL}/api/campaign-products/${row.id}/archive`, {
            method: 'POST',
            auth: true,
          })
          if (res.status === 401) {
            oturumDustu()
            return
          }
          const err = res.ok ? null : await res.json().catch(() => ({}))
          if (!res.ok) throw new Error(readError(err, 'Arşivlenemedi.'))
          setMessage({ type: 'ok', text: 'Kampanya ürünü arşivlendi.' })
          await load()
        } catch (e) {
          setMessage({ type: 'err', text: e.message })
        }
      },
      'Arşivle',
    )
  }

  const onImageFile = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setMessage({ type: 'err', text: 'Yalnızca görsel dosyaları yüklenir.' })
      return
    }
    if (file.size > 1_200_000) {
      setMessage({ type: 'err', text: 'Görsel çok büyük (en fazla 1,2 MB).' })
      return
    }
    const reader = new FileReader()
    reader.onload = () => setField('imageUrl', String(reader.result || ''))
    reader.onerror = () => setMessage({ type: 'err', text: 'Görsel okunamadı.' })
    reader.readAsDataURL(file)
  }

  return (
    <div>
      {!form && <Banner message={message} />}
      <div className="bg-white dark:bg-[#161a21] border border-neutral-200 dark:border-[#2c333f] rounded-xl overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-5 py-4 border-b border-neutral-100 dark:border-[#242b36]">
          <div>
            <h2 className="text-sm font-semibold m-0">Kampanya Ürünleri</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 m-0 mt-1">
              Hediye ve indirim SKU’ları. Mini PC, PSU, modül, alıcı kart, patch ve işlemci burada listelenmez.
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
              onClick={() => {
                setForm(blankCampaignProduct())
                setMessage(null)
              }}
              className="rounded-full bg-brand text-white text-sm font-semibold px-5 py-2 min-h-[44px] hover:bg-brand-dark w-full sm:w-auto"
            >
              + Yeni kampanya ürünü
            </button>
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 dark:bg-[#1b2029] text-neutral-500 dark:text-neutral-400 text-xs">
              <tr>
                {['Görsel', 'Ad', 'Kategori / model', 'Liste fiyatı', 'Durum', ''].map((h) => (
                  <th key={h} className="text-left font-medium px-4 py-2.5 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id} className="border-t border-neutral-100 dark:border-[#242b36] hover:bg-neutral-50 dark:hover:bg-[#1b2029] align-middle">
                  <td className="px-4 py-2.5">
                    {row.imageUrl ? (
                      <img src={row.imageUrl} alt="" className="h-12 w-12 rounded-md object-cover bg-neutral-100 dark:bg-[#1b2029]" />
                    ) : (
                      <div className="h-12 w-12 rounded-md bg-neutral-100 dark:bg-[#1b2029] text-[10px] text-neutral-400 flex items-center justify-center">
                        Yok
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium">{row.name}</div>
                    {row.description ? (
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2">{row.description}</div>
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5 text-neutral-600 dark:text-neutral-300 whitespace-nowrap">
                    {[row.category, row.model].filter(Boolean).join(' · ') || '—'}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums whitespace-nowrap">{money(row.listPrice)}</td>
                  <td className="px-4 py-2.5">
                    <span className="text-xs">
                      {row.isArchived ? 'Arşiv' : row.isActive ? 'Aktif' : 'Pasif'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-right">
                    {!row.isArchived && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setForm(campaignProductFromApi(row))
                            setMessage(null)
                          }}
                          className="text-brand dark:text-brand-light hover:underline inline-flex items-center min-h-[44px] px-2"
                        >
                          Düzenle
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(row)}
                          className="text-neutral-700 dark:text-neutral-300 hover:underline inline-flex items-center min-h-[44px] px-2"
                        >
                          {row.isActive ? 'Pasifleştir' : 'Aktifleştir'}
                        </button>
                        <button
                          type="button"
                          onClick={() => archive(row)}
                          className="text-red-600 hover:underline inline-flex items-center min-h-[44px] px-2"
                        >
                          Arşivle
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-neutral-400 dark:text-neutral-500">
                    {items.length === 0
                      ? 'Henüz kampanya ürünü yok. 50–70 inç ekran gibi hediye SKU’larını buradan ekleyin.'
                      : 'Bu süzgeçte ürün yok.'}
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-neutral-400 dark:text-neutral-500">Yükleniyor…</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {form && (
        <div
          className="fixed inset-0 z-[90] bg-[#001334]/45 flex items-start justify-center p-0 sm:p-4 overflow-y-auto"
          onClick={() => !saving && setForm(null)}
        >
          <div
            className="bg-white dark:bg-[#161a21] rounded-none sm:rounded-2xl w-full sm:max-w-xl sm:my-8 p-4 md:p-6 shadow-2xl border border-neutral-200 dark:border-[#2c333f]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-bold m-0">
                {form.id ? `Kampanya ürününü düzenle (#${form.id})` : 'Yeni kampanya ürünü'}
              </h3>
              <button type="button" onClick={() => !saving && setForm(null)} className="text-sm text-neutral-500 min-h-[44px] px-2">
                Kapat
              </button>
            </div>
            <div className="mt-4">
              <Banner message={message} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
              <Field label="Ürün adı">
                <input value={form.name} disabled={saving} onChange={(e) => setField('name', e.target.value)} className={inputCls} />
              </Field>
              <Field label="Kategori">
                <input
                  value={form.category}
                  disabled={saving}
                  list="campaign-product-categories"
                  onChange={(e) => setField('category', e.target.value)}
                  className={inputCls}
                  placeholder="Ekran"
                />
                <datalist id="campaign-product-categories">
                  {CATEGORY_HINTS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>
              <Field label="Model / varyant">
                <input value={form.model} disabled={saving} onChange={(e) => setField('model', e.target.value)} className={inputCls} placeholder="55 inç" />
              </Field>
              <Field label="Liste fiyatı (USD)">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.listPrice}
                  disabled={saving}
                  onChange={(e) => setField('listPrice', e.target.value)}
                  className={inputCls}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Açıklama">
                  <textarea
                    value={form.description}
                    disabled={saving}
                    onChange={(e) => setField('description', e.target.value)}
                    className={`${inputCls} min-h-[88px]`}
                    rows={3}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Görsel adresi" hint="URL veya dosya yükle. Teknik katalog görselleri kullanılmaz.">
                  <input
                    value={form.imageUrl?.startsWith('data:') ? '' : form.imageUrl}
                    disabled={saving}
                    onChange={(e) => setField('imageUrl', e.target.value)}
                    className={inputCls}
                    placeholder="https://… veya dosya seçin"
                  />
                </Field>
                <input
                  type="file"
                  accept="image/*"
                  disabled={saving}
                  className="mt-2 text-sm"
                  onChange={(e) => {
                    onImageFile(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
                {form.imageUrl ? (
                  <img src={form.imageUrl} alt="" className="mt-2 h-24 w-24 rounded-md object-cover bg-neutral-100 dark:bg-[#1b2029]" />
                ) : null}
              </div>
              <label className="flex items-center gap-2 min-h-[44px]">
                <input
                  type="checkbox"
                  checked={form.isActive !== false}
                  disabled={saving}
                  onChange={(e) => setField('isActive', e.target.checked)}
                />
                <span className="text-sm">Aktif (kampanyada seçilebilir)</span>
              </label>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setForm(null)}
                disabled={saving}
                className="rounded-full border border-neutral-300 dark:border-[#39414f] px-4 py-2 min-h-[44px] text-sm font-semibold hover:bg-neutral-50 dark:hover:bg-[#1b2029] w-full sm:w-auto"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="rounded-full bg-brand text-white px-4 py-2 min-h-[44px] text-sm font-semibold hover:bg-brand-dark disabled:bg-neutral-300 w-full sm:w-auto"
              >
                {saving ? 'Kaydediliyor…' : form.id ? 'Güncelle' : 'Kaydet'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
