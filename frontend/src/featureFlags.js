/**
 * Tester rolü ve test araçları yalnızca geliştirme sunucusunda
 * (import.meta.env.DEV) veya VITE_BETA_ENABLED=true ile derlenen
 * beta paketinde açıktır. Canlı Vercel/production derlemesinde kapalıdır.
 */
export const TESTER_ROLE_ENABLED =
  import.meta.env.DEV || String(import.meta.env.VITE_BETA_ENABLED || '').toLowerCase() === 'true'

/** Hata bildirimi yazma — canlı production derlemesinde kapalı. */
export const OBSERVATION_WRITE_ENABLED = TESTER_ROLE_ENABLED

/**
 * SOHBET KAYDI CANLIDA DA AÇIK.
 *
 * Eskiden bu da tester bayrağına bağlıydı; sonuç olarak canlıda sorulan
 * hiçbir soru kaydedilmiyor, yönetim panelindeki "Cevaplanamayan Soru"
 * listesi hep boş kalıyordu. Asistanın nerede yetersiz kaldığını görebilmek
 * için gerçek soruların birikmesi gerekiyor.
 *
 * Kaydedilen: sorunun metni, eşleşen konu, cevaplandı bilgisi ve dil.
 * Kullanıcıya ait hiçbir kimlik bilgisi gönderilmez.
 */
export const CHAT_LOG_ENABLED = true

/**
 * KIOSK GÖVDESİ GEÇİCİ OLARAK KAPALI.
 *
 * Gövde ölçüleri (ayak yüksekliği, kasa payı) henüz netleşmedi; seçenek
 * açıkken müşteriye doğrulanmamış bir ölçüyle çizim gösteriliyor. Kod
 * yerinde duruyor, yalnızca arayüzde görünmüyor: ölçüler oturunca bu
 * bayrak true yapılacak.
 */
export const KIOSK_GOVDESI_ACIK = false

/**
 * ESKİ FOTOĞRAF YERLEŞİMİ (dört köşe işaretleme) AÇIK.
 *
 * "Kendi mekânında dene" fotoğraftan eksenleri kendisi çıkarıyor; eski
 * yol ise kullanıcıdan dört köşe + ölçü istiyor. Eski yol SİLİNMEDİ:
 * yeni çözümleme her fotoğrafta tutmuyor ve elde çalışan, ölçülmüş bir
 * akış varken onu atmak geri dönüşü olmayan bir karar olurdu.
 *
 * Bu bayrak false yapılırsa "Kendi fotoğrafım" düğmesi listeden kalkar;
 * kod yerinde durur. Dosyadaki hâli git'te "foto-yerlesim-v1" etiketiyle
 * de işaretli.
 */
export const FOTO_YERLESIM_V1 = true

/**
 * OTOMATİK ÇİZGİ BULMA KAPALI.
 *
 * "Kendi mekânında dene" fotoğraftaki düz çizgilerden eksenleri kendi
 * çıkarıyordu. Sitenin kendi fotoğraflarında çalışıyor, gerçek mekânlarda
 * sık sık yanlış duvarı seçiyor ya da hiç ölçü çıkaramayıp kullanıcıyı boş
 * bir hata ekranında bırakıyordu. Yerine kullanıcının okları kendi
 * yerleştirdiği, her fotoğrafta aynı sonucu veren yol kondu.
 *
 * Kod silinmedi: bu bayrak true yapılınca eski ekran geri geliyor
 * (bkz. MekanDeneOto.jsx). Eski hâli git etiketi "foto-yerlesim-v1" ve
 * aynı adlı dalla da işaretli.
 */
export const OTO_EKSEN_V1 = false

/**
 * "KENDİ MEKÂNINDA DENE" KAPALI.
 *
 * Fotoğraftan ölçü çıkarma yolundan vazgeçildi: müşteriden fotoğraf,
 * ok yerleştirme ve metre bilgisi isteyen bir akış, satış görüşmesinin
 * ortasında yapılabilecek bir şey değil. Yerine SANAL MEKÂN geliyor —
 * ölçüsü bizim bildiğimiz sabit bir 3B oda, tasarım yüzeyine tıklayınca
 * oturuyor; hiçbir ölçü sorulmuyor.
 *
 * Kod silinmedi: bu bayrak true yapılınca düğme ve bütün akış geri
 * geliyor (bkz. MekanDene.jsx, MekanDeneOto.jsx, OTO_EKSEN_V1).
 */
export const MEKAN_DENE_ACIK = false

/*
 * "Tasarımı ekrana getir" tasarımı ölçüsü girilmiş bir duvara PERSPEKTİFLİ
 * koyuyor (duvarın 4 köşesi + en/boy). Kapatılırsa eski düz getirme döner.
 *
 * KAPALI (14 Ara 2026): Rabia'ya göre bu, ekranları 4 köşeyle tek tek
 * yerleştirmekle aynı şey oldu. İstenen: tasarım BÜTÜN hâlinde gelsin,
 * perspektif sonra kaydırıcılar (sağa/sola, yukarı/aşağı, eğ) ve dört
 * köşe tutamağıyla ayarlansın (bkz. FotoYerlesim3D, App.jsx "PERSPEKTİF").
 * Kod duruyor; true yapılınca duvar ölçüsüyle getirme geri gelir.
 *
 * AÇIK (29 Ara 2026): Rabia, kendi fotoğrafımda ölçü/referans/perspektif
 * 22 Aralık öncesindeki gibi olsun dedi: duvar ölçüsüyle perspektifli
 * getirme ve köşe tutamakları geri geldi. false = 22 Ara sonrası hâl.
 */
export const GETIR_PERSPEKTIF = true

/*
 * REFERANS ÖLÇÜ ADIMI (Kendi fotoğrafım). Rabia: tamamen kalksın; tasarım
 * bütün hâlinde getiriliyor ve kullanıcı boyutunu kendisi ayarlıyor, dört
 * köşe akışı köşeler + genişlik/yükseklik ile çalışıyor. true = eski akış.
 */
/* Rabia, 28 Ara: ölçü işaretleme geri gelsin; "Tasarımı ekrana getir" ek seçenek olarak kalıyor. */
export const REFERANS_ADIMI = true

/*
 * KENDİ FOTOĞRAFIMDA TASARIM DUVAR KUTUSUNDAN BÜYÜK OLAMAZ (Rabia, 28 Ara).
 * Kutunun ölçüsü sabitken (alan işaretli) sütun/satır + düğmesi kutu
 * dolunca pasif olur, diğer mekânlardaki gibi. Kutu tasarımla birlikte
 * büyüyorsa (serbest taslak) sınır yok, yoksa + hep pasif kalırdı.
 * false = eski davranış (sınır yok).
 */
export const FOTO_DUVAR_SINIRI = true

/*
 * ÇOKLU EKRAN (L/U/açılı) DUVARDAN TAŞMIYOR (Rabia, 28 Ara).
 * Perspektifte öne gelen kenarlar uzuyor ve çizim duvarın alt çizgisine
 * göre hizalandığı için üstten duvarın dışına çıkıyordu. Çizim artık
 * duvarın BOYUNA sığdırılıyor ve tasarım şeridinin ortasına ortalanıyor.
 * false = eski hizalama.
 */
export const BIRLESIM_DUVARA_SIGAR = true

/*
 * BÖLÜNEN GÖRSEL ÖNİZLEMESİ (İçerik → Ekranlara böl): ekran ekran kesik
 * çizgili küçük resim ve "Logo/yazıyı birleşim çizgisine koymayın" uyarısı.
 * Rabia, 28 Ara: kaldırılsın. true = geri gelir.
 */
export const BOLME_ONIZLEME = false

/*
 * SANAL MEKÂN BAŞTAN YAPILDI (bkz. SanalOda.jsx): aydınlık ortam, oda parçası
 * ekleme, duvar rengi, sıfır dayama, tavana takma. false yapılınca eski koyu
 * pencere (SanalMekan.jsx) geri geliyor.
 */
export const SANAL_ODA = true

/*
 * YENİ EKRAN = BİR ÖNCEKİNİN KOPYASI. Ekran eklenince yeni ekran elde duranın
 * ölçüsüyle gelir, hiçbir ekran yeniden sığdırılmaz. false yapılınca eski
 * davranış (yeni ekranı duvara sığdırma / duvarı paylaştırma) geri gelir.
 */
export const YENI_EKRAN_KOPYA = true

/*
 * ÖRNEK GÖRSEL = DÜNYA + LOGO, HAZIR BOYUT SETİ (bkz. content.js
 * ornekGorseliSec). false yapılınca eski Kız Kulesi görseli geri gelir.
 */
export const ORNEK_KURE_SETI = true

/*
 * ÖRNEK GÖRSEL VE VİDEO TEK DOSYA (Rabia, 22 Ara 2026).
 * 66 farklı boyutluk setler istenmedi: dünya+logo görseli ve LED videosu
 * her ekranda TEK dosyadan geliyor (oran farklıysa ekran onu kendisi
 * sığdırıyor). false yapılınca orana göre set geri gelir.
 */
export const ORNEK_TEK_DOSYA = true

/*
 * CANLI ÖRNEK İÇERİK (Rabia, 25 Ara 2026).
 * Eski örnek görsel/video fazla siyahtı. Yerine aydınlatılmış, daha canlı
 * ve çok geniş (4:1, logo ortada) dünya+logo görseli ile karışık dolaşan
 * mavi-turuncu ışıklı, kendi etrafında dönen dünya videosu (16 sn döngü; dünya 3B çizildi, yanlarda ışık uzantısı yok) geldi: public/ornek/canli.jpg,
 * public/ornek-video/dunya-canli.mp4. Ekran yine kapla (cover) ile
 * dolduruyor; kırpılan kısım kenarlardaki uzay. false yapılınca eski
 * dosyalar geri gelir (silinmedi).
 */
export const ORNEK_CANLI = true

/*
 * ÖRNEK VİDEO = LED DÖNGÜSÜ SETİ (public/ornek-video/led-N.mp4).
 * Örnek görseldeki kuralın aynısı: 8:1'den 1:3'e 66 ölçü, ekranın oranına
 * en yakını seçiliyor (bkz. videoContent.js ornekVideoSec). false yapılınca
 * eski sample-video.mp4 geri gelir.
 */
export const ORNEK_LED_VIDEO = true

/*
 * İKİNCİ ÖRNEK VİDEO — içerik listesinde "Örnek video 2": aydınlatılmış,
 * 4:1 kırpılmış LED videosu, üstünde mavi-turuncu ışıklar
 * (public/ornek-video/led-canli.mp4, kapak led-canli-kapak.jpg). İçerik
 * kimliği 'sample2'; bütün önizlemeler videoSrcFor üzerinden alıyor.
 * false yapılınca listeden kalkar (dosyalar silinmez).
 */
/* Rabia, 29 Ara: eski, şimdilik gizli (dosyalar duruyor). */
export const ORNEK_IKINCI_VIDEO = false

/*
 * BİRİNCİ ÖRNEK VİDEO (logolu, altında dünya dönen; içerik kimliği 'sample').
 * Rabia, 29 Ara: eski, şimdilik gizli. true = listeye geri gelir.
 */
export const ORNEK_ILK_VIDEO = false

/*
 * DIŞ MEKÂN FOTOĞRAFLI (Rabia, 29 Ara). "Dış mekân" düğmesi çizilmiş
 * cephe (Cephe.jsx) yerine fotoğraflı sahneyi açıyor: beton/taş kaplı
 * bina duvarı, iki yanda camlı cephe, önde meydan. Fotoğraftaki LED ekran
 * çıkarıldı, yerine duvar dokusu tamamlandı (public/dis-mekan-cephe.jpg).
 * Tasarım duvara AVM'deki gibi yerleşiyor. false = çizilmiş cephe geri gelir.
 */
/* Rabia, 29 Ara: yanlış mekân söylenmişti; dış mekân eski (çizilmiş cephe) hâline döndü, fotoğraf meydana geçti (bkz. MEYDAN_FOTO). */
export const DIS_MEKAN_FOTO = false

/*
 * ŞEHİR MEYDANI FOTOĞRAFLI (Rabia, 29 Ara). "Şehir meydanı" düğmesi park
 * fotoğrafı + çizilmiş duvar (MeydanPark) yerine bina cephesi fotoğrafını
 * açıyor (sahneler.js 'meydan-foto', public/dis-mekan-cephe.jpg). Ortadaki
 * LED ekran fotoğraftan çıkarıldı; tasarım gri duvara yerleşiyor.
 * false = eski park meydanı.
 */
export const MEYDAN_FOTO = true

/*
 * AVM KORİDORU YENİ FOTOĞRAF (Rabia, 29 Ara). "AVM koridoru" düğmesi eski
 * koridor fotoğrafı yerine iki yanında mağazalar olan, ortasında taş kaplı
 * duvar bulunan fotoğrafı açıyor (sahneler.js 'avm-foto',
 * public/avm-magaza.jpg). Fotoğraftaki LED ekran çıkarıldı, yerine gerçek
 * taş plakalar döşendi. Eski AVM fotoğrafı ve ayarları duruyor:
 * false = eski koridor geri gelir.
 */
export const AVM_FOTO_YENI = true

/*
 * YAN DUVARLI NİŞ (Rabia, 29 Ara). AVM ve şehir meydanında L tipi
 * (tek parça L ya da iki ekranlı L) seçilince düz fotoğraf yerine iki yanı
 * ve tavanı gerçek duvar olan niş fotoğrafı açılıyor; yan ekran
 * fotoğraftaki yan duvara perspektifle oturuyor, çizilmiş yapay yan duvar
 * (DuvarKose) çizilmiyor. Tek ekranda düz fotoğraf kalıyor. Fotoğraflar:
 * public/avm-nis.jpg, public/meydan-nis.jpg (ekranları çıkarıldı).
 * false = eski hâl (düz fotoğraf + çizilmiş yan duvar).
 */
export const NIS_MEKAN = true

/*
 * U TİPİ MEKÂNDA DUVARLARIN ÜSTÜNDE (Rabia, 30 Ara 2026): tasarım ekranı
 * hariç her yerde duvar tasarımın şeklini alıyor. Üç ekranlı U (içe, 90°)
 * mekânda: 2. ekran arka duvarda (arka duvar onun kendi duvar ölçüsünde),
 * 1. ve 3. ekran mekânın sol ve sağ yan duvarında, köşeye yaslı. İç mekânda
 * odanın yan duvarları, dış mekânda binanın iki yan yüzü, AVM ve meydanda
 * iki yan duvarlı niş fotoğrafı. false = eski çizim (düz duvarın önünde U).
 */
export const U_MEKAN_DUVAR = true

/*
 * FOTOĞRAF ÖLÇÜ ARAÇLARI SADECE FOTOĞRAF MEKÂNINDA GİZLİYOR (30 Ara 2026).
 * Kendi fotoğrafımda dört köşe yerleşimi / referans / sihirbaz açık kalınca
 * Mekân yok, AVM vb. 2B mekânlarda da tasarım gizleniyordu. true: bu
 * gizleme yalnızca fotoğraf mekânında (scene === 'ozel') geçerli.
 * false: eski davranış.
 */
export const FOTO_GIZLEME_SADECE_FOTO = true

/*
 * L KANADI MEKÂNDA KADRAJA SIĞIYOR (30 Ara 2026).
 * İki ekranlı L'de yan kanat perspektifle öne geliyor; mekân kamerası
 * taşmayı yarım kanat sayıyordu ve sağ kanat tuvalden taşıyordu.
 * true: kanadın gerçek izdüşümü kadraja girene kadar kamera geri çekiliyor.
 * false: eski davranış.
 */
export const L_KANAT_KADRAJA_SIGAR = true

/*
 * U TİPİ MEKÂNDA EKRANLAR BİRLEŞİK (30 Ara 2026).
 * Arka duvar ortadaki ekrandan genişken ekran duvarın ortasında kalıyor,
 * yan ekranlar ise odanın köşesinden başlıyordu: aralarında boşluk vardı.
 * true: mekânda arka duvar ortadaki ekranın eni kadar; yan ekranlar ona değiyor.
 * false: eski davranış.
 */
export const U_EKRAN_BIRLESIK = true

/*
 * L TİPİNDE AVM / MEYDANDA NİŞ FOTOĞRAFI YOK (30 Ara 2026).
 * Niş fotoğrafında iki yan duvar var; L yalnızca birini kullanıyor ve öteki
 * boş duruyordu. true: L'de normal fotoğraf + yalnızca ekranın döndüğü
 * yan duvar (DuvarKose). U'da niş aynen kalıyor. false: eski davranış.
 */
export const L_NIS_YOK = true

/*
 * KENDİ FOTOĞRAFIMDA HIZLI YERLEŞTİRME (30 Ara 2026).
 * Fotoğraf yüklenince referans / 4 köşe adımı açılmıyor. Panelde tek ana
 * düğme: önce "Tasarımı getir", sonra kaydırıcılarla ayar ve "Bitir"
 * (Bitir fotoğrafı PDF'e kendiliğinden kaydediyor). Referans ve 4 köşe
 * silinmedi: altta "Gerçek ölçüyle yerleştir (isteğe bağlı)" ile açılıyor.
 * false: eski akış.
 */
export const FOTO_HIZLI_YERLESIM = true

/*
 * PDF GÖRSELİNDE İNSAN SİLÜETİ YOK (30 Ara 2026).
 * true: tasarım ekranındaki ölçek silüeti PDF görseline girmiyor (ekranda
 * yerinde duruyor). false: eski davranış, silüet PDF'te de çıkar.
 */
export const PDF_INSAN_YOK = true

/*
 * PDF GÖRSELİNDE YAN EKRANLAR (30 Ara 2026).
 * L/U/Küp çiziminde yan ekranlar tarayıcının 3B döndürmesiyle duruyor;
 * html2canvas bunu çizemediği için PDF'te yan ekranlar kayboluyordu.
 * true: her 3B yüz düz çekilip ekranda göründüğü dört köşeye bükülerek
 * görsele yapıştırılıyor. false: eski yakalama.
 */
export const PDF_3B_YUZLER = true

/*
 * SANAL MEKÂNDA ÇOKLU EKRAN DÜZENİ (30 Ara 2026).
 * true: Tavanda/Zeminde bütün ekranlar aynı düzlemde yan yana yatıyor
 * (orta ekran yatıp yan ekranlar sarkmıyor/tavanı delmiyor); Duvarda U'nun
 * yan ekranlarının arkasında kendi duvarları var; başlıktaki tasarım ölçüsü
 * bütün ekranların toplamı. false: eski davranış.
 */
export const SANAL_ODA_COKLU_DUZEN = true

/*
 * ALMANCA YERİNE RUSÇA (30 Ara 2026, Rabia: "almanca yerine rusça eklememiz
 * gerekiyor"). true: dil menüsünde Deutsch yerine Русский. Almanca metinler
 * (i18n-de.js, helpTopics-de.js) silinmedi; false yapılırsa Almanca geri gelir.
 */
export const DIL_RUSCA = true

/*
 * İÇ MEKÂNDA ÇİZGİ YOK (Rabia, 29 Ara): tavandaki ışık şeritleri, zemin
 * derzleri ve oda köşe çizgileri kaldırıldı. Odayı kutu gibi gösteren
 * köşe gölgesi ve yüzey renkleri duruyor. true = çizgiler geri gelir.
 */
export const SALON_CIZGILER = false

/*
 * ÜÇÜNCÜ ÖRNEK VİDEO (Rabia, 28 Ara) — örnek görselin (ornek/yatay.jpg)
 * hareketli hâli: yavaş yükselen ışık parçacıkları (birkaç turuncu), ufukta
 * ve gökyüzünde kayan ışık çizgileri, ufuk boyunca akan ışık noktaları, yıldızlar parlıyor; yakınlaştırma yok. Ağ hafifçe
 * nabız gibi parlıyor. 29 Ara: 2560 × 1080, doğrudan orijinal görselden
 * (çift sıkıştırma yok), ağ çizgilerinde akan ışık noktaları ve yanıp sönen
 * düğümler eklendi. 10 sn, başı sonuna birleşik, bitmeden döner
 * (public/ornek-video/dunya-dongu-v4.mp4, kapak dunya-dongu-v4-kapak.jpg).
 * İçerik kimliği 'sample3'. false = listeden kalkar (dosyalar silinmez).
 */
export const ORNEK_UCUNCU_VIDEO = true

/*
 * ÖRNEK İÇERİK ORANA KIRPILIYOR — örnek görsel ve iki örnek video
 * tasarımın oranına göre ORTADAN kırpılıyor (CSS cover gibi); esneyip
 * ezilmiyor, bulanıklaşmıyor. Kullanıcının kendi içeriğine dokunulmuyor.
 * Bkz. ornekKirp.js. false yapılınca eski esnetme geri gelir.
 */
export const ORNEK_ORANA_KIRP = true

/*
 * ÖRNEK GÖRSEL YÖNE GÖRE (Rabia, 28 Ara 2026): tasarım dikeyse dikey
 * (public/ornek/dikey.jpg), yatay ya da kareyse yatay (ornek/yatay.jpg)
 * görsel; sonra orana göre ortadan kırpılıyor (ORNEK_ORANA_KIRP). Kullanıcı
 * fark etmiyor. false yapılınca tek dosya (canli.jpg) geri gelir.
 */
export const ORNEK_YON_GORSEL = true

/*
 * KÖŞE DUVARLAR VARSAYILAN DEĞİL (Rabia, 28 Ara 2026): "+ Ekran ekle" ve
 * L/U seçimi düz birleşim kuruyor; köşe duvarlar yalnızca "Köşe duvarlar
 * (90°)" düğmesiyle. true yapılınca eski otomatik davranış geri gelir.
 */
export const KOSE_DUVAR_VARSAYILAN = false

/*
 * MEKÂNLARDA PERVAZ/KAİDE YOK (Rabia): çoklu ekranda eklenen duvarların
 * dibindeki şerit havada kalıyor gibi duruyordu. Şehir meydanındaki taş
 * kaide ve dış mekân cephesinin dip şeridi çizilmiyor.
 */
export const MEKAN_PERVAZ_YOK = true

/*
 * KÖŞE DUVARLAR — yerleşimde ayrı düğme: her ekran kendi duvarında,
 * duvarlar oda köşesinde 90° ile ayrılıyor (2 ya da 3 ekran).
 * false yapılınca düğme kalkar.
 */
export const KOSE_DUVARLAR = true

/*
 * L TİPİ VARSAYILAN DURUŞ: sol ekran düz (karşı duvarda), sağ ekran sağ
 * duvarda. false yapılınca köşe yine ortada, iki ekran eşit açıyla.
 */
export const L_SOL_DUZ = true

/*
 * PDF'TE İKİ GÖRÜNÜM (Rabia, 29 Ara 2026).
 * 1) Ana sayfadaki görsel her zaman TASARIM EKRANI: PDF başka bir mekândayken
 *    alınırsa tasarım ekranına bir anlığına geçilip o çekiliyor, sonra geri dönülüyor.
 * 2) Kendi fotoğrafımda sağ panelde küçük "Fotoğrafı PDF'e kaydet" düğmesi:
 *    fotoğraftaki görünüm PDF'e ayrı sayfa olarak giriyor (kamera kareleri gibi).
 * false = eski davranış (PDF o an açık olan ekranı çeker, düğme yok).
 */
export const PDF_IKI_GORUNUM = true

/*
 * DUVAR SABİT (Rabia, 30 Ara 2026). Duvar kutusuna ne yazılırsa o kalıyor;
 * ekranın ölçüsüne geri zıplamıyor. Duvar ekrandan küçük yazılırsa EKRAN
 * küçülüyor (sütun/satır duvara iniyor). "Duvara sığdır" yalnız ekranı değiştirir.
 * false = eski davranış (duvar, ekranın ölçüsünden küçük yazılamaz).
 */
export const DUVAR_SABIT = true

/*
 * KÖŞE DUVARLAR (U, 3 ekran) — ORTADAKİ EKRAN SOLDAKİYLE BİRLEŞİK (Rabia, 30 Ara 2026).
 * 2. ekran arka duvarın SOL köşesine yaslanıyor, 1. ekranla köşede birleşiyor;
 * 3. ekran ayrı kalıyor. false = 2. ekran arka duvarın ortasında.
 */
export const KOSE_U_ORTA_SOLA = true

/*
 * EKRAN SİLİNİNCE DUVARI DA GİDİYOR (Rabia, 31 Ara 2026). İki ekrandan biri
 * silinip tek ekran kalınca duvar, toplam (1 m + 1 m = 2 m) yerine kalan
 * ekranın KENDİ duvarına dönüyor. false = toplam duvar kalır.
 */
export const DUVAR_SILINCE_GIDER = true

/*
 * EKRAN DİZİLİMİ (Rabia, 31 Ara 2026). Sol panelde "Ekranlara böl / Her ekran
 * ayrı"nın altında "Ekranlar nasıl dizilsin?": Yan yana | Üst üste | Izgara.
 * Üst üstede ekranlar aynı duvarda alt alta, enleri eşit; ızgarada sütun × satır
 * kadar ekran. Görsel bölünmesi dizilişe göre. L, U, Küp ve köşe duvarlara
 * dokunulmuyor. false = yalnızca yan yana (eski davranış), seçim görünmez.
 */
export const DIZILIM_SECIMI = true

/*
 * KÖŞE DUVARLARDA PERSPEKTİF VE YAZILAR (Rabia, 31 Ara 2026).
 * Ekran duvarla aynı gerçek perspektifte: birleşimin "sahte perspektif"
 * daraltması (L_KIRILMA_PCT) köşe duvarda uygulanmıyor, ekran papyon gibi
 * görünmüyor. Duvar altındaki yazı dar duvarda iki satıra iniyor ve küçülüyor,
 * köşede komşusuyla çakışmıyor. false = eski görünüm.
 */
export const KOSE_DUVAR_DUZELTME = true

/*
 * SOL PANEL İKİ SEKME (Rabia, 31 Ara 2026). Birden çok ekranda açık kartın
 * üstünde "N. Ekran" ve "Birleşim" sekmeleri. Ekranın kendi ayarları ilkinde;
 * yerleşim + dizilim tek "Biçim" seçiminde (çizimli), seçilen biçimin ayarı,
 * görsel paylaşımı ve "Birleşimi kaldır" ikincide. Yatay/Dikey kartları yine
 * yalnızca yöneticide. false = eski tek sütun düzen.
 */
export const SOL_PANEL_SEKMELI = true
