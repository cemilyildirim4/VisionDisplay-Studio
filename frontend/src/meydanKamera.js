/**
 * ŞEHİR MEYDANI (park meydanı) — KAMERA.
 *
 * Arka plan tek bir fotoğraf (public/meydan-park-arka-plan.jpg). Fotoğraf
 * hiçbir zaman esnetilmiyor: yalnızca tek bir oranla (S) ölçekleniyor, ağaçlar
 * ve zemin hep kendi oranında kalıyor.
 *
 * Fotoğraf bir iğne deliği kamerası gibi ele alınıyor:
 *   • Kamera yerden 1,6 m yükseklikte (KAMERA_M).
 *   • Ufuk çizgisi = zeminle ağaç sırasının birleştiği hiza (UFUK_Y, kaynak piksel).
 *   • Odak uzaklığı ODAK_PX (kaynak piksel; ön taşların ~60 cm olmasıyla tutarlı).
 *
 * Duvar zemine basan bağımsız bir yapı: 25 cm'lik taş kaidenin üstünde.
 * Duvar tuvalin ortasında duruyor (ekran da orada çiziliyor). Perspektif
 * kuralı gereği zemin, ufkun 1,6 m × (px/m) altında olmak zorunda. Bu yüzden
 * fotoğraf, ufku tam o hizaya gelecek şekilde dikeyde kaydırılıyor.
 *
 * Kamera izleme mesafesinde duruyor. Duvar küçükse yaklaşıyor (fotoğraf
 * yakınlaşıyor), ama en fazla 3,5 kat: daha fazlası arka planı
 * pikselleştirir. Duvar kadraja sığmıyorsa kamera geri çekiliyor.
 */

export const MEYDAN_KAYNAK = { w: 1448, h: 1086 }
export const UFUK_Y = 648
export const ODAK_PX = 1115
export const KAMERA_M = 1.6
export const KAIDE_M = 0.25
export const KAIDE_TASMA_M = 0.08
export const EN_COK_YAKIN = 2
/*
 * GÖKYÜZÜ VE AĞAÇ SIRASI HEP KADRAJDA.
 * Ufkun üstünde kaynak fotoğrafın en az bu kadar pikseli görünüyor: ağaç
 * tepeleri ~340. pikselde, ufuk 648'de; 400 piksel ağaçları ve üstündeki
 * gökyüzünü birlikte bırakıyor.
 */
const GOK_PX = 400
/* Fotoğrafın 1x hâli kameranın duvara bu kadar uzak olduğu an (m). */
export const UZAK_M = 10.5

const PAY_EN = 0.7
const PAY_BOY = 0.62

export function meydanKamerasi({ tuvalW, tuvalH, duvarWm, duvarHm, izlemeM, ekWm = 0, ekHm = 0 }) {
  if (!(tuvalW > 0) || !(tuvalH > 0) || !(duvarWm > 0) || !(duvarHm > 0)) return null
  const { w: kw, h: kh } = MEYDAN_KAYNAK
  const k = Math.max(tuvalW / kw, tuvalH / kh) // z = 1'de tuvali kaplayan oran
  const D = Math.max(1, Number(izlemeM) || 6)

  /* Duvar (kaidesiyle) kadraja sığacak en büyük ölçek. */
  const pSigma = Math.min(
    (tuvalW * PAY_EN) / (duvarWm + ekWm + 2 * KAIDE_TASMA_M),
    (tuvalH * PAY_BOY) / (duvarHm + ekHm + KAIDE_M),
  )
  let P = pSigma
  /* Kamera izleme mesafesine yaklaştıkça arka plan büyüyor (en fazla 3,5 kat). */
  const zMesafe = Math.min(EN_COK_YAKIN, Math.max(1, UZAK_M / D))

  const ufukIcin = (p) => tuvalH / 2 + p * (duvarHm / 2 + KAIDE_M - KAMERA_M)
  const kaplamaZ = (hY) =>
    Math.max(k, hY / UFUK_Y, (tuvalH - hY) / (kh - UFUK_Y)) / k

  /* z: kaplama şart; gökyüzü sınırı ve en çok yakınlaşma içinde mesafeye göre. */
  const hesapla = (p) => {
    const hY = ufukIcin(p)
    const zAlt = kaplamaZ(hY)
    const zUst = Math.min(EN_COK_YAKIN, hY / (GOK_PX * k))
    return { hY, zAlt, zUst, z: Math.max(zAlt, Math.min(zMesafe, zUst)) }
  }
  let h = hesapla(P)
  for (let i = 0; i < 60 && h.zAlt > h.zUst + 1e-6; i++) {
    P *= 0.93
    h = hesapla(P)
  }
  const ufukY = h.hY
  let z = h.z
  z = Math.min(EN_COK_YAKIN, Math.max(1, z))
  const S = k * z
  const fotoW = kw * S
  const fotoH = kh * S
  /* Kameranın duvara gerçek uzaklığı (geri çekildiyse izleme mesafesinden fazla). */
  const mesafeM = (S * ODAK_PX) / P

  return {
    pxPerM: P,
    yakinlik: z,
    ufukY,
    mesafeM,
    foto: { sol: tuvalW / 2 - fotoW / 2, ust: ufukY - UFUK_Y * S, w: fotoW, h: fotoH },
  }
}
