/**
 * FOTOĞRAFTAN EKSEN ÇIKARMA — x (sağ), y (yukarı), z (kameraya doğru).
 *
 * Amaç: kullanıcı kendi mekânının fotoğrafını yüklesin, hiçbir şey
 * işaretlemeden tasarım duvara gerçek ölçüsüyle otursun.
 *
 * HİÇBİR DIŞ SERVİS YOK. Her şey tarayıcıda, saf JavaScript'le: ücretli
 * görüntü API'si, model indirmesi, sunucuya yükleme yok — fotoğraf
 * kullanıcının bilgisayarından çıkmıyor.
 *
 * YOL:
 *   1. Fotoğrafı küçült (en çok 900 px) ve griye çevir.
 *   2. Hafif bulanıklık + Sobel → her pikselde eğim (yön ve şiddet).
 *   3. ÇİZGİ PARÇALARI: aynı eğim yönünü paylaşan komşu pikseller bir
 *      bölgeye toplanıyor (LSD'nin bölge büyütme fikri), bölgeye doğru
 *      oturtuluyor. Kısa ve dağınık olanlar eleniyor.
 *   4. Aynı doğrultudaki parçalar birleştiriliyor.
 *   5. Dikeyler ayrılıyor; kalanlardan RANSAC ile İKİ kaçış noktası.
 *   6. İki kaçış noktası varsa odak uzaklığı onlardan; yoksa telefon
 *      kamerası için tipik görüş açısı varsayılıyor.
 *   7. Kamera yüksekliği (varsayılan 1,60 m) zemin düzlemini veriyor;
 *      zemin–duvar çizgisinden arka duvarın uzaklığı ve ölçüsü çıkıyor.
 *
 * NEDEN HOUGH DEĞİL: Hough bütün görüntüyü tek bir açı/uzaklık ızgarasına
 * oyluyor; desenli duvarda (fayans, tuğla) onlarca sahte doğru üretiyor ve
 * parçaların UÇLARINI vermiyor. Burada uçlar gerekiyor: zemin–duvar
 * çizgisinin nerede başlayıp bittiği duvarın enini veriyor.
 *
 * DÜNYA TANIMI (her iki yolda da aynı):
 *   • Kamera merkezi dünyanın başlangıç noktası.
 *   • eksen.x sağa, eksen.y yukarı, eksen.z kameranın baktığı yöne.
 *   • zeminY: zemin düzleminin dünya y'si (otomatikte −kameraYüksekliği).
 */

/* ───────────────────────── görüntü hazırlığı ───────────────────────── */

async function griGoruntu(kaynak, enCok = 900) {
  const im = await new Promise((coz, red) => {
    const g = new Image()
    g.crossOrigin = 'anonymous'
    g.onload = () => coz(g)
    g.onerror = red
    g.src = kaynak
  })
  const W0 = im.naturalWidth
  const H0 = im.naturalHeight
  if (!(W0 > 0) || !(H0 > 0)) return null
  const k = Math.min(1, enCok / Math.max(W0, H0))
  const w = Math.max(16, Math.round(W0 * k))
  const h = Math.max(16, Math.round(H0 * k))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(im, 0, 0, w, h)
  const d = g.getImageData(0, 0, w, h).data
  const gri = new Float32Array(w * h)
  for (let i = 0, p = 0; i < gri.length; i++, p += 4) {
    gri[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]
  }
  return { w, h, gri, asilW: W0, asilH: H0 }
}

/** 3×3 Gauss — tek piksellik gürültü çizgi sanılmasın. */
function bulaniklastir(gri, w, h) {
  const c = new Float32Array(w * h)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      c[i] =
        (gri[i - w - 1] + 2 * gri[i - w] + gri[i - w + 1] +
          2 * gri[i - 1] + 4 * gri[i] + 2 * gri[i + 1] +
          gri[i + w - 1] + 2 * gri[i + w] + gri[i + w + 1]) / 16
    }
  }
  return c
}

function egimler(gri, w, h) {
  const gx = new Float32Array(w * h)
  const gy = new Float32Array(w * h)
  const mag = new Float32Array(w * h)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const sx =
        gri[i - w + 1] + 2 * gri[i + 1] + gri[i + w + 1] -
        (gri[i - w - 1] + 2 * gri[i - 1] + gri[i + w - 1])
      const sy =
        gri[i + w - 1] + 2 * gri[i + w] + gri[i + w + 1] -
        (gri[i - w - 1] + 2 * gri[i - w] + gri[i - w + 1])
      gx[i] = sx
      gy[i] = sy
      mag[i] = Math.hypot(sx, sy)
    }
  }
  return { gx, gy, mag }
}

function yuzdelik(dizi, oran) {
  const o = []
  for (let i = 0; i < dizi.length; i += 5) if (dizi[i] > 0) o.push(dizi[i])
  if (!o.length) return Infinity
  o.sort((a, b) => a - b)
  return o[Math.min(o.length - 1, Math.floor(o.length * oran))]
}

/* ───────────────────────── çizgi parçaları ───────────────────────── */

/** İki açı arasındaki fark (0…π/2; yön işareti önemsiz). */
function aciFarki(a, b) {
  let d = Math.abs(a - b) % Math.PI
  if (d > Math.PI / 2) d = Math.PI - d
  return d
}

/**
 * Bölge büyüterek çizgi parçası bulur.
 *
 * Çekirdek: en güçlü kenar pikseli. Komşular, EĞİM YÖNÜ bölgenin ortalama
 * yönüne yakınsa bölgeye katılıyor. Böylece gerçek bir doğru boyunca
 * uzanan pikseller birikiyor; gürültü birikemiyor.
 */
function cizgiParcalari(gx, gy, mag, w, h) {
  /*
   * EŞİK İKİ YANDAN SINIRLI.
   *
   * Yalnızca yüzdelik kullanılıyordu: düz renkli, az çizgili bir
   * karede sıfırdan büyük piksellerin %82'si zaten gerçek kenar
   * olduğu için eşik tavana vuruyor ve beş parça bulunabiliyordu
   * (ölçüldü: köşeli oda, 5 parça → çözümleme iptal). En büyük
   * eğimin bir oranı ikinci bir tavan koyuyor; alttan da sabit bir
   * taban var ki gürültü çizgi sayılmasın.
   */
  let enBuyuk = 0
  for (let i = 0; i < mag.length; i++) if (mag[i] > enBuyuk) enBuyuk = mag[i]
  const esik = Math.max(6, Math.min(yuzdelik(mag, 0.82), enBuyuk * 0.07))
  if (!Number.isFinite(esik)) return []
  const adaylar = []
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x
      if (mag[i] > esik) adaylar.push(i)
    }
  }
  adaylar.sort((a, b) => mag[b] - mag[a])

  const kullanildi = new Uint8Array(w * h)
  const parcalar = []
  const TOLERANS = 0.3926991 /* 22,5° */
  const yigin = new Int32Array(1 << 15)

  for (const bas of adaylar) {
    if (kullanildi[bas]) continue
    const a0 = Math.atan2(gy[bas], gx[bas])
    let toplamSin = Math.sin(2 * a0)
    let toplamCos = Math.cos(2 * a0)
    let n = 0
    let ucu = 0
    yigin[ucu++] = bas
    kullanildi[bas] = 1
    const nokta = []
    /*
     * BÖLGE İNCE BİR ŞERİT OLARAK KALIYOR.
     *
     * Yalnızca eğim yönüne bakmak yetmiyordu: köşede buluşan iki
     * süpürgelik ya da bir noktada toplanan parke çizgileri komşu
     * oldukları için tek bölgeye akıyor, 900 piksellik tek bir "çizgi"
     * çıkıyordu (ölçüldü: köşeli odada 20'den fazla çizgi varken 5 parça).
     * Bölge yeterince büyüyünce kendi doğrusu hesaplanıyor ve o doğrudan
     * 3 pikselden uzak komşular alınmıyor.
     */
    let tx = 0
    let ty = 0
    let txx = 0
    let tyy = 0
    let txy = 0
    let mx0 = 0
    let my0 = 0
    let ux0 = 1
    let uy0 = 0
    let dogruVar = false

    while (ucu > 0 && nokta.length < 20000) {
      const i = yigin[--ucu]
      const x = i % w
      const y = (i - x) / w
      nokta.push(i)
      n++
      tx += x
      ty += y
      txx += x * x
      tyy += y * y
      txy += x * y
      if (n >= 24 && (!dogruVar || n % 12 === 0)) {
        mx0 = tx / n
        my0 = ty / n
        const cxx = txx / n - mx0 * mx0
        const cyy = tyy / n - my0 * my0
        const cxy = txy / n - mx0 * my0
        const a2 = 0.5 * Math.atan2(2 * cxy, cxx - cyy)
        ux0 = Math.cos(a2)
        uy0 = Math.sin(a2)
        dogruVar = true
      }
      const ortalamaAci = 0.5 * Math.atan2(toplamSin / n, toplamCos / n)
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue
          const nx = x + dx
          const ny = y + dy
          if (nx < 1 || ny < 1 || nx >= w - 1 || ny >= h - 1) continue
          const j = ny * w + nx
          if (kullanildi[j] || mag[j] < esik * 0.55) continue
          const aj = Math.atan2(gy[j], gx[j])
          if (aciFarki(aj, ortalamaAci) > TOLERANS) continue
          if (dogruVar && Math.abs(-(nx - mx0) * uy0 + (ny - my0) * ux0) > 3) continue
          kullanildi[j] = 1
          if (ucu < yigin.length) yigin[ucu++] = j
          toplamSin += Math.sin(2 * aj)
          toplamCos += Math.cos(2 * aj)
        }
      }
    }

    if (nokta.length < 24) continue

    /* Bölgeye doğru oturtma: ağırlık merkezi + ana eksen (PCA). */
    let sx = 0
    let sy = 0
    for (const i of nokta) { sx += i % w; sy += (i - (i % w)) / w }
    const mx = sx / nokta.length
    const my = sy / nokta.length
    let sxx = 0
    let syy = 0
    let sxy = 0
    for (const i of nokta) {
      const dx = (i % w) - mx
      const dy = (i - (i % w)) / w - my
      sxx += dx * dx
      syy += dy * dy
      sxy += dx * dy
    }
    const aci = 0.5 * Math.atan2(2 * sxy, sxx - syy)
    const ux = Math.cos(aci)
    const uy = Math.sin(aci)
    let tMin = Infinity
    let tMax = -Infinity
    let enGenis = 0
    for (const i of nokta) {
      const dx = (i % w) - mx
      const dy = (i - (i % w)) / w - my
      const t = dx * ux + dy * uy
      const s = Math.abs(-dx * uy + dy * ux)
      if (t < tMin) tMin = t
      if (t > tMax) tMax = t
      if (s > enGenis) enGenis = s
    }
    const boy = tMax - tMin
    /* Uzun ve İNCE olmalı: lekeler (yazı, desen) böyle değil. */
    if (boy < 18 || boy < enGenis * 3) continue
    parcalar.push({
      x1: mx + ux * tMin, y1: my + uy * tMin,
      x2: mx + ux * tMax, y2: my + uy * tMax,
      boy,
      aci: Math.atan2(uy, ux),
    })
  }
  return parcalar
}

/** Aynı doğrultudaki ve uç uca gelen parçaları birleştirir. */
function parcalariBirlestir(parcalar) {
  const sirali = parcalar.slice().sort((a, b) => b.boy - a.boy)
  const yendi = new Uint8Array(sirali.length)
  const sonuc = []
  for (let i = 0; i < sirali.length; i++) {
    if (yendi[i]) continue
    const kok = sirali[i]
    const ux = Math.cos(kok.aci)
    const uy = Math.sin(kok.aci)
    const t = (x, y) => (x - kok.x1) * ux + (y - kok.y1) * uy
    const uzak = (x, y) => Math.abs(-(x - kok.x1) * uy + (y - kok.y1) * ux)
    let tMin = Math.min(0, t(kok.x2, kok.y2))
    let tMax = Math.max(0, t(kok.x2, kok.y2))
    /* Birden çok tur: yeni katılan parça aralığı uzatıyor, uzayan aralık
       daha önce uzak kalmış parçaları yakına getiriyor. */
    let degisti = true
    while (degisti) {
      degisti = false
      for (let j = i + 1; j < sirali.length; j++) {
        if (yendi[j]) continue
        const b = sirali[j]
        if (aciFarki(kok.aci, b.aci) > 0.0873 /* 5° */) continue
        if (uzak(b.x1, b.y1) > 3.5 || uzak(b.x2, b.y2) > 3.5) continue
        const t1 = t(b.x1, b.y1)
        const t2 = t(b.x2, b.y2)
        const bMin = Math.min(t1, t2)
        const bMax = Math.max(t1, t2)
        if (bMin - tMax > 16 || tMin - bMax > 16) continue
        tMin = Math.min(tMin, bMin)
        tMax = Math.max(tMax, bMax)
        yendi[j] = 1
        degisti = true
      }
    }
    sonuc.push({
      x1: kok.x1 + ux * tMin, y1: kok.y1 + uy * tMin,
      x2: kok.x1 + ux * tMax, y2: kok.y1 + uy * tMax,
      boy: tMax - tMin,
      aci: kok.aci,
    })
  }
  return sonuc
}

/* ───────────────────────── kaçış noktaları ───────────────────────── */

/** İki noktadan geçen doğrunun homojen gösterimi. */
function dogru(s) {
  return [s.y1 - s.y2, s.x2 - s.x1, s.x1 * s.y2 - s.x2 * s.y1]
}

/** İki parçanın taşıdığı doğruların kesişimi. */
function kesisim(a, b) {
  const l1 = dogru(a)
  const l2 = dogru(b)
  const x = l1[1] * l2[2] - l1[2] * l2[1]
  const y = l1[2] * l2[0] - l1[0] * l2[2]
  const z = l1[0] * l2[1] - l1[1] * l2[0]
  if (Math.abs(z) < 1e-9) return null
  const p = { x: x / z, y: y / z }
  return Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null
}

/** Parça, verilen noktaya doğru mu bakıyor? (açı farkı, radyan) */
function noktayaAciFarki(s, v) {
  const mx = (s.x1 + s.x2) / 2
  const my = (s.y1 + s.y2) / 2
  const a = Math.atan2(v.y - my, v.x - mx)
  return aciFarki(a, s.aci)
}

/**
 * RANSAC ile bir kaçış noktası: rastgele iki parça kesiştiriliyor, o
 * noktaya bakan parçalar (uzunluklarıyla) oylanıyor; en çok destek alan
 * kazanıyor.
 */
function kacisNoktasi(parcalar, tolerans = 0.035, deneme = 700) {
  if (parcalar.length < 3) return null
  let enIyi = null
  let enCok = 0
  for (let d = 0; d < deneme; d++) {
    const i = (Math.random() * parcalar.length) | 0
    let j = (Math.random() * parcalar.length) | 0
    if (i === j) j = (j + 1) % parcalar.length
    const v = kesisim(parcalar[i], parcalar[j])
    if (!v) continue
    let destek = 0
    for (const s of parcalar) if (noktayaAciFarki(s, v) < tolerans) destek += s.boy
    if (destek > enCok) { enCok = destek; enIyi = v }
  }
  if (!enIyi) return null
  const uyanlar = parcalar.filter((s) => noktayaAciFarki(s, enIyi) < tolerans)
  if (uyanlar.length < 3) return null
  return { nokta: enIyi, uyanlar, agirlik: enCok }
}

/* ───────────────────────── vektör yardımcıları ───────────────────────── */

const v3 = (x, y, z) => ({ x, y, z })
const cikar3 = (a, b) => v3(a.x - b.x, a.y - b.y, a.z - b.z)
const olcekle3 = (a, k) => v3(a.x * k, a.y * k, a.z * k)
const carpim3 = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
const ic3 = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
const boy3 = (a) => Math.hypot(a.x, a.y, a.z)
const birim3 = (a) => {
  const n = boy3(a)
  return n > 1e-9 ? v3(a.x / n, a.y / n, a.z / n) : v3(0, 0, 1)
}

/** Dünya noktası → görüntü pikseli. */
function izdusum(p, eksen, f, cx, cy) {
  const k = v3(
    p.x * eksen.x.x + p.y * eksen.y.x + p.z * eksen.z.x,
    p.x * eksen.x.y + p.y * eksen.y.y + p.z * eksen.z.y,
    p.x * eksen.x.z + p.y * eksen.y.z + p.z * eksen.z.z,
  )
  if (k.z <= 1e-6) return null
  return { x: cx + (f * k.x) / k.z, y: cy + (f * k.y) / k.z }
}

/** Görüntü pikseli → dünya yönü (kamera merkezinden çıkan ışın). */
function isin(u, v, eksen, f, cx, cy) {
  const k = v3(u - cx, v - cy, f)
  return birim3(v3(ic3(k, eksen.x), ic3(k, eksen.y), ic3(k, eksen.z)))
}

/** Işının zemin düzlemine (y = zeminY) düştüğü dünya noktası. */
function zeminNoktasi(r, zeminY) {
  if (r.y > -1e-6) return null
  const t = zeminY / r.y
  if (!(t > 0) || t > 400) return null
  return v3(r.x * t, zeminY, r.z * t)
}

/* ───────────────────────── ana çözümleme ───────────────────────── */

/**
 * Fotoğrafı çözümler.
 *
 * @param {string} kaynak görüntü adresi (blob/data URL)
 * @param {{kameraYuksekligiM?:number}} secenek
 */
export async function mekaniCozumle(kaynak, secenek = {}) {
  const h = Number(secenek.kameraYuksekligiM) > 0 ? Number(secenek.kameraYuksekligiM) : 1.6
  const g = await griGoruntu(kaynak).catch(() => null)
  if (!g) return { ok: false, sebep: 'okunamadi' }

  const bulanik = bulaniklastir(g.gri, g.w, g.h)
  const { gx, gy, mag } = egimler(bulanik, g.w, g.h)
  const parcalar = parcalariBirlestir(cizgiParcalari(gx, gy, mag, g.w, g.h))
    .filter((s) => s.boy >= 22)
  if (parcalar.length < 6) return { ok: false, sebep: 'cizgi-yok', parcaSayisi: parcalar.length }

  const cx = g.w / 2
  const cy = g.h / 2

  /*
   * ═══════════════════════════════════════════════════════════════════
   * EKSEN TAKIMI — "YUKARI" DOĞRUDAN DİKEY ÇİZGİLERDEN.
   *
   * Önce yukarı yön, iki yatay kaçış noktasının dik çarpımından
   * çıkarılıyordu. Gerçek bir oda fotoğrafında bu çöktü: RANSAC'ın
   * "yatay" saydığı kümeye zemin tahtaları ve eğik duvar dipleri de
   * giriyor, çarpım dünyanın dikeyi yerine BAŞKA bir yatay yön veriyor
   * ve "duvar" zemine yatıyordu (ölçüldü: 20,4 × 3,3 m'lik, zemini
   * kaplayan bir dörtgen).
   *
   * Artık yukarı yön, DİKEY parçaların kendi kaçış noktasından geliyor;
   * yoksa kamera düz tutulmuş sayılıyor. Her aday, bulunan yukarı yöne
   * DİK olmak zorunda: olmayan kaçış noktası yatay sayılmıyor.
   * ═══════════════════════════════════════════════════════════════════
   */
  const dik = []
  const yatay = []
  for (const s of parcalar) {
    if (Math.abs(aciFarki(s.aci, Math.PI / 2)) < 0.3491 /* 20° */) dik.push(s)
    else yatay.push(s)
  }

  /** Kaçış noktası merkeze ne kadar uzak — çok uzaksa "sonsuzda" sayılıyor. */
  const uzaklik = (v) => (v ? Math.hypot(v.x - cx, v.y - cy) : Infinity)

  const dikK = dik.length >= 3 ? kacisNoktasi(dik, 0.045, 500) : null
  const vDik = dikK?.nokta || null

  const yatayK = kacisNoktasi(yatay)
  const v1 = yatayK?.nokta || null
  let v2 = null
  if (yatayK) {
    const kalan = yatay.filter((s) => !yatayK.uyanlar.includes(s))
    const k2 = kacisNoktasi(kalan)
    if (k2) v2 = k2.nokta
  }

  /*
   * ODAK UZAKLIĞI — birbirine dik iki kaçış noktasından: (v1−p)·(v2−p) = −f².
   *
   * Sıra: iki yatay kaçış noktası → dikey + bir yatay → varsayım.
   * Çok uzaktaki (sonsuza yakın) noktalar denkleme girmiyor: oradaki
   * küçük bir hata odağı katlıyor.
   */
  const odakDene = (a, b) => {
    if (!a || !b) return null
    if (uzaklik(a) > g.w * 12 || uzaklik(b) > g.w * 12) return null
    const d = -((a.x - cx) * (b.x - cx) + (a.y - cy) * (b.y - cy))
    if (!(d > 1)) return null
    const aday = Math.sqrt(d)
    return aday > g.w * 0.3 && aday < g.w * 5 ? aday : null
  }
  /*
   * EXIF ODAĞI VARSA O KAZANIYOR.
   *
   * Telefonlar odak uzaklığını kareye yazıyor; kaçış noktalarından
   * türetmekten de tahminden de kesin. Çağıran taraf okuyup veriyor
   * (bkz. exifOdak.js, MekanDene.jsx). Yoksa sıra kaçış noktalarında.
   */
  const exifPx = Number(secenek.odakPx) > 0 ? Number(secenek.odakPx) * (g.w / (g.asilW || g.w)) : null
  let f = exifPx ?? odakDene(v1, v2) ?? odakDene(vDik, v1) ?? odakDene(vDik, v2)
  let varsayim = f == null
  if (!f) f = g.w / 2 / Math.tan((65 * Math.PI) / 360)

  /* Yukarı yön: dikey kaçış noktasından; görüntüde yukarı bakmalı. */
  let yukari = v3(0, -1, 0)
  let yukariBulundu = false
  /*
   * UZAKTAKİ DİKEY KAÇIŞ NOKTASINA GÜVENİLMİYOR.
   *
   * Telefon düz tutulduğunda dikey kenarlar neredeyse paralel kalır ve
   * kaçış noktaları çok uzakta, çok oynak olur. O noktadan çıkan "yukarı"
   * yönü bir derece sapınca ufuk çizgisi kayıyor; duvar dibi ufka ne
   * kadar yakınsa uzaklık o kadar patlıyor (ölçüldü: 9 m'lik duvar
   * 40 m çıktı). Uzaktaki nokta artık yok sayılıyor; kamera düz
   * tutulmuş kabul ediliyor — ki zaten öyle.
   */
  if (vDik && uzaklik(vDik) < g.w * 4) {
    let u = birim3(v3(vDik.x - cx, vDik.y - cy, f))
    if (u.y > 0) u = olcekle3(u, -1)
    /*
     * DENETİM: dünyanın dikeyi görüntüde de büyük ölçüde dikey olmalı.
     * Telefonu 40 dereceden fazla yatırmak zaten kullanışlı bir fotoğraf
     * vermiyor; bundan sapan bir "yukarı" yanlış bulunmuş demektir.
     */
    if (u.y < -0.5) { yukari = u; yukariBulundu = true }
  }

  /* Yatay adaylar: yukarı yöne DİK olmayanlar eleniyor. */
  const yatayYon = []
  for (const v of [v1, v2]) {
    if (!v) continue
    const d = birim3(v3(v.x - cx, v.y - cy, f))
    if (Math.abs(ic3(d, yukari)) > 0.3) continue
    yatayYon.push(d)
  }

  /*
   * HANGİ KAÇIŞ NOKTASI DERİNLİK, HANGİSİ YANAL?
   *
   * Önce "z bileşeni büyük olan derinliktir" deniyordu. Tek bir yatay
   * kaçış noktası bulunduğunda bu kural onu koşulsuz derinlik sayıyor;
   * karşıdan çekilmiş bir odada bulunan tek nokta ise YANAL olandır ve
   * eksenler 90 derece dönük çıkıyordu (ölçüldü: x ve z yer değiştirdi,
   * duvar 6 m yana kaydı).
   *
   * Ayrım artık açıyla: optik eksene 50 dereceden yakın bir kaçış
   * noktası derinliktir, uzaktaki yanaldır.
   */
  let eksen = { x: v3(1, 0, 0), y: yukari, z: v3(0, 0, 1) }
  let derin = null
  let yanal = null
  for (const d of yatayYon) {
    if (Math.abs(d.z) > 0.64) {
      if (!derin || Math.abs(d.z) > Math.abs(derin.z)) derin = d
    } else if (!yanal || Math.abs(d.x) > Math.abs(yanal.x)) yanal = d
  }
  if (derin) {
    let z = derin.z < 0 ? olcekle3(derin, -1) : derin
    let x = birim3(carpim3(yukari, z))
    if (ic3(x, v3(1, 0, 0)) < 0) x = olcekle3(x, -1)
    const zd = birim3(carpim3(x, yukari))
    eksen = { x, y: yukari, z: zd.z >= 0 ? zd : olcekle3(zd, -1) }
  } else if (yanal) {
    let x = yanal.x < 0 ? olcekle3(yanal, -1) : yanal
    let z = birim3(carpim3(x, yukari))
    if (z.z < 0) z = olcekle3(z, -1)
    x = birim3(carpim3(yukari, z))
    if (ic3(x, v3(1, 0, 0)) < 0) x = olcekle3(x, -1)
    eksen = { x, y: yukari, z }
  } else if (yukariBulundu) {
    /* Yalnızca dikey bulundu: kamera yalnızca eğilmiş sayılıyor. */
    let x = birim3(carpim3(yukari, v3(0, 0, 1)))
    if (ic3(x, v3(1, 0, 0)) < 0) x = olcekle3(x, -1)
    /*
     * z İLERİ BAKMALI. Çapraz çarpımın işareti taban takımın elliğine
     * bağlı; denetimsiz bırakılınca z geriye bakıyor, zemine çıkan ışın
     * negatif t veriyor ve bütün uzaklıklar eksi çıkıyordu (ölçüldü:
     * duvar −4,11 m). Dik takım olduğu sürece işareti çevirmek serbest.
     */
    let zz = birim3(carpim3(x, yukari))
    if (zz.z < 0) zz = olcekle3(zz, -1)
    eksen = { x, y: yukari, z: zz }
  }

  const zeminY = -h

  /*
   * ═══════════════════════════════════════════════════════════════════
   * DUVAR — KAMERAYA DİK OLMAK ZORUNDA DEĞİL.
   *
   * Önce duvar "z = sabit" düzlemi sayılıyordu, yani kameraya tam dik.
   * Gerçek fotoğrafların çoğunda böyle bir duvar yok: insan odanın
   * KÖŞESİNE bakarak çekiyor ve iki duvar da uzaklaşıyor. O modelde
   * hiçbir aday sınavı geçemiyor ya da geçen aday zemine yatıyordu.
   *
   * Duvar artık zemindeki bir ÇİZGİYLE tanımlanıyor: çizginin yönü
   * duvarın yönü (u), dikeyle birlikte duvar düzlemini kuruyor, düzlemin
   * kameraya bakan normali n = u × yukarı. Tasarımın konumu bu çerçevede
   * ölçülüyor: x = duvar boyunca, y = zeminden yukarı, z = duvardan öne.
   *
   * ZEMİN–DUVAR ÇİZGİSİNİ AYIRAN ŞEY: üstüyle altının FARKLI görünmesi.
   * Zemindeki parke çizgisinin iki yanı da parkedir; duvarın dibinde ise
   * üstte duvar, altta zemin var. Parlaklık farkı bu yüzden sınav.
   * ═══════════════════════════════════════════════════════════════════
   */

  /** Çizginin iki yanındaki ortalama parlaklık farkı. */
  const karsitlik = (s) => {
    const nx = -Math.sin(s.aci)
    const ny = Math.cos(s.aci)
    let ust = 0
    let alt = 0
    let n = 0
    for (let i = 1; i <= 9; i++) {
      const t = i / 10
      const px = s.x1 + (s.x2 - s.x1) * t
      const py = s.y1 + (s.y2 - s.y1) * t
      const a = { x: Math.round(px - nx * 7), y: Math.round(py - ny * 7) }
      const b = { x: Math.round(px + nx * 7), y: Math.round(py + ny * 7) }
      if (a.x < 0 || a.y < 0 || a.x >= g.w || a.y >= g.h) continue
      if (b.x < 0 || b.y < 0 || b.x >= g.w || b.y >= g.h) continue
      /* Hangi yan yukarıda: ekranda küçük y olan. */
      const ua = a.y < b.y ? a : b
      const aa = a.y < b.y ? b : a
      ust += bulanik[ua.y * g.w + ua.x]
      alt += bulanik[aa.y * g.w + aa.x]
      n++
    }
    return n > 0 ? Math.abs(ust / n - alt / n) : 0
  }

  /*
   * ÇİZGİNİN ÜSTÜ NE KADAR DÜZ?
   *
   * Duvar dibinin üstünde geniş, tek düze bir yüzey vardır; zemindeki
   * bir çizginin üstünde ise yine desenli zemin. Üstteki şeridin
   * parlaklık sapması düşükse aday güçleniyor. Bu, sitenin AVM
   * karesinde doğru duvarı seçtiren ayrım oldu.
   */
  const ustDuzlugu = (s) => {
    const nx = -Math.sin(s.aci)
    const ny = Math.cos(s.aci)
    const d = []
    for (let i = 1; i <= 11; i++) {
      const t = i / 12
      const px = s.x1 + (s.x2 - s.x1) * t
      const py = s.y1 + (s.y2 - s.y1) * t
      for (const pay of [12, 26, 44]) {
        const yon = ny > 0 ? -1 : 1
        const ax = Math.round(px + nx * pay * yon)
        const ay = Math.round(py + ny * pay * yon)
        if (ax < 0 || ay < 0 || ax >= g.w || ay >= g.h) continue
        d.push(bulanik[ay * g.w + ax])
      }
    }
    if (d.length < 6) return 0.5
    const ort = d.reduce((a, b) => a + b, 0) / d.length
    const sap = Math.sqrt(d.reduce((a, b) => a + (b - ort) * (b - ort), 0) / d.length)
    return 0.35 + 0.65 * (1 - Math.min(1, sap / 38))
  }

  const tabanAdaylari = []
  for (const s of parcalar) {
    const my = (s.y1 + s.y2) / 2
    if (my < g.h * 0.3) continue
    /* Karenin en alt şeridi: çerçeve kenarı, masa önü, ayak ucu — duvar dibi değil. */
    if (my > g.h * 0.96) continue
    /* Dik inen parçalar duvar dibi olamaz. */
    if (Math.abs(aciFarki(s.aci, 0)) > 1.0472 /* 60° */) continue
    const p1 = zeminNoktasi(isin(s.x1, s.y1, eksen, f, cx, cy), zeminY)
    const p2 = zeminNoktasi(isin(s.x2, s.y2, eksen, f, cx, cy), zeminY)
    if (!p1 || !p2) continue
    const uzunlukM = Math.hypot(p2.x - p1.x, p2.z - p1.z)
    const z = Math.min(p1.z, p2.z)
    if (!(z > 0.5) || z > 60) continue
    if (!(uzunlukM > 0.4) || uzunlukM > 40) continue
    const k = karsitlik(s)
    /* Üstüyle altı aynı görünen çizgi sınır değildir; zayıf da olsa fark şart. */
    if (k < 6) continue
    const duzluk = ustDuzlugu(s)
    /*
     * DUVAR KAMERAYA BAKMALI.
     *
     * Zemindeki parke çizgisi de uzundur ve zemine düşer; ondan kurulan
     * "duvar" kameraya YANDAN bakar, yani neredeyse bir çizgiye iner.
     * Böyle bir yüzeye ekran konmaz. Duvarın normali ile duvara bakış
     * yönü arasındaki açı 60 dereceden büyükse aday eleniyor — parke
     * çizgileri tam burada düşüyor (ölçüldü: 14,5 m'lik sahte duvar).
     */
    const om = v3((p1.x + p2.x) / 2, zeminY, (p1.z + p2.z) / 2)
    const uu = birim3(v3(p2.x - p1.x, 0, p2.z - p1.z))
    const nn = birim3(carpim3(v3(0, 1, 0), uu))
    const bakis = birim3(om)
    const yuz = Math.abs(ic3(nn, bakis))
    /*
     * SERT ELEME YERİNE PUANLAMA.
     *
     * Karşıtlık ve "kameraya bakma" eşikleri gerçek fotoğrafları da
     * reddediyordu (ölçüldü: sitenin AVM karesinde 38 aday zemine
     * düşüyor, hiçbiri eşikleri geçemiyor). Artık hiçbiri kapı değil,
     * hepsi puan: zayıf aday elenmiyor, güçlü aday kazanıyor. Yalnızca
     * zemine hiç düşmeyen parça eleniyor — onun ölçüsü zaten yok.
     */
    const enPuani = uzunlukM > 1.2 && uzunlukM < 9 ? 1 : 0.5
    /*
     * YAKIN DUVAR TERCİH EDİLİYOR.
     *
     * Ufka yakın bir çizgi matematikte geçerli ama fiziksel olarak
     * çok uzakta: ufka iki piksel yaklaşmak duvarı on metre öteye
     * atıyor (ölçüldü: AVM karesinde 38 m'de 30 m'lik duvar). Ekran
     * konacak duvar tipik olarak 2–10 m ötede.
     */
    const uzakPuani = 1 / (1 + Math.pow(Math.max(0, z - 7) / 7, 2))
    const puan =
      s.boy * (0.2 + Math.min(1, k / 30)) * (0.25 + yuz) * enPuani * uzakPuani * duzluk
    tabanAdaylari.push({ s, p1, p2, uzunlukM, karsit: k, puan })
  }
  tabanAdaylari.sort((a, b) => b.puan - a.puan)
  const taban = tabanAdaylari[0] || null
  if (!taban) return { ok: false, sebep: 'taban-yok', parcaSayisi: parcalar.length }

  /*
   * DUVARIN ENİ: AYNI DOĞRU ÜZERİNDEKİ BÜTÜN PARÇALAR.
   *
   * Seçilen parça çoğu zaman duvar dibinin yalnızca bir bölümü: araya
   * giren bir eşya, gölge ya da kadraj kenarı çizgiyi bölüyor. Tek
   * parçanın boyu alınınca 4 metrelik duvar 0,8 m ölçülüyordu. Aynı
   * dünya doğrusu üzerindeki bütün adaylar birleştiriliyor.
   */
  const uHam = birim3(v3(taban.p2.x - taban.p1.x, 0, taban.p2.z - taban.p1.z))
  const nHam = birim3(carpim3(v3(0, 1, 0), uHam))
  const taban0 = taban.p1
  const izd = (p) => (p.x - taban0.x) * uHam.x + (p.z - taban0.z) * uHam.z
  const uzakDuzlem = (p) => Math.abs((p.x - taban0.x) * nHam.x + (p.z - taban0.z) * nHam.z)
  let tMin = Math.min(0, izd(taban.p2))
  let tMax = Math.max(0, izd(taban.p2))
  for (const aday of tabanAdaylari) {
    if (aday === taban) continue
    if (uzakDuzlem(aday.p1) > 0.25 || uzakDuzlem(aday.p2) > 0.25) continue
    const ud = birim3(v3(aday.p2.x - aday.p1.x, 0, aday.p2.z - aday.p1.z))
    if (Math.abs(ud.x * uHam.x + ud.z * uHam.z) < 0.9) continue
    tMin = Math.min(tMin, izd(aday.p1), izd(aday.p2))
    tMax = Math.max(tMax, izd(aday.p1), izd(aday.p2))
  }
  /* 1,5 m'den dar bir duvar gerçekçi değil: en az 2,5 m'ye açılıyor. */
  if (tMax - tMin < 1.5) {
    const o = (tMin + tMax) / 2
    tMin = o - 1.25
    tMax = o + 1.25
  }
  const tabanEn = tMax - tMin
  const ortaT = (tMin + tMax) / 2
  const orta = v3(
    taban0.x + uHam.x * ortaT,
    zeminY,
    taban0.z + uHam.z * ortaT,
  )
  const u = uHam
  /* u ekranda sağa baksın ki "X — sağa" gerçekten sağ olsun. */
  const uSag = izdusum(v3(orta.x + u.x, orta.y, orta.z + u.z), eksen, f, cx, cy)
  const uOrta = izdusum(orta, eksen, f, cx, cy)
  const uYon = uSag && uOrta && uSag.x < uOrta.x ? olcekle3(u, -1) : u
  /* Normal: duvar düzleminin kameraya bakan yönü. */
  let n = birim3(carpim3(v3(0, 1, 0), uYon))
  /* Kameraya (orijine) doğru: orta noktadan bakıldığında ters yön. */
  if (ic3(n, orta) > 0) n = olcekle3(n, -1)

  /*
   * DUVAR YÜKSEKLİĞİ — tavan/duvar üstü çizgisinden.
   *
   * Işın duvar düzlemiyle kesiştiriliyor; kesişimin zeminden yüksekliği
   * duvarın boyu. 1,8–4,5 m dışındaki sonuçlar kabul edilmiyor, hiçbiri
   * geçmezse ev/ofis için tipik 2,7 m varsayılıyor.
   */
  const duzlemKesisimi = (r) => {
    const pay = ic3(orta, n)
    const bol = ic3(r, n)
    if (Math.abs(bol) < 1e-6) return null
    const t = pay / bol
    return t > 0.2 && t < 200 ? v3(r.x * t, r.y * t, r.z * t) : null
  }
  let duvarBoy = null
  let enIyiTavan = 0
  const tavanAdaylari = []
  const ustler = parcalar
    .filter((s) => (s.y1 + s.y2) / 2 < g.h * 0.6 && Math.abs(aciFarki(s.aci, 0)) < 1.0472)
    .sort((a, b) => b.boy - a.boy)
  /* Tavan çizgisi tabanla aynı duvarda: görüntüde yatay olarak örtüşmeli. */
  const tabanSol = Math.min(taban.s?.x1 ?? 0, taban.s?.x2 ?? g.w)
  const tabanSag = Math.max(taban.s?.x1 ?? 0, taban.s?.x2 ?? g.w)
  for (const s of ustler) {
    const sol = Math.min(s.x1, s.x2)
    const sag = Math.max(s.x1, s.x2)
    const ortusme = Math.min(sag, tabanSag) - Math.max(sol, tabanSol)
    if (ortusme < (sag - sol) * 0.5) continue
    const q1 = duzlemKesisimi(isin(s.x1, s.y1, eksen, f, cx, cy))
    const q2 = duzlemKesisimi(isin(s.x2, s.y2, eksen, f, cx, cy))
    if (!q1 || !q2) continue
    /*
     * Tavan çizgisi DUVARIN KENDİ tavanı olmalı: yan duvarın tavanı bu
     * düzlemde uzaklaştıkça yükseliyormuş gibi görünüyor ve 2,8 m'lik
     * oda 3,8 m ölçülüyordu. İki ucun yüksekliği birbirine yakın ve
     * çizgi duvar boyunca uzanıyor olmalı.
     */
    const y1 = q1.y - zeminY
    const y2 = q2.y - zeminY
    if (!(y1 > 0.3) || !(y2 > 0.3)) continue
    /* İki ucun yüksekliği birbirine yakın olmalı (oransal, metrik değil:
       uzaklık yanlışsa metrik eşik de yanlış olur). */
    if (Math.abs(y1 - y2) > Math.max(y1, y2) * 0.22) continue
    const yon = birim3(v3(q2.x - q1.x, 0, q2.z - q1.z))
    if (Math.abs(yon.x * uYon.x + yon.z * uYon.z) < 0.85) continue
    const yuk = (y1 + y2) / 2
    /*
     * EN YÜKSEK GEÇERLİ ÇİZGİ KAZANIYOR.
     *
     * Önce "ilk bulunan" alınıyordu; duvarda bir raf, pano ya da kapı
     * üstü varsa tavandan önce o geliyor ve 2,8 m'lik duvar 2,3 m
     * ölçülüyordu. Tavan–duvar birleşimi duvardaki EN ÜST yatay çizgi.
     */
    /*
     * YÜKSEKLİK PENCERESİ YOK.
     *
     * "1,8–4,5 m arası olsun" demek, uzaklık yanlış hesaplanmışsa doğru
     * tavan çizgisini de eliyordu (ölçüldü: AVM karesinde duvarın üstü
     * 30 m uzaklıkta 6 m çıkıyor ve reddediliyor, ölçek dayanaksız
     * kalıyordu). Ölçek zaten bu çizgiden kuruluyor; onu önceden bir
     * aralığa hapsetmek dairesel bir koşul.
     */
    const puan = s.boy * (0.3 + Math.min(1, karsitlik(s) / 40))
    enIyiTavan = Math.max(enIyiTavan, puan)
    tavanAdaylari.push({ yuk, puan })
  }
  /*
   * TAVAN–DUVAR BİRLEŞİMİ: GÜÇLÜ KENAR, EŞİTLERDE EN YÜKSEĞİ.
   *
   * "İlk bulunan" alınınca duvardaki raf/kapı üstü tavan sanılıyor ve
   * 2,8 m'lik duvar 2,3 m ölçülüyordu; "en yüksek" alınınca da tavandaki
   * kiriş ya da aydınlatma 4 m'ye çıkarıyordu. İkisi birden: önce güçlü
   * kenarlar seçiliyor, aralarından en yükseği alınıyor.
   */
  for (const a of tavanAdaylari) {
    if (a.puan < enIyiTavan * 0.7) continue
    if (duvarBoy == null || a.yuk > duvarBoy) duvarBoy = a.yuk
  }
  /*
   * ═══════════════════════════════════════════════════════════════════
   * TAVAN BULUNDUYSA ÖLÇEĞİN DAYANAĞI O.
   *
   * Kamera yüksekliği iyi bir başlangıç ama duvar dibi ufka yaklaştıkça
   * uzaklık hatası patlıyor: iki piksellik ufuk kayması duvarı on metre
   * öteye atıyor (ölçüldü: 9 m'lik AVM duvarı 30 m). Oysa iç mekânda
   * tavan yüksekliği çok daha dar bir aralıkta — 2,4 ile 3,2 m arası.
   *
   * Geometri kamera yüksekliğiyle DOĞRUSAL: hepsini bir katsayıyla
   * çarpmak tutarlı bir sahne veriyor. Tavan çizgisi bulunduysa ölçek
   * duvarı 2,7 m yapacak katsayıyla düzeltiliyor; kullanıcıya gösterilen
   * kamera yüksekliği de o katsayıyla güncelleniyor, yani kutudaki sayı
   * hâlâ doğru ve "düzelt" ile elle verilen değer bu düzeltmeyi kapatıyor.
   * ═══════════════════════════════════════════════════════════════════
   */
  let olcek = 1
  const hedefBoy = Number(secenek.hedefDuvarBoyM) > 0 ? Number(secenek.hedefDuvarBoyM) : 2.7
  if (duvarBoy > 0 && secenek.tavandanOlcek !== false) {
    olcek = hedefBoy / duvarBoy
    /* Çılgın düzeltme yok: en çok üç kat büyütüp küçültüyoruz. */
    olcek = Math.min(3, Math.max(0.33, olcek))
  }
  if (!(duvarBoy > 0)) duvarBoy = 2.7

  const coz = {
    ok: true,
    varsayilanOdak: varsayim,
    tavandanOlcek: olcek !== 1,
    kameraYuksekligiM: h * olcek,
    zeminY: zeminY * olcek,
    odak: f,
    merkez: { x: cx, y: cy },
    goruntu: { w: g.w, h: g.h, asilW: g.asilW, asilH: g.asilH },
    eksen,
    duvar: {
      /* Zemindeki orta nokta, duvar boyunca yön, kameraya bakan normal. */
      orta: v3(orta.x * olcek, orta.y * olcek, orta.z * olcek),
      u: uYon,
      n,
      enM: Math.max(0.8, tabanEn * olcek),
      boyM: duvarBoy * olcek,
      kose: null,
    },
    parcaSayisi: parcalar.length,
    dikSayisi: dik.length,
    tabanBulundu: true,
    yukariBulundu,
  }
  coz.duvar.kose = duvarDortgeni(coz)
  if (!coz.duvar.kose) return { ok: false, sebep: 'izdusum-yok' }
  coz.duvar.doluluk = dolulukHaritasi(coz, bulanik, g)
  /*
   * SON DENETİM — ÇIKAN DÖRTGEN GERÇEKTEN DUVAR MI?
   *
   * Buraya kadarki her adım tek başına makul görünüp birlikte saçma bir
   * sonuç verebiliyor: zemine yatmış, ters dönmüş ya da kadrajın dışına
   * taşmış bir dörtgen. Üstü altından yukarıda olmalı ve dörtgen büyük
   * ölçüde fotoğrafın içinde kalmalı. Geçemezse uydurmuyoruz; kullanıcı
   * elle işaretlemeye yönlendiriliyor.
   */
  const kk = coz.duvar.kose
  const ustY = (kk[0].y + kk[1].y) / 2
  const altY = (kk[2].y + kk[3].y) / 2
  if (!(altY - ustY > 0.04)) return { ok: false, sebep: 'ters-dortgen' }
  const icerde = kk.filter((p) => p.x > -0.35 && p.x < 1.35 && p.y > -0.35 && p.y < 1.35).length
  if (icerde < 3) return { ok: false, sebep: 'kadraj-disi' }
  return coz
}

/*
 * ═══════════════════════════════════════════════════════════════════════
 * DUVARIN NERESİ BOŞ — KAPI, PENCERE, PANO.
 *
 * Tasarım duvarın tam ortasına konuyordu; o orta çoğu zaman bir kapının
 * ya da pencerenin üstüne düşüyor. Duvarın kendi yüzeyi tek düzedir;
 * kapı, pencere, tablo ondan AYRI bir parlaklıkta. Duvar bir ızgaraya
 * bölünüp her gözün parlaklığı duvarın ortancasıyla karşılaştırılıyor;
 * ayrışan gözler "dolu" sayılıyor.
 *
 * Nesne tanıma değil: neyin kapı neyin tablo olduğu bilinmiyor, yalnızca
 * "burası duvarın kendisi değil" deniyor. Ekranı oraya koymamak için bu
 * yetiyor.
 * ═══════════════════════════════════════════════════════════════════════
 */
const IZGARA_X = 44
const IZGARA_Y = 16

function dolulukHaritasi(coz, gri, g) {
  const d = new Uint8Array(IZGARA_X * IZGARA_Y)
  const parlak = new Float32Array(IZGARA_X * IZGARA_Y)
  const gecerli = []
  const yari = coz.duvar.enM / 2
  for (let j = 0; j < IZGARA_Y; j++) {
    for (let i = 0; i < IZGARA_X; i++) {
      const x = -yari + ((i + 0.5) / IZGARA_X) * coz.duvar.enM
      const y = ((j + 0.5) / IZGARA_Y) * coz.duvar.boyM
      const q = izdusum(duvarNoktasi(coz, x, y, 0), coz.eksen, coz.odak, coz.merkez.x, coz.merkez.y)
      const k = j * IZGARA_X + i
      if (!q || q.x < 1 || q.y < 1 || q.x >= g.w - 1 || q.y >= g.h - 1) { d[k] = 1; continue }
      const b = gri[Math.round(q.y) * g.w + Math.round(q.x)]
      parlak[k] = b
      gecerli.push(b)
    }
  }
  if (gecerli.length < 20) return d
  gecerli.sort((a, b) => a - b)
  const ortanca = gecerli[Math.floor(gecerli.length / 2)]
  for (let k = 0; k < d.length; k++) {
    if (d[k]) continue
    if (Math.abs(parlak[k] - ortanca) > 28) d[k] = 1
  }
  return d
}

/**
 * Tasarım için duvarda uygun yer: dolu gözlerden kaçınan, olabildiğince
 * ortalı bir konum. Dönen değer {x, y} — duvar çerçevesinde metre.
 */
export function uygunYer(coz, enM, boyM) {
  const varsayilan = { x: 0, y: Math.max(boyM / 2 + 0.2, (coz?.duvar?.boyM || 2.7) / 2) }
  const d = coz?.duvar?.doluluk
  if (!d || !(enM > 0) || !(boyM > 0)) return varsayilan
  const duvarEn = coz.duvar.enM
  const duvarBoy = coz.duvar.boyM
  const gw = Math.max(1, Math.round((enM / duvarEn) * IZGARA_X))
  const gh = Math.max(1, Math.round((boyM / duvarBoy) * IZGARA_Y))
  if (gw >= IZGARA_X || gh >= IZGARA_Y) return varsayilan
  /* Zeminden 0,4 m altı ve tavana 0,1 m kalan şerit kullanılmıyor. */
  const altSinir = Math.floor((0.4 / duvarBoy) * IZGARA_Y)
  const ustSinir = IZGARA_Y - Math.max(1, Math.floor((0.1 / duvarBoy) * IZGARA_Y))
  let enIyi = null
  for (let j = altSinir; j + gh <= ustSinir; j++) {
    for (let i = 0; i + gw <= IZGARA_X; i++) {
      let dolu = 0
      for (let b = 0; b < gh; b++) for (let a = 0; a < gw; a++) if (d[(j + b) * IZGARA_X + (i + a)]) dolu++
      /* Ortaya ve göz hizasına yakınlık ufak bir tercih. */
      const ortaFark = Math.abs(i + gw / 2 - IZGARA_X / 2) / IZGARA_X
      const hedefY = Math.min(ustSinir - gh, Math.max(altSinir, Math.round((1.5 / duvarBoy) * IZGARA_Y - gh / 2)))
      const yFark = Math.abs(j - hedefY) / IZGARA_Y
      const puan = dolu * 100 + ortaFark * 8 + yFark * 6
      if (!enIyi || puan < enIyi.puan) enIyi = { i, j, puan, dolu }
    }
  }
  if (!enIyi) return varsayilan
  return {
    x: -duvarEn / 2 + ((enIyi.i + gw / 2) / IZGARA_X) * duvarEn,
    y: ((enIyi.j + gh / 2) / IZGARA_Y) * duvarBoy,
  }
}

/** Duvar çerçevesindeki (x: duvar boyunca, y: zeminden, z: duvardan öne) nokta. */
function duvarNoktasi(coz, x, y, z) {
  const { orta, u, n } = coz.duvar
  return v3(
    orta.x + u.x * x + n.x * z,
    orta.y + y,
    orta.z + u.z * x + n.z * z,
  )
}

/** Duvarın dört köşesi, 0–1 oranlı görüntü koordinatında (SÜ, SağÜ, SağA, SolA). */
export function duvarDortgeni(coz) {
  if (!coz?.duvar?.u) return null
  const { eksen, odak, merkez, goruntu, duvar } = coz
  const yari = duvar.enM / 2
  const k = [
    duvarNoktasi(coz, -yari, duvar.boyM, 0),
    duvarNoktasi(coz, +yari, duvar.boyM, 0),
    duvarNoktasi(coz, +yari, 0, 0),
    duvarNoktasi(coz, -yari, 0, 0),
  ].map((p) => {
    const q = izdusum(p, eksen, odak, merkez.x, merkez.y)
    return q ? { x: q.x / goruntu.w, y: q.y / goruntu.h } : null
  })
  return k.every(Boolean) ? k : null
}

/**
 * Tasarımın dört köşesi — duvar üzerindeki konumuna göre.
 *
 * x: duvar boyunca sağa (m) · y: zeminden yukarı (m) · z: duvardan öne (m)
 * donusDer: dikey eksen çevresinde dönüş (derece).
 */
export function tasarimKoseleri(coz, { x = 0, y = 1.2, z = 0, enM, boyM, donusDer = 0 }) {
  if (!coz?.ok || !coz.duvar?.u || !(enM > 0) || !(boyM > 0)) return null
  const { eksen, odak, merkez, goruntu } = coz
  const a = (donusDer * Math.PI) / 180
  const ca = Math.cos(a)
  const sa = Math.sin(a)
  const yariEn = enM / 2
  const yariBoy = boyM / 2
  const kose = [
    [-yariEn, +yariBoy],
    [+yariEn, +yariBoy],
    [+yariEn, -yariBoy],
    [-yariEn, -yariBoy],
  ].map(([du, dv]) => {
    /* Dönüş duvar düzleminde: yatay kenar normale doğru açılıyor. */
    const q = izdusum(
      duvarNoktasi(coz, x + du * ca, y + dv, z + du * sa),
      eksen, odak, merkez.x, merkez.y,
    )
    return q ? { x: q.x / goruntu.w, y: q.y / goruntu.h } : null
  })
  return kose.every(Boolean) ? kose : null
}

/** Tasarımın merkezinin görüntüdeki yeri — ok tutamaklarını oraya koymak için. */
export function tasarimMerkezi(coz, { x = 0, y = 1.2, z = 0 }) {
  if (!coz?.ok || !coz.duvar?.u) return null
  const q = izdusum(duvarNoktasi(coz, x, y, z), coz.eksen, coz.odak, coz.merkez.x, coz.merkez.y)
  return q ? { x: q.x / coz.goruntu.w, y: q.y / coz.goruntu.h } : null
}

/** Merkezden bir eksen yönünde uzanan okun ucu (0–1 oranlı). */
export function eksenOkUcu(coz, { x = 0, y = 1.2, z = 0 }, eksenAdi, boyM = 0.6) {
  if (!coz?.ok || !coz.duvar?.u) return null
  const p =
    eksenAdi === 'x' ? duvarNoktasi(coz, x + boyM, y, z)
      : eksenAdi === 'y' ? duvarNoktasi(coz, x, y + boyM, z)
        : duvarNoktasi(coz, x, y, z + boyM)
  const q = izdusum(p, coz.eksen, coz.odak, coz.merkez.x, coz.merkez.y)
  return q ? { x: q.x / coz.goruntu.w, y: q.y / coz.goruntu.h } : null
}

/* ───────────────────────── elle işaretleme ───────────────────────── */

/**
 * ELLE EKSEN: O, X, Y, Z noktaları + her eksenin gerçek uzunluğu.
 *
 * Otomatik bulmanın tutmadığı fotoğraflarda tek dayanak bu. Üç eksenin
 * BİRBİRİNE DİK olduğu biliniyor; bilinmeyen, dört noktanın kameradan
 * uzaklığı ve odak uzaklığı.
 *
 * ÇÖZÜM: kamera merkezinden her noktaya birer ışın çıkıyor. Noktalar bu
 * ışınların üzerinde, bilinmeyen birer katsayıyla (s) duruyor. Diklik üç
 * denklem veriyor; Newton ile s katsayıları çözülüyor. Odak bilinmediği
 * için bir aralık taranıyor ve üç eksenin ölçeği birbirini en çok tutan
 * odak seçiliyor — doğru odakta "1 metre" üç eksende de aynı sayıda
 * piksel eder.
 */
/**
 * DİKLİK ÇÖZÜMÜ — verilen odak uzaklığı için O, X, Y, Z derinlikleri.
 *
 * Kamera merkezinden dört noktaya birer ışın çıkıyor; noktalar bu
 * ışınların üzerinde, bilinmeyen birer katsayıyla (s) duruyor. Üç eksenin
 * birbirine dik olması üç denklem veriyor, üç de bilinmeyen var — Newton
 * ile çözülüyor. P noktaları PİKSEL cinsinden, cx/cy ana nokta.
 *
 * lx/ly/lz verilirse dönen "sapma", üç eksenin metre başına uzunluğunun
 * birbirini ne kadar tuttuğunu söyler; odak taranırken ölçüt odur.
 */
function dikCozum(P, f, cx, cy, lx = 1, ly = 1, lz = 1) {
  const a = (p) => birim3(v3(p.x - cx, p.y - cy, f))
  const aO = a(P.o)
  const aX = a(P.x)
  const aY = a(P.y)
  const aZ = a(P.z)
  /* (sI·aI − aO)·(sJ·aJ − aO) = 0 — üç çift için. */
  const ciftler = [[aX, aY, 0, 1], [aX, aZ, 0, 2], [aY, aZ, 1, 2]]
  const s = [1, 1, 1] /* sX, sY, sZ */
  const d = [ic3(aX, aO), ic3(aY, aO), ic3(aZ, aO)]
  const n = [aX, aY, aZ]
  for (let tur = 0; tur < 40; tur++) {
    /* Newton: F(s) = 0, 3×3 Jacobian. */
    const F = [0, 0, 0]
    const J = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
    ciftler.forEach(([, , i, j], k) => {
      const nn = ic3(n[i], n[j])
      F[k] = s[i] * s[j] * nn - s[i] * d[i] - s[j] * d[j] + 1
      J[k][i] = s[j] * nn - d[i]
      J[k][j] = s[i] * nn - d[j]
    })
    /* 3×3 çözüm (Cramer). */
    const det =
      J[0][0] * (J[1][1] * J[2][2] - J[1][2] * J[2][1]) -
      J[0][1] * (J[1][0] * J[2][2] - J[1][2] * J[2][0]) +
      J[0][2] * (J[1][0] * J[2][1] - J[1][1] * J[2][0])
    if (Math.abs(det) < 1e-12) return null
    const sut = (c) => J.map((r, i2) => r.map((v, j2) => (j2 === c ? F[i2] : v)))
    const detOf = (m) =>
      m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
      m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
      m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
    const ds = [detOf(sut(0)) / det, detOf(sut(1)) / det, detOf(sut(2)) / det]
    let enBuyuk = 0
    for (let i = 0; i < 3; i++) {
      s[i] -= ds[i]
      if (!Number.isFinite(s[i]) || s[i] <= 0.01) return null
      enBuyuk = Math.max(enBuyuk, Math.abs(ds[i]))
    }
    if (enBuyuk < 1e-9) break
  }
  const O = aO
  const X3 = cikar3(olcekle3(aX, s[0]), O)
  const Y3 = cikar3(olcekle3(aY, s[1]), O)
  const Z3 = cikar3(olcekle3(aZ, s[2]), O)
  const bx = boy3(X3)
  const by = boy3(Y3)
  const bz = boy3(Z3)
  if (!(bx > 1e-6) || !(by > 1e-6) || !(bz > 1e-6)) return null
  /* Doğru odakta üç eksenin metre başına birim uzunluğu eşit olur. */
  const k = [bx / lx, by / ly, bz / lz]
  const ort = (k[0] + k[1] + k[2]) / 3
  const sapma = Math.max(...k.map((v) => Math.abs(v - ort))) / ort
  return { f, s, O, X3, Y3, Z3, olcek: ort, sapma }
}

/**
 * İŞARETLENEN OKLARDAN EKSEN TAKIMI — "Kendi mekânında dene"nin yeni yolu.
 *
 * Kullanıcı başlangıcı (duvar köşesi) ve üç okun ucunu fotoğrafın üstünde
 * kendisi koyuyor. Buradan çıkan şey tam bir kamera: tasarım artık duvarın
 * eğimine oturmuş gerçek perspektifle çiziliyor.
 *
 * ODAK NEDEN TARANMIYOR: üç diklik denklemine karşı dört bilinmeyen var
 * (üç derinlik + odak). Eski yol bunu "üç eksenin metre uzunluğu da
 * yazılır" varsayımıyla kapatıyordu; yeni akışta uzunluk İSTEĞE BAĞLI.
 * Onun yerine odak sabitleniyor: EXIF'te varsa oradan, yoksa tipik telefon
 * kamerası (yaklaşık 65° yatay görüş). Kalan üç denklem üç bilinmeyeni
 * tam olarak belirliyor, çözüm de her sürüklemede anında geliyor.
 *
 * ÖLÇEK: kullanıcı bir kenarın metresini yazarsa oradan. Yazmazsa kamera
 * yüksekliği varsayılıyor ve sonuç "yaklaşık" diye işaretleniyor.
 */
export function elleEksenCozum({
  o, x, y, z, goruntu, odakPx,
  olcekEkseni = 'x', olcekM = 0, kameraYuksekligiM = 1.6,
}) {
  if (!o || !x || !y || !z || !(goruntu?.w > 0)) return { ok: false, sebep: 'eksik' }
  const W = goruntu.w
  const H = goruntu.h
  const cx = W / 2
  const cy = H / 2
  const pik = (p) => ({ x: p.x * W, y: p.y * H })
  const P = { o: pik(o), x: pik(x), y: pik(y), z: pik(z) }
  /* Tipik telefon: 35 mm karşılığı ~26 mm, yani odak ≈ 0,74 × genişlik. */
  const f = odakPx > 0 ? odakPx : W * 0.74
  const isinla = (p) => birim3(v3(p.x - cx, p.y - cy, f))
  const aO = isinla(P.o)
  const aUc = [isinla(P.x), isinla(P.y), isinla(P.z)]

  /*
   * EKSEN TAKIMI — ÇİZGİNİN DÜZLEMİNDEN.
   *
   * İşaretlenen her ok, kamera merkezinden geçen bir DÜZLEM belirliyor:
   * başlangıcın ışını ile ok ucunun ışını o düzlemi geriyor. Eksenin
   * gerçek yönü, uzaklığı ne olursa olsun, bu düzlemin içindedir — yani
   * düzlemin normaline diktir. Üç ok üç denklem veriyor, dönme de üç
   * serbestlikte; takım tam olarak belirleniyor.
   *
   * NEDEN DERİNLİKLE DEĞİL: önce noktaların kameradan uzaklıkları
   * çözülüyordu. Duvar 6 m ötedeyken bir metrelik okun perspektifi çok
   * az değişiyor, denklem takımı neredeyse tekil kalıyor ve Newton
   * dağılıyordu (ölçüldü: sentetik odada determinant 7e−6, çözüm yok).
   * Yön denklemi uzaklığı hiç içermediği için bu sorun ortadan kalkıyor.
   */
  const normal = aUc.map((a) => {
    const nk = carpim3(aO, a)
    const b = boy3(nk)
    return b > 1e-7 ? olcekle3(nk, 1 / b) : null
  })
  if (normal.some((n) => !n)) return { ok: false, sebep: 'cakisik' }

  /* Başlangıç tahmini: zayıf perspektif (ok kirişleri) + Gram-Schmidt. */
  let ex = birim3(cikar3(aUc[0], aO))
  const yHam = cikar3(aUc[1], aO)
  let ey = birim3(cikar3(yHam, olcekle3(ex, ic3(yHam, ex))))
  let ez = birim3(carpim3(ex, ey))
  if (ic3(ez, cikar3(aUc[2], aO)) < 0) ez = olcekle3(ez, -1)
  if (![ex, ey, ez].every((e) => Number.isFinite(e.x))) return { ok: false, sebep: 'cakisik' }

  /* Gauss-Newton: artık r_k = n_k · e_k, bilinmeyen küçük dönme w. */
  for (let tur = 0; tur < 40; tur++) {
    const e = [ex, ey, ez]
    const r = [ic3(normal[0], ex), ic3(normal[1], ey), ic3(normal[2], ez)]
    /* J[k][i] = n_k · (ĝ_i × ĝ_k) takımın içinde — ε işaretiyle. */
    const J = [
      [0, -ic3(normal[0], ez), ic3(normal[0], ey)],
      [ic3(normal[1], ez), 0, -ic3(normal[1], ex)],
      [-ic3(normal[2], ey), ic3(normal[2], ex), 0],
    ]
    const det =
      J[0][0] * (J[1][1] * J[2][2] - J[1][2] * J[2][1]) -
      J[0][1] * (J[1][0] * J[2][2] - J[1][2] * J[2][0]) +
      J[0][2] * (J[1][0] * J[2][1] - J[1][1] * J[2][0])
    if (!(Math.abs(det) > 1e-9)) break
    const sut = (c2) => J.map((sat, i2) => sat.map((v, j2) => (j2 === c2 ? -r[i2] : v)))
    const detOf = (m) =>
      m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
      m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
      m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
    let w = [detOf(sut(0)) / det, detOf(sut(1)) / det, detOf(sut(2)) / det]
    if (!w.every(Number.isFinite)) break
    /* Adım sınırı: büyük düzeltme takımı ters çevirebiliyor. */
    const bw = Math.hypot(w[0], w[1], w[2])
    if (bw > 0.35) w = w.map((v) => (v * 0.35) / bw)
    const yx = v3(e[0].x + w[2] * e[1].x - w[1] * e[2].x, e[0].y + w[2] * e[1].y - w[1] * e[2].y, e[0].z + w[2] * e[1].z - w[1] * e[2].z)
    const yy = v3(e[1].x + w[0] * e[2].x - w[2] * e[0].x, e[1].y + w[0] * e[2].y - w[2] * e[0].y, e[1].z + w[0] * e[2].z - w[2] * e[0].z)
    ex = birim3(yx)
    ey = birim3(cikar3(yy, olcekle3(ex, ic3(yy, ex))))
    ez = birim3(carpim3(ex, ey))
    if (![ex, ey, ez].every((v) => Number.isFinite(v.x))) return { ok: false, sebep: 'cozulemedi' }
    if (bw < 1e-10) break
  }
  if (ic3(ez, cikar3(aUc[2], aO)) < 0) { ez = olcekle3(ez, -1); ex = olcekle3(ex, -1) }

  /*
   * EKSENLERİN İŞARETİ — kullanıcının oklarına göre.
   *
   * Takım dik olmak zorunda ama hangi ucun artı olduğunu diklik
   * söylemiyor; onu oklar söylüyor. Her eksen, kendi okunun gösterdiği
   * yöne çevriliyor; Y ayrıca dünyanın yukarısına bakıyor.
   */
  if (ic3(ex, cikar3(aUc[0], aO)) < 0) ex = olcekle3(ex, -1)
  if (ey.y > 0) ey = olcekle3(ey, -1) /* dünyanın yukarısı görüntüde yukarı */
  ez = birim3(carpim3(ex, ey))
  if (ic3(ez, cikar3(aUc[2], aO)) < 0) ez = olcekle3(ez, -1)
  const eksen = { x: ex, y: ey, z: ez }

  /*
   * OK UZUNLUKLARI — başlangıcın uzaklığı 1 kabul edilerek.
   *
   * t·aO + L·e = s·a denklemi a ile çarpımlanınca uzaklık düşüyor;
   * geriye L/t oranı kalıyor. Mutlak ölçek aşağıda, ya yazılan metreden
   * ya da kamera yüksekliğinden geliyor.
   */
  const c = { O: aO }
  const boyuHam = [ex, ey, ez].map((e, k) => {
    const n2 = normal[k]
    const payda = ic3(carpim3(e, aUc[k]), n2)
    if (!(Math.abs(payda) > 1e-9)) return 0
    return -ic3(carpim3(aO, aUc[k]), n2) / payda
  })
  if (boyuHam.some((b) => !(b > 1e-6) || !Number.isFinite(b))) return { ok: false, sebep: 'cozulemedi' }

  /*
   * ÖLÇEK: birim → metre.
   *
   * Yazılan kenar uzunluğu varsa ondan; yoksa kameranın zeminden
   * yüksekliğinden. Başlangıç noktası zeminde olduğu için kameranın
   * zemin düzlemine uzaklığı −(O·ey) kadar birim eder.
   */
  const boyu = { x: boyuHam[0], y: boyuHam[1], z: boyuHam[2] }
  const kamBirim = -ic3(c.O, ey)
  let olcek = 0
  let yaklasik = true
  if (olcekM > 0 && boyu[olcekEkseni] > 1e-9) {
    olcek = boyu[olcekEkseni] / olcekM
    yaklasik = false
  } else if (kamBirim > 1e-9) {
    olcek = kamBirim / Math.max(0.3, kameraYuksekligiM)
  }
  if (!(olcek > 1e-12) || !Number.isFinite(olcek)) return { ok: false, sebep: 'olcek' }

  /* O noktasının dünya koordinatı (kamera merkezli, metre). */
  const Om = olcekle3(c.O, 1 / olcek)
  const Od = v3(ic3(Om, ex), ic3(Om, ey), ic3(Om, ez))
  const zeminY = Od.y
  if (!Number.isFinite(Od.x) || !Number.isFinite(Od.z)) return { ok: false, sebep: 'cozulemedi' }

  const kenarM = { x: boyu.x / olcek, y: boyu.y / olcek, z: boyu.z / olcek }
  return {
    ok: true,
    elle: true,
    yaklasik,
    varsayilanOdak: !(odakPx > 0),
    tabanBulundu: true,
    kameraYuksekligiM: -zeminY,
    zeminY,
    odak: f,
    merkez: { x: cx, y: cy },
    goruntu,
    eksen,
    kenarM,
    /*
     * Duvar: işaretlenen başlangıçtan geçen, X eksenini içeren düşey
     * düzlem. Dünya ekseni zaten X/Y/Z olduğu için yön (1,0,0), normal de
     * kameraya bakan ±Z.
     */
    duvar: {
      orta: v3(Od.x, zeminY, Od.z),
      u: v3(1, 0, 0),
      n: v3(0, 0, Od.z > 0 ? -1 : 1),
      enM: Math.max(3, kenarM.x * 2),
      boyM: Math.max(2.4, kenarM.y * 1.4),
      kose: null,
    },
  }
}

/**
 * KANAT DÖRTGENLERİ — L / U / açılı tasarımın her kanadı kendi açısıyla.
 *
 * Kanatlar duvar düzleminde uç uca diziliyor: her biri bir önceki bittiği
 * yerden kendi açısıyla devam ediyor. Açı 0 ise kanat duvara paralel,
 * büyüdükçe kameraya doğru kırılıyor. Zincir yatayda ORTALANIYOR, böylece
 * panelde yazılan x "tasarımın yatay ortası" anlamını koruyor.
 *
 * Dönen dizi uzaktan yakına sıralı: yakındaki kanat uzaktakinin üstüne
 * çiziliyor, köşe doğru kapanıyor.
 */
export function kanatKoseleri(coz, { x = 0, y = 1.2, z = 0, donusDer = 0, kanatlar }) {
  if (!coz?.ok || !coz.duvar?.u || !Array.isArray(kanatlar) || kanatlar.length === 0) return null
  const { eksen, odak, merkez, goruntu } = coz
  const d0 = (donusDer * Math.PI) / 180
  /* Zincirin köşe noktaları (duvar düzleminde: u sağa, n kameraya). */
  const nokta = [{ u: 0, n: 0 }]
  let u = 0
  let nn = 0
  const acilar = kanatlar.map((k) => d0 + ((Number(k.aciDer) || 0) * Math.PI) / 180)
  kanatlar.forEach((k, i) => {
    u += Math.cos(acilar[i]) * (Number(k.enM) || 0)
    nn += Math.sin(acilar[i]) * (Number(k.enM) || 0)
    nokta.push({ u, n: nn })
  })
  /* Ortalama: zincirin yatay ve derinlik ortası sıfıra çekiliyor. */
  const uOrta = (Math.min(...nokta.map((p) => p.u)) + Math.max(...nokta.map((p) => p.u))) / 2
  const nOrta = (Math.min(...nokta.map((p) => p.n)) + Math.max(...nokta.map((p) => p.n))) / 2

  const dortgenler = kanatlar.map((k, i) => {
    const boy = Number(k.boyM) || 0
    const a = nokta[i]
    const b = nokta[i + 1]
    const kose = [
      [a, +boy / 2], [b, +boy / 2], [b, -boy / 2], [a, -boy / 2],
    ].map(([p, dv]) => {
      const q = izdusum(
        duvarNoktasi(coz, x + p.u - uOrta, y + dv, z + p.n - nOrta),
        eksen, odak, merkez.x, merkez.y,
      )
      return q ? { x: q.x / goruntu.w, y: q.y / goruntu.h } : null
    })
    /* Derinlik: zincir noktası kameraya ne kadar yakın (n büyük = yakın). */
    return kose.every(Boolean)
      ? { kose, derinlik: (a.n + b.n) / 2, icerikUrl: k.icerikUrl || null, dizin: i }
      : null
  })
  if (dortgenler.some((d) => !d)) return null
  return dortgenler.sort((p, q) => p.derinlik - q.derinlik)
}

export function elleEksenTakimi({ o, x, y, z, xM, yM, zM, goruntu }) {
  if (!o || !x || !y || !z || !goruntu) return { ok: false, sebep: 'eksik' }
  const lx = Number(String(xM).replace(',', '.'))
  const ly = Number(String(yM).replace(',', '.'))
  const lz = Number(String(zM).replace(',', '.'))
  if (!(lx > 0) || !(ly > 0) || !(lz > 0)) return { ok: false, sebep: 'uzunluk' }

  const W = goruntu.w
  const H = goruntu.h
  const cx = W / 2
  const cy = H / 2
  const pik = (p) => ({ x: p.x * W, y: p.y * H })
  const P = { o: pik(o), x: pik(x), y: pik(y), z: pik(z) }

  /* Diklik denklemleri modül düzeyinde: elle çözüm de aynısını kullanıyor. */
  const coz = (f) => dikCozum(P, f, cx, cy, lx, ly, lz)

  let enIyi = null
  for (let i = 0; i <= 60; i++) {
    const f = W * (0.35 + (i / 60) * 2.65)
    const c = coz(f)
    if (c && (!enIyi || c.sapma < enIyi.sapma)) enIyi = c
  }
  if (!enIyi) return { ok: false, sebep: 'cozulemedi' }

  /* Eksen takımı: dikliği Gram-Schmidt ile kesinleştiriyoruz. */
  const ex = birim3(enIyi.X3)
  const eyHam = cikar3(enIyi.Y3, olcekle3(ex, ic3(enIyi.Y3, ex)))
  let ey = birim3(eyHam)
  if (ey.y > 0) ey = olcekle3(ey, -1) /* dünyanın yukarısı görüntüde yukarı */
  let ez = birim3(carpim3(ex, ey))
  if (ic3(ez, enIyi.Z3) < 0) ez = olcekle3(ez, -1)
  const eksen = { x: ex, y: ey, z: ez }

  /* O noktasının dünya koordinatı (kamera merkezli, metre). */
  const Om = olcekle3(enIyi.O, 1 / enIyi.olcek)
  const Od = v3(ic3(Om, ex), ic3(Om, ey), ic3(Om, ez))

  /* Zemin O'dan geçiyor; duvar da O'dan geçen, z'ye dik düzlem. */
  const zeminY = Od.y
  const en = Math.max(1.2, lx * 2)
  return {
    ok: true,
    elle: true,
    varsayilanOdak: false,
    kameraYuksekligiM: -zeminY,
    zeminY,
    odak: enIyi.f,
    merkez: { x: cx, y: cy },
    goruntu,
    eksen,
    sapma: enIyi.sapma,
    /*
     * Duvar: işaretlenen başlangıçtan geçen, X eksenini içeren düşey
     * düzlem. Dünya ekseni zaten X/Y/Z olduğu için yön (1,0,0),
     * normal de kameraya bakan ±Z.
     */
    duvar: {
      orta: v3(Od.x, zeminY, Od.z),
      u: v3(1, 0, 0),
      n: v3(0, 0, Od.z > 0 ? -1 : 1),
      enM: en,
      boyM: Math.max(2, ly * 1.5),
      kose: null,
    },
  }
}

export default mekaniCozumle
