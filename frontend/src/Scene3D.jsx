import { Suspense, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { U_MEKAN_DUVAR } from './featureFlags.js'
import Onay from './Onay.jsx'
import { useGovdeKilidi } from './hooks/useGovdeKilidi.js'
import { Canvas, useThree, useFrame } from '@react-three/fiber'
import { OrbitControls, Environment, ContactShadows } from '@react-three/drei'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { USDZExporter } from 'three/examples/jsm/exporters/USDZExporter.js'
import * as THREE from 'three'
import { useLang } from './useLang.js'
import { curveDepthFor, DEFAULT_CONTENT_SRC, LED_CANLILIK } from './content.js'
import { videoSrcFor, createVideoElement, videoKapagi, kaynakKutusu } from './videoContent.js'
import { ornekKirpKutusu } from './ornekKirp.js'
import { birlesimDilimleri } from './birlesimOlcu.js'
/* AR yerleştirme akışının görünen parçaları kamera ekranıyla ORTAK — bkz. ArYerlestirme.jsx */
import {
  YerlestirKatmani,
  AraclarSutunu,
  TusTakimi,
} from './ArYerlestirme.jsx'

/**
 * GERÇEK 3D GÖRÜNÜM (react-three-fiber) — mevcut 2D Canvas/SVG önizlemenin
 * yanına eklenen, gerçek bir sahne grafiği kullanan üçüncü görselleştirme modu.
 *
 * Neden ayrı bir bileşen ve mevcut WallPreview/ArView'ın yerini almıyor:
 *   - WallPreview (2D) ve ArView (kamera üzeri 2D overlay) zaten olgun ve
 *     performanslı; ölçü etiketleri, kavis, çoklu ekran gibi ince işler o
 *     tarafta duruyor. Onları three.js'e taşımak büyük bir yeniden yazım
 *     gerektirir ve regresyon riski taşır.
 *   - Bu bileşen, "gerçek 3D" ihtiyacını (HDRI ışıklandırma, serbest kamera
 *     döndürme, WebXR/AR için dışa aktarılabilir bir 3D model) katmanlı bir
 *     şekilde ekliyor: kullanıcı isterse açar, kapatırsa hiçbir maliyeti yok
 *     (kod bölünmüş/dynamic import ile yüklenir).
 *
 * LOD (Level of Detail) STRATEJİSİ:
 *   - Kabin sayısı arttıkça (büyük video duvarları) tek tek "çerçeveli kutu"
 *     yerine paylaşılan bir geometri instance'lanır (GPU'da tek draw call'a
 *     yakın maliyet). Bkz. `Instances`/`Instance` kullanımı.
 *   - 200'den fazla kabin olduğunda çerçeve/bezel çizgileri (ince detay)
 *     tamamen kaldırılır, yalnızca düz panel + doku kalır — hem çizim
 *     maliyeti hem de bellek düşer (bkz. `detailLevel`).
 *   - Kamera belli bir uzaklığın ötesindeyken (`camera.position.z` eşiği)
 *     doku çözünürlüğü ihtiyacı da azalır; `texture.anisotropy` ve
 *     `minFilter` ayarları bunu göz önünde bulundurur.
 */

const MAX_DETAILED_CABINETS = 200

/** İç L tipinde iki kanadın arasındaki açı 90° — yani her kanat eksenden 45° döner. */
const L_YARIM_ACI = Math.PI / 4

/**
 * EKRAN BİÇİMİ 3D'de
 *
 * 2D önizleme (WallPreview/CurvedScreen) düz, dışa kavisli, içe kavisli ve iç L
 * tipini çiziyordu; 3D sahne ise her yapılandırmayı düz duvar olarak gösteriyor,
 * yani seçilen biçim burada kayboluyordu. Aşağıdaki üç bileşen o boşluğu kapatır.
 *
 * Kavis derinliği 2D ile AYNI kaynaktan (`curveDepthFor`) geliyor — iki görünüm
 * arasında kavis miktarı tutarsız görünmesin diye.
 */

/**
 * ESNEK KABİN GÖVDESİ
 *
 * Kabinler DÜZ kutu olarak çizildiğinde kavisli duvarın dikişleri açılıyor:
 * kutu merkezleri R yarıçapındaki yayda dursa da kutunun ön yüzü konkavda
 * yaydan içeride, konveksde dışarıda kalıyor. İçerideki/dışarıdaki kirişin
 * boyu kabin genişliğinden farklı olduğu için komşu kutular ön kenarlarında
 * ya birbirini deliyor ya da aralarında kama biçimli karanlık yarıklar
 * bırakıyor — ekran görüntüsündeki dikey koyu bantlar buydu.
 *
 * Gerçek LED kabinleri esnek: kavis kabinin KENDİ içinde massediliyor, kabin
 * yayı takip ediyor. Burada da her kabin düz kutu yerine yayın üstüne oturan
 * bükülmüş bir dilim olarak üretiliyor; böylece ön yüzler her kavis
 * miktarında uç uca geliyor ve dikişte kalınlık görünmüyor.
 *
 * Tüm kabinler tek bir BufferGeometry'de birleştiriliyor (Instances bir kutuyu
 * paylaştığı için kabin başına farklı büküm veremezdi).
 */
/*
 * GÖRSEL TASARIM EKRANINDAKİYLE AYNI CANLILIKTA.
 *
 * Tasarım ekranı yayındaki görsele LED_LIT_FILTER uyguluyor (doygunluk,
 * parlaklık, karşıtlık); 3B'de ham görsel çiziliyordu ve yanında soluk
 * kalıyordu. CSS süzgecinin aynı hesabı burada, aynı sayılarla (sRGB'ye
 * çevrildikten sonra) yapılıyor.
 */
const sayi = (v) => Number(v).toFixed(4)
function ledCanlilik(shader) {
  const { doygunluk, parlaklik, karsitlik } = LED_CANLILIK
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <colorspace_fragment>',
    `#include <colorspace_fragment>
    {
      vec3 c = gl_FragColor.rgb;
      c = clamp(mix(vec3(dot(c, vec3(0.213, 0.715, 0.072))), c, ${sayi(doygunluk)}), 0.0, 1.0);
      c = clamp(c * ${sayi(parlaklik)}, 0.0, 1.0);
      gl_FragColor.rgb = clamp((c - 0.5) * ${sayi(karsitlik)} + 0.5, 0.0, 1.0);
    }`,
  )
}

function esnekKabinGovdesi({ cabH, cabD, rows, R, aci, konkav }) {
  const totalH = rows * cabH
  const yAlt = -totalH / 2
  const yUst = totalH / 2
  // Yayı tek seferde böl: kabin sınırı yok, dolayısıyla dikiş de yok.
  const dilim = Math.max(1, Math.ceil(aci / 0.035))

  const pos = []
  const idx = []

  for (let i = 0; i <= dilim; i++) {
    const a = -aci / 2 + (aci * i) / dilim
    const on = yayNoktasi(a, R, konkav, cabD / 2)
    const arka = yayNoktasi(a, R, konkav, -cabD / 2)
    // Halka başına 4 köşe: ön-alt, ön-üst, arka-üst, arka-alt
    pos.push(on.x, yAlt, on.z)
    pos.push(on.x, yUst, on.z)
    pos.push(arka.x, yUst, arka.z)
    pos.push(arka.x, yAlt, arka.z)
  }

  // Halkalar arası dört yüzey şeridi (ön, üst, arka, alt)
  for (let i = 0; i < dilim; i++) {
    const sIdx = i * 4
    const n = sIdx + 4
    for (let k = 0; k < 4; k++) {
      const a = sIdx + k
      const b = sIdx + ((k + 1) % 4)
      const c2 = n + ((k + 1) % 4)
      const d = n + k
      idx.push(a, b, c2, a, c2, d)
    }
  }

  // İki uç kapak
  const ilk = 0
  const sonHalka = dilim * 4
  idx.push(ilk, ilk + 2, ilk + 1, ilk, ilk + 3, ilk + 2)
  idx.push(sonHalka, sonHalka + 1, sonHalka + 2, sonHalka, sonHalka + 2, sonHalka + 3)

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Kiriş genişliği ve sarkma derinliğinden yarıçap + toplam yay açısı. */
function yayOlculeri(genislik, derinlik) {
  const d = Math.max(0.0001, derinlik)
  const R = (genislik * genislik) / (8 * d) + d / 2
  const aci = 2 * Math.asin(Math.min(1, genislik / (2 * R)))
  return { R, aci }
}

/**
 * Bir sütunun yay üzerindeki konumu ve kendi ekseni etrafındaki dönüşü.
 *
 * `d` verilirse nokta yaydan d kadar DIŞARI (izleyiciye doğru, yani yüzey
 * normali boyunca) kaydırılır. Bu, içerik yüzeyini kabinlerin önüne koymak için
 * şart: kaydırma dünya-z'sinde yapılırsa kenarlarda panel eğildiği için kayma
 * normal yönünde küçülüyor, yüzey kabinlerin içine gömülüyor ve ekran
 * mavi/siyah şeritler halinde parçalanmış görünüyordu (z-fighting).
 */
function yayNoktasi(a, R, konkav, d = 0) {
  /*
   * İşaret: içe kavisli (konkav) ekranda kenarlar İZLEYİCİYE doğru gelir, orta
   * geride kalır; dışa kavislide tersi. Panelin dönüşü de aynı işaretle ters
   * yönde — böylece her kabin yayın teğetinde durur, kenarlar birbirine girmez.
   */
  const u = konkav ? -1 : 1 // yayın merkezi konkavda önde, konveksde arkada
  const merkezZ = -u * R
  const yaricap = R + u * d // konkavda dışarısı KÜÇÜK yarıçap tarafıdır
  return {
    x: yaricap * Math.sin(a),
    z: merkezZ + u * yaricap * Math.cos(a),
    rotY: u * a,
  }
}

/** Kavisli bir duvarın yarıçapı ve toplam yay açısı (kabinden türetilmiş adımla). */
function kavisOlculeri(cols, cabW, curveAmount, konkav) {
  const totalW = cols * cabW
  const derinlik = (Math.max(0, Math.min(100, curveAmount)) / 100) * totalW * curveDepthFor(konkav)
  const { R } = yayOlculeri(totalW, derinlik)
  const adim = 2 * Math.asin(Math.min(1, cabW / (2 * R)))
  return { R, aci: adim * cols }
}

/**
 * Bir ekranın UÇ NOKTALARI: sol ve sağ kenarının, ekranın kendi merkezine göre
 * konumu (x, z) ve o kenardaki yüzey açısı.
 *
 * Çoklu ekranda ekranlar bu uçlardan birbirine EKLENİYOR. Yalnızca X'te genişlik
 * toplamak yetmez: kavisli ekranın uçları merkezine göre ileri/geri kaçar, iç L
 * tipinin uçları ise hem yana hem öne gider. Uçlar eşleştirilmezse yan yana
 * duran farklı türler arasında hem yatay hem derinlik farkı kalıyor, ekranlar
 * kopuk görünüyordu.
 *
 * Açı = o kenardaki panelin Y ekseni etrafındaki dönüşü; iki ekranın birleştiği
 * yerde aradaki dönüş farkı dikiş payını belirler (bkz. dikisPayi).
 */
function ekranUclari(s, cabW, curveAmount) {
  const cols = Math.max(1, s.cols || 1)
  const tip = s.type || 'flat'

  if (tip === 'lshape') {
    const solCols = Math.max(1, s.leftCols || Math.ceil(cols / 2))
    const sagCols = Math.max(1, s.rightCols || Math.max(1, cols - solCols))
    const cos = Math.cos(L_YARIM_ACI)
    const sin = Math.sin(L_YARIM_ACI)
    /* 'ice' oda köşesi: dikiş UZAKTA, kanatlar geriye açılıyor. */
    const y = s.lYon === 'disa' ? 1 : -1
    return {
      sol: { x: -solCols * cabW * cos, z: y * solCols * cabW * sin, aci: y * L_YARIM_ACI },
      sag: { x: sagCols * cabW * cos, z: y * sagCols * cabW * sin, aci: -y * L_YARIM_ACI },
    }
  }

  if (tip === 'curved' || tip === 'curvedIn') {
    const konkav = tip === 'curvedIn'
    const { R, aci } = kavisOlculeri(cols, cabW, curveAmount, konkav)
    const uc = yayNoktasi(aci / 2, R, konkav)
    return {
      sol: { x: -uc.x, z: uc.z, aci: -uc.rotY },
      sag: { x: uc.x, z: uc.z, aci: uc.rotY },
    }
  }

  /*
   * BİRLEŞİMDEKİ DÜZ EKRAN KENDİ AÇISIYLA DURUYOR.
   *
   * L, U ve açılı grupta her ekranın düzlemdeki açısı 'yon' alanında
   * geliyor (bkz. App → birlesimGeometrisi). Burada okunmadığı için üç
   * ekranlı bir U, 3D'de yan yana dizilmiş düz bir şerit oluyordu.
   *
   * rotateY(t) en eksenini (cos t, 0, −sin t) yapıyor; uçlar da aynı
   * eksende, yani zincir kendiliğinden köşeden kırılıyor.
   */
  const yari = (cols * cabW) / 2
  const t = Number.isFinite(s.yon) ? s.yon : 0
  return {
    sol: { x: -yari * Math.cos(t), z: yari * Math.sin(t), aci: t },
    sag: { x: yari * Math.cos(t), z: -yari * Math.sin(t), aci: t },
  }
}

/**
 * DİKİŞ PAYI
 *
 * İçerik yüzeyi kabinlerin ÖN yüzünde durur. İki ekran birbirine açılı
 * birleştiğinde (iç L'nin dış ucu, komşu ekranın başlangıcı) bu iki ön yüz
 * köşede birbirinden uzaklaşır ve aradan kabin kalınlığı görünür — ekran
 * görüntüsündeki koyu şerit. Gerçekte köşe kabinleri gönyeli kesilir, kalınlık
 * görünmez.
 *
 * Karşılığı: birleşen kenarda içerik yüzeyi, iki yüzey arasındaki DÖNÜŞ kadar
 * uzatılır: pay = mesafe × tan(dönüş / 2). 90°'lik köşede bu tam olarak
 * mesafeye eşit olur (tan45 = 1) ve iki yüzey köşede birebir buluşur; düz iki
 * ekran arasında dönüş sıfır olduğu için pay da sıfırdır.
 *
 * Yalnızca DIŞA dönen (konveks) köşelerde gerek var; içe dönen köşelerde iki
 * yüzey zaten örtüşür. Serbest (komşusuz) kenarlara da pay verilmez, oralarda
 * panel havada uzamasın.
 */
const onYuzMesafesi = (cabD) => cabD / 2 + 0.002

function dikisPayi(cabD, donus) {
  if (!(donus > 0.0001)) return 0
  // Dönüş 180°'ye yaklaşırsa tanjant patlar; makul bir tavanla sınırlanır
  return onYuzMesafesi(cabD) * Math.min(4, Math.tan(Math.min(donus, Math.PI * 0.8) / 2))
}

/** Düz bir kabin duvarı + önüne gerilen içerik düzlemi. */
function DuzDuvar({ cabW, cabH, cabD, cols, rows, texture, showBezels, uvOffset = 0, uvRepeat = 1, uvOffsetY = 0, uvRepeatY = 1, payL = 0, payR = 0 }) {
  const totalW = cols * cabW
  const totalH = rows * cabH

  /*
   * GOVDE TEK PARCA.
   *
   * Her kabin ayri bir kutu olarak ciziliyordu; kutular bitisik olsa bile
   * komsu yuzeyler birlesim yerinde ince cizgiler olusturuyor ve ekranin
   * arkasi parcali gorunuyordu. Govde artik ekranin tamami kadar tek bir
   * kutu: hicbir birlesim izi kalmiyor.
   *
   * Kabin sayisi Teknik Ozellikler'de yaziyor; 3D sahnenin isi tasarimi
   * butun gostermek.
   */
  return (
    <group>
      <mesh>
        <boxGeometry args={[totalW, totalH, cabD]} />
        <meshStandardMaterial roughness={0.55} metalness={0.15} color="#12151c" />
      </mesh>

      <mesh position={[(payR - payL) / 2, 0, cabD / 2 + 0.002]}>
        <planeGeometry args={[totalW + payL + payR, totalH]} />
        <IcerikMalzemesi
          texture={texture}
          uvOffset={uvOffset}
          uvRepeat={uvRepeat}
          uvOffsetY={uvOffsetY}
          uvRepeatY={uvRepeatY}
        />
      </mesh>
    </group>
  )
}

/** Kavisli duvar: kabinler yay üzerine dizilir, içerik düzlemi de aynı yaya bükülür. */
function KavisliDuvar({ cabW, cabH, cabD, cols, rows, texture, showBezels, curveAmount, konkav, uvOffset = 0, uvRepeat = 1, payL = 0, payR = 0 }) {
  const totalW = cols * cabW
  const totalH = rows * cabH
  /*
   * KABİNLER ARASINDA BOŞLUK OLMAMALI
   *
   * Yarıçap toplam genişlikten (kiriş) hesaplanıyor, ama sütunlar yaya EŞİT AÇI
   * ile bölünürse her kabinin kapladığı kiriş kabin genişliğinden bir tık uzun
   * düşüyor; düz kutular yayda uç uca gelmiyor ve dikişlerde kama biçimli
   * boşluklar açılıyordu (ekran görüntüsündeki yarıklar).
   *
   * Doğrusu açıyı kabinden türetmek: bir kabin yayda tam olarak kendi
   * genişliği kadar KİRİŞ kaplasın, yani adım açısı 2·asin(cabW / 2R). Gerçek
   * LED kabinleri de esnek olduğundan kavis kabinin kendi içinde massedilir —
   * komşular birbirine değmeye devam eder. Toplam yay açısı da bu adımların
   * toplamı; içerik yüzeyi aynı açıyı kullandığı için panelle birebir örtüşür.
   */
  const { R, aci } = useMemo(
    () => kavisOlculeri(cols, cabW, curveAmount, konkav),
    [cols, cabW, curveAmount, konkav],
  )

  // Kabin gövdeleri: düz kutu değil, yayı takip eden bükülmüş dilimler
  const govde = useMemo(
    () =>
      esnekKabinGovdesi({
        cabH,
        cabD,
        rows,
        R,
        aci,
        konkav,
      }),
    [cabH, cabD, rows, R, aci, konkav],
  )

  useEffect(() => () => govde.dispose(), [govde])

  /*
   * İçerik yüzeyi: düz bir düzlemin köşe noktaları yayın üstüne taşınıyor.
   * (CylinderGeometry yerine bu yol seçildi; UV'ler düzlemdeki gibi kalıyor,
   * yani içerik 2D önizlemedeki gibi kırpılmadan geriliyor.)
   */
  const geometri = useMemo(() => {
    const seg = Math.max(24, Math.min(160, cols * 4))
    const g = new THREE.PlaneGeometry(totalW + payL + payR, totalH, seg, 1)
    const p = g.attributes.position
    // Dikiş payı yaya AÇI olarak eklenir: pay uzunluğu / yarıçap
    const acıPayL = payL / R
    const acıPayR = payR / R
    const genisAci = aci + acıPayL + acıPayR
    const merkezKayma = (acıPayR - acıPayL) / 2
    for (let i = 0; i < p.count; i++) {
      const oran = p.getX(i) / (totalW + payL + payR) // -0.5 .. 0.5
      const a = oran * genisAci + merkezKayma
      // Yüzey, kabinlerin ön yüzünden 2 mm dışarıda — normal boyunca kaydırılır
      const { x, z } = yayNoktasi(a, R, konkav, cabD / 2 + 0.002)
      p.setX(i, x)
      p.setZ(i, z)
    }
    p.needsUpdate = true
    g.computeVertexNormals()
    return g
  }, [totalW, totalH, cols, aci, R, konkav, cabD, payL, payR])

  // Geometri yeniden üretildiğinde eskisinin GPU belleği bırakılmalı
  useEffect(() => () => geometri.dispose(), [geometri])

  return (
    <group>
      <mesh geometry={govde}>
        <meshStandardMaterial roughness={0.55} metalness={0.15} color="#12151c" />
      </mesh>

      <mesh geometry={geometri}>
        <IcerikMalzemesi texture={texture} uvOffset={uvOffset} uvRepeat={uvRepeat} />
      </mesh>
    </group>
  )
}

/** İç L tipi: iki düz kanat ortada 90°'lik bir köşe yapar. */
function LDuvar({ cabW, cabH, cabD, cols, rows, texture, showBezels, leftCols, rightCols, lYon = 'ice', uvOffset = 0, uvRepeat = 1, payL = 0, payR = 0 }) {
  const solCols = Math.max(1, leftCols || Math.ceil(cols / 2))
  const sagCols = Math.max(1, rightCols || Math.max(1, cols - solCols))
  const toplamCols = solCols + sagCols
  const solW = solCols * cabW
  const sagW = sagCols * cabW
  const cos = Math.cos(L_YARIM_ACI)
  /* 'ice' oda köşesi: dikiş uzakta kalsın diye kanatlar GERİYE açılıyor. */
  const sin = Math.sin(L_YARIM_ACI) * (lYon === 'disa' ? 1 : -1)
  const donus = L_YARIM_ACI * (lYon === 'disa' ? 1 : -1)

  /*
   * Köşe (dikiş) orijinde; iki kanat oradan izleyiciye doğru açılıyor. Kanat
   * merkezleri kendi uzunluklarının yarısı kadar dışarı kaydırılıyor, dönüşleri
   * ±45° — aradaki açı 90°, dikişte boşluk kalmıyor.
   *
   * İçerik tek görsel: her kanat dokunun kendi sütun payına düşen dilimini
   * gösteriyor (uvOffset/uvRepeat), 2D'deki bölme mantığıyla aynı.
   *
   * Dikiş payı kanatların DIŞ uçlarına verilir (sol kanadın local -x'i, sağ
   * kanadın local +x'i): komşu ekranla birleşen kenarlar bunlar. Ortadaki köşe
   * içbükey olduğu için iki yüzey orada zaten örtüşür, pay gerekmez.
   */
  return (
    <group>
      <group position={[-(solW / 2) * cos, 0, (solW / 2) * sin]} rotation={[0, donus, 0]}>
        <DuzDuvar
          cabW={cabW}
          cabH={cabH}
          cabD={cabD}
          cols={solCols}
          rows={rows}
          texture={texture}
          showBezels={showBezels}
          uvOffset={uvOffset}
          uvRepeat={uvRepeat * (solCols / toplamCols)}
          payL={payL}
        />
      </group>
      <group position={[(sagW / 2) * cos, 0, (sagW / 2) * sin]} rotation={[0, -donus, 0]}>
        <DuzDuvar
          cabW={cabW}
          cabH={cabH}
          cabD={cabD}
          cols={sagCols}
          rows={rows}
          texture={texture}
          showBezels={showBezels}
          uvOffset={uvOffset + uvRepeat * (solCols / toplamCols)}
          uvRepeat={uvRepeat * (sagCols / toplamCols)}
          payR={payR}
        />
      </group>
    </group>
  )
}

/**
 * İçerik yüzeyinin malzemesi. Doku yoksa 2D'deki "yayında panel" görünümüne
 * denk düşen mavi ışıklı yüzey kullanılır.
 *
 * uvOffset/uvRepeat verilirse doku yatayda dilimlenir — L tipinde iki kanadın
 * tek bir görseli paylaşması için gerekli. Doku paylaşıldığı için her dilim
 * kendi klonunu kullanır (repeat/offset dokunun kendi özelliği).
 */
function IcerikMalzemesi({ texture, uvOffset = 0, uvRepeat = 1, uvOffsetY = 0, uvRepeatY = 1 }) {
  const dilim = useMemo(() => {
    if (!texture) return null
    if (uvOffset === 0 && uvRepeat === 1 && uvOffsetY === 0 && uvRepeatY === 1) return texture
    const t = texture.clone()
    t.needsUpdate = true
    /* Video dokusunun klonu: her karede asıl dokuyla birlikte tazelenir. */
    texture.userData?.klonlar?.add?.(t)
    /* UV'nin dikey sıfırı ALTTA: görselin alt yarısı offset 0, repeat 0,5. */
    t.offset.set(uvOffset, uvOffsetY)
    t.repeat.set(uvRepeat, uvRepeatY)
    return t
  }, [texture, uvOffset, uvRepeat, uvOffsetY, uvRepeatY])

  useEffect(() => {
    if (dilim && dilim !== texture)
      return () => {
        texture?.userData?.klonlar?.delete?.(dilim)
        dilim.dispose()
      }
    return undefined
  }, [dilim, texture])

  if (dilim) return <meshBasicMaterial map={dilim} toneMapped={false} onBeforeCompile={ledCanlilik} />
  /*
   * İÇERİK YOKSA KAPALI LED.
   *
   * Doku yokken yüzey mavi ve ışıklı çiziliyordu; oysa "LED EKRAN"
   * seçeneği "içerik yok" demek. Kapalı bir panel koyu ve mat görünür —
   * 2D önizlemedeki karşılığı da bu.
   */
  return <meshStandardMaterial color="#0d0f12" roughness={0.85} metalness={0.1} />
}

/**
 * İlk kare çizildiğinde haber verir.
 *
 * Sahne kurulurken tuval kapkara duruyor; "yüklendi" diyebilmek için
 * gerçekten bir kare çizilmesini beklemek gerekiyor — bileşenin monte
 * olması yetmiyor, asıl bekleme geometri ve dokularda.
 */
function IlkKare({ onIlkKare }) {
  const bildirildi = useRef(false)
  useFrame(() => {
    if (bildirildi.current) return
    bildirildi.current = true
    onIlkKare?.()
  })
  return null
}

/** Tek bir ekranı, biçimine göre doğru duvar bileşeniyle çizer. */
function Duvar({ ortak, screenType, curveAmount, leftCols, rightCols, lYon, uvOffset, uvRepeat, uvOffsetY, uvRepeatY, payL, payR }) {
  const uv = { uvOffset, uvRepeat, uvOffsetY, uvRepeatY, payL, payR }
  if (screenType === 'lshape') {
    return <LDuvar {...ortak} {...uv} leftCols={leftCols} rightCols={rightCols} lYon={lYon} />
  }
  if (screenType === 'curved' || screenType === 'curvedIn') {
    return <KavisliDuvar {...ortak} {...uv} curveAmount={curveAmount} konkav={screenType === 'curvedIn'} />
  }
  return <DuzDuvar {...ortak} {...uv} />
}

/**
 * Sahnedeki ekran(lar).
 *
 * `screens` verilmişse çoklu ekran düzeni çizilir: 2D önizlemedeki gibi ekranlar
 * yan yana, aralarında boşluk olmadan ve ALTTAN hizalı dizilir; tek içerik
 * görseli şeridin tamamına yayılıp her ekranın genişlik payına düşen dilimi o
 * ekrana verilir. Her ekran kendi biçimini (düz / kavisli / iç L) korur.
 */
/**
 * BİR İÇERİĞİN DOKUSU.
 *
 * Görsel ve video aynı yoldan geçiyor: görselde doğrudan doku, videoda her
 * karesi bir tuvale çizilen tuval dokusu (bkz. aşağıdaki açıklama). Kanca
 * olarak ayrıldı ki HER EKRAN kendi dokusunu kurabilsin — "Her ekran ayrı"
 * seçiliyken bütün ekranlar tek bir görseli gösteriyordu.
 */
function useIcerikDokusu(content, contentUrl) {
  /* Örnek görselin adresi orana göre değişebiliyor (bkz. ornekKirp.js). */
  const ornekSrc = DEFAULT_CONTENT_SRC
  const src = useMemo(() => {
    if (content === 'photo') return ornekSrc
    if (content === 'upload' && contentUrl) return contentUrl
    // Geriye dönük: içerik türü bilinmiyorsa elde bir URL varsa o kullanılır
    if (!content && contentUrl) return contentUrl
    return null
  }, [content, contentUrl, ornekSrc])

  // VİDEO içerik ('Örnek video' ve yüklenen video) — 2D tarafla aynı kural
  const videoSrc = useMemo(() => videoSrcFor(content, contentUrl), [content, contentUrl])

  /*
   * VİDEO DA 3D'DE VE AR'DE GÖRÜNÜR.
   *
   * Video doğrudan THREE.VideoTexture ile de verilebilirdi, ama AR için sahne
   * GLB dosyasına aktarılıyor ve GLTFExporter video dokusunu yazamıyor: AR'de
   * panel boş kalırdı. Bunun yerine videonun kareleri bir tuvale çiziliyor ve
   * tuval dokusu kullanılıyor. Tuval hem 3D'de canlı akar hem de dışa
   * aktarımda o anki kare gömülü görsel olarak GLB'ye girer.
   */
  const texture = useMemo(() => {
    if (videoSrc) {
      const tuval = document.createElement('canvas')
      tuval.width = 1280
      tuval.height = 720
      const ctx = tuval.getContext('2d')
      ctx.fillStyle = '#0a0a0a'
      ctx.fillRect(0, 0, tuval.width, tuval.height)
      const tex = new THREE.CanvasTexture(tuval)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 4
      // Video öğesi dokunun yanında taşınır ki her karede ondan okunabilsin
      const v = createVideoElement(videoSrc)
      tex.userData.video = v
      /*
       * EKRANLARA BÖLÜNMÜŞ VİDEO DA AKIYOR.
       *
       * "Ekranlara böl"de her ekran dokunun bir KLONUNU kullanıyor (kendi
       * UV dilimi için). Her karede yalnızca asıl doku tazeleniyordu;
       * klonlar ilk (siyah) karede kalıyor, 3D'de ekranlar simsiyah
       * görünüyordu. Klonlar burada tutuluyor ve her karede onlar da
       * tazeleniyor (bkz. IcerikMalzemesi).
       */
      tex.userData.klonlar = new Set()
      /*
       * SİYAH BEKLEME YOK: video inene kadar örnek videonun kapak karesi
       * çiziliyor. Yüklenen videoda ilk kare hazır olur olmaz çiziliyor.
       */
      const kapak = videoKapagi(videoSrc)
      if (kapak) {
        const im = new Image()
        im.onload = () => {
          if (v.readyState >= 2) return
          const kk = ornekKirpKutusu(im.naturalWidth, im.naturalHeight)
          ctx.drawImage(im, kk.sx, kk.sy, kk.sw, kk.sh, 0, 0, tuval.width, tuval.height)
          tex.needsUpdate = true
          for (const k of tex.userData.klonlar) k.needsUpdate = true
        }
        im.src = kapak
      }
      return tex
    }
    if (!src) return null
    const loader = new THREE.TextureLoader()
    const tex = loader.load(src)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }, [src, videoSrc])

  // Doku değişince/sahne kapanınca video ve doku bırakılır
  useEffect(() => {
    return () => {
      const v = texture?.userData?.video
      if (v) {
        v.pause()
        v.removeAttribute('src')
        v.load()
      }
      texture?.dispose?.()
    }
  }, [texture])

  // Her karede videonun o anki görüntüsü tuvale çizilir
  useFrame(() => {
    const v = texture?.userData?.video
    if (!v || v.readyState < 2) return
    const tuval = texture.image
    const ctx = tuval.getContext('2d')
    const k = kaynakKutusu(v)
    if (!k) return
    ctx.drawImage(v, k.sx, k.sy, k.sw, k.sh, 0, 0, tuval.width, tuval.height)
    texture.needsUpdate = true
    const klonlar = texture.userData.klonlar
    if (klonlar) for (const k of klonlar) k.needsUpdate = true
  })

  return texture
}

/** İçerik gerçekten bir görsel/video mu (LED yüzey ve "yok" sayılmıyor). */
const icerikDolu = (c) => c && c !== 'led' && c !== 'none'

/**
 * ŞERİTTEKİ TEK EKRAN — kendi içeriğiyle.
 *
 * Ekranın kendi kaydında içerik varsa o kullanılıyor ("Her ekran ayrı");
 * yoksa tasarımın geneli. Paylaşılan tek görselde her ekran aynı kaynağı
 * alıyor ve uv dilimiyle kendi payını gösteriyor (bkz. uvOffset/uvRepeat).
 */
/*
 * DOKU EKRAN BAŞINA BİR KEZ.
 *
 * Yay dilimlere bölünüyor; her dilim ayrı bir bileşen olsaydı aynı görsel
 * dilim sayısı kadar kurulur, VİDEO içerikte de dilim sayısı kadar <video>
 * açılırdı. Bileşen bu yüzden ekranın BÜTÜN dilimlerini çiziyor: doku tek.
 * Küp yüzü tek parça geliyor ve dışarıda konumlandığı için eski yoldan
 * (yalnızca 'y') çizilmeye devam ediyor.
 */
function EkranYuzeyi({ y, dilimler, ortak, curveAmount, genel }) {
  const parcalar = dilimler || [y]
  const s = parcalar[0].s
  const kendi = icerikDolu(s.content)
    ? { content: s.content, contentUrl: s.contentUrl || null }
    : genel
  const texture = useIcerikDokusu(kendi.content, kendi.contentUrl)
  const yuzey = (d) => (
    <Duvar
      ortak={{ ...ortak, cols: d.cols ?? d.s.cols, rows: d.s.rows, texture }}
      screenType={d.s.type || 'flat'}
      curveAmount={curveAmount}
      leftCols={d.s.leftCols}
      lYon={d.s.lYon}
      rightCols={d.s.rightCols}
      uvOffset={d.uvOffset}
      uvRepeat={d.uvRepeat}
      uvOffsetY={d.uvOffsetY}
      uvRepeatY={d.uvRepeatY}
      payL={d.payL}
      payR={d.payR}
    />
  )
  if (!dilimler) return yuzey(y)
  return (
    <group>
      {parcalar.map((d) => (
        <group key={d.key} position={[d.x, d.y, d.z]} rotation={[0, d.rot || 0, 0]}>
          {yuzey(d)}
        </group>
      ))}
    </group>
  )
}

/**
 * KÜPÜN ÜST YÜZÜ — TEK PARÇA KAPAK, İÇERİĞİ DÖRT ÜÇGEN.
 *
 * 2D'de kapak tek bir görselin kutunun açılımı gibi dört üçgene bölünmüş
 * hâli (bkz. Kup2D). Aynı görüntü burada bir tuvale çiziliyor ve kapak
 * düzlemine doku olarak veriliyor: her üçgen görselin kendi payını dış
 * kenardan merkeze doğru gösteriyor. Tuval dokusu GLB'ye de gömülebiliyor,
 * yani AR'de de aynı kapak görünüyor.
 */
function kapakTuvali(gorsel) {
  const S = 1024
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#0a0a0a'
  ctx.fillRect(0, 0, S, S)
  /*
   * ÜST YÜZ — 2D TUVALDEKİ AÇILIMIN AYNISI.
   *
   * Görselin ÜST yarısı dört eşit parça; her parçadan tabanı parçanın alt
   * kenarı, ucu üst ortası olan bir üçgen kesiliyor ve o üçgen kendi yan
   * yüzünün kenarına oturuyor, ucu ortaya bakıyor. Yan yüz görselin ALT
   * yarısının aynı çeyreğini gösterdiği için ikisi birleşim çizgisinde
   * aynı satırda buluşuyor: görüntü kopmadan devam ediyor.
   *
   * Eskiden her üçgene görselin TAMAMI çiziliyor, üstelik kimi üçgende
   * aynalanıyordu: ortada iç içe geçen bir tünel çıkıyordu. Burada yalnızca
   * DÖNME var (ayna yok), o yüzden görüntü hiçbir yerde ters düşmüyor.
   *
   * Tuvalin ön kenarı alt, arka kenarı üst. Tuval, tabanı alt kenara gelen
   * bir yerel çerçeveye döndürülüyor; üçgen de o çerçevede hep "alt üçgen".
   */
  const W = gorsel.naturalWidth || gorsel.width
  const H = gorsel.naturalHeight || gorsel.height
  const donmeler = [0, -Math.PI / 2, Math.PI, Math.PI / 2]
  for (let i = 0; i < 4; i++) {
    ctx.save()
    ctx.translate(S / 2, S / 2)
    ctx.rotate(donmeler[i])
    ctx.translate(-S / 2, -S / 2)
    ctx.beginPath()
    ctx.moveTo(0, S)
    ctx.lineTo(S, S)
    ctx.lineTo(S / 2, S / 2)
    ctx.closePath()
    ctx.clip()
    /* Kaynak: görselin üst yarısının i. çeyreği. Hedef: alt yarı kutusu. */
    ctx.drawImage(gorsel, (i * W) / 4, 0, W / 4, H / 2, 0, S / 2, S, S / 2)
    ctx.restore()
  }
  return c
}

function KupKapak({ kup, cabD, genel }) {
  const ust = kup.ust
  const icerik = icerikDolu(ust?.content)
    ? { content: ust.content, contentUrl: ust.contentUrl || null }
    : genel
  const src =
    icerik?.content === 'photo'
      ? DEFAULT_CONTENT_SRC
      : icerik?.content === 'upload' && icerik.contentUrl
        ? icerik.contentUrl
        : null
  const [doku, setDoku] = useState(null)
  useEffect(() => {
    if (!src) {
      setDoku(null)
      return undefined
    }
    let birakildi = false
    const g = new Image()
    g.crossOrigin = 'anonymous'
    g.onload = () => {
      if (birakildi) return
      const tex = new THREE.CanvasTexture(kapakTuvali(g))
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 4
      setDoku(tex)
    }
    g.src = src
    return () => {
      birakildi = true
    }
  }, [src])
  useEffect(() => () => doku?.dispose?.(), [doku])

  /*
   * KAPAK KUTUNUN ÜSTÜNÜ TAMAMEN KAPLIYOR.
   *
   * Yüzey 5. ekranın kendi ölçüsünde çiziliyordu; o ölçü kutunun üstünden
   * küçük kaldığında çevresinde kasanın koyu rengi kalıyor, üstten bakışta
   * iç içe küçülen kareler (koyu çerçeve → açık yüzey → koyu gövde) bir
   * tünel gibi görünüyordu. Yan yüzlerin görüntü düzlemi gövdenin cabD/2
   * kadar ÖNÜNDE durduğu için kapak da o dış yüzeye kadar uzuyor: kenarlar
   * yan yüzlerin dış yüzüyle hizalı, arada koyu şerit kalmıyor.
   */
  const en = kup.en + cabD
  const derin = kup.derin + cabD
  return (
    <group position={[0, kup.boy / 2, 0]}>
      {/* Gövde: kapağın kendi kalınlığı, kutunun kasasıyla aynı koyu renk. */}
      <mesh position={[0, -cabD / 2, 0]}>
        <boxGeometry args={[en, cabD, derin]} />
        <meshStandardMaterial roughness={0.55} metalness={0.15} color="#12151c" />
      </mesh>
      {/* Yüzey: yukarı bakan düzlem, içeriği dört üçgen. */}
      <mesh position={[0, cabD / 2 + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[en, derin]} />
        {doku ? (
          <meshBasicMaterial map={doku} toneMapped={false} onBeforeCompile={ledCanlilik} />
        ) : (
          <meshStandardMaterial color="#0a0a0a" roughness={0.6} />
        )}
      </mesh>
    </group>
  )
}

/*
 * Kabin ızgarası dışarı da veriliyor: mekân fotoğrafının üstündeki yerinde
 * 3D katmanı (Mekan3D.jsx) aynı ekranı çiziyor. İki yerde iki ayrı ekran
 * geometrisi tutmak, birinde yapılan düzeltmenin ötekine geçmemesi demekti.
 */
/*
 * KÖŞE DUVARLARI 3D'DE (bkz. featureFlags U_MEKAN_DUVAR).
 * L, U ve açılı tasarımda her ekranın arkasında KENDİ duvarı: eni ve boyu
 * ekranın duvar ölçüsü, alt kenarı zeminde. Uçtaki ekranların duvarı
 * köşeden dışa doğru uzanıyor, ortadakiler ortalı; köşelerde duvarlar
 * birbirine değsin diye kabin derinliği kadar uzatılıyor. Ürünün dışında
 * çiziliyor: kadraj, zemin ve AR modeli değişmiyor.
 */
function KoseDuvarlari3D({ zincir, zeminY }) {
  if (!zincir || !Number.isFinite(zeminY)) return null
  const { liste, cabD, cabW, cabH } = zincir
  const n = liste.length
  if (n < 2) return null
  const rots = liste.map((y) => y.rot || 0)
  if (rots.every((r) => Math.abs(r - rots[0]) < 1e-3)) return null
  const uzat = cabD + 0.03
  return (
    <group>
      {liste.map((y, i) => {
        const w = y.wm > 0 ? y.wm : y.cols * cabW
        const en = (Number(y.duvar?.en) > 0 ? Number(y.duvar.en) : w) + (i === 0 || i === n - 1 ? uzat : 2 * uzat)
        const boy = Number(y.duvar?.boy) > 0 ? Number(y.duvar.boy) : y.rows * cabH
        const cx = i === 0 ? w / 2 + uzat - en / 2 : i === n - 1 ? -w / 2 - uzat + en / 2 : 0
        return (
          <group key={y.key} position={[y.x, y.y, y.z]} rotation={[0, y.rot || 0, 0]}>
            <mesh position={[cx, zeminY + boy / 2 - y.y, -cabD / 2 - 0.012]} receiveShadow>
              <boxGeometry args={[en, boy, 0.02]} />
              <meshStandardMaterial color="#e9ebef" roughness={0.95} metalness={0} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

export function CabinetGrid({ model, cols, rows, content, contentUrl, detailLevel, screenType, curveAmount, leftCols, rightCols, lYon, screens, grupTipi = null, onYerlesim = null }) {
  const cabW = (model?.widthMm || 500) / 1000
  const cabH = (model?.heightMm || 500) / 1000
  /*
   * KALINLIK BİLGİSİ YOKSA TAHMİN YOK.
   *
   * Eksik derinlik 100 mm sayılıyordu: kalınlığı girilmemiş bir model,
   * girilmiş gibi kalın bir gövdeyle çiziliyordu. Bilinmeyen bir ölçüyü
   * uydurmak, çizmemekten kötü — teklife giren bir sayı bu.
   */
  const cabD = model?.depthMm > 0 ? model.depthMm / 1000 : 0.01

  /*
   * İÇERİK KAYNAĞI
   *
   * Eskiden yalnızca `contentUrl` kullanılıyordu; o da sadece kullanıcı kendi
   * görselini YÜKLEDİĞİNDE doluyor. "Örnek görüntü" seçiliyken tasarımda resim
   * görünüyor ama 3D'de görünmüyordu, çünkü onun kaynağı `contentUrl` değil
   * varsayılan görsel. Kaynak artık 2D tarafla (CurvedScreen) aynı kuralla
   * seçiliyor.
   */
  /*
   * İÇERİK EKRANIN KENDİ KAYDINDAN DA OKUNUYOR.
   *
   * Yalnızca GENEL içerik okunuyordu. Görsel ekranın kendi kartından
   * (ya da birleşimin paylaşılan görselinden) seçilince genel içerik
   * 'led' kalıyor ve 3D'de ekran bomboş görünüyordu.
   */
  const etkin = useMemo(() => {
    if (icerikDolu(content)) return { content, contentUrl }
    const k = (screens || []).find((x) => icerikDolu(x?.content))
    return k ? { content: k.content, contentUrl: k.contentUrl || null } : { content, contentUrl }
  }, [content, contentUrl, screens])

  /* Tek ekran dalının dokusu; çoklu ekranda her ekran kendisininkini kuruyor. */
  const texture = useIcerikDokusu(etkin.content, etkin.contentUrl)

  /*
   * Kabin araligi 3D'de de cizilmiyor: govde tek parca gorunsun.
   * Yuksek detayda kabinler arasinda 3 mm bosluk birakiliyordu ve ekranin
   * arkasi parcali duruyordu. Tasarim her yerde butun gorunmeli.
   */
  const showBezels = false

  /*
   * KÜP: GERÇEK KAPALI KUTU.
   *
   * Küp birleşimi şerit kuralıyla diziliyordu; zincir dört yüzü yan yana
   * koyuyor, kutu kapanmıyordu. Burada dört yan yüz kutunun kenarlarına
   * oturuyor (ön, sağ, arka, sol) ve beşinci ekran varsa üste kapak olarak
   * yatıyor. Ölçüler 2D ile aynı kuraldan: en = karşılıklı ön/arka,
   * derinlik = karşılıklı sağ/sol, yükseklik = en uzun yüz.
   */
  const kup = useMemo(() => {
    if (grupTipi !== 'kutu' || !screens?.length || screens.length < 4) return null
    const yan = screens.slice(0, 4).map((s) => ({
      ...s,
      cols: Math.max(1, s.cols || 1),
      rows: Math.max(1, s.rows || 1),
    }))
    const gEn = (s) => (s.wm > 0 ? s.wm : s.cols * cabW)
    const en = Math.max(gEn(yan[0]), gEn(yan[2]))
    const derin = Math.max(gEn(yan[1]), gEn(yan[3])) || en
    const boy = Math.max(...yan.map((s) => s.rows * cabH))
    if (!(en > 0) || !(derin > 0) || !(boy > 0)) return null
    /* Paylaşılan tek görsel yüzlere sırayla bölünüyor (2D ile aynı kural). */
    const gercekW = yan.map(gEn)
    const kumeToplam = new Map()
    const kumeOnceki = new Map()
    yan.forEach((e, i) => {
      if (!e.paylasim) return
      kumeOnceki.set(i, kumeToplam.get(e.paylasim) || 0)
      kumeToplam.set(e.paylasim, (kumeToplam.get(e.paylasim) || 0) + gercekW[i])
    })
    /*
     * YÜZLER DIŞARI BAKIYOR VE KÖŞELERDE BULUŞUYOR.
     *
     * Sağ ve sol yüzün dönüşleri terstti: rotateY(θ) yüzün normalini
     * (sinθ, 0, cosθ) yapıyor, yani sağ yüz için +90°, sol için −90°
     * gerekiyor. Ters dönen yüzün ön yüzeyi kutunun İÇİNE bakıyordu ve
     * dışarıdan siyah görünüyordu (en belirgini sol yüz).
     *
     * İçerik düzlemi gövdenin cabD/2 kadar ÖNÜNDE duruyor (bkz. DuzDuvar).
     * Yüzler bir ara o kadar İÇERİ alınmıştı; o zaman da dört düzlem
     * küçülen bir kareye oturuyor ama enleri değişmediği için KÖŞELERDE
     * BULUŞMUYOR, her köşede kama biçiminde bir delik kalıyordu — arkadaki
     * mekân oradan görünüyor, ekran görüntüsündeki açık gri kamalar bunlar.
     *
     * Doğrusu yüzü kutunun kenarında bırakıp içerik düzlemine DİKİŞ PAYI
     * vermek: 90°'lik köşede pay tam olarak ön yüz mesafesine eşit
     * (bkz. dikisPayi) ve iki düzlem köşede uç uca geliyor. Kutu kapalı,
     * görüntü köşeden köşeye kesintisiz.
     */
    const onYuz = onYuzMesafesi(cabD)
    const yerler = [
      { x: 0, z: derin / 2, rot: 0 },
      { x: en / 2, z: 0, rot: Math.PI / 2 },
      { x: 0, z: -derin / 2, rot: Math.PI },
      { x: -en / 2, z: 0, rot: -Math.PI / 2 },
    ]
    /*
     * GÖRSEL 2D'DEKİ AÇILIMLA AYNI BÖLÜNÜYOR.
     *
     * Görsel yatayda iki eşit yarı: ALT yarı dört eşit parça (1-2-3-4 yan
     * yüzler), ÜST yarı üst kapağın dört üçgeni (bkz. kapakTuvali). Eskiden
     * yan yüzler görselin TAMAMINI gösteriyordu ve üst kapakla hiçbir yerde
     * tutmuyordu. UV'nin dikey sıfırı altta olduğu için alt yarı
     * offset 0 / repeat 0,5.
     */
    const yuzler = yan.map((s, i) => {
      const kumeW = s.paylasim ? kumeToplam.get(s.paylasim) : 0
      const dilimVar = kumeW > 0 && gercekW[i] > 0
      return {
        key: i,
        s,
        x: yerler[i].x,
        y: (s.rows * cabH - boy) / 2,
        z: yerler[i].z,
        rot: yerler[i].rot,
        uvOffset: dilimVar ? i / 4 : 0,
        uvRepeat: dilimVar ? 1 / 4 : 1,
        uvOffsetY: dilimVar ? 0 : 0,
        uvRepeatY: dilimVar ? 0.5 : 1,
        /* Köşeler kapansın: her iki kenarda 90°'lik dikiş payı. */
        payL: onYuz,
        payR: onYuz,
      }
    })
    return { yuzler, ust: screens[4] || null, en, derin, boy }
  }, [screens, cabW, cabH, grupTipi])

  // Çoklu ekran: şerit üzerinde konumlar
  const yerlesim = useMemo(() => {
    if (!screens?.length || grupTipi === 'kutu') return null
    const list = screens.map((s) => ({
      ...s,
      cols: Math.max(1, s.cols || 1),
      rows: Math.max(1, s.rows || 1),
    }))
    /*
     * ZİNCİRLEME
     *
     * Her ekran, SOL ucu bir öncekinin SAĞ ucuyla çakışacak şekilde konuluyor —
     * hem x hem z'de. Böylece farklı boyutta ve farklı türde ekranlar (düz,
     * kavisli, iç L) yan yana geldiğinde uçları birbirine değiyor; kavislinin
     * uçlarının öne/arkaya kaçması ya da L'nin daralması boşluk yaratmıyor.
     *
     * Dikey hizalama alttan (2D önizlemedeki gibi): boyları farklı ekranlar
     * tabanda buluşur.
     */
    /*
     * ÜST ÜSTE / IZGARA (bkz. App → ekranSeridi): ekranlar tek düzlemde,
     * dizilişteki yerlerinde. Ortak görsel hem enine hem boyuna bölünüyor.
     */
    if (list.every((s) => Number.isFinite(s.dizX) && Number.isFinite(s.dizY) && s.dizEn > 0 && s.dizBoy > 0)) {
      const en = list[0].dizEn
      const boy = list[0].dizBoy
      return list.map((s, k) => {
        const w = s.wm > 0 ? s.wm : s.cols * cabW
        const h = s.rows * cabH
        const pay = !!s.paylasim
        return {
          key: k,
          s,
          ekran: k,
          cols: s.cols,
          x: s.dizX + w / 2 - en / 2,
          /* Ekranın ortası, dizilişin ortasına göre (yan yanadaki y ile aynı anlam). */
          y: boy / 2 - s.dizY - h / 2,
          z: 0,
          rot: 0,
          uvOffset: pay ? s.dizX / en : 0,
          uvRepeat: pay ? w / en : 1,
          uvOffsetY: pay ? (boy - s.dizY - h) / boy : 0,
          uvRepeatY: pay ? h / boy : 1,
          payL: 0,
          payR: 0,
        }
      })
    }
    const uclar = list.map((s) => ekranUclari(s, cabW, curveAmount))
    const enYuksek = Math.max(...list.map((s) => s.rows * cabH))
    /*
     * DİLİM GERÇEK GENİŞLİKLERE GÖRE, 2D ile birebir aynı kural.
     *
     * Yüzey = kümedeki ekranların gerçek genişlikleri toplamı; her ekran
     * kendi payına düşen dilimi gösteriyor. Açı yalnızca o yüzeyin
     * görünüşünü değiştiriyor, dilimin içeriğini değil.
     */
    const gercekW = list.map((e) => (e.wm > 0 ? e.wm : e.cols * cabW))

    /*
     * YUVARLAK BİRLEŞİM 3D'DE DE TEK YAY.
     *
     * Yuvarlak seçilen eklem 3D'de köşeli çiziliyordu: 2D tuvalde yumuşak
     * bir yay görünen tasarım, 3D görünümde keskin bir köşeye dönüyordu.
     * Dönüş artık yuvarlak eklemle bağlanan ekranların TAMAMINA dağılıyor;
     * ekran ince dilimlere bölünüp yayı çiziyor. Dilimleri 2D ile AYNI
     * hesap veriyor (bkz. birlesimOlcu → birlesimDilimleri), yani yay,
     * açı ve en iki görünümde birebir aynı.
     *
     * Dilim ekranın KENDİ parçası: eni, kabin sayısı ve ölçüsü değişmiyor,
     * içerik de dilim dilim (uvOffset/uvRepeat) yay boyunca kesintisiz
     * akıyor.
     *
     * Köşeli eklem zinciri bölüyor, yani köşe olduğu gibi kalıyor. Kavisli
     * ve L tipi ekran kendi geometrisiyle duruyor, bölünmüyor.
     */
    const dilimler = birlesimDilimleri(
      list.map((s, i) => ({
        w: gercekW[i],
        t: Number.isFinite(s.yon) ? s.yon : 0,
        yuvarlak: !!s.yuvarlakSag,
      })),
    )
    /* Zincirin halkaları: ya bütün bir ekran ya da yayın bir dilimi. */
    const birimler = []
    for (let d = 0; d < dilimler.length; d++) {
      const dl = dilimler[d]
      const duz = !list[dl.i].type || list[dl.i].type === 'flat'
      if (!dl.yay || !duz) {
        birimler.push({
          i: dl.i,
          uc: uclar[dl.i],
          rot: Number.isFinite(list[dl.i].yon) ? list[dl.i].yon : 0,
        })
        /* Bölünmeyen ekranın öteki dilimleri atlanıyor. */
        while (d + 1 < dilimler.length && dilimler[d + 1].i === dl.i) d++
        continue
      }
      const yari = dl.w / 2
      birimler.push({
        i: dl.i,
        uc: {
          sol: { x: -yari * Math.cos(dl.t), z: yari * Math.sin(dl.t), aci: dl.t },
          sag: { x: yari * Math.cos(dl.t), z: -yari * Math.sin(dl.t), aci: dl.t },
        },
        rot: dl.t,
        dilimW: dl.w,
        u0: dl.u0,
      })
    }

    let x = 0
    let z = 0
    const konum = birimler.map((b) => {
      // Halkanın merkezi: sol ucu mevcut zincir ucuna denk gelecek şekilde
      const p = { x: x - b.uc.sol.x, z: z - b.uc.sol.z }
      x = p.x + b.uc.sag.x
      z = p.z + b.uc.sag.z
      return p
    })

    // Zinciri yatayda ortala (ilk sol uç ile son sağ uç arasının ortası orijine)
    const ortala = (konum[0].x + birimler[0].uc.sol.x + x) / 2
    const kumeToplam = new Map()
    const kumeOnceki = new Map()
    list.forEach((e, i) => {
      if (!e.paylasim) return
      kumeOnceki.set(i, kumeToplam.get(e.paylasim) || 0)
      kumeToplam.set(e.paylasim, (kumeToplam.get(e.paylasim) || 0) + gercekW[i])
    })

    return birimler.map((b, k) => {
      const s = list[b.i]
      const h = s.rows * cabH
      /*
       * Dikiş payı komşuyla arasındaki DÖNÜŞE göre: iki yüzey dışa dönerek
       * birleşiyorsa (ör. iki iç L'nin sırt sırta gelen uçları) aradan kabin
       * kalınlığı görünmesin diye yüzey uzatılır. Yay dilimleri arasındaki
       * küçük dönüş de buradan kapanıyor.
       */
      const oncekiDonus = k > 0 ? b.uc.sol.aci - birimler[k - 1].uc.sag.aci : 0
      const sonrakiDonus = k < birimler.length - 1 ? birimler[k + 1].uc.sol.aci - b.uc.sag.aci : 0
      /* Kümede olmayan ekran görselin tamamını kendi yüzeyinde gösteriyor. */
      const kumeW = s.paylasim ? kumeToplam.get(s.paylasim) : 0
      const dilimVar = kumeW > 0 && gercekW[b.i] > 0
      /* Dilim, ekranın payının İÇİNDE kendi penceresini gösteriyor. */
      const yuzeyW = dilimVar ? kumeW : gercekW[b.i]
      const bas = (dilimVar ? kumeOnceki.get(b.i) || 0 : 0) + (b.u0 || 0)
      const genislik = b.dilimW ?? gercekW[b.i]
      return {
        key: k,
        s,
        /* Hangi ekranın dilimi: doku ekran başına bir kez kuruluyor. */
        ekran: b.i,
        /* Yay dilimi ekranın bir parçası: kutusu da o kadar dar. */
        cols: b.dilimW != null ? b.dilimW / cabW : s.cols,
        x: konum[k].x - ortala,
        y: (h - enYuksek) / 2,
        z: konum[k].z,
        /* Ekranın kendi dönüşü: düz ekran birleşimde açılı durabiliyor. */
        rot: b.rot,
        uvOffset: yuzeyW > 0 ? bas / yuzeyW : 0,
        uvRepeat: yuzeyW > 0 ? genislik / yuzeyW : 1,
        payL: dikisPayi(cabD, oncekiDonus),
        payR: dikisPayi(cabD, sonrakiDonus),
      }
    })
  }, [screens, cabW, cabH, cabD, curveAmount])
  useEffect(() => {
    if (!onYerlesim) return
    const dilimli = !!yerlesim && new Set(yerlesim.map((y) => y.ekran)).size !== yerlesim.length
    onYerlesim(
      yerlesim && !dilimli
        ? {
            liste: yerlesim.map((y) => ({ key: y.key, x: y.x, y: y.y, z: y.z, rot: y.rot, wm: y.s.wm, cols: y.s.cols, rows: y.s.rows, duvar: y.s.duvar || null })),
            cabD,
            cabW,
            cabH,
          }
        : null,
    )
  }, [yerlesim, onYerlesim, cabD, cabW, cabH])

  if (kup) {
    return (
      <group>
        {kup.yuzler.map((y) => (
          <group key={y.key} position={[y.x, y.y, y.z]} rotation={[0, y.rot, 0]}>
            <EkranYuzeyi
              y={y}
              ortak={{ cabW, cabH, cabD, showBezels }}
              curveAmount={curveAmount}
              genel={etkin}
            />
          </group>
        ))}
        {/*
          ALT KAPAK — KUTU ALTTAN BOŞ KALMIYOR.

          Üstte kapak vardı, altta hiçbir şey yoktu: sahne biraz aşağıdan
          döndürülünce kutunun içi görünüyor, küp yarım bir kasa gibi
          duruyordu. Ekran değil, kasanın kendi yüzeyi — yan yüzlerin dış
          yüzeyiyle hizalı, üst kapakla aynı ölçüde.
        */}
        <mesh position={[0, -kup.boy / 2 - cabD / 2, 0]}>
          <boxGeometry args={[kup.en + cabD, cabD, kup.derin + cabD]} />
          <meshStandardMaterial roughness={0.6} metalness={0.12} color="#12151c" />
        </mesh>
        <KupKapak kup={kup} cabD={cabD} genel={etkin} />
      </group>
    )
  }

  if (yerlesim) {
    /* Aynı ekranın dilimleri tek bileşende: doku (ve video) bir kez kuruluyor. */
    const gruplar = []
    for (const y of yerlesim) {
      const son = gruplar[gruplar.length - 1]
      if (son && son.ekran === y.ekran) son.dilimler.push(y)
      else gruplar.push({ ekran: y.ekran, dilimler: [y] })
    }
    return (
      <group>
        {gruplar.map((g) => (
          <EkranYuzeyi
            key={g.dilimler[0].key}
            dilimler={g.dilimler}
            ortak={{ cabW, cabH, cabD, showBezels }}
            curveAmount={curveAmount}
            genel={etkin}
          />
        ))}
      </group>
    )
  }

  return (
    <Duvar
      ortak={{ cabW, cabH, cabD, cols, rows, texture, showBezels }}
      screenType={screenType}
      curveAmount={curveAmount}
      leftCols={leftCols}
      rightCols={rightCols}
      lYon={lYon}
    />
  )
}

/**
 * ÇİZİLMİŞ ODA — zemin, arka duvar ve iki yan duvar.
 *
 * 3B görünümde tasarım boşlukta duruyordu: arkasında ya düz bir fotoğraf ya
 * da koyu bir hiçlik vardı, altında zemin yoktu. Ekranın ne kadar büyük
 * olduğu da nereye monte edildiği de okunmuyordu — "Örnek mekân" denen şey
 * bir duvar kâğıdından ibaretti.
 *
 * Oda tasarımın ölçüsünden türüyor: ekran duvara yaslanıyor, zemin ekranın
 * dibinden başlıyor, yan duvarlar kadrajı kapatıyor. Yüzeyler İÇE bakıyor
 * (FrontSide): kamera uzaklaşıp odanın dışına çıktığında duvarlar görüşü
 * kesmiyor, kendiliğinden kayboluyorlar.
 */
/*
 * ODANIN GERÇEK ÖLÇÜSÜ (m) — tasarımdan BAĞIMSIZ.
 *
 * Oda ekranın ölçüsünden türüyordu (en = ekran × 2,4 gibi): 30 cm'lik ekran
 * küçük bir odada, 6 m'lik ekran kocaman bir odada duruyor ve ikisi ekranda
 * BİREBİR AYNI büyüklükte görünüyordu — yani oda ekranın ne kadar büyük
 * olduğunu hiç anlatmıyordu. Oda artık sıradan bir toplantı salonu: 8 m
 * geniş, 3,2 m yüksek, 10 m derin. Ekran bu odanın içinde kendi gerçek
 * oranında duruyor; tasarım odadan büyükse oda da onu alacak kadar açılıyor.
 */
export const ODA_EN_M = 8
export const ODA_BOY_M = 3.2
export const ODA_DERINLIK_M = 10

/*
 * FOTOĞRAFLI ARKA DUVARIN YANLARA PAYI.
 *
 * Fotoğraf arka duvarın dokusu; iki yanında odanın kendi YAN DUVARLARI
 * duruyordu ve kadrajın sağ/sol kenarında dikey birer gri çubuk olarak
 * görünüyorlardı — fotoğrafın çerçevesi gibi. Fotoğraf varken yan duvarlar
 * çizilmiyor, arka duvar da onların yerini kapatacak kadar genişliyor.
 * Fotoğraf GERİLMİYOR: dokunun ortası birebir duruyor, uzayan paylarda
 * kenar pikseli devam ediyor (bkz. SceneContent, ClampToEdgeWrapping).
 */
const FOTO_PAYI = 3

function Oda3D({ olcu, doku = null }) {
  /* Oda tasarımdan her yönde en az 2 m büyük; tasarım büyüdükçe büyüyor. */
  const odaW = olcu ? Math.max(ODA_EN_M, olcu.w + 4) : ODA_EN_M
  const odaH = olcu ? Math.max(ODA_BOY_M, olcu.h + 2) : ODA_BOY_M
  const odaD = olcu ? Math.max(ODA_DERINLIK_M, olcu.d + 4) : ODA_DERINLIK_M
  /*
   * FOTOĞRAF ESNEMİYOR.
   * Doku duvar boyuna oturuyor, eni kendi oranından; kenarlarda kenar
   * pikseli uzatılınca çizgili görünüyordu — artık aynalanarak devam ediyor.
   */
  const duvarW = doku ? odaW * FOTO_PAYI : odaW
  const arkaDoku = useMemo(() => {
    if (!doku) return null
    const g = doku.image
    const oran = g?.width > 0 && g?.height > 0 ? g.width / g.height : 1.5
    const fotoW = odaH * oran
    const tekrar = duvarW / fotoW
    const d2 = doku.clone()
    d2.wrapS = THREE.MirroredRepeatWrapping
    d2.wrapT = THREE.ClampToEdgeWrapping
    d2.repeat.set(tekrar, 1)
    d2.offset.set((1 - tekrar) / 2, 0)
    d2.needsUpdate = true
    return d2
  }, [doku, duvarW, odaH])
  useEffect(() => () => arkaDoku?.dispose?.(), [arkaDoku])
  if (!olcu) return null
  const { d, merkez } = olcu
  /* Zemin yüksekliği ölçüyle birlikte geliyor; kamera da aynı sayıya bakıyor. */
  const zeminY = olcu.zeminY
  const arkaZ = merkez.z - d / 2 - 0.02
  const onZ = arkaZ + odaD
  const ortaZ = (arkaZ + onZ) / 2
  return (
    <group>
      {/* ZEMİN — ekranın dibinden öne doğru. */}
      <mesh position={[merkez.x, zeminY - 0.002, ortaZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[odaW, odaD]} />
        <meshStandardMaterial color="#b4ada2" roughness={0.95} metalness={0} />
      </mesh>
      {/*
        ARKA DUVAR — ekran buna asılı.

        Kullanıcının fotoğrafı seçiliyse duvarın DOKUSU oluyor. Fotoğraf
        eskiden 3B tuvalin arkasında duran düz bir <img> idi: sahne
        döndürülünce ya da uzaklaşılınca o görüntü olduğu yerde kalıyor,
        ekran boşlukta kayıyordu. Doku olarak duvara geçince fotoğraf da
        sahnenin bir parçası — perspektifiyle birlikte dönüyor ve ekran
        gerçekten o duvarın önünde duruyor.
      */}
      <mesh position={[merkez.x, zeminY + odaH / 2, arkaZ]} receiveShadow>
        {/* Fotoğraf varken kadrajı dolduruyor (bkz. FOTO_PAYI). */}
        <planeGeometry args={[duvarW, odaH]} />
        {arkaDoku ? (
          <meshBasicMaterial map={arkaDoku} toneMapped={false} />
        ) : (
          <meshStandardMaterial color="#e9ebef" roughness={0.95} metalness={0} />
        )}
      </mesh>
      {/*
        SÜPÜRGELİK — duvarın zeminle birleştiği yer.

        Düz beyaz bir duvar ile düz bir zemin yan yana gelince araları tek
        bir çizgiye iniyor ve oda bir odadan çok iki boyalı yüzeye
        benziyordu. İnce bir süpürgelik birleşimi okunur kılıyor; gerçek
        odalarda da orada bir şey vardır.
      */}
      <mesh position={[merkez.x, zeminY + 0.05, arkaZ + 0.012]}>
        <planeGeometry args={[odaW, 0.1]} />
        <meshStandardMaterial color="#c9ccd3" roughness={0.7} metalness={0.05} />
      </mesh>

      {/*
        TAVAN — EKRANIN ARKASINDAKİ SİYAH BLOK BUYDU.

        Odanın tavanı yoktu: sahne biraz döndürülünce ya da yukarı
        bakılınca duvar bitiyor ve üstünde sahnenin koyu arka planı
        görünüyordu. Ekranın hemen arkasından başlayıp yukarı uzanan o koyu
        alan, ekranın arkasına yapışmış kocaman bir blok gibi okunuyordu —
        oysa orada hiçbir şey yoktu, eksik olan tavandı. Yüzeyi aşağı
        bakıyor: kamera odanın dışına çıkınca kendiliğinden kayboluyor,
        görüşü kesmiyor.
      */}
      <mesh
        position={[merkez.x, zeminY + odaH, ortaZ]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[odaW, odaD]} />
        <meshStandardMaterial color="#f2f3f6" roughness={0.95} metalness={0} />
      </mesh>

      {/* YAN DUVARLAR — içe bakıyor. Fotoğraf varken çizilmiyorlar: gri
          çerçeve onlardı (bkz. FOTO_PAYI). */}
      {!doku && (
        <>
          <mesh
            position={[merkez.x - odaW / 2, zeminY + odaH / 2, ortaZ]}
            rotation={[0, Math.PI / 2, 0]}
          >
            <planeGeometry args={[odaD, odaH]} />
            <meshStandardMaterial color="#dfe2e8" roughness={0.95} metalness={0} />
          </mesh>
          <mesh
            position={[merkez.x + odaW / 2, zeminY + odaH / 2, ortaZ]}
            rotation={[0, -Math.PI / 2, 0]}
          >
            <planeGeometry args={[odaD, odaH]} />
            <meshStandardMaterial color="#dfe2e8" roughness={0.95} metalness={0} />
          </mesh>
        </>
      )}
    </group>
  )
}

function SceneContent({ model, cols, rows, content, contentUrl, onReady, screenType, curveAmount, leftCols, rightCols, lYon, screens, grupTipi, oda = false, arkaFoto = null, bakis = null, fotoYerlesim = null }) {
  const { camera } = useThree()
  /* Çoklu ekran zinciri (köşe duvarları için, bkz. KoseDuvarlari3D). */
  const [zincir, setZincir] = useState(null)
  /* Arka plan fotoğrafı arka duvarın dokusu (bkz. Oda3D). */
  const [odaDoku, setOdaDoku] = useState(null)
  useEffect(() => {
    if (!arkaFoto) {
      setOdaDoku(null)
      return undefined
    }
    let birakildi = false
    const g = new Image()
    g.crossOrigin = 'anonymous'
    g.onload = () => {
      if (birakildi) return
      const d = new THREE.Texture(g)
      d.colorSpace = THREE.SRGBColorSpace
      d.anisotropy = 4
      /*
       * Duvar fotoğrafın yanlara payı kadar geniş (bkz. FOTO_PAYI); doku da
       * o oranda daraltılıp ortalanıyor ki fotoğraf GERİLMESİN. Payda kalan
       * yere kenar pikseli uzuyor — fotoğrafın devamı gibi duruyor.
       */
      d.wrapS = THREE.ClampToEdgeWrapping
      d.repeat.x = FOTO_PAYI
      d.offset.x = -(FOTO_PAYI - 1) / 2
      d.needsUpdate = true
      setOdaDoku(d)
    }
    g.src = arkaFoto
    return () => {
      birakildi = true
    }
  }, [arkaFoto])
  useEffect(() => () => odaDoku?.dispose?.(), [odaDoku])
  const kontrol = useThree((d) => d.controls)
  /* Tasarımın gerçek sınır kutusu — hem kamera hem oda buradan. */
  const [olcu, setOlcu] = useState(null)
  /* Kendi fotoğrafım: fotoğraf düzlemi (bkz. fotoYerlesim). */
  const [fotoDuzlem, setFotoDuzlem] = useState(null)
  /*
   * Fotoğraf ortada kendi oranında; çevresi aynalanarak devam ediyor:
   * döndürünce kenarda siyah boşluk görünmüyor.
   */
  const FOTO_KAT = 7
  const fotoVar = !!fotoYerlesim
  const fotoDoku = useMemo(() => {
    if (!odaDoku || !fotoVar) return null
    const d2 = odaDoku.clone()
    d2.wrapS = THREE.MirroredRepeatWrapping
    d2.wrapT = THREE.MirroredRepeatWrapping
    d2.repeat.set(FOTO_KAT, FOTO_KAT)
    d2.offset.set(-(FOTO_KAT - 1) / 2, -(FOTO_KAT - 1) / 2)
    d2.needsUpdate = true
    return d2
  }, [odaDoku, fotoVar])
  useEffect(() => () => fotoDoku?.dispose?.(), [fotoDoku])
  const fotoDonus = fotoYerlesim
    ? new THREE.Euler(
        (fotoYerlesim.egim * Math.PI) / 180,
        (fotoYerlesim.yaw * Math.PI) / 180,
        (-fotoYerlesim.donme * Math.PI) / 180,
        'ZXY',
      )
    : null
  const cabinetCount = screens?.length
    ? screens.reduce((acc, s) => acc + Math.max(1, s.cols || 1) * Math.max(1, s.rows || 1), 0)
    : cols * rows
  const detailLevel = cabinetCount > MAX_DETAILED_CABINETS ? 'low' : 'high'
  const enYuksekRows = (Array.isArray(screens) && screens.length > 1 && screens.every((s) => Number.isFinite(s?.dizX) && Number.isFinite(s?.dizY) && s?.dizBoy > 0))
    ? screens[0].dizBoy / ((model?.heightMm || 500) / 1000)
    : screens?.length
      ? Math.max(...screens.map((s) => Math.max(1, s.rows || 1)))
      : rows

  /*
   * AR dışa aktarımı SAHNENİN TAMAMINI değil, yalnızca ÜRÜNÜ alır.
   *
   * Eskiden `scene` veriliyordu; içinde ContactShadows'un zemin gölgesi de
   * vardı. O gölge bir render hedefine çiziliyor ve düzleme doku olarak
   * bindiriliyor; GLTFExporter render hedefi dokusunu okuyamıyor ve
   * "Invalid image type" diyerek tüm dışa aktarımı düşürüyordu. "AR'da Gör"
   * her tıklamada bu yüzden hata veriyordu.
   *
   * Zaten yalnızca ürün gitmeli: gölge, ortam ışığı ve sahne lambaları
   * AR görüntüleyicisinin kendi ortamında yeniden üretiliyor; onları modele
   * gömmek yanlış sonuç verirdi.
   */
  const urunRef = useRef(null)
  useEffect(() => {
    if (urunRef.current) onReady?.(urunRef.current, camera)
  }, [camera, onReady, screens, cols, rows, screenType, content, contentUrl])

  /*
   * KAMERA TASARIMIN TAMAMINI GÖSTERİYOR.
   *
   * Açılış uzaklığı tasarımın en ve boyundan HESAPLANIYORDU; ama o hesap
   * ekranların yan yana dizildiğini varsayıyor, köşeli birleşimlerde (L, U,
   * açılı) derinliği ve kanatların yana taşmasını hiç görmüyordu. Sonuç:
   * tasarımın bir kanadı kadrajın dışında kalıyordu.
   *
   * Artık ölçü ÇİZİLEN nesnenin kendisinden okunuyor (Box3): ne çizildiyse
   * o kadraja giriyor. Kamera kutunun merkezine bakıyor, uzaklık dikey ve
   * yatay görüş açısının gerektirdiğinin büyüğü artı tasarımın yarı
   * derinliği; %15 pay kenarların kadraja yapışmasını önlüyor.
   */
  useEffect(() => {
    const nesne = urunRef.current
    if (!nesne) return
    const kutu = new THREE.Box3().setFromObject(nesne)
    if (kutu.isEmpty()) return
    const boyut = kutu.getSize(new THREE.Vector3())
    const merkez = kutu.getCenter(new THREE.Vector3())
    if (!(boyut.x > 0) || !(boyut.y > 0)) return
    /*
     * KENDİ FOTOĞRAFIM — YERLEŞİM AYNEN.
     * Fotoğraf tasarımın hemen arkasında, fotoğraftaki ölçeğiyle duruyor;
     * tasarımın merkezi fotoğrafta yerleştirildiği noktada. Kamera fotoğrafın
     * tamamını görecek uzaklıkta, ortasına bakıyor.
     */
    if (fotoYerlesim) {
      const pz = kutu.min.z - 0.03
      const cx = merkez.x + (0.5 - fotoYerlesim.fx) * fotoYerlesim.enM
      const cy = merkez.y + (fotoYerlesim.fy - 0.5) * fotoYerlesim.boyM
      setFotoDuzlem({ cx, cy, z: pz, w: fotoYerlesim.enM, h: fotoYerlesim.boyM })
      setOlcu(null)
      const dYari = ((camera.fov || 45) / 2) * (Math.PI / 180)
      const yYari = Math.atan(Math.tan(dYari) * (camera.aspect || 1.6))
      const L = Math.max(fotoYerlesim.boyM / 2 / Math.tan(dYari), fotoYerlesim.enM / 2 / Math.tan(yYari)) * 1.02
      camera.position.set(cx, cy, pz + L)
      camera.near = Math.max(0.02, L / 200)
      camera.far = Math.max(60, L * 20)
      camera.updateProjectionMatrix()
      if (kontrol?.target) {
        kontrol.target.set(cx, cy, pz)
        kontrol.update?.()
      }
      return
    }
    setFotoDuzlem(null)
    /*
     * EKRAN DUVARA ASILI, ZEMİNE DEĞİL.
     *
     * Zemin tasarımın tam dibine konunca 30 cm'lik bir ekran yerde duruyor
     * gibi görünüyordu. Gerçekte ekran duvara monte ediliyor ve merkezi
     * kabaca göz hizasında (~1,5 m) oluyor. Tasarım bundan yüksekse kendi
     * ağırlığıyla zemine iner: 3 m'lik bir duvar ekranı zaten yerden başlar.
     */
    /*
     * EKRAN DUVARDA, GÖZ HİZASINDA — YERDE DEĞİL.
     *
     * Montaj yüksekliği "1,5 − yarı boy" idi ve sıfırda kesiliyordu: boyu
     * 3 metreye yaklaşan bir tasarım doğrudan ZEMİNE oturuyor, 2B mekânda
     * duvara asılı duran aynı ekran 3B'de yerde duran bir pano gibi
     * görünüyordu. Kural artık MERKEZ üzerinden: merkez göz hizasında
     * (1,50 m), ama ekranın altı zeminden en az 10 cm yukarıda ve üstü de
     * tavanın 10 cm altında kalacak biçimde sınırlanıyor.
     */
    const yariBoy = boyut.y / 2
    const odaYuksek = Math.max(ODA_BOY_M, boyut.y + 2)
    const enAzMerkez = 0.1 + yariBoy
    const enCokMerkez = Math.max(enAzMerkez, odaYuksek - 0.1 - yariBoy)
    const merkezYer = Math.min(Math.max(1.5, enAzMerkez), enCokMerkez)
    const montajM = oda ? Math.max(0, merkezYer - yariBoy) : 0
    const zeminY = merkez.y - boyut.y / 2 - montajM
    setOlcu({ w: boyut.x, h: boyut.y, d: Math.max(0.05, boyut.z), merkez, zeminY })
    const dikeyYari = ((camera.fov || 45) / 2) * (Math.PI / 180)
    const yatayYari = Math.atan(Math.tan(dikeyYari) * (camera.aspect || 1.6))
    /*
     * ODA VARKEN KADRAJ ZEMİNİ DE ALIYOR.
     *
     * Kamera yalnızca tasarıma bakınca 30 cm'lik bir ekranda 70
     * santimetrelik bir kadraj çıkıyordu: odanın duvarı tek renk bir fona
     * dönüyor, zemin hiç görünmüyordu. Kadraj artık ZEMİNDEN tasarımın bir
     * miktar üstüne kadar; bakış noktası da ikisinin ortası. Ekranın ne
     * kadar büyük olduğu ancak zeminle birlikte okunuyor.
     */
    /*
     * ODA VARKEN KADRAJ DA SABİT — EKRAN GERÇEK BOYUNDA OKUNSUN.
     *
     * Kadraj tasarımın ölçüsünden türerken (ekran × 1,35) her ekran kadrajı
     * aynı oranda dolduruyordu: 30 cm'lik ekran da 6 m'lik ekran da ekranda
     * aynı büyüklükteydi. Kadraj artık ODANIN ölçüsü: zeminden tavan
     * hizasına, odanın eni kadar. Küçük ekran odanın içinde küçücük,
     * büyük ekran duvarı kaplıyor — aradaki fark görülüyor. Tasarım odadan
     * büyükse kadraj onu alacak kadar açılıyor.
     */
    const altY = oda ? zeminY - 0.1 : merkez.y - boyut.y / 2
    const ustY = oda
      ? Math.max(zeminY + ODA_BOY_M, merkez.y + boyut.y / 2 + 0.4)
      : merkez.y + boyut.y / 2
    const hedefY = oda ? (altY + ustY) / 2 : merkez.y
    const gorunenBoy = oda ? (ustY - altY) * 1.04 : boyut.y * 1.15
    const gorunenEn = oda ? Math.max(ODA_EN_M * 0.95, boyut.x * 1.2) : boyut.x * 1.15
    const uzak =
      Math.max(0.6, gorunenBoy / 2 / Math.tan(dikeyYari), gorunenEn / 2 / Math.tan(yatayYari)) +
      boyut.z / 2
    /*
     * TASARIM EKRANINDAKİ BAKIŞ AÇISI (Rabia: 3D tasarımla birebir).
     * Tasarımda grup yaw/eğim ile döndürülüyor (CSS rotateY/rotateX, derece);
     * burada aynı açı kameraya veriliyor. Karşıdan bakınca L ve U düz
     * bir şerit gibi görünüyordu.
     */
    const yaw = ((Number(bakis?.yaw) || 0) * Math.PI) / 180
    const egim = ((Number(bakis?.egim) || 0) * Math.PI) / 180
    const yatayUzak = uzak * Math.cos(egim)
    camera.position.set(merkez.x - yatayUzak * Math.sin(yaw), hedefY + uzak * Math.sin(egim), merkez.z + yatayUzak * Math.cos(yaw))
    camera.near = Math.max(0.02, uzak / 200)
    camera.far = Math.max(60, uzak * 20)
    camera.updateProjectionMatrix()
    if (kontrol?.target) {
      kontrol.target.set(merkez.x, hedefY, merkez.z)
      kontrol.update?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, kontrol, screens, cols, rows, screenType, curveAmount, grupTipi, model, oda, bakis?.yaw, bakis?.egim, fotoYerlesim?.enM, fotoYerlesim?.boyM, fotoYerlesim?.fx, fotoYerlesim?.fy, fotoYerlesim?.yaw, fotoYerlesim?.egim, fotoYerlesim?.donme])

  return (
    <>
      {/* HDRI ortam ışığı: "warehouse" preset'i drei'nin barındırdığı bir HDR
          panoramadan gerçek zamanlı yansıma/aydınlatma üretir (fotogerçekçilik).
          Preset yüklenemezse (örn. ağ kısıtlı ortam) Suspense fallback'i devreye
          girer ve sahne düz ambient/directional ışıkla görünür kalır. */}
      <Suspense fallback={<ambientLight intensity={0.9} />}>
        <Environment preset="warehouse" />
      </Suspense>
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 4, 5]} intensity={1.1} castShadow />

      <group ref={urunRef} rotation={fotoDonus || [0, 0, 0]}>
        <CabinetGrid
          model={model}
          cols={cols}
          rows={rows}
          content={content}
          contentUrl={contentUrl}
          detailLevel={detailLevel}
          screenType={screenType}
          curveAmount={curveAmount}
          leftCols={leftCols}
          rightCols={rightCols}
          lYon={lYon}
          screens={screens}
          grupTipi={grupTipi}
          onYerlesim={U_MEKAN_DUVAR && oda && !fotoYerlesim ? setZincir : null}
        />
      </group>
      {U_MEKAN_DUVAR && oda && !fotoYerlesim && <KoseDuvarlari3D zincir={zincir} zeminY={olcu?.zeminY} />}

      {/* Çizilmiş oda — fotoğraf varsa arka duvarın dokusu (bkz. Oda3D). */}
      {oda && !fotoYerlesim && <Oda3D olcu={olcu} doku={odaDoku} />}
      {fotoYerlesim && fotoDuzlem && fotoDoku && (
        <mesh position={[fotoDuzlem.cx, fotoDuzlem.cy, fotoDuzlem.z]}>
          <planeGeometry args={[fotoDuzlem.w * FOTO_KAT, fotoDuzlem.h * FOTO_KAT]} />
          <meshBasicMaterial map={fotoDoku} toneMapped={false} />
        </mesh>
      )}

      {/*
        ZEMİN GÖLGESİ — tasarımın hemen altında.

        Oda çiziliyorsa ve ekran duvara asılıysa (altında boşluk var)
        gölge zemine değil, duvara düşen yumuşak bir iz olarak kalıyor;
        tasarımın dibine çizilen sert gölge orada havada duruyordu.
      */}
      {/*
        Oda varken gölge ZEMİNE düşüyor ve tasarımın enine göre ölçülüyor.
        Sabit 10 m'lik düzlem, tasarımın hemen altında havada duran koyu bir
        levha gibi görünüyordu (ekran duvara asılı olduğu için altı boş).
      */}
      {!fotoYerlesim && <ContactShadows
        position={[
          oda ? olcu?.merkez?.x || 0 : 0,
          oda
            ? (olcu?.zeminY ?? 0) + 0.004
            : -(enYuksekRows * (model?.heightMm || 500)) / 2000 - 0.05,
          oda ? (olcu?.merkez?.z || 0) + 0.6 : 0,
        ]}
        opacity={oda ? 0.3 : 0.45}
        scale={oda ? Math.max(4, (olcu?.w || 1) * 2.4) : 10}
        blur={2}
        far={oda ? 3 : 2}
      />}
    </>
  )
}

/**
 * USDZ, YALNIZCA MeshStandardMaterial ANLAR.
 *
 * Ekran yüzeyi sahnede `meshBasicMaterial` kullanıyor (ışıktan etkilenmesin,
 * görüntü olduğu gibi görünsün diye). USDZExporter bu türü tanımıyor ve
 * "Unsupported material type" deyip atlıyor: iPhone'da Quick Look'ta panelin
 * içeriği kayboluyor, geriye kapkara kabin gövdeleri kalıyordu.
 *
 * Dışa aktarma sırasında bu malzemeler geçici olarak MeshStandardMaterial'e
 * çevriliyor. Doku hem `map` hem `emissiveMap` olarak veriliyor: LED paneli
 * ışık YAYAR, o yüzden AR'de odanın aydınlatmasından bağımsız olarak parlak
 * görünmeli — aksi halde karanlık bir odada ekran da sönük çıkardı. Aynı
 * malzeme GLB'ye de gidiyor, yani Android tarafı da bundan kazanıyor.
 *
 * Değiştirilen malzemeler geri konmak üzere döndürülüyor; sahnedeki canlı
 * görüntü hiç bozulmuyor.
 */
function disaAktarmaMalzemeleri(scene) {
  const geriAl = []
  scene.traverse((o) => {
    const m = o.material
    if (!m || !m.isMeshBasicMaterial) return
    const std = new THREE.MeshStandardMaterial({
      map: m.map || null,
      color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
      emissive: new THREE.Color(0xffffff),
      emissiveMap: m.map || null,
      emissiveIntensity: 1,
      roughness: 0.35,
      metalness: 0,
      toneMapped: false,
    })
    geriAl.push({ nesne: o, eski: m, yeni: std })
    o.material = std
  })
  return {
    geriYukle() {
      for (const k of geriAl) {
        k.nesne.material = k.eski
        k.yeni.dispose()
      }
    },
  }
}

/**
 * INSTANCE'LAR DIŞA AKTARIMDA GERÇEK NESNEYE ÇEVRİLİR.
 *
 * Kabin gövdeleri sahnede tek bir InstancedMesh olarak çiziliyor (yüzlerce
 * kabin tek çizim çağrısına iniyor, bkz. `Instances`). Ama:
 *   • USDZExporter instance matrislerini hiç yazmıyor — ürettiği dosyada
 *     kabinlerin yalnızca BİRİ geometri taşıyor, kalanlar boş birer düğüm
 *     olarak çıkıyor.
 *   • Sonuç: iPhone'da Quick Look'ta duvarın arkasına dönüldüğünde koca bir
 *     LED duvar yerine tek, ince bir plaka görünüyordu.
 *
 * Dışa aktarma sırasında instance'lar geçici olarak sıradan mesh'lere
 * açılıyor: geometri ve malzeme PAYLAŞILIYOR, yalnızca konum/dönüş/ölçek
 * kopyalanıyor — bellek maliyeti yok denecek kadar az. Sahne dosyaya
 * yazıldıktan sonra her şey aynen geri konuyor, canlı görünüm instance'lı
 * hızlı hâline dönüyor.
 */
function disaAktarmaGeometrileri(scene) {
  const geriAl = []
  const hedefler = []
  scene.traverse((o) => { if (o.isInstancedMesh) hedefler.push(o) })

  for (const im of hedefler) {
    const ebeveyn = im.parent
    if (!ebeveyn) continue

    const grup = new THREE.Group()
    grup.name = im.name || 'Kabinler'
    // InstancedMesh'in KENDİ dönüşümü (kavisli duvarda grup döndürülüyor)
    grup.position.copy(im.position)
    grup.quaternion.copy(im.quaternion)
    grup.scale.copy(im.scale)

    const m = new THREE.Matrix4()
    const adet = Math.min(im.count, im.instanceMatrix?.count ?? im.count)
    for (let i = 0; i < adet; i++) {
      im.getMatrixAt(i, m)
      const mesh = new THREE.Mesh(im.geometry, im.material)
      m.decompose(mesh.position, mesh.quaternion, mesh.scale)
      grup.add(mesh)
    }

    const sira = ebeveyn.children.indexOf(im)
    ebeveyn.remove(im)
    ebeveyn.add(grup)
    geriAl.push({ ebeveyn, im, grup, sira })
  }

  return {
    geriYukle() {
      for (const k of geriAl) {
        k.ebeveyn.remove(k.grup)
        k.grup.clear() // geometri/malzeme paylaşıldığı için dispose EDİLMEZ
        k.ebeveyn.add(k.im)
        // Kardeş sırası korunur: çizim sırası sahnedeki yerleşimi etkiliyor
        const su = k.ebeveyn.children.indexOf(k.im)
        if (k.sira >= 0 && su !== k.sira) {
          k.ebeveyn.children.splice(su, 1)
          k.ebeveyn.children.splice(k.sira, 0, k.im)
        }
      }
    },
  }
}

/** GLB + USDZ dışa aktarma ve `<model-viewer>` ile gerçek Scene Viewer / Quick Look AR. */
function useGlbAr() {
  const { t } = useLang()
  /* Tarayıcının uyarı penceresi yerine uygulamanın kendi kutusu. */
  const [uyari, setUyari] = useState(null)
  const [busy, setBusy] = useState(false)
  const [viewerUrl, setViewerUrl] = useState(null)
  // iOS Quick Look yalnızca USDZ açar; GLB'yi hiç tanımaz (bkz. model-viewer)
  const [iosUrl, setIosUrl] = useState(null)
  const sceneRef = useRef(null)
  const cameraRef = useRef(null)

  const onReady = useCallback((scene, camera) => {
    sceneRef.current = scene
    cameraRef.current = camera
  }, [])

  const exportAndOpen = useCallback(async () => {
    if (!sceneRef.current) return
    setBusy(true)
    try {
      // model-viewer web component'i yalnızca ihtiyaç anında yükleniyor
      // (dynamic import) — kullanılmıyorsa ana paketin boyutunu şişirmez.
      await import('@google/model-viewer')

      /*
       * İÇERİK DOKUSU GERÇEKTEN HAZIR MI?
       *
       * Belirti: AR'de (Quick Look / Scene Viewer) panel kapkara çıkıyordu —
       * ne görsel ne video görünüyordu. Sebep iki ayrı yarış:
       *
       *   GÖRSEL: TextureLoader asenkron yüklüyor. Eskiden yalnızca dokunun
       *     `image` alanı DOLU MU diye bakılıyordu; oysa `image` daha ilk
       *     karede atanmış olabiliyor ve içi boş oluyor. Artık gerçekten
       *     çözülmüş mü (`complete` + genişlik) diye bakılıyor.
       *
       *   VİDEO: dokusu bir TUVAL. Tuval en baştan var, yani eski kontrol
       *     anında geçiyordu — ama üzerine henüz tek bir kare çizilmemişti.
       *     Dışa aktarılan şey o boş, siyah tuvaldi. Artık videonun ilk
       *     karesi beklenip tuvale ELLE çiziliyor; hazır kare GLB/USDZ'ye
       *     gömülüyor.
       *
       * Bekleme süresi 3 sn'den 10 sn'ye çıkarıldı: telefonda hücresel ağda
       * örnek video/görsel bu sürede inmiyordu ve boş doku aktarılıyordu.
       */
      await new Promise((resolve) => {
        const bitis = performance.now() + 10000
        const bak = () => {
          let bekleyen = false
          sceneRef.current.traverse((o) => {
            const harita = o.material?.map
            if (!harita) return
            const video = harita.userData?.video
            if (video) {
              // Videonun ilk karesi gelmeden tuval boş; kareyi burada da çiz
              if (video.readyState < 2) { bekleyen = true; return }
              try {
                const k = kaynakKutusu(video) || { sx: 0, sy: 0, sw: video.videoWidth, sh: video.videoHeight }
                harita.image.getContext('2d').drawImage(video, k.sx, k.sy, k.sw, k.sh, 0, 0, harita.image.width, harita.image.height)
                harita.needsUpdate = true
              } catch { /* kare henüz çizilemiyor — bir sonraki turda yeniden */ }
              return
            }
            const g = harita.image
            const hazir = g && (g.complete === undefined || g.complete) && (g.naturalWidth ?? g.width ?? 0) > 0
            if (!hazir) bekleyen = true
          })
          if (!bekleyen || performance.now() > bitis) resolve()
          else requestAnimationFrame(bak)
        }
        bak()
      })

      /*
       * İKİ FORMAT birden üretiliyor — platformlar farklı dosya istiyor:
       *   Android (Scene Viewer) + WebXR → .glb
       *   iOS (Quick Look)               → .usdz
       * Eskiden yalnızca GLB vardı; iPhone'da `quick-look` kipi açılacak dosya
       * bulamadığı için "AR'da Gör" hiçbir şey yapmıyordu.
       */
      const acilmis = disaAktarmaGeometrileri(sceneRef.current)
      const kilit = disaAktarmaMalzemeleri(sceneRef.current)
      let glb
      let usdz = null
      try {
        glb = await new Promise((resolve, reject) => {
          new GLTFExporter().parse(
            sceneRef.current,
            (result) => resolve(result),
            (err) => reject(err),
            { binary: true },
          )
        })
        /*
         * USDZ üretimi başarısız olsa bile GLB ile devam edilir: Android ve
         * WebXR yine çalışsın, tek bir platformun sorunu hepsini düşürmesin.
         *
         * anchoring/planeAnchoring: modelin YATAY bir düzleme (zemin/masa)
         * oturacağını söyler — Quick Look açılır açılmaz yüzey arar ve
         * kullanıcı ekranı parmağıyla istediği yere sürükler.
         */
        try {
          usdz = await new USDZExporter().parseAsync(sceneRef.current, {
            ar: { anchoring: { type: 'plane' }, planeAnchoring: { alignment: 'horizontal' } },
            includeAnchoringProperties: true,
            maxTextureSize: 2048,
          })
        } catch (e) {
          console.warn('USDZ üretilemedi, iOS AR devre dışı:', e)
        }
      } finally {
        kilit.geriYukle()
        acilmis.geriYukle()
      }

      setViewerUrl(URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' })))
      setIosUrl(usdz ? URL.createObjectURL(new Blob([usdz], { type: 'model/vnd.usdz+zip' })) : null)
    } catch (e) {
      console.error('AR modeli oluşturulamadı:', e)
      setUyari(t('scene3d.arExportError'))
    } finally {
      setBusy(false)
    }
  }, [t])

  const close = useCallback(() => {
    if (viewerUrl) URL.revokeObjectURL(viewerUrl)
    if (iosUrl) URL.revokeObjectURL(iosUrl)
    setViewerUrl(null)
    setIosUrl(null)
  }, [viewerUrl, iosUrl])

  return { onReady, exportAndOpen, close, viewerUrl, iosUrl, busy, uyari, setUyari }
}

/** Alt bardaki arka plan düğmesi — kameradaki AracDugme ile aynı görünüm. */
function ArkaPlanDugme({ onClick, etiket, deger, aktif = false, pasif = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pasif}
      className={`flex flex-col items-center justify-center gap-0.5 px-3 py-3 min-h-[44px] min-w-[64px] rounded-lg transition-colors ${
        pasif
          ? 'text-white/30 cursor-not-allowed'
          : aktif
            ? 'bg-white/20 text-white'
            : 'text-white/70 hover:text-white'
      }`}
    >
      <span className="text-[10px] uppercase tracking-wide">{etiket}</span>
      <span className="text-[12px] font-semibold">{deger}</span>
    </button>
  )
}

/* "AR'da Gör" düğmesi kaldırıldı; geri açmak için true yap. */
const AR_DUGMESI = false

export default function Scene3D({ open, onClose, model, cols, rows, content, contentUrl, screenType = 'flat', curveAmount = 60, leftCols, rightCols, lYon = 'ice', screens, grupTipi = null, sahneFoto = null, kullaniciFoto = null, onOpenCamera, onSaved, bakis = null, fotoYerlesim = null }) {
  const { t } = useLang()
  const { onReady, exportAndOpen, close, viewerUrl, iosUrl, busy, uyari, setUyari } = useGlbAr()
  /* Tasarımda köşe var mı: tek ekranın kendi türü ya da listedeki herhangi biri. */
  const koseliMi =
    (screenType || 'flat') === 'lshape' ||
    (Array.isArray(screens) && screens.some((x) => (x?.type || 'flat') === 'lshape'))

  /* İlk kare çizilene kadar yükleniyor göstergesi duruyor. */
  const [sahneHazir, setSahneHazir] = useState(false)

  /*
   * AR GERÇEKTEN AÇILABİLİYOR MU?
   *
   * Bunu tarayıcı adından tahmin etmiyoruz; model-viewer modeli yükleyip
   * platformu yokladıktan sonra `canActivateAR` ile kendisi söylüyor. Cevap
   * `ar-status` olayıyla geliyor, o yüzden hem olaya abone oluyoruz hem de
   * (olay biz dinlemeye başlamadan önce geçmiş olabileceği için) bir kez
   * doğrudan okuyoruz.
   */
  const mvRef = useRef(null)
  const [arDestekli, setArDestekli] = useState(false)
  useEffect(() => {
    const mv = mvRef.current
    if (!viewerUrl || !mv) {
      setArDestekli(false)
      return
    }
    const bak = () => setArDestekli(!!mv.canActivateAR)
    bak()
    mv.addEventListener('ar-status', bak)
    mv.addEventListener('load', bak)
    return () => {
      mv.removeEventListener('ar-status', bak)
      mv.removeEventListener('load', bak)
    }
  }, [viewerUrl, iosUrl])

  /*
   * YERLEŞTİRME AKIŞI — kameradakinin (ArView) AR ekranındaki karşılığı.
   * Amazon'da AR üç adımda yürüyor ve her adım ne yapılacağını kendisi
   * söylüyor: karşılama kartı → "yerleştirmek için dokunun" → yerleşmiş
   * ürünün araçları. Burası model-viewer üstünde aynı sırayı kuruyor.
   *
   * NOT: Ürün gerçekten odaya oturtulduğunda (Scene Viewer / Quick Look /
   * WebXR) yerleştirmeyi ARTIK İŞLETİM SİSTEMİ yönetir; oradaki arayüzü
   * tarayıcıdan değiştiremeyiz. Bu akış AR'a girmeden önceki sayfa-içi
   * görünümde çalışır: jestler burada öğrenilir, ölçü ve açı burada
   * ayarlanır, sonra tek dokunuşla odaya taşınır.
   */
  const [asama, setAsama] = useState('yerlestir')
  /* Kaydetme/paylaşma sonrası kısa onay yazısı — kameradakiyle aynı */
  const [arBildirim, setArBildirim] = useState(null)
  /* iOS'ta indirilen dosya galeriye düşmüyor; bildirimin yanındaki kısayolun
     paylaşacağı kare (bkz. galeriyeEkleAr). */
  const [galeriKareAr, setGaleriKareAr] = useState(null)

  /*
   * EL ANİMASYONU (model-viewer'ın etkileşim ipucu) SÜREKLİ DÖNÜYORDU.
   *
   * Sebep: ipucu "kullanıcı bir süredir hiç dokunmadı" diye gösteriliyor;
   * bizim jest katmanımız model-viewer'ın ÜSTÜNDE durup dokunuşları kendisi
   * yuttuğu için model-viewer hiçbir zaman etkileşim görmüyor ve ipucunu
   * tekrar tekrar açıyordu.
   *
   * İstenen: yalnızca ilk açılışta bir kez görünsün, sonra gitsin. Açılışta
   * hemen gösteriliyor (eşik 0) ve ilk dokunuşta — dokunulmasa bile birkaç
   * saniye sonra — kalıcı olarak kapatılıyor.
   */
  const [ipucuAcik, setIpucuAcik] = useState(true)
  const [tusTakimi, setTusTakimi] = useState(false)

  /* Pencere her açılışında akış başa alınır — bileşen DOM'da kaldığı için
     aksi hâlde önceki oturumun adımı hazır beliriyor. */
  useEffect(() => {
    setAsama('yerlestir')
    setTusTakimi(false)
    setIpucuAcik(true)
  }, [viewerUrl])

  /*
   * Sayaç, ürün YERLEŞTİKTEN sonra başlar; panel açılır açılmaz değil.
   * Açılışta karşılama kartı ekranı kaplıyor, altındaki ipucu görülmüyor:
   * sayacı orada başlatmak, el hiç görünmeden kapanması demekti.
   * Ekran gerçekten kullanılabilir hâle geldiğinde bir kez gösterilip
   * dokunulmasa bile birkaç saniye sonra kalıcı olarak kapanıyor.
   */
  useEffect(() => {
    if (!ipucuAcik || asama !== 'yerlesti') return undefined
    const z = setTimeout(() => setIpucuAcik(false), 4000)
    return () => clearTimeout(z)
  }, [ipucuAcik, asama])

  /** Kamera hedefini (bakılan nokta) kaydırır — ürün ekranda o yöne kayar. */
  const ADIM_M = 0.08
  const kaydirAr = useCallback((dx, dy) => {
    const mv = mvRef.current
    if (!mv?.getCameraTarget) return
    const h = mv.getCameraTarget()
    /* Hedef ürünün TERSİNE kayar: hedefi sağa almak ürünü sola götürür. */
    mv.cameraTarget = `${h.x - dx * ADIM_M}m ${h.y + dy * ADIM_M}m ${h.z}m`
  }, [])

  /** Ürünü yatayda döndürür (kamerayı çevirerek — model-viewer'ın yolu bu). */
  const cevirAr = useCallback((yon) => {
    const mv = mvRef.current
    if (!mv?.getCameraOrbit) return
    const o = mv.getCameraOrbit()
    const derece = (o.theta * 180) / Math.PI + yon * 15
    mv.cameraOrbit = `${derece}deg ${(o.phi * 180) / Math.PI}deg ${o.radius}m`
  }, [])

  /** Yakınlaştırma — yörünge yarıçapı; iki parmakla yapılanın tuşlu karşılığı. */
  const olcekAr = useCallback((kat) => {
    const mv = mvRef.current
    if (!mv?.getCameraOrbit) return
    const o = mv.getCameraOrbit()
    mv.cameraOrbit = `${(o.theta * 180) / Math.PI}deg ${(o.phi * 180) / Math.PI}deg ${o.radius * kat}m`
  }, [])

  /*
   * ═══════════════ PARMAK / FARE İLE TAŞI, DÖNDÜR, BOYUTLANDIR ═══════════════
   *
   * Tuş takımı ince ayar için; asıl kullanım parmakla olmalı — kamera
   * ekranında da öyle. model-viewer'ın kendi denetimlerinde sürükleme
   * DÖNDÜRÜYOR, taşımak için iki parmak (ya da farede sağ tuş) gerekiyor;
   * kimse bunu kendiliğinden bulmuyordu.
   *
   * Bu yüzden ürün yerleştikten sonra model-viewer'ın üstüne kendi jest
   * katmanımız geliyor ve kameradakiyle AYNI kuralı uyguluyor:
   *   • tek parmak / fare sürükleme → ürünü TAŞI,
   *   • iki parmak aç-kapa         → büyüt / küçült,
   *   • iki parmak çevir           → döndür,
   *   • fare tekerleği             → büyüt / küçült.
   *
   * Piksel → metre çevrimi görüntü yüksekliğine ve kameranın uzaklığına
   * bağlı: uzaktayken aynı sürükleme daha çok metre eder, yakınken daha az.
   * Sabit bir katsayı yakınlaştırmanın her kademesinde yanlış hissettiriyordu.
   */
  // Onay yazısı birkaç saniye sonra kendiliğinden kalkar
  useEffect(() => {
    if (!arBildirim) return undefined
    const z = setTimeout(() => setArBildirim(null), 4000)
    return () => clearTimeout(z)
  }, [arBildirim])

  const jestRef = useRef({ isaretciler: new Map(), uzaklik: 0, aci: 0 })

  const jestOlcegi = useCallback(() => {
    const mv = mvRef.current
    if (!mv?.getCameraOrbit) return 0
    const kutu = mv.getBoundingClientRect()
    if (!kutu.height) return 0
    // Görüntünün yüksekliği kabaca kamera uzaklığı kadar dünya yüksekliği gösterir
    return mv.getCameraOrbit().radius / kutu.height
  }, [])

  const jestBasla = useCallback((e) => {
    setIpucuAcik(false) // ilk dokunuşta ipucu kalkar, bir daha gelmez
    const d = jestRef.current
    // Parmak ÖNCE kaydedilir: setPointerCapture atarsa (bazı tarayıcılar ve
    // otomatik testler atıyor) ikinci parmak hiç kaydolmuyor, iki parmaklı
    // jestler sessizce tek parmak sanılıp taşımaya dönüşüyordu.
    d.isaretciler.set(e.pointerId, { x: e.clientX, y: e.clientY })
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId)
    } catch {
      /* yakalama olmasa da olur: olaylar zaten bu katmana geliyor */
    }
    if (d.isaretciler.size === 2) {
      const [a, b] = [...d.isaretciler.values()]
      d.uzaklik = Math.hypot(a.x - b.x, a.y - b.y)
      d.aci = Math.atan2(b.y - a.y, b.x - a.x)
    }
  }, [])

  const jestHareket = useCallback((e) => {
    const d = jestRef.current
    const onceki = d.isaretciler.get(e.pointerId)
    if (!onceki) return
    const simdi = { x: e.clientX, y: e.clientY }
    d.isaretciler.set(e.pointerId, simdi)
    const mv = mvRef.current
    if (!mv?.getCameraOrbit) return

    if (d.isaretciler.size === 1) {
      // TAŞI — hedefi ürünün TERSİNE kaydırınca ürün parmağı takip eder
      const m = jestOlcegi()
      if (!m) return
      const h = mv.getCameraTarget()
      mv.cameraTarget =
        String(h.x - (simdi.x - onceki.x) * m) + 'm ' +
        String(h.y + (simdi.y - onceki.y) * m) + 'm ' +
        String(h.z) + 'm'
      return
    }

    if (d.isaretciler.size === 2) {
      const [a, b] = [...d.isaretciler.values()]
      const uzaklik = Math.hypot(a.x - b.x, a.y - b.y)
      const aci = Math.atan2(b.y - a.y, b.x - a.x)
      const o = mv.getCameraOrbit()
      // Parmaklar açıldıkça yarıçap küçülür, yani ürün büyür
      const kat = d.uzaklik > 0 ? d.uzaklik / uzaklik : 1
      const derece = (o.theta * 180) / Math.PI + ((aci - d.aci) * 180) / Math.PI
      mv.cameraOrbit =
        String(derece) + 'deg ' +
        String((o.phi * 180) / Math.PI) + 'deg ' +
        String(o.radius * kat) + 'm'
      d.uzaklik = uzaklik
      d.aci = aci
    }
  }, [jestOlcegi])

  const jestBitir = useCallback((e) => {
    const d = jestRef.current
    d.isaretciler.delete(e.pointerId)
    if (d.isaretciler.size < 2) {
      d.uzaklik = 0
      d.aci = 0
    }
  }, [])

  const jestTekerlek = useCallback((e) => {
    olcekAr(e.deltaY > 0 ? 1.08 : 1 / 1.08)
  }, [olcekAr])

  /*
   * SIFIRLA — açıyı, yakınlaştırmayı ve kaydırmayı başlangıca alıp yerleştirme
   * adımına döner. Amazon'daki ↻ düğmesi de aynı işi yapıyor: ürün kadrajdan
   * çıktığında ya da açı iyice bozulduğunda çıkış yolu.
   */
  const sifirlaAr = useCallback(() => {
    const mv = mvRef.current
    if (mv) {
      mv.cameraOrbit = 'auto auto auto'
      mv.cameraTarget = 'auto auto auto'
      mv.fieldOfView = 'auto'
      mv.resetTurntableRotation?.()
      mv.jumpCameraToGoal?.()
    }
    setTusTakimi(false)
    setAsama('yerlestir')
  }, [])

  /*
   * KAYDET — kameradaki "Kaydet" düğmesinin AR'deki karşılığı.
   *
   * Kare iki yere birden gider: cihaza iner ve rapora verilir; PDF alındığında
   * "Mekânda Görünüm" sayfası olarak basılır. Eskiden AR'den rapora hiçbir şey
   * gitmiyordu — yalnızca kamera ekranı besliyordu.
   *
   * İndirme blob adresiyle yapılıyor, data: URL ile değil: iOS Safari büyük
   * data: URL'lerini indiremeyip sessizce düşüyor (kamerada da aynı sebeple
   * blob'a geçilmişti).
   */
  const kaydetAr = useCallback(async () => {
    const mv = mvRef.current
    if (!mv?.toDataURL) return
    const veri = mv.toDataURL('image/jpeg', 0.92)
    const raporaGirdi = onSaved?.(veri, 'ar')
    /*
     * ÖNCE PAYLAŞMA SAYFASI, SONRA İNDİRME.
     *
     * Telefonda aranan yer Fotoğraflar; <a download> ise iOS'ta dosyayı
     * Dosyalar'a koyuyor ya da hiç indirmiyor. Paylaşma sayfasındaki
     * "Görüntüyü Kaydet" kareyi doğrudan Fotoğraflar'a atıyor.
     * (Kameradaki Kaydet ile aynı sıra — bkz. ArView/cihazaKaydet.)
     */
    const ad = 'ar-' + (model?.name || 'tasarim') + '.jpg'
    // Paylaşma sayfası AÇILMAZ — her cihazda doğrudan indirme.
    // (Kameradaki Kaydet ile aynı davranış; bkz. ArView/cihazaKaydet.)
    try {
      const blob = await (await fetch(veri)).blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = ad
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch {
      /* kullanıcı vazgeçti ya da indirme engellendi — kare yine rapora girdi */
    }
    // iOS'ta dosya galeriye değil Dosyalar'a iner; tek dokunuşluk kısayol
    // bildirimin yanında duruyor (kamera ekranındakiyle aynı).
    const ios =
      typeof navigator !== 'undefined' &&
      (/iPhone|iPad|iPod/.test(navigator.platform || '') ||
        (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1))
    setArBildirim(t(ios ? 'shot.savedFiles' : raporaGirdi ? 'ar.savedNote' : 'ar.savedOnlyNote'))
    setGaleriKareAr(ios ? veri : null)
  }, [model, onSaved, t])

  /** Kareyi paylaşma sayfasına verir — iOS'ta "Görüntüyü Kaydet" galeriye koyar. */
  const galeriyeEkleAr = useCallback(async (veri) => {
    try {
      const blob = await (await fetch(veri)).blob()
      const dosya = new File([blob], 'ar-' + (model?.name || 'tasarim') + '.jpg', { type: 'image/jpeg' })
      if (navigator.canShare?.({ files: [dosya] })) {
        await navigator.share({ files: [dosya], title: t('ar.title') })
      }
    } catch {
      /* kullanıcı vazgeçti — dosya zaten inmişti */
    }
    setGaleriKareAr(null)
  }, [model, t])

  /*
   * PAYLAŞ — o anki görüntüyü işletim sisteminin paylaşma sayfasına verir
   * (WhatsApp, e-posta…). Desteklemeyen tarayıcıda dosya indirmeye düşer,
   * yani düğme hiçbir cihazda ölü kalmaz. Kameradaki paylaş düğmesiyle aynı.
   */
  const paylasAr = useCallback(async () => {
    const mv = mvRef.current
    if (!mv?.toDataURL) return
    const veri = mv.toDataURL('image/jpeg', 0.92)
    onSaved?.(veri, 'ar') // paylaşılan kare de rapora girsin
    const ad = `ar-${model?.name || 'tasarim'}.jpg`
    try {
      const blob = await (await fetch(veri)).blob()
      const dosya = new File([blob], ad, { type: 'image/jpeg' })
      if (navigator.canShare?.({ files: [dosya] })) {
        await navigator.share({ files: [dosya], title: t('ar.title') })
        return
      }
    } catch {
      /* kullanıcı vazgeçti ya da tarayıcı desteklemiyor — indirmeye düşülür */
    }
    const a = document.createElement('a')
    a.href = veri
    a.download = ad
    a.click()
  }, [model, t])

  /*
   * ARKA PLAN — kameradaki (ArView) ile aynı mantık: sahnenin arkasına hazır
   * bir mekân ya da kullanıcının kendi fotoğrafı konur. 3D tuvali saydam
   * çizildiği için görsel doğrudan arkasından görünür; ekran gerçek bir odanın
   * duvarında duruyormuş gibi değerlendirilebilir.
   *
   * Boşken arkada koyu stüdyo zemini kalır — eski davranış aynen korunuyor.
   */
  const [arkaFoto, setArkaFoto] = useState(null)
  const fotoRef = useRef(null)
  /*
   * DÖNDÜRME İPUCU GÖRÜNÜR YERDE.
   *
   * İpucu yalnızca alt barın en altında, sönük gri bir satırdı: 3B açılınca
   * gözün gittiği yer sahnenin ortası ve kullanıcı sahnenin döndürülebildiğini
   * hiç fark etmiyordu. Aynı cümle artık sahnenin üstünde bir rozet olarak
   * duruyor ve ilk dokunuşta ya da birkaç saniye sonra kendiliğinden
   * kayboluyor — kalıcı bir engel değil, bir kez söylenen bir şey.
   */
  const [ipucu, setIpucu] = useState(true)
  useEffect(() => {
    if (!open) return undefined
    setIpucu(true)
    const z = setTimeout(() => setIpucu(false), 3000)
    return () => clearTimeout(z)
  }, [open])

  /*
   * 3B, 2D'DEKİ MEKÂNLA AÇILIYOR.
   *
   * Arka plan bomboş (koyu stüdyo) başlıyordu; kullanıcı 2D'de bir mekân
   * seçmiş olsa bile 3B'de onu görmüyordu. Fotoğraflı mekân varsa o,
   * yoksa 2D'deki örnek mekânın arka planı alınıyor.
   */
  useEffect(() => {
    if (!open) return
    setArkaFoto(kullaniciFoto || sahneFoto || null)
  }, [open, kullaniciFoto, sahneFoto])

  /*
   * AR AÇILAMAYACAKSA SEBEBİ BAŞTAN BELLİ.
   *
   * AR'ı açan şey platformun kendi görüntüleyicisi: Android'de Scene
   * Viewer, iOS'ta Quick Look (bağlantının `ar` ilişkisini desteklemesi),
   * ya da WebXR. Masaüstü tarayıcıda bunların hiçbiri yok; düğmeye basmak
   * dosya üretip hiçbir şey açmamak demekti.
   */
  const arEngeli = useMemo(() => {
    if (typeof navigator === 'undefined') return null
    const mobil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '')
    let quickLook = false
    try {
      quickLook = !!document.createElement('a').relList?.supports?.('ar')
    } catch {
      quickLook = false
    }
    const webxr = !!navigator.xr
    if (mobil || quickLook || webxr) return null
    return t('scene3d.arMasaustu')
  }, [t])

  /** Kendi fotoğrafını arka plan yap. */
  const fotoSecildi = (e) => {
    const f = e.target.files?.[0]
    e.target.value = '' // aynı dosya tekrar seçilebilsin
    if (!f) return
    const okuyucu = new FileReader()
    okuyucu.onload = () => {
      setArkaFoto(okuyucu.result)
    }
    okuyucu.readAsDataURL(f)
  }

  /*
   * Pencere kapanırken arka plan da temizlenir. Bileşen kapanınca sökülmüyor,
   * yalnızca `open` false oluyor; temizlenmezse bir dahaki açılışta kullanıcı
   * seçmediği hâlde eski fotoğrafla karşılaşıyor. (ArView'da da aynı durum
   * yaşanmış ve orada da kapanışta temizlenmişti.)
   */
  const kapat = useCallback(() => {
    setArkaFoto(null)
    onClose?.()
  }, [onClose])

  // Pencere açıkken arkadaki sayfa kaymasın (mobilde kaydırma devri)
  useGovdeKilidi(open)

  if (!open) return null

  const cokluVar = !!screens?.length
  const cabinetCount = cokluVar
    ? screens.reduce((acc, s) => acc + Math.max(1, s.cols || 1) * Math.max(1, s.rows || 1), 0)
    : Math.max(1, cols) * Math.max(1, rows)

  /*
   * Kamera uzaklığı yapılandırmaya göre: çoklu ekran şeridi tek duvardan çok
   * daha geniş olabiliyor, sabit 3,2 m'de kadraja sığmıyordu. Kabaca genişlik
   * ve yüksekliğe göre geri çekiliyor; kullanıcı yine de serbestçe yakınlaşıp
   * uzaklaşabilir.
   */
  const cabW = (model?.widthMm || 500) / 1000
  const cabH = (model?.heightMm || 500) / 1000
  /*
   * KÜPÜN ÖLÇÜSÜ ZİNCİRDEN OKUNAMAZ.
   *
   * Şerit kuralı yüzlerin izdüşümünü topluyor; küpte yüzler 90° dönük
   * olduğu için toplam neredeyse sıfıra iniyor ve kamera kutunun İÇİNDE
   * açılıyordu. Küpte ölçü kutunun kendisinden: kadraja girmesi gereken
   * genişlik köşegeni, yükseklik de yüz boyu.
   */
  const kupOlcu = (() => {
    if (grupTipi !== 'kutu' || !Array.isArray(screens) || screens.length < 4) return null
    const gEn = (s) => (s?.wm > 0 ? s.wm : Math.max(1, s?.cols || 1) * cabW)
    const en = Math.max(gEn(screens[0]), gEn(screens[2]))
    const derin = Math.max(gEn(screens[1]), gEn(screens[3])) || en
    const boy = Math.max(...screens.slice(0, 4).map((s) => Math.max(1, s.rows || 1) * cabH))
    return en > 0 && derin > 0 && boy > 0 ? { en, derin, boy } : null
  })()
  const toplamW = kupOlcu
    ? Math.hypot(kupOlcu.en, kupOlcu.derin)
    : (Array.isArray(screens) && screens.length > 1 && screens.every((s) => Number.isFinite(s?.dizX) && Number.isFinite(s?.dizY) && s?.dizBoy > 0))
      ? screens[0].dizEn
      : cokluVar
      ? screens.reduce((acc, s) => {
          const u = ekranUclari(s, cabW, curveAmount)
          return acc + (u.sag.x - u.sol.x)
        }, 0)
      : Math.max(1, cols) * cabW
  const toplamH = kupOlcu
    ? kupOlcu.boy
    : (Array.isArray(screens) && screens.length > 1 && screens.every((s) => Number.isFinite(s?.dizX) && Number.isFinite(s?.dizY) && s?.dizBoy > 0))
      ? screens[0].dizBoy
      : cokluVar
      ? Math.max(...screens.map((s) => Math.max(1, s.rows || 1))) * cabH
      : Math.max(1, rows) * cabH
  /*
   * İLK AÇILIŞTA DÜZ ÖNDEN BAKIŞ, TASARIM KADRAJI DOLDURUYOR.
   *
   * Kamera köşeli tasarımlarda yana kaydırılıyor, ayrıca hep biraz
   * yukarıdan bakıyordu; 3B açılır açılmaz tasarım eğri görünüyordu.
   * Açılış artık tam karşıdan (x = 0, y = 0). Uzaklık kadrajdan geliyor:
   * dikeyde görüş açısının yarısının tanjantı, yatayda aynı açının en/boy
   * oranıyla genişletilmiş hâli; hangi eksen önce doluyorsa o belirliyor.
   * %12 pay kenarların kadraja yapışmasını önlüyor.
   */
  const GORUS_ACISI = 45
  const yariFov = ((GORUS_ACISI / 2) * Math.PI) / 180
  const enBoy =
    typeof window !== 'undefined' && window.innerHeight > 0
      ? Math.max(0.5, window.innerWidth / window.innerHeight)
      : 1.6
  const yatayYari = Math.atan(Math.tan(yariFov) * enBoy)
  const uzaklik =
    Math.max(
      1.2,
      (toplamH / 2 / Math.tan(yariFov)) * 1.12,
      (toplamW / 2 / Math.tan(yatayYari)) * 1.12,
    ) +
    /* Küpte kamera kutunun ön yüzüne değil, kutunun tamamına bakıyor. */
    (kupOlcu ? kupOlcu.derin / 2 : 0)

  return (
    <div className="fixed inset-0 z-[60] bg-[#0b0d12]">
      {/* Tarayıcının uyarı penceresi yerine uygulamanın kendi kutusu. */}
      <Onay
        acik={!!uyari}
        baslik={t('onay.bilgi')}
        metin={uyari || ''}
        onayEtiketi={t('common.ok')}
        bilgi
        onVazgec={() => setUyari(null)}
      />
      {/*
        Arka plan artık sahnenin İÇİNDE: fotoğraf odanın arka duvarına
        doku olarak geçiyor (bkz. SceneContent → Oda3D). Buradaki düz
        <img> sahneyle birlikte dönmediği için kaldırıldı.
      */}
      <input ref={fotoRef} type="file" accept="image/*" onChange={fotoSecildi} className="hidden" />

      <div className="absolute top-0 inset-x-0 z-10 flex flex-wrap items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 sm:py-3 bg-gradient-to-b from-black/70 to-transparent">
        <button type="button" onClick={kapat} aria-label={t('ar.close')} className="text-white/90 hover:text-white p-3 min-h-[44px] min-w-[44px] inline-flex items-center justify-center">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <span className="text-white text-[13px] font-semibold min-w-0 truncate">{t('scene3d.title')}</span>
        <span className="text-white/50 text-[11px] min-w-0 max-w-full">
          {cabinetCount > MAX_DETAILED_CABINETS ? t('scene3d.lodLow') : t('scene3d.lodHigh')}
        </span>
        {AR_DUGMESI && <div className="ml-auto w-full sm:w-auto flex flex-col items-stretch sm:items-end">
          <button
            type="button"
            onClick={exportAndOpen}
            disabled={busy || !!arEngeli}
            className="rounded-full px-4 py-3 min-h-[44px] text-[13px] font-semibold bg-brand text-white hover:bg-brand-dark disabled:opacity-50 transition-colors w-full sm:w-auto"
          >
            {busy ? t('scene3d.exporting') : t('scene3d.viewInAr')}
          </button>
          {/*
            SEBEBİ DÜĞMENİN ALTINDA.
            AR'ı açamayan cihazda düğmeye basılıyor, dosya üretiliyor ve
            hiçbir şey olmuyordu. Engel baştan biliniyorsa (masaüstü
            tarayıcı) düğme pasif ve altında tek satır sebep yazıyor.
          */}
          {arEngeli && (
            <span className="mt-1 text-[11px] text-white/55 text-center sm:text-right">{arEngeli}</span>
          )}
        </div>}
      </div>

      {/*
        preserveDrawingBuffer: PDF'e giden tasarım görseli html2canvas ile
        alınıyor; WebGL tuvali çizim sonrası temizlenirse ekran görüntüsü
        bomboş çıkar. Bu bayrak tamponu tutar, görsel PDF'e sağlam gider.
      */}
      <Canvas
        shadows
        onPointerDown={() => setIpucu(false)}
        gl={{ preserveDrawingBuffer: true }}
        /* Açılış: tam karşıdan, tasarım kadrajı dolduracak uzaklıkta. */
        camera={{
          position: [0, 0, uzaklik],
          fov: GORUS_ACISI,
          far: Math.max(100, uzaklik * 10),
        }}
        dpr={[1, 2]}
      >
        <SceneContent
          model={model}
          cols={Math.max(1, cols)}
          rows={Math.max(1, rows)}
          content={content}
          contentUrl={contentUrl}
          onReady={onReady}
          screenType={screenType}
          curveAmount={curveAmount}
          leftCols={leftCols}
          rightCols={rightCols}
          lYon={lYon}
          screens={screens}
          grupTipi={grupTipi}
          bakis={bakis}
          fotoYerlesim={kullaniciFoto && arkaFoto === kullaniciFoto ? fotoYerlesim : null}
          /*
           * ODA HER ZAMAN ÇİZİLİYOR — ÖLÇEK BURADAN OKUNUYOR.
           *
           * Fotoğraf seçilince oda kapanıyor ve kamera tasarıma göre
           * yakınlaşıyordu: 0,32 m'lik bir ekran da 6 m'lik bir ekran da
           * kadrajı aynı oranda dolduruyor, yani ekranın ne kadar büyük
           * olduğu hiç okunmuyordu. Oda duruyor, kadraj odanın ölçüsünde
           * sabit; fotoğraf da odanın arka duvarına geçiyor.
           */
          oda
          arkaFoto={arkaFoto}
        />
        <IlkKare onIlkKare={() => setSahneHazir(true)} />
        {/*
          DÖNDÜRME YAVAŞ VE SINIRLI.

          Varsayılan hızda bir ekran boyu sürükleme neredeyse yarım tur
          döndürüyor: küçük bir el hareketinde sahne tepeden bakışa fırlıyor
          ve kabinin 10 cm'lik derinliği koca bir kalınlık gibi görünüyordu.
          Hız yarıya indi; dikey açı da insan bakışının aralığında tutuldu
          (polar 0 = tam tepe, 90° = göz hizası): ne tepeden ne zeminin
          altından bakılabiliyor.

          SAHNE ARTIK KENDİ ÇEVRESİNDE DÖNMÜYOR.

          Oda yalnızca ARKA duvarını gösteriyor: fotoğraf oraya geçiyor, yan
          duvarlar boş. Kamera yana döndükçe fotoğraf iyice yamuluyor, sonunda
          kadrajı boş gri bir yan duvar kaplıyordu. Bakış artık karşıdan en
          çok 25° sağa/sola ve göz hizasından 10° yukarı/aşağı: ekranı her
          yönden görmeye yetiyor, odanın bittiği yere kadar gitmiyor.
        */}
        <OrbitControls
          makeDefault
          enablePan={false}
          rotateSpeed={0.42}
          enableDamping
          dampingFactor={0.09}
          minAzimuthAngle={(-25 * Math.PI) / 180}
          maxAzimuthAngle={(25 * Math.PI) / 180}
          minPolarAngle={Math.PI / 2 - (10 * Math.PI) / 180}
          maxPolarAngle={Math.PI / 2 + (10 * Math.PI) / 180}
          /*
            YAKINLAŞMANIN DA SINIRI VAR.
            Alt sınır sabit 0,8 m idi: küçük bir tasarımda kamera kabinin
            içine girebiliyordu. İki sınır da açılış uzaklığına oranlı,
            yani tasarım büyüdükçe birlikte büyüyor.
          */
          minDistance={Math.max(0.4, uzaklik * 0.35)}
          maxDistance={uzaklik * 3}
        />
      </Canvas>

      {/* Döndürme ipucu — sahnenin üstünde, ilk dokunuşta kayboluyor. */}
      {sahneHazir && (
        <div className={`pointer-events-none absolute top-14 left-1/2 z-20 -translate-x-1/2 max-w-[calc(100%-1.5rem)] transition-opacity duration-1000 ${ipucu ? 'opacity-100' : 'opacity-0'}`}>
          <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-black/60 px-2.5 py-1 text-[11px] text-white/85 backdrop-blur-sm">
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3.5 12a8.5 8.5 0 0 1 14.5-6" />
              <path d="M20.5 12a8.5 8.5 0 0 1-14.5 6" />
              <path d="M18 2.5V6h-3.5" />
              <path d="M6 21.5V18h3.5" />
            </svg>
            <span className="truncate">{t('scene3d.hint')}</span>
          </div>
        </div>
      )}

      {/* Sahne kurulana kadar: kapkara ekran "donmuş" izlenimi veriyordu. */}
      {!sahneHazir && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#0b0d12] text-white/70">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/20 border-t-white/80" />
          <span className="text-[13px]">{t('scene3d.loading')}</span>
        </div>
      )}

      {/*
        ÖRNEK MEKÂN FOTOĞRAF ŞERİDİ KALDIRILDI — yerini çizilmiş oda aldı
        (bkz. Oda3D). Fotoğraflar kamera görünümünde kullanılmaya devam
        ediyor (ArView, ORNEK_MEKANLAR).
      */}

      {/* ---------------------------------------------------------- ALT BAR */}
      <div className="absolute bottom-2 left-2 right-2 sm:bottom-0 sm:inset-x-0 pb-3 sm:pb-4 pt-6 sm:pt-8 bg-gradient-to-t from-black/80 to-transparent">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 px-2 sm:px-4">
          {/*
            ÖRNEK MEKÂN: 2D'DE SEÇİLİ OLAN.
            Tasarım ekranında bir mekân seçiliyse (AVM koridoru, şehir
            meydanı gibi) 3B de onun arka planını kullanıyor; çizimle
            yapılan mekânlarda (İç/Dış mekân) fotoğraf olmadığı için
            buradaki örnek şeridi açılıyor.
          */}
          {/*
            "ÖRNEK MEKÂN" = ÇİZİLMİŞ ODA.

            Düğme hazır oda FOTOĞRAFLARINDAN birini arkaya yapıştıran bir
            şerit açıyordu: tasarım yine boşlukta duruyor, fotoğraf da
            perspektifi tutmadığı için ekran odanın içinde değil önünde
            asılı görünüyordu. Artık gerçek bir oda çiziliyor — zemin, arka
            duvar, yan duvarlar — ve ekran o odanın duvarında duruyor
            (bkz. Oda3D).
          */}
          <ArkaPlanDugme
            onClick={() => setArkaFoto(null)}
            etiket={t('ar.background')}
            deger={t('ar.samples')}
            aktif={!arkaFoto}
          />
          {/*
            FOTOĞRAF: KULLANICININ 2D'DE YÜKLEDİĞİ.
            Burada ayrı bir dosya seçtirmek iki ayrı fotoğraf demekti;
            2D'de yüklenen fotoğraf neyse 3B'de de o. Fotoğraf yoksa
            seçenek pasif ve altında sebebi yazıyor.
          */}
          <ArkaPlanDugme
            onClick={() => kullaniciFoto && setArkaFoto(kullaniciFoto)}
            etiket={t('ar.background')}
            deger={t('ar.photo')}
            pasif={!kullaniciFoto}
            aktif={!!kullaniciFoto && arkaFoto === kullaniciFoto}
          />
          {/*
            "Arka planı kaldır" kalktı: fotoğrafı kaldırmak ile örnek mekâna
            dönmek artık aynı şey, iki düğmeye gerek yok.
          */}
        </div>
        {/* Pasif seçeneğin sebebi: kullanıcı neden basamadığını bilsin. */}
        {!kullaniciFoto && (
          <p className="mt-1.5 text-center text-[11px] text-white/45 px-4 sm:px-8 m-0 pointer-events-none max-w-full">
            {t('scene3d.fotoYok')}
          </p>
        )}
      </div>

      {/* model-viewer, gerçek cihazda dokunulduğunda Android'de Scene Viewer'ı,
          iOS'ta Quick Look'u açar (WebXR destekleyen tarayıcılarda doğrudan
          sayfa-içi AR oturumu da başlatabilir) — ayrı bir "AR modu" yazmaya
          gerek kalmadan platformun kendi AR motorunu kullanır. */}
      {viewerUrl && (
        <div className="absolute inset-0 z-20 bg-black/90 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <span className="text-white text-sm font-semibold min-w-0 truncate">{t('scene3d.arReady')}</span>
            <div className="flex items-center gap-2.5 shrink-0">
              {/*
                KAYDET — kameradaki düğmenin karşılığı. Kare cihaza iner ve
                rapora girer; yalnızca ürün yerleştikten sonra anlamlı.
              */}
              {asama === 'yerlesti' && (
                <button
                  type="button"
                  onClick={kaydetAr}
                  className="rounded-full px-4 py-3 min-h-[44px] text-[13px] font-semibold bg-white text-[#10141b] hover:bg-white/85 transition-colors"
                >
                  {t('ar.save')}
                </button>
              )}
              <button type="button" onClick={close} className="text-white/80 hover:text-white text-sm p-3 min-h-[44px] inline-flex items-center">
                {t('ar.close')}
              </button>
            </div>
          </div>

          {/* Kaydetme onayı — kameradakiyle aynı yazı ve aynı davranış */}
          {arBildirim && (
            <div className="absolute top-14 inset-x-0 z-30 flex justify-center px-6 pointer-events-none">
              <div className="flex items-center gap-2 rounded-full bg-black/85 px-4 py-2 shadow-lg pointer-events-auto">
                <p className="m-0 text-white text-[12.5px] font-semibold text-center">{arBildirim}</p>
                {galeriKareAr && (
                  <button
                    type="button"
                    onClick={() => galeriyeEkleAr(galeriKareAr)}
                    className="shrink-0 rounded-full bg-white text-[#10141b] text-[12px] font-semibold px-3 py-1"
                  >
                    {t('shot.toGallery')}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* model-viewer'ın kendisi ve akışın katmanları aynı kutuda; katmanlar
              onun ÜSTÜNE biniyor, o yüzden burası `relative`. */}
          <div className="flex-1 relative">
            {/* model-viewer standart bir HTML özel elemanıdır; React JSX'te
                doğrudan kullanılabilir, ekstra sarmalayıcıya gerek yoktur. */}
            <model-viewer
              ref={mvRef}
              src={viewerUrl}
              /* iOS Quick Look USDZ ister; bu olmadan iPhone'da AR hiç açılmaz */
              ios-src={iosUrl || undefined}
              ar
              ar-modes="webxr scene-viewer quick-look"
              /*
               * Model zemine oturur (Amazon'un mobilya yerleştirmesiyle aynı):
               * kullanıcı yüzeyi tarar, ekranı parmağıyla istediği yere
               * sürükler, iki parmakla döndürür.
               */
              ar-placement="floor"
              /*
               * "auto": kullanıcı AR'de modeli iki parmakla BÜYÜTÜP küçültebilir.
               * "fixed" olsaydı model gerçek ölçüsüne kilitlenir, boyutlandırma
               * kapanırdı — istenen, ölçüyü de düzenleyebilmek.
               */
              ar-scale="auto"
              camera-controls
              /* El animasyonu bir kez görünsün, sonra sussun — bkz. ipucuAcik */
              interaction-prompt={ipucuAcik && asama === 'yerlesti' ? 'auto' : 'none'}
              interaction-prompt-threshold="0"
              shadow-intensity="1"
              style={{ width: '100%', height: '100%', backgroundColor: '#000' }}
            >
              {/*
                YERLEŞTİRME İPUCU (WebXR).

                model-viewer, yüzey aranırken "cihazı çevirin" anlamına gelen
                bir el animasyonu gösteriyor. Ne demek istediği anlaşılmıyor ve
                kullanıcı ekranda ne yapacağını bilmiyordu. Bu slot o ipucunun
                yerine geçiyor: ne yapılacağını düz cümleyle söylüyor.

                NOT: Bu yalnızca AR oturumu SAYFANIN İÇİNDE çalıştığında (WebXR,
                Android) geçerli. iPhone'da Quick Look, bazı Android'lerde Scene
                Viewer devreye giriyor; onlar işletim sistemine ait ayrı
                ekranlar ve içlerine düğme/ipucu eklenemiyor.
              */}
              {/*
                model-viewer'IN KENDİ AR ROZETİ GİZLENDİ.

                Köşede duran küçük yuvarlak küp düğmesi model-viewer'ın
                varsayılan AR düğmesiydi. Bizim büyük "Odanızda görüntüleyin"
                düğmemiz aynı işi yapıyor (activateAR); ikisi yan yana durunca
                küçük olan hem gereksiz hem de dokunulduğunda bazı cihazlarda
                sessiz kalıyordu. Slot'a boş bir düğme koymak varsayılanı
                değiştiriyor; activateAR() bundan etkilenmiyor.
              */}
              <button slot="ar-button" aria-hidden="true" tabIndex={-1} style={{ display: 'none' }} />

              <div slot="ar-prompt" style={{ pointerEvents: 'none' }}>
                <p
                  style={{
                    margin: 0,
                    maxWidth: 300,
                    padding: '10px 16px',
                    borderRadius: 999,
                    background: 'rgba(0,0,0,.72)',
                    color: '#fff',
                    fontSize: 13,
                    fontWeight: 600,
                    textAlign: 'center',
                    lineHeight: 1.35,
                  }}
                >
                  {t('scene3d.arScan')}
                </p>
              </div>
            </model-viewer>

            {/*
              JEST KATMANI — parmak/fare ile taşı, döndür, boyutlandır.
              Yalnızca ürün yerleştikten sonra ve model-viewer'ın ÜSTÜNDE.
              model-viewer'ın kendi denetiminde sürükleme döndürüyor, taşımak
              iki parmak istiyordu; burada kural kameradakiyle aynı:
              tek parmak taşır, iki parmak döndürüp boyutlandırır.
              z-10: araç düğmeleri (z-20) bunun üstünde kalmalı.
              touchAction 'none': tarayıcı sayfayı kaydırmaya kalkmasın.
            */}
            {asama === 'yerlesti' && (
              <div
                className="absolute inset-0 z-10"
                style={{ touchAction: 'none' }}
                onPointerDown={jestBasla}
                onPointerMove={jestHareket}
                onPointerUp={jestBitir}
                onPointerCancel={jestBitir}
                onWheel={jestTekerlek}
              />
            )}

            {/* ═════════════ YERLEŞTİRME AKIŞI (bkz. `asama`) ═════════════
                Kameradakiyle birebir aynı parçalar — ArYerlestirme.jsx. */}

            {/*
              "Yerleştirmek için dokunun" — ürün yerleşir ve ARAÇLAR AÇILIR.
              Dokunuş İŞLETİM SİSTEMİNİN AR'INI AÇMAZ.

              Önce açıyordu ve bütün mesele buydu: telefonda dokunulur
              dokunulmaz Quick Look/Scene Viewer devreye giriyor, ekranı
              tamamen işletim sistemi devralıyordu. Bizim yön tuşlarımız,
              sıfırlama düğmemiz ve parmak jestlerimiz hiç görünmüyordu —
              kullanıcı AR'de kamera ekranındaki araçların hiçbirini
              bulamıyordu.

              Artık akış kameradakiyle aynı: yerleştir → araçlarla oynat.
              Odaya gerçekten koymak isteyen alttaki "Odanızda görüntüleyin"
              düğmesine basar; orası zaten işletim sisteminin işi.
            */}
            {asama === 'yerlestir' && (
              <YerlestirKatmani t={t} onYerlestir={() => setAsama('yerlesti')} />
            )}

            {asama === 'yerlesti' && (
              <AraclarSutunu
                t={t}
                onSifirla={sifirlaAr}
                onPaylas={paylasAr}
                onTusTakimi={() => setTusTakimi((a) => !a)}
                tusTakimi={tusTakimi}
              />
            )}

            {/* Yakınlaştırma sütunu — kameradaki +/− ile aynı yerde, sağ altta */}
            {asama === 'yerlesti' && (
              <div className="absolute right-3 bottom-32 z-20 flex flex-col rounded-full bg-black/55 backdrop-blur-sm overflow-hidden">
                <button type="button" onClick={() => olcekAr(1 / 1.12)} aria-label={t('ar.bigger')} className="w-10 h-10 text-white text-xl leading-none hover:bg-white/15">
                  +
                </button>
                <div className="h-px bg-white/25" />
                <button type="button" onClick={() => olcekAr(1.12)} aria-label={t('ar.smaller')} className="w-10 h-10 text-white text-xl leading-none hover:bg-white/15">
                  −
                </button>
              </div>
            )}

            {asama === 'yerlesti' && tusTakimi && (
              /* Adım büyüklüğü AR ekranına ait: burada metre, kamerada piksel. */
              <TusTakimi t={t} onKaydir={kaydirAr} onCevir={cevirAr} className="bottom-6" />
            )}
          </div>

          {/*
            TEK DOKUNUŞLA AR — Amazon'daki "Odanızda görüntüleyin" düğmesinin
            karşılığı. model-viewer'ın kendi küçük AR rozeti köşede duruyor ve
            telefonda çoğu kullanıcı onu fark etmiyordu; buradaki büyük düğme
            doğrudan `activateAR()` çağırıyor, yani Android'de Scene Viewer,
            iPhone'da Quick Look tek dokunuşta açılıyor.

            AR desteklenmeyen cihazda (masaüstü tarayıcı, USDZ üretilememiş
            iPhone) düğme yerine sebebini söyleyen bir satır gösteriliyor —
            eskiden düğmeye basılıyor ve hiçbir şey olmuyordu.
          */}
          <div className="px-4 pb-4 pt-1 shrink-0">
            {arDestekli ? (
              <button
                type="button"
                onClick={() => mvRef.current?.activateAR?.()}
                className="w-full rounded-full py-3 text-[15px] font-semibold bg-brand text-white hover:bg-brand-dark transition-colors"
              >
                {t('scene3d.arPlace')}
              </button>
            ) : (
              <p className="text-center text-[12px] text-white/55 m-0">{t('scene3d.arUnsupported')}</p>
            )}
            {/*
              FOTOĞRAF — AR'a girildiğinde ekranı işletim sistemi devralıyor
              (Quick Look / Scene Viewer). Oradaki beyaz deklanşör Apple'ın
              kendi düğmesi; ne davranışına ne de görünümüne sayfadan
              müdahale edebiliyoruz ve her cihazda çalışmıyor. Bizim kamera
              ekranımızda deklanşör çalışıyor, üstelik kare hem cihaza iniyor
              hem PDF raporuna giriyor — kısayol oraya götürüyor.
            */}
            {onOpenCamera && (
              <button
                type="button"
                onClick={onOpenCamera}
                className="mt-2 w-full rounded-full py-2.5 text-[13.5px] font-semibold border border-white/30 text-white/85 hover:border-white/70 transition-colors inline-flex items-center justify-center gap-2"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 8.5A1.5 1.5 0 014.5 7h2l1.2-2h8.6L17.5 7h2A1.5 1.5 0 0121 8.5v9A1.5 1.5 0 0119.5 19h-15A1.5 1.5 0 013 17.5v-9z" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
                {t('scene3d.takePhoto')}
              </button>
            )}
            <p className="mt-2 text-center text-[11px] text-white/45 m-0">{t('scene3d.arHint')}</p>
          </div>
        </div>
      )}
    </div>
  )
}
