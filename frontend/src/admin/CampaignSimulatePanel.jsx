import { useEffect, useMemo, useState } from 'react'
import { API_URL, apiFetch } from '../apiClient.js'
import { money } from './campaignForm.js'
import {
  DEFAULT_COLS,
  DEFAULT_ROWS,
  HARDWARE_LABELS,
  clampGrid,
  pickDefaultCabin,
  rewardSummary,
  simulatePayload,
  simulateReadyError,
  statusLabel,
  suggestedItem,
  totalPanels,
} from './campaignSimulate.js'

const inputCls =
  'w-full max-w-full border border-neutral-300 dark:border-[#39414f] dark:bg-[#121821] dark:text-neutral-100 rounded-lg px-2.5 py-2 min-h-[44px] text-sm text-neutral-800 focus:outline-none focus:border-brand'

function readError(payload, fallback) {
  if (!payload) return fallback
  return payload.message || payload.title || payload.detail || fallback
}

function statusTone(item) {
  if (item.qualified && item.isLive && !item.usageLimitReached && !item.needsRewardSelection) {
    return 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/30'
  }
  if (item.qualified && item.isLive) {
    return 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30'
  }
  if (item.isLive) {
    return 'border-sky-200 bg-sky-50/80 dark:border-sky-800 dark:bg-sky-950/20'
  }
  return 'border-neutral-200 bg-neutral-50 dark:border-[#39414f] dark:bg-[#1b2029]'
}

export default function CampaignSimulatePanel({ catalog = {}, oturumDustu }) {
  const cabins = catalog.cabin || []
  const miniPcs = (catalog.mini_pc || []).filter((p) => p.isActive !== false)
  const defaultCabin = useMemo(() => pickDefaultCabin(cabins), [cabins])
  const [cabinId, setCabinId] = useState(defaultCabin?.id || '')
  const [cols, setCols] = useState(DEFAULT_COLS)
  const [rows, setRows] = useState(DEFAULT_ROWS)
  const [hasMiniPc, setHasMiniPc] = useState(false)
  const [miniPcId, setMiniPcId] = useState(miniPcs[0]?.id || '')
  const [rewardOptionId, setRewardOptionId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!cabinId && defaultCabin?.id) setCabinId(defaultCabin.id)
  }, [cabinId, defaultCabin])

  const firstMiniPcId = miniPcs[0]?.id
  useEffect(() => {
    if (!miniPcId && firstMiniPcId) setMiniPcId(firstMiniPcId)
  }, [miniPcId, firstMiniPcId])

  const selectedCabinId = cabinId || defaultCabin?.id || ''
  const panels = totalPanels(cols, rows)
  const suggested = suggestedItem(result)
  const rewardChoices = (result?.campaigns || []).flatMap((c) =>
    c.needsRewardSelection ? c.rewardChoices || [] : [],
  )

  const run = async (rewardId = rewardOptionId) => {
    const ready = simulateReadyError({
      cabinId: selectedCabinId,
      hasMiniPc,
      miniPcId,
    })
    if (ready) {
      setError(ready)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await apiFetch(`${API_URL}/api/campaigns/simulate`, {
        method: 'POST',
        auth: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          simulatePayload({
            cabinId: selectedCabinId,
            cols,
            rows,
            hasMiniPc,
            miniPcId,
            rewardOptionId: rewardId,
          }),
        ),
      })
      if (res.status === 401) {
        oturumDustu()
        return
      }
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(readError(body, 'Simülasyon çalıştırılamadı.'))
      setResult(body)
      if (!body.campaigns?.some((c) => c.needsRewardSelection)) setRewardOptionId(null)
    } catch (e) {
      setResult(null)
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mb-5 rounded-xl border border-brand/25 bg-white dark:bg-[#161a21] overflow-hidden">
      <div className="px-5 py-4 border-b border-neutral-100 dark:border-[#242b36]">
        <h2 className="text-sm font-semibold m-0">Kampanya Simülasyonu</h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 m-0 mt-1">
          LED kabin/modül ve isteğe bağlı Mini PC mevcut ürün kataloğundan seçilir. PSU, alıcı kart, patch ve işlemci
          modele göre otomatik eşleşir. Gerçek teklif, müşteri, PDF veya kullanım kotası yazılmaz.
        </p>
      </div>

      <div className="px-5 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="block sm:col-span-2">
          <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">LED panel modeli</span>
          <select
            className={inputCls}
            value={selectedCabinId}
            onChange={(e) => setCabinId(Number(e.target.value) || '')}
          >
            {!cabins.length && <option value="">Katalog boş</option>}
            {cabins.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.featured ? ' · öne çıkan' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Yatay panel</span>
          <input
            type="number"
            min={1}
            max={50}
            className={inputCls}
            value={cols}
            onChange={(e) => setCols(clampGrid(e.target.value))}
          />
        </label>
        <label className="block">
          <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Dikey panel</span>
          <input
            type="number"
            min={1}
            max={50}
            className={inputCls}
            value={rows}
            onChange={(e) => setRows(clampGrid(e.target.value))}
          />
        </label>
        <div className="sm:col-span-2 flex items-center gap-3 min-h-[44px]">
          <span className="text-sm text-neutral-700 dark:text-neutral-200">
            Toplam panel: <strong className="tabular-nums">{panels}</strong>
          </span>
        </div>
        <label className="flex items-center gap-2 min-h-[44px] text-sm">
          <input
            type="checkbox"
            className="accent-brand"
            checked={hasMiniPc}
            onChange={(e) => setHasMiniPc(e.target.checked)}
          />
          Mini PC dahil et
        </label>
        {hasMiniPc && (
          <label className="block sm:col-span-2">
            <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Mini PC modeli</span>
            <select
              className={inputCls}
              value={miniPcId}
              onChange={(e) => setMiniPcId(Number(e.target.value) || '')}
            >
              <option value="">Seçin</option>
              {miniPcs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.price ? ` · ${money(p.price)}` : ''}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="px-5 pb-4 flex flex-col sm:flex-row gap-2 sm:items-center">
        <button
          type="button"
          disabled={busy || !selectedCabinId}
          onClick={() => run()}
          className="rounded-full bg-brand text-white text-sm font-semibold px-5 py-2 min-h-[44px] hover:bg-brand-dark disabled:opacity-50"
        >
          {busy ? 'Hesaplanıyor…' : result ? 'Yeniden hesapla' : 'Konfigürasyonu oluştur'}
        </button>
        {error && <p className="m-0 text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>

      {result && (
        <div className="px-5 pb-5 space-y-4">
          {result.hasUnmetHardwareRequirements && (
            <p className="m-0 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              Teknik olarak tamamlanamadı: {result.unmetHardwareDetails || 'eksik donanım'}. Varsayılan ürün
              uydurulmadı.
            </p>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {[
              ['Panel', result.panelCount],
              ['KDV hariç', money(result.exVatTotal, result.currency)],
              ['KDV', money(result.vatAmount, result.currency)],
              ['Genel toplam', money(result.grandTotal, result.currency)],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-lg border border-neutral-200 dark:border-[#2c333f] px-3 py-2.5"
              >
                <div className="text-[11px] uppercase tracking-wide text-neutral-400">{label}</div>
                <div className="text-sm font-semibold tabular-nums mt-0.5">{value}</div>
              </div>
            ))}
          </div>
          <p className="m-0 text-[11px] text-neutral-500 dark:text-neutral-400">{result.vatNote}</p>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-neutral-500 dark:text-neutral-400">
                <tr>
                  {['Bileşen', 'Ürün', 'Adet', 'Birim', 'Toplam'].map((h) => (
                    <th key={h} className="text-left font-medium py-1.5 pr-3 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(result.hardwareBreakdown || []).map((line) => (
                  <tr key={line.key} className="border-t border-neutral-100 dark:border-[#242b36]">
                    <td className="py-1.5 pr-3 whitespace-nowrap">
                      {HARDWARE_LABELS[line.key] || line.key}
                    </td>
                    <td className="py-1.5 pr-3">{line.name || '—'}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{line.quantity}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{money(line.unitPrice, result.currency)}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{money(line.lineTotal, result.currency)}</td>
                  </tr>
                ))}
                <tr className="border-t border-neutral-100 dark:border-[#242b36]">
                  <td className="py-1.5 pr-3">İşçilik</td>
                  <td className="py-1.5 pr-3 text-neutral-500">
                    {result.screenAreaM2} m² × {money(result.laborCostMultiplier, result.currency)} / m²
                  </td>
                  <td className="py-1.5 pr-3">1</td>
                  <td className="py-1.5 pr-3 tabular-nums">{money(result.laborCost, result.currency)}</td>
                  <td className="py-1.5 pr-3 tabular-nums font-semibold">
                    {money(result.laborCost, result.currency)}
                  </td>
                </tr>
                <tr className="border-t border-neutral-200 dark:border-[#39414f]">
                  <td className="py-1.5 pr-3 font-semibold" colSpan={4}>
                    Ara toplam (KDV hariç)
                  </td>
                  <td className="py-1.5 pr-3 tabular-nums font-semibold">
                    {money(result.exVatTotal, result.currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {rewardChoices.length > 1 && (
            <label className="block max-w-md">
              <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                Ödül alternatifi
              </span>
              <div className="flex gap-2">
                <select
                  className={inputCls}
                  value={rewardOptionId || ''}
                  onChange={(e) => setRewardOptionId(Number(e.target.value) || null)}
                >
                  <option value="">Seçin</option>
                  {rewardChoices.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.rewardType === 'Gift'
                        ? `${c.productName || 'Hediye'} · hediye · müşteri 0`
                        : Number(c.productId) > 0
                          ? `${c.productName || 'Ürün'} · üründe indirim`
                          : `${c.productName || 'Toplam tutardan indirim'}`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="rounded-full border border-brand text-brand text-sm font-semibold px-4 min-h-[44px]"
                  onClick={() => run(rewardOptionId)}
                >
                  Uygula
                </button>
              </div>
            </label>
          )}

          {suggested && (
            <p className="m-0 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-900 dark:border-green-800 dark:bg-green-950/40 dark:text-green-200">
              Uygun kampanya: <strong>{suggested.name}</strong>
              {suggested.tierName ? ` · ${suggested.tierName}` : ''}
              {rewardSummary(suggested) ? ` · ${rewardSummary(suggested)}` : ''}
              {suggested.amountToNextTier > 0
                ? ` · bir üst kademeye ${money(suggested.amountToNextTier, suggested.currency)}`
                : ''}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(result.campaigns || []).map((item) => (
              <article key={item.id} className={`rounded-xl border px-4 py-3 ${statusTone(item)}`}>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="m-0 text-sm font-bold">{item.name}</h3>
                  <span className="text-[11px] font-semibold uppercase tracking-wide">
                    {item.qualified ? 'Uygun' : statusLabel(item.status)}
                  </span>
                </div>
                {item.tierName && (
                  <p className="m-0 mt-1 text-xs">
                    Kademe: <strong>{item.tierName}</strong>
                    {item.tierBasePrice != null ? ` · ${money(item.tierBasePrice, item.currency)}` : ''}
                  </p>
                )}
                {rewardSummary(item) && <p className="m-0 mt-1 text-xs">{rewardSummary(item)}</p>}
                {item.qualified && item.productName && (
                  <div className="mt-2 flex items-center gap-3 rounded-lg border border-white/40 dark:border-white/10 bg-white/50 dark:bg-black/20 p-2">
                    {item.productImageUrl ? (
                      <img
                        src={item.productImageUrl}
                        alt=""
                        className="h-12 w-12 rounded-md object-cover bg-neutral-100 dark:bg-[#1b2029]"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-md bg-neutral-100 dark:bg-[#1b2029] text-[10px] text-neutral-400 flex items-center justify-center">
                        Görsel yok
                      </div>
                    )}
                    <div className="min-w-0 text-xs">
                      <div className="font-semibold truncate">{item.productName}</div>
                      <div className="text-neutral-600 dark:text-neutral-300">
                        Katalog: {money(item.listPrice, item.currency)}
                      </div>
                      <div className="text-neutral-600 dark:text-neutral-300">
                        Müşteri: {money(item.customerAmount, item.currency)}
                      </div>
                    </div>
                  </div>
                )}
                {item.upsellMessage && item.qualified && (
                  <p className="m-0 mt-1.5 text-xs leading-relaxed">{item.upsellMessage}</p>
                )}
                {item.reason && (
                  <p className="m-0 mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
                    {item.reason}
                  </p>
                )}
                {item.usageLimitReached && (
                  <p className="m-0 mt-1 text-[11px] text-amber-800 dark:text-amber-200">
                    Kullanım {item.usageCount}
                    {item.totalUsageLimit ? ` / ${item.totalUsageLimit}` : ''} — simülasyon kotayı düşürmez.
                  </p>
                )}
              </article>
            ))}
            {!result.campaigns?.length && (
              <p className="m-0 text-sm text-neutral-500">Tanımlı kampanya yok. Önce bir kampanya oluşturun.</p>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
