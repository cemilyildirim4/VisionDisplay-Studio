import { useEffect, useMemo, useState } from 'react'
import { API_URL, apiFetch } from '../apiClient.js'
import { money, normalizeProduct } from './campaignForm.js'
import { HARDWARE_LABELS, pickDefaultCabin } from './campaignSimulate.js'
import { computeSpecs } from '../specsData.js'
import LedHesapGorseli from './LedHesapGorseli.jsx'
import {
  actualScreenM,
  actualScreenMm,
  btuText,
  calculationsReadyError,
  cabinModuleMm,
  dizilimKartlari,
  fmtCm,
  fmtNum,
  fmtPx,
  fmtWh,
  modulesAlongFit,
  orientedCabin,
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

function BolumBaslik({ children }) {
  return (
    <div className="mb-1 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
      {children}
    </div>
  )
}

function Segment({ options, value, onChange }) {
  return (
    <div
      className="grid gap-1.5 rounded-lg bg-neutral-100 p-1 dark:bg-[#222833]"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={`min-h-[44px] rounded-md px-2 py-1.5 text-[12px] font-semibold transition-colors ${
            value === o.v
              ? 'bg-brand text-white'
              : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200'
          }`}
        >
          {o.l}
        </button>
      ))}
    </div>
  )
}

function AdimKutu({ etiket, deger, onChange, min, max, dolu }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[13px] text-neutral-600 dark:text-neutral-300">{etiket}</span>
      <button
        type="button"
        disabled={deger <= min}
        title={dolu && deger >= max ? 'Duvar dolu' : undefined}
        onClick={() => onChange(deger - 1)}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-300 text-lg disabled:opacity-40 dark:border-[#39414f]"
      >
        −
      </button>
      <span className="w-8 text-center text-[15px] font-semibold tabular-nums">{deger}</span>
      <button
        type="button"
        disabled={deger >= max}
        title={dolu && deger >= max ? 'Duvar dolu' : undefined}
        onClick={() => onChange(deger + 1)}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-300 text-lg disabled:opacity-40 dark:border-[#39414f]"
      >
        +
      </button>
    </div>
  )
}

export default function AdminCalculationsPanel({ oturumDustu }) {
  const [cabins, setCabins] = useState([])
  const [miniPcs, setMiniPcs] = useState([])
  const [cabinId, setCabinId] = useState('')
  const [wallW, setWallW] = useState('5')
  const [wallH, setWallH] = useState('3')
  const [cols, setCols] = useState(10)
  const [rows, setRows] = useState(6)
  const [portrait, setPortrait] = useState(false)
  const [screenType, setScreenType] = useState('flat')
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

  const cabin = useMemo(
    () => cabins.find((c) => String(c.id) === String(cabinId)) || null,
    [cabins, cabinId],
  )
  const oriented = useMemo(
    () => orientedCabin(cabin, portrait),
    [cabin, portrait],
  )
  const dizilim = useMemo(
    () => dizilimKartlari(cabin, wallW, wallH),
    [cabin, wallW, wallH],
  )
  const maxCols = oriented ? modulesAlongFit(wallW, cabinModuleMm(oriented).widthMm) : 1
  const maxRows = oriented ? modulesAlongFit(wallH, cabinModuleMm(oriented).heightMm) : 1

  useEffect(() => {
    if (!cabin) return
    const kart = dizilimKartlari(cabin, wallW, wallH)
    if (!kart) return
    const yon = kart.kazanan === 'dikey' ? 'dikey' : 'yatay'
    const d = kart[yon]
    setPortrait(yon === 'dikey')
    setCols(d.cols)
    setRows(d.rows)
  }, [cabinId]) // eslint-disable-line react-hooks/exhaustive-deps -- model değişince duvara sığdır

  useEffect(() => {
    setCols((c) => Math.min(c, maxCols))
    setRows((r) => Math.min(r, maxRows))
  }, [maxCols, maxRows])

  const actual = useMemo(
    () => actualScreenM(cols, rows, oriented),
    [cols, rows, oriented],
  )
  const actualMm = useMemo(
    () => actualScreenMm(cols, rows, oriented),
    [cols, rows, oriented],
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
  const fits = screenFitsWall(actual.widthM, actual.heightM, wallW, wallH)
  const ekranYazi = fmtWh(actualMm.widthMm, actualMm.heightMm)
  const specs = useMemo(
    () => computeSpecs(oriented, cols, rows),
    [oriented, cols, rows],
  )
  const duvarDolu = cols >= maxCols || rows >= maxRows

  const uygulaDizilim = (yon) => {
    const d = dizilim?.[yon]
    if (!d) return
    setPortrait(yon === 'dikey')
    setCols(d.cols)
    setRows(d.rows)
  }
  const duvaraSigdir = () => {
    if (!dizilim) return
    const yon = dizilim.kazanan === 'dikey' ? 'dikey' : 'yatay'
    uygulaDizilim(yon)
  }

  const run = async () => {
    const ready = calculationsReadyError({
      cabinId,
      wallW,
      wallH,
      cols,
      rows,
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
        cols: String(cols),
        rows: String(rows),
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

      <div className="px-4 sm:px-5 pt-4">
        <LedHesapGorseli
          wallW={wallW}
          wallH={wallH}
          screenW={actual.widthM}
          screenH={actual.heightM}
          cols={cols}
          rows={rows}
          overflow={fits === false}
          measure={measure}
          screenType={screenType}
        />
      </div>

      <div className="px-5 py-4 flex flex-col gap-4">
        <label className="block max-w-xl">
          <BolumBaslik>LED panel modeli</BolumBaslik>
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

        {dizilim && (
          <div>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <BolumBaslik>Yatay / Dikey</BolumBaslik>
              <span className="text-[12px] tabular-nums text-neutral-500 dark:text-neutral-400">
                Duvar {fmtCm(dizilim.duvarEnCm)} × {fmtCm(dizilim.duvarBoyCm)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {['yatay', 'dikey'].map((yon) => {
                const d = dizilim[yon]
                const secili = (yon === 'dikey') === portrait && d.cols === cols && d.rows === rows
                const kazanan = dizilim.kazanan === yon
                const oteki = dizilim[yon === 'yatay' ? 'dikey' : 'yatay']
                return (
                  <button
                    key={yon}
                    type="button"
                    onClick={() => uygulaDizilim(yon)}
                    className={`rounded-md border px-2 py-1.5 text-left text-[12.5px] tabular-nums transition-colors ${
                      secili
                        ? 'border-brand bg-brand/10'
                        : 'border-neutral-300 hover:border-brand dark:border-[#39414f]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-semibold text-neutral-800 dark:text-neutral-100">
                      <span>{yon === 'yatay' ? 'Yatay' : 'Dikey'}</span>
                      {kazanan && (
                        <span className="rounded bg-emerald-600 px-1 text-[10.5px] font-semibold text-white">
                          {oteki.sigar ? 'En çok LED' : 'Sığan'}
                        </span>
                      )}
                      {!d.sigar && (
                        <span className="rounded bg-red-600 px-1 text-[10.5px] font-semibold text-white">Taşıyor</span>
                      )}
                      {dizilim.kazanan === 'esit' && (
                        <span className="rounded bg-neutral-200 px-1 text-[10.5px] font-semibold text-neutral-600 dark:bg-[#2a313d] dark:text-neutral-300">
                          Eşit
                        </span>
                      )}
                    </div>
                    <div className="text-neutral-600 dark:text-neutral-300">
                      {d.cols} × {d.rows} = {d.cols * d.rows} kabin
                    </div>
                    <div className="text-neutral-600 dark:text-neutral-300">
                      {fmtCm(d.enCm)} × {fmtCm(d.boyCm)}
                    </div>
                    {d.resW > 0 && (
                      <div className="text-neutral-500 dark:text-neutral-400">
                        {fmtPx(d.resW)} × {fmtPx(d.resH)} px
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div>
          <BolumBaslik>Duvar</BolumBaslik>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-xl">
            <label className="block">
              <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Genişlik (m)</span>
              <input type="number" min="0.1" step="0.01" className={inputCls} value={wallW} onChange={(e) => setWallW(e.target.value)} />
            </label>
            <label className="block">
              <span className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Yükseklik (m)</span>
              <input type="number" min="0.1" step="0.01" className={inputCls} value={wallH} onChange={(e) => setWallH(e.target.value)} />
            </label>
          </div>
        </div>

        <div>
          <BolumBaslik>Ekran türü</BolumBaslik>
          <Segment
            value={screenType}
            onChange={setScreenType}
            options={[
              { v: 'flat', l: 'Düz' },
              { v: 'curved', l: 'Dışa Kavisli' },
              { v: 'curvedIn', l: 'İçe Kavisli' },
            ]}
          />
        </div>

        <div>
          <BolumBaslik>Boyut</BolumBaslik>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <AdimKutu etiket="Sütun" deger={cols} onChange={setCols} min={1} max={maxCols} dolu={duvarDolu} />
            <AdimKutu etiket="Satır" deger={rows} onChange={setRows} min={1} max={maxRows} dolu={duvarDolu} />
          </div>
          <button
            type="button"
            onClick={duvaraSigdir}
            className="mt-1.5 w-full max-w-xl rounded-lg border border-neutral-300 py-1 text-[13.5px] font-medium text-neutral-700 transition-colors hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
          >
            Duvara sığdır
          </button>
          <div className="mt-1 text-[13.5px] tabular-nums text-neutral-600 dark:text-neutral-300">
            En {fmtCm(actualMm.widthMm / 10)} × Boy {fmtCm(actualMm.heightMm / 10)}
            {specs?.resW > 0 && ` · ${fmtPx(specs.resW)} × ${fmtPx(specs.resH)} piksel`}
          </div>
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
          <label className="block max-w-xl">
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
          Matris: <strong className="tabular-nums">{cols} × {rows}</strong>
        </span>
        <span>
          Panel: <strong className="tabular-nums">{cols * rows}</strong>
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

      <div className="px-5 pb-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-neutral-400 m-0 mb-1">
              Özellikler
            </h3>
            <SpecRow label="Kabin / panel" value={result?.cabinModelName || cabin?.name || '—'} />
            <SpecRow label="Ekran türü" value={screenType === 'curved' ? 'Dışa kavisli' : screenType === 'curvedIn' ? 'İçe kavisli' : 'Düz'} />
            <SpecRow label="Dizilim" value={portrait ? 'Dikey' : 'Yatay'} />
            <SpecRow
              label="Fiziksel ölçüler"
              value={ekranYazi.m}
            />
            <SpecRow label="Alan" value={specs ? `${fmtNum(specs.area)} m²` : '—'} />
            <SpecRow label="Köşegen" value={specs ? `${fmtNum(specs.diagIn, 0)}"` : '—'} />
            <SpecRow
              label="Çözünürlük"
              value={specs?.resW > 0 ? `${fmtPx(specs.resW)} × ${fmtPx(specs.resH)}` : '—'}
            />
            <SpecRow label="Ünite / matris" value={`${cols * rows} adet (${cols} × ${rows})`} />
            <SpecRow label="Ağırlık" value={specs ? `${fmtNum(specs.weight, 1)} kg` : '—'} />
            <SpecRow label="Maks. güç" value={powerPair(result ? maxW : specs?.pMax)} />
            <SpecRow label="Tipik güç" value={powerPair(result ? avgW : specs?.pTyp)} />
            <SpecRow label="Maks. ısı" value={btuText(result ? maxW : specs?.pMax)} />
            {result?.recommendedProcessor && (
              <SpecRow label="İşlemci" value={result.recommendedProcessor} />
            )}
            {result?.requiredRj45Ports > 0 && (
              <SpecRow label="RJ45 port" value={String(result.requiredRj45Ports)} />
            )}
          </div>
          {result && (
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
          )}
      </div>
    </section>
  )
}
