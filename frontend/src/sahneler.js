import { varlik } from './varlik.js'
/**
 * FOTOĞRAFLI MEKÂNLAR
 *
 * Her kayıt bir fotoğraf, o fotoğraftaki EKRAN ALANININ koordinatları ve o
 * alanın GERÇEKTE kaç metre olduğudur.
 *
 * Fotoğraf sabittir — hiç ölçeklenmez, kırpılıp tuvali kaplar. Değişen tek şey
 * ortadaki LED ekrandır: müşterinin yapılandırdığı ekran, panelin gerçek
 * ölçüsünden türeyen sabit bir px/m ile çizilir. Yani kabin ekledikçe ekran
 * büyür, mekân olduğu yerde durur (bkz. PanoFoto.jsx).
 *
 * ─────────────────────────────────────────────────────────────────────────
 * YENİ MEKÂN EKLEMEK
 *
 * 1. Fotoğrafı public/ içine koy.
 * 2. Ekran alanının piksel koordinatlarını ölç (sol/üst/sağ/alt).
 * 3. O alanın gerçekte kaç metre geniş olduğunu yaz (`panelEnM`).
 * 4. Buraya bir satır ekle. Başka hiçbir yerde değişiklik gerekmez.
 *
 * FOTOĞRAFIN TAŞIMASI GEREKEN ŞARTLAR — bunlar olmazsa sonuç bozulur:
 *
 *   • TAM KARŞIDAN çekilmiş/üretilmiş olmalı. Ekran alanı eksene hizalı,
 *     düzgün bir DİKDÖRTGEN olmalı; açılı bir yüzeye düz bir ekran oturmaz.
 *
 *   • Ekran alanının içi BOŞ olmalı (düz koyu gri en iyisi). İçinde bir
 *     görsel varsa bizim ekranımızın çevresinden sızar. Gelen görselde içerik
 *     varsa silinip yerine sönük LED yüzeyi konur.
 *
 *   • Ekran alanı fotoğrafın ORTASINA yakın olmalı. Tuval, panelin merkezi
 *     ortaya gelecek şekilde hizalanır; panel çok kenardaysa fotoğrafın
 *     karşı tarafı boşta kalmasın diye fazla büyütmek gerekir.
 *
 *   • En az 1200 px genişlik. Tuvalde 1400 px'e kadar çıkıyor.
 * ─────────────────────────────────────────────────────────────────────────
 */

export const SAHNELER = [
  {
    /*
     * AVM KORIDORU.
     *
     * Panel, fotografta var olan bir yuzey degil - ekranin oturacagi yeri
     * biz sectik: koridor zemininin ortasi. Alt kenari zemin cizgisine
     * (fotograf yuksekliginin 0,62 orani) oturuyor.
     *
     * Metre karsiligi: bu derinlikte iki vitrin arasi koridor ~7 m ve
     * fotograf genisliginin ~%55ini kapliyor, yani tam genislik ~12,75 m,
     * 1 m ~ 88 piksel. Panel 3,00 x 1,80 m secildi.
     */
    id: 'avm',
    kiosk: true, // kasa + direk + kaide cizilsin
    zoomlu: true, // sahne yakinlasip uzaklasabiliyor (bkz. App.jsx sahneYakinlik)
    ad: 'avm.title',
    dosya: varlik('zoom-destekli-ic-mekan-led-ana-arka-plan.png'),
    kaynak: { w: 1672, h: 941 },
    /*
     * Panel, fotografta var olan bir yuzey degil: ekranin oturacagi yeri
     * biz sectik. Alt kenari zemin cizgisine (0,78) oturuyor, merkezi
     * kadrajin ortasinda.
     *
     * Metre karsiligi: arka duvar ~960 piksel ve yaklasik 12 m; duvar
     * hizasinda 1 m ~ 80 piksel. Panelin durdugu yer daha yakin oldugu
     * icin oradaki olcek ~110 piksel/m. Panel 4,00 x 2,40 m secildi.
     */
    panel: { x0: 616, y0: 338, x1: 1056, y1: 602 },
    /*
     * ZEMIN CIZGISI (kaynak piksel) — kiosk kaidesi hep buraya oturur.
     *
     * Panelin merkezinden 1,6 m asagida secildi (110 px/m ile 176 piksel).
     * Sebep: ekran her zaman tuvalin merkezine ciziliyor, yani ekranin
     * ORTASI sabit. Zemin buradan 1,6 m asagidayken 2 m lik bir ekranin
     * altinda ~0,6 m luk makul bir direk kaliyor; kucuk bir totemde direk
     * uzuyor, 4 m lik bir ekranda ise sifira inip kaide ekranin dibine
     * geliyor. Fotografin kendi zemin dokusu da tam bu hizada basliyor.
     */
    zeminY: 646,
    /*
     * PANEL DÜZLEMİ = DUVAR DÜZLEMİ.
     *
     * Panel 440 piksel genişliğinde ve 4 m sayılıyordu; bu 110 piksel/m
     * demek, yani ekran duvardan belirgin biçimde ÖNDE duruyor kabul
     * ediliyordu. Sonuç: 12 m'lik bir tasarım, 12 m'lik arka duvardan
     * yarı yarıya büyük görünüyordu. Ekran duvara asılıyor; ölçek de
     * duvarın ölçeği olmalı: duvar hizasında 80 piksel/m, 440 / 80 = 5,5 m.
     */
    panelEnM: 5.5,
    /*
     * DUVARIN KADRAJDAKİ PAYI (0–1).
     *
     * Ölçek artık buradan geliyor: fotoğraftaki arka duvar, KULLANICININ
     * girdiği duvar genişliği kadar sayılıyor. Böylece "Duvar 12 m" yerine
     * "Duvar 6 m" yazınca fotoğraftaki duvar da 6 metrelik bir duvar gibi
     * davranıyor ve tasarım ona göre büyüyüp küçülüyor — çizilmiş iç/dış
     * mekân sahnelerindeki davranışın aynısı.
     *
     * 960 piksel / 1672 piksel = 0,574.
     */
    /*
     * Duvar 1080 piksel geniş (1672'nin %65'i) — ölçüldü: x 300–1380 arası
     * düz kaplama, iki yanda vitrinler başlıyor.
     */
    /* Kolonsuz duvar: 925 piksel / 1672 piksel. */
    /* Kolonsuz duvar: 948 piksel / 1672 piksel. */
    duvarPayW: 0.567,
    /*
     * DUVARIN FOTOĞRAFTAKİ DİKDÖRTGENİ (kaynak piksel).
     *
     * Kullanıcı duvar ölçüsünü değiştirince fotoğrafın tamamı yakınlaşmıyor;
     * yalnızca BU dikdörtgen esniyor (dokuz dilim / 9-slice). Sağdaki ve
     * soldaki mağaza vitrinleri, tavan ve zemin olduğu gibi kalıyor — tıpkı
     * çizilmiş iç mekânda duvarın büyüyüp küçülmesi gibi.
     *
     * Duvar 960 piksel geniş (kadrajın %57'si), 360 piksel yüksek (4,5 m).
     */
    /*
     * Duvarın gerçek dikdörtgeni ÖLÇÜLDÜ: üstte tavan kaplamasının bittiği
     * hiza 178, altta duvarın zemine indiği süpürgelik gölgesi 520. Önceki
     * değerler (286–646) duvarın dışına taşıyordu; ekran duvarın ortasına
     * değil, zemine sarkmış gibi duruyordu.
     */
    /*
     * KOLONLAR HARİÇ. x 300–1380 iken tasarım sağdaki ve soldaki kolonların
     * üzerine taşıyordu; düz kaplama ölçüldü: 365–1290 arası. Kolonların
     * ışık şeritleri de dışarıda kaldı.
     */
    /*
     * Kolonların İÇ kenarları ölçüldü: soldaki ışık şeridi 364 piksele kadar,
     * duvar 372'de başlıyor; sağdaki şerit 1324, duvar 1320'de bitiyor.
     * Önce sağ kenarı 1290 yazmıştım; duvar 30 piksel dar kalıyor ve tasarım
     * duvarın ortasına göre sola kaymış görünüyordu.
     */
    duvarKutu: { x0: 372, y0: 178, x1: 1320, y1: 520 },
    /*
     * DUVAR AYRI BİR YÜZEY OLARAK GÖRÜNÜYOR.
     *
     * Koridorda duvar dokusu tavana, zemine ve iki yandaki kolonlara
     * karışıyor: kullanıcının girdiği duvarın NEREDE bittiği görünmüyordu.
     * Şehir meydanında duvar gökyüzüne karşı duran ayrı bir blok, iç
     * mekânda da yan duvarlarla sınırlı — burada o sınır yoktu. İnce bir
     * kenar ve dışa düşen yumuşak gölge duvarı mekândan ayırıyor; ölçü
     * duvarın kendi ölçüsü, çizim değişmiyor.
     */
    duvarYuzeyi: true,
    /*
     * KAİDE YOK — duvar BİNANIN kendi duvarı.
     *
     * Fotoğrafta duvarın dibinde zaten metal bir süpürgelik var; üstüne
     * ikinci bir kaide çizilince duvarın dibi çift şerit oluyordu. Kalın
     * dış gölge de duvarı koridorun önüne asılmış bir pano gibi
     * gösteriyordu. Şehir meydanındaki duvar ayrık bir blok, orada ikisi de
     * duruyor (bkz. DuvarDilim).
     */
    duvarKaide: false,
    /* Süpürgeliğin duvarKutu altında kalan boyu (kaynak piksel): yan duvarda da sürüyor (bkz. DuvarKose). */
    supurgelikPx: 10,
    maskeli: false, // fotografta kendi LED yuzeyi yok
    /*
     * MEKÂNIN GERÇEK ÖLÇÜLERİ (yaklaşık).
     *
     * Nereden çıktı:
     *  • Arka duvar 960 piksel; tavan yüksekliği tipik bir AVM koridorunda
     *    4,5 m ve duvar 360 piksel → duvar hizasında 1 m ≈ 80 piksel.
     *    960 / 80 ≈ 12 m genişlik.
     *  • Duvar kadrajın %57'sini kaplıyor → duvar hizasında kadraj ≈ 21 m.
     *    Yatay görüş açısı ~58° kabulüyle kamera mesafesi ≈ 21 / 1,11 ≈ 19 m.
     *  • Kamera ~1,5 m yükseklikte; kadrajın alt kenarı zemine ~5 m ötede
     *    değiyor → görünen zemin derinliği ≈ 19 − 5 ≈ 14 m.
     *
     * Konumlar kaynak görselin 0–1 aralığında; etiketler fotoğrafla
     * birlikte ölçekleniyor.
     */
    olculer: [
      { etiket: 'Duvar', duvarOlcusu: true, x: 0.19, y: 0.28 },
      { etiket: 'Genişlik', tur: 'kadraj', x: 0.82, y: 0.55 },
      /* "Kamera mesafesi": fotoğrafın çekildiği uzaklık. Paneldeki
         "İzleme Mesafesi" ile karıştırılmasın diye adı açıkça yazılıyor. */
      { etiket: 'Kamera Mesafesi', tur: 'mesafe', x: 0.18, y: 0.82 },
      { etiket: 'Derinlik', tur: 'derinlik', x: 0.82, y: 0.92 },
    ],
  },
  {
    /*
     * SEHIR MEYDANI (gece dis mekan).
     *
     * Zemin cizgisi kaldirim taslarinin ortasi (0,735). Metre karsiligi:
     * alttaki alti seritlik yol ~20 m ve kadrajin tamamini kapliyor; yol
     * daha yakin oldugu icin kaldirim hizasinda kadraj ~22 m eder,
     * 1 m ~ 70 piksel. Panel 4,00 x 2,40 m.
     */
    id: 'meydan-gece',
    kiosk: true, // kasa + direk + kaide cizilsin
    zoomlu: true, // sahne yakinlasip uzaklasabiliyor (bkz. App.jsx sahneYakinlik)
    ad: 'dis.title',
    /*
     * PARK MEYDANI (22 Ara 2026): boş park meydanı, arkada ağaç sırası.
     * Eski görsel ve içindeki sabit gri duvar artık kullanılmıyor; duvar
     * MeydanPark.jsx'te kullanıcının ölçüsünde çiziliyor (kamera:
     * meydanKamera.js). duvarKutu ve panel yalnızca ortak dallar için duruyor.
     */
    meydanPark: true,
    dosya: varlik('meydan-park-arka-plan.jpg'),
    kaynak: { w: 1448, h: 1086 },
    /*
     * Zemin cizgisi: dosemenin ortasi (0,80). Metre karsiligi: tas duvar
     * ~900 piksel ve on iki panelden olusuyor (~18 m), yani duvar
     * hizasinda 1 m ~ 50 piksel; panelin durdugu daha yakin hizada
     * ~75 piksel/m. Panel 4,00 x 2,40 m.
     */
    panel: { x0: 574, y0: 520, x1: 874, y1: 700 },
    /*
     * Zemin cizgisi: DOSEMENIN basladigi hiza, cali seridinin ALTI.
     *
     * Once 590 idi ve cali seridinin ustune denk geliyordu; kucuk bir kiosk
     * calilarin uzerinde duruyormus gibi gorunuyordu. Kaldirim taslarinin
     * basladigi yer 640 - kiosk artik dosemeye basiyor.
     */
    zeminY: 700,
    /*
     * PANEL DÜZLEMİ = TAŞ DUVAR DÜZLEMİ (bkz. AVM koridorundaki aynı not).
     * Panel 300 piksel; duvar hizasında 1 m ≈ 50 piksel → 300 / 50 = 6 m.
     * Önceki 4 m değeri ekranı duvarın 1,5 kat önüne koyuyordu ve 18 m'lik
     * tasarım 18 m'lik duvarı aşıyordu.
     */
    panelEnM: 6,
    /* Taş duvar 905 piksel / 1672 piksel (bkz. AVM koridorundaki not). */
    /* Duvar 922 piksel / 1672 piksel. */
    duvarPayW: 0.551,
    /*
     * Taş duvar: 905 piksel geniş, üst kenarı 410 (duvarın üstündeki koyu
     * ızgara bandı görselden kaldırıldı; artık duvarın hemen üstü gökyüzü).
     */
    /*
     * Taş duvar: üst kenarı ızgara bandının altında (410), alt kenarı çalı
     * şeridinin üstünde (586) — görsel orijinal hâline döndürüldü, ızgara ve
     * çalılar yerinde.
     */
    /*
     * Görsel Rabia tarafından yenilendi (düz duvar, çalılar yok). Kenarlar
     * yeniden ölçüldü: duvar x 384–1306, y 410–590; altında doğrudan döşeme.
     */
    duvarKutu: { x0: 424, y0: 500, x1: 1024, y1: 760 },
    /*
     * DUVAR MEYDANDA DURAN BİR YÜZEY.
     *
     * Burada duvar sınırı çizilmiyordu: doku dokuz dilim esnediği için
     * nerede bittiği belli olmuyor, duvar meydanın ortasında havada duran
     * açık bir blok gibi görünüyordu. AVM koridorundaki aynı işaret
     * (ince kenar + dışa düşen gölge) buraya da konuyor; üstüne kaide ve
     * zemine düşen temas gölgesi ekleniyor (bkz. DuvarDilim).
     */
    duvarYuzeyi: true,
    maskeli: false,
    /*
     * MEKÂNIN GERÇEK ÖLÇÜLERİ (yaklaşık).
     *
     * Nereden çıktı:
     *  • Taş duvar 12 panelden oluşuyor, panel genişliği ~1,5 m → ≈ 18 m.
     *    905 piksel / 18 m → duvar hizasında 1 m ≈ 50 piksel.
     *  • Duvar yüksekliği 200 piksel → ≈ 4 m (giriş kapısı ~2,2 m ile tutarlı).
     *  • Duvar kadrajın %54'ünü kaplıyor → duvar hizasında kadraj ≈ 33 m,
     *    kamera mesafesi ≈ 33 / 1,11 ≈ 30 m.
     *  • Kamera ~1,6 m yükseklikte → görünen döşeme derinliği ≈ 25 m.
     */
    /* Duvar etiketi MeydanPark çiziyor. */
    olculer: [],
  },
  {
    /*
     * ŞEHİR MEYDANI — FOTOĞRAFLI BİNA CEPHESİ (bkz. featureFlags MEYDAN_FOTO).
     *
     * Rabia'nın fotoğrafı (2688 × 1512), 1920 × 1080'e indirildi. Ortadaki
     * LED ekran kaldırıldı; yerine beton ve taş kaplamanın gerçek dokusu
     * tamamlandı. Başka hiçbir şeye dokunulmadı.
     *
     * Duvar (beton/taş blok) ölçüldü: kaynak x 585–2098, y 287–1092 →
     * 1920 ölçeğinde x 418–1499, y 205–780. Alt kenar meydan zemini.
     * Beton paneller ~124 kaynak piksel; 1,2 m kabulüyle duvar ~14,6 m
     * genişlik, ~7,8 m yükseklik. Ölçeği yine kullanıcının girdiği duvar
     * belirliyor (duvarPayW, dokuz dilim).
     */
    id: 'meydan-foto',
    nis: 'meydan-nis',
    kiosk: true,
    zoomlu: true,
    ad: 'dis.title',
    /* Derzleri hafifletilmiş hâli (Rabia, 29 Ara: "çizgileri temizle, yapay durmasın"). */
    dosya: varlik('dis-mekan-cephe-2.jpg'),
    kaynak: { w: 1920, h: 1080 },
    panel: { x0: 603, y0: 314, x1: 1314, y1: 684 },
    zeminY: 780,
    panelEnM: 9.6,
    duvarPayW: 0.563,
    duvarKutu: { x0: 418, y0: 205, x1: 1499, y1: 780 },
    /* Duvar fotoğrafta zaten ayrı bir blok: ek kenar, gölge, kaide yok. */
    duvarYuzeyi: false,
    duvarKaide: false,
    supurgelikPx: 0,
    maskeli: false,
    olculer: [],
  },
  {
    /*
     * AVM — MAĞAZALI KORİDOR FOTOĞRAFI (bkz. featureFlags AVM_FOTO_YENI).
     *
     * Rabia'nın fotoğrafı (2688 × 1512), 1920 × 1080'e indirildi. Ortadaki
     * LED ekran çıkarıldı; yerine fotoğrafın kendi taş plakaları (8 sütun,
     * gölgesiz sıralardan) döşendi, plaka içi ışık farkı düzleştirildi.
     *
     * Duvar = iki koyu bronz kolon arasındaki taş kaplama: kaynak x 848–1837,
     * y 302–1088 → 1920 ölçeğinde x 606–1312, y 216–777. Plaka ~124 × 67
     * kaynak piksel; 120 × 65 cm kabulüyle duvar ~9,6 m × 7,6 m. Ölçeği yine
     * kullanıcının girdiği duvar belirliyor (duvarPayW, dokuz dilim).
     */
    id: 'avm-foto',
    /* Yan duvar gerektiğinde açılan niş (bkz. NIS_MEKAN). */
    nis: 'avm-nis',
    kiosk: true,
    zoomlu: true,
    ad: 'avm.title',
    dosya: varlik('avm-magaza.jpg'),
    kaynak: { w: 1920, h: 1080 },
    panel: { x0: 606, y0: 352, x1: 1312, y1: 640 },
    zeminY: 777,
    panelEnM: 9.6,
    duvarPayW: 0.368,
    duvarKutu: { x0: 606, y0: 216, x1: 1312, y1: 777 },
    /* Duvar fotoğrafta kolonlarla zaten ayrılıyor: ek kenar, gölge, kaide yok. */
    duvarYuzeyi: false,
    duvarKaide: false,
    supurgelikPx: 0,
    maskeli: false,
    olculer: [],
  },
  /*
   * NİŞLER — yan duvarlı hâller (bkz. featureFlags NIS_MEKAN).
   *
   * Rabia'nın fotoğrafları (2688 × 1512), 1920 × 1080'e indirildi; arka
   * duvardaki ekran çıkarıldı. duvarKutu = nişin arka duvarı; yanDuvar =
   * yan duvarların dört köşesi (kaynak piksel), sıra: arka üst, ön üst,
   * ön alt, arka alt. derinlikOran = niş derinliği / arka duvar genişliği,
   * fotoğrafın perspektifinden (ön açıklık / arka duvar oranı, ~60° görüş).
   */
  {
    id: 'avm-nis',
    kiosk: true,
    zoomlu: true,
    ad: 'avm.title',
    dosya: varlik('avm-nis.jpg'),
    kaynak: { w: 1920, h: 1080 },
    panel: { x0: 643, y0: 380, x1: 1275, y1: 670 },
    zeminY: 749,
    panelEnM: 9.6,
    duvarPayW: 0.329,
    duvarKutu: { x0: 643, y0: 301, x1: 1275, y1: 749 },
    yanDuvar: {
      sol: [{ x: 643, y: 301 }, { x: 569, y: 220 }, { x: 569, y: 771 }, { x: 643, y: 749 }],
      sag: [{ x: 1275, y: 301 }, { x: 1350, y: 220 }, { x: 1350, y: 771 }, { x: 1275, y: 749 }],
    },
    derinlikOran: 0.5,
    duvarYuzeyi: false,
    duvarKaide: false,
    supurgelikPx: 0,
    maskeli: false,
    olculer: [],
  },
  {
    id: 'meydan-nis',
    kiosk: true,
    zoomlu: true,
    ad: 'dis.title',
    dosya: varlik('meydan-nis.jpg'),
    kaynak: { w: 1920, h: 1080 },
    panel: { x0: 579, y0: 400, x1: 1336, y1: 700 },
    zeminY: 770,
    panelEnM: 9.6,
    duvarPayW: 0.394,
    duvarKutu: { x0: 579, y0: 332, x1: 1336, y1: 770 },
    yanDuvar: {
      sol: [{ x: 579, y: 332 }, { x: 514, y: 264 }, { x: 514, y: 779 }, { x: 579, y: 770 }],
      sag: [{ x: 1336, y: 332 }, { x: 1399, y: 264 }, { x: 1399, y: 779 }, { x: 1336, y: 770 }],
    },
    derinlikOran: 0.32,
    duvarYuzeyi: false,
    duvarKaide: false,
    supurgelikPx: 0,
    maskeli: false,
    olculer: [],
  },
  {
    id: 'foto',
    ad: 'scene.foto', // i18n anahtarı
    dosya: varlik('pano-foto.jpg'),
    kaynak: { w: 1881, h: 1463 },
    /*
     * Ölçülen LED yüzeyi. Kaynak 1254x1254'tü, panel 321,297-930,642 olarak
     * ÖLÇÜLDÜ (tahmin değil: parlak/doygunluğu düşük piksellerin sınırı
     * taranarak). 1,5 kat büyütülüp hafif netleştirildi, alttan kırpıldı ve
     * panelin içindeki beyaz sönük LED yüzeyiyle değiştirildi.
     */
    panel: { x0: 482, y0: 446, x1: 1395, y1: 963 },
    /*
     * Panelin GERÇEK genişliği. Ölçeğin tamamı buna dayanıyor: ekranın tuvalde
     * kaç piksel çizileceği buradan çıkıyor. Fotoğraftaki pano, yanındaki
     * arabalara ve bina katlarına göre yaklaşık 7 m.
     *
     * Tasarım bundan büyükse ekran panonun dışına taşar. Bu bir hata değil,
     * bilgi: müşterinin yapılandırdığı ekran gerçekten de bu panodan büyüktür.
     */
    panelEnM: 7,
    maskeli: true, // fotoğrafın kendi LED yüzeyi var, kapatılması gerekiyor
  },
  {
    /*
     * MEYDAN — arka plan fotoğrafı YOK, kasıtlı.
     *
     * Fotoğraflı mekânlarda fotoğrafın kendi LED panosu da görünüyor ve bizim
     * ekranımızla iç içe iki dikdörtgen oluşuyordu. Burada fotoğraf hiç
     * çizilmiyor: geriye sade bir zemin ve tek bir ekran kalıyor — o da
     * müşterinin yapılandırdığı ekran.
     *
     * `dosya` yok; PanoFoto bunu görünce fotoğrafı atlıyor. `panel` yine de
     * gerekli: ekranın tuvalde ne kadar yer kaplayacağını o belirliyor.
     */
    id: 'meydan',
    ad: 'scene.meydan',
    dosya: varlik('duvar.jpg'),
    kaynak: { w: 1672, h: 941 },
    /*
     * Panel, arka duvarın ortasında seçilmiş bir alan; fotoğrafta öyle bir
     * bölge yok, ekranın oturacağı yeri biz belirledik. Duvar x 190..1480,
     * y 40..785 arasında; kutu onun ortasına, üstte ve altta nefes payı
     * kalacak şekilde yerleştirildi.
     */
    panel: { x0: 485, y0: 213, x1: 1185, y1: 607 },
    panelEnM: 4, // duvarın ekran alanı, oda oranlarına göre yaklaşık 4 m
    /*
     * Maske YOK. Maske, fotoğrafın kendi LED yüzeyini kapatmak içindi; bu
     * duvarda öyle bir şey olmadığı için maske konsaydı bembeyaz duvarın
     * ortasına koyu bir dikdörtgen basılırdı.
     */
    maskeli: false,
  },
]

/*
 * PANELIN DIKEY YERI NEDEN FOTOGRAFIN ORTASINDA?
 *
 * Fotograf, panelin merkezi tuvalin merkezine gelecek sekilde konuyor ve
 * tuvali kaplamak zorunda. Panel fotografin altina yakin oldugunda altta
 * kalan pay kucuk kaliyor; o payin tuvalin alt yarisini kapatabilmesi icin
 * fotografin cok buyutulmesi gerekiyor ve mekan taninmaz halde yakinlasiyor.
 * Panel dikeyde ortaya alininca iki pay esitleniyor, gereken buyutme en aza
 * iniyor ve fotografin tamami is goruyor.
 *
 * Ekranin ZEMINE oturmus gorunmesini panelin yeri degil, kiosk govdesi
 * sagliyor (bkz. PanoFoto.jsx): direk ekranin altindan zemine kadar iniyor.
 */

/** Sahne yakinliginin alt siniri — App.jsx ile ayni deger olmali. */
export const EN_AZ_YAKINLIK = 0.82

export const sahneBul = (id) => SAHNELER.find((s) => s.id === id) || null

/**
 * Fotoğrafın tuvaldeki yeri ve ölçeği. TASARIMDAN BAĞIMSIZ — yalnızca tuvalin
 * ölçüsüne bakar, o yüzden kabin eklendikçe mekân kıpırdamaz.
 *
 * Fotoğraf, PANELİN MERKEZİ tuvalin merkezine gelecek şekilde yerleştirilir;
 * gerçek ekran da tuvalin merkezine çizildiği için ikisi üst üste oturur.
 * Ölçek, bu hizalamayla tuvalin dört kenarını da kapatacak en küçük değerdir.
 */
export function fotoYerlesim(sahne, tuvalW, tuvalH) {
  if (!sahne || !tuvalW || !tuvalH) return null
  const { kaynak, panel, panelEnM } = sahne
  const panelW = panel.x1 - panel.x0
  const panelH = panel.y1 - panel.y0
  /*
   * KAPLAMA HESABI — panelin merkezine gore.
   *
   * Fotograf, panelin merkezi tuvalin merkezine gelecek sekilde konuyor.
   * O halde tuvalin alt yarisini kapatan sey, panelin merkezinin ALTINDA
   * kalan fotograf payidir; ust yarisini kapatan da ustunde kalan pay.
   * Ikisi farkli oldugunda belirleyici olan KUCUK olandir - buyugune gore
   * hesaplanirsa kucuk taraf tuvale yetismez ve o kenarda bos serit kalir.
   * (Panelleri fotografin ortasina yakin olan eski mekanlarda iki pay birbirine
   * yakindi ve fark gorunmuyordu; zemine oturan panellerde alt pay cok kucuk
   * oldugu icin altta beyaz bir serit olusuyordu.)
   */
  const merkezX = panel.x0 + panelW / 2
  const merkezY = panel.y0 + panelH / 2
  const yatay = Math.min(merkezX, kaynak.w - merkezX)
  const dikey = Math.min(merkezY, kaynak.h - merkezY)
  /*
   * KAPSAMA PAYI.
   *
   * Zoomlu mekanlarda fotograf en genis acida (yakinlik 0,82) kuculuyor;
   * tam kaplayacak olcekte cizilseydi o anda kenarlardan bos zemin gorunurdu.
   * Fotograf bu yuzden bastan 1/0,82 kadar buyuk cizilir. Olcek bozulmuyor:
   * px/m de ayni oranda buyudugu icin ekranin mekana orani sabit kaliyor.
   */
  const kapsama = sahne.zoomlu ? EN_AZ_YAKINLIK : 1

  /*
   * IKI YERLESTIRME BICIMI.
   *
   * Hazir mekanlarda fotograf tuvali KAPLAR (cover): kenarlardan kirpilir,
   * bos serit kalmaz. Olculeri bize ait oldugu icin neyin kirpildigini
   * biliyoruz.
   *
   * Kullanicinin kendi fotografinda ise kirpmak yanlis: hangi kismin
   * onemli oldugunu bilmiyoruz ve ekleyen kisi fotografin TAMAMINI gormeyi
   * bekliyor. Orada fotograf tuvale SIGDIRILIR (contain), ortalanir ve
   * hicbir yakinlastirma uygulanmaz; ekran da onerilen yere konur.
   */
  const sigdir = !!sahne.tamGorunsun
  const s = sigdir
    ? Math.min(tuvalW / kaynak.w, tuvalH / kaynak.h)
    : Math.max(tuvalW / 2 / yatay, tuvalH / 2 / dikey) / kapsama
  const sol = sigdir ? (tuvalW - kaynak.w * s) / 2 : tuvalW / 2 - merkezX * s
  const ust = sigdir ? (tuvalH - kaynak.h * s) / 2 : tuvalH / 2 - merkezY * s
  return {
    s,
    sigdir,
    genislik: kaynak.w * s,
    yukseklik: kaynak.h * s,
    sol,
    ust,
    /* Panelin merkezinin TUVALDEKI yeri — ekranin gitmesi gereken nokta. */
    merkezXpx: sol + merkezX * s,
    merkezYpx: ust + merkezY * s,
    /* Zemin cizgisinin tuvaldeki yeri (varsa). */
    zeminYpx: sahne.zeminY != null ? ust + sahne.zeminY * s : null,
    // Panelin tuvaldeki ölçüsü — ekran tam buraya oturur
    panelWpx: panelW * s,
    panelHpx: panelH * s,
    // Sahnenin gerçek ölçeği (bilgi amaçlı; ölçü etiketleri buna dayanmaz)
    pxPerM: (panelW * s) / panelEnM,
  }
}

/**
 * KIOSK GOVDESININ OLCULERI — ekranin boyuna ORANTILI (metre).
 *
 * Once sabitti (0,40 m direk). Iki uctan da yanlisti: 12 cm lik bir masa
 * ekraninda direk ekranin uc kati oluyor, 6 m lik bir billboardda ise
 * gorunmez kaliyordu. Simdi ekran yuksekliginin ucte biri kadar, ama alt ve
 * ust sinirlarla: cok kucukte kaybolmasin, cok buyukte bayrak diregine
 * donmesin.
 */
export function govdeOlculeri(ekranHm) {
  const h = ekranHm > 0 ? ekranHm : 1
  return {
    direkM: Math.max(0.08, Math.min(0.6, h * 0.33)),
    kaideM: Math.max(0.03, Math.min(0.16, h * 0.07)),
  }
}

/**
 * Kiosku zemine oturtmak icin gereken DIKEY KAYMA (piksel).
 *
 * Ekran tuvalin merkezine ciziliyor; kaidenin fotografin zemin cizgisine
 * denk gelmesi icin ekran + govde bu kadar asagi kaydirilir. Kayma ekrana da
 * govdeye de ayni uygulanir, ikisi tek parca gibi hareket eder.
 */
export function zeminOturmaKaymasi(
  sahne,
  yer,
  tuvalH,
  yakinlik,
  ekranHpx,
  ayakVar = true,
  ekranWpx = 0,
  /*
   * SEÇİLEN KİOSKUN KENDİ KAİDESİ (piksel, ekranın alt kenarından).
   *
   * Verilmezse aşağıdaki genel direk+kaide hesabı kullanılıyor. O hesap
   * ekranın boyuna oranlı bir ayak uyduruyordu; model tablosu geldikten
   * sonra çizilen gövdenin kaidesi başka yerdeydi ve kiosk zemine
   * basmıyor, zemine gömülüyor ya da havada duruyordu.
   */
  govdeAltPx = null,
) {
  if (!sahne || sahne.zeminY == null || !yer) return 0
  /*
   * Fotograf, panelin merkezi etrafinda olcekleniyor; zemin cizgisinin
   * yakinlik sonrasi yeri de o merkeze gore bulunuyor. Sigdirilmis
   * (contain) fotografta yakinlik 1 oldugu icin ayni bagintiya donuyor.
   */
  const zeminPx = yer.merkezYpx + (yer.zeminYpx - yer.merkezYpx) * yakinlik
  const pxPerM = yer.pxPerM * yakinlik
  const ekranAlt = tuvalH / 2 + ekranHpx / 2
  /*
   * Ayaklar gizliyse ekranin DIBI zemine oturur. "Dibi" ekran alani degil,
   * KASANIN alt kenari: gorunen sey o. Kasa kalinligi PanoFoto ile ayni
   * kuraldan hesaplaniyor, yoksa ekran zeminin birkac piksel altina batiyor.
   */
  const { direkM, kaideM } = govdeOlculeri(ekranHpx / pxPerM)
  const kasa = Math.max(3, Math.min(14, ekranWpx * 0.014))
  const govde = govdeAltPx != null ? govdeAltPx : ayakVar ? (direkM + kaideM) * pxPerM : kasa
  return zeminPx - (ekranAlt + govde)
}

/**
 * Ekranin ONERILEN yere gitmesi icin gereken YATAY kayma.
 *
 * Kaplayan mekanlarda panel zaten tuvalin merkezine hizalandigi icin sifir.
 * Sigdirilmis fotografta ise fotograf ortalaniyor, panel nerede bulunduysa
 * orada kaliyor; ekran ona dogru kaydiriliyor.
 */
export function oneriYatayKaymasi(yer, tuvalW) {
  if (!yer?.sigdir) return 0
  return yer.merkezXpx - tuvalW / 2
}

/**
 * Onerilen yere gitmek icin gereken DIKEY kayma.
 *
 * Yalnizca ekran DUVARA ASILI oldugunda (kiosk ayaklari gizli) kullaniliyor.
 * Ayakli kioskun dikey yerini zemin belirler — havada duramaz. Ayak yoksa
 * boyle bir zorunluluk kalmiyor ve ekran, modelin onerdigi yukseklige,
 * ornegin odada zaten asili duran ekranin hizasina konabiliyor.
 */
export function oneriDikeyKaymasi(yer, tuvalH) {
  if (!yer?.sigdir) return 0
  return yer.merkezYpx - tuvalH / 2
}
