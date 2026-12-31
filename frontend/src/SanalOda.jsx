import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BackSide, Box3, CanvasTexture, Plane, Raycaster, RepeatWrapping, SRGBColorSpace, Vector2, Vector3 } from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Html, Lightformer, Line, OrbitControls } from '@react-three/drei'
import { CabinetGrid } from './Scene3D.jsx'
import { SANAL_ODA_COKLU_DUZEN } from './featureFlags.js'

/**
 * ═══════════════════════════════════════════════════════════════════════
 * SANAL MEKÂN — ÖLÇÜSÜ GİRİLEN DUVAR, ORTADA TASARIM, SAĞDA ÖZELLEŞTİRME.
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Rabia'nın tarifi (16 Aralık 2026): aydınlık sanal bir ortam, duvar ölçüsü
 * ayarlı, tasarım ortalanmış. Sağ panelde: sol/sağ duvar, zemin ve tavan
 * ekleme; duvar rengi; konum (sıfır dayama düğmeleri + boşluk ölçüleri);
 * ekranın tavana da takılabilmesi; isteğe bağlı tek satır X/Y/Z.
 * Eski pencere SanalMekan.jsx'te duruyor (bkz. featureFlags SANAL_ODA).
 *
 * TEK KONUM TANIMI. Nereye takılırsa takılsın ekran bir kutu ve konumu o
 * kutunun sol-alt-arka köşesi (metre):
 *   x — sol duvar hizasından, y — zeminden, z — arka duvardan.
 * Kullanıcı bir SAYI değil bir DAYAMA da seçebiliyor (sola sıfır, tavana
 * sıfır, ortada). Dayama saklandığı için duvar ölçüsü değişince ekran yine
 * sıfır ya da ortada kalıyor.
 */

const FOV = 42
const DUVAR_KALINLIK = 0.12
const GOZ = 1.6
const MIKNATIS = 0.06
const OLCU_RENGI = '#f37021'

const DUVAR_RENKLERI = ['#eceef1', '#ffffff', '#e9dfcf', '#b9bec6', '#3f454d', '#16181b', '#26385a', '#a7b8a3', '#b8745a']
const ZEMIN_RENKLERI = ['#c9b393', '#8d6b4b', '#d5d7da', '#8c9096', '#3a3d42']

/* Ekrandaki ölçüler santimetre. */
const cm = (v) => (Number.isFinite(v) ? String(Math.round(v * 100)) : '—')
const yaz = (v, b = 2) => (Number.isFinite(v) ? String(Number(v.toFixed(b))).replace('.', ',') : '')
const oku = (s) => Number(String(s).trim().replace(',', '.'))
const sinirla = (v, a, b) => Math.min(b, Math.max(a, v))

/* Pencere kapanıp açılınca oda ayarları kalsın (sayfa yenilenince sıfırlanır). */
let hatira = null
const VARSAYILAN = {
  yer: 'duvar',
  sol: false,
  sag: false,
  /* Açılışta yalnızca duvar ve tasarım var; zemin de isteyen eklesin (Rabia). */
  zemin: false,
  tavan: false,
  derin: null,
  duvarRengi: DUVAR_RENKLERI[0],
  zeminRengi: ZEMIN_RENKLERI[0],
  olcu: true,
  xyz: false,
  koseTaraf: 'sol',
  dayama: { x: { tip: 'orta' }, y: { tip: 'orta' }, z: { tip: 'bas' } },
}

/** Dayama → koordinat. bas: 0, son: karşı kenara sıfır, orta, serbest: yazılan sayı. */
function coz(d, alan, boyut) {
  const bos = alan - boyut
  if (bos <= 0) return d.tip === 'orta' ? bos / 2 : 0
  if (d.tip === 'orta') return bos / 2
  if (d.tip === 'son') return bos
  if (d.tip === 'serbest') return sinirla(d.v, 0, bos)
  return 0
}
/** Sürüklenen değer kenara ya da ortaya yakınsa dayamaya dönüşüyor. */
function dayamaBul(v, alan, boyut) {
  const bos = Math.max(0, alan - boyut)
  if (Math.abs(v - bos / 2) < MIKNATIS) return { tip: 'orta' }
  if (v < MIKNATIS) return { tip: 'bas' }
  if (v > bos - MIKNATIS) return { tip: 'son' }
  return { tip: 'serbest', v: Math.round(v * 100) / 100 }
}

/* ───────────────────────── oda ───────────────────────── */

function Yuzey({ konum, don, en, boy, renk, golge = true, parlak = 0 }) {
  /* Tek yüzlü: dışarıdan (arkasından) bakınca kaybolup odanın içini gösteriyor. */
  return (
    <mesh position={konum} rotation={don} receiveShadow={golge}>
      <planeGeometry args={[en, boy]} />
      {/* Işık yukarıdan geldiği için tavan karanlıkta kalıyor; kendi ışığı var. */}
      <meshStandardMaterial color={renk} roughness={0.95} emissive={renk} emissiveIntensity={parlak} />
    </mesh>
  )
}

/*
 * ZEMİN DOKUSU — tarayıcıda çizilen açık gri döşeme tahtaları. Seçilen zemin
 * rengiyle çarpılıyor; düz renk zemin kâğıt gibi duruyordu. Bir döşeme
 * karesi 2,4 × 2,4 m.
 */
const DOSEME_M = 2.4
function dosemeDokusu(en, derin) {
  const N = 1024
  const c = document.createElement('canvas')
  c.width = N
  c.height = N
  const g = c.getContext('2d')
  const sira = 12
  const bh = N / sira
  /* Sabit tohum: her açılışta aynı zemin. */
  let t = 7
  const rast = () => { t = (t * 16807) % 2147483647; return t / 2147483647 }
  for (let i = 0; i < sira; i++) {
    const kay = ((i * 5) % 12) / 12
    for (let j = -1; j < 2; j++) {
      const ton = 222 + Math.round(rast() * 26)
      g.fillStyle = `rgb(${ton},${ton},${ton})`
      const x = (j + kay) * N
      g.fillRect(x, i * bh, N, bh)
      g.strokeStyle = 'rgba(0,0,0,0.05)'
      g.lineWidth = 1
      for (let q = 0; q < 7; q++) {
        const y = (i + rast()) * bh
        g.beginPath()
        g.moveTo(x, y)
        g.bezierCurveTo(x + N * 0.3, y + 5, x + N * 0.6, y - 5, x + N, y)
        g.stroke()
      }
      g.fillStyle = 'rgba(0,0,0,0.22)'
      g.fillRect(x, i * bh, 2, bh)
    }
    g.fillStyle = 'rgba(0,0,0,0.2)'
    g.fillRect(0, i * bh, N, 1.6)
  }
  const doku = new CanvasTexture(c)
  doku.wrapS = RepeatWrapping
  doku.wrapT = RepeatWrapping
  doku.repeat.set(en / DOSEME_M, derin / DOSEME_M)
  doku.colorSpace = SRGBColorSpace
  doku.anisotropy = 8
  return doku
}

function Zemin({ x, en, derin, renk }) {
  const doku = useMemo(() => dosemeDokusu(en, derin), [en, derin])
  useEffect(() => () => doku.dispose(), [doku])
  return (
    <mesh position={[x, 0, derin / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[en, derin]} />
      <meshStandardMaterial color={renk} map={doku} roughness={0.8} />
    </mesh>
  )
}

function Oda({ en, boy, derin, ayar }) {
  const { sol, sag, zemin, tavan, duvarRengi, zeminRengi } = ayar
  /* Yan duvar yoksa zemin o tarafa biraz taşıyor: duvar boşlukta durmasın. */
  const tas = Math.max(0.6, en * 0.25)
  const zSol = -en / 2 - (sol ? 0 : tas)
  const zSag = en / 2 + (sag ? 0 : tas)
  /* Rabia: pervaz/süpürgelik çıkıntısı olmasın (boy 0 = çizilmiyor). */
  const supurgelik = 0
  return (
    <group>
      {/* Tıklamayı durduruyor: arkadan bakarken duvarın ardındaki ekran tutulmasın. */}
      <mesh
        position={[0, boy / 2, -DUVAR_KALINLIK / 2]}
        castShadow
        receiveShadow
        onPointerDown={(e) => e.stopPropagation()}
        onPointerOver={(e) => e.stopPropagation()}
      >
        <boxGeometry args={[en, boy, DUVAR_KALINLIK]} />
        <meshStandardMaterial color={duvarRengi} roughness={0.95} />
      </mesh>
      {sol && <Yuzey konum={[-en / 2, boy / 2, derin / 2]} don={[0, Math.PI / 2, 0]} en={derin} boy={boy} renk={duvarRengi} />}
      {sag && <Yuzey konum={[en / 2, boy / 2, derin / 2]} don={[0, -Math.PI / 2, 0]} en={derin} boy={boy} renk={duvarRengi} />}
      {tavan && <Yuzey konum={[0, boy, derin / 2]} don={[Math.PI / 2, 0, 0]} en={en} boy={derin} renk="#f4f5f7" golge={false} parlak={0.42} />}
      {zemin && (
        <>
          <Zemin x={(zSol + zSag) / 2} en={zSag - zSol} derin={derin} renk={zeminRengi} />
          {/* Süpürgelik: duvarın dibi okunsun. */}
          <Yuzey konum={[0, supurgelik / 2, 0.003]} don={[0, 0, 0]} en={en} boy={supurgelik} renk="#f7f8fa" />
          {sol && <Yuzey konum={[-en / 2 + 0.003, supurgelik / 2, derin / 2]} don={[0, Math.PI / 2, 0]} en={derin} boy={supurgelik} renk="#f7f8fa" />}
          {sag && <Yuzey konum={[en / 2 - 0.003, supurgelik / 2, derin / 2]} don={[0, -Math.PI / 2, 0]} en={derin} boy={supurgelik} renk="#f7f8fa" />}
        </>
      )}
    </group>
  )
}

/* ───────────────────────── ekran ───────────────────────── */

/*
 * EKRAN ÖLÇÜLEREK OTURUYOR. Geometri 3D görünümle aynı (CabinetGrid); düz,
 * kavisli, L ya da U, kutusu ölçülüp en arka noktası takıldığı yüzeye
 * değdiriliyor. L/U arka duvarda köşeyi sarıyor: döndürülüp her parçası bir
 * duvara yapışan açı aranıyor (bulunmazsa düz duvara asılıyor).
 */
function Ekran({ urun, konum, yer, onOlcu, onTut, koseTipi, koseTaraf }) {
  const disRef = useRef(null)
  const icRef = useRef(null)
  const donRef = useRef(null)
  const olcRef = useRef(true)
  const { gl } = useThree()
  const kutu = useMemo(() => new Box3(), [])
  const parca = useMemo(() => new Box3(), [])
  const anahtar = JSON.stringify([
    urun?.model?.id, urun?.model?.widthMm, urun?.model?.heightMm, urun?.model?.depthMm,
    urun?.cols, urun?.rows, urun?.screenType, urun?.curveAmount, urun?.lYon, urun?.grupTipi,
    (urun?.screens || []).map((s) => [s.id, s.cols, s.rows, s.type, s.yon, s.wm, s.hm]),
    koseTipi, koseTaraf,
  ])
  useEffect(() => { olcRef.current = true }, [anahtar])

  const koseyeOturt = (ic, don) => {
    const pay = 0.2
    let enIyi = null
    for (let derece = -90; derece <= 90; derece += 5) {
      const aci = (derece * Math.PI) / 180
      don.rotation.y = aci
      ic.updateWorldMatrix(true, true)
      kutu.setFromObject(ic)
      if (kutu.isEmpty() || kutu.max.z - kutu.min.z <= pay * 1.5) continue
      let ihlal = false
      ic.traverse((o) => {
        if (!o.isMesh || ihlal) return
        parca.setFromObject(o)
        if (parca.isEmpty()) return
        const solda = parca.max.x <= kutu.min.x + pay
        const sagda = parca.min.x >= kutu.max.x - pay
        const yan = koseTipi === 'u' ? solda || sagda : koseTaraf === 'sag' ? sagda : solda
        if (parca.max.z > kutu.min.z + pay && !yan) ihlal = true
      })
      if (!ihlal && (enIyi == null || Math.abs(aci) < Math.abs(enIyi))) enIyi = aci
    }
    don.rotation.y = enIyi ?? 0
    return enIyi
  }

  useFrame(() => {
    const dis = disRef.current
    const ic = icRef.current
    const don = donRef.current
    if (!olcRef.current || !dis || !ic || !don) return
    /* Ölçüm dönmemiş hâlde: tavandayken de en/boy/derinlik aynı çıksın. */
    const eskiKonum = dis.position.clone()
    const eskiDon = dis.rotation.x
    dis.position.set(0, 0, 0)
    dis.rotation.x = 0
    ic.position.set(0, 0, 0)
    don.rotation.y = 0
    dis.updateWorldMatrix(true, true)
    kutu.setFromObject(ic)
    /* İçerik dokusu gelene kadar kutu boş olabiliyor; sonraki karede yine bakılıyor. */
    if (!kutu.isEmpty()) {
      const oturdu = koseTipi ? koseyeOturt(ic, don) : null
      ic.updateWorldMatrix(true, true)
      kutu.setFromObject(ic)
      ic.position.set(-(kutu.min.x + kutu.max.x) / 2, -(kutu.min.y + kutu.max.y) / 2, -kutu.min.z + 0.004)
      olcRef.current = false
      /* Ekran duvara ve zemine gölge düşürsün: yoksa yapıştırma gibi duruyor. */
      ic.traverse((o) => { if (o.isMesh) o.castShadow = true })
      onOlcu({
        w: kutu.max.x - kutu.min.x,
        h: kutu.max.y - kutu.min.y,
        d: kutu.max.z - kutu.min.z,
        kose: oturdu == null ? null : koseTipi === 'u' ? 'iki' : koseTaraf,
      })
    }
    dis.position.copy(eskiKonum)
    dis.rotation.x = eskiDon
  })

  const egim = yer === 'tavan' ? Math.PI / 2 : yer === 'zemin' ? -Math.PI / 2 : 0
  return (
    <group
      ref={disRef}
      position={konum}
      rotation={[egim, 0, 0]}
      onPointerDown={onTut}
      onPointerOver={(e) => { e.stopPropagation(); gl.domElement.style.cursor = 'grab' }}
      onPointerOut={() => { gl.domElement.style.cursor = '' }}
    >
      <group ref={icRef}>
        <group ref={donRef}>
          <CabinetGrid {...urun} />
        </group>
      </group>
    </group>
  )
}

/* ───────────────────────── sahnedeki ölçüler ───────────────────────── */

function Olcu({ a, b, metin, renk = OLCU_RENGI, kaydir = null }) {
  return (
    <group>
      <Line points={[a, b]} color={renk} lineWidth={1.6} />
      <Html position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} center zIndexRange={[10, 0]}>
        <div
          style={{
            background: renk, color: '#fff', font: '600 11.5px Poppins, system-ui', padding: '1px 7px',
            borderRadius: 6, whiteSpace: 'nowrap', pointerEvents: 'none',
            /* Kısa ölçülerin etiketi çizginin yanına: duvar ölçüsüyle üst üste binmesin. */
            transform: kaydir ? `translate(${kaydir[0]}px, ${kaydir[1]}px)` : undefined,
          }}
        >
          {metin}
        </div>
      </Html>
    </group>
  )
}

function Olculer({ en, boy, derin, k, b, yer, solVar, tavanVar }) {
  /* Duvarın arkasından bakınca boşluk ölçüleri duvarın içinden görünmesin. */
  const [arkada, setArkada] = useState(false)
  useFrame(({ camera }) => {
    const a = camera.position.z < -DUVAR_KALINLIK
    if (a !== arkada) setArkada(a)
  })
  const sol = -en / 2
  const x0 = sol + k.x
  const x1 = x0 + b.x
  const cx = (x0 + x1) / 2
  const cy = k.y + b.y / 2
  const cz = k.z + b.z / 2
  const m = (v) => `${cm(v)} cm`
  const gri = '#5b6472'
  const dis = Math.max(0.08, Math.min(en, boy) * 0.05)
  const ustY = tavanVar ? boy - 0.02 : boy + dis
  const solX = solVar ? sol + 0.02 : sol - dis
  const onZ = 0.015
  const yatik = yer === 'tavan' || yer === 'zemin'
  /* Boşluklar ekranın durduğu düzlemde: duvarda z sabit, tavanda/zeminde y. */
  const y = yatik ? (yer === 'tavan' ? boy - 0.01 : 0.01) : cy
  const z = yatik ? cz : Math.max(0.012, k.z)
  const l = [
    { ad: 'sol', v: k.x, a: [sol, y, z], b: [x0, y, z] },
    { ad: 'sag', v: en - k.x - b.x, a: [x1, y, z], b: [en / 2, y, z] },
    ...(yatik
      ? [
          { ad: 'arka', v: k.z, a: [cx, y, 0], b: [cx, y, k.z] },
          { ad: 'on', v: derin - k.z - b.z, a: [cx, y, k.z + b.z], b: [cx, y, derin] },
        ]
      : [
          { ad: 'alt', v: k.y, a: [cx, 0, z], b: [cx, k.y, z] },
          { ad: 'ust', v: boy - k.y - b.y, a: [cx, k.y + b.y, z], b: [cx, boy, z] },
        ]),
  ].filter((p) => p.v > 0.015)
  return (
    <group>
      {!arkada &&
        l.map((p) => (
          <Olcu
            key={p.ad}
            a={p.a}
            b={p.b}
            metin={m(p.v)}
            kaydir={p.v < 0.35 ? (p.ad === 'sol' || p.ad === 'sag' ? [0, 16] : [p.ad === 'ust' || p.ad === 'arka' ? 46 : -46, 0]) : null}
          />
        ))}
      {!arkada && !yatik && k.z > 0.03 && <Olcu a={[x1 + 0.03, k.y, 0]} b={[x1 + 0.03, k.y, k.z]} metin={m(k.z)} />}
      {/* Duvarın kendi ölçüsü: dışında; o yanda duvar/tavan varsa iç kenarda. */}
      <Olcu a={[sol, ustY, onZ]} b={[en / 2, ustY, onZ]} metin={m(en)} renk={gri} kaydir={[0, -8]} />
      <Olcu a={[solX, 0, onZ]} b={[solX, boy, onZ]} metin={m(boy)} renk={gri} />
    </group>
  )
}

/* ───────────────────────── sahne ───────────────────────── */

function Sahne({
  en, boy, derin, ayar, urun, k, b, kap, koyu, gorunum, sayac, izlemeM, koseTipi, onOlcu, onKonum,
}) {
  const { camera, size, gl } = useThree()
  const kontrolRef = useRef(null)
  const tutRef = useRef(false)
  /* Kurulan bakışın merkezi ve uzaklığı (bkz. ODA KADRAJDAN KAÇMIYOR). */
  const merkezRef = useRef(null)
  const [enUzak, setEnUzak] = useState(50)
  const { yer } = ayar
  const yatik = yer === 'tavan' || yer === 'zemin'
  const oran = size.width / Math.max(1, size.height)
  /* Kutunun ortası ve takılma noktası. */
  const orta = useMemo(
    () => [-en / 2 + k.x + b.x / 2, k.y + b.y / 2, k.z + b.z / 2],
    [en, k.x, k.y, k.z, b.x, b.y, b.z],
  )
  const konum =
    yer === 'tavan' ? [orta[0], k.y + b.y, orta[2]] : yer === 'zemin' ? [orta[0], k.y, orta[2]] : [orta[0], orta[1], k.z]

  /*
   * KAMERA ODAYA BAKIYOR, EKRANI KOVALAMIYOR. Ekranın yeri değişince kadraj
   * da kayıyor, duvar görüntüden çıkıyordu. Artık yalnızca görünüm, ölçü ya
   * da takılma yeri değişince kuruluyor; duvarın tamamı sığıyor. Ekrana
   * yaklaşmak için tekerlek farenin gösterdiği yere yakınlaştırıyor.
   * Yalnızca "İzleme mesafesinden" bakış ekranın karşısında duruyor.
   */
  useEffect(() => {
    const izle = gorunum === 'izleme' && !yatik
    const [hx, hy, hz] = izle
      ? orta
      : [0, yer === 'tavan' ? boy : yer === 'zemin' ? 0 : boy * 0.44, yer === 'duvar' ? 0 : derin / 2]
    const tanV = Math.tan((FOV * Math.PI) / 360)
    const tanH = tanV * Math.max(0.3, oran)
    /*
     * TASARIMIN TAMAMI SIĞIYOR.
     * Kadraj duvarın yanında tasarımın taştığı yeri ve dışarıdaki ölçü
     * etiketlerini de alıyor; tasarımın öne çıkan derinliği uzaklığa ekleniyor.
     */
    const tx0 = -en / 2 + k.x
    const tx1 = tx0 + b.x
    const etiketPay = Math.max(0.08, Math.min(en, boy) * 0.05) + 0.12
    const yatay = (Math.max(en / 2, Math.abs(tx0), Math.abs(tx1)) + etiketPay) * 1.16
    /* Göz hizası: duvarın ortası kadrajın biraz üstünde, alttaki düğmelerden uzakta. */
    const ustSinir = Math.max(boy, k.y + b.y) + etiketPay
    const dikey = Math.max(ustSinir - boy * 0.44, boy * 0.44 + 0.1) * 1.25
    const u = Math.max(dikey / tanV, yatay / tanH) * 1.06 + (yer === 'duvar' ? Math.max(0, k.z + b.z) : 0)
    camera.fov = FOV
    if (yer === 'tavan' && gorunum !== 'kose') {
      /* Odada durup başını kaldıran biri. */
      const goz = Math.min(GOZ, boy * 0.35)
      const uz = Math.max((boy - goz) * 1.15, derin * 0.62, (en * 0.45) / tanH)
      camera.position.set(hx, goz, hz + uz)
      camera.fov = 58
    } else if (yer === 'zemin' && gorunum !== 'kose') {
      const uz = Math.max((en * 0.55) / tanH, (derin * 0.5) / tanV)
      camera.position.set(hx, uz * 0.8, hz + uz * 0.75)
    } else if (gorunum === 'kose') {
      const uz = yatik ? Math.max(u, derin * 1.15) : u * 1.08
      /* Tavan açıkken altından bakılıyor; üstten bakınca tavan görünmüyor. */
      const goz = yer === 'tavan' ? boy * 0.3 : ayar.tavan && yer !== 'zemin' ? Math.min(hy, boy * 0.6) : hy + uz * 0.2
      /* Sağ köşeyi saran L'ye soldan bakılıyor; sağdan arkası görünüyordu. */
      const taraf = koseTipi === 'l' && ayar.koseTaraf === 'sag' ? -1 : 1
      camera.position.set(hx + taraf * uz * 0.55, goz, hz + uz * 0.82)
    } else if (izle) {
      const uz = Math.max(0.6, izlemeM)
      /*
       * YALNIZCA Z (Rabia, 28 Ara 2026): izleme mesafesi kameranın yalnızca
       * duvardan uzaklığını belirliyor. Görüş açısı sabit (FOV); eskiden
       * mesafeye göre daraltılıyordu ve görüntü çok uzaktan, teleobjektifle
       * bakılıyormuş gibi duruyordu.
       */
      camera.position.set(hx, boy > GOZ ? GOZ : hy, k.z + b.z + uz)
    } else {
      camera.position.set(hx, hy, yer === 'asili' ? Math.max(u, derin + 0.5) : u)
    }
    /* Uzaktan: aynı yön, iki buçuk kat uzaktan. */
    if (gorunum === 'uzak') camera.position.sub(new Vector3(hx, hy, hz)).multiplyScalar(2.5).add(new Vector3(hx, hy, hz))
    camera.updateProjectionMatrix()
    const c = kontrolRef.current
    if (c) {
      c.target.set(hx, hy, hz)
      c.update()
    }
    setEnUzak(camera.position.distanceTo({ x: hx, y: hy, z: hz }) * (gorunum === 'uzak' ? 2 : 5))
    merkezRef.current = { x: hx, y: hy, z: hz, uzak: Math.hypot(camera.position.x - hx, camera.position.y - hy, camera.position.z - hz) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gorunum, sayac, en, boy, derin, yer, oran, !!kap, ayar.tavan, ayar.koseTaraf, gorunum === 'izleme' && !tutRef.current ? orta : null])

  /*
   * ODA KADRAJDAN KAÇMIYOR. Bakılan nokta kurulan merkezden ancak
   * yakınlaştıkça ayrılabiliyor (tekerlek farenin gösterdiği yere gidiyor);
   * uzaklaşınca kendiliğinden ortaya dönüyor.
   */
  useFrame(() => {
    const c = kontrolRef.current
    const m = merkezRef.current
    if (c && m) {
      const pay = Math.max(0, 1 - camera.position.distanceTo(c.target) / m.uzak)
      const dx = sinirla(c.target.x, m.x - en * 0.5 * pay, m.x + en * 0.5 * pay) - c.target.x
      const dy = sinirla(c.target.y, m.y - boy * 0.5 * pay, m.y + boy * 0.5 * pay) - c.target.y
      const dz = sinirla(c.target.z, m.z - derin * 0.5 * pay, m.z + derin * 0.5 * pay) - c.target.z
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 1e-5) {
        c.target.x += dx
        c.target.y += dy
        c.target.z += dz
        camera.position.x += dx
        camera.position.y += dy
        camera.position.z += dz
      }
    }
  })

  /* SÜRÜKLEME: fareden ışın, ekranın durduğu düzlemle kesişim. */
  const arac = useMemo(() => ({ isin: new Raycaster(), duzlem: new Plane(), ndc: new Vector2(), p: new Vector3() }), [])
  const nokta = (o) => {
    const r = gl.domElement.getBoundingClientRect()
    arac.ndc.set(((o.clientX - r.left) / r.width) * 2 - 1, 1 - ((o.clientY - r.top) / r.height) * 2)
    arac.isin.setFromCamera(arac.ndc, camera)
    return arac.isin.ray.intersectPlane(arac.duzlem, arac.p)
  }
  const tut = (e) => {
    if (!kap) return
    e.stopPropagation()
    if (yatik) arac.duzlem.set(new Vector3(0, 1, 0), -e.point.y)
    else arac.duzlem.set(new Vector3(0, 0, 1), -e.point.z)
    const p = nokta(e.nativeEvent)
    if (!p) return
    const fark = { x: p.x - k.x, y: p.y - k.y, z: p.z - k.z }
    const bas = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY }
    let oynadi = false
    tutRef.current = true
    if (kontrolRef.current) kontrolRef.current.enabled = false
    gl.domElement.style.cursor = 'grabbing'
    const tasi = (o) => {
      /* Titreyen bir tıklama ekranı yerinden oynatmasın. */
      if (!oynadi && Math.hypot(o.clientX - bas.x, o.clientY - bas.y) < 4) return
      oynadi = true
      const q = nokta(o)
      if (!q) return
      onKonum({
        ...(kap.kose ? {} : { x: dayamaBul(q.x - fark.x, en, b.x) }),
        ...(yatik ? { z: dayamaBul(q.z - fark.z, derin, b.z) } : { y: dayamaBul(q.y - fark.y, boy, b.y) }),
      })
    }
    const birak = () => {
      window.removeEventListener('pointermove', tasi)
      window.removeEventListener('pointerup', birak)
      window.removeEventListener('pointercancel', birak)
      tutRef.current = false
      if (kontrolRef.current) kontrolRef.current.enabled = true
      gl.domElement.style.cursor = ''
    }
    window.addEventListener('pointermove', tasi)
    window.addEventListener('pointerup', birak)
    window.addEventListener('pointercancel', birak)
  }

  /*
   * U'nun yan duvarları: yalnızca Duvarda, köşe sarılınca ('iki') ve U oda
   * duvarlarına değmiyorsa. Oda yan duvarıyla aynı yere düşen çizilmiyor.
   */
  const nisDuvarlari = (() => {
    if (!SANAL_ODA_COKLU_DUZEN || yer !== 'duvar' || koseTipi !== 'u' || kap?.kose !== 'iki') return []
    const ekr = Array.isArray(urun?.screens) ? urun.screens : []
    const ucEn = (s) => (Number(s?.duvar?.en) > 0 ? Number(s.duvar.en) : 0)
    const solX = orta[0] - b.x / 2 - DUVAR_KALINLIK / 2
    const sagX = orta[0] + b.x / 2 + DUVAR_KALINLIK / 2
    const liste = []
    if (!(ayar.sol && Math.abs(solX + en / 2 + DUVAR_KALINLIK / 2) < 0.03) && solX > -en / 2)
      liste.push({ key: 'sol', x: solX, boy: Math.min(derin, Math.max(b.z, ucEn(ekr[0]))) })
    if (!(ayar.sag && Math.abs(sagX - en / 2 - DUVAR_KALINLIK / 2) < 0.03) && sagX < en / 2)
      liste.push({ key: 'sag', x: sagX, boy: Math.min(derin, Math.max(b.z, ucEn(ekr[ekr.length - 1]))) })
    return liste
  })()

  const buyuk = Math.max(en, boy, derin)
  return (
    <>
      <color attach="background" args={[koyu ? '#1b2028' : '#c8d0da']} />
      {/* Stüdyo ışığı: dışarıdan dosya indirmiyor, hep aynı sonucu veriyor. */}
      <Environment resolution={64} frames={1} environmentIntensity={0.42}>
        <mesh scale={50}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshBasicMaterial color="#c9ced6" side={BackSide} />
        </mesh>
        <Lightformer intensity={2} position={[0, 6, 6]} scale={[12, 4, 1]} />
      </Environment>
      <hemisphereLight args={['#ffffff', '#d9d2c8', 0.95]} />
      <directionalLight
        position={[buyuk * 0.5, boy + buyuk * 0.9, buyuk * 1.05]}
        intensity={1.75}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={6}
        shadow-camera-left={-buyuk}
        shadow-camera-right={buyuk}
        shadow-camera-top={buyuk}
        shadow-camera-bottom={-buyuk}
        shadow-camera-near={0.1}
        shadow-camera-far={buyuk * 5}
      />
      <Oda en={en} boy={boy} derin={derin} ayar={ayar} />
      <Ekran urun={urun} konum={konum} yer={yer} onOlcu={onOlcu} onTut={tut} koseTipi={koseTipi} koseTaraf={ayar.koseTaraf} />
      {/*
        U'NUN YAN EKRANLARI KENDİ DUVARINA YASLI (bkz. SANAL_ODA_COKLU_DUZEN).
        U arka duvarın ortasına oturuyor; oda duvardan genişse yan ekranlar
        boşlukta duruyordu. Her yan ekranın arkasına, arka duvardan başlayıp
        tavana kadar çıkan kendi duvarı çiziliyor. Boyu yan ekranın kendi
        duvar ölçüsü (yoksa ekranın derinliği kadar).
      */}
      {nisDuvarlari.map((n) => (
        <mesh key={n.key} position={[n.x, boy / 2, n.boy / 2]} castShadow receiveShadow>
          <boxGeometry args={[DUVAR_KALINLIK, boy, n.boy]} />
          <meshStandardMaterial color={ayar.duvarRengi} roughness={0.95} />
        </mesh>
      ))}
      {/* Askı telleri: ekranın üstünden tavana. */}
      {yer === 'asili' && boy - k.y - b.y > 0.02 && [-0.32, 0.32].map((o) => (
        <mesh key={o} position={[orta[0] + b.x * o, (k.y + b.y + boy) / 2, orta[2]]}>
          <cylinderGeometry args={[0.006, 0.006, boy - k.y - b.y, 8]} />
          <meshStandardMaterial color="#3b4048" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      {ayar.olcu && kap && <Olculer en={en} boy={boy} derin={derin} k={k} b={b} yer={yer} solVar={ayar.sol} tavanVar={ayar.tavan} />}
      <OrbitControls
        ref={kontrolRef}
        enableDamping={false}
        enablePan={false}
        zoomToCursor
        minDistance={0.5}
        maxDistance={enUzak}
        /* Dönüş serbest: her yönden, arkadan ve alttan da bakılabiliyor (Rabia). */
        minPolarAngle={0}
        maxPolarAngle={Math.PI}
        rotateSpeed={0.6}
      />
    </>
  )
}

/* ───────────────────────── panel parçaları ───────────────────────── */

/* Sayı yazılırken değil Enter'da ya da kutudan çıkınca uygulanıyor. */
function Sayi({ etiket, deger, onBitir, kapali = false, dar = false, metre = false }) {
  const [yazi, setYazi] = useState(null)
  /* Yalnız duvar ölçüsü metre; diğer alanlar cm yazılıp metreye çevriliyor. */
  const kat = metre ? 1 : 100
  const bitir = () => {
    if (yazi == null) return
    const v = oku(yazi)
    if (yazi.trim() !== '' && Number.isFinite(v)) onBitir(v / kat)
    setYazi(null)
  }
  return (
    <label className={`flex min-w-0 flex-1 ${dar ? 'items-center gap-1.5' : 'flex-col gap-1'}`}>
      <span className={`text-[12px] leading-tight text-neutral-500 dark:text-neutral-400 ${dar ? 'font-semibold' : ''}`}>{etiket}</span>
      <span className="flex min-w-0 items-center rounded-lg border border-neutral-300 bg-white px-2 focus-within:border-brand dark:border-[#39414f] dark:bg-[#121821]">
        <input
          value={yazi ?? (metre ? yaz(deger) : cm(deger))}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setYazi(e.target.value)}
          onBlur={bitir}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          inputMode="decimal"
          disabled={kapali}
          className="w-full min-w-0 bg-transparent py-1.5 text-[14px] tabular-nums text-neutral-800 outline-none disabled:opacity-45 dark:text-neutral-100"
        />
        <span className="text-[12px] text-neutral-400">{metre ? 'm' : 'cm'}</span>
      </span>
    </label>
  )
}

function Dugme({ secili, onClick, children, kapali = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={kapali}
      aria-pressed={!!secili}
      className={`min-h-[36px] flex-1 rounded-lg border px-2 py-1.5 text-[12.5px] font-semibold leading-tight transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        secili
          ? 'border-brand bg-brand text-white'
          : 'border-neutral-300 bg-white text-neutral-600 hover:border-brand dark:border-[#39414f] dark:bg-[#1b212b] dark:text-neutral-300'
      }`}
    >
      {children}
    </button>
  )
}

function Bolum({ baslik, children }) {
  return (
    <section className="border-b border-neutral-200 px-4 py-3.5 dark:border-[#2c333f]">
      <h3 className="m-0 mb-2 text-[14px] font-semibold text-neutral-800 dark:text-neutral-100">{baslik}</h3>
      {children}
    </section>
  )
}

function Renkler({ liste, deger, onSec, etiket }) {
  const ozel = !liste.includes(deger)
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label={etiket}>
      {liste.map((r) => (
        <button
          key={r}
          type="button"
          onClick={() => onSec(r)}
          aria-label={r}
          aria-pressed={deger === r}
          style={{ background: r }}
          className={`h-[26px] w-[26px] rounded-full border ${
            deger === r ? 'border-white ring-2 ring-brand' : 'border-neutral-300 dark:border-[#4a5363]'
          }`}
        />
      ))}
      {/* İstenen herhangi bir renk. */}
      <label
        title={etiket}
        style={{ background: ozel ? deger : 'conic-gradient(#f87171,#fbbf24,#34d399,#60a5fa,#c084fc,#f87171)' }}
        className={`relative h-[26px] w-[26px] cursor-pointer overflow-hidden rounded-full border ${
          ozel ? 'border-white ring-2 ring-brand' : 'border-neutral-300'
        }`}
      >
        <input
          type="color"
          value={deger}
          onChange={(e) => onSec(e.target.value)}
          aria-label={etiket}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  )
}

/* ───────────────────────── pencere ───────────────────────── */

export default function SanalOda({
  t, enM, boyM, urun, duvarEn, duvarBoy, duvarEnAz = 0.5, duvarBoyAz = 0.5, izlemeMesafesi, kose = null, onDuvar, onKapat,
}) {
  const [ayar, setAyar] = useState(() => hatira || VARSAYILAN)
  useEffect(() => { hatira = ayar }, [ayar])
  const [kap, setKap] = useState(null)
  const [gorunum, setGorunum] = useState('karsi')
  const [sayac, setSayac] = useState(0)
  const [koyu] = useState(() => document.documentElement.getAttribute('data-theme') === 'dark')
  const degis = (y) => setAyar((o) => ({ ...o, ...y }))
  const dayamaYaz = useCallback((y) => setAyar((o) => ({ ...o, dayama: { ...o.dayama, ...y } })), [])

  const { yer, dayama } = ayar
  const yatik = yer === 'tavan' || yer === 'zemin'
  /*
   * TAVANDA / ZEMİNDE BÜTÜN EKRANLAR AYNI DÜZLEMDE.
   *
   * U/L grubu olduğu gibi 90° yatırılınca orta ekran tavana/yere yatıyor,
   * yan ekranlar ise dik kalıp aşağı sarkıyor ya da tavanı deliyordu.
   * Yatık yerleşimde eklemler düzleşiyor: ekranlar yan yana tek düzlemde
   * duruyor. Küp (kutu) kendi biçimiyle kalıyor.
   */
  const cokluDuz = SANAL_ODA_COKLU_DUZEN && yatik && Array.isArray(urun?.screens) && urun.screens.length > 1 && urun.grupTipi !== 'kutu'
  const sahneUrun = useMemo(
    () => (cokluDuz ? { ...urun, screens: urun.screens.map((s) => ({ ...s, yon: 0, yuvarlakSag: false })) } : urun),
    [cokluDuz, urun],
  )
  /*
   * BAŞLIKTAKİ TASARIM ÖLÇÜSÜ BÜTÜN EKRANLARIN TOPLAMI: enler toplanıyor,
   * boy en yüksek ekranınki. Eskiden önden görünen genişlik yazıyordu; U'da
   * bu yalnızca orta ekranın eniydi.
   */
  const toplamOlcu = (() => {
    const ekr = Array.isArray(urun?.screens) ? urun.screens.filter((s) => Number(s?.wm) > 0) : []
    if (!SANAL_ODA_COKLU_DUZEN || ekr.length < 2) return { w: enM, h: boyM }
    /* Üst üste / ızgara: dizilişin kutusu (bkz. App → ekranSeridi). */
    if (ekr[0]?.dizEn > 0 && ekr[0]?.dizBoy > 0) return { w: ekr[0].dizEn, h: ekr[0].dizBoy }
    return { w: ekr.reduce((t, s) => t + Number(s.wm), 0), h: Math.max(...ekr.map((s) => Number(s.hm) || 0)) }
  })()
  /* L/U yalnızca arka duvara takılınca köşeyi sarıyor. */
  const koseTipi = yer === 'duvar' && (kose === 'l' || kose === 'u') ? kose : null

  const en = Math.max(0.5, Number(duvarEn) || 0)
  const boy = Math.max(0.5, Number(duvarBoy) || 0)
  const izlemeM = Number(izlemeMesafesi) > 0 ? Number(izlemeMesafesi) : 4
  const w = kap?.w || enM
  const h = kap?.h || boyM
  const d = kap?.d || 0.05
  /* Ekranın odada kapladığı kutu: tavanda/zeminde boy derinliğe yatıyor. */
  const b = yatik ? { x: w, y: d, z: h } : { x: w, y: h, z: d }
  /* Derinlik girilmediyse duvara oranlı; ekranın sığacağından az olamaz. */
  const derin = Math.max(b.z + 0.05, ayar.derin || sinirla(en * 0.9, 2, 6))

  const koseX =
    kap?.kose === 'sol' ? { tip: 'bas' } : kap?.kose === 'sag' ? { tip: 'son' } : kap?.kose === 'iki' ? { tip: 'orta' } : null
  const etkin = { ...dayama, x: koseX || dayama.x }
  const k = { x: coz(etkin.x, en, b.x), y: coz(etkin.y, boy, b.y), z: coz(etkin.z, derin, b.z) }

  /* Köşeye oturan L/U'nun yan duvarı kendiliğinden geliyor; kullanıcı kapatabilir. */
  const koseDurum = kap?.kose || null
  useEffect(() => {
    if (!koseDurum) return
    setAyar((o) => ({ ...o, sol: o.sol || koseDurum !== 'sag', sag: o.sag || koseDurum !== 'sol' }))
  }, [koseDurum])

  useEffect(() => {
    const bas = (e) => { if (e.key === 'Escape') onKapat?.() }
    window.addEventListener('keydown', bas)
    return () => window.removeEventListener('keydown', bas)
  }, [onKapat])

  const bak = (g) => { setGorunum(g); setSayac((n) => n + 1) }
  /* Üstteki ipucu 3 sn sonra yavaşça kayboluyor; sahneyi kapatmasın. */
  const [ipucuAcik, setIpucuAcik] = useState(true)
  useEffect(() => {
    const z = setTimeout(() => setIpucuAcik(false), 3000)
    return () => clearTimeout(z)
  }, [])
  const yerSec = (y) => {
    if (y === yer) return
    degis({
      yer: y,
      ...(y === 'tavan' || y === 'asili' ? { tavan: true } : {}),
      ...(y === 'zemin' ? { zemin: true } : {}),
      dayama: {
        x: { tip: 'orta' },
        y: { tip: y === 'tavan' ? 'son' : y === 'zemin' ? 'bas' : 'orta' },
        /* Asılı ekran duvardan ayrı dursun: odanın ortasında. */
        z: { tip: y === 'duvar' ? 'bas' : 'orta' },
      },
    })
    bak(y === 'asili' ? 'kose' : 'karsi')
  }
  const sayiYaz = (eksen, v) => dayamaYaz({ [eksen]: { tip: 'serbest', v: Math.max(0, v) } })

  const sigmiyor = kap && (b.x > en + 0.005 || b.y > boy + 0.005)
  const dayamaDugmesi = (eksen, tip, ad) => (
    <Dugme
      key={tip}
      secili={etkin[eksen].tip === tip}
      kapali={eksen === 'x' && !!koseX}
      onClick={() => dayamaYaz({ [eksen]: { tip } })}
    >
      {t(`oda.${ad}`)}
    </Dugme>
  )

  return (
    <div className="fixed inset-0 z-[120] flex flex-col bg-white text-neutral-800 dark:bg-[#0f141b] dark:text-neutral-100">
      <header className="flex shrink-0 items-center gap-3 border-b border-neutral-200 px-4 py-2.5 dark:border-[#2c333f]">
        <b className="text-[16px] font-semibold">{t('oda.baslik')}</b>
        <span className="hidden text-[13px] text-neutral-500 sm:inline dark:text-neutral-400">
          {t('sanal.tasarim')}: {cm(toplamOlcu.w)} × {cm(toplamOlcu.h)} cm
        </span>
        <button
          type="button"
          onClick={onKapat}
          className="ml-auto min-h-[38px] rounded-full border border-neutral-300 px-4 text-[13px] font-semibold hover:border-brand hover:text-brand dark:border-[#39414f]"
        >
          {t('sanal.kapat')}
        </button>
      </header>

      <div className="sanal-govde flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="sanal-sahne relative flex h-[45vh] shrink-0 touch-none flex-col lg:h-auto lg:min-w-0 lg:flex-1">
          <div className="relative min-h-0 flex-1">
          <Canvas shadows="soft" flat dpr={[1, 2]} camera={{ fov: FOV, near: 0.03, far: 400, position: [0, 1, 6] }}>
            <Sahne
              en={en}
              boy={boy}
              derin={derin}
              ayar={ayar}
              urun={sahneUrun}
              k={k}
              b={b}
              kap={kap}
              koyu={koyu}
              gorunum={gorunum}
              sayac={sayac}
              izlemeM={izlemeM}
              koseTipi={koseTipi}
              onOlcu={setKap}
              onKonum={dayamaYaz}
            />
          </Canvas>
          </div>
          <div className="sanal-gorunum absolute bottom-3 left-1/2 z-20 flex max-w-[95%] -translate-x-1/2 gap-1 whitespace-nowrap max-sm:inset-x-1 max-sm:bottom-1.5 max-sm:max-w-none max-sm:translate-x-0 max-sm:justify-center max-sm:gap-0.5 rounded-xl border border-neutral-200 bg-white/95 p-1 shadow-sm dark:border-[#2c333f] dark:bg-[#161b24]/95">
            {[
              ['karsi', 'oda.karsidan'],
              ['kose', 'oda.koseden'],
              ['uzak', 'oda.uzaktan'],
              ...(yatik ? [] : [['izleme', 'sanal.mesafedenBak']]),
            ].map(([g, ad]) => (
              <button
                key={g}
                type="button"
                onClick={() => bak(g)}
                aria-pressed={gorunum === g}
                className={`sanal-gorunum-dugme rounded-lg px-3 py-1.5 text-[12.5px] font-semibold max-sm:min-w-0 max-sm:px-1.5 max-sm:py-1 max-sm:text-[10px] ${
                  gorunum === g ? 'bg-brand text-white' : 'text-neutral-600 hover:text-brand dark:text-neutral-300'
                }`}
              >
                {t(ad)}
              </button>
            ))}
          </div>
          <p className={`pointer-events-none absolute left-1/2 top-3 z-20 m-0 max-w-[95%] -translate-x-1/2 truncate whitespace-nowrap rounded-full bg-white/80 px-3 py-1 text-[12px] text-neutral-600 transition-opacity duration-1000 dark:bg-black/50 dark:text-neutral-300 ${ipucuAcik ? 'opacity-100' : 'opacity-0'}`}>
            {t('sanal.ipucuDon')}
          </p>
        </div>

        <aside className="sanal-panel min-h-0 flex-1 overflow-y-auto border-t border-neutral-200 bg-[#f7f9fc] lg:w-[340px] lg:flex-none lg:border-l lg:border-t-0 dark:border-[#2c333f] dark:bg-[#121821]">
          <Bolum baslik={t('oda.duvarOlcusu')}>
            <div className="flex gap-2">
              <Sayi
                metre
                etiket={t('sanal.duvarEn')}
                deger={en}
                onBitir={(v) => v > 0 && onDuvar?.(sinirla(v, duvarEnAz, 40), boy)}
              />
              <Sayi
                metre
                etiket={t('sanal.duvarBoy')}
                deger={boy}
                onBitir={(v) => v > 0 && onDuvar?.(en, sinirla(v, duvarBoyAz, 40))}
              />
            </div>
            {sigmiyor && <p className="m-0 mt-2 text-[12px] text-amber-600 dark:text-amber-400">{t('sanal.sigmiyor')}</p>}
          </Bolum>

          <Bolum baslik={t('oda.ekranYeri')}>
            <div className="grid grid-cols-2 gap-1.5">
              {['duvar', 'tavan', 'asili', 'zemin'].map((y) => (
                <Dugme key={y} secili={yer === y} onClick={() => yerSec(y)}>{t(`oda.yer_${y}`)}</Dugme>
              ))}
            </div>
          </Bolum>

          <Bolum baslik={t('oda.konum')}>
            <div className="flex flex-col gap-1.5">
              <div className="flex gap-1.5">
                {dayamaDugmesi('x', 'bas', 'solaSifir')}
                {dayamaDugmesi('x', 'orta', 'ortala')}
                {dayamaDugmesi('x', 'son', 'sagaSifir')}
              </div>
              {yatik ? (
                <div className="flex gap-1.5">
                  {dayamaDugmesi('z', 'bas', 'duvaraSifir')}
                  {dayamaDugmesi('z', 'orta', 'ortala')}
                  {dayamaDugmesi('z', 'son', 'oneSifir')}
                </div>
              ) : (
                <div className="flex gap-1.5">
                  {dayamaDugmesi('y', 'bas', 'zemineSifir')}
                  {dayamaDugmesi('y', 'orta', 'ortala')}
                  {dayamaDugmesi('y', 'son', 'tavanaSifir')}
                </div>
              )}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Sayi etiket={t('oda.zeminden')} deger={k.y} onBitir={(v) => sayiYaz('y', v)} />
              <Sayi etiket={t('oda.tavandan')} deger={Math.max(0, boy - k.y - b.y)} onBitir={(v) => sayiYaz('y', boy - b.y - v)} />
              <Sayi etiket={t('oda.soldan')} deger={Math.max(0, k.x)} kapali={!!koseX} onBitir={(v) => sayiYaz('x', v)} />
              <Sayi
                etiket={t('oda.sagdan')}
                deger={Math.max(0, en - k.x - b.x)}
                kapali={!!koseX}
                onBitir={(v) => sayiYaz('x', en - b.x - v)}
              />
              <Sayi etiket={t('oda.duvardan')} deger={k.z} onBitir={(v) => sayiYaz('z', v)} />
            </div>
            {koseTipi === 'l' && (
              <div className="mt-3 flex gap-1.5">
                {['sol', 'sag'].map((s) => (
                  <Dugme
                    key={s}
                    secili={ayar.koseTaraf === s}
                    onClick={() => degis({ koseTaraf: s, sol: s === 'sol', sag: s === 'sag' })}
                  >
                    {t(s === 'sol' ? 'sanal.koseSol' : 'sanal.koseSag')}
                  </Dugme>
                ))}
              </div>
            )}
            {kap?.kose === 'iki' && Math.abs(kap.w - en) > 0.02 && (
              <p className="m-0 mt-2 text-[12px] text-neutral-500 dark:text-neutral-400">
                {t('sanal.uGenislik').replace('{m}', cm(kap.w))}
              </p>
            )}
            {/* X / Y / Z isteyene: tek satır, varsayılan kapalı. */}
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-[12.5px] text-neutral-600 dark:text-neutral-300">
              <input
                type="checkbox"
                checked={ayar.xyz}
                onChange={(e) => degis({ xyz: e.target.checked })}
                className="h-4 w-4 accent-[#2962ad]"
              />
              {t('oda.xyz')}
            </label>
            {ayar.xyz && (
              <>
                <div className="mt-2 flex gap-2">
                  <Sayi dar etiket="X" deger={Math.max(0, k.x)} kapali={!!koseX} onBitir={(v) => sayiYaz('x', v)} />
                  <Sayi dar etiket="Y" deger={k.y} onBitir={(v) => sayiYaz('y', v)} />
                  <Sayi dar etiket="Z" deger={k.z} onBitir={(v) => sayiYaz('z', v)} />
                </div>
                <p className="m-0 mt-1.5 text-[11.5px] text-neutral-500 dark:text-neutral-400">{t('oda.xyzNot')}</p>
              </>
            )}
          </Bolum>

          <Bolum baslik={t('oda.odayaEkle')}>
            <div className="grid grid-cols-2 gap-1.5">
              {['sol', 'sag', 'zemin', 'tavan'].map((p) => (
                <Dugme key={p} secili={ayar[p]} onClick={() => degis({ [p]: !ayar[p] })}>
                  {(ayar[p] ? '✓ ' : '+ ') + t(`oda.ekle_${p}`)}
                </Dugme>
              ))}
            </div>
            {(ayar.sol || ayar.sag || ayar.zemin || ayar.tavan) && (
              <div className="mt-2.5 flex">
                <Sayi etiket={t('oda.derinlik')} deger={derin} onBitir={(v) => v > 0 && degis({ derin: sinirla(v, 0.5, 40) })} />
              </div>
            )}
          </Bolum>

          <Bolum baslik={t('oda.duvarRengi')}>
            <Renkler
              liste={DUVAR_RENKLERI}
              deger={ayar.duvarRengi}
              onSec={(r) => degis({ duvarRengi: r })}
              etiket={t('oda.duvarRengi')}
            />
            {ayar.zemin && (
              <>
                <div className="mb-1.5 mt-3 text-[12.5px] text-neutral-500 dark:text-neutral-400">{t('oda.zeminRengi')}</div>
                <Renkler
                  liste={ZEMIN_RENKLERI}
                  deger={ayar.zeminRengi}
                  onSec={(r) => degis({ zeminRengi: r })}
                  etiket={t('oda.zeminRengi')}
                />
              </>
            )}
          </Bolum>

          <div className="flex gap-2 px-4 py-3.5">
            <Dugme secili={ayar.olcu} onClick={() => degis({ olcu: !ayar.olcu })}>{t('oda.olculer')}</Dugme>
            <Dugme onClick={() => { setAyar(VARSAYILAN); bak('karsi') }}>{t('oda.sifirla')}</Dugme>
          </div>
        </aside>
      </div>
    </div>
  )
}
