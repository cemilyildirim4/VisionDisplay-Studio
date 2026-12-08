/**
 * ═══════════════════════════════════════════════════════════════════════
 * SANAL MEKÂNLAR — ÖLÇÜSÜ BİZİM BİLDİĞİMİZ HAZIR ODALAR.
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Fotoğraftan ölçü çıkarmanın bütün zorluğu, odanın kaç metre olduğunu
 * bilmememizdi. Burada o bilinmeyen yok: odayı biz yazıyoruz. Tasarımın
 * ölçüsü de metre cinsinden elimizde olduğu için ekran duvara hesapsız,
 * tam yerine oturuyor.
 *
 * EKSEN TAKIMI: oda zeminin ortasında, y = 0 zemin. x sağa, z öne
 * (kameraya doğru). Yani arka duvar z = −derin/2'de.
 *
 * YÜZEY: tasarımın konabileceği düşey düzlem.
 *   nokta  — yüzeyin yatay ortası, ZEMİN hizasında [x, z]
 *   aciY   — düzlemin Y ekseni çevresinde dönüşü (radyan)
 *   en/boy — kullanılabilir alan (metre); boy zeminden yukarı
 * Döndürme [0, aciY, 0] olduğundan düzlemin normali (sin aciY, 0, cos aciY),
 * sağ yönü de (cos aciY, 0, −sin aciY) oluyor. Arka duvar aciY = 0: normali
 * +z, yani odanın içine bakıyor.
 */

/** Yüzeyin dünya eksenindeki sağ yönü (birim). */
export function yuzeySag(y) {
  return [Math.cos(y.aciY), 0, -Math.sin(y.aciY)]
}

/** Yüzeyin dünya eksenindeki normali — odanın içine bakar (birim). */
export function yuzeyNormal(y) {
  return [Math.sin(y.aciY), 0, Math.cos(y.aciY)]
}

/**
 * Yüzey üzerindeki (u, v) konumunun dünya koordinatı.
 * u: yüzeyin ortasından sağa metre · v: zeminden yukarı metre
 * onde: duvardan kaç metre öne (ekranın kalınlığı için)
 */
export function yuzeydeNokta(y, u, v, onde = 0) {
  const s = yuzeySag(y)
  const n = yuzeyNormal(y)
  return [
    y.x + s[0] * u + n[0] * onde,
    v,
    y.z + s[2] * u + n[2] * onde,
  ]
}

/** Dünya noktasını yüzeyin (u, v) koordinatına çevirir. */
export function noktadanUV(y, p) {
  const s = yuzeySag(y)
  return { u: (p[0] - y.x) * s[0] + (p[2] - y.z) * s[2], v: p[1] }
}

/**
 * Tasarımı yüzeyin DIŞINA taşırmayan (u, v).
 *
 * Tasarım yüzeyden genişse ortalanıyor: kırpmak yerine ortalamak, en
 * azından iki yana eşit taşıyor ve "bu duvara sığmıyor" bilgisi gözle
 * okunuyor.
 */
export function yuzeyeSigdir(y, u, v, enM, boyM) {
  const payU = (y.en - enM) / 2
  const altV = boyM / 2 + 0.05
  const ustV = y.boy - boyM / 2
  return {
    u: payU > 0 ? Math.min(payU, Math.max(-payU, u)) : 0,
    v: ustV > altV ? Math.min(ustV, Math.max(altV, v)) : y.boy / 2,
  }
}

/** Göz hizasına yakın, yüzeyin ortasında bir başlangıç yeri. */
export function ilkYer(y, enM, boyM) {
  /* Göz hizası 1,6 m; tasarımın ortası biraz üstünde iyi duruyor. */
  return yuzeyeSigdir(y, 0, Math.max(boyM / 2 + 0.3, 1.7), enM, boyM)
}

/** Dört yüzü de kullanılabilen bir kolonun yüzeyleri. */
function kolonYuzeyleri(ad, k, boy, no) {
  const yari = { en: k.en / 2, derin: k.derin / 2 }
  return [
    { id: `${ad}-on`, ad: 'sanal.yuzKolonOn', x: k.x, z: k.z + yari.derin, aciY: 0, en: k.en, boy },
    { id: `${ad}-arka`, ad: 'sanal.yuzKolonArka', x: k.x, z: k.z - yari.derin, aciY: Math.PI, en: k.en, boy },
    { id: `${ad}-sol`, ad: 'sanal.yuzKolonSol', x: k.x - yari.en, z: k.z, aciY: Math.PI / 2, en: k.derin, boy },
    { id: `${ad}-sag`, ad: 'sanal.yuzKolonSag', x: k.x + yari.en, z: k.z, aciY: -Math.PI / 2, en: k.derin, boy },
  ].map((y) => ({ ...y, kolonNo: no }))
}

/** Odanın dört duvarından istenenleri üretir. */
function duvarlar(en, derin, boy, hangileri) {
  const pay = 0.3 /* duvarın iki ucunda kullanılmayan şerit */
  const hepsi = {
    arka: { id: 'arka', ad: 'sanal.yuzArka', x: 0, z: -derin / 2, aciY: 0, en: en - pay * 2, boy: boy - 0.2 },
    on: { id: 'on', ad: 'sanal.yuzOn', x: 0, z: derin / 2, aciY: Math.PI, en: en - pay * 2, boy: boy - 0.2 },
    sol: { id: 'sol', ad: 'sanal.yuzSol', x: -en / 2, z: 0, aciY: Math.PI / 2, en: derin - pay * 2, boy: boy - 0.2 },
    sag: { id: 'sag', ad: 'sanal.yuzSag', x: en / 2, z: 0, aciY: -Math.PI / 2, en: derin - pay * 2, boy: boy - 0.2 },
  }
  return hangileri.map((h) => hepsi[h])
}

function mekan({ id, ad, en, derin, boy, duvarListesi, kolonlar = [], mobilya = null, renk, isikSayisi = 3 }) {
  return {
    id,
    ad,
    en,
    derin,
    boy,
    kolonlar,
    mobilya,
    renk,
    isikSayisi,
    yuzeyler: [
      ...duvarlar(en, derin, boy, duvarListesi),
      ...kolonlar.flatMap((k, i) => kolonYuzeyleri(`kolon${i}`, k, boy - 0.2, kolonlar.length > 1 ? i + 1 : 0)),
    ],
    /* Yürüyüşün başladığı yer: odanın ön tarafı, arka duvara bakar. */
    baslangic: { x: 0, z: derin / 2 - 1.2, bakis: 0 },
  }
}

const ACIK = { zemin: '#b8b1a5', duvar: '#edeff3', tavan: '#f7f8fa', superge: '#c9ccd3' }
const KOYU = { zemin: '#55504a', duvar: '#2d3139', tavan: '#23262c', superge: '#1b1e23' }
const TAS = { zemin: '#cfcac1', duvar: '#e4e6ea', tavan: '#f2f3f6', superge: '#bfc3cb' }

export const SANAL_MEKANLAR = [
  mekan({
    id: 'magaza',
    ad: 'sanal.magaza',
    en: 9,
    derin: 7,
    boy: 3.2,
    duvarListesi: ['arka', 'sol', 'sag'],
    kolonlar: [{ x: 2.6, z: 0.3, en: 0.6, derin: 0.6 }],
    renk: ACIK,
  }),
  mekan({
    id: 'toplanti',
    ad: 'sanal.toplanti',
    en: 7,
    derin: 5.5,
    boy: 2.9,
    duvarListesi: ['arka', 'sol'],
    mobilya: 'masa',
    renk: ACIK,
    isikSayisi: 2,
  }),
  mekan({
    id: 'avm',
    ad: 'sanal.avm',
    en: 8,
    derin: 20,
    boy: 4.5,
    duvarListesi: ['sol', 'sag', 'arka'],
    kolonlar: [
      { x: -1.6, z: -2, en: 0.8, derin: 0.8 },
      { x: 1.6, z: 4, en: 0.8, derin: 0.8 },
    ],
    renk: TAS,
    isikSayisi: 6,
  }),
  mekan({
    id: 'lobi',
    ad: 'sanal.lobi',
    en: 13,
    derin: 10,
    boy: 5,
    duvarListesi: ['arka', 'sol', 'sag'],
    mobilya: 'banko',
    renk: KOYU,
    isikSayisi: 4,
  }),
]

export function mekanBul(id) {
  return SANAL_MEKANLAR.find((m) => m.id === id) || SANAL_MEKANLAR[0]
}
