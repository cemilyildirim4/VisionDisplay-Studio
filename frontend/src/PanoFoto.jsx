/**
 * FOTOĞRAFLI MEKÂN — sabit fotoğraf, değişken LED ekran.
 *
 * Fotoğraf hiç ölçeklenmez. Panelin merkezi tuvalin merkezine gelecek şekilde
 * yerleştirilir ve tuvali kaplar; kabin eklendikçe mekân olduğu yerde durur.
 * Değişen tek şey ortadaki gerçek ekrandır — onu WallPreview tuvalin merkezine
 * çiziyor, yani tam panelin üstüne.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * ÖNCEKİ YOL VE NEDEN BIRAKILDI — 9 PARÇALI ("9-slice") ÖLÇEKLEME
 *
 * Fotoğraf dokuz parçaya bölünüyor, panelin yeri boş bırakılıp kenar bantları
 * esnetiliyordu; böylece pano tasarımın ölçüsüne göre açılıp kapanıyordu.
 * Mekanizma çalışıyordu ama istenen bu değildi: tasarım değişince panonun
 * kasası, dolayısıyla fotoğrafın dış sınırı da değişiyordu. İstenen, mekânın
 * tamamen sabit kalıp yalnızca LED ekranın büyüyüp küçülmesi.
 *
 * Bunun bir bedeli var: ekran artık panonun kasasına kilitli değil. Tasarım
 * panodan büyükse ekran kasanın dışına taşar. Bu kasıtlı — panonun gerçek
 * ölçüsü sabittir (sahneler.js'teki `panelEnM`) ve müşterinin ekranı ondan
 * büyükse bunu görmesi gerekir. Ölçü hissini veren şey de bu.
 * ────────────────────────────────────────────────────────────────────────────
 */

import { fotoYerlesim } from './sahneler.js'
import KioskGovde3D from './KioskGovde3D.jsx'
import { yonDonusumu } from './hooks/useYon.js'
import DuvarDilim from './DuvarDilim.jsx'
import DuvarKose from './DuvarKose.jsx'
import MeydanPark from './MeydanPark.jsx'

/**
 * ÖLÇÜ ETİKETİNİN METNİ.
 *
 * Duvar ölçüsü artık kullanıcıdan geliyor (bkz. sahneler.js duvarPayW):
 * fotoğraftaki duvar, girilen genişlik kadar sayılıyor. O yüzden kadraj
 * genişliği, kamera mesafesi ve görünen derinlik de sabit yazı olamaz —
 * hepsi duvardan türüyor:
 *   kadraj  = duvar / duvarın kadrajdaki payı
 *   mesafe  = kadraj / 1,11  (yatay görüş açısı ~58° kabulü)
 *   derinlik= mesafe − kameranın önündeki ölü mesafe (~%26)
 */
function etiketMetni(o, sahne, duvarWm, duvarHm) {
  if (!o.tur && !o.duvarOlcusu) return o.etiket
  if (o.duvarOlcusu) {
    return duvarWm > 0 ? `${o.etiket} ${bicimM(duvarWm)} × ${bicimM(duvarHm)} cm` : o.etiket
  }
  const pay = sahne?.duvarPayW || 0
  if (!(pay > 0) || !(duvarWm > 0)) return o.etiket
  const kadraj = duvarWm / pay
  const mesafe = kadraj / 1.11
  if (o.tur === 'kadraj') return `${o.etiket} ~${bicimM(kadraj)} cm`
  if (o.tur === 'mesafe') return `${o.etiket} ~${bicimM(mesafe)} cm`
  if (o.tur === 'derinlik') return `${o.etiket} ~${bicimM(mesafe * 0.74)} cm`
  return o.etiket
}

/** 12 → "12", 4,5 → "4,5" */
function bicimM(v) {
  /* Ekrandaki ölçüler santimetre. */
  return String(Math.round((Number(v) || 0) * 100))
}

export default function PanoFoto({
  sahne,
  tuvalW,
  tuvalH,
  ekranWpx = 0,
  ekranHpx = 0,
  yakinlik = 1,
  /* Çizim ölçeği (px/m) — gövde ölçüleri buradan; ekranla aynı ölçekte kalsın. */
  cizimOlcek = 0,
  /* Mekânın gerçek ölçü etiketleri gösterilsin mi (Ölçüleri göster/gizle). */
  olcuGoster = false,
  /*
   * ekranSekli ve ayakOrani ARTIK OKUNMUYOR. Genel metal kasayı ekranın
   * dış hattına kırpmak ve taşıyıcı direği L köşesinin altına kaydırmak
   * içindiler; ikisi de kalktı. Scene.jsx hâlâ gönderiyor (Salon ve
   * Cephe ekranSekli’yi kullanıyor), burada karşılığı yok.
   */
  /* Ekrana verilen aci (bkz. hooks/useYon.js) — govde de ayni acida durur. */
  yon = null,
  /*
   * Dort kose kipinde kiosk cizilmiyor: ekran mevcut bir yuzeye (bilbord,
   * pano, vitrin) oturtuluyor; onun onune bir de totem koymak yanlis olur.
   */
  kioskGizle = false,
  duvarWmEtiket = 0,
  duvarHmEtiket = 0,
  /*
   * DUVARIN DÖNEN YÜZÜ — yalnızca L tipi ekranda, duvarı ölçülmüş sahnelerde.
   *
   * L bir KÖŞE ürünü; ikinci kanadın oturacağı bir yüzey gerekiyor. Dörtgeni
   * App.jsx hesaplıyor (iç/dış mekânla aynı formül), dokusunu DuvarKose
   * fotoğrafın kendi duvarından alıyor. Verilmezse hiç çizilmiyor: düz ve
   * kavisli ekranlarda sahne eskisi gibi.
   */
  duvarKosesi = null,
  kayma = null,
  /*
   * SEÇİLEN KİOSK MODELİ (bkz. kioskModelleri.js).
   *
   * Eski "kioskTipi" dizgesinin (duvar | dokunmatik | totem | masa |
   * disMekan) yerine geçti: o adların karşılığı olan bir ürün yoktu,
   * gövdeler de elle çizilmişti.
   */
  kioskModel = null,
  /* Şehir meydanı kamerası (bkz. meydanKamera.js). */
  meydanKamera = null,
}) {
  const yer = fotoYerlesim(sahne, tuvalW, tuvalH)
  if (!yer) return null

  const tasma = Math.max(2, Math.round(yer.panelWpx * 0.006))
  const panelYariW = (sahne.panel.x1 - sahne.panel.x0) / 2
  const panelYariH = (sahne.panel.y1 - sahne.panel.y0) / 2

  /*
   * KIOSK GOVDESI.
   *
   * Ekranin kendisini WallPreview ciziyor; burada onun ARKASINA ve ALTINA
   * duran parcalar var: kasa, tasiyici direk, kaide ve zemin golgesi.
   * Ekran tuvalin merkezine cizildigi icin hepsi merkeze gore konumlanir.
   *
   * Kasa kalinligi piksel ve SINIRLI: ekranla birlikte orantili buyuseydi
   * 6 m lik bir ekranda yarim metrelik bir cerceve olurdu. Direk ve kaide
   * ise gercek metre - mekanin kendi olceginden (yer.pxPerM) turuyor.
   */
  const kiosk = sahne.kiosk && !kioskGizle && ekranWpx > 0 && ekranHpx > 0
  // Ekran arka planla birlikte olceklendigi icin kiosk govdesi de ayni oranda
  const pxPerM = cizimOlcek > 0 ? cizimOlcek : (yer.pxPerM || 1) * yakinlik
  /*
   * Duvarı esneterek çizme koşulu: sahne bunu destekliyor ve elde geçerli bir
   * duvar ölçüsü var. Yoksa fotoğraf eskisi gibi tek parça çiziliyor.
   */
  const meydan = !!sahne.meydanPark && !!meydanKamera
  const dilimliDuvar =
    !meydan &&
    !!sahne.duvarKutu && duvarWmEtiket > 0 && duvarHmEtiket > 0 && pxPerM > 0
  /*
   * GENEL AYAK ÖLÇÜLERİ (direk, kaide, kasa) ARTIK YOK.
   *
   * Gövdenin her parçası seçilen modelin kendi tablosundan geliyor
   * (bkz. kioskModelleri.js); ekranın boyuna oranlı genel bir direk
   * ile kaide, modelin gerçek kaidesinin üstüne ikinci bir ayak
   * çiziyordu.
   */
  const ekranAlt = tuvalH / 2 + ekranHpx / 2

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/*
        Arka planı olmayan mekân (sahneler.js'te `dosya: null`): fotoğraf
        çizilmez, yerine sade bir zemin gelir. Böylece görünen tek dikdörtgen
        müşterinin ekranı olur.
      */}
      {!sahne.dosya && (
        <div className="absolute inset-0 bg-gradient-to-b from-[#e9edf2] to-[#cfd6df] dark:from-[#252b34] dark:to-[#171b21]" />
      )}
      {sahne.dosya && (
        <>
          {/*
            KENAR TAMAMLAMA.

            Uzaklaşınca fotoğraf küçülüyor ve kenarlarda boş şerit kalıyor —
            elimizde o karenin gösterdiğinden fazlası yok. Boşluğu, fotoğrafın
            KENDİSİNİN tuvali kaplayacak kadar büyütülmüş ve bulanıklaştırılmış
            bir kopyasıyla dolduruyoruz: renkler ve ışık sürüyor, kadraj bir
            yerde bitmiş gibi durmuyor.

            Bu bir üretim (outpainting) değil, mevcut pikselleri uzatma. Gerçek
            yapay zekâ tamamlaması için görüntünün bir sunucuya gönderilmesi
            gerekir; burada fotoğraf cihazdan çıkmıyor.
          */}
          {/*
            KENAR TAMAMLAMA KALDIRILDI.
*
            Önce bulanık kopya, sonra aynalı uzatma denendi; ikisi de
            fotoğrafın bittiği yeri gizlemek yerine yapay bir çerçeve gibi
            durdu. Artık boşlukta sahnenin kendi düz zemini görünüyor —
            kadrajın nerede bittiği dürüstçe belli oluyor.
          */}
          {/*
            DUVARI ESNEYEN SAHNE.

            Sahnede duvarKutu tanımlıysa (AVM koridoru, şehir meydanı)
            fotoğraf dokuz dilim çiziliyor: duvar, kullanıcının girdiği
            ölçüye göre büyüyüp küçülüyor, çevresi yerinde kalıyor. Aksi
            hâlde eski davranış — fotoğraf tek parça ve yakınlıkla ölçekli.
          */}
          {meydan ? (
            <MeydanPark
              sahne={sahne}
              kam={meydanKamera}
              tuvalW={tuvalW}
              tuvalH={tuvalH}
              duvarWm={duvarWmEtiket}
              duvarHm={duvarHmEtiket}
              ekranWpx={ekranWpx}
              ekranHpx={ekranHpx}
              kayma={kayma}
              duvarKosesi={duvarKosesi}
              olcuGoster={olcuGoster}
            />
          ) : dilimliDuvar ? (
            <DuvarDilim
              sahne={sahne}
              kutu={sahne.duvarKutu}
              tuvalW={tuvalW}
              tuvalH={tuvalH}
              duvarWpx={duvarWmEtiket * pxPerM}
              duvarHpx={duvarHmEtiket * pxPerM}
              disOlcek={yer.s}
            />
          ) : (
          <img
            src={sahne.dosya}
            alt=""
            style={{
              position: 'absolute',
              left: yer.sol,
              top: yer.ust,
              width: yer.genislik,
              height: yer.yukseklik,
              maxWidth: 'none',
              /*
               * Yakinlik yalnizca FOTOGRAFA uygulaniyor. Sahne kapsayicisina
               * uygulansaydi olcu etiketleri ve denetimler de olceklenirdi.
               * Olcegin merkezi panelin merkezi: yaklasirken ekranin durdugu
               * nokta kadrajda yerinde kaliyor, mekan onun etrafinda aciliyor.
               */
              transform: `scale(${yakinlik})`,
              transformOrigin: `${(sahne.panel.x0 + panelYariW) * yer.s}px ${
                (sahne.panel.y0 + panelYariH) * yer.s
              }px`,
              transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'transform',
            }}
          />
          )}
          {/*
            DUVARIN KÖŞEDEN DÖNEN YÜZÜ — yalnızca L tipi ekranda.

            Dilimlerden SONRA çiziliyor: dilimler fotoğrafın tamamını yeniden
            boyadığı için önce çizilse üstünü kapatırlardı.
          */}
          {dilimliDuvar && duvarKosesi && (
            <DuvarKose
              sahne={sahne}
              kutu={sahne.duvarKutu}
              yuz={duvarKosesi}
              tuvalH={tuvalH}
              duvarHpx={duvarHmEtiket * pxPerM}
            />
          )}
          {/*
            MEKÂNIN GERÇEK ÖLÇÜLERİ.

            Sahne kayıtlarındaki `olculer` (bkz. sahneler.js) fotoğrafın
            üstüne küçük etiketler olarak yazılıyor. Konumlar kaynak görselin
            0–1 aralığında olduğu için fotoğrafla birlikte kayıyor ve
            ölçekleniyor; yakınlık uygulanınca etiketler de yerinde kalıyor.

            Ölçüler YAKLAŞIKTIR: fotoğraftaki bilinen referanslardan (panel
            genişliği, tavan yüksekliği, kapı boyu) ve görüş açısı kabulünden
            türetildi. Sahne ayarlarının dayanağı bunlar.
          */}
          {olcuGoster &&
            Array.isArray(sahne.olculer) &&
            sahne.olculer.map((o) => (
              <span
                key={o.etiket}
                style={{
                  position: 'absolute',
                  /*
                    Fotoğraf yakınlaştığında (cover) etiket kadrajın dışına
                    düşüp yarım görünüyordu; konum yakınlığa göre hesaplanıp
                    tuvalin içine sıkıştırılıyor.
                  */
                  left: Math.max(
                    54,
                    Math.min(
                      tuvalW - 54,
                      tuvalW / 2 + (yer.sol + o.x * yer.genislik - tuvalW / 2) * yakinlik,
                    ),
                  ),
                  top: Math.max(
                    14,
                    Math.min(
                      tuvalH - 14,
                      tuvalH / 2 + (yer.ust + o.y * yer.yukseklik - tuvalH / 2) * yakinlik,
                    ),
                  ),
                  transform: 'translate(-50%, -50%)',
                  transformOrigin: 'center',
                  /*
                    Etiketler bilgi notu, süs değil: küçük, tek satır ve yarı
                    saydam. Kutu yerine hap biçimi ve hafif bulanık zemin,
                    fotoğrafın üstünde daha az yer kaplıyor.
                  */
                  fontSize: 8.5,
                  fontWeight: 500,
                  lineHeight: 1,
                  padding: '3px 7px',
                  borderRadius: 999,
                  whiteSpace: 'nowrap',
                  background: 'rgba(17,20,26,0.42)',
                  backdropFilter: 'blur(3px)',
                  WebkitBackdropFilter: 'blur(3px)',
                  color: 'rgba(255,255,255,0.86)',
                  letterSpacing: '0.03em',
                }}
              >
                {/*
                  Duvar etiketi sahnenin sabit ölçüsünü değil, KULLANICININ
                  girdiği duvar ölçüsünü yazıyor: fotoğraftaki duvar artık
                  o ölçüyü temsil ediyor (bkz. sahneler.js duvarPayW).
                */}
                {etiketMetni(o, sahne, duvarWmEtiket, duvarHmEtiket)}
              </span>
            ))}

          {/*
        FOTOĞRAFTAKİ LED YÜZEYİNİ KAPATAN MASKE — yalnızca `maskeli` sahnelerde.
        Panonun kendi ekranı olan fotoğraflarda gerekli; düz duvar gibi temiz
        yüzeylerde konsaydı duvarın ortasına koyu bir dikdörtgen basardı.
        Ekran panelin tam yerine oturuyor ama oranı farklıysa (kare tasarım,
        enine panel) kenarlarda fotoğrafın kendi LED yüzeyi görünüyor ve iki
        ekran varmış gibi duruyordu. Maske orayı düz bir kasa yüzeyine
        çeviriyor: geriye tek bir ekran kalıyor, o da bizimki.

        Birkaç piksel TAŞIRILIYOR (`tasma`): panel koordinatları piksel piksel
        ölçülse de yuvarlama ve fotoğrafın kendi kenar yumuşaması yüzünden alt
        kenarda eski reklamdan ince bir şerit sızıyordu.
      */}
          {sahne.maskeli && (
          <div
            style={{
              position: 'absolute',
              left: tuvalW / 2 - yer.panelWpx / 2 - tasma,
              top: tuvalH / 2 - yer.panelHpx / 2 - tasma,
              width: yer.panelWpx + tasma * 2,
              height: yer.panelHpx + tasma * 2,
              background: 'linear-gradient(180deg,#191d24 0%,#12151a 100%)',
            }}
          />
          )}
        </>
      )}

      {/* --- kiosk: kasa (ekranin arkasinda, kenarlardan tasar) ------- */}
      {/*
        Kiosk govdesi ekranla AYNI kaymayi aliyor: ekran WallPreview
        tarafindan cizildigi icin ikisi ayri katmanda, ama tek parca
        gorunmeleri gerekiyor.
      */}
      {kiosk && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            /*
             * Once tasima, sonra aci: aci ekranin KENDI merkezi etrafinda
             * donmeli. Tuvalin merkezi zaten ekranin merkezi oldugu icin
             * donusum noktasi ortada birakiliyor.
             */
            transform: [
              kayma ? `translate(${kayma.x}px, ${kayma.y}px)` : null,
              yonDonusumu(yon, ekranWpx),
            ]
              .filter(Boolean)
              .join(' ') || undefined,
            transformStyle: 'preserve-3d',
          }}
        >
          {/*
            ESKİ METAL KASA KALDIRILDI.

            Ekranın arkasına her modelde aynı gri metal çerçeve ve onun
            altına kocaman bir düşen gölge çiziliyordu. Gövdeyi artık
            modelin kendi tablosu çiziyor (aşağıda): çerçevenin rengi de
            kalınlığı da ürünün kendisinden geliyor, o yüzden üstüne bir
            de genel bir kasa koymak hem yanlış renk hem fazladan gölge
            demekti.
          */}
          {/*
            KİOSK GÖVDESİ — SEÇİLEN MODEL.

            Burada elle çizilmiş beş tip vardı (dokunmatik, totem, masa,
            dış mekân, duvar) ve hiçbiri gerçek bir ürüne benzemiyordu:
            müşteriye giden teklifte olmayan bir ürünün resmi çıkıyordu.
            Gövde artık kioskModelleri.js tablosundan geliyor; şekil ve
            oran, fotoğrafı gönderilen üç üründen.

            ÖLÇEK GÖVDEDEN. Her modelin kendi santim ölçüsü var; ekranın
            ölçüsü ondan türüyor (bkz. kioskEkranOlcusu), yani gövde ile
            ekran hiçbir zaman birbirinden ayrışmıyor.

            GÖVDE ÜÇ BOYUTLU (bkz. KioskGovde3D). Düz çizim bir levha
            gibiydi: ekrana yön verilip kiosk döndürüldüğünde arkasında
            hiçbir şey olmadığı görülüyordu. Artık her parça derinliği
            boyunca geriye uzuyor, yani kiosk gerçek bir kutu.

            preserve-3d BURADA DA GEREKLİ: bu kutu kendi 3B dönüşümünü
            yapmıyor ama çocuklarınınkini düzleştirmemeli. Üstteki sarmal
            zaten ekranla aynı açıyı veriyor (yonDonusumu), yani kiosk
            ekranla birlikte dönüyor — ikisi tek parça.
          */}
          {kioskModel && (
            <div
              style={{
                position: 'absolute',
                left: tuvalW / 2 - ekranWpx / 2,
                top: ekranAlt - ekranHpx,
                width: ekranWpx,
                height: ekranHpx,
                transformStyle: 'preserve-3d',
              }}
            >
              <KioskGovde3D model={kioskModel} ekranW={ekranWpx} ekranH={ekranHpx} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
