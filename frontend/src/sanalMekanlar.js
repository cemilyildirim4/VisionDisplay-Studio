/**
 * ═══════════════════════════════════════════════════════════════════════
 * SANAL MEKÂNLAR — ÖLÇÜSÜ BİZİM BİLDİĞİMİZ HAZIR MEKÂNLAR.
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Fotoğraftan ölçü çıkarmanın bütün zorluğu, mekânın kaç metre olduğunu
 * bilmememizdi. Burada o bilinmeyen yok: mekânı biz yazıyoruz. Tasarımın
 * ölçüsü de metre cinsinden elimizde olduğu için ekran yüzeye hesapsız,
 * tam yerine oturuyor.
 *
 * İKİ MEKÂN VAR, İKİSİ DE BOŞ:
 *   • İç mekân — dört duvarlı boş bir oda.
 *   • Dış mekân — mağaza vitrini: kaldırım ve vitrinli bir cephe.
 * Kolon, masa, banko gibi eşyalar bilerek yok: mekân tasarımın önüne
 * geçmemeli, müşteri yalnızca kendi ekranına bakmalı.
 *
 * EKSEN TAKIMI: zeminin ortası, y = 0 zemin. x sağa, z öne (kameraya
 * doğru). Arka duvar / cephe z = −derin/2'de.
 *
 * YÜZEY: tasarımın konabileceği düşey dikdörtgen.
 *   x, z   — yüzeyin yatay ortası, zemin hizasında
 *   aciY   — düzlemin Y ekseni çevresinde dönüşü (radyan)
 *   en     — kullanılabilir genişlik (m)
 *   taban  — yüzeyin alt kenarının zeminden yüksekliği (m)
 *   boy    — tabandan yukarı kullanılabilir yükseklik (m)
 * Döndürme [0, aciY, 0] olduğundan düzlemin normali (sin aciY, 0, cos aciY),
 * sağ yönü de (cos aciY, 0, −sin aciY). Arka duvar aciY = 0: normali +z,
 * yani mekânın içine bakıyor.
 */

/** Yüzeyin dünya eksenindeki sağ yönü (birim). */
export function yuzeySag(y) {
  return [Math.cos(y.aciY), 0, -Math.sin(y.aciY)]
}

/** Yüzeyin dünya eksenindeki normali — mekânın içine bakar (birim). */
export function yuzeyNormal(y) {
  return [Math.sin(y.aciY), 0, Math.cos(y.aciY)]
}

/**
 * Yüzey üzerindeki (u, v) konumunun dünya koordinatı.
 * u: yüzeyin ortasından sağa metre · v: ZEMİNDEN yukarı metre
 * onde: yüzeyden kaç metre öne (ekranın kalınlığı için)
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
 * Tasarım yüzeyden büyükse ortalanıyor: kırpmak yerine ortalamak, en
 * azından iki yana eşit taşıyor ve "buraya sığmıyor" bilgisi gözle
 * okunuyor.
 */
export function yuzeyeSigdir(y, u, v, enM, boyM) {
  const taban = y.taban || 0
  const payU = (y.en - enM) / 2
  /* Zemindeki yüzeyde 5 cm boşluk: ekran yere yapışık durmasın. */
  const altV = taban + boyM / 2 + (taban > 0 ? 0 : 0.05)
  const ustV = taban + y.boy - boyM / 2
  return {
    u: payU > 0 ? Math.min(payU, Math.max(-payU, u)) : 0,
    v: ustV > altV ? Math.min(ustV, Math.max(altV, v)) : taban + y.boy / 2,
  }
}

/** Göz hizasına yakın, yüzeyin ortasında bir başlangıç yeri. */
export function ilkYer(y, enM, boyM) {
  /* Göz hizası 1,6 m; tasarımın ortası biraz üstünde iyi duruyor. */
  return yuzeyeSigdir(y, 0, Math.max(boyM / 2 + 0.3, 1.7), enM, boyM)
}

/* ───────────────────────── iç mekân ───────────────────────── */

const IC = { en: 8, derin: 6.5, boy: 3 }
const icPay = 0.3 /* duvarın iki ucunda kullanılmayan şerit */

const icMekan = {
  id: 'ic',
  ad: 'sanal.ic',
  tip: 'ic',
  ...IC,
  renk: { zemin: '#b8b1a5', duvar: '#edeff3', tavan: '#f7f8fa', superge: '#c9ccd3' },
  isikSayisi: 3,
  yuzeyler: [
    { id: 'arka', ad: 'sanal.yuzArka', x: 0, z: -IC.derin / 2, aciY: 0, en: IC.en - icPay * 2, boy: IC.boy - 0.2 },
    { id: 'sol', ad: 'sanal.yuzSol', x: -IC.en / 2, z: 0, aciY: Math.PI / 2, en: IC.derin - icPay * 2, boy: IC.boy - 0.2 },
    { id: 'sag', ad: 'sanal.yuzSag', x: IC.en / 2, z: 0, aciY: -Math.PI / 2, en: IC.derin - icPay * 2, boy: IC.boy - 0.2 },
  ],
  /* Yürüyüş: ön duvarın biraz önünden, arka duvara bakarak. */
  baslangic: { x: 0, z: IC.derin / 2 - 1.2, bakis: 0 },
}

/* ───────────────────────── dış mekân: mağaza vitrini ───────────────────────── */

/*
 * CEPHE VE VİTRİN.
 *
 * Cephe kaldırımın arkasında, z = −derin/2'de. Vitrin cephenin içinde
 * camlı bir açıklık; yanında kapı, üstünde tabela bandı. Ölçüler gerçek
 * bir dükkân cephesinden: vitrin 5,2 × 2,6 m, zeminden 0,4 m yukarıda.
 */
const DIS = { en: 22, derin: 14, cepheBoy: 7.5 }
const VITRIN = { x: -1.1, en: 5.2, taban: 0.4, boy: 2.6 }
const KAPI = { x: 2.6, en: 1.3, boy: 2.5 }
const TABELA = { taban: 3.25, boy: 0.7 }
/* Kaldırım cepheden bu kadar derin; ötesi yol. */
const KALDIRIM_DERIN = 5

const disMekan = {
  id: 'dis',
  ad: 'sanal.dis',
  tip: 'dis',
  en: DIS.en,
  derin: DIS.derin,
  boy: DIS.cepheBoy,
  vitrin: VITRIN,
  kapi: KAPI,
  tabela: TABELA,
  kaldirimDerin: KALDIRIM_DERIN,
  renk: { kaldirim: '#a8a39a', yol: '#4f5156', cephe: '#cfc9bf', bordur: '#8f8b84', cam: '#23303b', tabela: '#1d2229' },
  yuzeyler: [
    /* Vitrinin içi: ekran camın hemen arkasında, dışarı bakıyor. */
    {
      id: 'vitrin', ad: 'sanal.yuzVitrin', x: VITRIN.x, z: -DIS.derin / 2 + 0.01, aciY: 0,
      en: VITRIN.en - 0.1, taban: VITRIN.taban, boy: VITRIN.boy - 0.05,
    },
    /* Tabela bandı: dükkânın adının yazdığı yer. */
    {
      id: 'tabela', ad: 'sanal.yuzTabela', x: 0, z: -DIS.derin / 2 + 0.01, aciY: 0,
      en: 9, taban: TABELA.taban, boy: TABELA.boy,
    },
    /* Cephenin tabela üstündeki boş duvarı: dev ekranlar için. */
    {
      id: 'cephe', ad: 'sanal.yuzCephe', x: 0, z: -DIS.derin / 2 + 0.005, aciY: 0,
      en: 11, taban: TABELA.taban + TABELA.boy + 0.15, boy: DIS.cepheBoy - (TABELA.taban + TABELA.boy + 0.15) - 0.2,
    },
  ],
  /* Yürüyüş: yolun karşı kenarından, vitrine bakarak. */
  baslangic: { x: 0, z: DIS.derin / 2 - 2.5, bakis: 0 },
}

export const SANAL_MEKANLAR = [icMekan, disMekan]

export function mekanBul(id) {
  return SANAL_MEKANLAR.find((m) => m.id === id) || SANAL_MEKANLAR[0]
}
