import { useEffect, useMemo, useRef, useState } from 'react'
import { API_URL, apiFetch } from '../apiClient.js'
import { money, normalizeProduct } from './campaignForm.js'
import { HARDWARE_LABELS, pickDefaultCabin } from './campaignSimulate.js'
import { computeSpecs } from '../specsData.js'
import EkranAyarKarti from './EkranAyarKarti.jsx'
import LedHesapGorseli from './LedHesapGorseli.jsx'
import {
  actualScreenM,
  actualScreenMm,
  baglantiEtiketi,
  btuText,
  calculationsReadyError,
  cabinModuleMm,
  dizilimKartlari,
  cmSayi,
  fmtNum,
  fmtPx,
  fmtWh,
  modulesAlongFit,
  orientedCabin,
  normalizeKartPlan,
  planModuleCards,
  powerPair,
  screenFitsWall,
  wallScreenDiffMm,
  wallSizeFromLedAndPads,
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
  const [curveAmount, setCurveAmount] = useState(60)
  const [padL, setPadL] = useState(0)
  const [padR, setPadR] = useState(0)
  const [padT, setPadT] = useState(0)
  const [padB, setPadB] = useState(0)
  const [hasMiniPc, setHasMiniPc] = useState(false)
  const duvarLedKaynak = useRef(null)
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
  const wallFitCols = oriented ? modulesAlongFit(wallW, cabinModuleMm(oriented).widthMm) : 1
  const wallFitRows = oriented ? modulesAlongFit(wallH, cabinModuleMm(oriented).heightMm) : 1
  const maxCols = 99
  const maxRows = 99

  useEffect(() => {
    if (!cabin) return
    const kart = dizilimKartlari(cabin, wallW, wallH)
    if (!kart) return
    const yon = kart.kazanan === 'dikey' ? 'dikey' : 'yatay'
    const d = kart[yon]
    duvarLedKaynak.current = 'duvar'
    setPortrait(yon === 'dikey')
    setCols(d.cols)
    setRows(d.rows)
  }, [cabinId]) // eslint-disable-line react-hooks/exhaustive-deps -- model değişince duvara sığdır

  useEffect(() => {
    if (duvarLedKaynak.current === 'led') return
    setCols((c) => Math.min(c, wallFitCols))
    setRows((r) => Math.min(r, wallFitRows))
  }, [wallW, wallH, wallFitCols, wallFitRows])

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
      padLcm: padL,
      padRcm: padR,
      padTcm: padT,
      padBcm: padB,
    }),
    [wallW, wallH, actualMm.widthMm, actualMm.heightMm, padL, padR, padT, padB],
  )
  const fits = screenFitsWall(actual.widthM, actual.heightM, wallW, wallH)
  const ekranYazi = fmtWh(actualMm.widthMm, actualMm.heightMm)
  const specs = useMemo(
    () => computeSpecs(oriented, cols, rows),
    [oriented, cols, rows],
  )
  const duvarDolu = fits === false
  const panelMm = oriented ? cabinModuleMm(oriented) : null
  const panelCmYazi = panelMm
    ? `${cmSayi(panelMm.widthMm)} × ${cmSayi(panelMm.heightMm)} cm`
    : '—'
  const baglanti = baglantiEtiketi(cabin)
  const kartPlan = useMemo(
    () =>
      planModuleCards({
        cols,
        rows,
        pixelWidth: oriented?.pixelWidth,
        pixelHeight: oriented?.pixelHeight,
        productType: cabin?.productType,
        isLoopable: cabin?.isLoopable,
      }),
    [cols, rows, oriented?.pixelWidth, oriented?.pixelHeight, cabin?.productType, cabin?.isLoopable],
  )

  const uygulaDuvarLedden = (screenMm = actualMm) => {
    if (!(screenMm?.widthMm > 0) || !(screenMm?.heightMm > 0)) return
    duvarLedKaynak.current = 'led'
    const s = wallSizeFromLedAndPads({
      screenWmm: screenMm.widthMm,
      screenHmm: screenMm.heightMm,
      padLcm: padL,
      padRcm: padR,
      padTcm: padT,
      padBcm: padB,
    })
    if (!(s.wallW > 0) || !(s.wallH > 0)) return
    setWallW(String(s.wallW))
    setWallH(String(s.wallH))
  }

  const uygulaDizilim = (yon, kaynak = 'led') => {
    const d = dizilim?.[yon]
    if (!d) return
    duvarLedKaynak.current = kaynak
    setPortrait(yon === 'dikey')
    setCols(d.cols)
    setRows(d.rows)
  }
  const duvaraSigdir = () => {
    if (!dizilim) return
    const yon = dizilim.kazanan === 'dikey' ? 'dikey' : 'yatay'
    uygulaDizilim(yon, 'duvar')
  }

  const yazDuvar = (yon, v) => {
    duvarLedKaynak.current = 'duvar'
    if (yon === 'en') setWallW(String(v))
    else setWallH(String(v))
  }
  const yazPad = (setPad) => (v) => {
    duvarLedKaynak.current = 'led'
    setPad(v)
  }

  useEffect(() => {
    if (duvarLedKaynak.current !== 'duvar') return
    duvarLedKaynak.current = null
    if (!dizilim) return
    const yon = dizilim.kazanan === 'dikey' ? 'dikey' : 'yatay'
    const d = dizilim[yon]
    if (!d) return
    setPortrait(yon === 'dikey')
    setCols(d.cols)
    setRows(d.rows)
  }, [wallW, wallH]) // eslint-disable-line react-hooks/exhaustive-deps -- kullanıcı duvarı değiştirince LED duvara oturur

  useEffect(() => {
    if (duvarLedKaynak.current !== 'led') return
    uygulaDuvarLedden()
  }, [cols, rows, padL, padR, padT, padB, portrait]) // eslint-disable-line react-hooks/exhaustive-deps -- LED veya pay değişince duvar LED+pay olur

  useEffect(() => {
    setResult(null)
  }, [cabinId, cols, rows, portrait])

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
        portrait: portrait ? 'true' : 'false',
      })
      if (hasMiniPc && miniPcId) qs.set('miniPcId', String(miniPcId))
      const res = await apiFetch(`${API_URL}/api/configurations/preview?${qs}`, { auth: true })
      if (res.status === 401) {
        oturumDustu()
        return
      }
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(readError(body, 'Hesaplama çalıştırılamadı.'))
      setResult({
        ...body,
        _kartPlan: kartPlan || normalizeKartPlan(body),
      })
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
          Model seçilince solda ana arayüzdeki <strong>1. ekran</strong> kartı açılır (Duvar, Ekran türü, Boyut,
          Yatay/Dikey). Sağda duvar önizlemesi durur. Mini PC seçilirse donanım satırı da eklenir. Teklif kaydı oluşmaz.
        </p>
      </div>

      <div className="px-5 py-4 flex flex-col gap-4">
        <label className="block max-w-xl">
          <BolumBaslik>LED panel modeli</BolumBaslik>
          <select className={inputCls} value={cabinId} onChange={(e) => setCabinId(e.target.value)}>
            {!cabins.length && <option value="">Katalog boş</option>}
            {cabins.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.widthMm && c.heightMm ? ` · ${c.widthMm / 10}×${c.heightMm / 10} cm` : ''}
                {baglantiEtiketi(c) ? ` (${baglantiEtiketi(c)})` : ''}
              </option>
            ))}
          </select>
        </label>
        {panelMm && (
          <p className="m-0 -mt-2 max-w-xl text-[13px] tabular-nums text-neutral-600 dark:text-neutral-300">
            Panel: <strong>{panelCmYazi}</strong>
            {portrait ? ' (dikey)' : ' (yatay)'}
            {baglanti ? ` · ${baglanti}` : ''}
          </p>
        )}

        {cabin && (
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(280px,22rem)_minmax(0,1fr)]">
            <EkranAyarKarti
              wallW={wallW}
              wallH={wallH}
              onWallW={(v) => yazDuvar('en', v)}
              onWallH={(v) => yazDuvar('boy', v)}
              screenType={screenType}
              onScreenType={setScreenType}
              curveAmount={curveAmount}
              onCurveAmount={setCurveAmount}
              cols={cols}
              rows={rows}
              onCols={(c) => {
                duvarLedKaynak.current = 'led'
                setCols(c)
              }}
              onRows={(r) => {
                duvarLedKaynak.current = 'led'
                setRows(r)
              }}
              maxCols={maxCols}
              maxRows={maxRows}
              duvarDolu={duvarDolu}
              onFitToWall={duvaraSigdir}
              onSigdir={() => uygulaDuvarLedden()}
              padL={padL}
              padR={padR}
              padT={padT}
              padB={padB}
              onPadL={yazPad(setPadL)}
              onPadR={yazPad(setPadR)}
              onPadT={yazPad(setPadT)}
              onPadB={yazPad(setPadB)}
              actualMm={actualMm}
              panelMm={panelMm}
              specs={specs}
              dizilim={dizilim}
              portrait={portrait}
              onDizilim={uygulaDizilim}
              baglanti={baglanti}
            />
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
              panelWmm={panelMm?.widthMm}
              panelHmm={panelMm?.heightMm}
              kartPlan={result?._kartPlan || null}
            />
          </div>
        )}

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
          <span className="text-neutral-500"> ({panelCmYazi})</span>
        </span>
        <span>
          Gerçek ekran: <strong className="tabular-nums">{ekranYazi.m}</strong>
          <span className="text-neutral-500"> ({ekranYazi.cm})</span>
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
            <SpecRow
              label="Kabin / panel"
              value={`${result?.cabinModelName || cabin?.name || '—'}${baglanti ? ` (${baglanti})` : ''}`}
            />
            <SpecRow label="Panel ölçüsü" value={panelCmYazi} />
            {baglanti && <SpecRow label="Bağlantı" value={baglanti} />}
            {result?._kartPlan?.cardCount > 0 && (
              <>
                <SpecRow label="Alıcı kart" value={`${result._kartPlan.cardCount} adet`} />
                {result._kartPlan.kind === 'loop' && result._kartPlan.horizontalGroups?.length > 0 && (
                  <SpecRow label="Yatay grup" value={result._kartPlan.horizontalGroups.join(' + ')} />
                )}
                {result._kartPlan.verticalGroups?.length > 0 && (
                  <SpecRow label="Dikey grup" value={result._kartPlan.verticalGroups.join(' + ')} />
                )}
                <SpecRow label="Kart başına modül" value={result._kartPlan.sizeSummary} />
              </>
            )}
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
                      <td className="py-1.5 pr-3">
                        {line.name || '—'}
                        {line.key === 'receivingCard' && baglanti ? ` (${baglanti})` : ''}
                      </td>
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
