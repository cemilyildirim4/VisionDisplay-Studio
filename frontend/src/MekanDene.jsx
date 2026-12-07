import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { elleEksenCozum, kanatKoseleri, tasarimKoseleri, tasarimMerkezi, duvarDortgeni } from './mekanEksen.js'
import { exif35mmOdak } from './exifOdak.js'
import { OTO_EKSEN_V1 } from './featureFlags.js'

const MekanDeneOto = lazy(() => import('./MekanDeneOto.jsx'))

/**
 * ═══════════════════════════════════════════════════════════════════════
 * "KENDİ MEKÂNINDA DENE" — OKLARI KULLANICI YERLEŞTİRİYOR.
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Fotoğraf yüklenince tasarım olduğu gibi görünüyor ve ortasında üç ok
 * çıkıyor. Kullanıcı beyaz noktayı duvarın köşesine, kırmızıyı duvar
 * dibine, yeşili köşedeki dikey kenara, maviyi yan duvarın dibine
 * sürüklüyor. Duvarın eğimi bu üç yönden hesaplanıyor; tasarım gerçek
 * perspektifle oraya oturuyor ve her sürüklemede anında güncelleniyor.
 *
 * NEDEN ÇİZGİ ARAMA KALKTI: program fotoğraftaki düz çizgileri kendi
 * buluyordu. Sitenin kendi fotoğraflarında çalışıyordu ama gerçek
 * mekânlarda sık sık yanlış duvarı seçiyor, bazen de hiç ölçü
 * çıkaramayıp kullanıcıyı boş bir hata ekranında bırakıyordu. Dört
 * noktayı işaretlemek birkaç saniye sürüyor ve HER fotoğrafta aynı
 * sonucu veriyor. Eski yol silinmedi: OTO_EKSEN_V1 açılınca geri geliyor
 * (bkz. MekanDeneOto.jsx, git etiketi "foto-yerlesim-v1").
 *
 * YAPIŞTIRMA YOK: ok ucu nereye bırakılırsa orada kalıyor. En yakın
 * kenara çekmek, kullanıcının bilerek koyduğu noktayı oynatıyor ve
 * düzeltmesi imkânsız hâle geliyor.
 */

const EKSEN = {
  x: { renk: '#e5484d', ad: 'X', etiket: 'Duvar dibi (sağa)' },
  y: { renk: '#30a46c', ad: 'Y', etiket: 'Köşedeki dikey kenar' },
  z: { renk: '#3b82f6', ad: 'Z', etiket: 'Yan duvar dibi (derinlik)' },
}
const TUTAMAKLAR = ['o', 'x', 'y', 'z']

/* Fotoğraf yeni geldiğinde okların durduğu yer — kadrajın ortası. */
const BASLANGIC = {
  o: { x: 0.46, y: 0.70 },
  x: { x: 0.72, y: 0.75 },
  y: { x: 0.46, y: 0.40 },
  z: { x: 0.21, y: 0.78 },
}

const yaz = (v, basamak = 2) =>
  Number.isFinite(v) ? String(Number(v.toFixed(basamak))).replace('.', ',') : ''
const oku = (s) => Number(String(s).replace(',', '.'))
const sinirli = (v, a, b) => Math.min(b, Math.max(a, v))

/** 0–1 oranlı dört noktayı SVG yoluna çevirir. */
const yol = (k, W, H) =>
  k && k.length === 4
    ? `M ${k[0].x * W} ${k[0].y * H} L ${k[1].x * W} ${k[1].y * H} L ${k[2].x * W} ${k[2].y * H} L ${k[3].x * W} ${k[3].y * H} Z`
    : ''

export default function MekanDene(props) {
  if (OTO_EKSEN_V1) {
    return (
      <Suspense fallback={null}>
        <MekanDeneOto {...props} />
      </Suspense>
    )
  }
  return <MekanDeneElle {...props} />
}

function MekanDeneElle({ enM, boyM, icerikUrl, kanatlar, onKapat, onUygula }) {
  const [dosya, setDosya] = useState(null)
  const [url, setUrl] = useState(null)
  const [odakPx, setOdakPx] = useState(0)
  const [nokta, setNokta] = useState(BASLANGIC)
  const [secili, setSecili] = useState('o')
  const [olcuEkseni, setOlcuEkseni] = useState('x')
  const [olcuM, setOlcuM] = useState('')
  const [kameraY, setKameraY] = useState('1,60')
  const [kameraDuzenle, setKameraDuzenle] = useState(false)
  const [yer, setYer] = useState({ x: 0, y: 1.5, z: 0 })
  const [donus, setDonus] = useState(0)
  const [kutuBoyut, setKutuBoyut] = useState({ w: 0, h: 0 })
  const [imlec, setImlec] = useState(null)

  const dosyaRef = useRef(null)
  const kapsayiciRef = useRef(null)
  const kutuRef = useRef(null)
  const imgRef = useRef(null)
  const surukleRef = useRef(null)
  /* Çözüm bir an tutmazsa ekran boşalmasın: son geçerli takım saklanıyor. */
  const sonCozRef = useRef(null)

  const W = kutuBoyut.w
  const H = kutuBoyut.h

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

  const dosyaSecildi = async (e) => {
    const d = e.target.files?.[0]
    if (!d) return
    if (url) URL.revokeObjectURL(url)
    const a = URL.createObjectURL(d)
    setDosya(d)
    setUrl(a)
    setNokta(BASLANGIC)
    setSecili('o')
    setOlcuM('')
    setDonus(0)
    sonCozRef.current = null
    /*
     * EXIF ODAĞI. Telefon kareye odak uzaklığını yazıyor; okunabiliyorsa
     * kameranın görüş açısı tahmin edilmiyor. Odak yanlış olduğunda
     * duvar düzlemi yine doğru çıkıyor, bozulan DERİNLİK oluyor
     * (ölçüldü: odak %28 şişince Z ekseni %50 şaşıyor, Y %2).
     */
    let px = 0
    try {
      const f35 = exif35mmOdak(await d.slice(0, 256 * 1024).arrayBuffer())
      if (f35 > 0) {
        const im = await new Promise((c, r) => {
          const gi = new Image()
          gi.onload = () => c(gi)
          gi.onerror = r
          gi.src = a
        })
        px = (f35 / 36) * im.naturalWidth
      }
    } catch { /* EXIF yoksa olağan: tipik telefon varsayılıyor */ }
    setOdakPx(px)
  }

  /* ───────────────── çözüm: dört noktadan eksen takımı ───────────────── */

  /* Çözüm fotoğrafın KENDİ pikseliyle çalışıyor; ekrandaki boy değişince bozulmasın. */
  const [goruntu, setGoruntu] = useState({ w: 1600, h: 1200 })

  const coz = useMemo(() => {
    if (!url) return null
    const s = elleEksenCozum({
      ...nokta,
      goruntu,
      odakPx,
      olcekEkseni: olcuEkseni,
      olcekM: oku(olcuM) > 0 ? oku(olcuM) : 0,
      kameraYuksekligiM: oku(kameraY) || 1.6,
    })
    if (s?.ok) {
      sonCozRef.current = s
      return s
    }
    return sonCozRef.current ? { ...sonCozRef.current, bayat: true } : null
  }, [url, nokta, goruntu, odakPx, olcuEkseni, olcuM, kameraY])

  /* Kanat listesi yoksa tasarım tek düz parça. */
  const kanatListesi = useMemo(
    () =>
      Array.isArray(kanatlar) && kanatlar.length > 0
        ? kanatlar
        : [{ enM, boyM, aciDer: 0, icerikUrl }],
    [kanatlar, enM, boyM, icerikUrl],
  )

  const parcalar = useMemo(
    () => (coz ? kanatKoseleri(coz, { ...yer, donusDer: donus, kanatlar: kanatListesi }) : null),
    [coz, yer, donus, kanatListesi],
  )
  const merkez = useMemo(() => (coz ? tasarimMerkezi(coz, yer) : null), [coz, yer])

  /*
   * İÇERİĞİN TAMAMININ ÇERÇEVESİ.
   *
   * Kanadın kendi görseli yoksa içerik BÜTÜN tasarıma ait: her kanat
   * aynı resmi baştan çizerse içerik kanat sayısı kadar tekrarlanıyor.
   * Resim tasarımın tamamının çerçevesine koyulup kanada kırpılıyor;
   * böylece her kanat kendi payına düşen parçayı gösteriyor.
   */
  const tumCerceve = useMemo(() => {
    if (!parcalar?.length) return null
    const hepsi = parcalar.flatMap((p) => p.kose)
    const xs = hepsi.map((k) => k.x)
    const ys = hepsi.map((k) => k.y)
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
  }, [parcalar])

  /*
   * TASARIMIN İLK YERİ — köşenin biraz sağında, göz hizasında.
   *
   * Başlangıç noktası duvarın köşesi olduğu için tasarımı oraya koymak
   * onu zemine ve köşeye yapıştırıyor; kullanıcı ne tasarımı ne de
   * okları ayırt edebiliyor.
   */
  const ilkYerRef = useRef(false)
  useEffect(() => {
    if (!url) { ilkYerRef.current = false; return }
    if (ilkYerRef.current || !coz?.ok) return
    ilkYerRef.current = true
    setYer({ x: enM / 2 + 0.2, y: Math.max(1.2, boyM / 2 + 0.9), z: 0 })
  }, [url, coz, enM, boyM])

  /* ───────────────── sürükleme ───────────────── */

  const oranla = (e) => {
    const r = kutuRef.current?.getBoundingClientRect()
    if (!r) return { x: 0, y: 0 }
    return {
      x: sinirli((e.clientX - r.left) / r.width, 0, 1),
      y: sinirli((e.clientY - r.top) / r.height, 0, 1),
    }
  }

  const tutamakTut = (ad) => (e) => {
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    /* Klavye okları kapsayıcının tuş dinleyicisine bağlı; odak oraya alınıyor. */
    kapsayiciRef.current?.focus({ preventScroll: true })
    setSecili(ad)
    surukleRef.current = { tip: 'tutamak', ad }
    setImlec(oranla(e))
  }

  /*
   * TASARIMI SÜRÜKLEME — pikseli metreye çeviren 2×2.
   *
   * Fare pikselle kayıyor, tasarımın konumu metre. Merkezin görüntüdeki
   * yerinin x ve y'ye göre türevi alınıp (5 cm'lik iki küçük adım)
   * matris ters çevriliyor; böylece uzaktaki duvarda da yakındakinde de
   * tasarım parmağın altında kalıyor.
   */
  const tasarimTut = (e) => {
    if (!coz?.ok || !merkez || !(W > 0)) return
    const adim = 0.05
    const mx = tasarimMerkezi(coz, { ...yer, x: yer.x + adim })
    const my = tasarimMerkezi(coz, { ...yer, y: yer.y + adim })
    if (!mx || !my) return
    const a = ((mx.x - merkez.x) * W) / adim
    const b = ((my.x - merkez.x) * W) / adim
    const c = ((mx.y - merkez.y) * H) / adim
    const d = ((my.y - merkez.y) * H) / adim
    const det = a * d - b * c
    if (!(Math.abs(det) > 1e-6)) return
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    surukleRef.current = {
      tip: 'tasarim',
      bx: e.clientX,
      by: e.clientY,
      bas: { ...yer },
      ters: [d / det, -b / det, -c / det, a / det],
    }
  }

  const sureklen = (e) => {
    const s = surukleRef.current
    if (!s) return
    if (s.tip === 'tutamak') {
      const p = oranla(e)
      setImlec(p)
      setNokta((o) => ({ ...o, [s.ad]: p }))
      return
    }
    const dx = e.clientX - s.bx
    const dy = e.clientY - s.by
    setYer({
      ...s.bas,
      x: Number((s.bas.x + s.ters[0] * dx + s.ters[1] * dy).toFixed(3)),
      y: Math.max(0, Number((s.bas.y + s.ters[2] * dx + s.ters[3] * dy).toFixed(3))),
    })
  }
  const birak = () => { surukleRef.current = null; setImlec(null) }

  /* Seçili ok ucu klavye oklarıyla bir piksel oynuyor. */
  const tusBas = (e) => {
    if (!secili || !(W > 0)) return
    const adim = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!adim) return
    e.preventDefault()
    setNokta((o) => ({
      ...o,
      [secili]: {
        x: sinirli(o[secili].x + adim[0] / W, 0, 1),
        y: sinirli(o[secili].y + adim[1] / H, 0, 1),
      },
    }))
  }

  /* ───────────────── sonucu ana ekrana ver ───────────────── */

  const uygula = () => {
    if (!coz?.ok || !dosya) return
    const duz = tasarimKoseleri(coz, { ...yer, enM, boyM, donusDer: donus })
    if (!duz) return
    /*
     * Duvar dikdörtgeni ana ekrandaki ölçeğin dayanağı. Çok geniş
     * tutulursa köşeleri kameranın arkasına düşüp hiç çizilemiyor;
     * sığana kadar daraltılıyor.
     */
    let duvar = null
    let enD = coz.duvar.enM
    let boyD = coz.duvar.boyM
    for (let i = 0; i < 8 && !duvar; i++) {
      const d = duvarDortgeni({ ...coz, duvar: { ...coz.duvar, enM: enD, boyM: boyD } })
      if (d) { duvar = d; break }
      enD *= 0.7
      boyD *= 0.85
    }
    if (!duvar) return
    onUygula?.({
      dosya,
      url,
      duvarKose: duvar,
      duvarEnM: enD,
      duvarBoyM: boyD,
      tasarimKose: duz,
      yer,
      donus,
    })
  }

  const yaklasik = !coz?.ok || coz.yaklasik
  /* Bir odanın içinde 5 cm'den kısa ya da 40 m'den uzun bir kenar yok. */
  const sacmaOlcek =
    !!coz?.ok && ['x', 'y', 'z'].some((ad) => !(coz.kenarM?.[ad] > 0.05 && coz.kenarM[ad] < 40))

  /* ───────────────── çizim ───────────────── */

  const tutamakPx = (ad) => ({ x: nokta[ad].x * W, y: nokta[ad].y * H })

  return (
    <div
      ref={kapsayiciRef}
      className="fixed inset-0 z-[120] flex flex-col bg-[#0d1117] text-neutral-100 outline-none"
      tabIndex={-1}
      onKeyDown={tusBas}
    >
      {/* Üst şerit */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-white/10 px-4 py-2.5">
        <button
          type="button"
          onClick={onKapat}
          aria-label="Kapat"
          className="rounded-lg px-2 py-1 text-[22px] leading-none text-neutral-400 hover:bg-white/10"
        >
          ×
        </button>
        <b className="text-[16px] font-semibold">Kendi mekânında dene</b>
        {url && (
          <span className="ml-auto flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[13px]">
            {yaklasik ? (
              kameraDuzenle ? (
                <>
                  <span className="text-neutral-400">kamera yüksekliği</span>
                  <input
                    value={kameraY}
                    onChange={(e) => setKameraY(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') setKameraDuzenle(false) }}
                    inputMode="decimal"
                    className="w-14 rounded border border-white/20 bg-transparent px-1 py-0.5 text-center text-[13px]"
                  />
                  <button type="button" onClick={() => setKameraDuzenle(false)} className="font-semibold text-sky-400">tamam</button>
                </>
              ) : (
                <>
                  <span className="text-neutral-400">
                    Yaklaşık ölçü — kamera yüksekliği {kameraY} m varsayıldı
                  </span>
                  <button
                    type="button"
                    onClick={() => setKameraDuzenle(true)}
                    className="font-semibold text-sky-400 underline underline-offset-2"
                  >
                    düzelt
                  </button>
                </>
              )
            ) : (
              <span>
                Ölçek: <b>{EKSEN[olcuEkseni].ad} = {olcuM} m</b>
              </span>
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
                Mekânınızın fotoğrafını yükleyin. Tasarım fotoğrafın üstünde çıkacak;
                okları duvarın köşesine ve kenarlarına siz sürükleyeceksiniz.
              </p>
              <button
                type="button"
                onClick={() => dosyaRef.current?.click()}
                className="rounded-full bg-sky-600 px-6 py-3 text-[15px] font-semibold hover:bg-sky-500"
              >
                Fotoğraf seç
              </button>
              <p className="m-0 text-[12.5px] text-neutral-500">
                Fotoğraf bilgisayarınızdan çıkmıyor; her şey tarayıcıda yapılıyor.
              </p>
            </div>
          )}

          {url && (
            <div ref={kutuRef} className="relative max-h-full max-w-full">
              <img
                ref={imgRef}
                src={url}
                alt=""
                className="block max-h-[78vh] max-w-full select-none"
                draggable="false"
                onLoad={(e) => setGoruntu({ w: e.currentTarget.naturalWidth || 1600, h: e.currentTarget.naturalHeight || 1200 })}
              />

              {W > 0 && (
                <svg
                  className="absolute inset-0 h-full w-full touch-none"
                  viewBox={`0 0 ${W} ${H}`}
                  onPointerMove={sureklen}
                  onPointerUp={birak}
                  onPointerCancel={birak}
                >
                  {/* Tasarım — kanatlar uzaktan yakına. */}
                  {parcalar?.map((p) => (
                    <g key={p.dizin} style={{ cursor: 'move' }} onPointerDown={tasarimTut}>
                      <path d={yol(p.kose, W, H)} fill="#0b0f14" fillOpacity="0.92" stroke="#e2e8f0" strokeWidth="1.2" />
                      {(p.icerikUrl || icerikUrl) && (() => {
                        const kendi = Boolean(p.icerikUrl)
                        const c = kendi
                          ? {
                            x0: Math.min(...p.kose.map((k) => k.x)),
                            x1: Math.max(...p.kose.map((k) => k.x)),
                            y0: Math.min(...p.kose.map((k) => k.y)),
                            y1: Math.max(...p.kose.map((k) => k.y)),
                          }
                          : tumCerceve
                        if (!c) return null
                        return (
                          <>
                            <defs>
                              <clipPath id={`kanatKirp${p.dizin}`}>
                                <path d={yol(p.kose, W, H)} />
                              </clipPath>
                            </defs>
                            <image
                              href={kendi ? p.icerikUrl : icerikUrl}
                              x={c.x0 * W}
                              y={c.y0 * H}
                              width={(c.x1 - c.x0) * W}
                              height={(c.y1 - c.y0) * H}
                              preserveAspectRatio="none"
                              clipPath={`url(#kanatKirp${p.dizin})`}
                              opacity="0.95"
                            />
                          </>
                        )
                      })()}
                    </g>
                  ))}

                  {/* Eksen çizgileri — ince ve sık kesikli, fotoğrafın kenarını kapatmasın. */}
                  {['x', 'y', 'z'].map((ad) => (
                    <line
                      key={ad}
                      x1={tutamakPx('o').x}
                      y1={tutamakPx('o').y}
                      x2={tutamakPx(ad).x}
                      y2={tutamakPx(ad).y}
                      stroke={EKSEN[ad].renk}
                      strokeWidth="1.25"
                      strokeDasharray="3 2"
                    />
                  ))}

                  {/* Tutamaklar */}
                  {TUTAMAKLAR.map((ad) => {
                    const p = tutamakPx(ad)
                    const renk = ad === 'o' ? '#ffffff' : EKSEN[ad].renk
                    return (
                      <g key={ad} style={{ cursor: 'grab' }} onPointerDown={tutamakTut(ad)}>
                        {secili === ad && (
                          <circle cx={p.x} cy={p.y} r="11" fill="none" stroke={renk} strokeWidth="1.5" opacity="0.65" />
                        )}
                        <circle cx={p.x} cy={p.y} r="5" fill={renk} stroke="#0b0f14" strokeWidth="1.5" />
                        {ad !== 'o' && (
                          <text x={p.x + 11} y={p.y - 9} fontSize="11" fontWeight="700" fill={renk}>
                            {EKSEN[ad].ad}
                          </text>
                        )}
                        {/* Tutma alanı: 5 pikseli parmakla yakalamak zor. */}
                        <circle cx={p.x} cy={p.y} r="18" fill="transparent" />
                      </g>
                    )
                  })}
                </svg>
              )}

              {/* Büyüteç — yalnızca sürüklerken, noktanın üstünde. */}
              {imlec && (
                <div
                  className="pointer-events-none absolute h-28 w-28 overflow-hidden rounded-full border-2 border-sky-400 shadow-lg"
                  style={{
                    left: `calc(${imlec.x * 100}% - 56px)`,
                    /* Üst kenara yakın noktada büyüteç kadrajın dışına taşıyordu:
                       orada aşağıya geçiyor. */
                    top: imlec.y < 0.22 ? `calc(${imlec.y * 100}% + 28px)` : `calc(${imlec.y * 100}% - 140px)`,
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
          )}
        </div>

        {/* Yan panel */}
        {url && (
          <aside className="shrink-0 overflow-y-auto border-t border-white/10 p-4 lg:w-80 lg:border-l lg:border-t-0">
            <h3 className="m-0 mb-1 text-[14px] font-semibold">Okları yerleştirin</h3>
            <ol className="m-0 mb-3 list-none p-0 text-[12.5px] text-neutral-400">
              <li className="mb-1 flex items-start gap-2">
                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-white" />
                Beyaz noktayı duvarın köşesine (zemin hizası).
              </li>
              {['x', 'y', 'z'].map((ad) => (
                <li key={ad} className="mb-1 flex items-start gap-2">
                  <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: EKSEN[ad].renk }} />
                  {EKSEN[ad].etiket}
                </li>
              ))}
            </ol>
            <p className="m-0 mb-4 text-[12px] text-neutral-500">
              Seçili noktayı klavye oklarıyla bir piksel oynatabilirsiniz.
            </p>

            {/* Ölçek */}
            <div className="mb-4 rounded-lg border border-white/10 p-3">
              <div className="mb-1.5 text-[13px] font-semibold">Gerçek uzunluk (isteğe bağlı)</div>
              <div className="mb-2 flex gap-1">
                {['x', 'y'].map((ad) => (
                  <button
                    key={ad}
                    type="button"
                    onClick={() => setOlcuEkseni(ad)}
                    className={`flex-1 rounded-md border px-2 py-1.5 text-[12.5px] font-semibold ${
                      olcuEkseni === ad ? 'border-sky-500 bg-sky-500/15 text-sky-300' : 'border-white/15 text-neutral-400'
                    }`}
                  >
                    {EKSEN[ad].ad} oku
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2">
                <input
                  value={olcuM}
                  onChange={(e) => setOlcuM(e.target.value)}
                  placeholder="yazılmazsa yaklaşık"
                  inputMode="decimal"
                  className="min-w-0 flex-1 rounded border border-white/20 bg-transparent px-2 py-1.5 text-right text-[14px] placeholder:text-[11.5px] placeholder:text-neutral-600"
                />
                <span className="text-[12px] text-neutral-500">m</span>
              </label>
              <p className="m-0 mt-1.5 text-[11.5px] text-neutral-500">
                O okun gösterdiği kenarın gerçek uzunluğu. Yazılırsa bütün ölçek ondan hesaplanır.
              </p>
            </div>

            {/* Konum */}
            <h3 className="m-0 mb-2 text-[14px] font-semibold">Tasarımın yeri</h3>
            {[
              { ad: 'x', etiket: 'X — köşeden sağa' },
              { ad: 'y', etiket: 'Y — zeminden yukarı' },
              { ad: 'z', etiket: 'Z — duvardan öne' },
            ].map((e) => (
              <label key={e.ad} className="mb-2.5 flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: EKSEN[e.ad].renk }} />
                <span className="flex-1 text-[13px] text-neutral-300">{e.etiket}</span>
                <input
                  value={yaz(yer[e.ad])}
                  onChange={(ev) => {
                    const v = oku(ev.target.value)
                    if (Number.isFinite(v)) setYer((o) => ({ ...o, [e.ad]: sinirli(v, -40, 40) }))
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
                  if (Number.isFinite(v)) setDonus(sinirli(v, -90, 90))
                }}
                inputMode="decimal"
                className="w-16 rounded border border-white/20 bg-transparent px-1.5 py-1.5 text-right text-[14px]"
              />
              <span className="text-[12px] text-neutral-500">°</span>
            </label>

            {/*
              OKLARIN ÖLÇTÜĞÜ UZUNLUK GÖRÜNÜYOR.

              Ölçek yazılmadığında kamera yüksekliği varsayımından
              geliyor; oklar kötü yerleştirilirse sonuç sessizce
              saçmalıyor ve tasarım fotoğrafta birkaç piksele düşüyordu
              (ölçüldü: kötü işaretlemede 1 m ≈ 1,7 piksel). Üç okun
              metresi burada yazıyor: sayı tanıdık değilse işaretleme
              yanlış demektir.
            */}
            {coz?.ok && (
              <div className="mb-3 rounded-lg border border-white/10 p-3 text-[12.5px]">
                <div className="mb-1 text-neutral-400">Okların ölçtüğü uzunluk</div>
                {['x', 'y', 'z'].map((ad) => (
                  <div key={ad} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: EKSEN[ad].renk }} />
                    <span className="flex-1 text-neutral-300">{EKSEN[ad].ad}</span>
                    <b className={sacmaOlcek ? 'text-amber-400' : 'text-neutral-200'}>
                      {yaz(coz.kenarM?.[ad], 2)} m
                    </b>
                  </div>
                ))}
                {sacmaOlcek && (
                  <p className="m-0 mt-1.5 text-[11.5px] text-amber-400">
                    Bu ölçüler gerçekçi değil. Okları duvarın gerçek kenarlarına
                    koyun ya da bir kenarın metresini yazın.
                  </p>
                )}
              </div>
            )}

            <div className="mb-4 rounded-lg bg-white/5 p-3 text-[12.5px] text-neutral-400">
              Tasarım: <b className="text-neutral-200">{yaz(enM)} × {yaz(boyM)} m</b>
              {kanatListesi.length > 1 && <> · {kanatListesi.length} kanat</>}
              <br />
              {coz?.ok && !coz.bayat
                ? yaklasik
                  ? 'Ölçü yaklaşık: bir kenarın metresini yazarsanız kesinleşir.'
                  : 'Ölçek yazdığınız uzunluktan hesaplandı.'
                : 'Oklar birbirine çok yakın — uçları biraz daha açın.'}
            </div>

            <button
              type="button"
              onClick={uygula}
              disabled={!coz?.ok}
              className="mb-2 w-full rounded-full bg-sky-600 px-5 py-3 text-[15px] font-semibold hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-neutral-500"
            >
              Bu mekânı kullan
            </button>
            <button
              type="button"
              onClick={() => dosyaRef.current?.click()}
              className="w-full rounded-full border border-white/20 px-5 py-2.5 text-[13.5px] font-semibold hover:border-white/50"
            >
              Başka fotoğraf
            </button>
          </aside>
        )}
      </div>

      <input ref={dosyaRef} type="file" accept="image/*" onChange={dosyaSecildi} className="hidden" />
    </div>
  )
}
