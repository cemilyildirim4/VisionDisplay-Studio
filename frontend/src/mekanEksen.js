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
  const esik = yuzdelik(mag, 0.82)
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

    while (ucu > 0 && nokta.length < 20000) {
      const i = yigin[--ucu]
      const x = i % w
      const y = (i - x) / w
      nokta.push(i)
      n++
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

  const dik = []
  const yatay = []
  for (const s of parcalar) {
    if (Math.abs(aciFarki(s.aci, Math.PI / 2)) < 0.2618 /* 15° */) dik.push(s)
    else yatay.push(s)
  }

  const k1 = kacisNoktasi(yatay)
  const v1 = k1?.nokta || null
  let v2 = null
  if (k1) {
    const kalan = yatay.filter((s) => !k1.uyanlar.includes(s))
    const k2 = kacisNoktasi(kalan)
    if (k2) v2 = k2.nokta
  }

  /*
   * ODAK UZAKLIĞI.
   *
   * İki dik kaçış noktası varsa odak onlardan çıkıyor: (v1−p)·(v2−p) = −f².
   * Karşıdan çekilmiş bir fotoğrafta ikinci kaçış noktası sonsuzda olduğu
   * için bu denklem çözülmez — orada telefon kamerasının tipik yatay görüş
   * açısı (≈65°) varsayılıyor. Varsayım hiç yerleştirememekten iyi;
   * kullanıcı ölçüyü zaten elle düzeltebiliyor.
   */
  let f = null
  let varsayim = true
  if (v1 && v2) {
    const d = -((v1.x - cx) * (v2.x - cx) + (v1.y - cy) * (v2.y - cy))
    if (d > 1) {
      const aday = Math.sqrt(d)
      if (aday > g.w * 0.25 && aday < g.w * 6) { f = aday; varsayim = false }
    }
  }
  if (!f) f = g.w / 2 / Math.tan((65 * Math.PI) / 360)

  /* Eksen takımı: iki kaçış noktası yoksa kamera düz tutulmuş sayılıyor. */
  let eksen = { x: v3(1, 0, 0), y: v3(0, -1, 0), z: v3(0, 0, 1) }
  if (!varsayim && v1 && v2) {
    const d1 = birim3(v3(v1.x - cx, v1.y - cy, f))
    const d2 = birim3(v3(v2.x - cx, v2.y - cy, f))
    let yukari = birim3(carpim3(d1, d2))
    /* Görüntüde yukarısı = kamera koordinatında eksi y. */
    if (yukari.y > 0) yukari = olcekle3(yukari, -1)
    /* Derinlik ekseni: kameranın baktığı yöne daha yakın olan. */
    const derinMi = Math.abs(d1.z) >= Math.abs(d2.z)
    let z = derinMi ? d1 : d2
    let x = derinMi ? d2 : d1
    if (z.z < 0) z = olcekle3(z, -1)
    if (x.x < 0) x = olcekle3(x, -1)
    /* Dikliği zorla: x = y × z (işaretlemedeki ufak hatalar düzeliyor). */
    const xd = birim3(carpim3(yukari, z))
    eksen = { x: ic3(xd, x) >= 0 ? xd : olcekle3(xd, -1), y: yukari, z }
  }

  const zeminY = -h

  /*
   * ZEMİN–DUVAR ÇİZGİSİ.
   *
   * Arka duvarın tabanı: görüntünün alt yarısında duran, iki ucu zeminde
   * BİRBİRİNE YAKIN UZAKLIKTA olan parça. Duvarın tabanı kameraya paralel
   * bir çizgidir; derinliği boyunca değişen parça (yan duvarın dibi) bu
   * sınavı geçemiyor.
   */
  const tabanAdaylari = []
  for (const s of parcalar) {
    const my = (s.y1 + s.y2) / 2
    if (my < g.h * 0.45) continue
    const p1 = zeminNoktasi(isin(s.x1, s.y1, eksen, f, cx, cy), zeminY)
    const p2 = zeminNoktasi(isin(s.x2, s.y2, eksen, f, cx, cy), zeminY)
    if (!p1 || !p2) continue
    const dz = Math.abs(p1.z - p2.z)
    const en = Math.abs(p2.x - p1.x)
    if (!(en > 0.4) || en > 30) continue
    if (dz > Math.max(0.35, en * 0.25)) continue
    tabanAdaylari.push({ p1, p2, puan: s.boy * (1 - Math.min(1, dz / Math.max(0.3, en))) })
  }
  tabanAdaylari.sort((a, b) => b.puan - a.puan)
  const taban = tabanAdaylari[0] || null

  let duvarZ
  let solX
  let sagX
  if (taban) {
    duvarZ = (taban.p1.z + taban.p2.z) / 2
    solX = Math.min(taban.p1.x, taban.p2.x)
    sagX = Math.max(taban.p1.x, taban.p2.x)
  } else {
    /* Taban bulunamadı: alt kenarın ortasındaki zemin noktası "ayağımızın
       ucu", duvar onun ötesinde varsayılıyor. Kaba ama düzeltilebilir. */
    const p = zeminNoktasi(isin(cx, g.h * 0.92, eksen, f, cx, cy), zeminY)
    if (!p) return { ok: false, sebep: 'zemin-yok' }
    duvarZ = Math.max(2.2, p.z * 1.6)
    const yari = duvarZ * Math.tan((55 * Math.PI) / 360)
    solX = -yari
    sagX = yari
  }

  /*
   * DUVAR YÜKSEKLİĞİ — tavan çizgisinden.
   *
   * Duvar düzlemi z = duvarZ; üst bölgedeki bir çizginin o düzlemdeki
   * dünya y'si tavanın yüksekliğini veriyor. Makul aralıkta (2–4,5 m)
   * değilse ev/ofis için tipik 2,9 m varsayılıyor.
   */
  let duvarBoy = null
  const ustler = parcalar
    .filter((s) => (s.y1 + s.y2) / 2 < g.h * 0.5)
    .sort((a, b) => b.boy - a.boy)
  for (const s of ustler) {
    const r = isin((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2, eksen, f, cx, cy)
    if (!(r.z > 1e-6)) continue
    const yuk = (r.y * duvarZ) / r.z - zeminY
    if (yuk > 2 && yuk < 4.5) { duvarBoy = yuk; break }
  }
  if (!(duvarBoy > 0)) duvarBoy = 2.9

  const coz = {
    ok: true,
    varsayilanOdak: varsayim,
    kameraYuksekligiM: h,
    zeminY,
    odak: f,
    merkez: { x: cx, y: cy },
    goruntu: { w: g.w, h: g.h, asilW: g.asilW, asilH: g.asilH },
    eksen,
    duvar: {
      z: duvarZ,
      solX,
      sagX,
      enM: Math.max(0.8, sagX - solX),
      boyM: duvarBoy,
      kose: null,
    },
    parcaSayisi: parcalar.length,
    dikSayisi: dik.length,
    tabanBulundu: !!taban,
  }
  coz.duvar.kose = duvarDortgeni(coz)
  if (!coz.duvar.kose) return { ok: false, sebep: 'izdusum-yok' }
  return coz
}

/** Duvarın dört köşesi, 0–1 oranlı görüntü koordinatında (SÜ, SağÜ, SağA, SolA). */
export function duvarDortgeni(coz) {
  if (!coz) return null
  const { eksen, odak, merkez, goruntu, zeminY, duvar } = coz
  const k = [
    v3(duvar.solX, zeminY + duvar.boyM, duvar.z),
    v3(duvar.sagX, zeminY + duvar.boyM, duvar.z),
    v3(duvar.sagX, zeminY, duvar.z),
    v3(duvar.solX, zeminY, duvar.z),
  ].map((p) => {
    const q = izdusum(p, eksen, odak, merkez.x, merkez.y)
    return q ? { x: q.x / goruntu.w, y: q.y / goruntu.h } : null
  })
  return k.every(Boolean) ? k : null
}

/**
 * Tasarımın dört köşesi — duvar üzerindeki konumuna göre.
 *
 * x: duvar boyunca sağa (m) · y: zeminden yukarı (m) · z: kameraya doğru (m)
 * donusDer: dikey eksen çevresinde dönüş (derece).
 */
export function tasarimKoseleri(coz, { x = 0, y = 1.2, z = 0, enM, boyM, donusDer = 0 }) {
  if (!coz?.ok || !(enM > 0) || !(boyM > 0)) return null
  const { eksen, odak, merkez, goruntu, zeminY, duvar } = coz
  const a = (donusDer * Math.PI) / 180
  const ca = Math.cos(a)
  const sa = Math.sin(a)
  const ox = (duvar.solX + duvar.sagX) / 2 + x
  const oy = zeminY + y
  const oz = duvar.z - z
  const yariEn = enM / 2
  const yariBoy = boyM / 2
  const kose = [
    [-yariEn, +yariBoy],
    [+yariEn, +yariBoy],
    [+yariEn, -yariBoy],
    [-yariEn, -yariBoy],
  ].map(([u, v]) => {
    const q = izdusum(v3(ox + u * ca, oy + v, oz - u * sa), eksen, odak, merkez.x, merkez.y)
    return q ? { x: q.x / goruntu.w, y: q.y / goruntu.h } : null
  })
  return kose.every(Boolean) ? kose : null
}

/** Tasarımın merkezinin görüntüdeki yeri — ok tutamaklarını oraya koymak için. */
export function tasarimMerkezi(coz, { x = 0, y = 1.2, z = 0 }) {
  if (!coz?.ok) return null
  const { eksen, odak, merkez, goruntu, zeminY, duvar } = coz
  const q = izdusum(
    v3((duvar.solX + duvar.sagX) / 2 + x, zeminY + y, duvar.z - z),
    eksen, odak, merkez.x, merkez.y,
  )
  return q ? { x: q.x / goruntu.w, y: q.y / goruntu.h } : null
}

/** Merkezden bir eksen yönünde uzanan okun ucu (0–1 oranlı). */
export function eksenOkUcu(coz, { x = 0, y = 1.2, z = 0 }, eksenAdi, boyM = 0.6) {
  if (!coz?.ok) return null
  const { eksen, odak, merkez, goruntu, zeminY, duvar } = coz
  const o = v3((duvar.solX + duvar.sagX) / 2 + x, zeminY + y, duvar.z - z)
  const uc =
    eksenAdi === 'x' ? v3(o.x + boyM, o.y, o.z)
      : eksenAdi === 'y' ? v3(o.x, o.y + boyM, o.z)
        : v3(o.x, o.y, o.z - boyM)
  const q = izdusum(uc, eksen, odak, merkez.x, merkez.y)
  return q ? { x: q.x / goruntu.w, y: q.y / goruntu.h } : null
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

  /** Verilen odak için diklik denklemlerini çözer. */
  const coz = (f) => {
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
  const duvarZ = Od.z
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
    duvar: {
      z: duvarZ,
      solX: Od.x - en / 2,
      sagX: Od.x + en / 2,
      enM: en,
      boyM: Math.max(2, ly * 1.5),
      kose: null,
    },
  }
}

export default mekaniCozumle
