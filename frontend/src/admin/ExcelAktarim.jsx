import { useMemo, useRef, useState } from 'react'
import { dosyadanTablo } from '../xlsxOku.js'
import { rowsToXlsxBlob } from '../xlsx.js'

/*
 * EXCEL'DEN TOPLU ÜRÜN AKTARIMI.
 *
 * Tek tek form doldurmak, elinde yüzlerce ürünü olan biri için saatler
 * demek. Bu pencere bir .xlsx/.csv alıyor, SÜTUNLARI EŞLEŞTİRİYOR ve
 * kayıtları tek tek mevcut API'ye yolluyor.
 *
 * NEDEN SUNUCUDA TOPLU UÇ YOK: var olan POST uçları zaten doğrulama
 * yapıyor. Tek tek göndermek, hatalı bir satır yüzünden hepsinin geri
 * dönmesini de engelliyor — 200 satırın 197'si giriyor, 3'ü için satır
 * numarasıyla hata gösteriliyor.
 */

const kutuCls =
  'w-full border border-neutral-300 dark:border-[#39414f] dark:bg-[#121821] dark:text-neutral-100 rounded-lg px-2.5 py-2 min-h-[44px] text-sm text-neutral-800 focus:outline-none focus:border-brand'

/** Başlıkları karşılaştırmak için sadeleştirir: "Piksel Aralığı (mm)" → "pikselaraligimm" */
function sadelestir(s) {
  return String(s || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '')
}

/** Dosyadaki başlığı alan tanımıyla eşler; bulamazsa boş döner. */
function otomatikEsle(alan, basliklar) {
  const adaylar = [alan.label, alan.key, ...(alan.esAdlar || [])].map(sadelestir)
  const bulunan = basliklar.find((b) => adaylar.includes(sadelestir(b)))
  return bulunan || ''
}

/** "1.234,56" / "1,234.56" / "12 W" → 1234.56 */
function sayiya(ham) {
  if (ham === null || ham === undefined) return null
  let s = String(ham).trim().replace(/[^0-9,.-]/g, '')
  if (s === '' || s === '-') return null
  const sonVirgul = s.lastIndexOf(',')
  const sonNokta = s.lastIndexOf('.')
  if (sonVirgul > sonNokta) s = s.replace(/\./g, '').replace(',', '.')
  else s = s.replace(/,/g, '')
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** "evet/var/true/1" → true */
function mantiga(ham) {
  const s = sadelestir(ham)
  return s === 'evet' || s === 'var' || s === 'true' || s === '1' || s === 'x'
}

export default function ExcelAktarim({ baslik, alanlar, sablonAdi, onGonder, onKapat, onBitti }) {
  const [dosyaAdi, setDosyaAdi] = useState('')
  const [tablo, setTablo] = useState(null)
  const [eslesme, setEslesme] = useState({})
  const [hata, setHata] = useState('')
  const [calisiyor, setCalisiyor] = useState(false)
  const [ilerleme, setIlerleme] = useState({ yapilan: 0, toplam: 0 })
  const [sonuc, setSonuc] = useState(null)
  const dosyaRef = useRef(null)

  const zorunlular = useMemo(() => alanlar.filter((a) => a.zorunlu), [alanlar])
  const eksikZorunlu = zorunlular.filter((a) => !eslesme[a.key]).map((a) => a.label)

  const sablonIndir = () => {
    const satirlar = [
      alanlar.map((a) => a.label),
      alanlar.map((a) => (a.ornek === undefined ? '' : a.ornek)),
    ]
    const blob = rowsToXlsxBlob(satirlar, {
      sheetName: 'Ürünler',
      colWidths: alanlar.map((a) => Math.min(30, Math.max(12, a.label.length + 4))),
    })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${sablonAdi}-sablon.xlsx`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const dosyaSecildi = async (e) => {
    const d = e.target.files?.[0]
    if (!d) return
    setHata('')
    setSonuc(null)
    try {
      const t = await dosyadanTablo(d)
      setDosyaAdi(d.name)
      setTablo(t)
      const ilk = {}
      alanlar.forEach((a) => { ilk[a.key] = otomatikEsle(a, t.basliklar) })
      setEslesme(ilk)
    } catch (err) {
      setTablo(null)
      setDosyaAdi('')
      setHata(err.message)
    }
  }

  /** Bir dosya satırını API gövdesine çevirir. */
  const kayitYap = (satir) => {
    const k = {}
    for (const a of alanlar) {
      const sutun = eslesme[a.key]
      const ham = sutun ? satir[sutun] : ''
      if (a.tip === 'sayi') k[a.key] = sayiya(ham)
      else if (a.tip === 'mantik') k[a.key] = mantiga(ham)
      else k[a.key] = ham === undefined ? '' : String(ham).trim()
    }
    return k
  }

  const aktar = async () => {
    if (!tablo) return
    setCalisiyor(true)
    setHata('')
    const hatalar = []
    let basarili = 0
    setIlerleme({ yapilan: 0, toplam: tablo.satirlar.length })

    for (let i = 0; i < tablo.satirlar.length; i++) {
      const kayit = kayitYap(tablo.satirlar[i])
      try {
        const eksik = zorunlular.find((a) => {
          const d = kayit[a.key]
          return d === null || d === undefined || d === ''
        })
        if (eksik) throw new Error(`"${eksik.label}" boş`)
        await onGonder(kayit)
        basarili++
      } catch (e) {
        /* Satır numarası dosyadaki gibi: başlık 1. satır olduğu için +2. */
        hatalar.push({ satir: i + 2, mesaj: e.message })
      }
      setIlerleme({ yapilan: i + 1, toplam: tablo.satirlar.length })
    }

    setCalisiyor(false)
    setSonuc({ basarili, hatalar })
    if (basarili > 0 && onBitti) onBitti()
  }

  const onizleme = tablo ? tablo.satirlar.slice(0, 5) : []

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4">
      <div className="my-8 w-full max-w-4xl rounded-xl border border-neutral-200 bg-white p-6 dark:border-[#2c333f] dark:bg-[#161a21]">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="m-0 text-lg font-bold">{baslik}</h2>
            <p className="m-0 mt-1 text-[13px] text-neutral-500 dark:text-neutral-400">
              Excel (.xlsx) veya CSV dosyasındaki satırlar tek tek eklenir. İlk satır başlık olmalı.
            </p>
          </div>
          <button
            type="button"
            onClick={onKapat}
            disabled={calisiyor}
            className="shrink-0 rounded-lg px-3 py-2 text-[20px] leading-none text-neutral-500 hover:bg-neutral-100 disabled:opacity-40 dark:hover:bg-[#1f2530]"
            aria-label="Kapat"
          >
            ×
          </button>
        </div>

        {/* 1. ADIM — dosya */}
        <div className="mb-5 rounded-lg border border-neutral-200 p-4 dark:border-[#2c333f]">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => dosyaRef.current?.click()}
              disabled={calisiyor}
              className="min-h-[44px] rounded-full bg-brand px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
            >
              Dosya seç
            </button>
            <button
              type="button"
              onClick={sablonIndir}
              className="min-h-[44px] rounded-full border border-neutral-300 px-4 py-2 text-[13px] font-semibold hover:border-brand dark:border-[#39414f]"
            >
              Örnek şablonu indir
            </button>
            <span className="text-[13px] text-neutral-500 dark:text-neutral-400">
              {dosyaAdi || 'Henüz dosya seçilmedi'}
            </span>
            <input
              ref={dosyaRef}
              type="file"
              accept=".xlsx,.csv,.txt"
              onChange={dosyaSecildi}
              className="hidden"
            />
          </div>
          {hata && (
            <p className="m-0 mt-3 text-[13px] font-semibold text-red-600 dark:text-red-400">{hata}</p>
          )}
        </div>

        {/* 2. ADIM — sütun eşleştirme */}
        {tablo && !sonuc && (
          <>
            <h3 className="m-0 mb-1 text-[14px] font-bold">Sütunları eşleştirin</h3>
            <p className="m-0 mb-3 text-[13px] text-neutral-500 dark:text-neutral-400">
              {tablo.satirlar.length} satır okundu. Başlıkları tanıyabildiklerimi işaretledim; yanlış olanı değiştirin.
            </p>
            <div className="mb-5 grid max-h-64 grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
              {alanlar.map((a) => (
                <label key={a.key} className="block">
                  <span className="mb-1 block text-[12px] font-semibold text-neutral-600 dark:text-neutral-300">
                    {a.label}
                    {a.zorunlu && <span className="text-red-500"> *</span>}
                  </span>
                  <select
                    value={eslesme[a.key] || ''}
                    onChange={(e) => setEslesme((o) => ({ ...o, [a.key]: e.target.value }))}
                    className={kutuCls}
                  >
                    <option value="">— yok —</option>
                    {tablo.basliklar.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            {/* 3. ADIM — önizleme */}
            <h3 className="m-0 mb-2 text-[14px] font-bold">İlk satırlar</h3>
            <div className="mb-5 overflow-x-auto rounded-lg border border-neutral-200 dark:border-[#2c333f]">
              <table className="w-full border-collapse text-[12.5px]">
                <thead>
                  <tr className="bg-neutral-50 dark:bg-[#1b212b]">
                    {alanlar.filter((a) => eslesme[a.key]).map((a) => (
                      <th key={a.key} className="whitespace-nowrap px-3 py-2 text-left font-semibold">{a.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {onizleme.map((s, i) => (
                    <tr key={i} className="border-t border-neutral-200 dark:border-[#2c333f]">
                      {alanlar.filter((a) => eslesme[a.key]).map((a) => (
                        <td key={a.key} className="whitespace-nowrap px-3 py-2">{s[eslesme[a.key]] || '—'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {eksikZorunlu.length > 0 && (
              <p className="m-0 mb-3 text-[13px] font-semibold text-amber-600 dark:text-amber-400">
                Eşleştirilmesi gereken sütunlar: {eksikZorunlu.join(' · ')}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={aktar}
                disabled={calisiyor || eksikZorunlu.length > 0}
                className="min-h-[44px] rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {calisiyor
                  ? `Aktarılıyor… ${ilerleme.yapilan}/${ilerleme.toplam}`
                  : `${tablo.satirlar.length} satırı aktar`}
              </button>
              <button
                type="button"
                onClick={onKapat}
                disabled={calisiyor}
                className="min-h-[44px] rounded-full border border-neutral-300 px-5 py-2 text-[14px] font-semibold disabled:opacity-50 dark:border-[#39414f]"
              >
                Vazgeç
              </button>
            </div>
          </>
        )}

        {/* 4. ADIM — sonuç */}
        {sonuc && (
          <div>
            <p className="m-0 mb-2 text-[15px] font-bold">
              {sonuc.basarili} satır eklendi
              {sonuc.hatalar.length > 0 && `, ${sonuc.hatalar.length} satır eklenemedi`}.
            </p>
            {sonuc.hatalar.length > 0 && (
              <div className="mb-4 max-h-48 overflow-y-auto rounded-lg border border-neutral-200 p-3 text-[13px] dark:border-[#2c333f]">
                {sonuc.hatalar.map((h) => (
                  <p key={h.satir} className="m-0 mb-1">
                    <b>{h.satir}. satır:</b> {h.mesaj}
                  </p>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={onKapat}
              className="min-h-[44px] rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-white"
            >
              Kapat
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
