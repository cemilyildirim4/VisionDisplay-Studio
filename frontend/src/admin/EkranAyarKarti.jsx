import { useEffect, useState } from 'react'
import {
  KAVIS_ACI_ADIMI,
  curveAmountForArc,
  curveArcDegrees,
  kavisAciSecenekleri,
  kavisYuzdesiniOturt,
} from '../content.js'
import { fmtCm, fmtPx } from './adminCalculations.js'

function cmYazi(cm) {
  return fmtCm(cm).replace(/ ?cm$/i, '').trim()
}

function KutuSarmali({ etiket, sik, children }) {
  return (
    <span className={`flex min-w-0 items-center ${sik ? 'gap-0.5' : 'gap-1'}`}>
      <span
        className={`shrink-0 text-neutral-600 dark:text-neutral-300 ${sik ? 'text-[12px]' : 'text-[13.5px]'}`}
      >
        {etiket}
      </span>
      {children}
    </span>
  )
}

function SayiKutusu({ etiket, deger, onChange, min = 1, max = 99, adim = 1, birim = null, sik = false, ustIpucu = null }) {
  const [taslak, setTaslak] = useState(null)
  const dugme =
    (sik ? 'h-8 w-7 ' : 'h-9 w-9 ') +
    'shrink-0 rounded border border-neutral-300 text-[15px] leading-none text-neutral-700 transition-colors enabled:hover:border-brand enabled:hover:text-brand disabled:opacity-35 dark:border-[#39414f] dark:text-neutral-200'
  const yuvarla = (v) => Number(v.toFixed(2))
  const bicim = (v) => (adim < 1 ? Number(v || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(v ?? ''))
  const sayiya = (m) => Number(String(m).replace(',', '.'))
  const bitir = () => {
    if (taslak == null) return
    const v = sayiya(taslak)
    const bos = taslak.trim() === ''
    setTaslak(null)
    if (!Number.isFinite(v) || bos) return
    if (v < min - 1e-9) {
      onChange(Math.ceil(min * 100 - 1e-6) / 100)
      return
    }
    onChange(yuvarla(Math.min(max, v)))
  }
  const sarmala = (govde, ipucu, pasif) =>
    pasif && ipucu ? (
      <span title={ipucu} className="flex shrink-0">
        {govde}
      </span>
    ) : (
      govde
    )
  return (
    <KutuSarmali etiket={etiket} sik={sik}>
      {sarmala(
        <button
          type="button"
          aria-label="−"
          onClick={() => onChange(Math.max(min, yuvarla((Number(deger) || 0) - adim)))}
          disabled={(Number(deger) || 0) <= min}
          className={dugme}
        >
          −
        </button>,
        null,
        (Number(deger) || 0) <= min,
      )}
      <input
        type="text"
        inputMode="decimal"
        value={taslak ?? bicim(deger)}
        onChange={(e) => setTaslak(e.target.value)}
        onBlur={bitir}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') setTaslak(null)
        }}
        onFocus={(e) => e.currentTarget.select()}
        aria-label={etiket}
        className={`min-w-0 rounded border border-neutral-200 bg-transparent px-0.5 text-center font-semibold tabular-nums text-neutral-800 outline-none transition-colors hover:border-neutral-300 focus:border-brand dark:border-[#2c333f] dark:text-neutral-100 dark:hover:border-[#39414f] ${
          sik ? 'w-[3rem] shrink-0 text-[16px]' : 'w-[3.6rem] text-[16px]'
        }`}
      />
      {sarmala(
        <button
          type="button"
          aria-label="+"
          onClick={() => onChange(Math.min(max, yuvarla((Number(deger) || 0) + adim)))}
          disabled={(Number(deger) || 0) >= max}
          title={ustIpucu && (Number(deger) || 0) >= max ? ustIpucu : undefined}
          className={dugme}
        >
          +
        </button>,
        ustIpucu,
        (Number(deger) || 0) >= max,
      )}
      {birim && (
        <span className={`shrink-0 text-neutral-500 dark:text-neutral-400 ${sik ? 'text-[12px]' : 'text-[13px]'}`}>
          {birim}
        </span>
      )}
    </KutuSarmali>
  )
}

function Segmented({ options, value, onChange, cols }) {
  return (
    <div
      className="grid gap-1.5 rounded-lg bg-neutral-100 p-1 dark:bg-[#222833]"
      style={{ gridTemplateColumns: `repeat(${cols || options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={`rounded-md px-2 py-1.5 text-[12px] font-semibold transition-colors ${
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

function KavisAyari({ deger, onChange, icbukey }) {
  const acilar = kavisAciSecenekleri()
  const aci = curveArcDegrees(deger, icbukey)
  let durak = 0
  acilar.forEach((a, i) => {
    if (Math.abs(a - aci) < Math.abs(acilar[durak] - aci)) durak = i
  })
  const acidanYuzde = (a) => Math.round(curveAmountForArc(a, icbukey))
  useEffect(() => {
    const oturmus = kavisYuzdesiniOturt(deger, icbukey)
    if (oturmus !== deger) onChange(oturmus)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [icbukey])
  return (
    <div className="mt-2">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
          Kavis miktarı
        </span>
        <span className="text-[12.5px] font-semibold text-brand">{acilar[durak]}°</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {acilar.filter((a) => a > 0).map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => onChange(acidanYuzde(a))}
            className={`rounded-md px-2 py-1.5 text-[12px] font-semibold transition-colors ${
              acilar[durak] === a
                ? 'bg-brand text-white'
                : 'border border-neutral-300 text-neutral-600 hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300'
            }`}
          >
            {a}°
          </button>
        ))}
      </div>
      <div className="mt-1 text-[13px] text-neutral-500 dark:text-neutral-400">
        Yay açısı: {acilar[durak]}° · {KAVIS_ACI_ADIMI}° adımlarla kurulabilir
      </div>
    </div>
  )
}

/**
 * Ana arayüzde model seçilince açılan 1. ekran kartı (yalnızca yöneticide görünen
 * yatay/dikey karşılaştırması dahil).
 */
export default function EkranAyarKarti({
  wallW,
  wallH,
  onWallW,
  onWallH,
  screenType,
  onScreenType,
  curveAmount,
  onCurveAmount,
  cols,
  rows,
  onCols,
  onRows,
  maxCols,
  maxRows,
  duvarDolu,
  onFitToWall,
  onSigdir,
  padL,
  padR,
  padT,
  padB,
  onPadL,
  onPadR,
  onPadT,
  onPadB,
  actualMm,
  panelMm,
  specs,
  dizilim,
  portrait,
  onDizilim,
  baglanti,
}) {
  return (
    <div data-ekran="1" data-acik="1" className="overflow-hidden rounded-lg border-2 border-brand">
      <div className="flex items-center gap-2 bg-brand px-2 py-1 text-white">
        <span className="flex-1 text-[15px] font-semibold">1. ekran</span>
        {baglanti && <span className="text-[13px] font-medium opacity-95">({baglanti})</span>}
      </div>
      <div className="flex flex-col gap-2 bg-neutral-100 px-2 py-1.5 dark:bg-[#1b2029]">
        <div data-duvar-satiri="">
          <div className="mb-1 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
            Duvar
          </div>
          <div className="flex flex-nowrap items-center gap-x-3 gap-y-1 overflow-x-auto">
            <SayiKutusu
              sik
              etiket="Genişlik"
              deger={Number(wallW) || 0}
              onChange={onWallW}
              min={0.1}
              max={40}
              adim={0.1}
              birim="m"
            />
            <SayiKutusu
              sik
              etiket="Yükseklik"
              deger={Number(wallH) || 0}
              onChange={onWallH}
              min={0.1}
              max={20}
              adim={0.1}
              birim="m"
            />
          </div>
        </div>

        <div>
          <div className="mb-1 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
            Ekran Türü
          </div>
          <Segmented
            cols={3}
            value={screenType}
            onChange={onScreenType}
            options={[
              { v: 'flat', l: 'Düz' },
              { v: 'curved', l: 'Dışa Kavisli' },
              { v: 'curvedIn', l: 'İçe Kavisli' },
            ]}
          />
          {(screenType === 'curved' || screenType === 'curvedIn') && (
            <KavisAyari
              deger={curveAmount}
              onChange={onCurveAmount}
              icbukey={screenType === 'curvedIn'}
            />
          )}
        </div>

        <div>
          <div className="mb-1 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
            Boyut
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <SayiKutusu
              etiket="Sütun"
              deger={cols}
              onChange={onCols}
              min={1}
              max={maxCols}
              ustIpucu={duvarDolu ? 'Duvar dolu' : null}
            />
            <SayiKutusu
              etiket="Satır"
              deger={rows}
              onChange={onRows}
              min={1}
              max={maxRows}
              ustIpucu={duvarDolu ? 'Duvar dolu' : null}
            />
          </div>
          <button
            type="button"
            onClick={onFitToWall}
            className="mt-1.5 w-full rounded-lg border border-neutral-300 py-1 text-[13.5px] font-medium text-neutral-700 transition-colors hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
          >
            Duvara sığdır
          </button>
          <div className="mt-2 rounded-lg border border-neutral-300 p-1.5 dark:border-[#39414f]">
            <div className="mb-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
              LED’e sığdır
            </div>
            <button
              type="button"
              onClick={onSigdir}
              className="w-full rounded-lg bg-brand py-1.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-brand-dark"
            >
              Sığdır
            </button>
            <div className="mt-1.5 text-[12px] text-neutral-500 dark:text-neutral-400">
              Boşluk (cm) — duvar LED + bu paylar olur
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <SayiKutusu sik etiket="Sol" deger={Number(padL) || 0} onChange={onPadL} min={0} max={500} adim={1} birim="cm" />
              <SayiKutusu sik etiket="Sağ" deger={Number(padR) || 0} onChange={onPadR} min={0} max={500} adim={1} birim="cm" />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <SayiKutusu sik etiket="Üst" deger={Number(padT) || 0} onChange={onPadT} min={0} max={500} adim={1} birim="cm" />
              <SayiKutusu sik etiket="Alt" deger={Number(padB) || 0} onChange={onPadB} min={0} max={500} adim={1} birim="cm" />
            </div>
          </div>
          {panelMm && (
            <div className="mt-1 text-[13px] tabular-nums text-neutral-500 dark:text-neutral-400">
              Panel {cmYazi(panelMm.widthMm / 10)} × {cmYazi(panelMm.heightMm / 10)} cm
            </div>
          )}
          <div className="mt-0.5 text-[13.5px] tabular-nums text-neutral-600 dark:text-neutral-300">
            En {cmYazi(actualMm.widthMm / 10)} × Boy {cmYazi(actualMm.heightMm / 10)} cm
            {specs?.resW > 0 && ` · ${fmtPx(specs.resW)} × ${fmtPx(specs.resH)} piksel`}
          </div>

          {dizilim && (
            <div data-dizilim-karsilastirma className="mt-2 rounded-lg border border-neutral-300 p-1.5 dark:border-[#39414f]">
              <div className="mb-1 flex items-baseline justify-between gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
                <span>Yatay / Dikey</span>
                <span className="font-normal normal-case tracking-normal tabular-nums">
                  Duvar {cmYazi(dizilim.duvarEnCm)} × {cmYazi(dizilim.duvarBoyCm)} cm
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
                      onClick={() => onDizilim(yon)}
                      className={`rounded-md border px-1.5 py-1 text-left text-[12.5px] tabular-nums transition-colors ${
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
                          <span className="rounded bg-red-600 px-1 text-[10.5px] font-semibold text-white">
                            Taşıyor
                          </span>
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
                        {cmYazi(d.enCm)} × {cmYazi(d.boyCm)} cm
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
        </div>
      </div>
    </div>
  )
}
