import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box3, Plane, PlaneGeometry, Raycaster, Vector2, Vector3 } from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Html, Line, OrbitControls } from '@react-three/drei'
import { CabinetGrid } from './Scene3D.jsx'

/**
 * ═══════════════════════════════════════════════════════════════════════
 * SANAL MEKÂN — İÇ MEKÂN GİBİ BİR ODA, GERÇEK ÖLÇÜ, KONUM X / Y / Z İLE.
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Tasarım ekranındaki "İç mekân" sahnesinin 3B hâli: arka duvar, iki yan
 * duvar, tavan ve zemin. Arka duvarın eni ve tavanın yüksekliği kullanıcının
 * girdiği duvar ölçüsü; derinlik izleme mesafesine göre kendiliğinden.
 * Oda tipi, duvar seçimi, vitrin ve tabela denendi ve kaldırıldı.
 *
 * L VE U KÖŞEYE OTURUYOR. Tek düz duvarda L ekranın kanatları öne açılıyor,
 * duvara değen yalnızca köşesi oluyordu. İç mekân sahnesinde olduğu gibi L
 * odanın köşesini sarıyor (bir kanat arka duvarda, öteki yan duvarda), U da
 * iki köşeyi.
 *
 * DUVAR ÖLÇÜSÜ TASARIM EKRANIYLA ORTAK. Sol paneldeki "Duvar" genişlik ve
 * yüksekliği ile buradaki kutular aynı sayı (bkz. App → width/height).
 *
 * KONUM MONTAJCININ ÖLÇTÜĞÜ GİBİ:
 *   X — duvarın SOL kenarından ekranın sol kenarına (m)
 *   Y — yerden ekranın ALT kenarına (m)
 *   Z — duvardan öne (m); 0 = duvara monte, büyüdükçe ayaklı / asılı
 * Merkezden ölçmek hesap için kolay ama sahada kimse öyle ölçmüyor:
 * montajcı metreyi duvarın köşesine ve yere dayıyor. Kutulardaki sayı,
 * sahadaki metrenin göstereceği sayı.
 *
 * HER TİP EKRAN ŞAK DİYE OTURUYOR. Ekran 3D görünümdekiyle aynı parçadan
 * (Scene3D → CabinetGrid) geliyor. O parça ekranı kendi merkezine göre
 * çiziyor; kavisli ya da L bir ekranın bir kısmı merkezin ARKASINDA
 * kalıyor. Çizilen ekranın kutusu ölçülüyor ve en arka noktası duvarın
 * yüzüne (Z = 0) değecek şekilde kaydırılıyor — biçimi ne olursa olsun.
 */

const GOZ_YUKSEKLIGI = 1.65
const YURUME_HIZI = 2.4 /* m/sn */
/*
 * DUVAR KOYU GRİ.
 * Açık duvarın önünde siyah ekran fazla sert duruyor ve ekranın
 * çerçevesi kayboluyordu; gerçek mağazalarda da LED duvarların arkası
 * çoğunlukla koyu. Zemin bir ton açık: duvarın dibi okunsun.
 */
/* Zemin, yan duvarlar ve tavan tasarım ekranındaki İç mekân sahnesinin
   renkleri (bkz. Salon.jsx): ahşap zemin, açık duvar ve tavan. */
const ZEMIN_RENGI = '#b6a893'
const DUVAR_RENGI = '#4b4f56'
/* Yan duvarlar bir ton açık: köşe gözle seçilsin. Tavan açık gri. */
const YAN_DUVAR_RENGI = '#e9ecf2'
const TAVAN_RENGI = '#eef0f4'
const DUVAR_KALINLIK = 0.15
const FOV = 50
const RENK = { x: '#e5484d', y: '#30a46c', z: '#3b82f6' }
/* Boşluk ölçüleri tek renk: X/Y harfleri yok, kullanıcı yalnızca "kaç cm boşluk" görüyor. */
const BOSLUK_RENGI = '#f5a524'
/*
 * EKSEN İŞARETİ KAPALI.
 * Kullanıcı XYZ okları ve noktaları görmek istemiyor; konum artık duvar
 * kenarlarına olan boşlukla anlatılıyor. Kod duruyor, bayrakla kapalı.
 */
const EKSEN_GOSTER = false

/*
 * ORTAM KAPALI — YALNIZCA DUVAR VE TASARIM.
 *
 * Zemin, yan duvarlar, tavan, içinde yürüme ve insan figürü denendi;
 * istenen bunların hiçbiri değil: sahnede yalnızca ölçüsü girilen duvar ve
 * tasarım olmalı. Kod silinmedi, bu ayar true yapılınca hepsi geri geliyor.
 */
const ORTAM_ACIK = false

/*
 * ODA — İÇ MEKÂN GİBİ.
 *
 * Yalnızca duvar ve tasarım kalınca sahne boşlukta asılı gibi duruyordu.
 * Tasarım ekranındaki İç mekân sahnesi gibi bir oda: önde ekranın asıldığı
 * duvar, sağda ve solda yan duvarlar, tavan ve zemin — hep var, ayar yok.
 * İçinde yürüme, insan figürü ve yan duvar düğmeleri ORTAM_ACIK'a bağlı,
 * kapalı kalıyor.
 */
const ODA_ACIK = true

const TUS_YONU = {
  KeyW: 'ileri', ArrowUp: 'ileri',
  KeyS: 'geri', ArrowDown: 'geri',
  KeyA: 'sol', ArrowLeft: 'sol',
  KeyD: 'sag', ArrowRight: 'sag',
}

/*
 * İZLEME MESAFESİ YERDEKİ UZAKLIK.
 * Göz ile ekranın ortası arasındaki eğik çizgi ölçülüyordu; ekran göz
 * hizasından aşağıda ya da yukarıdayken sayı tasarım ekranındakinden
 * büyük çıkıyordu (1,25 yerine 1,45). İzleyen kişinin ekrana kaç metre
 * uzakta durduğu sorulduğu için yükseklik farkı hesaba katılmıyor.
 */
const yatayUzaklik = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
/* Ekrandaki ölçüler santimetre. */
const cm = (v) => (Number.isFinite(v) ? String(Math.round(v * 100)) : '—')
const yaz = (v, b = 2) => (Number.isFinite(v) ? String(Number(v.toFixed(b))).replace('.', ',') : '—')
const oku = (s) => Number(String(s).replace(',', '.'))
const sinirla = (v, a, b) => Math.min(b, Math.max(a, v))

/*
 * KONUM: { x, y, z } — yukarıdaki montajcı tanımıyla, metre.
 * Sahnede ekranın MERKEZİ lazım; dönüşüm buradaki iki işlevde.
 */

/** Ekranı duvardan taşırmayan konum. */
function sigdir(k, kap, duvarEn, duvarBoy) {
  const w = kap?.w || 0
  const h = kap?.h || 0
  /* Köşeye oturan L/U yatayda kayamıyor: yeri köşe. */
  const koseX =
    kap?.kose === 'sol' ? 0 : kap?.kose === 'sag' ? duvarEn - w : kap?.kose === 'iki' ? (duvarEn - w) / 2 : null
  return {
    x: koseX != null ? koseX : duvarEn > w ? sinirla(k.x, 0, duvarEn - w) : (duvarEn - w) / 2,
    y: duvarBoy > h ? sinirla(k.y, 0, duvarBoy - h) : 0,
    z: sinirla(k.z || 0, 0, 10),
  }
}

/** Yatayda ortada, ekranın ortası göz hizasının biraz üstünde. */
function ortadaKonum(kap, duvarEn, duvarBoy, z = 0) {
  const w = kap?.w || 0
  const h = kap?.h || 0
  return sigdir({ x: (duvarEn - w) / 2, y: Math.max(0.3, 1.7 - h / 2), z }, kap, duvarEn, duvarBoy)
}

/*
 * MIKNATIS — "ŞAK DİYE OTURSUN".
 *
 * Elle sürüklenen ekran duvarın sol/sağ kenarına, yere, tavana ya da tam
 * ortaya 12 cm'den yakın gelince oraya yapışıyor. Yapışma olmadan ekranı
 * duvarın köşesine tam dayamak neredeyse imkânsızdı: fare her seferinde
 * birkaç santim şaşıyor, kutuda 0,03 m gibi anlamsız sayılar kalıyordu.
 * Yapışmayan değer santime yuvarlanıyor.
 */
const MIKNATIS_M = 0.12
function miknatis(k, kap, duvarEn, duvarBoy) {
  const w = kap?.w || 0
  const h = kap?.h || 0
  const yapis = (v, hedefler) => {
    for (const hdf of hedefler) if (Math.abs(v - hdf) < MIKNATIS_M) return hdf
    return Math.round(v * 100) / 100
  }
  return {
    ...k,
    x: yapis(k.x, [0, duvarEn - w, (duvarEn - w) / 2]),
    y: yapis(k.y, [0, duvarBoy - h, (duvarBoy - h) / 2]),
  }
}

/** Konum → ekranın sahnedeki merkezi (duvarın ortası x = 0, ön yüzü z = 0). */
function merkezi(k, kap, duvarEn) {
  const w = kap?.w || 0
  const h = kap?.h || 0
  return [k.x + w / 2 - duvarEn / 2, k.y + h / 2, k.z]
}

/* ───────────────────────── duvar ve zemin ───────────────────────── */

const cerceveOnbellek = new Map()
function cerceve(w, h) {
  const k = `${w}x${h}`
  if (!cerceveOnbellek.has(k)) cerceveOnbellek.set(k, new PlaneGeometry(w, h))
  return cerceveOnbellek.get(k)
}

/*
 * MEKÂN: SABİT ARKA DUVAR + İSTEĞE BAĞLI YAN DUVARLAR VE TAVAN.
 *
 * Hep var olan tek şey arka duvar ve zemin. Yan duvarlar ve tavan
 * kullanıcının: panelden açılıp kapanıyor, yan duvarın derinliği
 * yazılıyor. L ve U seçilince gereken yan duvar kendiliğinden açılıyor
 * (bkz. SanalMekan → otomatik yan duvar); kullanıcı yine kapatabiliyor.
 *
 * Her şeyin hep çizildiği tam oda denendi: yan duvarlar çoğu zaman
 * gereksizdi, sahne kapalı ve boğuk görünüyordu.
 */
function Duvar({ en, boy, zeminDerin, sol, sag, tavan, onTikla, suruklendiRef }) {
  const yanlar = [
    { ad: 'sol', x: -en / 2, r: Math.PI / 2, ayar: sol },
    { ad: 'sag', x: en / 2, r: -Math.PI / 2, ayar: sag },
  ]
    /* Oda açıkken iki yan duvar da hep var, odanın derinliği boyunca. */
    .map((d) => (ODA_ACIK ? { ...d, ayar: { acik: !!d.ayar?.acik, derin: zeminDerin } } : d))
    .filter((d) => (ODA_ACIK || ORTAM_ACIK) && d.ayar?.acik && d.ayar.derin > 0)
  /* Tavan açık yan duvarların en derini kadar; yan duvar yoksa 3 m. */
  const tavanDerin = ODA_ACIK ? zeminDerin : Math.max(3, sol?.acik ? sol.derin : 0, sag?.acik ? sag.derin : 0)
  const isikSayisi = Math.max(1, Math.min(5, Math.round(tavanDerin / 2)))
  /* Yan duvar yokken zemin duvarın iki yanından da taşıyor: duvar boşlukta durmasın. */
  const zeminEn = ODA_ACIK ? en : en + 8
  return (
    <group>
      {(ODA_ACIK || ORTAM_ACIK) && (
        <mesh position={[0, 0, zeminDerin / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[zeminEn, zeminDerin]} />
          <meshStandardMaterial color={ZEMIN_RENGI} roughness={0.92} />
        </mesh>
      )}
      {(ODA_ACIK || (ORTAM_ACIK && tavan)) && (
        <>
          {/* Tavan — yüzü aşağı bakıyor; kamera yukarıdan bakınca kayboluyor. */}
          <mesh position={[0, boy, tavanDerin / 2]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[en, tavanDerin]} />
            <meshStandardMaterial color={TAVAN_RENGI} roughness={0.95} />
          </mesh>
          {Array.from({ length: isikSayisi }, (_, i) => (
            <mesh key={i} position={[0, boy - 0.01, (tavanDerin * (i + 0.5)) / isikSayisi]} rotation={[Math.PI / 2, 0, 0]}>
              <planeGeometry args={[en * 0.5, 0.14]} />
              <meshStandardMaterial color="#ffffff" emissive="#fff6e6" emissiveIntensity={1.3} toneMapped={false} />
            </mesh>
          ))}
        </>
      )}
      {/* Yan duvarlar — kalınlıklı; arka duvarın ucundan öne doğru. */}
      {yanlar.map((d) => (
        <group key={d.ad}>
          <mesh
            position={[d.x + (d.ad === 'sol' ? -DUVAR_KALINLIK / 2 : DUVAR_KALINLIK / 2), boy / 2, d.ayar.derin / 2]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[DUVAR_KALINLIK, boy, d.ayar.derin]} />
            <meshStandardMaterial color={YAN_DUVAR_RENGI} roughness={0.95} />
          </mesh>
          <mesh position={[d.x + (d.ad === 'sol' ? 0.006 : -0.006), 0.05, d.ayar.derin / 2]} rotation={[0, d.r, 0]}>
            <planeGeometry args={[d.ayar.derin, 0.1]} />
            <meshStandardMaterial color="#35383e" roughness={0.6} metalness={0.08} />
          </mesh>
        </group>
      ))}
      {/*
        DUVAR KALINLIĞIYLA ÇİZİLİYOR.
        Düz bir yüzey yandan bakınca kayboluyor; 15 cm'lik gövde duvarın
        nerede bittiğini gösteriyor. Ön yüzü z = 0.
      */}
      <mesh
        position={[0, boy / 2, -DUVAR_KALINLIK / 2]}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation()
          if (suruklendiRef.current) return
          if (e.point.z < -0.01) return
          onTikla(e.point.x, e.point.y)
        }}
      >
        <boxGeometry args={[en, boy, DUVAR_KALINLIK]} />
        <meshStandardMaterial color={DUVAR_RENGI} roughness={0.95} />
      </mesh>
      <lineSegments position={[0, boy / 2, 0.002]}>
        <edgesGeometry args={[cerceve(en, boy)]} />
        <lineBasicMaterial color="#7b818a" />
      </lineSegments>
      <mesh position={[0, 0.05, 0.006]}>
        <planeGeometry args={[en, 0.1]} />
        <meshStandardMaterial color="#35383e" roughness={0.6} metalness={0.08} />
      </mesh>
    </group>
  )
}

/* ───────────────────────── ekran: kutusu ölçülerek asılıyor ───────────────────────── */

function Ekran({ urun, konum, onOlcu, onTut, imlecRef, koseTipi, koseTaraf }) {
  const icRef = useRef(null)
  const disRef = useRef(null)
  const donRef = useRef(null)
  const olcRef = useRef(true)
  const kutu = useMemo(() => new Box3(), [])
  const parca = useMemo(() => new Box3(), [])

  const anahtar = JSON.stringify([
    urun?.model?.id, urun?.model?.widthMm, urun?.model?.heightMm, urun?.model?.depthMm,
    urun?.cols, urun?.rows, urun?.screenType, urun?.curveAmount, urun?.lYon, urun?.grupTipi,
    (urun?.screens || []).map((s) => [s.id, s.cols, s.rows, s.type, s.yon, s.wm, s.hm]),
    koseTipi, koseTaraf,
  ])
  useEffect(() => { olcRef.current = true }, [anahtar])

  /*
   * ÖLÇÜM BİR KARE SONRA.
   * CabinetGrid'in parçaları içerik dokusu gelene kadar askıda kalabiliyor;
   * ilk çizimde kutu boş çıkıyor. Dolana kadar her karede yeniden deneniyor.
   */
  /*
   * KÖŞEYE OTURTMA — DÖNÜŞ ARANIYOR, FORMÜL YOK.
   *
   * L'nin kanat açıları ekranın tipine göre üç ayrı yerden geliyor (tek
   * ekranın katlanması, birleşimin eklemleri, yön seçimi) ve her birinin
   * işaret düzeni farklı. Bunları tek tek çözmek yerine çizilen ekran
   * döndürülüp ölçülüyor: -90° ile +90° arasında 5 derecede bir deneniyor ve
   * her parçası arka duvara YA DA yan duvara (L'de seçilen taraf, U'da iki
   * taraf) yapışık olan ilk açı seçiliyor. Böyle bir açı yoksa (ör. 120°'lik
   * birleşim köşeye girmez) ekran döndürülmüyor, tek duvara oturuyor.
   */
  const koseyeOturt = (ic, don) => {
    if (!koseTipi) return 0
    const pay = 0.2
    let enIyi = null
    for (let derece = -90; derece <= 90; derece += 5) {
      const aci = (derece * Math.PI) / 180
      don.rotation.y = aci
      ic.updateWorldMatrix(true, true)
      kutu.setFromObject(ic)
      if (kutu.isEmpty()) continue
      let ihlal = 0
      ic.traverse((o) => {
        if (!o.isMesh || ihlal) return
        parca.setFromObject(o)
        if (parca.isEmpty()) return
        const arka = parca.max.z <= kutu.min.z + pay
        const sol = parca.max.x <= kutu.min.x + pay
        const sag = parca.min.x >= kutu.max.x - pay
        const yan = koseTipi === 'u' ? sol || sag : koseTaraf === 'sag' ? sag : sol
        if (!arka && !yan) ihlal++
      })
      /* Yan kanat öne doğru uzanmalı: derinlik düz bir ekranınkinden büyük. */
      const derinlik = kutu.max.z - kutu.min.z
      if (!ihlal && derinlik > pay * 1.5) {
        if (!enIyi || Math.abs(aci) < Math.abs(enIyi)) enIyi = aci
      }
    }
    don.rotation.y = enIyi ?? 0
    return enIyi
  }

  useFrame(() => {
    if (!olcRef.current || !icRef.current || !disRef.current || !donRef.current) return
    const ic = icRef.current
    ic.position.set(0, 0, 0)
    donRef.current.rotation.y = 0
    ic.updateWorldMatrix(true, true)
    kutu.setFromObject(ic)
    if (kutu.isEmpty()) return
    const oturdu = koseyeOturt(ic, donRef.current)
    ic.updateWorldMatrix(true, true)
    kutu.setFromObject(ic)
    const d = disRef.current.position
    const sonuc = {
      w: kutu.max.x - kutu.min.x,
      h: kutu.max.y - kutu.min.y,
      d: kutu.max.z - kutu.min.z,
      cx: (kutu.min.x + kutu.max.x) / 2 - d.x,
      cy: (kutu.min.y + kutu.max.y) / 2 - d.y,
      arka: kutu.min.z - d.z,
      /* Köşeye oturduysa hangi köşe: yatay konum ona göre kilitleniyor. */
      kose: oturdu == null || !koseTipi ? null : koseTipi === 'u' ? 'iki' : koseTaraf === 'sag' ? 'sag' : 'sol',
    }
    ic.position.set(-sonuc.cx, -sonuc.cy, -sonuc.arka + 0.004)
    olcRef.current = false
    onOlcu(sonuc)
  })

  return (
    <group
      ref={disRef}
      position={konum}
      onPointerDown={onTut}
      onPointerOver={(e) => { e.stopPropagation(); if (imlecRef.current) imlecRef.current.style.cursor = 'grab' }}
      onPointerOut={() => { if (imlecRef.current) imlecRef.current.style.cursor = '' }}
    >
      <group ref={icRef}>
        <group ref={donRef}>
          <CabinetGrid {...urun} />
        </group>
      </group>
    </group>
  )
}

/* ───────────────────────── X / Y ölçü çizgileri ───────────────────────── */

/*
 * ÖLÇÜ SAHNEDE DE GÖRÜNÜYOR.
 * Kutuya yazılan X'in ve Y'nin duvarda neye karşılık geldiği çizgiyle
 * gösteriliyor: kırmızı duvarın sol kenarından, yeşil yerden.
 */
/*
 * SABİT EKSEN — ODANIN (0,0,0) NOKTASI.
 *
 * Panelde yazan X, Y, Z bu köşeye göre ölçülüyor: X duvarın sol kenarından
 * sağa, Y yerden yukarı, Z duvardan öne. Oklar odanın sol alt köşesinde
 * hep aynı yerde duruyor; ekran taşınsa da kamera dönse de kaymıyor, yani
 * sayının neye göre olduğu her an görülüyor. Renkler panel kutularıyla aynı.
 */
function EksenIsareti({ duvarEn, duvarBoy }) {
  const uz = Math.min(1.2, Math.max(0.45, Math.min(duvarEn, duvarBoy) * 0.3))
  const o = [-duvarEn / 2 + 0.02, 0.02, 0.02]
  const oklar = [
    { ad: 'X', renk: RENK.x, uc: [o[0] + uz, o[1], o[2]], don: [0, 0, -Math.PI / 2] },
    { ad: 'Y', renk: RENK.y, uc: [o[0], o[1] + uz, o[2]], don: [0, 0, 0] },
    { ad: 'Z', renk: RENK.z, uc: [o[0], o[1], o[2] + uz], don: [Math.PI / 2, 0, 0] },
  ]
  const etiket = (renk, metin, kucuk) => (
    <div
      style={{
        background: renk, color: '#fff', font: `700 ${kucuk ? 11 : 12}px system-ui`, padding: '1px 7px',
        borderRadius: 999, whiteSpace: 'nowrap', pointerEvents: 'none',
      }}
    >
      {metin}
    </div>
  )
  return (
    <group>
      {oklar.map((k) => (
        <group key={k.ad}>
          <Line points={[o, k.uc]} color={k.renk} lineWidth={3} />
          {/* Ok ucu: koni, okun yönünde. */}
          <mesh position={k.uc} rotation={k.don}>
            <coneGeometry args={[uz * 0.06, uz * 0.16, 16]} />
            <meshBasicMaterial color={k.renk} />
          </mesh>
          <Html
            position={[k.uc[0] + (k.ad === 'X' ? uz * 0.12 : 0), k.uc[1] + (k.ad === 'Y' ? uz * 0.14 : 0.04), k.uc[2] + (k.ad === 'Z' ? uz * 0.12 : 0)]}
            center
            zIndexRange={[10, 0]}
          >
            {etiket(k.renk, k.ad)}
          </Html>
        </group>
      ))}
      <mesh position={o}>
        <sphereGeometry args={[uz * 0.05, 16, 12]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <Html position={[o[0] + 0.05, o[1] - 0.12, o[2] + 0.05]} center zIndexRange={[10, 0]}>
        {etiket('#171c24', '0, 0, 0', true)}
      </Html>
    </group>
  )
}

/*
 * DÖRT KENAR BOŞLUĞU.
 * Ekranın sol/sağ/alt/üst kenarından duvarın kenarına kesikli çizgi ve
 * ölçü. Sahada metreyle ölçülen şey bu; X/Y harfi kullanılmıyor.
 */
function OlcuCizgileri({ konum, kap, duvarEn, duvarBoy, t }) {
  if (!kap) return null
  const sol = -duvarEn / 2
  const sag = duvarEn / 2
  const ekranSol = konum.x + sol
  const ekranSag = ekranSol + kap.w
  const z = 0.012
  const ortaY = konum.y + kap.h / 2
  const ortaX = ekranSol + kap.w / 2
  const bSol = konum.x
  const bSag = duvarEn - konum.x - kap.w
  const bAlt = konum.y
  const bUst = duvarBoy - konum.y - kap.h
  const cizgi = (a, b) => <Line points={[a, b]} color={BOSLUK_RENGI} lineWidth={2} dashed dashSize={0.08} gapSize={0.05} />
  const etiket = (renk, metin) => (
    <div
      style={{
        background: renk, color: '#fff', font: '700 12px system-ui', padding: '2px 7px',
        borderRadius: 999, whiteSpace: 'nowrap', pointerEvents: 'none',
      }}
    >
      {metin}
    </div>
  )
  const parcalar = [
    { ad: 'sol', v: bSol, a: [sol, ortaY, z], b: [ekranSol, ortaY, z], e: [(sol + ekranSol) / 2, ortaY + 0.12, z] },
    { ad: 'sag', v: bSag, a: [ekranSag, ortaY, z], b: [sag, ortaY, z], e: [(ekranSag + sag) / 2, ortaY + 0.12, z] },
    { ad: 'alt', v: bAlt, a: [ortaX, 0.02, z], b: [ortaX, konum.y, z], e: [ortaX, konum.y / 2, z] },
    { ad: 'ust', v: bUst, a: [ortaX, konum.y + kap.h, z], b: [ortaX, duvarBoy, z], e: [ortaX, (konum.y + kap.h + duvarBoy) / 2, z] },
  ]
  return (
    <group>
      {parcalar.filter((p) => p.v > 0.01).map((p) => (
        <group key={p.ad}>
          {cizgi(p.a, p.b)}
          <Html position={p.e} center zIndexRange={[10, 0]}>
            {etiket(BOSLUK_RENGI, `${t(`sanal.bos_${p.ad}`)} ${cm(p.v)} cm`)}
          </Html>
        </group>
      ))}
    </group>
  )
}

/* ───────────────────────── yürüme ───────────────────────── */

function Yurume({ duvarEn, derin, sol, sag, tuslarRef, bakisRef, konumRef, baslangicX = 0, baslangicZ, hedef, onMesafe }) {
  const { camera } = useThree()
  const son = useRef(0)

  useEffect(() => {
    konumRef.current = { x: baslangicX, z: baslangicZ }
    /* Göz hizasından ekranın ortasına bakış. */
    const egim = Math.atan2(hedef.y - GOZ_YUKSEKLIGI, baslangicZ - hedef.z)
    bakisRef.current = { yaw: 0, pitch: Math.max(-0.6, Math.min(0.6, egim)) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [konumRef, bakisRef, baslangicX, baslangicZ])

  useFrame((durum, dt) => {
    const adim = Math.min(dt, 0.06) * YURUME_HIZI
    const t = tuslarRef.current
    const ileri = (t.ileri ? 1 : 0) - (t.geri ? 1 : 0)
    const yan = (t.sag ? 1 : 0) - (t.sol ? 1 : 0)
    const { yaw, pitch } = bakisRef.current
    const k = konumRef.current
    if (ileri || yan) {
      const n = Math.hypot(ileri, yan) || 1
      k.x += ((-Math.sin(yaw) * ileri + Math.cos(yaw) * yan) / n) * adim
      k.z += ((-Math.cos(yaw) * ileri - Math.sin(yaw) * yan) / n) * adim
      /*
       * Zeminin üstünde kalınıyor; açık yan duvarın derinliği boyunca o
       * duvardan 40 cm'den fazla yaklaşılmıyor, duvarın içinden geçilmiyor.
       */
      const solSinir = sol?.acik && k.z < sol.derin + 0.3 ? -duvarEn / 2 + 0.4 : -duvarEn / 2 - 3.5
      const sagSinir = sag?.acik && k.z < sag.derin + 0.3 ? duvarEn / 2 - 0.4 : duvarEn / 2 + 3.5
      k.x = Math.min(sagSinir, Math.max(solSinir, k.x))
      k.z = Math.min(derin - 0.3, Math.max(0.5, k.z))
    }
    camera.position.set(k.x, GOZ_YUKSEKLIGI, k.z)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    if (durum.clock.elapsedTime - son.current > 0.2) {
      son.current = durum.clock.elapsedTime
      onMesafe(yatayUzaklik(camera.position, hedef))
    }
  })
  return null
}

function Insan({ konum }) {
  return (
    <group position={konum}>
      <mesh position={[0, 1.62, 0]} castShadow>
        <sphereGeometry args={[0.11, 16, 12]} />
        <meshStandardMaterial color="#39404b" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.98, 0]} castShadow>
        <capsuleGeometry args={[0.16, 0.72, 4, 12]} />
        <meshStandardMaterial color="#39404b" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.3, 0]} castShadow>
        <capsuleGeometry args={[0.11, 0.42, 4, 10]} />
        <meshStandardMaterial color="#2b313a" roughness={0.8} />
      </mesh>
    </group>
  )
}

/* ───────────────────────── sahne ───────────────────────── */

/** Duvarın tamamını kadraja alan uzaklık (dikey ve yatay görüş açısına göre). */
function tumDuvarUzakligi(en, boy, oran) {
  const yariDikey = (FOV * Math.PI) / 360
  const tanV = Math.tan(yariDikey)
  const tanH = tanV * Math.max(0.3, oran)
  /* %12 pay: duvarın kenarları kadrajın kenarına yapışmasın. */
  return Math.max(boy / 2 / tanV, en / 2 / tanH) * 1.12 + DUVAR_KALINLIK
}

function Sahne({
  duvarEn, duvarBoy, urun, konum, kap, kip, bakis, izlemeM, insanGoster, olcuGoster, tuslarRef, bakisRef, konumRef,
  onTikla, onOlcu, onMesafe, onKonum, suruklendiRef, ekranTutulduRef, kadrajSayac, koseTipi, koseTaraf,
  sol, sag, tavan, t,
}) {
  const { camera, size, gl } = useThree()
  const merkez = useMemo(() => merkezi(konum, kap, duvarEn), [konum, kap, duvarEn])
  const hedef = useMemo(() => ({ x: merkez[0], y: merkez[1], z: merkez[2] }), [merkez])
  const w = kap?.w || 1
  const h = kap?.h || 1
  const oran = size.width / Math.max(1, size.height)
  const uzak = tumDuvarUzakligi(duvarEn, duvarBoy, oran)
  /*
   * ODANIN DERİNLİĞİ KENDİLİĞİNDEN.
   * Kullanıcı yalnızca arka duvarı ölçüyor; derinlik izleme mesafesinde
   * durup yürüyebilecek kadar (+2,5 m) ve köşeye oturan L'nin yan kanadı
   * sığacak kadar. En az 6 m: oda koridor gibi görünmesin.
   */
  const derin = Math.max(6, izlemeM + 2.5, (kap?.d || 0) + 2, sol?.acik ? sol.derin + 1 : 0, sag?.acik ? sag.derin + 1 : 0)
  const kontrolRef = useRef(null)

  /*
   * İKİ BAKIŞ.
   *
   * İZLEME MESAFESİNDEN (varsayılan): kamera ekranın tam karşısında, göz
   * hizasında (1,65 m), tasarım ekranında yürürlükte olan izleme mesafesi
   * kadar geride. Müşterinin ekranı gerçekte göreceği görüntü bu: ekran o
   * mesafeden ne kadar yer kaplıyor, duvarın ne kadarı görünüyor.
   *
   * DUVARIN TAMAMI: duvarın bütününü kadraja alan uzaklık; ekranın duvarın
   * neresinde durduğunu görmek için.
   *
   * Kamera yalnızca bu seçimler, duvar ölçüsü ya da kadraj sayacı değişince
   * kuruluyor — ekran sürüklenirken kamera yerinde duruyor, yoksa ekran
   * elden kaçardı. Ekranın yeri kesinleşince (ilk ölçüm, kutuya yazılan
   * konum, "ortala") pencere sayacı artırıyor.
   *
   * ÖNCE KONUM, SONRA KAMERA. Kamera ekranın ölçüsü gelir gelmez kuruluyordu;
   * ekranın yeri ise bir sonraki çizimde duvara sığdırılıyordu. 1 m'lik
   * duvarda ekran göz hizasından aşağı çekilince kamera hâlâ eski yere,
   * duvarın üstündeki boşluğa bakıyor ve sahne bomboş görünüyordu.
   */
  useEffect(() => {
    if (kip !== 'don') return
    let hx
    let hy
    if (bakis === 'mesafe') {
      hx = merkez[0]
      hy = merkez[1]
      const mesafe = Math.max(0.6, izlemeM)
      camera.position.set(merkez[0], GOZ_YUKSEKLIGI, merkez[2] + mesafe)
      /*
       * TASARIMIN TAMAMI GÖRÜNÜYOR — MESAFE DEĞİŞMEDEN.
       *
       * Kamera dikeyde 50°'lik dar bir açıyla bakıyordu; insan gözü bunun
       * iki katından fazlasını görür. Önerilen izleme mesafesi çoğu zaman
       * ekranın köşegeni kadar olduğu için dar açıda ekran kadrajı
       * dolduruyor, kenarları kesiliyordu: "her seferinde çok yakın".
       * Kamerayı geri çekmek mesafeyi yalan söyletirdi; onun yerine görüş
       * açısı, tasarım kadrajın en çok %60'ını kaplayacak kadar genişliyor
       * (en fazla 100°). Ekranın göze en yakın noktası esas alınıyor: L ve
       * U'nun kolları kameraya doğru uzanıyor.
       */
      const yakin = Math.max(0.3, mesafe - (kap?.d || 0))
      const dolu = 0.6
      const yariH = Math.atan(h / 2 / (dolu * yakin))
      const yariW = Math.atan(Math.tan(Math.atan(w / 2 / (dolu * yakin))) / Math.max(0.3, oran))
      const gerekli = (2 * Math.max(yariH, yariW) * 180) / Math.PI
      camera.fov = Math.min(100, Math.max(FOV, gerekli))
    } else {
      /*
       * DUVARIN TAMAMI — AMA ORTADA EKRAN.
       *
       * Kamera duvarın ortasına bakıyordu; ekran yandaysa kadrajın
       * kenarında kalıyor, yakınlaştırınca (döndürme hep baktığı noktanın
       * çevresinde) duvarın ortasına gidiliyor ve ekran kadrajdan
       * çıkıyordu. Artık bakılan nokta ekranın ortası; uzaklık, duvarın
       * o noktaya göre en uzak kenarı da kadraja girecek kadar.
       */
      hx = merkez[0]
      hy = merkez[1]
      const yatayPay = Math.max(Math.abs(-duvarEn / 2 - hx), Math.abs(duvarEn / 2 - hx))
      const dikeyPay = Math.max(Math.abs(hy), Math.abs(duvarBoy - hy))
      const u = tumDuvarUzakligi(yatayPay * 2, dikeyPay * 2, oran)
      camera.fov = FOV
      camera.position.set(hx + u * 0.12, hy, u)
    }
    camera.updateProjectionMatrix()
    camera.lookAt(hx, hy, 0)
    if (kontrolRef.current) {
      kontrolRef.current.target.set(hx, hy, 0)
      kontrolRef.current.update()
    }
    onMesafe(yatayUzaklik(camera.position, hedef))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kip, bakis, izlemeM, duvarEn, duvarBoy, oran, kadrajSayac])

  /*
   * BAKILAN NOKTA HEP EKRANIN ORTASI.
   *
   * Döndürme ve yakınlaştırma bakılan noktanın çevresinde oluyor. O nokta
   * ekranın eski yerinde kalınca, yakınlaştıran kullanıcı ekrandan
   * uzaklaşıyordu ("büyütsem de görünmüyor"). Ekran her yer değiştirdiğinde
   * bakılan nokta onunla gidiyor; sürüklerken değil (görüntü elle birlikte
   * kayardı), bırakınca.
   */
  const sonMerkezRef = useRef(merkez)
  sonMerkezRef.current = merkez
  const hedefiEkranaAl = useCallback(() => {
    const k = kontrolRef.current
    const m = sonMerkezRef.current
    if (!k || !m) return
    k.target.set(m[0], m[1], m[2])
    k.update()
  }, [])
  useEffect(() => {
    if (ekranTutulduRef.current) return
    hedefiEkranaAl()
  }, [merkez, hedefiEkranaAl, ekranTutulduRef])

  /*
   * ELLE SÜRÜKLEME — EKRAN DUVARIN DÜZLEMİNDE KAYIYOR.
   *
   * Fare ekranda piksel, ekran duvarda metre. Her harekette fareden bir
   * ışın atılıp ekranın durduğu düzlemle (z = Z) kesiştiriliyor; kesişme
   * noktası ekranın yeni yeri. Tutulan nokta ekranın ortası olmadığı için
   * aradaki fark başta bir kez ölçülüp korunuyor — ekran parmağın altında
   * kalıyor, ortası parmağa zıplamıyor.
   */
  const isin = useMemo(() => new Raycaster(), [])
  const duzlem = useMemo(() => new Plane(new Vector3(0, 0, 1), 0), [])
  const ndc = useMemo(() => new Vector2(), [])
  const nokta = useMemo(() => new Vector3(), [])
  const duzlemde = (olay) => {
    const r = gl.domElement.getBoundingClientRect()
    ndc.set(((olay.clientX - r.left) / r.width) * 2 - 1, -((olay.clientY - r.top) / r.height) * 2 + 1)
    isin.setFromCamera(ndc, camera)
    return isin.ray.intersectPlane(duzlem, nokta) ? nokta : null
  }
  const ekranTut = (e) => {
    if (!kap) return
    e.stopPropagation()
    duzlem.constant = -konum.z
    const p = duzlemde(e.nativeEvent)
    if (!p) return
    const bilgi = { dx: p.x - merkez[0], dy: p.y - merkez[1], kap, en: duvarEn, boy: duvarBoy, z: konum.z }
    ekranTutulduRef.current = true
    if (kontrolRef.current) kontrolRef.current.enabled = false
    gl.domElement.style.cursor = 'grabbing'
    const tasi = (olay) => {
      const q = duzlemde(olay)
      if (!q) return
      const cx = q.x - bilgi.dx
      const cy = q.y - bilgi.dy
      const ham = { x: cx - bilgi.kap.w / 2 + bilgi.en / 2, y: cy - bilgi.kap.h / 2, z: bilgi.z }
      onKonum(sigdir(miknatis(ham, bilgi.kap, bilgi.en, bilgi.boy), bilgi.kap, bilgi.en, bilgi.boy))
    }
    const birak = () => {
      window.removeEventListener('pointermove', tasi)
      window.removeEventListener('pointerup', birak)
      if (kontrolRef.current) kontrolRef.current.enabled = true
      gl.domElement.style.cursor = ''
      hedefiEkranaAl()
      /* Bırakmanın ardından gelen tıklama duvara "buraya koy" sayılmasın. */
      suruklendiRef.current = true
      setTimeout(() => {
        ekranTutulduRef.current = false
        suruklendiRef.current = false
      }, 0)
    }
    window.addEventListener('pointermove', tasi)
    window.addEventListener('pointerup', birak)
  }
  const imlecRef = useMemo(() => ({ current: gl.domElement }), [gl])

  return (
    <>
      {/*
        ARKA PLAN PENCERENİN KENDİ RENGİ.
        Açık mavi-gri bir arka plan vardı; duvarın arkasında ikinci bir duvar
        gibi okunuyordu ("mavi bir şey var"). Pencerenin koyu rengine
        çevrildi: sahnede yalnızca duvar, tasarım ve zemin görünüyor.
      */}
      <color attach="background" args={['#0d1117']} />
      <fog attach="fog" args={['#0d1117', uzak + 15, uzak + 60]} />
      <Suspense fallback={null}>
        <Environment preset="warehouse" />
      </Suspense>
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, duvarBoy + 3, 6]} intensity={0.95} castShadow />

      <Duvar
        en={duvarEn}
        boy={duvarBoy}
        zeminDerin={derin}
        sol={sol}
        sag={sag}
        tavan={tavan}
        onTikla={onTikla}
        suruklendiRef={suruklendiRef}
      />
      <Ekran
        urun={urun}
        konum={merkez}
        onOlcu={onOlcu}
        onTut={ekranTut}
        imlecRef={imlecRef}
        koseTipi={koseTipi}
        koseTaraf={koseTaraf}
      />
      {olcuGoster && kip === 'don' && <OlcuCizgileri konum={konum} kap={kap} duvarEn={duvarEn} duvarBoy={duvarBoy} t={t} />}
      {EKSEN_GOSTER && <EksenIsareti duvarEn={duvarEn} duvarBoy={duvarBoy} />}

      {insanGoster && kip === 'don' && (
        <Insan
          konum={[
            /* Solda duvarın dışına düşecekse sağa geçiyor. */
            merkez[0] - w / 2 - 0.7 < -duvarEn / 2 + 0.3 ? merkez[0] + w / 2 + 0.7 : merkez[0] - w / 2 - 0.7,
            0,
            konum.z + 0.45,
          ]}
        />
      )}

      {kip === 'don' ? (
        <OrbitControls
          ref={kontrolRef}
          /* Döndürüp yakınlaştırırken mesafe yazısı da güncel kalsın. */
          onChange={() => onMesafe(yatayUzaklik(camera.position, hedef))}
          /* Sönümleme kapalı: kurulan bakış birebir kalsın (açıkken kamera
             birkaç santim kayıyordu). */
          enableDamping={false}
          enablePan={false}
          minDistance={1.2}
          maxDistance={Math.max(14, uzak * 1.8, w * 4, h * 4)}
          maxPolarAngle={Math.PI / 2 - 0.03}
          /* Kamera duvarın önünde kalıyor: arkasında görülecek bir şey yok. */
          minAzimuthAngle={-1.22}
          maxAzimuthAngle={1.22}
        />
      ) : (
        <Yurume
          duvarEn={duvarEn}
          derin={derin}
          sol={sol}
          sag={sag}
          tuslarRef={tuslarRef}
          bakisRef={bakisRef}
          konumRef={konumRef}
          baslangicX={merkez[0]}
          baslangicZ={Math.min(derin - 0.3, merkez[2] + Math.max(0.6, izlemeM))}
          hedef={hedef}
          onMesafe={onMesafe}
        />
      )}
    </>
  )
}

/* ───────────────────────── panel: konum şeması ───────────────────────── */

/*
 * KONUM ŞEMASI — kutulara yazılan sayının ne demek olduğu.
 * Duvar önden, ekran üstünde; X kırmızı, Y yeşil. Z yandan görünüşte.
 */
function KonumSemasi({ duvarEn, duvarBoy, kap, konum }) {
  const W = 236
  const H = Math.max(70, Math.min(140, (W * duvarBoy) / Math.max(0.1, duvarEn)))
  const olc = Math.min(W / duvarEn, H / duvarBoy)
  const dw = duvarEn * olc
  const dh = duvarBoy * olc
  const ox = (W - dw) / 2
  const oy = 6
  const w = (kap?.w || 0) * olc
  const h = (kap?.h || 0) * olc
  const ex = ox + konum.x * olc
  const ey = oy + dh - konum.y * olc - h
  return (
    <svg viewBox={`0 0 ${W} ${dh + 22}`} className="mb-2 w-full" aria-hidden="true">
      <rect x={ox} y={oy} width={dw} height={dh} fill="#4b4f56" stroke="#7b818a" />
      <line x1={ox - 6} y1={oy + dh} x2={ox + dw + 6} y2={oy + dh} stroke="#9aa3af" strokeWidth="2" />
      {kap && <rect x={ex} y={ey} width={Math.max(2, w)} height={Math.max(2, h)} fill="#0b0f14" stroke="#e2e8f0" strokeWidth="0.75" />}
      {/* Dört kenar boşluğu — panel kutularıyla aynı renk. */}
      {kap && (
        <g stroke={BOSLUK_RENGI} strokeWidth="1.5" strokeDasharray="3 2">
          {ex - ox > 1 && <line x1={ox} y1={ey + h / 2} x2={ex} y2={ey + h / 2} />}
          {ox + dw - ex - w > 1 && <line x1={ex + w} y1={ey + h / 2} x2={ox + dw} y2={ey + h / 2} />}
          {oy + dh - ey - h > 1 && <line x1={ex + w / 2} y1={ey + h} x2={ex + w / 2} y2={oy + dh} />}
          {ey - oy > 1 && <line x1={ex + w / 2} y1={oy} x2={ex + w / 2} y2={ey} />}
        </g>
      )}
      <text x={ox} y={oy + dh + 16} fontSize="9.5" fill="#8b949e">{cm(duvarEn)} × {cm(duvarBoy)} cm</text>
    </svg>
  )
}

/* ───────────────────────── pencere ───────────────────────── */

export default function SanalMekan({
  t, enM, boyM, urun, duvarEn, duvarBoy, duvarEnAz = 0.5, duvarBoyAz = 0.5, izlemeMesafesi, kose = null, onDuvar, onKapat,
}) {
  /* 'l' | 'u' | null — App bildiriyor (iç köşe L ya da U). */
  const koseTipi = kose === 'l' || kose === 'u' ? kose : null
  /* L hangi köşede: tasarım ekranındaki İç mekân gibi varsayılan sol köşe. */
  const [koseTaraf, setKoseTaraf] = useState('sol')
  /*
   * YAN DUVARLAR VE TAVAN — KULLANICININ.
   * Varsayılan: yalnızca arka duvar. Yan duvar derinliği metre olarak
   * yazılıyor; yazı kutusu ayrı tutuluyor ki "2," yazarken duvar zıplamasın.
   */
  /* Uzayda duran bir oda: yan duvarlar varsayılan KAPALI, istenirse açılıyor. */
  const [sol, setSol] = useState({ acik: false, derin: 2 })
  const [sag, setSag] = useState({ acik: false, derin: 2 })
  const [tavan, setTavan] = useState(false)
  const [derinYazi, setDerinYazi] = useState({ sol: '2', sag: '2' })
  /* Hangi yan duvarı program açtı: yalnızca onları kendisi kapatabilir. */
  const otoAcikRef = useRef({ sol: false, sag: false })
  /* Tasarım ekranında yürürlükte olan izleme mesafesi; yoksa 4 m. */
  const izlemeM = Number(izlemeMesafesi) > 0 ? Number(izlemeMesafesi) : 4
  const en = Math.max(0.5, Number(duvarEn) || 0)
  const boy = Math.max(0.5, Number(duvarBoy) || 0)
  const [kap, setKap] = useState(null)
  const [konum, setKonum] = useState({ x: Math.max(0, (en - enM) / 2), y: Math.max(0.3, 1.7 - boyM / 2), z: 0 })
  const [kip, setKip] = useState('don')
  const [mesafe, setMesafe] = useState(0)
  const [insanGoster, setInsanGoster] = useState(ORTAM_ACIK)
  const [olcuGoster, setOlcuGoster] = useState(true)
  const [kadrajSayac, setKadrajSayac] = useState(0)
  /* mesafe: izleme mesafesinden, karşıdan · duvar: duvarın tamamı */
  const [bakisKipi, setBakisKipi] = useState('mesafe')
  const [enYazi, setEnYazi] = useState(yaz(en))
  const [boyYazi, setBoyYazi] = useState(yaz(boy))
  /* Kutular: dört kenar boşluğu + duvardan uzaklık (z). */
  const [kYazi, setKYazi] = useState({ sol: '', sag: '', alt: '', ust: '', z: '' })

  const tuslarRef = useRef({ ileri: false, geri: false, sol: false, sag: false })
  const bakisRef = useRef({ yaw: 0, pitch: 0 })
  const konumRef = useRef({ x: 0, z: 5 })
  const suruklendiRef = useRef(false)
  const basRef = useRef(null)
  /* Kullanıcı konumu kendisi verdiyse ölçü değişince orada kalıyor. */
  const elleRef = useRef(false)
  /* Ekran elle tutulurken yürüme kipinde bakınma dönmesin. */
  const ekranTutulduRef = useRef(false)

  useEffect(() => { setEnYazi(yaz(en)) }, [en])
  useEffect(() => { setBoyYazi(yaz(boy)) }, [boy])
  /* Boşluklar konumdan hesaplanıyor; sağ ve üst için ekranın ölçüsü de gerek. */
  const bosluklar = (k) => ({
    sol: yaz(k.x),
    sag: kap ? yaz(Math.max(0, en - k.x - kap.w)) : '',
    alt: yaz(k.y),
    ust: kap ? yaz(Math.max(0, boy - k.y - kap.h)) : '',
    z: yaz(k.z),
  })
  useEffect(() => { setKYazi(bosluklar(konum)) }, [konum, kap, en, boy]) // eslint-disable-line react-hooks/exhaustive-deps

  /*
   * DUVAR YA DA EKRAN DEĞİŞİNCE EKRANIN YERİ.
   * Kullanıcı henüz bir yer vermediyse ekran duvarın ortasına, göz
   * hizasına geliyor; verdiyse yeri korunuyor, yalnızca duvardan
   * taşmayacak kadar çekiliyor.
   */
  useEffect(() => {
    if (!kap) return
    if (elleRef.current) {
      setKonum((o) => sigdir(o, kap, en, boy))
    } else {
      setKonum((o) => ortadaKonum(kap, en, boy, o.z))
      setKadrajSayac((n) => n + 1)
    }
  }, [kap, en, boy])

  useEffect(() => {
    const bas = (e) => {
      if (e.key === 'Escape') { onKapat?.(); return }
      if (e.target?.tagName === 'INPUT') return
      const y = TUS_YONU[e.code]
      if (y) { tuslarRef.current[y] = true; if (kip === 'yuru') e.preventDefault() }
    }
    const birak = (e) => {
      const y = TUS_YONU[e.code]
      if (y) tuslarRef.current[y] = false
    }
    window.addEventListener('keydown', bas)
    window.addEventListener('keyup', birak)
    return () => {
      window.removeEventListener('keydown', bas)
      window.removeEventListener('keyup', birak)
    }
  }, [kip, onKapat])

  useEffect(() => {
    tuslarRef.current = { ileri: false, geri: false, sol: false, sag: false }
  }, [kip])

  /* Duvara tıklanan nokta ekranın ORTASI oluyor; kutulara X/Y olarak yazılıyor. */
  const tiklandi = useCallback((px, py) => {
    if (!kap) return
    elleRef.current = true
    setKonum((o) => sigdir({ x: px + en / 2 - kap.w / 2, y: py - kap.h / 2, z: o.z }, kap, en, boy))
  }, [kap, en, boy])

  /*
   * SAYILAR YAZILIRKEN DEĞİL, BİTİNCE UYGULANIYOR.
   * Her tuşta uygulanınca "1,5" yazmak isteyen kullanıcı önce "1", sonra
   * "1," görüyor ve ekran her harfte zıplıyordu. Enter ya da kutudan
   * çıkınca tek seferde uygulanıyor.
   */
  const duvarUygula = () => {
    const w = oku(enYazi)
    const h = oku(boyYazi)
    const yeniEn = Number.isFinite(w) && w > 0 ? Math.min(40, Math.max(duvarEnAz, w)) : en
    const yeniBoy = Number.isFinite(h) && h > 0 ? Math.min(40, Math.max(duvarBoyAz, h)) : boy
    setEnYazi(yaz(yeniEn))
    setBoyYazi(yaz(yeniBoy))
    if (yeniEn !== en || yeniBoy !== boy) onDuvar?.(yeniEn, yeniBoy)
  }
  /*
   * HANGİ KUTU DEĞİŞTİYSE O KENAR.
   * Sol yazılırsa ekran sağa/sola o kadar kayıyor, sağ yazılırsa sağ kenardan
   * ölçülüyor; alt/üst da öyle. Ekranın ölçüsü sabit olduğu için karşı
   * kenarın boşluğu kendiliğinden güncelleniyor.
   */
  const konumUygula = (ad) => {
    if (!kap) return
    const v = oku(kYazi[ad])
    if (!Number.isFinite(v)) { setKYazi(bosluklar(konum)); return }
    const k = { ...konum }
    if (ad === 'sol') k.x = v
    else if (ad === 'sag') k.x = en - kap.w - v
    else if (ad === 'alt') k.y = v
    else if (ad === 'ust') k.y = boy - kap.h - v
    else if (ad === 'z') k.z = v
    const yeni = sigdir(k, kap, en, boy)
    elleRef.current = true
    setKonum(yeni)
    /* Yazılan yere bakılsın: izleme mesafesinden bakışta kamera ekranın karşısına geçiyor. */
    setKadrajSayac((n) => n + 1)
    /* Sınıra çekildiyse kutuda da sınır değeri görünsün. */
    setKYazi(bosluklar(yeni))
  }

  const asagi = (e) => {
    basRef.current = { x: e.clientX, y: e.clientY }
    suruklendiRef.current = false
  }
  const hareket = (e) => {
    const b = basRef.current
    if (!b) return
    if (!suruklendiRef.current && Math.hypot(e.clientX - b.x, e.clientY - b.y) > 6) suruklendiRef.current = true
    if (kip !== 'yuru' || !suruklendiRef.current || ekranTutulduRef.current) return
    const bakis = bakisRef.current
    bakis.yaw -= (e.clientX - b.x) * 0.0045
    bakis.pitch = Math.min(1.2, Math.max(-1.2, bakis.pitch - (e.clientY - b.y) * 0.0045))
    basRef.current = { x: e.clientX, y: e.clientY }
  }
  /*
   * GEREKTİĞİNDE OTOMATİK YAN DUVAR.
   *
   * L köşeye oturunca o köşenin yan duvarı, U'da ikisi kendiliğinden
   * açılıyor; derinliği kanadın sığacağı kadar. Kullanıcı düğmeyle
   * kapatabiliyor — kapattığı duvarı program, şekil değişmedikçe yeniden
   * açmıyor. Şekil düzleşince yalnızca PROGRAMIN açtığı duvarlar kapanıyor;
   * kullanıcının kendi açtıkları yerinde kalıyor.
   */
  const gerekenKose = kap?.kose || null
  const kanatDerin = kap?.d || 0
  useEffect(() => {
    if (!ORTAM_ACIK) return
    const ister = { sol: gerekenKose === 'sol' || gerekenKose === 'iki', sag: gerekenKose === 'sag' || gerekenKose === 'iki' }
    const otoDerin = Math.round(Math.max(2, kanatDerin + 0.6) * 100) / 100
    for (const [taraf, ata] of [['sol', setSol], ['sag', setSag]]) {
      if (ister[taraf]) {
        otoAcikRef.current[taraf] = true
        ata((o) => ({ acik: true, derin: Math.max(o.derin, otoDerin) }))
        setDerinYazi((o) => ({ ...o, [taraf]: yaz(Math.max(oku(o[taraf]) || 0, otoDerin)) }))
      } else if (otoAcikRef.current[taraf]) {
        otoAcikRef.current[taraf] = false
        ata((o) => ({ ...o, acik: false }))
      }
    }
  }, [gerekenKose, kanatDerin])

  const yanDegistir = (taraf) => {
    /* Kullanıcının kararı: artık bu duvar programın değil. */
    otoAcikRef.current[taraf] = false
    ;(taraf === 'sol' ? setSol : setSag)((o) => ({ ...o, acik: !o.acik }))
  }
  const derinUygula = (taraf) => {
    const v = oku(derinYazi[taraf])
    const yeni = Number.isFinite(v) && v > 0 ? Math.min(20, Math.max(0.3, v)) : (taraf === 'sol' ? sol : sag).derin
    setDerinYazi((o) => ({ ...o, [taraf]: yaz(yeni) }))
    ;(taraf === 'sol' ? setSol : setSag)((o) => ({ ...o, derin: yeni }))
  }

  const yukari = () => {
    basRef.current = null
    setTimeout(() => { suruklendiRef.current = false }, 0)
  }
  const padTut = (yon, acik) => (e) => {
    e.preventDefault()
    tuslarRef.current[yon] = acik
  }

  const sigmiyor = kap && (kap.w > en + 0.005 || kap.h > boy + 0.005)

  const kutuSinifi = 'w-20 rounded border border-white/20 bg-transparent px-2 py-1.5 text-right text-[14px] tabular-nums'

  return (
    <div className="fixed inset-0 z-[120] flex flex-col bg-[#0d1117] text-neutral-100">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/10 px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={onKapat}
          aria-label={t('sanal.kapat')}
          className="rounded-lg px-2 py-1 text-[22px] leading-none text-neutral-400 hover:bg-white/10"
        >
          ×
        </button>
        <b className="text-[16px] font-semibold">{t('mekan.sanal')}</b>
        <div className={`ml-auto items-center gap-1 rounded-full bg-white/10 p-1 ${ORTAM_ACIK ? 'flex' : 'hidden'}`}>
          {[
            { k: 'don', e: t('sanal.don') },
            { k: 'yuru', e: t('sanal.yuru') },
          ].map((x) => (
            <button
              key={x.k}
              type="button"
              onClick={() => setKip(x.k)}
              className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                kip === x.k ? 'bg-sky-600 text-white' : 'text-neutral-300 hover:text-white'
              }`}
            >
              {x.e}
            </button>
          ))}
        </div>
        <span className="rounded-full bg-white/10 px-3 py-1.5 text-[13px] tabular-nums">
          {t('sanal.mesafe')}: <b>{mesafe > 0 ? cm(mesafe) : '—'} cm</b>
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div
          className="relative min-h-0 flex-1 touch-none"
          onPointerDown={asagi}
          onPointerMove={hareket}
          onPointerUp={yukari}
          onPointerLeave={yukari}
        >
          <Canvas
            shadows
            dpr={[1, 1.8]}
            camera={{ fov: FOV, near: 0.05, far: 300, position: [0, GOZ_YUKSEKLIGI, 6] }}
            style={{ cursor: kip === 'yuru' ? 'grab' : 'default' }}
          >
            <Sahne
              t={t}
              duvarEn={en}
              duvarBoy={boy}
              urun={urun}
              konum={konum}
              kap={kap}
              kip={kip}
              bakis={bakisKipi}
              izlemeM={izlemeM}
              insanGoster={insanGoster}
              olcuGoster={olcuGoster}
              tuslarRef={tuslarRef}
              bakisRef={bakisRef}
              konumRef={konumRef}
              onTikla={tiklandi}
              onOlcu={setKap}
              koseTipi={koseTipi}
              koseTaraf={koseTaraf}
              sol={sol}
              sag={sag}
              tavan={tavan}
              onMesafe={setMesafe}
              onKonum={(k) => {
                elleRef.current = true
                setKonum(k)
              }}
              suruklendiRef={suruklendiRef}
              ekranTutulduRef={ekranTutulduRef}
              kadrajSayac={kadrajSayac}
            />
          </Canvas>

          <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-black/55 px-3.5 py-1.5 text-[12.5px] text-neutral-200">
            {kip === 'yuru' ? t('sanal.ipucuYuru') : t('sanal.ipucuDon')}
          </div>

          {/* Sahnenin üstündeki hızlı düğmeler. */}
          <div className="absolute left-3 top-3 flex flex-col gap-1.5">
            {ORTAM_ACIK && (
              <button
                type="button"
                onClick={() => setInsanGoster((a) => !a)}
                aria-pressed={insanGoster}
                className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold shadow transition-colors ${
                  insanGoster ? 'bg-sky-600 text-white hover:bg-sky-500' : 'bg-black/60 text-neutral-200 hover:bg-black/75'
                }`}
              >
                {insanGoster ? t('sanal.insanGizle') : t('sanal.insanGoster')}
              </button>
            )}
            {kip === 'don' && (
              <>
                <button
                  type="button"
                  onClick={() => setOlcuGoster((a) => !a)}
                  aria-pressed={olcuGoster}
                  className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold shadow transition-colors ${
                    olcuGoster ? 'bg-sky-600 text-white hover:bg-sky-500' : 'bg-black/60 text-neutral-200 hover:bg-black/75'
                  }`}
                >
                  {olcuGoster ? t('sanal.olcuGizle') : t('sanal.olcuGoster')}
                </button>
                {/* Bakış: seçili olana yeniden basmak kamerayı o görünüme geri getiriyor. */}
                {[
                  { k: 'mesafe', e: t('sanal.mesafedenBak') },
                  { k: 'duvar', e: t('sanal.tumDuvar') },
                ].map((x) => (
                  <button
                    key={x.k}
                    type="button"
                    onClick={() => {
                      setBakisKipi(x.k)
                      setKadrajSayac((n) => n + 1)
                    }}
                    aria-pressed={bakisKipi === x.k}
                    className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold shadow transition-colors ${
                      bakisKipi === x.k ? 'bg-sky-600 text-white hover:bg-sky-500' : 'bg-black/60 text-neutral-200 hover:bg-black/75'
                    }`}
                  >
                    {x.e}
                  </button>
                ))}
              </>
            )}
          </div>

          {kip === 'yuru' && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 select-none">
              <div className="grid grid-cols-3 gap-1.5">
                <span />
                <PadDugmesi yon="ileri" tut={padTut}>▲</PadDugmesi>
                <span />
                <PadDugmesi yon="sol" tut={padTut}>◀</PadDugmesi>
                <PadDugmesi yon="geri" tut={padTut}>▼</PadDugmesi>
                <PadDugmesi yon="sag" tut={padTut}>▶</PadDugmesi>
              </div>
            </div>
          )}
        </div>

        <aside className="shrink-0 overflow-y-auto border-t border-white/10 p-4 lg:w-80 lg:border-l lg:border-t-0">
          {/* Duvar */}
          <h3 className="m-0 mb-2 text-[14px] font-semibold">{t('sanal.duvar')}</h3>
          <div className="mb-1 rounded-lg border border-white/10 p-3">
            {[
              { etiket: t('sanal.duvarEn'), deger: enYazi, ata: setEnYazi },
              { etiket: t('sanal.duvarBoy'), deger: boyYazi, ata: setBoyYazi },
            ].map((k) => (
              <label key={k.etiket} className="mb-2 flex items-center gap-2 last:mb-0">
                <span className="flex-1 text-[13px] text-neutral-300">{k.etiket}</span>
                <input
                  value={k.deger}
                  onChange={(e) => k.ata(e.target.value)}
                  onBlur={duvarUygula}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                  inputMode="decimal"
                  className={kutuSinifi}
                />
                <span className="text-[12px] text-neutral-500">m</span>
              </label>
            ))}
          </div>
          <p className="m-0 mb-3 text-[11.5px] text-neutral-500">{t('sanal.duvarNot')}</p>

          {/*
            YAN DUVARLAR KALDIRILABİLİR.
            Oda iki yan duvarla açılıyor; kullanıcı istemediği tarafı
            kapatabiliyor. Derinlik odanınki (izleme mesafesine göre), tavan
            ve zemin hep var — ayarları yalnızca ORTAM_ACIK'ta görünüyor.
          */}
          {ODA_ACIK && !ORTAM_ACIK && (
            <div className="mb-4 rounded-lg border border-white/10 p-3">
              {[
                { ad: 'sol', etiket: t('sanal.solYan'), d: sol },
                { ad: 'sag', etiket: t('sanal.sagYan'), d: sag },
              ].map((y) => (
                <div key={y.ad} className="mb-2 flex items-center gap-2 last:mb-0">
                  <span className="flex-1 text-[13px] text-neutral-300">{y.etiket}</span>
                  <AcKapa acik={y.d.acik} onClick={() => yanDegistir(y.ad)} t={t} />
                </div>
              ))}
            </div>
          )}
          {/* Yan duvarlar ve tavan — ortam kapalıyken gösterilmiyor. */}
          {ORTAM_ACIK && (<>
          <div className="mb-1 rounded-lg border border-white/10 p-3">
            {[
              { ad: 'sol', etiket: t('sanal.solYan'), d: sol },
              { ad: 'sag', etiket: t('sanal.sagYan'), d: sag },
            ].map((y) => (
              <div key={y.ad} className="mb-2.5">
                <div className="flex items-center gap-2">
                  <span className="flex-1 text-[13px] text-neutral-300">{y.etiket}</span>
                  <AcKapa acik={y.d.acik} onClick={() => yanDegistir(y.ad)} t={t} />
                </div>
                {y.d.acik && (
                  <label className="mt-1.5 flex items-center gap-2 pl-3">
                    <span className="flex-1 text-[12px] text-neutral-400">{t('sanal.derinlik')}</span>
                    <input
                      value={derinYazi[y.ad]}
                      onChange={(e) => setDerinYazi((o) => ({ ...o, [y.ad]: e.target.value }))}
                      onBlur={() => derinUygula(y.ad)}
                      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                      inputMode="decimal"
                      className={kutuSinifi}
                    />
                    <span className="text-[12px] text-neutral-500">m</span>
                  </label>
                )}
              </div>
            ))}
            <div className="flex items-center gap-2">
              <span className="flex-1 text-[13px] text-neutral-300">{t('sanal.tavan')}</span>
              <AcKapa acik={tavan} onClick={() => setTavan((a) => !a)} t={t} />
            </div>
          </div>
          <p className="m-0 mb-4 text-[11.5px] text-neutral-500">{t('sanal.otoNot')}</p>
          </>)}

          {/* Ekranın konumu */}
          <h3 className="m-0 mb-1 text-[14px] font-semibold">{t('sanal.konum')}</h3>
          <p className="m-0 mb-2 text-[12px] text-neutral-400">{t('sanal.konumNot')}</p>
          <div className="mb-2 rounded-lg border border-white/10 p-3">
            <KonumSemasi duvarEn={en} duvarBoy={boy} kap={kap} konum={konum} />
            {[
              { ad: 'sol', etiket: t('sanal.bosluk_sol') },
              { ad: 'sag', etiket: t('sanal.bosluk_sag') },
              { ad: 'alt', etiket: t('sanal.bosluk_alt') },
              { ad: 'ust', etiket: t('sanal.bosluk_ust') },
              { ad: 'z', etiket: t('sanal.konumZ') },
            ].map((k) => (
              <label key={k.ad} className={`mb-2 flex items-center gap-2 last:mb-0 ${k.ad === 'z' ? 'border-t border-white/10 pt-2' : ''}`}>
                <span className="flex-1 text-[12.5px] leading-tight text-neutral-300">{k.etiket}</span>
                <input
                  value={kYazi[k.ad]}
                  onChange={(e) => setKYazi((o) => ({ ...o, [k.ad]: e.target.value }))}
                  onBlur={() => konumUygula(k.ad)}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                  inputMode="decimal"
                  disabled={!kap || ((k.ad === 'sol' || k.ad === 'sag') && !!kap?.kose)}
                  className={`${kutuSinifi} disabled:opacity-50`}
                />
                <span className="text-[12px] text-neutral-500">m</span>
              </label>
            ))}
          </div>
          {koseTipi === 'l' && (
            <div className="mb-3">
              <div className="mb-1.5 text-[12.5px] text-neutral-400">{t('sanal.koseHangi')}</div>
              <div className="flex gap-1.5">
                {[
                  { k: 'sol', e: t('sanal.koseSol') },
                  { k: 'sag', e: t('sanal.koseSag') },
                ].map((x) => (
                  <button
                    key={x.k}
                    type="button"
                    onClick={() => { setKoseTaraf(x.k); setKadrajSayac((n) => n + 1) }}
                    className={`flex-1 rounded-md border px-2 py-1.5 text-[12.5px] font-semibold ${
                      koseTaraf === x.k ? 'border-sky-500 bg-sky-500/15 text-sky-300' : 'border-white/15 text-neutral-400'
                    }`}
                  >
                    {x.e}
                  </button>
                ))}
              </div>
            </div>
          )}
          {koseTipi && kap && !kap.kose && (
            <p className="m-0 mb-3 rounded-lg bg-white/5 px-3 py-2 text-[12px] text-neutral-400">{t('sanal.koseYok')}</p>
          )}
          {/*
            U İKİ KÖŞEYE ANCAK DUVAR ONUN ENİNDEYSE OTURUR.
            Duvar ölçüsü kullanıcının: tasarım ekranında ne yazıyorsa o.
            Kendiliğinden değiştiren bir düğme vardı, kaldırıldı; yalnızca
            gereken sayı bilgi olarak yazıyor.
          */}
          {kap?.kose === 'iki' && Math.abs(kap.w - en) > 0.02 && (
            <p className="m-0 mb-3 rounded-lg bg-white/5 px-3 py-2 text-[12px] text-neutral-400">
              {t('sanal.uGenislik').replace('{m}', cm(kap.w))}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              elleRef.current = false
              if (kap) {
                setKonum((o) => ortadaKonum(kap, en, boy, o.z))
                setKadrajSayac((n) => n + 1)
              }
            }}
            className="mb-4 w-full rounded-full border border-white/20 px-4 py-2 text-[13px] font-semibold hover:border-white/50"
          >
            {t('sanal.ortala')}
          </button>

          {/* Ekranın ölçüsü */}
          <div className="rounded-lg bg-white/5 p-3 text-[12.5px] leading-relaxed text-neutral-400">
            {t('sanal.tasarim')}: <b className="text-neutral-200">{cm(enM)} × {cm(boyM)} cm</b>
            <br />
            {t('sanal.izlemeMesafesi')}: <b className="text-neutral-200">{cm(izlemeM)} cm</b>
            {kap && (Math.abs(kap.w - enM) > 0.02 || Math.abs(kap.h - boyM) > 0.02) && (
              <>
                <br />
                {t('sanal.duvardaKaplar')}: <b className="text-neutral-200">{cm(kap.w)} × {cm(kap.h)} cm</b>
              </>
            )}
          </div>
          {sigmiyor && (
            <p className="m-0 mt-3 rounded-lg bg-amber-500/15 px-3 py-2 text-[12px] text-amber-300">
              {t('sanal.sigmiyor')}
            </p>
          )}
        </aside>
      </div>
    </div>
  )
}

/* Açık / kapalı düğmesi — yan duvarlar ve tavan için. */
function AcKapa({ acik, onClick, t }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={acik}
      className={`min-w-[72px] rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
        acik ? 'bg-sky-600 text-white hover:bg-sky-500' : 'border border-white/20 text-neutral-400 hover:border-white/50'
      }`}
    >
      {acik ? t('sanal.acik') : t('sanal.kapali')}
    </button>
  )
}

function PadDugmesi({ yon, tut, children }) {
  return (
    <button
      type="button"
      onPointerDown={tut(yon, true)}
      onPointerUp={tut(yon, false)}
      onPointerLeave={tut(yon, false)}
      onPointerCancel={tut(yon, false)}
      className="h-11 w-11 rounded-lg bg-white/15 text-[14px] text-white backdrop-blur hover:bg-white/25 active:bg-sky-600"
    >
      {children}
    </button>
  )
}
