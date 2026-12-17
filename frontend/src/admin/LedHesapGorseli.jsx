import { useLayoutEffect, useRef, useState } from 'react'
import { LED_GRADIENT, ledDotSize } from '../content.js'
import LedDotsCanvas from '../LedDotsCanvas.jsx'
import { varlik } from '../varlik.js'
import { fitPreview, fmtNum } from './adminCalculations.js'

const HUMAN_M = 1.8

function Olcu({ children, muted }) {
  return (
    <span
      className={`rounded-lg px-2 py-0.5 text-[12px] font-semibold tabular-nums leading-none whitespace-nowrap ${
        muted
          ? 'bg-neutral-400 text-white dark:bg-neutral-200 dark:text-neutral-900'
          : 'bg-neutral-800 text-white dark:bg-neutral-100 dark:text-neutral-900'
      }`}
    >
      {children}
    </span>
  )
}

/**
 * Konfigüratörde 1. ekran kartının altındaki hesaplama görselinin büyüğü:
 * duvar kutusu, kapalı LED yüzeyi, kabin ızgarası, ölçü ve insan silüeti.
 */
export default function LedHesapGorseli({
  wallW,
  wallH,
  screenW,
  screenH,
  cols,
  rows,
  overflow = false,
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
  const showHuman = Number.isFinite(wh) && wh >= HUMAN_M

  const fit = fitPreview({ wallW: ww, wallH: wh, boxW: box.w, boxH: box.h, pad: 72 })
  const px = fit?.pxPerM || 0
  const wallPxW = fit?.wallPxW || 0
  const wallPxH = fit?.wallPxH || 0
  const screenPxW = sw > 0 && px ? sw * px : 0
  const screenPxH = sh > 0 && px ? sh * px : 0
  const left = (wallPxW - screenPxW) / 2
  const top = (wallPxH - screenPxH) / 2
  const dots = screenPxW > 8 && screenPxH > 8 ? ledDotSize(screenPxW / nCols, screenPxH / nRows) : null
  const humanH = showHuman && px ? HUMAN_M * px : 0
  const humanW = humanH * (518 / 1215)

  return (
    <div>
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
        style={{ minHeight: 520, height: 'min(72vh, 680px)' }}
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
              transform: `translate(calc(-50% + ${showHuman ? humanW / 2 + 12 : 0}px), -50%)`,
            }}
          >
            {showHuman && (
              <div
                className="pointer-events-none absolute"
                style={{
                  left: -(humanW + 28),
                  bottom: 0,
                  width: humanW,
                  height: humanH,
                }}
              >
                <img
                  src={varlik('human.png')}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                  style={{
                    position: 'absolute',
                    height: humanH / (1215 / 1536),
                    width: (humanH / (1215 / 1536)) * (1024 / 1536),
                    maxWidth: 'none',
                    left: -((humanH / (1215 / 1536)) * (1024 / 1536) * (232 / 1024)),
                    bottom: -((humanH / (1215 / 1536)) * (183 / 1536)),
                    display: 'block',
                  }}
                />
              </div>
            )}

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
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 w-px"
                  style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.10), rgba(255,255,255,0.02))' }}
                />
                <div
                  className="pointer-events-none absolute inset-y-0 right-0 w-px"
                  style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02))' }}
                />
              </div>
            </div>

            <div
              className="pointer-events-none absolute flex justify-center"
              style={{ left: Math.max(0, left), top: -36, width: Math.max(1, screenPxW) }}
            >
              <Olcu>{fmtNum(sw)} m</Olcu>
            </div>
            <div
              className="pointer-events-none absolute flex items-center"
              style={{
                left: left + screenPxW + 10,
                top: Math.max(0, top),
                height: Math.max(1, screenPxH),
              }}
            >
              <Olcu>{fmtNum(sh)} m</Olcu>
            </div>
            {Math.abs(ww - sw) > 0.02 && (
              <div
                className="pointer-events-none absolute flex justify-center"
                style={{ left: 0, top: -62, width: wallPxW }}
              >
                <Olcu muted>duvar {fmtNum(ww)} m</Olcu>
              </div>
            )}
            {Math.abs(wh - sh) > 0.02 && (
              <div
                className="pointer-events-none absolute flex items-center"
                style={{ left: wallPxW + 10, top: 0, height: wallPxH }}
              >
                <Olcu muted>duvar {fmtNum(wh)} m</Olcu>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
