/**
 * KİOSK GÖVDESİ — ÜÇ BOYUTLU.
 *
 * Düz çizim (bkz. KioskGovde) gövdeyi ekranın etrafına bir levha gibi
 * koyuyordu: döndürüldüğünde arkasında hiçbir şey olmadığı görülüyor,
 * kiosk kâğıttan kesilmiş gibi duruyordu.
 *
 * Buradaki gövde bir PRİZMA: katalogdaki her parça, derinliği boyunca
 * geriye doğru uzatılıyor. Üç yüz takımı çiziliyor:
 *
 *   ÖN   — parçanın kendi şekli, z = 0 düzleminde
 *   ARKA — aynı şekil, z = −derinlik
 *   YAN  — parçanın her KENARI için bir dikdörtgen, ön yüzden arka yüze
 *
 * NEDEN CSS 3B, 3B MOTOR DEĞİL. Tasarımın birleşimi ve fotoğraftaki
 * yerleşimi de tarayıcının kendi 3B dönüşümüyle çiziliyor (bkz.
 * Birlesim2D, FotoYerlesim3D). Kiosk da aynı sahnede durduğu için aynı
 * yolu kullanıyor: perspektif, ölçek ve derinlik sırası ötekilerle
 * kendiliğinden tutuyor. Ayrı bir motor iki ayrı perspektif demekti.
 *
 * KENAR YÜZÜNÜN YERLEŞİMİ. A'dan B'ye giden bir kenarın yan yüzü,
 * genişliği |AB| ve yüksekliği derinlik olan bir dikdörtgen. Köşesi A'ya
 * taşınıyor, kenarın açısı kadar döndürülüyor (rotateZ), sonra
 * rotateX(−90°) ile arkaya yatırılıyor: yüksekliği artık −Z yönünde,
 * yani gövdenin içine doğru gidiyor.
 *
 * IŞIK. Tek bir ışık yönü varsayılıyor: ön yüz kendi rengiyle, yan
 * yüzler biraz koyu, arka yüz en koyu. Gerçek bir gölgelendirme değil;
 * amacı kutunun hangi yüzünün nereye baktığını okutmak.
 */

import { kioskDerinligi } from './kioskModelleri.js'
import { govdeSinirlari } from './KioskGovde.jsx'

/* Yan ve arka yüzün ön yüze göre parlaklığı. */
const YAN_CARPAN = 0.72
const ARKA_CARPAN = 0.5

/* Yayın (kavisli kapak) kenarı kaç parçaya bölünüyor. */
const YAY_ADIM = 10

/** '#rrggbb' rengini parlaklıkla çarpıyor; tanımadığı biçimi olduğu gibi bırakıyor. */
function koyult(renk, carpan) {
  if (typeof renk !== 'string') return renk
  const m = /^#([0-9a-f]{6})$/i.exec(renk.trim())
  if (!m) return renk
  const s = parseInt(m[1], 16)
  const k = (v) => Math.max(0, Math.min(255, Math.round(v * carpan)))
  return `rgb(${k((s >> 16) & 255)},${k((s >> 8) & 255)},${k(s & 255)})`
}

/**
 * Parçanın ön yüzünün köşeleri — birim koordinatta, sırayla.
 * Dikdörtgen dört köşe, yamuk kendi noktaları, yay ise eğrisinden
 * örneklenmiş bir çokgen.
 */
function parcaCokgeni(q) {
  if (q.tur === 'yamuk' && Array.isArray(q.nokta)) {
    return q.nokta.map(([x, y]) => ({ x, y }))
  }
  if (q.tur === 'yay') {
    const x0 = q.x
    const x1 = q.x + q.en
    const y0 = q.y
    const y1 = q.y + q.boy
    /* Çizimdeki eğrinin aynısı (bkz. KioskGovde): iki ucu alçak Bezier. */
    const kx = (x0 + x1) / 2
    const ky = y0 - (y1 - y0) * 0.8
    const nokta = []
    for (let i = 0; i <= YAY_ADIM; i++) {
      const t = i / YAY_ADIM
      const u = 1 - t
      nokta.push({ x: u * u * x0 + 2 * u * t * kx + t * t * x1, y: u * u * y1 + 2 * u * t * ky + t * t * y1 })
    }
    return nokta
  }
  return [
    { x: q.x, y: q.y },
    { x: q.x + q.en, y: q.y },
    { x: q.x + q.en, y: q.y + q.boy },
    { x: q.x, y: q.y + q.boy },
  ]
}

/**
 * @param {object} model   kioskModelleri.js kaydı
 * @param {number} ekranW  ekranın piksel genişliği
 * @param {number} ekranH  ekranın piksel yüksekliği
 */
export default function KioskGovde3D({ model, ekranW, ekranH }) {
  if (!model || !(ekranW > 0) || !(ekranH > 0)) return null

  const parcalar = model.parcalar || []
  const { solE, sagE, ustE, altE } = govdeSinirlari(model)
  const X = (v) => (v - solE) * ekranW
  const Y = (v) => (v - ustE) * ekranH
  const W = (sagE - solE) * ekranW
  const H = (altE - ustE) * ekranH
  /* Derinlik ekranın GENİŞLİĞİNE oranlı (bkz. kioskDerinligi). */
  const D = Math.max(1, kioskDerinligi(model) * ekranW)

  /*
   * PARÇALAR YAZILDIKLARI SIRADA ÇİZİLİYOR (düz çizimde de öyle): önce
   * arkada kalanlar. Burada sıra ayrıca her parçanın kendi üç yüzü için
   * de geçerli — arka, yan, ön.
   */
  const yuzler = []

  /*
   * ZEMİN GÖLGESİ — gövde havada durmasın (düz çizimdeki ellipse'in
   * karşılığı). Düz duruyor, yatırılmıyor: yatırılmış bir gölge
   * döndürülürken kutunun altından çıkıp ayrı bir parça gibi okunuyor.
   */
  if (model.zemin) {
    const zeminY = Y(1 + (model.taban || 0))
    yuzler.push(
      <div
        key="golge"
        style={{
          position: 'absolute',
          left: X(0.5) - ekranW * 0.9,
          top: zeminY + ekranH * 0.02 - ekranH * 0.05,
          width: ekranW * 1.8,
          height: ekranH * 0.1,
          borderRadius: '50%',
          background: 'rgba(8, 12, 20, 0.34)',
          pointerEvents: 'none',
        }}
      />,
    )
  }

  parcalar.forEach((q, i) => {
    const cokgen = parcaCokgeni(q)
    if (cokgen.length < 3) return
    const kose = (q.kose || 0) * ekranW
    const nokta = cokgen.map((p) => `${X(p.x)}px ${Y(p.y)}px`).join(', ')
    const dikdortgen = q.tur !== 'yamuk' && q.tur !== 'yay'
    /*
     * Dikdörtgen parça kendi kutusu olarak konuyor: yuvarlatılmış köşesi
     * böyle korunuyor. Yamuk ve yay, şekli kırpmayla alıyor; orada
     * yuvarlatma zaten yok.
     */
    const yuzKutusu = dikdortgen
      ? { left: X(q.x), top: Y(q.y), width: q.en * ekranW, height: q.boy * ekranH, borderRadius: kose }
      : { left: 0, top: 0, width: W, height: H, clipPath: `polygon(${nokta})` }

    /* ARKA YÜZ — ön yüzün derinlik kadar geriye itilmiş kopyası. */
    yuzler.push(
      <div
        key={`a${i}`}
        style={{
          position: 'absolute',
          ...yuzKutusu,
          background: koyult(q.renk, ARKA_CARPAN),
          transform: `translateZ(${-D}px)`,
          pointerEvents: 'none',
        }}
      />,
    )

    /* YAN YÜZLER — her kenar için bir dikdörtgen. */
    for (let j = 0; j < cokgen.length; j++) {
      const a = cokgen[j]
      const b = cokgen[(j + 1) % cokgen.length]
      const ax = X(a.x)
      const ay = Y(a.y)
      const uz = Math.hypot(X(b.x) - ax, Y(b.y) - ay)
      if (!(uz > 0.5)) continue
      const derece = (Math.atan2(Y(b.y) - ay, X(b.x) - ax) * 180) / Math.PI
      yuzler.push(
        <div
          key={`y${i}-${j}`}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: uz,
            height: D,
            background: koyult(q.renk, YAN_CARPAN),
            transformOrigin: '0 0',
            transform: `translate(${ax}px, ${ay}px) rotateZ(${derece}deg) rotateX(-90deg)`,
            pointerEvents: 'none',
          }}
        />,
      )
    }

    /* ÖN YÜZ — parçanın kendi rengi, z = 0. */
    yuzler.push(
      <div
        key={`o${i}`}
        style={{
          position: 'absolute',
          ...yuzKutusu,
          background: q.renk,
          pointerEvents: 'none',
        }}
      />,
    )
  })

  return (
    <div
      style={{
        position: 'absolute',
        /* Ekranın sol üst köşesi çizimde (solE, ustE) noktasına denk geliyor. */
        left: solE * ekranW,
        top: ustE * ekranH,
        width: W,
        height: H,
        transformStyle: 'preserve-3d',
        pointerEvents: 'none',
      }}
      aria-hidden="true"
    >
      {yuzler}
    </div>
  )
}
