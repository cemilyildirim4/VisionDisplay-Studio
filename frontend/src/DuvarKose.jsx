/**
 * DUVARIN KÖŞEDEN DÖNEN YÜZÜ — fotoğraflı mekânda.
 *
 * Hazır fotoğraflı mekânlarda (AVM koridoru, şehir meydanı) duvar düz bir
 * yüzeydi: tam karşıdan görünen bir dikdörtgen, derinlik yok. L bir KÖŞE
 * ürünü olduğu için ikinci kanadın oturacağı bir yüzey gerekiyor; duvar
 * köşeden dönüyor ve yan yüzü izleyiciye doğru kaçıyor.
 *
 * NEDEN FOTOĞRAFIN KENDİ DOKUSU. Çizilmiş dış mekânda (Cephe.jsx) bu yüz düz
 * bir yüzey gradyanıyla doldurulabiliyor, çünkü cephenin kendisi de öyle
 * çiziliyor. Burada arkada gerçek bir fotoğraf var; yüzü düz bir renkle
 * doldurmak duvarın üstüne yapıştırılmış bir kâğıt gibi dururdu. Bu yüzden
 * yüz, fotoğrafın KENDİ duvar dokusundan bir şeritle dolduruluyor: aynı taş,
 * aynı kaplama, köşeden döndüğü için biraz daha sönük.
 *
 * DOKU AYNALANIYOR. Şerit, duvarın köşeye bakan kenarından alınıyor ve ters
 * çevriliyor; böylece dikişte iki yüz aynı pikselle buluşuyor ve köşede
 * görünür bir sıçrama olmuyor. Dokuyu köşenin dışından almak mümkün değil:
 * orada duvar yok (vitrin, gökyüzü, başka bina).
 *
 * Dörtgen burada hesaplanmıyor; iç/dış mekânla AYNI formülden geliyor
 * (bkz. lKose.js cepheYanYuzu, App.jsx fotoDuvarKosesi). Köşenin ekranla
 * hizalı kalması buna bağlı.
 */

import { Fragment } from 'react'
import { koseDonusumu } from './homografi.js'
/* Basamak (pervaz) çizilmiyor; false yapılınca geri gelir. */
const PERVAZ_YOK = true

/*
 * Çizilmiş kaide (bkz. DuvarDilim duvar-kaide). Orada yarı saydam ve döşemenin
 * üstünde; burada dilimler üst üste bindiği için aynı tonlar opak.
 */
const KAIDE = 'linear-gradient(180deg, #c4c4c8 0%, #a6a4a7 7%, #938f93 15%, #8c888c 45%, #757276 65%, #6c6a6e 100%)'

/* Yan yüzün ışığı: ön yüze göre bu oranda sönük (LKoseEkran ile aynı fikir). */
const KARARTMA = 0.78

/*
 * YAN DUVARIN BASAMAĞI — düz duvardakinin devamı.
 *
 * Boyu köşede düz duvardaki basamakla aynı, yakın uçta duvarla birlikte
 * büyüyor: iki kenar da duvarın kendi dikey kenarlarının uzantısı.
 * Ayrık duvarda (şehir meydanı) çizilmiş kaide, binanın duvarında (AVM)
 * fotoğrafın kendi süpürgeliği (bkz. DuvarDilim, sahneler.js supurgelikPx).
 */
function basamakDortgeni([solUst, sagUst, sagAlt, solAlt], oran) {
  const uzat = (ust, alt) => ({ x: alt.x + (alt.x - ust.x) * oran, y: alt.y + (alt.y - ust.y) * oran })
  return [solAlt, sagAlt, uzat(sagUst, sagAlt), uzat(solUst, solAlt)]
}

export default function DuvarKose({ sahne, kutu, yuz, tuvalH = 0, duvarHpx = 0 }) {
  if (!sahne?.dosya || !sahne?.kaynak || !kutu) return null
  if (!yuz?.koseler || yuz.koseler.length !== 4) return null

  const { derinlikM, duvarWm, kose } = yuz
  const kaynakW = kutu.x1 - kutu.x0
  const kaynakH = kutu.y1 - kutu.y0
  if (!(kaynakW > 0) || !(kaynakH > 0)) return null
  if (!(duvarWm > 0) || !(derinlikM > 0)) return null

  /*
   * Şeridin kaynak genişliği: yüzün derinliği kadar metre, duvarın
   * fotoğraftaki çözünürlüğüyle. Duvardan geniş olamaz — o kadar duvar yok.
   */
  const kaynakPxM = kaynakW / duvarWm
  const w = Math.max(2, Math.min(kaynakW, derinlikM * kaynakPxM))
  /* Şerit köşeye bakan kenardan alınıyor: sol köşede soldan, sağda sağdan. */
  const solMu = kose !== 'sag'
  const x0 = solMu ? kutu.x0 : kutu.x1 - w

  /*
   * PARÇALAR: yan yüz + (köşe yuvarlaksa) aradaki yayın dilimleri.
   * Yayda doku ön duvarın kaldığı yerden köşeye kadar geliyor, ortadan
   * sonra aynalanıp yan yüze bağlanıyor; iki uçta da sıçrama yok.
   */
  const parcalar = [{ ad: 'yan', koseler: yuz.koseler, x: x0, w, ayna: true, isik: KARARTMA }]
  if (yuz.yay?.dilimler?.length) {
    const { dilimler, teget } = yuz.yay
    const n = dilimler.length
    dilimler.forEach((d, q) => {
      const onMu = q < n / 2
      const u = (a) => Math.abs(1 - 2 * a) * teget * kaynakPxM
      const uc = onMu ? Math.min(0.5, d.a1) : d.a1
      const [u0, u1] = [u(d.a0), u(uc)].sort((a, b) => a - b)
      parcalar.push({
        ad: `yay${q}`,
        koseler: d.koseler,
        x: solMu ? kutu.x0 + u0 : kutu.x1 - u1,
        w: Math.max(0.5, u1 - u0),
        ayna: !onMu,
        isik: 1 - (1 - KARARTMA) * ((q + 0.5) / n),
      })
    })
  }

  /* Basamağın köşedeki boyu, duvar boyuna oranla (bkz. basamakDortgeni). */
  const ayrikDuvar = sahne.duvarKaide !== false
  const supurgelik = sahne.supurgelikPx || 0
  const altPay = sahne.kaynak.h - kutu.y1
  /* Rabia: mekânlarda pervaz/basamak çıkıntısı olmasın. */
  const basamakPx = PERVAZ_YOK || !(duvarHpx > 0)
    ? 0
    : ayrikDuvar
      ? Math.max(3, duvarHpx * 0.045)
      : altPay > 0
        ? (supurgelik * Math.max(0, tuvalH / 2 - duvarHpx / 2)) / altPay
        : 0
  const oran = basamakPx > 0 ? basamakPx / duvarHpx : 0

  const kaynakDoku = {
    backgroundImage: `url("${sahne.dosya}")`,
    backgroundRepeat: 'no-repeat',
    /* Kaynak pikseli birebir: ölçeklemeyi dörtgen dönüşümü yapıyor. */
    backgroundSize: `${sahne.kaynak.w}px ${sahne.kaynak.h}px`,
  }
  /*
   * AYNA: scale doku yönünü çeviriyor, translate onu tekrar [0, w] aralığına
   * getiriyor. Sonuç, dikişin duvarın kendi kenar pikseliyle buluşması.
   */
  const yuzey = (p, koseler, h, y, ek) => {
    const d = koseDonusumu(p.w, h, koseler)
    if (!d) return null
    return (
      <div
        key={p.ad + (ek ? '-b' : '')}
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: p.w,
          height: h,
          transform: p.ayna ? `${d} translate(${p.w}px, 0px) scale(-1, 1)` : d,
          transformOrigin: '0 0',
          filter: `brightness(${p.isik})`,
          ...(ek || { ...kaynakDoku, backgroundPosition: `${-p.x}px ${-y}px` }),
        }}
      />
    )
  }

  /* Temas gölgesi: basamağın alt kenarı boyunca tek parça, yumuşak. */
  const golge = (() => {
    if (!(oran > 0) || !ayrikDuvar) return null
    const dik = (ust, alt, k) => ({ x: alt.x + (alt.x - ust.x) * k, y: alt.y + (alt.y - ust.y) * k })
    const cizgi = (k) => {
      const [a, b, c, d] = yuz.koseler
      const uclar = solMu ? [[a, d], [b, c]] : [[b, c], [a, d]]
      const yay = (yuz.yay?.dilimler || [])
        .map((q) => (solMu ? [q.koseler[1], q.koseler[2]] : [q.koseler[0], q.koseler[3]]))
        .reverse()
      return [uclar[0], ...(yay.length ? yay : [uclar[1]])].map(([u, v]) => dik(u, v, k))
    }
    const yol = [...cizgi(oran * 0.6), ...cizgi(oran * 1.9).reverse()]
    return (
      <svg
        aria-hidden="true"
        className="absolute inset-0"
        width="100%"
        height="100%"
        style={{ filter: `blur(${Math.max(2, basamakPx * 0.35)}px)` }}
      >
        <polygon points={yol.map((p) => p.x + ',' + p.y).join(' ')} fill="rgba(0,0,0,0.34)" />
      </svg>
    )
  })()

  return (
    <>
      {golge}
      {/*
        SIRA: yan yüz ve basamağı, SONRA yay. Yan yüz keskin köşeye kadar
        uzanıyor; yayın duvarı onun basamağının ucunu örtmeli.
      */}
      {[parcalar.slice(0, 1), parcalar.slice(1)].map((grup, g) => (
        <Fragment key={g}>
          {grup.map((p) => yuzey(p, p.koseler, kaynakH, kutu.y0))}
          {oran > 0 &&
            grup.map((p) =>
              yuzey(
                p,
                basamakDortgeni(p.koseler, oran),
                ayrikDuvar ? 40 : supurgelik,
                kutu.y1,
                ayrikDuvar ? { background: KAIDE } : null,
              ),
            )}
        </Fragment>
      ))}
    </>
  )
}
