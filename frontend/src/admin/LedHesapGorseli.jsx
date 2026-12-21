import { useLayoutEffect, useRef, useState } from 'react'
import { LED_GRADIENT, ledDotSize } from '../content.js'
import LedDotsCanvas from '../LedDotsCanvas.jsx'
import { fitPreview, fmtMm, fmtWh, wallGapsMm } from './adminCalculations.js'

function OlcuKarti({ baslik, metre, mm, ekstra }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 dark:border-[#2c333f] dark:bg-[#121821]">
      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
        {baslik}
      </div>
      <div className="mt-1 text-lg font-semibold tabular-nums text-neutral-900 dark:text-neutral-50">
        {metre}
      </div>
      <div className="mt-0.5 text-sm tabular-nums text-neutral-600 dark:text-neutral-300">{mm}</div>
      {ekstra}
    </div>
  )
}

/**
 * Duvar + LED önizlemesi. Ölçüler görselin altında, sıkışmadan.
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
}) {
  const boxRef = useRef(null)
  const [box, setBox] = useState({ w: 0, h: 0 })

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
  const nCols = Math.max(1, Number(cols) || 1)
  const nRows = Math.max(1, Number(rows) || 1)
  const gaps = measure || wallGapsMm(ww, wh, sw, sh)
  const drawW = gaps ? gaps.wallWmm / 1000 : ww
  const drawH = gaps ? gaps.wallHmm / 1000 : wh
  const drawSw = gaps ? gaps.screenWmm / 1000 : sw
  const drawSh = gaps ? gaps.screenHmm / 1000 : sh

  const fit = fitPreview({ wallW: drawW, wallH: drawH, boxW: box.w, boxH: box.h, pad: 36 })
  const px = fit?.pxPerM || 0
  const wallPxW = fit?.wallPxW || 0
  const wallPxH = fit?.wallPxH || 0
  const screenPxW = drawSw > 0 && px ? Math.min(drawSw * px, wallPxW) : 0
  const screenPxH = drawSh > 0 && px ? Math.min(drawSh * px, wallPxH) : 0
  const left = (wallPxW - screenPxW) / 2
  const top = (wallPxH - screenPxH) / 2
  const dots = screenPxW > 8 && screenPxH > 8 ? ledDotSize(screenPxW / nCols, screenPxH / nRows) : null

  const duvarYazi = gaps ? fmtWh(gaps.wallWmm, gaps.wallHmm) : null
  const ledYazi = gaps ? fmtWh(gaps.screenWmm, gaps.screenHmm) : null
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
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
          1. ekran
        </span>
        <span className="text-[12.5px] tabular-nums text-neutral-500 dark:text-neutral-400">
          {nCols} × {nRows} kabin
        </span>
      </div>
      <div
        ref={boxRef}
        className="relative w-full overflow-hidden rounded-xl border border-neutral-200 bg-[#e8edf4] dark:border-[#2c333f] dark:bg-[#0f141c]"
        style={{ minHeight: 420, height: 'min(58vh, 560px)' }}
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
            <div className="relative h-full w-full border border-neutral-300 bg-white dark:border-[#9aa2ae] dark:bg-[#e7ebf1]">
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

      {gaps && duvarYazi && ledYazi && (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <OlcuKarti baslik="Duvar" metre={duvarYazi.m} mm={duvarYazi.mm} />
          <OlcuKarti
            baslik="LED ekran"
            metre={ledYazi.m}
            mm={ledYazi.mm}
            ekstra={
              <div className="mt-1 text-xs tabular-nums text-neutral-500 dark:text-neutral-400">
                {nCols} × {nRows} kabin
              </div>
            }
          />
          <OlcuKarti
            baslik="Duvar ile ekran arasındaki boşluk"
            metre={`yatay ${fmtMm(gaps.leftoverWmm)} · dikey ${fmtMm(gaps.leftoverHmm)}`}
            mm={`sol ${fmtMm(gaps.leftMm)} · sağ ${fmtMm(gaps.rightMm)} · üst ${fmtMm(gaps.topMm)} · alt ${fmtMm(gaps.bottomMm)}`}
            ekstra={
              <div className="mt-1 text-xs tabular-nums text-neutral-500 dark:text-neutral-400">
                {gaps.screenWmm} + {gaps.leftoverWmm} = {gaps.wallWmm} mm · {gaps.screenHmm} + {gaps.leftoverHmm} = {gaps.wallHmm} mm
              </div>
            }
          />
        </div>
      )}
    </div>
  )
}
