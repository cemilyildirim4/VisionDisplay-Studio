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
import { useLang } from './useLang.js'
import { KOSE_U_ORTA_SOLA, KOSE_DUVAR_DUZELTME } from './featureFlags.js'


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
  const { t } = useLang()
  const n = ekranlar.length
  const duvarM = ekranlar.map((s) => ({ en: Number(s.duvar?.en) || s.wm, boy: Number(s.duvar?.boy) || s.hm }))
  const enBoyM = Math.max(...duvarM.map((d) => d.boy))

  /*
   * ÖLÇEK. Perspektif yakın kenarları büyüttüğü için kaplanan alan duvar
   * toplamından farklı; yaklaşık izdüşüm katsayılarıyla tuvale sığdırılıyor.
   */
  const ucluMu = n === 3
  const PERSPEKTIF_K = ucluMu ? 2.4 : 3
  const enBuyukDuvarM = Math.max(...duvarM.map((d) => d.en))

  /* Her duvarın yeri ve dönüşü: köşe (2 ekran) ya da arka duvar (3 ekran) ortada. */
  const yerlesimFn = (o) =>
    duvarM.map((d, i) => {
      const w = d.en * o
      if (!ucluMu) {
        return i === 0
          ? { sol: -w, origin: 'right bottom', ox: w, donus: 45 }
          : { sol: 0, origin: 'left bottom', ox: 0, donus: -45 }
      }
      const arka = duvarM[1].en * o
      if (i === 0) return { sol: -arka / 2 - w, origin: 'right bottom', ox: w, donus: 90 }
      if (i === 1) return { sol: -arka / 2, origin: 'center bottom', ox: w / 2, donus: 0 }
      return { sol: arka / 2, origin: 'left bottom', ox: 0, donus: -90 }
    })

  /*
   * ÖLÇEK — TAM SIĞDIRMA. Eskiden yaklaşık izdüşüm katsayılarıyla
   * hesaplanıyordu; duvar büyüyünce/uzayınca perspektifte öne gelen
   * kenarlar tasarım alanından taşıyordu. Artık her duvarın köşeleri (ve
   * altındaki ölçü yazısı) tarayıcının perspektif hesabıyla birebir
   * izdüşürülüyor; hepsi alana sığan en büyük ölçek ikiye bölme ile
   * bulunuyor. İnsan silüeti açıksa o da sığıyor (başı kesilmiyor) ve
   * duvarların SOLUNDA, onlarla çakışmadan duruyor.
   */
  const KENAR = 10
  const ETIKET = showMeasurements && !sade ? (KOSE_DUVAR_DUZELTME ? 44 : 30) : 0
  const INSAN_M = 1.8
  const insanEn = (o) => INSAN_M * o * 0.43 + (showMeasurements && !sade ? 44 : 6)
  /*
   * AYAK HİZASI (Rabia): silüetin ayak altı, yanında durduğu duvarın ALT
   * ÇİZGİSİNDE. Silüet 1. duvarın dış (sol) kenarının yanında duruyor;
   * o kenarın alt köşesinin perspektifteki yeri ayak hizası, oradaki
   * perspektif büyütmesi de silüetin boyuna uygulanıyor (aynı derinlikte).
   */
  const disKenar = (o) => {
    const p = enBuyukDuvarM * o * PERSPEKTIF_K
    const pox = enCokW / 2
    const poy = enCokH * 0.45
    const sH = enBoyM * o
    const zemin = (enCokH - sH) / 2 + sH
    const y0 = yerlesimFn(o)[0]
    const sol = pox + y0.sol
    const ox = sol + y0.ox
    const a = (y0.donus * Math.PI) / 180
    const dx = sol - ox
    const xr = ox + dx * Math.cos(a)
    const z = -dx * Math.sin(a)
    const k = p - z > 1 ? p / (p - z) : 1
    return { x: pox + (xr - pox) * k, y: poy + (zemin - poy) * k, k }
  }
  const kutuHesapla = (o) => {
    const p = enBuyukDuvarM * o * PERSPEKTIF_K
    const pox = enCokW / 2
    const poy = enCokH * 0.45
    const sH = enBoyM * o
    const sahneUst = (enCokH - sH) / 2
    const yer = yerlesimFn(o)
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    duvarM.forEach((d, i) => {
      const w = d.en * o
      const h = d.boy * o
      const sol = pox + yer[i].sol
      const ust = sahneUst + sH - h
      const ox = sol + yer[i].ox
      const a = (yer[i].donus * Math.PI) / 180
      for (const x of [sol, sol + w]) {
        const dx = x - ox
        const xr = ox + dx * Math.cos(a)
        const z = -dx * Math.sin(a)
        const s = p - z > 1 ? p / (p - z) : 1e6
        for (const y of [ust, ust + h + ETIKET]) {
          const X = pox + (xr - pox) * s
          const Y = poy + (y - poy) * s
          minX = Math.min(minX, X); maxX = Math.max(maxX, X)
          minY = Math.min(minY, Y); maxY = Math.max(maxY, Y)
        }
      }
    })
    if (insan) {
      const d = disKenar(o)
      minY = Math.min(minY, d.y - INSAN_M * o * d.k)
      maxY = Math.max(maxY, d.y)
      minX = Math.min(minX, minX - insanEn(o * d.k) - 12)
    }
    return { minX, maxX, minY, maxY }
  }
  const sigar = (o) => {
    const b = kutuHesapla(o)
    return b.minX >= KENAR && b.maxX <= enCokW - KENAR && b.minY >= KENAR && b.maxY <= enCokH - KENAR
  }
  let altO = 0
  let ustO = Math.max(1, Math.min(enCokW, enCokH) / Math.max(0.05, Math.min(enBoyM, enBuyukDuvarM)))
  for (let i = 0; i < 32; i++) {
    const orta = (altO + ustO) / 2
    if (sigar(orta)) altO = orta
    else ustO = orta
  }
  const olcek = Math.max(0.01, altO)
  /* İçerik dilimleri WallPreview'in ölçeğinde geliyor; buraya çevriliyor. */
  const k = pxPerM > 0 ? olcek / pxPerM : 1

  const perspektif = enBuyukDuvarM * olcek * PERSPEKTIF_K
  const sahneH = enBoyM * olcek
  /* İnsan duvarların izdüşümünün hemen solunda. */
  const insanSol = (() => {
    if (!insan) return 0
    const p = perspektif
    const pox = enCokW / 2
    const yer = yerlesimFn(olcek)
    let minX = Infinity
    duvarM.forEach((d, i) => {
      const w = d.en * olcek
      const sol = pox + yer[i].sol
      const ox = sol + yer[i].ox
      const a = (yer[i].donus * Math.PI) / 180
      for (const x of [sol, sol + w]) {
        const dx = x - ox
        const xr = ox + dx * Math.cos(a)
        const z = -dx * Math.sin(a)
        const s = p - z > 1 ? p / (p - z) : 1
        minX = Math.min(minX, pox + (xr - pox) * s)
      }
    })
    return Math.max(KENAR, minX - insanEn(olcek * disKenar(olcek).k) - 12)
  })()
  const insanAyak = insan ? disKenar(olcek) : null

  /*
   * EKRANLAR KÖŞEDE BİRLEŞİK (Rabia). Ortada duran ekranlar köşede
   * birbirinden kopuk görünüyordu: köşeye bakan kenar duvarın köşe
   * kenarına yaslanıyor (2 ekranda ikisi de köşede; 3 ekranda yanlar
   * köşede, arka ekran ortada). Hepsi yerden aynı yükseklikte: kenarları
   * köşede hizalı buluşsun.
   */
  /*
   * EKRANLAR AYNI HİZADA: duvar boyları farklıyken kısa duvardaki ekran
   * tavana yaslanıp ötekinden kopuk görünüyordu. Yerden yükseklik, her
   * ekranın kendi duvarına sığdığı en büyük ortak değer.
   */
  const enUzunEkranM = Math.max(...ekranlar.map((s) => s.hm || 0))
  const sigabilen = Math.min(...ekranlar.map((s, i) => duvarM[i].boy - (s.hm || 0)))
  const zemindenM = Math.max(0, Math.min((enBoyM - enUzunEkranM) / 2, sigabilen))
  const yatayYer = (i, wallW, sw) => {
    const kose = ucluMu ? (i === 0 ? 'sag' : i === 2 ? 'sol' : KOSE_U_ORTA_SOLA ? 'sol' : null) : i === 0 ? 'sag' : 'sol'
    if (kose === 'sag') return wallW - sw
    if (kose === 'sol') return 0
    return (wallW - sw) / 2
  }

  const yerlesim = yerlesimFn(olcek)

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
            left: insanSol,
            top: insanAyak.y - 1.8 * olcek * insanAyak.k,
            pointerEvents: 'none',
          }}
        >
          <HumanSilhouette height={1.8 * olcek * insanAyak.k} showMeasure={showMeasurements && !sade} />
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
                /* İki duvar da düz beyaz (Rabia): gölge farkı kaldırıldı, kenar çizgisi duruyor. */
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
                  solKirim={KOSE_DUVAR_DUZELTME ? 0 : s.solKirim || 0}
                  sagKirim={KOSE_DUVAR_DUZELTME ? 0 : s.sagKirim || 0}
                  {...icerik}
                />
              </div>
              {showMeasurements && !sade && KOSE_DUVAR_DUZELTME && (() => {
                /*
                 * YAZI DUVARIN ENİNE SIĞIYOR: dar duvarda ad ve ölçü iki
                 * satıra iniyor, gerekirse harf küçülüyor; köşede komşu
                 * duvarın yazısıyla çakışmıyor.
                 */
                const ad = t('kose.duvarEtiket').replace('{n}', s.sira || i + 1)
                const olcu = `${Math.round(d.en * 100)} × ${Math.round(d.boy * 100)} cm`
                const tek = `${ad} · ${olcu}`
                const kullan = wallW * 0.9
                const tekSigar = tek.length * 13 * 0.58 <= kullan
                const uzun = Math.max(ad.length, olcu.length)
                const boyut = tekSigar ? 13 : Math.max(9, Math.min(13, kullan / (uzun * 0.58)))
                return (
                  <div
                    data-pdf-olcu
                    style={{
                      position: 'absolute',
                      left: wallW * 0.05,
                      width: wallW * 0.9,
                      top: wallH + 8,
                      textAlign: 'center',
                      fontSize: boyut,
                      lineHeight: 1.25,
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                    }}
                    className="text-neutral-700 dark:text-neutral-200"
                  >
                    {tekSigar ? tek : (
                      <>
                        <div>{ad}</div>
                        <div>{olcu}</div>
                      </>
                    )}
                  </div>
                )
              })()}
              {showMeasurements && !sade && !KOSE_DUVAR_DUZELTME && (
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
                  {`${t('kose.duvarEtiket').replace('{n}', s.sira || i + 1)} · ${Math.round(d.en * 100)} × ${Math.round(d.boy * 100)} cm`}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
