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
import { MEKAN_PERVAZ_YOK } from './featureFlags.js'
/* Kaide (pervaz) kaldırıldı: duvar doğrudan zemine oturuyor (MEKAN_PERVAZ_YOK). */
export const KAIDE_M = MEKAN_PERVAZ_YOK ? 0 : 0.25
export const KAIDE_TASMA_M = MEKAN_PERVAZ_YOK ? 0 : 0.08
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

/*
 * KAMERA İZLEME MESAFESİNE GÖRE (Rabia, 25 Ara 2026).
 *
 * Kamera ekrana "önerilen izleme mesafesi × 2" kadar uzakta (en az 4,
 * en çok 25 m) ve 1,6 m yükseklikte. Tasarımın tamamı kadraj eninin
 * %40–60'ını kaplamalı: kaplamıyorsa önce kamera (sınırlar içinde)
 * yaklaşıp uzaklaşıyor, ancak yetmezse fotoğraf yakınlaşıyor (en çok
 * EN_COK_YAKIN). Ölçek iğne deliği kuralından: P = S × ODAK / D. Yani
 * ekran px/m'si kameranın gerçek uzaklığından geliyor; ağaçlar ve zemin
 * fotoğrafın kendi oranında kalıyor.
 */
const KAPLA_AZ = 0.4
const KAPLA_COK = 0.6
const MESAFE_AZ = 4
const MESAFE_COK = 25

export function meydanKamerasi({ tuvalW, tuvalH, duvarWm, duvarHm, izlemeM, ekWm = 0, ekHm = 0 }) {
  if (!(tuvalW > 0) || !(tuvalH > 0) || !(duvarWm > 0) || !(duvarHm > 0)) return null
  const { w: kw, h: kh } = MEYDAN_KAYNAK
  const k = Math.max(tuvalW / kw, tuvalH / kh) // z = 1'de tuvali kaplayan oran
  const tasarimW = duvarWm + ekWm + 2 * KAIDE_TASMA_M
  const tasarimH = duvarHm + ekHm + KAIDE_M
  const izleme = Math.max(0.5, Number(izlemeM) || 3)
  let D = Math.min(MESAFE_COK, Math.max(MESAFE_AZ, izleme * 2))
  let S = k

  /*
   * GÖZ EKRANIN ORTASINDA (Rabia: "AVM ile aynı olsun"). Kamera 1,6 m'de
   * sabitken küçük bir duvara yakından bakınca ufuk tavana kaçıyor, meydan
   * yukarıdan bakılıyormuş gibi duruyordu. AVM'de olduğu gibi tasarıma tam
   * karşıdan, ortasının hizasından bakılıyor: ufuk tuvalin ortasında.
   */
  const kameraM = KAIDE_M + duvarHm / 2
  const ufukIcin = (p) => tuvalH / 2 + p * (duvarHm / 2 + KAIDE_M - kameraM)
  const kaplamaS = (hY) => Math.max(k, hY / UFUK_Y, (tuvalH - hY) / (kh - UFUK_Y))

  for (let i = 0; i < 40; i++) {
    let P = (S * ODAK_PX) / D
    let oran = (tasarimW * P) / tuvalW
    /* 1) Kamera yaklaşıp uzaklaşarak tasarımı %40–60'a getiriyor. */
    if (oran > KAPLA_COK) D = Math.min(MESAFE_COK, (D * oran) / KAPLA_COK)
    else if (oran < KAPLA_AZ) D = Math.max(MESAFE_AZ, (D * oran) / KAPLA_AZ)
    P = (S * ODAK_PX) / D
    /* Boyda da sığsın (kaidesiyle). */
    if (tasarimH * P > tuvalH * PAY_BOY) {
      D = Math.min(MESAFE_COK * 2, (D * tasarimH * P) / (tuvalH * PAY_BOY))
      P = (S * ODAK_PX) / D
    }
    oran = (tasarimW * P) / tuvalW
    /* 2) Kamera en yakındayken de küçükse fotoğraf yakınlaşıyor. */
    let yeniS = S
    if (oran < KAPLA_AZ && D <= MESAFE_AZ + 1e-6) yeniS = Math.min(k * EN_COK_YAKIN, (S * KAPLA_AZ) / oran)
    /* 3) Fotoğraf tuvali her zaman kaplamalı (ufuk kayınca). */
    const hY = ufukIcin((yeniS * ODAK_PX) / D)
    yeniS = Math.max(yeniS, kaplamaS(hY))
    /* Gökyüzü sınırı: ufkun üstünde en az GOK_PX kaynak pikseli. */
    yeniS = Math.min(yeniS, Math.max(kaplamaS(hY), hY / GOK_PX))
    if (Math.abs(yeniS - S) < 1e-6 && i > 2) break
    S = yeniS
  }
  const P = (S * ODAK_PX) / D
  const ufukY = ufukIcin(P)
  const fotoW = kw * S
  const fotoH = kh * S
  /* PAY_EN eski kadraj payı; artık kaplama oranı belirliyor. */
  void PAY_EN

  return {
    pxPerM: P,
    yakinlik: S / k,
    ufukY,
    mesafeM: D,
    /* Tasarımın kanatlarıyla yarı genişliği (m): süs öğeleri bunun dışına konuyor. */
    yariM: tasarimW / 2,
    kameraM,
    foto: { sol: tuvalW / 2 - fotoW / 2, ust: ufukY - UFUK_Y * S, w: fotoW, h: fotoH },
  }
}
