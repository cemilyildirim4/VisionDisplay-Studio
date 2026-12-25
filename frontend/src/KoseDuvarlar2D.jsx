/**
 * KÖŞE DUVARLAR — HER EKRAN KENDİ DUVARINDA, DUVARLAR 90° İLE AYRILIYOR.
 *
 * Rabia: "her led ekran kendi duvarında olacak ve duvarda 90 dereceyle
 * ayrılmış olacak." L/U birleşiminden farkı: ekranlar birbirine yapışık
 * değil; her biri kendi duvarının ortasında duruyor, duvarlar da oda
 * köşesinde 90° ile buluşuyor (içeriden bakış).
 *
 *   2 ekran: iki duvar köşede buluşuyor, köşe tam karşıda.
 *   3 ekran: sol duvar, arka duvar, sağ duvar (U oda).
 *
 * Çizim tarayıcının kendi 3B dönüşümüyle (preserve-3d), Birlesim2D ile
 * aynı yol. Ölçü gerçek: duvarın ve ekranın eni/boyu kendi metresinden.
 */
import { Screen, HumanSilhouette } from './WallPreview.jsx'


export default function KoseDuvarlar2D({
  ekranlar,
  pxPerM,
  enCokW,
  enCokH,
  model,
  resolution,
  content,
  contentUrl,
  hideRegions,
  sade,
  curveAmount,
  onEkranSec,
  seciliEkranId,
  showMeasurements = true,
  /* "Mekân yok"ta 1,80 m insan silüeti — köşe duvarlarda da ölçek görünsün. */
  insan = false,
}) {
  const n = ekranlar.length
  const duvarM = ekranlar.map((s) => ({ en: Number(s.duvar?.en) || s.wm, boy: Number(s.duvar?.boy) || s.hm }))
  const enBoyM = Math.max(...duvarM.map((d) => d.boy))

  /*
   * ÖLÇEK. Perspektif yakın kenarları büyüttüğü için kaplanan alan duvar
   * toplamından farklı; yaklaşık izdüşüm katsayılarıyla tuvale sığdırılıyor.
   */
  const ucluMu = n === 3
  const gorunenEnM = ucluMu
    ? duvarM[1].en * 1.75
    : (duvarM[0].en + duvarM[1].en) * Math.SQRT1_2 * 1.3
  const gorunenBoyM = enBoyM * (ucluMu ? 1.6 : 1.35)
  const olcek = Math.min(enCokW / gorunenEnM, enCokH / gorunenBoyM)
  /* İçerik dilimleri WallPreview'in ölçeğinde geliyor; buraya çevriliyor. */
  const k = pxPerM > 0 ? olcek / pxPerM : 1

  const enBuyukDuvarPx = Math.max(...duvarM.map((d) => d.en)) * olcek
  const perspektif = enBuyukDuvarPx * (ucluMu ? 2.4 : 3)
  const sahneH = enBoyM * olcek

  /*
   * EKRANLAR KÖŞEDE BİRLEŞİK (Rabia). Ortada duran ekranlar köşede
   * birbirinden kopuk görünüyordu: köşeye bakan kenar duvarın köşe
   * kenarına yaslanıyor (2 ekranda ikisi de köşede; 3 ekranda yanlar
   * köşede, arka ekran ortada). Hepsi yerden aynı yükseklikte: kenarları
   * köşede hizalı buluşsun.
   */
  const enUzunEkranM = Math.max(...ekranlar.map((s) => s.hm || 0))
  const zemindenM = Math.max(0, (enBoyM - enUzunEkranM) / 2)
  const yatayYer = (i, wallW, sw) => {
    const kose = ucluMu ? (i === 0 ? 'sag' : i === 2 ? 'sol' : null) : i === 0 ? 'sag' : 'sol'
    if (kose === 'sag') return wallW - sw
    if (kose === 'sol') return 0
    return (wallW - sw) / 2
  }

  /* Her duvarın yeri ve dönüşü: köşe (2 ekran) ya da arka duvar (3 ekran) ortada. */
  const yerlesim = duvarM.map((d, i) => {
    const w = d.en * olcek
    if (!ucluMu) {
      return i === 0
        ? { sol: -w, origin: 'right bottom', donus: 45 }
        : { sol: 0, origin: 'left bottom', donus: -45 }
    }
    const arka = duvarM[1].en * olcek
    if (i === 0) return { sol: -arka / 2 - w, origin: 'right bottom', donus: 90 }
    if (i === 1) return { sol: -arka / 2, origin: 'center bottom', donus: 0 }
    return { sol: arka / 2, origin: 'left bottom', donus: -90 }
  })

  return (
    <div
      data-kose-duvarlar
      style={{
        width: enCokW,
        height: enCokH,
        position: 'relative',
        perspective: perspektif,
        perspectiveOrigin: '50% 45%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {insan && (
        <div
          style={{
            position: 'absolute',
            left: Math.max(4, enCokW * 0.04),
            top: (enCokH + sahneH) / 2 - 1.8 * olcek,
            pointerEvents: 'none',
          }}
        >
          <HumanSilhouette height={1.8 * olcek} showMeasure={showMeasurements && !sade} />
        </div>
      )}
      <div style={{ position: 'relative', width: 0, height: sahneH, transformStyle: 'preserve-3d' }}>
        {ekranlar.map((s, i) => {
          const d = duvarM[i]
          const wallW = d.en * olcek
          const wallH = d.boy * olcek
          const y = yerlesim[i]
          const sw = s.wm * olcek
          const sh = s.hm * olcek
          const ip = s.icerikProp || {}
          const icerik = {
            ...ip,
            spanW: (ip.spanW ?? s.wPx) * k,
            spanH: (ip.spanH ?? s.hPx) * k,
            offsetX: (ip.offsetX || 0) * k,
            offsetY: (ip.offsetY || 0) * k,
          }
          const secili = seciliEkranId != null && s.id === seciliEkranId
          return (
            <div
              key={s.id ?? i}
              data-kose-duvar={i + 1}
              className={sade ? 'bg-white dark:bg-[#dfe3e9]' : 'bg-white dark:bg-[#dfe3e9] outline-1 outline-solid -outline-offset-1 outline-neutral-300 dark:outline-[#9aa2ae]'}
              style={{
                position: 'absolute',
                left: y.sol,
                top: sahneH - wallH,
                width: wallW,
                height: wallH,
                transformOrigin: y.origin,
                transform: `rotateY(${y.donus}deg)`,
                /* Duvarın gölgeli yüzü: yan duvarlar biraz koyu. */
                boxShadow: y.donus ? `inset 0 0 0 9999px rgba(20,30,45,${ucluMu ? 0.06 : i === 0 ? 0.04 : 0.08})` : undefined,
              }}
            >
              <div
                role={onEkranSec ? 'button' : undefined}
                tabIndex={onEkranSec ? 0 : undefined}
                aria-label={`${s.sira || i + 1}. ekran`}
                onClick={onEkranSec ? () => onEkranSec(s.id) : undefined}
                onKeyDown={onEkranSec ? (e) => (e.key === 'Enter' || e.key === ' ') && onEkranSec(s.id) : undefined}
                style={{
                  position: 'absolute',
                  left: yatayYer(i, wallW, sw),
                  top: Math.max(0, wallH - zemindenM * olcek - sh),
                  width: sw,
                  height: sh,
                  cursor: onEkranSec ? 'pointer' : undefined,
                  outline: secili && !sade ? '2px solid rgba(37,99,235,0.85)' : undefined,
                  outlineOffset: 2,
                }}
              >
                <Screen
                  wPx={sw}
                  hPx={sh}
                  cols={s.cols}
                  rows={s.rows}
                  type={s.type}
                  resolution={resolution}
                  model={model}
                  content={s.content || content}
                  contentUrl={s.content ? s.contentUrl || null : contentUrl}
                  hideRegions={hideRegions}
                  sade={sade}
                  curveAmount={s.curveAmount ?? curveAmount}
                  leftCols={s.leftCols}
                  rightCols={s.rightCols}
                  lYon={s.lYon}
                  solKirim={s.solKirim || 0}
                  sagKirim={s.sagKirim || 0}
                  {...icerik}
                />
              </div>
              {showMeasurements && !sade && (
                <div
                  data-pdf-olcu
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: wallH + 8,
                    textAlign: 'center',
                    fontSize: 13,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                  }}
                  className="text-neutral-700 dark:text-neutral-200"
                >
                  {`${s.sira || i + 1}. duvar · ${Math.round(d.en * 100)} × ${Math.round(d.boy * 100)} cm`}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
