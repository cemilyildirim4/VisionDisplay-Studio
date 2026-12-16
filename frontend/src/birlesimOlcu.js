/**
 * BİRLEŞİK GRUBUN DUVARDA KAPLADIĞI ALAN.
 *
 * Ekran enleri yan yana diziliyormuş gibi toplanıyordu: 6 ekranlı bir küp
 * duvarda 4,69 m yer kaplıyor sanılıyor, duvar kendiliğinden o ölçüye
 * büyüyor ve yanlarda ekran olmadığı hâlde boşluk kalıyordu.
 *
 * Birleşimde ekranların bir kısmı DERİNLİĞE gidiyor. Duvarda kapladıkları
 * yer, önden bakıldığındaki izdüşümleri:
 *   Küp   — kutunun duruş açısındaki önden genişliği,
 *   U     — arka ekranın eni (kanatlar derinliğe gider),
 *   L/açılı — zincirin X eksenindeki yayılımı (açının kosinüsü).
 *
 * Yükseklik her zaman en uzun parçanın boyu.
 */

/* Kup2D kutuyu bu açıyla duruyor; önden genişlik buradan çıkıyor. */
/*
 * KUTU TAM ÇAPRAZDAN GÖRÜNÜYOR (45°).
 *
 * Duruş 28°'ydi: iki yan yüz eşit görünmüyor, kutunun çizimdeki eni de
 * köşegeninden (kenar × √2) kısa çıkıyordu. 45°'de iki yüz eşit, en de
 * tam köşegen — duvar payı da bu yüzden kenardan kenara 5 cm tutuyor.
 */
export const KUP_DURUS_ACISI = -45

const enOf = (p) => Number(p?.gercekWm ?? p?.wm) || 0
const boyOf = (p) => Number(p?.hm) || 0

/*
 * YUVARLAK BİRLEŞİM = KÖŞEDE KISA BİR YAY.
 *
 * Önce yalnızca soldaki ekranın SON KABİNİ bükülüyordu: araya sıkışmış
 * ayrı bir parça gibi duruyordu. Sonra dönüş ZİNCİRİN TAMAMINA eşit
 * dağıtıldı — bu sefer de U yarım silindire dönüştü: ortadaki ekran da
 * büküldüğü için arka duvara yaslanan düz bir yüzey kalmıyor, üç ekran
 * da aynı oranda kısalıyor ve hiçbiri "yan ekran" gibi okunmuyordu.
 *
 * Gerçek kurulumda bükülen şey EKRAN DEĞİL, KÖŞE: paneller düz kalıyor,
 * yalnızca birleşim yerindeki birkaç modül bir yay çiziyor. Dönüş artık
 * eklemin iki yanındaki kısa bir paya sıkıştırılıyor; payın dışında kalan
 * her şey düz. U yine U: ortadaki ekran duvara yaslı ve düz, kanatlar
 * kameraya doğru açılıyor.
 *
 * Köşeli eklem zinciri BÖLÜYOR, yani köşe keskin kalıyor.
 *
 * ÖLÇÜ DEĞİŞMİYOR: dilimler uç uca eklendiği için yay boyunca uzunluk
 * ekranların gerçek enlerinin toplamı. Yayın payı iki komşudan da
 * alındığı için ekranların kendi uzunlukları da korunuyor.
 *
 * Çizim (Birlesim2D) ile ölçü (burası) AYNI dilimleri kullanıyor; ayrı
 * hesaplansaydı duvarda yazan genişlik çizilenle tutmazdı.
 */
/* Bir dilim en çok bu kadar derece dönüyor; köşe başına dilim sınırı. */
const DILIM_ACI = 3
const EN_COK_DILIM = 12
/*
 * KÖŞE YAYININ HER BİR KOLA DÜŞEN PAYI — komşu ekranın eninin oranı.
 *
 * Mutlak bir santim veremiyoruz: bu hesap piksel biliyor, metre bilmiyor.
 * Oran da yeterli; önemli olan payın ekranın küçük bir kısmı olması, yani
 * panelin düz kalması. İki komşunun küçüğüne göre alınıyor ki kısa bir
 * ekran baştan sona yaya dönüşmesin.
 */
export const KOSE_PAYI = 0.12

/**
 * Zincirin dilimleri: [{ i (parça sırası), w (en), t (açı), u0 (parçanın
 * içindeki başlangıcı), yay (bükülen dilim mi) }]
 *
 * Girdi: [{ w, t, yuvarlak }] — 'yuvarlak', parçanın SAĞINDAKİ eklemin
 * yuvarlak olduğunu söylüyor.
 */
export function birlesimDilimleri(parcalar) {
  const p = Array.isArray(parcalar) ? parcalar : []
  const n = p.length
  const aci = (k) => Number(p[k]?.t) || 0
  const en = (k) => Math.max(0, Number(p[k]?.w) || 0)

  /* Eklem k (parça k ile k+1 arası) için KOL BAŞINA düşen yay uzunluğu. */
  const pay = []
  for (let k = 0; k < n - 1; k++) {
    const donus = aci(k + 1) - aci(k)
    if (!p[k]?.yuvarlak || Math.abs(donus) < 1e-6) {
      pay.push(0)
      continue
    }
    pay.push(Math.min(en(k), en(k + 1)) * KOSE_PAYI)
  }

  const dilimler = []
  /* Yayı dilimlere bölen yardımcı: a0 açısından a1 açısına, boy uzunlukta. */
  const yayEkle = (m, boy, a0, a1, u0) => {
    const derece = (Math.abs(a1 - a0) * 180) / Math.PI
    const adet = Math.max(1, Math.min(EN_COK_DILIM, Math.ceil(derece / DILIM_ACI)))
    const dw = boy / adet
    for (let q = 0; q < adet; q++) {
      dilimler.push({
        i: m,
        w: dw,
        /* Dilimin ORTASININ açısı: yay boyunca eşit dönüyor. */
        t: a0 + ((a1 - a0) * (q + 0.5)) / adet,
        u0: u0 + dw * q,
        yay: true,
      })
    }
    return boy
  }

  for (let m = 0; m < n; m++) {
    const solPay = m > 0 ? pay[m - 1] : 0
    const sagPay = m < n - 1 ? pay[m] : 0
    const toplamPay = solPay + sagPay
    const boy = en(m)
    /* Pay ekranın tamamını yiyemez: düz kısım hep kalıyor. */
    const olcek = toplamPay > boy * 0.8 && toplamPay > 0 ? (boy * 0.8) / toplamPay : 1
    const sol = solPay * olcek
    const sag = sagPay * olcek
    let u = 0
    if (sol > 0) {
      /* Soldaki köşenin bu kola düşen yarısı: orta açıdan kendi açısına. */
      u += yayEkle(m, sol, (aci(m - 1) + aci(m)) / 2, aci(m), u)
    }
    const duz = boy - sol - sag
    if (duz > 1e-6) {
      dilimler.push({ i: m, w: duz, t: aci(m), u0: u, yay: false })
      u += duz
    }
    if (sag > 0) {
      /* Sağdaki köşenin bu kola düşen yarısı: kendi açısından orta açıya. */
      u += yayEkle(m, sag, aci(m), (aci(m) + aci(m + 1)) / 2, u)
    }
    /* Eni sıfır olan parça da listede kalsın: eşleme sıraya dayanıyor. */
    if (u === 0) dilimler.push({ i: m, w: boy, t: aci(m), u0: 0, yay: false })
  }
  return dilimler
}

export function birlesimKapladigi(parcalar, kup = false) {
  const p = (Array.isArray(parcalar) ? parcalar : []).filter((x) => enOf(x) > 0 && boyOf(x) > 0)
  if (p.length < 2) return null

  if (kup) {
    /*
     * Küpün dört yan yüzü kutuyu kuruyor; beşinci ekran üst yüz, öne
     * genişlik katmıyor. Kutunun eni ve derinliği karşılıklı yüzlerden
     * (bkz. Kup2D) — aynı kural iki yerde ayrışmasın diye birebir aynı.
     */
    const yan = p.slice(0, 4)
    const en = Math.max(enOf(yan[0]), enOf(yan[2]) || 0)
    const derinlik = Math.max(enOf(yan[1]) || 0, enOf(yan[3]) || 0) || en
    const a = (Math.abs(KUP_DURUS_ACISI) * Math.PI) / 180
    return {
      enM: en * Math.cos(a) + derinlik * Math.sin(a),
      boyM: Math.max(...yan.map(boyOf)),
      /* Küpte yüzler yan yana değil: parça parça ölçü çizgisi yok. */
      yerler: null,
    }
  }

  /*
   * Zincir üstten bakışta kırık bir çizgi, yuvarlak eklemde o kırık yay
   * oluyor (bkz. birlesimDilimleri). X'teki yayılım ölçülüyor; yayın
   * duvarda kapladığı yer kırık çizgininkinden farklı olduğu için genişlik
   * de dilimlerden okunuyor. 'yerler' her parçanın bu yayılım içindeki
   * yeri (metre) — ölçü etiketleri ve kılavuz çizgileri oraya konuyor.
   */
  const dilimler = birlesimDilimleri(
    p.map((s) => ({
      w: enOf(s),
      t: Number.isFinite(s.yon) ? s.yon : 0,
      yuvarlak: !!s.yuvarlakSag,
    })),
  )
  let x = 0
  let enAz = 0
  let enCok = 0
  const ham = p.map(() => [Infinity, -Infinity])
  for (const d of dilimler) {
    const dx = Math.cos(d.t) * d.w
    const k = ham[d.i]
    if (k) {
      if (Math.min(x, x + dx) < k[0]) k[0] = Math.min(x, x + dx)
      if (Math.max(x, x + dx) > k[1]) k[1] = Math.max(x, x + dx)
    }
    x += dx
    if (x < enAz) enAz = x
    if (x > enCok) enCok = x
  }
  return {
    enM: Math.max(0.01, enCok - enAz),
    boyM: Math.max(...p.map(boyOf)),
    yerler: ham.map(([a, b]) => ({
      x0: (Number.isFinite(a) ? a : 0) - enAz,
      x1: (Number.isFinite(b) ? b : 0) - enAz,
    })),
  }
}
