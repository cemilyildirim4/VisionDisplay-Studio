/*
 * KÜÇÜK XLSX/CSV OKUYUCU — ürün listesini Excel'den aktarmak için.
 *
 * Neden hazır kütüphane değil: projede zaten bağımlılıksız bir .xlsx YAZICI
 * var (bkz. xlsx.js). Okuma tarafı için sheetjs eklemek ~800 KB demek; oysa
 * bir .xlsx birkaç XML dosyasını taşıyan sıradan bir ZIP'ten ibaret ve
 * tarayıcının kendi DecompressionStream'i deflate'i çözebiliyor. Bu yüzden
 * okuyucu da elde yazıldı.
 *
 * Kapsam bilerek dar: TEK sayfa, İLK satır başlık, hücreler metin/sayı.
 * Formül, tarih biçimi, birleşik hücre desteklenmiyor — ürün listesi için
 * gerekmiyor ve desteklemeye kalkmak kodu üçe katlardı.
 */

/* ---- ZIP okuma ---- */

const u16 = (d, o) => d[o] | (d[o + 1] << 8)
const u32 = (d, o) => (d[o] | (d[o + 1] << 8) | (d[o + 2] << 16) | (d[o + 3] << 24)) >>> 0

/**
 * ZIP merkezî dizinini okuyup {ad: {yontem, konum, boy}} döndürür.
 * Sondan başlıyoruz çünkü ZIP'in içindekiler listesi dosyanın SONUNDA.
 */
function zipDizin(bayt) {
  let son = -1
  for (let i = bayt.length - 22; i >= 0 && i > bayt.length - 65558; i--) {
    if (u32(bayt, i) === 0x06054b50) { son = i; break }
  }
  if (son < 0) throw new Error('Dosya bir Excel (.xlsx) dosyası değil.')

  const adet = u16(bayt, son + 10)
  let o = u32(bayt, son + 16)
  const dizin = new Map()
  const coz = new TextDecoder('utf-8')

  for (let n = 0; n < adet; n++) {
    if (u32(bayt, o) !== 0x02014b50) break
    const yontem = u16(bayt, o + 10)
    const sikBoy = u32(bayt, o + 20)
    const adBoy = u16(bayt, o + 28)
    const ekBoy = u16(bayt, o + 30)
    const yorumBoy = u16(bayt, o + 32)
    const yerel = u32(bayt, o + 42)
    const ad = coz.decode(bayt.subarray(o + 46, o + 46 + adBoy))
    dizin.set(ad, { yontem, yerel, sikBoy })
    o += 46 + adBoy + ekBoy + yorumBoy
  }
  return dizin
}

/** Bir ZIP girdisinin gövdesini çıkarır (store ya da deflate). */
async function zipAc(bayt, girdi) {
  const o = girdi.yerel
  if (u32(bayt, o) !== 0x04034b50) throw new Error('Excel dosyası bozuk görünüyor.')
  const adBoy = u16(bayt, o + 26)
  const ekBoy = u16(bayt, o + 28)
  const bas = o + 30 + adBoy + ekBoy
  const govde = bayt.subarray(bas, bas + girdi.sikBoy)

  if (girdi.yontem === 0) return new TextDecoder('utf-8').decode(govde)
  if (girdi.yontem !== 8) throw new Error('Excel dosyası desteklenmeyen bir sıkıştırma kullanıyor.')

  /* Tarayıcının kendi çözücüsü: ek kütüphane gerekmiyor. */
  if (typeof DecompressionStream !== 'function') {
    throw new Error('Tarayıcınız .xlsx açamıyor. Dosyayı CSV olarak kaydedip deneyin.')
  }
  const akis = new Blob([govde]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return await new Response(akis).text()
}

/* ---- Sayfa XML'i ---- */

/** "AB" → 27 (0 tabanlı sütun numarası). */
function sutunNo(ref) {
  let n = 0
  for (let i = 0; i < ref.length; i++) {
    const k = ref.charCodeAt(i)
    if (k < 65 || k > 90) break
    n = n * 26 + (k - 64)
  }
  return n - 1
}

/** <si> ya da <is> içindeki bütün <t> parçalarını birleştirir. */
function metniTopla(dugum) {
  if (!dugum) return ''
  const t = dugum.getElementsByTagName('t')
  let s = ''
  for (let i = 0; i < t.length; i++) s += t[i].textContent
  return s
}

function xmlCoz(metin) {
  const belge = new DOMParser().parseFromString(metin, 'application/xml')
  if (belge.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Excel dosyası okunamadı.')
  }
  return belge
}

/** .xlsx → satır dizisi (her satır hücre metinlerinden oluşan dizi). */
async function xlsxSatirlari(arabellek) {
  const bayt = new Uint8Array(arabellek)
  const dizin = zipDizin(bayt)

  /* Paylaşılan metinler: Excel tekrar eden yazıları burada tutuyor. */
  const paylasim = []
  const psGirdi = dizin.get('xl/sharedStrings.xml')
  if (psGirdi) {
    const si = xmlCoz(await zipAc(bayt, psGirdi)).getElementsByTagName('si')
    for (let i = 0; i < si.length; i++) paylasim.push(metniTopla(si[i]))
  }

  /* İlk sayfa: sheet1 yoksa adı ne olursa olsun ilk worksheet. */
  let sayfaAdi = 'xl/worksheets/sheet1.xml'
  if (!dizin.has(sayfaAdi)) {
    sayfaAdi = [...dizin.keys()].find((a) => a.startsWith('xl/worksheets/') && a.endsWith('.xml'))
  }
  if (!sayfaAdi) throw new Error('Excel dosyasında sayfa bulunamadı.')

  const satirDugum = xmlCoz(await zipAc(bayt, dizin.get(sayfaAdi))).getElementsByTagName('row')
  const satirlar = []
  for (let i = 0; i < satirDugum.length; i++) {
    const hucreler = satirDugum[i].getElementsByTagName('c')
    const satir = []
    for (let j = 0; j < hucreler.length; j++) {
      const h = hucreler[j]
      const ref = h.getAttribute('r') || ''
      const sut = ref ? sutunNo(ref) : j
      const tip = h.getAttribute('t')
      let deger = ''
      if (tip === 's') {
        const v = h.getElementsByTagName('v')[0]
        deger = v ? (paylasim[Number(v.textContent)] ?? '') : ''
      } else if (tip === 'inlineStr') {
        deger = metniTopla(h.getElementsByTagName('is')[0])
      } else {
        const v = h.getElementsByTagName('v')[0]
        deger = v ? v.textContent : ''
      }
      satir[sut] = String(deger).trim()
    }
    satirlar.push(satir)
  }
  return satirlar
}

/* ---- CSV ---- */

/** Tırnaklı alanları ve içlerindeki satır sonlarını doğru çözen CSV ayrıştırıcı. */
function csvSatirlari(metin) {
  /* Ayırıcıyı tahmin et: Türkçe Excel ";" yazar, İngilizce "," yazar. */
  const ilkSatir = metin.split(/\r?\n/)[0] || ''
  const ayirac = (ilkSatir.match(/;/g) || []).length > (ilkSatir.match(/,/g) || []).length ? ';' : ','

  const satirlar = []
  let satir = []
  let alan = ''
  let tirnakta = false

  for (let i = 0; i < metin.length; i++) {
    const k = metin[i]
    if (tirnakta) {
      if (k === '"') {
        if (metin[i + 1] === '"') { alan += '"'; i++ } else tirnakta = false
      } else alan += k
      continue
    }
    if (k === '"') { tirnakta = true; continue }
    if (k === ayirac) { satir.push(alan.trim()); alan = ''; continue }
    if (k === '\n') { satir.push(alan.trim()); satirlar.push(satir); satir = []; alan = ''; continue }
    if (k === '\r') continue
    alan += k
  }
  if (alan !== '' || satir.length > 0) { satir.push(alan.trim()); satirlar.push(satir) }
  return satirlar
}

/* ---- Dışarıya açılan tek kapı ---- */

/**
 * Seçilen dosyayı okur ve {basliklar, satirlar} döndürür.
 * satirlar: her biri {başlık: değer} biçiminde nesne.
 */
export async function dosyadanTablo(dosya) {
  const ad = (dosya.name || '').toLowerCase()
  let ham

  if (ad.endsWith('.csv') || ad.endsWith('.txt')) {
    ham = csvSatirlari(await dosya.text())
  } else if (ad.endsWith('.xlsx')) {
    ham = await xlsxSatirlari(await dosya.arrayBuffer())
  } else {
    throw new Error('Yalnızca .xlsx ve .csv dosyaları okunabilir.')
  }

  /* Tamamen boş satırlar atılıyor: Excel dosyalarının sonunda sık çıkıyor. */
  const dolu = ham.filter((s) => s.some((h) => h !== undefined && String(h).trim() !== ''))
  if (dolu.length === 0) throw new Error('Dosya boş.')

  const basliklar = dolu[0].map((b) => String(b ?? '').trim())
  const satirlar = dolu.slice(1).map((s) => {
    const o = {}
    basliklar.forEach((b, i) => { if (b) o[b] = s[i] === undefined ? '' : String(s[i]).trim() })
    return o
  })

  return { basliklar: basliklar.filter(Boolean), satirlar }
}
