/**
 * ŞEHİR MEYDANI — park meydanı fotoğrafı + ortada zemine basan taş duvar.
 *
 * Kamera hesabı meydanKamera.js'te (ufuk, 1,6 m göz hizası, yakınlaşma sınırı).
 * Burada yalnızca çizim var:
 *   • Fotoğraf tek oranla ölçekli; esnetilmiyor.
 *   • Duvar: tek parça açık gri taş, hafif doku, üstten alta hafif koyulaşma,
 *     üst kenarda ince ışık çizgisi. Panel/kare çizgisi yok.
 *   • Kaide: 25 cm, duvardan koyu, öne ve yanlara 8 cm taşıyor, üst yüzü görünüyor.
 *   • Zemine temas gölgesi ve ekranın duvara düşen hafif ışığı.
 *   • L tipinde dönen yan duvar da aynı taş + kaideyle, köşede birleşerek.
 */

import { koseDonusumu } from './homografi.js'
import { KAMERA_M, KAIDE_M, KAIDE_TASMA_M } from './meydanKamera.js'
import { useLang } from './useLang.js'

/* Taşın hafif dokusu: gri gürültü, düşük opaklık. */
const DOKU =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.35 0 0 0 0 0.35 0 0 0 0 0.34 0 0 0 0.22 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"
const DOKU_IRI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='520' height='520'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.012' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 0.3 0 0 0 0 0.3 0 0 0 0 0.29 0 0 0 0.12 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23m)'/%3E%3C/svg%3E\")"

const DUVAR_ZEMIN = 'linear-gradient(180deg, #b9b8b4 0%, #acaba7 40%, #9c9b97 75%, #908f8b 100%)'
const KAIDE_ON = 'linear-gradient(180deg, #7f7d79 0%, #75736f 50%, #6a6865 100%)'
const KAIDE_UST = '#928f8a'

const tas = (zemin) => ({
  backgroundImage: `${DOKU}, ${DOKU_IRI}, ${zemin}`,
  backgroundSize: '220px 220px, 520px 520px, 100% 100%',
})

function basamakDortgeni([solUst, sagUst, sagAlt, solAlt], oran) {
  const uzat = (ust, alt) => ({ x: alt.x + (alt.x - ust.x) * oran, y: alt.y + (alt.y - ust.y) * oran })
  return [solAlt, sagAlt, uzat(sagUst, sagAlt), uzat(solUst, solAlt)]
}

function Dortgen({ koseler, stil, isik = 1, ad }) {
  const w = 240
  const h = 240
  const d = koseDonusumu(w, h, koseler)
  if (!d) return null
  return (
    <div
      key={ad}
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: w,
        height: h,
        transform: d,
        transformOrigin: '0 0',
        filter: isik !== 1 ? `brightness(${isik})` : undefined,
        ...stil,
      }}
    />
  )
}

/*
 * MEYDAN SÜSLERİ (Rabia, 25 Ara 2026): sahne boş durmasın.
 * Gerçek ölçüde, ekranın iki yanında, ekran kenarından 2–4 m uzakta ve
 * duvar hizasından 1 m önde: 4 m sokak lambası, 1,8 m bank (oturma 45 cm),
 * saksıda ağaççık. Ekranın önünü kapatmıyorlar.
 */
function Sus({ tip, x, zemin, s, ayna }) {
  const m = (v) => v * s
  const koyu = '#2a2f37'
  const golge = (w) => (
    <ellipse cx={0} cy={0} rx={m(w)} ry={Math.max(2, m(w) * 0.16)} fill="rgba(10,12,20,0.28)" />
  )
  let govde = null
  if (tip === 'lamba') {
    govde = (
      <>
        {golge(0.45)}
        <rect x={-m(0.17)} y={-m(0.35)} width={m(0.34)} height={m(0.35)} rx={m(0.04)} fill={koyu} />
        <rect x={-m(0.06)} y={-m(3.9)} width={m(0.12)} height={m(3.6)} fill="#343a44" />
        <rect x={-m(0.03)} y={-m(3.9)} width={m(0.02)} height={m(3.6)} fill="rgba(255,255,255,0.18)" />
        <path d={`M0 ${-m(3.85)} Q ${m(0.05)} ${-m(4.05)} ${m(0.42)} ${-m(4.0)}`} stroke="#343a44" strokeWidth={m(0.06)} fill="none" />
        <circle cx={m(0.45)} cy={-m(3.86)} r={m(0.5)} fill="url(#lambaIsik)" />
        <rect x={m(0.3)} y={-m(4.04)} width={m(0.3)} height={m(0.12)} rx={m(0.03)} fill={koyu} />
        <rect x={m(0.33)} y={-m(3.93)} width={m(0.24)} height={m(0.12)} fill="#fff1c9" />
      </>
    )
  } else if (tip === 'bank') {
    govde = (
      <>
        {golge(1.0)}
        <rect x={-m(0.8)} y={-m(0.45)} width={m(0.06)} height={m(0.45)} fill={koyu} />
        <rect x={m(0.74)} y={-m(0.45)} width={m(0.06)} height={m(0.45)} fill={koyu} />
        <rect x={-m(0.9)} y={-m(0.47)} width={m(1.8)} height={m(0.06)} rx={m(0.015)} fill="#8a5a36" />
        <rect x={-m(0.9)} y={-m(0.47)} width={m(1.8)} height={m(0.015)} fill="rgba(255,255,255,0.22)" />
        <rect x={-m(0.78)} y={-m(0.86)} width={m(0.05)} height={m(0.4)} fill={koyu} />
        <rect x={m(0.73)} y={-m(0.86)} width={m(0.05)} height={m(0.4)} fill={koyu} />
        <rect x={-m(0.9)} y={-m(0.84)} width={m(1.8)} height={m(0.1)} rx={m(0.015)} fill="#7d5131" />
        <rect x={-m(0.9)} y={-m(0.68)} width={m(1.8)} height={m(0.1)} rx={m(0.015)} fill="#7d5131" />
      </>
    )
  } else {
    govde = (
      <>
        {golge(0.42)}
        <rect x={-m(0.06)} y={-m(1.7)} width={m(0.08)} height={m(1.3)} fill="#5a4230" />
        <circle cx={0} cy={-m(1.85)} r={m(0.5)} fill="#2f6b34" />
        <circle cx={-m(0.22)} cy={-m(1.72)} r={m(0.32)} fill="#3a7d3e" />
        <circle cx={m(0.2)} cy={-m(2.05)} r={m(0.3)} fill="#4a8f47" />
        <circle cx={m(0.12)} cy={-m(1.66)} r={m(0.22)} fill="#285e2d" />
        <path d={`M${-m(0.32)} ${-m(0.5)} L${m(0.32)} ${-m(0.5)} L${m(0.26)} 0 L${-m(0.26)} 0 Z`} fill="#8d8a85" />
        <rect x={-m(0.34)} y={-m(0.55)} width={m(0.68)} height={m(0.07)} fill="#a19e98" />
      </>
    )
  }
  return <g transform={`translate(${x} ${zemin})${ayna ? ' scale(-1 1)' : ''}`}>{govde}</g>
}

export default function MeydanPark({
  sahne,
  kam,
  tuvalW,
  tuvalH,
  duvarWm,
  duvarHm,
  ekranWpx = 0,
  ekranHpx = 0,
  kayma = null,
  duvarKosesi = null,
  olcuGoster = false,
}) {
  const { t } = useLang()
  const P = kam.pxPerM
  /* Göz yüksekliği kameradan (ekranın ortası); eski kayıtta 1,6 m. */
  const gozM = kam.kameraM ?? KAMERA_M
  const wW = duvarWm * P
  const wH = duvarHm * P
  const sol = tuvalW / 2 - wW / 2
  const ust = tuvalH / 2 - wH / 2
  const alt = ust + wH

  /* Kaidenin ön yüzü 8 cm daha yakın: biraz büyük ve aşağıda görünüyor. */
  /* Yakın kamerada kaidenin üst yüzü derin görünüp ~20 cm taşıyordu; 8 cm'de kalsın. */
  const D = Math.max(4, kam.mesafeM)
  const Pon = (P * D) / Math.max(0.2, D - KAIDE_TASMA_M)
  const yariArka = (duvarWm / 2 + KAIDE_TASMA_M) * P
  const yariOn = (duvarWm / 2 + KAIDE_TASMA_M) * Pon
  const onUst = Math.max(alt + 1.5, kam.ufukY + (gozM - KAIDE_M) * Pon)
  const onAlt = kam.ufukY + gozM * Pon
  const cx = tuvalW / 2

  /* Ekranın duvara düşen ışığı (duvarın içinde kırpılıyor). */
  const ekranX = tuvalW / 2 + (kayma?.x || 0) - sol
  const ekranY = tuvalH / 2 + (kayma?.y || 0) - ust
  const isikW = ekranWpx * 1.7 + 40
  const isikH = ekranHpx * 1.9 + 40

  const yan = duvarKosesi?.koseler?.length === 4 ? duvarKosesi : null
  const yanParcalar = yan
    ? [yan.koseler, ...((yan.yay?.dilimler || []).map((d) => d.koseler))]
    : []
  const kaideOran = duvarHm > 0 ? KAIDE_M / duvarHm : 0

  return (
    <>
      <img
        src={sahne.dosya}
        alt=""
        draggable={false}
        style={{
          position: 'absolute',
          left: kam.foto.sol,
          top: kam.foto.ust,
          width: kam.foto.w,
          height: kam.foto.h,
          maxWidth: 'none',
        }}
      />

      {/* Süs öğeleri: duvarın 1 m önünde, iki yanda. */}
      {(() => {
        const dS = Math.max(1, D - 1)
        const s = (P * D) / dS
        const zemin = kam.ufukY + gozM * s
        const yari = Math.max(duvarWm / 2 + KAIDE_TASMA_M, kam.yariM || 0)
        const ogeler = [
          { tip: 'agac', m: yari + 2.0 },
          { tip: 'bank', m: yari + 3.1 },
          { tip: 'lamba', m: yari + 4.2 },
        ]
        return (
          <svg aria-hidden="true" className="absolute inset-0" width={tuvalW} height={tuvalH} style={{ overflow: 'visible', pointerEvents: 'none' }}>
            <defs>
              <radialGradient id="lambaIsik">
                <stop offset="0%" stopColor="rgba(255,236,180,0.55)" />
                <stop offset="100%" stopColor="rgba(255,236,180,0)" />
              </radialGradient>
            </defs>
            {[-1, 1].flatMap((yon) =>
              ogeler.map((o) => (
                <Sus key={`${o.tip}${yon}`} tip={o.tip} x={cx + yon * o.m * s} zemin={zemin} s={s} ayna={yon < 0} />
              )),
            )}
          </svg>
        )
      })()}

      {/* Zemine temas gölgesi — kaidenin dibinde, yumuşak. */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: cx - yariOn * 1.02,
          top: onAlt - Math.max(3, 0.05 * P),
          width: yariOn * 2.04,
          height: Math.max(10, 0.32 * P),
          background:
            'radial-gradient(50% 50% at 50% 30%, rgba(10,12,20,0.55) 0%, rgba(10,12,20,0.25) 50%, rgba(10,12,20,0) 100%)',
          filter: `blur(${Math.max(2, 0.04 * P)}px)`,
        }}
      />

      {/* Kaide: üst yüz + ön yüz (MEKAN_PERVAZ_YOK ile KAIDE_M = 0 → çizilmiyor). */}
      {KAIDE_M > 0 && (<>
      <svg aria-hidden="true" className="absolute inset-0" width={tuvalW} height={tuvalH} style={{ overflow: 'visible' }}>
        <polygon
          points={`${cx - yariArka},${alt} ${cx + yariArka},${alt} ${cx + yariOn},${onUst} ${cx - yariOn},${onUst}`}
          fill={KAIDE_UST}
        />
      </svg>
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: cx - yariOn,
          top: onUst,
          width: yariOn * 2,
          height: Math.max(2, onAlt - onUst),
          ...tas(KAIDE_ON),
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28)',
        }}
      />
      </>)}

      {/* Duvar. */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: sol,
          top: ust,
          width: wW,
          height: wH,
          overflow: 'hidden',
          ...tas(DUVAR_ZEMIN),
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.85), inset 0 2px 0 rgba(255,255,255,0.25), inset 0 -6px 10px -6px rgba(0,0,0,0.25)',
        }}
      >
        {ekranWpx > 0 && ekranHpx > 0 && !yan && (
          <div
            style={{
              position: 'absolute',
              left: ekranX - isikW / 2,
              top: ekranY - isikH / 2,
              width: isikW,
              height: isikH,
              background:
                'radial-gradient(50% 50% at 50% 50%, rgba(220,232,255,0.42) 0%, rgba(220,232,255,0.16) 45%, rgba(220,232,255,0) 100%)',
              mixBlendMode: 'screen',
            }}
          />
        )}
      </div>

      {/* L tipinde dönen yan duvar ve onun kaidesi — köşede birleşiyor. */}
      {kaideOran > 0 && yanParcalar.map((q, i) => (
        <Dortgen key={`yk${i}`} ad={`yk${i}`} koseler={basamakDortgeni(q, kaideOran)} stil={tas(KAIDE_ON)} isik={0.85} />
      ))}
      {yanParcalar.map((q, i) => (
        <Dortgen key={`y${i}`} ad={`y${i}`} koseler={q} stil={tas(DUVAR_ZEMIN)} isik={0.8 - (0.1 * i) / Math.max(1, yanParcalar.length)} />
      ))}

      {olcuGoster && (
        <span
          style={{
            position: 'absolute',
            left: Math.max(54, sol),
            top: Math.max(14, ust - 16),
            transform: 'translate(0, -50%)',
            fontSize: 8.5,
            fontWeight: 500,
            lineHeight: 1,
            padding: '3px 7px',
            borderRadius: 999,
            whiteSpace: 'nowrap',
            background: 'rgba(17,20,26,0.42)',
            backdropFilter: 'blur(3px)',
            WebkitBackdropFilter: 'blur(3px)',
            color: 'rgba(255,255,255,0.86)',
            letterSpacing: '0.03em',
          }}
        >
          {`${t('meydan.duvar')} ${Math.round(duvarWm * 100)} × ${Math.round(duvarHm * 100)} cm`}
        </span>
      )}
    </>
  )
}
