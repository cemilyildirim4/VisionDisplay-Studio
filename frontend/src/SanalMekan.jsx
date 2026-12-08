import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PlaneGeometry } from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, OrbitControls } from '@react-three/drei'
import { CabinetGrid } from './Scene3D.jsx'
import {
  SANAL_MEKANLAR, mekanBul, yuzeydeNokta, noktadanUV, yuzeyeSigdir, ilkYer,
} from './sanalMekanlar.js'

/**
 * ═══════════════════════════════════════════════════════════════════════
 * SANAL MEKÂN — ÖLÇÜSÜ BİLİNEN BİR ODADA GEZ, YÜZEYE TIKLA, OTURSUN.
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Fotoğraftan ölçü çıkarma yolundan vazgeçildi; bütün zorluk odanın kaç
 * metre olduğunu bilmememizdi. Burada odayı biz yazıyoruz (bkz.
 * sanalMekanlar.js): duvar 9 m, tavan 3,2 m. Tasarımın ölçüsü de metre
 * cinsinden elimizde. İkisi aynı dünyada olduğu için ekran duvara
 * HESAPSIZ oturuyor — kullanıcıya tek bir ölçü sorulmuyor.
 *
 * İKİ BAKIŞ:
 *   • Etrafında dön — ürünü dışarıdan, tamamını görmek için.
 *   • İçinde yürü — göz hizasından (1,65 m), odanın içinde gezerek.
 * Yürümek bir süs değil: "bu ekran 6 metreden okunuyor mu" sorusunun
 * cevabı ancak o mesafeden bakınca görülüyor. Üst şeritte yazan izleme
 * mesafesi de yürüdükçe değişiyor.
 *
 * TIKLA–OTUR: her mekânın tasarım konabilecek yüzeyleri önceden tanımlı.
 * Duvara tıklanan nokta tasarımın ORTASI oluyor, yüzeyden taşacaksa
 * kenara çekiliyor. Sürükleme, koordinat, ölçü kutusu yok.
 */

const GOZ_YUKSEKLIGI = 1.65
const YURUME_HIZI = 2.4 /* m/sn */
const DUVAR_PAYI = 0.45 /* yürürken duvara en fazla bu kadar yaklaşılıyor */

const TUS_YONU = {
  KeyW: 'ileri', ArrowUp: 'ileri',
  KeyS: 'geri', ArrowDown: 'geri',
  KeyA: 'sol', ArrowLeft: 'sol',
  KeyD: 'sag', ArrowRight: 'sag',
}

/* ───────────────────────── iç mekân: boş oda ───────────────────────── */

function IcMekan({ mekan }) {
  const { en, derin, boy, renk, isikSayisi } = mekan
  const isiklar = useMemo(
    () => Array.from({ length: isikSayisi }, (_, i) => -derin / 2 + (derin * (i + 0.5)) / isikSayisi),
    [derin, isikSayisi],
  )
  return (
    <group>
      {/* Zemin */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[en, derin]} />
        <meshStandardMaterial color={renk.zemin} roughness={0.9} metalness={0.04} />
      </mesh>
      {/* Tavan — yüzü aşağı baktığı için kamera odanın dışına çıkınca kaybolur. */}
      <mesh position={[0, boy, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[en, derin]} />
        <meshStandardMaterial color={renk.tavan} roughness={0.95} />
      </mesh>
      {/*
        DUVARLAR İÇE BAKIYOR.

        Dışa bakan bir yüzey odanın içinden görünmez; duvar yokmuş gibi
        olur ve arkasındaki boşluk okunur. Her duvarın dönüşü, normali
        odanın merkezine bakacak şekilde seçiliyor.
      */}
      {[
        { p: [0, boy / 2, -derin / 2], r: [0, 0, 0], w: en },
        { p: [0, boy / 2, derin / 2], r: [0, Math.PI, 0], w: en },
        { p: [-en / 2, boy / 2, 0], r: [0, Math.PI / 2, 0], w: derin },
        { p: [en / 2, boy / 2, 0], r: [0, -Math.PI / 2, 0], w: derin },
      ].map((d, i) => (
        <mesh key={i} position={d.p} rotation={d.r} receiveShadow>
          <planeGeometry args={[d.w, boy]} />
          <meshStandardMaterial color={renk.duvar} roughness={0.95} />
        </mesh>
      ))}
      {/* Süpürgelik — duvarla zeminin birleştiği yer okunsun. */}
      {[
        { p: [0, 0.05, -derin / 2 + 0.012], r: [0, 0, 0], w: en },
        { p: [0, 0.05, derin / 2 - 0.012], r: [0, Math.PI, 0], w: en },
        { p: [-en / 2 + 0.012, 0.05, 0], r: [0, Math.PI / 2, 0], w: derin },
        { p: [en / 2 - 0.012, 0.05, 0], r: [0, -Math.PI / 2, 0], w: derin },
      ].map((d, i) => (
        <mesh key={i} position={d.p} rotation={d.r}>
          <planeGeometry args={[d.w, 0.1]} />
          <meshStandardMaterial color={renk.superge} roughness={0.6} metalness={0.08} />
        </mesh>
      ))}
      {/* Tavana gömülü ışık bantları — eşya değil, odayı oda gösteren şey. */}
      {isiklar.map((z, i) => (
        <mesh key={i} position={[0, boy - 0.03, z]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[en * 0.55, 0.16]} />
          <meshStandardMaterial color="#ffffff" emissive="#fff6e6" emissiveIntensity={1.4} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────────────────────── dış mekân: mağaza vitrini ───────────────────────── */

/*
 * CEPHEDE DELİK YOK, PARÇALAR VAR.
 *
 * Vitrin ve kapı için cepheye gerçekten açıklık kesmek (CSG) ağır bir iş;
 * onun yerine cephe vitrinin ve kapının ETRAFINDAKİ dikdörtgenlerden
 * kuruluyor: solda, sağda, üstte, altta birer parça. Arada kalan boşluğa
 * cam ve kapı oturuyor. Sonuç aynı, hesap yok.
 */
function DisMekan({ mekan }) {
  const { en, derin, boy, renk, vitrin, kapi, tabela, kaldirimDerin } = mekan
  const cepheZ = -derin / 2
  const yolDerin = derin - kaldirimDerin
  /* Cephenin yatay dilimleri: vitrinin solu, vitrin ile kapı arası, kapının sağı. */
  const vSol = vitrin.x - vitrin.en / 2
  const vSag = vitrin.x + vitrin.en / 2
  const kSol = kapi.x - kapi.en / 2
  const kSag = kapi.x + kapi.en / 2
  const ustAlt = Math.max(vitrin.taban + vitrin.boy, kapi.boy)
  const parca = (x0, x1, y0, y1, k) => (
    x1 - x0 > 0.001 && y1 - y0 > 0.001 ? (
      <mesh key={k} position={[(x0 + x1) / 2, (y0 + y1) / 2, cepheZ]} receiveShadow>
        <planeGeometry args={[x1 - x0, y1 - y0]} />
        <meshStandardMaterial color={renk.cephe} roughness={0.92} />
      </mesh>
    ) : null
  )
  return (
    <group>
      {/* Kaldırım */}
      <mesh position={[0, 0, cepheZ + kaldirimDerin / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[en, kaldirimDerin]} />
        <meshStandardMaterial color={renk.kaldirim} roughness={0.95} />
      </mesh>
      {/* Bordür — kaldırım ile yolun sınırı. */}
      <mesh position={[0, 0.06, cepheZ + kaldirimDerin]} rotation={[0, 0, 0]}>
        <boxGeometry args={[en, 0.12, 0.18]} />
        <meshStandardMaterial color={renk.bordur} roughness={0.9} />
      </mesh>
      {/* Yol */}
      <mesh position={[0, -0.01, cepheZ + kaldirimDerin + yolDerin / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[en, yolDerin]} />
        <meshStandardMaterial color={renk.yol} roughness={0.98} />
      </mesh>

      {/* Cephe — açıklıkların etrafındaki parçalar. */}
      {parca(-en / 2, vSol, 0, boy, 'sol')}
      {parca(vSol, vSag, 0, vitrin.taban, 'vitrinAlt')}
      {parca(vSol, vSag, vitrin.taban + vitrin.boy, ustAlt, 'vitrinUst')}
      {parca(vSag, kSol, 0, ustAlt, 'ara')}
      {parca(kSol, kSag, kapi.boy, ustAlt, 'kapiUst')}
      {parca(kSag, en / 2, 0, ustAlt, 'sag')}
      {parca(vSol, en / 2, ustAlt, boy, 'ust')}

      {/* Vitrin camı — arkası karanlık dükkân içi. */}
      <mesh position={[vitrin.x, vitrin.taban + vitrin.boy / 2, cepheZ - 0.005]}>
        <planeGeometry args={[vitrin.en, vitrin.boy]} />
        <meshStandardMaterial color={renk.cam} roughness={0.08} metalness={0.55} />
      </mesh>
      {/* Vitrin çerçevesi */}
      {[
        [vitrin.x, vitrin.taban + vitrin.boy, vitrin.en + 0.1, 0.06],
        [vitrin.x, vitrin.taban, vitrin.en + 0.1, 0.06],
        [vSol, vitrin.taban + vitrin.boy / 2, 0.06, vitrin.boy],
        [vSag, vitrin.taban + vitrin.boy / 2, 0.06, vitrin.boy],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, cepheZ + 0.02]}>
          <boxGeometry args={[w, h, 0.05]} />
          <meshStandardMaterial color="#2a2f36" roughness={0.4} metalness={0.6} />
        </mesh>
      ))}
      {/* Kapı */}
      <mesh position={[kapi.x, kapi.boy / 2, cepheZ - 0.005]}>
        <planeGeometry args={[kapi.en, kapi.boy]} />
        <meshStandardMaterial color={renk.cam} roughness={0.1} metalness={0.5} />
      </mesh>
      <mesh position={[kapi.x + kapi.en / 2 - 0.15, 1.05, cepheZ + 0.04]}>
        <boxGeometry args={[0.03, 0.5, 0.03]} />
        <meshStandardMaterial color="#c9ccd3" roughness={0.3} metalness={0.8} />
      </mesh>
      {/* Tabela bandı — dükkânın adının yazdığı koyu şerit. */}
      <mesh position={[0, tabela.taban + tabela.boy / 2, cepheZ + 0.004]}>
        <planeGeometry args={[9.4, tabela.boy + 0.1]} />
        <meshStandardMaterial color={renk.tabela} roughness={0.5} metalness={0.2} />
      </mesh>
    </group>
  )
}

function Oda({ mekan }) {
  return mekan.tip === 'dis' ? <DisMekan mekan={mekan} /> : <IcMekan mekan={mekan} />
}

/* ───────────────────────── yerleşim yüzeyleri ───────────────────────── */

function Yuzeyler({ mekan, aktifId, goster, onSec, suruklendiRef }) {
  return (
    <group>
      {mekan.yuzeyler.map((y) => {
        const aktif = y.id === aktifId
        const merkez = yuzeydeNokta(y, 0, (y.taban || 0) + y.boy / 2, 0.012)
        return (
          <mesh
            key={y.id}
            position={merkez}
            rotation={[0, y.aciY, 0]}
            onClick={(e) => {
              e.stopPropagation()
              /* Bakınmak için sürüklerken yüzeye tıklanmış sayılmıyor. */
              if (suruklendiRef.current) return
              onSec(y, noktadanUV(y, [e.point.x, e.point.y, e.point.z]))
            }}
          >
            <planeGeometry args={[y.en, y.boy]} />
            {/*
              YÜZEYLER GÖRÜNMEZ AMA TIKLANABİLİR.

              Duvarın üstüne ikinci bir yüzey konunca ikisi aynı düzlemde
              titreşiyor (z-fighting). Yüzey 12 mm öne alınıyor ve
              saydam çiziliyor; yalnızca "yerleşim" kipinde çerçevesi
              görünüyor.
            */}
            {/*
              BOYAMA DEĞİL ÇERÇEVE.

              Seçili yüzey %16 mavi boyanıyordu; duvarın kendi rengi
              kayboluyor, oda buzlu cam gibi duruyordu. Oysa anlatılmak
              istenen "bu duvar seçili", "duvar mavi" değil. Boya
              silindi, sınır çizgisi kaldı.
            */}
            <meshBasicMaterial
              transparent
              opacity={goster && aktif ? 0.05 : 0}
              color="#38bdf8"
              depthWrite={false}
            />
            {goster && (
              <lineSegments>
                <edgesGeometry args={[cerceve(y.en, y.boy)]} />
                <lineBasicMaterial color={aktif ? '#38bdf8' : '#93a3b8'} />
              </lineSegments>
            )}
          </mesh>
        )
      })}
    </group>
  )
}

/*
 * YÜZEY ÇERÇEVESİ — her çizimde yeni geometri kurulmuyor.
 *
 * edgesGeometry kaynak geometriyi argüman olarak istiyor; React her
 * çizimde yenisini kurarsa eski geometriler GPU'da birikiyor. Ölçü
 * başına bir tane yetiyor, oda listesi de sabit.
 */
const duzlemOnbellek = new Map()
function cerceve(w, h) {
  const k = `${w}x${h}`
  if (!duzlemOnbellek.has(k)) duzlemOnbellek.set(k, new PlaneGeometry(w, h))
  return duzlemOnbellek.get(k)
}

/* ───────────────────────── yürüme ───────────────────────── */

function Yurume({ mekan, aktif, tuslarRef, bakisRef, konumRef, onDurum }) {
  const { camera } = useThree()
  const sonBildirim = useRef(0)

  useEffect(() => {
    if (!aktif) return
    const b = mekan.baslangic
    konumRef.current = { x: b.x, z: b.z }
    bakisRef.current = { yaw: b.bakis, pitch: 0 }
  }, [aktif, mekan, konumRef, bakisRef])

  useFrame((durum, dt) => {
    if (!aktif) return
    const adim = Math.min(dt, 0.06) * YURUME_HIZI
    const t = tuslarRef.current
    const ileri = (t.ileri ? 1 : 0) - (t.geri ? 1 : 0)
    const yan = (t.sag ? 1 : 0) - (t.sol ? 1 : 0)
    const { yaw, pitch } = bakisRef.current
    const k = konumRef.current
    if (ileri || yan) {
      const n = Math.hypot(ileri, yan) || 1
      /* Kamera yaw = 0 iken −z yönüne bakıyor (three.js). */
      k.x += ((-Math.sin(yaw) * ileri + Math.cos(yaw) * yan) / n) * adim
      k.z += ((-Math.cos(yaw) * ileri - Math.sin(yaw) * yan) / n) * adim
      /* Duvarlar / cephe: mekânın dışına çıkılmıyor. */
      const sx = mekan.en / 2 - DUVAR_PAYI
      const sz = mekan.derin / 2 - DUVAR_PAYI
      k.x = Math.min(sx, Math.max(-sx, k.x))
      k.z = Math.min(sz, Math.max(-sz, k.z))
    }
    camera.position.set(k.x, GOZ_YUKSEKLIGI, k.z)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    /* Mesafe yazısı saniyede beş kez yenileniyor: her karede değil. */
    const simdi = durum.clock.elapsedTime
    if (simdi - sonBildirim.current > 0.2) {
      sonBildirim.current = simdi
      onDurum(camera.position)
    }
  })
  return null
}

/* Ölçek için basit bir figür — yalnızca dışarıdan bakarken. */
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

function Sahne({
  mekan, yuzey, yer, enM, boyM, urun, kip, tuslarRef, bakisRef, konumRef,
  onSec, onMesafe, suruklendiRef,
}) {
  const { camera } = useThree()
  /*
   * EKRANIN ARKASI DUVARA GÖMÜLMÜYOR.
   *
   * CabinetGrid kabinleri z = 0'da ORTALIYOR; grup duvarın 3 cm önüne
   * konunca kalınlığı 10 cm olan bir kabin duvarın 2 cm içine giriyordu.
   * Kalınlığın yarısı kadar öne alınıyor.
   */
  const merkez = useMemo(() => {
    const kalinlik = urun?.model?.depthMm > 0 ? urun.model.depthMm / 1000 : 0.02
    return yuzeydeNokta(yuzey, yer.u, yer.v, kalinlik / 2 + 0.012)
  }, [yuzey, yer, urun])

  /* Dışarıdan bakışta kamera tasarımı karşıdan ve biraz yandan görüyor. */
  useEffect(() => {
    if (kip !== 'don') return
    /* Dışarıda vitrinin yalnız camı değil, dükkânın cephesi de görünsün. */
    const uzak = Math.max(mekan.tip === 'dis' ? 8.5 : 4.6, enM * 2.3, boyM * 3)
    camera.position.set(merkez[0] + uzak * 0.3, Math.max(1.6, merkez[1] + 0.25), merkez[2] + uzak)
    camera.lookAt(merkez[0], merkez[1], merkez[2])
    onMesafe(camera.position.distanceTo({ x: merkez[0], y: merkez[1], z: merkez[2] }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kip, mekan.id, mekan.tip, yuzey.id])

  return (
    <>
      <Suspense fallback={<ambientLight intensity={0.9} />}>
        <Environment preset={mekan.tip === 'dis' ? 'city' : 'warehouse'} />
      </Suspense>
      {/*
        DIŞARIDA GÜNEŞ VE GÖKYÜZÜ.

        İç mekânın düz ışığı dışarıda cepheyi gölgesiz, karton gibi
        gösteriyordu. Dışarıda yukarıdan mavi, aşağıdan kaldırım rengi
        dolgu ışığı ve yandan gelen güneş var.
      */}
      {mekan.tip === 'dis' ? (
        <>
          <color attach="background" args={['#bcd6ea']} />
          <fog attach="fog" args={['#bcd6ea', 18, 60]} />
          <hemisphereLight args={['#dfeefa', '#9a958c', 0.75]} />
          <directionalLight position={[-6, 10, 8]} intensity={1.35} castShadow />
        </>
      ) : (
        <>
          <color attach="background" args={['#0d1117']} />
          <ambientLight intensity={0.5} />
          <directionalLight position={[2, mekan.boy + 2, 4]} intensity={0.9} castShadow />
        </>
      )}

      <Oda mekan={mekan} />
      <Yuzeyler
        mekan={mekan}
        aktifId={yuzey.id}
        goster={kip === 'don'}
        onSec={onSec}
        suruklendiRef={suruklendiRef}
      />

      {/* Tasarım — seçili yüzeyin düzleminde, gerçek ölçüsüyle. */}
      <group position={merkez} rotation={[0, yuzey.aciY, 0]}>
        <CabinetGrid {...urun} />
      </group>

      {/*
        FİGÜR EKRANIN SOLUNDA, DUVARA YAKIN.

        Önce ekranın ÖNÜNE konuyordu: dışarıdan bakan kamera ile ekranın
        arasına giriyor ve tasarımın yarısını kapatıyordu. Ölçek duygusu
        için figürün ekranla AYNI derinlikte olması zaten daha doğru —
        ikisi yan yana okunuyor. Kamera sağdan baktığı için figür solda:
        sağda dururken vitrinin önüne giriyordu.
      */}
      {kip === 'don' && (
        <Insan konum={yuzeydeNokta(yuzey, yer.u - enM / 2 - 0.7, 0, 0.45)} />
      )}

      {kip === 'don' ? (
        <OrbitControls
          target={merkez}
          enablePan={false}
          minDistance={1.5}
          maxDistance={Math.max(mekan.en, mekan.derin) * 1.1}
          maxPolarAngle={Math.PI / 2 - 0.03}
          /*
            KAMERA YÜZEYİN ÖNÜNDE KALIYOR.

            Döndürme sınırsızken kamera cephenin arkasına geçiyor; düzlemler
            tek yüzlü olduğu için orada mekân kayboluyor, ekran boşlukta
            asılı kalıyordu. Yatay dönüş yüzeyin normali çevresinde ±70°.
          */
          minAzimuthAngle={yuzey.aciY - 1.22}
          maxAzimuthAngle={yuzey.aciY + 1.22}
        />
      ) : (
        <Yurume
          mekan={mekan}
          aktif
          tuslarRef={tuslarRef}
          bakisRef={bakisRef}
          konumRef={konumRef}
          onDurum={(p) => onMesafe(p.distanceTo({ x: merkez[0], y: merkez[1], z: merkez[2] }))}
        />
      )}
    </>
  )
}

/* ───────────────────────── pencere ───────────────────────── */

export default function SanalMekan({ t, enM, boyM, urun, onKapat }) {
  const [mekanId, setMekanId] = useState(SANAL_MEKANLAR[0].id)
  const mekan = useMemo(() => mekanBul(mekanId), [mekanId])
  const [yuzeyId, setYuzeyId] = useState(mekan.yuzeyler[0].id)
  const yuzey = useMemo(
    () => mekan.yuzeyler.find((y) => y.id === yuzeyId) || mekan.yuzeyler[0],
    [mekan, yuzeyId],
  )
  const [yer, setYer] = useState(() => ilkYer(mekan.yuzeyler[0], enM, boyM))
  const [kip, setKip] = useState('don') /* don | yuru */
  const [mesafe, setMesafe] = useState(0)

  const tuslarRef = useRef({ ileri: false, geri: false, sol: false, sag: false })
  const bakisRef = useRef({ yaw: 0, pitch: 0 })
  const konumRef = useRef({ x: 0, z: 0 })
  const suruklendiRef = useRef(false)
  const basRef = useRef(null)

  /* Mekân değişince yüzey ve yer o odanın ilk duvarına dönüyor. */
  useEffect(() => {
    const ilk = mekan.yuzeyler[0]
    setYuzeyId(ilk.id)
    setYer(ilkYer(ilk, enM, boyM))
  }, [mekan, enM, boyM])

  /* Tasarımın ölçüsü değişirse yerleşim yüzeyden taşmasın. */
  useEffect(() => {
    setYer((o) => yuzeyeSigdir(yuzey, o.u, o.v, enM, boyM))
  }, [yuzey, enM, boyM])

  /* Klavye: yürüme tuşları ve Esc. */
  useEffect(() => {
    const bas = (e) => {
      if (e.key === 'Escape') { onKapat?.(); return }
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

  /* Kip değişince basılı kalmış tuş kalmasın. */
  useEffect(() => {
    tuslarRef.current = { ileri: false, geri: false, sol: false, sag: false }
  }, [kip])

  const yuzeySecildi = useCallback(
    (y, uv) => {
      setYuzeyId(y.id)
      setYer(yuzeyeSigdir(y, uv.u, uv.v, enM, boyM))
    },
    [enM, boyM],
  )

  /*
   * BAKINMA — YÜRÜRKEN SÜRÜKLEYEREK.
   *
   * İşaretçi kilidi (pointer lock) daha akıcı olurdu ama dokunmatikte
   * hiç çalışmıyor ve kullanıcıyı Esc'e mahkûm ediyor. Sürükleme her
   * yerde aynı çalışıyor. Sürüklendiyse tıklama sayılmıyor, yoksa
   * bakınmak isteyen kullanıcı tasarımı duvarda oynatıyordu.
   */
  const asagi = (e) => {
    basRef.current = { x: e.clientX, y: e.clientY }
    suruklendiRef.current = false
  }
  const hareket = (e) => {
    const b = basRef.current
    if (!b) return
    if (!suruklendiRef.current && Math.hypot(e.clientX - b.x, e.clientY - b.y) > 6) {
      suruklendiRef.current = true
    }
    if (kip !== 'yuru' || !suruklendiRef.current) return
    const bakis = bakisRef.current
    bakis.yaw -= (e.clientX - b.x) * 0.0045
    bakis.pitch = Math.min(1.2, Math.max(-1.2, bakis.pitch - (e.clientY - b.y) * 0.0045))
    basRef.current = { x: e.clientX, y: e.clientY }
  }
  const yukari = () => {
    basRef.current = null
    /* Tıklama olayı bu temizlikten SONRA geliyor; bayrak bir kare duruyor. */
    setTimeout(() => { suruklendiRef.current = false }, 0)
  }

  const padTut = (yon, acik) => (e) => {
    e.preventDefault()
    tuslarRef.current[yon] = acik
  }

  const yuzeyAdi = (y) => t(y.ad)

  return (
    <div className="fixed inset-0 z-[120] flex flex-col bg-[#0d1117] text-neutral-100">
      {/* Üst şerit */}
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

        {/* Bakış kipi */}
        <div className="ml-auto flex items-center gap-1 rounded-full bg-white/10 p-1">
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
          {t('sanal.mesafe')}: <b>{mesafe > 0 ? mesafe.toFixed(1).replace('.', ',') : '—'} m</b>
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Sahne */}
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
            camera={{ fov: 58, near: 0.05, far: 200, position: [0, GOZ_YUKSEKLIGI, 4] }}
            style={{ cursor: kip === 'yuru' ? 'grab' : 'default' }}
          >
            <Sahne
              mekan={mekan}
              yuzey={yuzey}
              yer={yer}
              enM={enM}
              boyM={boyM}
              urun={urun}
              kip={kip}
              tuslarRef={tuslarRef}
              bakisRef={bakisRef}
              konumRef={konumRef}
              onSec={yuzeySecildi}
              onMesafe={setMesafe}
              suruklendiRef={suruklendiRef}
            />
          </Canvas>

          {/* İpucu */}
          <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-black/55 px-3.5 py-1.5 text-[12.5px] text-neutral-200">
            {kip === 'yuru' ? t('sanal.ipucuYuru') : t('sanal.ipucuDon')}
          </div>

          {/* Yürüme pedi — dokunmatikte klavye yok. */}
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

        {/* Yan panel */}
        <aside className="shrink-0 overflow-y-auto border-t border-white/10 p-4 lg:w-72 lg:border-l lg:border-t-0">
          <h3 className="m-0 mb-2 text-[14px] font-semibold">{t('sanal.mekanSec')}</h3>
          <div className="mb-4 grid grid-cols-1 gap-2">
            {SANAL_MEKANLAR.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMekanId(m.id)}
                className={`rounded-lg border px-2.5 py-2 text-left text-[13px] font-semibold transition-colors ${
                  m.id === mekanId
                    ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                    : 'border-white/15 text-neutral-300 hover:border-white/40'
                }`}
              >
                {t(m.ad)}
                <span className="mt-0.5 block text-[11px] font-normal text-neutral-500">
                  {m.tip === 'dis'
                    ? t('sanal.disAlt')
                    : `${t('sanal.icAlt')} · ${String(m.en).replace('.', ',')} × ${String(m.derin).replace('.', ',')} × ${String(m.boy).replace('.', ',')} m`}
                </span>
              </button>
            ))}
          </div>

          <h3 className="m-0 mb-1 text-[14px] font-semibold">{t('sanal.yuzeySec')}</h3>
          <p className="m-0 mb-2 text-[12.5px] text-neutral-400">{t('sanal.yuzeyNot')}</p>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {mekan.yuzeyler.map((y) => (
              <button
                key={y.id}
                type="button"
                onClick={() => { setYuzeyId(y.id); setYer(ilkYer(y, enM, boyM)) }}
                className={`rounded-full border px-2.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                  y.id === yuzey.id
                    ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                    : 'border-white/15 text-neutral-300 hover:border-white/40'
                }`}
              >
                {yuzeyAdi(y)}
              </button>
            ))}
          </div>

          <div className="rounded-lg bg-white/5 p-3 text-[12.5px] text-neutral-400">
            {t('sanal.tasarim')}: <b className="text-neutral-200">
              {String(Number(enM.toFixed(2))).replace('.', ',')} × {String(Number(boyM.toFixed(2))).replace('.', ',')} m
            </b>
            <br />
            {mekan.tip === 'dis' ? (
              <>
                {t('sanal.yuzVitrin')}: <b className="text-neutral-200">
                  {String(mekan.vitrin.en).replace('.', ',')} × {String(mekan.vitrin.boy).replace('.', ',')} m
                </b>
              </>
            ) : (
              <>
                {t('sanal.oda')}: <b className="text-neutral-200">
                  {String(mekan.en).replace('.', ',')} × {String(mekan.derin).replace('.', ',')} × {String(mekan.boy).replace('.', ',')} m
                </b>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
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
