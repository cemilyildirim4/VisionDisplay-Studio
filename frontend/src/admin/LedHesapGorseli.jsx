import { useLayoutEffect, useRef, useState } from 'react'
import { LED_GRADIENT, ledDotSize } from '../content.js'
import LedDotsCanvas from '../LedDotsCanvas.jsx'
import { cmSayi, fitPreview, fmtMm, fmtNum, kartRenk, rotateKartPlan, wallGapsMm } from './adminCalculations.js'

function Satir({ etiket, deger }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-sm">
      <span className="text-neutral-500 dark:text-neutral-400">{etiket}</span>
      <span className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-50">{deger}</span>
    </div>
  )
}

function BoslukPaneli({ gaps, cols, rows, panelWmm, panelHmm, kartPlan }) {
  const yataySifir = !(gaps.leftoverWmm > 0)
  const dikeySifir = !(gaps.leftoverHmm > 0)
  return (
    <aside className="flex h-full min-h-0 flex-col overflow-auto rounded-xl border border-neutral-200 bg-white px-4 py-4 dark:border-[#2c333f] dark:bg-[#161a21]">
      {!(kartPlan?.cardCount > 0) && (
        <p className="m-0 mb-4 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-[13px] leading-snug text-neutral-600 dark:border-[#39414f] dark:bg-[#121821] dark:text-neutral-300">
          Kart renkleri ve loop çizgileri <strong>Hesapla</strong> tuşuna basılınca bu önizlemede görünür.
        </p>
      )}
      {kartPlan?.cardCount > 0 && (
        <div className="mb-4 border-b border-neutral-100 pb-3 dark:border-[#242b36]">
          <h3 className="m-0 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
            Alıcı kart dağılımı
          </h3>
          <Satir
            etiket="Bağlantı"
            deger={kartPlan.kind === 'loop' ? 'Looplamalı' : 'Loopsuz'}
          />
          {kartPlan.kind === 'loop' && (
            <Satir
              etiket="Loop yönü"
              deger={kartPlan.loopAlongX ? 'Yatay · Jin/Jout kısa kenar' : 'Dikey · Jin/Jout kısa kenar'}
            />
          )}
          {kartPlan.kind === 'loop' && kartPlan.horizontalGroups?.length > 0 && (
            <Satir etiket="Yatay grup" deger={kartPlan.horizontalGroups.join(' + ')} />
          )}
          {kartPlan.verticalGroups?.length > 0 && (
            <Satir etiket="Dikey grup" deger={kartPlan.verticalGroups.join(' + ')} />
          )}
          <Satir etiket="Kart başına" deger={kartPlan.sizeSummary} />
          <Satir etiket="Kart adedi" deger={`${kartPlan.cardCount} adet`} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {kartPlan.regions.map((r) => (
              <span
                key={r.cardIndex}
                className="inline-flex items-center gap-1 rounded border border-neutral-200 px-1.5 py-0.5 text-[11px] tabular-nums dark:border-[#39414f]"
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ background: kartRenk(r.cardIndex) }}
                />
                {r.width}×{r.height}
              </span>
            ))}
          </div>
          {kartPlan.kind === 'loop' && (
            <p className="m-0 mt-2 text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">
              Aynı renk bir karta düşen modüller. Jin/Jout kısa kenarda; loop o kenarlardan
              {kartPlan.loopAlongX ? ' sağdan sola' : ' aşağıdan yukarı'} bağlanır. Uzun kenardan loop yok.
            </p>
          )}
          {kartPlan.kind === 'loopless' && (
            <p className="m-0 mt-2 text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">
              Aynı renk bir karta düşen modüller. 512 px ve soket tavanında en az kart.
            </p>
          )}
        </div>
      )}
      <h3 className="m-0 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
        Duvar ile ekran arasındaki boşluk
      </h3>
      <p className="m-0 mt-2 text-[13px] leading-snug text-neutral-600 dark:text-neutral-300">
        Sol / sağ / üst / alt payları (cm) verilmişse LED o boşluklara göre durur. Pay yoksa kalan ölçü
        kenarlara eşit bölünür. Sığdır, duvarı LED + bu paylar olacak şekilde küçültür.
      </p>

      <div className="mt-4 border-t border-neutral-100 pt-3 dark:border-[#242b36]">
        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-neutral-400">Genişlik</div>
        <Satir etiket="Duvar" deger={`${fmtMm(gaps.wallWmm)} (${fmtNum(gaps.wallWmm / 1000, 2)} m)`} />
        <Satir etiket="LED ekran" deger={`${fmtMm(gaps.screenWmm)} (${fmtNum(gaps.screenWmm / 1000, 2)} m)`} />
        {yataySifir ? (
          <p className="m-0 mt-1 text-[13px] text-neutral-600 dark:text-neutral-300">
            Yatayda boşluk yok: LED eni duvar enine eşit.
          </p>
        ) : (
          <>
            <Satir etiket="Kalan pay" deger={fmtMm(gaps.leftoverWmm)} />
            <Satir etiket="Sol kenar" deger={fmtMm(gaps.leftMm)} />
            <Satir etiket="Sağ kenar" deger={fmtMm(gaps.rightMm)} />
            <p className="m-0 mt-1 text-[12.5px] tabular-nums text-neutral-500 dark:text-neutral-400">
              {cmSayi(gaps.screenWmm)} + {cmSayi(gaps.leftMm)} + {cmSayi(gaps.rightMm)} = {cmSayi(gaps.wallWmm)} cm
            </p>
          </>
        )}
      </div>

      <div className="mt-4 border-t border-neutral-100 pt-3 dark:border-[#242b36]">
        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-neutral-400">Yükseklik</div>
        <Satir etiket="Duvar" deger={`${fmtMm(gaps.wallHmm)} (${fmtNum(gaps.wallHmm / 1000, 2)} m)`} />
        <Satir etiket="LED ekran" deger={`${fmtMm(gaps.screenHmm)} (${fmtNum(gaps.screenHmm / 1000, 2)} m)`} />
        {dikeySifir ? (
          <p className="m-0 mt-1 text-[13px] text-neutral-600 dark:text-neutral-300">
            Dikeyde boşluk yok: LED boyu duvar boyuna eşit.
          </p>
        ) : (
          <>
            <Satir etiket="Kalan pay" deger={fmtMm(gaps.leftoverHmm)} />
            <Satir etiket="Üst kenar" deger={fmtMm(gaps.topMm)} />
            <Satir etiket="Alt kenar" deger={fmtMm(gaps.bottomMm)} />
            <p className="m-0 mt-1 text-[12.5px] tabular-nums text-neutral-500 dark:text-neutral-400">
              {cmSayi(gaps.screenHmm)} + {cmSayi(gaps.topMm)} + {cmSayi(gaps.bottomMm)} = {cmSayi(gaps.wallHmm)} cm
            </p>
          </>
        )}
      </div>

      <div className="mt-auto border-t border-neutral-100 pt-3 dark:border-[#242b36]">
        <Satir etiket="Kabin" deger={`${cols} × ${rows}`} />
        {panelWmm > 0 && panelHmm > 0 && (
          <Satir etiket="Panel" deger={`${cmSayi(panelWmm)} × ${cmSayi(panelHmm)} cm`} />
        )}
        <p className="m-0 mt-2 text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">
          Soldaki çerçeve duvarın oranı; içindeki siyah yüzey LED ekrandır. Duvar ölçüsü değişince çerçeve
          aynı alanda kalır, LED onun içinde küçülür veya büyür.
        </p>
      </div>
    </aside>
  )
}

/**
 * Duvar alanı sabit; LED onun içinde şekillenir. Boşluk bilgisi yanında.
 */
export default function LedHesapGorseli({
  wallW,
  wallH,
  screenW,
  screenH,
  cols,
  rows,
  overflow = false,
  measure = null,
  screenType = 'flat',
  panelWmm = 0,
  panelHmm = 0,
  kartPlan = null,
}) {
  const boxRef = useRef(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [dondur, setDondur] = useState(false)

  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const read = () => {
      const r = el.getBoundingClientRect()
      setBox({ w: r.width, h: r.height })
    }
    read()
    const obs = typeof ResizeObserver === 'function' ? new ResizeObserver(read) : null
    obs?.observe(el)
    return () => obs?.disconnect()
  }, [])

  const ww = Number(wallW)
  const wh = Number(wallH)
  const sw = Number(screenW)
  const sh = Number(screenH)
  const baseCols = Math.max(1, Number(cols) || 1)
  const baseRows = Math.max(1, Number(rows) || 1)
  const viewW = dondur ? wh : ww
  const viewH = dondur ? ww : wh
  const viewSw = dondur ? sh : sw
  const viewSh = dondur ? sw : sh
  const nCols = dondur ? baseRows : baseCols
  const nRows = dondur ? baseCols : baseRows
  const gaps = measure
    ? dondur
      ? {
          ...measure,
          wallWmm: measure.wallHmm,
          wallHmm: measure.wallWmm,
          screenWmm: measure.screenHmm,
          screenHmm: measure.screenWmm,
          leftoverWmm: measure.leftoverHmm,
          leftoverHmm: measure.leftoverWmm,
          leftMm: measure.topMm,
          rightMm: measure.bottomMm,
          topMm: measure.rightMm,
          bottomMm: measure.leftMm,
        }
      : measure
    : wallGapsMm(viewW, viewH, viewSw, viewSh)
  const drawW = gaps ? gaps.wallWmm / 1000 : viewW
  const drawH = gaps ? gaps.wallHmm / 1000 : viewH
  const drawSw = gaps ? gaps.screenWmm / 1000 : viewSw
  const drawSh = gaps ? gaps.screenHmm / 1000 : viewSh

  const fit = fitPreview({ wallW: drawW, wallH: drawH, boxW: box.w, boxH: box.h, pad: 20 })
  const px = fit?.pxPerM || 0
  const wallPxW = fit?.wallPxW || 0
  const wallPxH = fit?.wallPxH || 0
  const screenPxW = drawSw > 0 && px ? Math.min(drawSw * px, wallPxW) : 0
  const screenPxH = drawSh > 0 && px ? Math.min(drawSh * px, wallPxH) : 0
  const left = gaps && wallPxW > 0
    ? (gaps.leftMm / gaps.wallWmm) * wallPxW
    : (wallPxW - screenPxW) / 2
  const top = gaps && wallPxH > 0
    ? (gaps.topMm / gaps.wallHmm) * wallPxH
    : (wallPxH - screenPxH) / 2
  const dots = screenPxW > 8 && screenPxH > 8 ? ledDotSize(screenPxW / nCols, screenPxH / nRows) : null
  const cellW = nCols > 0 && screenPxW > 0 ? screenPxW / nCols : 0
  const cellH = nRows > 0 && screenPxH > 0 ? screenPxH / nRows : 0
  const shownPlan = dondur ? rotateKartPlan(kartPlan, baseCols, baseRows) : kartPlan
  const regions = Array.isArray(shownPlan?.regions) ? shownPlan.regions : []
  const loopAlongX = shownPlan?.loopAlongX === true
  const loopCiz = shownPlan?.kind === 'loop' && cellW > 2 && cellH > 2

  const kavisKirp =
    screenType === 'curved'
      ? 'url(#vds-admin-kavis-dis)'
      : screenType === 'curvedIn'
        ? 'url(#vds-admin-kavis-ic)'
        : null

  return (
    <div>
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <defs>
          <clipPath id="vds-admin-kavis-dis" clipPathUnits="objectBoundingBox">
            <path d="M0,0.16 Q0.5,0 1,0.16 L1,1 Q0.5,0.84 0,1 Z" />
          </clipPath>
          <clipPath id="vds-admin-kavis-ic" clipPathUnits="objectBoundingBox">
            <path d="M0,0 Q0.5,0.16 1,0 L1,0.84 Q0.5,1 0,0.84 Z" />
          </clipPath>
        </defs>
      </svg>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
          Duvar önizleme
        </span>
        <span className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDondur((v) => !v)}
            className="rounded-lg border border-neutral-300 px-2.5 py-1 text-[13px] font-medium text-neutral-700 transition-colors hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
          >
            Görünümü döndür{dondur ? ' (90°)' : ''}
          </button>
          <span className="text-[12.5px] tabular-nums text-neutral-500 dark:text-neutral-400">
            {nCols} × {nRows} kabin
          </span>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.9fr)] lg:items-stretch">
        <div
          ref={boxRef}
          className="relative w-full overflow-hidden rounded-xl border border-neutral-200 bg-[#e8edf4] dark:border-[#2c333f] dark:bg-[#0f141c]"
          style={{ minHeight: 480, height: 'min(72vh, 680px)' }}
        >
          {!fit ? (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-neutral-400">
              Duvar ve LED ölçülerini girin
            </div>
          ) : (
            <div
              className="absolute left-1/2 top-1/2"
              style={{
                width: wallPxW,
                height: wallPxH,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <div className="relative h-full w-full border-2 border-neutral-400 bg-white dark:border-[#9aa2ae] dark:bg-[#e7ebf1]">
                <div
                  className="absolute overflow-hidden"
                  style={{
                    left,
                    top,
                    width: Math.max(1, screenPxW),
                    height: Math.max(1, screenPxH),
                    outline: overflow ? '2px solid #dc2626' : undefined,
                    outlineOffset: overflow ? '2px' : undefined,
                    backgroundColor: '#0a0a0a',
                    backgroundImage: LED_GRADIENT,
                    clipPath: kavisKirp || undefined,
                  }}
                >
                  {dots && (
                    <LedDotsCanvas wPx={screenPxW} hPx={screenPxH} dotW={dots.dotW} dotH={dots.dotH} />
                  )}
                  {regions.map((r) => (
                    <div
                      key={`kart-${r.cardIndex}`}
                      className="pointer-events-none absolute"
                      style={{
                        left: r.col * cellW,
                        top: r.row * cellH,
                        width: Math.max(1, r.width * cellW),
                        height: Math.max(1, r.height * cellH),
                        background: `${kartRenk(r.cardIndex)}99`,
                        boxShadow: `inset 0 0 0 2px ${kartRenk(r.cardIndex)}`,
                      }}
                    />
                  ))}
                  {loopCiz && (
                    <svg
                      className="pointer-events-none absolute inset-0"
                      width={screenPxW}
                      height={screenPxH}
                      aria-hidden="true"
                    >
                      {regions.flatMap((r) => {
                        const color = kartRenk(r.cardIndex)
                        if (loopAlongX) {
                          if (r.width < 2) return []
                          return Array.from({ length: r.height }, (_, i) => {
                            const y = (r.row + i + 0.5) * cellH
                            const xRight = (r.col + r.width - 0.18) * cellW
                            const xLeft = (r.col + 0.18) * cellW
                            const mid = (xRight + xLeft) / 2
                            return (
                              <g key={`loop-${r.cardIndex}-${i}`}>
                                <line x1={xRight} y1={y} x2={xLeft} y2={y} stroke={color} strokeWidth="2.2" strokeLinecap="round" />
                                {Array.from({ length: r.width - 1 }, (_, k) => {
                                  const x = (r.col + r.width - 1 - k) * cellW
                                  return (
                                    <polygon
                                      key={`ok-${k}`}
                                      points={`${x - 5},${y} ${x + 3},${y - 4} ${x + 3},${y + 4}`}
                                      fill={color}
                                    />
                                  )
                                })}
                                <circle cx={xRight} cy={y} r="3.2" fill="#fff" stroke={color} strokeWidth="1.5" />
                                <circle cx={xLeft} cy={y} r="2.4" fill={color} />
                                {r.width >= 3 && <circle cx={mid} cy={y} r="2.2" fill={color} />}
                              </g>
                            )
                          })
                        }
                        if (r.height < 2) return []
                        return Array.from({ length: r.width }, (_, i) => {
                          const x = (r.col + i + 0.5) * cellW
                          const yBottom = (r.row + r.height - 0.18) * cellH
                          const yTop = (r.row + 0.18) * cellH
                          const mid = (yBottom + yTop) / 2
                          return (
                            <g key={`loopv-${r.cardIndex}-${i}`}>
                              <line x1={x} y1={yBottom} x2={x} y2={yTop} stroke={color} strokeWidth="2.2" strokeLinecap="round" />
                              {Array.from({ length: r.height - 1 }, (_, k) => {
                                const y = (r.row + r.height - 1 - k) * cellH
                                return (
                                  <polygon
                                    key={`ok-${k}`}
                                    points={`${x},${y - 5} ${x - 4},${y + 3} ${x + 4},${y + 3}`}
                                    fill={color}
                                  />
                                )
                              })}
                              <circle cx={x} cy={yBottom} r="3.2" fill="#fff" stroke={color} strokeWidth="1.5" />
                              <circle cx={x} cy={yTop} r="2.4" fill={color} />
                              {r.height >= 3 && <circle cx={x} cy={mid} r="2.2" fill={color} />}
                            </g>
                          )
                        })
                      })}
                    </svg>
                  )}
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundImage: `
                        repeating-linear-gradient(
                          to right,
                          transparent 0,
                          transparent calc(100% / ${nCols} - 1px),
                          rgba(255,255,255,0.16) calc(100% / ${nCols} - 1px),
                          rgba(255,255,255,0.16) calc(100% / ${nCols})
                        ),
                        repeating-linear-gradient(
                          to bottom,
                          transparent 0,
                          transparent calc(100% / ${nRows} - 1px),
                          rgba(255,255,255,0.16) calc(100% / ${nRows} - 1px),
                          rgba(255,255,255,0.16) calc(100% / ${nRows})
                        )
                      `,
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {gaps && (
          <BoslukPaneli
            gaps={gaps}
            cols={nCols}
            rows={nRows}
            panelWmm={panelWmm}
            panelHmm={panelHmm}
            kartPlan={shownPlan}
          />
        )}
      </div>
    </div>
  )
}
