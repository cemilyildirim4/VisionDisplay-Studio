import { useEffect, useMemo, useState } from 'react'
import { API_URL, apiFetch } from '../apiClient.js'
import { money, normalizeProduct } from './campaignForm.js'
import { HARDWARE_LABELS, pickDefaultCabin } from './campaignSimulate.js'
import LedHesapGorseli from './LedHesapGorseli.jsx'
import {
  actualScreenM,
  actualScreenMm,
  btuText,
  calculationsReadyError,
  capToWall,
  fmtNum,
  fmtWh,
  gridFromScreen,
  powerPair,
  screenFitsWall,
  wallScreenDiffMm,
} from './adminCalculations.js'

const inputCls =
  'w-full max-w-full border border-neutral-300 dark:border-[#39414f] dark:bg-[#121821] dark:text-neutral-100 rounded-lg px-2.5 py-2 min-h-[44px] text-sm text-neutral-800 focus:outline-none focus:border-brand'

function readError(payload, fallback) {
  if (!payload) return fallback
  return payload.detail || payload.message || payload.title || fallback
}

function SpecRow({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-neutral-100 py-1.5 text-sm dark:border-[#242b36]">
      <span className="text-neutral-500 dark:text-neutral-400">{label}</span>
      <span className="text-right font-medium tabular-nums text-neutral-900 dark:text-neutral-100">{value}</span>
    </div>
  )
}

export default function AdminCalculationsPanel({ oturumDustu }) {
  const [cabins, setCabins] = useState([])
  const [miniPcs, setMiniPcs] = useState([])
  const [cabinId, setCabinId] = useState('')
  const [wallW, setWallW] = useState('5')
  const [wallH, setWallH] = useState('3')
  const [screenW, setScreenW] = useState('5')
  const [screenH, setScreenH] = useState('3')
  const [hasMiniPc, setHasMiniPc] = useState(false)
  const [miniPcId, setMiniPcId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const [cabinRes, miniRes] = await Promise.all([
          apiFetch(`${API_URL}/api/cabinets`, { auth: true }),
          apiFetch(`${API_URL}/api/hardware/mini-pcs`, { auth: true }),
        ])
        if (cabinRes.status === 401 || miniRes.status === 401) {
          oturumDustu()
          return
        }
        const cabinBody = cabinRes.ok ? await cabinRes.json().catch(() => []) : []
        const miniBody = miniRes.ok ? await miniRes.json().catch(() => []) : []
        if (cancelled) return
        const cabinList = (Array.isArray(cabinBody) ? cabinBody : cabinBody.items || [])
          .map((c) => normalizeProduct('cabin', c))
          .filter(Boolean)
        const miniList = (Array.isArray(miniBody) ? miniBody : miniBody.items || [])
          .map((p) => normalizeProduct('mini_pc', p))
          .filter((p) => p && p.isActive !== false)
        setCabins(cabinList)
        setMiniPcs(miniList)
        const def = pickDefaultCabin(cabinList)
        if (def?.id) setCabinId(String(def.id))
        if (miniList[0]?.id) setMiniPcId(String(miniList[0].id))
      } catch {
        if (!cancelled) setError('Katalog yüklenemedi.')
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [oturumDustu])

  useEffect(() => {
    setScreenW((prev) => capToWall(prev, wallW))
    setScreenH((prev) => capToWall(prev, wallH))
  }, [wallW, wallH])

  const cabin = useMemo(
    () => cabins.find((c) => String(c.id) === String(cabinId)) || null,
    [cabins, cabinId],
  )
  const grid = useMemo(
    () => gridFromScreen(screenW, screenH, cabin, wallW, wallH),
    [screenW, screenH, cabin, wallW, wallH],
  )
  const actual = useMemo(
    () => actualScreenM(grid.cols, grid.rows, cabin),
    [grid.cols, grid.rows, cabin],
  )
  const actualMm = useMemo(
    () => actualScreenMm(grid.cols, grid.rows, cabin),
    [grid.cols, grid.rows, cabin],
  )
  const measure = useMemo(
    () => wallScreenDiffMm({
      wallW,
      wallH,
      screenWmm: actualMm.widthMm,
      screenHmm: actualMm.heightMm,
    }),
    [wallW, wallH, actualMm.widthMm, actualMm.heightMm],
  )
  const fits = screenFitsWall(actual.widthM || screenW, actual.heightM || screenH, wallW, wallH)
  const ekranYazi = fmtWh(actualMm.widthMm, actualMm.heightMm)

  const run = async () => {
    const ready = calculationsReadyError({
      cabinId,
      wallW,
      wallH,
      screenW,
      screenH,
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
      const qs = new URLSearchParams({
        cabinId: String(cabinId),
        cols: String(grid.cols),
        rows: String(grid.rows),
        hasMiniPc: hasMiniPc ? 'true' : 'false',
      })
      if (hasMiniPc && miniPcId) qs.set('miniPcId', String(miniPcId))
      const res = await apiFetch(`${API_URL}/api/configurations/preview?${qs}`, { auth: true })
      if (res.status === 401) {
        oturumDustu()
        return
      }
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(readError(body, 'Hesaplama çalıştırılamadı.'))
      setResult(body)
    } catch (e) {
      setResult(null)
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const lines = result?.hardwareBreakdown || []
  const maxW = result?.totalMaxPowerWatts || result?.maxGridWatts || 0
  const avgW = result?.totalAvgPowerWatts || result?.avgGridWatts || 0

  return (
    <section className="rounded-xl border border-neutral-200 bg-white overflow-hidden dark:border-[#2c333f] dark:bg-[#161a21]">
      <div className="px-5 py-4 border-b border-neutral-100 dark:border-[#242b36]">
        <h2 className="text-sm font-semibold m-0">LED ekran hesabı</h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 m-0 mt-1">
          Duvar ve LED ekran ölçüleriyle mevcut motorun 5 kalemini (panel, PSU, alıcı kart, patch, işlemci)
          sayısal kontrol edin. Mini PC seçilirse o satır da eklenir. Duvar LED’in üst sınırıdır;
          duvar ile ekran arasındaki boşluk mm olarak görünür. Teklif kaydı oluşmaz.
        </p>
      </div>

      <div className="px-5 pt-4">
        <LedHesapGorseli
          wallW={wallW}
          wallH={wallH}
          screenW={actual.widthM || screenW}
          screenH={actual.heightM || screenH}
          cols={grid.cols}
          rows={grid.rows}
          overflow={fits === false}
          measure={measure}
        />
      </div>

      <div className="px-5 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="block">
          <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Duvar genişliği (m)</span>
          <input type="number" min="0.1" step="0.01" className={inputCls} value={wallW} onChange={(e) => setWallW(e.target.value)} />
        </label>
        <label className="block">
          <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Duvar yüksekliği (m)</span>
          <input type="number" min="0.1" step="0.01" className={inputCls} value={wallH} onChange={(e) => setWallH(e.target.value)} />
        </label>
        <label className="block">
          <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">LED ekran genişliği (m)</span>
          <input
            type="number"
            min="0.1"
            step="0.01"
            max={Number(wallW) > 0 ? wallW : undefined}
            className={inputCls}
            value={screenW}
            onChange={(e) => setScreenW(capToWall(e.target.value, wallW))}
          />
        </label>
        <label className="block">
          <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">LED ekran yüksekliği (m)</span>
          <input
            type="number"
            min="0.1"
            step="0.01"
            max={Number(wallH) > 0 ? wallH : undefined}
            className={inputCls}
            value={screenH}
            onChange={(e) => setScreenH(capToWall(e.target.value, wallH))}
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">LED panel modeli</span>
          <select className={inputCls} value={cabinId} onChange={(e) => setCabinId(e.target.value)}>
            {!cabins.length && <option value="">Katalog boş</option>}
            {cabins.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.widthMm && c.heightMm ? ` · ${c.widthMm}×${c.heightMm} mm` : ''}
              </option>
            ))}
          </select>
        </label>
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
            <select className={inputCls} value={miniPcId} onChange={(e) => setMiniPcId(e.target.value)}>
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

      <div className="px-5 pb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-neutral-600 dark:text-neutral-300">
        <span>
          Matris: <strong className="tabular-nums">{grid.cols} × {grid.rows}</strong>
        </span>
        <span>
          Panel: <strong className="tabular-nums">{grid.cols * grid.rows}</strong>
        </span>
        <span>
          Gerçek ekran: <strong className="tabular-nums">{ekranYazi.m}</strong>
          <span className="text-neutral-500"> ({ekranYazi.mm})</span>
        </span>
        {fits === false && (
          <span className="text-amber-700 dark:text-amber-300">LED ölçüleri duvarı aşıyor.</span>
        )}
      </div>

      <div className="px-5 pb-4 flex flex-col sm:flex-row gap-2 sm:items-center">
        <button
          type="button"
          disabled={busy || !cabinId}
          onClick={run}
          className="rounded-full bg-brand text-white text-sm font-semibold px-5 py-2 min-h-[44px] hover:bg-brand-dark disabled:opacity-50"
        >
          {busy ? 'Hesaplanıyor…' : result ? 'Yeniden hesapla' : 'Hesapla'}
        </button>
        {error && <p className="m-0 text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>

      {result && (
        <div className="px-5 pb-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-neutral-400 m-0 mb-1">
              Teknik özellikler
            </h3>
            <SpecRow label="Kabin / panel" value={result.cabinModelName || '—'} />
            <SpecRow
              label="Fiziksel ölçüler"
              value={`${fmtNum(result.totalWidthM)} × ${fmtNum(result.totalHeightM)} m`}
            />
            <SpecRow label="Alan" value={`${fmtNum(result.screenAreaM2)} m²`} />
            <SpecRow label="Köşegen" value={`${fmtNum(result.diagonalInches, 0)}"`} />
            <SpecRow label="Çözünürlük" value={result.totalResolution || '—'} />
            <SpecRow label="Ünite / matris" value={`${result.totalCabinets || grid.cols * grid.rows} adet (${result.cols} × ${result.rows})`} />
            <SpecRow label="Ağırlık" value={`${fmtNum(result.totalWeightKg, 1)} kg`} />
            <SpecRow label="Maks. güç" value={powerPair(maxW)} />
            <SpecRow label="Tipik güç" value={powerPair(avgW)} />
            <SpecRow label="Maks. ısı" value={btuText(maxW)} />
            {result.recommendedProcessor && (
              <SpecRow label="İşlemci" value={result.recommendedProcessor} />
            )}
            {result.requiredRj45Ports > 0 && (
              <SpecRow label="RJ45 port" value={String(result.requiredRj45Ports)} />
            )}
          </div>
          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-neutral-400 m-0 mb-2">
              Donanım kalemleri
            </h3>
            {result.hasUnmetHardwareRequirements && (
              <p className="m-0 mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                {result.unmetHardwareDetails || 'Eksik donanım'}
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-neutral-500 dark:text-neutral-400">
                  <tr>
                    {['Kalem', 'Ürün', 'Adet', 'Toplam'].map((h) => (
                      <th key={h} className="text-left font-medium py-1.5 pr-3 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => (
                    <tr key={line.key} className="border-t border-neutral-100 dark:border-[#242b36]">
                      <td className="py-1.5 pr-3 whitespace-nowrap">{HARDWARE_LABELS[line.key] || line.key}</td>
                      <td className="py-1.5 pr-3">{line.name || '—'}</td>
                      <td className="py-1.5 pr-3 tabular-nums">{line.quantity}</td>
                      <td className="py-1.5 pr-3 tabular-nums">{money(line.lineTotal)}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-neutral-100 dark:border-[#242b36]">
                    <td className="py-1.5 pr-3">İşçilik</td>
                    <td className="py-1.5 pr-3 text-neutral-500" colSpan={2}>
                      {fmtNum(result.screenAreaM2)} m²
                    </td>
                    <td className="py-1.5 pr-3 tabular-nums">{money(result.laborCost)}</td>
                  </tr>
                  <tr className="border-t border-neutral-200 dark:border-[#39414f]">
                    <td className="py-1.5 pr-3 font-semibold" colSpan={3}>Ara toplam</td>
                    <td className="py-1.5 pr-3 tabular-nums font-semibold">
                      {money((result.hardwareSubtotal || 0) + (result.laborCost || 0))}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
