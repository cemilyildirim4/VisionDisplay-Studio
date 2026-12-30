/**
 * TASARIMI FOTOĞRAFIN ÜSTÜNE GETİR — 3B YERLEŞİM.
 *
 * "Kendi fotoğrafım" sahnesinde ekranın yeri dört köşe tıklanarak
 * işaretleniyordu: tek ekran, tek düzlem, perspektif elle kuruluyor. Bu
 * katman bunun yerine GRUBUN TAMAMINI gerçek açılarıyla fotoğrafın üstüne
 * koyuyor — köşeli ve yuvarlak birleşimler, her ekranın kendi içeriği ve
 * ekranlar arası görsel paylaşımı dahil.
 *
 * ÖLÇÜ KİLİTLİ. Büyüklük fotoğrafta işaretlenen REFERANS ölçüden geliyor
 * (px/cm → px/m). Yakınlaştırma düğmesi bilerek yok: tasarım fotoğrafta
 * her zaman gerçek boyutunda duruyor, kullanıcı yalnızca yerini ve bakış
 * açısını değiştiriyor.
 *
 * SÜRÜKLEME İKİ İŞ YAPIYOR:
 *   tasarımın ÜSTÜNDEN  → taşıma (fotoğrafta nereye konacağı),
 *   dışındaki boşluktan → döndürme (sağa-sola yaw, aşağı-yukarı pitch).
 * Döndürme yalnızca bakış açısını değiştiriyor; ekranların kendi açıları
 * ve ölçüleri sabit.
 *
 * Perspektif tarayıcının kendi 3B dönüşümünden (preserve-3d): uzaklaşan
 * kenarlar kendiliğinden küçülüyor, derinlik sırası doğru çıkıyor.
 */
import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { koseDonusumu } from './homografi.js'
import { Screen } from './WallPreview.jsx'
import Kup2D from './Kup2D.jsx'
import { birlesimDilimleri } from './birlesimOlcu.js'
import { useLang } from './useLang.js'

/* Kasa: ışık alan yan yüzde açık, gölgede kalan arka yüzde koyu
   (aynı değerler Birlesim2D'de de var — iki çizim aynı kabini anlatıyor). */
const KASA_YAN = '#39414c'
const KASA_ARKA = '#15181d'

/* Dönen dilimler kıl payı bindiriliyor: aralarında boşluk görünmesin. */
const BINDIRME = 0.6
/* Bakış açısının sınırı: tasarım hep tasarım gibi okunsun. */
const EGIM_EN_AZ = -35
const EGIM_EN_COK = 55

export default function FotoYerlesim3D({
  ekranlar = [],
  pxPerM = 200,
  model = null,
  resolution = null,
  curveAmount = 60,
  sade = false,
  tuvalW = 0,
  tuvalH = 0,
  /* { ux, uy, yaw, egim, donme } — ux/uy tuvalin 0..1'i, açılar derece. */
  durum,
  onDegis,
  kilitli = false,
  /* Tasarımı saran kesikli çerçeve (hızlı yerleştirmede gizli, bkz. FOTO_HIZLI_YERLESIM). */
  cerceveCizgisi = true,
  /* Birleşim tipi: küp kapalı bir kutu, zincir kuralıyla dizilemiyor. */
  grupTipi = null,
  /* Köşe tutamakları görünsün mü (perspektif ince ayarı). */
  koseTutamagi = true,
}) {
  const { t } = useLang()
  const surukle = useRef(null)
  const tasarimRef = useRef(null)
  const kokRef = useRef(null)
  const bukRef = useRef(null)
  /*
   * ═══════════════════════════════════════════════════════════════════
   * KÖŞE TUTAMAKLARI — İNCE PERSPEKTİF AYARI.
   *
   * Kaydırıcılar (sağa/sola, yukarı/aşağı, eğ) tasarımı 3B çeviriyor ama
   * fotoğraftaki duvara birebir oturtmak için kaba kalıyor. Tasarımın
   * görünen çerçevesinin dört köşesi sürüklenebiliyor; bütün tasarım
   * (bütün ekranlar, L açıları dahil) birlikte bükülüyor.
   *
   * Köşe kayması çerçevenin eni/boyu cinsinden saklanıyor (durum.kose):
   * tasarım taşınınca ya da tuval büyüyünce kayma onunla birlikte gidiyor.
   * Çerçeve bükülmemiş hâlden ölçülüyor (bkz. useLayoutEffect).
   * ═══════════════════════════════════════════════════════════════════
   */
  const [cerceve, setCerceve] = useState(null)
  useLayoutEffect(() => {
    const kok = kokRef.current
    const buk = bukRef.current
    const ic = tasarimRef.current
    if (!kok || !buk || !ic) return
    /* Bükmeyi bir anlığına kaldırıp düz çerçeveyi ölç; aynı karede geri konuyor. */
    const eski = buk.style.transform
    buk.style.transform = 'none'
    const a = kok.getBoundingClientRect()
    const b = ic.getBoundingClientRect()
    buk.style.transform = eski
    const yeni = { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height }
    if (!(yeni.w > 1) || !(yeni.h > 1)) return
    setCerceve((c) =>
      c && Math.abs(c.x - yeni.x) < 0.5 && Math.abs(c.y - yeni.y) < 0.5 && Math.abs(c.w - yeni.w) < 0.5 && Math.abs(c.h - yeni.h) < 0.5
        ? c
        : yeni,
    )
  })

  const d = {
    ux: 0.5,
    uy: 0.5,
    yaw: 0,
    egim: 0,
    /*
     * DÜZLEM İÇİ DÖNME — referansın eğimi.
     *
     * yaw ve egim bakış açısını değiştiriyor; bu ise tasarımı fotoğrafın
     * düzleminde çeviriyor. Değeri referans çizgisinin görseldeki
     * eğiminden geliyor (bkz. App.jsx refEgimDerece): eğik çekilmiş bir
     * fotoğrafta tasarım duvarla aynı eğimde duruyor, kullanıcı elle
     * düzeltmek zorunda kalmıyor.
     */
    donme: 0,
    /* Köşe kaymaları: [solÜst, sağÜst, sağAlt, solAlt], çerçeve eni/boyu cinsinden. */
    kose: null,
    ...(durum || null),
  }
  const kose = Array.isArray(d.kose) && d.kose.length === 4 ? d.kose : [0, 1, 2, 3].map(() => ({ x: 0, y: 0 }))
  /* Çerçevenin köşeleri (kayma eklenmiş), kök katmanın pikselinde. */
  const koseNoktalari = cerceve
    ? [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ].map(([u, v], i) => ({ x: cerceve.x + (u + kose[i].x) * cerceve.w, y: cerceve.y + (v + kose[i].y) * cerceve.h }))
    : null
  const bukuluMu = kose.some((k) => Math.abs(k.x) > 1e-4 || Math.abs(k.y) > 1e-4)
  const bukme = (() => {
    if (!cerceve || !bukuluMu) return undefined
    const m = koseDonusumu(
      cerceve.w,
      cerceve.h,
      koseNoktalari.map((k) => ({ x: k.x - cerceve.x, y: k.y - cerceve.y })),
    )
    return m ? `translate(${cerceve.x}px, ${cerceve.y}px) ${m} translate(${-cerceve.x}px, ${-cerceve.y}px)` : undefined
  })()

  /*
   * KÜP KAPALI BİR KUTU — ZİNCİR DEĞİL.
   *
   * Dört yan yüz üstten bakışta yan yana dizilen bir zincir değil,
   * kutunun dört kenarı; beşinci ekran da üst kapak. Kutuyu zaten Kup2D
   * kuruyor (yüzler, kapak, görselin açılımı, alt kapak); burada aynı
   * çizim fotoğrafın üstünde, referanstan gelen ölçekle duruyor ve
   * döndürmesi bu katmanın sürüklemesinden geliyor.
   *
   * ÖLÇÜ KİLİTLİ: Kup2D'ye sığdırma sınırı verilmiyor (enCokW/enCokH 0),
   * yani çizim küçültülmüyor — fotoğrafta gerçek ölçüsünde duruyor.
   */
  const kutuKipi = grupTipi === 'kutu' && ekranlar.length >= 4

  const parcalar = ekranlar
    .map((e) => ({
      e,
      /* Şeridin kısalttığı en değil GERÇEK en (bkz. Birlesim2D). */
      w: (e.gercekWm ?? e.wm ?? 0) * pxPerM,
      h: (e.hm || 0) * pxPerM,
      t: Number.isFinite(e.yon) ? e.yon : 0,
    }))
    .filter((p) => p.w > 0 && p.h > 0)
  if (!parcalar.length || !(tuvalW > 0) || !(tuvalH > 0)) return null
  const kutuBoyPx = kutuKipi ? Math.max(...parcalar.slice(0, 4).map((p) => p.h)) : 0

  /*
   * GÖRSEL PAYLAŞIMI — "Tek görsel" açıkken.
   *
   * Yüzey kümedeki ekranların gerçek enlerinin toplamı; her ekran kendi
   * payına düşen dilimi gösteriyor. Kural 2D tuvaldekiyle aynı, yoksa
   * aynı tasarım iki yerde farklı bölünürdü.
   */
  const kume = parcalar[0].e.paylasim
  const paylasiyor =
    parcalar.length > 1 && !!kume && parcalar.every((p) => p.e.paylasim === kume)
  const toplamW = parcalar.reduce((t, p) => t + p.w, 0)
  const enBuyukH = Math.max(...parcalar.map((p) => p.h))
  let oncekiW = 0
  for (const p of parcalar) {
    p.ic = paylasiyor
      ? { spanW: toplamW, spanH: enBuyukH, offsetX: oncekiW, offsetY: enBuyukH - p.h }
      : null
    oncekiW += p.w
  }

  /*
   * ÜSTTEN BAKIŞ, DİLİM DİLİM — yuvarlak birleşim tek yay (bkz.
   * birlesimOlcu → birlesimDilimleri). Köşeli birleşim zinciri bölüyor.
   */
  const dilimler = birlesimDilimleri(
    parcalar.map((p) => ({ w: p.w, t: p.t, yuvarlak: !!p.e.yuvarlakSag })),
  ).map((x) => ({ ...x, p: parcalar[x.i], dilim: x.yay }))
  if (!dilimler.length) return null

  /*
   * ═══════════════════════════════════════════════════════════════════
   * YAN YÜZ YALNIZCA YÜZEYİN BİTTİĞİ YERDE.
   *
   * Her dilim kendi iki yan yüzünü çiziyordu. Düz bir ekranda bu yüzler
   * komşu dilimin içinde kalıp görünmüyor; YUVARLAK birleşimde ise
   * dilimler birbirine göre birkaç derece dönük olduğu için aralarından
   * sıyrılıp görüntünün ÜSTÜNE gri dikey çizgiler olarak çıkıyorlardı.
   * Kullanıcının gördüğü hata buydu: kavisli tasarımın her yerinde çizgi.
   *
   * Kabin tek bir kutu: yan yüzü yalnızca yüzeyin BİTTİĞİ yerde var —
   * dizinin iki ucunda ve köşeli bir eklemin iki yanında. Yuvarlak
   * eklemde iki ekran tek yüzey olduğu için orada da yan yüz yok.
   * ═══════════════════════════════════════════════════════════════════
   */
  const ayniYuzey = (k) => {
    const a = dilimler[k]
    const b = dilimler[k + 1]
    if (!a || !b) return false
    if (a.p === b.p) return true
    return !!a.p.e.yuvarlakSag
  }

  let zx = 0
  let zz = 0
  for (const s of dilimler) {
    const ax = zx
    const az = zz
    zx += Math.cos(s.t) * s.w
    zz += Math.sin(s.t) * s.w
    s.mx = (ax + zx) / 2
    s.mz = (az + zz) / 2
  }
  const toplamDilimW = dilimler.reduce((t, s) => t + s.w, 0) || 1
  const ortX = dilimler.reduce((t, s) => t + s.mx * s.w, 0) / toplamDilimW
  const ortZ = dilimler.reduce((t, s) => t + s.mz * s.w, 0) / toplamDilimW
  const boyPx = enBuyukH

  /* Kabinin gerçek derinliği, çizim pikseline çevrilmiş. */
  const derinlikPx = model?.depthMm > 0 ? (model.depthMm / 1000) * pxPerM : 0

  /*
   * BAKIŞ UZAKLIĞI TASARIMIN BOYUNDAN (bkz. Kup2D → bakisUzakligi).
   * Sabit bir uzaklık küçük tasarımda doğal, büyüğünde aşırı kaçıyor.
   */
  /*
   * GERÇEK KAMERA PERSPEKTİFİ.
   * Bakış uzaklığı tasarımın 4 katıydı: perspektif neredeyse düz (ortografik)
   * kalıyor, döndürünce üst/alt kenarlar yatay duruyordu. Uzaklık artık
   * tasarımın büyük kenarının ~1,3 katı (fotoğraf makinesinin ~50° açısı):
   * uzak kenar kısalıyor, kenarlar kaybolma noktasına doğru yaklaşıyor.
   */
  const uzak = Math.max(260, Math.max(toplamW, kutuKipi ? kutuBoyPx : boyPx) * 1.3)

  const yaz = (yeni) => onDegis?.({ ...d, ...yeni })

  const bas = (e) => {
    if (kilitli) return
    const koseNo = e.target?.dataset?.kose
    if (koseNo != null && cerceve) {
      e.preventDefault()
      e.stopPropagation()
      e.currentTarget.setPointerCapture?.(e.pointerId)
      surukle.current = { kip: 'kose', i: Number(koseNo), x: e.clientX, y: e.clientY, bas: d, kose, cerceve }
      return
    }
    const uzerinde = !!tasarimRef.current && tasarimRef.current.contains(e.target)
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    surukle.current = { kip: uzerinde ? 'tasi' : 'dondur', x: e.clientX, y: e.clientY, bas: d }
  }
  const hareket = (e) => {
    const s = surukle.current
    if (!s) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (s.kip === 'kose') {
      const yeni = s.kose.map((k, i) =>
        i === s.i ? { x: k.x + dx / s.cerceve.w, y: k.y + dy / s.cerceve.h } : k,
      )
      yaz({ kose: yeni })
      return
    }
    if (s.kip === 'tasi') {
      yaz({
        ux: Math.min(1.2, Math.max(-0.2, s.bas.ux + dx / tuvalW)),
        uy: Math.min(1.2, Math.max(-0.2, s.bas.uy + dy / tuvalH)),
      })
      return
    }
    yaz({
      yaw: s.bas.yaw + dx * 0.4,
      egim: Math.min(EGIM_EN_COK, Math.max(EGIM_EN_AZ, s.bas.egim + dy * 0.3)),
    })
  }
  const birak = (e) => {
    surukle.current = null
    e.currentTarget.releasePointerCapture?.(e.pointerId)
  }

  return (
    <div
      ref={kokRef}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 13,
        touchAction: 'none',
        pointerEvents: kilitli ? 'none' : 'auto',
        cursor: kilitli ? 'default' : 'move',
      }}
      onPointerDown={bas}
      onPointerMove={hareket}
      onPointerUp={birak}
      onPointerCancel={birak}
    >
      {/* Bükme katmanı: köşe tutamaklarının perspektifi bütün tasarıma uygulanıyor. */}
      <div
        ref={bukRef}
        style={{ position: 'absolute', inset: 0, transformOrigin: '0 0', transform: bukme, pointerEvents: 'none' }}
      >
      <div
        style={{
          position: 'absolute',
          pointerEvents: 'auto',
          left: d.ux * tuvalW,
          top: d.uy * tuvalH,
          width: 0,
          height: 0,
          /*
           * Dönme en dışta: içerideki dönüşümler (yaw/egim, dilimlerin
           * kendi açıları) olduğu gibi kalsın, tasarımın tamamı birlikte
           * eğilsin. Kutu sıfır boyutlu, dönme noktası da tutamağın
           * kendisi.
           */
          transform: d.donme ? `rotate(${d.donme}deg)` : undefined,
          /* Küpte perspektifi Kup2D kendi uzaklığıyla kuruyor. */
          perspective: kutuKipi ? undefined : uzak,
        }}
      >
        {kutuKipi ? (
          /*
           * Kutu, tutamağın üstünde ORTALI duruyor: taşıma noktası
           * kutunun merkezi, tıpkı zincirde olduğu gibi.
           */
          <div
            ref={tasarimRef}
            style={{ position: 'absolute', left: 0, top: 0, transform: 'translate(-50%, -50%)' }}
          >
            <Kup2D
              ekranlar={ekranlar}
              pxPerM={pxPerM}
              model={model}
              resolution={resolution}
              sade={sade}
              /* Başlangıçta çaprazdan: iki yan yüz eşit görünüyor. */
              disAci={-45 + d.yaw}
              disEgim={d.egim}
            />
          </div>
        ) : (
        <div
          ref={tasarimRef}
          style={{
            position: 'absolute',
            left: 0,
            /* Tasarımın dikey ortası tutamağın hizasında. */
            top: -boyPx / 2,
            width: 0,
            height: boyPx,
            transformStyle: 'preserve-3d',
            transform: `rotateX(${-d.egim}deg) rotateY(${d.yaw}deg)`,
          }}
        >
          {dilimler.map((s, i) => {
            const p = s.p
            /* Yay dilimi komşusunun altına kıl payı giriyor (bkz. BINDIRME). */
            const pay = s.dilim ? BINDIRME : 0
            const kutuW = s.w + pay * 2
            /* Dilimin yerleşimi: kabin gövdesi de aynı yerden kuruluyor. */
            const yerlesim = `translate3d(${s.mx - ortX}px, 0, ${-(s.mz - ortZ)}px) rotateY(${
              (s.t * 180) / Math.PI
            }deg)`
            /*
             * KABİNİN KALINLIĞI.
             *
             * Tasarım burada da kendi açısıyla duran düzlemlerden kuruluyordu:
             * fotoğrafın üstünde çevrilince katlanmış bir kâğıt gibi duruyor,
             * kabinin gövdesi görünmüyordu. Gövde modelin kendi depthMm
             * alanından (aynı veri: bkz. Birlesim2D, KalinlikKatmani,
             * Scene3D); kalınlığı girilmemiş modelde hiç çizilmiyor.
             */
            const govdeVar = derinlikPx >= 1
            /* Yan yüz yalnızca yüzeyin bittiği kenarda (bkz. ayniYuzey). */
            const solKenar = i === 0
            const sagKenar = i === dilimler.length - 1
            const yanYuz = (yon) => ({
              position: 'absolute',
              left: 0,
              top: boyPx - p.h,
              width: derinlikPx,
              height: p.h,
              marginLeft: -derinlikPx / 2,
              background: KASA_YAN,
              transform: `${yerlesim} translateX(${(yon * kutuW) / 2}px) translateZ(${
                -derinlikPx / 2
              }px) rotateY(90deg)`,
            })
            return (
              <Fragment key={(p.e.id ?? 'e') + '-' + i}>
              {govdeVar && (
                <>
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: boyPx - p.h,
                      width: kutuW,
                      height: p.h,
                      marginLeft: -kutuW / 2,
                      background: KASA_ARKA,
                      transform: `${yerlesim} translateZ(${-derinlikPx}px)`,
                    }}
                  />
                  {solKenar && <div style={yanYuz(-1)} />}
                  {sagKenar && <div style={yanYuz(1)} />}
                </>
              )}
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: boyPx - p.h,
                  width: kutuW,
                  height: p.h,
                  marginLeft: -kutuW / 2,
                  overflow: s.dilim ? 'hidden' : undefined,
                  transform: yerlesim,
                }}
              >
                {/* Ekran TAM eninde çiziliyor; dilim kendi penceresini gösteriyor. */}
                <div
                  style={{
                    position: 'absolute',
                    left: -(s.u0 - pay),
                    top: 0,
                    width: p.w,
                    height: p.h,
                  }}
                >
                  <Screen
                    wPx={p.w}
                    hPx={p.h}
                    cols={p.e.cols}
                    rows={p.e.rows}
                    type={p.e.type}
                    resolution={resolution}
                    model={model}
                    content={p.e.content || 'led'}
                    contentUrl={p.e.contentUrl || null}
                    sade={sade}
                    curveAmount={curveAmount}
                    leftCols={p.e.leftCols}
                    rightCols={p.e.rightCols}
                    lYon={p.e.lYon}
                    {...(p.ic || null)}
                  />
                </div>
              </div>
              </Fragment>
            )
          })}
        </div>
        )}
      </div>
      </div>
      {/* Çerçeve çizgisi ve dört köşe tutamağı. */}
      {koseTutamagi && !kilitli && koseNoktalari && (
        <>
          {cerceveCizgisi && <svg
            width={tuvalW}
            height={tuvalH}
            style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', overflow: 'visible' }}
          >
            <polygon
              points={koseNoktalari.map((k) => k.x + ',' + k.y).join(' ')}
              fill="none"
              stroke="#2563eb"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
          </svg>}
          {koseNoktalari.map((k, i) => (
            <div
              key={i}
              data-kose={i}
              title={t('foto.koseSurukle')}
              style={{
                position: 'absolute',
                left: k.x - 9,
                top: k.y - 9,
                width: 18,
                height: 18,
                borderRadius: 9,
                background: '#fff',
                border: '3px solid #2563eb',
                boxShadow: '0 1px 4px rgba(0,0,0,.35)',
                cursor: 'crosshair',
                zIndex: 2,
              }}
            />
          ))}
        </>
      )}
    </div>
  )
}
