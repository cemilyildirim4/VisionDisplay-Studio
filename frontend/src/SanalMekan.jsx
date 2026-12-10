import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box3, PlaneGeometry } from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, OrbitControls } from '@react-three/drei'
import { CabinetGrid } from './Scene3D.jsx'

/**
 * ═══════════════════════════════════════════════════════════════════════
 * SANAL MEKÂN — TEK DUVAR, GERÇEK ÖLÇÜ.
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Mekân bilerek sade: yalnızca bir duvar ve önündeki zemin. Oda tipleri,
 * sağ/sol/arka duvar seçimi, vitrin ve tabela denendi ve kaldırıldı —
 * müşterinin sorusu "bu ekran BENİM duvarımda nasıl durur", o duvarın
 * hangi odada olduğu değil.
 *
 * DUVAR ÖLÇÜSÜ TASARIM EKRANIYLA ORTAK. Sol paneldeki "Duvar" genişlik ve
 * yüksekliği ile buradaki kutular aynı sayı: biri değişince öteki de
 * değişiyor (bkz. App → width/height). İki ayrı duvar tutmak, birinde
 * 6 m yazıp ötekinde 4 m görmek demekti.
 *
 * HER TİP EKRAN ŞAK DİYE OTURUYOR. Ekran geometrisi 3D görünümdekiyle aynı
 * parçadan (Scene3D → CabinetGrid) geliyor: düz, kavisli, L, U, açılı ve
 * çoklu ekran. Bu parça ekranı kendi merkezine göre çiziyor; kavisli ya da
 * L bir ekranın bir kısmı merkezin ARKASINDA kalıyor. Merkezden asmak o
 * kısmı duvarın içine gömüyordu. Bunun yerine çizilen ekranın kutusu
 * ölçülüyor ve en arkadaki noktası duvarın yüzüne değecek şekilde
 * kaydırılıyor — biçimi ne olursa olsun.
 */

const GOZ_YUKSEKLIGI = 1.65
const YURUME_HIZI = 2.4 /* m/sn */
const ZEMIN_RENGI = '#bdb7ad'
const DUVAR_RENGI = '#eceef2'
const DUVAR_KALINLIK = 0.15

const TUS_YONU = {
  KeyW: 'ileri', ArrowUp: 'ileri',
  KeyS: 'geri', ArrowDown: 'geri',
  KeyA: 'sol', ArrowLeft: 'sol',
  KeyD: 'sag', ArrowRight: 'sag',
}

const yaz = (v, b = 2) => (Number.isFinite(v) ? String(Number(v.toFixed(b))).replace('.', ',') : '—')
const oku = (s) => Number(String(s).replace(',', '.'))

/** Ekranı duvardan taşırmayan merkez konumu. */
function sigdir(u, v, kap, duvarEn, duvarBoy) {
  const w = kap?.w || 0
  const h = kap?.h || 0
  const payU = (duvarEn - w) / 2
  const altV = h / 2
  const ustV = duvarBoy - h / 2
  return {
    u: payU > 0 ? Math.min(payU, Math.max(-payU, u)) : 0,
    v: ustV >= altV ? Math.min(ustV, Math.max(altV, v)) : h / 2,
  }
}

/** Göz hizasına yakın, duvarın ortasında. */
function ilkYer(kap, duvarEn, duvarBoy) {
  const h = kap?.h || 0
  return sigdir(0, Math.max(h / 2 + 0.3, 1.7), kap, duvarEn, duvarBoy)
}

/* ───────────────────────── duvar ve zemin ───────────────────────── */

const cerceveOnbellek = new Map()
function cerceve(w, h) {
  const k = `${w}x${h}`
  if (!cerceveOnbellek.has(k)) cerceveOnbellek.set(k, new PlaneGeometry(w, h))
  return cerceveOnbellek.get(k)
}

function Duvar({ en, boy, onTikla, suruklendiRef }) {
  return (
    <group>
      {/* Zemin — duvarın önünden geniş bir alan. */}
      <mesh position={[0, 0, 12]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[Math.max(40, en + 20), 26]} />
        <meshStandardMaterial color={ZEMIN_RENGI} roughness={0.92} />
      </mesh>
      {/*
        DUVAR KALINLIĞIYLA ÇİZİLİYOR.

        Düz bir yüzey yandan bakınca kayboluyor ve kenarı okunmuyordu;
        15 cm'lik gövde duvarın nerede bittiğini gösteriyor. Ön yüzü z = 0.
      */}
      <mesh
        position={[0, boy / 2, -DUVAR_KALINLIK / 2]}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation()
          if (suruklendiRef.current) return
          /* Yalnızca ön yüze tıklama sayılıyor. */
          if (e.point.z < -0.01) return
          onTikla(e.point.x, e.point.y)
        }}
      >
        <boxGeometry args={[en, boy, DUVAR_KALINLIK]} />
        <meshStandardMaterial color={DUVAR_RENGI} roughness={0.95} />
      </mesh>
      {/* Ön yüzün sınırı — açık zeminde duvarın kenarı seçilsin. */}
      <lineSegments position={[0, boy / 2, 0.002]}>
        <edgesGeometry args={[cerceve(en, boy)]} />
        <lineBasicMaterial color="#9aa3af" />
      </lineSegments>
      {/* Süpürgelik */}
      <mesh position={[0, 0.05, 0.006]}>
        <planeGeometry args={[en, 0.1]} />
        <meshStandardMaterial color="#c9ccd3" roughness={0.6} metalness={0.08} />
      </mesh>
    </group>
  )
}

/* ───────────────────────── ekran: kutusu ölçülerek asılıyor ───────────────────────── */

function Ekran({ urun, konum, onOlcu }) {
  const icRef = useRef(null)
  const disRef = useRef(null)
  const olcRef = useRef(true)
  const kutu = useMemo(() => new Box3(), [])

  /* Ürün değişince (biçim, kabin sayısı, model) yeniden ölçülüyor. */
  const anahtar = JSON.stringify([
    urun?.model?.id, urun?.model?.widthMm, urun?.model?.heightMm, urun?.model?.depthMm,
    urun?.cols, urun?.rows, urun?.screenType, urun?.curveAmount, urun?.lYon, urun?.grupTipi,
    (urun?.screens || []).map((s) => [s.id, s.cols, s.rows, s.type, s.yon, s.wm, s.hm]),
  ])
  useEffect(() => { olcRef.current = true }, [anahtar])

  /*
   * ÖLÇÜM BİR KARE SONRA.
   *
   * CabinetGrid'in parçaları içerik dokusu gelene kadar askıda kalabiliyor
   * (Suspense); ilk çizimde kutu boş çıkıyor. Boş olduğu sürece her karede
   * yeniden deneniyor, dolunca bir kez yazılıp bırakılıyor.
   */
  useFrame(() => {
    if (!olcRef.current || !icRef.current || !disRef.current) return
    const ic = icRef.current
    ic.position.set(0, 0, 0)
    ic.updateWorldMatrix(true, true)
    kutu.setFromObject(ic)
    if (kutu.isEmpty()) return
    const d = disRef.current.position
    const min = kutu.min
    const max = kutu.max
    const sonuc = {
      w: max.x - min.x,
      h: max.y - min.y,
      d: max.z - min.z,
      cx: (min.x + max.x) / 2 - d.x,
      cy: (min.y + max.y) / 2 - d.y,
      arka: min.z - d.z,
    }
    /* Ekranın ortası konuma, en arka noktası duvarın yüzüne. */
    ic.position.set(-sonuc.cx, -sonuc.cy, -sonuc.arka + 0.004)
    olcRef.current = false
    onOlcu(sonuc)
  })

  return (
    <group ref={disRef} position={konum}>
      <group ref={icRef}>
        <CabinetGrid {...urun} />
      </group>
    </group>
  )
}

/* ───────────────────────── yürüme ───────────────────────── */

function Yurume({ duvarEn, tuslarRef, bakisRef, konumRef, baslangicZ, hedef, onMesafe }) {
  const { camera } = useThree()
  const son = useRef(0)

  useEffect(() => {
    konumRef.current = { x: 0, z: baslangicZ }
    bakisRef.current = { yaw: 0, pitch: 0 }
  }, [konumRef, bakisRef, baslangicZ])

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
      /* Duvarın içine girilmiyor; yanlara ve geriye makul bir alan. */
      const sx = duvarEn / 2 + 4
      k.x = Math.min(sx, Math.max(-sx, k.x))
      k.z = Math.min(24, Math.max(0.5, k.z))
    }
    camera.position.set(k.x, GOZ_YUKSEKLIGI, k.z)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    if (durum.clock.elapsedTime - son.current > 0.2) {
      son.current = durum.clock.elapsedTime
      onMesafe(camera.position.distanceTo(hedef))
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

function Sahne({
  duvarEn, duvarBoy, urun, yer, kap, kip, insanGoster, tuslarRef, bakisRef, konumRef,
  onTikla, onOlcu, onMesafe, suruklendiRef,
}) {
  const { camera } = useThree()
  const konum = useMemo(() => [yer.u, yer.v, 0], [yer])
  const hedef = useMemo(() => ({ x: yer.u, y: yer.v, z: 0 }), [yer])
  const w = kap?.w || 1
  const h = kap?.h || 1

  /* Dışarıdan bakış: ekranı karşıdan ve biraz sağdan, bütünüyle gören uzaklık. */
  const kameraKur = useCallback(() => {
    const uzak = Math.max(4.5, w * 1.5, h * 2.4)
    camera.position.set(yer.u + uzak * 0.28, Math.max(1.6, yer.v + 0.2), uzak)
    camera.lookAt(yer.u, yer.v, 0)
    onMesafe(camera.position.distanceTo(hedef))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, w, h])
  useEffect(() => { if (kip === 'don') kameraKur() }, [kip, kameraKur])

  return (
    <>
      <color attach="background" args={['#cdd1d7']} />
      <fog attach="fog" args={['#cdd1d7', 22, 60]} />
      <Suspense fallback={null}>
        <Environment preset="warehouse" />
      </Suspense>
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, duvarBoy + 3, 6]} intensity={0.95} castShadow />

      <Duvar en={duvarEn} boy={duvarBoy} onTikla={onTikla} suruklendiRef={suruklendiRef} />
      <Ekran urun={urun} konum={konum} onOlcu={onOlcu} />

      {insanGoster && kip === 'don' && (
        <Insan konum={[yer.u - w / 2 - 0.7, 0, 0.45]} />
      )}

      {kip === 'don' ? (
        <OrbitControls
          target={[yer.u, yer.v, 0]}
          enablePan={false}
          minDistance={1.2}
          maxDistance={Math.max(14, w * 4)}
          maxPolarAngle={Math.PI / 2 - 0.03}
          /* Kamera duvarın önünde kalıyor: arkasında görülecek bir şey yok. */
          minAzimuthAngle={-1.22}
          maxAzimuthAngle={1.22}
        />
      ) : (
        <Yurume
          duvarEn={duvarEn}
          tuslarRef={tuslarRef}
          bakisRef={bakisRef}
          konumRef={konumRef}
          baslangicZ={Math.max(4, w * 1.6, h * 2.2)}
          hedef={hedef}
          onMesafe={onMesafe}
        />
      )}
    </>
  )
}

/* ───────────────────────── pencere ───────────────────────── */

export default function SanalMekan({
  t, enM, boyM, urun, duvarEn, duvarBoy, duvarEnAz = 0.5, duvarBoyAz = 0.5, onDuvar, onKapat,
}) {
  const en = Math.max(0.5, Number(duvarEn) || 0)
  const boy = Math.max(0.5, Number(duvarBoy) || 0)
  const [kap, setKap] = useState(null)
  const [yer, setYer] = useState({ u: 0, v: Math.max(boyM / 2 + 0.3, 1.7) })
  const [kip, setKip] = useState('don')
  const [mesafe, setMesafe] = useState(0)
  const [insanGoster, setInsanGoster] = useState(true)
  const [enYazi, setEnYazi] = useState(yaz(en))
  const [boyYazi, setBoyYazi] = useState(yaz(boy))

  const tuslarRef = useRef({ ileri: false, geri: false, sol: false, sag: false })
  const bakisRef = useRef({ yaw: 0, pitch: 0 })
  const konumRef = useRef({ x: 0, z: 5 })
  const suruklendiRef = useRef(false)
  const basRef = useRef(null)
  /* Kullanıcı ekranı duvarda bir yere koyduysa ölçü değişince orada kalıyor. */
  const elleRef = useRef(false)

  /* Dışarıdan (sol panelden) gelen ölçü kutulara da yazılsın. */
  useEffect(() => { setEnYazi(yaz(en)) }, [en])
  useEffect(() => { setBoyYazi(yaz(boy)) }, [boy])

  /*
   * DUVAR YA DA EKRAN DEĞİŞİNCE EKRANIN YERİ.
   *
   * Kullanıcı henüz bir yere koymadıysa ekran her seferinde duvarın
   * ortasına, göz hizasına geliyor. Önce yalnızca sığdırılıyordu: 1 m'lik
   * duvarda dibe oturan ekran, duvar 5 × 3 m yapılınca yine yerden 20 cm
   * yukarıda kalıyordu. Kullanıcı duvara tıkladıysa seçtiği yer korunuyor,
   * yalnızca duvardan taşmayacak kadar çekiliyor.
   */
  useEffect(() => {
    if (!kap) return
    if (elleRef.current) setYer((o) => sigdir(o.u, o.v, kap, en, boy))
    else setYer(ilkYer(kap, en, boy))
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

  const tiklandi = useCallback((x, y) => {
    elleRef.current = true
    setYer(sigdir(x, y, kap, en, boy))
  }, [kap, en, boy])

  /*
   * DUVAR ÖLÇÜSÜ YAZILIRKEN DEĞİL, BİTİNCE UYGULANIYOR.
   *
   * Her tuşta uygulanınca "4" yazmak isteyen kullanıcı önce boş kutu,
   * sonra "4," görüyor ve duvar her harfte zıplıyordu. Enter ya da kutudan
   * çıkınca tek seferde uygulanıyor. Tasarımdan küçük duvar kabul edilmiyor
   * (sol paneldeki kuralın aynısı).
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

  /* Bakınma: yürürken sürükleyerek. Sürüklendiyse tıklama sayılmıyor. */
  const asagi = (e) => {
    basRef.current = { x: e.clientX, y: e.clientY }
    suruklendiRef.current = false
  }
  const hareket = (e) => {
    const b = basRef.current
    if (!b) return
    if (!suruklendiRef.current && Math.hypot(e.clientX - b.x, e.clientY - b.y) > 6) suruklendiRef.current = true
    if (kip !== 'yuru' || !suruklendiRef.current) return
    const bakis = bakisRef.current
    bakis.yaw -= (e.clientX - b.x) * 0.0045
    bakis.pitch = Math.min(1.2, Math.max(-1.2, bakis.pitch - (e.clientY - b.y) * 0.0045))
    basRef.current = { x: e.clientX, y: e.clientY }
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
  const altKenar = kap ? yer.v - kap.h / 2 : null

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
          {t('sanal.mesafe')}: <b>{mesafe > 0 ? yaz(mesafe, 1) : '—'} m</b>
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
            camera={{ fov: 50, near: 0.05, far: 200, position: [0, GOZ_YUKSEKLIGI, 6] }}
            style={{ cursor: kip === 'yuru' ? 'grab' : 'default' }}
          >
            <Sahne
              duvarEn={en}
              duvarBoy={boy}
              urun={urun}
              yer={yer}
              kap={kap}
              kip={kip}
              insanGoster={insanGoster}
              tuslarRef={tuslarRef}
              bakisRef={bakisRef}
              konumRef={konumRef}
              onTikla={tiklandi}
              onOlcu={setKap}
              onMesafe={setMesafe}
              suruklendiRef={suruklendiRef}
            />
          </Canvas>

          <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-black/55 px-3.5 py-1.5 text-[12.5px] text-neutral-200">
            {kip === 'yuru' ? t('sanal.ipucuYuru') : t('sanal.ipucuDon')}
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

        <aside className="shrink-0 overflow-y-auto border-t border-white/10 p-4 lg:w-72 lg:border-l lg:border-t-0">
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
                  className="w-20 rounded border border-white/20 bg-transparent px-2 py-1.5 text-right text-[14px] tabular-nums"
                />
                <span className="text-[12px] text-neutral-500">m</span>
              </label>
            ))}
          </div>
          <p className="m-0 mb-4 text-[11.5px] text-neutral-500">{t('sanal.duvarNot')}</p>

          <h3 className="m-0 mb-2 text-[14px] font-semibold">{t('sanal.ekran')}</h3>
          <div className="mb-3 rounded-lg bg-white/5 p-3 text-[12.5px] leading-relaxed text-neutral-400">
            {t('sanal.tasarim')}: <b className="text-neutral-200">{yaz(enM)} × {yaz(boyM)} m</b>
            {kap && (Math.abs(kap.w - enM) > 0.02 || Math.abs(kap.h - boyM) > 0.02) && (
              <>
                <br />
                {t('sanal.duvardaKaplar')}: <b className="text-neutral-200">{yaz(kap.w)} × {yaz(kap.h)} m</b>
              </>
            )}
            {altKenar != null && (
              <>
                <br />
                {t('sanal.yerden')}: <b className="text-neutral-200">{yaz(altKenar)} m</b>
              </>
            )}
          </div>
          {sigmiyor && (
            <p className="m-0 mb-3 rounded-lg bg-amber-500/15 px-3 py-2 text-[12px] text-amber-300">
              {t('sanal.sigmiyor')}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              elleRef.current = false
              if (kap) setYer(ilkYer(kap, en, boy))
            }}
            className="mb-4 w-full rounded-full border border-white/20 px-4 py-2 text-[13px] font-semibold hover:border-white/50"
          >
            {t('sanal.ortala')}
          </button>

          <label className="flex cursor-pointer items-center justify-between border-t border-white/10 pt-3 text-[13px] text-neutral-300">
            {t('sanal.insan')}
            <input
              type="checkbox"
              checked={insanGoster}
              onChange={(e) => setInsanGoster(e.target.checked)}
              className="h-4 w-4 accent-sky-500"
            />
          </label>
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
