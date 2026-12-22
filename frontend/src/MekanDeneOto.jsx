import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  mekaniCozumle,
  duvarDortgeni,
  tasarimKoseleri,
  tasarimMerkezi,
  eksenOkUcu,
  elleEksenTakimi,
  uygunYer,
} from './mekanEksen.js'
import { exif35mmOdak } from './exifOdak.js'

/**
 * "KENDİ MEKÂNINDA DENE" — ESKİ, OTOMATİK YOL (OTO_EKSEN_V1).
 *
 * Fotoğraftaki düz çizgilerden eksenleri kendi çıkarıyordu. Kullanılan
 * fotoğrafların bir kısmında tutmadığı için kapatıldı; silinmedi, bayrak
 * true yapılınca geri geliyor (bkz. featureFlags → OTO_EKSEN_V1). Yeni
 * yol: kullanıcı okları kendi yerleştiriyor (bkz. MekanDene.jsx).
 *
 *
 * Kullanıcıdan istenen tek şey fotoğraf. Program fotoğraftaki düz çizgileri
 * bulup x/y/z eksenlerini çıkarıyor (bkz. mekanEksen.js), arka duvarı
 * ölçüyor ve tasarımı oraya gerçek ölçüsüyle koyuyor.
 *
 * NEDEN AYRI PENCERE: yerleştirme bir kez yapılıyor ve dikkat isteyen bir
 * iş. Ana ekranda yapılsaydı sol paneldeki her ayar, ortadaki her tutamak
 * bu işin üstüne binerdi. Burada yalnızca fotoğraf, tasarım ve üç ok var;
 * "Bu mekânı kullan" denince sonuç ana ekrana dönüyor.
 *
 * ESKİ YOL DURUYOR: dört köşe işaretlemeli eski akış (FOTO_YERLESIM_V1)
 * silinmedi; "Kendi fotoğrafım" düğmesi onu açmaya devam ediyor.
 */

const EKSEN_RENGI = { x: '#e5484d', y: '#30a46c', z: '#3b82f6' }
/* Döndürme halkasının yarıçapı; oklar bunun dışında bitiyor. */
const HALKA = 30

/** 1,25 → "1,25" (virgüllü, en çok iki basamak). */
/* Ekrandaki ölçüler santimetre. */
const cm = (v) => (Number.isFinite(v) ? String(Math.round(v * 100)) : '—')
const yaz = (v, basamak = 2) =>
  Number.isFinite(v) ? String(Number(v.toFixed(basamak))).replace('.', ',') : ''
const oku = (s) => Number(String(s).replace(',', '.'))

/** 0–1 oranlı noktaları SVG yoluna çevirir. */
const yol = (k, W, H) =>
  k && k.length === 4
    ? `M ${k[0].x * W} ${k[0].y * H} L ${k[1].x * W} ${k[1].y * H} L ${k[2].x * W} ${k[2].y * H} L ${k[3].x * W} ${k[3].y * H} Z`
    : ''

export default function MekanDeneOto({ enM, boyM, icerikUrl, onKapat, onUygula }) {
  const [dosya, setDosya] = useState(null)
  const [url, setUrl] = useState(null)
  const [durum, setDurum] = useState('bos') /* bos | cozuluyor | hazir | basarisiz */
  const [coz, setCoz] = useState(null)
  const [kameraY, setKameraY] = useState('1,60')
  /* Ölçek tavandan kuruluyorsa dayanak bu: duvarın yüksekliği. */
  const [duvarY, setDuvarY] = useState('2,70')
  const [kameraDuzenle, setKameraDuzenle] = useState(false)
  const [yer, setYer] = useState({ x: 0, y: 1.2, z: 0 })
  const [donus, setDonus] = useState(0)
  const [elleKipi, setElleKipi] = useState(false)
  const [kutuBoyut, setKutuBoyut] = useState({ w: 0, h: 0 })

  const dosyaRef = useRef(null)
  const kutuRef = useRef(null)
  const surukleRef = useRef(null)
  /* Kullanıcı yüksekliği elle verdiyse ölçek düzeltmesi devreye girmiyor. */
  const elleYukseklikRef = useRef(false)
  const duvarYRef = useRef('2,70')
  duvarYRef.current = duvarY

  /* Fotoğrafın ekranda kapladığı kutu: SVG koordinatları buna göre. */
  useEffect(() => {
    const el = kutuRef.current
    if (!el) return undefined
    const olc = () => {
      const r = el.getBoundingClientRect()
      setKutuBoyut({ w: r.width, h: r.height })
    }
    olc()
    const izle = new ResizeObserver(olc)
    izle.observe(el)
    return () => izle.disconnect()
  }, [url])

  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  const cozumle = useCallback(async (adres, yukseklik, exifPx) => {
    setDurum('cozuluyor')
    /* Bir kare bekle: "Çözümleniyor" yazısı ekrana çıksın, sonra ağır iş. */
    await new Promise((c) => setTimeout(c, 30))
    const s = await mekaniCozumle(adres, {
      kameraYuksekligiM: yukseklik,
      odakPx: exifPx || undefined,
      hedefDuvarBoyM: oku(duvarYRef.current),
      /* Kullanıcı KAMERA yüksekliğini elle verdiyse tavan dayanağı kapalı. */
      tavandanOlcek: !elleYukseklikRef.current,
    }).catch(() => null)
    if (!s?.ok) {
      setCoz(null)
      setDurum('basarisiz')
      return
    }
    setCoz(s)
    /* Duvarın BOŞ bir yerine: kapı, pencere, pano varsa onlardan kaçınarak. */
    setYer({ ...uygunYer(s, enM, boyM), z: 0 })
    setDonus(0)
    /* Ölçek tavandan düzeltildiyse kutudaki yükseklik de onunla güncel. */
    if (!elleYukseklikRef.current && !s.tavandanOlcek && s.kameraYuksekligiM > 0) {
      setKameraY(yaz(s.kameraYuksekligiM))
    }
    setDurum('hazir')
  }, [enM, boyM])

  const dosyaSecildi = async (e) => {
    const d = e.target.files?.[0]
    if (!d) return
    if (url) URL.revokeObjectURL(url)
    const a = URL.createObjectURL(d)
    setDosya(d)
    setUrl(a)
    setElleKipi(false)
    elleYukseklikRef.current = false
    /*
     * EXIF ODAĞI. Telefon kareye odak uzaklığını yazıyor; okunabilirse
     * kameranın görüş açısı tahmin edilmiyor (bkz. exifOdak.js).
     */
    let exifPx = null
    try {
      const f35 = exif35mmOdak(await d.slice(0, 256 * 1024).arrayBuffer())
      if (f35 > 0) {
        const im = await new Promise((c, r) => {
          const gi = new Image()
          gi.onload = () => c(gi)
          gi.onerror = r
          gi.src = a
        })
        exifPx = (f35 / 36) * im.naturalWidth
      }
    } catch { /* EXIF yoksa olağan: tahmine düşülüyor */ }
    cozumle(a, oku(kameraY), exifPx)
  }

  const kameraUygula = () => {
    setKameraDuzenle(false)
    if (coz?.tavandanOlcek) {
      /* Dayanak duvarın yüksekliği: yeni değerle yeniden ölçekleniyor. */
      const b = oku(duvarY)
      if (url && b > 1.5 && b < 8) cozumle(url, oku(kameraY), null)
      return
    }
    const h = oku(kameraY)
    elleYukseklikRef.current = true
    if (url && h > 0.3 && h < 4) cozumle(url, h)
  }

  const W = kutuBoyut.w
  const H = kutuBoyut.h

  const duvarKose = coz?.duvar?.kose || null
  const tasarimKose = useMemo(
    () => (coz ? tasarimKoseleri(coz, { ...yer, enM, boyM, donusDer: donus }) : null),
    [coz, yer, enM, boyM, donus],
  )
  const merkez = useMemo(() => (coz ? tasarimMerkezi(coz, yer) : null), [coz, yer])
  /*
   * EKSEN OKLARI.
   *
   * Z ekseni kameraya doğru bakıyor: tam karşıdan çekilmiş bir duvarda
   * izdüşümü neredeyse NOKTA oluyor, ok çizilemiyor ve tutulamıyordu
   * (ölçüldü: sentetik odada 0 piksel). Kısa kalan ok ekranda sabit bir
   * yöne (sol-aşağı) çiziliyor; metre karşılığı ayrıca, küçük bir adımın
   * gerçek izdüşümünden alınıyor.
   */
  const oklar = useMemo(() => {
    if (!coz || !merkez || !(W > 0)) return null
    const yap = (ad) => {
      const u = eksenOkUcu(coz, yer, ad, 0.8)
      if (!u) return null
      const dx = (u.x - merkez.x) * W
      const dy = (u.y - merkez.y) * H
      const uz = Math.hypot(dx, dy)
      /* Duyarlılık sınırlanıyor: dejenere izdüşümde bir piksel metrelere
         dönüşüyor ve tek sürüklemede tasarım −21 m'ye kaçıyordu. */
      const sinirla = (m) => Math.min(0.02, Math.max(0.0008, m))
      /*
       * OK HALKANIN DIŞINDA BİTİYOR.
       *
       * Ok ucu döndürme halkasının içinde kalınca, oku tutmak isteyen
       * parmak halkayı yakalıyor ve ekran dönüyordu (ölçüldü: X oku
       * sürüklenince dönüş 31° oldu). Ok en az halka yarıçapı + 34
       * piksel uzunlukta çiziliyor; metre karşılığı gerçek izdüşümden.
       */
      if (uz >= 18) {
        const k = Math.max(1, (HALKA + 34) / uz)
        return {
          uc: { x: merkez.x + (dx * k) / W, y: merkez.y + (dy * k) / H },
          metrePx: sinirla(0.8 / uz),
          yonX: dx / uz,
          yonY: dy / uz,
        }
      }
      /* Dejenere: yönü sabit, duyarlılığı 0,1 m'lik adımın izdüşümünden. */
      const kucuk = eksenOkUcu(coz, yer, ad, 0.1)
      const kdx = kucuk ? (kucuk.x - merkez.x) * W : 0
      const kdy = kucuk ? (kucuk.y - merkez.y) * H : 0
      const kuz = Math.hypot(kdx, kdy)
      const yx = -0.7071
      const yy = 0.7071
      return {
        uc: { x: merkez.x + (yx * (HALKA + 40)) / W, y: merkez.y + (yy * (HALKA + 40)) / H },
        metrePx: sinirla(kuz > 0.5 ? 0.1 / kuz : 0.02),
        yonX: yx,
        yonY: yy,
        dejenere: true,
      }
    }
    return { x: yap('x'), y: yap('y'), z: yap('z') }
  }, [coz, yer, merkez, W, H])

  /*
   * OKLARLA TAŞIMA.
   *
   * Fare ekranda piksel kadar kayıyor; bizim istediğimiz METRE. Okun
   * görüntüdeki yönü ve uzunluğu biliniyor (0,55 m kaç piksel ediyor),
   * sürükleme o yöne izdüşürülüp metreye çevriliyor. Böylece uzaktaki
   * duvarda da yakındaki duvarda da "1 metre" aynı 1 metre oluyor.
   */
  /*
   * KONUM SINIRLARI.
   *
   * Tasarımın duvardan metrelerce kaçması bir seçenek değil, bir hata:
   * fotoğrafın dışına çıkınca ne görünüyor ne de geri getirilebiliyor.
   * Duvarın eni kadar yanlara, zeminden 6 m yukarı, duvardan 3 m öne.
   */
  const kisitla = (ad, v) => {
    const en = coz?.duvar?.enM || 4
    const sinir = ad === 'x' ? [-en, en] : ad === 'y' ? [0, 6] : [-1.5, 3]
    return Number(Math.min(sinir[1], Math.max(sinir[0], v)).toFixed(3))
  }

  const okuTut = (ad) => (e) => {
    const o = oklar?.[ad]
    if (!merkez || !o) return
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    surukleRef.current = {
      ad,
      bx: e.clientX,
      by: e.clientY,
      bas: { ...yer },
      /* Sürüklemenin ok yönündeki bileşeni metreye çevriliyor. */
      mx: o.yonX * o.metrePx,
      my: o.yonY * o.metrePx,
    }
  }

  const sureklen = (e) => {
    const s = surukleRef.current
    if (!s) return
    const dx = e.clientX - s.bx
    if (s.ad === 'donus') {
      /* Yatay sürükleme dereceye: 2 piksel ≈ 1°. */
      setDonus(Math.round(s.basDonus + dx / 2))
      return
    }
    const dy = e.clientY - s.by
    const m = dx * s.mx + dy * s.my
    setYer({ ...s.bas, [s.ad]: kisitla(s.ad, s.bas[s.ad] + m) })
  }
  const birak = () => { surukleRef.current = null }

  const olcuMetni = coz
    ? `${cm(coz.duvar.enM, 1)} × ${cm(coz.duvar.boyM, 1)} cm`
    : ''

  const uygula = () => {
    if (!coz || !tasarimKose || !dosya) return
    onUygula?.({
      dosya,
      url,
      duvarKose,
      duvarEnM: coz.duvar.enM,
      duvarBoyM: coz.duvar.boyM,
      tasarimKose,
      yer,
      donus,
    })
  }

  return (
    <div className="fixed inset-0 z-[120] flex flex-col bg-[#0d1117] text-neutral-100">
      {/* Üst şerit */}
      <div className="flex shrink-0 items-center gap-3 border-b border-white/10 px-4 py-2.5">
        <button
          type="button"
          onClick={onKapat}
          aria-label="Kapat"
          className="rounded-lg px-2 py-1 text-[22px] leading-none text-neutral-400 hover:bg-white/10"
        >
          ×
        </button>
        <b className="text-[16px] font-semibold">Kendi mekânında dene</b>
        {coz && (
          <span className="ml-auto flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[13px]">
            <span>Arka duvar ≈ <b>{olcuMetni}</b></span>
            <span className="text-neutral-400">·</span>
            {/*
              ÖLÇEĞİN DAYANAĞI NE İSE O YAZIYOR.

              Tavan çizgisi bulunduğunda ölçek "duvar 2,7 m" varsayımından
              geliyor (bkz. mekanEksen → olcek). O durumda kullanıcıya
              kamera yüksekliğini sormak yanıltıcı: düzeltilecek sayı
              duvarın yüksekliği. Tavan bulunamadıysa dayanak yine kamera
              yüksekliği.
            */}
            {kameraDuzenle ? (
              <>
                <span className="text-neutral-400">
                  {coz?.tavandanOlcek ? 'duvar yüksekliği' : 'kamera yüksekliği'}
                </span>
                <input
                  value={coz?.tavandanOlcek ? duvarY : kameraY}
                  onChange={(e) => (coz?.tavandanOlcek ? setDuvarY(e.target.value) : setKameraY(e.target.value))}
                  onKeyDown={(e) => e.key === 'Enter' && kameraUygula()}
                  inputMode="decimal"
                  className="w-14 rounded border border-white/20 bg-transparent px-1 py-0.5 text-center text-[13px]"
                />
                <button type="button" onClick={kameraUygula} className="font-semibold text-sky-400">uygula</button>
              </>
            ) : (
              <>
                <span className="text-neutral-400">
                  {coz?.tavandanOlcek
                    ? `duvar yüksekliği ${duvarY} m varsayıldı`
                    : `kamera yüksekliği ${Math.round(Number(kameraY) * 100)} cm`}
                </span>
                <button
                  type="button"
                  onClick={() => setKameraDuzenle(true)}
                  className="font-semibold text-sky-400 underline underline-offset-2"
                >
                  düzelt
                </button>
              </>
            )}
          </span>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Tuval */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3">
          {!url && (
            <div className="flex flex-col items-center gap-4 text-center">
              <p className="m-0 max-w-sm text-[15px] text-neutral-400">
                Mekânınızın fotoğrafını yükleyin. Duvarın tabanı ve köşeleri görünsün —
                program çizgilerden kendiliğinden ölçü çıkarıyor.
              </p>
              <button
                type="button"
                onClick={() => dosyaRef.current?.click()}
                className="rounded-full bg-sky-600 px-6 py-3 text-[15px] font-semibold hover:bg-sky-500"
              >
                Fotoğraf seç
              </button>
              <p className="m-0 text-[12.5px] text-neutral-500">
                Fotoğraf bilgisayarınızdan çıkmıyor; çözümleme tarayıcıda yapılıyor.
              </p>
            </div>
          )}

          {url && (
            <div ref={kutuRef} className="relative max-h-full max-w-full">
              <img src={url} alt="" className="block max-h-[78vh] max-w-full select-none" draggable="false" />

              {durum === 'cozuluyor' && (
                <div className="absolute inset-0 grid place-items-center bg-black/55 text-[15px] font-semibold">
                  Çizgiler aranıyor…
                </div>
              )}

              {durum === 'hazir' && W > 0 && (
                <svg
                  className="absolute inset-0 h-full w-full"
                  viewBox={`0 0 ${W} ${H}`}
                  onPointerMove={sureklen}
                  onPointerUp={birak}
                  onPointerLeave={birak}
                >
                  {/* Duvar çerçevesi */}
                  {duvarKose && (
                    <path d={yol(duvarKose, W, H)} fill="rgba(56,189,248,.08)" stroke="#38bdf8" strokeWidth="1" strokeDasharray="5 4" />
                  )}
                  {/* Tasarım */}
                  {tasarimKose && (
                    <>
                      <path d={yol(tasarimKose, W, H)} fill="#0b0f14" fillOpacity="0.92" stroke="#e2e8f0" strokeWidth="1.2" />
                      {icerikUrl && (
                        <>
                          <defs>
                            <clipPath id="tasarimKirp">
                              <path d={yol(tasarimKose, W, H)} />
                            </clipPath>
                          </defs>
                          <image
                            href={icerikUrl}
                            x={Math.min(...tasarimKose.map((k) => k.x)) * W}
                            y={Math.min(...tasarimKose.map((k) => k.y)) * H}
                            width={(Math.max(...tasarimKose.map((k) => k.x)) - Math.min(...tasarimKose.map((k) => k.x))) * W}
                            height={(Math.max(...tasarimKose.map((k) => k.y)) - Math.min(...tasarimKose.map((k) => k.y))) * H}
                            preserveAspectRatio="none"
                            clipPath="url(#tasarimKirp)"
                            opacity="0.95"
                          />
                        </>
                      )}
                    </>
                  )}
                  {/*
                    DÖNDÜRME HALKASI OKLARDAN ÖNCE ÇİZİLİYOR.

                    SVG'de sonra çizilen üstte kalır ve tıklamayı o alır.
                    Halka sonra çizildiğinde, merkezden çıkan okların
                    tutma alanıyla çakıştığı yerde parmağı halka
                    yakalıyor, kullanıcı oku sürüklediğini sanırken ekran
                    dönüyordu (ölçüldü: X oku → dönüş 31°). Sıra ters
                    çevrildi; ayrıca oklar halkanın dışında bitiyor.
                  */}
                  {merkez && (
                    <g
                      style={{ cursor: 'grab' }}
                      onPointerDown={(e) => {
                        e.preventDefault()
                        e.currentTarget.setPointerCapture?.(e.pointerId)
                        surukleRef.current = { ad: 'donus', bx: e.clientX, by: 0, bas: { ...yer }, basDonus: donus }
                      }}
                    >
                      <circle
                        cx={merkez.x * W}
                        cy={merkez.y * H}
                        r={HALKA}
                        fill="none"
                        stroke="#eab308"
                        strokeWidth="2"
                        strokeDasharray="4 5"
                        opacity="0.85"
                      />
                      <circle cx={merkez.x * W} cy={merkez.y * H} r={HALKA} fill="none" stroke="transparent" strokeWidth="14" />
                    </g>
                  )}
                  {/* Eksen okları — halkanın üstünde, dışarı doğru uzanıyor. */}
                  {merkez && oklar && ['x', 'y', 'z'].map((ad) => {
                    const o = oklar[ad]
                    if (!o) return null
                    const x2 = o.uc.x * W
                    const y2 = o.uc.y * H
                    /* Ok halkanın kenarından başlıyor: ortadaki tutma alanı halkanın. */
                    const uz = Math.max(1, Math.hypot(x2 - merkez.x * W, y2 - merkez.y * H))
                    const x1 = merkez.x * W + ((x2 - merkez.x * W) / uz) * (HALKA + 3)
                    const y1 = merkez.y * H + ((y2 - merkez.y * H) / uz) * (HALKA + 3)
                    return (
                      <g key={ad} style={{ cursor: 'grab' }} onPointerDown={okuTut(ad)}>
                        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={EKSEN_RENGI[ad]} strokeWidth="3" strokeLinecap="round" />
                        <circle cx={x2} cy={y2} r="9" fill={EKSEN_RENGI[ad]} />
                        <text x={x2} y={y2 + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">
                          {ad.toUpperCase()}
                        </text>
                        {/* Tutma alanı: ince çizgiyi parmakla yakalamak zor. */}
                        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth="24" />
                      </g>
                    )
                  })}
                </svg>
              )}

              {durum === 'basarisiz' && (
                <div className="absolute inset-0 grid place-items-center bg-black/70 p-6 text-center">
                  <div>
                    <p className="m-0 mb-1 text-[16px] font-semibold">Fotoğraftan ölçü çıkaramadım</p>
                    <p className="m-0 mb-4 max-w-sm text-[14px] text-neutral-400">
                      Duvarın tabanı ya da köşeleri görünmüyor olabilir. Eksenleri elle
                      işaretlerseniz yerleştirme yine gerçek ölçüde olur.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setElleKipi(true)}
                        className="rounded-full bg-sky-600 px-5 py-2.5 text-[14px] font-semibold hover:bg-sky-500"
                      >
                        Eksenleri elle işaretle
                      </button>
                      <button
                        type="button"
                        onClick={() => dosyaRef.current?.click()}
                        className="rounded-full border border-white/25 px-5 py-2.5 text-[14px] font-semibold hover:border-white/50"
                      >
                        Başka fotoğraf
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Yan panel */}
        {url && durum === 'hazir' && (
          <aside className="shrink-0 border-t border-white/10 p-4 lg:w-72 lg:border-l lg:border-t-0">
            <h3 className="m-0 mb-1 text-[14px] font-semibold">Konum</h3>
            <p className="m-0 mb-3 text-[12.5px] text-neutral-400">
              Okları sürükleyin ya da metreyi yazın.
            </p>
            {[
              { ad: 'x', etiket: 'X — sağa', adim: 0.1 },
              { ad: 'y', etiket: 'Y — yukarı', adim: 0.1 },
              { ad: 'z', etiket: 'Z — kameraya doğru', adim: 0.05 },
            ].map((e) => (
              <label key={e.ad} className="mb-2.5 flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: EKSEN_RENGI[e.ad] }} />
                <span className="flex-1 text-[13px] text-neutral-300">{e.etiket}</span>
                <input
                  value={yaz(yer[e.ad])}
                  onChange={(ev) => {
                    const v = oku(ev.target.value)
                    if (Number.isFinite(v)) setYer((o) => ({ ...o, [e.ad]: kisitla(e.ad, v) }))
                  }}
                  inputMode="decimal"
                  className="w-16 rounded border border-white/20 bg-transparent px-1.5 py-1.5 text-right text-[14px]"
                />
                <span className="text-[12px] text-neutral-500">m</span>
              </label>
            ))}
            <label className="mb-4 flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-sm bg-[#eab308]" />
              <span className="flex-1 text-[13px] text-neutral-300">Dönüş</span>
              <input
                value={yaz(donus, 0)}
                onChange={(ev) => {
                  const v = oku(ev.target.value)
                  if (Number.isFinite(v)) setDonus(v)
                }}
                inputMode="decimal"
                className="w-16 rounded border border-white/20 bg-transparent px-1.5 py-1.5 text-right text-[14px]"
              />
              <span className="text-[12px] text-neutral-500">°</span>
            </label>

            <div className="mb-4 rounded-lg bg-white/5 p-3 text-[12.5px] text-neutral-400">
              Tasarım: <b className="text-neutral-200">{cm(enM)} × {cm(boyM)} cm</b>
              <br />
              {coz?.varsayilanOdak
                ? 'Kameranın açısı fotoğraftan çıkmadı; tipik telefon kamerası varsayıldı.'
                : 'Kamera açısı fotoğraftaki çizgilerden hesaplandı.'}
              {coz && !coz.tabanBulundu && (
                <>
                  <br />
                  Zemin–duvar çizgisi bulunamadı; uzaklık tahmini.
                </>
              )}
            </div>

            <button
              type="button"
              onClick={uygula}
              className="mb-2 w-full rounded-full bg-sky-600 px-5 py-3 text-[15px] font-semibold hover:bg-sky-500"
            >
              Bu mekânı kullan
            </button>
            <button
              type="button"
              onClick={() => setElleKipi(true)}
              className="w-full rounded-full border border-white/20 px-5 py-2.5 text-[13.5px] font-semibold hover:border-white/50"
            >
              Eksenleri elle düzelt
            </button>
          </aside>
        )}
      </div>

      <input ref={dosyaRef} type="file" accept="image/*" onChange={dosyaSecildi} className="hidden" />

      {elleKipi && url && (
        <ElleEksen
          url={url}
          onKapat={() => setElleKipi(false)}
          onBitti={(takim) => {
            const t = { ...takim, duvar: { ...takim.duvar } }
            t.duvar.kose = duvarDortgeni(t)
            setCoz(t)
            setYer({ x: 0, y: Math.max(boyM / 2 + 0.2, t.duvar.boyM / 2), z: 0 })
            setDurum('hazir')
            setElleKipi(false)
          }}
        />
      )}
    </div>
  )
}

/* ───────────────────────── elle eksen işaretleme ───────────────────────── */

const ADIMLAR = [
  { ad: 'o', etiket: 'Başlangıç', renk: '#e2e8f0', yardim: 'Zeminde bir köşe seçin — duvarın dibi, bir masanın ayağı.' },
  { ad: 'x', etiket: 'X — sağa', renk: EKSEN_RENGI.x, yardim: 'Başlangıçtan SAĞA uzanan bir çizgi üzerinde bir nokta.' },
  { ad: 'y', etiket: 'Y — yukarı', renk: EKSEN_RENGI.y, yardim: 'Başlangıçtan YUKARI uzanan bir çizgi üzerinde bir nokta.' },
  { ad: 'z', etiket: 'Z — kameraya doğru', renk: EKSEN_RENGI.z, yardim: 'Başlangıçtan KAMERAYA DOĞRU uzanan bir çizgi üzerinde bir nokta.' },
]

/**
 * ELLE İŞARETLEME — 0, X, Y, Z + her eksenin uzunluğu.
 *
 * Tıklama hatası doğrudan ölçüye giriyor; bu yüzden büyüteç, yakınlaştırma
 * ve konmuş noktayı sürükleyerek düzeltme var. Kılavuz çizgileri 1 px ve
 * kesikli: fotoğrafın altındaki kenarı kapatmıyorlar.
 */
function ElleEksen({ url, onKapat, onBitti }) {
  const [nokta, setNokta] = useState({})
  const [adim, setAdim] = useState(0)
  const [uzunluk, setUzunluk] = useState({ xM: '1', yM: '1', zM: '1' })
  const [yakin, setYakin] = useState(1)
  const [imlec, setImlec] = useState(null)
  const [tutulan, setTutulan] = useState(null)
  const [hata, setHata] = useState('')
  const [olcu, setOlcu] = useState({ w: 0, h: 0 })
  const kutuRef = useRef(null)
  const imgRef = useRef(null)

  useEffect(() => {
    const el = kutuRef.current
    if (!el) return undefined
    const olc = () => {
      const r = el.getBoundingClientRect()
      setOlcu({ w: r.width, h: r.height })
    }
    olc()
    const izle = new ResizeObserver(olc)
    izle.observe(el)
    return () => izle.disconnect()
  }, [url, yakin])

  const oranla = (e) => {
    const r = kutuRef.current.getBoundingClientRect()
    return {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    }
  }

  const tikla = (e) => {
    const p = oranla(e)
    if (tutulan) { setTutulan(null); return }
    const ad = ADIMLAR[adim]?.ad
    if (!ad) return
    setNokta((o) => ({ ...o, [ad]: p }))
    setAdim((a) => Math.min(ADIMLAR.length, a + 1))
  }

  const hareket = (e) => {
    const p = oranla(e)
    setImlec(p)
    if (tutulan) setNokta((o) => ({ ...o, [tutulan]: p }))
  }

  const tamam = () => {
    const goruntu = { w: imgRef.current?.naturalWidth || 1000, h: imgRef.current?.naturalHeight || 750 }
    const s = elleEksenTakimi({ ...nokta, ...uzunluk, goruntu })
    if (!s.ok) {
      setHata(
        s.sebep === 'uzunluk'
          ? 'Üç eksenin de uzunluğunu metre olarak yazın.'
          : 'Bu işaretlemeden eksen çıkmadı. Noktaları biraz daha ayrık seçin.',
      )
      return
    }
    onBitti(s)
  }

  const W = olcu.w
  const H = olcu.h
  const px = (p) => ({ x: p.x * W, y: p.y * H })
  const hepsi = ADIMLAR.every((a) => nokta[a.ad])

  return (
    <div className="fixed inset-0 z-[130] flex flex-col bg-[#0b0f14]">
      <div className="flex shrink-0 items-center gap-3 border-b border-white/10 px-4 py-2.5">
        <button type="button" onClick={onKapat} aria-label="Kapat" className="rounded-lg px-2 py-1 text-[22px] leading-none text-neutral-400 hover:bg-white/10">×</button>
        <b className="text-[15px] font-semibold text-neutral-100">Eksenleri işaretle</b>
        <div className="ml-auto flex items-center gap-1.5">
          <button type="button" onClick={() => setYakin((z) => Math.max(1, z - 0.5))} className="h-8 w-8 rounded-lg border border-white/20 text-neutral-200">−</button>
          <span className="w-10 text-center text-[12px] text-neutral-400">{yakin}×</span>
          <button type="button" onClick={() => setYakin((z) => Math.min(4, z + 0.5))} className="h-8 w-8 rounded-lg border border-white/20 text-neutral-200">+</button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="relative min-h-0 flex-1 overflow-auto p-3">
          <div
            ref={kutuRef}
            className="relative mx-auto w-max cursor-crosshair"
            onClick={tikla}
            onPointerMove={hareket}
            onPointerLeave={() => { setImlec(null); setTutulan(null) }}
          >
            <img
              ref={imgRef}
              src={url}
              alt=""
              draggable="false"
              className="block max-w-none select-none"
              style={{ height: `calc(78vh * ${yakin})` }}
            />
            {W > 0 && (
              <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`}>
                {/* Kılavuz: imlecin yatay ve dikeyi — 1 px, kesikli. */}
                {imlec && (
                  <>
                    <line x1="0" y1={imlec.y * H} x2={W} y2={imlec.y * H} stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 4" opacity=".7" />
                    <line x1={imlec.x * W} y1="0" x2={imlec.x * W} y2={H} stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 4" opacity=".7" />
                  </>
                )}
                {/* Eksen çizgileri */}
                {nokta.o && ['x', 'y', 'z'].map((ad) =>
                  nokta[ad] ? (
                    <line
                      key={ad}
                      x1={px(nokta.o).x} y1={px(nokta.o).y}
                      x2={px(nokta[ad]).x} y2={px(nokta[ad]).y}
                      stroke={EKSEN_RENGI[ad]} strokeWidth="1" strokeDasharray="4 3"
                    />
                  ) : null,
                )}
                {/* Noktalar */}
                {ADIMLAR.map((a) =>
                  nokta[a.ad] ? (
                    <g key={a.ad} className="pointer-events-auto" style={{ cursor: 'move' }}
                      onPointerDown={(e) => { e.stopPropagation(); setTutulan(a.ad) }}
                    >
                      <circle cx={px(nokta[a.ad]).x} cy={px(nokta[a.ad]).y} r="6" fill={a.renk} stroke="#0b0f14" strokeWidth="1.5" />
                      <circle cx={px(nokta[a.ad]).x} cy={px(nokta[a.ad]).y} r="16" fill="transparent" />
                      <text x={px(nokta[a.ad]).x + 10} y={px(nokta[a.ad]).y - 8} fontSize="11" fontWeight="700" fill={a.renk}>
                        {a.ad === 'o' ? '0' : a.ad.toUpperCase()}
                      </text>
                    </g>
                  ) : null,
                )}
              </svg>
            )}
            {/* Büyüteç */}
            {imlec && (
              <div
                className="pointer-events-none absolute h-28 w-28 overflow-hidden rounded-full border-2 border-sky-400 shadow-lg"
                style={{
                  left: `calc(${imlec.x * 100}% - 56px)`,
                  top: `calc(${imlec.y * 100}% - 140px)`,
                  backgroundImage: `url(${url})`,
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: `${W * 4}px ${H * 4}px`,
                  backgroundPosition: `${-imlec.x * W * 4 + 56}px ${-imlec.y * H * 4 + 56}px`,
                }}
              >
                <div className="absolute left-1/2 top-0 h-full w-px bg-sky-400/70" />
                <div className="absolute left-0 top-1/2 h-px w-full bg-sky-400/70" />
              </div>
            )}
          </div>
        </div>

        <aside className="shrink-0 border-t border-white/10 p-4 text-neutral-100 lg:w-72 lg:border-l lg:border-t-0">
          {ADIMLAR.map((a, i) => (
            <div
              key={a.ad}
              className={`mb-2 rounded-lg border p-2.5 ${
                i === adim ? 'border-sky-500 bg-sky-500/10' : 'border-white/10'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm" style={{ background: a.renk }} />
                <b className="flex-1 text-[13px]">{a.etiket}</b>
                {nokta[a.ad] && (
                  <button type="button" onClick={() => { setNokta((o) => ({ ...o, [a.ad]: null })); setAdim(i) }} className="text-[12px] text-sky-400">yenile</button>
                )}
              </div>
              {i === adim && <p className="m-0 mt-1 text-[12px] text-neutral-400">{a.yardim}</p>}
              {a.ad !== 'o' && (
                <label className="mt-1.5 flex items-center gap-2">
                  <span className="flex-1 text-[12px] text-neutral-400">Gerçek uzunluk</span>
                  <input
                    value={uzunluk[`${a.ad}M`]}
                    onChange={(e) => setUzunluk((o) => ({ ...o, [`${a.ad}M`]: e.target.value }))}
                    inputMode="decimal"
                    className="w-16 rounded border border-white/20 bg-transparent px-1.5 py-1 text-right text-[13px]"
                  />
                  <span className="text-[12px] text-neutral-500">m</span>
                </label>
              )}
            </div>
          ))}
          {hata && <p className="m-0 mb-2 text-[12.5px] font-semibold text-red-400">{hata}</p>}
          <button
            type="button"
            onClick={tamam}
            disabled={!hepsi}
            className="w-full rounded-full bg-sky-600 px-5 py-3 text-[15px] font-semibold disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-neutral-500"
          >
            Eksenleri kullan
          </button>
        </aside>
      </div>
    </div>
  )
}
