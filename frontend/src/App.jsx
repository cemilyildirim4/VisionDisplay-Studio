import { Fragment, useState, useEffect, useMemo, useRef, Suspense } from 'react'
import { guvenliLazy } from './guvenliLazy.js'
import { sayiYeri, sayiYaz } from './sayiBicimi.js'
import { KIOSK_GOVDESI_ACIK, SANAL_ODA, YENI_EKRAN_KOPYA, L_SOL_DUZ, KOSE_DUVARLAR, ORNEK_ILK_VIDEO, ORNEK_IKINCI_VIDEO, ORNEK_UCUNCU_VIDEO, MEYDAN_FOTO, AVM_FOTO_YENI, NIS_MEKAN, U_MEKAN_DUVAR, FOTO_GIZLEME_SADECE_FOTO, L_KANAT_KADRAJA_SIGAR, U_EKRAN_BIRLESIK, L_NIS_YOK, FOTO_HIZLI_YERLESIM, DUVAR_SABIT, DUVAR_SILINCE_GIDER, DIZILIM_SECIMI, SOL_PANEL_SEKMELI, KOSE_DUVAR_VARSAYILAN, BOLME_ONIZLEME } from './featureFlags.js'
import { mekaniSil } from './fotoDeposu.js'
import ModelSelectModal from './ModelSelectModal.jsx'
import RecommendationWizard from './RecommendationWizard.jsx'
import ExportModal, { captureScreenPreview } from './ExportModal.jsx'
import WallPreview from './WallPreview.jsx'
import SpecsSection from './SpecsSection.jsx'
import { useConfigurationPreview } from './useConfigurationPreview.js'
import { useCampaignQuote } from './useCampaignQuote.js'
import { computeSpecs, fmt } from './specsData.js'
import ContactModal from './ContactModal.jsx'
import PrivacyModal from './PrivacyModal.jsx'
import { BrandMark, BrandStripe } from './BrandChrome.jsx'
import ProductTypeBadge from './ProductTypeBadge.jsx'
import ProfileMenu from './ProfileMenu.jsx'
import DikeyUyari from './DikeyUyari.jsx'
import { FOTO_YERLESIM_V1, MEKAN_DENE_ACIK, GETIR_PERSPEKTIF, REFERANS_ADIMI, FOTO_DUVAR_SINIRI, PDF_IKI_GORUNUM } from './featureFlags.js'
import ChatHelp from './ChatHelp.jsx'
import Scene, { PANO_ID, SALON_ID, CEPHE_ID } from './Scene.jsx'
import { salonOlcek } from './Salon.jsx'
import { mekanOlcegi } from './mekanOlcek.js'
import {
  santimOku,
  referansOlcek,
  referansAcisi,
  kutuYerlesimMerkezi,
  referansDuzlemi,
  duzlemMerkezi,
  duzlemeDusur,
  duzlemdeKutu,
  refOrtaNokta,
  kutuDortgeni,
  EN_AZ_PIKSEL,
} from './referansOlcek.js'
import { durusDortgeni, faredenDurus, durusaOturt, kutuGovdesi } from './durusKutusu.js'
import { birlesimKapladigi, KOSE_PAYI } from './birlesimOlcu.js'
import { kupOlculeri, kupCizimKutusu, KUP_CIZIM_PAYI } from './Kup2D.jsx'
import ReferansSecici from './ReferansSecici.jsx'
import OlcuSihirbazi from './OlcuSihirbazi.jsx'
import KalinlikKatmani from './KalinlikKatmani.jsx'
import { KIOSK_MODELLERI, kioskModeli, kioskEkranOlcusu } from './kioskModelleri.js'
import { KioskSimge, govdeSinirlari } from './KioskGovde.jsx'
import Onay from './Onay.jsx'
import LKoseEkran from './LKoseEkran.jsx'
import DuvarYayi from './DuvarYayi.jsx'
import EkEkranlar from './EkEkranlar.jsx'
/* Sağ panelde ne görünüyor — tek yerden açma/kapama (hiçbiri silinmedi). */
import { PANEL } from './panelOzellikleri.js'

/*
 * KANAT ŞEKLİ TUŞU — 40 px.
 * İlk halinde 28 px'ti ve okunmuyordu; satır düzeni sadeleşince
 * (etiket, derece, iki tuş) panele 40 px rahat sığıyor.
 */
const OK_YUKARI = 'M12 19V5M5 12l7-7 7 7'
const OK_ASAGI = 'M12 5v14M19 12l-7 7-7-7'
const ISARET_ARTI = 'M12 5v14M5 12h14'
const ISARET_EKSI = 'M5 12h14'

/*
 * AÇILIR PANEL BÖLÜMÜ.
 *
 * Arka planla ilgili ayarlar tek tek düğmeler hâlinde: hangisine basılırsa o
 * bölüm açılıyor, tekrar basılınca kapanıyor. Hepsi aynı anda açık dururken
 * panel okunmuyordu ve hangi ayarın hangi işe yaradığı kayboluyordu.
 */
/*
 * GÖRÜNÜRLÜK VE SÖKÜLMEME.
 *
 * gorunur: bölümün o bağlamda bir karşılığı yoksa hiç çizilmiyor
 * (ör. hazır mekânda "Ölçüm").
 *
 * Kapalı bölüm SÖKÜLMÜYOR, gizleniyor: ölçü sihirbazı kendi adımını
 * kendi tutuyor, bileşen sökülseydi yarım kalan adım sıfırlanırdı.
 */
function PanelBolum({ baslik, acik, onAc, ozet = null, gorunur = true, children }) {
  if (!gorunur) return null
  return (
    <div className="mt-2 rounded-xl border border-neutral-200 dark:border-[#2c333f] overflow-hidden">
      <button
        type="button"
        onClick={onAc}
        aria-expanded={acik}
        className={`w-full flex items-center gap-2 px-3 py-2.5 text-left transition-colors ${
          acik
            ? 'bg-brand/5 text-brand'
            : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#222833]'
        }`}
      >
        <span className="min-w-0 flex-1 truncate text-[16px] font-bold tracking-tight">{baslik}</span>
        {ozet && (
          <span className="text-[13px] font-medium text-neutral-500 dark:text-neutral-400">{ozet}</span>
        )}
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transform: acik ? 'rotate(180deg)' : undefined, transition: 'transform .15s' }}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <div className="px-3 pb-3" style={{ display: acik ? undefined : 'none' }}>
        {children}
      </div>
    </div>
  )
}

function SekilTus({ onClick, etiket, yol }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiket}
      title={etiket}
      className="w-10 h-10 shrink-0 rounded-xl border border-neutral-200 dark:border-[#2c333f] text-neutral-600 dark:text-neutral-300 hover:border-brand hover:text-brand hover:bg-brand/5 flex items-center justify-center transition-colors"
    >
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={yol} />
      </svg>
    </button>
  )
}
import { lKoseGeometri, lKoseYanKanat, cepheYanYuzu, icBukeyKose, duvarYayi, koseYayOlcusu } from './lKose.js'
/* Alan içine yerleştirme ve sığdırma — ikisi de hazır (bkz. homografi.js). */
import { dortgenNoktasi, sigdirDortgen, koseDonusumu } from './homografi.js'
import { dilimNoktasi } from './DuvarDilim.jsx'

/* İşaretlenen alanın GERÇEK ölçüsü — eğimi hesaba katarak (bkz. alanOlcu.js). */
import {
  dortgenGercekOlcu,
  odakIkiReferanstan,
  dikdortgeneOtur,
  dortgenGecerli,
  grupDortgenleri,
} from './alanOlcu.js'
/* Fotoğrafın kendi odak uzaklığı — varsa tahmine hiç gerek kalmıyor. */
import { exif35mmOdak } from './exifOdak.js'
import TasmaKatmani from './TasmaKatmani.jsx'
import { cepheOlcek } from './Cephe.jsx'
/*
 * KİOSKUN ÇİZİLDİĞİ MEKÂNLAR.
 *
 * Gövde yalnızca zemini belli fotoğraflı mekânlarda çiziliyor (sahneler.js
 * 'kiosk: true' ve kullanıcının kendi fotoğrafı). Çizilmiş iç/dış mekânda
 * ve mekânsız görünümde kioskun duracağı bir zemin yok; kiosk seçiliyken
 * mekân listesi bu üçe iniyor.
 */
const KIOSK_MEKANLARI = ['avm', 'meydan-gece', 'ozel', 'meydan-foto', 'avm-foto']

// SAHNELER (fotoğraflı mekânlar) şu an listede yok; sahneBul yine de gerekli
// çünkü kayıtlı bir mekân geri açılırsa ölçek hesabı ondan çıkıyor.
import {
  sahneBul,
  fotoYerlesim,
  EN_AZ_YAKINLIK,
  zeminOturmaKaymasi,
  oneriYatayKaymasi,
  oneriDikeyKaymasi,
} from './sahneler.js'
import { meydanKamerasi } from './meydanKamera.js'
import {
  ozelMekanKaydi,
  MEKAN_TURLERI,
  MEKAN_EN_COK_MB,
  VARSAYILAN_MESAFE_M,
  kadrajGenisligi, KADRAJ_KATSAYISI,
} from './ozelMekan.js'
import { SINIF_ADLARI } from './nesneBul.js'
import KoseSecici from './KoseSecici.jsx'
import TaslakKutu from './TaslakKutu.jsx'
import FotoYerlesim3D from './FotoYerlesim3D.jsx'
import Sahne3DKapi from './Sahne3DKapi.jsx'
import AdaySecici from './AdaySecici.jsx'
import DavetKapisi from './DavetKapisi.jsx'
import { kenarlaraOturt } from './ekranYuzeyi.js'
import { duzlestir } from './egimDenetimi.js'

import { DAVET_OLAYI } from './apiClient.js'
import { useSession } from './SessionContext.jsx'
import { icDortgen, duvarDunyasi, dunyaDortgeni } from './homografi.js'
import { bolmeDilimleri } from './icerikBolme.js'
import { kenarHaritasiCikar, yapisacakNokta } from './kenarBulucu.js'
import { dogruKesisimi } from './alanKenar.js'
import { viewingDistanceFor } from './viewingDistance.js'
import { useSurukleme, kaymayiSinirla } from './hooks/useSurukleme.js'
import { useYon } from './hooks/useYon.js'
import { panoOlculeri, PANO_SAHNE_EN_M } from './Pano.jsx'
import ArView from './ArView.jsx'
// three.js/react-three-fiber/drei/model-viewer tek başına ~1.8 MB — ana pakete
// gömülürse ilk yükleme herkes için ağırlaşır. Bu yüzden "3D Görünüm" düğmesine
// basılana kadar hiç indirilmez (kod bölme / code-splitting).
/*
 * 3D sahne guvenliLazy ile değil kendi kapısıyla yükleniyor: yükleme
 * düşerse sayfayı yenilemek (ve tasarımı silmek) yerine tekrar deniyor,
 * kullanıcıya kapatma ve yeniden deneme veriyor (bkz. Sahne3DKapi).
 */
/* Fotograflı mekânda tasarımı yerinde 3B çizen katman — yalnızca gerekince yüklenir. */
const Mekan3D = guvenliLazy(() => import('./Mekan3D.jsx'))
/* Fotoğraf çözümlemesi ağır: ana pakete girmiyor, açılınca çekiliyor. */
const MekanDene = guvenliLazy(() => import('./MekanDene.jsx'))
/* Sanal mekân three.js'e dayanıyor; ana pakete girmiyor, açılınca çekiliyor. */
const SanalMekan = guvenliLazy(() => (SANAL_ODA ? import('./SanalOda.jsx') : import('./SanalMekan.jsx')))
const DuvarIzgara = guvenliLazy(() => import('./DuvarIzgara.jsx'))

/*
 * YERİNDE 3B KAPALI.
 *
 * Katman (Mekan3D.jsx) fotoğraflı mekânda tasarımın üstüne TEK ve DÜZ bir
 * ekran çiziyor; asıl tasarım onun ALTINDA kalıyordu. L'nin köşesi
 * okunmuyor, tasarım döndürülünce de dönüş görünmüyordu: katmanın duruşu
 * tasarımın dönüşünden değil fotoğrafın köşe tutamaklarından geliyor ve
 * açılı birleşimi hiç bilmiyor.
 *
 * Kod olduğu gibi duruyor; açılı ve küp birleşimi de çizebildiğinde geri
 * açılacak. Başka hiçbir yerde değişiklik gerekmiyor.
 */
const YERINDE_3B = false
import { DEFAULT_CONTENT_SRC, ORNEK_KAPAK, ornekGorseliSec, ornekYuklenince, LED_GRADIENT, ledDotsStyle, curveArcDegrees, curveDiameterM, curveAmountForDiameter, L_KIRILMA_PCT, curveDepthFor, IMAGE_MAX_MB, KAVIS_ACI_ADIMI, curveAmountForArc, kavisAciSecenekleri, kavisYuzdesiniOturt } from './content.js'
import { LANGUAGES } from './i18n.js'
import { useAcilirKonum } from './hooks/useAcilirKonum.js'
import { ORNEK_VIDEO_KAPAK, ORNEK_VIDEO_POSTER, ORNEK_VIDEO2_SRC, ORNEK_VIDEO2_POSTER, ORNEK_VIDEO3_SRC, ORNEK_VIDEO3_POSTER, videoSrcFor, ornekVideoSec, ornekVideoYuklenince, ornekVideolariIsit, VIDEO_TYPES, VIDEO_MAX_MB } from './videoContent.js'
import { useLang } from './useLang.js'
import { useCabinets } from './hooks/useCabinets.js'
import { mmYazi } from './birim.js'
import { birimSozcugu, seriAdi } from './productType.js'
import {
  taslakEkranlari,
  taslakOlustur,
  taslagiSil,
  duzenlemeyiAl,
} from './tasarimTaslagi.js'

// API kapalıyken de akış çalışsın diye örnek (generic) demo veri.
// Kullanıcı kendi ürünleriyle değiştirecek.
const SAMPLE_CABINETS = [
  // Kabin standardı: 320 × 160 × 100 mm (alan 0,0512 m²).
  // Pitch'ler 320/160'ı TAM bölecek şekilde seçildi → piksel sayıları tam sayı.
  // Ağırlık ~31 kg/m², maks. güç ~625 W/m² (iç mekan LED için gerçekçi aralık).
  {
    id: 1,
    category: 'led',
    productType: 'CABINET',
    modelCode: 'DEMO-P1.25',
    series: { name: 'LED İç Mekan (Duvar)' },
    pixelPitchMm: 1.25,
    widthMm: 320,
    heightMm: 160,
    depthMm: 100,
    weightKg: 1.6,
    pixelWidth: 256, // 320 / 1,25
    pixelHeight: 128, // 160 / 1,25
    brightnessNits: 800,
    usage: 'Ticari İç Mekan',
    ipRating: 30,
    featured: true,
    refreshRateHz: 3840,
    powerTypicalWatts: 11,
    powerMaxWatts: 32,
    viewingDistanceM: 3.1,
  },
  {
    id: 2,
    category: 'led',
    productType: 'MODULE',
    modelCode: 'DEMO-PANEL-INDOOR',
    series: { name: 'Indoor Panel' },
    pixelPitchMm: 1.6,
    widthMm: 320,
    heightMm: 160,
    depthMm: 100,
    weightKg: 1.6,
    pixelWidth: 200, // 320 / 1,6
    pixelHeight: 100, // 160 / 1,6
    brightnessNits: 800,
    usage: 'Ticari İç Mekan',
    ipRating: 30,
    refreshRateHz: 3840,
    powerTypicalWatts: 10,
    powerMaxWatts: 30,
    viewingDistanceM: 4.0,
  },
  {
    id: 3,
    category: 'led',
    productType: 'MODULE',
    modelCode: 'DEMO-PANEL-OUTDOOR',
    series: { name: 'Outdoor Panel' },
    pixelPitchMm: 2.0,
    widthMm: 320,
    heightMm: 160,
    depthMm: 100,
    weightKg: 1.5,
    pixelWidth: 160, // 320 / 2,0
    pixelHeight: 80, // 160 / 2,0
    brightnessNits: 5500,
    usage: 'Dış Mekan',
    filterCategory: 'Dış Mekan',
    ipRating: 65,
    refreshRateHz: 3840,
    powerTypicalWatts: 9,
    powerMaxWatts: 28,
    viewingDistanceM: 5.0,
  },
  {
    id: 11,
    category: 'videowall',
    productType: 'CABINET',
    modelCode: 'VW-55-088',
    series: { name: 'Video Duvarı' },
    sizeInch: 55,
    bezelMm: 0.88,
    pixelPitchMm: 0.63,
    widthMm: 1210,
    heightMm: 680,
    depthMm: 70,
    weightKg: 22,
    pixelWidth: 1920,
    pixelHeight: 1080,
    brightnessNits: 500,
    usage: 'Ticari İç Mekan',
    ipRating: 20,
    refreshRateHz: 3840,
    powerTypicalWatts: 120,
    powerMaxWatts: 180,
    viewingDistanceM: 3.0,
  },
  {
    id: 12,
    category: 'videowall',
    modelCode: 'VW-55-174',
    series: { name: 'Video Duvarı' },
    sizeInch: 55,
    bezelMm: 1.74,
    pixelPitchMm: 0.63,
    widthMm: 1210,
    heightMm: 680,
    depthMm: 70,
    weightKg: 21,
    pixelWidth: 1920,
    pixelHeight: 1080,
    brightnessNits: 700,
    usage: 'Ticari İç Mekan',
    ipRating: 20,
    refreshRateHz: 3840,
    powerTypicalWatts: 130,
    powerMaxWatts: 190,
    viewingDistanceM: 3.0,
  },
]

/*
 * NOT: API adresi burada tanımlıydı ama bu dosyada hiç kullanılmıyordu —
 * ağ istekleri kendi bileşenlerinde (ControlCenter, ChatHelp, AdminPanel…)
 * yapılıyor ve her biri kendi API_URL'ini okuyor. Kullanılmayan sabit
 * kaldırıldı.
 */

/**
 * İKİ YERLEŞİMİN DE HESABI (yatay ve dikey).
 *
 * "Duvara sığdır" bu hesabı yapıp çok LED olanı uyguluyor. Aynı hesap sol
 * panelde geçici bir bilgi satırı olarak da gösteriliyor; ikisi TEK yerden
 * geliyor ki gösterilen sayı ile uygulanan yerleşim ayrışmasın.
 */
/*
 * Tek eksende en fazla 200 kabin. Ekran bunun da altında duvara sığar:
 * sütun ve satır, duvarın aldığı tam kabin sayısını aşamaz.
 */
const EN_COK_KABIN_EKSEN = 200

/* Metreyi, ölçüyü hâlâ içine alacak bir sonraki santimetreye yuvarlar. */
function cmYukari(metre) {
  return Math.ceil(Math.max(0, Number(metre) || 0) * 100 - 1e-6) / 100
}

/*
 * EKLEMİN VARSAYILAN AÇISI — TİPİN KENDİ ŞEKLİ.
 *
 * Açı ve köşe biçimi yalnızca "Açılı" tipinde ayarlanabiliyordu; L ve U'da
 * açılar koda gömülüydü. Şimdi üçü de aynı BİRLEŞİMLER satırlarını
 * kullanıyor, yalnızca başlangıç değerleri tipten geliyor:
 *   L — diziyi en dengeli bölen tek eklem 90°, ötekiler düz (180°),
 *   U — baştaki ve sondaki eklem 90°, aradakiler düz,
 *   Açılı — hepsi aynı açıyla başlıyor.
 */
/*
 * HER ŞEKLİN EN AZ EKRAN SAYISI — tek kaynak.
 *
 * U üç, küp dört yüzeyden oluşuyor. Tip düğmeleri de, ekran silinince
 * grubun bozulup bozulmayacağı da buradan okuyor.
 */
const GRUP_EN_AZ = { duz: 2, l: 2, u: 3, kutu: 4, acili: 2 }

/*
 * ŞEKLİN TAM EKRAN SAYISI.
 *
 * L, U ve küp "en az" değil TAM sayıyla kuruluyor: L iki, U üç, küp dört
 * ekran. Eskiden beş ekranla da U kurulabiliyordu; üç yüzeyli bir şekle
 * beşinci ekranın nereye gireceği belli olmadığı için arka yüz ikiye
 * bölünüyor, kullanıcı da neyi kurduğunu göremiyordu. Küpün beşinci
 * ekranı (üst yüz) bu sayının dışında, kendiliğinden ekleniyor.
 *
 * Düz ve açılı serbest: iki ve daha çok ekranla kurulurlar.
 */
const GRUP_TAM_SAYI = { l: 2, u: 3, kutu: 4 }
const tipUygunMu = (tip, sayi) =>
  GRUP_TAM_SAYI[tip] ? sayi === GRUP_TAM_SAYI[tip] : sayi >= 2

/*
 * VARSAYILAN AÇI — TİPİN KENDİ ŞEKLİ.
 *
 * L, U ve küpte her eklem 90°: bu şekiller artık tam sayıyla kurulduğu
 * için (L 2, U 3, küp 4) düz kalacak bir eklem de kalmıyor. Eskiden
 * aradaki eklemler 180° (düz) geliyordu ve beş ekranlı bir U, üç yüz
 * yerine dört yüz gibi duruyordu.
 */
/*
 * AÇILIDA VARSAYILAN 180° — YANİ DÜZ.
 *
 * Açılı grup 135° ile doğuyordu: ikinci ekran eklenince tasarım
 * kullanıcının istemediği bir V şekline giriyordu. Ekranlar artık her zaman
 * açılı kuruluyor (bkz. grupTipi), o yüzden doğuştan gelen açı DÜZ olmalı;
 * kullanıcı eklemleri tek tek büküyor, kısayol düğmeleri de (L, U) hazır
 * açıları yazıyor.
 */
function eklemVarsayilanAcisi(tip, j, uyeSayisi, aciliAci = 180) {
  if (tip === 'l' || tip === 'u' || tip === 'kutu') return 90
  if (tip === 'duz') return 180
  return aciliAci
}

/*
 * ÖNERİLEN GÖRSEL BOYUTU — içeriğin altında tek satır bilgi.
 *
 * Oran tutmayınca uyarı ve "Kırparak doldur" bağlantısı çıkıyordu; Rabia
 * kaldırttı: uyarı yok, kırpma yok, hazırlanacak görselin piksel ölçüsü hep
 * yazıyor. Görsel ekrana her zaman esnetilerek oturuyor.
 */
function OnerilenGorsel({ t, resW, resH }) {
  if (!(resW > 0) || !(resH > 0)) return null
  return (
    <p data-onerilen-gorsel="" className="m-0 mt-1 text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">
      {t('icerik.onerilen')
        .replace('{0}', String(Math.round(resW)))
        .replace('{1}', String(Math.round(resH)))}
    </p>
  )
}

/*
 * YÜRÜRLÜKTEKİ ŞEKİL — DÜĞMENİN MAVİ OLANI.
 *
 * Şekil düğmeleri (Düz / L / U) kısayol: yalnızca EKLEM AÇILARINI yazıyorlar,
 * grubun tipi hepsinde "acili" kalıyor. Düğmenin seçili görünmesi ise tipe
 * bakıyordu; dolayısıyla hangi şekle basılırsa basılsın hiçbiri mavi olmuyor,
 * mavi olan tek düğme "Açılı" oluyordu. Şekil artık açılardan okunuyor:
 * hepsi düz → Düz, yalnızca ilk eklem 90° → L, iki uç eklem 90° → U. Eklemler
 * elle başka bir açıya çevrilirse hiçbiri seçili görünmüyor — çünkü o şekil
 * gerçekten bu üçünden biri değil.
 */
function yerlesimSekli(grup, grupTipi) {
  if (grupTipi === 'kutu') return 'kutu'
  if (!grup || !Array.isArray(grup.uyeler)) return null
  const eklemSayisi = Math.max(0, grup.uyeler.length - 1)
  if (!eklemSayisi) return 'duz'
  const eklemler = Array.isArray(grup.eklemler) ? grup.eklemler : []
  const aci = (j) => Number(eklemler[j]?.aci ?? 180)
  const duz = (j) => Math.abs(aci(j) - 180) < 0.5
  const dik = (j) => Math.abs(aci(j) - 90) < 0.5
  const sira = Array.from({ length: eklemSayisi }, (_, j) => j)
  if (sira.every(duz)) return 'duz'
  if (dik(0) && sira.slice(1).every(duz)) return 'l'
  if (eklemSayisi >= 2 && dik(0) && dik(eklemSayisi - 1) && sira.slice(1, eklemSayisi - 1).every(duz)) return 'u'
  return null
}

/*
 * BİRLEŞECEK KENARLAR — ekranın solu komşunun sağına, sağı soluna.
 *
 * Köşe sırası: 0 sol üst, 1 sağ üst, 2 sağ alt, 3 sol alt. Sol kenar
 * (0,3) komşunun sağ kenarıyla (1,2), sağ kenar (1,2) komşunun soluyla
 * (0,3) birleşiyor.
 */
const KENAR_CIFTLERI = [
  [0, 3, 1, 2],
  [1, 2, 0, 3],
]

/*
 * İKİ DÖRTGENİ KENARINDAN BİRLEŞTİREN KAYMA.
 *
 * Kenarın iki ucunun da aynı kadar kayması gerekiyor: uçlardan biri
 * tutup öteki açık kalıyorsa (ekranlar farklı boyda ya da farklı
 * perspektifte) yapışma anlamsız olur, o yüzden sapma da eşikle
 * sınırlı. Dönen değer kaymanın kendisi ve kenarın hangi köşeler
 * olduğu; yapışma yoksa null.
 */
function kenarKaymasi(kendi, komsu, esik) {
  if (!Array.isArray(kendi) || kendi.length !== 4) return null
  if (!Array.isArray(komsu) || komsu.length !== 4) return null
  let enIyi = null
  for (const [a1, a2, b1, b2] of KENAR_CIFTLERI) {
    const dx1 = komsu[b1].x - kendi[a1].x
    const dy1 = komsu[b1].y - kendi[a1].y
    const dx2 = komsu[b2].x - kendi[a2].x
    const dy2 = komsu[b2].y - kendi[a2].y
    const dx = (dx1 + dx2) / 2
    const dy = (dy1 + dy2) / 2
    const sapma = Math.max(Math.hypot(dx1 - dx, dy1 - dy), Math.hypot(dx2 - dx, dy2 - dy))
    if (sapma > esik) continue
    const uzaklik = Math.hypot(dx, dy)
    if (uzaklik <= esik && (!enIyi || uzaklik < enIyi.uzaklik)) {
      enIyi = { dx, dy, uzaklik, a1, a2 }
    }
  }
  return enIyi
}

/* Yerleşim tipi seçilince duvarın her kenarında kalan pay (metre). */
const DUVAR_PAYI = 0.05

/* Kenarlar bu kadar yaklaşınca mıknatıs gibi yapışıyor (tuval pikseli). */
const KENAR_YAPISMA_PX = 18
/* Yapışık sayılma payı: çizimdeki yuvarlama artığı kadar. */
const KENAR_BITISIK_PX = 2.5

function yerlesimSecenekleri(m, genislikM, yukseklikM) {
  if (!m) return null
  const EPSILON = 1e-9
  const gW = m.widthMm || 500
  const gH = m.heightMm || 500
  const hesapla = (kabinWmm, kabinHmm) => {
    const hamC = Math.floor(genislikM / (kabinWmm / 1000) + EPSILON)
    const hamR = Math.floor(yukseklikM / (kabinHmm / 1000) + EPSILON)
    const c = Math.max(1, hamC)
    const r = Math.max(1, hamR)
    // Kabin başına piksel; dönmekle değişmez, yalnızca yer değiştirir.
    /* sigar: tek kabin bile alana girmiyorsa (0'dan 1'e çekildiyse) taşıyor. */
    return { cols: c, rows: r, piksel: c * r * (m.pixelWidth || 0) * (m.pixelHeight || 0), sigar: hamC >= 1 && hamR >= 1 }
  }
  return { yatay: hesapla(gW, gH), dikey: hesapla(gH, gW) }
}

/*
 * HANGİ DİZİLİM — ÖNCE ALANA SIĞMAK, SONRA EN ÇOK LED.
 *
 * Yalnızca LED sayısına bakılıyordu. Dar bir alanda (ör. 20 cm genişlik,
 * 320 × 160 mm kabin) yatay dizilimde tek kabin bile sığmıyor, sayı 1'e
 * çekiliyor ve taşan bu dizilim daha çok LED aldığı için seçiliyordu.
 * Rabia'nın kuralı: öncelik istenen alana sığmak, sonra en çok LED.
 * Eşitlikte yatay (varsayılan yön) kalıyor; 'esit' yalnızca kutuda yazmak için.
 */
function enIyiYerlesim(secenek) {
  const { yatay, dikey } = secenek
  if (yatay.sigar !== dikey.sigar) return yatay.sigar ? 'yatay' : 'dikey'
  if (dikey.piksel === yatay.piksel) return 'esit'
  return dikey.piksel > yatay.piksel ? 'dikey' : 'yatay'
}

// Tema Root.jsx'te kuruluyor (yönetim ekranı da aynı temayı kullansın diye)
function App({ theme, onToggleTheme: temaDegistir }) {
  const { t, lang, setLang } = useLang()
  /* Davet kodu doğrulanınca misafir jetonu buraya yazılıyor. */
  const { setSessionData, isAuthenticated, isAdmin } = useSession()
  const [width, setWidth] = useState(0)
  /* Örnek görselin yeni boyutu arkada inince yeniden çiz (bkz. content.js). */
  const [, setOrnekHazir] = useState(0)
  useEffect(() => ornekYuklenince(() => setOrnekHazir((x) => x + 1)), [])
  useEffect(() => ornekVideoYuklenince(() => setOrnekHazir((x) => x + 1)), [])
  /* Örnek videolar arkada hazırlanıyor: seçilince siyah kare/takılma olmasın. */
  useEffect(() => {
    const t = setTimeout(ornekVideolariIsit, 1500)
    return () => clearTimeout(t)
  }, [])
  const [sourceQuoteId, setSourceQuoteId] = useState(null)
  const [sourceQuoteStatus, setSourceQuoteStatus] = useState(null)
  const [sourceQuoteRevision, setSourceQuoteRevision] = useState(null)
  const [confirmAcceptedRevision, setConfirmAcceptedRevision] = useState(false)
  const kampanyaTaslakRef = useRef(null)
  const [height, setHeight] = useState(0)
  /*
   * ELDE DURAN EKRANIN KENDİ DUVARI ({ en, boy } m) — birden çok ekranda.
   * Öteki ekranlarınki kendi kayıtlarında (ayar.duvar). width/height o
   * zaman bütün duvarların toplamı (bkz. AYRI DUVARLAR).
   */
  const [aktifDuvar, setAktifDuvar] = useState(null)

  // Kabin/model listesi React Query üzerinden cache'lenir (bkz. hooks/useCabinets.js);
  // sekmeler arası geçişte veya modal tekrar açıldığında ağa tekrar istek atılmaz.
  const { data: cabinets = [], isLoading: cabinetsLoading } = useCabinets()
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedModel, setSelectedModel] = useState(null)
  const [screenType, setScreenType] = useState('flat') // flat | curved
  /*
   * L TİPİ HANGİ KÖŞEYE OTURUYOR.
   *
   * L bir köşe ürünü: bir kanadı ön duvarda, öteki o duvarın döndüğü yan
   * duvarda. Mekânın sol ya da sağ köşesi seçilebiliyor; çizim ikisinde de
   * ayna simetrik (bkz. lKose.js).
   */
  /*
   * KÖŞE SEÇİMİ: null = OTOMATİK.
   *
   * Hangi kanadın duvarda düz durup hangisinin köşeyi döneceği kullanıcının
   * elle seçmesi gereken bir şey değil — fotoğraf zaten söylüyor. Yine de
   * üstüne yazılabiliyor; otomatik yanılırsa düğmeye basmak yetiyor.
   */
  const [lKoseSecim, setLKoseSecim] = useState(null)
  /*
   * ÇİZİLMİŞ MEKÂNDA KAMERANIN YATAY DÖNÜŞÜ (px).
   *
   * null iken otomatik: L seçilince oda kendiliğinden köşeyi açacak kadar
   * dönüyor. Kullanıcı fareyle sürüklerse kendi değeri yazılıyor ve o
   * kazanıyor. L seçili değilken hiç uygulanmıyor — oda tam karşıdan.
   */
  const [lKacis, setLKacis] = useState(null)
  const [orientation, setOrientation] = useState('landscape') // landscape | portrait (video duvarı)
  const [curveAmount, setCurveAmount] = useState(60) // 0..100 — panelde kaydırıcıyla ayarlanır
  const [cols, setCols] = useState(1)
  const [rows, setRows] = useState(1)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  /* Duvar kutusuna sığmayan ölçü yazıldığında çıkan kırmızı not. */
  const [duvarUyari, setDuvarUyari] = useState(null)
  /*
   * ONAY VE BİLGİ KUTULARI — tarayıcının kendi pencereleri yerine.
   * Soru bir işi onaylatıyor, bilgi yalnızca söylüyor; ikisi de aynı
   * bileşenle çiziliyor (bkz. Onay.jsx).
   */
  const [soru, setSoru] = useState(null)
  const [bilgi, setBilgi] = useState(null)
  /** window.alert'in yerine: uygulamanın kendi kutusunda tek cümle. */
  const uyar = (metin) => setBilgi(metin)
  /* Shift ile tasarım alanından seçilen ekranlar. */
  const [secimKumesi, setSecimKumesi] = useState([])
  /* "Shift + tıkla" ipucu bir kez gösteriliyor. */
  const [shiftIpucu, setShiftIpucu] = useState(false)

  /*
   * ORTAK GÖRSELLİ EKRAN KÜMELERİ — birleşik OLMAYAN ekranlar için.
   * Tasarım alanında seçilip "Seçili ekranlara görsel ekle" denince
   * kuruluyor. Birleşik grubun kendi paylaşımı ayrı (bkz. grup.tekGorsel).
   */
  const [icerikGruplari, setIcerikGruplari] = useState([])

  /* İçerik kutusunun üstüne dosya sürükleniyor mu (bkz. content.ekle). */
  const [icerikSurukle, setIcerikSurukle] = useState(false)
  // Teknik Özellikler pop-up'ı (Bileşenler de içinde)
  const [specsOpen, setSpecsOpen] = useState(false)
  /*
   * KAMERADA OTURT — "Nasıl Görüneceğini Gör"den ayrı bir özellik.
   * Orada tasarım doğrudan kameranın üstünde duruyor; burada önce yalnızca
   * ölçülere göre bir TASLAK çerçeve görünüyor, deklanşöre basılınca tasarım
   * o çerçeveye oturuyor. İkisi birbirine karışmasın diye ayrı pencereler.
   */
  const [showMeasurements, setShowMeasurements] = useState(true)
  const [exportOpen, setExportOpen] = useState(false)
  /*
   * KAMERADA KAYDEDİLEN KARE.
   *
   * "Kaydet" cihaza indiriyor; aynı kare burada da tutuluyor ki PDF raporuna
   * "Mekânda Görünüm" sayfası olarak girsin. Yapılandırma değişse bile kare
   * durur — müşteri o kareyi bilerek çekti, sessizce silmek yanlış olur.
   */
  const [arFotolar, setArFotolar] = useState([])

  /*
   * İKİNCİ VE SONRAKİ KARELERDE KULLANICIYA SORULUR.
   *
   * İlk kare doğrudan eklenir — sorulacak bir şey yok. Elde kare varken
   * yenisi gelince kullanıcının niyeti belirsizdir: bazen farklı açılardan
   * birkaç kare toplar, bazen de "bu daha iyi oldu" diye eskisinin yerine
   * koymak ister. Sessizce birini seçmek yerine üç seçenek sunuluyor:
   * hepsi kalsın · yalnızca bu kalsın · bunu ekleme.
   *
   * Sunucu en çok 6 kare basıyor; burada da aynı sınır tutuluyor ki
   * gereksiz büyük istek gönderilmesin. Aynı kare iki kez eklenmez (aynı
   * düğmeye iki kez basmak raporu çoğaltmasın).
   */
  const [kareSorusu, setKareSorusu] = useState(null)

  /*
   * KAMERA VE AR KARELERİ AYRI DEĞERLENDİRİLİR.
   *
   * İkisi aynı torbadaydı: kamerada kare varken AR'de kaydedince "yalnızca
   * bu kalsın" demek kamera karesini de siliyordu. Oysa bunlar birbirinin
   * alternatifi değil — biri mekânın fotoğrafı, öbürü odaya yerleştirilmiş
   * gerçek boyutlu model; rapora ikisi birden girebilmeli.
   *
   * Bu yüzden her kare kaynağıyla saklanıyor ve soru YALNIZCA aynı kaynaktan
   * kare varsa çıkıyor; "yalnızca bu kalsın" da yalnızca aynı kaynağı temizler.
   *
   * Dönen değer: kare rapora GİRDİ mi. Kamera/AR ekranı bildirimini buna
   * göre seçiyor — karar sorulduysa henüz söz verecek bir şey yok.
   */
  const kareKaydedildi = (veri, kaynak = 'kamera') => {
    if (!veri) return false
    if (arFotolar.some((k) => k.veri === veri)) return true
    if (!arFotolar.some((k) => k.kaynak === kaynak)) {
      setArFotolar((l) => [...l, { veri, kaynak }].slice(-6))
      return true
    }
    setKareSorusu({ veri, kaynak })
    return false
  }

  /* Tasarım kimlik değiştirdiğinde (sıfırlama, model değişimi, kayıtlı
     projeye dönüş) kareler ve varsa bekleyen soru birlikte silinir. */
  /*
   * PDF'TE İKİ GÖRÜNÜM (bkz. PDF_IKI_GORUNUM).
   * Fotoğraftaki görünüm küçük düğmeyle kaydediliyor (ayrı sayfa); PDF'in
   * ana görseli için de tasarım ekranına bir anlığına geçiliyor.
   */
  const [fotoPdfDurum, setFotoPdfDurum] = useState(null)
  const fotoyuPdfeKaydet = async () => {
    if (fotoPdfDurum === 'bekle') return
    setFotoPdfDurum('bekle')
    const veri = await captureScreenPreview()
    if (!veri) {
      setFotoPdfDurum(null)
      return
    }
    kareKaydedildi(veri, 'foto')
    setFotoPdfDurum('tamam')
    setTimeout(() => setFotoPdfDurum(null), 2500)
  }
  const pdfIcinTasarimEkrani = async () => {
    const onceki = scene
    if (onceki === 'none') return null
    setScene('none')
    await new Promise((r) => setTimeout(r, 900))
    return () => setScene(onceki)
  }

  const kareleriTemizle = () => {
    setArFotolar([])
    setKareSorusu(null)
  }

  /* Soru sorulan kareyle AYNI kaynaktan olanlar — pencere yalnızca bunları
     gösterir ve "yalnızca bu kalsın" yalnızca bunları düşürür. */
  const ayniTurKareler = kareSorusu
    ? arFotolar.filter((k) => k.kaynak === kareSorusu.kaynak)
    : []

  const kareKarariVer = (karar) => {
    const yeni = kareSorusu
    setKareSorusu(null)
    if (!yeni) return
    if (karar === 'hepsi') setArFotolar((l) => [...l, yeni].slice(-6))
    else if (karar === 'yalniz')
      // Yalnızca AYNI kaynaktakiler düşer; öbür türdeki kareler yerinde kalır.
      setArFotolar((l) => [...l.filter((k) => k.kaynak !== yeni.kaynak), yeni].slice(-6))
    // 'ekleme' → rapor olduğu gibi kalır
  }
  /*
   * Ekrana gönderilen SİNYALİN standardı (ekranın kendi çözünürlüğü değil).
   * Önizlemede sinyal bölgelerinin kaç parçaya bölündüğünü belirler, PDF ve
   * kayıtlı tekliflerde de saklanır. Kullanıcıya sunulan FHD/UHD düğmeleri
   * kaldırıldı: o alan artık ekranın gerçek piksel çözünürlüğünü gösteriyor.
   * Değer yalnızca taslak geri yüklenirken ve sıfırlamada değişir.
   */
  const [resolution, setResolution] = useState('FHD')
  const [sboxRedundancy, setSboxRedundancy] = useState('no') // no | yes
  const [hasMiniPc, setHasMiniPc] = useState(null)
  /*
   * Ekranın arkasındaki mekân: 'none' ya da PANO_ID.
   *
   * Bir ara müşterinin KENDİ FOTOĞRAFINI yükleyip tasarımı onun üzerine
   * yerleştirmesi de vardı; kaldırıldı. Fotoğraf yolu ölçeği müşterinin elle
   * oturtmasına bırakıyordu, yani her seferinde tahmin kalıyordu; pano ise
   * tamamen tasarımın gerçek ölçüsünden türüyor ve hiçbir hazırlık istemiyor.
   * Mekânda deneme ihtiyacını da "Kamerada dene" (AR) ekranı karşılıyor.
   */
  const [scene, setScene] = useState('none')
  /*
   * KULLANICININ KENDİ MEKÂN FOTOĞRAFI.
   *
   * Hazır mekânlar sahneler.js'te sabit; bu ise çalışma anında üretiliyor
   * (bkz. ozelMekan.js). Fotoğraf sunucuya gitmiyor, blob adresi olarak
   * tarayıcıda kalıyor — içerik görselinde olduğu gibi.
   */
  const [ozelSahne, setOzelSahne] = useState(null)
  /*
   * FOTOĞRAFTAKİ KENAR VE KÖŞELER.
   *
   * Ölçüm hatasının önemli bir kaynağı tıklama hatası: duvarın köşesi
   * birkaç piksel şaşınca o şaşma ölçeğe girip santimetreye dönüşüyor.
   * Harita bir kez çıkarılıyor (bkz. kenarBulucu.js) ve işaretlerken nokta
   * en yakın gerçek köşeye/kenara oturuyor.
   *
   * Fotoğraf değişince eskisi hemen siliniyor: yeni fotoğrafta eski
   * fotoğrafın köşelerine yapışmak, bir önceki kalibrasyonu kullanmak kadar
   * yanlış olurdu.
   */
  const [kenarHarita, setKenarHarita] = useState(null)
  /*
   * İŞARETLEME YAKINLAŞTIRMASI.
   *
   * Uzaktaki küçük bir alanı işaretlerken birkaç pikselin içine birkaç
   * santim sığıyor; büyüteç o pikseli GÖSTERİYOR ama tıklamayı
   * kolaylaştırmıyor. Yakınlaştırma tuvalin kendisini büyütüyor.
   *
   * Kaydırma tuval pikselinde ve dönüşümden ÖNCE uygulanıyor
   * (translate(...) scale(z)), bu yüzden ekran pikseliyle birebir.
   */
  /*
   * YAKINLAŞTIRMA KALKTI.
   *
   * Fotoğrafta tekerlekle yakınlaştırma ve yakınlaştırılmış fotoğrafı
   * sürükleyip kaydırma gizli hareketlerdi; yanlışlıkla tetiklenince
   * kullanıcı fotoğrafın neden kaydığını anlamıyordu. Ölçek sabit.
   */
  const isaretZoom = 1
  const setIsaretZoom = () => {}
  const [isaretKay, setIsaretKay] = useState({ x: 0, y: 0 })
  /*
   * Fotoğraf değişince kenar haritası yeniden çıkarılıyor. İşlem bir
   * saniyenin altında ama yine de eşzamansız: bitmeden fotoğraf bir daha
   * değişirse geç gelen sonuç atılıyor.
   */
  useEffect(() => {
    const url = ozelSahne?.dosya
    setKenarHarita(null)
    /* Yeni fotoğrafın kadrajı başka: eski yakınlaştırma anlamsız. */
    setIsaretZoom(1)
    setIsaretKay({ x: 0, y: 0 })
    if (!url) return undefined
    let gecerli = true
    kenarHaritasiCikar(url)
      .then((h) => {
        if (gecerli) setKenarHarita(h)
      })
      .catch(() => {})
    return () => {
      gecerli = false
    }
  }, [ozelSahne?.dosya])
  /*
   * FOTOĞRAFIN ÇEKİM MESAFESİ — bütün yerleşimin ölçeği buradan geliyor.
   * Kadrajın kapsadığı genişlik mesafenin ~1,11 katı (bkz. ozelMekan.js).
   */
  const [ozelMesafeM, setOzelMesafeM] = useState(VARSAYILAN_MESAFE_M)
  const [ozelUyari, setOzelUyari] = useState(null)
  /* Model çalışırken kullanıcı beklediğini bilsin — birkaç saniye sürüyor. */
  const [ozelInceleniyor, setOzelInceleniyor] = useState(false)
  /* İncelemenin hangi adımda olduğu — kullanıcı neyin beklendiğini görüyor. */
  const [ozelAsama, setOzelAsama] = useState(null)
  /* "Vazgeç" basıldı mı: inceleme adımları arasında okunuyor. */
  const incelemeIptalRef = useRef(false)
  /* Yüklenen fotoğrafın görüntü nesnesi — kenar iyileştirmesi bunu kullanıyor. */
  const ozelSahneGorsel = useRef(null)
  /*
   * Yüklenen dosyanın kendisi — tarayıcı kaydı için (bkz. fotoDeposu.js).
   * blob: adresi sayfayla birlikte ölüyor, dosyanın kendisi ölmüyor.
   */
  const mekanBlobRef = useRef(null)
  /*
   * ÖLÇÜ SORUSU.
   *
   * Aday kare, fotoğraftaki yüzeyin gerçek ölçüsünü de biliyor. Tasarım o
   * ölçüden belirgin biçimde farklıysa yerleşim "oturmuş" görünmüyor: ekran
   * ya yüzeyi taşıyor ya da ortasında küçük kalıyor. Ölçüyü kendiliğinden
   * değiştirmek de doğru değil — kullanıcının seçtiği kabin sayısı onun
   * kararı. O yüzden SORULUYOR.
   */
  /*
   * Ölçü sorusu artık yalnızca "sorulsun mu" bayrağı; ölçünün KENDİSİ
   * saklanmıyor, çünkü mesafeye bağlı olarak değişiyor (bkz.
   * secilenYuzeyOlcu). Saklanan bir kopya mesafe değiştiğinde eskiyip
   * kullanıcıya gerçekte olmayan bir ölçü gösteriyordu.
   */
  const [olcuSorusu, setOlcuSorusu] = useState(false)
  /*
   * "Ölçü kalsın" dendiğinde eski kabin sayısı geri yüklenebilsin diye
   * uydurma öncesi değerler saklanıyor.
   */
  const [olcuOncesi, setOlcuOncesi] = useState(null)
  const [olcuUyduruldu, setOlcuUyduruldu] = useState(false)
  /* Modelin fotoğrafta gördükleri — arayüzde adlarıyla yazılıyor. */
  const [ozelNesneler, setOzelNesneler] = useState(null)
  /*
   * HEDEF DÖRTGEN — tasarımın oturacağı yüzeyin dört köşesi.
   *
   * FOTOĞRAFA GÖRE 0–1 oranlı tutuluyor: pencere boyutlandığında ya da
   * telefon yan çevrildiğinde yüzey fotoğrafın neresindeyse orada kalıyor.
   * null ise eski davranış (ortalama + sürükleme) geçerli.
   */
  const [hedefKose, setHedefKose] = useState(null)
  /*
   * HEDEFİN TÜRÜ.
   *
   * 'screen' ise fotoğrafta gerçek bir LED ekran/pano bulunmuş demektir;
   * tasarım o yüzeyin İÇİNE, oranı korunarak sığdırılıyor. Metre hesabı
   * orada geçersiz: panonun kaç metre olduğunu bilmiyoruz, ama sınırlarını
   * biliyoruz ve kullanıcının beklediği şey ekranın içini doldurmak.
   */
  const [hedefTur, setHedefTur] = useState(null)
  /*
   * ELLE DÖNDÜRME (derece).
   *
   * Dört köşe yerleşimi geldiğinde döndürme kaldırılmıştı; ama arka plan
   * varken kullanıcı her zaman taşıyıp döndürebilmek istiyor. Döndürme
   * hedef dörtgeni KENDİ MERKEZİ etrafında çeviriyor: yüzeyin perspektifi
   * korunuyor, ekran yalnızca o düzlemde dönüyor.
   */
  /* (Döndürme kaldırıldı: ekranı yüzeyin düzleminden çıkarıyordu.) */
  /*
   * EKRANI DOLDUR / GERÇEK ÖLÇÜ.
   *
   * Fotoğrafta mevcut bir LED ekran bulunduğunda iki farklı beklenti var:
   *   • "Ekranı doldur" — tasarım o panonun alanını kaplasın. Bu durumda
   *     tasarımın METRE ÖLÇÜSÜ de panonun ölçüsüne güncelleniyor (fotoğraf
   *     ölçeğinden hesaplanıyor) ve kullanıcıya yazılıyor; yoksa çizilen
   *     boyutla paneldeki sayılar birbirini tutmuyordu.
   *   • "Gerçek ölçü" — tasarım kendi ölçüsünde kalır, panonun merkezine
   *     onun açısıyla oturur; küçükse içinde kalır, büyükse taşar.
   */
  /*
   * VARSAYILAN: GERÇEK ÖLÇÜ.
   *
   * "Doldur" artık yalnızca ÇİZİMİ panonun içine sığdırıyor; kullanıcının
   * girdiği genişlik/yükseklik ve kabin sayısı hiçbir koşulda kendiliğinden
   * değişmiyor. Arka plan eklemek bir görselleştirme adımı, yapılandırmayı
   * değiştiren bir adım değil.
   */
  /* ("Doldur" kipi kaldırıldı: tasarımın ölçüsünü değiştiriyordu.) */
  /* Tasarım hiçbir yüzeye sığmıyorsa gösterilen uyarı (bkz. scene.doesNotFit). */
  const [sigmazUyari, setSigmazUyari] = useState(null)
  /* yuzeyOlcusu aşağıda tanımlı; öneri işlevi ondan önce geldiği için ref. */
  const yuzeyOlcusuRef = useRef(null)
  /*
   * oneriyiUygula, ölçü güncellemesinden ÖNCE tanımlanıyor (çizim ölçeği
   * ondan sonra hesaplanıyor). Bu yüzden işlev bir ref üzerinden çağrılıyor;
   * aksi halde tanımlanmadan kullanılmış olurdu (bu dosyada üç kez başımıza
   * geldi, bkz. koseTuval ve duzlemOnbellek notları).
   */
  const olculeriPanoyaUydurRef = useRef(null)
  /* Kullanıcı köşeleri elle düzeltiyor mu? */
  /*
   * BETA DAVET KAPISI.
   *
   * Sunucu beta modundaysa yazma uçları davet kodu istiyor; API katmanı bunu
   * haber veriyor, biz de kod ekranını açıyoruz. Kapı kapalıyken (varsayılan)
   * bu ekran hiç görünmüyor.
   */
  const [davetAcik, setDavetAcik] = useState(false)
  useEffect(() => {
    /* API katmanı beta kapısını görürse kod ekranı açılıyor. */
    const ac = () => setDavetAcik(true)
    window.addEventListener(DAVET_OLAYI, ac)
    return () => window.removeEventListener(DAVET_OLAYI, ac)
  }, [])

  /*
   * ELLE AÇI.
   *
   * Otomatik açı yalnızca ölçülebildiğinde uygulanıyor; boş duvarda
   * ölçecek bir şey yok. Bu yüzden açıyı kullanıcı veriyor: kipi açıp
   * tuvalde sürüklüyor (yatay → yana çevirme, dikey → öne/arkaya yatırma).
   */
  /*
   * AYRI AÇI KİPİ KALDIRILDI.
   *
   * Açı artık dört köşe tutamaklarından veriliyor: kullanıcı zaten
   * oradan düzeltmeye alışkın ve tek bir denetim, iki ayrı kipten kolay.
   */
  const [elleAci, setElleAci] = useState({ yaw: 0, tilt: 0 })

  /*
   * KULLANICININ ÇEKTİĞİ DÖRTGEN.
   *
   * Köşe hareketini açıya çevirmeyi denedik; kullanıcı için dolaylı
   * kaldı. En anlaşılır davranış doğrudan olan: tutulan köşe farenin
   * gittiği yere gider, ekran da o dört köşeye giydirilir. Tasarımın
   * panelde yazan metre ölçüsü ve kabin sayısı değişmiyor; değişen
   * yalnızca fotoğraftaki perspektifi.
   */
  const [elleKose, setElleKose] = useState(null)
  /*
   * ───────────────────────────────────────────────────────────────────────
   * AYNI ARKA PLANA BİRDEN ÇOK EKRAN.
   *
   * Bir ekran yerleştirildikten sonra "Ekran ekle" deniyor: o ekran olduğu
   * yere SABİTLENİYOR ve elde yeni bir ekran kalıyor, aynı süreç devam
   * ediyor. Düzenlenmekte olan ekran eskisi gibi tek bir ekran — mevcut
   * yerleştirme, ölçü ve açı mantığının hiçbirine dokunulmadı. Sabitlenenler
   * ayrı bir katmanda çiziliyor (bkz. EkEkranlar.jsx).
   *
   * KÖŞELER ORAN OLARAK (fotoğrafın 0..1'i) saklanıyor, piksel olarak değil:
   * pencere boyutu ya da sahne yakınlığı değişince ekranlar fotoğrafın
   * üstünde durdukları yerde kalıyor.
   *
   * YAPILANDIRMA ŞİMDİLİK ORTAK: eklenen ekran 1. ekranla aynı model, satır,
   * sütun ve içerikle çiziliyor. Ekran başına ayrı yapılandırma sonra
   * gelecek; o yüzden her kayıt kendi kimliğiyle duruyor.
   * ───────────────────────────────────────────────────────────────────────
   */
  const [sabitEkranlar, setSabitEkranlar] = useState([])
  /*
   * DÜZENLENEN EKRANIN KİMLİĞİ.
   *
   * Önce yoktu ve "Düzenle" iki ekranın YERİNİ takas ediyordu: tıklanan
   * kaydın içine duran ekranın dörtgeni yazılıyor, duran ekran da onun
   * yerine geçiyordu. Bugün bütün ekranlar aynı göründüğü için fark
   * edilmiyordu ama kayıtların kimliği karışıyordu — ekran başına ayrı
   * yapılandırma gelince (model, satır, sütun, içerik) o kimlik ayarları da
   * yanlış ekrana taşırdı.
   *
   * Artık her ekranın kimliği kendinde kalıyor: "Düzenle" duran ekranı KENDİ
   * kimliğiyle listeye geri koyuyor, seçileni listeden alıyor. Hiçbir ekran
   * kaybolmuyor ve her an tam olarak biri düzenleniyor.
   */
  const [aktifEkranId, setAktifEkranId] = useState(null)
  const yeniEkranKimligi = () => Date.now() + Math.random()
  /*
   * EKRANIN SIRA NUMARASI — bir kez veriliyor, bir daha değişmiyor.
   *
   * Liste "sabitlenenler, sonra düzenlenen" diye diziliyordu. Bir ekrana
   * tıklayınca o düzenlemeye alınıyor ve duran ekran sabitleniyor, yani
   * ikisi YER DEĞİŞTİRİYOR: kullanıcı "1. ekran"a tıklıyor, o "2. ekran"
   * oluyor ve ekranda hiçbir şey olmamış gibi görünüyordu. Oysa seçim
   * çalışıyordu, yalnızca numaralar kayıyordu.
   *
   * Artık numara ekranın kendisine ait. Liste numaraya göre diziliyor,
   * düzenlenen ekran kendi sırasında duruyor ve "düzenleniyor" diye
   * işaretleniyor.
   */
  const [aktifSira, setAktifSira] = useState(1)
  const sonrakiSira = () =>
    Math.max(0, aktifSira, ...sabitEkranlar.map((e) => e.sira || 0)) + 1
  /*
   * AÇIK OLAN PANEL BÖLÜMÜ — aynı anda yalnızca biri.
   * null ise hepsi kapalı; aynı başlığa tekrar basmak kapatıyor.
   */
  /*
   * ŞU AN KULLANILMIYOR: panelde açılır bölüm kalmadı. Son kullanan
   * "Ekranlar" bölümüydü, o da doğrudan görünen bir listeye çevrildi.
   * Durumu ve PanelBolum bileşeni duruyor — yeni bir bölüm katlanmak
   * istenirse hazır.
   */
  const [acikBolum, setAcikBolum] = useState(null)
  const bolumAc = (ad) => setAcikBolum((o) => (o === ad ? null : ad))
  void acikBolum
  void bolumAc
  /*
   * SABİTLENEN KÖŞELER.
   *
   * Ölçüyü korumak için dörtgeni her hareketten sonra merkezden yeniden
   * ölçekliyordum; bu, daha önce yerleştirilmiş köşeleri de oynatıyordu.
   * Artık kullanıcının dokunduğu köşe SABİTLENİYOR: sonraki düzeltmelerde
   * yerinden kıpırdamıyor, ölçü düzeltmesi yalnızca dokunulmamış köşelere
   * uygulanıyor. Üç köşe sabitlendiyse düzeltme hiç yapılmıyor — o noktada
   * dörtgeni kullanıcı tanımlamış olur.
   */
  const [kilitliKose, setKilitliKose] = useState([])

  const [koseKipi, setKoseKipi] = useState(false)

  /*
   * TASLAK KİPİ — fotoğraflı mekânda yeni akış.
   *
   * Öneri üretimi ve nesne tanıma kalktı. Kullanıcı duvarın gerçek ölçüsünü
   * yazıyor, ekranda o orana sahip bir taslak kutu beliriyor; kutuyu
   * köşelerinden fotoğraftaki duvara oturtuyor. Ölçek o andan itibaren
   * tahmin değil: duvarın kaç metre olduğunu kullanıcı söyledi.
   */
  const TASLAK_KIPI = true
  /*
   * Duvar ölçüsü FOTOĞRAFTAN ÖNCE soruluyor.
   *
   * Ölçüyü sonradan panelde istemek, kullanıcıyı önce ölçeksiz bir sahneyle
   * baş başa bırakıyordu: fotoğraf geliyor, tasarım rastgele bir boyda
   * duruyor, sonra ölçü giriliyor ve her şey zıplıyordu. Artık sıra doğru:
   * önce ölçü, sonra fotoğraf. Fotoğraf yüklenir yüklenmez taslak kutu
   * verilen ölçüyle kuruluyor.
   */
  /*
   * ÇEKİM MESAFESİ — YİNE KULLANICIDAN.
   *
   * Bir ara kaldırıp yalnızca kutudan hesaplamıştım; o zaman da kutunun ilk
   * ölçüsü tahmine kalıyordu ve kullanıcı bildiği bir sayıyı giremiyordu.
   * Doğrusu ikisi birden: mesafe girilince kutu ondan kuruluyor, kutu elle
   * oynatılınca mesafe ondan yeniden hesaplanıp alana yazılıyor. Hangisini
   * bilirsen onu giriyorsun, diğeri kendiliğinden doğruyu gösteriyor.
   */
  /*
   * KAMERA KATSAYISI ÖĞRENİLMİYOR — VE ÖĞRENİLMEMELİ.
   *
   * Bir ara katsayı şöyle çıkarılıyordu:
   *
   *     katsayı = duvarın gerçek eni ÷ (kutunun kadrajdaki payı × mesafe)
   *
   * Buradaki "pay", kutunun AÇILIŞTAKİ payıydı. Oysa açılış kutusu yalnızca
   * bir arayüz kolaylığı: kullanıcı onu sonradan taşıyıp köşelerinden gerçek
   * alana oturtuyor. Dolayısıyla o paydan çıkarılan katsayı rastgele bir
   * sayıydı ve mesafe okumasını anlamsız kılıyordu.
   *
   * Kameranın gerçek görüş açısını bilmenin tek dürüst yolu, fotoğrafın
   * EXIF'inden ya da kullanıcıdan ayrıca sormaktır; elimizde ikisi de yok.
   * Bu yüzden mesafe ile kutu arasındaki çeviri açıkça ORTALAMA bir kamera
   * varsayımıyla yapılıyor (KADRAJ_KATSAYISI) ve bu yalnızca bir YARDIMCI.
   *
   * ÖLÇÜNÜN KAYNAĞI DEĞİL: gerçek ölçek yalnızca kullanıcının yerleştirdiği
   * dört köşe ile girdiği metreden kuruluyor (bkz. duvarDunyasi). Mesafe o
   * zincirin hiçbir yerinde yok.
   */
  /*
   * MESAFEYİ KİM BELİRLEDİ?
   *
   * Kullanıcı mesafeyi yazdıysa ya da kutuyu elle duvara oturttuysa, ölçek
   * artık ONUN kararı: duvar ölçüsünü sonradan düzeltmesi bu kararı
   * bozmamalı. Değeri biz hesapladıysak (kutuyu fotoğrafa sığdırarak)
   * bağlayıcı değil; duvar ölçüsü değişince yeniden hesaplanıyor.
   *
   * Bu ayrım olmadan, kullanıcı ölçüyü ilk seferde yanlış girip düzeltince
   * kutu bir daha fotoğrafı doldurmuyordu.
   */
  /*
   * Taslak kutu TUVAL pikseli cinsinden: kullanıcı onu fareyle taşıyor ve
   * köşelerinden çekiyor, yani doğrudan ekran koordinatında çalışıyor.
   * Tasarım henüz burada değil — kutu yalnızca DUVARI tanıtıyor. Kullanıcı
   * kutuya tıklayınca dörtgen hedef yüzeye çevriliyor ve tasarım kendi
   * gerçek ölçüsüyle içine yerleşiyor.
   */
  const [taslakKutu, setTaslakKutu] = useState(null)

  /*
   * ÖLÇÜ KUTUSU — fotoğraftaki yerleşim alanı.
   *
   * Yalnızca GERÇEK ölçüsü (santimetre) burada. Kutunun fotoğraftaki dörtgeni
   * ayrı tutuluyor (hedefKose) ve kullanıcı onu köşelerinden serbestçe
   * ayarlıyor — o dörtgen fiziksel bir iddia taşımıyor, görsel yerleşim ve
   * perspektif alanı.
   *
   * Köşe sürüklemek enCm/boyCm'i ASLA değiştirmiyor: fiziksel ölçü yalnızca
   * kullanıcının yazdığı sayıdır.
   */
  const [olcuKutu, setOlcuKutu] = useState(null)
  /*
   * Mekân değişince silinen kutunun kopyası; fotoğrafa geri dönülünce buradan
   * geri konuyor (bkz. "SAHNE DEĞİŞİNCE KUTU KALMIYOR").
   */
  const kutuYedek = useRef(null)
  const [kutuEn, setKutuEn] = useState('')
  const [kutuBoy, setKutuBoy] = useState('')
  /*
   * Bu bölümün kendi mesajı.
   *
   * Hatalar ozelUyari'ya yazılıyordu ama o değer hiçbir yerde çizilmiyor —
   * yani "ölçüyü yaz" uyarısı kullanıcıya hiç ulaşmıyordu. Mesaj artık
   * bölümün kendi içinde gösteriliyor.
   */
  const [kutuMesaj, setKutuMesaj] = useState(null)
  /*
   * REFERANS ÖLÇÜ — FOTOĞRAFIN TEK ÖLÇEK KAYNAĞI.
   *
   * Kullanıcı ölçüm düzleminde iki nokta işaretliyor ve aralarındaki gerçek
   * uzunluğu yazıyor; px/cm buradan çıkıyor (bkz. referansOlcek.js).
   *
   * Bir ara burada EXIF odak uzaklığı + çekim mesafesi vardı. Kullanıcının
   * fotoğraflarının hiçbirinde odak uzaklığı yoktu (WhatsApp EXIF'i siliyor),
   * yani o yol pratikte hiç çalışmadı. Yanında duran "görsel kutu" ve 96 PPI
   * modu ise ölçü OLMADIĞI hâlde ölçü gibi görünüyordu. Üçü de kaldırıldı:
   * tek akış iki nokta referansı.
   *
   * Noktalar normalize FOTOĞRAF koordinatında (0..1) tutuluyor — tuval
   * pikselinde değil; yoksa pencere boyutu ve yakınlaştırma ölçeği
   * değiştirirdi.
   */
  const [refNokta, setRefNokta] = useState([])
  /*
   * DUVAR DİBİ İŞARETLEME KALKTI.
   *
   * İki durum (duvarKipi, duvarNokta) tanımlıydı ama hiçbir yerde
   * okunmuyordu — kaldırılmış bir akıştan kalma. Duvarın kendi ÖLÇÜSÜNÜ
   * girme kipiyle (duvarOlcuKipi) adı da çakışıyordu. Silindi.
   */
  /*
   * YERLEŞİM DUVAR DİPLERİNDEN Mİ KURULDU.
   *
   * Açıkken grubun üyeleri liderden TÜRETİLMİYOR; her üyenin kendi
   * duvarına oturan dörtgeni geçerli. Türetme açık kalırsa kendi
   * hesabını yazıp duvarlara oturan dörtgenleri eziyor.
   */
  /*
   * ELLE YERLEŞTİRİLDİ Mİ.
   *
   * Açıkken birleşik grubun üyeleri LİDERDEN türetilmiyor: her ekran
   * kullanıcının koyduğu dört köşede kalıyor. Türetme açık kalırsa
   * kendi hesabını yazıp kullanıcının yerleştirmesini eziyor.
   */
  const [elleYerlesti, setElleYerlesti] = useState(false)
  /*
   * YERLEŞTİRME: taşıma (cm) ve kanat açıları (radyan).
   * Açı listesi boşken tipten türetiliyor; kullanıcı bir kanadı
   * çevirince kendi listesi yazılıyor.
   */
  /*
   * EKRAN EKRAN YERLEŞTİRME.
   *
   * yerSira: o an yerleştirilen ekranın listedeki sırası; null ise
   * yerleştirme bitmiş demektir. yerNokta: o ekran için konan köşeler.
   */
  const [yerSira, setYerSira] = useState(null)
  /*
   * KİLİTLİ KÖŞE SAYISI.
   *
   * Birleşik tipte ilk iki köşe önceki ekranın ortak kenarından geliyor
   * ve sürüklenemiyor; kullanıcı yalnızca kalan ikisini koyuyor.
   */
  const [yerKilit, setYerKilit] = useState(0)
  /* Yeni ekran önceki ekranın hangi kenarından başlıyor: id → 'sag' | 'sol'. */
  const [yerKenarSecim, setYerKenarSecim] = useState({})
  /*
   * YERLEŞİM BİTTİ Mİ.
   *
   * Bitince ölçümle ilgili her şey gizleniyor: köşe noktaları, referans
   * çizgisi, ölçü yazıları ve ekran numaraları. Geri dönüş aynı düğmeden
   * ("Yerleşimi düzenle").
   */
  const [yerlesimBitti, setYerlesimBitti] = useState(false)
  /*
   * HIZLI YERLEŞTİRME (bkz. featureFlags FOTO_HIZLI_YERLESIM). gercekOlcuKipi:
   * kullanıcı "Gerçek ölçüyle yerleştir"i seçti, eski referans / 4 köşe akışı açık.
   */
  const [gercekOlcuKipi, setGercekOlcuKipi] = useState(false)
  const hizliKip = FOTO_HIZLI_YERLESIM && !gercekOlcuKipi
  /*
   * TASARIMI EKRANA GETİR — fotoğrafın üstünde 3B yerleşim.
   *
   * null iken özellik kapalı ve fotoğraf akışı (dört köşe işaretleme)
   * olduğu gibi çalışıyor. Açıkken { ux, uy, yaw, egim, kilit }: yer
   * tuvalin 0..1'i olarak tutuluyor ki tuval ölçüsü değişince tasarım
   * kaymasın. 'kilit' "Yerleşimi bitir" demek.
   */
  const [yer3d, setYer3d] = useState(null)
  const [yerNokta, setYerNokta] = useState([])
  /*
   * ═══════════════════════════════════════════════════════════════════
   * ÖLÇÜSÜ GİRİLMİŞ DUVARLAR.
   *
   * Referans TEK bir yüzeyin ölçeğini veriyor: fotoğrafta 1 metre her
   * yerde aynı pikseli etmiyor, uzaktaki küçük yakındaki büyük görünüyor
   * ve yana dönük bir duvarda ölçek bir uçtan öbürüne sürekli değişiyor.
   * Bu yüzden arka duvarda alınan referans yan duvarı ölçemiyor
   * (bkz. alanOlcu.js → referans düzlem denetimi).
   *
   * Çözüm: kullanıcı o duvarın dört köşesini işaretleyip GERÇEK en ve
   * boyunu yazıyor. Dört köşe ile iki sayı, o duvarın kendi perspektifini
   * tam olarak kuruyor (bkz. homografi.js → duvarDunyasi); duvarın
   * içindeki her nokta artık metreye birebir çevrilebiliyor. Referansa,
   * odak uzunluğuna, kaçış noktasına hiç gerek kalmıyor.
   *
   * Köşeler ORAN olarak saklanıyor (fotoğrafın 0-1 koordinatı): tuval
   * piksel olarak saklansa yakınlaştırma ya da pencere boyu değişince
   * duvar kayardı.
   * ═══════════════════════════════════════════════════════════════════
   */
  const [duvarlar, setDuvarlar] = useState([])
  const [duvarOlcuKipi, setDuvarOlcuKipi] = useState(false)
  const [duvarOlcuNokta, setDuvarOlcuNokta] = useState([])
  const [duvarEnGiris, setDuvarEnGiris] = useState('')
  const [duvarBoyGiris, setDuvarBoyGiris] = useState('')
  /* "Tasarımı ekrana getir" duvar ölçüsünü bekliyor: kaydedilince tasarım oraya gelir. */
  const [getirBekliyor, setGetirBekliyor] = useState(false)
  /* Hangi ekranlar yerleşti — yerleşmemişin rozeti çizilmiyor. */
  const [yerlesmisIdler, setYerlesmisIdler] = useState([])
  /*
   * ALANA SIĞDIRILAN EKRANLAR — yalnızca panelde ne yazacağını belirliyor.
   * Sığdırılan ekranın satırında ölçüsünün yanında "alana sığdırıldı"
   * yazıyor; kullanıcı kendi kurduğu ölçünün değiştiğini orada görüyor.
   */
  const [yerSigdirilanIdler, setYerSigdirilanIdler] = useState([])
  /* Sağ panelde açık olan bölüm: 'mekan' ya da 'olcum' (aynı anda biri). */
  const [sagBolum, setSagBolum] = useState('mekan')
  const [refUzunlukCm, setRefUzunlukCm] = useState('')
  /*
   * REFERANS TÜRÜ.
   *
   *   'cizgi'   iki nokta + uzunluk  -> ölçek ve eğim, perspektif YOK
   *   'dortgen' dört köşe + en × boy -> düzlemin tam homografisi, perspektif VAR
   *
   * İki nokta bir yön ve bir uzunluk verir; derinlik hakkında hiçbir şey
   * söylemez. Perspektif ancak ölçüsü bilinen bir dikdörtgenin dört
   * köşesinden çıkıyor (8 bilinmeyen, 4 nokta çifti = 8 denklem).
   *
   * İkisi birden duruyor: elinde uygun bir dikdörtgen yoksa çizgi kipi
   * hâlâ ölçek veriyor.
   */
  /*
   * REFERANS TEK TÜR: İKİ NOKTA.
   *
   * "Dört köşe (perspektif)" seçeneği kaldırıldı: perspektif artık alanın
   * kendi dört köşesinden ve gerçek ölçüsünden çıkıyor, referansın işi
   * yalnızca santim ölçeğini vermek. İki ayrı referans türü kullanıcıya
   * gereksiz bir karar sorduruyordu.
   *
   * Durum duruyor ('cizgi' sabit): refDuzlem ve ona bağlı dallar kodda
   * yerinde kalsın, ileride lazım olursa açılacak yer burası.
   */
  const [refTur, setRefTur] = useState('cizgi')
  const [refBoyCm, setRefBoyCm] = useState('')
  const [refKipi, setRefKipi] = useState(false)
  /*
   * ───────────────────────────────────────────────────────────────────────
   * İKİNCİ REFERANS — ÖLÇÜM TAHMİNE DAYANMASIN.
   *
   * Kamera düz tutulup yalnızca sağa-sola döndüyse duvarın dikey kenarları
   * paralel kalır; o yönün kaçış noktası sonsuza gider ve odak uzaklığı
   * iki kaçış noktasından türetilemez. Odak o zaman TAHMİN ediliyor (~65°
   * görüş açısı) ve hata doğrudan referansa DİK eksene biniyor. Ölçüldü:
   * geniş açılı bir karede 300 cm'lik bir en 380 cm (%+26,7) sanılıyor.
   *
   * İkincisi FARKLI YÖNDE bir bilinen uzunluk: ikisinin düzlemdeki oranı
   * yalnızca odağa bağlı olduğu için odak hesaplanabiliyor
   * (bkz. odakIkiReferanstan). Aynı sahnelerde hata %0,0'a iniyor.
   *
   * İsteğe bağlı: ölçüm zaten kesinse (iki kaçış noktası da varsa) gerek
   * yok ve panelde teklif edilmiyor.
   * ───────────────────────────────────────────────────────────────────────
   */
  /*
   * ───────────────────────────────────────────────────────────────────────
   * FOTOĞRAFIN ODAK UZAKLIĞI — BİR KEZ ÖĞRENİLİYOR.
   *
   * Odak kameraya aittir, alana değil: bir fotoğrafta hangi alanı ölçersen
   * ölç aynıdır. Bir kez hesaplandığında saklanıyor ve o fotoğraftaki BÜTÜN
   * alanlar onunla ölçülüyor — ikinci, üçüncü ekranı işaretlerken ölçüm
   * yeniden tahmine düşmüyor.
   *
   * Nereden geliyor: (1) işaretlenen alanın GERÇEK en/boyu yazıldıysa
   * oradan, (2) ikinci referans verildiyse ondan. İkisi de yoksa tahmin.
   * Fotoğraf değişince ya da baştan başlanınca siliniyor.
   * ───────────────────────────────────────────────────────────────────────
   */
  /* EXIF'ten okunan 35 mm eşdeğeri odak (mm). Yoksa null. */
  const [exif35, setExif35] = useState(null)
  const [fotoOdak, setFotoOdak] = useState(null)
  const [ref2Nokta, setRef2Nokta] = useState([])
  const [ref2UzunlukCm, setRef2UzunlukCm] = useState('')
  const [ref2Kipi, setRef2Kipi] = useState(false)
  /*
   * ───────────────────────────────────────────────────────────────────────
   * ÖLÇÜM İLE AYARLA — YERLEŞİM ALANI DÖRT NOKTAYLA.
   *
   * Referans ölçü fotoğrafın santim ölçeğini veriyor; bu adım ise ekranın
   * NEREYE gireceğini veriyor. Kullanıcı kaplanmasını istediği alanın dört
   * köşesine tıklıyor — iki pencere arası, bir duvar paneli, bir bölüm.
   * İşaretlediği şey kendi gördüğü bir yer, hayal etmesi gereken bir şey yok.
   *
   * Dört nokta aynı zamanda o yüzeyin PERSPEKTİFİNİ de veriyor: ekran alanın
   * düzlemine oturuyor, ayrıca açı aramaya gerek kalmıyor.
   *
   * İŞARETLERKEN TASARIM GİZLİ (bkz. ekranGizle): alanın köşeleri tasarımın
   * altında kalıyor ve ne görünüyor ne tıklanabiliyordu.
   * ───────────────────────────────────────────────────────────────────────
   */
  const [alanKipi, setAlanKipi] = useState(false)
  const [alanNokta, setAlanNokta] = useState([])
  /*
   * İŞARETLENEN ALANIN ÇİZGİSİ GİZLENEBİLİYOR.
   *
   * Çizgi hizayı denetlemek için duruyor ama müşteriye gösterilecek kareyi
   * de kirletiyor. Gizlendiğinde yalnızca GÖRÜNÜMÜ kapanıyor; alan, ölçü ve
   * yerleşim olduğu gibi kalıyor. Düzenleme sırasında (sihirbaz açık ya da
   * bir işaretleme kipi) çizgi her hâlükârda görünüyor: orada işin kendisi o.
   */
  /*
   * ───────────────────────────────────────────────────────────────────────
   * GÖRÜNMEYEN KÖŞEYİ KENARLARINDAN BULMA.
   *
   * Köşe bir sütunun arkasında kalabiliyor ya da kadrajın dışında olabiliyor;
   * o zaman tıklanacak bir piksel yok. Ama köşe iki kenarın KESİŞİMİDİR:
   * kenarların görünen kısımlarından ikişer nokta yetiyor.
   *
   * Üstelik daha doğru: uzun bir kenardan çıkarılan çizgi, köşeye yapılan
   * tek tıklamadan daha az şaşıyor (açı hatası baz uzunluğuyla ters orantılı).
   *
   * Dört nokta: ilk ikisi bir kenar, son ikisi öteki kenar.
   * ───────────────────────────────────────────────────────────────────────
   */
  /*
   * DÜZENLEME Mİ, İLK KURULUM MU.
   *
   * Düzenlemede referans adımlarına (1/4, 2/4) hiç girilmiyor: ölçek zaten
   * kurulu ve onu değiştirmek "Baştan başla"nın işi. İlk kurulumda ise
   * alan adımından geri gitmek referansa dönmek demek.
   */
  /*
   * ───────────────────────────────────────────────────────────────────────
   * GİRİŞ YOLU — "Belirli bir alanım var / yok".
   *
   * İki ayrı iş var ve ikisi farklı bilgi istiyor:
   *
   *   ALANIM VAR  — kullanıcı ekranın gideceği yeri biliyor ve gerçek
   *                 ölçüsünü de biliyor. Dört köşe + en/boy hem ölçeği hem
   *                 perspektifi (odak) veriyor; REFERANS SORULMUYOR.
   *   ALANIM YOK  — önce bilinen bir uzunluk referans olarak işaretleniyor,
   *                 ölçek oradan geliyor; sonra alan işaretleniyor ya da
   *                 tasarım elle yerleştiriliyor.
   *
   * null: fotoğraf yeni yüklendi, seçim bekleniyor.
   * ───────────────────────────────────────────────────────────────────────
   */
  /*
   * ───────────────────────────────────────────────────────────────────────
   * EKRAN YERLEŞİMİ — BİRLEŞTİRME.
   *
   * İki ekranı köşede uç uca getirmek, kenarlarını AYNI yapmak demek. Elle
   * yapılınca birkaç piksel şaşıyor; ekranlardan biri taşınınca da dikiş
   * hemen açılıyor.
   *
   * Grup SAKLANMIYOR, TÜRETİLİYOR: yalnızca duruş ("düz", "L", "U",
   * "kutu", "acili"), açı ve üye sırası tutuluyor. Dörtgenler her çizimde
   * LİDER ekrandan ve her ekranın gerçek santim ölçüsünden hesaplanıyor
   * (bkz. alanOlcu.js grupDortgenleri). Lider nereye giderse grup onunla
   * gidiyor, dikiş hiç açılmıyor.
   *
   * Lider = grubun İLK üyesi. Grup tek parça taşındığı için bir üyeye
   * tıklamak lideri düzenlemeye alıyor; tek tek taşımak için "Ayır".
   * ───────────────────────────────────────────────────────────────────────
   */
  const [grup, setGrup] = useState(null)
  const [grupSecim, setGrupSecim] = useState([])
  /* Ekranlar her zaman açılı birleşiyor; şekil düğmeleri yalnızca açı yazıyor. */
  /* Tasarımın fareyle çevrilmiş açısı (derece); çift tıklama sıfırlıyor. */
  const [grupDonus, setGrupDonus] = useState({ yaw: 0, egim: 0 })
  const [grupTipi, setGrupTipi] = useState('acili')
  /* Sol panel sekmesi (bkz. SOL_PANEL_SEKMELI): 'ekran' ya da 'birlesim'. */
  const [panelSekme, setPanelSekme] = useState('ekran')
  const [grupAcisi, setGrupAcisi] = useState(180)
  /*
   * Kutunun KENDİ metni. Sayıdan ayrı tutuluyor, çünkü yazmaya başlayan
   * kullanıcı önce kutuyu boşaltıyor; boş metin sayı olarak geçersiz ama
   * kutuda bir an duruyor olmalı, yoksa yazmak mümkün olmuyor.
   */
  const [grupAciYazi, setGrupAciYazi] = useState('135')
  /*
   * L YERLEŞİMİNDE SOL KANADIN SÜTUN SAYISI.
   * null ise ekran L değil. Sağ kanat kalan sütunlar.
   */
  const [lSolCols, setLSolCols] = useState(null)
  /* Yerleşim panelinde girilen sol kanat sütunu — henüz uygulanmamış değer. */
  const [lSolSecim, setLSolSecim] = useState(1)
  /*
   * KÖŞE YÖNÜ: 'ice' oda köşesi (ortak kenar uzakta), 'disa' kolon köşesi
   * (ortak kenar en yakın nokta). Panelde seçiliyor, birleşimle saklanıyor.
   */
  const [lYonSecim, setLYonSecim] = useState('ice')
  /* Katlanan TEK ekranın (iç L) kendi yönü. */
  const [lYon, setLYon] = useState('ice')

  const [duzenlemede, setDuzenlemede] = useState(false)
  /*
   * ALANIN KENAR ÇİZGİLERİ — sekiz nokta, ikişerli dört çizgi.
   *
   * Köşelere sırayla tıklamak iki sebeple bırakıldı: sıra hatası dörtgeni
   * bozuyordu ve çoğu fotoğrafta köşenin kendisi görünmüyor (kadrajın
   * dışında, bir eşyanın arkasında ya da duvar orada bitmiyor). Kenar ise
   * neredeyse her zaman görünüyor.
   *
   * Köşeler buradan TÜRETİLİYOR (bkz. alanKenar.js) ve alanNokta'ya
   * yazılıyor; alanNokta hâlâ bütün ölçü ve çizim hesaplarının girdisi.
   * Çizgiler ayrıca saklanıyor ki kullanıcı sonradan uçlarını
   * sürükleyebilsin.
   */
  const [alanCizgi, setAlanCizgi] = useState([])
  /*
   * ───────────────────────────────────────────────────────────────────────
   * YERLEŞTİRMEDE DE KENARLARDAN KÖŞE.
   *
   * "Köşe görünmüyor — kenarlardan bul" yalnızca ALAN işaretleme akışında
   * vardı (alanCizgi). Ekranlar sırayla yerleştirilmeye başlayınca köşeler
   * artık yerNokta'da toplanıyor ve araç oraya hiç bağlanmamıştı: duvarın
   * köşesi bir kolonun arkasında kalıyorsa tıklanacak bir nokta yok,
   * kullanıcının elinde de bir çare kalmıyordu.
   *
   * Aynı araç, ayrı durum: çizgiler tuval pikselinde tutuluyor çünkü
   * yerNokta da öyle (alanNokta ise oran). İkisini tek durumda toplamak
   * koordinat uzaylarını karıştırırdı.
   * ───────────────────────────────────────────────────────────────────────
   */
  const [yerKenarKipi, setYerKenarKipi] = useState(false)
  const [yerCizgi, setYerCizgi] = useState([])
  /*
   * GÖRÜNMEYEN KÖŞEYİ BULMA — tek köşelik bir alt kip.
   *
   * Varsayılan yol dört köşeye tıklamak. Bir köşe görünmüyorsa (kadrajın
   * dışında, bir eşyanın arkasında ya da duvar orada bitmiyorsa) kullanıcı
   * "Köşe görünmüyor" diyor ve O KÖŞEDE BİRLEŞEN İKİ KENARI işaretliyor:
   * her kenarın görünen parçasından ikişer nokta. İki doğrunun kesişimi o
   * köşe oluyor, köşe listeye ekleniyor ve kip kapanıyor.
   *
   * Dört kenarı birden çizdirmek denenip bırakıldı: görünmeyen şey tek bir
   * köşe, dördünü birden çizdirmek görünen köşeleri de elden çıkarıyordu.
   */
  const [alanKenarKipi, setAlanKenarKipi] = useState(false)
  /* Kenar kipine girilirken silinen köşeler: "Vazgeç" onları geri koyuyor. */
  const kenarOncesiKoseRef = useRef(null)
  /*
   * ALANIN ÖLÇÜSÜ ELLE DÜZELTİLEBİLİYOR.
   *
   * Uygulama alanı perspektiften ölçüyor ama işaretleme birkaç santim
   * şaşabiliyor ve sonuç kabin sayısına yansıyor. Kullanıcı gerçek ölçüyü
   * biliyorsa doğrudan yazabilsin: dörtgen ŞEKLİ veriyor, bu sayı ÖLÇÜYÜ.
   * Perspektifle uğraşmak gerekmiyor — işaretlenen dörtgen aynen kalıyor,
   * yalnızca kaç santim olduğu değişiyor.
   *
   * Boş bırakılırsa ölçülen değer kullanılıyor.
   */
  const [alanElleEn, setAlanElleEn] = useState('')
  const [alanElleBoy, setAlanElleBoy] = useState('')
  /*
   * TASARIMIN ALAN İÇİNDEKİ YERİ — alanın birim karesinde merkez (0..1).
   *
   * Ekranın yeri artık piksel kaymasıyla değil, ALANIN KENDİ koordinatıyla
   * tutuluyor. Böylece sürükleme alanın dışına çıkamıyor: değer 0..1
   * aralığına sıkıştırılıyor, gerisini alanın homografisi hallediyor
   * (bkz. alanaYerlestir).
   */
  const [alanKonum, setAlanKonum] = useState({ u: 0.5, v: 0.5 })
  /* "Alana sığdır" basıldıysa ekran alanı dolduruyor; sürükleyince çıkıyor. */
  const [alanDoldur, setAlanDoldur] = useState(false)
  /* Tasarımın alan içindeki ölçüsü; sürükleme bunu koruyor (bkz. alanaYerlestir). */
  const [alanOlcek, setAlanOlcek] = useState(null)

  /*
   * L TİPİNDE YERLEŞİM: KÖŞE ÇİZGİSİ.
   *
   * Düz ekranda yerleşim bir ALAN — dikdörtgen ölçü kutusu kurulup tasarım
   * onun içine oturuyor. L'de yerleşimi belirleyen şey alan değil, ekranın
   * KIRILDIĞI yer: mekânın köşesi. Kullanıcı o köşenin üst ve alt ucunu
   * fotoğrafta işaretliyor, gerçek yüksekliğini yazıyor; L'nin dikişi tam
   * oraya, çizginin ortasına oturuyor.
   *
   * Noktalar 0..1 aralığında FOTOĞRAF koordinatında saklanıyor (referans
   * noktalarıyla aynı gerekçe: tuval pikseli pencereye bağlı).
   */
  const [lKoseNokta, setLKoseNokta] = useState([])
  const [lKoseKipi, setLKoseKipi] = useState(false)
  /*
   * KÖŞENİN TUVALDEKİ KAYMASI.
   *
   * Köşenin yeri ya işaretlenen çizgiden ya da önerilen alandan geliyor; ikisi
   * de bir başlangıç. Kullanıcı tasarımı fotoğrafta gözüyle oturtmak istiyor,
   * bu yüzden kanatlardan tutup taşıyabiliyor. Kayma TUVAL pikseli: ölçeğe ve
   * yazılan santimlere dokunmuyor, yalnızca dikişi yerinden oynatıyor.
   */
  const [lKoseKayma, setLKoseKayma] = useState({ x: 0, y: 0 })
  /*
   * KANATLARIN ELLE EĞİMİ — derece, her kanat için ayrı.
   *
   * Kanadın üst ve alt kenarının nerede buluşacağını fotoğraftan kestiriyoruz
   * (asal nokta, ufuk, izleme mesafesi). Bu kestirim her karede tutmuyor:
   * kamera eğik tutulmuşsa ya da fotoğraf kırpılmışsa kanat duvarın hattından
   * sapıyor ve kullanıcı "alttaki çizgiyle paralel değil" diyor. Bu iki sayı
   * o sapmayı gözle kapatıyor; hesabın yerine geçmiyor, üstüne biniyor.
   * Sıfırda hiçbir etkisi yok, yani varsayılan davranış değişmiyor.
   */
  const [lSolUst, setLSolUst] = useState(0)
  const [lSolAlt, setLSolAlt] = useState(0)
  const [lSagUst, setLSagUst] = useState(0)
  const [lSagAlt, setLSagAlt] = useState(0)
  /*
   * TAŞIMA VARSAYILAN OLARAK KÖŞEYE BAĞLI.
   *
   * Ekran işaretlenen köşeye oturuyor; fareyle her yöne serbest kayması
   * oturduğu köşeden kolayca koparıyordu. Varsayılan artık köşe çizgisi
   * BOYUNCA kaydırmak — yükseklik ayarı. Başka bir yere götürmek gerekiyorsa
   * taşıma tuşu açılıyor.
   */
  const [lTasimaSerbest, setLTasimaSerbest] = useState(false)
  /*
   * Bir dokunuş 2 derece, sınır ±45. Sınır boşuna geniş değil: kullanıcının
   * gönderdiği karede yüzün alt kenarı 1,6 eğimle inerken odanın zemin hattı
   * 0,22 ile iniyordu — aradaki fark 46 derece.
   */
  const EGIM_ADIM = 2
  const EGIM_SINIR = 45
  const [lKoseBoyCm, setLKoseBoyCm] = useState('')
  const [refMesaj, setRefMesaj] = useState(null)
  /*
   * Referans değişti ama kutu eski ölçekle kurulmuş. Kullanıcının yerleşimini
   * ve perspektifini silmemek için kutu KENDİLİĞİNDEN yeniden kurulmuyor;
   * bunun yerine uyarı gösteriliyor.
   */
  const [refEskidi, setRefEskidi] = useState(false)
  /*
   * KUTUYU KONUMLANDIRMA KİPİ.
   *
   * Kip AÇIKKEN kutu tutulabiliyor: gövdesinden taşınıyor, köşelerinden
   * perspektifi ayarlanıyor. Kip KAPALIYKEN kutu yalnızca soluk bir çerçeve
   * — ne gövdesi ne köşeleri tutulabiliyor.
   *
   * İkisini ayırmanın sebebi: tasarım göründükten sonra fotoğraf üzerindeki
   * sürükleme tasarımı taşıyor. Kutu da aynı anda tutulabilir olsaydı hangi
   * şeyin hareket ettiği belirsizdi ve kullanıcı tasarımı taşımak isterken
   * kutunun köşesini çekip AÇIYI bozabilirdi. Açı, kullanıcı bilerek
   * konumlandırma kipine girmeden değişmiyor.
   */
  /*
   * KUTU DÜZENLEME KİPİ: null (kapalı) | 'tasi' | 'eg'
   *
   * Tek bir "konumlandır" kipi vardı ve içinde her şey açıktı: kutuyu yerine
   * koyarken açısı, açısını verirken yeri kayıyordu. İkiye ayrıldı; hangi
   * işin yapıldığı belli ve öteki yanlışlıkla bozulamıyor.
   *
   * SİHİRBAZDA AYRIM YOK ('hepsi'). Orada kullanıcı kutuyu ilk kez kuruyor ve
   * tek bir adımda hem yerine koyması hem oturtması gerekiyor; ikiye bölmek
   * o adıma iki düğme daha eklemek olurdu. Ayrım, kurulmuş bir kutuyu sonradan
   * düzeltirken anlamlı — kazara bozmanın olduğu yer orası.
   */
  /*
   * DÜZLEM KİPİNDE KUTU ÖLÇÜLEN PERSPEKTİFTE Mİ?
   *
   * Dört köşe referansında perspektif ölçülüyor ve kutu o düzleme oturuyor.
   * Eğim düğmesi orada gizliydi — "ölçülmüş bir şeyi elle sıfırlamak yanlış"
   * gerekçesiyle. Ama kullanıcı bazen kutuyu düpedüz düz istiyor; düğmenin
   * hiç olmaması ona o seçeneği kapatıyordu.
   *
   * Artık düzlem kipinde de düğme var ve iki durum arasında gidip geliyor:
   * ölçülen perspektif (true) ↔ eksenlere paralel düz kutu (false).
   */
  const [duzlemeOtur, setDuzlemeOtur] = useState(true)
  const [kutuDuzen, setKutuDuzen] = useState(null)
  const kutuKipi = !!kutuDuzen
  /* Sağ paneldeki "Düzenle" bölümü açık mı? */
  const [duzenleAcik, setDuzenleAcik] = useState(false)
  /*
   * Kutu, referans çizgisinin eğiminde mi doğsun?
   *
   * İki noktadan çıkarılabilen tek açı bu (bkz. referansAcisi): düzlem içi
   * dönme. Duvarın yatay bir kenarı referans alındıysa kutu da o eğimde
   * doğuyor ve kullanıcının elle düzeltmesi gereken iş azalıyor.
   *
   * Kapatılabilir olması şart: köşegen bir mesafe referans alınırsa (örneğin
   * kataloğun köşeden köşeye uzunluğu) o eğim kutuyla ilgisiz olur.
   */
  const [refAciKullan, setRefAciKullan] = useState(true)
  /*
   * KUTUNUN DURUŞU — fareyle verilen perspektif.
   *
   * İki nokta referansı perspektif VERMİYOR; dört köşe referansı veriyor ama
   * her fotoğrafta işaretlenecek düzgün bir dikdörtgen yok. Arası burada:
   * kullanıcı kutunun turuncu tutamağını sürüklüyor, kutu çevriliyor.
   *
   * Açılar burada tutuluyor, dörtgende değil: dörtgen her seferinde bu
   * açılardan yeniden üretiliyor. Böylece sürüklemeler birikmiyor ve şekil
   * her zaman gerçek bir dikdörtgenin izdüşümü kalıyor (bkz. durusKutusu.js).
   */
  const [kutuDurus, setKutuDurus] = useState({ roll: 0, yaw: 0, pitch: 0 })
  /*
   * ÖLÇÜ SİHİRBAZI — kaçıncı adım (0 = kapalı).
   *
   * Dört iş tek blokta duruyordu ve sırası belli olmuyordu: noktaları
   * işaretle, uzunluğu yaz, kutuyu kur, kutuyu yerleştir. Artık her adım
   * sırası gelince fotoğrafın altında kendi kartında çıkıyor.
   *
   * Sağ panel yok olmadı: orada akışın ÖZETİ ve "baştan başla" duruyor, ki
   * sihirbazı kapatan kullanıcı sıkışmasın.
   */
  const [sihirbazAdim, setSihirbazAdim] = useState(0)
  /*
   * Kutu onaylandı mı. Onaydan sonra kutu EKRANDAN KALKMIYOR, yalnızca
   * soluyor: tasarımı taşırken duvarın nerede olduğunu görmek gerekiyor.
   * Önce onayla birlikte siliniyordu ve kullanıcı tasarımı kutusuz bir
   * fotoğrafta sürüklüyordu.
   */
  /*
   * TANITILAN DUVAR — kutu uygulandıktan sonra da saklanıyor.
   *
   * Amaç en baştan şuydu: nesne taramasına gerek kalmadan, yerleştirilecek
   * alanı kullanıcı kendi seçsin ve LED ekranın o duvarda nasıl duracağını
   * görsün. Kutu ölçeği kalibre edip kayboluyordu; duvarın KENDİSİ
   * unutuluyordu. Oysa asıl sorular duvarla ilgili: bu ekran bu duvara
   * sığar mı, kaç kabin girer.
   */
  const [duvarOlcu, setDuvarOlcu] = useState(null)
  /* Yerinde 3B katmanı gerçekten çizebildi mi (bkz. Mekan3D → onHazir). */
  const [uc3dHazir, setUc3dHazir] = useState(false)
  /*
   * Ekran kutusunun kapsayıcıdaki yeri (WallPreview ölçüyor). Fotoğraf
   * sınırı bununla uygulanıyor; hesapla bulmak mümkün değil çünkü duvar
   * kutusu kapsayıcının ortasında durmuyor.
   */
  /*
   * ÖLÇÜM DURUM OLARAK TUTULUYOR (ref değil).
   *
   * Ref'e yazmak yeniden çizim tetiklemiyor. Ölçüm geldiğinde o çizim çoktan
   * eski varsayımla yapılmış oluyordu ve düzeltilmiş başnokta hiçbir zaman
   * kullanılmıyordu — tasarım bu yüzden fotoğrafın solunda kalıyordu.
   *
   * Döngü riski yok: aynı değer ikinci kez geldiğinde yarım pikselin
   * altındaki fark yok sayılıp durum güncellenmiyor.
   */
  /*
   * ÇİZİM DÜZELTMESİ — varsayım değil, ölçüm.
   *
   * Tasarımın hangi başnoktaya göre çizildiğini hesapla bulmaya çalıştım ve
   * tutturamadım; tasarım fotoğrafın dışında kalmaya devam etti. Bu yüzden
   * yöntem değişti: ekranın GERÇEKTE düştüğü yer ölçülüyor, olması gereken
   * yerle farkı alınıyor ve bu fark bir sonraki çizimde kapatılıyor.
   *
   * Döngü olmuyor çünkü fark kapandıkça sıfıra gidiyor; yarım pikselin
   * altındaki fark yok sayılıyor.
   */
  const [cizimDuzeltme, setCizimDuzeltme] = useState({ x: 0, y: 0 })
  /* koseTuval, olması gereken sol üst köşeyi buraya yazıyor (tuval koordinatı). */
  const beklenenKoseRef = useRef(null)
  /* Kaç kez düzeltme denendi — sonsuz döngüye karşı emniyet. */
  const duzeltmeSayaciRef = useRef(0)
  const ekranKutuYeriniYaz = (y) => {
    if (!y) return
    const beklenen = beklenenKoseRef.current
    const ana = tuvalRef.current?.getBoundingClientRect()
    if (!beklenen || !ana) return
    const gercekX = y.sol - ana.left
    const gercekY = y.ust - ana.top
    const dx = beklenen.x - gercekX
    const dy = beklenen.y - gercekY
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return
    /*
     * GÜVENLİK SINIRI. Düzeltme normalde tek adımda kapanır. Kapanmıyorsa
     * ölçüm ile çizim aynı şeyi göstermiyor demektir; sonsuza kadar
     * denemektense durup olduğu gibi bırakmak doğru.
     */
    if (!(Math.abs(dx) < 20000) || !(Math.abs(dy) < 20000)) return
    duzeltmeSayaciRef.current += 1
    if (duzeltmeSayaciRef.current > 8) return
    setCizimDuzeltme((e) => ({ x: e.x + dx, y: e.y + dy }))
  }

  /*
   * ELLE YAPILAN DÜZENLEMEYİ BIRAK.
   *
   * elleKose TUVAL PİKSELİ cinsinden mutlak bir dörtgen ve çizimde her şeyin
   * ÖNÜNDE geliyor: doluysa hedef yüzey, yerleşim önerisi, hatta fotoğrafın
   * kendisi dikkate alınmıyor. Hiçbir yerde temizlenmediği için bir kez köşe
   * ayarına dokunan kullanıcı o dörtgene kilitleniyordu:
   *
   *   • fotoğraf değişince eski dörtgen yeni fotoğrafın üstünde — hatta
   *     dışında — asılı kalıyordu (düz duran bir laptop ekranının yanında
   *     havada duran eğik tasarım tam olarak buydu);
   *   • önerilen yerlerden birine tıklamak hiçbir şeyi değiştirmiyordu,
   *     çünkü elle dörtgen her zaman kazanıyordu. "Yerleşimlerde fark yok"
   *     denmesinin sebeplerinden biri de bu.
   *
   * Bu yüzden yeni bir fotoğraf ya da yeni bir yerleşim kararı elle
   * düzenlemeyi sıfırlıyor: köşe ayarı yalnızca o yerleşime ait.
   */
  const elleDuzenlemeyiBirak = () => {
    setElleKose(null)
    setKilitliKose([])
    setElleAci({ yaw: 0, tilt: 0 })
  }
  /*
   * ADAY KARELER — fotoğrafta yerleştirmeye uygun bulunan yüzeyler.
   * Tek bir tahmine mahkûm kalmamak için hepsi gösteriliyor; kullanıcı
   * birine tıklayınca tasarım oraya oturuyor (bkz. adayYuzeyler.js).
   */
  const [adaylar, setAdaylar] = useState([])
  const [adayKipi, setAdayKipi] = useState(false)
  /* Kiosk ayakları — duvara asılan ekranda ayak olmaz, kapatılabiliyor. */
  /*
   * Kiosk ayagi VARSAYILAN OLARAK YOK. Ekranlarin cogu duvara ya da bir
   * panoya montelidir; ayak isteyen tek dugmeyle ekliyor.
   */
  /*
   * KIOSK TİPİ: duvar | totem | ciftAyak | askili
   * Varsayılan duvara monte — ekranların çoğu öyle kuruluyor ve gövde
   * çizmemek en az varsayım içeren seçenek.
   */
  /*
   * SEÇİLİ KİOSK MODELİ.
   *
   * Listede fotoğrafı gönderilen üç ürün var (bkz. kioskModelleri.js);
   * varsayılan en yalını. Eski kayıtlardaki katalog kodları artık
   * karşılıksız: kioskModeli bulamadığında ilk modele düşüyor.
   */
  const [kioskKod, setKioskKod] = useState('totem-ince')
  const kioskModel = kioskModeli(kioskKod)
  /*
   * KİOSK GÖVDESİ ÇİZİLSİN Mİ?
   *
   * Ekran kimi zaman doğrudan duvara/panoya monteli gösteriliyor, kimi zaman
   * bir kiosk gövdesiyle. Tip listesi ancak gövde varken anlamlı; kapalıyken
   * gizleniyor ki panel gereksiz seçenekle dolmasın.
   */
  /* Varsayılan: gövde YOK — ekranların çoğu duvara/panoya monteli. */
  const [kioskVar, setKioskVar] = useState(false)
  /*
   * MEKÂNDA ORTALAMA İŞLEVİNİN KÖPRÜSÜ.
   *
   * Kiosk seçilince tasarımın duvarın ortasına dönmesi gerekiyor, ama
   * ortalama useSurukleme’den geliyor ve o kanca çizim ölçeğine bağlı
   * olduğu için dosyanın çok aşağısında kuruluyor. Köprü bir ref: kanca
   * kurulduğunda içine yazılıyor, kiosk seçimi de oradan çağırıyor.
   */
  const ortalaRef = useRef(null)
  /* Her ekranın en son hesaplanmış içerik dilimi (bkz. bolunmusDilimler). */
  const sonDilimRef = useRef({})
  /*
   * Konan dörtgenler ve en son görülen oranlar — tanımları aşağıdaydı,
   * bölünmüş içerik hesabı (bolunmusDilimler) onlardan ÖNCE çalışıyor.
   * Açıklamaları kendi kullanım yerlerinde duruyor.
   */
  const yerKoseRef = useRef({})
  const sonOranRef = useRef({})
  /*
   * KİOSKTAN ÖNCEKİ DUVAR ÖLÇÜSÜ.
   *
   * Kiosk seçilince duvar kioskun dış ölçüsüne kuruluyor (0,82 × 2,00
   * gibi). LED modeline dönünce o ölçü olduğu gibi kalıyordu: kullanıcı
   * hiç dokunmadığı duvarı bir anda kiosk boyunda buluyordu. Kiosktan
   * önceki ölçü burada duruyor ve çıkışta geri yazılıyor.
   */
  const kiosktanOnceDuvar = useRef(null)
  /* Yere basan tipler: dikey yerleşimde zemine oturma bunlara uygulanıyor. */
  const ayakVar = !!kioskModel?.zemin
  /*
   * İZLEME MESAFESİ — mekânda ekrana kaç metreden bakıldığı.
   *
   * null = kullanıcı dokunmadı; o zaman modelin/tasarımın kendi ÖNERİLEN
   * mesafesi kullanılır (viewingDistance.js — modeldeki değer ya da
   * pitch × 2,5 ile köşegenin büyüğü). Kullanıcı değiştirdiği anda kendi
   * değeri geçerli olur; model veya ölçü değişse bile ona dokunulmaz.
   */
  const [izlemeM, setIzlemeM] = useState(null)
  const ozelDosyaRef = useRef(null)
  const [arAcik, setArAcik] = useState(false)
  const [scene3dOpen, setScene3dOpen] = useState(false)
  /*
   * KENDİ MEKÂNINDA DENE — fotoğraftan eksen çıkaran yeni yol.
   * Sonuç ayrı pencereden dönüyor; uygulanması tuval ölçüsünü
   * beklediği için bir ref üzerinden kuyruğa alınıyor.
   */
  const [mekanDeneAcik, setMekanDeneAcik] = useState(false)
  const [sanalMekanAcik, setSanalMekanAcik] = useState(false)
  const mekanDeneSonucRef = useRef(null)
  const mekanDeneKoseRef = useRef(null)
  const [wizardOpen, setWizardOpen] = useState(false)
  /*
   * TELEFON YATAY: hangi panel açık ('sol' | 'sag' | null).
   * Yatay ve alçak ekranda paneller tasarımın üstüne açılıyor; başka
   * boyutlarda bu durumun hiçbir etkisi yok (bkz. index.css .yatay-panel).
   */
  /*
   * Yatayda yalnızca SAĞ panel (Mekân) üste kayıyor; sol panel artık
   * düzenin kendi sütunu, hep açık (bkz. index.css .yatay-panel-model).
   */
  const [yatayPanel, setYatayPanel] = useState(null)
  /*
   * Ekran, sahne seçiliyse mekânın DUVARI kadar yer kaplar; tuvalin tamamını
   * değil. Bunun için tuvalin canlı ölçüsü gerekiyor — pencere büyüyünce
   * duvarın yeri de değişiyor.
   */
  const tuvalRef = useRef(null)
  const [tuvalBoyut, setTuvalBoyut] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = tuvalRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => {
      const r = e.contentRect
      setTuvalBoyut({ w: r.width, h: r.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /*
   * ÇİZİM DÜZELTMESİ YERLEŞİM DEĞİŞİNCE BAŞTAN ÖĞRENİLİR.
   *
   * Tuval ölçüsü de sıfırlıyor: dar/geniş görünüm arasında geçerken
   * yerleşim farkı değişiyor ve düzeltmenin yeniden yakınsaması gerekiyor;
   * sayaç tükenmişse ekran yeni görünümde kaymış kalıyordu.
   *
   * BURADA DURUYOR, YUKARIDA DEĞİL: bağımlılık dizisi tuvalBoyut'u okuyor
   * ve o birkaç satır AŞAĞIDA tanımlıydı. Bir const'u tanımlanmadan okumak
   * çalışma anında hata verir (TDZ) — uygulama açılır açılmaz hata ekranına
   * düşüyordu. Aynı tuzağa bu dosyada daha önce de düşüldü; bağımlılık
   * dizisine bir state eklerken tanımının ÜSTTE olduğu doğrulanmalı.
   */
  useEffect(() => {
    duzeltmeSayaciRef.current = 0
  }, [hedefKose, scene, ozelSahne, tuvalBoyut.w, tuvalBoyut.h])
  const panoSahne = scene === PANO_ID
  const [cizimOlcek, setCizimOlcek] = useState(null)
  const [content, setContent] = useState('led') // led | photo | sample(video) | video | none | upload
  const [contentUrl, setContentUrl] = useState(null)
  /*
   * İÇERİK HAVUZU — bir kez yüklenir, her ekranda kullanılır.
   *
   * Önceden yüklenen dosya doğrudan o anki ekranın içeriği oluyordu ve
   * başka bir ekranda kullanmak için yeniden yüklemek gerekiyordu; üstelik
   * yeni yükleme eskisinin blob adresini serbest bırakıyordu, yani ilk
   * ekranın görseli sessizce ölüyordu. Artık yüklenen havuza giriyor,
   * ekranlar havuzdan seçiyor ve hiçbir adres kendiliğinden bırakılmıyor.
   */
  const [icerikHavuzu, setIcerikHavuzu] = useState([])
  /*
   * "Bölünmüş": bu ekran içeriği, aynı içeriği bölünmüş seçen ÖTEKİ
   * ekranlarla paylaşıyor (bkz. icerikBolme.js). Tek başınaysa etkisi yok.
   */
  /* Havuza yükleme: görsel ve video tek düğmeden geçiyor. */
  const havuzInputRef = useRef(null)
  // Adım adım akış: 1 Model · 2 Duvar · 3 Ekran · 4 İçerik
  const [chatOpen, setChatOpen] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)

  // API verisi varsa onu, yoksa örnek veriyi kullan
  const displayCabinets = cabinets.length > 0 ? cabinets : SAMPLE_CABINETS

  /*
   * SEÇİLİ MODEL SUNUCU LİSTESİNE BAĞLANIYOR.
   *
   * Liste gelmeden seçilmiş (örnek listeden) ya da yönetimde kimliği
   * değişmiş bir model, liste gelince aynı koddaki güncel kayıtla
   * değiştiriliyor. Böylece donanım önizlemesi doğru kimlikle soruluyor.
   */
  useEffect(() => {
    if (cabinetsLoading || cabinets.length === 0 || !selectedModel) return
    if (cabinets.some((c) => c.id === selectedModel.id)) return
    const guncel = selectedModel.modelCode && cabinets.find((c) => c.modelCode === selectedModel.modelCode)
    if (guncel) setSelectedModel(guncel)
  }, [cabinets, cabinetsLoading, selectedModel])

  /*
   * ══════════════ TASARIM TASLAĞI: GERİ TUŞU ve "DÜZENLE" ══════════════
   *
   * İki ayrı ihtiyaç, tek mekanizma (bkz. tasarimTaslagi.js):
   *
   *   • GERİ TUŞU. Telefonda geri tuşuna basıp dönünce sayfa baştan
   *     kuruluyor ve kurulan tasarım kayboluyordu. Taslak her değişiklikte
   *     sessionStorage'a yazılıyor, açılışta geri okunuyor.
   *     SAYFA YENİLENDİĞİNDE ise bilerek sıfırlanıyor — istenen davranış bu.
   *
   *   • "TEKLİFLERİM → DÜZENLE". Kontrol Merkezi teklifin tasarımını bir
   *     kutuya bırakıp konfigüratöre yönlendiriyor; burada alınıp yükleniyor.
   *     Bu, geri tuşu taslağından ÖNCE gelir: kullanıcı açıkça o teklifi
   *     açmak istemiştir.
   */
  const bekleyenTaslakRef = useRef(undefined)
  if (bekleyenTaslakRef.current === undefined) {
    const duzenle = duzenlemeyiAl()
    if (duzenle) {
      bekleyenTaslakRef.current = duzenle
    } else {
      /*
       * SESSİZ GERİ YÜKLEME YOK.
       *
       * Sayfa her yeniden açılışta sıfırdan, model seçiminden başlıyor.
       * Üzerinde çalışılan bir düzen varken çıkmak isteyen kullanıcıyı
       * tarayıcının kendi uyarısı durduruyor (bkz. ayrılma uyarısı);
       * uyarıya rağmen çıktıysa karar onundur, eski düzen geri
       * getirilmiyor.
       */
      taslagiSil()
      bekleyenTaslakRef.current = null
    }
  }
  const [taslakUyari, setTaslakUyari] = useState(null)
  /*
   * TARAYICI KAYDINDAN GERİ YÜKLEME (bkz. fotoDeposu.js).
   *
   * IndexedDB okuması eşzamansız; taslak ilk çizimde hazır olmuyor. Kayıt
   * gelince bekleyen taslağa yazılıp sayaç artırılıyor, böylece yukarıdaki
   * efekt yeniden çalışıp tasarımı kuruyor. Fotoğrafın kendisi o işin
   * sonunda geri yükleniyor.
   */
  const mekanGeriRef = useRef(null)
  const mekaniGeriYukleRef = useRef(null)
  const [taslakTetik, setTaslakTetik] = useState(0)
  /* Köşeler oran olarak saklanıyor; tuval ölçüsü bilinince piksele çevriliyor. */
  const elleKoseOranRef = useRef(null)
  /*
   * AÇILIŞTA TASARIM GERİ GELMİYOR, ESKİ KAYIT SİLİNİYOR.
   *
   * Fotoğraf, referans, yerleşim ve tasarımın tamamı tarayıcı kaydında
   * (IndexedDB) duruyor ve sayfa her açılışta geri yükleniyordu: kullanıcı
   * yeni bir işe başlamak istediğinde önceki tasarımın karşısına çıkıyor,
   * temizlemek için "Sıfırla" demek zorunda kalıyordu. Sayfa artık her
   * zaman BOŞ tasarımla açılıyor; daha önce yazılmış kayıt da bir kereye
   * mahsus siliniyor.
   *
   * Giriş oturumu, tema ve dil ayrı anahtarlarda (localStorage) duruyor,
   * onlara dokunulmuyor. "Tekliflerim → Düzenle" de etkilenmiyor: o
   * tasarımı kayıttan değil, açıkça verilen kutudan alıyor
   * (bkz. duzenlemeyiAl).
   */
  useEffect(() => {
    mekaniSil()
  }, [])

  /*
   * Model NESNESİ taslakta durmuyor, yalnızca kodu duruyor: kabin listesi
   * sunucudan geliyor ve fiyat/ölçü gibi alanları değişebilir. Bu yüzden
   * yükleme, liste hazır olana kadar bekler ve modeli GÜNCEL listeden çözer.
   */
  useEffect(() => {
    const t = bekleyenTaslakRef.current
    if (!t) return
    /*
     * LİSTE GELMEDEN EŞLEŞTİRME YOK.
     *
     * Liste yüklenirken displayCabinets yerleşik örnek listeye düşüyor.
     * Taslak o anda örnek bir modelle (DEMO-…) eşleşiyordu; sunucu o
     * kimliği tanımadığı için "kabin veya modül modeli bulunamadı" bandı
     * çıkıyor, taslak da aynı modelle yeniden kaydedildiği için bant her
     * açılışta geri geliyordu.
     */
    if (cabinetsLoading) return
    const model =
      displayCabinets.find((m) => m.modelCode && m.modelCode === t.modelCode) ||
      displayCabinets.find((m) => m.id === t.modelId)
    if (!model) {
      // Liste henüz gelmemiş olabilir; gelmiş ve model yoksa taslak ölüdür.
      if (cabinetsLoading) return
      bekleyenTaslakRef.current = null
      taslagiSil()
      setTaslakUyari(t.modelCode ? `${t.modelCode} artık listede yok.` : null)
      return
    }
    bekleyenTaslakRef.current = null

    // Geri yüklenen tasarım BAŞKA bir çalışma: bu oturumda toplanmış kareler
    // ona ait değil.
    kareleriTemizle()
    setSelectedModel(model)
    setWidth(t.width ?? 0)
    setHeight(t.height ?? 0)
    setCols(t.cols ?? 1)
    setRows(t.rows ?? 1)
    setScreenType(t.screenType ?? 'flat')
    setOrientation(t.orientation ?? 'landscape')
    setCurveAmount(t.curveAmount ?? 60)
    setResolution(t.resolution ?? 'FHD')
    setSboxRedundancy(t.sboxRedundancy ?? 'no')
    setHasMiniPc(t.hasMiniPc === true ? true : t.hasMiniPc === false ? false : null)
    setScene(t.scene ?? 'none')
    setSabitEkranlar(taslakEkranlari(t))
    setAktifDuvar(t.aktifDuvar?.en > 0 ? t.aktifDuvar : null)
    setLSolCols(t.lSolCols ?? null)
    setLYon(t.lYon ?? 'ice')
    /*
     * KİMLİK VE SIRA GERİ GELİYOR.
     *
     * Elde duran ekran yeni bir kimlikle doğuyordu; birleşim üyelerini
     * kimlikle anlattığı için o düzen bir daha kurulamıyordu. Sıra da
     * yazılmayınca 1'e düşüyor ve listede iki tane "1. ekran" oluyordu.
     */
    if (t.aktifEkranId) setAktifEkranId(t.aktifEkranId)
    setAktifSira(t.aktifSira ?? 1)
    if (t.grup && Array.isArray(t.grup.uyeler) && t.grup.uyeler.length > 1) {
      setGrup(t.grup)
      setGrupSecim(t.grup.uyeler)
      if (t.grup.tip) setGrupTipi(t.grup.tip)
      if (t.grup.aci > 0) {
        setGrupAcisi(t.grup.aci)
        setGrupAciYazi(String(t.grup.aci))
      }
      if (t.grup.lYon) setLYonSecim(t.grup.lYon)
    }
    if (Array.isArray(t.icerikGruplari)) setIcerikGruplari(t.icerikGruplari)
    setContent(t.content ?? 'led')
    // Yüklenen görsel/video geri gelemez (blob adresi ölmüştür) — söyle.
    if (t.icerikDustu) setTaslakUyari('Yüklediğiniz görsel/video geri yüklenemedi; içerik LED yüzeye alındı.')
    setSourceQuoteId(t.sourceQuoteId ?? null)
    setSourceQuoteStatus(t.sourceQuoteStatus ?? null)
    setSourceQuoteRevision(t.sourceQuoteRevision ?? null)
    setConfirmAcceptedRevision(false)
    kampanyaTaslakRef.current = {
      rewardOptionId: t.rewardOptionId ?? null,
      previousTierId: t.previousTierId ?? null,
    }
    /*
     * TASARIM KURULDU, SIRA FOTOĞRAFTA.
     *
     * Tarayıcı kaydından geliniyorsa fotoğraf, referans ve yerleşim de
     * geri yükleniyor — ama ancak ekranlar yerine oturduktan SONRA:
     * yerleşim ekran kimliklerine bağlı (bkz. mekaniGeriYukleRef).
     */
    if (mekanGeriRef.current) {
      const kayit = mekanGeriRef.current
      mekanGeriRef.current = null
      mekaniGeriYukleRef.current?.(kayit)
    }
  }, [displayCabinets, cabinetsLoading, taslakTetik])


  /*
   * DEĞİŞTİR = ÖNCE ONAY, SONRA PENCERE.
   *
   * Ekranların silineceği, pencere açılmadan ÖNCE söyleniyor: kullanıcı
   * listeyi gezip bir model seçtikten sonra "ekranlarım gitti" demesin.
   * Vazgeçilirse hiçbir şeye dokunulmuyor.
   */
  const modeliDegistir = () => {
    setSoru({
      baslik: t('model.onayBaslik'),
      metin: t('model.onayMetin'),
      onayEtiketi: t('model.devam'),
      yap: () => setModalOpen(true),
    })
  }

  /*
   * ═══════════════════════════════════════════════════════════════════════
   * MODEL SEÇME EKRANINDAN KİOSK SEÇİLDİ.
   *
   * Kabin seçmekten farkı: kiosk bitmiş bir ürün, kurulacak bir tasarımı
   * yok. Burada yapılan iş, seçilen kiosku sahneye koymak ve ekranını
   * kioskun KENDİ ölçüsüne getirmek.
   *
   * EKRAN ÖLÇÜSÜ GÖVDEDEN TÜRÜYOR. Tablodaki şekil ekranın birim karesine
   * göre yazılı; gövdenin gerçek eni biliniyorsa ekranınki de biliniyor
   * (bkz. kioskEkranOlcusu). O santimler, eldeki kabinin ölçüsüne bölünüp
   * sütun/satıra çevriliyor: çizim kioskun gerçek oranında çıkıyor.
   *
   * MEKÂN GEREKİYORSA DEĞİŞTİRİLİYOR. Kiosk gövdesi yalnızca zemini belli
   * sahnelerde çiziliyor (AVM, dış mekân, kendi fotoğrafın). Kullanıcı
   * mekânsız bir görünümdeyken kiosk seçerse ekranda hiçbir şey
   * değişmeyecekti; o durumda AVM koridoruna geçiliyor ki seçtiği ürünü
   * görsün. Zaten kiosk çizilen bir mekândaysa mekânına dokunulmuyor.
   * ═══════════════════════════════════════════════════════════════════════
   */
  const kioskSec = (kod) => {
    const m = kioskModeli(kod)
    if (!m) return
    /* İlk kiosk seçiminde duvarın o anki ölçüsü saklanıyor. */
    if (!kioskVar && !kiosktanOnceDuvar.current) {
      kiosktanOnceDuvar.current = { en: width, boy: height }
    }
    setKioskKod(m.kod)
    setKioskVar(true)
    /*
     * KİOSKUN EKRANI DA BİR PANELDEN ÇİZİLİYOR.
     *
     * Uygulamanın bütün akışı "önce model seç"e bağlı: model yokken panel
     * "Önce model seçin" diyor ve hiçbir şey çizilmiyor. Kiosk seçmek de
     * bir ürün seçmek olduğu için akışın oradan devam etmesi gerekiyor.
     *
     * Kullanıcı daha önce bir model seçtiyse ona dokunulmuyor; seçmediyse
     * listedeki ilk ürün alınıyor. Kiosk gövdesinin ölçüsü zaten kendi
     * tablosundan geliyor, panel yalnızca ekranın dokusunu veriyor.
     */
    const kaynak = selectedModel || cabinets?.[0] || previewModel
    if (!selectedModel && cabinets?.[0]) setSelectedModel(cabinets[0])
    /*
     * KİOSKTA TEK EKRAN VAR.
     *
     * Elde üç ekranlı bir dizi varken kiosk seçilirse üçü birden tek
     * gövdenin içine çiziliyordu. Kiosk bitmiş bir ürün: ekranı bir
     * tane ve ölçüsü gövdeden geliyor.
     */
    setSabitEkranlar([])
    setAktifEkranId(null)
    setAktifSira(1)
    setGrup(null)
    setGrupSecim([])
    const sinir = govdeSinirlari(m)
    const olcu = kioskEkranOlcusu(m, sinir)
    const kw = (kaynak?.widthMm || 500) / 10
    const kh = (kaynak?.heightMm || 500) / 10
    let sutun = cols
    let satir = rows
    if (olcu && kw > 0 && kh > 0) {
      setOrientation('landscape')
      /*
       * EN YAKIN KABİN SAYISI — aşağı değil.
       *
       * Sütun sayısı aşağı yuvarlanıyordu ("ekran gövdenin dışına
       * taşmasın" diye). Gövde ekrandan türediği için taşma diye bir şey
       * yok; aşağı yuvarlama yalnızca ürünü inceltiyordu: 53 cm lik bir
       * totem ekranı 32 cm lik kabinle 1 sütuna düşüyor ve kiosk 68 cm
       * yerine 41 cm genişliğinde çiziliyordu.
       *
       * En yakına yuvarlayınca çizilen ürün gerçek ölçüsüne en yakın
       * kabin düzeniyle kuruluyor; duvar da (aşağıda) o düzene göre
       * hesaplandığı için ikisi birbirini tutuyor.
       */
      sutun = Math.max(1, Math.min(EN_COK_KABIN_EKSEN, Math.round(olcu.enCm / kw)))
      satir = Math.max(1, Math.min(EN_COK_KABIN_EKSEN, Math.round(olcu.boyCm / kh)))
      setCols(sutun)
      setRows(satir)
    }
    /*
     * ═════════════════════════════════════════════════════════════════
     * DUVAR = KİOSKUN TAM ÖLÇÜSÜ.
     *
     * Duvar kioskun katalog ölçüsüne kuruluyordu; kabin sayısı tam sayıya
     * yuvarlandığı için gerçekte çizilen gövde ondan biraz küçük ya da
     * büyük çıkıyor ve ya duvarda boşluk kalıyor ya da "tasarım duvardan
     * büyük" uyarısı duruyordu.
     *
     * Ölçü artık yuvarlamadan SONRA hesaplanıyor: seçilen kabin sayısıyla
     * çizilecek ekranın boyu, gövde katlarıyla çarpılıyor. Kiosk duvarı
     * tam dolduruyor, ortalama da (aşağıda) onu tam ortaya koyuyor.
     * ═════════════════════════════════════════════════════════════════
     */
    const enKat = Math.max(1, sinir.sagE - sinir.solE)
    const boyKat = Math.max(1, sinir.altE - sinir.ustE)
    const yukari = (metre) => Math.ceil(metre * 100) / 100
    const enM = yukari(((sutun * kw) / 100) * enKat)
    const boyM = yukari(((satir * kh) / 100) * boyKat)
    if (enM > 0 && boyM > 0) {
      setWidth(enM)
      setHeight(boyM)
    }
    /*
     * İLK GELİŞTE TASARIM ORTADA VE GERÇEK ÖLÇEĞİNDE.
     *
     * Elle taşıma kayması önceki üründen kalıyor, izleme mesafesi de
     * kullanıcı bir kez dokunduysa kilitli kalıyordu: yeni seçilen kiosk
     * mekânın bir kenarında ve olduğundan küçük açılıyordu.
     */
    ortalaRef.current?.()
    setIzlemeM(null)
    if (!sahneBul(scene)?.kiosk && scene !== 'ozel') setScene(AVM_FOTO_YENI ? 'avm-foto' : 'avm')
  }

  const handleChoose = (model) => {
    /* Kiosk sekmesinden gelen seçim: kabin değil, bitmiş ürün. */
    if (model?.kioskKod) {
      kioskSec(model.kioskKod)
      return
    }
    /*
     * KABİN SEÇMEK KİOSKTAN ÇIKMAKTIR.
     *
     * Kiosk kipindeyken panelin yarısı gizleniyor (tek ürün, tek ekran).
     * Kullanıcı Kabin sekmesinden bir ürün seçtiyse artık kiosk değil bir
     * ekran kuruyor demektir; gövde açık kalsaydı panel kilitli kalıyor ve
     * geri dönüş yolu bulunmuyordu.
     */
    setKioskVar(false)
    /* Duvar, kiosktan önceki ölçüsüne dönüyor. */
    if (kiosktanOnceDuvar.current) {
      setWidth(kiosktanOnceDuvar.current.en)
      setHeight(kiosktanOnceDuvar.current.boy)
      kiosktanOnceDuvar.current = null
    }
    // Başka bir modele geçmek, tasarımı baştan kurmak demek: eldeki kareler
    // artık gösterilmeyen bir ürünün fotoğrafı. Aynı model yeniden seçilirse
    // kareler durur (yanlışlıkla aynı satıra tıklamak çalışmayı silmesin).
    if (model?.id !== selectedModel?.id) {
      kareleriTemizle()
      /*
       * EKRANLAR DA SIFIRLANIYOR, DUVAR ÖLÇÜSÜ KALIYOR.
       *
       * Kabin başka bir ürünün kabini: eldeki ekranların sütun/satır
       * sayısı, birleşimi ve grubu o eski kabine göre kurulmuştu ve yeni
       * modelde başka bir ölçüye denk geliyordu. Ekranlar ve gruplar
       * temizleniyor, DUVARIN eni ve boyu olduğu gibi duruyor: duvar
       * modelden bağımsız, mekânın kendi ölçüsü.
       */
      setSabitEkranlar([])
      setAktifEkranId(null)
      setAktifSira(1)
      setGrup(null)
      setGrupSecim([])
    }
    setSelectedModel(model)
    setWidth((w) => w || 1)
    setHeight((h) => h || 1)
    // Ekran her zaman TEK kabinle (standart 320 × 160 × 100 mm) açılır.
    // Model değiştirilse bile önceki sütun/satır sayısı taşınmaz.
    setCols(1)
    setRows(1)
  }

  /*
   * Video Yükle: bilgisayardan video seç.
   *
   * Görselden farkı: base64'e çevrilmez. Video dosyaları büyük olduğu için
   * base64 hem belleği şişirir hem yavaştır; bunun yerine tarayıcıda geçici
   * bir blob adresi üretilir. Eski adres, bellekte kalmasın diye serbest bırakılır.
   */
  const handleVideoFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // aynı dosya tekrar seçilebilsin
    if (!file) return
    if (!VIDEO_TYPES.includes(file.type)) {
      uyar(t('content.errVideoFormat'))
      return
    }
    if (file.size > VIDEO_MAX_MB * 1024 * 1024) {
      uyar(t('content.errVideoSize'))
      return
    }
    /* Havuza giriyor: eski adres başka bir ekranda kullanılıyor olabilir. */
    /* Aynı dosya yeniden seçildiyse havuzdakini kullan: aynı görsel birikmesin. */
    const imza = file.name + '|' + file.size + '|' + file.lastModified
    const varOlan = icerikHavuzu.find((x) => x.imza === imza)
    if (varOlan) {
      setContentUrl(varOlan.url)
      setContent('video')
      return
    }
    const adres = URL.createObjectURL(file)
    setIcerikHavuzu((l) => [
      ...l,
      { id: 'y' + Date.now() + '-' + l.length, ad: file.name, tip: 'video', url: adres, imza },
    ])
    setContentUrl(adres)
    setContent('video')
  }

  // Resim Yükle: bilgisayardan görsel seç
  const handleFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // aynı dosya tekrar seçilebilsin
    if (!file) return
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      uyar(t('content.errFormat'))
      return
    }
    if (file.size > IMAGE_MAX_MB * 1024 * 1024) {
      uyar(t('content.errSize'))
      return
    }
    /*
     * Blob adresi, base64 değil.
     *
     * Eskiden dosya FileReader ile data URL'e çevriliyordu; base64 dosyayı
     * ~%37 büyütür ve tamamı bir dize olarak React durumunda tutulur. 3 MB'da
     * bunun bedeli görünmezdi, 60 MB'da sekmeyi zorlar. Blob adresi ise yalnızca
     * bir işaretçi; dosya diskte kalır, tarayıcı gerektiği kadarını okur.
     * Video zaten böyle çalışıyordu, görsel de artık aynı yolu kullanıyor.
     */
    /* Aynı dosya yeniden seçildiyse havuzdakini kullan: aynı görsel birikmesin. */
    const imza = file.name + '|' + file.size + '|' + file.lastModified
    const varOlan = icerikHavuzu.find((x) => x.imza === imza)
    if (varOlan) {
      setContentUrl(varOlan.url)
      setContent('upload')
      return
    }
    const adres = URL.createObjectURL(file)
    setIcerikHavuzu((l) => [
      ...l,
      { id: 'y' + Date.now() + '-' + l.length, ad: file.name, tip: 'gorsel', url: adres, imza },
    ])
    setContentUrl(adres)
    setContent('upload')
  }

  /*
   * MEKÂN FOTOĞRAFI SEÇİLDİ.
   *
   * Görsel yüklendikten sonra yüzey bulucu çalışıyor ve ekranın oturacağı
   * yer öneriliyor (bkz. ozelMekan.js). Kullanıcı beğenmezse sürükleyerek
   * taşıyabiliyor; ölçek de "bu alan kaç metre" ile elinde.
   */
  const mekanFotoSecildi = (e) => {
    const dosya = e.target.files?.[0]
    e.target.value = ''
    if (!dosya) return
    if (!MEKAN_TURLERI.includes(dosya.type)) {
      uyar(t('scene.customErr'))
      return
    }
    if (dosya.size > MEKAN_EN_COK_MB * 1024 * 1024) {
      uyar(t('content.errSize'))
      return
    }
    const url = URL.createObjectURL(dosya)
    const gorsel = new Image()
    gorsel.onload = async () => {
      ozelSahneGorsel.current = gorsel
      setOzelInceleniyor(true)
      setOzelUyari(null)
      /*
       * YENİ FOTOĞRAF = YENİ ÖLÇEK.
       *
       * Eski referans buraya ait değil ve ondan türeyen hiçbir şey de öyle:
       * ölçü kutusu, köşe çizgisi, kutunun duruşu, elle verilen köşeler,
       * taşıma kayması, yazılan santimler. Önceden yalnızca referans
       * noktaları ve kutu siliniyordu; köşe çizgisi önceki fotoğraftan
       * kalıyor ve ölçü baştan seçilmemiş oluyordu.
       *
       * Silinen küme "Baştan başla"nınkiyle aynı (bkz. sihirbaziBaslat);
       * tek fark burada fotoğrafın kendisinin de değişmesi.
       */
      /* Referansın kendisi */
      /* Duvar ölçüleri de fotoğrafa ait: fotoğraf gidince onlar da gidiyor. */
      setDuvarlar([])
      setRefNokta([])
      setRefUzunlukCm('')
      setRefBoyCm('')
      setRefTur('cizgi')
      setRefMesaj(null)
      setRefEskidi(false)
      setRefAciKullan(true)
      /* Referanstan türeyen yerleşim */
      setOlcuKutu(null)
      setTaslakKutu(null)
      setHedefKose(null)
      setHedefTur(null)
      setElleKose(null)
      setDuvarOlcu(null)
      setKutuDurus({ roll: 0, yaw: 0, pitch: 0 })
      setDuzlemeOtur(true)
      setKutuDuzen(null)
      setDuzenleAcik(false)
      kutuYedek.current = null
      setTasarimAcik(false)
      setKutuMesaj(null)
      /* Yazılan ölçüler */
      setKutuEn('')
      setKutuBoy('')
      /* L köşesi: çizgi, yüksekliği, taşıma ve elle taraf seçimi */
      setLKoseNokta([])
      setLKoseBoyCm('')
      setLKoseKayma({ x: 0, y: 0 })
      setLKoseSecim(null)
      setLSolUst(0)
      setLSolAlt(0)
      setLSagUst(0)
      setLSagAlt(0)
      /*
       * EKRANLAR MEKÂNA AİT DEĞİL.
       *
       * Ekran listesi — sayısı, tipi, boyutu, içeriği, birleşimi — bütün
       * mekânlarda ORTAK. Yeni fotoğrafa ait olmayan tek şey ekranların o
       * fotoğraftaki YERİ. Eskiden bütün liste siliniyordu: "Mekân yok"ta
       * kurulan üç ekranlı L düzeni, kendi fotoğrafına geçerken tek ekrana
       * iniyor, birleşim ve görseller yok oluyordu.
       */
      setSabitEkranlar((l) => l.map((x) => ({ ...x, oran: null })))
      /* Tasarımın fotoğraftaki yeri ve bakış açısı da eski fotoğrafa aitti. */
      setYer3d(null)
      /* Duvar dibi noktaları da bu fotoğrafa aitti. */
      setDuvarOlcuKipi(false)
      setDuvarOlcuNokta([])
      setElleYerlesti(false)
      setAlanKipi(false)
      setAlanNokta([])
      setAlanElleEn('')
      setAlanElleBoy('')
      setAlanKonum({ u: 0.5, v: 0.5 })
      setAlanDoldur(false)
      setAlanOlcek(null)
      /*
       * KALİBRASYON DA YENİ FOTOĞRAFA AİT DEĞİL.
       *
       * Odak uzaklığı kameraya ait ve fotoğraftan fotoğrafa değişiyor. Eski
       * fotoğrafta öğrenilen odak siliniyordu sanıyorduk; silinmiyordu.
       * Sonuç: yeni fotoğrafta kart "iki referanstan hesaplandı" diyor,
       * kullanıcı hiçbir şey vermemiş olmasına rağmen ölçü eski kameranın
       * odağıyla kuruluyordu.
       */
      setDuzenlemede(false)
      /*
       * BİRLEŞİM DE MEKÂNA AİT DEĞİL.
       *
       * Ekran listesiyle aynı kural: birleşim ve içerik bütün mekânlarda
       * ortak, yeni fotoğrafa ait olan tek şey ekranların o fotoğraftaki
       * YERİ. Eskiden grup siliniyor ve ekranlar tek tek kalıyordu.
       */
      setFotoOdak(null)
      /*
       * EXIF ODAĞI — ölçümün kesinliği buna bağlı.
       *
       * Telefonlar çektikleri kareye 35 mm eşdeğeri odağı yazıyor; okunursa
       * kameranın görüş açısı tahmin edilmiyor, biliniyor. WhatsApp ve ekran
       * görüntüleri EXIF'i siliyor, o yüzden okunamaması olağan: orada ikinci
       * referans ya da alanın gerçek ölçüsü devreye giriyor.
       *
       * SIFIRLAMADAN SONRA okunuyor: önce okunup sonra sıfırlanırsa (okuma
       * görüntü yüklenmesinden hızlı bitiyor) değer anında siliniyordu.
       */
      setExif35(null)
      dosya
        .arrayBuffer()
        .then((ab) => setExif35(exif35mmOdak(ab)))
        .catch(() => setExif35(null))
      setRef2Nokta([])
      setRef2UzunlukCm('')
      setRef2Kipi(false)
      setAlanCizgi([])
      /*
       * SİHİRBAZ KENDİLİĞİNDEN AÇILIYOR.
       *
       * Fotoğraf yüklendiğinde yapılacak ilk ve tek iş ölçeği kurmak;
       * kullanıcıyı önce bir "başla" düğmesine bastırmak boş bir adımdı.
       * İşaretleme kipi de birlikte açılıyor ki tıklanacak yer hazır olsun.
       */
      /*
       * İLK ADIM HER ZAMAN REFERANS.
       *
       * Bir ara önce "Belirli bir alanım var / yok" diye soruluyordu ve
       * "var" yolunda referans hiç istenmiyordu. Ölçek o yolda yalnızca
       * elle yazılan en/boydan geliyordu; kullanıcı onu yazana kadar
       * fotoğrafın santim ölçeği YOKTU, dolayısıyla tasarım hiç
       * çizilemiyordu ("Henüz ölçek yok"). Soru kalktı: referans tek ve
       * zorunlu başlangıç, ne yapılacağı ondan SONRA seçiliyor.
       *
       * Referans yalnızca yeni fotoğrafta isteniyor — düzenlemede ve yeni
       * ekran eklerken bir daha sorulmuyor (bkz. duzenlemede,
       * yeniEkranaBasla).
       */
      /*
       * REFERANS HER ZAMAN SORULUYOR — EKRAN SAYISI FARK ETMİYOR.
       *
       * Birden fazla ekran varken referans atlanıyor, ilk iş köşe çizgisini
       * işaretlemek oluyordu. Oysa fotoğrafın santim ölçeği REFERANSTAN
       * geliyor: atlandığında ölçek hiç kurulmuyor, ekranlar da gerçek
       * ölçüsüyle değil göz kararıyla yerleşiyordu.
       */
      setGercekOlcuKipi(false)
      setRefKipi(REFERANS_ADIMI && !FOTO_HIZLI_YERLESIM)
      setLKoseKipi(false)
      setSihirbazAdim(REFERANS_ADIMI && !FOTO_HIZLI_YERLESIM ? 1 : 0)
      let kayit = null
      incelemeIptalRef.current = false
      setOzelAsama('zemin')
      try {
        kayit = await ozelMekanKaydi(
          url,
          gorsel,
          tasarimWm / tasarimHm,
          ozelMesafeM,
          tasarimWm,
          TASLAK_KIPI,
          {
            asama: setOzelAsama,
            /*
             * VAZGEÇME ADIMLAR ARASINDA OKUNUYOR.
             *
             * Adımlar tarayıcıyı kilitleyen döngüler; aralarına bırakılan
             * duraklamalar (bkz. ozelMekan.js bekle) hem ekranın boyanmasını
             * hem de bu tıklamanın işlenmesini sağlıyor. Vazgeçildiğinde
             * kalan adımlar atlanıyor ve fotoğraf öneri olmadan açılıyor —
             * öneri zaten yalnızca kioskun oturacağı yeri etkiliyor.
             */
            iptal: () => incelemeIptalRef.current,
          },
        )
      } finally {
        setOzelInceleniyor(false)
        setOzelAsama(null)
      }
      if (!kayit) return
      /*
       * FOTOĞRAFIN KENDİSİ TARAYICIDA SAKLANIYOR.
       *
       * blob: adresi sayfa yenilenince ölüyor; dosya IndexedDB'ye yazılıyor
       * ki açılışta aynı fotoğraf (ve üzerindeki yerleşim) geri gelsin
       * (bkz. fotoDeposu.js). İnceleme sonucu da saklanıyor: yeniden
       * hesaplamak saniyeler sürüyor.
       */
      /* Fotoğraf yalnızca bu oturumda duruyor; tarayıcı kaydına yazılmıyor. */
      mekanBlobRef.current = dosya
      /* Yeni fotoğraf, yeni sayfa: önceki fotoğrafın köşe ayarı taşınmıyor. */
      elleDuzenlemeyiBirak()
      // Önceki fotoğrafın adresi bellekte kalmasın
      setOzelSahne((eski) => {
        if (eski?.dosya?.startsWith('blob:')) URL.revokeObjectURL(eski.dosya)
        return kayit
      })
      /*
       * BAŞLANGIÇ MESAFESİ TASARIMA GÖRE.
       *
       * Varsayılan 15 m her fotoğrafa uymuyordu; kullanıcı da elle 1 m gibi
       * bir değer bırakınca tasarım kareyi taşıyordu. Bir ekranı bütün olarak
       * görebilmek için kabaca genişliğinin 1,6 katı kadar geriden bakmak
       * gerekir; kadraj = mesafe × 1,11 olduğundan bu, ekranın kadrajın
       * ~%70'ini kaplaması demek. 2–120 m arasına sıkıştırılıyor.
       */
      /*
       * MESAFE ARTIK TASARIMDAN TÜRETİLMİYOR.
       *
       * Önceki kural "mesafe = tasarım genişliği × 1,6" idi; amaç tasarımın
       * kadraja sığmasıydı. Sonuç: ölçek tasarımı takip ediyordu. 12,8 m'lik
       * bir ekran seçilince fotoğrafın kadrajı 22 m sayılıyor ve 3 metrelik
       * bir ofis duvarı 20 metre gibi ölçekleniyordu — çizim "sığıyormuş"
       * gibi görünüyor ama gerçeği yansıtmıyordu.
       *
       * Ölçek artık yalnızca KULLANICININ verdiği mesafeden geliyor.
       * Tasarım o kadraja sığmıyorsa bu bir hata değil, bilgi: o duvara o
       * ekran gerçekten sığmıyor demektir ve aşağıda uyarı olarak yazılıyor.
       */
      setScene('ozel')
      mekaniOrtala()
      oneriyiUygula(kayit, false)   /* yalnızca adaylar; yerleşim kullanıcıdan */
      /*
       * ÖNCE FOTOĞRAF, SONRA ÖLÇÜ.
       *
       * Fotoğraf ekranda göründükten sonra pop-up açılıyor; kullanıcı
       * duvara BAKARAK ölçüyü ve mesafeyi yazıyor. Bir sonraki çizimde
       * açılsın diye kuyruğa alınıyor, yoksa fotoğraf daha görünmeden
       * pop-up üstüne biniyor.
       */
      if (TASLAK_KIPI) {
        /*
         * YENİ FOTOĞRAF, YENİ ÖLÇEK.
         *
         * Referans o fotoğrafa aittir: başka bir fotoğrafta geçerli değil.
         * Eski taslak/mesafe sorusu da artık sorulmuyor — ölçek referanstan
         * geliyor (bkz. referansOlcek.js).
         */
        setOlcuKutu(null)
        setTaslakKutu(null)
        setHedefKose(null)
        setDuvarOlcu(null)
        /* Yedek de düşüyor: o kutu ESKİ fotoğrafa aitti. */
        kutuYedek.current = null
      }
    }
    gorsel.src = url
  }

  /*
   * ÖNERİYİ UYGULA — yer ve açı birlikte.
   *
   * Yer, düz ve boş bir alan arayan yüzey bulucudan geliyor (duvarBul.js);
   * açı ise fotoğrafın kaçış noktasından ölçülüyor (aciBul.js). İkisi ayrı
   * ölçüm: biri 'nereye', öteki 'hangi açıyla'. Güven düşükse ekran
   * karşıdan konuyor ve kullanıcıya söyleniyor — yanlış bir açıyla
   * çevirmektense düz bırakmak daha dürüst.
   */
  const ACI_ESIGI = 0.45
  /*
   * uygula=false → YALNIZCA ADAYLARI GÖSTER.
   *
   * Fotoğraf yüklenir yüklenmez tasarım kendiliğinden birinci adaya
   * oturuyordu; yerleşim yanlışsa kullanıcı önce onu bozmak zorunda
   * kalıyordu. Artık tasarım ortada, kendi düz hâliyle duruyor; aday
   * kareler görünüyor ve yerleşim ancak kullanıcı bir kareye tıklayınca
   * ya da "En uygun yere yerleştir" düğmesine basınca uygulanıyor.
   */
  const oneriyiUygula = (kayit, uygula = true) => {
    const aci = kayit?.aci
    /*
     * TASLAK KİPİNDE EĞİM YOK.
     *
     * Fotoğraf eklenince tasarım kendiliğinden eğik geliyordu: sahnenin
     * kaçış noktasından çıkarılan açı dörtgene biniyordu. Kullanıcı eğimi
     * kendi vermek istiyor — köşelerden ayarlayana kadar ekran düz duracak.
     */
    const saglam =
      !TASLAK_KIPI &&
      aci &&
      aci.guven >= ACI_ESIGI &&
      (Math.abs(aci.yaw) > 1.5 || Math.abs(aci.tilt) > 1.5)
    yonuAyarla(saglam ? aci : null)

    /*
     * Modelin gördükleri kullanıcıya yazılıyor. Sebebi şu: yerleştirme
     * artık bir kara kutu değil — 'sandalye, masa gördüm' diyorsa neden
     * oraya koymadığı anlaşılıyor; hiçbir şey görmediyse de bunu bilmek
     * kullanıcının işine yarıyor.
     */
    /*
     * AYAK KARARINI ARTIK UYGULAMA VERMİYOR.
     *
     * Bir ara önerilen alanın zemine uzaklığına bakıp ayakları kendiliğinden
     * açıp kapatıyordum. Kaldırıldı: ayak varsayılan olarak yok, isteyen tek
     * düğmeyle ekliyor. Ekranların çoğu duvara ya da bir panoya monteli
     * olduğu için doğru varsayılan bu.
     */

    /*
     * YÜZEY BULUNDUYSA HEDEF ODUR.
     *
     * Skor eşikleri: 75 üstü kendiliğinden uygulanıyor, 60–74 arası
     * uygulanıyor ama kullanıcıya "elle düzeltebilirsiniz" deniyor,
     * altındaysa hiç dokunulmuyor — yanlış bir yüzeye yapıştırmaktansa
     * ekranı ortada bırakmak ve manuel seçimi önermek doğru.
     */
    const bulunan = Array.isArray(kayit?.adaylar) ? kayit.adaylar : []
    setAdaylar(bulunan)
    /*
     * "En uygun yere yerleştir" de bir yerleşim kararıdır: elle çizilmiş
     * dörtgen kalırsa düğme hiçbir iş yapmıyormuş gibi görünüyor.
     */
    if (uygula) elleDuzenlemeyiBirak()
    /*
     * Tek aday kalsa bile kare gösteriliyor: kullanıcı nereye konduğunu
     * görüyor ve isterse manuel köşelerle düzeltiyor.
     */
    setAdayKipi(bulunan.length > 0)

    const yuzey = kayit?.yuzey
    if (!uygula) {
      /* Sadece kareler gösterildi; tasarım ortada düz kalıyor. */
      setHedefKose(null)
      setHedefTur(null)
      setKoseKipi(false)
      return
    }
    if (yuzey) {
      setHedefKose(yuzey.koseler)
      setHedefTur('screen')
      setKoseKipi(false)
      /* Ölçüler kullanıcıya ait: burada hiçbir şey değiştirilmiyor. */
    } else {
      /*
       * EKRAN YÜZEYİ BULUNAMADIYSA: önerilen yere koy, MANUEL KİPİ AÇMA.
       *
       * Bir ara burada manuel dört köşe kipini kendiliğinden açıyordum; ekran
       * tanınmayan her fotoğrafta düğmeye basmak dört tutamak çıkarıyordu ve
       * düğme işini yapmamış oluyordu. Düğmenin sözü "önerilen yere koy" —
       * bir şey yapmalı. Bu durumda kamera oturtmadaki gibi en uygun alana
       * konuyor; köşeleri düzeltmek isteyen ayrı düğmeyle manuel kipe geçiyor.
       */
      /*
       * ADAY VARSA EN İYİSİNE OTUR.
       *
       * Yüzey bulunamadığında tasarımı kadrajın ortasında bırakıyordum;
       * ekran hiçbir şeyin üstünde durmuyor, havada asılı görünüyordu.
       * Artık en yüksek puanlı aday kareye oturuyor — kullanıcı isterse
       * diğer karelerden birine tıklayıp taşıyor.
       */
      /*
       * TASARIMIN SIĞDIĞI YÜZEY SEÇİLİYOR.
       *
       * En yüksek puanlı aday her zaman doğru hedef değil: 10 metrelik bir
       * tasarım, 3 metrelik bir duvar parçasına oturtulunca oraya sıkışmak
       * yerine kadrajı basıyordu. Artık önce ölçüsü YETEN yüzeyler aranıyor;
       * hiçbiri yetmiyorsa en büyüğü kullanılıyor ve kullanıcıya sığmadığı,
       * o yüzeye en fazla kaç metrelik bir ekranın gireceğiyle birlikte
       * söyleniyor (bkz. scene.doesNotFit).
       */
      const olculu = bulunan.map((ad) => ({
        ad,
        olcu: yuzeyOlcusuRef.current?.(ad.koseler, kayit?.kaynak, ozelMesafeM) || null,
      }))
      const sigan = olculu.filter(
        (o) => o.olcu && o.olcu.wm >= tasarimWm * 0.98 && o.olcu.hm >= tasarimHm * 0.98,
      )
      const enBuyuk = olculu
        .filter((o) => o.olcu)
        .sort((x, y) => y.olcu.wm * y.olcu.hm - x.olcu.wm * x.olcu.hm)[0]
      /*
       * FOTOĞRAFTAKİ EKRAN HER ZAMAN ÖNCELİKLİ.
       *
       * Sığma kuralını tek başına uygulayınca, tasarım panodan büyük olduğunda
       * öneri başka bir duvara atlıyordu; kullanıcı ise numaralı listede
       * "Fotoğraftaki pano" yazarken tasarımı başka yerde görüyordu. Pano
       * varsa hedef odur; sığmıyorsa yerleşim yine orada kalır, sığmadığı
       * ayrıca yazılır.
       */
      const pano = bulunan.find((ad) => ad.tur === 'screen')
      const secilen = pano || sigan[0]?.ad || enBuyuk?.ad || bulunan[0] || null
      setHedefKose(secilen?.koseler || null)
      setHedefTur(secilen?.tur || null)
      setKoseKipi(false)
      if (!sigan.length && enBuyuk?.olcu) {
        setSigmazUyari(
          `${t('scene.doesNotFit')} ${Math.round(enBuyuk.olcu.wm * 100)} × ${Math.round(enBuyuk.olcu.hm * 100)} cm`,
        )
      } else {
        setSigmazUyari(null)
      }
    }

    const sayim = kayit?.nesneSayimi
    if (sayim) {
      const toplam = Object.values(sayim).reduce((a, b) => a + b, 0) || 1
      const adlar = Object.entries(sayim)
        .filter(([c, n]) => SINIF_ADLARI[c] && n / toplam > 0.004)
        .sort((a, b) => b[1] - a[1])
        .map(([c]) => SINIF_ADLARI[c])
      setOzelNesneler(adlar.length ? adlar : null)
    } else {
      setOzelNesneler(null)
    }
    /* Mesaj, gerçekten kullanılan hedefe göre: pano mu, boş yüzey mi? */
    setOzelUyari(
      yuzey || bulunan.some((ad) => ad.tur === 'screen')
        ? t('scene.screenSurface')
        : t('scene.noSurface'),
    )
  }

  /* Öneriyi tazele: ölçü ya da alan genişliği değişmiş olabilir. */
  const oneriyiTazele = (alanM = ozelMesafeM) => {
    if (!ozelSahne) return
    const gorsel = new Image()
    gorsel.onload = async () => {
      ozelSahneGorsel.current = gorsel
      setOzelInceleniyor(true)
      let kayit = null
      try {
        kayit = await ozelMekanKaydi(ozelSahne.dosya, gorsel, tasarimWm / tasarimHm, alanM, tasarimWm, TASLAK_KIPI)
      } finally {
        setOzelInceleniyor(false)
      }
      if (kayit) setOzelSahne(kayit)
      mekaniOrtala()
      if (kayit) oneriyiUygula(kayit)
    }
    gorsel.src = ozelSahne.dosya
  }

  // Üst buton: tüm tasarımı ve modeli sıfırla
  const resetAll = () => {
    setSelectedModel(null)
    setWidth(0)
    setHeight(0)
    setCols(1)
    setRows(1)
    setScreenType('flat')
    setOrientation('landscape')
    setCurveAmount(60)
    setResolution('FHD')
    setSboxRedundancy('no')
    setHasMiniPc(null)
    setContent('led')
    /* Sıfırlamada havuz da boşalıyor; adresler burada bırakılıyor. */
    for (const h of icerikHavuzu) if (h.url?.startsWith('blob:')) URL.revokeObjectURL(h.url)
    setIcerikHavuzu([])
    setContentUrl(null)
    setShowMeasurements(true)
    setResetConfirmOpen(false)
    setScene('none')
    /*
     * MEKÂN KARELERİ DE SİLİNİR.
     *
     * Kareler eski tasarımın fotoğrafı. Sıfırlayıp bambaşka bir ekran
     * kurduktan sonra rapora hâlâ önceki tasarımın kamera görüntüsü
     * giriyordu — müşteriye yanlış ürünün fotoğrafı gitmesi demek bu.
     */
    kareleriTemizle()
    // Sıfırlama kalıcı olmalı: taslak durursa geri tuşuyla eski tasarım döner.
    taslagiSil()
    /* Tarayıcıdaki fotoğraf kaydı da gidiyor, yoksa açılışta geri gelirdi. */
    mekanBlobRef.current = null
    mekanGeriRef.current = null
    elleKoseOranRef.current = null
    mekaniSil()

    /*
     * ───────────────────────────────────────────────────────────────────
     * FOTOĞRAFA BAĞLI HER ŞEY DE GİDİYOR.
     *
     * Burada bir ara yalnızca model ve içerik temizleniyordu. Fotoğrafın
     * kendisi, referans ölçeği, işaretlenen alan, sabitlenen ekranlar ve
     * sihirbazın hangi adımda kaldığı state'te duruyordu. Sahne 'none'
     * olduğu için ekranda görünmüyorlardı, ama sonraki kurulumda geri
     * geliyorlardı: eski fotoğrafın ölçeği yenisine uygulanıyor,
     * silindiği sanılan ekranlar listeye dönüyor, sihirbaz yarım bir
     * adımda açılıyordu.
     * ───────────────────────────────────────────────────────────────────
     */
    /* 1) Fotoğraf ve ondan türeyen her şey */
    setOzelSahne(null)
    setOzelUyari(null)
    setOzelNesneler(null)
    setOzelInceleniyor(false)
    setSigmazUyari(null)
    setKenarHarita(null)
    setExif35(null)
    setFotoOdak(null)
    setIsaretZoom(1)
    setIsaretKay({ x: 0, y: 0 })

    /* 2) Referans ve ölçek */
    /* Duvar ölçüleri de fotoğrafa ait: fotoğraf gidince onlar da gidiyor. */
    setDuvarlar([])
    setRefNokta([])
    setRefUzunlukCm('')
    setRefBoyCm('')
    setRefKipi(false)
    setRefMesaj(null)
    setRefEskidi(false)
    setRef2Nokta([])
    setRef2UzunlukCm('')
    setRef2Kipi(false)

    /* 3) İşaretlenen alan */
    /* Duvar dibi kipi açık kalırsa referans tıklamaları ona gider. */
    setDuvarOlcuKipi(false)
    setDuvarOlcuNokta([])
    setElleYerlesti(false)
    setAlanKipi(false)
    setAlanNokta([])
    setAlanCizgi([])
    setAlanKenarKipi(false)
    setAlanElleEn('')
    setAlanElleBoy('')
    setAlanKonum({ u: 0.5, v: 0.5 })
    setAlanDoldur(false)
    setAlanOlcek(null)

    /* 4) Tasarımın yeri: elle dörtgen, hedef yüzey, ölçü kutusu */
    setElleKose(null)
    setElleAci({ yaw: 0, tilt: 0 })
    setHedefKose(null)
    setHedefTur(null)
    setKoseKipi(false)
    setTaslakKutu(null)
    setOlcuKutu(null)
    setKutuEn('')
    setKutuBoy('')
    setKutuMesaj(null)
    setKutuDuzen(null)
    setCizimDuzeltme({ x: 0, y: 0 })

    /* Duvar dibi işaretlemesi */
    setDuvarOlcuKipi(false)
    setDuvarOlcuNokta([])
    setElleYerlesti(false)

    /* 5) L köşesi */
    setLKoseKipi(false)
    setLKoseNokta([])
    setLKoseBoyCm('')

    /* 6) Ekranlar ve gruplar */
    setSabitEkranlar([])
    setAktifEkranId(null)
    setAktifSira(1)
    setGrup(null)
    setGrupSecim([])

    /* 7) Sihirbaz: hiçbir adımda değil */
    setSihirbazAdim(0)
    setDuzenlemede(false)
    setTasarimAcik(false)
  }

  /*
   * DUVARA SIĞDIR — İKİ YERLEŞİMİ DE HESAPLAR, ÇOK LED OLANI SEÇER.
   *
   * Aynı duvara kabin yatay ya da dikey dizilebiliyor ve ikisi genellikle
   * aynı sayıda kabin almıyor: 320 × 160 mm'lik bir kabinle 2,00 × 1,00 m
   * duvara yatay 6 × 6 = 36 kabin sığarken, dikey (160 × 320) 12 × 3 = 36
   * çıkar; ölçüler değişince biri açık ara öne geçer. Daha çok kabin, daha
   * çok LED, daha çok piksel demek — müşterinin duvarından alabileceği en
   * yüksek çözünürlük.
   *
   * Bu yüzden düğme her iki yerleşimi de arka planda hesaplıyor ve LED sayısı
   * fazla olanı uyguluyor. Kullanıcı hesabı görmüyor; yalnızca sonucu, yani
   * ekranın o duvardaki en verimli hâlini görüyor. Eşitlikte o anki yerleşim
   * korunuyor — sebepsiz yere ekranı çevirmek şaşırtıcı olurdu.
   */
  /*
   * DUVARA SIĞDIR — eldeki ekranı duvarda kalan paya doldurur.
   *
   * Bir partide yanlışlıkla kaldırılmıştı; kaldırılması istenen "Tam sığdır"
   * idi. Duvarın TAMAMINA değil, bu ekrana KALAN paya sığdırıyor: öteki
   * ekranların enleri düşülüyor, yoksa çoklu tasarımda ekranlar üst üste
   * biner ve toplam duvarı aşardı.
   */
  const fitToWall = () => {
    const m = selectedModel
    if (!m) return
    /*
     * BİRDEN ÇOK EKRAN VARSA HEPSİ BİRLİKTE SIĞIYOR.
     *
     * Düğme yalnızca seçili ekranı kalan paya dolduruyordu; öteki ekran
     * olduğu gibi kalıyor, iki ekran farklı boyda çıkıyordu. Rabia'nın
     * isteği: düğme bütün ekranları aynı şekilde duvara sığdırsın. Duvarın
     * eni ekran sayısına bölünüyor, her ekran aynı dizilime iniyor
     * (bkz. duvariPaylastir — yön kuralı da aynı).
     */
    /* Üst üste: duvarın boyu ekran sayısına bölünüyor; ızgara: sütun × satıra. */
    if (dizilim) {
      duvariPaylastir(izgaraSut, dizilim === 'ust' ? ekranParcalari.length : izgaraSat)
      return
    }
    if (ayriDuvar) {
      herEkraniDuvarinaSigdir()
      return
    }
    if (ekranParcalari.length > 1) {
      duvariPaylastir(ekranParcalari.length)
      return
    }
    const kalanEn = Math.max(0, (Number(width) || 0) - digerlerininEni)
    const { yatay, dikey } = yerlesimSecenekleri(m, kalanEn, Number(height) || 0)
    /*
     * EŞİTLİKTE YATAY KAZANIYOR.
     *
     * Kabin döndüğünde piksel sayısı değişmiyor, yalnızca yer değiştiriyor;
     * bu yüzden iki dizilim sık sık BİREBİR aynı çıkıyor. Eşitlik bir
     * üstünlük değil: yatay varsayılan kalıyor.
     */
    const dikeySec = !yatay && !!dikey /* LED varsayılanı yatay; dikey yalnızca kartta seçilince */
    const kazanan = dikeySec ? dikey : yatay
    setOrientation(dikeySec ? 'portrait' : 'landscape')
    setCols(kazanan.cols)
    setRows(kazanan.rows)
  }


  /*
   * PANONUN GERÇEK ÖLÇÜSÜ (metre) — fotoğrafın ölçeğinden.
   *
   * Kadrajın kapsadığı genişlik = çekim mesafesi × 1,11 (bkz. ozelMekan.js).
   * Yüzeyin kadrajdaki payı da onun metre karşılığını veriyor. Yükseklik,
   * dörtgenin fotoğraf pikselindeki en/boy oranından çıkıyor.
   */
  const yuzeyOlcusu = (koseler, kaynak, mesafeM) => {
    /* Ölçü hesabı tek yerde; öneri akışı buna ref üzerinden ulaşıyor. */
    if (!Array.isArray(koseler) || koseler.length !== 4 || !kaynak?.w || !kaynak?.h) return null
    const px = koseler.map((k) => ({ x: k.x * kaynak.w, y: k.y * kaynak.h }))
    const en =
      (Math.hypot(px[1].x - px[0].x, px[1].y - px[0].y) +
        Math.hypot(px[2].x - px[3].x, px[2].y - px[3].y)) / 2
    const boy =
      (Math.hypot(px[3].x - px[0].x, px[3].y - px[0].y) +
        Math.hypot(px[2].x - px[1].x, px[2].y - px[1].y)) / 2
    if (!(en > 0) || !(boy > 0)) return null
    const wm = (en / kaynak.w) * kadrajGenisligi(mesafeM)
    return { wm, hm: wm * (boy / en) }
  }

  yuzeyOlcusuRef.current = yuzeyOlcusu

  /*
   * SEÇİLEN YÜZEYİN GERÇEK ÖLÇÜSÜ — MESAFENİN TÜREVİ.
   *
   * Ölçek tek bir şeyden geliyor: fotoğrafın kaç metreden çekildiği.
   * Kadrajın kapsadığı genişlik = mesafe × 1,11; yüzeyin kadrajdaki payı da
   * metre karşılığını veriyor. Yani "şu yüzey 2 m" demek ancak mesafeyle
   * birlikte anlamlı.
   *
   * Önceden ölçü seçim ânında hesaplanıp saklanıyordu; kullanıcı sonradan
   * mesafeyi düzeltince panelde eski (ve gerçekte olmayan) ölçü kalıyordu —
   * 1 metreden çekilmiş bir fotoğrafta 1,99 m'lik yüzey gibi. Artık her
   * mesafe değişiminde yeniden hesaplanıyor.
   */
  const secilenYuzeyOlcu = useMemo(() => {
    if (scene !== 'ozel' || !ozelSahne || !hedefKose) return null
    const o = yuzeyOlcusu(hedefKose, ozelSahne?.kaynak, ozelMesafeM)
    return o && o.wm > 0.05 && o.hm > 0.05 ? o : null
    /* yuzeyOlcusu saf bir hesap; bağımlılığa gerek yok. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, ozelSahne, hedefKose, ozelMesafeM])

  /* Tasarımı panonun ölçüsüne getirir ve kabin sayısını yeniden dağıtır. */
  const olculeriPanoyaUydur = (koseler) => olculeriPanoyaUydurIle(koseler, ozelSahne?.kaynak)
  const olculeriPanoyaUydurIle = (koseler, kaynak) => {
    const olcu = yuzeyOlcusu(koseler, kaynak, ozelMesafeM)
    if (!olcu || !(olcu.wm > 0.1) || !(olcu.hm > 0.1)) return null
    const w = Math.min(20, Math.round(olcu.wm * 100) / 100)
    const h = Math.min(20, Math.round(olcu.hm * 100) / 100)
    setWidth(w)
    setHeight(h)
    if (selectedModel) {
      const { yatay, dikey } = yerlesimSecenekleri(selectedModel, w, h)
      /*
     * EŞİTLİKTE YATAY KAZANIYOR.
     *
     * Kabin döndüğünde piksel sayısı değişmiyor, yalnızca yer değiştiriyor;
     * bu yüzden iki dizilim sık sık BİREBİR aynı çıkıyor. Eşitlikte seçim
     * kullanıcının o anki yön ayarına bırakılmıştı ve tasarım sebepsiz yere
     * dikeye dönebiliyordu. Eşitlik bir üstünlük değil: yatay varsayılan
     * kalıyor, dikeye geçmek isteyen YAPILANDIRMA kartından seçiyor.
     */
    const dikeySec = !yatay && !!dikey /* LED varsayılanı yatay; dikey yalnızca kartta seçilince */
      const kazanan = dikeySec ? dikey : yatay
      setOrientation(dikeySec ? 'portrait' : 'landscape')
      setCols(kazanan.cols)
      setRows(kazanan.rows)
    }
    return { w, h }
  }
  olculeriPanoyaUydurRef.current = (koseler, kayit) => {
    const olcu = olculeriPanoyaUydurIle(koseler, kayit?.kaynak || ozelSahne?.kaynak)
    setOzelUyari(
      olcu
        ? `${t('scene.fillResized')} ${Math.round(olcu.w * 100)} × ${Math.round(olcu.h * 100)} cm`
        : t('scene.screenSurface'),
    )
  }

  const hasModel = !!selectedModel
  /*
   * SEÇİLİ MODEL ANTETTE GÖRÜNÜYOR.
   *
   * Hangi kabinle çalışıldığı hiçbir yerde yazmıyordu; modeli değiştirmenin
   * tek yolu "Sıfırla" idi, o da bütün tasarımı siliyordu. Ad, model kodu ve
   * piksel aralığı (yoksa köşegen) ile yazılıyor — listede de böyle arandığı
   * için tanıdık geliyor.
   */
  const modelEtiketi = (() => {
    const m = selectedModel
    if (!m) return ''
    const ikinci = m.pixelPitchMm > 0 ? `P${m.pixelPitchMm}` : m.sizeInch ? `${m.sizeInch}"` : ''
    return ikinci ? `${m.modelCode} · ${ikinci}` : String(m.modelCode || '')
  })()

  /*
   * "DEĞİŞTİR" YAZISI ÖLÇÜLEREK GÖSTERİLİYOR.
   *
   * Önce ekran genişliğine (lg) bakılıyordu: 1536 px'lik masaüstünde
   * yazı açılıyor ama araç şeridiyle birlikte satıra sığmıyordu —
   * şerit alt satıra sarıyor, yazı da kutunun kenarında "Değişt" diye
   * kesiliyordu. Türkçe "Değiştir" İngilizce "Change"ten uzun olduğu
   * için eşik dile göre de değişiyor. Artık varsayım yok: antetin boş
   * genişliği ile yazının gerçek genişliği ölçülüyor, yalnızca
   * gerçekten sığıyorsa açılıyor. Ölçüm her zaman "yazı yokmuş gibi"
   * yapılıyor — açılıp kapanıp titremesin diye.
   */
  const antetRef = useRef(null)
  const solRef = useRef(null)
  const seritRef = useRef(null)
  const olcuRef = useRef(null)
  const modelAdRef = useRef(null)
  const [degistirYazisi, setDegistirYazisi] = useState(false)
  const yaziAcikRef = useRef(false)
  yaziAcikRef.current = degistirYazisi
  /*
   * ═══════════════════════════════════════════════════════════════
   * ARAÇ YAZILARI SIĞIYORSA AÇILIYOR — KIRILMA NOKTASIYLA DEĞİL.
   *
   * Yazılar 1180 pikselden itibaren CSS ile açılıyordu. Model
   * seçildikten sonra antette bir de model kutusu beliriyor; 1180 ile
   * 1536 arasında şerit o kutuyla birlikte sığmıyor ve en sağdaki
   * düğme (hesap menüsü) kenarda yarım kalıyordu (ölçüldü: 1440 px,
   * model seçili).
   *
   * Artık varsayım yok: yazılar bir açılıp bir kapatılarak şeridin iki
   * hâli de ölçülüyor, yalnızca GERÇEKTEN sığıyorsa açık kalıyor. Dil
   * değişince de kendiliğinden doğru karar veriliyor (Almanca yazılar
   * Türkçeden uzun).
   * ═══════════════════════════════════════════════════════════════
   */
  const [aracYazisi, setAracYazisi] = useState(false)
  /*
   * DİKEY TELEFONDA TEK MENÜ (☰).
   * Üst şeritteki düğmeler dikey telefonda tek bir menü düğmesinde
   * toplanıyor; basınca ikon + yazı olarak alt alta açılıyor, dışarı
   * tıklayınca kapanıyor. Yatay telefonda ve masaüstünde düzen aynı.
   */
  const [dikeyTel, setDikeyTel] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(orientation: portrait) and (max-width: 639px)').matches,
  )
  const [ustMenuAcik, setUstMenuAcik] = useState(false)
  const ustMenuDugmeRef = useRef(null)
  useEffect(() => {
    if (!ustMenuAcik) return undefined
    const disari = (e) => {
      const hedef = e.target
      if (ustMenuDugmeRef.current?.contains(hedef)) return
      if (seritRef.current?.contains(hedef)) return
      /* Dil ve hesap menülerinin açılır panelleri de içeride sayılıyor. */
      if (hedef?.closest?.('[role="menu"], [role="listbox"], [role="dialog"]')) return
      setUstMenuAcik(false)
    }
    document.addEventListener('pointerdown', disari)
    return () => document.removeEventListener('pointerdown', disari)
  }, [ustMenuAcik])
  useEffect(() => {
    const mq = window.matchMedia?.('(orientation: portrait) and (max-width: 639px)')
    if (!mq) return undefined
    const guncelle = () => { setDikeyTel(mq.matches); if (!mq.matches) setUstMenuAcik(false) }
    mq.addEventListener?.('change', guncelle)
    return () => mq.removeEventListener?.('change', guncelle)
  }, [])
  const aracYaziRef = useRef(false)
  aracYaziRef.current = aracYazisi
  /*
   * SALINIM KİLİDİ — üst panel titremesin.
   *
   * Yazı açılınca model kutusunun yanındaki yer daralıyor, kapanınca
   * açılıyor; iki karar birbirini tetikleyip üst panel saniyede birkaç
   * kez gidip geliyordu (Rabia: "titreşimde gibi"). Kısa sürede dörtten
   * çok değişim olursa yazılar birkaç saniye KAPALI kilitleniyor: sığan
   * taraf o. Sol paneldeki Sigdir'le aynı yaklaşım.
   */
  const antetKilitRef = useRef({ degisim: [], son: 0 })

  useEffect(() => {
    const ata = (setter, simdi, yeni) => {
      const an = typeof performance === 'undefined' ? Date.now() : performance.now()
      const k = antetKilitRef.current
      if (an < k.son && yeni) {
        if (simdi) setter(false)
        return
      }
      if (yeni === simdi) return
      k.degisim = k.degisim.filter((t) => an - t < 1500)
      k.degisim.push(an)
      if (k.degisim.length > 4) {
        k.son = an + 4000
        k.degisim = []
        setter(false)
        return
      }
      setter(yeni)
    }
    const olc = () => {
      const antet = antetRef.current
      const sol = solRef.current
      const serit = seritRef.current
      const olcu = olcuRef.current
      const ad = modelAdRef.current
      if (!antet || !sol || !serit) return
      const yaziEni = (olcu?.offsetWidth || 0) + 4 /* ikonla arasındaki boşluk */
      /* Şerit alt satıra sarabildiği için eni düğmelerden toplanıyor. */
      const seritAra = parseFloat(getComputedStyle(serit).columnGap) || 0
      let seritEni = 0
      for (const d of serit.children) seritEni += d.offsetWidth
      seritEni += seritAra * Math.max(0, serit.children.length - 1)
      /*
       * Şeridi yazılı ve yazısız ölç, sığanı seç. Ölçüm bittiğinde
       * display boşaltılıyor: görünürlüğü yine React (aracYazisi) tutuyor.
       */
      const etiketler = serit.querySelectorAll('.arac-etiket')
      if (etiketler.length > 0) {
        /*
         * İçerik eni DÜĞMELERDEN toplanıyor, scrollWidth ile değil:
         * içerik sığdığında scrollWidth kutunun kendi enini döndürüyor,
         * iki hâl de aynı çıkıyor ve yazılar hiç açılmıyordu.
         */
        const ara = parseFloat(getComputedStyle(serit).columnGap) || 0
        const icerikEni = () => {
          let w = 0
          for (const d of serit.children) w += d.offsetWidth
          return w + ara * Math.max(0, serit.children.length - 1)
        }
        etiketler.forEach((e) => { e.style.display = 'inline' })
        const yaziliEn = icerikEni()
        /*
         * ŞERİT GERÇEKTEN TAŞIYOR MU. Çocukların toplamı dil ve profil
         * düğmelerini saymıyordu (kutuları display: contents, eni 0); Rusçada
         * yazılar açık kalıp profil sağdan taşıyordu. Şeridin kendi kaydırma
         * eni her şeyi sayıyor.
         */
        const tasiyor = serit.scrollWidth > serit.clientWidth + 1
        etiketler.forEach((e) => { e.style.display = 'none' })
        const sadeEn = icerikEni()
        etiketler.forEach((e) => { e.style.display = '' })
        /* 10 piksel pay: offsetWidth tam sayıya yuvarlıyor, gerçek düzen kesirli. */
        ata(setAracYazisi, aracYaziRef.current, yaziliEn > sadeEn && yaziliEn <= serit.clientWidth - 10 && !tasiyor)
      }
      const bicim = getComputedStyle(antet)
      const icEn =
        antet.clientWidth - (parseFloat(bicim.paddingLeft) || 0) - (parseFloat(bicim.paddingRight) || 0)
      const antetAra = parseFloat(bicim.columnGap) || 0
      const solEni = sol.scrollWidth - (yaziAcikRef.current ? yaziEni : 0)
      if (!hasModel || !olcu || !ad) {
        setDegistirYazisi(false)
        return
      }
      /* Model adı zaten kısalıyorsa yazıya hiç yer yok demektir. */
      const adTam = ad.scrollWidth <= ad.clientWidth + 1
      const bosluk = icEn - solEni - seritEni - antetAra
      ata(setDegistirYazisi, yaziAcikRef.current, adTam && bosluk >= yaziEni + 8)
    }
    olc()
    /*
     * ÖLÇÜM GÖZLEMCİNİN İÇİNDEN DEĞİL, BİR KARE SONRA.
     *
     * olc() ölçmek için etiketleri açıp kapatıyor, yani düzeni
     * değiştiriyor. Bunu ResizeObserver geri çağrısının İÇİNDE yapınca
     * tarayıcı döngü sayıyor ve bildirimi düşürüyor: antete model kutusu
     * eklendiğinde yeniden ölçüm hiç çalışmıyor, yazılar sığmadığı hâlde
     * açık kalıyordu (ölçüldü: 844 px, 94 piksel taşma).
     */
    let kare = null
    const olcSonra = () => {
      if (kare != null) return
      kare = requestAnimationFrame(() => {
        kare = null
        olc()
      })
    }
    const izle = new ResizeObserver(olcSonra)
    if (antetRef.current) izle.observe(antetRef.current)
    if (seritRef.current) izle.observe(seritRef.current)
    window.addEventListener('resize', olcSonra)
    return () => {
      if (kare != null) cancelAnimationFrame(kare)
      izle.disconnect()
      window.removeEventListener('resize', olcSonra)
    }
  }, [hasModel, modelEtiketi, lang])

  /*
   * SAYFADAN AYRILMA UYARISI.
   *
   * Tasarım hiçbir yere kaydedilmiyor; sayfa kapanınca ya da yenilenince
   * kayboluyor. Kullanıcı bunu yanlışlıkla yapabilir — tarayıcının kendi
   * onayı araya giriyor. Yalnızca üzerinde çalışılan bir düzen varken,
   * yani model seçiliyken: boş sayfadan çıkarken soru sormak gereksiz.
   *
   * Metni tarayıcı yazıyor; returnValue'ya verilen değer çoğu tarayıcıda
   * yok sayılıyor ama uyarının çıkması için atanması gerekiyor.
   */
  useEffect(() => {
    if (!hasModel) return undefined
    const ayrilirken = (olay) => {
      olay.preventDefault()
      olay.returnValue = ''
      return ''
    }
    window.addEventListener('beforeunload', ayrilirken)
    return () => window.removeEventListener('beforeunload', ayrilirken)
  }, [hasModel])
  const category = selectedModel?.category || 'led'
  const isVideoWall = category === 'videowall'
  /*
   * DİKEY YERLEŞİM HER MODELDE.
   *
   * LED kabin ve paneller de dikey kurulabiliyor (asansör holü, vitrin
   * kolonu, tabela). Kullanıcı yatay/dikey kartından birini seçer; "Duvara
   * sığdır" hâlâ piksel sayısı yüksek olanı otomatik uygular.
   */
  const portrait = orientation === 'portrait'
  // Portre modunda ekran 90° döner: kabin en/boy ve piksel değerleri takas edilir
  const previewModel =
    selectedModel && portrait
      ? {
          ...selectedModel,
          widthMm: selectedModel.heightMm,
          heightMm: selectedModel.widthMm,
          pixelWidth: selectedModel.pixelHeight,
          pixelHeight: selectedModel.pixelWidth,
        }
      : selectedModel

  // Duvar–ekran dengesi: ekran duvardan büyük olamaz (Samsung mantığı)
  // Ekranın gerçek piksel çözünürlüğü (Teknik Özellikler ile aynı kaynak).
  const ekranCozunurlugu = computeSpecs(previewModel, cols, rows)
  /* Kullanıcının kapattığı donanım uyarısının METNİ (bkz. sarı bant). */
  const [kapatilanUyari, setKapatilanUyari] = useState(null)
  /*
   * Donanım önizlemesi yalnızca SUNUCUNUN listesindeki bir model için
   * soruluyor. Yerleşik örnek modeller (API kapalıyken gelen liste)
   * sunucuda yok; onlar için sorulunca "model bulunamadı" bandı çıkıyordu.
   */
  const sunucuModeli = !!selectedModel?.id && cabinets.some((c) => c.id === selectedModel.id)
  const { preview: hwPreview, error: hwMatchError } = useConfigurationPreview({
    cabinId: selectedModel?.id,
    cols,
    rows,
    hasMiniPc,
    enabled: sunucuModeli,
  })
  /*
   * SUNUCU MESAJI TÜRKÇE GELİYOR ("... uygun Güç Kaynağı bulunamadı.").
   * Bilinen parça mesajları seçili dile çevriliyor (bant ve Teknik
   * Özellikler); bilinmeyen mesaj olduğu gibi kalıyor.
   */
  const hwMatchMetni = (() => {
    if (!hwMatchError || lang === 'tr') return hwMatchError
    const PARCA = { 'Güç Kaynağı': 'psu', 'Alıcı Kart': 'alici', 'İşlemci': 'islemci', 'Mini PC': 'minipc', 'Patch Kablosu': 'patch' }
    const r = /^Seçilen konfigürasyon için veritabanında uygun (.+) bulunamadı\.?$/.exec(String(hwMatchError))
    return r && PARCA[r[1]] ? t('uyari.parcaYok').replace('{0}', t('parca.' + PARCA[r[1]])) : hwMatchError
  })()
  const campaignQuote = useCampaignQuote({
    hardwareSubtotal: hwPreview?.hardwareSubtotal,
    laborCost: hwPreview?.laborCost,
    enabled: !!selectedModel?.id,
    isAuthenticated,
    sourceStatus: sourceQuoteStatus,
    isAdmin,
    confirmAccepted: confirmAcceptedRevision,
  })
  useEffect(() => {
    const k = kampanyaTaslakRef.current
    if (!k) return
    kampanyaTaslakRef.current = null
    campaignQuote.hydrate(k)
  }, [campaignQuote.hydrate])

  const cwM = (previewModel?.widthMm || 500) / 1000
  const chM = (previewModel?.heightMm || 500) / 1000
  // Kabin ölçüsü mm olarak — sütun/satır altındaki hesap satırı için
  const kabinWmm = previewModel?.widthMm || 500
  const kabinHmm = previewModel?.heightMm || 500
  // EPS: 4,8 / 0,32 kayan noktada 14,999... çıkıyor; küçük tolerans olmadan
  // tam sığan son kabin sayılmıyor.
  const EPS = 1e-9
  /* Sütun/satır sınırı aşağıda duvardan hesaplanıyor — bkz. colsMax. */

  /*
   * PANO ölçeği.
   *
   * EKRAN her zaman tuvalin TAM ORTASINDA çiziliyor (WallPreview böyle
   * çalışıyor ve pano onunla üst üste oturmak zorunda). Panonun direği ve
   * tabanı ekranın epeyce ALTINDA kaldığı için "panonun toplam boyu tuvale
   * sığsın" demek yetmiyor — merkez sabitken aşağı taşan kısım tuvalin
   * yarısını aşabiliyor ve direk kesiliyordu.
   *
   * Bu yüzden SIĞMA ölçeği, ekran merkezinin ÜSTÜNDE ve ALTINDA kalan
   * parçalar ayrı ayrı yarım tuvale sığacak şekilde seçiliyor.
   *
   * Ama tek başına sığma ölçeği yanlış: pano hep tuvali dolduruyor, 2 m'lik
   * tasarımla 10 m'lik tasarım aynı büyüklükte görünüyordu. Arka plandaki
   * manzara sabit ve gerçek ölçüsü belli (PANO_SAHNE_EN_M), o yüzden asıl
   * ölçek GERÇEK METRE: ekran büyüdükçe pano manzaranın üzerinde gerçekten
   * büyüyor. Sığma ölçeği yalnızca ÜST SINIR olarak duruyor — aşırı büyük
   * tasarımlarda pano tuvalden tamamen çıkıp mekân kaybolmasın diye.
   */
  /*
   * TASARIMIN FİZİKSEL ÖLÇÜSÜ = KABİN SAYISI × KABİN ÖLÇÜSÜ. BAŞKA HİÇBİR ŞEY.
   *
   * Burada eskiden duvar/kutu ölçüsüne kırpma vardı:
   *   Math.min(width, cols * cwM)
   * Bu mantık hatasıydı. 30 cm'lik bir alana 32 cm'lik bir kabin koyunca
   * tasarım 30 cm'e iniyordu: fotoğrafta kabin alana tam oturuyor gibi
   * görünüyor, oysa gerçekte 2 cm taşıyor. Yani ekran tam da kullanıcının
   * görmesi gereken şeyi — sığmadığını — gizliyordu.
   *
   * Kabin bölünemeyen bir donanımdır; ölçüsü duvara göre esnemez.
   * Duvara sığmayan kabin sayısı colsMax ile düşer.
   */
  const ekranWm = Math.max(1, cols) * cwM
  const ekranHm = Math.max(1, rows) * chM

  /*
   * TASARIMIN KAPLADIĞI ALAN ve MEKÂNIN DUVARI — çoklu ekran dahil.
   *
   * Tek ekranda tasarım = ekranın kendisi. ÇOKLU ekranda ise yan yana dizilen
   * ekranların toplamı: L tipi, kavisli ve düz ekranlar bir arada kullanılınca
   * şerit tek bir ekrandan çok daha geniş oluyor (WallPreview de aynı toplamı
   * hesaplıyor).
   *
   * Bu yüzden MEKÂN da bu toplama göre çiziliyor. Eskiden sahneye tek ekranın
   * ölçüsü gidiyordu: altı ekranlık 7 m'lik bir şeridin arkasına 2 m'lik bir
   * oda çiziliyor, ekranlar duvarın dışına taşıyordu.
   *
   * Duvar, kullanıcının yazdığı ölçüden KÜÇÜK olamaz ama tasarımdan da küçük
   * olamaz — tasarım duvara sığmıyorsa duvar büyür. WallPreview'daki
   * `wallWm/wallHm` ile birebir aynı kural; ikisi ayrışırsa mekân ile ekranlar
   * yine birbirini tutmaz.
   */
  /*
   * GÖRSELİ PAYLAŞAN EKRAN KÜMELERİ.
   *
   * İki kaynak: birleşik grup ("Tek görsel" açıkken) ve tasarım alanında
   * seçilip ortak görsel verilen ekranlar. Bir ekran en çok bir kümede.
   */
  const paylasimKumeleri = (() => {
    const kumeler = []
    if (grup?.tekGorsel !== false && Array.isArray(grup?.uyeler) && grup.uyeler.length > 1) {
      kumeler.push(grup.uyeler)
    }
    for (const k of icerikGruplari) if (Array.isArray(k) && k.length > 1) kumeler.push(k)
    return kumeler
  })()
  const paylasimKumesi = (id) => (id ? paylasimKumeleri.find((k) => k.includes(id)) || null : null)

  /*
   * TASARIMDAKİ BÜTÜN EKRANLAR — fotoğrafsız şerit için.
   *
   * Liste ekran kayıtlarından ve elde duran ekrandan kuruluyor; ayrıca bir
   * "çoklu ekran" durumu tutulmuyor (tek sistem). Her parçanın ölçüsü
   * KENDİ yönünden türüyor.
   */
  const ekranParcalariHam = [
    ...sabitEkranlar.map((e, i) => ({ id: e.id, sira: e.sira || i + 1, ...(e.ayar || {}) })),
    /*
     * İÇERİK DE BURADA. Eksik kalınca parça "içerik yok" sayılıyor ve
     * elde duran ekran, kartında görsel seçili olmasına rağmen tasarım
     * alanında simsiyah çiziliyordu.
     */
    { id: aktifEkranId, sira: aktifSira, cols, rows, orientation, screenType, curveAmount, lSolCols, lYon, content, contentUrl, duvar: aktifDuvar },
  ]
    .sort((a, b) => (a.sira || 0) - (b.sira || 0))
    .map((e) => {
      /*
       * KABİN YÖNÜ TASARIMIN TAMAMINA AİT.
       *
       * Yön parçanın kendi kaydından okunuyordu, oysa çizim tek bir
       * modelden besleniyor (bkz. previewModel) ve o model ELDEKİ ekranın
       * yönünü taşıyor. Panelde yazan ölçü ile duvarda çizilen ekran
       * birbirini tutmuyordu. Yön artık tek yerden; ikisi aynı şeyi
       * söylüyor (bkz. aşağıdaki "yön bütün ekranlarda ortak" etkisi).
       */
      const dikey = orientation === 'portrait'
      const kw = ((dikey ? selectedModel?.heightMm : selectedModel?.widthMm) || 500) / 1000
      const kh = ((dikey ? selectedModel?.widthMm : selectedModel?.heightMm) || 500) / 1000
      const c = Math.max(1, e.cols || 1)
      const r = Math.max(1, e.rows || 1)
      const sol = e.lSolCols ? Math.max(1, Math.min(c - 1, e.lSolCols)) : null
      /*
       * L, U VE KÜP'TE KAVİS YOK.
       *
       * Kavisli bir ekran köşeli bir şekle girince ortaya ne kavis ne köşe
       * çıkıyordu: yay, eklemin açısıyla çakışıp ekranı komşusunun içine
       * sokuyordu. Bu şekiller düz yüzeylerden kuruluyor; kavis yalnızca
       * Düz ve Açılı birleşimlerde (ve tek ekranda) anlamlı.
       *
       * Ekranın KENDİ ayarı silinmiyor: gruptan çıkınca kavisi geri geliyor.
       */
      const hamTip = e.screenType || 'flat'
      const kavisli = hamTip === 'curved' || hamTip === 'curvedIn'
      const katiSekil =
        !!grup && ['l', 'u', 'kutu'].includes(grup.tip) && (grup.uyeler || []).includes(e.id)
      const tip = kavisli && katiSekil ? 'flat' : hamTip
      return {
        id: e.id,
        /* Sıra numarası: panelde ve yerleştirme listesinde aynı numara. */
        sira: e.sira,
        cols: c,
        rows: r,
        type: tip,
        /*
         * KAVİS MİKTARI DA EKRANIN KENDİ BİLGİSİ.
         *
         * Tek bir genel değer bütün ekranlara uygulanıyordu: bir ekranın
         * kavisini değiştirmek yanındakini de büküyordu. Ayar zaten ekran
         * başına saklanıyordu (bkz. ekranAyariAnlik), yalnızca çizime
         * taşınmıyordu.
         */
        curveAmount: e.curveAmount ?? 60,
        leftCols: sol || undefined,
        rightCols: sol ? c - sol : undefined,
        lYon: e.lYon || 'ice',
        wm: c * kw,
        hm: r * kh,
        /* Her parça KENDİ içeriğini taşıyor: önizlemede hepsi aynı
           görseli göstermesin. */
        content: e.content || 'led',
        contentUrl: e.contentUrl || null,
        /*
         * PAYLAŞIM KÜMESİ — görsel yalnızca bu küme boyunca yayılıyor.
         * Kümede olmayan ekran görseli kendi tamamında gösteriyor ve
         * toplam genişlik hesabına girmiyor.
         */
        paylasim: paylasimKumesi(e.id)?.join(',') || null,
        /* Ekranın kendi duvarı (bkz. AYRI DUVARLAR). */
        duvar: e.duvar || null,
      }
    })

  /*
   * PAYLAŞIM KÜMESİNDE İÇERİK ORTAK.
   *
   * "Tek görsel" açık bir birleşimde görsel çoğu zaman tek bir ekranın
   * kartından veriliyor; ötekiler kendi kaydındaki "led" ile kalıyor ve
   * tasarımda SİMSİYAH çiziliyordu. Kart "birleşimin görseli
   * kullanılıyor" dediği hâlde ekranda görünen buydu.
   *
   * İçeriği ekrandan değil KÜMEDEN okumak doğrusu: kümede içerik veren
   * ilk ekran kümenin içeriğidir ve bütün üyeler onu gösterir. Buradan
   * türeyen her şey (şerit, 3B, fotoğraf, PDF) kendiliğinden düzeliyor.
   */
  const ekranParcalari = (() => {
    const kumeIcerigi = new Map()
    for (const p of ekranParcalariHam) {
      if (!p.paylasim || kumeIcerigi.has(p.paylasim)) continue
      if (p.content && p.content !== 'led' && p.content !== 'none') {
        kumeIcerigi.set(p.paylasim, { content: p.content, contentUrl: p.contentUrl })
      }
    }
    if (kumeIcerigi.size === 0) return ekranParcalariHam
    return ekranParcalariHam.map((p) =>
      p.paylasim && kumeIcerigi.has(p.paylasim) ? { ...p, ...kumeIcerigi.get(p.paylasim) } : p,
    )
  })()

  /* Elde duran ekranın çözülmüş parçası (içerik kümeden gelmiş olabilir). */
  const aktifParca = ekranParcalari.find((x) => x.id === aktifEkranId) || null

  /*
   * ═══════════════════════════════════════════════════════════════════
   * AYRI DUVARLAR — HER EKRANIN KENDİ DUVARI.
   *
   * Bütün ekranlar tek bir duvarı paylaşıyordu. Rabia: her ekranın ayrı
   * duvar ölçüsü olsun. Duvar ölçüsü ekranın ayarında (ayar.duvar), elde
   * duran ekranınki aktifDuvar'da. width/height artık bütün duvarların
   * toplamı: en yan yana toplanıyor, boy en yükseği. Mekân, sanal mekân
   * ve PDF toplamı kullanmaya devam ediyor; ekranın sınırları ve "Duvara
   * sığdır" kendi duvarını.
   *
   * Küpte ve kendi fotoğrafında yok: küpün duvarı kutunun kendisi,
   * fotoğrafta ölçü işaretlenen alandan geliyor.
   * ═══════════════════════════════════════════════════════════════════
   */
  /*
   * EKRAN DİZİLİMİ (bkz. DIZILIM_SECIMI): 'ust' (alt alta) ya da 'izgara'.
   * Yalnızca düz birleşimde; L, U, küp ve köşe duvarlarda yok (null).
   * Bu dizilişlerde duvar TEK ve ortak: ekranlar aynı duvarda.
   */
  const dizilim =
    DIZILIM_SECIMI &&
    grup &&
    grup.tip !== 'kutu' &&
    !grup.koseDuvar &&
    (grup.dizilim === 'ust' || grup.dizilim === 'izgara') &&
    (grup.uyeler?.length || 0) > 1 &&
    ekranParcalari.length > 1 &&
    !(scene === 'ozel' && ozelSahne) &&
    yerlesimSekli(grup, grupTipi) === 'duz'
      ? grup.dizilim
      : null
  const izgaraSut = dizilim === 'izgara' ? Math.max(1, grup?.izgara?.sut || 1) : 1
  const izgaraSat = dizilim === 'izgara' ? Math.max(1, grup?.izgara?.sat || 1) : 1
  const ayriDuvar = ekranParcalari.length > 1 && grup?.tip !== 'kutu' && !(scene === 'ozel' && ozelSahne) && !dizilim
  /* KÖŞE DUVARLAR: her ekran kendi duvarında, duvarlar 90° (bkz. KoseDuvarlar2D). */
  const koseDuvarKipi =
    KOSE_DUVARLAR && !!grup?.koseDuvar && ayriDuvar && (ekranParcalari.length === 2 || ekranParcalari.length === 3)
  const ekranDuvari = (p) => (p?.duvar?.en > 0 && p?.duvar?.boy > 0 ? p.duvar : null)
  const aktifDuvarOlcu = ayriDuvar ? ekranDuvari(aktifParca) : null
  const duvarListesi = ayriDuvar ? ekranParcalari.map(ekranDuvari) : []
  const duvarAnahtari = JSON.stringify(duvarListesi.map((x) => (x ? [x.en, x.boy] : null)))
  useEffect(() => {
    if (!ayriDuvar) return
    /*
     * EKSİK DUVAR TAMAMLANIYOR. Eski tasarımlarda duvar ortaktı: o duvar
     * ekranlara eşit bölünüyor, toplam aynı kalıyor. Sonradan eklenen
     * ekran ise bir komşusunun duvarını alıyor (bkz. ekranEkle).
     */
    const var_ = duvarListesi.find(Boolean)
    const ornek = var_ || {
      en: Math.max(0.1, Math.round(((Number(width) || 0) / ekranParcalari.length) * 100) / 100),
      boy: Math.max(0.1, Number(height) || 0),
    }
    if (duvarListesi.some((x) => !x)) {
      if (!aktifDuvarOlcu) setAktifDuvar({ ...ornek })
      setSabitEkranlar((l) =>
        l.map((e) => (e.ayar?.duvar?.en > 0 ? e : { ...e, ayar: { ...(e.ayar || {}), duvar: { ...ornek } } })),
      )
      return
    }
    const en = Math.round(duvarListesi.reduce((t, x) => t + x.en, 0) * 100) / 100
    const boy = Math.max(...duvarListesi.map((x) => x.boy))
    if (Math.abs(en - (Number(width) || 0)) > 1e-6) setWidth(en)
    if (Math.abs(boy - (Number(height) || 0)) > 1e-6) setHeight(boy)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ayriDuvar, duvarAnahtari])

  /* TEK EKRAN KALINCA duvar, toplam değil kalan ekranın kendi duvarı (bkz. DUVAR_SILINCE_GIDER). */
  const oncekiAyriDuvarRef = useRef(ayriDuvar)
  useEffect(() => {
    const once = oncekiAyriDuvarRef.current
    oncekiAyriDuvarRef.current = ayriDuvar
    if (!DUVAR_SILINCE_GIDER || !once || ayriDuvar || ekranParcalari.length !== 1) return
    const d = ekranDuvari(ekranParcalari[0])
    if (!d) return
    if (Math.abs(d.en - (Number(width) || 0)) > 1e-6) setWidth(d.en)
    if (Math.abs(d.boy - (Number(height) || 0)) > 1e-6) setHeight(d.boy)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ayriDuvar])

  /* Yan yana duran öteki ekranlar duvardan yer kaplıyor. */
  const digerlerininEni = ekranParcalari
    .filter((x) => x.id !== aktifEkranId)
    .reduce((t, x) => t + (x.wm || 0), 0)

  /*
   * YATAY / DİKEY KARŞILAŞTIRMASI — YALNIZCA YÖNETİCİYE.
   *
   * "Duvara sığdır" iki dizilimi de arka planda hesaplayıp LED'i çok olanı
   * uyguluyor; kullanıcı hesabı görmüyor. Yönetici ise hangisinin neden
   * seçildiğini, iki dizilimin ölçüsünü ve piksel farkını görmek istiyor.
   * Hesap düğmeyle AYNI kaynaktan (sol paneldeki Duvar, ötekilerin eni
   * düşülmüş) — kutu ile düğme ayrışırsa yazan ile uygulanan farklı çıkar.
   */
  const dizilimKarsilastirma = (() => {
    const m = selectedModel
    if (!m) return null
    /* Çoklu ekranda düğme duvarı ekranlara eşit bölüyor; kutu da öyle hesaplıyor. */
    const adet = Math.max(1, ekranParcalari.length)
    /* Ayrı duvarda ekranın kendi duvarı. */
    const enM = aktifDuvarOlcu ? aktifDuvarOlcu.en : (Number(width) || 0) / adet
    const boyM = aktifDuvarOlcu ? aktifDuvarOlcu.boy : Number(height) || 0
    if (!(enM > 0) || !(boyM > 0)) return null
    const s = yerlesimSecenekleri(m, enM, boyM)
    if (!s) return null
    const gW = m.widthMm || 500
    const gH = m.heightMm || 500
    const pW = m.pixelWidth || 0
    const pH = m.pixelHeight || 0
    /* Dikeyde kabin 90° dönüyor: ölçü de piksel de yer değiştiriyor. */
    const ayrinti = (d, kW, kH, kpW, kpH) => ({
      ...d,
      enCm: (d.cols * kW) / 10,
      boyCm: (d.rows * kH) / 10,
      resW: d.cols * kpW,
      resH: d.rows * kpH,
    })
    return {
      duvarEnCm: (aktifDuvarOlcu ? aktifDuvarOlcu.en : Number(width) || 0) * 100,
      duvarBoyCm: boyM * 100,
      yatay: ayrinti(s.yatay, gW, gH, pW, pH),
      dikey: ayrinti(s.dikey, gH, gW, pH, pW),
      /*
       * Eşitlikte düğme yatayı uyguluyor (bkz. fitToWall) ama kutuda
       * "en çok LED" yazmak yanlış olur; eşitlik ayrıca gösteriliyor.
       */
      kazanan: enIyiYerlesim(s),
    }
  })()
  const dizilimUygula = (yon) => {
    const d = dizilimKarsilastirma?.[yon]
    if (!d) return
    setOrientation(yon === 'dikey' ? 'portrait' : 'landscape')
    setCols(d.cols)
    setRows(d.rows)
    /* Kart da düğme gibi bütün ekranlara uygulanıyor. */
    setSabitEkranlar((l) =>
      l.map((e) => ({ ...e, ayar: { ...(e.ayar || {}), cols: d.cols, rows: d.rows } })),
    )
  }
  /*
   * SINIR DUVARDAN GELİYOR.
   *
   * Eskiden yalnızca kabin sayısının üst sınırı vardı ve tasarım duvarı
   * rahatça aşabiliyordu. Sığmayan bir tasarım ne üretilebilir ne de
   * doğru çizilir.
   */
  /*
   * GRUP DUVARDAN BÜYÜK MÜ — tek ekranın sınırı yetmiyor.
   *
   * Sınır yalnızca ELDEKİ ekranın büyütülmesini durduruyordu; grup
   * başka bir ekran eklendikten sonra duvarı aştığında hiçbir uyarı
   * çıkmıyor, kullanıcı sığmayan bir tasarımı sığıyor sanıyordu.
   * Ölçüler gerçek enlerden (wm) geliyor, çizimdeki kısalmadan değil.
   */
  /*
   * UYARININ KENDİSİ ŞERİTTEN SONRA (bkz. grupDuvariAsiyor).
   *
   * Kaplanan alan birleşimin geometrisinden çıkıyor, o da şeritten
   * (ekranSeridi) geliyor. Buradan okunsaydı değişken henüz tanımlı
   * olmaz ve uygulama açılışta hata ekranına düşerdi.
   */
  /*
   * DUVAR KABİN SAYISINI SINIRLAMIYOR.
   *
   * Sütun/satır üst sınırı duvar ölçüsünden geliyordu. Duvar ise yerleşim
   * tipi seçilince tasarıma oturduğu için bir anda küçülüyor ve eldeki
   * tasarımı kilitliyordu: ölçüldü, iki ekran "L tipi" yapılınca duvar
   * 0,56 × 0,26 m'ye düşüyor, ardından 3 sütun 6 satır yazmak hiç
   * işlemiyordu — kutular 1 × 1'de kalıyordu.
   *
   * Sıra tersine çevrildi: önce tasarım, sonra duvar. Kabin sayısının tek
   * sınırı donanım sınırı; duvar tasarımdan küçük kalırsa kendisi büyüyor
   * (bkz. aşağıdaki "duvar ekrandan küçük kalamaz" etkisi). Böylece
   * kullanıcı ne yazarsa o oluyor, duvar da ona göre kuruluyor.
   */
  const colsMax = EN_COK_KABIN_EKSEN

  /*
   * BİRLEŞİMİN DÜZLEMDEKİ GEOMETRİSİ.
   *
   * Ekranlar üstten bakışta kırık bir çizgi: her eklemde aynı açıyla
   * dönüyorlar. Zincir simetrik kuruluyor, yani köşeye tam çaprazdan
   * bakılıyor ve yüzler eşit açıyla görünüyor.
   *
   * Her ekran için iki şey çıkıyor:
   *   olcek  — genişliğin çizimdeki kısalma oranı (açısının kosinüsü),
   *   kırım  — her KENARIN derinliğine göre kısalması (uzak kenar kısa).
   *
   * Kosinüs sıfıra inince kanat çizgi hâline geliyor; alt sınır var ki
   * kullanıcı ekranın orada olduğunu görebilsin.
   */
  const birlesimGeometrisi = (uyeParcalari, aciGirdi, yon, koseGirdi = null) => {
    const n = uyeParcalari.length
    if (n < 2) return new Map()
    const d = yon === 'disa' ? 1 : -1
    /*
     * HER EKLEMİN KENDİ AÇISI.
     *
     * Tek bir açı bütün eklemlere uygulanıyordu; üç ekranlı bir dizide
     * iki köşenin farklı açıda olması mümkün değildi. Girdi dizi ise her
     * eklem kendi açısını kullanıyor, tek sayı ise hepsi aynı (eski
     * davranış).
     *
     * Zincir simetrik kuruluyor: toplam kırılmanın yarısı kadar geriden
     * başlıyor, böylece köşeye tam çaprazdan bakılıyor.
     */
    const eklemAcilari = Array.from({ length: n - 1 }, (_, j) =>
      Array.isArray(aciGirdi) ? aciGirdi[j] ?? 135 : aciGirdi || 0,
    )
    const kirilmalar = eklemAcilari.map((a) => (((Array.isArray(aciGirdi) ? 180 - a : a) || 0) * Math.PI) / 180)
    const toplam = kirilmalar.reduce((t, k) => t + k, 0)
    const acilar = []
    let gecerli = (-toplam / 2) * d
    for (let k = 0; k < n; k++) {
      acilar.push(gecerli)
      if (k < kirilmalar.length) gecerli += kirilmalar[k] * d
    }
    /* Düzlemdeki köşe noktaları; derinlik y ekseni (büyük y = uzak). */
    let x = 0
    let y = 0
    const koseler = [{ x, y }]
    uyeParcalari.forEach((u, k) => {
      x += Math.cos(acilar[k]) * u.wm
      y += Math.sin(acilar[k]) * u.wm
      koseler.push({ x, y })
    })
    const derinlikler = koseler.map((k) => k.y)
    const enAz = Math.min(...derinlikler)
    const aralik = Math.max(...derinlikler) - enAz
    const kirim = (dy) => (aralik > 1e-6 ? (L_KIRILMA_PCT * (dy - enAz)) / aralik : 0)
    const harita = new Map()
    uyeParcalari.forEach((u, k) => {
      harita.set(u.id, {
        /* Düzlemdeki açı: tasarım ekranı ekranı bununla gerçekten döndürüyor. */
        yon: acilar[k],
        olcek: Math.max(0.4, Math.abs(Math.cos(acilar[k]))),
        solKirim: kirim(koseler[k].y),
        sagKirim: kirim(koseler[k + 1].y),
        /*
         * KÖŞE BİÇİMİ — eklemin iki yanındaki kenar.
         *
         * Açı köşenin kaç derece olduğunu söylüyor, nasıl bittiğini
         * söylemiyordu: keskin bir kolon köşesi ile yumuşak bir dönüş
         * aynı çiziliyordu.
         */
        solYuvarlak: k > 0 && (Array.isArray(koseGirdi) ? koseGirdi[k - 1] : null) === 'yuvarlak',
        sagYuvarlak:
          k < n - 1 && (Array.isArray(koseGirdi) ? koseGirdi[k] : null) === 'yuvarlak',
      })
    })
    return harita
  }

  /*
   * ŞERİT: her ekran kendi ölçüsüyle, birleşimdekiler kırımıyla.
   * Eskiden L tek bir "katlanmış ekrana" indirgeniyor ve ekranların
   * satır sayısı en büyüğüne eşitleniyordu; 1×1'lik ekran 4×4'lük
   * komşusuyla aynı yükseklikte çiziliyordu.
   */
  const ekranSeridiHam = (() => {
    const uyeler = Array.isArray(grup?.uyeler) ? grup.uyeler : null
    if (!uyeler || uyeler.length < 2) return ekranParcalari
    const uyeSayisi = uyeler.length
    /*
     * L'DE TEK KÖŞE VAR.
     *
     * Açı bütün eklemlere uygulanınca üç ekranlı bir L, iki köşeden
     * kırılıp U'ya dönüşüyordu; tasarım ekranında ikisi birbirinden
     * ayırt edilemiyordu. L'de yalnızca bir eklem dönüyor, ötekiler düz
     * (180°) kalıyor; köşe de diziyi en dengeli bölen yere düşüyor.
     *
     * U'da iki uç eklem 90° dönüyor, aradakiler düz: arka ekran kaç
     * parçadan oluşursa oluşsun iki kol baştan ve sondan çıkıyor.
     *
     * Bu değerler artık BAŞLANGIÇ: L ve U da açılı gibi eklem eklem
     * ayarlanabiliyor (bkz. eklemVarsayilanAcisi ve BİRLEŞİMLER satırları).
     */
    const ayarlanir = grup.tip === 'acili' || grup.tip === 'l' || grup.tip === 'u'
    const aci =
      grup.tip === 'duz'
        ? 0
        : ayarlanir
          ? /* Eski kayıtlarda eklem listesi yoksa açılı tek sayıyla kuruluyor. */
            !Array.isArray(grup.eklemler) && grup.tip === 'acili'
            ? grup.aci || 135
            : Array.from({ length: uyeSayisi - 1 }, (_, j) =>
                grup.eklemler?.[j]?.aci ?? eklemVarsayilanAcisi(grup.tip, j, uyeSayisi),
              )
          : 90
    const uyeParcalari = uyeler.map((id) => ekranParcalari.find((x) => x.id === id)).filter(Boolean)
    if (uyeParcalari.length < 2) return ekranParcalari
    /* Köşe biçimi (köşeli/yuvarlak) ayarlanabilir her birleşimde geçerli. */
    const koseBicimleri =
      ayarlanir && Array.isArray(grup.eklemler)
        ? Array.from({ length: uyeSayisi - 1 }, (_, j) => grup.eklemler[j]?.kose || 'yuvarlak')
        : null
    const geo = birlesimGeometrisi(uyeParcalari, aci, grup.lYon || 'ice', koseBicimleri)
    /*
     * U'DA KANATLAR TASARIM EKRANINDA HER ZAMAN GÖRÜNÜYOR.
     *
     * U'nun orta ekranı karşıdan düz duruyor, kanatları 90° dönük. "Dışa
     * doğru"da kanatlar GERİYE dönüyor; karşıdan bakan göz onları orta
     * ekranın arkasında görüyor, yani hiç göremiyor (ölçüldü: kanatların
     * izdüşümü ortanın silüetinin içine düşüyor). Tasarım ekranı sabit
     * önden baktığı için orada kanatlar iki yönde de öne açılıyor.
     *
     * YALNIZCA ÇİZİM AÇISI dönüyor: 'yon' olduğu gibi kalıyor, yani 3B
     * görünüm ve kamera gerçek duruşu çiziyor — orada bakış açısı
     * döndürülebildiği için kanatlar zaten görülebiliyor.
     *
     * L ve açılı birleşimde böyle bir sorun yok: zincir simetrik
     * kurulduğu için iki yüz de her iki yönde görünüyor.
     */
    const kanatCevir = grup.tip === 'u' && (grup.lYon || 'ice') === 'disa'
    const seritli = ekranParcalari.map((x) => {
      if (!geo.has(x.id)) return x
      const g = geo.get(x.id)
      return { ...x, ...g, ...(kanatCevir ? { cizimYon: -g.yon } : null) }
    })

    /*
     * YUVARLAK EKLEM = BİRLEŞEN EKRANLAR TEK YAY.
     *
     * Bir ara köşeye bükülmüş ayrı bir kabin konuyordu, sonra yalnızca
     * soldaki ekranın son kabini bükülüyordu; ikisi de tasarımda araya
     * sıkışmış fazladan bir parça gibi duruyordu. Artık dönüş, yuvarlak
     * eklemle bağlanan ekranların tamamına dağılıyor: köşe kalmıyor,
     * ekranlar kavisli tek bir ekran gibi birleşiyor.
     *
     * Hangi eklemin yuvarlak olduğu burada işaretleniyor; çizimi
     * Birlesim2D, duvardaki genişliği ve ölçü etiketlerini birlesimOlcu
     * aynı dilimlerden hesaplıyor. Ekranların eni, kabin sayısı ve içerik
     * bölünmesi değişmiyor.
     */
    if (!koseBicimleri || !koseBicimleri.some((k) => k === 'yuvarlak')) return seritli
    return seritli.map((p) => {
      const j = uyeler.indexOf(p.id)
      if (j < 0) return p
      const sag = j < uyeler.length - 1 && koseBicimleri[j] === 'yuvarlak'
      const sol = j > 0 && koseBicimleri[j - 1] === 'yuvarlak'
      return sol || sag ? { ...p, yuvarlakSol: sol, yuvarlakSag: sag } : p
    })
  })()

  /*
   * ÜST ÜSTE / IZGARA YERLEŞİMİ — her ekranın dizilişteki sol üst köşesi
   * (dizX, dizY, metre) ve dizilişin toplam kutusu (dizEn, dizBoy). Çizenler
   * (2D, mekânlar, 3D) bu alanları görünce ekranı oraya koyuyor. Sıra
   * birleşimin sırası: üst üstede 1. ekran en üstte, ızgarada soldan sağa,
   * yukarıdan aşağı.
   */
  const ekranSeridi = (() => {
    if (!dizilim) return ekranSeridiHam
    const uyeler = grup.uyeler.map((id) => ekranSeridiHam.find((x) => x.id === id)).filter(Boolean)
    if (uyeler.length < 2) return ekranSeridiHam
    const harita = new Map()
    let enM = 0
    let boyM = 0
    if (dizilim === 'ust') {
      let y = 0
      for (const u of uyeler) {
        harita.set(u.id, { dizX: 0, dizY: y })
        y += u.hm || 0
        enM = Math.max(enM, u.wm || 0)
      }
      boyM = y
    } else {
      const sutEn = []
      const satBoy = []
      uyeler.forEach((u, k) => {
        const c = k % izgaraSut
        const r = Math.floor(k / izgaraSut)
        sutEn[c] = Math.max(sutEn[c] || 0, u.wm || 0)
        satBoy[r] = Math.max(satBoy[r] || 0, u.hm || 0)
      })
      const xs = [0]
      const ys = [0]
      sutEn.forEach((w, i) => (xs[i + 1] = xs[i] + w))
      satBoy.forEach((h, i) => (ys[i + 1] = ys[i] + h))
      uyeler.forEach((u, k) => harita.set(u.id, { dizX: xs[k % izgaraSut], dizY: ys[Math.floor(k / izgaraSut)] }))
      enM = xs[sutEn.length]
      boyM = ys[satBoy.length]
    }
    return ekranSeridiHam
      .filter((x) => harita.has(x.id))
      .map((x) => ({
        ...x,
        ...harita.get(x.id),
        dizEn: enM,
        dizBoy: boyM,
        yon: 0,
        cizimYon: undefined,
        olcek: 1,
        solKirim: 0,
        sagKirim: 0,
        yuvarlakSol: false,
        yuvarlakSag: false,
      }))
  })()
  const dizKutu = dizilim && ekranSeridi[0]?.dizEn > 0 ? { en: ekranSeridi[0].dizEn, boy: ekranSeridi[0].dizBoy } : null

  /*
   * Fotoğraf akışında ekranlar tek tek yerleşiyor ve her biri kendi
   * dörtgeniyle çiziliyor; şerit yalnızca fotoğrafsız sahnelerde anlamlı.
   */
  /*
   * FOTOĞRAF GELENE KADAR TASARIM OLDUĞU GİBİ DURUYOR.
   *
   * Fotoğraf akışında ekranlar tek tek yerleştiriliyor, bu yüzden şerit
   * kapanıyordu. Ama "Kendi fotoğrafım"a basmak akışı BAŞLATMIYOR:
   * fotoğraf daha yüklenmemişken de şerit kapanıyor ve çok ekranlı bir
   * tasarım tek ekrana düşüyordu — kullanıcı tasarımının bozulduğunu
   * sanıyordu. Şerit ancak fotoğraf yüklendiğinde kapanıyor.
   */
  const cokluAktif = (scene !== 'ozel' || !ozelSahne) && ekranParcalari.length > 1

  /*
   * VARSAYILAN BAKIŞ — BİR EKRAN KARŞIDAN DÜZ.
   *
   * Çoklu tasarım her zaman karşıdan (yaw = 0) çiziliyordu: L'de iki kol da
   * eğik duruyor, hiçbirinin yüzü görünmüyordu — kullanıcı kurduğu şeyi
   * ancak fareyle çevirdikten sonra görebiliyordu. Bakış artık bir ekranı
   * karşıya alacak kadar çevrilmiş geliyor:
   *   2 ekran   → 1. ekran karşıda, 2. ekran sağında,
   *   tek sayı  → ortadaki ekran karşıda,
   *   çift sayı → ortadaki iki ekranın EKLEMİ karşıda, görünüm simetrik.
   *
   * Küpe dokunulmuyor: onun kendi duruş açısı var (bkz. KUP_DURUS_ACISI).
   * Açı, ekranların ÇİZİM yönünden okunuyor; Birlesim2D zinciri aynı
   * açılarla kuruyor, yani ekranın yüzü tam karşıya geliyor.
   */
  /* L'de bakış sağ duvara bu oranda dönük: tam karşıdan bakınca sağ ekran çizgiye iniyordu. */
  const L_YAN_GORUNUM = 0.2
  const varsayilanYaw = (() => {
    const uyeler = Array.isArray(grup?.uyeler) ? grup.uyeler : null
    if (!uyeler || uyeler.length < 2 || grup.tip === 'kutu') return 0
    const acilar = uyeler
      .map((id) => ekranSeridi.find((x) => x.id === id))
      .filter(Boolean)
      .map((x) => (Number.isFinite(x.cizimYon) ? x.cizimYon : x.yon))
      .filter((a) => Number.isFinite(a))
    const n = acilar.length
    if (n < 2) return 0
    /*
     * KÖŞE TAM ORTADA.
     *
     * Bakış, ortadaki EKRANI karşıya alıyordu: iki ekranlı bir L'de o,
     * birinci ekrandı; köşe kenarda kalıyor, ikinci ekran yana doğru
     * kaçıyordu. Bakış artık iki UÇ ekranın tam ortasını karşıya alıyor,
     * yani şeklin kendi simetri ekseni ekranın ortasına geliyor: L'nin
     * köşesi tam ortada, iki kolu eşit açıyla duruyor.
     *
     * Öteki şekiller değişmiyor: düz tasarımda bütün açılar aynı olduğu
     * için orta da aynı; U'da iki uç kanat simetrik olduğu için orta yine
     * ortadaki ekranın açısı.
     */
    /*
     * L TİPİNDE SOL EKRAN KARŞIDA (L_SOL_DUZ): sol ekran düz, sağ ekran sağ
     * duvarda — gerçek bir oda köşesi gibi. Dışa dönükte sağ ekran arkaya
     * kaçıp görünmez olurdu; orada ve öteki şekillerde bakış simetrik.
     */
    const hedef =
      L_SOL_DUZ && yerlesimSekli(grup, grup.tip) === 'l' && (grup.lYon || 'ice') === 'ice' ? acilar[0] + (acilar[n - 1] - acilar[0]) * L_YAN_GORUNUM : (acilar[0] + acilar[n - 1]) / 2
    /*
     * EK AÇI YOK — BAKIŞ SİMETRİK.
     *
     * Köşe görünsün diye bakış kanatların ortalamasına doğru 12° daha
     * çevriliyordu. Bu, U'yu bozuyordu: bir kanat açılırken öteki TAM
     * YANDAN görünmenin de ötesine geçip ARKASINI dönüyor, yani kasanın
     * koyu yüzeyi olarak çiziliyordu (AVM ve şehir meydanında "sol kanat
     * siyah"). Hedef ekran artık tam karşıda; U'nun iki kanadı eşit açıyla
     * ve ikisi de yüzü görünecek biçimde duruyor. Köşeyi gösteren şey açı
     * değil, perspektif (bkz. Birlesim2D → ZAYIF_PERSPEKTIF).
     */
    /* CSS rotateY ile zincirin açısı aynı işaretli (bkz. Birlesim2D). */
    return -(hedef * 180) / Math.PI
  })()

  /*
   * ELLE DÖNDÜRÜLDÜYSE VARSAYILAN BAKIŞ GERİ GELMİYOR.
   *
   * Bakış ekran eklenince, silinince ya da eklem açısı değişince yeniden
   * kuruluyor. Kullanıcı tasarımı fareyle çevirdiyse kendi açısı korunuyor;
   * "Yönü sıfırla" ve çift tıklama bu bayrağı temizleyip varsayılana
   * döndürüyor (bkz. onDonus).
   */
  const elleDonusRef = useRef(false)
  useEffect(() => {
    if (elleDonusRef.current) return
    setGrupDonus((d) =>
      Math.abs((d?.yaw || 0) - varsayilanYaw) < 0.01 && !(d?.egim || 0)
        ? d
        : { yaw: varsayilanYaw, egim: 0 },
    )
  }, [varsayilanYaw])

  /*
   * KAPLANAN ALAN — BİRLEŞİM TEK PARÇA GİBİ SAYILIYOR.
   *
   * Enler yan yana diziliyormuş gibi toplanıyordu: küpün dört yüzü ve U'nun
   * kanatları duvarda yan yana yer kaplamadığı hâlde toplama giriyor, duvar
   * kendiliğinden büyüyor ve yanlarda ekran yokken boşluk kalıyordu
   * (bkz. birlesimKapladigi). Birleşim önden kapladığı kadar sayılıyor;
   * birleşim dışındaki ekranlar gerçekten yan yana olduğu için toplanıyor.
   */
  const grupUyeId = Array.isArray(grup?.uyeler) && grup.uyeler.length > 1 ? grup.uyeler : null
  const grupKapladigi = grupUyeId
    ? birlesimKapladigi(
        ekranSeridi.filter((x) => grupUyeId.includes(x.id)),
        grup.tip === 'kutu',
      )
    : null
  const tekDuranlar = ekranParcalari.filter((x) => !(grupKapladigi && grupUyeId.includes(x.id)))
  const kaplananEn = dizKutu
    ? dizKutu.en
    : (grupKapladigi?.enM || 0) + tekDuranlar.reduce((t, x) => t + (x.wm || 0), 0)
  const kaplananBoy = dizKutu
    ? dizKutu.boy
    : Math.max(
        grupKapladigi?.boyM || 0,
        ...tekDuranlar.map((x) => x.hm || 0),
        0,
      )

  const tasarimWm = cokluAktif ? kaplananEn : ekranWm
  const tasarimHm = cokluAktif ? kaplananBoy : ekranHm

  /*
   * ═══════════════════════════════════════════════════════════════════
   * KİOSKTA "TASARIM" EKRAN DEĞİL, GÖVDENİN TAMAMI.
   *
   * Mekândaki sığdırma, ortalama ve duvar sınırları ekranın metre
   * ölçüsüne bakıyordu; kiosk gövdesi o hesabın tamamen dışındaydı.
   * Sonuç: ekran alanın içinde kalıyor ama totemin kasası ve kaidesi
   * alandan dışarı taşıyordu — kullanıcının gördüğü hata buydu.
   *
   * Gövde ekranın birim karesine oranlı yazılı (bkz. kioskModelleri.js).
   * O oranla çarpılınca kioskun TAMAMININ metre ölçüsü çıkıyor; gövde
   * yoksa katlar 1, yani hiçbir şey değişmiyor.
   * ═══════════════════════════════════════════════════════════════════
   */
  const kioskSinir = kioskVar && kioskModel ? govdeSinirlari(kioskModel) : null
  const govdeEnKat = kioskSinir ? Math.max(1, kioskSinir.sagE - kioskSinir.solE) : 1
  const govdeBoyKat = kioskSinir ? Math.max(1, kioskSinir.altE - kioskSinir.ustE) : 1
  const butunWm = tasarimWm * govdeEnKat
  const butunHm = tasarimHm * govdeBoyKat

  /*
   * BİRLEŞİMİN DERİNLİĞİ VAR MI — eklemlerden biri düz değilse var.
   *
   * Düz dizilmiş ekranlar duvara asılıyor; açılı, L, U ve küp ise odaya
   * doğru uzanıp zemine basıyor (bkz. mekanKayma).
   */
  const grupDerinligiVar = (() => {
    if (!grup || !Array.isArray(grup.uyeler) || grup.uyeler.length < 2) return false
    if (grup.tip === 'kutu') return true
    return grup.uyeler.slice(0, -1).some((_, j) => {
      const a =
        grup.eklemler?.[j]?.aci ??
        eklemVarsayilanAcisi(grup.tip, j, grup.uyeler.length)
      return Math.abs((Number(a) || 180) - 180) > 1
    })
  })()

  /*
   * GRUP DUVARDAN BÜYÜK MÜ — tek ekranın sınırı yetmiyor.
   *
   * Sınır yalnızca ELDEKİ ekranın büyütülmesini durduruyordu; grup başka
   * bir ekran eklendikten sonra duvarı aştığında hiçbir uyarı çıkmıyor,
   * kullanıcı sığmayan bir tasarımı sığıyor sanıyordu. Ölçü kaplanan
   * alandan: birleşimde enler yan yana toplanmıyor.
   */
  const grupToplamWm = kaplananEn
  const grupEnBuyukHm = kaplananBoy
  const grupDuvariAsiyor =
    (Number(width) > 0 && grupToplamWm > Number(width) + 1e-6) ||
    (Number(height) > 0 && grupEnBuyukHm > Number(height) + 1e-6)

  /*
   * BU BLOK TASARIM ÖLÇÜSÜNÜN TANIMINDAN SONRA DURMAK ZORUNDA.
   *
   * Aşağıdaki useEffect'in bağımlılık dizisi tasarimWm/tasarimHm'i ÇİZİM
   * SIRASINDA okuyor. Blok yukarıdayken bu değişkenler henüz tanımlanmamış
   * oluyordu ve uygulama açılışta "Bir şeyler ters gitti" ekranına düşüyordu.
   */
  /*
   * ADAYLARI TAZELE — YERLEŞİME DOKUNMADAN.
   *
   * Aday kareleri artık tasarımın gerçek ölçüsünde çiziliyor; kabin sayısı
   * ya da mesafe değişince o kareler de değişmeli. Ama bu bir "yeniden
   * yerleştir" değil: kullanıcının seçtiği yüzey olduğu gibi kalıyor,
   * yalnızca öneri kareleri yeni ölçüye göre aranıyor.
   *
   * Ağır modeller önbellekte olduğu için bu arama saniyenin altında
   * sürüyor; "inceleniyor" katmanı bu yüzden gösterilmiyor.
   */
  const adaylariTazele = async () => {
    const gorsel = ozelSahneGorsel.current
    if (!ozelSahne || !gorsel) return
    try {
      const kayit = await ozelMekanKaydi(
        ozelSahne.dosya,
        gorsel,
        tasarimWm / tasarimHm,
        ozelMesafeM,
        tasarimWm,
        TASLAK_KIPI,
      )
      if (kayit) setOzelSahne(kayit)
    } catch {
      /* tazeleme başarısızsa eski kareler kalsın */
    }
  }
  const adaylariTazeleRef = useRef(null)
  adaylariTazeleRef.current = adaylariTazele
  useEffect(() => {
    if (scene !== 'ozel' || !ozelSahne?.dosya) return undefined
    /* Artı/eksi düğmesine üst üste basılırken her tıkta aramaya gerek yok. */
    const zaman = setTimeout(() => adaylariTazeleRef.current?.(), 450)
    return () => clearTimeout(zaman)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasarimWm, tasarimHm, ozelMesafeM, scene, ozelSahne?.dosya])

  /*
   * EKRANIN DIŞ HATTI (0..1 arası oranlarla, sol üst köşe 0,0).
   *
   * Mekân çizimindeki kasa şimdiye kadar DİKDÖRTGENDİ; iç L tipi ekranın
   * arkasında çerçeve ekranı takip etmiyor, köşesi kırık ekranın çevresinde
   * düz bir dikdörtgen duruyordu. Hat buradan üretilip mekâna veriliyor.
   *
   * L yoksa null döner ve mekân eskisi gibi dikdörtgen kasa çizer.
   */
  /*
   * Duvara sığan yatay/dikey dizilim seçenekleri.
   * Kartlara tıklanınca oryantasyon + sütun/satır uygulanır.
   */
  /*
   * DİZİLİM KARTLARI ÖLÇÜLEN DUVARA GÖRE.
   *
   * Kartlar sol paneldeki "Duvar" ölçüsünden hesaplanıyordu; o alan kendi
   * fotoğrafıyla ilgisiz, varsayılanı 1 × 1 metre. Kullanıcı fotoğrafta 30 × 21
   * santimlik bir alan ölçtükten sonra "maksimum kapasite" kartına basınca
   * 3 × 6 dizilim, yani 0,96 × 0,96 metrelik bir tasarım seçiliyordu: ölçtüğü
   * alanın üç katı. Tasarım fotoğrafı baştan aşağı kaplıyor ve öyle kalıyordu.
   *
   * Fotoğrafta ölçülmüş bir alan varsa kartlar ONA göre hesaplanıyor. Ölçü
   * kutusu hâlâ seçimi ENGELLEMİYOR (bkz. EN_COK_KABIN_EKSEN yorumu) —
   * sütun/satır elle istenildiği kadar artırılabiliyor; değişen tek şey,
   * kartların önerdiği dizilimin artık gerçekten o duvara ait olması.
   */
  /*
   * KARTLAR DÜĞMEYLE AYNI DUVARA BAKIYOR.
   *
   * Bir ara kartlar ölçü kutusuna (duvarOlcu) göre hesaplanmıştı. Niyet
   * iyiydi ama yanlıştı: hemen yanlarındaki "Duvara sığdır" düğmesi SOL
   * PANELDEKİ Duvar ölçüsünü kullanıyor. İkisi ayrışınca kartta yazan
   * dizilim ile düğmenin uyguladığı dizilim farklı çıkıyordu.
   *
   * Bu bölümün işi tek cümleyle: SOL PANELDEKİ duvara en çok LED'i
   * yerleştirmek ve yatay/dikey dizilimi karşılaştırmak. Ölçü kutusuyla
   * karşılaştırma ayrı bir iş ve sağ paneldeki "Tasarımı duvara tam sığdır"
   * onu yapıyor; taşma da taramayla işaretleniyor.
   */

  /*
   * L TİPİ EKRANDA KİOSK ÇİZİLMİYOR.
   *
   * L ekran köşeye giydirilen bir yüzey: iki duvarı ya da bir sütunu
   * sarıyor. Altına kasa, direk ve kaide çizmek yanlış bir ürün gösteriyordu
   * — o gövde dik dörtgen bir totem varsayıyor ve L'nin çıkıntısıyla
   * çakışıyor. Bu yüzden L varken mekân yalnızca ekranı çiziyor.
   */
  const lTipiVar = cokluAktif
    ? ekranParcalari.some((s) => (s.type || 'flat') === 'lshape')
    : (screenType || 'flat') === 'lshape'

  /*
   * ODA TASARIMIN ŞEKLİNİ ALMIYOR.
   *
   * Bir ara odanın arka ucu tasarımın kırık hattından kuruluyordu: 150°'lik
   * bir U'da oda dar bir koridora, dış mekânda da bina ince bir kuleye
   * dönüşüyordu. Mekânın ölçüsü KULLANICININ girdiği duvar ölçüsü; açılı
   * tasarım onun önünde duruyor.
   */

  const ekranSekli = useMemo(() => {
    if (!(tasarimWm > 0) || !(tasarimHm > 0)) return null
    // Tek ekranda da tür bilgisi var; çoklu ekranda her ekranın kendi türü
    const parcalar = cokluAktif
      ? ekranParcalari.map((s) => ({ cols: s.cols, rows: s.rows, type: s.type, leftCols: s.leftCols, rightCols: s.rightCols }))
      : [{ cols: Math.max(1, cols), rows: Math.max(1, rows), type: screenType || "flat" }]
    // Hepsi düzse mekân eskisi gibi dikdörtgen kasa çizsin
    if (!parcalar.some((p) => p.type === "lshape" || p.type === "curved" || p.type === "curvedIn")) return null

    const oranX = tasarimWm / tasarimHm
    const p = L_KIRILMA_PCT / 100
    const ADIM = 28 // yay örnekleme çözünürlüğü

    const ust = []
    const altParcalar = []   // her parça kendi alt kenarını sırayla verir
    let x = 0
    parcalar.forEach((s) => {
      const w = (s.cols * cwM) / tasarimWm       // genişlik oranı
      const h = (s.rows * chM) / tasarimHm       // yükseklik oranı
      const taban = 1 - h                        // ekranlar ALTA hizalı
      const x0 = x
      const x1 = x + w
      const altBu = []

      if (s.type === "curved" || s.type === "curvedIn") {
        /*
         * Kavisli ekranın dış hattı bir yay. Kavis derinliği ekranın kendi
         * GENİŞLİĞİNİN oranı olarak veriliyor (curveDepthFor); burada yükseklik
         * birimine çevriliyor ki hat kutuya oturabilsin. Formül CurvedScreen /
         * curvedRenderer ile aynı: d = amp·(1 − t²)/2, t = -1..+1.
         */
        const icbukey = s.type === "curvedIn"
        const amp = (Math.max(0, Math.min(100, curveAmount)) / 100) * curveDepthFor(icbukey) * w * oranX
        /*
         * Tuval kutunun `maxD/2` üstüne yerleşiyor ve çizim içeride aynı kadar
         * aşağı kaydırılıyor (bkz. CurvedScreen + curvedRenderer). İki kayma
         * sadeleşiyor: kutu koordinatında kenar yalnızca ±d kadar oynuyor.
         */
        for (let i = 0; i <= ADIM; i++) {
          const u = i / ADIM
          const t = 2 * u - 1
          const d = (amp * Math.max(0, 1 - t * t)) / 2
          const nx = x0 + w * u
          ust.push([nx, taban + (icbukey ? d : -d)])
          altBu.push([nx, taban + h + (icbukey ? -d : d)])
        }
      } else if (s.type === "lshape") {
        const lc = Math.max(1, s.leftCols || Math.ceil(s.cols / 2))
        const rc = Math.max(1, s.rightCols || Math.max(1, s.cols - lc))
        const kirilma = x0 + w * (lc / (lc + rc))
        ust.push([x0, taban], [kirilma, taban + h * p], [x1, taban])
        altBu.push([x0, 1], [kirilma, 1 - h * p], [x1, 1])
      } else {
        ust.push([x0, taban], [x1, taban])
        altBu.push([x0, 1], [x1, 1])
      }

      altParcalar.push(altBu)
      x = x1
    })

    // Alt kenar sağdan sola dönerken: parçaların sırası ve her parçanın kendi
    // noktaları ters çevrilir (sıralamayla değil — yay noktaları x eşit olsa da
    // sırası bozulmamalı).
    const alt = altParcalar.reverse().flatMap((noktalar) => [...noktalar].reverse())
    return [...ust, ...alt]
  }, [cokluAktif, ekranParcalari, cols, rows, screenType, curveAmount, tasarimWm, tasarimHm, cwM, chM])

  /*
   * KIOSK AYAĞININ YATAY YERİ (0..1, ekran kutusunda).
   *
   * L tipi ekran ortada bir köşe yapar; taşıyıcı direk o köşenin altına
   * gelir, çünkü ağırlık orada toplanır ve iki kanat oradan ayrılır.
   * Kanatların sütun sayısı farklıysa köşe ortada değildir, direk de
   * ortada olmamalı. L yoksa değer 0,5 — yani eskisi gibi tam orta.
   */
  const ayakOrani = useMemo(() => {
    const parcalar = cokluAktif
      ? ekranParcalari.map((s) => ({ cols: s.cols, type: s.type, leftCols: s.leftCols, rightCols: s.rightCols }))
      : [{ cols: Math.max(1, cols), type: screenType || 'flat' }]
    if (!(tasarimWm > 0)) return 0.5
    const toplamCols = parcalar.reduce((a, s) => a + s.cols, 0)
    if (!toplamCols) return 0.5
    let gecen = 0
    for (const s of parcalar) {
      if (s.type === 'lshape') {
        const lc = Math.max(1, s.leftCols || Math.ceil(s.cols / 2))
        const rc = Math.max(1, s.rightCols || Math.max(1, s.cols - lc))
        return (gecen + s.cols * (lc / (lc + rc))) / toplamCols
      }
      gecen += s.cols
    }
    return 0.5
  }, [cokluAktif, ekranParcalari, cols, screenType, tasarimWm])

  /*
   * MEKÂNDAKİ DUVAR GİRİLEN ÖLÇÜDE.
   *
   * Duvar "en az tasarım kadar" çiziliyordu: 0,90 m yazılan duvar, 1,28
   * m'lik tasarımla birlikte 1,28 m çiziliyor ve kullanıcının yazdığı sayı
   * ekranda hiçbir şeye karşılık gelmiyordu. Duvar ne yazıldıysa o;
   * tasarım büyükse duvarın dışına taşıyor ve uyarı çıkıyor
   * (bkz. tasarimDuvardanBuyuk).
   */
  /*
   * L KÖŞEDE HER KANAT KENDİ DUVARINDA (hazır mekânlar).
   *
   * Ekranların ayrı duvarı varken mekânın arka duvarı iki duvarın TOPLAMI
   * çiziliyordu. Oysa L'de karşıdaki ekran karşı duvarda, öteki yan
   * duvarda duruyor: arka duvar karşıdaki ekranın duvarı, yan duvarın
   * derinliği de yandaki ekranın duvarı. (lCokluMekan ile aynı koşul;
   * o burada henüz tanımlı olmadığı için koşul burada yeniden kuruluyor.)
   */
  const lAyriDuvarlari = (() => {
    if (!ayriDuvar || scene === 'ozel' || ekranParcalari.length !== 2) return null
    const mekanVar = scene === SALON_ID || scene === CEPHE_ID || !!sahneBul(scene)?.duvarKutu
    const e0 = grup?.eklemler?.[0]?.aci ?? 0
    const lMi = grup?.tip === 'l' || (grup?.tip === 'acili' && grup.eklemler?.length === 1 && e0 >= 60 && e0 <= 179)
    if (!mekanVar || !lMi || (grup.lYon || 'ice') !== 'ice') return null
    const k = lKoseSecim ?? (L_SOL_DUZ ? 'sag' : 'sol')
    if (k === 'orta') return null
    const [a, b] = ekranParcalari
    const on = ekranDuvari(k === 'sag' ? a : b)
    const yan = ekranDuvari(k === 'sag' ? b : a)
    return on && yan ? { onM: on.en, yanM: yan.en } : null
  })()
  /*
   * U TİPİNDE ARKA DUVAR ORTADAKİ EKRANIN KENDİ DUVARI (bkz. U_MEKAN_DUVAR).
   * Yan duvarlar 1. ve 3. ekranın duvarı; arka duvar toplam değil.
   */
  const uMekanTipi =
    U_MEKAN_DUVAR &&
    ekranParcalari.length === 3 &&
    (grup?.lYon || 'ice') === 'ice' &&
    (grup?.tip === 'u' ||
      (grup?.tip === 'acili' &&
        grup.eklemler?.length === 2 &&
        grup.eklemler.every((e) => Math.abs((Number(e?.aci) || 0) - 90) < 1)))
  const uArkaDuvarM = (() => {
    if (!uMekanTipi || scene === 'ozel') return null
    /* Ekranlar birleşik: arka duvar ortadaki ekranın kendisi (bkz. U_EKRAN_BIRLESIK). */
    if (U_EKRAN_BIRLESIK && (scene === SALON_ID || scene === CEPHE_ID || !!sahneBul(scene)?.duvarKutu) && ekranParcalari[1]?.wm > 0) return ekranParcalari[1].wm
    if (!ayriDuvar) return null
    const d = ekranDuvari(ekranParcalari[1])
    return d ? d.en : null
  })()
  const mekanDuvarWm = Math.max(0.1, uArkaDuvarM || lAyriDuvarlari?.onM || Number(width) || 0)
  const mekanDuvarHm = Math.max(0.1, Number(height) || 0)
  const panoOlcek =
    panoSahne && tuvalBoyut.w && ekranWm > 0 && ekranHm > 0
      ? (() => {
          const denemeH = (100 * ekranHm) / ekranWm
          const d = panoOlculeri(100, denemeH)
          const ust = d.ekranUst + denemeH / 2 // ekran merkezinin üstünde kalan
          const alt = d.H - ust // altında kalan (direk, taban)
          // 0,88: ölçü etiketleri panonun dışında duruyor, onlara da yer kalsın
          const yariW = (tuvalBoyut.w / 2) * 0.88
          const yariH = (tuvalBoyut.h / 2) * 0.88
          const kat = Math.min(yariW / (d.W / 2), yariH / ust, yariH / alt)
          const sigdir = (100 * kat) / ekranWm
          return Math.min(tuvalBoyut.w / PANO_SAHNE_EN_M, sigdir)
        })()
      : null
  /*
   * FOTOĞRAFLI mekânın ölçeği — GERÇEK METRE.
   *
   * Fotoğraf sabit ve gerçek ölçüsü biliniyor (`panelEnM`, bkz. sahneler.js),
   * dolayısıyla fotoğrafın kendi px/m'si sabittir. Ekran de tam o ölçekte
   * çiziliyor: 2 m'lik bir tasarım 7 m'lik panonun üçte birini kaplıyor,
   * 10 m'lik bir tasarım panodan taşıyor. Taşması hata değil, bilgi.
   *
   * ESKİDEN: ekran panelin TAM YERİNE sığdırılıyordu. Görüntü derli topluydu
   * ama yanlıştı — 2 m'lik ekranla 10 m'lik ekran tuvalde birebir aynı
   * büyüklükte çıkıyordu, yani mekân hiçbir ölçü bilgisi vermiyordu. Toplantı
   * salonunda da aynı kusur vardı ve gerçek ölçüye geçilerek düzeltildi.
   */
  const fotoSahne = scene === 'ozel' ? ozelSahne : sahneBul(scene)
  /*
   * MEKANDA SURUKLEME.
   *
   * Ekranin mekan icindeki yeri sabit degil: musteri onu vitrinin onunde,
   * girisin yaninda ya da koridorun solunda gormek isteyebilir. Kayma
   * METRE olarak tutuluyor (bkz. useSurukleme) — pencere boyutlandiginda
   * ekran mekan icinde kendiliginden yer degistirmesin diye.
   *
   * Yalnizca fotografli mekanlarda acik: cizilmis mekanlarda ekranin yeri
   * odanin geometrisine bagli, oradan koparilmasi anlamsiz olurdu.
   */
  const surukleAktif = !!fotoSahne?.kiosk

  /*
   * SAHNE YAKINLIGI — "kamera geri cekiliyor" etkisi.
   *
   * Kucuk bir kiosk, fotografin cekildigi mesafeden bakildiginda nokta
   * gibi kaliyor; buyuk bir billboard ise kadraja sigmiyor. Cozum, tek
   * bir fotograf uzerinde kamerayi yaklastirip uzaklastirmak.
   *
   * Bakis mesafesi ekranin kendi olcusunden geliyor: ekran buyudukce onu
   * butun olarak gorebilmek icin geriye cekilmek gerekir. Baskin kenarin
   * 4,5 kati, 3-22 m arasina sikistirilmis hali.
   *
   * Modelin kendi en uygun izleme mesafesi de bir ALT SINIR sayiliyor:
   * piksel araligi geregi o mesafeden yakina gelinemez, gelinirse tek tek
   * pikseller secilir. Formule eklenen tek sart bu.
   */
  const OTO_EN_AZ_M = 3
  /* Otomatik mesafenin üst sınırı — varsayılan kadraj bununla kuruluyor. */
  const OTO_EN_COK_M = 22
  /*
   * ELLE AYARDA ÜST SINIR 60 m.
   *
   * 22 metrede arka plan küçülmeyi bırakıyordu: sebebi, fotoğrafın küçülünce
   * kenarlarda boş şerit bırakmasıydı. O boşluk artık fotoğrafın kendisinin
   * büyütülüp bulanıklaştırılmış kopyasıyla dolduruluyor (bkz. PanoFoto
   * "KENAR TAMAMLAMA"), dolayısıyla sınırı tutmanın karşılığı kalmadı;
   * kullanıcı 60 metreye kadar gerçekten uzaklaşabiliyor. Otomatik mesafe
   * ise 22'de kalıyor ki varsayılan görünüm değişmesin.
   */
  const ZOOM_EN_COK_M = 60
  const otoIzlemeM = useMemo(() => {
    const baskin = Math.max(tasarimWm, tasarimHm)
    const modelin = viewingDistanceFor(selectedModel, cols, rows) || 0
    const ham = Math.max(baskin * 4.5, modelin)
    return Math.min(OTO_EN_COK_M, Math.max(OTO_EN_AZ_M, ham))
  }, [tasarimWm, tasarimHm, selectedModel, cols, rows])

  /** Yururlukteki mesafe: elle secildiyse o, yoksa otomatik hesap. */
  const izlemeMesafesi = izlemeM != null ? izlemeM : otoIzlemeM

  /*
   * İZLEME MESAFESİ — AVM VE ŞEHİR MEYDANINDA BİLGİ, AYAR DEĞİL.
   *
   * Bu iki sahnede duvar dokuz dilimle esniyor; ölçeği duvarın kendisi
   * taşıyor ve yakınlaştırma hesabı onlar için zaten sabitleniyor
   * (bkz. sahneYakinlik: duvarKutu olan sahnede yakınlık 1'e sabitleniyor). Yani
   * paneldeki mesafe alanı orada hiçbir şey yapmıyordu; çalışmayan bir
   * düğme, bozuk bir düğmeden beterdir.
   *
   * Yerine gerçekten işe yarayan bilgi konuyor: SEÇİLEN MODELİN uygun
   * izleme mesafesi. Bu değer çizim zincirine HİÇ girmiyor — ne yakınlık,
   * ne duvar ölçeği, ne 3B duruş, ne kabin sayısı. Yalnızca gösteriliyor.
   * Bu yüzden izlemeM durumuna da dokunulmuyor, ayrı bir türetilmiş
   * değer olarak duruyor.
   */
  const izlemeBilgiSahnesi = !!fotoSahne?.duvarKutu
  const onerilenIzlemeM = useMemo(
    () => viewingDistanceFor(previewModel, cols, rows) || 0,
    [previewModel, cols, rows],
  )
  /*
   * FOTOĞRAFTA ÖLÇEK = MESAFE.
   *
   * Kendi fotoğrafında kadrajın kaç metre olduğunu yalnızca kamera uzaklığı
   * söylüyor. Ayrı bir "çekim mesafesi" alanı yerine kullanıcının girdiği
   * mesafe doğrudan ölçeğe bağlandı: tek sayı, tek yerde.
   */
  /*
   * FOTOĞRAFTA MESAFE, TASARIMDAN BAĞIMSIZ.
   *
   * Otomatik mesafe (otoIzlemeM) tasarımın ÖNERİLEN İZLEME mesafesidir ve
   * ekran büyüdükçe büyür. Fotoğraflı mekânda bu değer ölçeği belirlediği
   * için ekran ne kadar büyütülürse kadraj da o kadar büyüyor, yani duvar
   * kendiliğinden genişliyordu: 3 metrelik bir ofis duvarına 12 metrelik
   * ekran "sığıyormuş" gibi görünüyordu.
   *
   * Artık fotoğraf seçilince mesafe bir kez gerçek bir çekim mesafesine
   * (VARSAYILAN_MESAFE_M) sabitleniyor; sonrasını kullanıcı giriyor.
   * Ölçek yalnızca bu sayıdan geliyor, tasarımdan değil.
   */
  useEffect(() => {
    if (scene !== 'ozel' || !ozelSahne) return
    if (izlemeM == null) setIzlemeM(VARSAYILAN_MESAFE_M)
  }, [scene, ozelSahne, izlemeM])

  useEffect(() => {
    if (scene !== 'ozel' || !ozelSahne) return
    setOzelMesafeM((onceki) => (Math.abs(onceki - izlemeMesafesi) < 0.01 ? onceki : izlemeMesafesi))
  }, [scene, ozelSahne, izlemeMesafesi])

  /*
   * SAHNE YAKINLIGI — mesafenin arka plana yansimasi.
   *
   * Uzaklastikca kamera geri cekiliyor (zoom out), yaklastikca iceri
   * giriyor. Sinirlar dar: 1,22 uzerinde fotograf cozunurlugunu kaybediyor,
   * 0,84 altinda kenarlardan disari cikiyor.
   *
   * Yalnizca arka plan <img> ogesine uygulaniyor (bkz. PanoFoto). Kiosk,
   * olcu etiketleri ve surukleme katmani ayni kaliyor; ekranin en-boy orani,
   * modul hesabi ve icerik orani hicbir sekilde etkilenmiyor.
   */
  const sahneYakinlik = useMemo(() => {
    /*
     * KENDİ FOTOĞRAFI: yakınlık ÇEKİM MESAFESİNDEN.
     *
     * Mesafeyi değiştirmek kamerayı ileri geri götürmek demek; o zaman
     * yalnızca tasarım değil, arka plan da yakınlaşıp uzaklaşmalı.
     * z = referans mesafe / seçilen mesafe: 15 m referansında 7,5 m
     * seçilirse görüntü iki katına çıkıyor.
     *
     * SINIR: uzaklaşırken fotoğraf küçülüyor ve kenarlarda boşluk kalıyor
     * — elimizde o kareden fazlası yok, uydurmak yerine olanı gösteriyoruz.
     * Bu yüzden 0,55 altına inmiyor.
     */
    /*
     * KULLANICININ KENDİ FOTOĞRAFI SABİT DURUYOR.
     *
     * Mesafe değişince fotoğrafı da yakınlaştırıp uzaklaştırıyordum; kadraj
     * her adımda büyüyüp küçüldüğü için kullanıcı neye baktığını
     * kaybediyordu. Artık fotoğraf hiç ölçeklenmiyor: mesafe yalnızca
     * ÖLÇEĞİ belirliyor, yani tasarımın o karede kaç piksel ettiğini
     * (kadraj genişliği = mesafe × 1,11 — bkz. ozelMekan.js).
     */
    if (fotoSahne?.tamGorunsun) return 1
    /*
     * DUVARI ESNEYEN SAHNELERDE YAKINLAŞTIRMA YOK.
     *
     * Orada ölçüyü duvarın kendisi taşıyor: duvar büyüyüp küçülüyor, mekân
     * yerinde kalıyor. Fotoğrafı ayrıca yakınlaştırmak ikinci bir ölçek
     * demek olurdu ve kullanıcının istemediği şey tam olarak buydu.
     */
    if (fotoSahne?.duvarKutu) return 1
    const ilerleme =
      (izlemeMesafesi - OTO_EN_AZ_M) / (ZOOM_EN_COK_M - OTO_EN_AZ_M)
    /*
     * 3 m'de 1,22 (kameranın ekrana girdiği en yakın hâl), 60 m'de 0,50
     * (kadraj küçülüp kenarları bulanık tamamlamaya bırakan en uzak hâl).
     * Alt sınır 0,84 idi; kenar tamamlama gelince kaldırıldı.
     */
    const zoom = 1.22 - ilerleme * 0.72
    const taban = Math.max(0.5, Math.min(1.22, zoom))

    /*
     * KÜÇÜK TASARIMDA KAMERA YAKLAŞIYOR.
     *
     * Ölçek gerçek olunca 1 m'lik bir ekran 33 metrelik meydanda haklı olarak
     * minicik kalıyor. Doğru çözüm ekranı büyütmek değil — o yalan olurdu —
     * kamerayı yaklaştırmak: arka plan da tasarım da aynı oranda büyüyor,
     * ikisinin birbirine oranı, yani ölçü doğruluğu, hiç değişmiyor.
     *
     * Hedef ölçülü: kadrajın enine göre ~%45'i. Üst sınır 1,3 — bir ara 2,4
     * idi ve küçük tasarımlarda kamera fotoğrafın içine dalıp kadrajı
     * tanınmaz hâle getiriyordu. Ölçek zaten gerçek; yakınlaşma sadece
     * küçük ekranı görünür tutmak için hafif bir dokunuş.
     */
    const yer = fotoYerlesim(fotoSahne, tuvalBoyut.w, tuvalBoyut.h)
    /* Ölçek duvar payından geliyorsa yakınlık hesabı da onu kullanmalı. */
    const olcekBirim =
      yer && fotoSahne?.duvarPayW > 0 && mekanDuvarWm > 0
        ? (yer.genislik * fotoSahne.duvarPayW) / mekanDuvarWm
        : yer?.pxPerM
    if (olcekBirim > 0 && butunWm > 0 && butunHm > 0 && tuvalBoyut.w > 0) {
      const w = butunWm * olcekBirim * taban
      const h = butunHm * olcekBirim * taban
      /*
       * SIĞMIYORSA KAMERA GERİ ÇEKİLİR — TASARIM KÜÇÜLTÜLMEZ.
       *
       * Eskiden tasarım tuvale sığmadığında ÖLÇEK kırpılıyordu (bkz. fotoOlcek).
       * Sonuç: arka plan mesafeyle küçülürken tasarım sığdırma sınırında
       * takılı kalıyor, 18 m'lik ekran 18 m'lik duvarı aşıyordu. Doğrusu
       * ikisini birlikte küçültmek: kadraj geri çekilir, oran korunur.
       *
       * Pay 150 px: WallPreview'in sahne modunda ayırdığı kenar payıyla aynı
       * (bkz. WallPreview `sahnePay`), yoksa orada ikinci bir kırpma olur.
       */
      const alanW = Math.max(180, tuvalBoyut.w - 150)
      const alanH = Math.max(140, tuvalBoyut.h - 150)
      /*
       * MESAFE HER ZAMAN İŞ GÖRMELİ.
       *
       * Sığdırma sınırını üst sınır olarak uygulayınca, büyük tasarımlarda
       * yakınlık hep o sınıra takılıyor ve mesafe düğmesi hiçbir şeyi
       * değiştirmiyordu (kullanıcının gördüğü hata buydu).
       *
       * Çözüm: sığdırma OTOMATİK MESAFEDEKİ kadrajı belirliyor; elle seçilen
       * mesafe ise bunun ÜZERİNE oran olarak biniyor. Otomatik mesafede
       * tasarım kadraja tam oturuyor, uzaklaştıkça küçülüyor, yaklaştıkça
       * büyüyüp kadrajı taşıyor — gerçekte de öyle olur.
       */
      const sigan = Math.min(alanW / (butunWm * olcekBirim), alanH / (butunHm * olcekBirim))
      const buyut = Math.min(1.3, Math.max(1, Math.min((alanW * 0.9) / w, (alanH * 0.9) / h)))
      const otoIlerleme = (otoIzlemeM - OTO_EN_AZ_M) / (ZOOM_EN_COK_M - OTO_EN_AZ_M)
      const tabanOto = Math.max(0.5, Math.min(1.22, 1.22 - otoIlerleme * 0.72))
      /*
       * KADRAJ = otomatik mesafedeki yakınlık, gerekiyorsa sığdırma kadar
       * KISILMIŞ hâli. `sigan` bir üst sınır; tek başına kullanılınca küçük
       * tasarımlarda (1 × 1 m) yakınlık 28-44 katına fırlıyor ve sahne
       * tanınmaz oluyordu — bir kez öyle oldu, sınır o yüzden burada.
       */
      const kadraj = Math.min(sigan, tabanOto * buyut)
      const oran = tabanOto > 0 ? taban / tabanOto : 1
      return Math.max(0.3, Math.min(2.2, kadraj * Math.max(0.3, Math.min(1.8, oran))))
    }
    return taban
  }, [fotoSahne, izlemeMesafesi, otoIzlemeM, ozelMesafeM, tuvalBoyut.w, tuvalBoyut.h, butunWm, butunHm, mekanDuvarWm])

  /*
   * FOTOĞRAFLI MEKÂNDA ÇİZİM ÖLÇEĞİ.
   *
   * Ölçek mekânın kendi ölçeğinden geliyor: 4 m'lik ekran, fotoğrafta 4 m'ye
   * denk gelen kadar piksel kaplıyor. Ama tasarım mekândan büyükse bu, ekranın
   * fotoğrafın dışına taşması demek — özellikle kendi fotoğrafında, çünkü orada
   * fotoğraf tuvale sığdırıldığı için üstte ve altta bant kalıyor ve taşan ekran
   * boşluğa çıkıyor.
   *
   * Bu yüzden ölçek, tasarımın (kiosk gövdesiyle birlikte) fotoğrafın içinde
   * kalacağı değerle sınırlanıyor. Sınır devreye girdiğinde ekran artık birebir
   * ölçekte değil; ama görünmeyen bir ekranın ölçeği de bir işe yaramıyor.
   */
  /*
   * AÇILI KANAT KADRAJA SIĞSIN.
   * İki ekranlı L'de yan kanat köşeden öne ve (90°'den geniş açıda) dışa
   * gidiyor; mekân yalnızca duvara göre ölçeklendiği için kanat tuvalden
   * taşıyordu. Ölçek hesabında duvar iki yandan kanadın taşma payı kadar
   * geniş sayılıyor: mekân biraz uzaklaşıyor, her şey kadrajda kalıyor.
   */
  const kanatTasmaM = (() => {
    if (!cokluAktif || ekranParcalari.length !== 2) return 0
    if ((grup?.lYon || 'ice') !== 'ice') return 0
    const aci =
      grup?.tip === 'l' ? 90 : grup?.tip === 'acili' && grup.eklemler?.length === 1 ? Number(grup.eklemler[0]?.aci) : 0
    if (!(aci >= 60 && aci <= 179)) return 0
    const yanM = ekranParcalari[0].wm || 0
    const phi = ((180 - aci) * Math.PI) / 180
    const taban = yanM * (Math.max(0, Math.cos(phi)) + 0.5 * Math.sin(phi))
    /*
     * KANADIN GERÇEK İZDÜŞÜMÜ SIĞSIN (bkz. featureFlags L_KANAT_KADRAJA_SIGAR).
     * Yarım kanat payı perspektifi saymıyordu: öne gelen kanat yakın ucunda
     * birkaç kat büyüyor ve tuvalden taşıyordu (Rabia: "sağ duvarın hepsi
     * görünmüyor"). Kanat, mekânda çizildiği hesapla (lKoseGeometri) iki
     * köşe için de ölçülüyor; sığmıyorsa pay büyütülüp kamera geri çekiliyor.
     */
    if (!L_KANAT_KADRAJA_SIGAR || !(tuvalBoyut.w > 0) || !(tuvalBoyut.h > 0)) return taban
    const ikinciM = ekranParcalari[1]?.wm || 0
    const boyM = Math.max(ekranParcalari[0].hm || 0, ekranParcalari[1]?.hm || 0)
    if (!(yanM > 0) || !(ikinciM > 0) || !(boyM > 0)) return taban
    const duvarHm = Math.max(0.1, Number(height) || 0)
    const kenarX = tuvalBoyut.w * 0.03
    const kenarY = tuvalBoyut.h * 0.03
    const sigar = (tasma) => {
      const olcek = mekanOlcegi(tuvalBoyut.w, tuvalBoyut.h, mekanDuvarWm + 2 * tasma, duvarHm)
      if (!(olcek > 0)) return true
      for (const kose of ['sol', 'sag']) {
        const g = lKoseGeometri({
          tuvalW: tuvalBoyut.w,
          tuvalH: tuvalBoyut.h,
          pxPerM: olcek,
          duvarWm: mekanDuvarWm,
          duvarHm,
          kose,
          onM: kose === 'sol' ? ikinciM : yanM,
          yanM: kose === 'sol' ? yanM : ikinciM,
          boyM,
          gozM: scene === SALON_ID ? 1.6 : null,
          kirilmaDerece: aci,
        })
        if (!g) continue
        for (const q of [...g.on.koseler, ...g.yan.koseler]) {
          if (q.x < kenarX || q.x > tuvalBoyut.w - kenarX || q.y < kenarY || q.y > tuvalBoyut.h - kenarY) return false
        }
      }
      return true
    }
    let tasma = taban
    for (let i = 0; i < 60 && !sigar(tasma); i++) tasma += 0.1 * Math.max(yanM, ikinciM)
    return tasma
  })()
  /* Şehir meydanı (park): kamera ve ölçek (bkz. meydanKamera.js). */
  const meydanKam = fotoSahne?.meydanPark
    ? meydanKamerasi({
        tuvalW: tuvalBoyut.w,
        tuvalH: tuvalBoyut.h,
        duvarWm: mekanDuvarWm,
        duvarHm: mekanDuvarHm,
        izlemeM: izlemeMesafesi,
        /*
         * Kadraj tek ekrana değil TASARIMIN TAMAMINA göre: L/U/Küp kanatları
         * ve derinliği de sığsın (kenarlarda boşlukla).
         */
        ekWm: Math.max(2 * kanatTasmaM, butunWm - mekanDuvarWm, grupDerinligiVar ? 0.35 * butunWm : 0, 0),
        ekHm: Math.max(0, butunHm - mekanDuvarHm),
      })
    : null
  const fotoOlcek = (() => {
    if (meydanKam) return meydanKam.pxPerM
    /*
     * HAZIR FOTOĞRAFLI MEKÂNLAR (AVM koridoru, şehir meydanı) ÖLÇEĞİ
     * TUVALDEN ALIYOR.
     *
     * Bu iki sahnede ölçek fotoğrafın kendi kalibrasyonundan geliyordu; sonuç
     * olarak aynı tasarım, arka plansız tuvale ve öteki mekânlara göre belirgin
     * biçimde küçük görünüyordu. Kullanıcı bütün mekânlarda aynı büyüklüğü
     * istedi: null dönünce WallPreview kendi sığdırma kuralını uyguluyor —
     * yani arka plansız tasarım ekranıyla birebir aynı boy.
     *
     * Bedeli: ekran artık fotoğraftaki panelin metre karşılığına kilitli değil.
     * Kendi fotoğrafında ölçek yine gerçek (mesafeden hesaplanıyor).
     */
    /*
     * TUVALE SIĞDIRMA KURALI KALDIRILDI — ÖLÇEK YİNE GERÇEK.
     *
     * Bir ara bu iki sahnede ölçeği tuvalden alıyordum ("her mekânda aynı
     * boyda görünsün"). Bedeli ağırdı: 2,88 m'lik bir ekran 18 metrelik taş
     * duvarın önünde 10 metre gibi duruyor, duvara yaslanmıyor, havada
     * asılı görünüyordu. Amaç fotogerçekçi bir önizleme olduğu için ölçek
     * artık sahnenin kendi kalibrasyonundan (panel genişliği / panelEnM)
     * geliyor; küçük tasarımların görünürlüğü ise sahnenin kendiliğinden
     * yakınlaşmasıyla çözülüyor (bkz. sahneYakinlik).
     */
    /*
     * DUVARI ESNEYEN SAHNE (AVM koridoru, şehir meydanı): ölçek çizilmiş
     * iç/dış mekânla BİREBİR aynı kuraldan geliyor (bkz. mekanOlcek.js).
     * Duvar ölçüsünü büyütmek fotoğraftaki duvarı da büyütüyor — dokuz dilim
     * zaten yalnızca duvarı esnetiyor, çevresi yerinde kalıyor.
     */
    if (fotoSahne?.duvarKutu && mekanDuvarWm > 0 && mekanDuvarHm > 0) {
      /* Açılı kanat kadraja sığsın (bkz. kanatTasmaM). */
      return mekanOlcegi(tuvalBoyut.w, tuvalBoyut.h, mekanDuvarWm + 2 * kanatTasmaM, mekanDuvarHm)
    }
    if (!fotoSahne?.dosya || !(ekranWm > 0) || !(ekranHm > 0)) return null
    const yer = fotoYerlesim(fotoSahne, tuvalBoyut.w, tuvalBoyut.h)
    if (!yer?.pxPerM) return null
    /*
     * OLCU DOGRULUGU.
     *
     * Ekranin piksel olcegi fotografinkiyle AYNI olmak zorunda: fotograf
     * yakinlastiginda mekandaki 1 metre daha fazla piksel ediyor, ekran da
     * ayni oranda buyumezse 4 m lik bir tasarim mekanda 4 m yer kaplamaz.
     * (Zoom yalnizca arka plan <img> ine uygulanan bir CSS donusumu; burasi
     * ise ekranin gercek metre karsiligi. Olcu etiketleri, surukleme ve
     * arayuz bundan etkilenmiyor.)
     */
    /*
     * ÖLÇEK DUVARIN KENDİSİNDEN.
     *
     * Sahnede duvarPayW alani varsa (AVM koridoru, şehir meydanı) fotoğraftaki
     * arka duvar, KULLANICININ girdiği duvar genişliği sayılıyor. Duvar
     * ölçüsünü değiştirmek fotoğraftaki duvarın metre karşılığını
     * değiştiriyor: 12 m yazınca duvar 12 m'lik, 6 m yazınca 6 m'lik bir
     * duvar gibi davranıyor ve tasarım ona göre ölçekleniyor — çizilmiş
     * iç/dış mekân sahnelerindeki davranışın aynısı.
     */
    const duvarOlcegi =
      fotoSahne.duvarPayW > 0 && mekanDuvarWm > 0
        ? (yer.genislik * fotoSahne.duvarPayW) / mekanDuvarWm
        : yer.pxPerM
    /*
     * KENDİ FOTOĞRAFINDA ÖLÇEK DOĞRUDAN MESAFEDEN.
     *
     * Kadrajın kapsadığı genişlik = mesafe × 1,11. Fotoğrafın tuvaldeki
     * genişliği bu metreye bölününce 1 metrenin piksel karşılığı çıkıyor.
     * Fotoğraf artık ölçeklenmediği için yakınlık çarpanı yok.
     */
    /*
     * ÇEKİM MESAFESİ ÇOK KÜÇÜKSE ÇİZİM SINIRLANIR.
     *
     * 1 metre yazıldığında kadraj 1,11 m ediyor; 2,76 m'lik bir tasarım
     * kareyi baştan aşağı kaplayıp fotoğrafı görünmez hâle getiriyordu.
     * Ölçü hesabı doğru ama gösterilen şey işe yaramıyor. Bu yüzden çizim
     * kadrajın 1,4 katıyla sınırlı; sığmadığı zaten uyarıyla söyleniyor
     * (bkz. scene.doesNotFit).
     */
    const gercek = fotoSahne.tamGorunsun
      ? Math.min(
          yer.genislik / kadrajGenisligi(ozelMesafeM),
          /* Tasarım fotoğrafın dışına taşmıyor: 1,4 kat iken kadrajı aşıyordu. */
          (yer.genislik * 0.98) / Math.max(0.1, butunWm),
          (yer.yukseklik * 0.98) / Math.max(0.1, butunHm),
        )
      : duvarOlcegi * sahneYakinlik
    /*
     * HAZIR SAHNEDE KIRPMA YOK.
     *
     * Sığdırma işini artık kamera yapıyor (bkz. sahneYakinlik): tasarım
     * kadraja sığmıyorsa arka planla BİRLİKTE küçülüyor. Burada ayrıca
     * kırpmak, tam da kullanıcının gördüğü hatayı üretiyordu — arka plan
     * uzaklaşırken tasarım olduğu yerde kalıyordu.
     */
    if (!fotoSahne.tamGorunsun) return gercek
    // Fotoğrafın tuvalde görünen kısmı: sığdırılmışta bantlar dışında kalan alan
    const alanW = Math.min(tuvalBoyut.w, yer.genislik * sahneYakinlik)
    const alanH = Math.min(tuvalBoyut.h, yer.yukseklik * sahneYakinlik)
    /*
     * Pay artık iki eksende de aynı: gövde hesabın İÇİNDE (butunWm /
     * butunHm). Önce yükseklikte ayrıca %18 pay bırakılıyordu "kiosk
     * gövdesine de yer kalsın" diye; gövde ölçüye girdiği için bu pay
     * aynı şeyi ikinci kez saymak olurdu.
     */
    const enCokW = (alanW * 0.94) / butunWm
    const enCokH = (alanH * 0.94) / butunHm
    return Math.min(gercek, enCokW, enCokH) || null
  })()
  /*
   * SALON ölçeği. Salonun arka duvarı gerçek metre ölçüsünde çizildiği için
   * tuvale sığma hesabı da metre üzerinden yapılıyor — bkz. Salon.jsx.
   */
  const salonOlcegi =
    scene === SALON_ID
      ? salonOlcek(tuvalBoyut.w, tuvalBoyut.h, mekanDuvarWm + 2 * kanatTasmaM, mekanDuvarHm)
      : null
  /* CEPHE ölçeği — salonunkiyle aynı kural, bkz. Cephe.jsx */
  const cepheOlcegi =
    scene === CEPHE_ID
      ? cepheOlcek(tuvalBoyut.w, tuvalBoyut.h, mekanDuvarWm + 2 * kanatTasmaM, mekanDuvarHm)
      : null
  /*
   * AKTİF L EKRANI — tek ekranda da çoklu ekranda da.
   *
   * L tipi EKRAN TÜRÜ panelinde yok; çoklu ekran kurgusundan seçiliyor. Köşe
   * yerleşimi de oradan gelen L'yi tanımalı, yoksa özellik hiç ulaşılamaz
   * kalıyordu. Çoklu kurguda birden çok ekran varsa köşe çizilmiyor: o zaman
   * sahne tek bir köşeye değil, yan yana dizilmiş birden çok ekrana ait.
   */
  /*
   * KANAT SÜTUNLARI YAPILANDIRMADAN.
   *
   * L ekranın iki kanadının kaç kabin olduğu çoklu ekran kipinde zaten
   * giriliyor (leftCols / rightCols). Daha önce burada sütun sayısı ikiye
   * bölünüyordu; kullanıcı 4 + 2 dediyse ekranda yine 3 + 3 çiziliyordu.
   */
  /*
   * ═══════════════════════════════════════════════════════════════════
   * İKİ EKRANLI L MEKÂNIN KENDİ DUVARLARINA OTURUYOR.
   *
   * L tipi tek ekranda bir kanat yan duvara, öteki arka duvara oturuyordu
   * (lKoseGeometri). İki ayrı ekrandan kurulan L ise mekânda düz duvarın
   * önünde açık kitap gibi duruyordu. Rabia: "bir ekran sola, diğeri
   * ortaya". İçe açılan iki ekranlı L de aynı köşe çizimine veriliyor:
   * 1. ekran sol duvarda, 2. ekran arka duvarda, mekânın kendi duvarları.
   * Şart: iki ekran da düz, aynı satırda ve aynı yönde (yoksa tek bir
   * köşe şeridi olarak çizilemez; eski çizim kalıyor).
   * ═══════════════════════════════════════════════════════════════════
   */
  const lCokluMekan =
    (scene === SALON_ID || scene === CEPHE_ID || !!fotoSahne?.duvarKutu) &&
    scene !== 'ozel' &&
    cokluAktif &&
    /*
     * L tipi düğmesi grubu 'açılı' + tek eklem olarak saklıyor. Açı 90°
     * olmak zorunda değil: 120° gibi geniş açıda da duvar o açıyla kırılıyor.
     */
    (grup?.tip === 'l' ||
      (grup?.tip === 'acili' &&
        grup.eklemler?.length === 1 &&
        (grup.eklemler[0]?.aci ?? 0) >= 60 &&
        (grup.eklemler[0]?.aci ?? 0) <= 179)) &&
    (grup.lYon || 'ice') === 'ice' &&
    ekranParcalari.length === 2 &&
    ekranParcalari.every((x) => (x.type || 'flat') === 'flat') &&
    ekranParcalari[0].rows === ekranParcalari[1].rows &&
    (ekranParcalari[0].orientation || 'landscape') === (ekranParcalari[1].orientation || 'landscape')

  /* İki ekranlı L'nin kanatlar arası açısı; tek parça L hep 90°. */
  const lKirilma = lCokluMekan && grup?.tip === 'acili' ? Number(grup.eklemler[0]?.aci) || 90 : 90

  /*
   * U TİPİ MEKÂNDA (bkz. U_MEKAN_DUVAR). L ile aynı şartlar, üç ekran:
   * 1. ekran sol duvarda, 2. ekran arka duvarda, 3. ekran sağ duvarda.
   */
  const uCokluMekan =
    uMekanTipi &&
    (scene === SALON_ID || scene === CEPHE_ID || !!fotoSahne?.duvarKutu) &&
    scene !== 'ozel' &&
    cokluAktif &&
    ekranParcalari.every((x) => (x.type || 'flat') === 'flat' && x.wm > 0 && x.hm > 0) &&
    ekranParcalari.every((x) => x.rows === ekranParcalari[0].rows) &&
    ekranParcalari.every((x) => (x.orientation || 'landscape') === (ekranParcalari[0].orientation || 'landscape'))

  const lEkran = (() => {
    if (lCokluMekan) {
      const a = Math.max(1, ekranParcalari[0].cols || 1)
      const b = Math.max(1, ekranParcalari[1].cols || 1)
      return { cols: a + b, rows: Math.max(1, ekranParcalari[0].rows || 1), solCols: a, sagCols: b }
    }
    const kanatlar = (toplam, sol, sag) => {
      const s = Math.max(1, Math.min(toplam - 1, Number(sol) || Math.ceil(toplam / 2)))
      const g = Math.max(1, Number(sag) || toplam - s)
      return { solCols: s, sagCols: g }
    }
    if (!cokluAktif) {
      if ((screenType || 'flat') !== 'lshape') return null
      const c = Math.max(2, cols)
      /* Kullanıcı 4 + 2 dediyse ekranda da 4 + 2 çizilsin (bkz. lSolCols). */
      const sol = lSolCols ? Math.max(1, Math.min(c - 1, lSolCols)) : null
      return { cols: c, rows: Math.max(1, rows), ...kanatlar(c, sol, sol ? c - sol : null) }
    }
    if (ekranParcalari.length !== 1) return null
    const e = ekranParcalari[0]
    if ((e?.type || 'flat') !== 'lshape') return null
    const c = Math.max(2, e.cols)
    return { cols: c, rows: Math.max(1, e.rows), ...kanatlar(c, e.leftCols, e.rightCols) }
  })()

  /*
   * KÖŞE BİÇİMİ MEKÂNDA DA GEÇERLİ. Köşeli/Yuvarlak seçimi yalnızca tasarım
   * ekranında çiziliyordu; mekânda köşe hep keskindi. Yayın payı tasarım
   * ekranındakiyle aynı oran (bkz. birlesimOlcu KOSE_PAYI). 0 = köşeli.
   */
  const lKosePayM =
    lCokluMekan && lEkran && lKoseSecim !== 'orta' && (grup?.eklemler?.[0]?.kose || 'yuvarlak') === 'yuvarlak'
      ? Math.min(lEkran.solCols, lEkran.sagCols) * cwM * KOSE_PAYI
      : 0
  const lYayKayma = koseYayOlcusu(lKosePayM, lKirilma)?.kayma || 0

  /*
   * MEKÂN DENEMESİNİN KANATLARI.
   *
   * "Kendi mekânında dene" tasarımı fotoğrafa gerçek perspektifle
   * oturtuyor. L, U ve açılı yerleşimde ekran tek bir düzlem değil:
   * kanatlar birbirine açıyla bağlanıyor ve duvarda yan yana durmuyor.
   * Düz çizilirse köşe kayboluyor, fotoğrafta duvarın üstüne yapışmış
   * tek bir dikdörtgen görünüyordu.
   *
   * Liste: her kanadın eni (m), boyu (m) ve duvar düzlemine göre açısı
   * (derece). Açılar birleşim geometrisinden olduğu gibi geliyor
   * (bkz. birlesimGeometrisi → yon), yani tasarım ekranında görülen
   * duruşun aynısı.
   */
  const mekanKanatlari = (() => {
    const uyeler = Array.isArray(grup?.uyeler) ? grup.uyeler : null
    if (uyeler && uyeler.length > 1 && !dizilim) {
      const dizi = ekranSeridi
        .filter((e) => uyeler.includes(e.id) && Number.isFinite(e.yon))
        .map((e) => ({
          enM: e.wm,
          boyM: e.hm,
          /* İŞARET TERS: birleşim geometrisinde büyük derinlik UZAK,
             mekân denemesinde ise büyük derinlik KAMERAYA YAKIN. */
          aciDer: (-e.yon * 180) / Math.PI,
          icerikUrl: e.contentUrl || null,
        }))
      if (dizi.length > 1 && dizi.every((k) => k.enM > 0 && k.boyM > 0)) return dizi
    }
    if (lEkran && !cokluAktif && tasarimWm > 0 && tasarimHm > 0) {
      /* Tek ekranın köşede katlanması: 90°'lik köşe iki yana eşit açılıyor. */
      const d = (lYon || 'ice') === 'disa' ? 1 : -1
      const sol = (tasarimWm * lEkran.solCols) / lEkran.cols
      return [
        { enM: sol, boyM: tasarimHm, aciDer: 45 * d },
        { enM: tasarimWm - sol, boyM: tasarimHm, aciDer: -45 * d },
      ]
    }
    return null
  })()

  /*
   * KÖŞE İKİ ÇİZİLMİŞ MEKÂNDA DA ÇALIŞIYOR.
   *
   * İç mekânda köşe odanın kendi köşesi, dış mekânda binanın döndüğü köşe.
   * İkisinin de ölçeği ve duvar dikdörtgeni aynı yapıda olduğu için aynı
   * geometri kullanılıyor; değişen tek şey ölçek kaynağı.
   */
  /*
   * KATLANAN KANAT KÖŞENİN KADRAJDAKİ YERİNDEN.
   *
   * Gerçek bir odada kural şu: köşeden hangi tarafa düşüyorsan o duvar sana
   * doğru gelir. Köşe kadrajın sağındaysa sağdaki duvar izleyiciye açılıyor,
   * solundaysa soldaki. Kullanıcının fotoğrafında köşenin yeri belli
   * (işaretlenen çizgi), dolayısıyla bu seçim tahmin değil.
   *
   * Çizilmiş ve hazır mekânlarda köşe duvarın kenarında ve seçim zaten bir
   * YERLEŞİM kararı; orada otomatik bir şey yok. Varsayılan SAĞ köşe:
   * sol ekran karşı duvarda düz, sağ ekran sağ duvarda (L_SOL_DUZ).
   */
  const lKoseOtomatik = (() => {
    if (scene !== 'ozel' || !ozelSahne || lKoseNokta.length !== 2) return L_SOL_DUZ ? 'sag' : 'sol'
    const orta = (lKoseNokta[0].x + lKoseNokta[1].x) / 2
    return orta > 0.5 ? 'sag' : 'sol'
  })()
  const lKose = lKoseSecim ?? lKoseOtomatik

  const lCizimMekan = scene === SALON_ID || scene === CEPHE_ID
  /*
   * HAZIR FOTOĞRAFLI MEKÂNDA DA GERÇEK KÖŞE (AVM koridoru, şehir meydanı).
   *
   * Bu iki sahnede duvarın fotoğraftaki dikdörtgeni ÖLÇÜLMÜŞ (sahneler.js
   * duvarKutu) ve duvar, kullanıcının girdiği ölçüye göre tuvalin ortasında
   * esnetilerek çiziliyor (bkz. DuvarDilim). Yani elimizde çizilmiş mekândaki
   * ile AYNI yapı var: ortalanmış, ölçeği bilinen bir duvar dikdörtgeni.
   *
   * Daha önce bu sahnelerde köşe mekândan değil ürünün kendi duruşundan
   * kuruluyordu (sabit açıyla çevrilmiş bir kutu). Ekran havada duruyordu:
   * duvar düz kalıyor, L onun önünde kendi başına katlanıyordu. Artık köşe
   * aynı lKoseGeometri ile duvarın kenarına kuruluyor — iç ve dış mekânla
   * birebir aynı hesap — ve duvarın kendisi de köşeden dönüyor
   * (bkz. fotoDuvarKosesi, DuvarKose.jsx).
   */
  const lFotoDuvarMekan = surukleAktif && !!fotoSahne?.duvarKutu
  const lDuvarMekan = lCizimMekan || lFotoDuvarMekan
  const lOlcek =
    scene === SALON_ID
      ? salonOlcegi
      : scene === CEPHE_ID
        ? cepheOlcegi
        : lFotoDuvarMekan
          ? cizimOlcek
          : null
  const lDuvarWpx = (lOlcek || 0) * mekanDuvarWm
  const lTipiAktif = !!lEkran
  /*
   * YERLEŞİM ADIMI L'YE GÖRE DEĞİŞİYOR — yalnızca kendi fotoğrafında.
   *
   * Hazır mekânlarda köşe zaten mekânın kendi köşesi; işaretlenecek bir şey
   * yok. Kullanıcının fotoğrafında ise köşenin nerede olduğunu ondan başka
   * kimse bilmiyor.
   */
  /*
   * L AKIŞI ARTIK KENDİLİĞİNDEN AÇILMIYOR.
   *
   * Ekran sayısı birden fazlaysa sihirbaz referans yerine köşe çizgisi
   * kartını gösteriyordu; referans her zaman sorulduğuna göre (bkz.
   * mekanFotoSecildi) o kart yanlış kart. Akış yalnızca kullanıcı köşe
   * çizgisini işaretlemeyi kendisi başlattığında açılıyor.
   */
  const lYerlesimKipi = lKoseKipi && lTipiAktif && scene === 'ozel' && !!ozelSahne
  const lKacisKaymasi = (() => {
    if (!lTipiAktif || !lCizimMekan || !(lDuvarWpx > 0)) return 0
    const varsayilan = (lKose === 'sol' ? 1 : -1) * lDuvarWpx * 0.22
    const istek = lKacis == null ? varsayilan : lKacis
    const sinir = lDuvarWpx * 0.45
    const kirpik = Math.max(-sinir, Math.min(sinir, istek))
    if (!lEkran || !(lOlcek > 0) || !(tuvalBoyut.w > 0)) return kirpik

    /*
     * DÖNÜŞ, EKRANI KADRAJIN DIŞINA ÇIKARMIYOR.
     *
     * Kamera çok dönünce yan kanadın YAKIN ucu tuvalin kenarını aşıyor ve
     * ekran yarım görünüyordu — sabit bir yüzde sınırı bunu önlemiyor, çünkü
     * taşma kanadın derinliğine, ekranın boyuna ve duvarın ölçüsüne göre
     * değişiyor.
     *
     * Bu yüzden sınır sayıdan değil ÖLÇÜMDEN geliyor: istenen dönüş için iki
     * kanadın dörtgeni hesaplanıp kadraja sığıp sığmadığına bakılıyor.
     * Sığmıyorsa dönüş, sığan en yakın değere çekiliyor. Kullanıcı sürüklemeye
     * devam edebiliyor ama ekran kesilmiyor.
     */
    /* Kanat sütunları girilmişse onlar (4 + 2 ise 4 + 2 çizilsin). */
    const sol = lEkran.solCols || Math.max(1, Math.ceil(lEkran.cols / 2))
    const sag = Math.max(1, lEkran.cols - sol)
    const olcu = {
      tuvalW: tuvalBoyut.w,
      tuvalH: tuvalBoyut.h,
      pxPerM: lOlcek,
      duvarWm: mekanDuvarWm,
      duvarHm: mekanDuvarHm,
      kose: lKose,
      onM: (lKose === 'sol' ? sag : sol) * cwM,
      yanM: (lKose === 'sol' ? sol : sag) * cwM,
      boyM: lEkran.rows * chM,
    }
    const PAY = 8
    const sigiyor = (deger) => {
      const g = lKoseGeometri({ ...olcu, kacisKaymasi: deger, gozM: scene === SALON_ID ? 1.6 : null, kirilmaDerece: lKirilma, kosePayM: lKosePayM })
      if (!g) return false
      const h = [...g.on.koseler, ...g.yan.koseler]
      const xs = h.map((q) => q.x)
      const ys = h.map((q) => q.y)
      return (
        Math.min(...xs) >= PAY &&
        Math.max(...xs) <= tuvalBoyut.w - PAY &&
        Math.min(...ys) >= PAY &&
        Math.max(...ys) <= tuvalBoyut.h - PAY
      )
    }
    if (sigiyor(kirpik)) return kirpik
    /* Sığan en büyük dönüşü ara: istenen değerden sıfıra doğru. */
    for (let i = 23; i >= 1; i--) {
      const d = (kirpik * i) / 24
      if (sigiyor(d)) return d
    }
    return 0
  })()

  /*
   * L KÖŞE GEOMETRİSİ — yalnızca çizilmiş iç mekânda.
   *
   * Orada köşe gerçekten var: arka duvarın sol/sağ kenarı bir köşe ve yan
   * duvarlar oradan izleyiciye açılıyor. Kanatların kabin sayısı L tipinin
   * kendi alanlarından (leftCols/rightCols) geliyor; yoksa sütunlar ikiye
   * bölünüyor.
   *
   * Hazır mekânlarda ve kendi fotoğrafında köşe tanımlı olmadığı için null
   * dönüyor ve L eskisi gibi düz çiziliyor.
   */
  /*
   * NİŞ FOTOĞRAFINDA KÖŞE KESKİN (Rabia, 30 Ara: ekranlar birleşik değil).
   * Yuvarlak köşede kanatlar köşeden geri çekiliyor ama nişte yay
   * çizilmiyordu; köşede boşluk kalıyordu. Nişin köşesi zaten keskin.
   */
  const nisKeskin = NIS_MEKAN && !L_NIS_YOK && lFotoDuvarMekan && !!fotoSahne?.nis && !!sahneBul(fotoSahne.nis)?.yanDuvar
  const lKoseGeo = (() => {
    if (!lDuvarMekan || !lEkran) return null
    if (!(lOlcek > 0) || !(tuvalBoyut.w > 0)) return null
    /* Kanat sütunları girilmişse onlar (4 + 2 ise 4 + 2 çizilsin). */
    const sol = lEkran.solCols || Math.max(1, Math.ceil(lEkran.cols / 2))
    const sag = Math.max(1, lEkran.cols - sol)
    const onCols = lKose === 'sol' ? sag : sol
    const yanCols = lKose === 'sol' ? sol : sag
    return lKoseGeometri({
      tuvalW: tuvalBoyut.w,
      tuvalH: tuvalBoyut.h,
      pxPerM: lOlcek,
      duvarWm: mekanDuvarWm,
      duvarHm: mekanDuvarHm,
      kose: lKose,
      onM: onCols * cwM,
      yanM: yanCols * cwM,
      boyM: lEkran.rows * chM,
      /* Fotoğrafta kamerayı çeviremiyoruz: kare sabit, dönüş yalnızca çizimde. */
      kacisKaymasi: lCizimMekan ? lKacisKaymasi : 0,
      /* Salon göz hizasından bakıyor: kaçış noktası aynı olsun. */
      gozM: scene === SALON_ID ? 1.6 : null,
      kirilmaDerece: lKirilma,
      kosePayM: nisKeskin ? 0 : lKosePayM,
    })
  })()

  /*
   * YAN DUVARLI NİŞ (bkz. featureFlags NIS_MEKAN).
   *
   * AVM ve şehir meydanında L seçilince arka planda niş fotoğrafı açılıyor.
   * Ön kanat bugünkü gibi arka duvarda; yan kanadın dört köşesi ise
   * fotoğraftaki GERÇEK yan duvardan geliyor: yan duvarın köşeleri dokuz
   * dilimle aynı hesapla tuvale taşınıyor, kanat o dörtgenin içine
   * perspektifle (homografi) yerleşiyor. Derinlik metre olarak:
   * nişin derinliği (arka duvar × derinlikOran), kanat sığmazsa biraz
   * daha derin sayılıyor — fotoğraf değişmiyor, yalnızca oran.
   */
  const nisSahne = NIS_MEKAN && fotoSahne?.nis ? sahneBul(fotoSahne.nis) : null
  const nisAcik = !L_NIS_YOK && !!nisSahne?.yanDuvar && lFotoDuvarMekan && !!lEkran && lKose !== 'orta' && !!lKoseGeo
  const nisYanGeo = (() => {
    if (!nisAcik || !(cizimOlcek > 0) || !(tuvalBoyut.w > 0)) return null
    const duvarWpx = mekanDuvarWm * cizimOlcek
    const duvarHpx = mekanDuvarHm * cizimOlcek
    const ayar = { sahne: nisSahne, kutu: nisSahne.duvarKutu, tuvalW: tuvalBoyut.w, tuvalH: tuvalBoyut.h, duvarWpx, duvarHpx }
    const solMu = lKose !== 'sag'
    const Q = (solMu ? nisSahne.yanDuvar.sol : nisSahne.yanDuvar.sag).map((p) => dilimNoktasi(ayar, p))
    const sol = lEkran.solCols || Math.max(1, Math.ceil(lEkran.cols / 2))
    const sag = Math.max(1, lEkran.cols - sol)
    const yanM = (solMu ? sol : sag) * cwM
    const derinlikM = Math.max((nisSahne.derinlikOran || 0.4) * mekanDuvarWm, yanM * 1.12)
    const u0 = 0
    const u1 = yanM / derinlikM
    const duvarUst = tuvalBoyut.h / 2 - duvarHpx / 2
    const onK = lKoseGeo.on.koseler
    const ust = Math.min(...onK.map((k) => k.y))
    const alt = Math.max(...onK.map((k) => k.y))
    const vUst = (ust - duvarUst) / duvarHpx
    const vAlt = (alt - duvarUst) / duvarHpx
    const n = (u, v) => dortgenNoktasi(Q, u, v)
    const koseUst = n(u0, vUst)
    const koseAlt = n(u0, vAlt)
    const yakinUst = n(u1, vUst)
    const yakinAlt = n(u1, vAlt)
    if (!koseUst || !koseAlt || !yakinUst || !yakinAlt) return null
    const koseler = solMu ? [yakinUst, koseUst, koseAlt, yakinAlt] : [koseUst, yakinUst, yakinAlt, koseAlt]
    return { ...lKoseGeo, yan: { ...lKoseGeo.yan, koseler }, yay: undefined }
  })()

  /*
   * U TİPİ — ÜÇ KANAT, ÜÇ DUVAR.
   * Yan kanatlar L ile aynı hesapla (lKoseGeometri, sol ve sağ köşe) yan
   * duvarlarda, köşeye yaslı. Arka ekran arka duvarın ortasında (duvarı
   * ekrandan genişse yanlarında boşluk kalıyor, tasarım ekranındaki köşe
   * duvarlar gibi). AVM ve meydanda iki yan duvarlı niş fotoğrafı açılıyor.
   * İçerik üç kanatta kesintisiz: sol, arka, sağ.
   */
  const uNisAcik = !!nisSahne?.yanDuvar && lFotoDuvarMekan && uCokluMekan
  const uKoseGeo = (() => {
    if (!uCokluMekan || !(lOlcek > 0) || !(tuvalBoyut.w > 0)) return null
    if (!lCizimMekan && !uNisAcik) return null
    const [a, b, c] = ekranParcalari
    const m = lOlcek
    const ortak = {
      tuvalW: tuvalBoyut.w,
      tuvalH: tuvalBoyut.h,
      pxPerM: m,
      duvarWm: mekanDuvarWm,
      duvarHm: mekanDuvarHm,
      onM: b.wm,
      boyM: b.hm,
      kacisKaymasi: 0,
      gozM: scene === SALON_ID ? 1.6 : null,
      kirilmaDerece: 90,
      kosePayM: 0,
    }
    const gs = lKoseGeometri({ ...ortak, kose: 'sol', yanM: a.wm })
    const gg = lKoseGeometri({ ...ortak, kose: 'sag', yanM: c.wm })
    if (!gs || !gg) return null
    const onK = gs.on.koseler
    const ust = Math.min(...onK.map((k) => k.y))
    const alt = Math.max(...onK.map((k) => k.y))
    const cx = tuvalBoyut.w / 2
    const bw = b.wm * m
    let solK = gs.yan.koseler
    let sagK = gg.yan.koseler
    if (uNisAcik) {
      const duvarWpx = mekanDuvarWm * cizimOlcek
      const duvarHpx = mekanDuvarHm * cizimOlcek
      const ayar = { sahne: nisSahne, kutu: nisSahne.duvarKutu, tuvalW: tuvalBoyut.w, tuvalH: tuvalBoyut.h, duvarWpx, duvarHpx }
      const duvarUst = tuvalBoyut.h / 2 - duvarHpx / 2
      const vUst = (ust - duvarUst) / duvarHpx
      const vAlt = (alt - duvarUst) / duvarHpx
      const nisKanat = (yan, yanM, solMu) => {
        const Q = yan.map((p) => dilimNoktasi(ayar, p))
        const derinlikM = Math.max((nisSahne.derinlikOran || 0.4) * mekanDuvarWm, yanM * 1.12)
        const u1 = yanM / derinlikM
        const n = (u, v) => dortgenNoktasi(Q, u, v)
        const kU = n(0, vUst)
        const kA = n(0, vAlt)
        const yU = n(u1, vUst)
        const yA = n(u1, vAlt)
        if (!kU || !kA || !yU || !yA) return null
        return solMu ? [yU, kU, kA, yA] : [kU, yU, yA, kA]
      }
      solK = nisKanat(nisSahne.yanDuvar.sol, a.wm, true)
      sagK = nisKanat(nisSahne.yanDuvar.sag, c.wm, false)
      if (!solK || !sagK) return null
    }
    return {
      on: {
        koseler: [
          { x: cx - bw / 2, y: ust },
          { x: cx + bw / 2, y: ust },
          { x: cx + bw / 2, y: alt },
          { x: cx - bw / 2, y: alt },
        ],
        wPx: bw,
        hPx: b.hm * m,
        kaydir: a.wm * m,
      },
      yan: { koseler: solK, wPx: a.wm * m, hPx: a.hm * m, kaydir: 0 },
      yan2: { koseler: sagK, wPx: c.wm * m, hPx: c.hm * m, kaydir: (a.wm + b.wm) * m },
      toplamWpx: (a.wm + b.wm + c.wm) * m,
      kose: 'u',
    }
  })()

  /* Mekânın duvarı da aynı yayla dönüyor: ekran boşta kalmasın. */
  const lDuvarYayi =
    lKosePayM > 0 && lKoseGeo && lDuvarMekan && !nisKeskin
      ? duvarYayi({
          tuvalW: tuvalBoyut.w,
          tuvalH: tuvalBoyut.h,
          pxPerM: lOlcek,
          duvarWm: mekanDuvarWm,
          duvarHm: mekanDuvarHm,
          kose: lKose,
          kacisKaymasi: lCizimMekan ? lKacisKaymasi : 0,
          gozM: scene === SALON_ID ? 1.6 : null,
          kirilmaDerece: lKirilma,
          kosePayM: lKosePayM,
        })
      : null

  /*
   * KAMERANIN DÖNÜŞÜ — yalnızca L tipinde ve çizilmiş mekânda.
   *
   * Köşe tam karşıdan bakıldığında iki kanat üst üste biniyor ve L hiç
   * okunmuyordu. Oda biraz dönünce köşe açılıyor: bir kanat ön duvarda, öteki
   * yan duvarda ayrı ayrı görünüyor. Varsayılan dönüş duvarın %22'si kadar;
   * kullanıcı fareyle değiştirebiliyor.
   *
   * Sınır %45: ötesinde arka duvar iyice daralıyor ve oda tünele dönüyor.
   */
  /*
   * BİNANIN DÖNEN YAN YÜZÜ — dış mekânda, yalnızca L tipinde.
   *
   * Derinliği yan kanadın derinliğinden biraz fazla: ekran köşeyi sarıyor ama
   * bina ekranın bittiği yerde bitmiyor, biraz daha devam ediyor.
   */
  /* U tipinde binanın iki yan yüzü (bkz. uKoseGeo). */
  const cepheUYuzleri = (() => {
    if (scene !== CEPHE_ID || !uKoseGeo || !(cepheOlcegi > 0)) return null
    const [a, , c] = ekranParcalari
    const yuz = (kose, p) =>
      cepheYanYuzu({
        tuvalW: tuvalBoyut.w,
        tuvalH: tuvalBoyut.h,
        pxPerM: cepheOlcegi,
        duvarWm: mekanDuvarWm,
        duvarHm: mekanDuvarHm,
        kose,
        derinlikM: Math.max(p.wm * 1.35, ekranDuvari(p)?.en || 0),
        kacisKaymasi: 0,
        kirilmaDerece: 90,
      })
    return [yuz('sol', a), yuz('sag', c)]
  })()
  const cepheKoseYuzu = (() => {
    if (scene !== CEPHE_ID || !lEkran || !(cepheOlcegi > 0)) return null
    /* Kanat sütunları girilmişse onlar (4 + 2 ise 4 + 2 çizilsin). */
    const sol = lEkran.solCols || Math.max(1, Math.ceil(lEkran.cols / 2))
    const sag = Math.max(1, lEkran.cols - sol)
    const yanM = (lKose === 'sol' ? sol : sag) * cwM
    return cepheYanYuzu({
      tuvalW: tuvalBoyut.w,
      tuvalH: tuvalBoyut.h,
      pxPerM: cepheOlcegi,
      duvarWm: mekanDuvarWm,
      duvarHm: mekanDuvarHm,
      kose: lKose,
      derinlikM: Math.max(yanM * 1.35, lAyriDuvarlari?.yanM || 0),
      kacisKaymasi: lKacisKaymasi,
      kirilmaDerece: lKirilma,
    })
  })()

  /*
   * SALONDA AÇILI DUVAR.
   * 90°'de yan kanat odanın kendi sol/sağ duvarına oturuyor. Başka bir
   * açıda (ör. 120°) orada duvar yok; kanat havada kalıyordu. Köşeden
   * kanat boyunca, tavandan zemine, odanın duvar renginde bir duvar
   * çiziliyor — duvar tasarımın açısıyla kırılıyor.
   */
  const salonKoseYuzu = (() => {
    if (scene !== SALON_ID || !lCokluMekan || Math.abs(lKirilma - 90) < 1) return null
    if (!lEkran || !(salonOlcegi > 0) || lKose === 'orta') return null
    const sol = lEkran.solCols || Math.max(1, Math.ceil(lEkran.cols / 2))
    const sag = Math.max(1, lEkran.cols - sol)
    const yanM = (lKose === 'sol' ? sol : sag) * cwM
    return cepheYanYuzu({
      tuvalW: tuvalBoyut.w,
      tuvalH: tuvalBoyut.h,
      pxPerM: salonOlcegi,
      duvarWm: mekanDuvarWm,
      duvarHm: mekanDuvarHm,
      kose: lKose,
      derinlikM: Math.max(yanM + lYayKayma + 0.04, lAyriDuvarlari?.yanM || 0),
      kacisKaymasi: lKacisKaymasi,
      kirilmaDerece: lKirilma,
      gozM: 1.6,
    })
  })()

  /*
   * FOTOĞRAFLI MEKÂNDA DUVARIN DÖNEN YÜZÜ.
   *
   * Dörtgen cephedekiyle aynı formülden geliyor; farkı yüzün ne ile
   * doldurulduğu: cephede düz bir yüzey gradyanı, burada fotoğrafın KENDİ
   * duvar dokusu (bkz. DuvarKose.jsx). Böylece duvar gerçekten köşeden
   * dönüyormuş gibi duruyor, üstüne yapıştırılmış bir şekil gibi değil.
   *
   * 'orta' köşede duvar katlanmıyor: orada köşe duvarın kenarında değil,
   * ekranın kendi serbest köşesi duvarın önünde duruyor.
   */
  /*
   * DUVAR KÖŞEDEN DÖNMÜYOR — TEK DİKDÖRTGEN.
   *
   * L ya da U seçilince hazır mekândaki duvar ikiye katlanıyor, yan yüzü de
   * fotoğraftan kopyalanmış bir doku ile dolduruluyordu. Duvar kullanıcının
   * girdiği TEK bir ölçü; tasarımın köşeli olması mekânın duvarını köşeli
   * yapmaz. Ekranın kendi köşesi duruyor (bkz. lKoseGeo), yalnızca duvarın
   * katlanması kalktı.
   */
  /*
   * İKİ EKRANLI L'DE DUVAR KÖŞEDEN DÖNÜYOR — EKRAN BOYU KADAR.
   *
   * Yukarıdaki karar tek parça L için duruyor. İki ekranlı L'de ise 1. ekran
   * mekânın yan duvarına oturuyor (bkz. lCokluMekan); fotoğraflı mekânda
   * (AVM, şehir meydanı) orada duvar yoktu ve ekran havada asılı duruyordu.
   * Rabia: "görseldeki duvarlara uygun, ekran boyutu kadar". Yan yüz
   * fotoğrafın KENDİ duvar dokusuyla dolduruluyor (DuvarKose); boyu duvarın
   * boyu, derinliği ekranın eni + ön duvardaki kadar küçük bir pay.
   */
  const fotoDuvarKosesi = (() => {
    if (!lCokluMekan || !lFotoDuvarMekan || !lEkran || lKose === 'orta') return null
    if (!(cizimOlcek > 0) || !(tuvalBoyut.w > 0)) return null
    const sol = lEkran.solCols || Math.max(1, Math.ceil(lEkran.cols / 2))
    const sag = Math.max(1, lEkran.cols - sol)
    const yanM = (lKose === 'sol' ? sol : sag) * cwM
    if (!(yanM > 0)) return null
    /* Ön duvarda ekranın yanında kalan pay kadar (en az 4 cm). */
    const pay = Math.max(0.04, (mekanDuvarHm - lEkran.rows * chM) / 2)
    const derinlikM = Math.max(yanM + lYayKayma + pay, lAyriDuvarlari?.yanM || 0)
    const koseler = cepheYanYuzu({
      tuvalW: tuvalBoyut.w,
      tuvalH: tuvalBoyut.h,
      pxPerM: cizimOlcek,
      duvarWm: mekanDuvarWm,
      duvarHm: mekanDuvarHm,
      kose: lKose,
      derinlikM,
      kirilmaDerece: lKirilma,
    })
    if (!koseler) return null
    return { koseler, derinlikM, duvarWm: mekanDuvarWm, kose: lKose, yay: lDuvarYayi }
  })()

  const sahneOlcekVarsayilan = panoOlcek || fotoOlcek || salonOlcegi || cepheOlcegi

  /*
   * Ölçü etiketlerinin panonun kasasına binmemesi için gereken pay.
   * Kasa ekranın dışına taşan tek parça (direk aşağıda, etiketler yukarıda
   * ve sağda), o yüzden kasa kalınlığı + biraz nefes payı yetiyor.
   */
  const sahnePayPx = !cizimOlcek
    ? 0
    : panoSahne
      ? Math.round(panoOlculeri(ekranWm * cizimOlcek, 1).kasa + 6)
      : scene === SALON_ID || scene === CEPHE_ID
        ? Math.round(Math.max(2, 0.05 * cizimOlcek) + 6) // çizilmiş kasa: 5 cm
        : 0

  /*
   * MEKANDA SÜRÜKLEME — ölçek hesabından SONRA.
   * Kaymanın metre karşılığı çizim ölçeğine bağlı; yukarıda tanımlansaydı
   * bu değerlere henüz erişilemezdi.
   */
  const {
    ofsetM: mekanOfsetM,
    tasindi: mekanTasindi,
    sifirla: mekaniOrtala,
    tutamak: mekanTutamak,
  } = useSurukleme(cizimOlcek || 0)
  ortalaRef.current = mekaniOrtala

  /*
   * MEKANDA YÖN VERME.
   *
   * Fotoğraf karşıdan çekilmemişse ekranı da o açıya çevirmek gerekiyor;
   * yoksa yamuk bir duvara dümdüz bir dikdörtgen yapıştırılmış gibi
   * duruyor. Fare aynı tutamağı kullanıyor, sadece kipi değişiyor:
   * taşımak da yön vermek de ekranı elle tutup sürüklemek.
   */
  const {
    yon: mekanYon,
    dondu: mekanDondu,
    sifirla: yonuSifirla,
    ayarla: yonuAyarla,
    tutamak: yonTutamak,
  } = useYon()
  /* Fare her zaman TAŞIR; yön verme yerine dört köşe yerleşimi kullanılıyor. */
  const etkinTutamak = mekanTutamak

  /*
   * Kioskun zemine oturmasi icin gereken sabit dikey kayma. Kullanicinin
   * suruklemesi bunun UZERINE biniyor: "Ortala" dedigi yer de burasi.
   */
  const fotoYer = surukleAktif ? fotoYerlesim(fotoSahne, tuvalBoyut.w, tuvalBoyut.h) : null
  /*
   * DUVARA ASILI MI, YERDE Mİ?
   *
   * Ayaklar gizliyse ekran duvara asiliyor demektir; o zaman dikey yerini de
   * oneri belirliyor (model odada asili duran ekranin hizasini bulmussa oraya
   * gidiyor). Ayak varsa kiosk yerde durur ve dikey yeri zemin cizgisine
   * kilitlidir.
   */
  const duvaraAsili = surukleAktif && !ayakVar && !!fotoYer?.sigdir
  /*
   * KİOSK GÖVDESİ YOKSA EKRAN DUVARA HİZALANIR.
   *
   * Zemine oturtma, yerde duran bir kiosk içindir: kaide zemin çizgisine
   * basar. Gövde kapalıyken ekran duvara/panoya monteli demektir; o zaman
   * doğru hiza mekânın kendi paneli, yani duvarın hizasıdır. Hazır
   * sahnelerde (AVM koridoru, şehir meydanı) fotoğraf zaten panelin merkezi
   * tuvalin merkezine gelecek biçimde yerleştiği için kayma sıfır kalıyor:
   * "Ortala" düğmesi ekranı doğrudan duvara hizalıyor.
   */
  /*
   * TAŞIMA HER FOTOĞRAFLI MEKÂNDA AÇIK.
   *
   * Önce yalnızca kullanıcının kendi fotoğrafında açıktı; AVM koridoru ve
   * şehir meydanında tasarım duvarın ortasına kilitliydi. Kiosk gövdesi
   * eklendiğinde ekran yerde duruyor ve yerini düzeltmek gerekiyor —
   * kilitli olduğu için hiç kıpırdamıyordu.
   *
   * Otomatik yerleşim değişmedi: tasarım yine duvarın ortasına oturuyor.
   * Kullanıcı sürüklediği anda (mekanTasindi) kendi kayması bunun üstüne
   * biniyor; "Ortala" düğmesi her zaman duvara geri getiriyor.
   */
  /*
   * TAŞIMA: HAZIR SAHNELERDE YALNIZCA KIOSK VARKEN.
   *
   * AVM koridoru ve şehir meydanında duvar ölçülü olarak tanımlı; ekran o
   * duvara monteli demektir ve duvardan koparılıp havada bırakılması yanlış
   * bir ürün gösterir. Bu yüzden oralarda tasarım yerinden oynatılmıyor.
   *
   * TEK İSTİSNA KIOSK: kiosk gövdesi eklendiğinde ekran duvara monteli
   * değil, yerde duran bağımsız bir üründür — nereye konacağı kullanıcının
   * kararıdır ve taşınabilir olmalıdır.
   *
   * Kullanıcının kendi fotoğrafında sınır yok: orada duvarın nerede
   * olduğunu yalnızca kullanıcı biliyor.
   */
  const tasimaAcik = surukleAktif && (!fotoSahne?.duvarKutu || kioskVar)

  const duvaraHizali = surukleAktif && !kioskVar
  /*
   * DUVARIN DİBİNE HİZALAMA.
   *
   * Ortalamak yetmiyordu: ekran duvarın ortasında havada asılı gibi
   * duruyordu. Gerçekte bir cephe ekranı duvarın tabanına yakın kurulur.
   * Bu yüzden ekranın ALT kenarı, mekânın panelinin alt kenarına
   * getiriliyor (panel = sahnede ekran için kalibre edilmiş duvar alanı).
   * Yakınlık tuvalin merkezine göre uygulandığı için panelin yarı yüksekliği
   * de aynı oranla ölçekleniyor.
   */
  const duvarDibiKaymasi = () => {
    const tasarimYariH = (tasarimHm * (cizimOlcek || 0)) / 2
    /*
     * ESNEYEN DUVARDA TASARIM HER ZAMAN DUVARI ORTALIYOR.
     *
     * Bir ara alt kenara hizalıyordum; ölçü ya da kabin sayısı değişince
     * ekran duvarın içinde aşağı yukarı kayıyordu. Duvar tuvalin ortasında
     * çizildiği için sıfır kayma = duvarın tam ortası; ölçü ne olursa olsun
     * ekran ortada kalıyor.
     */
    if (fotoSahne?.duvarKutu) return 0
    if (!fotoYer?.panelHpx || fotoYer.sigdir) return 0
    const z = sahneYakinlik || 1
    return (fotoYer.panelHpx / 2) * z - tasarimYariH
  }
  /*
   * ÖNERİ KAYMALARI YALNIZCA BİR YERLEŞİM SEÇİLDİYSE.
   *
   * Fotoğraf yüklenince tasarım artık hiçbir adaya oturmuyor (bkz.
   * oneriyiUygula'daki uygula bayrağı). Buna rağmen "önerilen alana kay"
   * hesapları çalışmaya devam ediyordu: tasarım ortada değil, önerinin
   * bulunduğu yerde ve yukarıda duruyordu. Hedef yokken ve kullanıcı
   * taşımamışken kayma SIFIR — yani tuvalin tam ortası.
   */
  /*
   * BU KURAL YALNIZCA KENDİ FOTOĞRAFINDA GEÇERLİ.
   *
   * 'Yerleşim seçilmediyse kayma sıfır' kuralı kullanıcının kendi fotoğrafı
   * için konmuştu: orada tasarımın kendiliğinden bir yüzeye oturmaması
   * isteniyor. Ama kural bütün kiosk sahnelerine uygulanıyordu; AVM koridoru
   * ve şehir meydanında hedef dörtgen diye bir şey yok, dolayısıyla duvara
   * hizalama da iptal oluyor ve tasarım duvarın üstünden kayıyordu.
   *
   * Hazır sahnelerde duvar zaten tanımlı; oraya hizalanmak doğru davranış.
   */
  const yerlesimSecildi = scene !== 'ozel' || !!hedefKose || mekanTasindi
  /*
   * ═══════════════════════════════════════════════════════════════════
   * KİOSKUN TAMAMI TUVALİN İÇİNDE.
   *
   * Zemine oturtma kaymasını fotoğrafın zemin çizgisi belirliyor. Gövdesi
   * uzun bir üründe (pult: ekranının 4,5 katı kadar aşağı iniyor) o çizgi
   * tuvalin alt kenarının altına düşüyor ve kaide kırpılıyordu — ürün
   * ayaksız görünüyor.
   *
   * Kayma burada gövdenin tuvalin içinde kalacağı aralığa çekiliyor.
   * Gövde tuvalden uzunsa ortalanıyor: yarısını göstermektense tamamını
   * göstermek daha faydalı.
   * ═══════════════════════════════════════════════════════════════════
   */
  const kioskiTuvaleAl = (kayma) => {
    if (!kioskSinir || !(cizimOlcek > 0) || !(tuvalBoyut.h > 0)) return kayma
    const ekranH = tasarimHm * cizimOlcek
    if (!(ekranH > 0)) return kayma
    const kutuUst = (tuvalBoyut.h - ekranH) / 2
    const ust = kutuUst + kioskSinir.ustE * ekranH
    const alt = kutuUst + kioskSinir.altE * ekranH
    if (!(alt > ust)) return kayma
    if (alt - ust >= tuvalBoyut.h) return (tuvalBoyut.h - (alt - ust)) / 2 - ust
    return Math.max(-ust, Math.min(tuvalBoyut.h - alt, kayma))
  }
  const hamOturmaKaymasi = !surukleAktif || !yerlesimSecildi
    ? 0
    : duvaraHizali
      ? (fotoYer?.sigdir ? oneriDikeyKaymasi(fotoYer, tuvalBoyut.h) : duvarDibiKaymasi())
      : duvaraAsili
      ? oneriDikeyKaymasi(fotoYer, tuvalBoyut.h)
      : zeminOturmaKaymasi(
          fotoSahne,
          fotoYer,
          tuvalBoyut.h,
          sahneYakinlik,
          tasarimHm * (cizimOlcek || 0),
          ayakVar,
          tasarimWm * (cizimOlcek || 0),
          /* Kiosk varken kaide modelin kendi tablosundan gelir. */
          kioskVar && kioskModel?.zemin
            ? (kioskModel.taban || 0) * tasarimHm * (cizimOlcek || 0)
            : null,
        )
  const oturmaKaymasi = kioskiTuvaleAl(hamOturmaKaymasi)
  /* Sığdırılmış fotoğrafta ekran, önerilen alanın üstüne yatayda da kayar. */
  const oneriKaymasi = surukleAktif && yerlesimSecildi ? oneriYatayKaymasi(fotoYer, tuvalBoyut.w) : 0

  const elleKayma = surukleAktif
    ? kaymayiSinirla(
        mekanOfsetM,
        cizimOlcek || 0,
        tuvalBoyut,
        butunWm * (cizimOlcek || 0),
        tuvalBoyut.h / 2,
        butunHm * (cizimOlcek || 0),
      )
    : null

  /*
   * EKRAN HER ZAMAN FOTOĞRAFIN İÇİNDE.
   *
   * Zemine oturtma kayması ekranı aşağı çekiyor; büyük tasarımlarda ekranın
   * ÜSTÜ fotoğrafın dışına, kendi fotoğrafında da bantlara taşabiliyordu.
   * Burada son bir sınır uygulanıyor: kioskun tamamı fotoğrafın çizildiği
   * dikdörtgenin içinde kalıyor. Kiosk fotoğraftan uzunsa ortalanıyor —
   * yarısını göstermektense tamamını göstermek daha faydalı.
   */
  /*
   * HEDEF DÖRTGENİN TUVALDEKİ KARŞILIĞI.
   *
   * Köşeler fotoğrafa göre oranlı; fotoğrafın tuvaldeki yerleşimi
   * (fotoYerlesim) ile piksele çevriliyor, sonra TASARIM KUTUSUNUN sol
   * üstüne göre yazılıyor — homografi kutunun kendi köşelerini hedefe
   * eşliyor (bkz. homografi.js).
   */
  /*
   * DUVARIN TUVALDEKİ DÖRTGENİ.
   *
   * hedefKose fotoğrafa göre oranlı (0–1); burada tuval pikseline çevriliyor.
   * Yakınlaştırma fotoğrafla birlikte dörtgeni de taşıdığı için aynı dönüşüm
   * uygulanıyor (bkz. PanoFoto).
   *
   * Bu dörtgen artık yalnızca "bir yüzey" değil, GERÇEK DÜNYA KOORDİNAT
   * SİSTEMİNİN dayanağı: dört köşesi duvarın (0,0)–(enM,0)–(enM,boyM)–(0,boyM)
   * dikdörtgenine karşılık geliyor.
   */
  const duvarTuval = (() => {
    if (!fotoYer || !Array.isArray(hedefKose) || hedefKose.length !== 4) return null
    const mX = tuvalBoyut.w / 2
    const mY = tuvalBoyut.h / 2
    const z = sahneYakinlik || 1
    return hedefKose.map((k) => ({
      x: mX + (fotoYer.sol + k.x * fotoYer.genislik - mX) * z,
      y: mY + (fotoYer.ust + k.y * fotoYer.yukseklik - mY) * z,
    }))
  })()

  /*
   * GERÇEK DÜNYA ↔ FOTOĞRAF.
   *
   * Duvarın gerçek ölçüsü biliniyorsa ölçek artık tahmin değil: metre ile
   * piksel arasındaki bağ bu dönüşümde. Ekranın fotoğrafta kaç piksel ettiği
   * bir sonuç; fiziksel oranı belirleyen şey değil.
   */
  /*
   * DUVARIN "EN" EKSENİ EKRANDA YATAY OLAN KENAR.
   *
   * Dünya dönüşümü kutunun köşe SIRASINDAN kuruluyor: 0→1 kenarı duvarın
   * eni, 0→3 kenarı boyu sayılıyor. Kutunun köşeleri serbestçe
   * sürüklenebildiği (ve dört köşe referansı başka bir sırayla
   * işaretlenebildiği) için 0→1 kenarı ekranda DİKEY kalabiliyor. O zaman
   * duvarın eni dikey eksen oluyor ve o duvara çizilen her şey — tasarım ve
   * içindeki görsel — 90 derece yan dönmüş görünüyor. Kullanıcının
   * "görsel bazen yan dönüyor" dediği durum tam olarak bu.
   *
   * Düzeltme köşeleri OYNATMADAN yapılıyor: dizi, 0→1 kenarı en yataya
   * yakın olana gelene kadar kaydırılıyor (en çok üç adım) ve en/boy da
   * birlikte takas ediliyor. Dörtgen aynı dörtgen, dönme yönü aynı; değişen
   * tek şey hangi kenarın "en" sayıldığı.
   *
   * Takas edilmiş ölçü aşağıda yerleşim hesabında da kullanılıyor
   * (duvarDunyaOlcu), yoksa eksenler ile metreler birbirini tutmazdı.
   */
  const duvarEkseni = (() => {
    if (!duvarTuval || !(duvarOlcu?.wm > 0) || !(duvarOlcu?.hm > 0)) return null
    let k = duvarTuval
    let wm = duvarOlcu.wm
    let hm = duvarOlcu.hm
    for (let i = 0; i < 3; i++) {
      const dx = Math.abs(k[1].x - k[0].x)
      const dy = Math.abs(k[1].y - k[0].y)
      if (dx >= dy) break
      k = [k[1], k[2], k[3], k[0]]
      const t = wm
      wm = hm
      hm = t
    }
    return { koseler: k, wm, hm }
  })()
  const duvarDunyaOlcu = duvarEkseni ? { wm: duvarEkseni.wm, hm: duvarEkseni.hm } : duvarOlcu
  const duvarDunya = duvarEkseni
    ? duvarDunyasi(duvarEkseni.koseler, duvarEkseni.wm, duvarEkseni.hm)
    : null

  /* Ekranın duvar üzerindeki yeri (metre) — panelde gösteriliyor. */
  const ekranDunyaRef = useRef(null)
  /*
   * IZGARA — kalibrasyonun gözle denetimi (bkz. DuvarIzgara.jsx). Varsayılan
   * kapalı: her zaman açık durursa çizimin önünü kapatıyor.
   */
  const [izgaraAcik, setIzgaraAcik] = useState(false)

  /*
   * TASARIM KUTUYA TIKLANINCA AÇILIYOR.
   *
   * Eskiden kutu kurulur kurulmaz tasarım çiziliyordu: çizim kapısı
   * koseTuval, o da hedefKose dolar dolmaz üretiliyor ve kutuyu kuran işlev
   * hedefKose'yi hemen dolduruyor. Yani tasarımın görünmesi için ayrı bir
   * onay yoktu.
   *
   * Yeni akış: kutu kurulur, kullanıcı onu taşıyıp köşelerinden duvara
   * oturtur, sonra kutuya tıklar ve tasarım o zaman görünür. Tıklama tek
   * yönlü — ikinci tıklama gizlemiyor; kutuyu ayarlamaya devam etmek
   * tasarımı kapatmamalı.
   *
   * Fiziksel ölçü hesabına dokunulmuyor: koseTuval ve tasarimWm/tasarimHm
   * aynen çalışıyor, yalnızca ÇİZİM gizleniyor.
   */
  const [tasarimAcik, setTasarimAcik] = useState(false)

  /*
   * Tasarım gizli mi? Yalnızca kendi fotoğrafında ve ortada bir ölçü kutusu
   * varken geçerli; hazır mekânlarda ve kutusuz akışta tasarım her zaman
   * görünüyor (orada tıklanacak bir kutu yok).
   *
   * BU SATIR tasarimAcik'TAN SONRA DURMAK ZORUNDA. Bir ara yukarıdaydı ve
   * koşul kısa devre olduğu için hata ancak KUTU KURULUNCA ortaya çıkıyordu:
   * son terim (!tasarimAcik) o zamana kadar hiç değerlendirilmiyor, sonra
   * "Cannot access before initialization" ile uygulama hata ekranına düşüyordu.
   */
  /*
   * TASARIM HER ZAMAN GÖRÜNÜR.
   *
   * Ölçü kutusu kurulunca tasarım gizleniyordu; kullanıcı onu kutuya
   * tıklayarak açacaktı. Niyet, kutuyu yerleştirirken tasarımın üstünü
   * kapatmamasıydı. Sonuç ters oldu: arka plan eklenince kullanıcının
   * tasarımın yerinde gördüğü şey mavi bir dikdörtgen — yani kutunun
   * kendisi — ve bunu "tasarım mavi oldu" diye okudu. Haklı okuma:
   * tasarım ekranında siyah diyot dokusu duruyorken burada mavi bir leke
   * duruyordu.
   *
   * Artık tasarım hiç gizlenmiyor; kutu zaten yarı saydam ve kesikli, ikisi
   * birlikte okunuyor. Tasarım ekranında ne görünüyorsa fotoğrafın üstünde de
   * aynısı görünüyor.
   *
   * tasarimAcik durumu yerinde kalıyor: kutuyu düzenleme kipine sokan
   * düğmeler onu hâlâ yazıyor ve ileride bir "yalnızca kutuyu göster"
   * ihtiyacı doğarsa bağlanacak yer orası.
   */
  /*
   * TASARIM NE ZAMAN GÖRÜNÜR.
   *
   * Ölçü sürerken hiç çizilmiyor; alan onaylanınca da çıkmıyor. Kullanıcı
   * "Tasarımı ölçüye sığdır" deyince çıkıyor — serbest yerleştirmede
   * karşılığı "Bitir ve tasarımı göster".
   *
   * Sihirbaz kapalıyken bu bayrağa bakılmıyor: orada tasarım zaten ürünün
   * kendisi ve her zaman görünür.
   */
  const tasarimGizli = sihirbazAdim > 0 && !tasarimAcik

  /*
   * ÖLÇÜ ETİKETLERİ KUTU KURULANA KADAR GİZLİ.
   *
   * Tasarımın kendi ölçü etiketleri (+/− düğmeleriyle birlikte) fotoğrafın
   * üstünde, kutunun kurulacağı alanın tam ortasında duruyordu. Kullanıcı o
   * sırada nokta işaretliyor ve kutuyu yerleştiriyor: etiketler hem görüşü
   * kapatıyor hem de henüz ÖLÇEĞİ OLMAYAN bir tasarımın ölçüsünü söylüyor,
   * yani o anda yanlış bilgi.
   *
   * Kullanıcının kendi "Ölçüleri gizle" tercihine dokunulmuyor: bu yalnızca
   * kendi fotoğrafında ve yalnızca kutu hazır olana kadar geçerli bir
   * bastırma. Kutu kurulup tasarım gösterildiği anda etiketler geri geliyor.
   */
  const olcuKutusuHazir = !(scene === 'ozel' && !!ozelSahne && (sihirbazAdim > 0 || tasarimGizli || !olcuKutu))
  /*
   * ARKA PLANDA FOTOĞRAF VARSA ETİKETLER HİÇ ÇİZİLMİYOR.
   *
   * Etiketler ve +/− düğmeleri tasarımın üstünde, mekânın ortasında duruyor:
   * fotoğrafı kapatıyorlar ve amaç zaten ekranın o mekânda NASIL DURACAĞINI
   * görmek. Kabin sayısı sağ paneldeki Sütunlar/Satırlar adımlayıcılarından
   * değiştirilebildiği için tuvaldeki düğmeler kaybedilmiş bir yetenek değil.
   *
   * Fotoğrafsız önizlemede (mekân Kapalı) etiketler duruyor; orada arka
   * planda kapatacak bir şey yok ve ölçüyü okumanın tek yeri orası.
   *
   * olcuKutusuHazir bunun içinde kalıyor: kendi fotoğrafında kutu kurulana
   * kadar etiketler zaten yanlış bilgi veriyordu (ölçek henüz yok).
   */
  const olculerGorunsun = showMeasurements && scene === 'none' && olcuKutusuHazir

  const koseTuval = (() => {
    /*
     * FOTOĞRAF DÖRTGENİ YALNIZCA FOTOĞRAFLI MEKÂNDA.
     *
     * Kullanıcının fotoğrafa işaretlediği köşeler o fotoğrafın
     * koordinatları. "Mekân yok" ya da "İç mekân"a dönülünce de aynı
     * dörtgen kullanılıyordu: 210 cm referansla ölçülen 0,32 m'lik ekran
     * orada 28 × 14 piksel kalıyor, kullanıcı ekranları kaybolmuş
     * sanıyordu. Dörtgen artık sahne değişince devre dışı; çizim duvar
     * yerleşimine dönüyor. Fotoğraftaki yerleştirme SİLİNMİYOR, geri
     * dönülünce olduğu gibi duruyor.
     */
    if (scene !== 'ozel' || !ozelSahne) {
      beklenenKoseRef.current = null
      return null
    }
    /*
     * DÜZELTME YALNIZCA ÇİZİM VARKEN.
     *
     * Beklenen köşe temizlenmezse, tasarım hiç çizilmediği hâlde ölçüm
     * karşılaştırması sürüyor; fark hiç kapanmıyor ve her çizimde durum
     * güncelleniyordu. React bunu sonsuz döngü sayıp hata ekranına
     * düşüyordu — "bazen böyle oluyor" denen çökme buydu.
     */
    if (!fotoYer || !cizimOlcek) {
      beklenenKoseRef.current = null
      return null
    }
    /*
     * Kullanıcı köşeleri çektiyse çizim doğrudan onlara uyuyor.
     *
     * TAŞIMA BURADA DA GEÇERLİ: köşeler ayarlandıktan sonra tasarımı
     * sürüklemek mümkün olmuyordu (kayma yalnızca otomatik hedefe
     * uygulanıyordu). Artık elle çizilen dörtgen de sürükleme kaymasını
     * alıyor; köşeler kendi aralarındaki şekli koruyarak birlikte gidiyor.
     */
    /* Kalibre duvarda ölçünün kaynağı dünya katmanı; elle dörtgen onu ezmiyor. */
    /*
     * İŞARETLENEN ALAN DUVAR KATMANINI GEÇİYOR.
     *
     * Bu dal "elle kurulmuş dörtgen" demek ve duvar düzlemi ölçülmüşken
     * atlanıyordu: orada ekranın yeri duvarın kendi koordinat sisteminden
     * geliyor. Ama "Ölçüm ile ayarla" ile işaretlenen alan da elle kurulmuş
     * bir dörtgen ve kullanıcının açıkça "şuraya otursun" dediği yer.
     * Atlanınca ekran duvar katmanının söylediği yere gidiyor ve
     * işaretlenen alanla örtüşmüyordu.
     *
     * Alan işaretlenmişse (dört nokta tam) bu dal kazanıyor.
     */
    if (elleKose && (!duvarDunya || alanNokta.length === 4)) {
      const dw0 = tasarimWm * cizimOlcek
      const dh0 = tasarimHm * cizimOlcek
      const bas0 = ekranKutuBasi(dw0, dh0)
      const sol0 = bas0.x
      const ust0 = bas0.y
      /*
       * FOTOĞRAF SINIRI BU DALDA DA GEÇERLİ.
       *
       * Sınır yalnızca otomatik yerleşime konmuştu; elle köşe kurulduğunda
       * dörtgen hiç denetlenmiyordu ve kullanıcı tasarımı fotoğrafın
       * dışındaki boş alana kadar sürükleyebiliyordu. Orası mekân değil.
       */
      const elle = elleKose.map((k) => ({
        x: k.x + (elleKayma?.x || 0),
        y: k.y + (elleKayma?.y || 0),
      }))
      /*
       * ALAN İŞARETLİYSE SINIR YUMUŞUYOR.
       *
       * Sürükleme sınırı kodda kalkmıştı ama tasarım yine işaretlenen kutuyu
       * terk edemiyordu: buradaki fotografaCek dörtgeni her çizimde fotoğrafın
       * içine geri çekiyor, yani sürüklemeyi geri alıyordu. Kullanıcı
       * dört noktayı kendisi işaretlediyse nereye koyacağını da kendisi
       * biliyor; tasarımı alanın ve fotoğrafın dışına taşıyabilmeli.
       *
       * Sınırın tamamını kaldırmıyoruz: dörtgenin dörtte biri kadrajda
       * kalıyor, yoksa tasarım ekrandan kaybolup geri getirilemez olurdu.
       */
      const sinirli =
        /*
         * KULLANICI KÖŞELERİ KENDİ KOYDUYSA ÇEKİLMİYOR.
         *
         * fotografaCek dörtgeni her çizimde fotoğrafın içine geri
         * çekiyor; üst kenarı fotoğrafın dışında kalan bir yerleştirme
         * sessizce aşağı kayıyordu (ölçüldü: 13 piksel). Dört köşeyi
         * kendisi tıklayan kullanıcı nereye koyacağını biliyor.
         */
        alanNokta.length === 4 || elleYerlesti
          ? kadrajaCek(elle, tuvalBoyut)
          : fotografaCek(elle, fotoYer)
      /*
       * ÇİZİM DÜZELTMESİ BU DALDA DA UYGULANIYOR.
       *
       * ekranKutuBasi, tasarım kutusunun tuvalin TAM ORTASINDA duracağını
       * varsayıyor. Gerçekte kutu WallPreview'in kendi yerleşiminin içinde:
       * duvar kutusu, insan silueti, ölçü payları ve alta hizalama onu
       * ortadan kaydırıyor. Fark otomatik yerleşim dalında ölçülüp
       * kapatılıyordu (beklenenKoseRef → ekranKutuYeriniYaz → cizimDuzeltme)
       * ama İŞARETLENEN ALAN dalı bu zincirin dışında kalmıştı: beklenen
       * köşe hiç yazılmadığı için ölçüm geldiğinde karşılaştıracak bir şey
       * bulunmuyor ve düzeltme hiç çalışmıyordu.
       *
       * Belirtisi: geniş (masaüstü) görünümde tasarım alanın ortasına
       * oturuyor — orada kutu zaten ortada — ama dar (telefon) görünümde
       * her seferinde aynı miktarda (~53 px) yukarıda duruyordu. Kayma
       * sabitti çünkü yerleşim farkı sabit.
       */
      beklenenKoseRef.current = {
        x: Math.min(...sinirli.map((k) => k.x)),
        y: Math.min(...sinirli.map((k) => k.y)),
      }
      return sinirli.map((k) => ({
        x: k.x - sol0 + cizimDuzeltme.x,
        y: k.y - ust0 + cizimDuzeltme.y,
      }))
    }
    if (!hedefKose) {
      beklenenKoseRef.current = null
      return null
    }
    const dw = tasarimWm * cizimOlcek
    const dh = tasarimHm * cizimOlcek
    if (!(dw > 0) || !(dh > 0)) return null
    const solUst = ekranKutuBasi(dw, dh)
    /*
     * Fotoğraf yakınlaştıkça yüzey de kadrajda büyüyüp yer değiştiriyor;
     * köşeler aynı dönüşümden geçiyor. Ölçek merkezi PanoFoto ile aynı:
     * panelin merkezi, yani tuvalin ortası.
     */
    const tuvalKose = duvarTuval
    /*
     * EKRANIN YERİ VE ÖLÇÜSÜ GERÇEK DÜNYADA HESAPLANIYOR.
     *
     * Duvar kalibre edildiyse (dört köşe + gerçek en/boy) ekranın dört köşesi
     * önce METRE cinsinden kuruluyor, sonra homografi ile fotoğrafa
     * aktarılıyor. Böylece 4 metrelik duvara konan 2 metrelik ekran, duvarın
     * fotoğrafta kaç piksel ettiğinden bağımsız olarak duvarın yarısını
     * kaplıyor.
     *
     * SÜRÜKLEME DE METREYLE: farenin piksel kayması ters homografiden
     * geçirilip metreye çevriliyor, sınır denetimi de metre ile yapılıyor
     * (ekran duvarın dışına çıkmıyor). Piksel doğrudan metre sayılmıyor.
     *
     * Duvar kalibre edilmemişse (hazır mekânlar, eski kayıtlar) önceki yol
     * olduğu gibi duruyor.
     */
    let kaydirilmis
    if (duvarDunya) {
      /* Eksenler düzeltilmişse metreler de onunla birlikte takas edilmiş. */
      const ortaX = (duvarDunyaOlcu.wm - tasarimWm) / 2
      const ortaY = (duvarDunyaOlcu.hm - tasarimHm) / 2
      let xm = ortaX
      let ym = ortaY
      if (elleKayma && (elleKayma.x || elleKayma.y)) {
        const merkez = duvarDunya.ileri(ortaX + tasarimWm / 2, ortaY + tasarimHm / 2)
        const hedef = merkez && duvarDunya.geri(merkez.x + elleKayma.x, merkez.y + elleKayma.y)
        if (hedef) {
          xm = hedef.x - tasarimWm / 2
          ym = hedef.y - tasarimHm / 2
        }
      }
      /*
       * TASARIM DUVARIN İÇİNE HAPSEDİLMİYOR.
       *
       * Burada iki kilit vardı ve ikisi de sürüklemeyi yiyordu:
       *
       *  1. Tasarım duvardan küçükse konumu duvarın içine kıstırılıyordu;
       *     ekranı duvarın biraz dışına taşırmak mümkün değildi.
       *  2. Tasarım duvardan BÜYÜKSE konum doğrudan ortaya zorlanıyordu
       *     (xm = ortaX). Yani sürükleme tamamen yok sayılıyor, tasarım
       *     çivilenmiş gibi duruyordu — kullanıcının "sabitleme, hareket
       *     ettirebileyim" dediği durum buydu.
       *
       * Duvar bir ölçü kaynağı, bir kafes değil. Konum artık sürüklemenin
       * söylediği yer. Tasarımın kadrajdan büsbütün kaçmasına karşı koruma
       * aşağıda duruyor (kadrajaCek), duvara sığmayan kısım da taramayla
       * işaretleniyor (bkz. TasmaKatmani) — yani bilgi kaybolmuyor.
       */
      ekranDunyaRef.current = { x: xm, y: ym }
      kaydirilmis =
        dunyaDortgeni(duvarDunya, xm, ym, tasarimWm, tasarimHm) || tuvalKose
    } else {
      ekranDunyaRef.current = null
      /*
       * ESKİ YOL — duvarın gerçek ölçüsü bilinmiyor.
       *
       * Ölçek çekim mesafesinden tahmin ediliyor (kadraj = mesafe × 1,11) ve
       * tasarım yüzeyin içine o tahmine göre oturuyor. Yaklaşıktır; kalibre
       * edilmiş duvarda kullanılmıyor.
       */
      const yuzeyPayi =
        (Math.hypot(tuvalKose[1].x - tuvalKose[0].x, tuvalKose[1].y - tuvalKose[0].y) +
          Math.hypot(tuvalKose[2].x - tuvalKose[3].x, tuvalKose[2].y - tuvalKose[3].y)) /
        2 /
        Math.max(1, fotoYer.genislik)
      const yuzeyWm = Math.max(0.2, yuzeyPayi * kadrajGenisligi(ozelMesafeM))
      kaydirilmis = icDortgen(tuvalKose, tasarimWm, tasarimHm, yuzeyWm).map((k) => ({
        x: k.x + (elleKayma?.x || 0),
        y: k.y + (elleKayma?.y || 0),
      }))
    }
    /*
     * TASARIMIN TAMAMI EKRANDA KALIYOR.
     *
     * Yüzey kadrajın kenarına yakınsa dörtgenin bir kısmı dışarı taşıyordu.
     * Önce içeri kaydırılıyor; hâlâ sığmıyorsa merkezine göre küçültülüyor.
     * Kullanıcı sonrasında dilediği yere sürükleyebiliyor.
     */
    /* Elle verilen açı dörtgene burada biniyor (bkz. aciyiUygula). */
    const acili = aciyiUygula(kaydirilmis, elleAci)

    /*
     * SIĞDIRMA YALNIZCA OTOMATİK YERLEŞİMDE.
     *
     * "Tasarımın tamamı ekranda kalsın" kuralı otomatik önerinin kalitesi
     * içindi. Kullanıcı taşırken, açı verirken ya da dört köşeyi elle
     * çekerken aynı kural onu kısıtlıyordu: ekranı kenara götürmek ya da
     * bilerek taşırmak mümkün olmuyordu. Elle müdahale varsa dörtgen
     * olduğu gibi bırakılıyor — kontrol kullanıcıda.
     */
    const elleMudahale =
      mekanTasindi || koseKipi || elleKose || elleAci.yaw !== 0 || elleAci.tilt !== 0
    /*
     * SON EMNİYET: TASARIM HİÇBİR ZAMAN TAMAMEN KAYBOLMUYOR.
     *
     * Elle müdahale varken sığdırma kapalı — kullanıcı ekranı bilerek kenara
     * taşıyabilsin diye. Ama tamamen kadraj dışına çıkması hiçbir işe
     * yaramıyor: kullanıcı tasarımı bir daha bulamıyor ve ne olduğunu
     * anlamıyor. Mesafeyi değiştirdiğinde ölçek değiştiği için bu
     * kendiliğinden de olabiliyordu.
     *
     * Bu yüzden serbestlik korunuyor, yalnızca son bir sınır var: dörtgenin
     * dörtte biri kadrajın içinde kalacak kadar geri çekiliyor.
     */
    /*
     * KALİBRE DUVARDA SIĞDIRMA YOK.
     *
     * ekranaSigdir, dörtgeni tuvale sığsın diye KÜÇÜLTÜYOR. Duvarın gerçek
     * ölçüsü biliniyorken bu doğrudan yanlış: ekranın duvara oranı çizim
     * alanına göre değişiyor, yani fiziksel oran bozuluyor. Ölçümde duvarı
     * tam kaplayan bir ekran %98,82'ye iniyordu.
     *
     * Kalibre duvarda yalnızca son emniyet kalıyor (kadrajaCek): dörtgen
     * tamamen kadrajın dışına çıkarsa geri çekiliyor. O da kaydırma, ölçü
     * değiştirmiyor.
     */
    const kadrajlanmis =
      duvarDunya || elleMudahale ? kadrajaCek(acili, tuvalBoyut) : ekranaSigdir(acili, tuvalBoyut)
    /*
     * TASARIM VE ÖLÇÜLERİ FOTOĞRAFIN DIŞINA TAŞMIYOR.
     *
     * Tuval fotoğraftan geniş olabiliyor: fotoğraf ortalanıyor ve yanlarında
     * boş alan kalıyor. Sınır tuvale göre konunca tasarım o boş alana, yani
     * fotoğrafın dışına çıkabiliyordu; ölçü etiketleri de öyle. Oysa
     * kullanıcının gördüğü mekân fotoğrafın kendisi — dışarısı mekân değil.
     */
    /*
     * Fotoğraf sınırı da kalibre duvarda uygulanmıyor: ölçünün dayanağı artık
     * duvar, fotoğrafın kenarı değil. Duvar fotoğrafın içinde olduğu sürece
     * ekran da içinde kalıyor; taşıyorsa sebep duvarın kendisidir ve onu
     * kırpmak ölçüyü bozar.
     */
    const son = duvarDunya ? kadrajlanmis : fotografaCek(kadrajlanmis, fotoYer)
    /*
     * Olması gereken sol üst köşe (tuval koordinatı) saklanıyor; ölçüm
     * geldiğinde gerçek yerle karşılaştırılıp fark kapatılıyor.
     */
    beklenenKoseRef.current = {
      x: Math.min(...son.map((k) => k.x)),
      y: Math.min(...son.map((k) => k.y)),
    }
    return son.map((k) => ({
      x: k.x - solUst.x + cizimDuzeltme.x,
      y: k.y - solUst.y + cizimDuzeltme.y,
    }))
  })()

  /*
   * Köşelerin TUVALDEKİ mutlak yeri — manuel tutamaklar bunu kullanıyor.
   * (Ekranın dönüşümü için gereken, tasarım kutusuna göre olan sürüm
   * `koseTuval`; ikisi aynı noktalar, farklı başnokta.)
   */
  const koseMutlak = (() => {
    /*
     * TUTAMAKLAR TAM OLARAK ÇİZİLEN TASARIMIN KÖŞELERİNDE.
     *
     * Önce hedef dörtgen (bulunan yüzey) gösteriliyordu; oysa tasarım o
     * dörtgenin içine kendi metre ölçüsüyle oturuyor ve açı da üstüne
     * biniyor. İkisi farklı olunca tutamaklar tasarımı çevrelemiyordu —
     * kullanıcının gördüğü hata buydu. Artık kaynak tek: koseTuval.
     * (koseTuval tasarım kutusunun sol üstüne göre; burada mutlak tuval
     * koordinatına çevriliyor.)
     */
    if (!koseTuval || !cizimOlcek) return null
    const dw = tasarimWm * cizimOlcek
    const dh = tasarimHm * cizimOlcek
    if (!(dw > 0) || !(dh > 0)) return null
    const solUst = ekranKutuBasi(dw, dh)
    return koseTuval.map((k) => ({ x: k.x + solUst.x, y: k.y + solUst.y }))
  })()

  /*
   * EKRAN EKLE — duran ekranı sabitle, elde yenisi kalsın.
   *
   * Sabitlenen ekranın köşeleri o anda EKRANDA GÖRÜNEN dörtgen (koseMutlak),
   * orana çevrilmiş hâli. Yeni ekran aynı ölçüyle, bir ekran boyu sağa
   * kaydırılmış olarak duruyor ki ikisi üst üste binmesin ve kullanıcı yeni
   * olanı görsün.
   */
  /*
   * TASARIMI ALANIN İÇİNE, GERÇEK SANTİM ÖLÇÜSÜYLE KOY.
   *
   * Alanın birim karesinde tasarımın kapladığı pay, tasarımın piksel
   * ölçüsünün alanın piksel ölçüsüne oranı. Yani ekran alanı doldurmuyor;
   * yapılandırmada ne kadarsa o kadar yer kaplıyor ve alanın perspektifine
   * oturuyor. Doldurmak isteyen "Tasarımı sığdır" diyor.
   */
  /*
   * TASARIMIN ALAN İÇİNDEKİ ENİ VE BOYU — alanın birim karesinde (0..1).
   *
   * Sürükleme bunu DEĞİŞTİRMİYOR, yalnızca merkezi oynatıyor. Önce her
   * sürüklemede ölçü gerçek santimden yeniden hesaplanıyordu; "Alana sığdır"
   * ile alana oturtulmuş bir tasarım ilk dokunuşta kendi küçük ölçüsüne geri
   * dönüyordu — "sürükleyince küçülüyor" denen durum buydu.
   */
  const alanaYerlestir = (koseler, uMerkez = 0.5, vMerkez = 0.5, olcek = null, wM = null, hM = null) => {
    if (!Array.isArray(koseler) || koseler.length !== 4) return null
    const dW = wM != null ? wM : tasarimWm
    const dH = hM != null ? hM : tasarimHm
    /* Ölçek referanstan; cizimOlcek yalnızca yedek (bkz. alanOlcegiPxM). */
    const olcekPxM = alanOlcegiPxM || cizimOlcek
    if (!(olcekPxM > 0) || !(dW > 0) || !(dH > 0)) return null
    const enPx =
      (Math.hypot(koseler[1].x - koseler[0].x, koseler[1].y - koseler[0].y) +
        Math.hypot(koseler[2].x - koseler[3].x, koseler[2].y - koseler[3].y)) /
      2
    const boyPx =
      (Math.hypot(koseler[3].x - koseler[0].x, koseler[3].y - koseler[0].y) +
        Math.hypot(koseler[2].x - koseler[1].x, koseler[2].y - koseler[1].y)) /
      2
    if (!(enPx > 1) || !(boyPx > 1)) return null
    /*
     * Ölçü verilmişse o, yoksa tasarımın GERÇEK santiminden.
     *
     * ÜST SINIR YOK: tasarım alandan büyük olabilir ve taşabilir. Önce 1'e
     * kısılıyordu, yani sol panelden kabin eklenince tasarım alanı doldurup
     * orada duruyor, büyümesi ekrana yansımıyordu. Taşması sorun değil;
     * taşarken iki yana eşit taşsın diye ortalanıyor.
     */
    const u =
      olcek && olcek.u > 0
        ? Math.max(0.03, olcek.u)
        : alanEtkinCm && alanEtkinCm.enCm > 0
          ? Math.max(0.03, (dW * 100) / alanEtkinCm.enCm)
          : Math.max(0.03, (dW * olcekPxM) / enPx)
    const v =
      olcek && olcek.v > 0
        ? Math.max(0.03, olcek.v)
        : alanEtkinCm && alanEtkinCm.boyCm > 0
          ? Math.max(0.03, (dH * 100) / alanEtkinCm.boyCm)
          : Math.max(0.03, (dH * olcekPxM) / boyPx)
    /*
     * KONUM KISITLANMIYOR — tasarım alanın dışına da çıkabiliyor.
     *
     * Sol üst köşe 0..1-u arasına sıkıştırılıyordu: tasarım alanı neredeyse
     * dolduruyorsa (sığdır dedikten sonra olağan durum) oynayacak yer
     * kalmıyor, sürükleme sonuçsuz görünüyordu. Ölçülen örnekte 300 px'lik
     * alanda 288 px'lik tasarım yalnızca 6 px kayabiliyordu.
     *
     * İşaretlenen alan artık bir hapishane değil: ölçünün ve ilk yerleşimin
     * kaynağı. Nereye konacağını kullanıcı biliyor. Merkez 0,5 geldiğinde
     * sonuç eskisiyle aynı (ortalı), yani "ölçüye sığdır" davranışı bozulmuyor.
     * Ekrandan tamamen kaçmasını kadrajaCek engelliyor (bkz. koseTuval).
     */
    const u0 = uMerkez - u / 2
    const v0 = vMerkez - v / 2
    const n = [
      dortgenNoktasi(koseler, u0, v0),
      dortgenNoktasi(koseler, u0 + u, v0),
      dortgenNoktasi(koseler, u0 + u, v0 + v),
      dortgenNoktasi(koseler, u0, v0 + v),
    ]
    return n.every((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)) ? n : null
  }

  /*
   * elleKose'ye MUTLAK dörtgen yazılmaz.
   *
   * Çizim yolu elleKose'nin üstüne sürükleme kaymasını EKLİYOR
   * (bkz. koseTuval). Hesapladığımız dörtgen ekranda görünmesini istediğimiz
   * yer, yani kayma zaten içinde; olduğu gibi yazınca kayma ikinci kez
   * ekleniyor ve tasarım yerinden oynuyor.
   */
  const elleKoseyeYaz = (mutlak) => {
    if (!Array.isArray(mutlak) || mutlak.length !== 4) return
    setElleKose(
      mutlak.map((k) => ({ x: k.x - (elleKayma?.x || 0), y: k.y - (elleKayma?.y || 0) })),
    )
  }


  /*
   * ALANI DÜZENLE — çizgiler duruyor, uçları yeniden sürüklenebiliyor.
   *
   * Sıfırdan işaretleme değil: var olan dört çizgi olduğu gibi açılıyor,
   * kullanıcı yalnızca uçları düzeltiyor. Araç açıldığı için tasarım bu
   * sırada gizleniyor.
   */
  /*
   * ═══════════════════════════════════════════════════════════════
   * "KENDİ MEKÂNINDA DENE" SONUCUNUN UYGULANMASI.
   *
   * Pencere fotoğrafı, duvarın dört köşesini (fotoğrafa göre 0–1),
   * duvarın gerçek ölçüsünü ve tasarımın köşelerini döndürüyor.
   * Burada ikiye ayrılıyor:
   *   • Fotoğraf, var olan yoldan yükleniyor (mekanFotoSecildi) —
   *     doğrulama, IndexedDB kaydı, sahne geçişi hep orada.
   *   • Duvar ve yerleşim, fotoğraf ÇİZİLDİKTEN sonra yazılıyor.
   *
   * NEDEN BEKLİYOR: köşeleri tuval pikseline çevirmek fotoğrafın
   * tuvaldeki yerini (fotoYer) gerektiriyor; o da ancak fotoğraf
   * ölçülüp çizildikten sonra oluşuyor. Erken yazınca tasarım
   * fotoğrafın dışına düşüyordu.
   * ═══════════════════════════════════════════════════════════════
   */
  const mekanDeneUygula = (sonuc) => {
    if (!sonuc?.dosya) return
    mekanDeneSonucRef.current = sonuc
    setMekanDeneAcik(false)
    mekanFotoSecildi({ target: { files: [sonuc.dosya], value: '' } })
  }

  useEffect(() => {
    const s = mekanDeneSonucRef.current
    if (!s || scene !== 'ozel' || !ozelSahne?.dosya) return
    if (!(tuvalBoyut.w > 0) || !(fotoYer?.genislik > 0)) return
    mekanDeneSonucRef.current = null
    /* Duvar, elle işaretlenmiş alanın yerine geçiyor: ölçek oradan. */
    setAlanNokta(s.duvarKose)
    setAlanCizgi([])
    setAlanKipi(false)
    setAlanKenarKipi(false)
    setAlanKonum({ u: 0.5, v: 0.5 })
    setAlanOlcek(null)
    setAlanElleEn(String(Math.round(s.duvarEnM * 100)))
    setAlanElleBoy(String(Math.round(s.duvarBoyM * 100)))
    setHedefKose(s.duvarKose)
    /* İkinci adım: ölçek oturduktan sonra yerleştirme (aşağıdaki etki). */
    mekanDeneKoseRef.current = s.tasarimKose
  })

  /*
   * İKİNCİ ADIM — ÖLÇEK OTURDUKTAN SONRA YERLEŞTİRME.
   *
   * alanNokta ve santimler bir önceki etkide yazılıyor; onlardan türeyen
   * ölçek (alanOlcegiPxM) ancak BİR SONRAKİ çizimde hazır oluyor. Tasarımı
   * aynı tıkta koymaya çalışmak ölçeksiz bir yerleşim demekti: köşeler
   * yazılıyor ama tasarım çizilmiyordu.
   */
  useEffect(() => {
    const k = mekanDeneKoseRef.current
    if (!k || alanNokta.length !== 4 || !(alanOlcegiPxM > 0)) return
    mekanDeneKoseRef.current = null
    /*
     * Onayı var olan akışın kendi işlevi yapıyor: ölçüyü alandan türetmek,
     * sihirbazı kapatmak, tasarımı görünür kılmak hep orada. Elle yazmaya
     * kalkınca tasarım çiziliyor ama görünmüyordu — eksik kalan bayrak
     * tasarimiAlanaSigdir içindeydi.
     */
    /*
     * Ölçü sihirbazı kapanıyor: açıkken tasarım bilerek gizleniyor
     * (işaretlerken altındaki yer görünsün diye). Ölçü zaten elimizde.
     */
    setSihirbazAdim(0)
    setRefKipi(false)
    setRef2Kipi(false)
    setAlanKipi(false)
    setAlanDoldur(false)
    setTasarimAcik(true)
    /* Tasarım, pencerede bırakıldığı yere taşınıyor — ÖLÇÜSÜ DEĞİŞMEDEN. */
    const tuval = k.map(oranTuvale)
    if (tuval.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) elleKoseyeYaz(tuval)
    setElleYerlesti(true)
    /*
     * Ekran "yerleşmiş" sayılmalı: yerleşmemiş ekranın çizimi bilerek
     * gizleniyor (bkz. WallPreview gizle propu). Yeri artık belli.
     */
    setYerlesmisIdler((l) => (l.includes(aktifEkranId) ? l : [...l, aktifEkranId]))
    /* Ölçü sihirbazına düşmesin: ölçü zaten elimizde. */
    setSagBolum('mekan')
  })

  const alaniDuzenle = () => {
    setTasarimAcik(false)
    setAlanKipi(true)
    setRefKipi(false)
    setRef2Kipi(false)
  }

  /* Alanı sıfırdan işaretlemek: çizgiler ve köşeler siliniyor. */
  const alaniTemizle = () => {
    setAlanNokta([])
    setAlanCizgi([])
    setAlanKenarKipi(false)
  }

  /*
   * ═══════════════════════════════════════════════════════════════
   * GÖRÜNMEYEN KÖŞE, ALANI BAŞTAN KURUYOR.
   *
   * Kenarlardan bulunan köşe, o ana kadar konulmuş köşelerin SONUNA
   * ekleniyordu. Kullanıcı sol üstten başlayıp iki üç köşe koyduktan
   * sonra düğmeye bastığında, görünmeyen köşe sıranın sonuna düşüyor;
   * işaretler ekranda birbirine giriyor ve hangi noktanın hangi köşe
   * olduğu anlaşılmıyordu. Dört köşe doluysa da hiçbir şey olmuyordu:
   * düğme çalışmamış gibi görünüyordu.
   *
   * Düğmeye basmak artık o alanın köşelerini siliyor: görünmeyen köşe
   * BİRİNCİ köşe oluyor, kalan üçü normal tıklanıyor. Sıra yeniden
   * belli.
   *
   * Yanlışlıkla basan kaybetmesin diye silinen köşeler saklanıyor;
   * "Vazgeç" onları geri koyuyor.
   * ═══════════════════════════════════════════════════════════════
   */
  const kenarCizimeGec = () => {
    kenarOncesiKoseRef.current = alanNokta
    setAlanNokta([])
    setAlanCizgi([])
    setAlanKenarKipi(true)
  }

  /* Vazgeç: köşe seçmeye dön, silinen köşeler geri geliyor. */
  const kenarCizimdenVazgec = () => {
    if (kenarOncesiKoseRef.current) setAlanNokta(kenarOncesiKoseRef.current)
    kenarOncesiKoseRef.current = null
    setAlanCizgi([])
    setAlanKenarKipi(false)
  }

  /*
   * İKİ KENARIN KESİŞİMİ = GÖRÜNMEYEN KÖŞE.
   *
   * Köşe kadrajın dışına düşebiliyor; sınır uygulanmıyor çünkü hesap
   * görüntü düzleminde çalışıyor ve pikselin fotoğrafın içinde olması
   * gerekmiyor.
   */
  const gorunmeyenKoseyiEkle = () => {
    const t = alanCizgi.map(oranTuvale)
    if (t.length < 4) return
    const k = dogruKesisimi(t[0], t[1], t[2], t[3])
    if (!k) return
    /* Alan kenar kipine girerken boşaltıldı: bu köşe birinci köşe. */
    kenarOncesiKoseRef.current = null
    setAlanNokta((l) => (l.length >= 4 ? l : [...l, tuvalOrana(k)]))
    setAlanCizgi([])
    setAlanKenarKipi(false)
  }

  /*
   * KENAR ÇİZGİLERİ DEĞİŞTİ.
   *
   * Dört çizgi tamamlanmışsa köşeler hemen türetiliyor: kullanıcı
   * "Bitti"ye basmadan da alan çerçevesini ve ölçüyü görüyor. Dörtten az
   * çizgi varsa ya da kesişimler geçerli bir dörtgen vermiyorsa köşeler
   * boşaltılıyor — yarım bir alanın ölçüsü yanlış bilgi olurdu.
   */
  /*
   * Çizgiler yalnızca saklanıyor; köşeler ancak "Köşeleri oluştur"
   * denince kuruluyor (bkz. kenarlardanKur). Her tıklamada köşeleri
   * yeniden yazmak, kullanıcı daha çizerken elindeki köşeleri siliyordu.
   */
  const kenarCizgileriDegisti = (tuvalNoktalari) => setAlanCizgi(tuvalNoktalari.map(tuvalOrana))


  /* Dört nokta tamamlandı: işaretleme kapanıyor, tasarım alana giriyor. */
  const alaniBitir = () => {
    /* Geçersiz işaretleme ölçüye girmiyor: kullanıcı köşeleri düzeltiyor. */
    if (!alanGecerli) return
    const k = alanNokta.length === 4 ? koseleriSirala(alanNokta.map(oranTuvale)) : null
    /*
     * KÖŞELER BUNDAN SONRA SIRALI: SÜ, SağÜ, SağA, SolA.
     *
     * Tıklama sırası herhangi bir sıra olabiliyor; hesaplar zaten her
     * seferinde sıralıyordu. Kaydın kendisi sıralı olunca düzenlemede
     * "hangi köşe hangisi" sorusu da ortadan kalkıyor (bkz. köşe çekme).
     */
    if (k) setAlanNokta(k.map(tuvalOrana))
    setAlanKipi(false)
    setAlanKonum({ u: 0.5, v: 0.5 })
    setAlanDoldur(false)
    setAlanOlcek(null)
    const yeni = k ? alanaYerlestir(k) : null
    if (yeni) elleKoseyeYaz(yeni)
    /*
     * ONAYDAN SONRA TASARIM GÖRÜNÜR.
     *
     * Burada ölçü kesin değilse doğrudan ikinci referans İŞARETLEME kipine
     * geçiliyordu. O kip tasarımı gizliyor (bkz. ekranGizle: işaretlerken
     * altındaki yer görünsün diye) — sonuç, alanı onaylayan kullanıcının
     * hiçbir şey görmemesiydi: sığdırma kabin sayısını hesaplıyor ama
     * ekranda tasarım yok.
     *
     * İkinci referans KALKMADI, teklif olarak duruyor: kart ölçünün kesin
     * olmadığını yazıyor ve işaretleme düğmesini gösteriyor. İşaretleme
     * ancak kullanıcı ona bastığında başlıyor.
     */
    setRef2Kipi(false)
    /*
     * ONAY AKIŞI BİTİRİYOR — "KUTUYU YERİNE KOY" ADIMI YOK.
     *
     * Alan onaylanınca 4. adım açılıyordu: ikinci referans, elle en/boy,
     * kutuyu taşı. Ölçek zaten referanstan biliniyor, tasarım da
     * fotoğrafın üstünde duruyor; o adım aynı bilgiyi üçüncü kez,
     * kullanıcıdan isteyerek topluyordu. Onay artık tek şey yapıyor:
     * tasarımı işaretlenen alana sığdırıp akışı kapatıyor.
     */
    setSihirbazAdim(0)
    if (k) tasarimiAlanaSigdir(k)
    /*
     * ONAY TASARIMI GÖSTERİYOR.
     *
     * Bir ara tasarım ancak "Tasarımı ölçüye sığdır" deyince çıkıyordu;
     * ürün kararı değişti: alan onaylandığı anda görünüyor. Ölçü işi o
     * noktada bitmiş oluyor, dolayısıyla "ölçü yaparken tasarım
     * görünmesin" kuralıyla çelişmiyor.
     */
    setTasarimAcik(true)
    /*
     * OTOMATİK SIĞDIRMA YOK.
     *
     * Onayda tasarım alanı dolduracak boyuta çekiliyordu; kullanıcının
     * panelde kurduğu gerçek ölçü sessizce değişiyordu. Ekran kendi
     * ölçüsüyle ve işaretlenen alanın perspektifinde duruyor; alanı
     * doldurması ancak "Alana sığdır" denince oluyor.
     */
  }

  /* Alanı tamamen doldur — montaj payıyla (bkz. sigdirDortgen). */
  /*
   * ───────────────────────────────────────────────────────────────────────
   * ÖLÇÜYE SIĞDIR — TASARIM İŞARETLENEN DÖRT KÖŞEYE BİREBİR OTURUYOR.
   *
   * Önce sigdirDortgen kullanılıyordu: tasarımın EN-BOY ORANINI koruyarak
   * alana sığdırıyor, üstüne de montaj payı bırakıyordu. Sonuç, kullanıcının
   * işaretlediği alanla örtüşmüyordu — oran tutmayınca tasarım alanın
   * içinde küçük kalıyor, bazen de alanın dışına taşan yamuk bir şekil
   * çıkıyordu.
   *
   * İstenen açık: işaretlenen alan NEREYSE tasarım tam oraya otursun. Artık
   * çizilen dörtgen işaretlenen dörtgenin kendisi; alan, tasarım ve 3B
   * görünüm aynı dört noktayı paylaşıyor.
   *
   * Bedeli dürüst: alanın oranı tasarımın oranından farklıysa görüntü o
   * oranda esniyor. Ürünün kendi ölçüsünü değiştirmek (kaç kabin sığdığını
   * hesaplayıp sütun/satır kurmak) denendi ve geri alındı; orada tasarım
   * alandan taşıyordu. Oranı da birlikte düzeltmek ayrı bir adım.
   * ───────────────────────────────────────────────────────────────────────
   */
  /*
   * ───────────────────────────────────────────────────────────────────────
   * ÖLÇÜYE SIĞDIR — EKRANIN KENDİSİ BÜYÜYOR, GÖRÜNTÜ ESNEMİYOR.
   *
   * İki yanlış deneme oldu, ikisi de burada yazılı dursun:
   *   1) Yalnızca çizilen dörtgen alana oturtuluyordu. Tasarım alanı
   *      dolduruyor gibi görünüyor ama sol paneldeki sütun/satır 1x1
   *      kalıyordu — üründe hiçbir şey değişmiyor, sadece resim esniyordu.
   *   2) Kabin sayısı hesaplanıp çizim yine alanı DOLDURACAK şekilde
   *      yapılıyordu; o zaman da tasarım alandan taşıyordu.
   *
   * Doğrusu: alana kaç kabin sığdığı hesaplanıyor, yapılandırma ona göre
   * kuruluyor ve tasarım KENDİ GERÇEK ÖLÇÜSÜYLE alanın ORTASINA konuyor.
   * Kabinler tam sayı olduğu için kenarlarda boşluk kalıyor — kalsın;
   * gerçekte kurulabilecek olan bu.
   *
   * Hesap duvara sığdırmayla aynı işlevi kullanıyor (yerlesimSecenekleri):
   * iki yön de deneniyor, LED sayısı fazla olan seçiliyor, eşitlikte yatay.
   * ───────────────────────────────────────────────────────────────────────
   */
  /*
   * Köşeler dışarıdan da verilebiliyor: alan ONAYLANDIĞI anda çağrılırken
   * setAlanNokta henüz state'e işlemiş olmuyor ve alanTuval eskisini
   * söylüyor. Verilmezse eski davranış (durumdan okuma) sürüyor.
   */
  const tasarimiAlanaSigdir = (disaridanKose = null) => {
    /* Yalnizca gercek bir dortgen kabul ediliyor (bkz. onAlanSigdir). */
    const alanTuval =
      Array.isArray(disaridanKose) && disaridanKose.length === 4 ? disaridanKose : alanTuvalDurum
    const olcekPxM = alanOlcegiPxM || cizimOlcek
    if (!alanTuval || !(olcekPxM > 0)) return
    /*
     * HAM MODEL — previewModel değil.
     *
     * previewModel, ekran dikey duruyorken kabinin enini ve boyunu takas
     * ederek veriyor. Hesap ondan beslenince "yatay" aslında "şu anki
     * duruş" demek oluyor, ama sonuç MUTLAK yön olarak yazılıyor; ekran bir
     * kez dikeye döndüyse sonraki sığdırmalar yönü ters belirliyordu.
     */
    const m = selectedModel || previewModel
    if (!m) return
    const enPx =
      (Math.hypot(alanTuval[1].x - alanTuval[0].x, alanTuval[1].y - alanTuval[0].y) +
        Math.hypot(alanTuval[2].x - alanTuval[3].x, alanTuval[2].y - alanTuval[3].y)) /
      2
    const boyPx =
      (Math.hypot(alanTuval[3].x - alanTuval[0].x, alanTuval[3].y - alanTuval[0].y) +
        Math.hypot(alanTuval[2].x - alanTuval[1].x, alanTuval[2].y - alanTuval[1].y)) /
      2
    if (!(enPx > 1) || !(boyPx > 1)) return
    /*
     * Alanın gerçek ölçüsü: önce perspektiften (alanGercek), o çıkmazsa
     * tek ölçekli hesap. İkincisi yalnızca yüzey karşıdan görünürken
     * devreye giriyor ve orada zaten doğru.
     */
    const alanWm = alanEtkinCm ? alanEtkinCm.enCm / 100 : enPx / olcekPxM
    const alanHm = alanEtkinCm ? alanEtkinCm.boyCm / 100 : boyPx / olcekPxM
    /*
     * ───────────────────────────────────────────────────────────────────
     * TAŞMA YOK: ALANA SIĞAN EN FAZLA KABİN.
     *
     * Bir ara en yakına yuvarlanıyordu ("boşluk kalmasın" diye): 192 cm'lik
     * bir alan 191,9 ölçülünce 5,997 çıkıyor ve aşağı yuvarlamak bir kabini
     * komple yutuyordu. Ama bedeli ağırdı — 345 x 127 cm'lik bir alana
     * 352 x 128 cm, 391 x 184 cm'lik bir alana 384 x 192 cm kuruluyor,
     * yani tasarım işaretlenen çizginin dışına taşıyordu. Ürün kararı:
     * TAŞMA YOK. Bir satır/sütun daha eklemek alanı aşıyorsa eklenmiyor;
     * kalan küçük boşluğu kullanıcı isterse elle kapatıyor.
     *
     * Bu, "Duvara sığdır"ın kuralıyla da aynı (bkz. yerlesimSecenekleri):
     * iki düğme artık aynı şeyi yapıyor, biri alana biri duvara.
     *
     * YÖN: en çok kabin sığan duruş seçiliyor (bugünkü "Duvara sığdır"
     * mantığı); eşitlikte yatay kalıyor. Kullanıcıya yön sorulmuyor.
     * ───────────────────────────────────────────────────────────────────
     */
    /*
     * ───────────────────────────────────────────────────────────────────
     * ORAN KORUNUYOR — SIĞDIRMA TASARIMI EZMİYOR.
     *
     * Eskiden sütun ve satır BİRBİRİNDEN BAĞIMSIZ hesaplanıyordu: alana
     * kaç kabin sığıyorsa o kadar. Sonuç, kullanıcının kurduğu tasarımın
     * oranının bozulmasıydı — 4 × 1'lik ince bir şerit, kare bir alana
     * sığdırılınca 6 × 4'lük bir panoya dönüşüyordu. Üstelik duruş da
     * (yatay/dikey) kendiliğinden çevriliyordu.
     *
     * Artık sığdırma TEK bir ölçek çarpanı: eldeki tasarımın eni ve boyu
     * aynı oranda büyüyor ya da küçülüyor, en yakın tam kabine aşağı
     * yuvarlanarak. Oran korunuyor, taşma olmuyor, duruş kullanıcının
     * seçtiği gibi kalıyor.
     * ───────────────────────────────────────────────────────────────────
     */
    const cwM2 = cwM
    const chM2 = chM
    if (!(cwM2 > 0) || !(chM2 > 0)) return
    /*
     * ───────────────────────────────────────────────────────────────────
     * ÇARPAN TASARIMIN TAMAMINDAN — EKRANLAR BİRBİRİNDEN AYRILMIYOR.
     *
     * Hesap yalnızca SEÇİLİ ekranın sütun/satırına bakıyordu: yan yana iki
     * eşit ekrandan biri 3 × 3 kalırken öteki 5 × 3 oluyor, tasarım
     * basamaklı bir şeye dönüyordu. Üstelik sığdırılan şey tasarımın
     * tamamı değil tek bir ekran olduğu için işaretlenen alan da
     * doğru doldurulmuyordu.
     *
     * Çarpan artık tasarımın BÜTÜNÜNDEN geliyor ve HER ekrana aynı
     * uygulanıyor: eşit ekranlar eşit kalıyor, oranlar korunuyor.
     * Aşağı yuvarlama taşmayı imkânsız kılıyor.
     * ───────────────────────────────────────────────────────────────────
     */
    const suAnWm = tasarimWm > 0 ? tasarimWm : cols * cwM2
    const suAnHm = tasarimHm > 0 ? tasarimHm : rows * chM2
    if (!(suAnWm > 0) || !(suAnHm > 0)) return
    /*
     * ───────────────────────────────────────────────────────────────────
     * SIĞDIRMAK = DOLDURMAK. İKİ EKSEN AYRI, EN YAKIN KABİNE.
     *
     * İki şey tasarımı alanın içinde küçük bırakıyordu:
     *
     *   1) TEK ÇARPAN (iki yönün küçüğü). Tasarımın en-boy oranını
     *      koruyordu, dolayısıyla oranı alandan farklı bir tasarım bir
     *      yönde doluyor, ötekinde boşluk bırakıyordu.
     *   2) AŞAĞI YUVARLAMA. 191,9 cm ölçülen 192 cm'lik bir alanda çarpan
     *      5,997 çıkıyor ve bir kabin komple yutuluyordu.
     *
     * Ürün kararı: sığdırmak DOLDURMAK demek; kabin sayısının ve oranın
     * değişmesi sorun değil. Aynı kural ekran başına sığdırmada da
     * geçerli (bkz. alanaSigdirmaHesabi) — iki düğme aynı şeyi yapıyor,
     * biri tasarımın tamamına biri tek ekrana.
     * ───────────────────────────────────────────────────────────────────
     */
    const carpanEn = alanWm / suAnWm
    const carpanBoy = alanHm / suAnHm
    if (!(carpanEn > 0) || !(carpanBoy > 0)) return
    /* Taşma yok, aşağı yuvarlanıyor (bkz. alanaSigdirmaHesabi). */
    const c = Math.max(1, Math.min(colsMax, Math.floor(cols * carpanEn + 0.03)))
    const r = Math.max(1, Math.min(rowsMax, Math.floor(rows * carpanBoy + 0.03)))
    /* Öteki ekranlar da aynı çarpanla; biri büyüyüp öteki kalmıyor. */
    setSabitEkranlar((liste) =>
      liste.map((x) => {
        const ayar = x.ayar || {}
        const c0 = Math.max(1, ayar.cols || 1)
        const r0 = Math.max(1, ayar.rows || 1)
        const yc = Math.max(1, Math.min(colsMax, Math.floor(c0 * carpanEn + 0.03)))
        const yr = Math.max(1, Math.min(rowsMax, Math.floor(r0 * carpanBoy + 0.03)))
        if (yc === c0 && yr === r0) return x
        return { ...x, ayar: { ...ayar, cols: yc, rows: yr } }
      }),
    )
    /* Gerçekleşen çarpan: yuvarlama sonrası tasarımın yeni ölçüsü. */
    const yeniWm = suAnWm * (c / Math.max(1, cols))
    const yeniHm = suAnHm * (r / Math.max(1, rows))
    if (!(yeniWm > 0) || !(yeniHm > 0)) return
    setCols(c)
    setRows(r)
    /*
     * ───────────────────────────────────────────────────────────────────
     * TASARIM ALANIN ORTASINA, ALANIN KENDİ EĞİMİYLE.
     *
     * Önce bakış açısı SIFIRLANIYORDU ("eğikse düzelsin"): sığdırma,
     * tasarımı alanın ortasına koyuyor ama dümdüz karşıdan gösteriyordu.
     * Eğik çekilmiş bir fotoğrafta sonuç duvara oturmuyor, üstünde duran
     * ayrı bir pano gibi görünüyordu — işaretlenen alanın tek işi ölçü
     * vermek değil, DÜZLEMİ vermek.
     *
     * Artık üçü birden işaretlenen dörtgenden geliyor:
     *   konum  → dörtgenin ağırlık merkezi,
     *   eğim   → dörtgenin kısalmasından (bkz. dortgenDurusu),
     *   ölçü   → yukarıda kabin sayısıyla alana göre kuruldu.
     * Böylece tasarım alanın İÇİNE, onun perspektifinde oturuyor.
     *
     * Kilit değişmiyor: tasarım oturduğu yerde duruyor ama kullanıcı
     * isterse yine sürükleyip ince ayar yapabiliyor.
     * ───────────────────────────────────────────────────────────────────
     */
    if (tuvalBoyut.w > 0 && tuvalBoyut.h > 0) {
      const mx = alanTuval.reduce((a, p) => a + p.x, 0) / 4
      const my = alanTuval.reduce((a, p) => a + p.y, 0) / 4
      const durus = dortgenDurusu(alanTuval)
      setYer3d((y) => ({
        ...(y || { kilit: false }),
        ux: Math.min(1, Math.max(0, mx / tuvalBoyut.w)),
        uy: Math.min(1, Math.max(0, my / tuvalBoyut.h)),
        yaw: durus ? durus.yaw : 0,
        egim: durus ? durus.egim : 0,
        donme: durus ? durus.donme : 0,
      }))
    }
    /*
     * DUVAR ÖLÇÜSÜNE DOKUNULMUYOR.
     *
     * Sığdırma duvarı da büyütüyordu: fotoğrafta bir alan işaretleyip
     * sığdırmak, sol panelde yazan duvar ölçüsünü sessizce değiştiriyordu.
     * Duvar kullanıcının girdiği bir ölçü — fotoğraftaki bir alan onu
     * belirlemez. Sütun/satır üst sınırı zaten donanımdan geliyor
     * (colsMax/rowsMax), duvardan değil; dolayısıyla duvarı büyütmenin
     * sığdırmaya bir katkısı da yok.
     */
    /*
     * Çizim YENİ gerçek ölçüyle, alanın ortasına. Ölçü dışarıdan veriliyor
     * çünkü cols/rows daha state'e yazılmadı ve tasarimWm hâlâ eskisini
     * söylüyor.
     */
    /*
     * ÖLÇÜ DONDURULMUYOR.
     *
     * Sabit bir u/v saklanınca tasarım o boyda kilitleniyor ve sol panelden
     * kabin eklemek ekrana yansımıyordu. null bırakılınca ölçü her çizimde
     * tasarımın O ANKİ gerçek santiminden geliyor; kullanıcı sütun/satır
     * değiştirdikçe ekran da büyüyüp küçülüyor.
     */
    const n = alanaYerlestir(alanTuval, 0.5, 0.5, null, yeniWm, yeniHm)
    if (n) elleKoseyeYaz(n)
    /*
     * SIĞDIRMANIN SONUCU EZİLMİYOR.
     *
     * Sığdırma sütun/satır da değiştiriyor; ölçü değişince devreye giren
     * perspektif düzeltmesi (bkz. sonOlcuRef) tasarımı ESKİ konumuna göre
     * yeniden kuruyor ve buradaki dörtgeni hemen eziyordu. Ölçülen örnek:
     * sığdırma (195, 236)-(639, 609) hesaplıyor, çizilen ise
     * (339, 200)-(915, 507) oluyordu — işaretlenen alanın tamamen dışında.
     *
     * Yeni ölçü burada kaydediliyor: düzeltme "ölçü değişmedi" görüp
     * karışmıyor, dörtgen sığdırmanın bıraktığı gibi kalıyor.
     */
    sonOlcuRef.current = { w: yeniWm, h: yeniHm }
    setAlanOlcek(null)
    setAlanKonum({ u: 0.5, v: 0.5 })
    /* Sığdırma aynı zamanda tasarımın göründüğü an. */
    setTasarimAcik(true)
    /* Kenarlarda boşluk var: alanı doldurmuyor, dolayısıyla sürüklenebilir. */
    setAlanDoldur(false)
    setOzelUyari(
      t('scene.alanSigdiDone') +
        ' ' +
        c +
        ' × ' +
        r +
        ' ' +
        t('scene.cabinets') +
        ' (' +
        Math.round(yeniWm * 100) +
        ' × ' +
        Math.round(yeniHm * 100) +
        ' cm) · ' +
        t('scene.alanOlcusu') +
        ' ' +
        Math.round(alanWm * 100) +
        ' × ' +
        Math.round(alanHm * 100) +
        ' cm',
    )
  }

  /*
   * ALAN İÇİNDE TAŞIMA.
   *
   * Fare hareketi alanın birim karesine çevriliyor ve 0..1'e sıkıştırılıyor:
   * ekran işaretlenen alanın dışına çıkamıyor. Çevirme oranı alanın ortalama
   * piksel ölçüsü — perspektif yüzünden uzak kenarda bir piksel daha çok yol
   * demek ama fark sürükleme hissinde kayboluyor; sınır yine de kesin.
   *
   * Sürüklemek "alanı doldur" halinden çıkarıyor: doldurulmuş bir ekranı
   * taşımanın anlamı yok, alanın tamamı zaten o.
   */
  const alanIcindeSurukle = (e) => {
    if (!alanTuval) return
    if (e.button != null && e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const enPx =
      (Math.hypot(alanTuval[1].x - alanTuval[0].x, alanTuval[1].y - alanTuval[0].y) +
        Math.hypot(alanTuval[2].x - alanTuval[3].x, alanTuval[2].y - alanTuval[3].y)) /
      2
    const boyPx =
      (Math.hypot(alanTuval[3].x - alanTuval[0].x, alanTuval[3].y - alanTuval[0].y) +
        Math.hypot(alanTuval[2].x - alanTuval[1].x, alanTuval[2].y - alanTuval[1].y)) /
      2
    if (!(enPx > 1) || !(boyPx > 1)) return
    const basX = e.clientX
    const basY = e.clientY
    const bas = alanKonum
    /*
     * GRUP BİRLİKTE TAŞINIYOR.
     *
     * Taşıma yalnızca elde duran ekranı kaydırıyordu; gruptaki ötekiler
     * yerinde kalınca birleşim köşesi ayrılıyordu. Üyelerin başlangıç
     * dörtgeni ve bu ekranın başlangıç dörtgeni saklanıyor; her karede
     * aradaki fark ötekilere de uygulanıyor.
     */
    /*
     * BİRLİKTE TAŞIMA YALNIZCA YAPIŞIKKEN.
     *
     * Grup kurulur kurulmaz ötekiler de taşınıyordu: kullanıcı iki ekranı
     * birbirine getiremiyor, ikisi birlikte kaçıyordu. Birleşim tipine
     * basmak fotoğrafta hiçbir ekranı yerinden oynatmıyor (bkz.
     * grupKoseleri → scene 'ozel'); ekranlar elle köşeye getiriliyor.
     *
     * Kenarlar bitişikse ikisi tek parça gibi taşınıyor; değilse yalnızca
     * eldeki ekran kayıyor ve komşusuna yaklaşınca kenarından yapışıyor.
     */
    const grupUyeleri =
      Array.isArray(grup?.uyeler) && grup.uyeler.length > 1
        ? grup.uyeler.filter((id) => id !== aktifEkranId)
        : []
    const baslangicKose = alanaYerlestir(alanTuval, bas.u, bas.v, alanOlcek)
    const komsular = new Map()
    for (const id of grupUyeleri) {
      const k = ekranKoseleri(id)
      if (k) komsular.set(id, k)
    }
    const yapisik =
      !!baslangicKose &&
      [...komsular.values()].some((k) => kenarKaymasi(baslangicKose, k, KENAR_BITISIK_PX))
    const tabanAktif = yapisik ? baslangicKose : null
    const tabanDigerleri = new Map(yapisik ? komsular : [])
    const tasi = (ev) => {
      /*
       * SERBEST TAŞIMA — alanın dışına da çıkabiliyor.
       *
       * Önce 0..1 arasına sıkıştırılıyordu: ekran işaretlenen alanı hiç
       * terk edemiyor, alanı tam dolduruyorsa da hiç kıpırdamıyordu.
       * İstenen serbestlik; alan artık bir hapishane değil, yalnızca
       * ölçünün ve ilk yerleşimin kaynağı. Değer yine alanın kendi
       * koordinatında olduğu için ekran taşınırken o düzlemin
       * perspektifine oturmaya devam ediyor.
       *
       * Çok uzağa kaçıp kaybolmasın diye geniş bir sınır var: alanın iki
       * katı kadar dışarı.
       */
      /*
       * SINIR YOK: tasarim tuvalde istenen her yere goturulebiliyor.
       *
       * Once 0..1 arasina sikistiriliyordu (alanin disina cikamiyordu),
       * sonra alanin iki kati kadar disari izin verilmisti. Ikisi de
       * yetmedi; istenen tam serbestlik. Deger yine alanin kendi
       * koordinatinda oldugu icin tasarim nereye giderse gitsin o duzlemin
       * perspektifine oturmaya devam ediyor.
       */
      let u = bas.u + (ev.clientX - basX) / enPx
      let v = bas.v + (ev.clientY - basY) / boyPx
      if (!Number.isFinite(u) || !Number.isFinite(v)) return
      /*
       * KENARDAN YAPIŞMA.
       *
       * Yapışık olmayan ekran komşusunun kenarına yaklaşınca aradaki pay
       * kapanıyor: birleşim göz kararıyla değil tam oturuyor. Kayma
       * alanın kendi koordinatına çevrildiği için ekran yine o düzlemin
       * perspektifinde duruyor, gerçek ölçüsü değişmiyor.
       */
      if (!yapisik && komsular.size) {
        const deneme = alanaYerlestir(alanTuval, u, v, alanOlcek)
        if (deneme) {
          let enIyi = null
          for (const k of komsular.values()) {
            const y = kenarKaymasi(deneme, k, KENAR_YAPISMA_PX)
            if (y && (!enIyi || y.uzaklik < enIyi.uzaklik)) enIyi = y
          }
          if (enIyi) {
            u += enIyi.dx / enPx
            v += enIyi.dy / boyPx
          }
        }
      }
      setAlanKonum({ u, v })
      /* Ölçü KORUNUYOR: sürükleme yalnızca yeri değiştiriyor. */
      const yeni = alanaYerlestir(alanTuval, u, v, alanOlcek)
      if (yeni) elleKoseyeYaz(yeni)
      /* Gruptaki öteki ekranlar aynı kadar kayıyor: köşe birleşik kalıyor. */
      if (yeni && tabanAktif && tabanDigerleri.size) {
        const dx = yeni[0].x - tabanAktif[0].x
        const dy = yeni[0].y - tabanAktif[0].y
        for (const [id, k] of tabanDigerleri) {
          const tasinan = k.map((q) => ({ x: q.x + dx, y: q.y + dy }))
          yerKoseRef.current[id] = tasinan
          dortgeniYaz(id, tasinan)
        }
      }
    }
    const birak = () => {
      window.removeEventListener('pointermove', tasi)
      window.removeEventListener('pointerup', birak)
      window.removeEventListener('pointercancel', birak)
    }
    window.addEventListener('pointermove', tasi)
    window.addEventListener('pointerup', birak)
    window.addEventListener('pointercancel', birak)
  }

  /*
   * EKRANIN O ANKİ YAPILANDIRMASI — kayda birlikte giriyor.
   *
   * Bugün hepsi aynı çiziliyor (eklenen ekran 1. ekranla aynı model, satır,
   * sütun ve içerikle geliyor; istenen de bu). Ama ekran başına ayrı
   * yapılandırma sonra gelecek ve o zaman geçmişe dönük veri üretilemez —
   * bu yüzden anlık görüntü ŞİMDİDEN saklanıyor. Çizimde henüz
   * kullanılmıyor, yani bugünkü davranış değişmiyor.
   */
  /*
   * ───────────────────────────────────────────────────────────────────────
   * EKRANIN AYARI — YÖN DE BURADA.
   *
   * Sütun/satır saklanıyordu ama KABİNİN YÖNÜ (yatay/dikey) saklanmıyordu.
   * Yön tek bir genel durumdur ve "ölçüye sığdır" onu değiştirebiliyor:
   * dar ve uzun bir alana sığdırınca kabin yan yatıyor. Başka bir ekrana
   * geçilince o yön olduğu yerde kalıyor ve geri dönülen ekranın sütun/satır
   * sayısı YANLIŞ kabin ölçüsüyle çiziliyordu.
   *
   * Ölçüldü: 9 × 160 mm ile kurulan ekran (çizim 432 × 96) geri dönüldüğünde
   * 9 × 320 mm oluyor ve çizim 864 × 48'e dönüyordu — kullanıcının gördüğü
   * "tıklayınca tasarımın boyutları bozuluyor" buydu.
   *
   * Ekran türü (düz/kavisli) ve kavis miktarı da aynı sebeple burada.
   * ───────────────────────────────────────────────────────────────────────
   */
  /*
   * MODEL EKRAN BAŞINA SAKLANMIYOR: bütün ekranlar aynı modeli kullanıyor
   * (ürün kararı). Kayıtta durması, geri yüklenmediği hâlde "her ekranın
   * kendi modeli var" izlenimi bırakıyordu.
   */
  /*
   * DUVAR TEK VE ORTAK.
   *
   * Bir aralık her ekran kendi duvar ölçüsünü taşıdı; ekran değişince
   * kutudaki sayı sessizce değişiyor, aynı tasarımın parçaları farklı
   * duvarlarda duruyordu. Ölçü yeniden tek: bir kez giriliyor
   * (width/height), bütün ekranlar aynı duvarda.
   */
  const ekranAyariAnlik = () => ({
    cols,
    rows,
    orientation,
    screenType,
    curveAmount,
    lSolCols,
    lYon,
    content,
    contentUrl: contentUrl || null,
    duvar: aktifDuvar,
  })

  /*
   * EKRAN KAYDI — sabitlenen ekranin tasidigi her sey.
   * Yalnizca dortgeni degil KENDI ALANINI ve alan icindeki yerini de
   * tasiyor; "Duzenle" ile donuldugunde alani da geri gelsin diye.
   */
  const ekranKaydi = () => {
    /*
     * YERİ OLMAYAN EKRAN DA KAYIT. Fotoğrafsız sahnede ekranın yeri hiç
     * yok; fotoğraflı sahnede de henüz yerleştirilmemiş olabilir. Kayıt
     * üretilmediğinde o ekran listeden sessizce düşüyordu — akordeonda
     * bir satıra tıklamak bütün bir ekranı siliyor demekti.
     */
    /*
     * Çizimden okunamıyorsa yerleştirmede saklanan köşeler kullanılıyor:
     * ekran yer değiştirirken dörtgenini kaybetmiyor.
     */
    /*
     * ───────────────────────────────────────────────────────────────────
     * KAYNAKLAR SIRAYLA DENENİYOR.
     *
     * Kaynak seçimi yalnızca "dört köşe var mı" diye bakıyordu: çizimdeki
     * köşeler DÖRT AMA GEÇERSİZ olduğunda (tuval daha ölçülmemiş, dörtgen
     * bozulmuş) yedek kaynağa hiç geçilmiyor, kayıt oran: null ile
     * yazılıyordu. Fotoğrafta yalnızca dörtgeni olan ekran çizildiği için
     * o ekran ortadan kaybolurdu.
     *
     * Artık her kaynak kendi başına sınanıyor: çizimdeki köşeler, olmazsa
     * yerleştirmede saklananlar, o da olmazsa en son görülen dörtgen
     * (bkz. sonOranRef). Üçü de boşsa ekranın gerçekten yeri yoktur.
     * ───────────────────────────────────────────────────────────────────
     */
    const oran =
      koseOrani(koseMutlak) ||
      koseOrani(yerKoseRef.current[aktifEkranId]) ||
      sonOranRef.current[aktifEkranId] ||
      null
    if (scene !== 'ozel' || !oran) {
      return {
        id: aktifEkranId ?? yeniEkranKimligi(),
        sira: aktifSira,
        oran: null,
        ayar: ekranAyariAnlik(),
      }
    }
    return {
      id: aktifEkranId ?? yeniEkranKimligi(),
      sira: aktifSira,
      oran,
      alan: alanNokta.length === 4 ? alanNokta.map((q) => ({ ...q })) : null,
      konum: { ...alanKonum },
      doldur: alanDoldur,
      olcek: alanOlcek ? { ...alanOlcek } : null,
      /*
       * Elle yazilan olcu de ekranin kendi bilgisi: iki ekranin alani ayni
       * olcude olmak zorunda degil. Tasinmazsa duzenlemeye donuldugunde
       * kutuda baska ekranin yazdigi sayi duruyordu.
       */
      elleEn: alanElleEn,
      elleBoy: alanElleBoy,
      /* Kenar çizgileri de ekranın kendi bilgisi: düzenlemede geri geliyor. */
      cizgi: alanCizgi.length === 8 ? alanCizgi.map((q) => ({ ...q })) : null,
      ayar: ekranAyariAnlik(),
    }
  }

  /*
   * YENİ EKRAN İÇİN AYNI SÜREÇ BAŞTAN.
   *
   * Yeni ekran duranın bir boy sağına kopyalanıyordu; 2. ekranın nereye
   * gireceği de 1. ekranınki gibi İŞARETLENEREK belirlenmeli. Alan
   * işaretleme hemen açılıyor, tasarım işaretleme bitene kadar gizli.
   */
  const yeniEkranaBasla = () => {
    setAktifEkranId(yeniEkranKimligi())
    setAktifSira(sonrakiSira())
    /* Yeni ekran her zaman yatay kabin yönüyle başlıyor. */
    setOrientation('landscape')
    /*
     * YENİ EKRAN BOŞ BAŞLIYOR.
     *
     * İçerik bir önceki ekrandan devralınıyordu; oysa yeni ekran ayrı bir
     * ürün ve içeriği ayrıca seçiliyor. Varsayılan LED (boş ekran).
     */
    setContent('led')
    /* Havuzdaki adres bırakılmıyor: başka ekranlar onu kullanıyor olabilir. */
    setContentUrl(null)
    setAlanNokta([])
    setAlanCizgi([])
    setAlanElleEn('')
    setAlanElleBoy('')
    setAlanKonum({ u: 0.5, v: 0.5 })
    setAlanDoldur(false)
    setAlanOlcek(null)
    setElleKose(null)
    setRefKipi(false)
    setLKoseKipi(false)
    /*
     * YENİ EKRANDA DA AYNI SEÇİM, REFERANS YOK.
     *
     * Ölçek fotoğrafa ait; bir kez kurulduktan sonra bütün ekranlar onu
     * kullanıyor. Yeni ekran doğrudan alan işaretlemeye giriyordu; artık
     * o da "Alanı işaretle / Serbest yerleştir" seçimiyle başlıyor.
     */
    setAlanKipi(false)
    /* Ölçü sihirbazı fotoğrafa ait; fotoğrafsız sahnede açılacak adım yok. */
    if (scene === 'ozel' && !hizliKip) setSihirbazAdim(3)
  }

  const ekranEkleEski = () => {
    if (!Array.isArray(koseMutlak) || koseMutlak.length !== 4) return
    const oran = koseMutlak.map(tuvalOrana)
    if (oran.some((p) => !Number.isFinite(p?.x) || !Number.isFinite(p?.y))) return
    const kimlik = aktifEkranId ?? yeniEkranKimligi()
    setSabitEkranlar((l) => [...l, { id: kimlik, oran, ayar: ekranAyariAnlik() }])
    setAktifEkranId(yeniEkranKimligi())
    /* Yeni ekran: aynı dörtgen, bir boy sağa. */
    const en = Math.max(
      Math.hypot(koseMutlak[1].x - koseMutlak[0].x, koseMutlak[1].y - koseMutlak[0].y),
      Math.hypot(koseMutlak[2].x - koseMutlak[3].x, koseMutlak[2].y - koseMutlak[3].y),
    )
    const pay = en * 1.1
    setElleKose(koseMutlak.map((k) => ({ x: k.x + pay, y: k.y })))
  }
  void ekranEkleEski

  /*
   * ───────────────────────────────────────────────────────────────────────
   * DUVARI EKRANLAR ARASINDA PAYLAŞTIR.
   *
   * Yeni ekran eldeki ekranın kabin sayısıyla başlıyordu: iki ekran yan yana
   * gelince tasarım duvarı aşıyor ve kullanıcı "Tasarım duvardan büyük"
   * uyarısıyla baş başa kalıyordu. Oysa duvarın ölçüsü zaten girilmiş;
   * ekranlar o duvarı PAYLAŞIYOR.
   *
   * Duvarın eni ekran sayısına bölünüyor, her ekrana düşen paya sığan en
   * çok kabin alınıyor (yükseklikte duvarın tamamı). Kabin bölünemediği
   * için payın birkaç santimi boş kalabiliyor — tam oturmak ancak tam
   * sayıda kabinle mümkün.
   *
   * Yön de burada seçiliyor, "Duvara sığdır" ile aynı kuralla: iki yön de
   * hesaplanıp LED sayısı fazla olan kazanıyor, eşitlikte yatay kalıyor.
   * Yön bütün duvarın ortak ayarı olduğu için (bkz. yön eşitleme etkisi)
   * bir kez yazılması yetiyor.
   *
   * Duvar girilmemişse (0) dokunulmuyor: bölünecek bir ölçü yok.
   * ───────────────────────────────────────────────────────────────────────
   */
  const duvariPaylastir = (adet, boyAdet = 1) => {
    const m = selectedModel || previewModel
    const duvarW = Number(width) || 0
    const duvarH = Number(height) || 0
    if (!m || !(adet > 0) || !(duvarW > 0) || !(duvarH > 0)) return
    const secenek = yerlesimSecenekleri(m, duvarW / adet, duvarH / Math.max(1, boyAdet))
    if (!secenek) return
    const { yatay, dikey } = secenek
    const dikeySec = !yatay && !!dikey /* LED varsayılanı yatay; dikey yalnızca kartta seçilince */
    const kazanan = dikeySec ? dikey : yatay
    setOrientation(dikeySec ? 'portrait' : 'landscape')
    setCols(kazanan.cols)
    setRows(kazanan.rows)
    /* Duran ekranlar da aynı paya iniyor: biri büyük biri küçük kalmıyor. */
    setSabitEkranlar((l) =>
      l.map((e) => {
        const ayar = e.ayar || {}
        if (ayar.cols === kazanan.cols && ayar.rows === kazanan.rows) return e
        return { ...e, ayar: { ...ayar, cols: kazanan.cols, rows: kazanan.rows } }
      }),
    )
  }

  /*
   * HER EKRAN KENDİ DUVARINA. Yön bütün tasarımın ortak ayarı: hangisi
   * seçilirse bütün ekranlarda o. Önce hepsinin duvarına sığan yön, sonra
   * toplam LED'i çok olan (bkz. enIyiYerlesim).
   */
  const herEkraniDuvarinaSigdir = (tekDuvar = null) => {
    const m = selectedModel || previewModel
    if (!m) return
    const liste = (tekDuvar ? [{ id: aktifEkranId, d: tekDuvar }] : ekranParcalari.map((p) => ({ id: p.id, d: ekranDuvari(p) })))
      .filter((x) => x.d)
      .map((x) => ({ ...x, s: yerlesimSecenekleri(m, x.d.en, x.d.boy) }))
      .filter((x) => x.s)
    if (!liste.length) return
    const topla = (y) => ({
      sigar: liste.every((x) => x.s[y].sigar),
      piksel: liste.reduce((t, x) => t + x.s[y].piksel, 0),
    })
    /* Tek ekran eklenirken yön değişmiyor: duran ekranların boyu değişirdi. */
    const yon = tekDuvar
      ? orientation === 'portrait' ? 'dikey' : 'yatay'
      : topla('yatay').sigar || !topla('dikey').sigar ? 'yatay' : 'dikey' /* varsayılan yatay */
    setOrientation(yon === 'dikey' ? 'portrait' : 'landscape')
    const yeni = new Map(liste.map((x) => [x.id, { ...x.s[yon] }]))
    /*
     * BİRLEŞİK EKRANLARIN SATIRI ORTAK (bkz. satır eşitleme etkisi): en
     * alçak duvara sığan satır hepsine. Yoksa eşitleme yüksek duvardakinin
     * satırını ötekilere yayıyor, alçak duvardaki ekran taşıyordu.
     */
    const uyeler = Array.isArray(grup?.uyeler) ? grup.uyeler.filter((id) => yeni.has(id)) : []
    if (uyeler.length > 1) {
      const ortak = Math.min(...uyeler.map((id) => yeni.get(id).rows))
      for (const id of uyeler) yeni.get(id).rows = ortak
    }
    const a = yeni.get(aktifEkranId)
    if (a) {
      setCols(a.cols)
      setRows(a.rows)
    }
    setSabitEkranlar((l) =>
      l.map((e) => {
        const k = yeni.get(e.id)
        if (!k) return e
        return { ...e, ayar: { ...(e.ayar || {}), cols: k.cols, rows: k.rows } }
      }),
    )
  }

  const ekranEkle = () => {
    const kayit = ekranKaydi()
    if (!kayit) return
    /* Yeni ekran elde durananın duvarıyla başlıyor; o da kendi duvarını koruyor. */
    const duvarFoto = scene === 'ozel' && ozelSahne
    const ilkDuvar = aktifDuvar?.en > 0 ? aktifDuvar : { en: Number(width) || 0, boy: Number(height) || 0 }
    if (!duvarFoto && grup?.tip !== 'kutu' && ilkDuvar.en > 0 && ilkDuvar.boy > 0) {
      kayit.ayar = { ...(kayit.ayar || {}), duvar: { ...ilkDuvar } }
      setAktifDuvar({ ...ilkDuvar })
    }
    setSabitEkranlar((l) => [...l, kayit])
    yeniEkranaBasla()
    /*
     * YENİ EKRAN BİRLEŞİK GÖRSELLE GELİYOR.
     *
     * Paylaşım ayarı bir kez "Her ekran ayrı" yapılınca grupta öyle
     * kalıyordu (bkz. tekGorsel: eski?.tekGorsel ?? true). Sonradan
     * eklenen ekran da o ayarı devralıp kendi başına siyah duruyordu;
     * oysa yeni bir ekran eklemenin olağan sebebi görseli büyütmek.
     * Ekleme anında paylaşım birleşiğe dönüyor — kullanıcı isterse
     * yine "Her ekran ayrı"ya alabiliyor.
     */
    setGrup((g) => (g ? { ...g, tekGorsel: true } : g))
    /*
     * FOTOĞRAFLI SAHNEDE PAYLAŞTIRMA YOK.
     *
     * Orada ekranın ölçüsü duvardan değil, fotoğrafta İŞARETLENEN alandan
     * geliyor (bkz. alanaSigdirmaHesabi). Duvar payını uygulamak kullanıcının
     * az önce işaretlediği ölçüyü sessizce bozardı.
     *
     * Sayı: duran ekranlar + az önce sabitlenen + yeni açılan.
     */
    /*
     * YENİ EKRAN BİR ÖNCEKİNİN AYNISI, ÖTEKİLERE DOKUNULMUYOR.
     *
     * Eskiden yeni ekran duvara yeniden sığdırılıyor (ya da duvar bütün
     * ekranlara paylaştırılıyordu); satırı farklı çıkınca grup eşitlemesi
     * ilk ekranın kullanıcının ayarladığı ölçüsünü de değiştiriyordu.
     * Artık sütun, satır, tür ve duvar elde duran ekrandan aynen geliyor;
     * kimse yeniden hesaplanmıyor. Sığdırmak isteyen "Duvara sığdır"a basar.
     */
    if (!YENI_EKRAN_KOPYA) {
      if (!duvarFoto && grup?.tip !== 'kutu' && ilkDuvar.en > 0 && ilkDuvar.boy > 0) herEkraniDuvarinaSigdir(ilkDuvar)
      else if (!duvarFoto) duvariPaylastir(sabitEkranlar.length + 2)
    }
  }

  /*
   * SABİT EKRANI DÜZENLEMEYE AL.
   *
   * Duran ekran KENDİ kimliğiyle listeye dönüyor, seçilen listeden çıkıp ele
   * geliyor. Hiçbir ekran kaybolmuyor, her an tam olarak biri düzenleniyor ve
   * kimlikler yer değiştirmiyor (bkz. aktifEkranId).
   */
  const ekraniDuzenle = (id) => {
    const secilen = sabitEkranlar.find((e) => e.id === id)
    if (!secilen) return
    /*
     * Ele alinan ekranin yerini birakan ekran TAM kaydiyla sabitleniyor.
     * Daha once yalnizca dortgeni ve ayari saklaniyordu; kendi ALANI ve alan
     * icindeki yeri dusuyordu, yani bir kere yer degistirdikten sonra o
     * ekrani duzenlemeye donmek artik olcuyu geri getirmiyordu.
     * ekranKaydi() aktif kimligi ve sirayi kullandigi icin birakan ekran
     * kendi kimligiyle kaliyor.
     */
    const birakan = ekranKaydi()
    setSabitEkranlar((l) => {
      const kalan = l.filter((e) => e.id !== id)
      /* Duran ekranın dörtgeni yoksa (ölçü kurulmamış) sabitlenecek bir şey de yok. */
      return birakan ? [...kalan, birakan] : kalan
    })
    /*
     * ───────────────────────────────────────────────────────────────────
     * EKRANIN KENDİ DİZİLİMİ DE GERİ GELİYOR.
     *
     * Dörtgen geri yükleniyordu ama sütun/satır yüklenmiyordu. Çizim her
     * değişiklikte tasarımın O ANKİ gerçek ölçüsünden yeniden kuruluyor
     * (bkz. aşağıdaki useEffect), dolayısıyla 2. ekrana geçildiğinde o
     * ekran 1. ekranın diziliminden türeyen ölçüyle çiziliyordu: kullanıcı
     * tıkladığı ekranın boyunun değiştiğini görüyordu.
     *
     * Modelin kendisi değiştirilmiyor: previewModel seçili modelden
     * türüyor ve ekranlar arasında model değiştirmek ayrı bir iş.
     * ───────────────────────────────────────────────────────────────────
     */
    const ayar = secilen.ayar
    if (ayar) {
      /*
       * YÖN GERİ YÜKLENMİYOR — ARTIK DUVARIN AYARI.
       *
       * Kayıttaki yön buradan uygulanınca bir ekrana tıklamak BÜTÜN
       * duvarın kabin yönünü değiştiriyordu: aynı tasarım 1. ekranda
       * 1,92 + 2,88 m, 2. ekranda 0,96 + 1,44 m görünüyordu. Ekranlar tek
       * bir duvarda birleşik; yön hepsinde ortak (bkz. aşağıdaki etki),
       * bu yüzden geri yüklenecek ayrı bir yön de yok.
       */
      if (ayar.screenType) setScreenType(ayar.screenType)
      setLSolCols(ayar.lSolCols ?? null)
      setLYon(ayar.lYon || 'ice')
      if (ayar.curveAmount != null) setCurveAmount(ayar.curveAmount)
      if (ayar.cols > 0) setCols(ayar.cols)
      if (ayar.rows > 0) setRows(ayar.rows)
      if (ayar.content) setContent(ayar.content)
      setContentUrl(ayar.contentUrl || null)
      setAktifDuvar(ayar.duvar || null)
    }
    /* Seçilen ekranın kendi alanı ve alan içindeki yeri de geri geliyor. */
    setAlanKipi(false)
    setAlanNokta(Array.isArray(secilen.alan) && secilen.alan.length === 4 ? secilen.alan : [])
    setAlanCizgi(Array.isArray(secilen.cizgi) && secilen.cizgi.length === 8 ? secilen.cizgi : [])
    setAlanKonum(secilen.konum || { u: 0.5, v: 0.5 })
    setAlanDoldur(!!secilen.doldur)
    setAlanOlcek(secilen.olcek || null)
    setAlanElleEn(secilen.elleEn || '')
    setAlanElleBoy(secilen.elleBoy || '')
    /*
     * Yersiz kayıtta geri yüklenecek köşe yok; eldekiler de TEMİZLENİYOR.
     * Önceki ekranın köşeleri kalırsa yeri belli olmayan ekran yerleşmiş
     * gibi görünüyor ve bölünmüş içerikte kendine dilim alıyordu.
     */
    /*
     * Dörtgen önce kayıttan, o yoksa yerleştirmede saklanan köşelerden.
     * Böylece arada bir kayıt güncellemesi kaçsa bile ekran yerini
     * kaybetmiyor.
     */
    if (Array.isArray(secilen.oran) && secilen.oran.length === 4) {
      elleKoseyeYaz(secilen.oran.map(oranTuvale))
    } else if (Array.isArray(yerKoseRef.current[id]) && yerKoseRef.current[id].length === 4) {
      elleKoseyeYaz(yerKoseRef.current[id])
    }
    else setElleKose(null)
    setAktifEkranId(secilen.id)
    setAktifSira(secilen.sira || 1)
    /*
     * ÖLÇÜ KARTI SON ADIMDAN AÇILIYOR.
     *
     * Akış baştan açılıyordu: düzenlemek istenen tek şey kutunun yeri ya da
     * santimi olsa bile referans yeniden işaretleniyor, dört köşe yeniden
     * konuyor, her şey başa sarıyordu. Oysa bu ekranın ölçüsü zaten kurulu.
     * Kart, yapılacak işin bulunduğu adımda açılıyor: taşıma, "ölçüye
     * sığdır" ve santim kutuları 4. adımda. Baştan kurmak isteyen "Geri"
     * ile adım adım geriye gidebiliyor.
     *
     * Ölçüsü hiç kurulmamış bir ekran (alanı yok) için başa dönmek doğru:
     * orada 4. adımda gösterilecek bir şey yok.
     */
    /*
     * ───────────────────────────────────────────────────────────────────
     * REFERANS BİR KEZ SORULUYOR.
     *
     * Ölçüsü kurulmamış bir ekrana geçerken akış 1. adımdan açılıyordu,
     * yani fotoğrafın ölçeği ÇOKTAN kurulmuşken referans yeniden
     * isteniyordu. Referans fotoğrafa aittir, ekrana değil: bir kere
     * verilir, bütün ekranlar onu kullanır.
     *
     * Sıralama: alanı varsa yerleştirmeye (4), yoksa ama ölçek kuruluysa
     * doğrudan alan işaretlemeye, ölçek de yoksa en baştan.
     * Referansı yine de değiştirmek isteyen "Geri" ile oraya gidiyor.
     * ───────────────────────────────────────────────────────────────────
     */
    /*
     * ÖLÇÜ AKIŞI FOTOĞRAFA AİT.
     *
     * Fotoğrafsız sahnede ölçülecek bir şey yok; akışı açmak tasarımı
     * gizliyor ve mekân panelini kapatıyordu (bkz. olcuAcik). Ekran
     * kartına tıklamak bütün ekranları yok ediyor gibi görünmesinin
     * sebebi buydu.
     */
    if (scene !== 'ozel' || hizliKip) {
      setDuzenlemede(false)
      setRefKipi(false)
      setAlanKipi(false)
      setSihirbazAdim(0)
      return
    }
    setDuzenlemede(true)
    /*
     * TIKLAMAK YALNIZCA SEÇİYOR.
     *
     * Burada eskiden "kayıtta alan yoksa dört köşeyi yeniden işaretlet"
     * vardı. Yeni yolda ekranın yeri dört köşesinde duruyor, ayrı bir
     * alan kaydı yok; o yüzden her tıklama ölçümü baştan istiyor ve
     * tasarım gizlendiği için ekran kayboluyordu.
     *
     * Ölçek yoksa (referans hiç alınmamış) tek yapılacak iş o: referans
     * adımı açılıyor. Varsa hiçbir şey sorulmuyor.
     */
    setRefKipi(false)
    setAlanKipi(false)
    setSihirbazAdim(!REFERANS_ADIMI || refPxCm || refDuzlem ? 0 : 1)
  }

  /*
   * KALDIRMAK ONAY İSTİYOR.
   *
   * Ekranın alanı, ölçüsü, dizilimi ve içeriği onunla birlikte gidiyor ve
   * geri alma yok; yanlışlıkla basılan bir düğme bütün bir ekranın kurulum
   * emeğini siliyordu.
   */

  /*
   * BİRLEŞİMİ KUR — değerler DIŞARIDAN veriliyor.
   *
   * Şekle, kutucuğa, açıya ya da köşe yönüne basıldığı anda çağrılıyor.
   * Durum güncellemeleri eşzamansız olduğu için o anki değerleri
   * beklemek yerine çağıran ne verdiyse onunla kuruluyor.
   */
  const birlesimiKur = (tip, secim, aci, yon) => {
    const hepsi = [...sabitEkranlar, { id: aktifEkranId, sira: aktifSira }].sort(
      (a, b) => (a.sira || 0) - (b.sira || 0),
    )
    const sirali = hepsi.filter((e) => secim.includes(e.id)).map((e) => e.id)
    /* İki ekrandan azı birleşim değildir. */
    if (sirali.length < 2) {
      setGrup(null)
      return
    }
    /*
     * SAYI ŞEKLE UYMUYORSA AÇILI.
     *
     * L seçiliyken üçüncü ekran gruba eklenince şekil L kalamaz; eskiden
     * üye listesi büyüyor ama tip L kalıyordu ve fazladan ekran düz bir
     * kuyruk gibi takılıyordu. Grup o anda Açılı'ya geçiyor: açılı her
     * sayıda kurulabiliyor ve kullanıcı eklemleri tek tek ayarlayabiliyor.
     */
    const sonTip = tipUygunMu(tip, sirali.length) ? tip : 'acili'
    if (sonTip !== tip) setGrupTipi(sonTip)
    /*
     * KÜPÜN ÜST YÜZÜ EKRAN DEĞİL.
     *
     * Küp bir ara dört yan ekranın üstüne BEŞİNCİ bir ekran koyuyordu:
     * kullanıcı hiç istemediği bir ekranı kabin sayısında, fiyatta ve
     * PDF'te buluyordu, üstelik paylaşılan görselin yarısı o kapağa
     * gidiyordu. Küp artık DÖRT ekranla kuruluyor, görsel dörde bölünüp
     * yan yüzlere yayılıyor (bkz. Kup2D → kupAcilimi) ve kutunun üstü
     * ekran değil kapak.
     *
     * Eski tasarımlarda kalan beşinci ekran burada temizleniyor.
     */
    const kupUstIdleri = hepsi.filter((e) => e.kupUstu).map((e) => e.id)
    if (kupUstIdleri.length) {
      setSabitEkranlar((l) => l.filter((e) => !kupUstIdleri.includes(e.id)))
      setGrupSecim((s) => s.filter((id) => !kupUstIdleri.includes(id)))
      for (let k = sirali.length - 1; k >= 0; k--) {
        if (kupUstIdleri.includes(sirali[k])) sirali.splice(k, 1)
      }
      if (sirali.length < 2) {
        setGrup(null)
        return
      }
    }
    setGrup((eski) => ({
      tip: sonTip,
      aci,
      uyeler: sirali,
      /* Görsel paylaşımı kullanıcının kararı; şekil değişince sıfırlanmıyor. */
      tekGorsel: eski?.tekGorsel ?? true,
      /* Köşe duvarlar ekran eklenip çıkınca da korunuyor; şekil düğmeleri kapatıyor. */
      koseDuvar: sonTip === 'acili' ? eski?.koseDuvar || undefined : undefined,
      /* Dizilim (üst üste / ızgara) yeniden kurulumda da korunuyor. */
      dizilim: eski?.dizilim,
      izgara: eski?.izgara,
      lYon: yon,
      /*
       * EKLEMLER — her komşu çift için bir kayıt.
       *
       * Var olanlar korunuyor; yeni eklem tipin varsayılanıyla doğuyor.
       * Ekran eklenip çıkınca ötekilerin açısı bozulmuyor.
       *
       * TİP DEĞİŞİNCE AÇILAR O TİPİN VARSAYILANINA DÖNÜYOR: açılıda 135°
       * ayarlanan eklemler L'ye geçince de 135° kalsaydı L, L olmazdı.
       * Köşe biçimi (köşeli/yuvarlak) tip değişse de korunuyor — eskiden
       * her yeniden kurulumda sessizce "köşeli"ye düşüyordu.
       */
      eklemler: Array.from({ length: Math.max(0, sirali.length - 1) }, (_, j) => ({
        /*
         * YENİ EKLEM 90° DOĞUYOR.
         *
         * Serbest açılı grupta yeni eklem grubun açısıyla doğuyordu: 1-2
         * eklemine 150° verilmiş bir tasarıma üçüncü ekran eklenince 2-3
         * eklemi de 150° geliyor, yeni ekran öncekinin arkasına katlanıp
         * neredeyse hiç görünmüyordu — ekranın eklenip eklenmediği belli
         * olmuyordu. Yeni eklem artık grubun açısından BAĞIMSIZ ve köşe
         * dönüyor (90°); var olan eklemler hiç değişmiyor, kullanıcı
         * isterse yenisini de kendi açısına büküyor.
         */
        aci:
          (eski?.tip === sonTip ? eski?.eklemler?.[j]?.aci : undefined) ??
          (sonTip === 'acili' && eski?.tip === sonTip
            ? 90
            : eklemVarsayilanAcisi(sonTip, j, sirali.length, aci ?? 135)),
        /*
         * ═══════════════════════════════════════════════════════════
         * EKLEM YUVARLAK DOĞUYOR.
         *
         * Köşeli doğuyordu ("köşesi yuvarlatılmış bir L artık L gibi
         * okunmuyor" diye). Gerçek kurulumda öyle değil: iki ekran
         * birleştiğinde LED köşede BÜKÜLÜYOR, araya kabin kalınlığı ya
         * da koyu bir dikiş girmiyor. Köşeli varsayılan olduğu sürece
         * kullanıcı her birleşimde ayrıca Yuvarlak’a basmak zorundaydı
         * ve basmayınca köşede gri bir bant görüyordu.
         *
         * Köşeli seçeneği duruyor: köşeye düz kabin konan kurulumlar da
         * var. Yalnızca varsayılan değişti. Aynı tip içinde kullanıcının
         * seçimi yine korunuyor.
         * ═══════════════════════════════════════════════════════════
         */
        kose:
          GRUP_TAM_SAYI[sonTip] && eski?.tip !== sonTip
            ? 'yuvarlak'
            : eski?.eklemler?.[j]?.kose || 'yuvarlak',
      })),
    }))
  }

  /*
   * GRUPTAKİ EKRANLAR AYNI YÜKSEKLİKTE.
   *
   * "Tek görsel" tek bir görseli bütün gruba yayıyor; satır sayıları
   * farklı olunca görsel kısa ekranda kırpılıyor, uzununda boşluk
   * kalıyordu. Grup üyelerinin SATIR sayısı eşit tutuluyor:
   *
   *   • eldeki ekranın satırı değişince ötekiler onu izliyor (artırmada
   *     da azaltmada da),
   *   • satırları farklı ekranlar gruplanınca hepsi EN ÇOK satırlıya
   *     çıkıyor (kimsenin tasarımı küçülmesin),
   *   • sütunlar serbest (Düz, L, U, Açılı); küpte kutu ancak bütün
   *     yüzler aynı olunca kapandığı için orada sütun da eşitleniyor.
   *
   * "Her ekran ayrı" seçiliyse ya da ekran grupta değilse eşitleme yok.
   */
  /*
   * İmzanın yanında ELDEKİ EKRANIN kimliği de saklanıyor: satır farkının
   * nereden geldiğini (kullanıcı mı yazdı, ekran mı değişti) ancak bu
   * ayırt ediyor. Bkz. aşağıdaki "ekran seçmek ölçü değiştirmiyor".
   */
  const satirEsitRef = useRef({ imza: '', aktif: null })
  useEffect(() => {
    const hepsiUye = Array.isArray(grup?.uyeler) ? grup.uyeler : null
    /*
     * KÜPTE YALNIZCA DÖRT YAN YÜZ.
     *
     * Küp dört ekranla kuruluyor; eski tasarımlardan beşinci bir üye
     * kalmışsa eşitlemeye girmiyor (o üye kutunun kapağıydı).
     */
    const uyeler = hepsiUye && grup.tip === 'kutu' ? hepsiUye.slice(0, 4) : hepsiUye
    if (!uyeler || uyeler.length < 2 || grup.tekGorsel === false) {
      satirEsitRef.current = { imza: '', aktif: null }
      return
    }
    /* Paylaşım da imzada: 'Tek görsel'e dönmek yeni bir gruplama sayılıyor. */
    const imza = (grup.tip || '') + '|' + uyeler.join(',') + '|' + (grup.tekGorsel === false ? 'a' : 't')
    const kutuKip = grup.tip === 'kutu'
    const oku = (id) => {
      if (id === aktifEkranId) return { r: Math.max(1, rows), c: Math.max(1, cols) }
      const ayar = sabitEkranlar.find((e) => e.id === id)?.ayar || {}
      return { r: Math.max(1, ayar.rows || 1), c: Math.max(1, ayar.cols || 1) }
    }
    const degerler = uyeler.map(oku)
    const aktifUye = uyeler.includes(aktifEkranId)
    /* Grup yeni kurulduysa en çok satır; sonrasında eldeki ekranın satırı. */
    const yeniGrup = satirEsitRef.current.imza !== imza
    /*
     * ───────────────────────────────────────────────────────────────────
     * EKRAN SEÇMEK ÖLÇÜ DEĞİŞTİRMİYOR.
     *
     * Bu etki "eldeki ekranın satırı değişti" diye çalışıp öteki ekranları
     * ona eşitliyor. Ama satır, kullanıcı yazdığında olduğu gibi BAŞKA BİR
     * EKRANA GEÇİLDİĞİNDE de değişiyor: giden ekranın satırı 6, gelenin 12
     * ise etki bunu "kullanıcı 12 yazdı" sanıp bütün ekranları 12'ye
     * çıkarıyordu. Yani çizimdeki bir ekrana tıklamak — yalnızca onu
     * seçmek için — bütün tasarımın ölçüsünü büyütüyordu.
     *
     * Eldeki ekranın kimliği de saklanıyor: kimlik değiştiyse ortada bir
     * ölçü değişikliği yok, yalnızca seçim var. Eşitleme o turda
     * çalışmıyor, imza ve kimlik not edilip çıkılıyor; kullanıcı sütun ya
     * da satır yazdığında (kimlik aynı) eşitleme eskisi gibi işliyor.
     *
     * Grup YENİ kurulduysa eşitleme yine çalışıyor: orada hedef eldeki
     * ekranın satırı değil, en çok satır (kimsenin tasarımı küçülmesin).
     * ───────────────────────────────────────────────────────────────────
     */
    if (!yeniGrup && satirEsitRef.current.aktif !== aktifEkranId) {
      satirEsitRef.current = { imza, aktif: aktifEkranId }
      /*
       * YÖN TERSİNE ÇEVRİLİYOR: tasarım ele alınan ekrana değil, ele
       * alınan ekran TASARIMA uyuyor.
       *
       * Kayıttaki satır eskimiş olabilir — ekran sabitlendikten sonra
       * grup başka bir satıra çekilmiş olabilir. O eski sayıyı ötekilere
       * dağıtmak tasarımı büyütürdü. Çizimde hiçbir şey oynamıyor,
       * yalnızca kartta yazan satır tasarımın gerçeğine geliyor.
       */
      const digerSatirlar = uyeler.filter((id) => id !== aktifEkranId).map((id) => oku(id).r)
      if (digerSatirlar.length) {
        const grupSatiri = Math.max(...digerSatirlar)
        if (grupSatiri > 0 && rows !== grupSatiri) setRows(grupSatiri)
      }
      return
    }
    const hedefSatir =
      yeniGrup || !aktifUye ? Math.max(...degerler.map((x) => x.r)) : Math.max(1, rows)
    const hedefSutun = !kutuKip
      ? null
      : yeniGrup || !aktifUye
        ? Math.max(...degerler.map((x) => x.c))
        : Math.max(1, cols)
    satirEsitRef.current = { imza, aktif: aktifEkranId }
    setSabitEkranlar((l) => {
      let degisti = false
      const yeni = l.map((e) => {
        if (!uyeler.includes(e.id)) return e
        const ayar = e.ayar || {}
        const s2 = Math.max(1, ayar.rows || 1)
        const c2 = Math.max(1, ayar.cols || 1)
        if (s2 === hedefSatir && (!hedefSutun || c2 === hedefSutun)) return e
        degisti = true
        return { ...e, ayar: { ...ayar, rows: hedefSatir, ...(hedefSutun ? { cols: hedefSutun } : null) } }
      })
      return degisti ? yeni : l
    })
    if (aktifUye) {
      if (rows !== hedefSatir) setRows(hedefSatir)
      if (hedefSutun && cols !== hedefSutun) setCols(hedefSutun)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grup, rows, cols, aktifEkranId])

  /*
   * ───────────────────────────────────────────────────────────────────────
   * KABİN YÖNÜ BÜTÜN EKRANLARDA ORTAK.
   *
   * Yön ekran başına saklanıyordu, çizim ise tek bir kabin ölçüsü
   * kullanıyor (bkz. previewModel). İki kural çakışınca duvar, o anda
   * hangi ekran elde duruyorsa onun yönüyle çiziliyordu:
   *
   *   1. ekran elde → 6 × 12 ve 9 × 12 kabin YATAY  → 1,92 + 2,88 m
   *   2. ekran elde → aynı tasarım, kabin DİKEY     → 0,96 + 1,44 m
   *
   * Yani ekran seçmek tasarımı değiştiriyor, iki ekran ayrı ayrı şeyler
   * gibi görünüyordu. Ekranlar tek bir duvarda birleşik duruyor ve aynı
   * görseli paylaşıyor; kabin yönü de o duvarın ayarı. "Duvara sığdır"
   * yönü değiştirdiğinde bütün kayıtlar onu izliyor.
   *
   * Satır eşitlemesinin (yukarısı) yanına denk geliyor: orada da birleşik
   * duran ekranlar ortak bir ölçüye çekiliyor.
   * ───────────────────────────────────────────────────────────────────────
   */
  useEffect(() => {
    setSabitEkranlar((l) => {
      let degisti = false
      const yeni = l.map((e) => {
        const ayar = e.ayar || {}
        if (ayar.orientation === orientation) return e
        degisti = true
        return { ...e, ayar: { ...ayar, orientation } }
      })
      return degisti ? yeni : l
    })
  }, [orientation, sabitEkranlar])

  /*
   * ÜST ÜSTE / IZGARADA EKRANLAR EŞİT. Üst üstede enler (sütun), ızgarada
   * sütun ve satır elde duran ekrandan bütün ekranlara yazılıyor.
   */
  useEffect(() => {
    if (!dizilim) return
    setSabitEkranlar((l) => {
      let degisti = false
      const yeni = l.map((e) => {
        const ayar = e.ayar || {}
        const c = Math.max(1, ayar.cols || 1)
        const r = Math.max(1, ayar.rows || 1)
        const yr = dizilim === 'izgara' ? rows : r
        if (c === cols && r === yr) return e
        degisti = true
        return { ...e, ayar: { ...ayar, cols, rows: yr } }
      })
      return degisti ? yeni : l
    })
  }, [dizilim, cols, rows, sabitEkranlar])

  /*
   * DÜZ BİRLEŞİM VARSAYILAN.
   *
   * İkinci ekran eklenince hiçbir tip seçili olmuyordu: "Düz" bile
   * vurgusuz duruyor, altındaki görsel paylaşımı ve "Ayır" sönük
   * kalıyordu. Kullanıcı seçeneklerin çalıştığını ancak bir tipe
   * tıklayınca görüyordu.
   *
   * Varsayılan BİR KEZ kuruluyor: "Ayır" dendikten sonra geri
   * gelmiyor, yoksa ayırmak imkânsız olurdu.
   */
  const duzVarsayilanRef = useRef(false)
  useEffect(() => {
    if (grup || duzVarsayilanRef.current) return
    if (ekranParcalari.length < 2) return
    duzVarsayilanRef.current = true
    const idler = ekranParcalari.map((x) => x.id)
    setGrupSecim(idler)
    /*
     * AÇILI DOĞUYOR, EKLEMLER 90°.
     *
     * Grup "düz" tipiyle kuruluyordu ve eklem açıları hiç görünmüyordu:
     * kullanıcı L ya da U istediğinde şekil düğmesine basmak zorundaydı.
     * Açılı tip her sayıda kurulabiliyor ve her eklemin açısı tek tek
     * yazılabiliyor.
     *
     * VARSAYILAN AÇI 180° DEĞİL 90°. Düz doğan bir birleşim tek bir geniş
     * ekrandan ayırt edilemiyordu: birleşim diye bir şey olduğu, eklem
     * açısının yazılabildiği ancak kutuya elle 90 yazınca anlaşılıyordu.
     * Ekranlar köşe dönerek doğuyor; düz isteyen "Düz" düğmesine basıyor.
     */
    setGrupTipi('acili')
    birlesimiKur('acili', idler, 90, lYonSecim)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grup, ekranParcalari.length])

  /*
   * YENİ EKRAN KENDİLİĞİNDEN GRUBA GİRİYOR.
   *
   * Grup kurulduktan sonra eklenen ekran dışarıda kalıyordu. Sonucu
   * kullanıcı şöyle görüyordu: üçüncü ekran simsiyah çiziliyor (paylaşılan
   * görselden pay almıyor, bkz. paylasimKumesi) ve tasarımın yanına düz
   * yapışıyordu — "3. ekran bozuk" denen şey buydu.
   *
   * YALNIZCA SERBEST ŞEKİLLERDE. L iki, U üç, küp dört ekranla kuruluyor
   * (bkz. GRUP_TAM_SAYI); oraya beşinci ekranı sokmak şekli bozar, üstelik
   * grup her seferinde Açılı'ya düşerdi. O şekillerde yeni ekran dışarıda
   * kalıyor, kullanıcı çiple ya da başka bir tiple istediğini kuruyor.
   */
  useEffect(() => {
    /* Küpün beşinci (üst) ekranı kendi hesabından geliyor: o grup dışında. */
    if (!grup || grup.tip === 'kutu') return
    const uyeler = grup.uyeler || []
    const eksik = ekranParcalari.map((x) => x.id).filter((id) => !uyeler.includes(id))
    if (!eksik.length) return
    const yeni = [...uyeler, ...eksik]
    setGrupSecim(yeni)
    /* Sayı L/U/küpe uymuyorsa birlesimiKur zaten açılıya düşürüyor. */
    birlesimiKur(grup.tip, yeni, grupAcisi, lYonSecim)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grup, ekranParcalari])

  /*
   * AYIR — grup bozuluyor, ekranlar BULUNDUKLARI yerde kalıyor.
   * Türetilmiş dörtgenler kayıtlara yazılıyor ki hiçbiri yerinden oynamasın.
   */
  const grubuAyir = () => {
    /* İç L'de grup yok; katlanan ekranın kendisi düze dönüyor. */
    if (!grup && (screenType || 'flat') === 'lshape') {
      setScreenType('flat')
      setLSolCols(null)
      setLYon('ice')
      return
    }
    if (grupKoseleri) {
      setSabitEkranlar((l) =>
        l.map((e) =>
          grupKoseleri.has(e.id) ? { ...e, oran: grupKoseleri.get(e.id).map(tuvalOrana) } : e,
        ),
      )
    }
    /* Grup ayrılınca küpün kendi üst ekranı da kalkıyor (bkz. kupUstu). */
    setSabitEkranlar((l) => l.filter((e) => !e.kupUstu))
    setGrupSecim((s) => {
      const silinen = sabitEkranlar.filter((e) => e.kupUstu).map((e) => e.id)
      return silinen.length ? s.filter((id) => !silinen.includes(id)) : s
    })
    setGrup(null)
  }

  const ekranSil = (id) => {
    setSoru({
      baslik: t('onay.silBaslik'),
      metin: t('ekran.silOnay'),
      onayEtiketi: t('onay.sil'),
      tehlike: true,
      yap: () => setSabitEkranlar((l) => l.filter((e) => e.id !== id)),
    })
  }

  /*
   * AKORDEONDAN EKRAN KALDIRMA.
   *
   * ekranSil yalnızca KAYITLI ekranı siliyordu; akordeonda "Kaldır" açık
   * satırda duruyor ve açık satır elde duran ekran. Elde duran ekran
   * kaldırılınca listedeki ilk ekran ele alınıyor, bırakan ekran da
   * düşüyor. İki güncelleme de işlevsel olduğu için sıraları korunuyor.
   */
  /*
   * DİZİLİM SEÇİMİ (bkz. DIZILIM_SECIMI). Duvar dizilişi içine alacak kadar
   * küçükse büyüyor; büyükse olduğu gibi kalıyor.
   */
  const dizilimDuvari = (enM, boyM) => {
    const yukari = (m) => Math.ceil(m * 100 - 1e-6) / 100
    if (enM > (Number(width) || 0) + 1e-6) setWidth(Math.min(40, yukari(enM)))
    if (boyM > (Number(height) || 0) + 1e-6) setHeight(Math.min(20, yukari(boyM)))
  }
  /* Izgarada ekran sayısı sütun × satır: eksik ekran elde durananın kopyası, fazlası sondan siliniyor. */
  const izgaraSayisiniUydur = (hedef) => {
    const liste = [...sabitEkranlar.map((e) => ({ id: e.id, sira: e.sira || 0 })), { id: aktifEkranId, sira: aktifSira || 0 }].sort(
      (a, b) => a.sira - b.sira,
    )
    const n = liste.length
    if (hedef > n) {
      const ayar = { ...ekranAyariAnlik(), duvar: aktifDuvar ? { ...aktifDuvar } : null }
      let sira = Math.max(...liste.map((x) => x.sira))
      const yeni = Array.from({ length: hedef - n }, () => ({ id: yeniEkranKimligi(), sira: ++sira, oran: null, ayar: { ...ayar } }))
      setSabitEkranlar((l) => [...l, ...yeni])
    } else if (hedef < n) {
      const sil = liste.filter((x) => x.id !== aktifEkranId).slice(-(n - hedef)).map((x) => x.id)
      setSabitEkranlar((l) => l.filter((e) => !sil.includes(e.id)))
      setGrup((g) => {
        if (!g || !Array.isArray(g.uyeler)) return g
        const kalan = g.uyeler.filter((id) => !sil.includes(id))
        return { ...g, uyeler: kalan, eklemler: (g.eklemler || []).slice(0, Math.max(0, kalan.length - 1)) }
      })
      setGrupSecim((l) => l.filter((id) => !sil.includes(id)))
    }
  }
  const dizilimSec = (v) => {
    if (!grup) return
    if (v === 'yan') {
      setGrup((g) => (g ? { ...g, dizilim: 'yan' } : g))
      return
    }
    const a = aktifParca
    if (!a) return
    if (v === 'ust') {
      setGrup((g) => (g ? { ...g, dizilim: 'ust', koseDuvar: undefined } : g))
      dizilimDuvari(a.wm, ekranParcalari.length * a.hm)
      return
    }
    const n = ekranParcalari.length
    const sut = grup.izgara?.sut || Math.max(1, Math.ceil(Math.sqrt(n)))
    const sat = grup.izgara?.sat || Math.max(1, Math.ceil(n / sut))
    setGrup((g) => (g ? { ...g, dizilim: 'izgara', koseDuvar: undefined, izgara: { sut, sat } } : g))
    izgaraSayisiniUydur(sut * sat)
    dizilimDuvari(sut * a.wm, sat * a.hm)
  }
  const izgaraDegis = (alan, v) => {
    const iz = { sut: izgaraSut, sat: izgaraSat, [alan]: Math.max(1, Math.min(10, Math.round(Number(v)) || 1)) }
    if (iz.sut * iz.sat < 2) return
    setGrup((g) => (g ? { ...g, izgara: iz } : g))
    izgaraSayisiniUydur(iz.sut * iz.sat)
    if (aktifParca) dizilimDuvari(iz.sut * aktifParca.wm, iz.sat * aktifParca.hm)
  }

  /* Şekil düğmesinin işi (Düz / L / U / Küp); eski panel ve Biçim seçimi ortak. */
  const sekilSec = (tip) => {
                          /* Sıra ekran numarasından geliyor, tıklama sırasından değil. */
                          const sirali = ekranOzetleri.map((x) => x.id)
                          /*
                           * ŞEKİL DÜĞMELERİ ARTIK KISAYOL.
                           *
                           * Düğme "şu ekranlar şu şekilde birleşsin" demekti ve
                           * şeklin istediği sayıda ekranı alıp kalanını dışarıda
                           * bırakıyordu. Ekranlar artık her zaman birleşik; düğme
                           * yalnızca EKLEM AÇILARINI yazıyor:
                           *   Düz 180°, L ilk eklem 90°, U iki uç eklem 90°.
                           * Kalan eklemler düz kalıyor, yani beş ekranla da L
                           * kurulabiliyor. Küp kapalı bir kutu olduğu için
                           * (beşinci yüzü kendisi ekliyor) kendi tipinde kalıyor.
                           */
                          if (tip !== 'kutu') {
                            /* Küpten çıkılıyor: duvar eski ölçüsüne dönüyor. */
                            kupDuvariniGeriAl()
                            setGrupTipi('acili')
                            setGrupSecim(sirali)
                            birlesimiKur('acili', sirali, 180, lYonSecim)
                            setGrup((g) => {
                              if (!g || !Array.isArray(g.uyeler)) return g
                              const eklemSayisi = Math.max(0, g.uyeler.length - 1)
                              const aci = (j) => {
                                if (tip === 'l') return j === 0 ? 90 : 180
                                if (tip === 'u') return j === 0 || j === eklemSayisi - 1 ? 90 : 180
                                return 180
                              }
                              return {
                                ...g,
                                /*
                                 * L VE U = KÖŞE DUVARLAR (Rabia, 25 Ara 2026).
                                 * L/U seçilince her ekran kendi duvarında
                                 * çiziliyor (köşe duvarlar); eklem açıları
                                 * da 90° kalıyor ki fotoğraflı mekânlar, 3D
                                 * ve şehir meydanı aynı L/U'yu çizsin.
                                 */
                                /* Varsayılan düz birleşim (KOSE_DUVAR_VARSAYILAN). */
                                koseDuvar: KOSE_DUVAR_VARSAYILAN && (tip === 'l' || tip === 'u') ? true : undefined,
                                eklemler: Array.from({ length: eklemSayisi }, (_, j) => ({
                                  aci: aci(j),
                                  kose: g.eklemler?.[j]?.kose || 'yuvarlak',
                                })),
                              }
                            })
                            return
                          }
                          const secim = sirali.slice(0, GRUP_TAM_SAYI.kutu)
                          setGrupTipi(tip)
                          setGrupSecim(secim)
                          birlesimiKur(tip, secim, grupAcisi, lYonSecim)
                          /*
                           * ÇİZİM GÖRÜNÜMÜNDE DUVAR KUTUNUN ÖLÇÜSÜNE
                           * GELİYOR; mekânda kullanıcının ölçüsü kalıyor
                           * (bkz. kupDuvarinaOturt).
                           */
                          if (cizimGorunumu(scene)) kupDuvarinaOturt(secim)
  }

  const ekraniKaldir = (id) => {
    setSoru({
      baslik: t('onay.silBaslik'),
      metin: t('ekran.silOnay'),
      onayEtiketi: t('onay.sil'),
      tehlike: true,
      yap: () => ekraniKaldirUygula(id),
    })
  }

  const ekraniKaldirUygula = (id) => {
    /*
     * SİLİNEN EKRAN BİRLEŞİMDEN DE ÇIKIYOR.
     *
     * Grup üye listesini olduğu gibi tutuyordu: silinen ekranın kimliği
     * listede kalıyor, geometri onu bulamıyor ve birleşim yarım kalıyordu.
     * Üye listesinden düşüyor; grup o tipin en az ekran sayısının altına
     * inerse şekil bozuluyor, kalan ekranlar düz diziliyor.
     */
    const g = grup
    if (g && Array.isArray(g.uyeler) && g.uyeler.includes(id)) {
      const kalan = g.uyeler.filter((x) => x !== id)
      if (kalan.length < 2) {
        setGrupTipi('acili')
        setGrup(null)
      } else if (!tipUygunMu(g.tip, kalan.length)) {
        /* Kalan sayı bu şekle uymuyor: grup Açılı'ya geçiyor (bkz. tipUygunMu). */
        setGrupTipi('acili')
        setGrup({
          ...g,
          tip: 'acili',
          uyeler: kalan,
          eklemler: Array.from({ length: kalan.length - 1 }, (_, j) => ({
            aci: eklemVarsayilanAcisi('acili', j, kalan.length, g.aci ?? 135),
            kose: g.eklemler?.[j]?.kose || 'yuvarlak',
          })),
        })
      } else {
        setGrup({
          ...g,
          uyeler: kalan,
          /* Eklem sayısı üye sayısının bir eksiği: fazlası düşüyor. */
          eklemler: (g.eklemler || []).slice(0, Math.max(0, kalan.length - 1)),
        })
      }
      setGrupSecim((l) => l.filter((x) => x !== id))
    }
    if (id !== aktifEkranId) {
      setSabitEkranlar((l) => l.filter((e) => e.id !== id))
      return
    }
    const sonraki = sabitEkranlar[0]
    if (!sonraki) return
    ekraniDuzenle(sonraki.id)
    setSabitEkranlar((l) => l.filter((e) => e.id !== id))
  }

  /*
   * ───────────────────────────────────────────────────────────────────────
   * İÇERİK HAVUZU
   * ───────────────────────────────────────────────────────────────────────
   *
   * Havuz = dört sabit seçenek (LED, boş, örnek görsel, örnek video) +
   * kullanıcının yükledikleri. Ekranlar içeriği havuzdan seçiyor; aynı
   * öğeyi seçen iki ekran onu gerçekten PAYLAŞIYOR (aynı blob adresi), bu
   * yüzden "Bölünmüş" seçildiğinde hangi içeriğin paylaşıldığı adresten
   * anlaşılıyor — ayrıca bir kimlik saklamaya gerek yok.
   */
  const icerikHavuzuTam = [
    { id: 'led', ad: t('content.led'), tip: 'desen', content: 'led', url: null },
    { id: 'none', ad: t('content.none'), tip: 'bos', content: 'none', url: null },
    { id: 'photo', ad: t('content.default'), tip: 'gorsel', content: 'photo', url: ORNEK_KAPAK },
    ...(ORNEK_ILK_VIDEO ? [{ id: 'sample', ad: t('content.sample'), tip: 'video', content: 'sample', url: ORNEK_VIDEO_KAPAK, kapak: ORNEK_VIDEO_POSTER }] : []),
    ...(ORNEK_IKINCI_VIDEO ? [{ id: 'sample2', ad: t('content.sample2'), tip: 'video', content: 'sample2', url: ORNEK_VIDEO2_SRC, kapak: ORNEK_VIDEO2_POSTER }] : []),
    ...(ORNEK_UCUNCU_VIDEO ? [{ id: 'sample3', ad: t('content.sample3'), tip: 'video', content: 'sample3', url: ORNEK_VIDEO3_SRC, kapak: ORNEK_VIDEO3_POSTER }] : []),
    ...icerikHavuzu.map((h) => ({ ...h, content: h.tip === 'video' ? 'video' : 'upload' })),
  ]

  /* (content, contentUrl) ikilisinin havuzdaki karşılığı. */
  const icerikKimligi = (c, u) => {
    if (c === 'upload' || c === 'video') {
      const h = icerikHavuzu.find((x) => x.url === u)
      return h ? h.id : 'led'
    }
    return c || 'led'
  }

  /* Hedef ekranın içeriğini havuzdan seçilenle değiştirir. */
  const icerikAta = (hedefId, havuzId) => {
    const h = icerikHavuzuTam.find((x) => x.id === havuzId)
    if (!h) return
    /* Sabit seçeneklerin adresi kodda duruyor; kayda yazılmıyor. */
    const u = h.id.startsWith('y') ? h.url : null
    /*
     * PAYLAŞIMDAKİ BİR EKRANA SEÇİLEN GÖRSEL BÜTÜN KÜMEYE.
     * Küme tek resmi paylaşıyor; üyelerden birine başka bir görsel
     * vermek paylaşımı sessizce bozardı.
     */
    const kume = paylasimKumesi(hedefId || aktifEkranId)
    const hedefler = kume || [hedefId || aktifEkranId]
    if (hedefler.includes(aktifEkranId) || !hedefId) {
      setContent(h.content)
      setContentUrl(u)
    }
    setSabitEkranlar((l) =>
      l.map((e) => (hedefler.includes(e.id) ? { ...e, ayar: { ...(e.ayar || {}), content: h.content, contentUrl: u } } : e)),
    )
  }



  /*
   * SÜRÜKLE-BIRAK DA YÜKLÜYOR.
   *
   * Dosya denetimleri bir olay nesnesi bekliyor (target.files, target.value);
   * sürüklenen dosya için aynı biçimde bir nesne hazırlanıyor ki iki yolda
   * da aynı boyut ve biçim denetimleri çalışsın.
   */
  const dosyayiHavuzaAl = (dosya) => {
    if (!dosya) return
    havuzaYukle({ target: { files: [dosya], value: '' } })
  }

  /* Havuza yükleme: tek düğme, türüne göre doğru denetime gidiyor. */
  const havuzaYukle = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (VIDEO_TYPES.includes(f.type)) handleVideoFile(e)
    else handleFile(e)
  }

  /* Havuzdan çıkarma — adres burada bırakılıyor, kullanan ekranlar LED'e döner. */
  const havuzdanCikar = (id) => {
    const h = icerikHavuzu.find((x) => x.id === id)
    if (!h) return
    setSabitEkranlar((l) =>
      l.map((e) =>
        e.ayar?.contentUrl === h.url ? { ...e, ayar: { ...e.ayar, content: 'led', contentUrl: null } } : e,
      ),
    )
    if (contentUrl === h.url) {
      setContent('led')
      setContentUrl(null)
    }
    setIcerikHavuzu((l) => l.filter((x) => x.id !== id))
    if (h.url?.startsWith('blob:')) URL.revokeObjectURL(h.url)
  }

  /*
   * ELLE AÇIYI DÖRTGENE UYGULAR.
   *
   * Yaw: yüzeyi dikey ekseninde çevirmek — yaklaşan kenar uzar, uzaklaşan
   * kenar kısalır ve içeri çekilir. Tilt: aynısının yatay eksendeki hâli.
   * Perspektifin kendisi bu iki ölçekten çıkıyor; dörtgen kelebek olmuyor
   * çünkü ölçekler sınırlı (±42°).
   */
  function aciyiUygula(koseler, aci) {
    if (!aci || (!aci.yaw && !aci.tilt)) return koseler
    const yaw = (Math.max(-60, Math.min(60, aci.yaw)) * Math.PI) / 180
    const tilt = (Math.max(-60, Math.min(60, aci.tilt)) * Math.PI) / 180
    const cx = koseler.reduce((t, k) => t + k.x, 0) / 4
    const cy = koseler.reduce((t, k) => t + k.y, 0) / 4
    /* Yakınlaşan kenar büyür: 1 + sin; uzaklaşan küçülür: 1 − sin. */
    const sagOlcek = 1 - Math.sin(yaw) * 0.5
    const solOlcek = 1 + Math.sin(yaw) * 0.5
    const ustOlcek = 1 - Math.sin(tilt) * 0.5
    const altOlcek = 1 + Math.sin(tilt) * 0.5
    return koseler.map((k, i) => {
      const solda = i === 0 || i === 3
      const ustte = i === 0 || i === 1
      const dikeyOlcek = solda ? solOlcek : sagOlcek
      const yatayOlcek = ustte ? ustOlcek : altOlcek
      return {
        x: cx + (k.x - cx) * yatayOlcek,
        y: cy + (k.y - cy) * dikeyOlcek,
      }
    })
  }

  /*
   * Dörtgeni tuvalin içine alır: önce kaydırır, gerekiyorsa merkezine göre
   * küçültür. Oran korunuyor — tek çarpanla ölçekleniyor.
   */
  /*
   * KENARDAN BIRAKILAN PAY.
   *
   * Ölçü etiketleri ekranın kutusunun dışına taşıyor, bu yüzden fotoğrafın
   * kenarında bir pay bırakılıyordu. 44 piksel fazla geldi: tasarımı
   * fotoğrafın kenarına yaklaştırmak mümkün olmuyor, ortada kocaman bir
   * boşluk kalıyordu.
   *
   * Pay artık fotoğrafın kendi ölçüsüne göre: kısa kenarının %3'ü, en çok
   * 14 piksel. Küçük bir fotoğrafta neredeyse yok, büyüğünde etiketin
   * tamamen dışarı düşmesini önleyecek kadar var. Etiketin bir ucunun
   * fotoğraf dışına birkaç piksel taşması, tasarımı kenara götürememekten
   * daha az sorun.
   */
  /*
   * BİLEREK FONKSİYON BİLDİRİMİ (const değil).
   *
   * Bunu koseTuval ÇİZİM SIRASINDA çağırıyor ve koseTuval dosyada bu
   * satırdan ÖNCE duruyor. const olarak yazıldığında her çizimde
   * "tanımlanmadan önce erişim" hatası veriyor ve uygulama hata ekranına
   * düşüyordu. Fonksiyon bildirimi yukarı taşındığı için sorun olmuyor.
   */
  /*
   * EKRAN KUTUSUNUN BAŞNOKTASI.
   *
   * koseTuval, köşeleri "tasarım kutusunun sol üstü" başnoktasına göre
   * veriyor ve şimdiye kadar o kutunun TUVALİN ortasında durduğunu
   * varsayıyordu. Oysa çizimi yapan WallPreview onu DUVAR KUTUSUNUN
   * ortasına koyuyor; duvar kutusu da tuvalde ortalı değil (insan silueti,
   * boşluklar, ölçü payları). İki farklı başnokta yüzünden 2B çizim ile
   * yerinde 3B ayrı yerlerde duruyordu — biri duvarda, öteki fotoğrafın
   * dışında.
   *
   * Başnokta artık ÖLÇÜLEN değerden geliyor (bkz. ekranKutuYeri). Ölçüm
   * henüz gelmediyse eski varsayıma düşülüyor.
   */
  function ekranKutuBasi(dw, dh) {
    return { x: tuvalBoyut.w / 2 - dw / 2, y: tuvalBoyut.h / 2 - dh / 2 }
  }

  function etiketPayi(yer) {
    if (!(yer?.genislik > 0) || !(yer?.yukseklik > 0)) return 0
    return Math.min(14, Math.min(yer.genislik, yer.yukseklik) * 0.03)
  }

  /**
   * Dörtgeni (ve onunla birlikte ölçü etiketlerini) FOTOĞRAFIN içine çeker.
   *
   * Etiketler ekranın kutusunun dışına taşıyor, o yüzden kenarlardan etiket
   * payı kadar içeride duruluyor. Fotoğraf bu payı kaldıramayacak kadar
   * darsa pay kendiliğinden küçülüyor — dar bir fotoğrafta tasarımı hiç
   * çizememektense etiketin biraz kırpılması yeğ.
   *
   * Tasarım fotoğraftan büyükse kırpmak yerine ortalanıyor: kullanıcı zaten
   * "kadrajından büyük" uyarısını görüyor, üstüne bir de ekranı kenara
   * yapıştırmak durumu anlaşılmaz kılardı.
   */
  /**
   * Dörtgeni fotoğrafın içine SIĞDIRIR — gerekirse küçülterek.
   *
   * Girişteki nokta kırpması yetmiyordu: kırpmadan sonra eş köşe hareketi ve
   * ölçü düzeltmesi geliyor, ikisi de köşeleri yeniden dışarı itebiliyor.
   * Sınır bu yüzden zincirin EN SONUNDA uygulanıyor. Önce kaydırılıyor,
   * kaydırma yetmiyorsa (dörtgen fotoğraftan geniş) merkezine göre
   * küçültülüyor; şekil ve açı korunuyor.
   */
  function fotografaCek(koseler, yer) {
    if (!Array.isArray(koseler) || koseler.length !== 4) return koseler
    if (!(yer?.genislik > 0) || !(yer?.yukseklik > 0)) return koseler
    /*
     * SINIR EKRANDA GÖRÜNEN YERE GÖRE.
     *
     * koseler, ekran kutusunun sol üstüne göre. O kutunun kapsayıcıdaki
     * yeri ölçülüyor (bkz. ekranKutuYeri); fotoğrafın dikdörtgeni de
     * kapsayıcı koordinatında. İkisi aynı uzaya getirilmeden yapılan
     * karşılaştırma yanlış çıkıyordu ve tasarım fotoğrafın dışına
     * taşabiliyordu.
     */
    /*
     * Ölçüm viewport koordinatında geliyor; fotoğrafın dikdörtgeni ise
     * tuvale (ana bölgeye) göre. İkisi burada aynı uzaya getiriliyor.
     */
    const ana = tuvalRef.current?.getBoundingClientRect()
    /*
     * ÖLÇÜM YOKSA SINIR DA YOK.
     *
     * Başnokta ölçülmeden sıfır kabul edilirse dörtgen fotoğrafın çok
     * dışındaymış gibi görünüyor ve her çizimde geri çekiliyordu; kullanıcı
     * tasarımı hiç kıpırdatamıyordu. Ölçüm gelmediyse serbest bırakmak,
     * yanlış yere hapsetmekten iyidir.
     */
    if (!ana) return koseler
    const kx = 0
    const ky = 0
    const xs = koseler.map((k) => k.x + kx)
    const ys = koseler.map((k) => k.y + ky)
    const x0 = Math.min(...xs)
    const x1 = Math.max(...xs)
    const y0 = Math.min(...ys)
    const y1 = Math.max(...ys)

    const taban = etiketPayi(yer)
    const payX = Math.min(taban, Math.max(0, (yer.genislik - (x1 - x0)) / 2))
    const payY = Math.min(taban, Math.max(0, (yer.yukseklik - (y1 - y0)) / 2))
    const solSinir = yer.sol + payX
    const sagSinir = yer.sol + yer.genislik - payX
    const ustSinir = yer.ust + payY
    const altSinir = yer.ust + yer.yukseklik - payY

    let dx = 0
    let dy = 0
    if (x1 - x0 <= sagSinir - solSinir) {
      if (x0 < solSinir) dx = solSinir - x0
      else if (x1 > sagSinir) dx = sagSinir - x1
    } else {
      dx = (solSinir + sagSinir) / 2 - (x0 + x1) / 2
    }
    if (y1 - y0 <= altSinir - ustSinir) {
      if (y0 < ustSinir) dy = ustSinir - y0
      else if (y1 > altSinir) dy = altSinir - y1
    } else {
      dy = (ustSinir + altSinir) / 2 - (y0 + y1) / 2
    }
    if (!dx && !dy) return koseler
    return koseler.map((k) => ({ x: k.x + dx, y: k.y + dy }))
  }

  /**
   * Dörtgeni, en az dörtte biri kadrajda kalacak kadar geri çeker.
   *
   * Sığdırmadan farkı: şekli ve ölçüyü HİÇ değiştirmiyor, yalnızca gerekirse
   * kaydırıyor. Zaten yeterince görünüyorsa hiçbir şey yapmıyor.
   */
  function kadrajaCek(koseler, tuval) {
    if (!Array.isArray(koseler) || koseler.length !== 4 || !(tuval?.w > 0)) return koseler
    const xs = koseler.map((k) => k.x)
    const ys = koseler.map((k) => k.y)
    const x0 = Math.min(...xs)
    const x1 = Math.max(...xs)
    const y0 = Math.min(...ys)
    const y1 = Math.max(...ys)
    const gen = x1 - x0
    const yuk = y1 - y0
    if (!(gen > 0) || !(yuk > 0)) return koseler
    const pay = 0.25
    let dx = 0
    let dy = 0
    if (x1 < gen * pay) dx = gen * pay - x1
    else if (x0 > tuval.w - gen * pay) dx = tuval.w - gen * pay - x0
    if (y1 < yuk * pay) dy = yuk * pay - y1
    else if (y0 > tuval.h - yuk * pay) dy = tuval.h - yuk * pay - y0
    if (!dx && !dy) return koseler
    return koseler.map((k) => ({ x: k.x + dx, y: k.y + dy }))
  }

  function ekranaSigdir(koseler, tuval) {
    if (!koseler?.length || !tuval?.w || !tuval?.h) return koseler
    const pay = 6
    let k = koseler
    const kutu = (q) => ({
      x0: Math.min(...q.map((p) => p.x)),
      x1: Math.max(...q.map((p) => p.x)),
      y0: Math.min(...q.map((p) => p.y)),
      y1: Math.max(...q.map((p) => p.y)),
    })
    let b = kutu(k)
    const olcek = Math.min(
      1,
      (tuval.w - pay * 2) / Math.max(1, b.x1 - b.x0),
      (tuval.h - pay * 2) / Math.max(1, b.y1 - b.y0),
    )
    if (olcek < 1) {
      const cx = (b.x0 + b.x1) / 2
      const cy = (b.y0 + b.y1) / 2
      k = k.map((p) => ({ x: cx + (p.x - cx) * olcek, y: cy + (p.y - cy) * olcek }))
      b = kutu(k)
    }
    let dx = 0
    let dy = 0
    if (b.x0 < pay) dx = pay - b.x0
    else if (b.x1 > tuval.w - pay) dx = tuval.w - pay - b.x1
    if (b.y0 < pay) dy = pay - b.y0
    else if (b.y1 > tuval.h - pay) dy = tuval.h - pay - b.y1
    return dx || dy ? k.map((p) => ({ x: p.x + dx, y: p.y + dy })) : k
  }

  /*
   * BİR ADAYI UYGULA — kareye tıklayınca da listeden seçince de burası.
   *
   * Puanı düşük adayda otomatik uygulama yapılmıyor: yüzey sınırları belirsizken
   * kesin bir yerleşim göstermek kullanıcıyı yanıltıyor. Onun yerine uyarı
   * veriliyor ve manuel dört köşe öneriliyor (bkz. GUVEN_ESIGI).
   */
  const GUVEN_ESIGI = 70
  const adayiUygula = (aday) => {
    if (!aday) return
    /*
     * SEÇİLEN KAREYİ GÖRÜNTÜDEKİ KENARLARA OTURT.
     *
     * Aday doğru yeri gösterse bile açısı birkaç derece tutmayabiliyor;
     * ekran "az kaymış" duruyordu. Burada dörtgen, fotoğraftaki gerçek
     * kenarlara göre ince ayarlanıyor (bkz. kenarlaraOturt): küçük
     * döndürme/ölçek/yamukluk denemeleri arasından kenar enerjisi en
     * yüksek olan seçiliyor. Belirgin kazanç yoksa aday olduğu gibi
     * kalıyor — gürültüye bakıp ekranı oynatmıyoruz.
     */
    let koseler = aday.koseler
    try {
      const g = ozelSahneGorsel.current
      if (g) koseler = kenarlaraOturt(g, aday.koseler) || aday.koseler
    } catch {
      /* iyileştirme başarısızsa aday olduğu gibi uygulanır */
    }
    /*
     * AÇIYI SİSTEM DEĞİL KULLANICI VERİYOR.
     *
     * Yerleşim düz uygulanıyor; eğim isteyen "Köşelerden ayarla" ile dört
     * köşeyi fareyle çekiyor. Otomatik eğim ölçümü yeterince güvenilir
     * değildi ve L tipi ekranda dörtgeni tamamen bozuyordu.
     */
    try {
      koseler = duzlestir(koseler)
    } catch {
      /* düzleştirme yapılamadıysa kare olduğu gibi kalır */
    }
    /* Yeni yerleşim seçildi: önceki elle köşe ayarı geçerliliğini yitirdi. */
    elleDuzenlemeyiBirak()
    setHedefKose(koseler)
    setHedefTur(aday.tur || null)
    setAdayKipi(false)

    /* Yüzeyin gerçek ölçüsü ile tasarımın ölçüsü belirgin ayrılıyorsa sor. */
    const olcu = yuzeyOlcusuRef.current?.(koseler, ozelSahne?.kaynak, ozelMesafeM) || null
    if (olcu && olcu.wm > 0.05 && olcu.hm > 0.05) {
      const fark = Math.max(
        Math.abs(olcu.wm - tasarimWm) / Math.max(0.01, tasarimWm),
        Math.abs(olcu.hm - tasarimHm) / Math.max(0.01, tasarimHm),
      )
      setOlcuSorusu(fark > 0.1)
      setOlcuUyduruldu(false)
      setOlcuOncesi(null)
    } else {
      setOlcuSorusu(false)
    }
    if ((aday.skor || 0) < GUVEN_ESIGI) {
      setOzelUyari(t('scene.lowConfidence'))
    } else {
      setOzelUyari(null)
    }
  }

  /**
   * Yüzey ölçüsünü kabin sayısına çevirip uygular.
   *
   * Kabin ölçüsü sabit olduğu için her ölçü birebir tutturulamaz: yüzeye
   * SIĞAN en büyük kabin sayısı seçiliyor (en az 1). Böylece ekran yüzeyi
   * taşmıyor, kalan boşluk da en aza iniyor.
   */
  const olcuyuYuzeyeUydur = () => {
    const hedef = secilenYuzeyOlcu
    if (!hedef) return
    /* İlk uydurmada mevcut ölçü saklanıyor; "Ölçü kalsın" buna dönüyor. */
    if (!olcuOncesi) setOlcuOncesi({ cols, rows, width, height })
    const kw = (previewModel?.widthMm || 500) / 1000
    const kh = (previewModel?.heightMm || 500) / 1000
    const yeniCols = Math.max(1, Math.floor(hedef.wm / kw + 1e-6))
    const yeniRows = Math.max(1, Math.floor(hedef.hm / kh + 1e-6))
    /* Duvar ölçüsüne dokunulmuyor: yalnızca kullanıcı değiştirir. */
    setCols(yeniCols)
    setRows(yeniRows)
    setOlcuSorusu(false)
    setOlcuUyduruldu(true)
    setOzelUyari(t('scene.fitResult'))
  }

  /*
   * ÖLÇEĞİ GERÇEK ÖLÇÜDEN KUR.
   *
   * Sahnedeki her şeyin ölçeği tek bir sayıdan geliyor: fotoğrafın kaç
   * metreden çekildiği. Kullanıcı bunu bilmiyor ve tahmin etmek zorunda
   * kalıyordu; yanlış tahmin, gerçekte birbirine yakın iki şeyin (bir
   * dizüstü ekranı ile 0,32 m'lik bir LED tasarımı) fotoğrafta bambaşka
   * ölçüde görünmesi demek.
   *
   * Oysa kullanıcı mesafeyi bilmese de, seçtiği yüzeyin GERÇEK GENİŞLİĞİNİ
   * çoğu zaman biliyor ya da ölçebiliyor. Hesap tersten kuruluyor:
   *
   *   yüzeyin kadrajdaki payı = ölçülen genişlik ÷ (mesafe × 1,11)
   *   bu pay sabit olduğuna göre  →  mesafe = gerçek genişlik ÷ (pay × 1,11)
   *
   * Böylece tek bir bilinen ölçü bütün sahnenin ölçeğini doğruya çekiyor;
   * tasarım da kendi gerçek boyuyla, o yüzeye göre doğru oranda görünüyor.
   */
  /** Uydurmadan önceki kabin sayısına döner. */
  /*
   * MESAFE DEĞİŞİNCE EKRAN ÖLÇÜSÜNE DOKUNULMUYOR.
   *
   * Bir ara mesafe değişince ölçü kendiliğinden yeniden uyduruluyordu.
   * Kullanıcının itirazı haklıydı: ekranın kaç kabin olacağı onun kararı,
   * mesafeyi düzeltmek "ekranımı büyüt" demek değil. Artık yalnızca
   * BİLGİ güncelleniyor — paneldeki "Seçtiğiniz yüzey yaklaşık…" satırı
   * yeni mesafeye göre yeniden hesaplanıyor — ve "Ölçüyü ayarla" düğmesi
   * panelde durmaya devam ediyor. Uygulama kararı kullanıcıya bırakıyor.
   */

  /* ADAY KARELERİN TUVALDEKİ KARŞILIĞI — köşelerle birebir aynı dönüşüm. */
  const adayTuval = (() => {
    if (!adayKipi || !adaylar.length || !fotoYer) return null
    const mX = tuvalBoyut.w / 2
    const mY = tuvalBoyut.h / 2
    const z = sahneYakinlik || 1
    return adaylar.map((a) => ({
      ...a,
      koseler: a.koseler.map((k) => ({
        x: mX + (fotoYer.sol + k.x * fotoYer.genislik - mX) * z,
        y: mY + (fotoYer.ust + k.y * fotoYer.yukseklik - mY) * z,
      })),
    }))
  })()

  /*
   * KÖŞEDEN AÇI VERME.
   *
   * Köşeyi serbest bırakmak tasarımın ÖLÇÜSÜNÜ bozuyordu: kullanıcı
   * yön düzeltmek isterken ekran uzayıp kısalıyordu. Artık köşe
   * hareketi bir AÇI olarak okunuyor —
   *   • sağ köşeleri sağa çekmek: yüzey sağa dönüyor,
   *   • sol köşeleri sola çekmek: sola dönüyor,
   *   • üst köşeleri yukarı çekmek: yukarıdan bakış,
   *   • alt köşeleri aşağı çekmek: aşağıdan bakış.
   * Ekranın metre ölçüsü ve oranı sabit kalıyor; yalnızca perspektif
   * değişiyor. Tuvalin tamamını sürüklemek ise ekranı taşımaya devam
   * ediyor.
   */
  /*
   * KÖŞEYİ DOĞRUDAN TAŞI.
   *
   * Tutamak nereye bırakılırsa ekranın o köşesi oraya gider; dörtgen
   * kelebek biçimine girmiyorsa (KoseSecici bunu zaten engelliyor)
   * hareket olduğu gibi kabul ediliyor. Ekranın METRE ölçüsü ve kabin
   * sayısı bundan etkilenmiyor — değişen yalnızca fotoğraftaki
   * perspektif.
   */
  const koseleriTasi = (noktalar) => {
    if (!Array.isArray(noktalar) || noktalar.length !== 4) return
    /*
     * TUTAMAK FOTOĞRAFIN DIŞINA ÇIKAMIYOR.
     *
     * Köşe fotoğrafın dışına çekilince tasarımın bir parçası mekânın
     * dışında kalıyor; orada duvar da yok, ölçü de anlamsız. Nokta daha
     * kaydedilmeden fotoğrafın dikdörtgenine sıkıştırılıyor.
     */
    if (fotoYer?.genislik > 0 && fotoYer?.yukseklik > 0) {
      noktalar = noktalar.map((k) => ({
        x: Math.max(fotoYer.sol, Math.min(fotoYer.sol + fotoYer.genislik, k.x)),
        y: Math.max(fotoYer.ust, Math.min(fotoYer.ust + fotoYer.yukseklik, k.y)),
      }))
    }
    /*
     * HANGİ DÖRTGEN DÜZENLENİYOR — HATANIN KAYNAĞI BURASIYDI.
     *
     * Katman, duvar kalibre edilmişse DUVARIN dörtgenini (duvarTuval)
     * gösteriyor; kalibre değilse tasarımın kendi dörtgenini. Oysa hareket
     * her iki durumda da TASARIMIN dörtgeniyle (koseMutlak) karşılaştırılıyor
     * ve yeni dörtgen onun köşelerinden kuruluyordu.
     *
     * İkisi ayrı dörtgen: duvar büyük, tasarım onun içinde küçük. Sonuç,
     * tek bir tutamağı bir piksel oynatınca duvarın tasarımın şekline
     * atlaması oluyordu — kullanıcının gördüğü "ufacık oynattım, her şey
     * bozuldu" tam olarak buydu.
     *
     * Artık karşılaştırma ekranda GÖSTERİLEN dörtgenle yapılıyor.
     */
    const kalibreDuvar = !!duvarOlcu && fotoYer?.genislik > 0 && fotoYer?.yukseklik > 0
    /*
     * Kayma düzeltmesi yalnızca elle dörtgen dalına ait: orada tutamaklar
     * kayma uygulanmış hâli gösteriyor ve kaydedilen değer kaymasız olmalı.
     * Duvar dalında duvarTuval'da kayma yok; çıkarmak dörtgeni kaydırırdı.
     */
    if (!kalibreDuvar) {
      noktalar = noktalar.map((k) => ({
        x: k.x - (elleKayma?.x || 0),
        y: k.y - (elleKayma?.y || 0),
      }))
    }
    const oncekiler = kalibreDuvar ? duvarTuval : elleKose || koseMutlak
    if (!oncekiler) {
      if (!kalibreDuvar) setElleKose(noktalar)
      return
    }

    /*
     * TUTULAN KÖŞE FAREYİ BİREBİR İZLİYOR.
     *
     * Burada bir süre "düzenli yamuk" kuralı vardı: tutulan köşenin aynı
     * yandaki eşi de yarı yolu gidiyor, sonra dörtgen eski ölçüsüne geri
     * ölçekleniyor ve fotoğrafa ortalanıyordu. Niyet iyiydi (kelebek şekil
     * oluşmasın) ama sonuç kullanılamazdı: tutamak elin altından kaçıyor,
     * çekilmeyen köşeler kendiliğinden oynuyor, dörtgen her harekette
     * yeniden boyutlanıyordu.
     *
     * Kural artık tek: hangi köşe tutulduysa yalnızca o gidiyor, gittiği
     * yere gidiyor. Köşelerden duvara oturtmak ancak böyle yapılabilir.
     *
     * Geriye tek bir koruma kalıyor: dörtgen kendi üstüne katlanmasın.
     * Katlanma, ardışık kenarların çapraz çarpımlarının işaret değiştirmesi
     * demektir; öyle bir hamle kabul edilmiyor ve köşe son geçerli yerinde
     * kalıyor.
     */
    let oynayan = -1
    let enBuyuk = 0.5
    for (let i = 0; i < 4; i++) {
      const d = Math.hypot(noktalar[i].x - oncekiler[i].x, noktalar[i].y - oncekiler[i].y)
      if (d > enBuyuk) {
        enBuyuk = d
        oynayan = i
      }
    }
    if (oynayan < 0) return

    const aday = oncekiler.map((k, i) => (i === oynayan ? noktalar[oynayan] : k))

    /* Dörtgen dışbükey mi: dört çapraz çarpımın da aynı işarette olması gerekir. */
    const disbukey = (k) => {
      let arti = 0
      let eksi = 0
      for (let i = 0; i < 4; i++) {
        const a = k[i]
        const b = k[(i + 1) % 4]
        const c = k[(i + 2) % 4]
        const z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
        if (z > 0) arti++
        else if (z < 0) eksi++
      }
      return arti === 0 || eksi === 0
    }

    /* Kenarlar da ölçülemeyecek kadar kısalmasın. */
    const enKisaKenar = (k) =>
      Math.min(
        ...[0, 1, 2, 3].map((i) =>
          Math.hypot(k[(i + 1) % 4].x - k[i].x, k[(i + 1) % 4].y - k[i].y),
        ),
      )

    if (!disbukey(aday) || enKisaKenar(aday) < 24) return

    /*
     * KALİBRE DUVARDA DÜZENLENEN ŞEY DUVARIN KENDİSİ.
     *
     * Dörtgen tuval pikselinde; duvar ise fotoğrafa göre oranlı saklanıyor.
     * Yakınlaştırma da geri alınıyor (bkz. duvarTuval'daki ileri yön).
     */
    if (duvarOlcu && fotoYer?.genislik > 0 && fotoYer?.yukseklik > 0) {
      const mX = tuvalBoyut.w / 2
      const mY = tuvalBoyut.h / 2
      const z = sahneYakinlik || 1
      setHedefKose(
        aday.map((k) => ({
          x: (mX + (k.x - mX) / z - fotoYer.sol) / fotoYer.genislik,
          y: (mY + (k.y - mY) / z - fotoYer.ust) / fotoYer.yukseklik,
        })),
      )
      setTaslakKutu(
        aday.map((k) => ({
          x: (mX + (k.x - mX) / z - fotoYer.sol) / fotoYer.genislik,
          y: (mY + (k.y - mY) / z - fotoYer.ust) / fotoYer.yukseklik,
        })),
      )
      return
    }
    setElleKose(aday)
  }

  /* Elle köşe seçimi ekranın kendi sınırlarını kullanır; oranı orada kullanıcı kurar. */
  /*
   * KÖŞE AYARINI SIFIRLA.
   *
   * Kullanıcı köşeleri çeke çeke içinden çıkılmaz bir şekle sokabiliyordu ve
   * geri dönüşü yoktu; tek çare bütün yerleşimi sıfırlamaktı. Bu düğme
   * yalnızca köşe ayarını bırakıyor: seçilen yüzey, ölçü ve mesafe yerinde
   * kalıyor, dörtgen o yüzeyin kendi düzgün dikdörtgenine dönüyor.
   */
  /*
   * ÖLÇEK DEĞİŞİNCE ELLE DÖRTGEN DE ONUNLA BÜYÜYÜP KÜÇÜLÜYOR.
   *
   * elleKose tuval PİKSELİ cinsinden saklanıyor. Mesafe ya da gerçek
   * genişlik değişince tasarımın piksel karşılığı değişiyor ama dörtgen
   * eski ölçekte kalıyordu; ikisi birbirini tutmayınca homografi bozuluyor
   * ve tasarım ekranı kesen dev bir yalamaya dönüyordu (kullanıcının
   * gönderdiği görüntü buydu). Dörtgen artık aynı oranda ölçekleniyor:
   * kullanıcının kurduğu açı korunuyor, yalnızca boy ölçekle birlikte
   * değişiyor.
   */
  const olcekIzi = useRef(null)
  useEffect(() => {
    const eski = olcekIzi.current
    olcekIzi.current = cizimOlcek
    if (!eski || !cizimOlcek || eski === cizimOlcek) return
    const oran = cizimOlcek / eski
    if (!(oran > 0) || Math.abs(oran - 1) < 1e-6) return
    setElleKose((onceki) => {
      if (!onceki) return onceki
      const mx = tuvalBoyut.w / 2
      const my = tuvalBoyut.h / 2
      return onceki.map((k) => ({ x: mx + (k.x - mx) * oran, y: my + (k.y - my) * oran }))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cizimOlcek])

  /*
   * TASLAK KUTUYU KUR.
   *
   * Kullanıcının yazdığı duvar ölçüsünden, fotoğrafın ortasına o oranda bir
   * dikdörtgen konuyor ve ÖLÇEK ondan türetiliyor:
   *
   *   kutu fotoğrafın %70'ini kaplıyor  →  kadraj = duvar eni ÷ 0,70
   *   mesafe = kadraj ÷ 1,11
   *
   * Yani kullanıcı duvarın kaç metre olduğunu söylediği anda sahnenin
   * ölçeği biliniyor; tahmine gerek kalmıyor. Kutu köşelerinden gerçek
   * duvara oturtuldukça ölçek daha da doğrulanıyor.
   *
   * Kutu yükseklikte fotoğrafa sığmıyorsa (çok basık/çok uzun duvar) pay
   * küçültülüyor; oran hep korunuyor.
   */
  /*
   * KUTU FOTOĞRAFA GÖRE ORANLI SAKLANIYOR (tuval pikselinde değil).
   *
   * Piksel olarak saklandığında, mesafe değişip fotoğrafın yakınlığı
   * değiştiğinde kutu yerinde kalıyor ve fotoğraf altından kayıyordu; yani
   * kullanıcının duvara oturttuğu kutu duvarı göstermez oluyordu. Oranlı
   * saklanınca kutu fotoğrafa yapışık kalıyor.
   */
  const oranTuvale = (k) => {
    const yer = fotoYer
    /* Fotoğraf yerleşimi yoksa dönüşüm yapılamaz; nokta olduğu gibi döner. */
    if (!(yer?.genislik > 0) || !(yer?.yukseklik > 0)) return k
    const z = sahneYakinlik || 1
    const mX = tuvalBoyut.w / 2
    const mY = tuvalBoyut.h / 2
    return {
      x: mX + (yer.sol + k.x * yer.genislik - mX) * z,
      y: mY + (yer.ust + k.y * yer.yukseklik - mY) * z,
    }
  }
  /*
   * FOTOĞRAFIN TUVALDEKİ DİKDÖRTGENİ.
   *
   * Tuval fotoğraftan büyük olabiliyor (en-boy oranları tutmayınca kenarlarda
   * şerit kalıyor). İşaretleme ve kutu katmanları bu sınırı kullanıyor ki
   * hiçbir şey fotoğrafın dışına taşmasın.
   */
  /*
   * FOTOĞRAFIN TUVALDEKİ DİKDÖRTGENİ.
   *
   * Aşağıdaki fotoSinir ile aynı hesap; ayrı durmasının sebebi sıra:
   * büyüteç ve yapışma işlevi ondan önce tanımlanmak zorunda (ikisi de
   * aşağıdaki işaretleyici kurulumunda kullanılıyor) ve bir const'u
   * tanımlanmadan okumak çalışma anında hata verir.
   */
  /*
   * Kaydırma tuvalin dışına çıkamıyor: yakınlaştırılmış görüntünün kenarı
   * tuvalin kenarından içeri giremez, yoksa yanda boş gri şerit kalır.
   */
  const kaydirmayiKis = (k, z) => ({
    x: Math.max(tuvalBoyut.w * (1 - z), Math.min(0, k.x)),
    y: Math.max(tuvalBoyut.h * (1 - z), Math.min(0, k.y)),
  })

  /* Tuvalin ORTASI sabit kalacak şekilde yakınlaştırır. */
  const isaretYakinlastir = (yeni) => {
    const z = Math.max(1, Math.min(4, Math.round(yeni * 2) / 2))
    if (z <= 1) {
      setIsaretZoom(1)
      setIsaretKay({ x: 0, y: 0 })
      return
    }
    const mx = tuvalBoyut.w / 2
    const my = tuvalBoyut.h / 2
    /* Ortadaki noktanın ölçeksiz karşılığı — yeni ölçekte de orada kalmalı. */
    const ox = (mx - isaretKay.x) / isaretZoom
    const oy = (my - isaretKay.y) / isaretZoom
    setIsaretZoom(z)
    setIsaretKay(kaydirmayiKis({ x: mx - ox * z, y: my - oy * z }, z))
  }

  const isaretKaydir = (dx, dy) =>
    setIsaretKay((k) => kaydirmayiKis({ x: k.x + dx, y: k.y + dy }, isaretZoom))

  const fotoSinirHam = (() => {
    if (!(fotoYer?.genislik > 0) || !(fotoYer?.yukseklik > 0)) return null
    const a = oranTuvale({ x: 0, y: 0 })
    const b = oranTuvale({ x: 1, y: 1 })
    return {
      sol: Math.min(a.x, b.x),
      ust: Math.min(a.y, b.y),
      sag: Math.max(a.x, b.x),
      alt: Math.max(a.y, b.y),
    }
  })()

  /*
   * YAPIŞMA İŞLEVİ — tuval pikseli alır, düzeltilmiş tuval pikseli verir.
   *
   * Harita küçültülmüş bir kopyadan çıkarıldığı için iki yönlü ölçek
   * çevirimi burada yapılıyor; işaretleyici fotoğrafın çözünürlüğünü
   * bilmek zorunda kalmıyor.
   *
   * ARAMA YARIÇAPI DAR TUTULUYOR (7 piksel).
   *
   * 14 pikselde yapışma fazla güçlüydü: kullanıcı kenarın biraz yanına
   * koymak istediğinde nokta en yakın güçlü geçişe kaçıyordu. Yarıçap
   * yarıya indi; bilerek yanına koymak isteyen Alt ile tamamen
   * kapatabiliyor (kart ayrıntısında yazıyor).
   */
  const kenaraYapis = (() => {
    if (!kenarHarita || !fotoSinirHam) return null
    const en = fotoSinirHam.sag - fotoSinirHam.sol
    const boy = fotoSinirHam.alt - fotoSinirHam.ust
    if (!(en > 0) || !(boy > 0)) return null
    const olcekX = kenarHarita.w / en
    const olcekY = kenarHarita.h / boy
    return (p) => {
      const b = yapisacakNokta(
        kenarHarita,
        (p.x - fotoSinirHam.sol) * olcekX,
        (p.y - fotoSinirHam.ust) * olcekY,
        7 * olcekX,
      )
      if (!b) return null
      return {
        x: fotoSinirHam.sol + (b.x / kenarHarita.w) * en,
        y: fotoSinirHam.ust + (b.y / kenarHarita.h) * boy,
      }
    }
  })()

  /* Büyüteç kaynağı: fotoğrafın adresi ve tuvaldeki dikdörtgeni. */
  const isaretFoto =
    fotoSinirHam && ozelSahne?.dosya
      ? {
          url: ozelSahne.dosya,
          sol: fotoSinirHam.sol,
          ust: fotoSinirHam.ust,
          en: fotoSinirHam.sag - fotoSinirHam.sol,
          boy: fotoSinirHam.alt - fotoSinirHam.ust,
        }
      : null

  const fotoSinir = fotoSinirHam

  /*
   * Alanın tuvaldeki dörtgeni — dört nokta tamamsa.
   *
   * BURADA DURUYOR, YUKARIDA DEĞİL: render sırasında hesaplanıyor ve
   * oranTuvale'yi okuyor. Önce yukarıda, eylemlerin yanındaydı; orada
   * oranTuvale henüz tanımlı olmadığı için uygulama "Ölçüm ile ayarla"ya
   * basılır basılmaz hata ekranına düşüyordu (TDZ).
   */
  /*
   * DÖRT KÖŞE HER ZAMAN AYNI SIRADA: sol üst, sağ üst, sağ alt, sol alt.
   *
   * Sıra tıklama sırasına bırakılmıştı. Kullanıcı köşeleri çapraz sırayla
   * tıklayınca (örneğin sol üst, sağ üst, SOL alt, sağ alt) dörtgen kendi
   * üstünden geçiyor; homografi böyle bir dörtgende tasarımı ters çeviriyor
   * ve bir şeride eziyor — "tasarım ters dönüyor, bozuluyor" denen durum.
   * Taşıma da aynı bozuk dörtgen üstünden hesaplandığı için şaşırıyordu.
   *
   * Köşeler artık ağırlık merkezine göre açıya sıralanıyor. Ekran
   * koordinatında (y aşağı) açıyı küçükten büyüğe dizmek doğrudan
   * sol üst → sağ üst → sağ alt → sol alt sırasını veriyor. Kullanıcı
   * hangi sırayla tıklarsa tıklasın sonuç aynı.
   */
  const koseleriSirala = (n) => {
    if (!Array.isArray(n) || n.length !== 4) return n
    const mx = (n[0].x + n[1].x + n[2].x + n[3].x) / 4
    const my = (n[0].y + n[1].y + n[2].y + n[3].y) / 4
    return [...n].sort((a, b) => Math.atan2(a.y - my, a.x - mx) - Math.atan2(b.y - my, b.x - mx))
  }

  /*
   * ───────────────────────────────────────────────────────────────────────
   * ALAN HESAPLARININ ÖLÇEĞİ DOĞRUDAN REFERANSTAN.
   *
   * Önce cizimOlcek kullanılıyordu (WallPreview'in bildirdiği metre başına
   * piksel). Ölçüldü: referans 300 tuval pikseli = 100 cm iken cizimOlcek
   * 229,7 px/m diyordu — yani %23 küçük. Alanın gerçek ölçüsü o oranda
   * BÜYÜK çıkıyor ve kabin sayısı şişiyordu: kullanıcının 96 x 196 cm
   * olarak işaretlediği kapı 1,92 x 4,00 m sanılıp 6 x 25 kabin kuruluyordu.
   *
   * Burada hesaplanan ölçek, işaretlerin KENDİ uzayında: referansın iki ucu
   * da alanın köşeleri de aynı oranTuvale'den geçiyor, dolayısıyla aradaki
   * her çarpan (sahne yakınlığı, fotoğrafın tuvale oturma oranı) ikisinde de
   * aynı ve sadeleşiyor. Ölçek referanstan geldiği için kullanıcının
   * işaretlediği uzunluk neyse o.
   * ───────────────────────────────────────────────────────────────────────
   */
  const alanTuval = alanNokta.length === 4 ? koseleriSirala(alanNokta.map(oranTuvale)) : null
  /* Sığdırma işlevinin kendi parametresiyle çakışmasın diye ikinci ad. */
  const alanTuvalDurum = alanTuval

  /* İki kenar tamam ve kesişiyorlar mı — kesişim de gösteriliyor. */
  const kenarKesisimi = (() => {
    const t = alanCizgi.map(oranTuvale)
    if (t.length < 4) return null
    return dogruKesisimi(t[0], t[1], t[2], t[3])
  })()

  /*
   * FOTOĞRAFIN SANTİM ÖLÇEĞİ (piksel / metre).
   *
   * Birincil kaynak referans: iki nokta ve aralarındaki gerçek santim.
   *
   * YEDEK KAYNAK işaretlenen alanın kendisi: kullanıcı dört köşeyi
   * işaretleyip gerçek en/boyu yazdıysa ölçek oradan da çıkar. Yedek,
   * referansın hiç verilmediği eski kayıtlar ve referansın henüz
   * tamamlanmadığı anlar için duruyor; olmadığında ölçek yokluğu
   * tasarımın HİÇ çizilmemesi demek oluyordu.
   */
  const alanOlcegiPxM = (() => {
    const cm = Number(String(refUzunlukCm).replace(',', '.'))
    if (refNokta.length === 2 && cm > 0) {
      const a = oranTuvale(refNokta[0])
      const b = oranTuvale(refNokta[1])
      const px = Math.hypot(b.x - a.x, b.y - a.y)
      if (px > 1) return (px / cm) * 100
    }
    if (alanTuval) {
      const enCm = Number(String(alanElleEn).replace(',', '.'))
      const boyCm = Number(String(alanElleBoy).replace(',', '.'))
      const enPx =
        (Math.hypot(alanTuval[1].x - alanTuval[0].x, alanTuval[1].y - alanTuval[0].y) +
          Math.hypot(alanTuval[2].x - alanTuval[3].x, alanTuval[2].y - alanTuval[3].y)) /
        2
      const boyPx =
        (Math.hypot(alanTuval[3].x - alanTuval[0].x, alanTuval[3].y - alanTuval[0].y) +
          Math.hypot(alanTuval[2].x - alanTuval[1].x, alanTuval[2].y - alanTuval[1].y)) /
        2
      /* İki kenarın ortalaması: perspektifte ikisi aynı ölçeği vermiyor. */
      const olcekler = []
      if (enCm > 0 && enPx > 1) olcekler.push((enPx / enCm) * 100)
      if (boyCm > 0 && boyPx > 1) olcekler.push((boyPx / boyCm) * 100)
      if (olcekler.length) return olcekler.reduce((t, x) => t + x, 0) / olcekler.length
    }
    return null
  })()


  /*
   * İŞARETLEME GEÇERLİ Mİ — içe çökmüş ya da çökük dörtgen kabul edilmiyor
   * (bkz. alanOlcu.js dortgenGecerli). Dört köşe tamamlanmadan sorulmuyor.
   */
  const alanGecerli = alanNokta.length !== 4 || !alanTuval ? true : dortgenGecerli(alanTuval)



  /*
   * ───────────────────────────────────────────────────────────────────────
   * ALANIN GERÇEK ÖLÇÜSÜ — EĞİM HESABA KATILARAK.
   *
   * Tek ölçekle (px/cm) bölmek, fotoğraf tam karşıdan çekilmemişse yanlış:
   * referans yatayda alınmışsa yatay doğru çıkıyor ama DİKEY kenar uzaklaşan
   * yüzeyde durduğu için santim başına daha az piksel ediyor ve yükseklik
   * KISA ölçülüyor. Kullanıcının 196 cm'lik kapısı 168-184 cm sanılıp 12
   * yerine 11 satır kuruluyordu.
   *
   * Oysa işaretlenen dörtgen bu bilgiyi zaten taşıyor: bir dikdörtgenin eğik
   * görüntüsü o düzlemin perspektifinin kendisi. Sentetik sahnede ölçüldü —
   * iki yönde de dönük bir yüzeyde eski yöntem yükseklikte %15-37 şaşarken
   * yeni yöntem %0,0 veriyor ve odak uzunluğunu da birebir buluyor.
   *
   * Çıkmazsa (yüzey tam karşıdan görünüyorsa) null dönüyor; orada perspektif
   * olmadığı için tek ölçekli hesap zaten doğru.
   * ───────────────────────────────────────────────────────────────────────
   */
  /*
   * ODAK: TAHMİN DEĞİL, İKİ REFERANSTAN HESAP (varsa).
   * İkinci referans yoksa eski tahmin (~65° görüş açısı) kullanılıyor.
   */
  const cozulenOdak = (() => {
    if (!alanTuval || refNokta.length !== 2 || ref2Nokta.length !== 2) return null
    const cm1 = Number(String(refUzunlukCm).replace(',', '.'))
    const cm2 = Number(String(ref2UzunlukCm).replace(',', '.'))
    if (!(cm1 > 0) || !(cm2 > 0)) return null
    if (!(fotoYer?.genislik > 0)) return null
    const asal = oranTuvale({ x: 0.5, y: 0.5 })
    return odakIkiReferanstan(
      alanTuval,
      oranTuvale(refNokta[0]),
      oranTuvale(refNokta[1]),
      cm1,
      oranTuvale(ref2Nokta[0]),
      oranTuvale(ref2Nokta[1]),
      cm2,
      asal,
      fotoYer.genislik * (sahneYakinlik || 1),
    )
  })()

  /*
   * YAZILAN GERÇEK ÖLÇÜDEN ODAK.
   *
   * Kullanıcı işaretlediği alanın gerçek EN ve BOYUNU yazdıysa, dörtgenin
   * iki kenarı birbirine dik iki bilinen uzunluk demektir — ikinci referansın
   * yaptığı işin aynısı, fazladan işaretleme olmadan. Odak buradan
   * hesaplanıyor ve artık tahmin edilmiyor.
   */
  const odakYazilandan = (() => {
    if (!alanTuval) return null
    /* sayiCm aşağıda tanımlı: burada kendi çevrimimizi yapıyoruz (TDZ). */
    const oku = (x) => {
      const n = Number(String(x).replace(',', '.'))
      return n > 0 ? n : null
    }
    const en = oku(alanElleEn)
    const boy = oku(alanElleBoy)
    if (!(en > 0) || !(boy > 0)) return null
    if (!(fotoYer?.genislik > 0)) return null
    const asal = oranTuvale({ x: 0.5, y: 0.5 })
    /* Üst kenar = en, sol kenar = boy. */
    return odakIkiReferanstan(
      alanTuval,
      alanTuval[0],
      alanTuval[1],
      en,
      alanTuval[0],
      alanTuval[3],
      boy,
      asal,
      fotoYer.genislik * (sahneYakinlik || 1),
    )
  })()

  /* Çözülen odak fotoğrafa yazılıyor: öteki alanlar da ondan yararlanıyor. */
  useEffect(() => {
    const y = cozulenOdak > 1 ? cozulenOdak : odakYazilandan > 1 ? odakYazilandan : null
    if (!(y > 1)) return
    setFotoOdak((o) => (o && Math.abs(o - y) / y < 0.001 ? o : y))
  }, [cozulenOdak, odakYazilandan])

  /*
   * EXIF ODAĞININ TUVALDEKİ KARŞILIĞI.
   *
   * f_piksel = (f35 / 36) × görüntünün piksel genişliği. Burada "görüntünün
   * genişliği" fotoğrafın TUVALDEKİ genişliği; özgün piksel genişliği
   * sadeleşiyor, çünkü ölçüm de tuval pikselinde yapılıyor.
   */
  const exifOdak =
    exif35 > 0 && fotoYer?.genislik > 0
      ? (exif35 / 36) * fotoYer.genislik * (sahneYakinlik || 1)
      : null

  /* Ölçü kesin bir odakla mı kuruluyor. */
  const odakKesin = cozulenOdak > 1 || odakYazilandan > 1 || exifOdak > 1 || fotoOdak > 1

  const alanGercek = (() => {
    if (!alanTuval || refNokta.length !== 2) return null
    const cm = Number(String(refUzunlukCm).replace(',', '.'))
    if (!(cm > 0)) return null
    const a = oranTuvale(refNokta[0])
    const b = oranTuvale(refNokta[1])
    const asal = oranTuvale({ x: 0.5, y: 0.5 })
    /*
     * Odak sırası: ikinci referanstan > yazılan ölçüden > fotoğrafın daha
     * önce öğrenilmiş odağı > tahmin.
     */
    const odak =
      cozulenOdak > 1
        ? cozulenOdak
        : odakYazilandan > 1
          ? odakYazilandan
          : exifOdak > 1
            ? exifOdak
            : fotoOdak > 1
              ? fotoOdak
              : fotoYer?.genislik > 0
                ? fotoYer.genislik * (sahneYakinlik || 1) * 0.785
                : 0
    return dortgenGercekOlcu(alanTuval, a, b, cm, asal, odak)
  })()

  /*
   * BİR DÖRTGENİN GERÇEK ÖLÇÜSÜ (cm).
   *
   * İşaretlenen dört köşe duvarın DÜZLEMİNİ veriyor, tasarımın boyunu
   * değil. Düzlemin gerçek ölçüsü perspektiften çıkıyor: iki kaçış
   * noktası, dik açı varsayımı ve asal nokta fotoğrafın ortası
   * (bkz. alanOlcu.js → dortgenGercekOlcu). Metre karşılığı referans
   * çizgisinden geliyor; referans da aynı düzlem üzerinde ölçülüyor.
   *
   * Yüzey neredeyse karşıdan görünüyorsa perspektif çözümü yok; orada
   * piksel oranı yeterli (ölçek referanstan: alanOlcegiPxM).
   */
  /* Nokta dörtgenin içinde mi: dört kenarın da aynı yanında mı. */
  const noktaDortgende = (p, k) => {
    let arti = false
    let eksi = false
    for (let i = 0; i < 4; i++) {
      const a = k[i]
      const b = k[(i + 1) % 4]
      const c = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
      if (c > 1e-6) arti = true
      if (c < -1e-6) eksi = true
      if (arti && eksi) return false
    }
    return true
  }

  /*
   * ÖLÇÜSÜ GİRİLMİŞ DUVARDAN ÖLÇÜ — en kesin yol.
   *
   * Dörtgenin dört köşesi de bir duvarın içindeyse o duvarın kendi
   * dönüşümüyle metreye çevriliyor. Referans devreye hiç girmiyor:
   * ölçek duvarın kendi en/boyundan geliyor, yani o duvar için kesin.
   *
   * Birden çok duvar varsa SON girilen kazanıyor (listenin sonundan
   * geriye bakılıyor): kullanıcı bir duvarı yeniden ölçtüyse kastettiği
   * yeni ölçüdür.
   */
  const duvardanOlcuCm = (koseler) => {
    for (let i = duvarlar.length - 1; i >= 0; i--) {
      const d = duvarlar[i]
      if (!Array.isArray(d?.kose) || d.kose.length !== 4) continue
      const k = d.kose.map(oranTuvale)
      if (!koseler.every((p) => noktaDortgende(p, k))) continue
      const dunya = duvarDunyasi(k, d.enM, d.boyM)
      if (!dunya) continue
      const m = koseler.map((p) => dunya.geri(p.x, p.y))
      if (m.some((q) => !q)) continue
      const uz = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
      const enM = (uz(m[0], m[1]) + uz(m[3], m[2])) / 2
      const boyM = (uz(m[0], m[3]) + uz(m[1], m[2])) / 2
      if (enM > 0 && boyM > 0) return { enCm: enM * 100, boyCm: boyM * 100 }
    }
    return null
  }

  const dortgenOlcusuCm = (koseler) => {
    if (!Array.isArray(koseler) || koseler.length !== 4) return null
    /* Ölçüsü girilmiş bir duvarın içindeyse orası kesin; referansa gerek yok. */
    const duvardan = duvardanOlcuCm(koseler)
    if (duvardan) return duvardan
    const cm = Number(String(refUzunlukCm).replace(',', '.'))
    if (refNokta.length === 2 && cm > 0) {
      const a = oranTuvale(refNokta[0])
      const b = oranTuvale(refNokta[1])
      const asal = oranTuvale({ x: 0.5, y: 0.5 })
      const odak =
        cozulenOdak > 1
          ? cozulenOdak
          : odakYazilandan > 1
            ? odakYazilandan
            : exifOdak > 1
              ? exifOdak
              : fotoOdak > 1
                ? fotoOdak
                : fotoYer?.genislik > 0
                  ? fotoYer.genislik * (sahneYakinlik || 1) * 0.785
                  : 0
      const g = dortgenGercekOlcu(koseler, a, b, cm, asal, odak)
      if (g?.enCm > 0 && g?.boyCm > 0) return { enCm: g.enCm, boyCm: g.boyCm }
    }
    /*
     * BURAYA DÜŞMEK "ÖLÇÜ YAKLAŞIK" DEMEK.
     *
     * Perspektifi hesaba katan yol iki durumda sonuç vermiyor: yüzey tam
     * karşıdan görünüyor (orada düz hesap zaten DOĞRU) ya da referans bu
     * yüzeyde değil (bkz. alanOlcu.js → referans düzlem denetimi).
     * İkincisinde düz hesap eğimi saymadığı için şaşıyor; sayı makul ama
     * kesin değil. Bayrak, kullanıcıya bunu söyleyebilmek için.
     */
    const olcekPxM = alanOlcegiPxM || cizimOlcek
    if (!(olcekPxM > 0)) return null
    const uzak = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
    const enPx = (uzak(koseler[0], koseler[1]) + uzak(koseler[3], koseler[2])) / 2
    const boyPx = (uzak(koseler[0], koseler[3]) + uzak(koseler[1], koseler[2])) / 2
    if (!(enPx > 1) || !(boyPx > 1)) return null
    return { enCm: (enPx / olcekPxM) * 100, boyCm: (boyPx / olcekPxM) * 100, yaklasik: true }
  }

  /*
   * ───────────────────────────────────────────────────────────────────────
   * İŞARETLENEN DÖRTGENİN DURUŞU — yaw, eğim ve düzlem içi dönme.
   *
   * Dört köşe duvarın yalnızca ölçüsünü değil DÜZLEMİNİ de veriyor. 3B
   * katman o düzlemi üç açıyla kuruyor (bkz. FotoYerlesim3D: dışta
   * rotate(donme), içte rotateX(-egim) rotateY(yaw)); burada perspektif
   * çözümünden gelen yüzey doğrultuları o üç açıya çevriliyor.
   *
   * KAMERA KOORDİNATINDAN CSS'E. Çözüm x sağa, y aşağı, z İLERİ (sahneye
   * doğru) veriyor; CSS'te z İZLEYİCİYE doğru, yani z'nin işareti dönüyor.
   * Zincir M = Rz(donme)·Rx(-egim)·Ry(yaw) açılınca üç açı doğrudan çıkıyor:
   *
   *   egim  = asin(dikey.z)                  (aşağı yön sahneye gidiyorsa +)
   *   yaw   = asin(yatay.z / cos(egim))      (sağ yön sahneye gidiyorsa +)
   *   donme = atan2(-dikey.x, dikey.y)       (düzlem içi çevirme)
   *
   * Karşıdan çekilmiş fotoğrafta yüzeyin kaçış noktası yok, çözüm de yok:
   * orada açı aramanın anlamı kalmıyor, yalnızca kenarın görüntüdeki
   * eğimi (dönme) yazılıyor.
   *
   * BU PERSPEKTİFİN BİREBİR KOPYASI DEĞİL. Tarayıcının sahte kamerası
   * tasarımdan çok daha uzakta duruyor (bkz. FotoYerlesim3D → uzak), yani
   * kenarların birbirine göre daralması fotoğraftaki kadar sert olmuyor.
   * Taşınan şey yüzeyin DURUŞU: tasarım duvarla aynı yöne bakıyor.
   * ───────────────────────────────────────────────────────────────────────
   */
  const dortgenDurusu = (koseler) => {
    if (!Array.isArray(koseler) || koseler.length !== 4) return null
    const vx = (koseler[1].x - koseler[0].x + koseler[2].x - koseler[3].x) / 2
    const vy = (koseler[1].y - koseler[0].y + koseler[2].y - koseler[3].y) / 2
    /* Çözüm çıkmazsa duvar karşıdan görünüyor: yalnızca düzlem içi eğim. */
    const duz = { yaw: 0, egim: 0, donme: (Math.atan2(vy, vx) * 180) / Math.PI }
    const cm = Number(String(refUzunlukCm).replace(',', '.'))
    if (refNokta.length !== 2 || !(cm > 0)) return duz
    const a = oranTuvale(refNokta[0])
    const b = oranTuvale(refNokta[1])
    const asal = oranTuvale({ x: 0.5, y: 0.5 })
    const odak =
      cozulenOdak > 1
        ? cozulenOdak
        : odakYazilandan > 1
          ? odakYazilandan
          : exifOdak > 1
            ? exifOdak
            : fotoOdak > 1
              ? fotoOdak
              : fotoYer?.genislik > 0
                ? fotoYer.genislik * (sahneYakinlik || 1) * 0.785
                : 0
    const g = dortgenGercekOlcu(koseler, a, b, cm, asal, odak)
    if (!g?.yatay || !g?.dikey) return duz
    const kis = (x) => Math.min(1, Math.max(-1, x))
    const derece = (r) => (r * 180) / Math.PI
    const egimR = Math.asin(kis(g.dikey.z))
    const kosEgim = Math.cos(egimR)
    const yawR = kosEgim > 1e-6 ? Math.asin(kis(g.yatay.z / kosEgim)) : 0
    /*
     * SINIR 70°. Ötesi fotoğrafta neredeyse kenardan bakmak demek: tasarım
     * ince bir çizgiye iniyor ve birkaç piksellik işaretleme hatası açıyı
     * uçuruyor. Kullanıcı isterse sürükleyerek daha ileri gidebiliyor.
     */
    const sinirla = (d) => Math.min(70, Math.max(-70, d))
    return {
      yaw: sinirla(derece(yawR)),
      egim: sinirla(derece(egimR)),
      donme: derece(Math.atan2(-g.dikey.x, g.dikey.y)),
    }
  }

  const sayiCm = (x) => {
    const n = Number(String(x).replace(',', '.'))
    return n > 0 ? n : null
  }

  /*
   * ALANIN ETKİN ÖLÇÜSÜ — hesapların tamamı buna bakıyor.
   * Elle yazılan değer ölçüleni eziyor; yalnız biri yazılmışsa öteki
   * ölçülen kalıyor.
   */
  /*
   * ALANIN ÖLÇÜLEN BOYU — perspektif hesabı çıkmazsa tek ölçekli hesap.
   *
   * Panelde hiçbir şey yazmıyordu: alan tam dikdörtgen işaretlenince (kapı
   * karşıdan çekilmişse olağan durum) kaçış noktaları sonsuza gidiyor,
   * perspektif hesabı null dönüyor ve yazdıracak değer kalmıyordu. Oysa
   * orada tek ölçekli hesap zaten doğru; gösterilecek bir sayı hep var.
   */
  /*
   * CANLI ÖLÇÜ — köşe sürüklenirken büyütecin altında yazıyor.
   *
   * Ölçü kartta zaten güncelleniyordu ama kullanıcı sürüklerken gözü
   * fotoğrafta; panele bakmak için sürüklemeyi bırakmak gerekiyordu.
   * (alanOlculenCm hemen aşağıda; metin onu okuduğu için orada kuruluyor.)
   */
  const alanOlculenCm = (() => {
    if (alanGercek) return { enCm: alanGercek.enCm, boyCm: alanGercek.boyCm }
    if (!alanTuval || !(alanOlcegiPxM > 0)) return null
    const enPx =
      (Math.hypot(alanTuval[1].x - alanTuval[0].x, alanTuval[1].y - alanTuval[0].y) +
        Math.hypot(alanTuval[2].x - alanTuval[3].x, alanTuval[2].y - alanTuval[3].y)) /
      2
    const boyPx =
      (Math.hypot(alanTuval[3].x - alanTuval[0].x, alanTuval[3].y - alanTuval[0].y) +
        Math.hypot(alanTuval[2].x - alanTuval[1].x, alanTuval[2].y - alanTuval[1].y)) /
      2
    if (!(enPx > 1) || !(boyPx > 1)) return null
    return { enCm: (enPx / alanOlcegiPxM) * 100, boyCm: (boyPx / alanOlcegiPxM) * 100 }
  })()

  const alanEtkinCm = (() => {
    const olculenEn = alanOlculenCm?.enCm ?? null
    const olculenBoy = alanOlculenCm?.boyCm ?? null
    const en = sayiCm(alanElleEn) ?? olculenEn
    const boy = sayiCm(alanElleBoy) ?? olculenBoy
    return en > 0 && boy > 0 ? { enCm: en, boyCm: boy } : null
  })()

  /*
   * ÖLÇÜ ELLE YAZILDIYSA ZATEN KESİN — ODAĞA GEREK YOK.
   *
   * "Tasarımı ölçüye sığdır" odak çözülmeden açılmıyordu. Odak, fotoğraftan
   * SANTİM çıkarmak için gerekiyor; kullanıcı alanın gerçek en/boyunu
   * kendisi yazdıysa o santim zaten elimizde ve sığdırma hesabı da onu
   * kullanıyor (bkz. tasarimiAlanaSigdir → alanEtkinCm).
   *
   * Belirtisi: "Belirli bir alanım var" yolunda — ki orada ölçü HER ZAMAN
   * elle yazılıyor ve referans hiç sorulmuyor — sığdır düğmesi karşıdan
   * çekilmiş fotoğraflarda hiç çıkmıyordu. Karşıdan çekilen bir duvarda
   * kaçış noktaları sonsuzda olduğu için odak o kareden matematiksel
   * olarak çıkmaz; oysa ölçü biliniyor.
   */
  const alanOlcusuYazildi = sayiCm(alanElleEn) > 0 && sayiCm(alanElleBoy) > 0

  /*
   * ───────────────────────────────────────────────────────────────────────
   * TASARIMIN ÖLÇÜSÜ DEĞİŞİNCE ÇİZİM DE DEĞİŞİYOR.
   *
   * Alan işaretlendikten sonra ekrandaki dörtgen bir kez yazılıp öylece
   * kalıyordu. Sol panelden sütun/satır değiştirmek tasarımın gerçek
   * ölçüsünü değiştiriyor ama ekranda hiçbir şey olmuyordu.
   *
   * Artık alan duruyorken dörtgen, tasarımın o anki gerçek ölçüsünden ve
   * alan içindeki yerinden yeniden kuruluyor. Sürükleme de aynı yerden
   * besleniyor, dolayısıyla ikisi çakışmıyor.
   *
   * BURADA DURUYOR, YUKARIDA DEĞİL. Bağımlılık dizisi RENDER sırasında
   * okunuyor; etki yukarıdayken dizideki alanOlcegiPxM henüz tanımlı
   * olmuyor ve uygulama açılır açılmaz hata ekranına düşüyordu (TDZ).
   * ───────────────────────────────────────────────────────────────────────
   */
  useEffect(() => {
    if (alanNokta.length !== 4 || alanKipi) return
    /*
     * Gruplu bir üyenin yeri GRUPTAN geliyor; alanından yeniden kurmak
     * dikişi açardı (bkz. aktifGrupKose).
     */
    if (grup && aktifEkranId && grup.uyeler?.includes(aktifEkranId) && grup.uyeler[0] !== aktifEkranId) return
    if (!(alanOlcegiPxM || cizimOlcek) || !(tasarimWm > 0) || !(tasarimHm > 0)) return
    const k = alanNokta.map(oranTuvale)
    const sirali = koseleriSirala(k)
    const n = alanaYerlestir(sirali, alanKonum.u, alanKonum.v, alanOlcek)
    if (n) elleKoseyeYaz(n)
    /* elleKose'yi bu etki yazıyor; bağımlılığa koymak döngü olurdu. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
    /* Elle yazilan olcu de cizimi etkiliyor: yazar yazmaz yansisin. */
  }, [
    tasarimWm,
    tasarimHm,
    cizimOlcek,
    alanOlcegiPxM,
    alanElleEn,
    alanElleBoy,
    alanNokta,
    alanKipi,
    alanKonum.u,
    alanKonum.v,
  ])

  const tuvalOrana = (k) => {
    const yer = fotoYer
    if (!(yer?.genislik > 0) || !(yer?.yukseklik > 0)) return k
    const z = sahneYakinlik || 1
    const mX = tuvalBoyut.w / 2
    const mY = tuvalBoyut.h / 2
    return {
      x: (mX + (k.x - mX) / z - yer.sol) / yer.genislik,
      y: (mY + (k.y - mY) / z - yer.ust) / yer.yukseklik,
    }
  }

  /*
   * KUTU OYNATILDIKÇA ÖLÇEK YENİDEN HESAPLANIYOR.
   *
   * Kullanıcı kutuyu gerçek duvarın üstüne oturtuyor. O anda iki şey
   * biliniyor: duvarın GERÇEK eni (kullanıcı yazdı) ve fotoğrafta kapladığı
   * PAY (kutunun genişliği). İkisinden kadraj, kadrajdan da mesafe çıkıyor:
   *
   *   kadraj = duvar eni ÷ kutunun genişlik payı
   *   mesafe = kadraj ÷ 1,11
   *
   * Böylece kullanıcının girdiği ölçü gerçekten geçerli oluyor: kutuyu
   * duvara oturttuğu anda sahnenin ölçeği ona göre kalibre ediliyor.
   */
  /*
   * KUTU FOTOĞRAFIN DIŞINA ÇIKMIYOR.
   *
   * Kutu fotoğrafa göre ORANLI saklanıyor: 0 ile 1 arası fotoğrafın içi,
   * dışı fotoğrafın dışı. Kullanıcı kutuyu kenardan dışarı sürüklediğinde
   * dörtgen olduğu gibi geri kaydırılıyor — şekli ve ölçüsü bozulmuyor,
   * yalnızca yeri düzeltiliyor.
   *
   * Kutu fotoğraftan büyükse (girilen duvar o mesafeye sığmıyorsa) kırpmak
   * yanlış olur: o zaman ortalanıyor ve sebep zaten uyarı olarak yazılı.
   */
  /*
   * TASARIMI DUVARA TAM SIĞDIR.
   *
   * Duvarın gerçek ölçüsü biliniyor (pop-up'ta girildi). Ekran kabinlerden
   * oluştuğu için duvara TAM oturması ancak tam sayıda kabinle mümkün:
   * duvara sığan en çok sütun ve satır alınıyor, artan birkaç santim boş
   * kalıyor. Kabin ölçüsü ekranın yönüne göre (yatay/dikey) değiştiği için
   * hesap cwM/chM üzerinden yapılıyor.
   */
  /*
   * TASARIMI KUTUYA YERLEŞTİR.
   *
   * Tasarımı kutunun içine fareyle oturtmak zordu: kutu küçükse hedef birkaç
   * piksel ve her denemede kayıyordu. Oysa doğru yer zaten hesaplanabiliyor —
   * sürükleme kayması sıfırken tasarım kutunun TAM ORTASINA düşüyor
   * (bkz. ortaX/ortaY). Düğme yalnızca o kaymayı sıfırlıyor.
   *
   * Ölçüler eşitse ortalamak = tam oturmak; değilse kutunun ortasında
   * duruyor, taşan kısım da taramayla işaretli kalıyor.
   */
  const tasarimiKutuyaYerlestir = () => {
    if (!duvarOlcu) return
    mekaniOrtala()
    /*
     * BURADA MESAJ BIRAKILMIYOR.
     *
     * Düğme bir ara sonucu ozelUyari'ya yazıyordu: "Tasarım kutuya tam
     * oturdu." Sorun, o cümlenin BASILDIĞI ANIN fotoğrafı olması — kullanıcı
     * sonra kutuyu 96 × 192'den 106 × 224'e çıkarıyor, tasarım artık kutudan
     * küçük kalıyor ama ekranda hâlâ "tam oturdu" yazıyor. Doğru çizim ile
     * yanlış yazı yan yana durunca hangisine inanacağı belirsizleşiyordu.
     *
     * Yerine aşağıda CANLI bir karşılaştırma satırı var: iki ölçüyü o anki
     * değerleriyle yazıyor, dolayısıyla eskiyemiyor.
     */
  }

  /*
   * SIĞDIR MESAJI SÜTUN/SATIR DEĞİŞİNCE DÜŞÜYOR.
   *
   * O cümle bir EYLEMİN sonucu; kullanıcı sonrasında kabin sayısını
   * değiştirdiğinde artık doğru değil. Eskimiş bir cümleyi ekranda tutmak,
   * hiç yazmamaktan kötü.
   */
  useEffect(() => {
    setOzelUyari(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cols, rows, olcuKutu])

  const tasarimiDuvaraSigdir = () => {
    if (!duvarOlcu) return
    /*
     * YÖN DE SEÇİLİYOR — EN ÇOK LED HANGİSİNDEYSE O.
     *
     * Düğme hesabı o anki yönün kabin ölçüsüyle (cwM/chM) yapıyordu, yani
     * kabini yan çevirmeyi hiç denemiyordu. Yatay varsayılan olduğu için
     * sonuç hep yatay çıkıyordu; dikey dizilim duvara daha çok kabin
     * sığdırıyor olsa bile.
     *
     * Artık iki yön de hesaplanıp LED sayısı fazla olan seçiliyor. Eşitlikte
     * yatay kalıyor: kabin döndüğünde LED sayısı değişmez, yalnızca yer
     * değiştirir, bu yüzden iki dizilim sık sık birebir aynı çıkıyor ve
     * eşitlik bir üstünlük sayılmıyor (aynı kural yüzey önerisinde de var).
     */
    /* Burada da ham model: yatay/dikey mutlak kalsın (bkz. tasarimiAlanaSigdir). */
    const m = selectedModel || previewModel
    /*
     * GRUP BİR BÜTÜN OLARAK SIĞIYOR.
     *
     * Hesap duvarın TAMAMINI eldeki ekrana veriyordu; gruptaki öteki
     * ekranlar yokmuş gibi davranıp duvarı birlikte aşıyorlardı.
     * Ötekilerin gerçek eni düşülüyor, kalan yer bu ekranın.
     */
    const kalanWm = Math.max(0, duvarOlcu.wm - digerlerininEni)
    const secenek = yerlesimSecenekleri(m, kalanWm > 0.01 ? kalanWm : duvarOlcu.wm, duvarOlcu.hm)
    if (!secenek) return
    const { yatay, dikey } = secenek
    const dikeySec = !yatay && !!dikey /* LED varsayılanı yatay; dikey yalnızca kartta seçilince */
    const kazanan = dikeySec ? dikey : yatay
    /* Kazanan yönün kabin ölçüsü: dikeyde kabin yan yatıyor. */
    const cwM2 = ((dikeySec ? m.heightMm : m.widthMm) || 500) / 1000
    const chM2 = ((dikeySec ? m.widthMm : m.heightMm) || 500) / 1000
    const c = kazanan.cols
    const r = kazanan.rows
    setOrientation(dikeySec ? 'portrait' : 'landscape')
    setCols(c)
    setRows(r)
    /* Duvar ölçüsüne dokunulmuyor: yalnızca kullanıcı değiştirir. */
    /*
     * SONUCU SÖYLE.
     *
     * Duvar bir kabinden küçükse hesap zaten 1 × 1 çıkıyor ve ekranda
     * hiçbir şey değişmiyordu; kullanıcı düğmenin bozuk olduğunu sanıyordu.
     * Değişsin değişmesin sonuç yazılıyor.
     */
    const ayni = c === cols && r === rows
    setOzelUyari(
      (ayni ? t('scene.fitWallSame') : t('scene.fitWallDone')) +
        ' ' +
        c +
        ' × ' +
        r +
        ' ' +
        t('scene.cabinets') +
        ' (' +
        (c * cwM2).toFixed(2).replace('.', ',') +
        ' × ' +
        (r * chM2).toFixed(2).replace('.', ',') +
        ' m)',
    )
  }

  /*
   * ÖLÇEK FOTOĞRAFTAN GELİYOR, MESAFE TAHMİNİNDEN DEĞİL.
   *
   * Eskiden kutunun büyüklüğü girilen mesafeden hesaplanıyordu
   * (kadraj = mesafe × 1,11). Bu, her kameranın görüş açısını aynı sayan bir
   * TAHMİNDİ ve gerçek ölçümde tutmadı: fotoğrafın neredeyse tamamını
   * kaplayan 0,36 m'lik bir dizüstü ekranı için kutu fotoğrafın %65'inde
   * kalıyordu. Aynı mesafeden çekilen iki fotoğraf, lens değişince bambaşka
   * genişlikleri kapsar; mesafeden ölçek çıkarmak baştan yanlıştı.
   *
   * KUTU KALİBRASYONDUR; METRE ONUN NE ANLAMA GELDİĞİNİ SÖYLER.
   *
   * Burada uzun süre bir hata vardı: duvarın metre değeri her değiştiğinde
   * kutu yeniden kuruluyordu. Oysa kutu, fotoğraftaki duvarın DÖRT KÖŞESİ —
   * duvarın kaç metre olduğunu yazmak o köşeleri oynatmamalı, yalnızca o
   * dörtgenin kaç metre ettiğini değiştirmeli.
   *
   * Belirtisi şuydu: fotoğrafın tamamı kullanıcının ekranıyken kutuyu
   * fotoğrafa oturtmak için gerçek ölçü yerine uydurma bir ölçü (0,55 × 0,34)
   * yazmak gerekiyordu.
   *
   * Artık tetikleyene göre ayrışıyor:
   *
   *   ilk kurulum    → kutu fotoğrafın tamamını kaplar, MESAFE ondan hesaplanır
   *   ölçü değişti   → kutu YERİNDE kalır, yalnızca ölçeği değişir
   *   mesafe girildi → kutu o mesafeden görünen kadraja göre yeniden kurulur
   *   kutu oynatıldı → mesafe kutudan yeniden hesaplanır
   *
   * İLK KURULUMDA ÖLÇÜ KAZANIYOR. Pop-up'ta en/boy ve mesafe aynı anda
   * giriliyordu ve ikisi birbiriyle çelişebiliyordu: fotoğrafın tamamı
   * 0,355 m iken mesafeye 0,5 yazılınca kadraj 0,555 m sayılıyor ve duvar
   * karenin ancak %64'ünü kaplıyordu — kullanıcının "kutu küçük duruyor"
   * dediği durum tam buydu. Fotoğraftaki duvarın ne kadarını kapladığını
   * bilen tek şey kullanıcının kendisi; o da kutuyu sürükleyerek söylüyor.
   * Bu yüzden ilk kutu her zaman fotoğrafın tamamı ve mesafe ondan çıkıyor.
   *
   * @param {'ilk'|'olcu'|'mesafe'} kaynak değişikliği hangi alan tetikledi
   */
  /*
   * SOL PANELDEKİ DUVAR = TASLAK KUTU.
   *
   * Sol paneldeki "Duvar" alanı kabin sayısının üst sınırını belirliyor
   * (colsMax / rowsMax). Fotoğraflı mekânda varsayılan 1 × 1 m kalıyor ve
   * kullanıcının taslak kutuyla tanıttığı gerçek duvardan habersiz oluyordu:
   * duvar 4 metre olsa bile sütun sayısı 3'te takılıyordu.
   *
   * Kalibrasyon tamamlandığında ikisi eşitleniyor — duvar neyse ekranın
   * sığabileceği alan da o.
   */
  /*
   * BURADA duvariEsitle VARDI VE KALDIRILDI.
   *
   * Ölçü kutusunun santimetresini sol panelin duvar metresine yazıyordu.
   * Varlık sebebi, duvar ölçüsünden gelen sütun/satır üst sınırını (colsMax)
   * büyütmekti; o sınır artık duvardan gelmiyor, dolayısıyla işlevsiz kaldı.
   *
   * Kaldırılma gerekçesi işsizlikten de öte: sol paneldeki duvarın kutuyu
   * takip etmesi, ikisinin AYNI ŞEY olduğu izlenimi veriyordu. Üçü ayrı:
   *   ölçü kutusu  -> fotoğraftaki yerleşim alanı (cm)
   *   tasarım      -> cols × cwM, rows × chM
   *   sol panel duvarı -> fotoğrafsız önizlemedeki duvar (m)
   */

  /*
   * KUTUYA TIKLANDI: TASARIM İÇİNE YERLEŞİYOR.
   *
   * Kutu tuval pikselinde; hedef yüzey ise fotoğrafa göre oranlı. Aynı
   * eşlemenin tersi uygulanıyor. Kutu bundan sonra ekranda durmuyor —
   * görevi bitti, duvarı tanıttı.
   */
  /*
   * SAHNE DEĞİŞİNCE KUTU KALMIYOR — AMA GERİ DÖNÜNCE GERİ GELİYOR.
   *
   * Kutu yalnızca kullanıcının kendi fotoğrafına ait; başka bir mekâna
   * geçilince ekranda asılı kalması, oraya ait olmayan bir duvarı göstermek
   * demek. Bu yüzden siliniyordu.
   *
   * Ama yalnızca SİLİNİYORDU. Mekânı "Kapalı" yapıp sonra fotoğrafa geri
   * dönen kullanıcı yarım bir durumla kalıyordu: referans ve ölçü kutusunun
   * santimetresi panelde hâlâ yazıyor (onlar silinmiyor), oysa kutunun
   * dörtgeni ve duvar ölçüsü gitmiş oluyor. Duvar ölçüsü olmayınca tasarım
   * duvarın koordinat sisteminden değil, çekim mesafesinden ölçekleniyor ve
   * fotoğrafın ortasında minicik kalıyordu.
   *
   * Çözüm: silmeden önce bir kopya alınıyor, fotoğrafa dönüldüğünde geri
   * konuyor. Yeni bir fotoğraf yüklenirse kopya da düşüyor (bkz. fotoğraf
   * yükleme dalındaki kutuYedek temizliği) — çünkü o kutu o fotoğrafa aitti.
   */
  useEffect(() => {
    if (scene !== 'ozel' || !ozelSahne) {
      if (taslakKutu || duvarOlcu) kutuYedek.current = { taslak: taslakKutu, olcu: duvarOlcu }
      setTaslakKutu(null)
      setDuvarOlcu(null)
      return
    }
    if (!taslakKutu && kutuYedek.current) {
      setTaslakKutu(kutuYedek.current.taslak)
      setDuvarOlcu(kutuYedek.current.olcu)
      kutuYedek.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, ozelSahne])

  /*
   * KUTUYA TIKLAMAK = 'DUVARI BULDUM, BİTİR'.
   *
   * Tasarım zaten kutunun içinde; tıklamak yalnızca kutuyu ekrandan
   * kaldırıyor. Duvarın ölçüsü saklı kaldığı için sığma denetimi çalışmaya
   * devam ediyor.
   */
  /*
   * ÖLÇÜ KUTUSU → ÇİZİM.
   *
   * Kutunun GERÇEK ölçüsü duvar ölçüsü olarak veriliyor; tasarım bu ölçüyle
   * karşılaştırılarak kutunun içine oturuyor (bkz. koseTuval). Kutunun
   * fotoğraftaki dörtgeni (hedefKose) kullanıcının çizdiği şekildir ve
   * fiziksel bir ölçüm iddiası taşımaz.
   */
  /*
   * DEĞİŞMEZLİK — BURAYA KABİN SAYISI YAZILMAZ.
   *
   * Kutu, tasarımı BARINDIRIR; tasarım kutudan TÜREMEZ. Bu effect'e asla
   * setCols/setRows eklenmemeli ve tasarımın fiziksel ölçüsü (cols × cwM,
   * rows × chM) kutu ölçüsünden okunmamalı.
   *
   * Fotoğraf kutusu kabin sayısını değiştirmez. Sol paneldeki duvar ölçüsü
   * ayrıdır: ekran oraya sığar. Bu effect'e setCols yazılmaz.
   */
  useEffect(() => {
    if (!olcuKutu) return
    setDuvarOlcu({ wm: olcuKutu.enCm / 100, hm: olcuKutu.boyCm / 100 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [olcuKutu])

  /** Girilen santimetreyi okur; geçersizse mesaj yazıp null döner. */
  /*
   * SANTİM METRE SANILDI MI?
   *
   * Alan SANTİMETRE isteniyor ama soldaki "Duvar" bölümü METRE ile çalışıyor;
   * kullanıcı oradan okuyup 0,96 × 1,91 yazabiliyor. Alt sınır 0,5 cm olduğu
   * için bu kabul ediliyordu ve sonuç yaklaşık 1 SANTİMLİK bir ölçü kutusuydu:
   * ekranda 7 piksel, yani tutulup taşınamayan bir nokta. Tasarım da o kutudan
   * yüz kat büyük kaldığı için her yer taşma taramasına dönüyordu.
   *
   * En küçük kabin 160 mm; bundan küçük bir yerleşim alanı hiçbir kurulumda
   * işe yaramaz. Sessizce düzeltmiyoruz — metreyi santime çevirmek kullanıcının
   * kararı — ama ne yazması gerektiğini söylüyoruz.
   */
  const EN_AZ_KUTU_CM = 5

  const kutuOlcusuOku = () => {
    const en = Number(String(kutuEn).replace(',', '.'))
    const boy = Number(String(kutuBoy).replace(',', '.'))
    if (!(en > 0) || !(boy > 0)) {
      setKutuMesaj(t('ref.hata.olcuYok'))
      return null
    }
    if (en < EN_AZ_KUTU_CM || boy < EN_AZ_KUTU_CM) {
      setKutuMesaj(
        t('ref2.olcuCokKucuk') +
          ' ' +
          Math.round(en * 100) +
          ' × ' +
          Math.round(boy * 100) +
          ' cm',
      )
      return null
    }
    return { en, boy }
  }

  /*
   * REFERANSTAN ÖLÇEK.
   *
   * Zincirin her halkası ayrı ayrı null olabiliyor ve olduğunda sonuç da null:
   * eksik veri hiçbir yerde varsayılanla doldurulmuyor, tahmin üretilmiyor.
   */
  const refOlcek = useMemo(
    () =>
      referansOlcek(
        refNokta[0],
        refNokta[1],
        refUzunlukCm,
        ozelSahne?.kaynak?.w,
        ozelSahne?.kaynak?.h,
      ),
    [refNokta, refUzunlukCm, ozelSahne],
  )
  const refPxCm = refOlcek?.pxPerCm || null
  /*
   * DÜZLEM — yalnızca dört köşe kipinde.
   *
   * Varsa ölçek artık tek bir sayı değil: px/cm düzlemin her yerinde
   * farklı ve bu doğru olan. Kutu dünyada santim cinsinden kurulup
   * homografiyle fotoğrafa düşürülüyor.
   */
  const refDuzlem = useMemo(
    () =>
      refTur === 'dortgen'
        ? referansDuzlemi(refNokta, refUzunlukCm, refBoyCm, ozelSahne?.kaynak?.w, ozelSahne?.kaynak?.h)
        : null,
    [refTur, refNokta, refUzunlukCm, refBoyCm, ozelSahne],
  )

  /* Referans çizgisinin görseldeki eğimi — yalnızca düzlem içi dönme. */
  const refAci = useMemo(
    () => referansAcisi(refNokta[0], refNokta[1], ozelSahne?.kaynak?.w, ozelSahne?.kaynak?.h),
    [refNokta, ozelSahne],
  )
  /* Kutu ancak referans kurulduktan sonra oluşturulabiliyor. */
  const kutuKurulabilir = !!((refPxCm || refDuzlem) && ozelSahne?.kaynak?.w > 0)

  /*
   * 3B YERLEŞİMİN ÖLÇEĞİ — REFERANSTAN, KİLİTLİ.
   *
   * refPxCm fotoğrafın KENDİ pikselinde px/cm veriyor. Fotoğraf tuvale
   * başka bir ölçekte çiziliyor (fotoYer) ve sahne ayrıca
   * yakınlaştırılabiliyor (sahneYakinlik); üçü çarpılınca tuval
   * pikselinde metre karşılığı çıkıyor. Kullanıcıya büyütme/küçültme
   * verilmiyor: tasarım fotoğrafta her zaman gerçek boyutunda duruyor.
   */
  /* Fotoğrafın tuvalde görünen kısmı (ilk yerleşim bunun içinde). */
  const yer3dFoto = (() => {
    const tw = tuvalBoyut?.w || 0
    const th = tuvalBoyut?.h || 0
    const ust = Math.max(0, fotoYer?.ust || 0)
    const alt = fotoYer?.yukseklik > 0 ? Math.min(th, (fotoYer.ust || 0) + fotoYer.yukseklik) : th
    const sol = Math.max(0, fotoYer?.sol || 0)
    const sag = fotoYer?.genislik > 0 ? Math.min(tw, (fotoYer.sol || 0) + fotoYer.genislik) : tw
    return { ust, h: Math.max(0, alt - ust), w: Math.max(0, sag - sol) }
  })()
  const yer3dOlcek = (() => {
    const kw = ozelSahne?.kaynak?.w
    const carpan = Number(yer3d?.olcek) > 0 ? Number(yer3d.olcek) : 1
    if (refPxCm?.x > 0 && kw > 0 && fotoYer?.genislik > 0) {
      return refPxCm.x * 100 * (fotoYer.genislik / kw) * (sahneYakinlik || 1) * carpan
    }
    /*
     * REFERANS YOK (Rabia: referans adımı kalktı). Tasarım ilk gelişte
     * fotoğrafın yarısı kadar geniş; büyüklüğü kullanıcı "Boyut" ile
     * ayarlıyor. Ölçek tek sayı olduğu için en/boy ve ekranlar arası oran
     * hiç değişmiyor.
     */
    const tw = tuvalBoyut?.w || fotoYer?.genislik || 0
    const th = tuvalBoyut?.h || 0
    if (!(tw > 0) || !(tasarimWm > 0) || !(tasarimHm > 0)) return 0
    /*
     * İLK GELİŞ: yükseklik fotoğrafın ~%35'i (devasa gelmesin), genişlik
     * fotoğrafın %80'ini aşmasın. Tek sayı: en/boy oranı hiç değişmiyor.
     */
    const fw = yer3dFoto.w || tw
    const fh = yer3dFoto.h || th
    const taban = Math.min((fw * 0.8) / tasarimWm, fh > 0 ? (fh * 0.35) / tasarimHm : Infinity)
    return taban * carpan
  })()
  /* Referans yoksa ölçek de yok: düğme pasif kalıyor. */
  /*
   * KAPALI BAŞLIKLARIN YAZISI.
   *
   * Mekân kapalıyken hangi mekânın seçili olduğu, Ölçüm kapalıyken
   * referansın kaç santim olduğu başlıkta duruyor: kullanıcı bölümü
   * açmadan nerede olduğunu görüyor.
   */
  const mekanAdi = (() => {
    const adlar = {
      [SALON_ID]: 'scene.salon',
      [CEPHE_ID]: 'scene.cephe',
      avm: 'avm.title',
      'meydan-foto': 'dis.title',
      'avm-foto': 'avm.title',
      'meydan-gece': 'dis.title',
      ozel: 'scene.custom',
      none: 'scene.customOff',
    }
    return adlar[scene] ? t(adlar[scene]) : t('scene.custom')
  })()
  const olcumOzeti = (() => {
    const cm = Number(String(refUzunlukCm).replace(',', '.'))
    return cm > 0 ? `✓ ${sayiYaz(cm, 0)} cm` : null
  })()

  const yer3dHazir = yer3dOlcek > 0
  const yer3dAcik = scene === 'ozel' && !!ozelSahne && !!yer3d && yer3dHazir
  /* Grup varsa grubun tamamı, yoksa eldeki ekran(lar). */
  const yer3dEkranlar = grupUyeId
    ? ekranSeridi.filter((x) => grupUyeId.includes(x.id))
    : ekranSeridi

  /*
   * ÖLÇÜ KUTUSU — TEK KURUCU.
   *
   * Mutlak piksel büyüklüğü doğrudan fiziksel hesaptan:
   *   kutuPx = cm × px/cm,   px/cm = referansPikselMesafesi / referansCm
   *
   * Kutu, referans çizgisinin ORTASINA kuruluyor: iki noktalı ölçek
   * perspektifli fotoğrafta yereldir ve ölçeğin ölçüldüğü yere en yakın
   * nokta orasıdır. Kadraja sığmıyorsa KÜÇÜLTÜLMÜYOR (ölçüyü yalanlamamak
   * için), yalnızca fotoğrafın içinde kalacak biçimde kaydırılıyor.
   */
  const olcuKutusunuKur = () => {
    const o = kutuOlcusuOku()
    if (!o) return
    const kaynak = ozelSahne?.kaynak
    if ((!refPxCm && !refDuzlem) || !(kaynak?.w > 0)) {
      setKutuMesaj(t('ref2.onceReferans'))
      return
    }
    /*
     * DÜZLEM VARSA KUTU ONUN ÜSTÜNE OTURUYOR.
     *
     * Kutu dünyada bir dikdörtgen; fotoğrafta perspektif yüzünden yamuk
     * görünüyor ve bu doğru olan. Eğim ayrıca uygulanmıyor — düzlem
     * zaten dönmeyi de içeriyor.
     */
    const k = refDuzlem
      ? duzlemdeKutu(refDuzlem, o.en, o.boy, duzlemMerkezi(refDuzlem))
      : kutuDortgeni(
          o.en,
          o.boy,
          refPxCm,
          kaynak.w,
          kaynak.h,
          /*
           * Kutu referansın ORTASINA değil, YANINA kuruluyor: referans
           * çizgisi kutunun kenarı oluyor ve kutu boş tarafa açılıyor.
           * Hangi tarafın boş olduğu ölçülüyor (bkz. kutuYerlesimMerkezi).
           */
          kutuYerlesimMerkezi(
            refNokta[0],
            refNokta[1],
            o.en,
            o.boy,
            refPxCm,
            kaynak.w,
            kaynak.h,
            refAciKullan ? refAci?.kutuAci || 0 : 0,
          ),
          refAciKullan ? refAci?.kutuAci || 0 : 0,
        )
    if (!k) {
      setKutuMesaj(t('ref2.onceReferans'))
      return
    }
    setOlcuKutu({ enCm: o.en, boyCm: o.boy })
    setHedefKose(k.koseler)
    setTaslakKutu(k.koseler)
    setHedefTur('taslak')
    /* Yeni kutu: tasarım yeniden gizleniyor, kullanıcı kutuya tıklayınca açılacak. */
    setTasarimAcik(false)
    /*
     * Yeni kutunun duruşu: referanstan gelen düzlem içi eğim var, çevirme
     * ve yatırma yok. Eğim artık DURUŞUN parçası — köşelerden oturtma onu
     * da değiştirebiliyor, dolayısıyla tek yerde tutulması gerekiyor.
     */
    setKutuDurus({ roll: refAciKullan ? refAci?.kutuAci || 0 : 0, yaw: 0, pitch: 0 })
    /* Yeni kutu doğrudan konumlandırılabilir olsun; ilk iş onu yerine koymak. */
    setKutuDuzen('hepsi')
    setRefEskidi(false)
    setKutuMesaj(k.tasiyor ? t('ref2.kadrajaSigmaz') : null)
  }

  /*
   * MANUEL DÜZENLE — köşe işaretlemeden doğrudan yerleştirmeye.
   *
   * Şartnamedeki ikinci yol: köşe işaretleme yok, tasarım referanstan gelen
   * ölçekle KENDİ GERÇEK BOYUTUNDA fotoğrafa konuyor ve kullanıcı onu
   * sürükleyip köşelerinden duvara oturtuyor. Büyütüp küçültmek yalnızca
   * kabin sayısıyla — bu yüzden kutunun ölçüsü burada SORULMUYOR, tasarımın
   * kendi santiminden alınıyor.
   *
   * Düğme eskiden sihirbazı bir adım ilerletiyordu; o adım elle santim yazma
   * adımıydı ve oradaki "Kutuyu kur" düğmesi kapalı olduğu için (PANEL
   * .olcuKutusu) yol çıkmaz sokağa giriyordu — kullanıcının gördüğü "henüz
   * hazır değil" notu da bu yüzden duruyordu.
   *
   * Kutuyu kuran hesap olcuKutusunuKur ile aynı; ayrılan tek şey ölçünün
   * nereden geldiği.
   */
  /*
   * DÖRTGENİ KENDİ EKSENLERİNDE ÖLÇEKLER.
   *
   * Genişlik yönünde kx, yükseklik yönünde ky. Eksenler kutunun KENDİ
   * kenarlarından çıkıyor; bu yüzden döndürülmüş ya da perspektifli bir
   * kutu da doğru yönde büyüyor. Merkez sabit kalıyor: kabin eklemek
   * kutuyu yerinden oynatmıyor, yalnızca büyütüyor.
   */
  const dortgeniOlcekle = (k, kx, ky) => {
    if (!Array.isArray(k) || k.length !== 4) return k
    const cx = (k[0].x + k[1].x + k[2].x + k[3].x) / 4
    const cy = (k[0].y + k[1].y + k[2].y + k[3].y) / 4
    /* u: üst ve alt kenarın ortalaması, v: sol ve sağ kenarınki. */
    const ux = (k[1].x - k[0].x + (k[2].x - k[3].x)) / 2
    const uy = (k[1].y - k[0].y + (k[2].y - k[3].y)) / 2
    const vx = (k[3].x - k[0].x + (k[2].x - k[1].x)) / 2
    const vy = (k[3].y - k[0].y + (k[2].y - k[1].y)) / 2
    const det = ux * vy - uy * vx
    if (!(Math.abs(det) > 1e-6)) return k
    return k.map((p) => {
      const dx = p.x - cx
      const dy = p.y - cy
      /* Köşeyi (u, v) tabanına çöz, ölçekle, geri topla. */
      const a = ((dx * vy - dy * vx) / det) * kx
      const b = ((ux * dy - uy * dx) / det) * ky
      return { x: cx + a * ux + b * vx, y: cy + a * uy + b * vy }
    })
  }

  /*
   * SERBEST YERLEŞTİRMEDE KUTU KABİN SAYISIYLA BÜYÜYOR.
   *
   * Kutu, serbest yerleştirmeye geçilen ANDAKİ tasarım ölçüsüyle bir kez
   * kuruluyordu ve orada kalıyordu: kullanıcı sütun/satır artırınca panel
   * "kutu 0,32 × 0,16 m · tasarım 0,64 × 0,32 m" diyor ama fotoğraftaki
   * kutu tek kabinlik kalıyordu. Kutu tasarımın yerini gösteriyor;
   * tasarım büyüyorsa kutu da büyümeli.
   *
   * Yalnızca serbest yerleştirmede: alan işaretlenmişse kutunun ölçüsü
   * alandan geliyor (bkz. alanaYerlestir) ve oraya karışılmıyor.
   */
  useEffect(() => {
    if (hedefTur !== 'taslak' || alanNokta.length === 4) return
    if (!olcuKutu || !(olcuKutu.enCm > 0) || !(olcuKutu.boyCm > 0)) return
    if (!(tasarimWm > 0) || !(tasarimHm > 0)) return
    const enCm = tasarimWm * 100
    const boyCm = tasarimHm * 100
    /* Yarım milimetrelik fark yok sayılıyor: yoksa döngü kapanmaz. */
    if (Math.abs(olcuKutu.enCm - enCm) < 0.05 && Math.abs(olcuKutu.boyCm - boyCm) < 0.05) return
    const kx = enCm / olcuKutu.enCm
    const ky = boyCm / olcuKutu.boyCm
    setHedefKose((k) => dortgeniOlcekle(k, kx, ky))
    setTaslakKutu((k) => dortgeniOlcekle(k, kx, ky))
    setOlcuKutu({ enCm, boyCm })
    /* dortgeniOlcekle her çizimde yeni: bağımlılığa koymak döngü olurdu. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasarimWm, tasarimHm, hedefTur, alanNokta.length, olcuKutu])

  const elleDuzenlemeyeGec = () => {
    const kaynak = ozelSahne?.kaynak
    if ((!refPxCm && !refDuzlem) || !(kaynak?.w > 0)) {
      setKutuMesaj(t('ref2.onceReferans'))
      return
    }
    /*
     * TEK KABİNLE BAŞLAMIYOR.
     *
     * Varsayılan 1 × 1 kabin, yani 32 × 16 cm: fotoğrafta pul kadar bir
     * kutu çıkıyor ve kullanıcı onu büyütmeye çalışırken ne taşıdığını
     * göremiyordu. Hiç dokunulmamışsa (1 × 1) yaklaşık 2 × 1 metrelik
     * makul bir duvar ekranıyla başlıyor; kullanıcı zaten sütun/satırdan
     * istediğini yapıyor.
     */
    let sutun = cols
    let satir = rows
    if (cols === 1 && rows === 1) {
      const m = selectedModel || previewModel
      const dikey = orientation === 'portrait'
      const kwM = ((dikey ? m?.heightMm : m?.widthMm) || 500) / 1000
      const khM = ((dikey ? m?.widthMm : m?.heightMm) || 500) / 1000
      sutun = Math.max(1, Math.min(colsMax, Math.round(2 / kwM)))
      satir = Math.max(1, Math.min(rowsMax, Math.round(1 / khM)))
      setCols(sutun)
      setRows(satir)
    }
    /* Kutu, az sonra uygulanacak kabin sayısının karşılığı kadar. */
    const m2 = selectedModel || previewModel
    const dikey2 = orientation === 'portrait'
    const enCm = (sutun * ((dikey2 ? m2?.heightMm : m2?.widthMm) || 500)) / 10
    const boyCm = (satir * ((dikey2 ? m2?.widthMm : m2?.heightMm) || 500)) / 10
    if (!(enCm > 0) || !(boyCm > 0)) return
    const aci = refAciKullan ? refAci?.kutuAci || 0 : 0
    const k = refDuzlem
      ? duzlemdeKutu(refDuzlem, enCm, boyCm, duzlemMerkezi(refDuzlem))
      : kutuDortgeni(
          enCm,
          boyCm,
          refPxCm,
          kaynak.w,
          kaynak.h,
          kutuYerlesimMerkezi(refNokta[0], refNokta[1], enCm, boyCm, refPxCm, kaynak.w, kaynak.h, aci),
          aci,
        )
    if (!k) {
      setKutuMesaj(t('ref2.onceReferans'))
      return
    }
    setOlcuKutu({ enCm, boyCm })
    setHedefKose(k.koseler)
    setTaslakKutu(k.koseler)
    setHedefTur('taslak')
    /*
     * Tasarım AÇIK başlıyor: manuel yolda kullanıcı tasarımı taşıyacak,
     * önce onu görmesi gerekiyor. (Kutu kurma yolunda gizli başlıyor çünkü
     * orada bir sonraki iş kutunun ölçüsünü onaylamak.)
     */
    /*
     * Kutu konurken tasarım gizli: taşınan şey kutunun kendisi ve
     * altındaki duvarın görünmesi gerekiyor. Tasarımı "Bitir ve tasarımı
     * göster" ortaya çıkarıyor.
     */
    setTasarimAcik(false)
    setKutuDurus({ roll: aci, yaw: 0, pitch: 0 })
    setKutuDuzen('hepsi')
    setRefEskidi(false)
    setKutuMesaj(k.tasiyor ? t('ref2.kadrajaSigmaz') : null)
    /* İşaretleme kapanıyor: artık taşınan şey tasarımın kendisi. */
    setRefKipi(false)
    setAlanKipi(false)
    /* 4. adım kalktı: ikinci referans uygulanınca akış kapanıyor. */
    setSihirbazAdim(0)
  }

  /*
   * SİHİRBAZ ADIMLARI.
   *
   * Her adım yalnızca kendi işini yapıyor; ölçek ve kutu mantığı aşağıdaki
   * mevcut işlevlerde kalıyor (referansiSifirla, olcuKutusunuKur).
   */
  /*
   * BAŞTAN BAŞLA GERÇEKTEN BAŞTAN BAŞLATIYOR.
   *
   * Eskiden yalnızca referans noktaları ve uzunluk siliniyordu; ölçü kutusu,
   * tasarımın yerleşimi, eğim ve yazılan santimetreler ekranda duruyordu.
   * Kullanıcının gördüğü şey "hiçbir şey silinmedi" idi — haklıydı, çünkü
   * ekranda duran her şey ESKİ ölçeğe aitti ve yeni referansla ilgisi yoktu.
   *
   * Sıfırlanan şeyler üç kümede: referansın kendisi, referanstan türeyen
   * kutu/tasarım yerleşimi, ve kullanıcının yazdığı ölçüler. Fotoğraf
   * duruyor — baştan başlamak fotoğrafı değiştirmek değil.
   */
  const sihirbaziBaslat = () => {
    refDegisimRef.current = null
    /* 1) Referans */
    /* Duvar ölçüleri de fotoğrafa ait: fotoğraf gidince onlar da gidiyor. */
    setDuvarlar([])
    setRefNokta([])
    setRefUzunlukCm('')
    setRefBoyCm('')
    setRefMesaj(null)
    setRefEskidi(false)
    setRefAciKullan(true)
    /* 2) Referanstan türeyen her şey */
    setOlcuKutu(null)
    setTaslakKutu(null)
    setHedefKose(null)
    setHedefTur(null)
    setElleKose(null)
    setDuvarOlcu(null)
    setKutuDurus({ roll: 0, yaw: 0, pitch: 0 })
    setDuzlemeOtur(true)
    setKutuDuzen(null)
    setDuzenleAcik(false)
    kutuYedek.current = null
    setTasarimAcik(false)
    setKutuMesaj(null)
    /* 3) Yazılan ölçüler */
    setKutuEn('')
    setKutuBoy('')
    setLKoseNokta([])
    setLKoseBoyCm('')
    setLKoseKipi(false)
    setLKoseKayma({ x: 0, y: 0 })
    setLSolUst(0)
    setLSolAlt(0)
    setLSagUst(0)
    setLSagAlt(0)
    setSabitEkranlar([])
    setAktifEkranId(null)
    setAktifSira(1)
    /* Duvar dibi kipi açık kalırsa referans tıklamaları ona gider. */
    setDuvarOlcuKipi(false)
    setDuvarOlcuNokta([])
    setElleYerlesti(false)
    setAlanKipi(false)
    setAlanNokta([])
    setAlanElleEn('')
    setAlanElleBoy('')
    setAlanKonum({ u: 0.5, v: 0.5 })
    setAlanDoldur(false)
    setAlanOlcek(null)
    setRef2Nokta([])
    setRef2UzunlukCm('')
    setRef2Kipi(false)
    setFotoOdak(null)
    setDuzenlemede(false)
    setGrup(null)
    setGrupSecim([])
    /*
     * YERLEŞİM DE SİLİNİYOR.
     *
     * "Baştan başla" ölçümü sıfırlıyor ama tasarımın fotoğraftaki yerini,
     * bakış açısını, işaretlenen alanın kenar çizgilerini ve yerleşmiş
     * ekranların köşelerini bırakıyordu: kullanıcı baştan başladığını
     * sanarken eski fotoğrafa ait bir yerleşimle devam ediyordu. Düğmenin
     * adı ne diyorsa onu yapması gerekiyor.
     */
    setYer3d(null)
    setAlanCizgi([])
    setYerNokta([])
    setYerSira(null)
    setYerKilit(0)
    setYerlesimBitti(false)
    setOzelUyari(null)
    yerKoseRef.current = {}
    /* 4) İlk adım referanstı; REFERANS_ADIMI kapalıyken doğrudan serbest. */
    setRefKipi(REFERANS_ADIMI)
    setLKoseKipi(false)
    setSihirbazAdim(REFERANS_ADIMI ? 1 : 0)
  }
  /*
   * BAŞTAN BAŞLA — FOTOĞRAF DAHİL HER ŞEY.
   *
   * Düğme ölçümü sıfırlıyor ama FOTOĞRAFI bırakıyordu: "baştan" denen yer,
   * kullanıcının beğenmediği fotoğrafın hâlâ ekranda durduğu bir yerdi ve
   * fotoğrafı değiştirmenin yolu başka bir düğmedeydi. Artık sahne de
   * siliniyor; ekran fotoğraf seçme hâline dönüyor, yeni fotoğraf gelince
   * akış kendiliğinden 1. adımdan başlıyor (bkz. mekanFotoSecildi).
   */
  const bastanBasla = () => {
    sihirbaziBaslat()
    setOzelSahne(null)
    ozelSahneGorsel.current = null
    setRefKipi(false)
    setLKoseKipi(false)
    setOzelUyari(null)
    setSihirbazAdim(0)
    /*
     * Fotoğraf seçici hemen açılıyor: "baştan başla" demek yeni bir
     * fotoğrafla başlamak demek. Açılmasaydı kullanıcı boş bir tuvalle
     * kalıyor ve fotoğrafı nereden ekleyeceğini Mekân bölümünde aramak
     * zorunda kalıyordu (mekân listesinde "Kendi fotoğrafım" seçilince de
     * aynısı yapılıyor).
     */
    ozelDosyaRef.current?.click()
  }
  const sihirbazIleri = () => {
    /*
     * L'DE ÜÇ ADIM: çizgiyi işaretle, ölçüleri yaz, kanatları duvara otur.
     *
     * İşaretleme kipi 2. adımda da açık kalıyor — kullanıcı santimleri
     * yazarken noktaları hâlâ düzeltebilsin (referans akışıyla aynı gerekçe).
     * 3. adımda KAPANIYOR: orada ayarlanan şey tasarımın kendisi, görünmesi
     * gerekiyor (işaretleme sürerken tasarım çizilmiyor, bkz. ekranGizle).
     */
    if (lYerlesimKipi) {
      setSihirbazAdim((a) => {
        const sonraki = Math.min(3, a + 1)
        if (sonraki === 3) setLKoseKipi(false)
        return sonraki
      })
      return
    }
    /* Referans "Değiştir" ile açıldıysa 2. adımın "Devam"ı akışı bitiriyor. */
    if (sihirbazAdim === 2 && referansDegisiminiBitir()) return
    setSihirbazAdim((a) => {
      /* 2. adıma geçerken işaretleme kipi kapanmıyor: kullanıcı uzunluğu
         yazarken noktaları hâlâ düzeltebilsin. 3. adımda kapanıyor. */
      if (a === 2) setRefKipi(false)
      /* Üçüncü adım akışı kapatıp tasarımı getiriyor; dördüncü adım yok. */
      return Math.min(3, a + 1)
    })
  }
  const sihirbazGeri = () => {
    if (lYerlesimKipi) {
      setLKoseKipi(true)
      setSihirbazAdim((a) => Math.max(1, a - 1))
      return
    }
    setSihirbazAdim((a) => {
      /*
       * 4. ADIMDAN GERİ = ALAN İŞARETLEME.
       *
       * Eskiden 2. adıma (referans) dönülüyordu; oysa düzenlemede
       * değiştirilmek istenen şey alanın kendisi, referans değil. Köşeler
       * yerinde duruyor ve sürüklenebiliyor; sıfırdan işaretlemek isteyen
       * "Temizle" kullanıyor. Referans yalnızca "Baştan başla" ile
       * değişiyor (bkz. duzenlemede).
       */
      if (a === 4 && alanNokta.length === 4) {
        setRefKipi(false)
        setRef2Kipi(false)
        setAlanKipi(true)
        return 4
      }
      if (a === 4 && !PANEL.olcuKutusu) {
        setRefKipi(true)
        return 2
      }
      if (a === 3) setRefKipi(true)
      if (a === 4) setKutuDuzen('hepsi')
      return Math.max(1, a - 1)
    })
  }
  const sihirbazKutuKur = () => {
    olcuKutusunuKur()
    setSihirbazAdim(4)
  }
  const sihirbazBitir = () => {
    setLKoseKipi(false)
    setKutuDuzen(null)
    setTasarimAcik(true)
    setSihirbazAdim(0)
  }
  const sihirbaziKapat = () => {
    setRefKipi(false)
    setLKoseKipi(false)
    setSihirbazAdim(0)
  }

  /*
   * REFERANS NOKTALARI DEĞİŞTİ.
   *
   * Noktalar tuval pikselinde geliyor (ReferansSecici), normalize fotoğraf
   * koordinatına çevrilerek saklanıyor; tuval pikseli yakınlaştırmaya ve
   * pencere boyutuna bağlı olduğu için ölçek ondan hesaplanamaz.
   *
   * Ortada bir kutu varsa o kutu ESKİ ölçekle kurulmuştu: kendiliğinden
   * yeniden kurulmuyor (kullanıcının yerleşimi ve perspektifi gider),
   * yalnızca uyarı işaretleniyor.
   */
  const refNoktaDegisti = (tuvalNoktalari) => {
    setRefNokta(tuvalNoktalari.map(tuvalOrana))
    setRefMesaj(null)
    if (olcuKutu) setRefEskidi(true)
  }

  /*
   * ═══════════════════════════════════════════════════════════════════
   * REFERANSI DEĞİŞTİRMEK TASARIMI BOZMUYOR.
   *
   * "Değiştir" sihirbazı 1. adımdan açıyordu; referans bitince akış
   * yerleştirme adımlarına devam ediyor ve kurulmuş tasarım (ekranlar,
   * sütun/satır, yön, yerleşim) o adımların içinde değişebiliyordu.
   * Rabia yanlış girdiği referansı düzeltince bütün tasarımı bozulmuş
   * buldu. Kural: referans değişince yalnızca ölçeğe bağlı ölçüler
   * yeniden hesaplanır, kullanıcının kurduğu şey olduğu gibi kalır.
   *
   * "Değiştir"e basıldığı an tasarımın fotoğrafı alınıyor; yeni referans
   * onaylanınca (2. adımdan "Devam") tasarım geri konuyor ve kullanıcı
   * kaldığı yere dönüyor — yerleştirme adımları yeniden açılmıyor.
   * ═══════════════════════════════════════════════════════════════════
   */
  const refDegisimRef = useRef(null)
  const referansiDegistir = () => {
    refDegisimRef.current = {
      cols, rows, orientation, screenType, curveAmount, lSolCols, lYon,
      sabitEkranlar, width, height, aktifDuvar, yerlesimBitti, yer3d, yerlesmisIdler, tasarimAcik,
      yerKose: { ...yerKoseRef.current },
      yerDuzlem: { ...yerDuzlemRef.current },
      adim: sihirbazAdim,
    }
    setRefNokta([])
    setRefKipi(true)
    setSihirbazAdim(1)
  }
  /* Yeni referans onaylandı: tasarımı geri koy, kaldığı yere dön. */
  const referansDegisiminiBitir = () => {
    const k = refDegisimRef.current
    refDegisimRef.current = null
    if (!k) return false
    setRefKipi(false)
    setCols(k.cols)
    setRows(k.rows)
    setOrientation(k.orientation)
    setScreenType(k.screenType)
    setCurveAmount(k.curveAmount)
    setLSolCols(k.lSolCols)
    setLYon(k.lYon)
    setSabitEkranlar(k.sabitEkranlar)
    setWidth(k.width)
    setHeight(k.height)
    setAktifDuvar(k.aktifDuvar ?? null)
    setYerlesimBitti(k.yerlesimBitti)
    setYer3d(k.yer3d)
    setYerlesmisIdler(k.yerlesmisIdler)
    setTasarimAcik(k.tasarimAcik)
    yerKoseRef.current = k.yerKose
    yerDuzlemRef.current = k.yerDuzlem
    for (const [id, q] of Object.entries(k.yerKose)) if (q) dortgeniYaz(id, q)
    /* 1–2 referans adımlarıydı; oradan açılmışsa akışı kapat. */
    setSihirbazAdim(k.adim === 1 || k.adim === 2 ? 0 : k.adim)
    return true
  }

  /** Referansı sıfırla ve işaretleme kipini aç. */
  const referansiSifirla = () => {
    setRefNokta([])
    setRefUzunlukCm('')
    setRefKipi(true)
    setRefMesaj(null)
  }

  /*
   * EĞİMİ SIFIRLA — kutuyu düz hâline döndür.
   *
   * Kutu referansın eğiminde doğuyor ve kullanıcı köşelerinden perspektif
   * verebiliyor. Bir noktadan sonra "baştan düz başlayayım" demek
   * gerekiyordu; tek yol kutuyu yeniden kurmaktı ve o da yerini
   * kaybettiriyordu.
   *
   * Burada kutunun o anki MERKEZİ korunuyor, yalnızca şekli eksenlere
   * paralel dikdörtgene dönüyor. Fiziksel ölçü (enCm/boyCm) değişmiyor.
   *
   * Düzlem kipinde anlamsız: orada perspektif referanstan ÖLÇÜLÜYOR,
   * sıfırlanacak bir elle ayar yok.
   */
  /*
   * Kutuda şu an eğim var mı? Üç kaynaktan biri yeter: referanstan gelen
   * düzlem içi dönme, ya da fareyle verilen çevirme/yatırma.
   */
  const refEgimi = refAci?.kutuAci || 0
  /*
   * Tasarım fotoğrafa referansın eğimiyle geliyor (bkz. yer3d.donme);
   * CSS derece istiyor, referansAcisi radyan veriyor.
   */
  const refEgimDerece = (refEgimi * 180) / Math.PI
  /*
   * EĞİM EKRANDAKİ DÖRTGENDEN OKUNUYOR, SAKLANAN AÇIDAN DEĞİL.
   *
   * "Eğim var mı" sorusu kutuDurus'a (roll/yaw/pitch) bakılarak
   * cevaplanıyordu. Ama köşeler serbestçe sürüklenebiliyor: kullanıcı kutuyu
   * elle eğdiğinde dörtgen eğik duruyor, kutuDurus ise sıfır kalıyor. Düğme
   * de "Eğimi ayarla" yazmaya devam ediyor, oysa ortada kaldırılacak bir
   * eğim var.
   *
   * İki ölçü birlikte bakılıyor:
   *   DÖNME    — üst kenarın yatayla açısı (düzlem içi eğim)
   *   YAMUKLUK — sol ve sağ kenarın uzunluk farkı (perspektif)
   * Biri bile eşiği aşıyorsa kutu eğiktir.
   *
   * Hesap görsel pikselinde: normalize uzayda x ve y farklı sayılara
   * bölündüğü için oradaki açı gerçek açı değil.
   */
  const kutuEgimi = (() => {
    const kaynak = ozelSahne?.kaynak
    if (!Array.isArray(hedefKose) || hedefKose.length !== 4) return { derece: 0, yamuk: 0 }
    if (!(kaynak?.w > 0) || !(kaynak?.h > 0)) return { derece: 0, yamuk: 0 }
    const k = hedefKose.map((q) => ({ x: q.x * kaynak.w, y: q.y * kaynak.h }))
    const uz = (a2, b2) => Math.hypot(b2.x - a2.x, b2.y - a2.y)
    const derece = (Math.atan2(k[1].y - k[0].y, k[1].x - k[0].x) * 180) / Math.PI
    const sol = uz(k[0], k[3])
    const sag = uz(k[1], k[2])
    const ort = (sol + sag) / 2
    return { derece, yamuk: ort > 0 ? Math.abs(sol - sag) / ort : 0 }
  })()
  const egimVar = refDuzlem
    ? duzlemeOtur
    : Math.abs(kutuEgimi.derece) > 0.5 || kutuEgimi.yamuk > 0.01
  /*
   * Düğme ancak yapacak bir iş varsa duruyor: eğim varsa sıfırlanır, yoksa
   * geri yüklenecek bir referans eğimi varsa uygulanır. Referans da düzse
   * iki yönde de yapacak iş yok, düğme hiç çıkmıyor.
   */
  /*
   * EĞİM DÜĞMESİ KUTU VARKEN HER ZAMAN DURUYOR.
   *
   * Düğme "yapacak bir işi varsa" gösteriliyordu: referans düzse ve kutu da
   * düzse ortadan kayboluyordu. Niyet iyiydi ama sonuç kötü — kullanıcı
   * eğimle ilgili aracı arayıp bulamıyor ve kaldırıldığını sanıyordu.
   * Kutu varsa düğme de var; ne yapacağını da üstünde yazan derece söylüyor.
   */
  const egimDugmesiVar = !!olcuKutu

  const kutuEgiminiCevir = () => {
    const kaynak = ozelSahne?.kaynak
    if (!olcuKutu || !(kaynak?.w > 0)) return
    if (!Array.isArray(hedefKose) || hedefKose.length !== 4) return
    /*
     * DÜZLEM KİPİ: ölçülen perspektif ile düz kutu arasında gidip geliyor.
     * Düzleştirmek ölçeği bozmuyor — kutu yine enCm × boyCm, yalnızca
     * düzlemin yamukluğu uygulanmıyor.
     */
    if (refDuzlem) {
      if (!refPxCm) return
      const merkez = koseMerkezi(hedefKose)
      const k2 = duzlemeOtur
        ? kutuDortgeni(olcuKutu.enCm, olcuKutu.boyCm, refPxCm, kaynak.w, kaynak.h, merkez, 0)
        : (() => {
            const md = duzlemeDusur(refDuzlem, merkez)
            return md && duzlemdeKutu(refDuzlem, olcuKutu.enCm, olcuKutu.boyCm, md)
          })()
      if (!k2) return
      setHedefKose(k2.koseler)
      setTaslakKutu(k2.koseler)
      setHedefTur('taslak')
      setDuzlemeOtur((v) => !v)
      return
    }
    if (!refPxCm) return
    /* Eğim varsa düzleştiriyoruz, yoksa referansın eğimini geri veriyoruz. */
    const hedefAci = egimVar ? 0 : refEgimi
    const k = kutuDortgeni(
      olcuKutu.enCm,
      olcuKutu.boyCm,
      refPxCm,
      kaynak.w,
      kaynak.h,
      koseMerkezi(hedefKose),
      hedefAci,
    )
    if (!k) return
    setHedefKose(k.koseler)
    setTaslakKutu(k.koseler)
    setHedefTur('taslak')
    /* Çevirme ve yatırma her iki yönde de sıfırlanıyor. */
    setKutuDurus({ roll: hedefAci, yaw: 0, pitch: 0 })
    /* Kutu bir daha kurulursa aynı kararla başlasın. */
    setRefAciKullan(!egimVar)
  }

  /*
   * MESAFE DEĞİŞİNCE EĞİMLİ KUTU YENİDEN ÇİZİLİYOR.
   *
   * Çekim mesafesi perspektifin sertliğini belirliyor (bkz. durusKutusu.js).
   * Kutu düzken görünür bir etkisi yok — izdüşüm ölçeği açı sıfırken 1 — ama
   * çevrilmiş bir kutuda var. Burada yeniden üretilmezse panelde yazan sayı
   * ekranda duran şekle uymuyordu.
   *
   * Bağımlılık listesi kasten kısa: yalnızca mesafe değişince çalışması
   * gerekiyor, hedefKose'yi kendisi yazdığı için onu listeye koymak döngü
   * yapardı.
   */
  useEffect(() => {
    if (refDuzlem || !olcuKutu || !refPxCm) return
    if (!Math.abs(kutuDurus.yaw) && !Math.abs(kutuDurus.pitch)) return
    const kaynak = ozelSahne?.kaynak
    if (!(kaynak?.w > 0) || !Array.isArray(hedefKose) || hedefKose.length !== 4) return
    const k = durusDortgeni(
      olcuKutu.enCm,
      olcuKutu.boyCm,
      refPxCm,
      kaynak.w,
      kaynak.h,
      koseMerkezi(hedefKose),
      kutuDurus.roll,
      kutuDurus.yaw,
      kutuDurus.pitch,
      (izlemeMesafesi || 0) * 100,
    )
    if (!k) return
    setHedefKose(k.koseler)
    setTaslakKutu(k.koseler)
    setHedefTur('taslak')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [izlemeMesafesi])

  /*
   * FAREYLE PERSPEKTİF — tutamağın her hareketi duruşu çeviriyor.
   *
   * Kutunun MERKEZİ sabit kalıyor, yalnızca duruşu değişiyor. Düzlem
   * kipinde çalışmıyor: orada perspektif referanstan ölçülüyor ve elle
   * ayarlamak o ölçümü yalanlardı.
   */
  /*
   * Sürükleme başındaki açı. State yerine ref: sürükleme sırasında çalışan
   * dinleyici, basıldığı andaki kapanışı tutuyor ve state'in yeni değerini
   * GÖREMİYOR. Toplam yer değiştirme hep bu sabit başlangıca ekleniyor.
   */
  const durusBaslangici = useRef({ yaw: 0, pitch: 0 })
  const kutuDurusuBasladi = () => {
    durusBaslangici.current = kutuDurus
  }

  const kutuDurusunuCevir = (toplamDx, toplamDy) => {
    const kaynak = ozelSahne?.kaynak
    if (!olcuKutu || refDuzlem || !refPxCm || !(kaynak?.w > 0)) return
    if (!Array.isArray(hedefKose) || hedefKose.length !== 4) return
    const istek = faredenDurus(durusBaslangici.current, toplamDx, toplamDy)
    const k = durusDortgeni(
      olcuKutu.enCm,
      olcuKutu.boyCm,
      refPxCm,
      kaynak.w,
      kaynak.h,
      koseMerkezi(hedefKose),
      kutuDurus.roll,
      istek.yaw,
      istek.pitch,
      /* Perspektifin sertliği çekim mesafesinden — metre, santime çevriliyor. */
      (izlemeMesafesi || 0) * 100,
    )
    if (!k) return
    /* Sınırda sürüklemeye devam edince açı büyümesin: kırpılmış hâli geri alınıyor. */
    setKutuDurus({ roll: kutuDurus.roll, yaw: k.yawRad, pitch: k.pitchRad })
    setHedefKose(k.koseler)
    setTaslakKutu(k.koseler)
    setHedefTur('taslak')
  }

  /*
   * ÖLÇÜYÜ YERİNDE GÜNCELLE.
   *
   * Santimetreyi değiştirmenin tek yolu kutuyu YENİDEN KURMAKTI; o da kutuyu
   * referansın yanına geri götürüp kullanıcının yerleştirmesini ve duruşunu
   * siliyordu. Oysa ölçüyü düzeltmek ayrı bir iş: kutu olduğu yerde, olduğu
   * duruşta kalmalı, yalnızca büyüyüp küçülmeli.
   *
   * Merkez ve duruş korunuyor, dörtgen yeni santimetreyle yeniden üretiliyor.
   */
  const olcuyuGuncelle = () => {
    const o = kutuOlcusuOku()
    if (!o) return
    const kaynak = ozelSahne?.kaynak
    if (!olcuKutu || !(kaynak?.w > 0)) return
    if (!Array.isArray(hedefKose) || hedefKose.length !== 4) return
    const merkez = koseMerkezi(hedefKose)
    /* Düzlem kipinde perspektif ölçülmüş: kutu o düzlemde yeniden kuruluyor. */
    const k = refDuzlem
      ? (() => {
          const md = duzlemeDusur(refDuzlem, merkez)
          return md && duzlemdeKutu(refDuzlem, o.en, o.boy, md)
        })()
      : refPxCm &&
        durusDortgeni(
          o.en,
          o.boy,
          refPxCm,
          kaynak.w,
          kaynak.h,
          merkez,
          kutuDurus.roll,
          kutuDurus.yaw,
          kutuDurus.pitch,
          (izlemeMesafesi || 0) * 100,
        )
    if (!k) return
    setOlcuKutu({ enCm: o.en, boyCm: o.boy })
    setHedefKose(k.koseler)
    setTaslakKutu(k.koseler)
    setHedefTur('taslak')
    setKutuMesaj(k.tasiyor ? t('ref2.kadrajaSigmaz') : null)
  }

  /* Panelde yazılan mesafenin ham metni (bkz. OlcuSihirbazi, aynı gerekçe). */
  const [mesafeYazi, setMesafeYazi] = useState(null)
  const mesafeGoster =
    mesafeYazi ?? (izlemeMesafesi == null ? '' : String(Math.round((Number(izlemeMesafesi) || 0) * 100)))
  /* Mesafe kutuda cm yazılıyor; içeride metre. */
  const mesafeYaz = (metin) => {
    setMesafeYazi(metin)
    const n = Number(String(metin).replace(',', '.'))
    if (Number.isFinite(n) && n >= 20) setIzlemeM(Math.round(n) / 100)
  }
  const mesafeAdim = (fark) => {
    setMesafeYazi(null)
    setIzlemeM(Math.max(0.2, Math.round(((Number(izlemeMesafesi) || 0) + fark) * 10) / 10))
  }

  /*
   * GÖZ HİZASI — işaretlenen köşe çizgisinden.
   *
   * Köşe zeminden tavana uzanıyor ve gerçek yüksekliği yazılı. Kamera tipik
   * olarak yerden 1,5 metrede tutulur; o hâlde göz hizası çizginin alt
   * ucundan yukarı doğru 1,5/yükseklik oranında bir yerdedir. Yazılan ölçü
   * küçükse (kullanıcı tavana kadar değil, bir panelin köşesini işaretlemiş
   * olabilir) oran sınırlanıyor: çizginin dışına düşen bir göz hizası
   * perspektifi tersine çeviriyor.
   */
  const KAMERA_YUKSEKLIGI_CM = 150

  const lUfukY = (() => {
    if (lKoseNokta.length !== 2) return null
    const koseBoyCm = Number(String(lKoseBoyCm).replace(',', '.'))
    if (!(koseBoyCm > 0)) return null
    const a = oranTuvale(lKoseNokta[0])
    const b = oranTuvale(lKoseNokta[1])
    const cUst = a.y <= b.y ? a : b
    const cAlt = a.y <= b.y ? b : a
    const oran = Math.max(0.1, Math.min(0.9, KAMERA_YUKSEKLIGI_CM / koseBoyCm))
    return cAlt.y - oran * (cAlt.y - cUst.y)
  })()

  /*
   * KÖŞEYİ FAREYLE TAŞIMA.
   *
   * Kayma TOPLAM yer değiştirmeden hesaplanıyor, adım adım toplanarak değil:
   * olaylar arasında bir kare atlanırsa toplam yine doğru kalıyor ve imleç
   * tasarımdan kopmuyor (aynı gerekçe: kutu taşıma, köşe tutamakları).
   */
  const lKoseSurukle = (e) => {
    if (e.button != null && e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const basX = e.clientX
    const basY = e.clientY
    const baslangic = lKoseKayma
    /*
     * Serbest değilsek hareket KÖŞE ÇİZGİSİNİN doğrultusuna izdüşürülüyor:
     * farenin yana giden bileşeni atılıyor, ekran çizgiden ayrılmıyor.
     * İşaretlenmiş çizgi yoksa (hazır mekânlar) köşe dik kabul ediliyor.
     */
    let yon = null
    if (!lTasimaSerbest) {
      if (lKoseNokta.length === 2) {
        const p1 = oranTuvale(lKoseNokta[0])
        const p2 = oranTuvale(lKoseNokta[1])
        const vx = p2.x - p1.x
        const vy = p2.y - p1.y
        const u = Math.hypot(vx, vy)
        if (u > 1) yon = { x: vx / u, y: vy / u }
      }
      if (!yon) yon = { x: 0, y: 1 }
    }
    const hareket = (ev) => {
      let tx = ev.clientX - basX
      let ty = ev.clientY - basY
      if (yon) {
        const boy = tx * yon.x + ty * yon.y
        tx = yon.x * boy
        ty = yon.y * boy
      }
      setLKoseKayma({ x: baslangic.x + tx, y: baslangic.y + ty })
    }
    const birak = () => {
      window.removeEventListener('pointermove', hareket)
      window.removeEventListener('pointerup', birak)
      window.removeEventListener('pointercancel', birak)
    }
    window.addEventListener('pointermove', hareket)
    window.addEventListener('pointerup', birak)
    window.addEventListener('pointercancel', birak)
  }

  /*
   * Kayma uygulanmış dikiş. Fotoğrafın dışına çıkmıyor: dikişin orta noktası
   * fotoğrafın dikdörtgeninde kalmak zorunda (bkz. fotoSinir).
   */
  /*
   * TAŞIMA HER YÖNE SERBEST.
   *
   * Bir ara köşe işaretliyken yalnızca çizgi boyunca taşınabiliyordu; gerekçe
   * "ekran köşeden ayrılmasın" idi. Ama yana taşıma artık bozucu değil: köşe
   * bütün olarak sürekli dönüyor (bkz. icBukeyKose aci), yani ekran nereye
   * giderse açısı da oraya göre değişiyor. Kısıt gereksiz kalmış oluyor ve
   * kullanıcının tasarımı fotoğrafta gözüyle oturtmasını engelliyordu.
   *
   * Tek sınır fotoğrafın kendisi: dikişin orta noktası kadrajın dışına
   * çıkmıyor.
   */
  const lKaymayiUygula = (ust, alt) => {
    const k = lKoseKayma
    if (!k.x && !k.y) return [ust, alt]
    let dx = k.x
    let dy = k.y
    if (fotoSinir) {
      const ox = (ust.x + alt.x) / 2 + dx
      const oy = (ust.y + alt.y) / 2 + dy
      const kx = Math.max(fotoSinir.sol, Math.min(fotoSinir.sag, ox))
      const ky = Math.max(fotoSinir.ust, Math.min(fotoSinir.alt, oy))
      dx += kx - ox
      dy += ky - oy
    }
    return [
      { x: ust.x + dx, y: ust.y + dy },
      { x: alt.x + dx, y: alt.y + dy },
    ]
  }

  /*
   * DİKİŞTEN İKİ KANAT — iç bükey köşe, iki yolun ortak kurucusu.
   *
   * Hem işaretlenen köşe çizgisi hem de ölçü öncesi varsayılan köşe aynı
   * şeyi istiyor: elimizdeki dikiş parçasından iki kanat çıkarmak. Tek fark
   * dikişin nereden geldiği.
   *
   * İçerik tek bir şerit gibi düşünülüyor: önce sol kanadın dilimi, sonra
   * sağınki. Koyu çizilen kanat köşe seçimine göre değişiyor — sol köşede
   * yan kanat solda, sağ köşede sağda.
   */
  const lKanatlariKur = (ust, alt) => {
    if (!lEkran) return null
    /*
     * Kanat genişlikleri yapılandırmadan: sol kanat kaç kabinse o kadar
     * geniş. Kullanıcıya sorulmuyor, zaten girilmiş bir bilgi.
     */
    const solM = lEkran.solCols * cwM
    const sagM = lEkran.sagCols * cwM
    const boyM = lEkran.rows * chM
    /*
     * KAÇIŞ NOKTASI.
     *
     * Kanadın yukarı mı aşağı mı açılacağını belirleyen tek şey bu noktanın
     * YÜKSEKLİĞİ, yani göz hizası: ekranın göz hizasının üstünde kalan kısmı
     * öne gelirken yukarı, altında kalan kısmı aşağı açılır.
     *
     * Önce fotoğraftan ÖLÇÜLENİ deniyoruz (bkz. aciBul.js). Ama o ölçüm çoğu
     * karede çıkmıyor: oda karşıdan çekilmişse eğik çizgi kalmıyor ve yöntem
     * "yüzey karşıdan görünüyor" deyip boş dönüyor (örnek odalarda ölçüldü:
     * üç fotoğrafın ikisinde kaçış noktası yok, birinde güven 0,26).
     *
     * Ölçüm yoksa göz hizası İŞARETLENEN KÖŞE ÇİZGİSİNDEN çıkarılıyor
     * (lUfukY): çizgi zeminden tavana uzanıyor ve gerçek yüksekliği de
     * yazılmış durumda, kamera da tipik olarak yerden 1,5 metrede. Yatayda
     * ise kadrajın ortası kalıyor; oradaki doğru nokta kameranın asal
     * noktasıdır ve o da kadrajın ortasıdır.
     *
     * Beş örnek odada ölçüldü: gerçek ufka ortalama sapma, kadrajın ortası
     * kabul edilince %7,1; köşe çizgisinden hesaplanınca %5,2.
     */
    const olcum = ozelSahne?.aci
    const kacis =
      olcum?.kacis && olcum.guven >= 0.35
        ? oranTuvale(olcum.kacis)
        : { x: oranTuvale({ x: 0.5, y: 0.5 }).x, y: lUfukY ?? oranTuvale({ x: 0.5, y: 0.5 }).y }
    /*
     * KÖŞENİN AÇISI — dikişin kadrajdaki yerinden, sürekli.
     *
     * Köşeye hangi yönden bakıldığını dikişin kaçış noktasına olan yatay
     * uzaklığı söylüyor: tam üstündeyse karşıdan bakılıyor (açı 0, iki kanat
     * eşit), kenara gittikçe bir kanat duvara yatıp öteki kenarından
     * görünüyor. Kadrajın kenarında açı ±45 derece, yani bir kanat tam düz.
     *
     * Elle seçim varsa sabit: 'sol' sol kanadı kenara alıyor, 'sag' sağı,
     * 'orta' köşeyi tam karşıya.
     */
    const dikisX = (ust.x + alt.x) / 2
    const yariKadraj = Math.max(1, (fotoYer?.genislik || tuvalBoyut.w) / 2)
    /*
     * Sınır 35 derece (bkz. icBukeyKose): 45'te bir kanat kenarından
     * görünüp kayboluyor ve tasarım düz bir dikdörtgene dönüyor.
     */
    const EN_COK_KOSE_ACI = (35 * Math.PI) / 180
    const aci =
      lKose === 'orta'
        ? 0
        : lKoseSecim === 'sol'
          ? -EN_COK_KOSE_ACI
          : lKoseSecim === 'sag'
            ? EN_COK_KOSE_ACI
            : kacis
              ? Math.max(-1, Math.min(1, (dikisX - kacis.x) / yariKadraj)) * EN_COK_KOSE_ACI
              : 0
    /*
     * Hangi kanat YAN duvarda: mevcut sol/orta/sağ mantığı, değişmedi.
     * Elle seçim varsa o, yoksa dikişin kadrajdaki yeri karar veriyor.
     */
    const etkinKose =
      lKose === 'orta'
        ? 'orta'
        : (lKoseSecim ?? (kacis && dikisX > kacis.x ? 'sag' : 'sol'))
    const k = icBukeyKose({
      ust,
      alt,
      solM,
      sagM,
      boyM,
      mesafeM: izlemeMesafesi,
      aci,
      ufukY: kacis?.y ?? null,
      kose: etkinKose,
      /*
       * Kanatların duruşu artık KULLANICIDAN (bkz. lSolEgim). Fotoğraftan
       * kestirilen asal nokta / ufuk / odak girdileri kaldırıldı: bir
       * fotoğraf açı verir, uzunluk vermez ve o kestirim her karede
       * tutmuyordu.
       */
      solUstAci: lSolUst,
      solAltAci: lSolAlt,
      sagUstAci: lSagUst,
      sagAltAci: lSagAlt,
    })
    if (!k) return null
    const solPx = solM * k.pxPerM
    const sagPx = sagM * k.pxPerM
    const hPx = boyM * k.pxPerM
    const solKanat = { koseler: k.sol, wPx: solPx, hPx, kaydir: 0 }
    const sagKanat = { koseler: k.sag, wPx: sagPx, hPx, kaydir: solPx }
    /*
     * Koyu çizilen kanat daha çok DÖNEN olanı: köşeyi dönen yüz ışığı daha az
     * alır. Açı sürekli değiştiği için bu da kendiliğinden yer değiştiriyor,
     * tam karşıdan bakıldığında (iki kanat eşitken) sınırda kalıyor.
     */
    const yanSolda = k.donenSol
    return {
      on: yanSolda ? sagKanat : solKanat,
      yan: yanSolda ? solKanat : sagKanat,
      toplamWpx: solPx + sagPx,
    }
  }

  /*
   * FOTOĞRAFLI MEKÂNDA L KÖŞESİ.
   *
   * Çizilmiş iç mekânda köşe hazırdı. Kullanıcının kendi fotoğrafında ise
   * çizim yok; elimizde ölçülmüş bir DÜZLEM var. Ama o düzlemin duruşu
   * çıkarılabiliyor, dolayısıyla ikinci kanat tahmin değil: ön kanadı dikiş
   * kenarından 90 derece katlamak (bkz. lKoseYanKanat).
   *
   * Ön kanat tasarımın durduğu yerde başlıyor; yan kanat oradan köşeyi dönüyor.
   * Seçilen köşe kameraya sırtını dönmüşse yan kanat çizilmiyor — o açıdan o
   * köşe gerçekten görünmez, uydurmak yanlış olurdu.
   */
  /*
   * KANAT ŞEKLİ TUŞLARI — tek yerde kurulup iki yerde çiziliyor:
   * sihirbazın son adımında ve akış bittikten sonra özet kartında.
   *
   * ARTI = O KENARIN UZAK UCU AŞAĞI, iki kanatta da aynı (işaret çevirme
   * geometride, bkz. lKose.js sekilVer). İç bükey köşede üst eksi, alt artı
   * olur: köşe en uzak nokta, duvar boyunca uzaklaşıldıkça kanat açılır.
   */
  /*
   * ───────────────────────────────────────────────────────────────────────
   * ÖLÇÜ SİHİRBAZI FOTOĞRAFLI MEKÂNDA POP-UP.
   *
   * Panelin içinde, öteki ayarların arasında duruyordu; arka plan yüklenince
   * yapılacak İLK ve TEK iş ölçüyü kurmak olduğu halde göze çarpmıyordu.
   * Artık öne çıkan bir pencere.
   *
   * PERDESİ YOK ve sağ tarafa yaslı: adımların çoğu TUVALE tıklamakla
   * ilerliyor (referansın iki ucu, alanın dört köşesi). Arka planı kapatan
   * bir kalıp pencere tam da yapılması gereken işi engellerdi.
   *
   * Öteki mekânlarda (hazır sahneler) eskisi gibi panelin içinde duruyor —
   * orada akış zaten farklı ve yerinde çalışıyor.
   */
  /*
   * SİHİRBAZ PANELİN KENDİSİNDE — ayrı bir pencere değil.
   *
   * Kendi fotoğrafında kart tuvalin üstünde yüzen bir pencereydi; fotoğrafın
   * bir kısmını kapatıyor ve panelde ayrıca boşluk bırakıyordu. Artık sağ
   * panelin içinde, öteki mekânlarda olduğu gibi. Açıkken panelin ölçüyle
   * ilgisi olmayan bölümleri gizleniyor (bkz. olcuAcik), yani kart yerini
   * onlardan alıyor ve ekranda iki iş birbirine karışmıyor.
   */
  const olcuPencereSinifi = ''

  /*
   * GRUBUN DÖRTGENLERİ — liderden türetiliyor.
   *
   * Lider düzenlenmekte olan ekransa onun o anki dörtgeni, değilse kaydı
   * kullanılıyor. Üyelerin gerçek ölçüsü kendi dizilimlerinden geliyor.
   */
  const grupKoseleri = (() => {
    if (!grup || !Array.isArray(grup.uyeler) || grup.uyeler.length < 2) return null
    /*
     * FOTOĞRAFTA TÜRETME YOK.
     *
     * Birleşim tipi (L, U, açılı, içe/dışa) fotoğraftaki şekle hiç
     * karışmıyor: her ekranın yeri ve şekli YALNIZCA kullanıcının
     * tıkladığı dört köşeden geliyor. Türetme açık kaldığında iki ekran
     * tek bir dev eşkenar dörtgene dönüşüyor, yerleştirilmemiş olan da
     * tavana doğru yamuluyordu.
     *
     * Birleşimin fotoğraftaki tek etkisi GÖRSEL: "Tek görsel" seçiliyse
     * resim ekranlara gerçek genişlikleri oranında bölünüyor
     * (bkz. icerikBolme).
     */
    /*
     * ═══════════════════════════════════════════════════════════════
     * FOTOĞRAFTA TÜRETME YOK, KENAR YAPIŞTIRMA VAR.
     *
     * Burada hiçbir şey döndürülmüyordu: her ekran yalnızca kullanıcının
     * tıkladığı dört köşede duruyor. Doğru olan bu — ama birleşik bir
     * grupta ekranlar köşede BİRBİRİNE DEĞMEK zorunda; elle konan
     * köşeler birkaç piksel şaşınca aralarında boşluk kalıyor ve tek
     * görselin bölünmesi de o boşlukta kopuyordu.
     *
     * Şekil hâlâ türetilmiyor: her ekranın SAĞ kenarı olduğu gibi
     * kalıyor, yalnızca SOL kenarı komşusunun sağ kenarına taşınıyor.
     * Yani kullanıcının koyduğu köşeler bozulmuyor, yalnızca dikiş
     * kapanıyor. Yerleştirilmemiş ekran zinciri bölüyor.
     * ═══════════════════════════════════════════════════════════════
     */
    if (scene === 'ozel') {
      const kayitlar = new Map(sabitEkranlar.map((e) => [e.id, e]))
      const koseAl = (id) =>
        id === aktifEkranId ? koseMutlak : kayitlar.get(id)?.oran?.map(oranTuvale)
      const yapisik = new Map()
      /* Köşe sırası: [solÜst, sağÜst, sağAlt, solAlt] (bkz. koseSirala). */
      let oncekiSag = null
      for (const id of grup.uyeler) {
        const k = koseAl(id)
        if (!Array.isArray(k) || k.length !== 4 || k.some((p) => !Number.isFinite(p?.x))) {
          oncekiSag = null
          continue
        }
        const y = oncekiSag
          ? [{ ...oncekiSag[0] }, { ...k[1] }, { ...k[2] }, { ...oncekiSag[1] }]
          : k.map((p) => ({ ...p }))
        yapisik.set(id, y)
        oncekiSag = [y[1], y[2]]
      }
      return yapisik.size ? yapisik : null
    }
    if (!(fotoYer?.genislik > 0)) return null
    const odak =
      fotoOdak > 1
        ? fotoOdak
        : exifOdak > 1
          ? exifOdak
          : fotoYer.genislik * (sahneYakinlik || 1) * 0.785
    if (!(odak > 1)) return null
    const kayitlar = new Map(sabitEkranlar.map((e) => [e.id, e]))
    const liderId = grup.uyeler[0]
    const liderKose =
      liderId === aktifEkranId
        ? koseMutlak
        : kayitlar.get(liderId)?.oran?.map(oranTuvale)
    if (!Array.isArray(liderKose) || liderKose.length !== 4) return null
    const kabinOlcu = (id) => {
      const a = id === aktifEkranId ? ekranAyariAnlik() : kayitlar.get(id)?.ayar
      if (!a) return null
      const m = selectedModel || previewModel
      if (!m) return null
      const dikey = a.orientation === 'portrait'
      const kw = ((dikey ? m.heightMm : m.widthMm) || 500) / 10
      const kh = ((dikey ? m.widthMm : m.heightMm) || 500) / 10
      return { enCm: Math.max(1, a.cols || 1) * kw, boyCm: Math.max(1, a.rows || 1) * kh }
    }
    const olculer = grup.uyeler.map(kabinOlcu)
    if (olculer.some((o) => !o)) return null
    /*
     * KÖŞE YÖNÜ KIRIMIN İŞARETİ.
     * İçe (oda köşesi) ile dışa (kolon köşesi) aynı açının iki yönü;
     * zincir hep aynı yöne kırılınca ikisi aynı çıkıyordu.
     */
    const hamAci = grup.tip === 'duz' ? 0 : grup.tip === 'acili' ? grup.aci || 135 : 90
    const aci = hamAci === 0 ? 0 : grup.lYon === 'disa' ? 360 - hamAci : hamAci
    const acilar = grup.uyeler.slice(1).map(() => aci)
    const dortgenler = grupDortgenleri(
      liderKose,
      oranTuvale({ x: 0.5, y: 0.5 }),
      odak,
      olculer,
      acilar,
    )
    if (!dortgenler) return null
    const harita = new Map()
    grup.uyeler.forEach((id, i) => harita.set(id, dortgenler[i]))
    return harita
  })()

  /*
   * DÜZENLENMEKTE OLAN ÜYE DE GRUPTAN GELİYOR.
   *
   * Sabit ekranlar grup dörtgeniyle çiziliyordu ama elde duran ekran kendi
   * yerinde kalıyordu: grup yarım görünüyordu. Lider kendi yerinde duruyor
   * (grup ondan türüyor); öteki üyeler hesaplanan dörtgene oturuyor.
   *
   * Bağımlılık dörtgenin İMZASI: grupKoseleri her çizimde yeni bir Map
   * olduğu için onu doğrudan bağımlılığa koymak sonsuz döngü olurdu.
   */
  const aktifGrupKose =
    grupKoseleri && aktifEkranId && grup?.uyeler?.[0] !== aktifEkranId
      ? grupKoseleri.get(aktifEkranId) || null
      : null
  const aktifGrupImza = aktifGrupKose
    ? aktifGrupKose.map((k) => Math.round(k.x) + ',' + Math.round(k.y)).join('|')
    : ''
  useEffect(() => {
    if (!aktifGrupKose) return
    elleKoseyeYaz(aktifGrupKose)
    /* İmza değişince yazılıyor; dörtgenin kendisi bağımlılıkta olamaz. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktifGrupImza])

  /*
   * BÖLÜNMÜŞ İÇERİK — hangi ekrana içeriğin hangi dilimi düşüyor.
   *
   * Aynı içeriği "Bölünmüş" seçen ekranlar bir küme oluşturuyor; içerik o
   * kümenin TAMAMINA tek parça seriliyor. Kim hangi dilimi gösterecek,
   * ekranların fotoğraftaki dizilişinden ve gerçek cm ölçülerinden
   * hesaplanıyor (bkz. icerikBolme.js).
   *
   * İçeriğin kimliği (content, contentUrl) ikilisi: aynı havuz öğesini
   * seçen ekranlar aynı adresi taşıyor, dolayısıyla ayrıca bir kimlik
   * saklamaya gerek kalmıyor.
   *
   * Tek başına kalan ekran bölünmez — bölecek kimse yok, içeriğin tamamını
   * gösteriyor. Bu yüzden iki kişiden az küme atlanıyor.
   */

  /*
   * SEÇİM: elde duran ekran her zaman dahil.
   *
   * Kullanıcı zaten onu düzenliyor; "şu an üzerinde çalıştığım ekranla
   * şunu paylaştır" doğal okunuş. Ayrıca elde duran ekran EkEkranlar'da
   * çizilmediği için Shift ile tıklanamıyor; dışarıda bırakmak iki
   * ekranı paylaştırmayı imkânsız kılardı.
   */
  const secilenEkranlar = secimKumesi.length
    ? [...new Set([aktifEkranId, ...secimKumesi].filter(Boolean))]
    : []

  /* Seçilen ekranlar ortak görselli bir küme oluyor. */
  const secimiPaylastir = () => {
    if (secilenEkranlar.length < 2) return
    setIcerikGruplari((l) => [
      ...l.filter((k) => !k.some((x) => secilenEkranlar.includes(x))),
      secilenEkranlar,
    ])
    setSecimKumesi([])
    havuzInputRef.current?.click()
  }

  /*
   * İPUCU BİR KEZ.
   * Çoklu seçim görünmez bir özellik; ilk tıklamada bir kez söyleniyor,
   * birkaç saniye sonra kendiliğinden kalkıyor ve bir daha çıkmıyor.
   */
  const ipucunuGoster = () => {
    try {
      if (localStorage.getItem('vds.shiftIpucu')) return
      localStorage.setItem('vds.shiftIpucu', '1')
    } catch {
      /* Depolama kapalıysa ipucu her açılışta bir kez çıkar; zararsız. */
    }
    setShiftIpucu(true)
    setTimeout(() => setShiftIpucu(false), 5000)
  }

  /*
   * PAYLAŞIMDAKİ EKRANLAR AYNI GÖRSELİ TAŞIR.
   *
   * Tek resmin dilimleri ancak hepsi aynı adresi gösterdiğinde
   * hesaplanabiliyor. Elde duran ekranın içeriği değiştiğinde (havuzdan
   * seçim, yükleme, sürükle-bırak) kümedeki ötekilere de yazılıyor.
   * Değişiklik yoksa liste OLDUĞU GİBİ dönüyor: her render yeni bir dizi
   * üretmek sonsuz döngü olurdu.
   */
  useEffect(() => {
    const kume = paylasimKumesi(aktifEkranId)
    if (!kume) return
    /*
     * BOŞ İÇERİK KÜMEYE YAZILMIYOR.
     *
     * Yeni eklenen ekran "LED EKRAN" (boş) ile doğuyor ve elde duran
     * ekran o oluyor; bu etki o boşluğu kümenin tamamına yazınca
     * 1. ekrana konulmuş görsel siliniyordu. Paylaşım yalnızca
     * GERÇEK bir içerik verildiğinde yayılıyor; boş ekran kümenin
     * görselini zaten gösteriyor (bkz. ekranParcalari).
     */
    if (content === 'led' || content === 'none') return
    setSabitEkranlar((l) => {
      let degisti = false
      const yeni = l.map((e) => {
        if (!kume.includes(e.id)) return e
        const a = e.ayar || {}
        if (a.content === content && (a.contentUrl || null) === (contentUrl || null)) return e
        degisti = true
        return { ...e, ayar: { ...a, content, contentUrl: contentUrl || null } }
      })
      return degisti ? yeni : l
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, contentUrl, aktifEkranId, icerikGruplari, grup])

  /*
   * BİRDEN ÇOK EKRAN = TEK BİRLEŞİM.
   *
   * Hangi ekranların birleşeceği çiplerle seçiliyordu; seçilmeyen ekran
   * tasarımın yanında ayrı duruyordu. Grubu kuran etki yukarıda
   * (duzVarsayilanRef), yeni ekranı içine alan etki de orada: burada ayrıca
   * bir şey yapmaya gerek yok.
   */

  const bolunmusDilimler = (() => {
    const m = selectedModel || previewModel
    if (!m) return null
    const kabinOlcusu = (a) => {
      const dikey = a.orientation === 'portrait'
      const kw = ((dikey ? m.heightMm : m.widthMm) || 500) / 10
      const kh = ((dikey ? m.widthMm : m.heightMm) || 500) / 10
      return { enCm: Math.max(1, a.cols || 1) * kw, boyCm: Math.max(1, a.rows || 1) * kh }
    }
    /*
     * ADAYLAR: paylaşım kümesindeki ekranlar. Eskiden ölçüt "aynı içeriği
     * seçmiş ve Bölünmüş işaretlenmiş olmak"tı; kullanıcı iki işi birden
     * doğru yapmak zorundaydı.
     */
    const adaylar = []
    for (const e of sabitEkranlar) {
      const kume = paylasimKumesi(e.id)
      if (!kume) continue
      /*
       * Birleşmiş gruptaki ekran kendi kaydında değil, yapıştırılmış
       * yerinde. Kayıt bir an için dörtgenini kaybederse yerleştirmede
       * saklanan köşeler ve en son görülen dörtgen yedek: ekranın
       * çizimi BAŞKA bir ekranın seçilmesiyle değişmemeli.
       */
      const k =
        grupKoseleri?.get(e.id) ||
        e.oran?.map(oranTuvale) ||
        yerKoseRef.current[e.id] ||
        sonOranRef.current[e.id]?.map(oranTuvale)
      adaylar.push({
        id: e.id,
        koseler: Array.isArray(k) && k.length === 4 ? k : null,
        ...kabinOlcusu(e.ayar || {}),
        anahtar: kume.join(','),
      })
    }
    /*
     * YERİ BELLİ OLMAYAN EKRAN DA HESABA GİRİYOR — ama yalnızca
     * "bölmeye katılamıyor" damgasıyla. Dışarıda bırakılınca içeriğin
     * TAMAMINI çiziyor ve görsel tekrarlanmış gibi görünüyordu.
     */
    if (aktifEkranId && paylasimKumesi(aktifEkranId)) {
      const yerli = Array.isArray(koseMutlak) && koseMutlak.length === 4
      adaylar.push({
        id: aktifEkranId,
        koseler: yerli ? aktifGrupKose || koseMutlak : null,
        ...kabinOlcusu(ekranAyariAnlik()),
        anahtar: paylasimKumesi(aktifEkranId).join(','),
      })
    }
    if (adaylar.length < 2) return null
    const kumeler = new Map()
    for (const a of adaylar) {
      if (!kumeler.has(a.anahtar)) kumeler.set(a.anahtar, [])
      kumeler.get(a.anahtar).push(a)
    }
    const harita = new Map()
    for (const liste of kumeler.values()) {
      if (liste.length < 2) continue
      const yerli = liste.filter((x) => x.koseler)
      /* Bölünecek bir şey olması için en az iki YERLEŞMİŞ ekran gerekiyor. */
      if (yerli.length < 2) continue
      const d = bolmeDilimleri(yerli)
      if (!d) continue
      for (const [id, v] of d) harita.set(id, v)
      /*
       * ═══════════════════════════════════════════════════════════════
       * YERİ BELLİ OLMAYAN EKRAN — SON BİLİNEN DİLİMİYLE.
       *
       * Yeri olmayan ekran içerik çizmiyordu (tamamını çizerse görsel
       * tekrarlanmış görünüyor). Ama "yeri yok" durumu bir AN için de
       * oluşabiliyor: başka bir ekran seçilince eldeki dörtgen bir
       * çizimlik boşalıyor ve o ekran simsiyah kalıyordu. Kullanıcının
       * gördüğü hata buydu: hangi ekranın görüntülü olduğu, seçili
       * ekrana göre değişiyordu.
       *
       * Bir kez dilimi hesaplanmış ekran o dilimi koruyor; yalnızca hiç
       * yerleştirilmemiş ekran boş kalıyor.
       * ═══════════════════════════════════════════════════════════════
       */
      for (const x of liste) {
        if (x.koseler) continue
        const son = sonDilimRef.current[x.id]
        harita.set(x.id, son || { bos: true })
      }
    }
    /* Hesaplanan dilimler hatırlanıyor (bkz. yukarıdaki yedek). */
    for (const [id, v] of harita) if (!v?.bos) sonDilimRef.current[id] = v
    return harita.size ? harita : null
  })()

  /*
   * PAYLAŞIM NOTU — görsel bu ekrana nereden geliyor.
   * Birleşik grupta görsel birleşimin; ortak görselli kümede ekranların
   * kendi aralarında kurdukları bir bağ, o yüzden ayrılabiliyor.
   */
  const paylasimNotu = (id) => {
    const kume = paylasimKumesi(id)
    if (!kume) return null
    /*
     * Birleşik gruptaki ekranda not YAZILMIYOR: ekranların birleşik olduğu
     * zaten görünüyor, satır yalnızca paneli uzatıyordu.
     */
    const grupta = grup?.uyeler && kume === grup.uyeler
    if (grupta) return null
    const siralar = kume
      .map((x) => ekranOzetleri.find((o) => o.id === x)?.sira)
      .filter(Boolean)
      .join(', ')
    return { metin: t('icerik.ortak') + ' (' + siralar + ')', ayrilabilir: true }
  }

  /* Ortak görsel kümesini bozar; ekranlar görseli kendi tamamında gösterir. */
  const icerikGrubunuAyir = (id) => setIcerikGruplari((l) => l.filter((k) => !k.includes(id)))

  /* Metre yazımı: "2,88". Panelde ve özet satırında aynı biçim. */
  /* Ekrandaki ölçüler santimetre (Rabia). */
  const mYazi = (v) => Math.round((v || 0) * 100).toLocaleString(sayiYeri())
  /* Santim yazımı: "192" ya da "37,5". Sol panelde en/boy santimle yazıyor. */
  const cmYazi = (v) => (Math.round((v || 0) * 10) / 10).toLocaleString(sayiYeri(), { maximumFractionDigits: 1 })

  /*
   * TASARIMDAKİ DİLİMLER — fotoğraf olmadan da.
   *
   * bolunmusDilimler ekranların FOTOĞRAFTAKİ dörtgenlerinden hesaplanıyor;
   * fotoğrafsız bir tasarımda dörtgen yok ve dilim de çıkmıyordu. Sonuç:
   * "Tek görsel" açık bir grupta her kutuda görselin tamamı görünüyor,
   * oysa tasarımda o ekran yalnızca kendi payını gösteriyordu.
   *
   * Burada bölme doğrudan GERÇEK ÖLÇÜLERDEN kuruluyor; WallPreview'daki
   * icerikProplari ile aynı kural: yüzeyin eni kümenin toplam eni, boyu
   * en uzun ekranınki, ekranlar alttan hizalı. İki hesabın ayrışmaması
   * için ikisi de aynı iki sayıya bakıyor (en ve boy).
   */
  /*
   * FOTOĞRAFTAKİ YERLEŞİM 3D'YE AYNEN TAŞINIYOR.
   * Fotoğrafın tasarım ölçeğindeki gerçek boyutu (m), tasarımın fotoğraftaki
   * yeri (0..1) ve bakış açıları. 3D sahne fotoğrafı bu ölçüde, tasarımın
   * arkasına, aynı noktaya koyuyor.
   */
  const fotoYerlesim3d =
    scene === 'ozel' && ozelSahne && yer3d && yer3dOlcek > 0 && fotoYer?.genislik > 0 && fotoYer?.yukseklik > 0
      ? {
          enM: fotoYer.genislik / yer3dOlcek,
          boyM: fotoYer.yukseklik / yer3dOlcek,
          fx: ((Number(yer3d.ux) || 0.5) * tuvalBoyut.w - fotoYer.sol) / fotoYer.genislik,
          fy: ((Number(yer3d.uy) || 0.5) * tuvalBoyut.h - fotoYer.ust) / fotoYer.yukseklik,
          yaw: Number(yer3d.yaw) || 0,
          egim: Number(yer3d.egim) || 0,
          donme: Number(yer3d.donme) || 0,
        }
      : null

  const tasarimDilimleri = (() => {
    const harita = new Map()
    for (const kume of paylasimKumeleri) {
      const uyeler = kume
        .map((id) => ekranParcalari.find((x) => x.id === id))
        .filter((x) => x && x.wm > 0 && x.hm > 0)
      if (uyeler.length < 2) continue
      /* Üst üste / ızgara: görsel hem enine hem boyuna bölünüyor (bkz. ekranSeridi → dizX). */
      if (dizKutu && grup?.uyeler?.length === uyeler.length) {
        const dz = uyeler.map((u) => ekranSeridi.find((x) => x.id === u.id))
        if (dz.every((x) => x && Number.isFinite(x.dizX))) {
          uyeler.forEach((u, k) => {
            harita.set(u.id, {
              sw: dizKutu.en / u.wm,
              sh: dizKutu.boy / u.hm,
              sx: dz[k].dizX / u.wm,
              sy: dz[k].dizY / u.hm,
            })
          })
          continue
        }
      }
      const toplamEn = uyeler.reduce((t, x) => t + x.wm, 0)
      const enBuyukBoy = Math.max(...uyeler.map((x) => x.hm))
      let akan = 0
      for (const u of uyeler) {
        harita.set(u.id, {
          sw: toplamEn / u.wm,
          sh: enBuyukBoy / u.hm,
          sx: akan / u.wm,
          /* Alt kenarlar aynı çizgide: kısa ekrana görselin ALT kısmı. */
          sy: (enBuyukBoy - u.hm) / u.hm,
        })
        akan += u.wm
      }
    }
    return harita
  })()

  /*
   * ÖRNEK GÖRSELİN DOSYASI: elde duran ekranın görsel alanının oranına en
   * yakın hazır dosya (bkz. content.js ornekGorseliSec). Bölünmüş görselde
   * alan bütün ekranların toplamı. Çizim bileşenleri bu turda okuyor.
   */
  if (aktifParca?.wm > 0 && aktifParca?.hm > 0) {
    const d = tasarimDilimleri.get(aktifParca.id)
    ornekGorseliSec((aktifParca.wm * (d?.sw || 1)) / (aktifParca.hm * (d?.sh || 1)))
    ornekVideoSec((aktifParca.wm * (d?.sw || 1)) / (aktifParca.hm * (d?.sh || 1)))
  }

  /*
   * AKORDEON SATIRLARI — ekran başına tek özet kaydı.
   *
   * Açık satır ELDE DURAN ekran: ayarları global durumda (ekranAyariAnlik).
   * Kapalı satırlar kayıtlı ekranlardan okunuyor. İkisi tek listede
   * birleşiyor ki panel, Teknik Özellikler ve PDF aynı kaynaktan beslensin.
   *
   * Kabin ölçüsü ekranın KENDİ yönünden türüyor: previewModel yalnızca elde
   * duran ekranın yönüne göre takla attığı için kapalı satırlarda yanlış
   * ölçü veriyordu (6×6 + 8×6 tasarımda toplam "1 birim" görünmesinin
   * sebebi buydu).
   */
  const ekranOzetleri = [
    ...sabitEkranlar.map((e, i) => ({
      id: e.id,
      sira: e.sira || i + 1,
      acik: false,
      ayar: e.ayar || {},
    })),
    { id: aktifEkranId, sira: aktifSira, acik: true, ayar: ekranAyariAnlik() },
  ]
    .sort((a, b) => (a.sira || 0) - (b.sira || 0))
    .map((r) => {
      /*
       * Kabin ölçüsü ekranın KENDİ yönünden: previewModel yalnızca elde
       * duran ekranın yönüne göre takla atıyor, öbür satırlarda yanlış
       * ölçü veriyordu.
       */
      const m = selectedModel
      const dikey = r.ayar.orientation === 'portrait'
      const ekranModeli =
        m && dikey
          ? { ...m, widthMm: m.heightMm, heightMm: m.widthMm, pixelWidth: m.pixelHeight, pixelHeight: m.pixelWidth }
          : m
      const sut = Math.max(1, r.ayar.cols || 1)
      const sat = Math.max(1, r.ayar.rows || 1)
      /* Ağırlık, güç, ısı ve çözünürlük panelde, pencerede ve PDF'te aynı
         formülden gelsin diye computeSpecs kullanılıyor. */
      const spec = ekranModeli ? computeSpecs(ekranModeli, sut, sat) : null
      return {
        ...r,
        spec,
        kabin: sut * sat,
        enM: spec?.W || 0,
        boyM: spec?.H || 0,
        resW: spec?.resW || 0,
        resH: spec?.resH || 0,
        kabinEnM: (ekranModeli?.widthMm || 0) / 1000,
        kabinBoyM: (ekranModeli?.heightMm || 0) / 1000,
        sut,
        sat,
        /* İçeriği olmayan eski kayıt elde duran ekranın içeriğini gösteriyor. */
        /*
         * KÜÇÜK RESİM, EKRANIN GERÇEKTEN GÖSTERDİĞİ İÇERİK.
         *
         * Kutucuk ekranın KENDİ kaydındaki içeriği gösteriyordu; "Tek
         * görsel" açıkken ekran kümenin görselini gösterdiği hâlde
         * kutucukta siyah (LED) duruyordu. Çizimle kutucuk aynı kaynaktan
         * okuyor: ekranParcalari paylaşım kümesini zaten çözüyor.
         */
        havuzId: (() => {
          const parca = ekranParcalari.find((x) => x.id === r.id)
          const ic = parca?.content ?? (r.ayar.content || content)
          const url = parca ? parca.contentUrl : r.ayar.content ? r.ayar.contentUrl : contentUrl
          return icerikKimligi(ic, url)
        })(),
        /* Bölünmüşse küçük resim o ekranın KENDİ dilimini göstersin. */
        /*
         * Fotoğraflı akışta dörtgenlerden, fotoğrafsız tasarımda gerçek
         * ölçülerden; ikisi de yoksa bölme yok demektir.
         */
        dilim: paylasimKumesi(r.id)
          ? bolunmusDilimler?.get(r.id) || tasarimDilimleri.get(r.id) || null
          : null,
      }
    })

  /*
   * DÜZENLENECEK ALAN ancak fotoğrafta ve ölçü kurulduktan sonra var.
   * Fotoğrafsız sahnede "Alana sığdır" duvar ölçüsüne sığdırıyor,
   * "Alanı düzenle" ise hiç görünmüyor.
   */
  const alanDuzenlenebilir = scene === 'ozel' && !!koseMutlak
  /*
   * İŞARETLENMİŞ ALAN — "Alana sığdır" ancak bu varken bir iş yapıyor.
   * Serbest yerleştirmede alan yok; tasarım doğrudan taşınıyor.
   */
  const alanIsaretli = scene === 'ozel' && Array.isArray(alanNokta) && alanNokta.length === 4


  /*
   * TASARIMIN TOPLAMI — ekranlar yan yana duruyor kabulüyle.
   * Panel, Teknik Özellikler ve PDF bu tek kaynaktan okuyor.
   */
  const tasarimToplami = ekranOzetleri.reduce(
    (t, e) => ({
      kabin: t.kabin + e.kabin,
      resW: t.resW + e.resW,
      resH: Math.max(t.resH, e.resH),
      alan: t.alan + (e.spec?.area || 0),
      agirlik: t.agirlik + (e.spec?.weight || 0),
      gucMax: t.gucMax + (e.spec?.pMax || 0),
      gucTip: t.gucTip + (e.spec?.pTyp || 0),
      /*
       * GRUBUN GERÇEK DIŞ ÖLÇÜSÜ.
       *
       * Tabloda yalnızca yüzey alanı vardı; birleşik grubun duvarda ne
       * kadar yer kapladığı hiçbir yerde yazmıyordu. Enler gerçek
       * ölçüden toplanıyor, boy en uzun ekranınki.
       */
      enM: t.enM + (e.enM || 0),
      boyM: Math.max(t.boyM, e.boyM || 0),
    }),
    { kabin: 0, resW: 0, resH: 0, alan: 0, agirlik: 0, gucMax: 0, gucTip: 0, enM: 0, boyM: 0 },
  )

  /*
   * RAPOR SATIRLARI — Teknik Özellikler, PDF ve tablo bunu okuyor.
   * Ölçüler burada hesaplanmış hâlde gidiyor; alıcı taraf modelden yeniden
   * türetmeye kalkarsa her ekranın kendi yönünü kaybeder.
   */
  const raporEkranlari = ekranOzetleri.map((e) => ({
    sira: e.sira,
    cols: e.ayar.cols || 1,
    rows: e.ayar.rows || 1,
    type: e.ayar.screenType || 'flat',
    orientation: e.ayar.orientation || 'landscape',
    adet: e.kabin,
    wm: e.enM,
    hm: e.boyM,
    resW: e.resW,
    resH: e.resH,
    agirlik: e.spec?.weight || 0,
    gucMax: e.spec?.pMax || 0,
    icerik: icerikHavuzuTam.find((x) => x.id === e.havuzId)?.ad || '',
    bolunmus: !!paylasimKumesi(e.id),
  }))


  /* Ölçü akışı açık mı: panelde yalnızca onun işi görünsün. */
  const olcuAcik = sihirbazAdim > 0 || alanKipi

  /*
   * Ölçüm akışı kapanınca yakınlaştırma da kalkıyor.
   *
   * Yakınlaştırma yalnızca işaretlerken açılabiliyor ama açık kalırsa
   * sonraki araçlar (köşelerden ayarla, taşıma) ölçeksiz koordinat
   * beklediği için fareyi yanlış yere düşürüyordu.
   */
  useEffect(() => {
    if (olcuAcik) return
    setIsaretZoom(1)
    setIsaretKay({ x: 0, y: 0 })
  }, [olcuAcik])

  /*
   * ALANIN KÖŞELERİ DÜZENLEME SIRASINDA TUTAMAKLI.
   *
   * İşaretleme bitince dört nokta kayboluyor, geriye yalnızca kesik çizgi
   * kalıyordu: köşeyi birkaç piksel düzeltmek isteyen kullanıcı alanı
   * BAŞTAN işaretlemek zorundaydı. Düzenleme açıkken noktalar yerinde
   * duruyor ve sürüklenebiliyor; ölçü de kendiliğinden yeniden hesaplanıyor
   * çünkü bütün hesap bu dört noktadan türüyor.
   *
   * Yeni nokta EKLENMİYOR: kontenjan dolu (bkz. ReferansSecici), katmanın
   * saydam kısmı da fareyi bırakıyor, dolayısıyla tasarım yine
   * sürüklenebiliyor.
   */
  /*
   * ALANIN TUTAMAKLARI KENDİLİĞİNDEN AÇILMIYOR.
   *
   * Alan onaylandıktan sonra kenar çizgileri ve tutamakları tuvalde
   * duruyordu: tasarım da çizildiği için ekranda aynı anda hem ölçü
   * araçları hem ürün vardı ve hangisinin ne olduğu karışıyordu.
   *
   * Artık araçlar yalnızca DÜZENLE denince açılıyor (bkz. alaniDuzenle);
   * açıkken tasarım gizleniyor, kapanınca geri geliyor.
   */
  const alanTutamaklari = false


  const lSekilPaneli = (
    <div className="mt-2">
      <div className="text-[14px] font-semibold text-neutral-700 dark:text-neutral-200">
        {t('screen.lSekilBaslik')}
      </div>
      <p className="mt-0.5 mb-0 text-[13px] leading-snug text-neutral-500 dark:text-neutral-400">
        {t('screen.lSekilIpucu')}
      </p>
      {[
        { ad: 'screen.lEgimSol', ustAci: lSolUst, setUst: setLSolUst, altAci: lSolAlt, setAlt: setLSolAlt },
        { ad: 'screen.lEgimSag', ustAci: lSagUst, setUst: setLSagUst, altAci: lSagAlt, setAlt: setLSagAlt },
      ].map(({ ad, ustAci, setUst, altAci, setAlt }) => {
        const oynat = (ayarla, isaret) =>
          ayarla((v) => Math.max(-EGIM_SINIR, Math.min(EGIM_SINIR, v + isaret * EGIM_ADIM)))
        const satir = (etiket, deger, yukari, asagi, yukariYol, asagiYol) => (
          <div className="mt-1.5 flex items-center gap-2">
            <span className="w-11 text-[14px] text-neutral-500 dark:text-neutral-400">{etiket}</span>
            <span className="w-12 text-right text-[15px] font-semibold tabular-nums text-neutral-800 dark:text-neutral-100">
              {deger != null ? (deger > 0 ? '+' : '') + deger + '°' : ''}
            </span>
            <div className="ml-auto flex gap-1.5">
              <SekilTus onClick={yukari} etiket={`${t(ad)} ${etiket} — ${t('screen.lSekilYukari')}`} yol={yukariYol} />
              <SekilTus onClick={asagi} etiket={`${t(ad)} ${etiket} — ${t('screen.lSekilAsagi')}`} yol={asagiYol} />
            </div>
          </div>
        )
        return (
          <div
            key={ad}
            className="mt-1.5 rounded-xl border border-neutral-200 dark:border-[#2c333f] px-2.5 pt-2 pb-2.5"
          >
            <div className="text-[14px] font-semibold text-neutral-800 dark:text-neutral-100">{t(ad)}</div>
            {satir(t('screen.lKenarUst'), ustAci, () => oynat(setUst, -1), () => oynat(setUst, 1), OK_YUKARI, OK_ASAGI)}
            {satir(t('screen.lKenarAlt'), altAci, () => oynat(setAlt, -1), () => oynat(setAlt, 1), OK_YUKARI, OK_ASAGI)}
            {satir(
              t('screen.lKenarIkisi'),
              null,
              () => {
                oynat(setUst, -1)
                oynat(setAlt, -1)
              },
              () => {
                oynat(setUst, 1)
                oynat(setAlt, 1)
              },
              ISARET_ARTI,
              ISARET_EKSI,
            )}
          </div>
        )
      })}
      <div className="mt-1.5 flex gap-1.5">
        <button
          type="button"
          onClick={() => setLTasimaSerbest((a) => !a)}
          className={`flex-1 py-2 rounded-lg text-[13.5px] font-medium border transition-colors ${
            lTasimaSerbest
              ? 'border-brand text-brand'
              : 'border-neutral-200 dark:border-[#2c333f] text-neutral-600 dark:text-neutral-400 hover:border-brand hover:text-brand'
          }`}
        >
          {t(lTasimaSerbest ? 'screen.lTasimaSerbest' : 'screen.lTasimaKose')}
        </button>
        <button
          type="button"
          disabled={!lSolUst && !lSolAlt && !lSagUst && !lSagAlt}
          onClick={() => {
            setLSolUst(0)
            setLSolAlt(0)
            setLSagUst(0)
            setLSagAlt(0)
          }}
          className="flex-1 py-2 rounded-lg text-[13.5px] font-medium border border-neutral-200 dark:border-[#2c333f] text-neutral-600 dark:text-neutral-400 enabled:hover:border-brand enabled:hover:text-brand disabled:opacity-40 transition-colors"
        >
          {t('screen.lEgimSifirla')}
        </button>
      </div>
    </div>
  )

  /* Ekran türü ya da mekân değişince kamera otomatik açıya dönüyor. */
  useEffect(() => {
    setLKacis(null)
  }, [screenType, scene, lKose, cokluAktif])

  const lKoseFotoGeo = (() => {
    if (!lEkran) return null
    if (!duvarDunya || !(duvarDunyaOlcu?.wm > 0) || !refPxCm) return null
    if (!(cizimOlcek > 0) || !(tuvalBoyut.w > 0)) return null
    /* Kanatlar yapılandırmadan (bkz. lEkran): dikişin yeri de buna göre. */
    const solM = lEkran.solCols * cwM
    const sagM = lEkran.sagCols * cwM
    const tamM = solM + sagM
    const boyM = lEkran.rows * chM
    if (!(tamM > 0) || !(boyM > 0)) return null
    /* Ekranın duvardaki yeri: kullanıcı taşıdıysa oradan, yoksa ortalanmış. */
    const yer = ekranDunyaRef.current || {
      x: (duvarDunyaOlcu.wm - tamM) / 2,
      y: (duvarDunyaOlcu.hm - boyM) / 2,
    }
    /*
     * DUVAR YALNIZCA DİKİŞİN YERİNİ VERİYOR.
     *
     * Ölçülmüş düzlem ekranın duvarda nerede durduğunu ve o noktadaki
     * perspektifi biliyor; kırımın kendisi ise bir KÖŞE davranışı ve onu
     * ortak kurucu açıyor (bkz. icBukeyKose). Böylece ölçülmüş duvarla,
     * işaretlenmiş köşe çizgisiyle ve ölçü öncesi varsayılanla kurulan köşe
     * birbirinin aynısı görünüyor — üçü de içe dönük.
     */
    const q = dunyaDortgeni(duvarDunya, yer.x, yer.y, tamM, boyM)
    if (!q) return null
    const t = solM / tamM
    const ara = (a, b) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    return lKanatlariKur(ara(q[0], q[1]), ara(q[3], q[2]))
  })()


  /*
   * L KÖŞESİ İŞARETLENEN ÇİZGİDEN.
   *
   * Ölçülmüş düzlemden türeyen yol (lKoseFotoGeo) ekranı duvarın üstünde bir
   * yere koyuyor ve köşeyi oradan katlıyor; köşenin fotoğrafta NEREDE olduğunu
   * bilmiyor. Burada kullanıcı onu doğrudan gösteriyor.
   *
   * Hesap şöyle yürüyor:
   *  • Çizginin kendisi ölçek veriyor: işaretlenen uzunluk, yazılan santime
   *    bölününce o derinlikte 1 cm kaç piksel ediyor çıkıyor. Referanstan
   *    gelen ölçek uzaktaki bir yüzeye ait olabilir; köşedeki ölçek daha
   *    doğrudur.
   *  • Çizginin eğimi dikişin eğimini veriyor (roll): dünyada dik duran bir
   *    kenar fotoğrafta bu kadar yatıyor.
   *  • Gövde her zamanki iğnedelik kamerayla kuruluyor (kutuGovdesi), yani
   *    iki kanadın birbirine oranı ve perspektifi doğru.
   *  • Son adımda kutunun DİKİŞ kenarı, işaretlenen çizginin ortasındaki
   *    hedef parçaya bir benzerlik dönüşümüyle birebir oturtuluyor. Böylece
   *    kullanıcının gösterdiği yer ile ekranın kırıldığı yer aynı oluyor —
   *    yaklaşık değil, tam.
   *
   * Uydurulan tek şey kanatların açılma açısı: fotoğraf onu söylemiyor.
   * Köşeye karşıdan bakmak varsayılıyor (her kanat 45°).
   */

  /*
   * KÖŞEDEN ÇIKAN ÖLÇEK.
   *
   * İşaretlenen çizginin fotoğraf pikseli, yazılan santime bölününce o
   * derinlikte 1 cm kaç piksel ediyor çıkıyor. Ayrı bir referans adımına
   * gerek bırakmayan şey bu: köşe hem YERİ hem ÖLÇEĞİ veriyor. Üstelik
   * ölçek tam köşenin bulunduğu derinlikte ölçülmüş oluyor — uzaktaki bir
   * yüzeyden alınan referanstan daha doğru.
   */
  const lKoseOlcek = (() => {
    if (lKoseNokta.length !== 2 || !(ozelSahne?.kaynak?.w > 0)) return null
    const koseBoyCm = Number(String(lKoseBoyCm).replace(',', '.'))
    if (!(koseBoyCm > 0)) return null
    const a = lKoseNokta[0]
    const b = lKoseNokta[1]
    const px = Math.hypot((b.x - a.x) * ozelSahne.kaynak.w, (b.y - a.y) * ozelSahne.kaynak.h)
    if (!(px > 1)) return null
    return { px, cm: koseBoyCm, pxCm: px / koseBoyCm }
  })()

  /*
   * İŞARETLENEN ÇİZGİ DİK Mİ.
   *
   * Köşe fotoğrafta dikey bir kenardır. Kullanıcı yanlışlıkla duvar boyunca
   * iki nokta koyarsa (yatay bir çizgi) ortaya anlamlı bir köşe çıkmıyor;
   * sihirbaz bunu söylüyor ve devam ettirmiyor.
   */
  const lKoseDikMi = (() => {
    if (lKoseNokta.length !== 2) return true
    const a = oranTuvale(lKoseNokta[0])
    const b = oranTuvale(lKoseNokta[1])
    const u = Math.hypot(b.x - a.x, b.y - a.y)
    if (!(u > 2)) return false
    return Math.abs(b.y - a.y) >= u * 0.5
  })()

  /* Sihirbazda yazılan ölçünün yanında duran karşılaştırma. */
  const lKabinGenislik = (() => {
    if (!lEkran) return { sol: 0, sag: 0 }
    return { sol: lEkran.solCols * cwM * 100, sag: lEkran.sagCols * cwM * 100 }
  })()

  /* Sihirbazdaki canlı kontrol: ekranın boyu köşenin yüzde kaçı. */
  const lKoseOran = (() => {
    if (!lEkran || lKoseNokta.length !== 2) return 0
    const koseBoyCm = Number(String(lKoseBoyCm).replace(',', '.'))
    if (!(koseBoyCm > 0)) return 0
    const boyCm = lEkran.rows * chM * 100
    return boyCm > 0 ? boyCm / koseBoyCm : 0
  })()

  const lKoseCizgiGeo = (() => {
    if (!lEkran || scene !== 'ozel' || !ozelSahne) return null
    if (lKoseNokta.length !== 2) return null
    const kaynak = ozelSahne.kaynak
    if (!(kaynak?.w > 0) || !(kaynak?.h > 0) || !(tuvalBoyut.w > 0)) return null
    const koseBoyCm = Number(String(lKoseBoyCm).replace(',', '.'))
    if (!(koseBoyCm > 0)) return null

    /* İşaretlenen çizgi, tuval pikselinde. */
    const a = oranTuvale(lKoseNokta[0])
    const b = oranTuvale(lKoseNokta[1])
    if (!(Math.hypot(b.x - a.x, b.y - a.y) > 4)) return null
    /* Kullanıcı hangi ucu önce koyarsa koysun: üstteki üst sayılıyor. */
    const cUst = a.y <= b.y ? a : b
    const cAlt = a.y <= b.y ? b : a

    /*
     * DİKİŞ ÇİZGİNİN ORTASINDA.
     *
     * İşaretlenen çizgi köşenin TAMAMI (örneğin tavandan zemine); ekran onun
     * bir parçası. Oran iki yazılı ölçüden geliyor, tahmin yok.
     */
    const boyCm = lEkran.rows * chM * 100
    const oran = boyCm / koseBoyCm
    const ortaX = (cUst.x + cAlt.x) / 2
    const ortaY = (cUst.y + cAlt.y) / 2
    const yariX = ((cAlt.x - cUst.x) / 2) * oran
    const yariY = ((cAlt.y - cUst.y) / 2) * oran
    return lKanatlariKur(
      ...lKaymayiUygula(
        { x: ortaX - yariX, y: ortaY - yariY },
        { x: ortaX + yariX, y: ortaY + yariY },
      ),
    )
  })()

  /*
   * ÖLÇÜ YAPILMADAN ÖNCEKİ KÖŞE — kullanıcının kendi fotoğrafında.
   *
   * L bir KÖŞE ürünü; fotoğraf eklenir eklenmez düz bir dikdörtgen olarak
   * görünmesi yanlış. Ama o anda köşeyi kuracak hiçbir ölçü yok: duvarın
   * düzlemi ölçülmemiş (lKoseFotoGeo), köşe çizgisi de işaretlenmemiş
   * (lKoseCizgiGeo). Bu yüzden köşe MEKÂNDAN değil ÜRÜNÜN KENDİ DURUŞUNDAN
   * kuruluyor: ekran hafifçe çevrilmiş duruyor ve ikinci kanat o duruşun
   * 90 derece katlanmış yüzü.
   *
   * Hesap yine aynı iğnedelik kamera (kutuGovdesi), yani iki kanadın
   * birbirine oranı ve perspektifi doğru. Uydurulan tek şey ekranın mekâna
   * göre açısı — fotoğraf onu söylemiyor, söyleyemez de. Kullanıcı köşe
   * çizgisini işaretleyince bu yol susuyor ve yerini ölçülmüş köşeye
   * bırakıyor.
   *
   * Hazır fotoğraflı mekânlarda (AVM, meydan) gerekmiyor: orada duvarın
   * dikdörtgeni ölçülü, köşe lKoseGeo'dan geliyor.
   */
  const lKoseHamGeo = (() => {
    if (!lEkran || scene !== 'ozel' || !ozelSahne) return null
    if (lKoseCizgiGeo || lKoseGeo || lKoseFotoGeo) return null
    if (!(cizimOlcek > 0) || !(tuvalBoyut.w > 0) || !(tuvalBoyut.h > 0)) return null
    const hPx = lEkran.rows * chM * cizimOlcek
    if (!(hPx > 2)) return null
    /* Dikiş önerilen yerleşim alanının ortasında, dik. */
    const cx = fotoYer?.merkezXpx > 0 ? fotoYer.merkezXpx : tuvalBoyut.w / 2
    const cy = fotoYer?.merkezYpx > 0 ? fotoYer.merkezYpx : tuvalBoyut.h / 2
    return lKanatlariKur(...lKaymayiUygula({ x: cx, y: cy - hPx / 2 }, { x: cx, y: cy + hPx / 2 }))
  })()

  /*
   * KÖŞE KİPİNDE MİYİZ — düz şerit de 3B katman da o zaman çizilmiyor.
   *
   * lKoseFotoGeo bu satırın üstünde hesaplandığı için kısayol burada duruyor;
   * daha yukarıda tanımlanırsa henüz başlatılmamış değişkeni okur.
   */
  const lKoseCizimi = uKoseGeo || lKoseCizgiGeo || nisYanGeo || lKoseGeo || lKoseFotoGeo || lKoseHamGeo

  /*
   * TASLAK KUTU TUVALDE Mİ.
   *
   * Hem çizim koşulu hem de "ölçü aracı açık mı" sorusunun bir parçası;
   * ikisi ayrı yazılınca kutu görünmeden tasarım gizlenebiliyordu.
   */
  const taslakKutuAcik =
    kutuKipi &&
    alanNokta.length !== 4 &&
    !!olcuKutu &&
    !!taslakKutu &&
    fotoYer?.genislik > 0 &&
    scene === 'ozel' &&
    !!ozelSahne

  /*
   * TUVALDE ÖLÇÜ ARACI VAR MI.
   *
   * Referans noktaları, kenar çizgileri, L köşesi ve taslak kutu — hepsi
   * tam tasarımın duracağı yere konuyor. Tasarım da çizilirse altındaki
   * yeri ne görmek ne tıklamak mümkün oluyor; üstelik ikisi ayrı yerde
   * duruyorsa (kutu solda, tasarım ortada) ekran büsbütün anlaşılmaz
   * hâle geliyor. Araç açıkken tasarım gizli, kapanınca görünür.
   */
  /*
   * ÇİZİMİN KENDİSİ GİZLEME SEBEBİ DEĞİL.
   *
   * L köşesi çizimi (lKoseCizimi) bir KİP değil, iki duvar işaretlendikten
   * sonra kalıcı olarak duran bir SONUÇ. Listeye dahil edilince köşe bir
   * kez işaretlendiğinde "araç açık" bir daha kapanmıyor ve tasarım bir
   * daha hiç çizilmiyordu. İşaretleme sürerken gizlemenin gerekçesi
   * geçerli; onu zaten lKoseKipi anlatıyor.
   */
  /*
   * BİTEN ÖLÇÜ ARTIK GİZLEMİYOR.
   *
   * Kipler işaretleme bittikten sonra da açık kalıyor (çizgiler ekranda
   * dursun diye; onları "Çizgileri gizle" kaldırıyor). Gizleme kuralı
   * doğrudan kipe bakınca tasarım bir daha hiç çizilmiyordu: referans
   * alınmış, alan işaretlenmiş, içerik seçilmiş ama fotoğrafta hiçbir
   * şey yok.
   *
   * Her araç kendi BİTİŞ ölçütüyle susuyor:
   *   referans → ölçek (px/cm) alındı,
   *   alan     → dört köşe kondu.
   */
  /*
   * DUVAR DİBİ PLANI.
   *
   * Kaç tık gerektiği tasarımın kaç duvara yaslandığına bağlı: düz ve
   * kavisli tek duvara (2), L ve açılı bir köşeye (3), U iki köşeye (4),
   * küp ise hiçbir duvara değil zemine oturuyor (2, zemin çizgisi).
   */

  /*
   * ÖLÇÜ BİTTİ Mİ.
   *
   * Ölçek alınmış ve alanın dört köşesi belli: ekranın nereye, hangi
   * büyüklükte duracağı artık biliniyor. Bu noktadan sonra tasarımı
   * gizlemenin hiçbir gerekçesi yok.
   */
  /*
   * Ölçek alındığı anda tasarım çiziliyor: yerleştirme artık ayrı bir
   * işaretleme adımı değil, tutamaklarla yapılan bir ayar.
   */
  const olcuTamam = !!refPxCm


  /*
   * ───────────────────────────────────────────────────────────────────
   * EKRAN EKRAN YERLEŞTİRME
   * ───────────────────────────────────────────────────────────────────
   */
  /*
   * KONAN DÖRTGENLER ELDE TUTULUYOR.
   *
   * Toplama (ortak kenarların yapışması) durumdan okunduğunda son
   * yazılan dörtgen henüz yerine geçmemiş oluyordu ve yapışma hiç
   * çalışmıyordu. Dörtgenler konuldukları anda burada birikiyor.
   */

  /*
   * ═══════════════════════════════════════════════════════════════════════
   * SON BİLİNEN DÖRTGEN — EKRAN BAŞINA, ÜÇÜNCÜ KAYNAK.
   *
   * Elde duran ekranın dörtgeni iki yerden okunuyordu: çizimdeki köşeler
   * (koseMutlak) ve yerleştirmede saklananlar (yerKoseRef). Ölçüldü: ikisi
   * de boş kalabiliyor. O anda başka bir ekrana geçilirse elde duran ekran
   * dörtgensiz sabitleniyor ve fotoğrafta yalnızca dörtgeni olan ekran
   * çizildiği için ortadan kayboluyor.
   *
   * Burada ekranın en son GEÇERLİ dörtgeni oranla saklanıyor. Hiçbir şey
   * hesaplamıyor, yalnızca hatırlıyor: iki asıl kaynak da boşsa kayıt
   * buradan tamamlanabiliyor.
   *
   * TEK BAŞINA YETMİYOR, ÇÜNKÜ ASIL KAYIP DAHA ÖNCEDE. Ölçülen durumda
   * ekran "yerleşmiş" sayılıyor (yerlesmisIdler içinde) ama köşeleri
   * hiçbir kaynakta yok — yani dörtgen ya hiç saklanmamış ya da arada
   * silinmiş. Buradaki hatırlama o durumu kurtarmıyor; yerleştirme
   * defterinin kendisi ayrıca incelenecek. Kayıt yine de duruyor: köşeler
   * bir kez görüldükten sonra kaybolursa ekran artık yerinde kalıyor.
   * ═══════════════════════════════════════════════════════════════════════
   */
  /** Tuval köşelerini orana çeviriyor; geçersizse null. */
  const koseOrani = (kose) => {
    if (!Array.isArray(kose) || kose.length !== 4) return null
    const o = kose.map(tuvalOrana)
    return o.some((q) => !Number.isFinite(q?.x) || !Number.isFinite(q?.y)) ? null : o
  }
  useEffect(() => {
    if (scene !== 'ozel' || !aktifEkranId) return
    const o = koseOrani(koseMutlak)
    if (o) sonOranRef.current[aktifEkranId] = o
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [koseMutlak, aktifEkranId, scene])
  /*
   * İŞARETLENEN DÜZLEMLER AYRI TUTULUYOR.
   *
   * yerKoseRef ekranın ÇİZİLDİĞİ (gerçek ölçüsündeki, çoğu zaman minik)
   * dörtgeni taşıyor. Sıradaki ekranın kilitli kenarı oradan alınınca
   * kenar birkaç pikselik bir çizgiye iniyor ve yeni alan üçgene
   * dönüyordu. Komşuluk kullanıcının İŞARETLEDİĞİ alanın kenarından
   * kurulmalı; işaretlenen dörtgen bu yüzden ayrıca saklanıyor.
   */
  const yerDuzlemRef = useRef({})
  /*
   * KÖŞE SIRASI DÜZELTİLİYOR.
   *
   * Köşeler tıklama sırasıyla saklanıyordu; farklı sırayla tıklayan
   * kullanıcıda dörtgenin köşeleri yer değiştiriyor ve görsel 90 derece
   * dönmüş ya da aynalanmış oturuyordu. Dörtgen artık her zaman
   * [solÜst, sağÜst, sağAlt, solAlt] sırasında.
   */
  const koseSirala = (k) => {
    if (!Array.isArray(k) || k.length !== 4) return k
    const cx = k.reduce((t, q) => t + q.x, 0) / 4
    const cy = k.reduce((t, q) => t + q.y, 0) / 4
    /* Ekran koordinatında y aşağı: açıya göre sıralamak saat yönü veriyor. */
    const sirali = [...k].sort(
      (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
    )
    /* Başlangıç sol üst: merkeze göre hem solda hem yukarıda olan. */
    let bas = 0
    let enIyi = Infinity
    sirali.forEach((q, i) => {
      const puan = q.x - cx + (q.y - cy)
      if (puan < enIyi) {
        enIyi = puan
        bas = i
      }
    })
    return [0, 1, 2, 3].map((i) => sirali[(bas + i) % 4])
  }

  /*
   * YERLEŞMİŞ = YERİNİ BELLİ ETMİŞ EKRAN.
   *
   * Liste (yerlesmisIdler) yalnızca DÖRT KÖŞE adımından doluyordu. Alanını
   * işaretleyerek yerleşen ekran orada görünmediği için yerleşmemiş
   * sayılıyordu: yeni ekran eklenince sıra ona dönüyor ve kullanıcıdan
   * 2. ekranın değil, 1. ekranın ölçüsü yeniden isteniyordu.
   *
   * Kaydında dörtgeni ya da işaretlenmiş alanı olan ekran da yerleşmiş
   * sayılıyor; sıra gerçekten yeri belli olmayan ilk ekrana gidiyor.
   */
  const ekranYerlesti = (x) => {
    if (!x) return false
    if (yerlesmisIdler.includes(x.id)) return true
    const taze = yerKoseRef.current[x.id]
    if (Array.isArray(taze) && taze.length === 4) return true
    const kayit = sabitEkranlar.find((e) => e.id === x.id)
    if (Array.isArray(kayit?.oran) && kayit.oran.length === 4) return true
    if (Array.isArray(kayit?.alan) && kayit.alan.length === 4) return true
    /* Elde duran ekran: dörtgeni ya da işaretlediği alanı varsa yerleşmiştir. */
    if (x.id === aktifEkranId) {
      if (Array.isArray(koseMutlak) && koseMutlak.length === 4) return true
      if (alanNokta.length === 4) return true
    }
    return false
  }

  /* Yerleşmemiş ilk ekranın sırası — ekleme yerleşimi bozmasın diye. */
  const ilkYerlesmemis = () => ekranParcalari.findIndex((x) => !ekranYerlesti(x))

  const yerAktif = yerSira != null && yerSira >= 0 && yerSira < ekranParcalari.length
  const yerEkran = yerAktif ? ekranParcalari[yerSira] : null

  /* Bir ekranın dörtgenini yerine yazıyor: elde duran ekran ayrı yola gidiyor. */
  const dortgeniYaz = (id, kose) => {
    if (!Array.isArray(kose) || kose.length !== 4) return
    /* Elle konan dörtgen, liderden türetmeyi kapatıyor. */
    setElleYerlesti(true)
    if (id === aktifEkranId) {
      elleKoseyeYaz(kose)
      return
    }
    const oran = kose.map(tuvalOrana)
    setSabitEkranlar((l) => l.map((e) => (e.id === id ? { ...e, oran } : e)))
  }


  /*
   * DÖRT KÖŞE KONDUKTAN SONRA DÜZELTİLEBİLİR.
   *
   * Son köşeye tıklayınca sıradaki ekrana atlanmıyordu ve yanlış konan
   * bir köşe için baştan başlamak gerekiyordu. Köşeler sürüklenebilir
   * tutamak olarak duruyor; kullanıcı beğenince onaylıyor.
   */
  /*
   * DÜZENLERKEN EKRAN TUTAMAĞI ANINDA İZLİYOR.
   *
   * Köşeler sürüklenirken yalnızca yeşil kesik çizgi oynuyor, ekran
   * onaylanana kadar eski yerinde duruyordu: kullanıcı duvarı nereye
   * oturttuğunu ancak onaydan sonra görebiliyordu. Yerleşmiş bir ekranın
   * alanı değiştikçe ekran da o düzlemin içinde yeniden hesaplanıyor —
   * perspektifi ve yeri değişiyor, ÖLÇÜSÜ değişmiyor (bkz. yerKaydet →
   * alanaYerlestir).
   */
  const yerNoktaDegisti = (tuvalNoktalari) => {
    setYerNokta(tuvalNoktalari)
    if (tuvalNoktalari.length !== 4) return
    const e = yerEkran
    if (e && yerlesmisIdler.includes(e.id)) yerKaydet(e, tuvalNoktalari)
  }

  /*
   * BİR EKRANI YERLEŞTİRMEYE YA DA DÜZENLEMEYE AL.
   *
   * Yerleşmiş ekranda mevcut dört köşe tutamak olarak geliyor; kullanıcı
   * sürükleyip onaylıyor. Yerleşmemişte boş başlıyor.
   */
  /** Bir ekranın tuvaldeki dört köşesi (yoksa null). */
  const ekranKoseleri = (id) => {
    const taze = yerKoseRef.current[id]
    if (Array.isArray(taze) && taze.length === 4) return taze
    if (id === aktifEkranId && Array.isArray(koseMutlak) && koseMutlak.length === 4) return koseMutlak
    const k = sabitEkranlar.find((e) => e.id === id)?.oran
    return Array.isArray(k) && k.length === 4 ? k.map(oranTuvale) : null
  }

  /*
   * ORTAK KENAR — ÖNCEKİ EKRANIN SEÇİLEN KENARI.
   *
   * Yalnızca kullanıcının seçtiği tip birleşikse veriliyor; sistem
   * hiçbir şey tahmin etmiyor. Yeni ekran bir öncekinin SAĞ ya da SOL
   * kenarından başlıyor; hangisi olduğunu kullanıcı tuvalde o kenara
   * tıklayarak seçiyor (bkz. kenarSecenekleri). Seçilmemişse sağ kenar:
   * soldan sağa kurulum olağan hâli.
   *
   * Sıralı dörtgende 0 sol üst, 1 sağ üst, 2 sağ alt, 3 sol alt.
   *
   * KÜPÜN ÜST YÜZÜ ÜÇ KÖŞEYLE GELİYOR. Beşinci ekran iki yan yüzün üst
   * kenarlarının devamı: ön yüzün iki üst köşesi ve sağ yüzün uzaktaki
   * üst köşesi belli, kullanıcıya yalnızca en arkadaki köşe kalıyor.
   */
  /**
   * Bir ekranın İŞARETLENEN alanı (düzlemi); yoksa çizilen dörtgeni.
   *
   * Komşuluk hep buradan kuruluyor: ekranın kendi dörtgeni gerçek ölçüsünde
   * ve çoğu zaman alanın içinde minik kalıyor, onun kenarından başlayan yeni
   * alan iğne gibi inceliyordu.
   */
  const ekranDuzlemi = (id) => {
    const d = yerDuzlemRef.current[id]
    if (Array.isArray(d) && d.length === 4) return d
    const kayit = sabitEkranlar.find((e) => e.id === id)?.alan
    if (Array.isArray(kayit) && kayit.length === 4) return kayit.map(oranTuvale)
    if (id === aktifEkranId && alanNokta.length === 4) return alanNokta.map(oranTuvale)
    return ekranKoseleri(id)
  }

  const ortakKenar = (hedefId) => {
    const tip = grup?.tip
    if (tip !== 'l' && tip !== 'u' && tip !== 'acili' && tip !== 'kutu') return null
    if (!Array.isArray(grup?.uyeler)) return null
    const j = grup.uyeler.indexOf(hedefId)
    if (j < 1) return null
    if (tip === 'kutu' && j === 4) {
      const on = ekranDuzlemi(grup.uyeler[0])
      const yan = ekranDuzlemi(grup.uyeler[1])
      if (!on || !yan) return null
      return [on[0], on[1], yan[1]]
    }
    const k = ekranDuzlemi(grup.uyeler[j - 1])
    if (!k) return null
    /*
     * KENARI KULLANICI SEÇİYOR — varsayılan yok.
     *
     * Seçilmemişken sağ kenar alınıyordu: kullanıcı soldan devam etmek
     * istediğinde yeni ekran yanlış köşeden başlıyor, düzeltmek için iki
     * köşeyi elle sürüklemek gerekiyordu. Seçim yapılana kadar hiçbir köşe
     * kilitlenmiyor; tuvalde iki kenar da vurgulu duruyor (kenarSecenekleri).
     */
    const secim = yerKenarSecim[hedefId]
    if (secim !== 'sol' && secim !== 'sag') return null
    return secim === 'sol' ? [k[0], k[3]] : [k[1], k[2]]
  }

  /*
   * SEÇİLEBİLİR KENARLAR — önceki ekranın sağı ve solu.
   *
   * Yeni ekranın nereden başlayacağını kullanıcı seçiyor: tuvalde önceki
   * ekranın iki yan kenarı hafifçe vurgulanıyor, tıklanan kenar yeni
   * ekranın kilitli iki köşesi oluyor. Küpün üst yüzünde seçim yok;
   * orada üç köşe iki yan yüzden geliyor.
   */
  /*
   * SIRADAKİ EKRANIN DEVAM EDECEĞİ EKRAN.
   *
   * Birleşik tipte (L, U, açılı, küp) bir önceki ÜYE; grup yokken de
   * sıradaki ekran bir öncekinin kenarından devam ediyor. Eskiden yalnızca
   * birleşik tipte çalışıyordu: tek tek yerleştirmede ikinci ekranı
   * birincinin kenarına denk getirmek tamamen göz kararıydı, "ekranın
   * devamı nereden başlıyor" sorusunun tuvalde bir karşılığı yoktu.
   */
  const devamEttigiEkran = () => {
    if (!yerEkran) return null
    const tip = grup?.tip
    if (Array.isArray(grup?.uyeler) && ['l', 'u', 'acili', 'kutu'].includes(tip)) {
      const j = grup.uyeler.indexOf(yerEkran.id)
      if (j < 1) return null
      /* Küpün üst yüzü iki yan yüzün kenarlarından geliyor, tek kenardan değil. */
      if (tip === 'kutu' && j === 4) return null
      return grup.uyeler[j - 1]
    }
    const j = ekranParcalari.findIndex((x) => x.id === yerEkran.id)
    if (j < 1) return null
    const onceki = ekranParcalari[j - 1]
    /* Yeri henüz belli olmayan ekranın kenarı da belli değil. */
    return onceki && ekranYerlesti(onceki) ? onceki.id : null
  }

  const kenarSecenekleri = (() => {
    if (scene !== 'ozel' || !ozelSahne || !yerAktif || !yerEkran) return []
    const oncekiId = devamEttigiEkran()
    if (!oncekiId) return []
    const k = ekranDuzlemi(oncekiId)
    if (!k) return []
    /* Seçim yapılmadıysa hiçbiri seçili değil: ikisi de bekliyor. */
    const secili = yerKenarSecim[yerEkran.id]
    return [
      { yon: 'sag', secili: secili === 'sag', uc: [k[1], k[2]] },
      { yon: 'sol', secili: secili === 'sol', uc: [k[0], k[3]] },
    ]
  })()

  /** Kenara tıklamak: yeni ekran o kenardan başlıyor. */
  const kenariSec = (yon) => {
    if (!yerEkran) return
    const yeni = { ...yerKenarSecim, [yerEkran.id]: yon }
    setYerKenarSecim(yeni)
    const oncekiId = devamEttigiEkran()
    if (!oncekiId) return
    const k = ekranDuzlemi(oncekiId)
    if (!k) return
    /*
     * İKİ KÖŞE KİLİTLİ GELİYOR: yeni ekran komşusunun tam kenarından
     * başlıyor, arada boşluk ya da üst üste binme kalmıyor. Kullanıcıya
     * yalnızca öteki iki köşe kalıyor.
     */
    const kenar = yon === 'sol' ? [k[0], k[3]] : [k[1], k[2]]
    setYerKilit(kenar.length)
    setYerNokta(kenar)
  }

  /*
   * FOTOĞRAFTA YERLEŞTİRİLECEK EKRANLAR.
   *
   * Küpte fotoğrafta yalnızca ön ve sağ yüz ile ÜST yüz görünüyor;
   * arkadaki iki yüz (3 ve 4) fotoğrafa işaretlenmiyor, 3B'de duruyorlar.
   */

  const yerlesecekIdler = (() => {
    const hepsi = ekranParcalari.map((x) => x.id)
    if (grup?.tip !== 'kutu' || !Array.isArray(grup.uyeler) || grup.uyeler.length < 3) return hepsi
    const gizli = new Set(grup.uyeler.slice(2, 4))
    return hepsi.filter((id) => !gizli.has(id))
  })()

  /** Yerleştirmeye başlarken köşeler: varsa kendi dörtgeni, yoksa ortak kenar. */
  /*
   * DÜZENLEMEYE EKRANIN KENDİ KÖŞELERİ DEĞİL, DUVARIN KÖŞELERİ GELİYOR.
   *
   * Yerleşmiş bir ekrana dönünce tutamaklar ekranın KENDİ dörtgenine
   * konuyordu. Ekran o duvarın içinde gerçek ölçüsüyle duruyor ve çoğu
   * zaman alandan küçük; kullanıcı böylece duvarı değil minik dikdörtgeni
   * düzeltiyor, perspektifi veren düzlem elinden kaçıyordu. Düzenlemeye
   * artık o ekran için işaretlenen DUVAR ALANI geliyor (bkz.
   * ekranDuzlemi); ekran onun içinde kendi ölçüsüyle duruyor.
   */
  const yerBaslangici = (id) => {
    const duzlem = yerlesmisIdler.includes(id) ? ekranDuzlemi(id) : null
    const mevcut =
      (Array.isArray(duzlem) && duzlem.length === 4 ? duzlem : null) || ekranKoseleri(id)
    if (mevcut) {
      setYerKilit(0)
      return mevcut
    }
    const kenar = ortakKenar(id)
    /* Küpün üst yüzünde üç köşe kilitli geliyor, ötekilerde iki. */
    setYerKilit(kenar ? kenar.length : 0)
    return kenar || []
  }

  const yerEkraniSec = (sira) => {
    const i = ekranParcalari.findIndex((x) => x.sira === sira)
    if (i < 0) return
    /*
     * İŞARETLENEN ALAN KAYBOLMUYOR.
     *
     * Kaydetme yalnızca "Bu ekranı onayla" düğmesine bağlıydı: dört
     * köşeyi işaretleyip listeden sıradaki ekrana geçen kullanıcı, bir
     * önceki ekranın alanını kaybediyordu. Dört köşe tamamsa geçerken
     * kendiliğinden kaydediliyor.
     */
    if (yerSira != null && yerSira !== i && yerNokta.length === 4) {
      yerKaydet(ekranParcalari[yerSira], yerNokta)
    }
    setYerNokta(yerBaslangici(ekranParcalari[i].id))
    setYerSira(i)
    setSihirbazAdim(3)
  }

  /*
   * DÖRT KÖŞE AKIŞINA DÖNÜŞ — HER ZAMAN AÇIK BİR KAPI.
   *
   * "Tasarımı ekrana getir" dört köşe adımlarını kapatıyor (iki katman
   * aynı tıklamayı bekleyemez) ve panelde geri dönecek bir yer
   * kalmıyordu: kullanıcı tek tek yerleştirmeye dönmek isteyince
   * fotoğrafı değiştirmekten başka yolu yoktu.
   *
   * Burası o dönüşü yapıyor: 3B yerleşim kalkıyor, ekranların eski
   * yerleri siliniyor ve sıra 1. ekrana dönüyor. REFERANS ÖLÇÜYE
   * DOKUNULMUYOR — fotoğrafın ölçeği ikisinin de ortak zemini.
   */
  const dortKoseyeGec = () => {
    setYer3d(null)
    setYerlesimBitti(false)
    /* Eski yerler siliniyor: adımlar 1. ekrandan başlasın. */
    setYerlesmisIdler([])
    yerKoseRef.current = {}
    yerDuzlemRef.current = {}
    setSabitEkranlar((l) => l.map((x) => ({ ...x, oran: null, alan: null })))
    setElleKose(null)
    setElleYerlesti(false)
    setAlanNokta([])
    setAlanKipi(false)
    setRefKipi(false)
    setRef2Kipi(false)
    setLKoseKipi(false)
    setDuzenlemede(false)
    setKutuDuzen(null)
    setTasarimAcik(true)
    /* Sıra doğrudan veriliyor: adım zaten 3 ise efekt yeniden işlemez. */
    setYerNokta([])
    setYerKilit(0)
    setYerSira(0)
    setSihirbazAdim(3)
  }

  /*
   * TIKLANAN DÖRTGEN ŞEKLİ DE ÖLÇÜYÜ DE VERİYOR.
   *
   * Dörtgen, ekranın kabin sayısından gelen ölçüye göre merkezinden
   * yeniden ölçekleniyordu: ekran işaretlenen alandan kayıyor, havada ve
   * yanlış boyutta duruyordu. Ekran artık tıklanan dört köşede duruyor.
   * Duvar ölçüsüne dokunulmuyor — o tek ve ortak, kullanıcının girdiği
   * değer.
   */

  /*
   * ALANI KAYDET — GEZİNMEDEN.
   *
   * Hem onay düğmesi hem de başka ekrana geçiş bu adımı kullanıyor;
   * ikisi ayrı yazıldığında geçişte kaydetme unutulmuştu.
   */
  const yerKaydet = (ekran, nokta, olcuUstu = null) => {
    if (!ekran || !Array.isArray(nokta) || nokta.length !== 4) return null
    /*
     * EKRAN İŞARETLENEN DÖRT KÖŞEDE DURUYOR.
     *
     * Bir ara dörtgen, ekranın kabin sayısından gelen ölçüye göre
     * merkezinden yeniden ölçekleniyordu ("gerçek ölçüyle yerleştir").
     * Tek ekranda bile alandan kayıyordu; birleşik tasarımda ekranın
     * şeritteki eni açısının kosinüsüyle kısaldığı için 90°'ye yakın bir
     * parça ince bir çizgiye iniyordu. Dörtgen artık olduğu gibi
     * yazılıyor: perspektif de ölçü de kullanıcının işaretlediği alandan
     * geliyor. Alanı doldurmak ayrı bir iş: "Alana sığdır".
     */
    /*
     * İŞARETLENEN DÖRTGEN DÜZLEM; TASARIM KENDİ ÖLÇÜSÜNDE.
     *
     * Dörtgen olduğu gibi ekranın yeri sayılıyordu: 0,32 × 0,16 m'lik tek
     * panel, işaretlenen koca cepheyi kaplıyordu. Dört köşe artık yalnızca
     * duvarın düzlemini (perspektifini) veriyor; tasarım o düzlemin içine
     * KENDİ gerçek ölçüsüyle oturuyor (bkz. dortgenOlcusuCm,
     * alanaYerlestir). Alandan küçükse küçük, büyükse taşmış duruyor;
     * doldurmak ayrı bir iş ("Alana sığdır").
     *
     * KONUM: dikeyde düzlemin ÜST kenarına hizalı. Yatayda düz dizilimde
     * ortada; birleşik tipte (L, U, küp, açılı) birleşim kenarına yaslı,
     * yani komşusuyla aynı köşede.
     */
    const duzlem = koseSirala(nokta)
    const olcu = dortgenOlcusuCm(duzlem)
    const ozet = ekranOzetleri.find((x) => x.id === ekran.id)
    /*
     * ÖLÇÜ DIŞARIDAN DA VERİLEBİLİYOR.
     *
     * "Alana sığdır" önce kabin sayısını değiştirip hemen ardından aynı
     * dörtgene yeniden yerleştiriyor. setCols/setRows o anda henüz
     * state'e işlememiş oluyor ve ekranOzetleri ESKİ ölçüyü söylüyor;
     * ekran büyümüş kabin sayısıyla ama eski boyuyla oturuyordu. Yeni
     * ölçü bu yüzden doğrudan veriliyor.
     */
    const enM = olcuUstu?.enM > 0 ? olcuUstu.enM : ozet?.enM || 0
    const boyM = olcuUstu?.boyM > 0 ? olcuUstu.boyM : ozet?.boyM || 0
    let duzgun = duzlem
    let merkez = null
    if (olcu?.enCm > 0 && olcu?.boyCm > 0 && enM > 0 && boyM > 0) {
      let u = Math.max(0.02, (enM * 100) / olcu.enCm)
      let v = Math.max(0.02, (boyM * 100) / olcu.boyCm)
      /*
       * İŞARETLENEN ALANDAN BÜYÜK GELMİYOR (Rabia'nın isteği).
       * Referans ölçeğine göre ekran alandan büyükse alanın dışına
       * taşıyordu. Oran korunarak küçültülüyor; ekran alanın içine sığıyor.
       */
      const tasma = Math.max(u, v)
      if (tasma > 1) {
        u /= tasma
        v /= tasma
      }
      const uyeler = Array.isArray(grup?.uyeler) ? grup.uyeler : []
      const birlesik = ['l', 'u', 'acili', 'kutu'].includes(grup?.tip)
      const j = uyeler.indexOf(ekran.id)
      let u0 = (1 - u) / 2
      if (birlesik && j === 0 && uyeler.length > 1) {
        /* İlk ekran, komşusunun başladığı kenara yaslı. */
        u0 = yerKenarSecim[uyeler[1]] === 'sol' ? 0 : 1 - u
      } else if (birlesik && j > 0) {
        u0 = yerKenarSecim[ekran.id] === 'sol' ? 1 - u : 0
      }
      const uM = u0 + u / 2
      const vM = v / 2
      const yerlesen = alanaYerlestir(duzlem, uM, vM, { u, v }, enM, boyM)
      if (yerlesen) {
        duzgun = yerlesen
        merkez = { u: uM, v: vM }
      }
    }
    setKutuMesaj(null)
    /* Komşunun kilitli kenarı buradan geliyor (bkz. ekranDuzlemi). */
    yerDuzlemRef.current[ekran.id] = duzlem
    yerKoseRef.current[ekran.id] = duzgun
    dortgeniYaz(ekran.id, duzgun)
    /*
     * Düzlem ekranın kendi ALANI olarak saklanıyor: ölçü, taşıma ve
     * "Alana sığdır" hep oradan okuyor (bkz. alanIcindeSurukle).
     */
    if (merkez && ekran.id === aktifEkranId) {
      setAlanNokta(duzlem.map(tuvalOrana))
      setAlanKonum(merkez)
      setAlanOlcek(null)
    }
    const yeni = yerlesmisIdler.includes(ekran.id) ? yerlesmisIdler : [...yerlesmisIdler, ekran.id]
    setYerlesmisIdler(yeni)
    return yeni
  }

  /*
   * ───────────────────────────────────────────────────────────────────────
   * BİR EKRANI KENDİ İŞARETLENEN ALANINA SIĞDIRMA HESABI.
   *
   * Paneldeki "Alana sığdır" bütün tasarımı birden büyütüyordu; sırayla
   * yerleştirmede bu yanlış, çünkü her ekranın KENDİ alanı var. Burada
   * hesap tek ekrana ait: o ekranın dörtgeni kaç metre, kendi ölçüsü kaç
   * metre, aradaki çarpan kaç kabine denk geliyor.
   *
   * ORAN KORUNUYOR: tek çarpan hem sütuna hem satıra uygulanıyor, yani
   * 4 × 1'lik ince bir şerit kare bir alanda kareye dönmüyor. Aşağı
   * yuvarlama taşmayı imkânsız kılıyor — bir kabin daha eklemek alanı
   * aşıyorsa eklenmiyor (bkz. tasarimiAlanaSigdir, aynı kural).
   *
   * Hesap SADECE hesap: hiçbir şeyi değiştirmiyor. Düğmenin altındaki
   * "4 × 4 → 1,28 × 0,64 m" yazısı da bunu okuyor, yani kullanıcı neyin
   * değişeceğini basmadan önce görüyor.
   * ───────────────────────────────────────────────────────────────────────
   */
  const alanaSigdirmaHesabi = (ekran, nokta) => {
    if (!ekran || !Array.isArray(nokta) || nokta.length !== 4) return null
    const olcu = dortgenOlcusuCm(koseSirala(nokta))
    const ozet = ekranOzetleri.find((x) => x.id === ekran.id)
    if (!(olcu?.enCm > 0) || !(olcu?.boyCm > 0) || !ozet) return null
    const c0 = Math.max(1, ozet.ayar?.cols || 1)
    const r0 = Math.max(1, ozet.ayar?.rows || 1)
    const enM = ozet.enM || 0
    const boyM = ozet.boyM || 0
    if (!(enM > 0) || !(boyM > 0)) return null
    /*
     * İKİ EKSEN AYRI — ALAN GERÇEKTEN DOLUYOR.
     *
     * Önce TEK çarpan vardı (iki yönün küçüğü) ve bu tasarımın en-boy
     * oranını koruyordu. Bedeli: oranı alandan farklı olan bir tasarım bir
     * yönde doluyor, ötekinde boşluk bırakıyordu. Ölçülen örnek: 3,59 ×
     * 1,90 m lik alana 3,52 × 1,76 m — yatayda %98, dikeyde %93.
     *
     * Ürün kararı: "sığdır" DOLDURMAK demek; kabin sayısının ve oranın
     * değişmesi sorun değil. Her yön kendi çarpanıyla hesaplanıyor.
     */
    const carpanEn = olcu.enCm / 100 / enM
    const carpanBoy = olcu.boyCm / 100 / boyM
    if (!(carpanEn > 0) || !(carpanBoy > 0)) return null
    /*
     * EN YAKIN KABİNE YUVARLANIYOR — AŞAĞI DEĞİL.
     *
     * Aşağı yuvarlamak taşmayı imkânsız kılıyordu ama bedeli şuydu:
     * 191,9 cm ölçülen 192 cm'lik bir alanda çarpan 5,997 çıkıyor ve bir
     * kabin komple yutuluyor; kullanıcı "sığdır" deyip kenarda parmak
     * kalınlığında boşluk görüyordu. Ürün kararı değişti: sığdırmak
     * DOLDURMAK demek, kabin sayısının değişmesi sorun değil.
     *
     * En yakına yuvarlamak en çok yarım kabin taşma bırakıyor; aşağı
     * yuvarlamak ise bir kabine kadar boşluk bırakıyordu.
     */
    /*
     * TAŞMA YOK — AŞAĞI YUVARLANIYOR.
     *
     * En yakına yuvarlanıyordu ve kabin sayısı tam sayı olmak zorunda
     * olduğu için sonuç yarım kabine kadar şaşabiliyordu: bazen yukarı
     * (ekran işaretlenen alandan TAŞIYOR), bazen aşağı (kenarda boşluk).
     * Ölçülen örnek: 2,40 x 1,68 m lik alana 2,24 x 1,76 m — dikeyde
     * taşma; 1,00 x 1,01 m lik alana 0,96 x 0,96 m — yatayda boşluk.
     *
     * İkisinden biri seçilecekse taşma daha kötü: kullanıcı duvarda
     * olmayan bir yere ekran koymuş oluyor. Artık aşağı yuvarlanıyor ve
     * ekran her zaman işaretlenen alanın İÇİNDE kalıyor.
     *
     * 0,03 pay ölçüm gürültüsü için: 6,998 kabin çıkan bir alanda bir
     * kabini komple yutmak yanlış olurdu (bir kabinin %3 ü ~1 cm).
     * Kalan boşluk en çok bir kabin; paneldeki not ikisini de yazıyor.
     */
    const kabinSayisi = (x) => Math.max(1, Math.min(EN_COK_KABIN_EKSEN, Math.floor(x + 0.03)))
    const c = kabinSayisi(c0 * carpanEn)
    const r = kabinSayisi(r0 * carpanBoy)
    return {
      c0,
      r0,
      c,
      r,
      enM: (enM * c) / c0,
      boyM: (boyM * r) / r0,
      alanEnM: olcu.enCm / 100,
      alanBoyM: olcu.boyCm / 100,
      /* Ölçü düz hesaptan geldiyse kullanıcıya söyleniyor. */
      yaklasik: !!olcu.yaklasik,
      degisti: c !== c0 || r !== r0,
    }
  }

  /*
   * SIRADAKİ EKRANA GEÇİŞ — onay ve sığdırma aynı yoldan gidiyor.
   * İkisi ayrı yazıldığında biri sırayı ilerletmeyi unutuyordu.
   */
  const yerSiradakineGec = (yeni) => {
    if (!yeni) return
    const sonraki = ekranParcalari.findIndex(
      (x) => yerlesecekIdler.includes(x.id) && !yeni.includes(x.id),
    )
    if (sonraki >= 0) {
      setYerSira(sonraki)
      setYerNokta(yerBaslangici(ekranParcalari[sonraki].id))
      return
    }
    setYerNokta([])
    setYerKilit(0)
    /*
     * Hepsi bitti. Köşelere DOKUNULMUYOR: her ekran kullanıcının
     * tıkladığı dört köşede kalıyor.
     */
    setYerSira(null)
    setTasarimAcik(true)
    setSihirbazAdim(0)
  }

  /*
   * "ALANA SIĞDIR" — ekranı büyütüp aynı dörtgene oturtuyor.
   *
   * Onaylamanın kardeşi: ikisi de ekranı işaretlenen alana, alanın
   * eğimiyle koyuyor; farkı ÖLÇÜ. Onay ölçüyü korur, sığdırma alana
   * sığan en çok kabine çıkar. Bu yüzden ikisi de aynı adımı atıyor:
   * kaydet, sıradaki ekrana geç.
   */
  const yerEkraniSigdir = () => {
    if (yerNokta.length !== 4 || !yerEkran) return
    const h = alanaSigdirmaHesabi(yerEkran, yerNokta)
    if (!h) return
    if (yerEkran.id === aktifEkranId) {
      setCols(h.c)
      setRows(h.r)
    } else {
      setSabitEkranlar((liste) =>
        liste.map((x) =>
          x.id === yerEkran.id
            ? { ...x, ayar: { ...(x.ayar || {}), cols: h.c, rows: h.r } }
            : x,
        ),
      )
    }
    /*
     * SIĞDIRMANIN SONUCU EZİLMİYOR.
     *
     * Düzenlenmekte olan ekranda ölçü değişince devreye giren perspektif
     * düzeltmesi (bkz. sonOlcuRef) ekranı ESKİ konumuna göre yeniden
     * kuruyor: küçük ekranın SOL ÜST köşesi yerinde kalsın diye büyüyen
     * ekranı oradan başlatıyor. Ölçülen örnek: 0,96 × 0,48 m lik ekran
     * 3,52 × 1,76 m ye çıkınca doğru BOYDA ama 110 piksel sağa kaymış
     * olarak, işaretlenen alanın dışında duruyordu.
     *
     * Yeni ölçü burada kaydediliyor: düzeltme "ölçü değişmedi" görüp
     * karışmıyor ve dörtgen yerKaydet'in bıraktığı gibi, alanın ortasında
     * kalıyor. Aynı korumayı tasarimiAlanaSigdir da kullanıyor.
     *
     * Yalnızca düzenlenen ekranda: ötekinde ekranWm zaten değişmiyor,
     * oraya yazmak düzeltmeyi bir sonraki gerçek ölçü değişikliğinde
     * yanıltırdı.
     */
    if (yerEkran.id === aktifEkranId) sonOlcuRef.current = { w: h.enM, h: h.boyM }
    setYerSigdirilanIdler((l) => (l.includes(yerEkran.id) ? l : [...l, yerEkran.id]))
    yerSiradakineGec(yerKaydet(yerEkran, yerNokta, { enM: h.enM, boyM: h.boyM }))
  }

  /*
   * SIRASI GELEN EKRANIN ÖZETİ VE SIĞDIRMA ÖNİZLEMESİ.
   * Panel bunlardan okuyor; render sırasında hesaplanıyor ki köşe
   * işaretlendikçe yazılar da anında değişsin.
   */
  const yerAktifOzet = yerEkran ? ekranOzetleri.find((x) => x.id === yerEkran.id) : null
  /*
   * ───────────────────────────────────────────────────────────────────
   * DUVAR ÖLÇÜSÜ GİRME — başlat, vazgeç, kaydet.
   *
   * Köşeler saat yönünde sol üstten sıralanıyor (koseSirala): duvarın
   * dönüşümü dört köşeyi (0,0)-(en,0)-(en,boy)-(0,boy) dikdörtgenine
   * eşliyor, sıra bozuksa duvar ters ya da çapraz kurulur.
   *
   * Oran olarak saklanıyor; yakınlaştırma duvarı kaydırmasın.
   * ───────────────────────────────────────────────────────────────────
   */
  const metreOku = (v) => Number(String(v).replace(',', '.'))
  const duvarOlcusuneBasla = () => {
    setDuvarOlcuNokta([])
    setDuvarEnGiris('')
    setDuvarBoyGiris('')
    setDuvarOlcuKipi(true)
  }
  const duvarOlcusunuBirak = () => {
    setDuvarOlcuKipi(false)
    setDuvarOlcuNokta([])
  }
  const duvarOlcusuHazir =
    duvarOlcuNokta.length === 4 && metreOku(duvarEnGiris) > 0 && metreOku(duvarBoyGiris) > 0
  const duvarOlcusunuKaydet = () => {
    if (!duvarOlcusuHazir) return
    const kose = koseSirala(duvarOlcuNokta).map(tuvalOrana)
    const yeniDuvar = { id: 'd' + Date.now(), kose, enM: metreOku(duvarEnGiris), boyM: metreOku(duvarBoyGiris) }
    setDuvarlar((l) => [...l, yeniDuvar])
    duvarOlcusunuBirak()
    if (getirBekliyor) {
      setGetirBekliyor(false)
      tasarimiDuvaraGetir(yeniDuvar)
    }
  }

  /*
   * ═══════════════════════════════════════════════════════════════════
   * TASARIMI DUVARA PERSPEKTİFLİ GETİR.
   *
   * Eskiden tasarım fotoğrafa DÜZ (karşıdan bakılıyormuş gibi) geliyordu:
   * iki noktalı referans yalnızca ölçek veriyor, duvarın ne kadar yana
   * döndüğünü söylemiyor. Ölçüsü girilmiş bir duvarın dört köşesi ise o
   * duvarın perspektifini tam veriyor (bkz. duvarDunyasi). Tasarım artık
   * o duvara gerçek ölçüsüyle, duvarın yamukluğuyla oturuyor.
   *
   * Yerleşim: ekranlar tasarım ekranındaki sırayla yan yana, bütünü
   * duvarda yatayda ortada; dikeyde ortası göz hizasında (1,7 m), duvar
   * yetmiyorsa duvarın içinde kalacak kadar çekiliyor.
   *
   * Her ekran dört köşeyle yerleşmiş gibi kaydediliyor: düzlemi duvarın
   * kendisi, yani "Düzenle" ile açılınca duvarın köşeleri geliyor.
   * ═══════════════════════════════════════════════════════════════════
   */
  const GOZ_HIZASI_M = 1.7
  const tasarimiDuvaraGetir = (d) => {
    if (!d || !Array.isArray(d.kose) || d.kose.length !== 4) return false
    const duvarKose = d.kose.map(oranTuvale)
    const dunya = duvarDunyasi(duvarKose, d.enM, d.boyM)
    if (!dunya) return false
    const parcalar = ekranParcalari
      .filter((x) => yerlesecekIdler.includes(x.id))
      .map((p) => {
        const o = ekranOzetleri.find((x) => x.id === p.id)
        return { p, w: o?.enM || p.wm || 0, h: o?.boyM || p.hm || 0 }
      })
      .filter((x) => x.w > 0 && x.h > 0)
    if (!parcalar.length) return false
    const W = parcalar.reduce((t, x) => t + x.w, 0)
    const H = Math.max(...parcalar.map((x) => x.h))
    const x0 = (d.enM - W) / 2
    /* Duvarın koordinatında y ÜSTTEN aşağı ölçülüyor. */
    let yUst = d.boyM - GOZ_HIZASI_M - H / 2
    yUst = H <= d.boyM ? Math.min(Math.max(0, yUst), d.boyM - H) : (d.boyM - H) / 2
    let x = x0
    const idler = []
    for (const { p, w, h } of parcalar) {
      const q = dunyaDortgeni(dunya, x, yUst + (H - h) / 2, w, h)
      x += w
      if (!q) continue
      yerDuzlemRef.current[p.id] = duvarKose
      yerKoseRef.current[p.id] = q
      dortgeniYaz(p.id, q)
      idler.push(p.id)
    }
    if (!idler.length) return false
    setYerlesmisIdler((l) => [...new Set([...l, ...idler])])
    setYer3d(null)
    setSihirbazAdim(0)
    setYerSira(null)
    setYerNokta([])
    setYerKilit(0)
    setTasarimAcik(true)
    return true
  }

  const yerSigdirma =
    yerEkran && yerNokta.length === 4 ? alanaSigdirmaHesabi(yerEkran, yerNokta) : null

  /* İki çizginin kesişimi: görünmeyen köşe (bkz. gorunmeyenKoseyiEkle). */
  const yerKenarKesisimi =
    yerCizgi.length >= 4 ? dogruKesisimi(yerCizgi[0], yerCizgi[1], yerCizgi[2], yerCizgi[3]) : null

  /*
   * SON KÖŞEYİ GERİ AL.
   *
   * Yanlış yere tıklayan kullanıcının elinde hiçbir geri dönüş yoktu:
   * köşeyi sürükleyip düzeltmek vardı ama "bu işaretleme baştan olsun"
   * demenin yolu yoktu. Basıldıkça bir köşe siliniyor; dördü de silinip
   * baştan işaretlenebiliyor.
   *
   * KİLİTLİ KÖŞELERE DOKUNMUYOR: komşu ekranla paylaşılan kenarın iki
   * köşesi kenar seçiminden geliyor, silinirse birleşim açılırdı
   * (bkz. kenariSec, yerKilit).
   */
  const yerKoseGeriAl = () => {
    setYerNokta((l) => (l.length > yerKilit ? l.slice(0, -1) : l))
  }

  const yerKenarCizimeGec = () => {
    setYerCizgi([])
    /*
     * DÖRT KÖŞE DOLUYSA YER AÇILIYOR.
     *
     * Düğme eskiden "Köşeleri düzelt"in arkasındaydı: kullanıcı önce onu
     * basıp işaretleri siliyor, sonra ortaya çıkan kenar düğmesine
     * basıyordu — tek bir iş için iki basış. Düğme tek kalınca bu adım
     * buraya taşındı: köşeler zaten doluysa eklenecek yer yok, siliniyor.
     *
     * KİLİTLİ KÖŞELER KALIYOR: komşu ekranla paylaşılan kenar silinirse
     * birleşim açılırdı (bkz. kenariSec, yerKilit).
     */
    setYerNokta((l) => (l.length >= 4 ? l.slice(0, Math.max(0, yerKilit)) : l))
    setYerKenarKipi(true)
  }
  const yerKenarVazgec = () => {
    setYerCizgi([])
    setYerKenarKipi(false)
  }
  /*
   * Köşe kadrajın dışına da düşebiliyor: sınır uygulanmıyor, hesap görüntü
   * düzleminde çalışıyor ve pikselin fotoğrafın içinde olması gerekmiyor.
   */
  const yerKenardanKur = () => {
    if (!yerKenarKesisimi || yerNokta.length >= 4) return
    yerNoktaDegisti([...yerNokta, yerKenarKesisimi])
    setYerCizgi([])
    setYerKenarKipi(false)
  }
  /*
   * ───────────────────────────────────────────────────────────────────────
   * PANELDEKİ "ALANA SIĞDIR" — HER EKRAN KENDİ ALANINA.
   *
   * Düğme tasarımın TAMAMINI TEK bir dörtgene sığdırmaya çalışıyordu
   * (alanNokta). Ekranlar sırayla yerleştirildiğinde o dörtgen "işaretlenen
   * alan" değil, yalnızca EN SON düzenlenen ekranın alanı oluyor: üç
   * ekranlık bir tasarım tek ekranın alanına sıkıştırılıyor, sonuç ne o
   * alanı dolduruyor ne de ötekilere dokunuyordu. Kullanıcının gördüğü şey
   * "basıyorum ama alana tam sığmıyor" idi.
   *
   * Artık her yerleşmiş ekran KENDİ işaretlediği alana sığıyor. Hesap ekran
   * kartındaki düğmeyle birebir aynı (alanaSigdirmaHesabi): iki eksen ayrı,
   * en yakın kabine yuvarlanıyor. Böylece ölçümün tamamı doluyor.
   *
   * Hiç ekran yerleşmemişse eski yol duruyor: orada tek bir alan var ve
   * tasarımın tamamı ona giriyor (bkz. tasarimiAlanaSigdir).
   * ───────────────────────────────────────────────────────────────────────
   */
  /*
   * ALANA SIĞDIR — GERİ AL.
   * Sığdırma sütun/satırı ve ekranların fotoğraftaki yerini değiştiriyor;
   * beğenilmezse eski hâle dönmenin yolu yoktu. Basmadan hemen önceki
   * durum saklanıyor, "Geri al" onu aynen geri koyuyor (Rabia'nın isteği).
   */
  const [sigdirOncesi, setSigdirOncesi] = useState(null)
  const sigdirOncesiniSakla = () =>
    setSigdirOncesi({
      cols, rows, orientation, width, height, aktifDuvar, sabitEkranlar, yerlesmisIdler, yerSigdirilanIdler,
      yerKose: { ...yerKoseRef.current },
      yerDuzlem: { ...yerDuzlemRef.current },
    })
  const sigdirmayiGeriAl = () => {
    const k = sigdirOncesi
    if (!k) return
    setCols(k.cols)
    setRows(k.rows)
    setOrientation(k.orientation)
    setWidth(k.width)
    setHeight(k.height)
    setAktifDuvar(k.aktifDuvar ?? null)
    setSabitEkranlar(k.sabitEkranlar)
    setYerlesmisIdler(k.yerlesmisIdler)
    setYerSigdirilanIdler(k.yerSigdirilanIdler)
    yerKoseRef.current = k.yerKose
    yerDuzlemRef.current = k.yerDuzlem
    for (const [id, q] of Object.entries(k.yerKose)) if (q) dortgeniYaz(id, q)
    setSigdirOncesi(null)
  }

  const tumEkranlariAlanlarinaSigdir = () => {
    const hedefler = ekranParcalari.filter((x) => yerlesmisIdler.includes(x.id))
    if (!hedefler.length) return false
    let oldu = false
    for (const e of hedefler) {
      const duzlem = ekranDuzlemi(e.id)
      if (!Array.isArray(duzlem) || duzlem.length !== 4) continue
      const h = alanaSigdirmaHesabi(e, duzlem)
      if (!h) continue
      if (e.id === aktifEkranId) {
        setCols(h.c)
        setRows(h.r)
        /* Ölçü değişince devreye giren düzeltme sonucu ezmesin. */
        sonOlcuRef.current = { w: h.enM, h: h.boyM }
      } else {
        setSabitEkranlar((liste) =>
          liste.map((x) =>
            x.id === e.id ? { ...x, ayar: { ...(x.ayar || {}), cols: h.c, rows: h.r } } : x,
          ),
        )
      }
      setYerSigdirilanIdler((l) => (l.includes(e.id) ? l : [...l, e.id]))
      yerKaydet(e, duzlem, { enM: h.enM, boyM: h.boyM })
      oldu = true
    }
    return oldu
  }

  const yerEkraniOnayla = () => {
    if (yerNokta.length !== 4 || !yerEkran) return
    /* Sıra, yerleşmemiş ilk ekrana geçiyor (küpte arka yüzler atlanıyor). */
    yerSiradakineGec(yerKaydet(yerEkran, yerNokta))
  }


  /*
   * FOTOĞRAF, REFERANS VE YERLEŞİM TARAYICIDA KALICI.
   *
   * Sayfa yenilendiğinde (ya da sunucu bağlantısı kopup uygulama kendini
   * tazelediğinde) blob: adresi ölüyor ve fotoğrafla birlikte bütün ölçüm
   * gidiyordu. Durum IndexedDB'ye yazılıyor; açılışta aynı fotoğraf, aynı
   * referans ve aynı yerleşim geri geliyor (bkz. fotoDeposu.js).
   *
   * Yazma geciktiriliyor: sürükleme sırasında saniyede onlarca kez
   * değişen bir durumu her seferinde diske yazmak gereksiz.
   */
  /*
   * TASARIM TARAYICIYA KAYDEDİLMİYOR.
   *
   * Burada fotoğraf, ölçüm ve tasarımın tamamı IndexedDB'ye yazılıyordu;
   * açılışta geri yüklenen de buydu. Kayıt kalktığı için yazma da kalktı
   * (bkz. yukarıdaki mekaniSil). "Sıfırla" ve ayrılma uyarısı aynen
   * çalışıyor.
   */
  /*
   * KAYITTAN GERİ YÜKLEME.
   *
   * Tasarım (model, ekranlar, birleşim) yukarıdaki taslak efektinde
   * kuruluyor; burada fotoğrafın kendisi ve ona ait ölçüm geri geliyor.
   * Ölçüm akışı KAPALI açılıyor: kullanıcı yarım kalmış bir adımın değil,
   * bitmiş düzenin karşısına çıkıyor ("Yerleşimi düzenle" ile geri açabilir).
   */
  mekaniGeriYukleRef.current = (kayit) => {
    if (!kayit?.blob) return
    const url = URL.createObjectURL(kayit.blob)
    const gorsel = new Image()
    gorsel.onload = () => {
      ozelSahneGorsel.current = gorsel
      if (kayit.sahne) setOzelSahne({ ...kayit.sahne, dosya: url })
      /* Kayıtta hangi mekân seçiliyse o: kullanıcı "Mekân yok"ta bıraktıysa
         fotoğraflı mekâna fırlatılmıyor, fotoğraf yine elinin altında. */
      if (!kayit.taslak?.scene || kayit.taslak.scene === 'ozel') setScene('ozel')
      const f = kayit.foto || {}
      setRefNokta(Array.isArray(f.refNokta) ? f.refNokta : [])
      setRefUzunlukCm(f.refUzunlukCm ?? '')
      setRefBoyCm(f.refBoyCm ?? '')
      setRefTur(f.refTur || 'cizgi')
      if (f.fotoOdak) setFotoOdak(f.fotoOdak)
      if (f.exif35) setExif35(f.exif35)
      setAlanNokta(Array.isArray(f.alanNokta) ? f.alanNokta : [])
      if (f.alanKonum) setAlanKonum(f.alanKonum)
      setAlanOlcek(f.alanOlcek ?? null)
      setElleYerlesti(!!f.elleYerlesti)
      setYerlesmisIdler(Array.isArray(f.yerlesmisIdler) ? f.yerlesmisIdler : [])
      setYerKenarSecim(f.yerKenarSecim || {})
      setYerlesimBitti(!!f.yerlesimBitti)
      /* 3B yerleşim kayıttan geri geliyor: sayfa yenilenince kaybolmuyor. */
      setYer3d(f.yer3d && Number.isFinite(f.yer3d.ux) ? f.yer3d : null)
      setSihirbazAdim(0)
      setRefKipi(false)
      setAlanKipi(false)
      setYerSira(null)
      /* Tuval ölçüsü bilinince orandan piksele çevriliyor. */
      elleKoseOranRef.current = Array.isArray(f.elleKose) ? f.elleKose : null
    }
    gorsel.src = url
  }

  /* Geri yüklenen köşeler: tuval ölçülünce piksele çevriliyor. */
  useEffect(() => {
    const oran = elleKoseOranRef.current
    if (!oran || !(tuvalBoyut.w > 0) || !(tuvalBoyut.h > 0)) return
    elleKoseOranRef.current = null
    elleKoseyeYaz(oran.map(oranTuvale))
  }, [tuvalBoyut.w, tuvalBoyut.h])

  /*
   * FOTOĞRAFA GEÇİNCE ÖLÇÜM BÖLÜMÜ AÇILIYOR.
   *
   * Ölçüm yapılırken panelde görünmesi gereken şey ölçüm; mekân listesi
   * o sırada kapalı duruyor ve başlığında hangi mekânın seçili olduğu
   * yazıyor. Başka bir mekâna geçilince tersi oluyor.
   */
  useEffect(() => {
    setSagBolum(scene === 'ozel' ? 'olcum' : 'mekan')
  }, [scene])

  /*
   * REFERANS BİTİNCE TASARIM FOTOĞRAFIN ÜSTÜNE GELİYOR — TEK YÖNTEM.
   *
   * Eskiden iki yol vardı: birleşik bir tasarım (L, U, küp, açılı) bütün
   * hâlinde geliyor, tek ekran ya da düz dizilim ise EKRAN EKRAN, her
   * birinin dört köşesi tıklanarak yerleştiriliyordu. İkinci yol
   * kullanıcıdan fotoğrafın perspektifini elle çizmesini istiyor; ekran
   * başına dört tıklama, yanlış tıklamada baştan. Kullanıcı tek yöntem
   * istedi ve doğru yöntem bu: ölçü zaten referanstan biliniyor, geriye
   * tasarımın NEREDE duracağı ve hangi açıdan görüneceği kalıyor.
   *
   * Tasarım gerçek ölçüsünde fotoğrafın ortasına geliyor; üstünden
   * sürüklemek taşıyor, boşluktan sürüklemek döndürüyor (bkz.
   * FotoYerlesim3D). Dört köşe akışının kodu duruyor ama artık hiçbir
   * yerden başlatılmıyor.
   */
  useEffect(() => {
    if (scene !== 'ozel' || !ozelSahne) return
    if (sihirbazAdim !== 3) return
    /*
     * KÜP BÜTÜN HÂLİNDE GELİYOR.
     *
     * Kutunun arka iki yüzü ve kapağı fotoğrafta hiç görünmüyor; dört
     * köşesi işaretlenecek bir yüzey yok. Eldeki duruş korunuyor, başlangıç
     * eğimi de hafif yukarıdan: üst kapak görünsün.
     */
    if (grup?.tip === 'kutu') {
      setYerNokta([])
      setYerSira(null)
      setSihirbazAdim(0)
      setYer3d((y) => y || { ux: 0.5, uy: 0.5, yaw: 0, egim: 14, donme: refEgimDerece, kilit: false })
      return
    }
    /*
     * EKRANLAR SIRAYLA YERLEŞİYOR.
     *
     * Referans bitince tasarımın TAMAMI fotoğrafın ortasına geliyordu;
     * kullanıcının tek tek yerleştirme isteği buna çarpıyordu. Akış artık
     * sıradaki ekranla başlıyor: her ekranın duracağı yerin dört köşesi
     * işaretleniyor, perspektif oradan çıkıyor. Tasarımı bütün hâlinde
     * isteyen sağdaki "Tasarımı ekrana getir" düğmesini kullanıyor.
     */
    if (yer3d) return
    if (yerSira != null) return
    if (!ekranParcalari.length) return
    const ilk = ekranParcalari.findIndex(
      (x) => yerlesecekIdler.includes(x.id) && !yerlesmisIdler.includes(x.id),
    )
    const i = ilk >= 0 ? ilk : 0
    setYerSira(i)
    setYerNokta(yerBaslangici(ekranParcalari[i].id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sihirbazAdim, scene, ozelSahne])

  /*
   * DÖRT KÖŞE AKIŞI UYKUDA.
   *
   * Akışın kendisi (sıradaki ekran, köşe toplama, kaydetme) yerinde duruyor
   * ama hiçbir düğme onu başlatmıyor. Kodu silmek yerine burada açıkça
   * "kullanılmıyor" diye işaretleniyor: yöntem geri istenirse tek yapılacak
   * şey yukarıdaki etkiyi eski hâline döndürmek.
   */
  void ilkYerlesmemis
  void dortKoseyeGec

  /*
   * ÖLÇÜ DEĞİŞİNCE EKRAN DUVARIN DÜZLEMİNDE BÜYÜYOR.
   *
   * Sütun/satır değiştirince fotoğraftaki ekran olduğu gibi kalıyordu.
   * Sonra dörtgen ekranda (iki boyutta) ölçekleniyordu: bu, perspektifi
   * KORUMUYOR. Perspektifte uzak kenar yakın kenardan kısadır; dörtgeni
   * olduğu gibi büyütmek o oranı dondurup şekli yamultuyor — büyüdükçe
   * ekran duvardan kopuk, eğri bir levha gibi duruyordu.
   *
   * İşaretlenen alan bir DUVAR DÜZLEMİ: ekran o düzlemin içine, yeni
   * gerçek ölçüsüyle yeniden konuyor (homografi, bkz. alanaYerlestir).
   * Perspektif duvarın perspektifi olduğu için her ölçüde doğru kalıyor;
   * gerçek ölçü de referanstan geldiği gibi duruyor.
   *
   * Düzlem yoksa (serbest yerleştirme) eski iki boyutlu ölçek yedek.
   */
  const sonOlcuRef = useRef(null)
  /* Ölçünün HANGİ ekrana ait olduğu: iki ölçü ancak aynı ekranınsa kıyaslanır. */
  const sonOlcuEkranRef = useRef(null)
  useEffect(() => {
    const onceki = sonOlcuRef.current
    const oncekiEkran = sonOlcuEkranRef.current
    sonOlcuRef.current = { w: ekranWm, h: ekranHm }
    sonOlcuEkranRef.current = aktifEkranId
    if (scene !== 'ozel' || !ozelSahne || !elleYerlesti) return
    /*
     * ───────────────────────────────────────────────────────────────────
     * BAŞKA EKRANA GEÇMEK BÜYÜME DEĞİL — EKRANLAR YERİNDE SABİT.
     *
     * Bu etki "ekranın ölçüsü değişti" diye çalışıyor ve dörtgeni o oranda
     * yeniden kuruyor. Ama ölçü, kullanıcı sütun/satır değiştirdiğinde
     * olduğu gibi BAŞKA BİR EKRANA GEÇİLDİĞİNDE de değişiyor: elde duran
     * ekran gidip tıklanan ekran geliyor.
     *
     * O anda kıyaslanan iki ölçü iki AYRI ekrana aitti. 1,92 m'lik ekrandan
     * 1,12 m'lik ekrana geçmek 0,58 kat "küçülme" sayılıyor ve tıklanan
     * ekranın az önce geri yüklenen dörtgeni o oranda eziliyordu: fotoğrafın
     * üstünde ekrana dokunmak onu yerinden oynatıyor, eğimini ve ölçüsünü
     * bozuyordu. Üst üste tıklandıkça bozulma birikiyordu.
     *
     * Ekran kimliği de saklanıyor: kimlik değiştiyse ortada bir büyüme yok,
     * yalnızca yeni ekranın ölçüsü not ediliyor ve dörtgenine DOKUNULMUYOR.
     * Ekranlar ancak kullanıcı sütun/satır değiştirince ya da fareyle
     * sürükleyince yer değiştiriyor.
     * ───────────────────────────────────────────────────────────────────
     */
    if (oncekiEkran != null && oncekiEkran !== aktifEkranId) return
    if (!onceki || !(onceki.w > 0) || !(onceki.h > 0)) return
    if (!(ekranWm > 0) || !(ekranHm > 0)) return
    const sx = ekranWm / onceki.w
    const sy = ekranHm / onceki.h
    if (Math.abs(sx - 1) < 1e-4 && Math.abs(sy - 1) < 1e-4) return
    const k = koseMutlak
    if (!Array.isArray(k) || k.length !== 4) return

    /*
     * DÜZLEMİN İÇİNDE YENİDEN YERLEŞTİRME.
     *
     * Yeri korunuyor: ekran hangi kenara yaslıysa o kenar yerinde kalıyor,
     * büyüme öteki yöne doğru oluyor. Komşusu olan kenar (devam çizgisiyle
     * kurulan ortak kenar) böylece ayrılmıyor.
     */
    const duzlem = alanTuval
    const olcu = duzlem ? dortgenOlcusuCm(duzlem) : null
    if (duzlem && olcu?.enCm > 0 && olcu?.boyCm > 0) {
      const uEski = (onceki.w * 100) / olcu.enCm
      const vEski = (onceki.h * 100) / olcu.boyCm
      const uYeni = (ekranWm * 100) / olcu.enCm
      const vYeni = (ekranHm * 100) / olcu.boyCm
      const u0Eski = (alanKonum?.u ?? 0.5) - uEski / 2
      const v0Eski = (alanKonum?.v ?? 0.5) - vEski / 2
      /* Hangi kenar komşuya yaslı: ona en yakın köşe yerinde kalıyor. */
      const komsu = Object.entries(yerKoseRef.current)
        .filter(([id]) => id !== String(aktifEkranId))
        .flatMap(([, v]) => v || [])
      let sagaYasli = false
      let altaYasli = false
      if (komsu.length) {
        let enYakin = Infinity
        let hangi = -1
        k.forEach((q, i) => {
          for (const r of komsu) {
            const uz = Math.hypot(q.x - r.x, q.y - r.y)
            if (uz < enYakin) {
              enYakin = uz
              hangi = i
            }
          }
        })
        if (enYakin < 40 && hangi >= 0) {
          /* Sıralı dörtgen: 0 sol üst, 1 sağ üst, 2 sağ alt, 3 sol alt. */
          sagaYasli = hangi === 1 || hangi === 2
          altaYasli = hangi === 2 || hangi === 3
        }
      }
      const u0 = sagaYasli ? u0Eski + uEski - uYeni : u0Eski
      const v0 = altaYasli ? v0Eski + vEski - vYeni : v0Eski
      const yeni = alanaYerlestir(
        duzlem,
        u0 + uYeni / 2,
        v0 + vYeni / 2,
        { u: uYeni, v: vYeni },
        ekranWm,
        ekranHm,
      )
      if (yeni) {
        elleKoseyeYaz(yeni)
        setAlanKonum({ u: u0 + uYeni / 2, v: v0 + vYeni / 2 })
        return
      }
    }
    /*
     * ÖLÇEĞİN DAYANAĞI ORTAK KÖŞE.
     *
     * Merkezden ölçeklemek komşuyla paylaşılan kenarı da kaydırıyor ve
     * L birleşimi satır/sütun değişince görünürde ayrılıyordu. Dayanak,
     * başka bir ekranın köşesine EN YAKIN köşe: ortak köşe yerinde
     * kalıyor, ekran yalnızca öteki yöne doğru büyüyüp küçülüyor.
     * Komşu yoksa eskisi gibi merkez.
     */
    const komsuKoseler = Object.entries(yerKoseRef.current)
      .filter(([id]) => id !== String(aktifEkranId))
      .flatMap(([, v]) => v || [])
    let dayanak = {
      x: k.reduce((t, q) => t + q.x, 0) / 4,
      y: k.reduce((t, q) => t + q.y, 0) / 4,
    }
    if (komsuKoseler.length) {
      let enYakin = Infinity
      for (const q of k) {
        for (const r of komsuKoseler) {
          const u = Math.hypot(q.x - r.x, q.y - r.y)
          if (u < enYakin) {
            enYakin = u
            dayanak = q
          }
        }
      }
      /* Çok uzaktaysa komşu sayılmıyor. */
      if (!(enYakin < 40)) {
        dayanak = {
          x: k.reduce((t, q) => t + q.x, 0) / 4,
          y: k.reduce((t, q) => t + q.y, 0) / 4,
        }
      }
    }
    elleKoseyeYaz(
      k.map((q) => ({ x: dayanak.x + (q.x - dayanak.x) * sx, y: dayanak.y + (q.y - dayanak.y) * sy })),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ekranWm, ekranHm])

  const refIsaretleniyor = (refKipi || ref2Kipi) && !refPxCm
  const alanIsaretleniyor = alanKipi && alanNokta.length < 4
  const olcuAraciAcik = refIsaretleniyor || lKoseKipi || alanIsaretleniyor || taslakKutuAcik || yerAktif

  /*
   * YERİNDE 3B KATMAN ÇİZİLİYOR MU.
   *
   * Tek kaynak: hem katmanın kendisi hem de "düz çizimi gizle" kararı
   * buradan okuyor. Ayrı ayrı yazıldıklarında ikisi ayrışıyordu — ölçü
   * kipi katmanı kaldırıyor, "gizle" kararı ise bir kez açılmış
   * uc3dHazir bayrağına bakmaya devam ediyordu: 3B yok, 2B de gizli,
   * ekranda hiçbir şey kalmıyordu.
   */
  const uc3dKatmanVar =
    PANEL.kabinGovdesi &&
    !tasarimGizli &&
    !duvarDunya &&
    YERINDE_3B &&
    surukleAktif &&
    !lKoseCizimi &&
    !refKipi &&
    !lKoseKipi

  /** Dörtgenin merkezi, durusaOturt'un beklediği {cx, cy} adlarıyla. */
  const koseMerkeziCx = (k) => ({
    cx: k.reduce((t, q) => t + q.x, 0) / k.length,
    cy: k.reduce((t, q) => t + q.y, 0) / k.length,
  })

  /** Dörtgenin merkezi — köşelerin ortalaması. */
  const koseMerkezi = (k) => ({
    x: k.reduce((t, q) => t + q.x, 0) / k.length,
    y: k.reduce((t, q) => t + q.y, 0) / k.length,
  })

  /*
   * KABİNİN GÖRÜNEN YÜZLERİ.
   *
   * Tasarımın dörtgeni zaten bir duruştan üretiliyor; aynı duruş ve aynı
   * kamera kabinin sekiz köşesini de veriyor (bkz. kutuGovdesi). Böylece
   * gövde tasarımdan kopamıyor — ayrı bir 3B sahne ve yaklaşık bir duruş
   * yok. Ölçüldü: gövdenin ön yüzü tasarımın dörtgeniyle 0,000 piksel farklı.
   *
   * Derinlik gerçek veri: kabinin depthMm alanı.
   *
   * Düzlem kipinde kapalı — orada duruş ölçülmüş bir homografiden geliyor,
   * açılara ayrılmış hâli elimizde yok.
   */
  const kabinYuzleri = (() => {
    const kaynak = ozelSahne?.kaynak
    /*
     * DÜZLEM KİPİNDE DE GÖVDE VAR.
     *
     * Dört köşe referansında gövde hiç çizilmiyordu, çünkü duruş açıları
     * orada kullanılmıyor. Gerek de yok: duruş zaten ekrandaki dörtgenden
     * çıkarılıyor (durusaOturt) ve gövde ona yapıştırılıyor. Dörtgenin
     * nereden geldiğinin önemi yok.
     */
    if (!refPxCm || !(kaynak?.w > 0)) return null
    if (!Array.isArray(koseMutlak) || koseMutlak.length !== 4) return null
    if (!(previewModel?.depthMm > 0) || !(tasarimWm > 0) || !(tasarimHm > 0)) return null
    const mesafeCm = (izlemeMesafesi || 0) * 100
    const n = koseMutlak.map(tuvalOrana)
    /*
     * DURUŞ, SAKLANAN DEĞERDEN DEĞİL EKRANDAKİ ŞEKİLDEN.
     *
     * Köşeler serbest sürüklenebildiği için kutuDurus artık ekranda duran
     * şekli anlatmıyor olabilir. Gövdeyi ona göre çizmek kabini tasarımdan
     * koparırdı. Bu yüzden duruş her seferinde dörtgenin KENDİSİNDEN
     * çıkarılıyor; saklanan duruş yalnızca aramanın başlangıcı oluyor
     * (sürüklerken sürekliliği o sağlıyor).
     */
    const poz = durusaOturt(
      n,
      tasarimWm * 100,
      tasarimHm * 100,
      refPxCm,
      kaynak.w,
      kaynak.h,
      { ...koseMerkeziCx(n), roll: kutuDurus.roll, yaw: kutuDurus.yaw, pitch: kutuDurus.pitch },
      mesafeCm,
    )
    if (!poz) return null
    /*
     * ───────────────────────────────────────────────────────────────────
     * KALINLIK ESNEMEYLE BÜYÜMÜYOR.
     *
     * Gövde tasarımın GERÇEK ölçüsünden kuruluyor (32 x 16 cm gibi), sonra
     * ön yüzü ekrandaki dörtgene oturtuluyor. Dörtgen işaretlenen alana
     * sığdırıldığında tasarım gerçek ölçüsünün katları kadar büyüyor ve
     * derinlik de aynı katla büyüyordu: 10 cm'lik bir kabin yarım metre
     * kalınlıkta görünüyordu.
     *
     * Çözüm, derinliği o katsayıya BÖLMEK: gövde oturtulurken aynı katla
     * çarpılacağı için ekranda kalan şey kabinin gerçek derinliği oluyor.
     * Katsayı, ekrandaki enin fotoğrafın santim ölçeğindeki karşılığının
     * tasarımın gerçek enine oranı.
     * ───────────────────────────────────────────────────────────────────
     */
    const derinlikCm = (() => {
      const ham = previewModel.depthMm / 10
      if (!(cizimOlcek > 0) || !(tasarimWm > 0)) return ham
      const enPx =
        (Math.hypot(koseMutlak[1].x - koseMutlak[0].x, koseMutlak[1].y - koseMutlak[0].y) +
          Math.hypot(koseMutlak[2].x - koseMutlak[3].x, koseMutlak[2].y - koseMutlak[3].y)) /
        2
      const cizilenM = enPx / cizimOlcek
      const carpan = cizilenM / tasarimWm
      /* Katsayı anlamsızsa (ölçek yok, dörtgen bozuk) dokunma. */
      if (!Number.isFinite(carpan) || carpan <= 0.01) return ham
      return ham / carpan
    })()
    const g = kutuGovdesi(
      tasarimWm * 100,
      tasarimHm * 100,
      derinlikCm,
      refPxCm,
      kaynak.w,
      kaynak.h,
      poz.merkez,
      poz.roll,
      poz.yawRad,
      poz.pitchRad,
      mesafeCm,
    )
    if (!g) return null

    /*
     * GÖVDEYİ DÖRTGENE YAPIŞTIRMA.
     *
     * Elle bozulmuş bir dörtgen gerçek bir dikdörtgenin görüntüsü olmak
     * zorunda değil; o yüzden bulunan duruşun ön yüzü ekrandaki dörtgene tam
     * oturmayabiliyor. İkisi arasındaki fark bir DÜZLEM dönüşümü, yani
     * homografi: bulunan ön yüzden birim kareye, oradan gerçek dörtgene.
     * Aynı dönüşüm sekiz köşeye birden uygulanınca gövde dörtgenin üstüne
     * birebir oturuyor ve perspektifi bozulmuyor.
     */
    const onTuval = g.on.map(oranTuvale)
    const A = duvarDunyasi(onTuval, 1, 1)
    const B = duvarDunyasi(koseMutlak, 1, 1)
    if (!A || !B) return null
    const yapistir = (p) => {
      const u = A.geri(p.x, p.y)
      return u && B.ileri(u.x, u.y)
    }
    const yuzler = []
    for (const y of g.yuzler) {
      const k = y.koseler.map(oranTuvale).map(yapistir)
      if (k.some((q) => !q)) continue
      yuzler.push({ ...y, koseler: k })
    }
    return { yuzler, on: koseMutlak }
  })()

  /*
   * BURADA ESKİ KUTU KURUCULARI VARDI VE KALDIRILDI.
   *
   * oranliDortgen ("fotoğrafın %60'ı" payıyla oranı doğru ama ölçüsü
   * olmayan kutu), dikdortgenMi, kaynakOran ve olcuKutusunuGuncelle.
   * Hepsi ölçüsüz kutu akışına aitti. Tek akış artık referans ölçek.
   *
   * Ölçüyü değiştirmek de ayrı bir yol değil: ölçek belli olduğuna göre yeni
   * santimetre yeni bir kutu demek, "Ölçü kutusunu oluştur" yeniden
   * kuruyor.
   */

  /*
   * KUTUNUN DÖRTGENİ DEĞİŞTİ — FİZİKSEL ÖLÇÜ DEĞİŞMEDİ.
   *
   * Kullanıcı kutuyu taşıyor ya da köşelerinden çekiyor. Bu yalnızca
   * fotoğraftaki görünümü belirler: yer, piksel boyutu, perspektif şekli.
   * enCm/boyCm'e DOKUNULMUYOR — fiziksel ölçü kullanıcının yazdığı sayıdır
   * ve gözle ayarlanamaz.
   */
  const olcuKutusuDegisti = (tuvalKoseler, tur) => {
    if (!Array.isArray(tuvalKoseler) || tuvalKoseler.length !== 4) return
    const oranli = tuvalKoseler.map(tuvalOrana)
    /*
     * KÖŞE SÜRÜKLEME SERBEST.
     *
     * Bir ara çekilen köşeler HEDEF sayılıp gerçek ölçüsündeki dikdörtgenin
     * o hedefe en yakın duruşu aranıyordu (durusaOturt). Niyet doğruydu —
     * şekil hep gerçek bir dikdörtgenin görüntüsü kalsın — ama kullanımda
     * tutmadı: ulaşılamayan bir köşe istendiğinde arama bambaşka bir duruşa
     * atlıyor ve tek bir köşenin ufak hareketi dörtgenin tamamını
     * değiştiriyordu. Kullanıcının elinde kalan şey öngörülemezlikti.
     *
     * Artık köşe nereye çekilirse oraya gidiyor. Şeklin gerçek bir
     * dikdörtgenin görüntüsü olma zorunluluğu kalktı; bozuk dörtgen ve
     * yalayan perspektif denetimleri yerinde (bkz. TaslakKutu).
     *
     * 3B GÖVDE KAYBOLMUYOR. Kabinin yüzleri artık duruş durumundan değil,
     * ekrandaki dörtgenin KENDİSİNDEN çıkarılan duruştan çiziliyor ve
     * dörtgene homografiyle yapıştırılıyor (bkz. kabinYuzleri). Yani şekli
     * elle bozsan da kutu üç boyutlu kalıyor.
     */
    /*
     * DÜZLEM KİPİNDE KUTU SERBEST BİR DÖRTGEN DEĞİL.
     *
     * Düzlem biliniyorsa kutunun perspektifi de belli; kullanıcının
     * sürüklediği şekli olduğu gibi almak o bilgiyi çöpe atardı. Bunun
     * yerine sürüklenen dörtgenin MERKEZİ dünyaya çevriliyor ve kutu o
     * noktada yeniden kuruluyor. Sonuç: kutu taşındıkça perspektifi
     * kendiliğinden düzeliyor — uzağa gidince küçülüyor.
     */
    if (refDuzlem && duzlemeOtur && olcuKutu) {
      const mn = {
        x: oranli.reduce((t2, q) => t2 + q.x, 0) / 4,
        y: oranli.reduce((t2, q) => t2 + q.y, 0) / 4,
      }
      const md = duzlemeDusur(refDuzlem, mn)
      const k = md && duzlemdeKutu(refDuzlem, olcuKutu.enCm, olcuKutu.boyCm, md)
      if (k) {
        setHedefKose(k.koseler)
        setTaslakKutu(k.koseler)
        setHedefTur('taslak')
        return
      }
    }
    setHedefKose(oranli)
    setTaslakKutu(oranli)
    setHedefTur('taslak')
  }


  /*
   * TASARIM BU DUVARA SIĞIYOR MU?
   *
   * Şimdiye kadar denetim fotoğrafın KADRAJINA bakıyordu; oysa soru duvarla
   * ilgili. Duvar tanıtıldıysa karşılaştırma onunla yapılıyor ve cevap somut
   * veriliyor: duvara en fazla kaç kabinlik, kaç metrelik bir ekran girer.
   */
  /*
   * SANTİM METRE SANILDI MI?
   *
   * Duvar ölçüsü metre isteniyor ama insan duvarı santimle ölçüyor: 35,5 × 23
   * yazınca program 35,5 METRELİK bir duvar anlıyor ve tasarım o duvarın
   * yanında birkaç piksel kalıyor — kullanıcının gördüğü şey tasarımın yok
   * olması.
   *
   * Sessizce bölmek yanlış olur: 35 metrelik video duvarları gerçekten var.
   * Bu yüzden düzeltmiyoruz, soruyoruz — ve metre karşılığını da yazıyoruz ki
   * kullanıcı ne yazacağını bilsin.
   */
  const birimSuphesi = useMemo(() => {
    if (!duvarOlcu || !(tasarimWm > 0)) return null
    const oran = tasarimWm / duvarOlcu.wm
    if (oran >= 0.02) return null
    return { wm: duvarOlcu.wm, hm: duvarOlcu.hm, yuzde: oran * 100 }
  }, [duvarOlcu, tasarimWm])

  /*
   * ═══════════════════════════════════════════════════════════════
   * DUVAR ÖLÇÜSÜ BÜTÜN TASARIMLA KARŞILAŞTIRILIYOR.
   *
   * Bir ara fotoğraflı sahnede ölçüt "en büyük tek ekran"a çekilmişti:
   * orada ekranlar ayrı ayrı işaretlenen yüzeylere konduğu için enleri
   * toplamak anlamsız görünüyordu. Ama tanıtılan duvar işin kendisinin
   * ölçüsü ve kullanıcı oraya bütün tasarımın sığıp sığmadığını soruyor.
   * Ölçüt her yerde yine aynı: KAPLANAN ALAN (bkz. kaplananEn —
   * birleşimde enler yan yana toplanmıyor, önden kapladığı kadar).
   * ═══════════════════════════════════════════════════════════════
   */
  const duvaraSigma = useMemo(() => {
    if (lTipiVar) return null
    if (!duvarOlcu || !(tasarimWm > 0) || !(tasarimHm > 0)) return null
    const olcutEn = tasarimWm
    const olcutBoy = tasarimHm
    const sigiyor = olcutEn <= duvarOlcu.wm + 1e-6 && olcutBoy <= duvarOlcu.hm + 1e-6
    if (sigiyor) return null
    const kw = (previewModel?.widthMm || 0) / 1000
    const kh = (previewModel?.heightMm || 0) / 1000
    const enCokSutun = kw > 0 ? Math.floor(duvarOlcu.wm / kw + 1e-6) : 0
    const enCokSatir = kh > 0 ? Math.floor(duvarOlcu.hm / kh + 1e-6) : 0
    return {
      duvar: duvarOlcu,
      sutun: enCokSutun,
      satir: enCokSatir,
      wm: enCokSutun * kw,
      hm: enCokSatir * kh,
      /* Uyarıda yazılan ölçü, karşılaştırmada kullanılanla aynı olmalı. */
      olcutEn,
      olcutBoy,
    }
  }, [lTipiVar, duvarOlcu, tasarimWm, tasarimHm, previewModel])

  /*
   * MESAFE KARTI BOŞSA HİÇ ÇİZİLMİYOR.
   *
   * Taslak kutu varken kartın içindeki mesafe satırı gizleniyor (mesafe
   * yukarıda, en/boy ile aynı yerde soruluyor); geriye yalnızca uyarılar
   * kalıyor. Uyarı da yoksa panelde boş, çerçeveli bir dikdörtgen kalıyordu.
   */
  const mesafeKartiVar =
    !(scene === 'ozel' && ozelSahne && taslakKutu) || !!birimSuphesi || !!duvaraSigma

  const koseAyariniSifirla = () => {
    setElleKose(null)
    setKilitliKose([])
    setElleAci({ yaw: 0, tilt: 0 })
  }

  /* Manuel kip açılırken elde bir dörtgen yoksa fotoğrafın ortasında biri kurulur. */
  const koseKipiAc = () => {
    /*
     * Tutamaklar çizilen tasarımın köşelerinden başlıyor.
     *
     * KAYMA İKİ KEZ EKLENMİYOR: koseMutlak ekranda görünen yeri veriyor ve
     * sürükleme kaymasını ZATEN içinde taşıyor. Olduğu gibi kaydedilince
     * okuma yolunda kayma bir kez daha ekleniyor ve kip açılır açılmaz
     * tasarım yer değiştiriyordu. Saklanan değer kaymasız olmalı — tıpkı
     * koseleriTasi'nda olduğu gibi.
     */
    /*
     * KALİBRE DUVARDA EKRANIN KENDİ DÖRTGENİ TUTULMUYOR.
     *
     * Köşe kipini açmak elleKose'yi dolduruyordu; o dolu olduğu sürece çizim
     * dünya katmanını atlayıp doğrudan o dörtgeni kullanıyor, yani ölçü
     * sistemi devre dışı kalıyordu. Ölçümde belirtisi şuydu: duvarın köşesi
     * çekiliyor ama ekran kılını kıpırdatmıyordu.
     *
     * Duvar kalibre edilmişse köşe kipi DUVARI düzenliyor (bkz. koseleriTasi)
     * ve ekran duvarın koordinat sisteminden kendiliğinden geliyor.
     */
    if (!duvarOlcu && !elleKose && koseMutlak) {
      setElleKose(
        koseMutlak.map((k) => ({
          x: k.x - (elleKayma?.x || 0),
          y: k.y - (elleKayma?.y || 0),
        })),
      )
    }
    /* Yeni düzenleme turunda hiçbir köşe sabit değil. */
    setKilitliKose([])
    if (!hedefKose) {
      setHedefKose([
        { x: 0.3, y: 0.3 },
        { x: 0.7, y: 0.3 },
        { x: 0.7, y: 0.7 },
        { x: 0.3, y: 0.7 },
      ])
    }
    setKoseKipi(true)
  }

  const mekanKayma = (() => {
    if (!surukleAktif) return null
    /*
     * ESNEYEN DUVARLI SAHNELER — TASARIM DUVARIN ÜSTÜNDE KALIYOR.
     *
     * AVM koridoru ve şehir meydanında duvar tuvalin ortasında çiziliyor
     * (bkz. DuvarDilim), yani sıfır kayma = duvarın tam ortası. Buraya
     * öneri kayması ve aşağıdaki kadraj sınırı da ekleniyordu: ikisi de
     * fotoğrafın tamamına göre hesaplandığı için tasarımı duvarın dışına
     * itiyor, ekran duvardan kopmuş gibi, havada duruyordu.
     *
     * Bu iki sahnede kayma yalnızca kullanıcının elle taşımasından
     * geliyor; o da duvarın içinde kalacak kadar sınırlanıyor — ekran
     * duvardan ayrılmıyor, yalnızca duvarın üstünde kayıyor. Taşıma yoksa
     * kayma sıfır: duvarın ortası.
     */
    if (fotoSahne?.duvarKutu) {
      const olcek = cizimOlcek || 0
      /*
       * Pay, kiosk varken gövdenin TAMAMINA göre: ekranın sığdığı yere
       * gövde sığmayabiliyor ve kasa duvarın dışına taşıyordu.
       */
      const payX = Math.max(0, ((mekanDuvarWm - butunWm) * olcek) / 2)
      const payY = Math.max(0, ((mekanDuvarHm - butunHm) * olcek) / 2)
      /*
       * ═══════════════════════════════════════════════════════════
       * DERİNLİĞİ OLAN BİRLEŞİM ZEMİNDE DURUYOR.
       *
       * Tasarım duvarın tam ortasına konuyordu. Düz bir ekran için
       * doğru: duvara asılır. Ama L, U ya da küp duvara asılmaz —
       * kanatları odaya doğru uzanan, YERDE duran bir kurulumdur.
       * Duvarın ortasında çizilince havada asılı duruyor, kanatların
       * nereye bastığı anlaşılmıyordu.
       *
       * Dayanak DUVAR KUTUSUNUN alt kenarı: bu sahnelerde duvarın zeminle
       * buluştuğu yer orası. Sahnenin zeminY çizgisi denendi, o çizgi
       * duvarın dibinden biraz yukarıda kalıyor ve tasarım havada duruyor.
       * ═══════════════════════════════════════════════════════════
       */
      const zeminTasarimi =
        !kioskVar && !!grup && (grup.uyeler || []).length > 1 && grupDerinligiVar
      /*
       * Taşınmadıysa kayma sıfır — duvarın tam ortası. Tek düzeltme,
       * gövdesi uzun bir kioskun kaidesinin tuvalin dışında kalmaması
       * (bkz. kioskiTuvaleAl); gövde zaten sığıyorsa sıfır dönüyor.
       */
      if (!mekanTasindi) return { x: 0, y: zeminTasarimi ? payY : kioskiTuvaleAl(0) }
      return {
        x: Math.max(-payX, Math.min(payX, elleKayma.x)),
        y: kioskiTuvaleAl(Math.max(-payY, Math.min(payY, elleKayma.y))),
      }
    }
    /*
     * ELLE TAŞIMADA İKİNCİ KISIT YOK.
     *
     * Aşağıdaki hesap ekranı fotoğrafın içinde tutuyor; otomatik yerleşim
     * için doğru, elle taşımada ise kullanıcıyı engelliyordu. Kullanıcı
     * taşımaya başladıysa kayma olduğu gibi geçiyor (tek güvence
     * kaymayiSinirla'daki "dörtte biri kadrajda kalsın" kuralı).
     */
    if (mekanTasindi) return { x: elleKayma.x + oneriKaymasi, y: elleKayma.y + oturmaKaymasi }
    const x = elleKayma.x + oneriKaymasi
    let y = elleKayma.y + oturmaKaymasi
    const yer = fotoYer
    if (yer) {
      const merkez = tuvalBoyut.h / 2
      const fotoUst = Math.max(0, merkez + (yer.ust - merkez) * sahneYakinlik)
      const fotoAlt = Math.min(
        tuvalBoyut.h,
        merkez + (yer.ust + yer.yukseklik - merkez) * sahneYakinlik,
      )
      const hPx = tasarimHm * (cizimOlcek || 0)
      const govdeM = ayakVar ? 0.6 : 0
      const govde = govdeM * (cizimOlcek || 0)
      const ust = merkez - hPx / 2
      const alt = merkez + hPx / 2 + govde
      const toplam = alt - ust
      if (toplam >= fotoAlt - fotoUst) {
        y = (fotoUst + fotoAlt) / 2 - (ust + alt) / 2
      } else {
        y = Math.max(fotoUst + 4 - ust, Math.min(fotoAlt - 4 - alt, y))
      }
    }
    return { x, y }
  })()


  /*
   * Satır sayısı YALNIZCA duvar yüksekliğine bağlıdır — kavisli olması sonucu
   * değiştirmez. Kavisin şişkinliği duvar çizgisinin dışına taşar; gerçekte de
   * ekran izleyiciye doğru büküldüğü için doğrusu budur.
   * (Bir ara şişkinliğe yer bırakıp satır azaltmayı denedik: sayılar kendiliğinden
   * değiştiği için kafa karıştırıcı bulundu.)
   */
  /* Satır sınırı da duvardan değil, donanımdan (bkz. colsMax). */
  const rowsMax = EN_COK_KABIN_EKSEN

  /*
   * TASARIM DUVARDAN BÜYÜK OLAMAZ — SINIR TEK YERDE.
   *
   * Hesap yalnızca sağ panelin içindeydi; tuvalin üstündeki +/− düğmeleri
   * donanım sınırını (200) okuyordu ve 1 m'lik duvarda tasarım oradan 1,28
   * m'ye çıkabiliyordu. İki denetim aynı sayıya bakıyor.
   *
   * Kendi fotoğrafında duvar kutusunun bir karşılığı yok (ölçek referanstan
   * geliyor, tasarım fotoğrafın üstünde duruyor): orada sınır yine donanım
   * sınırı.
   */
  const duvarSinirli = !(scene === 'ozel' && ozelSahne) && cwM > 0 && chM > 0
  /* Üst üste: en duvarın tamamı, boy ötekilerden kalan. Izgara: duvar sütun/satıra bölünüyor. */
  const digerlerininBoyu = ekranParcalari.filter((x) => x.id !== aktifEkranId).reduce((t, x) => t + (x.hm || 0), 0)
  const duvardaKalanEn = dizilim
    ? (Number(width) || 0) / izgaraSut
    : aktifDuvarOlcu ? aktifDuvarOlcu.en : Math.max(0, (Number(width) || 0) - digerlerininEni)
  const duvardaBoy = dizilim === 'ust'
    ? Math.max(0, (Number(height) || 0) - digerlerininBoyu)
    : dizilim === 'izgara'
      ? (Number(height) || 0) / izgaraSat
      : aktifDuvarOlcu ? aktifDuvarOlcu.boy : Number(height) || 0
  /*
   * DUVARA SIĞACAK OLAN KİOSKUN TAMAMI.
   *
   * Sınır ekranın metre ölçüsüne bakıyordu; kasa ve kaide hesabın
   * dışındaydı. Duvar küçültülünce ekran içeride kalıyor ama gövde
   * dışarı taşıyordu. Gövde ekranın katı olduğu için duvar payı o
   * katla bölünüyor: kalan yere kaç kabin sığdığı böyle çıkıyor.
   */
  /*
   * KENDİ FOTOĞRAFIM: SINIR FOTOĞRAFTAKİ DUVAR KUTUSU (bkz. FOTO_DUVAR_SINIRI).
   * Kutu tasarımı izlerken (serbest taslak, alan işaretsiz) sınır konmuyor.
   */
  const fotoKutuSinirli =
    FOTO_DUVAR_SINIRI &&
    scene === 'ozel' &&
    !!ozelSahne &&
    cwM > 0 &&
    chM > 0 &&
    olcuKutu?.enCm > 0 &&
    olcuKutu?.boyCm > 0 &&
    !(hedefTur === 'taslak' && alanNokta.length !== 4)
  const sinirEn = fotoKutuSinirli ? olcuKutu.enCm / 100 : duvardaKalanEn
  const sinirBoy = fotoKutuSinirli ? olcuKutu.boyCm / 100 : duvardaBoy
  const colsSinir = duvarSinirli || fotoKutuSinirli
    ? Math.max(1, Math.min(colsMax, Math.floor(sinirEn / govdeEnKat / cwM + 1e-9)))
    : colsMax
  const rowsSinir = duvarSinirli || fotoKutuSinirli
    ? Math.max(
        1,
        Math.min(rowsMax, Math.floor(sinirBoy / govdeBoyKat / chM + 1e-9)),
      )
    : rowsMax
  /* Duvar elle küçültülünce tasarım dışarıda kalabiliyor: söylenmesi gerek. */
  const tasarimDuvardanBuyuk =
    duvarSinirli &&
    (aktifDuvarOlcu
      ? aktifDuvarOlcu.en + 1e-6 < (aktifParca?.gercekWm ?? aktifParca?.wm ?? 0) ||
        aktifDuvarOlcu.boy + 1e-6 < (aktifParca?.hm ?? 0)
      : (Number(width) || 0) + 1e-6 < butunWm || (Number(height) || 0) + 1e-6 < butunHm)
  /*
   * DUVARIN ALT SINIRI TASARIMA BAĞLI DEĞİL.
   *
   * Alt sınır "mevcut ekranı barındıran en küçük ölçü" idi ve 0,1 m'ye YUKARI
   * yuvarlanıyordu: 3 × 32 cm'lik bir tasarımda sınır 0,96 değil 1,00 oluyor,
   * kullanıcı 0,96 yazınca alan sessizce 1'e çekiliyordu. Yani gerçek duvar
   * ölçüsünü yazmak mümkün değildi.
   *
   * Aynı kararı projenin geri kalanı çoktan verdi: sütun/satır üst sınırı da
   * duvardan koparıldı, taşma engellenmiyor yalnızca söyleniyor (bkz.
   * EN_COK_KABIN_EKSEN ve "Tasarım bu duvara sığmıyor" uyarısı). Duvar da
   * aynı kurala giriyor: ne yazıldıysa o. Tasarım sığmıyorsa uyarı zaten var
   * ve çizimde taşan kısım taramayla işaretli.
   *
   * Alt sınır yalnızca sıfır/eksi olmasın diye: 0,1 m.
   */
  /*
   * DUVAR TASARIMDAN KÜÇÜK OLAMIYOR.
   *
   * Alt sınır bir ara tasarımdan koparılmıştı (yuvarlama yüzünden
   * kullanıcının yazdığı ölçü sessizce değişiyordu). Yuvarlama yok:
   * sınır tasarımın KENDİ ölçüsü, bu yüzden sessiz bir değişiklik de
   * olmuyor.
   */
  /* Duvarın alt sınırı da kaplanan alandan (bkz. kaplananEn). */
  const tasarimToplamEn = kaplananEn
  const tasarimEnYuksek = kaplananBoy
  /*
   * ÜST YÜZÜN ÖLÇÜ HESABI KALKTI: küpün üstü artık ekran değil, kapak
   * (bkz. birlesimiKur, Kup2D). Kapatacak kabin sayısını yazan uyarı da
   * bu yüzden yok.
   */
  /*
   * KÜPTE DUVAR KUTUSU ÇİZİMLE TUTUYOR.
   *
   * Duvar yalnızca ÇİZİM sırasında küpün kutusunu alacak kadar
   * büyütülüyordu: Yükseklik kutusunda 0,32 m yazarken tuvalde 0,086 +
   * 0,32 + 0,086 m görünüyor, beyaz duvar da yazan ölçüde olmuyordu.
   * Değer artık kutuya da yazılıyor; kutudaki sayı, çizilen duvar ve
   * etiketler aynı şeyi söylüyor.
   *
   * Yalnızca BÜYÜTÜYOR: kullanıcı daha büyük bir duvar yazdıysa ona
   * dokunulmuyor. Küpün çizim kutusu ölçekten bağımsız olduğu için
   * (bkz. bakisUzakligi) 1000 px/m ile hesaplanıp bine bölünüyor.
   */
  /*
   * DUVAR ÖLÇÜSÜNE YERLEŞİM TİPİ KARIŞMIYOR.
   *
   * Yerleşim tipi (L, U, küp, açılı) seçilince duvar bir kez tasarımın
   * kapladığı yere oturtuluyordu: her kenarda 5 cm pay. Sonuç, kullanıcının
   * elle yazdığı duvarın sessizce değişmesiydi — 3,00 × 1,00 m girilmiş bir
   * duvar, U seçilince 0,42 × 0,26 m oluyordu (ölçüldü). Duvar kullanıcının
   * verdiği bir ölçü; tasarımın şekli onu belirlemez. Tasarım duvardan
   * büyükse zaten kendisi görünüyor, duvarı daraltmaya da gerek yok.
   */

  /*
   * KÜPÜN DUVARI.
   *
   * ÇİZİM görünümünde duvar kutunun ölçüsüne oturuyor: yoksa kutunun iki
   * yanında kocaman boş duvar kalıyor ve çizim tuvale sığmıyor. MEKÂNDA ise
   * tam tersi — orada duvar odanın (ya da fotoğraftaki duvarın) ölçüsü
   * demek. Kutuya küçültülünce oda kutunun çevresine büzülüyor, fotoğraflı
   * mekânda da ölçek o küçük ölçüye göre hesaplanıp küp bütün sahneyi
   * kaplayan siyah bir blok oluyordu (bkz. sahneOlcek).
   *
   * Bu yüzden ölçü ikisi arasında gidip geliyor ve kullanıcının kendi
   * ölçüsü saklanıyor. Arada duvarı elle değiştirdiyse dokunulmuyor:
   * kullanıcının yazdığı ölçü her şeyin üstünde.
   */
  const kupDuvarRef = useRef(null)
  const kupDuvarinaOturt = (uyeIdleri) => {
    const kutu = birlesimKapladigi(
      ekranSeridi.filter((x) => uyeIdleri.includes(x.id)),
      true,
    )
    if (!(kutu?.enM > 0) || !(kutu?.boyM > 0)) return
    /* Yukarı yuvarlanıyor: kutu duvarın dışında kalmasın. */
    const en = Math.ceil(kutu.enM * 100) / 100
    const boy = Math.ceil(kutu.boyM * 100) / 100
    kupDuvarRef.current = {
      en: Number(width) || 0,
      boy: Number(height) || 0,
      kupEn: en,
      kupBoy: boy,
    }
    setWidth(en)
    setHeight(boy)
  }
  /* Köşe duvarlar (90°): ekranlar düz dizilip her biri kendi duvarına konuyor. */
  const koseDuvarlariniKur = () => {
    const sirali = ekranOzetleri.map((x) => x.id)
    kupDuvariniGeriAl()
    setGrupTipi('acili')
    setGrupSecim(sirali)
    birlesimiKur('acili', sirali, 180, lYonSecim)
    setGrup((g) => {
      if (!g || !Array.isArray(g.uyeler)) return g
      const eklemSayisi = Math.max(0, g.uyeler.length - 1)
      /*
       * Köşe duvarlar 2 ekranda L, 3 ekranda U: eklemler 90°. Düz (180°)
       * yazılınca 3D ve şehir meydanı tasarımı tek düz ekran çiziyordu.
       */
      const koseAci = eklemSayisi === 1 || eklemSayisi === 2 ? 90 : 180
      return {
        ...g,
        koseDuvar: true,
        eklemler: Array.from({ length: eklemSayisi }, (_, j) => ({
          aci: koseAci,
          kose: g.eklemler?.[j]?.kose || 'yuvarlak',
        })),
      }
    })
  }
  const koseDuvarlariniKurRef = useRef(koseDuvarlariniKur)
  koseDuvarlariniKurRef.current = koseDuvarlariniKur

  /*
   * EKRAN EKLENİNCE KÖŞE DUVARLAR VARSAYILAN (Rabia, 25 Ara 2026).
   *
   * "+ Ekran ekle" ile 2. ya da 3. ekran gelince "Köşe duvarlar (90°)"
   * kendiliğinden kuruluyor: her ekran kendi duvarında. Kullanıcı
   * ekranları L/U/küp gibi başka bir biçimde birleştirmişse ona
   * dokunulmuyor. Yalnız düğmeyle eklemede çalışıyor; taslak geri
   * yüklemesi ya da silme bu düzeni kurmuyor.
   */
  const koseOtoRef = useRef(false)
  const oncekiEkranSayisiRef = useRef(ekranOzetleri.length)
  const ekranSayisiSimdi = ekranOzetleri.length
  useEffect(() => {
    const once = oncekiEkranSayisiRef.current
    oncekiEkranSayisiRef.current = ekranSayisiSimdi
    if (!koseOtoRef.current) return
    koseOtoRef.current = false
    if (!KOSE_DUVARLAR || !KOSE_DUVAR_VARSAYILAN || ekranSayisiSimdi <= once || ekranSayisiSimdi < 2 || ekranSayisiSimdi > 3) return
    if (grup && !grup.koseDuvar) return
    koseDuvarlariniKurRef.current()
  }, [ekranSayisiSimdi, grup])

  const kupDuvariniGeriAl = () => {
    const k = kupDuvarRef.current
    if (!k) return
    kupDuvarRef.current = null
    const yaklasik = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) < 0.005
    if (!yaklasik(width, k.kupEn) || !yaklasik(height, k.kupBoy)) return
    if (!(k.en > 0) || !(k.boy > 0)) return
    setWidth(k.en)
    setHeight(k.boy)
  }
  /* Mekân çizilmiyorsa (ya da fotoğraf henüz yoksa) çizim görünümündeyiz. */
  const cizimGorunumu = (sahneId) => sahneId === 'none' || (sahneId === 'ozel' && !ozelSahne)

  /*
   * HAZIR MEKÂNDA DURUŞ KİLİTLİ.
   *
   * Döndürme mekânda kapalı (bkz. onDonus), ama kapatmak yetmiyordu:
   * tasarım ekranında fareyle çevrilen açı tek bir durumda tutuluyor
   * (grupDonus) ve mekâna geçince o eğik duruş olduğu gibi taşınıyordu.
   * Sonuç yine aynı: düz duran bir duvarın önünde yan yatmış bir ekran.
   *
   * Mekânda duruş yerleşim tipinin kendi bakışından geliyor
   * (varsayilanYaw); kullanıcının tasarım ekranındaki açısı SİLİNMİYOR,
   * yalnızca orada gösterilmiyor — çizime dönünce geri geliyor.
   *
   * "Kendi fotoğrafım" dışarıda: orada duruş kullanıcıya ait ve
   * fotoğraftaki yerleştirmeden geliyor (bkz. FotoYerlesim3D).
   */
  const mekanDurusuKilitli = !cizimGorunumu(scene) && scene !== 'ozel'

  /* Sıfır olmasın diye mutlak alt sınır. */
  const widthMin = 0.1
  const heightMin = 0.1

  /*
   * DUVAR TASARIMDAN KÜÇÜK OLAMAZ.
   *
   * Duvar serbestçe küçültülebiliyordu: 0,96 m'lik tasarımın duvarı 0,10
   * m'ye kadar iniyor, tasarım duvarın dışında asılı kalıyordu. Alt sınır
   * tasarımın kendi ölçüsü; "−" düğmesi orada pasifleşiyor ve üstüne
   * gelince sebebi fare ucunda yazıyor. Daha küçük bir sayı yazılırsa kutu
   * eski değerine dönüyor ve altında en az ne olabileceği çıkıyor (bkz.
   * SayiKutusu → onAltSinir). Tasarımı küçültmek "+/−" düğmelerinin işi
   * (bkz. colsSinir / rowsSinir).
   *
   * Yukarı yuvarlanıyor: 0,955 m'lik tasarım 0,96 m duvara sığsın.
   */
  const yukariYuvarla = (m) => Math.ceil((Number(m) || 0) * 100) / 100
  const duvarEnAzEn = duvarSinirli ? Math.max(widthMin, yukariYuvarla(butunWm)) : widthMin
  const duvarEnAzBoy = duvarSinirli ? Math.max(heightMin, yukariYuvarla(butunHm)) : heightMin
  /* Ekran kartındaki duvar: ayrı duvarda ekranın kendisi, yoksa ortak duvar. */
  /*
   * KARTTAKİ DUVAR HER MEKÂNDA EKRANIN KENDİ DUVARI.
   * Kendi fotoğrafımda ayrı duvar kapalı olduğu için kart iki duvarın
   * TOPLAMINI gösteriyordu (1,60 m → 3,20 m). Fotoğraf duvar ölçüsünü
   * değiştirmiyor; kart da ekranın kendi duvarını okuyor.
   */
  const kartDuvarOlcu =
    aktifDuvarOlcu || (!dizilim && ekranParcalari.length > 1 && grup?.tip !== 'kutu' ? ekranDuvari(aktifParca) : null)
  const kartDuvarEnAz = kartDuvarOlcu
    ? Math.max(widthMin, yukariYuvarla(aktifParca?.gercekWm ?? aktifParca?.wm ?? 0))
    : duvarEnAzEn
  const kartDuvarBoyAz = kartDuvarOlcu ? Math.max(heightMin, yukariYuvarla(aktifParca?.hm ?? 0)) : duvarEnAzBoy
  const kartDuvarEn = kartDuvarOlcu ? kartDuvarOlcu.en : width
  const kartDuvarBoy = kartDuvarOlcu ? kartDuvarOlcu.boy : height
  const kartDuvarYaz = (alan, v) => {
    setDuvarUyari(null)
    if (kartDuvarOlcu) setAktifDuvar((o) => ({ ...(o || kartDuvarOlcu), [alan]: v }))
    else if (alan === 'en') setWidth(v)
    else setHeight(v)
    /* DUVAR SABİT: duvar küçülünce ekran ona iniyor, duvar ekrana göre değişmiyor. */
    if (DUVAR_SABIT && duvarSinirli && (kartDuvarOlcu || !cokluAktif)) {
      if (alan === 'en') {
        const s = Math.max(1, Math.floor(((Number(v) || 0) - (kartDuvarOlcu ? 0 : digerlerininEni)) / govdeEnKat / cwM + 1e-9))
        if (cols > s) setCols(s)
      } else {
        const s = Math.max(1, Math.floor((Number(v) || 0) / govdeBoyKat / chM + 1e-9))
        if (rows > s) setRows(s)
      }
    }
  }
  const duvariHepsineUygula = () => {
    if (!aktifDuvarOlcu) return
    setSabitEkranlar((l) => l.map((e) => ({ ...e, ayar: { ...(e.ayar || {}), duvar: { ...aktifDuvarOlcu } } })))
  }
  /*
   * SANAL MEKÂNDA TOPLAM DUVAR YAZILINCA her ekranın duvarı aynı oranda
   * genişliyor, boyu yazılan boy oluyor; ekranın kendi ölçüsünden küçülmüyor.
   */
  const toplamDuvarYaz = (w, h) => {
    if (!ayriDuvar || !(Number(width) > 0)) {
      setWidth(w)
      setHeight(h)
      return
    }
    const k = w / Number(width)
    const sigdir = (dv, p) => ({
      en: Math.max(yukariYuvarla(p?.gercekWm ?? p?.wm ?? 0), Math.round(dv.en * k * 100) / 100),
      boy: Math.max(yukariYuvarla(p?.hm ?? 0), h),
    })
    if (aktifDuvarOlcu) setAktifDuvar(sigdir(aktifDuvarOlcu, aktifParca))
    setSabitEkranlar((l) =>
      l.map((e) => {
        const dv = e.ayar?.duvar
        if (!(dv?.en > 0)) return e
        return { ...e, ayar: { ...(e.ayar || {}), duvar: sigdir(dv, ekranParcalari.find((x) => x.id === e.id)) } }
      }),
    )
  }

  /*
   * Duvar, ekrandan küçük kalamaz. Tek ekranda kabin sayısı duvara kırpılır.
   * Çoklu ekranda duvar ölçüsü şeridi içine alacak kadar büyür.
   * rowsMax bu satırdan önce tanımlı olmalı; etki bağımlılık listesi
   * render sırasında onu okuyor.
   */
  useEffect(() => {
    if (!hasModel) return
    /*
     * DUVARI BÜYÜTEN YOK.
     *
     * Çoklu ekranda duvar, tasarımın sınır kutusuna göre kendiliğinden
     * büyütülüyordu: L ya da U seçmek kullanıcının yazdığı 3 m'lik duvarı
     * sessizce 5 m yapıyordu. Duvar kullanıcının verdiği bir ölçü; şeklin
     * değişmesi onu değiştirmez. Kabin sayısının üst sınırı da duvardan
     * değil donanımdan geliyor (colsMax/rowsMax), yani büyütmenin bir
     * işlevi de yoktu.
     */
    /*
     * DUVARI BÜYÜTEN KURAL KALMADI.
     *
     * Duvar bir kabinden küçük kalırsa kendiliğinden kabin ölçüsüne
     * çıkıyordu; yani kullanıcının yazdığı 0,50 m'lik duvar, kabin 0,32 ×
     * 0,16 iken sessizce değişebiliyordu. Duvar yalnızca kullanıcı
     * değiştirince değişiyor. Tasarımın duvarı aşmaması "+" düğmesinin
     * durmasıyla sağlanıyor (bkz. colsSinir / rowsSinir).
     */
    if (cokluAktif) return
    if (cols > colsMax) setCols(colsMax)
    if (rows > rowsMax) setRows(rowsMax)
  }, [hasModel, cokluAktif, width, height, cwM, chM, cols, rows, colsMax, rowsMax, tasarimWm, tasarimHm])

  /*
   * BURADA ESKİDEN BİR "GÜVENLİK AĞI" VARDI VE KALDIRILDI.
   *
   * Ekran duvardan büyük kalırsa satır/sütunu sınıra çekiyordu. Sınır duvar
   * ölçüsünden geldiği için bu, kullanıcının seçtiği kabin sayısını sessizce
   * azaltmak demekti: 30 cm'lik alana 2 sütun seçilince bir sonraki çizimde
   * kendiliğinden 1'e düşüyordu.
   *
   * Tasarımın fiziksel ölçüsü artık hiçbir yerde kutuya göre küçültülmüyor
   * (bkz. ekranWm/ekranHm). Taşma bir hata değil, gösterilecek bir bilgi:
   * uyarıyı duvaraSigma veriyor.
   */

  /* Sol panelde iki sekme yalnızca birden çok ekranda (bkz. SOL_PANEL_SEKMELI). */
  const sekmeli = SOL_PANEL_SEKMELI && hasModel && !kioskVar && ekranOzetleri.length > 1
  const birlesimSekmesi = sekmeli && panelSekme === 'birlesim'
  const bicimSekli = grup ? yerlesimSekli(grup, grupTipi) : null
  const bicimSecili = !grup ? null : grup.koseDuvar ? 'kose' : bicimSekli === 'duz' ? dizilim || 'yan' : bicimSekli
  const bicimSec = (b) => {
    if (b === 'kose') {
      koseDuvarlariniKur()
      return
    }
    if (b === 'l' || b === 'u' || b === 'kutu') {
      sekilSec(b)
      return
    }
    if (bicimSekli !== 'duz' || grup?.koseDuvar) sekilSec('duz')
    dizilimSec(b)
  }

  return (
    <div className="bg-[#f7f9fc] dark:bg-[#0b0f16] text-[#1c1c2b] dark:text-neutral-100 font-sans">
      {/* Dik telefonda uyarı; yan çevrilince kendiliğinden kalkıyor. */}
      <DikeyUyari />
      {sanalMekanAcik && hasModel && (
        <Suspense fallback={null}>
          <SanalMekan
            t={t}
            enM={tasarimWm}
            boyM={tasarimHm}
            /*
             * Ekran geometrisi 3D görünümdekiyle AYNI parçadan çiziliyor
             * (Scene3D → CabinetGrid): iki yerde iki ayrı ekran tutmak,
             * birinde yapılan düzeltmenin ötekine geçmemesi demekti.
             */
            urun={{
              model: previewModel,
              cols,
              rows,
              content,
              contentUrl,
              detailLevel: cols * rows > 200 ? 'low' : 'high',
              screenType,
              curveAmount,
              lYon,
              screens: cokluAktif ? ekranSeridi : null,
              grupTipi: cokluAktif ? grup?.tip || null : null,
            }}
            /*
              DUVAR SOL PANELDEKİYLE ORTAK.
              Sanal mekânda yazılan ölçü tasarım ekranındaki duvarı da
              değiştiriyor; ikisi hiçbir zaman ayrı sayı göstermiyor.
              Alt sınırlar da aynı: tasarımdan küçük duvar kabul edilmiyor.
            */
            duvarEn={width}
            duvarBoy={height}
            /*
              Kamera bu mesafeden bakıyor: müşterinin göreceği görüntü. Sayı
              tasarım ekranının altındaki "İzleme mesafesi" ile AYNI (önerilen
              mesafe); sahne yakınlaştırması için kullanılan değer değil.
            */
            izlemeMesafesi={onerilenIzlemeM || izlemeMesafesi}
            /*
              İÇ KÖŞE L / U — tasarım ekranındaki İç mekân sahnesinde odanın
              köşesini sarıyorlar; sanal mekânda da öyle. Dış köşe ('disa')
              ve açılı birleşim köşeye girmiyor, tek duvara oturuyor.
            */
            kose={
              cokluAktif
                ? /* "L tipi" ve "U tipi" grubu açılı olarak kuruyor; şekil eklemlerden türüyor. */
                  grup && ['l', 'u'].includes(yerlesimSekli(grup, grupTipi)) && (grup.lYon || 'ice') === 'ice'
                  ? yerlesimSekli(grup, grupTipi)
                  : null
                : (screenType || 'flat') === 'lshape' && (lYon || 'ice') === 'ice'
                  ? 'l'
                  : null
            }
            duvarEnAz={ayriDuvar ? widthMin : duvarEnAzEn}
            duvarBoyAz={ayriDuvar ? heightMin : duvarEnAzBoy}
            onDuvar={(w, h) => {
              setDuvarUyari(null)
              toplamDuvarYaz(w, h)
            }}
            onKapat={() => setSanalMekanAcik(false)}
          />
        </Suspense>
      )}
      {mekanDeneAcik && (
        <Suspense fallback={null}>
          <MekanDene
            enM={tasarimWm}
            boyM={tasarimHm}
            icerikUrl={contentUrl || null}
            kanatlar={mekanKanatlari}
            onKapat={() => setMekanDeneAcik(false)}
            onUygula={mekanDeneUygula}
          />
        </Suspense>
      )}
      {/* Konfigüratör — tek ekran yüksekliği */}
      {/* Masaüstü: tek ekran yüksekliği. Mobil: içerik alt alta dizilip sayfa kayar. */}
      <div className="yatay-sayfa guvenli-alt min-h-dvh lg:h-dvh lg:overflow-hidden flex flex-col">
      {/* Başlık çubuğu — kurumsal logo + sayfa adı */}
      <header ref={antetRef} className="relative bg-white dark:bg-[#121821] border-b border-neutral-200/80 dark:border-[#2a3342] px-3 sm:px-6 lg:px-6 py-2 sm:py-2.5 shrink-0 flex flex-row items-center justify-between gap-2 sm:gap-4">
        {/*
          ANTET VE MODEL YAN YANA.

          Model, sayfa adının devamı: hangi üründe çalışıldığı başlıkla
          aynı yerde okunuyor. Model seçilmeden önce burada hiçbir şey
          yok — seçim ekranında gösterilecek bir model de yok.
        */}
        <div ref={solRef} className="flex min-w-0 shrink items-center gap-2 sm:gap-3">
          <BrandMark title={t('app.title')} />
          {/* Yazının gerçek genişliği: görünmez, akışın dışında, hep ölçülebilir. */}
          <span
            ref={olcuRef}
            aria-hidden="true"
            className="pointer-events-none absolute -left-[9999px] top-0 whitespace-nowrap text-[13px] font-medium"
          >
            {t('model.degistir')}
          </span>
          {hasModel && (
            <div className="flex min-w-0 max-w-[24rem] items-center gap-1 whitespace-nowrap rounded-lg border border-neutral-200 bg-neutral-50 px-2 py-1 dark:border-[#2c333f] dark:bg-[#161d28]">
              <span
                ref={modelAdRef}
                className="min-w-0 truncate text-[13px] font-semibold text-neutral-700 dark:text-neutral-200"
                title={modelEtiketi}
              >
                {modelEtiketi}
              </span>
              {/*
                Telefonda yalnızca kalem ikonu kalıyor: ad ile düğme tek
                satıra ancak böyle sığıyor, ikonun kendisi 44 px'lik
                dokunma alanını koruyor.
              */}
              <button
                type="button"
                onClick={modeliDegistir}
                title={t('model.degistir')}
                aria-label={t('model.degistir')}
                className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[13px] font-medium text-brand transition-colors hover:bg-brand-tint dark:hover:bg-[#1b2436]"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
                {degistirYazisi && <span>{t('model.degistir')}</span>}
              </button>
            </div>
          )}
        </div>
        {/*
          Araç düğmeleri başlık çubuğunda. Önce solda dikey bir şeritteydi ama
          duvar büyüdükçe çizimin üstüne biniyordu; burada hiçbir zaman çakışmaz.
        */}
        {/*
          Telefonda dokuz denetim tek satıra sığmıyordu: son ikisi (dil ve profil)
          ekranın dışında kalıyor ve tıklanamıyordu. Dar ekranda satır SARIYOR,
          sm ve üzerinde eski tek satır düzeni sürüyor.
        */}
        {/*
          ŞERİT SIĞMAYINCA ALT SATIRA SARIYOR.

          Eskiden shrink-0 + flex-nowrap'ti: şerit hiç daralmıyor, kalan
          her şeyi (antet dâhil) sıfıra eziyordu. Düğmelerin kendisi
          değişmiyor — yalnızca dar masaüstünde ikinci satıra geçiyorlar.

          min-w-max: şerit min-w-0 ile içeriğinin altına kadar daralabiliyor,
          sağa yaslı düğmeler de kutunun SOLUNA taşıp model alanının üstüne
          biniyordu (1280-1440 px arası). Artık şerit kendi eninin altına
          inmiyor; daralan taraf model alanı oluyor, adı kısalarak sığıyor.
        */}
        {/*
          MASAÜSTÜNDE ŞERİT İKİ SATIRA İNMİYOR.

          flex-wrap her genişlikte açıktı: 1536 px'te düğme yazıları
          açıldığı an şerit ikinci satıra taşıyor, ADMIN menüsü antetin
          altına düşüyordu (ölçüldü). Sarma yalnızca telefonda kalıyor —
          orada zaten gerekli. Masaüstünde yazılar ancak GERÇEKTEN yer
          olduğunda (1700 px ve üstü) açılıyor; altında düğmeler yalnız
          ikon ve adları ipucunda duruyor.
        */}
        <div
          ref={seritRef}
          onClick={(e) => { if (dikeyTel && e.target.closest?.('.arac-dugme, .tema-dugme')) setUstMenuAcik(false) }}
          className={
            dikeyTel
              ? `ust-menu absolute right-2 top-full z-[95] mt-1 w-[250px] flex-col items-stretch gap-1 rounded-xl border border-neutral-200 bg-white p-2 shadow-xl dark:border-[#2c333f] dark:bg-[#161b24] ${ustMenuAcik ? 'flex' : 'hidden'}`
              : 'arac-serit flex min-w-0 flex-1 flex-nowrap items-center gap-1 sm:gap-1.5 2xl:gap-2 w-auto overflow-x-auto'
          }
        >
<IconButton yazi={aracYazisi || dikeyTel} active={hasModel} pasifNot={t('tool.modelGerek')} label={t('tool.reset')} onClick={() => hasModel && setResetConfirmOpen(true)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
              <path d="M4 4v4h4" />
            </svg>
          </IconButton>
          <IconButton
            yazi={aracYazisi || dikeyTel}
            active={hasModel}
            pasifNot={t('tool.modelGerek')}
            label={showMeasurements ? t('tool.hideMeasures') : t('tool.showMeasures')}
            /* Öteki durumun yazısı: düğme basılınca daralıp genişlemiyor. */
            esEtiket={showMeasurements ? t('tool.showMeasures') : t('tool.hideMeasures')}
            onClick={() => hasModel && setShowMeasurements((m) => !m)}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="4" width="16" height="16" rx="1.5" />
              <line x1="4" y1="14" x2="14" y2="14" />
              <line x1="14" y1="4" x2="14" y2="20" />
            </svg>
          </IconButton>

          {/*
            KAMERA TEK KAPIDAN.
            "Nasıl görüneceğini gör", "Kamerada oturt" ve sağ paneldeki
            kopyaları aynı yere çıkıyordu; hangisinin ne yaptığı belli
            değildi. Tek giriş kaldı.
          */}
          <IconButton yazi={aracYazisi || dikeyTel} active={hasModel} pasifNot={t('tool.modelGerek')} label={t('cam.open')} onClick={() => hasModel && setArAcik(true)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8a2 2 0 0 1 2-2h2.2l1.2-2h7.2l1.2 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <circle cx="12" cy="12.5" r="3.4" />
            </svg>
          </IconButton>

          {/* Gerçek 3D sahne (HDRI ışıklandırma + WebXR/model-viewer AR dışa aktarma) */}
          <IconButton yazi={aracYazisi || dikeyTel} active={hasModel} pasifNot={t('tool.modelGerek')} label={t('scene3d.open')} onClick={() => hasModel && setScene3dOpen(true)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
              <path d="M12 3v18M4 7.5l8 4.5 8-4.5" />
            </svg>
          </IconButton>

          <span className="w-px h-6 bg-neutral-200 dark:bg-[#2c333f] mx-1 hidden xl:block" />

          {/* Teknik Özellikler (Bileşenler de içinde) */}
          <IconButton yazi={aracYazisi || dikeyTel} active={hasModel} pasifNot={t('tool.modelGerek')} label={t('sp.dugme')} onClick={() => hasModel && setSpecsOpen(true)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 6h14M5 12h14M5 18h9" />
            </svg>
          </IconButton>

          <span className="w-px h-6 bg-neutral-200 dark:bg-[#2c333f] mx-1 hidden xl:block" />

          {/* Asistan — her zaman kullanılabilir, model gerekmez */}
          <IconButton yazi={aracYazisi || dikeyTel} active label={t('chat.button')} onClick={() => setChatOpen((o) => !o)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4L3 21l1.1-4.4A8.4 8.4 0 1 1 21 11.5z" />
              <path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" />
            </svg>
          </IconButton>

          <span className="w-px h-6 bg-neutral-200 dark:bg-[#2c333f] mx-1 hidden xl:block" />

          {/* Açık / koyu tema */}
          <button
            type="button"
            onClick={temaDegistir}
            title={t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark')}
            aria-label={t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark')}
            className="tema-dugme h-9 w-9 rounded-full border border-neutral-300 dark:border-[#39414f] text-neutral-500 dark:text-neutral-300 hover:border-brand hover:text-brand inline-flex items-center justify-center transition-colors shrink-0"
          >
            <span className="ust-menu-yazi order-2">{t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark')}</span>
            {theme === 'dark' ? (
              // Güneş — tıklayınca açık temaya döner
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </svg>
            ) : (
              // Ay — tıklayınca koyu temaya geçer
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
              </svg>
            )}
          </button>

          <div className="ust-menu-satir">
            <span className="ust-menu-yazi">{t('ustMenu.dil')}</span>
            <LanguageSelect value={lang} onChange={setLang} />
          </div>

          <span className="w-px h-6 bg-neutral-200 dark:bg-[#2c333f] mx-1 hidden xl:block" />

          {/* Profil / rol menüsü — eski dişli (ayarlar) ikonunun yerini alır */}
          <div className="ust-menu-satir">
            <span className="ust-menu-yazi">{t('ustMenu.hesap')}</span>
            <ProfileMenu adGoster={aracYazisi || dikeyTel} />
          </div>
        </div>
        {dikeyTel && (
          <button
            ref={ustMenuDugmeRef}
            type="button"
            onClick={() => setUstMenuAcik((a) => !a)}
            aria-expanded={ustMenuAcik}
            aria-label={t('ustMenu.ac')}
            title={t('ustMenu.ac')}
            className={`ml-auto inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${ustMenuAcik ? 'border-brand bg-brand text-white' : 'border-neutral-300 text-neutral-600 dark:border-[#39414f] dark:text-neutral-300'}`}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              {ustMenuAcik ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        )}
      </header>
      <BrandStripe />
      {/*
        BANT KAPATILABİLİYOR.

        Sebep okunduktan sonra bant sayfanın üstünde kalıcı olarak
        duruyordu. Kapatma kararı MESAJA bağlı: başka bir sorun çıkarsa
        bant yeniden açılıyor, aynı sorun için ikinci kez açılmıyor.
      */}
      {hasModel && hwMatchError && hwMatchError !== kapatilanUyari && (() => {
        const uyariMetni = hwMatchMetni
        return (
        <div className="flex items-center gap-3 px-3 sm:px-6 lg:px-10 py-1 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900 text-[11.5px] leading-tight text-amber-900 dark:text-amber-200">
          <div className="min-w-0 flex-1 truncate" title={`${t('uyari.donanim')} ${uyariMetni} ${t('uyari.donanimNeYap')}`}>
            <strong className="font-semibold">{t('uyari.donanim')}</strong> {uyariMetni}{' '}
            <span className="opacity-80">{t('uyari.donanimNeYap')}</span>
          </div>
          <button
            type="button"
            onClick={() => setKapatilanUyari(hwMatchError)}
            title={t('uyari.kapat')}
            aria-label={t('uyari.kapat')}
            className="shrink-0 rounded-md px-1.5 leading-none text-[18px] opacity-70 transition-opacity hover:opacity-100"
          >
            ×
          </button>
        </div>
        )
      })()}

      {/* Gövde */}
      {/* yatay-kap: telefon yatayken iki sütun — bkz. index.css */}
      <div className="yatay-kap flex flex-col lg:flex-row flex-1 min-h-0 min-w-0 brand-page-enter">
        {/*
          TELEFON YATAY: PANEL AÇMA DÜĞMELERİ VE PERDE.

          Yalnızca yatay ve alçak ekranda görünüyorlar (bkz. index.css —
          .yatay-dugme / .yatay-perde başka her yerde display:none). Tasarım
          ekranın tamamını kaplıyor, paneller bu düğmelerle üstüne açılıyor;
          aynı düğmeye ya da perdeye basınca kapanıyor.
        */}
        {yatayPanel && (
          <div className="yatay-perde" onClick={() => setYatayPanel(null)} aria-hidden="true" />
        )}
        <button
          type="button"
          className="yatay-dugme yatay-dugme-sol"
          aria-label={t('yatay.solPanel')}
          aria-expanded={yatayPanel === 'sol'}
          onClick={() => setYatayPanel((a) => (a === 'sol' ? null : 'sol'))}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d={yatayPanel === 'sol' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
          </svg>
        </button>
        <button
          type="button"
          className="yatay-dugme yatay-dugme-sag"
          aria-label={t('yatay.sagPanel')}
          aria-expanded={yatayPanel === 'sag'}
          onClick={() => setYatayPanel((a) => (a === 'sag' ? null : 'sag'))}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d={yatayPanel === 'sag' ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} />
          </svg>
        </button>
        {/* SOL: Çalışma Alanı */}
        {/*
          Mobilde önizlemeye KESİN bir yükseklik verilir (min-h değil, h).
          Sebebi: içerideki çizim alanı h-full ile bu kutuyu dolduruyor; yüzde
          yükseklik ancak üst kutunun yüksekliği kesinken çözülür. min-h ile
          kutu "içeriği kadar" sayılıyordu, çizim kendi boyunu kendi boyundan
          hesaplamaya çalışıyor ve duvar olduğundan çok küçük çiziliyordu.
          Geniş ekranda düzen eskisi gibi (flex-1) bırakıldı.
        */}
        {/*
          SOL PANEL — kurulum. Model, duvar ve ekran ayarlari burada.

          Eskiden dort adimli bir sihirbaz vardi (StepBar + Geri/Ileri).
          Kaldirildi: kullanici her seferinde adim atlayip geri donmek
          zorunda kaliyordu ve hicbir an yapilandirmanin tamamini goremiyordu.
          Artik hepsi tek ekranda; alanlar iki panele bolunerek kaydirma
          gerekmeden sigiyor.
        */}
        {/* select-none: Shift + tıklama metin seçimi başlatıyordu (bkz. onSec). */}
        <main ref={tuvalRef} id="pdf-onizleme" className={(adayKipi ? 'aday-secim ' : '') + "select-none yatay-onizleme order-1 lg:order-2 grow-0 shrink-0 basis-auto h-[62vh] min-w-0 relative overflow-hidden bg-[#f4f4f4] dark:bg-[#232830] lg:flex-1 lg:h-auto lg:min-h-0"}>
          {/*
            YAKINLAŞTIRMA SARMALAYICISI.

            Bütün katmanlar (fotoğraf, işaretler, tasarım, ölçü etiketleri)
            BİRLİKTE büyüyor; yalnız fotoğrafı büyütmek işaretleri yerinden
            oynatırdı. Tuvalin kendisi (main) ölçeklenmiyor: tuvalBoyut onun
            dikdörtgeninden okunuyor ve ölçeklenseydi her yakınlaştırma
            yerleşimi baştan hesaplatırdı.

            Yakınlaştırma 1 iken dönüşüm hiç uygulanmıyor — kalıcı bir
            dönüşüm, içindeki sabit konumlu her öğenin başnoktasını değiştirir.
          */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transform:
                isaretZoom > 1
                  ? `translate(${isaretKay.x}px, ${isaretKay.y}px) scale(${isaretZoom})`
                  : undefined,
              transformOrigin: '0 0',
            }}
          >

          {/*
            FOTOĞRAF İNCELENİRKEN YÜKLENİYOR KATMANI.

            İnceleme birkaç saniye sürüyor (iki yapay zekâ modeli tarayıcıda
            çalışıyor, ilk seferde ~30 MB model indiriliyor). Bu sırada
            ekranda hiçbir şey değişmediği için uygulama donmuş sanılıyordu.
            Panelde küçük bir yazı vardı ama kullanıcı tuvale bakıyor —
            gösterge de tuvalde olmalı.
          */}
          {ozelInceleniyor && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-white/80 backdrop-blur-[2px] dark:bg-[#12161d]/80">
              <div className="mx-4 flex max-w-[320px] flex-col items-center gap-3 text-center">
                <svg className="h-9 w-9 animate-spin text-brand" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" opacity="0.2" />
                  <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
                <div className="text-[15px] font-semibold text-neutral-800 dark:text-neutral-100">
                  {t('scene.analysingTitle')}
                </div>
                {/* Hangi adımda olunduğu yazıyor: bekleme sessiz değil. */}
                <p className="m-0 text-[12.5px] leading-snug text-neutral-500 dark:text-neutral-400">
                  {ozelAsama ? t('scene.asama.' + ozelAsama) : t('scene.analysingHint')}
                </p>
                <p className="m-0 text-[11.5px] leading-snug text-neutral-400 dark:text-neutral-500">
                  {t('scene.analysingPrivacy')}
                </p>
                {/*
                  VAZGEÇ — bekleme zorunlu değil.

                  İnceleme yalnızca kioskun oturacağı zemin çizgisini ve
                  bakış açısını buluyor; ikisi de olmadan fotoğraf açılıyor.
                  Kullanıcıyı sonunu beklemeye mecbur bırakmanın bir sebebi
                  yok.
                */}
                <button
                  type="button"
                  onClick={() => {
                    incelemeIptalRef.current = true
                  }}
                  className="rounded-lg border border-neutral-300 px-3 py-1.5 text-[13.5px] font-medium text-neutral-600 transition-colors hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
                >
                  {t('sih.vazgec')}
                </button>
              </div>
            </div>
          )}

          {/*
            Mekân sahnesi — her şeyin arkasında (z-0). Ortası kasıtlı boştur,
            ekran oraya oturur. Yalnızca model seçildikten sonra çizilir;
            boş durum kartının arkasında anlamı olmaz.
          */}
          {hasModel && (
            <Scene
              /* L seçiliyken AVM/meydanda yan duvarlı niş fotoğrafı (bkz. nisAcik). */
              id={nisAcik || (uNisAcik && uKoseGeo) ? nisSahne.id : scene}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
              /* Pano ekranın ölçüsüne göre çizildiği için piksel karşılığı gerekiyor */
              pxPerM={cizimOlcek}
              /* Toplantı salonunda arka duvar bu ölçülerden çiziliyor */
              duvarWm={mekanDuvarWm}
              duvarHm={mekanDuvarHm}
              /* L tipinde oda köşeyi gösterecek kadar dönüyor. */
              kacisKaymasi={lKacisKaymasi}
              /* Dış mekânda binanın dönen yan yüzü (yalnızca L tipinde). */
              yanYuz={cepheUYuzleri ? cepheUYuzleri[0] : cepheKoseYuzu}
              yanYuz2={cepheUYuzleri ? cepheUYuzleri[1] : null}
              /* Fotoğraflı mekânda duvarın dönen yüzü (yalnızca L tipinde). */
              duvarKosesi={nisAcik ? null : fotoDuvarKosesi}
              ekranWpx={tasarimWm * (cizimOlcek || 0)}
              ekranHpx={tasarimHm * (cizimOlcek || 0)}
              /* Kasa dikdörtgen değil, ekranın dış hattını izlesin (iç L tipi) */
              ekranSekli={ekranSekli}
              ayakOrani={ayakOrani}
              yon={koseTuval ? null : mekanYon}
              /*
               * KIOSK GÖVDESİ KULLANICININ KARARI.
               *
               * Dört köşe hedefi varken gövde gizleniyordu; gerekçe "duvara
               * oturtulmuş ekranın ayağı olmaz"dı. Ama kullanıcı gövdeyi
               * açıkça AÇTIYSA onu gizlemek, düğmenin hiçbir işe yaramaması
               * demek — kioskun hiç görünmemesinin sebebi buydu. Yalnızca
               * iç L tipi dışarıda: onun gövdesi çizilemiyor.
               */
              kioskGizle={lTipiVar || !kioskVar}
              /* Mekânın gerçek ölçüleri, ölçü gösterimi açıkken görünüyor. */
              olcuGoster={olculerGorunsun}
              /* Duvar etiketi kullanıcının kendi ölçüsünü yazıyor */
              duvarWmEtiket={mekanDuvarWm}
              duvarHmEtiket={mekanDuvarHm}
              /* Fotografli mekanda arka plan bu oranda yakinlasip uzaklasiyor */
              yakinlik={sahneYakinlik}
              kayma={mekanKayma}
              ozelSahne={ozelSahne}
              kioskModel={kioskVar ? kioskModel : null}
              meydanKamera={meydanKam}
            />
          )}

          {hasModel ? (
            <WallPreview
              /*
                Kendi fotoğrafı: ekran YERLEŞTİRİLENE kadar görünmüyor.
                Önceden fotoğrafın ortasında düz ve yanlış ölçekte bir
                önizleme duruyordu (bkz. gizle).
              */
              /* 3B yerleşim açıkken düz önizleme kapanıyor: aynı tasarım iki kez çizilmesin. */
              gizle={
                yer3dAcik ||
                (scene === 'ozel' &&
                  !!ozelSahne &&
                  !yerlesimBitti &&
                  !yerlesmisIdler.includes(aktifEkranId))
              }
              model={previewModel}
              width={width}
              height={height}
              screens={cokluAktif ? ekranSeridi : null}
              cols={cols}
              rows={rows}
              /*
               * Bölünmüş seçili ama yeri belli değilse içerik çizilmiyor
               * (bkz. bolunmusDilimler → bos). Tamamını çizmek, öteki
               * ekranlar parça gösterirken tekrar izlenimi veriyordu.
               */
              /*
               * ═══════════════════════════════════════════════════════
               * ELDEKİ EKRANIN İÇERİĞİ DE KÜMEDEN OKUNUYOR.
               *
               * Buraya ekranın KENDİ kaydındaki içerik (content,
               * contentUrl) gidiyordu. Ortak görselli bir kümede görsel
               * çoğu zaman tek bir ekranın kartından veriliyor;
               * ötekiler kendi kaydında "led" (boş) kalıyor. Fotoğraflı
               * mekânda şerit kapalı olduğu için elde duran ekranı tam
               * da bu değerler çiziyordu: kartında, küçük resminde ve
               * uyarısında görsel göründüğü hâlde fotoğrafta SİMSİYAH
               * duruyordu — kullanıcının gördüğü hata buydu.
               *
               * ekranParcalari kümenin görselini zaten çözüyor (bkz.
               * "PAYLAŞIM KÜMESİNDE İÇERİK ORTAK"); küçük resim ve
               * tasarım şeridi oradan okuduğu için üçü artık aynı
               * kaynaktan besleniyor.
               * ═══════════════════════════════════════════════════════
               */
              content={bolunmusDilimler?.get(aktifEkranId)?.bos ? 'led' : aktifParca?.content || content}
              contentUrl={
                bolunmusDilimler?.get(aktifEkranId)?.bos
                  ? null
                  : aktifParca?.contentUrl ?? contentUrl
              }
              dilim={
                bolunmusDilimler?.get(aktifEkranId)?.bos
                  ? null
                  : bolunmusDilimler?.get(aktifEkranId) || null
              }
              screenType={screenType}
              resolution={resolution}
              curveAmount={curveAmount}
              showMeasurements={olculerGorunsun}
              /* Küp birleşiminde şerit yerine gerçek kutu çiziliyor. */
              kupKipi={grup?.tip === 'kutu'}
              /*
               * L, U ve açılı da şerit değil: kollar gerçek açısıyla
               * duruyor, yoksa 90°'lik kol yassılıp U, L gibi görünüyor.
               */
              koseDuvarKipi={koseDuvarKipi}
              /*
               * Köşe duvar çizimi yalnızca "Mekân yok"ta. Fotoğraflı
               * mekânlarda aynı yerleşim L/U birleşimi olarak çiziliyor
               * (eklemler 90°), tek düz şerit olarak değil.
               */
              birlesimKipi={
                !dizilim &&
                (!koseDuvarKipi || scene !== 'none') &&
                (grup?.tip === 'l' || grup?.tip === 'u' || grup?.tip === 'acili') &&
                cokluAktif &&
                ekranSeridi.length > 1 &&
                ekranSeridi.every((x) => Number.isFinite(x.yon))
              }
              /* Rozetler de "Ölçüleri gizle" ile kalkıyor. */
              /*
               * SADE KİP — kenarlıklar ve ayrım çizgileri de kalksın.
               * Ölçü kalkınca tasarım tek görsel gibi görünmeli; yarım
               * kaldırılan bir sadeleştirme hiç olmamasından kötü.
               */
              sade={!showMeasurements}
              onColsChange={setCols}
              onRowsChange={setRows}
              /*
               * ÇİZİMDEN EKRAN SEÇME.
               *
               * Hangi ekranın düzenlendiği yalnızca soldaki kart listesinden
               * anlaşılıyordu; çizimdeki ekrana tıklamak hiçbir şey
               * yapmıyordu. Elde duran ekran zaten düzenleniyor, onu
               * yeniden "düzenlemeye almak" gereksiz.
               */
              seciliEkranId={aktifEkranId}
              onEkranSec={(id) => {
                if (id === aktifEkranId) return
                ekraniDuzenle(id)
              }}
              colsMax={colsSinir}
              rowsMax={rowsSinir}
              colsIpucu={duvarSinirli || fotoKutuSinirli ? t('ekran.duvarDolu') : null}
              rowsIpucu={duvarSinirli || fotoKutuSinirli ? t('ekran.duvarDolu') : null}
              donus={mekanDurusuKilitli ? { yaw: varsayilanYaw, egim: 0 } : grupDonus}
              donusVarsayilan={{ yaw: varsayilanYaw, egim: 0 }}
              /* Duvarı aşan tasarımın çevresi çizimde kırmızı. */
              tasma={tasarimDuvardanBuyuk}
              /*
               * ───────────────────────────────────────────────────────────
               * ELLE DÖNDÜRME YALNIZCA TASARIM EKRANINDA.
               *
               * MEKÂNDA KAPALI. Hazır mekânlarda (Salon, Cephe, AVM,
               * meydan) tasarım sürüklenerek çevrilip yatırılabiliyordu.
               * İki sorun doğuruyordu: kullanıcı tasarımın üstüne basıp
               * kaydırınca istemeden çeviriyor ve ölçüler eğik bir
               * yüzeyden okunur hâle geliyordu; bir de dönen tasarım arka
               * plandaki mekânın perspektifiyle tutmuyordu — duvar düz
               * duruyor, ekran eğik. Mekândaki bakış açısı artık yerleşim
               * tipinden geliyor (bkz. varsayilanYaw).
               *
               * KENDİ FOTOĞRAFINDA da kapalı, ama başka sebeple: orada
               * yer ve eğim kullanıcıya ait ve bunun KENDİ yolu var
               * (sürükleyerek yerleştirme, bkz. FotoYerlesim3D). İki
               * döndürme birbirine girmesin diye burası devre dışı.
               *
               * TASARIM EKRANINDA AÇIK. Mekân seçilmemişken (Mekân yok,
               * ya da fotoğrafı henüz gelmemiş "Kendi fotoğrafım") ortada
               * perspektifiyle çakışacak bir arka plan yok; tasarımı
               * çevirip yan/arka yüzüne bakmak oranın tek 3B yolu.
               * Kısıtlama mekânlara aitti, buraya sızmıştı.
               *
               * null geçmek döndürmenin tamamını kaldırıyor: sürükleme,
               * çift tıklamayla sıfırlama ve "Yönü sıfırla" düğmesi
               * (bkz. WallPreview → donusBaslat, hepsi onDonus'a bakıyor).
               * ───────────────────────────────────────────────────────────
               */
              onDonus={cizimGorunumu(scene) ? setGrupDonus : null}
              hideRegions={isVideoWall}
              /*
               * FOTOĞRAF GELENE KADAR NORMAL ÖNİZLEME.
               *
               * "Kendi fotoğrafım" seçilir seçilmez sahne kipine geçiliyordu:
               * duvar kutusu saydamlaşıyor, tasarımın yerini de fotoğraf
               * akışının dörtgeni belirliyordu. Ortada fotoğraf yokken o
               * dörtgen boş olduğu için tasarım tuvalin sağ kenarına
               * yapışıp yarısı panelin altında kalıyordu. Fotoğraf
               * yüklenene kadar ekran eskisi gibi duvarıyla çiziliyor.
               */
              sahneVar={scene !== 'none' && !(scene === 'ozel' && !ozelSahne)}
              sahnePayPx={sahnePayPx}
              kose={scene === 'ozel' && !ozelSahne ? null : koseTuval}
              /*
               * Dört köşe hedefi varken sürükleme ve açı kapalı: yerleşimi
               * artık dörtgen belirliyor, ikisi birbiriyle yarışmamalı.
               */
              kayma={koseTuval ? null : mekanKayma}
              /*
               * Sürükleme tutamağı arka plan varken HER ZAMAN açık; dört köşe
               * hedefi varken kayma köşelere uygulanıyor (bkz. koseTuval).
               */
              /*
               * Konumlandırma kipinde tasarımın sürükleme tutamağı kapalı:
               * o sırada fotoğraf üzerindeki sürükleme KUTUYA ait.
               */
              tutamak={tasimaAcik && !kutuKipi ? etkinTutamak : null}
              yon={surukleAktif && !koseTuval ? mekanYon : null}
              /*
               * ───────────────────────────────────────────────────────────
               * KENDİ FOTOĞRAFINDA ÖLÇEK REFERANSTAN — TUVALE SIĞDIRMA YOK.
               *
               * Hazır mekânların ölçeği var (panoOlcek, fotoOlcek, salon,
               * cephe); "Kendi fotoğrafım"ın yoktu. Ölçek yokken WallPreview
               * kendi kuralına düşüyor: tasarımı TUVALE SIĞDIRIYOR. Sonuç,
               * aynı ekranın aynı fotoğrafta iki ayrı boyda çizilmesiydi —
               * ölçülen örnekte yerleştirilmiş ekran 82 px (0,96 m, doğru),
               * yerleştirilmemiş olan 185 px, yani 2,16 m gibi. Kullanıcı
               * fotoğrafın üstünde kocaman bir şerit görüyordu.
               *
               * Referans kurulduğu andan itibaren fotoğrafın gerçek
               * piksel/metre karşılığı elimizde (yer3dOlcek); ekran artık
               * onunla çiziliyor, yani fotoğrafta her zaman GERÇEK boyunda.
               *
               * Yerleştirilmiş ekranı bozmuyor: orada çizim dört köşeye
               * homografiyle oturuyor (bkz. koseDonusumu), kaynak kutunun
               * ölçeği sonucu değiştirmiyor.
               * ───────────────────────────────────────────────────────────
               */
              sahneOlcekVarsayilan={
                scene === 'ozel' && ozelSahne && yer3dOlcek > 0
                  ? yer3dOlcek
                  : sahneOlcekVarsayilan
              }
              onPxPerM={setCizimOlcek}
              onEkranKutusu={ekranKutuYeriniYaz}
              /*
               * YERİNDE 3B — ARKA PLAN VARKEN TASARIM ÜÇ BOYUTLU.
               *
               * Düz çizim, fotoğrafın üstüne yapıştırılmış bir dikdörtgendi:
               * kasası, derinliği, kenar ışığı yoktu. Katman aynı ekranı 3D
               * görünümdeki geometriyle (CabinetGrid) çiziyor; tuval saydam
               * olduğu için arkada kullanıcının fotoğrafı, üstünde de ölçü
               * etiketleri ve köşe tutamakları çalışmaya devam ediyor.
               *
               * Açıyı sistem uydurmuyor: kullanıcının köşe tutamaklarıyla
               * kurduğu dörtgenden çıkarılıyor (bkz. Mekan3D → acilariCikar).
               *
               * Düz çizim ancak 3B GERÇEKTEN çizildiyse gizleniyor
               * (uc3dHazir); WebGL kapalıysa ya da katman yüklenemezse
               * ekranda hiçbir şey kalmasın.
               */
              /*
               * KALİBRE DUVARDA 2B KATMAN GÖRÜNÜR KALIYOR.
               *
               * Duvarın düzlemi biliniyorsa tasarımın dörtgeni kesin olarak
               * hesaplanıyor (dunyaDortgeni) ve 2B katman onu birebir çiziyor —
               * ölçüldü, 1 piksel içinde tutuyor. 3B katman ise dörtgenden
               * yaklaşık bir duruş (yaw/pitch/roll) türetiyor ve küçük
               * perspektifi yutuyor: kutu 47,7 piksel yamukken tasarım 9,9
               * piksel kalıyor, üstelik açısı 2,6 derece sapıyordu. Ekranda
               * tasarım duvarın düzleminde DURMUYOR gibi görünüyordu.
               */
              /*
               * L KÖŞE KİPİNDE ŞERİT ÇİZİLMİYOR.
               *
               * Burada tek bir şerit ve ona uygulanan TEK bir dörtgen dönüşümü
               * var. Köşede iki ayrı düzlem, yani iki ayrı dönüşüm gerekiyor;
               * tek şeride sığmıyor. Ekranı o kipte LKoseEkran çiziyor.
               */
              /*
               * İŞARETLEME SÜRERKEN TASARIM ÇİZİLMİYOR.
               *
               * Referans noktaları ve köşe çizgisi tam tasarımın durduğu yere
               * konuyor; tasarım ekranda dururken altındaki yeri ne görmek ne
               * de tıklamak mümkün oluyordu. Köşe çizgisi adımında zaten
               * böyleydi, referans adımı için de aynısı geçerli.
               */
              /* Ölçü aracı açıkken tasarım çizilmiyor (bkz. olcuAraciAcik). */
              /*
                DÜZ ÇİZİM 3B YÜZÜNDEN ARTIK HİÇ GİZLENMİYOR.

                Gövde (ince yan yüz + gölge) açılınca düz çizim gizleniyor,
                3B katman da her zaman çizemiyordu: WebGL kapalıysa, katman
                yüklenemezse ya da yerleşim ikinci kurulumda kurulamazsa
                ekranda HİÇBİR ŞEY kalmıyordu — özelliğin 27 Ekim'de geri
                kapatılma sebebi buydu.

                Gövdenin ÖN yüzü zaten tasarımın dörtgeniyle birebir aynı
                yerde (ölçüldü: 0,000 piksel fark). Yani düz çizimi
                gizlemeye gerek yok: 3B katman ARKADA duruyor, görünen tek
                katkısı kenardaki yan yüz ve gölge. Çizemezse de tasarım
                yerinde kalıyor, yalnızca kalınlık görünmüyor.
              */
              /*
                Ölçü bitince tasarım çıkıyor: ayrıca bir düğmeye basılması
                beklenmiyor (o düğme akış yenilenirken kalkmıştı ve
                tasarimAcik'ı yazan kimse kalmamıştı).
              */
              /*
                TASARIM İKİ KEZ ÇİZİLMİYOR.

                Fotoğraf kipinde tasarım 3B katmanda, referanstan gelen
                ölçekle duruyor (bkz. FotoYerlesim3D, yer3dOlcek). Buradaki
                düz çizim ise sahnenin kendi ölçeğini kullanıyor; ikisi
                aynı anda görününce ekranda AYNI tasarımın iki farklı boyu
                oluyordu. Ölçülen örnek: referans 480 px / 200 cm, yani
                138 px/m; düz çizim ise 206 px/m ile çiziliyordu — panelde
                yazan ölçekle ekranda görünen ölçü tutmuyordu.
              */
              ekranGizle={((!FOTO_GIZLEME_SADECE_FOTO || (scene === 'ozel' && !!ozelSahne)) && ((tasarimGizli && !olcuTamam) || olcuAraciAcik)) || yer3dAcik || ((lCokluMekan || !!uKoseGeo) && !!lKoseCizimi)}
              uc3dKatman={
                uc3dKatmanVar
                  ? ({ koseler, genislik, yukseklik }) => (
                      <Suspense fallback={null}>
                        <Mekan3D
                          model={previewModel}
                          cols={cols}
                          rows={rows}
                          content={content}
                          contentUrl={contentUrl}
                          screenType={screenType}
                          lYon={lYon}
                          curveAmount={curveAmount}
                          screens={cokluAktif ? ekranSeridi : null}
                          koseler={koseler}
                          tuvalW={genislik}
                          tuvalH={yukseklik}
                          tasarimWm={tasarimWm}
                          tasarimHm={tasarimHm}
                          onHazir={setUc3dHazir}
                        />
                      </Suspense>
                    )
                  : null
              }
            />
          ) : (
            /* Boş durum tuvali */
            <div className="h-full flex items-center justify-center">
              <div className="w-[min(560px,100%)] aspect-square bg-white dark:bg-[#161a21] border border-neutral-200 dark:border-[#2c333f] rounded-2xl flex flex-col items-center justify-center gap-6 px-8">
                <svg viewBox="0 0 48 48" width="52" height="52" fill="none" stroke="#1c1c2b" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="6" y="12" width="36" height="24" rx="1.5" />
                  <path d="M24 18v12M18 24h12" />
                  <path d="M24 16l-2.5 2.5M24 16l2.5 2.5" />
                  <path d="M24 32l-2.5-2.5M24 32l2.5-2.5" />
                  <path d="M16 24l2.5-2.5M16 24l2.5 2.5" />
                  <path d="M32 24l-2.5-2.5M32 24l-2.5 2.5" />
                </svg>
                <p className="text-center text-neutral-600 dark:text-neutral-400 text-lg leading-snug m-0">
                  {t('empty.prompt')}
                </p>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="bg-brand text-white text-sm font-semibold rounded-full px-6 py-2.5 hover:bg-brand-dark transition-colors"
                >
                  {t('empty.start')}
                </button>
              </div>
            </div>
          )}

          {/*
            DUVAR IZGARASI — gerçek metre çizgileri.

            Kalibrasyon doğruysa çizgiler duvarın üstüne oturur ve aralıkları
            duvarın perspektifini izler. Bu, ölçünün doğruluğunu gözle
            denetlemenin tek pratik yolu.
          */}
          {izgaraAcik && !yer3dAcik && duvarDunya && scene === 'ozel' && ozelSahne && (
            <Suspense fallback={null}>
              <DuvarIzgara dunya={duvarDunya} tuvalW={tuvalBoyut.w} tuvalH={tuvalBoyut.h} />
            </Suspense>
          )}

          {/*
            TASLAK KUTU — duvarı tanıtan dörtgen.

            Fotoğrafın üstünde duruyor; kullanıcı taşıyıp köşelerinden
            çekerek gerçek duvara oturtuyor. Üstüne tıklayınca tasarım
            kendi ölçüsüyle içine yerleşiyor ve kutu kayboluyor.
          */}
          {/*
            SİHİRBAZ BURADA DEĞİL, SAĞ PANELDE.

            Bir ara fotoğrafın üstünde yüzen bir kart olarak duruyordu;
            tuvalin önemli bir kısmını kapatıp tam da yapılması istenen işi
            (nokta koyma, kutu taşıma) engelliyordu. Tuval artık tamamen
            serbest; sihirbaz sağ panelde (bkz. OlcuSihirbazi).
          */}

          {/*
            REFERANS KATMANI — iki nokta işaretleme.          {/*
            REFERANS KATMANI — iki nokta işaretleme.

            Ölçü kutusunun ÜSTÜNDE duruyor: referans kipi açıkken kutuyu
            yanlışlıkla sürüklemek yerine nokta konmalı.
          */}
          {/*
            L KÖŞE EKRANI — iki duvara oturan iki kanat.

            Yalnızca çizilmiş iç mekânda ve L tipi seçiliyken çiziliyor;
            orada köşe gerçekten var (arka duvarın kenarı) ve yan duvarın
            perspektifi biliniyor. Diğer mekânlarda lKoseGeo null kalıyor ve
            ekran eskisi gibi WallPreview tarafından düz çiziliyor.
          */}
          {/*
            ODAYI FAREYLE ÇEVİRME — yalnızca L tipinde ve çizilmiş mekânda.

            Katman yalnızca o kipte var; başka hiçbir durumda tuvale
            dokunmuyor, dolayısıyla tasarımın kendi sürüklemesini çalmıyor.
          */}
          {lTipiAktif && lCizimMekan && lKoseGeo && (
            <div
              className="absolute inset-0 z-10"
              style={{ cursor: 'ew-resize', touchAction: 'none' }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId)
                const basX = e.clientX
                const bas = lKacisKaymasi
                const tasi = (ev) => setLKacis(bas + (ev.clientX - basX))
                const bitir = () => {
                  window.removeEventListener('pointermove', tasi)
                  window.removeEventListener('pointerup', bitir)
                }
                window.addEventListener('pointermove', tasi)
                window.addEventListener('pointerup', bitir)
              }}
              /* Çift tıklama otomatik açıya döndürüyor. */
            />
          )}

          {/*
            İŞARETLERKEN TASARIM GİZLİ.

            Köşe çizgisi tasarımın tam durduğu yere konuyor; tasarım ekranda
            dururken altındaki köşeyi ne görmek ne de tıklamak mümkün oluyordu.
            Bu adımda katman hiç çizilmiyor — düz şerit de çizilmiyor, çünkü
            lKoseCizimi hâlâ dolu (bkz. ekranGizle). Ölçüler sihirbazda yazılı
            olarak görünmeye devam ediyor; tasarım "Köşeyi kur" ile geri geliyor.
          */}
          {/*
            SEÇİM ÇUBUĞU — birden çok ekran seçiliyken.
            Seçilen ekranlar bir görseli tasarım alanındaki yerlerine göre
            tek resim gibi paylaşabiliyor.
          */}
          {scene === 'ozel' && !olcuAraciAcik && secilenEkranlar.length > 1 && (
            <div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#001334]/85 px-3 py-1.5 text-[13px] text-white shadow-lg">
              <span className="opacity-80">{secilenEkranlar.length} {t('ekran.tekil')}</span>
              <button
                type="button"
                onClick={secimiPaylastir}
                className="rounded-full bg-white/15 px-2.5 py-1 font-medium transition-colors hover:bg-white/30"
              >
                {t('secim.gorselEkle')}
              </button>
              <button
                type="button"
                onClick={() => setSecimKumesi([])}
                className="opacity-75 underline underline-offset-2 transition-opacity hover:opacity-100"
              >
                {t('secim.kaldir')}
              </button>
            </div>
          )}

          {/* Çoklu seçim görünmez bir özellik; bir kez söyleniyor. */}
          {shiftIpucu && (
            <div className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2 rounded-full bg-[#001334]/80 px-3 py-1.5 text-[12.5px] text-white shadow-lg">
              {t('secim.ipucu')}
            </div>
          )}

          {/*
            EKRAN NUMARALARI — listedeki satırla fotoğraftaki ekranı eşlemek için.
            Sabitlenenler kendi dörtgeninden, elde duran ekran koseMutlak'tan
            (grup varsa gruptaki yerinden) okunuyor.
          */}
          {/*
            NUMARA YALNIZCA ÖLÇÜM SÜRERKEN.

            Rozetler ölçüm bittikten sonra da tasarımın üstünde duruyordu:
            işi biten bir yardımcı işaret, teklif ekran görüntüsüne de
            giriyordu. Ölçüm kapanınca tasarım temiz kalıyor.
          */}
          {showMeasurements && olcuAcik && !yerlesimBitti && scene === 'ozel' && !refKipi && !lKoseKipi && !(hizliKip && yer3d) && (
            <EkranNumaralari
              aktifId={aktifEkranId}
              ekranlar={[
                ...sabitEkranlar.map((e, i) => ({
                  id: e.id,
                  sira: e.sira || i + 1,
                  koseler:
                    (grupKoseleri && grupKoseleri.get(e.id)) ||
                    (Array.isArray(e.oran) && e.oran.length === 4 ? e.oran.map(oranTuvale) : null),
                })),
                {
                  id: aktifEkranId,
                  sira: aktifSira,
                  koseler: aktifGrupKose || koseMutlak,
                },
              ].filter((x) => yerSira == null || yerlesmisIdler.includes(x.id))}
            />
          )}

          {/*
            SABİTLENMİŞ EKRANLAR — aynı arka plana konmuş öteki ekranlar.

            Düzenlenmekte olan ekran eskisi gibi WallPreview'de; burada
            yalnızca sabitlenenler var. Üzerine tıklayınca o ekran düzenlemeye
            alınıyor, elde duran da onun yerine sabitleniyor (takas).

            İşaretleme sürerken çizilmiyor: o sırada tuvale yapılan tıklama
            ölçü noktalarına gitmeli.
          */}
          {scene === 'ozel' && !refKipi && !lKoseKipi && !yer3dAcik && (
            <EkEkranlar
              /*
                Sabit ekranlar zaten yalnızca KENDİ dört köşesi (oran) olanlar
                çiziliyor; yerleşmemiş olanın dörtgeni yok, hiç görünmüyor.
              */
              ekranlar={
                grupKoseleri
                  ? sabitEkranlar.map((e) =>
                      grupKoseleri.has(e.id)
                        ? { ...e, oran: grupKoseleri.get(e.id).map(tuvalOrana) }
                        : e,
                    )
                  : sabitEkranlar
              }
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
              /* Secili olan da olmayan da AYNI cizimle: sadelik ortak. */
              sade={!showMeasurements}
              cols={cols}
              rows={rows}
              content={content}
              contentUrl={contentUrl}
              /*
               * Tek ekran dalında kırpma, kartta kullanılan ANAHTARIN
               * aynısıyla okunuyor: aktifEkranId ile özetin kimliği her
               * zaman aynı değer olmuyor (biri null, öteki undefined) ve
               * ayar yazıldığı hâlde çizime geçmiyordu.
               */
              /* Ekranın kendi kaydında tip yoksa panelden gelen değerler. */
              model={previewModel}
              resolution={resolution}
              curveAmount={curveAmount}
              oranTuvale={oranTuvale}
              dilimler={bolunmusDilimler}
              secililer={secimKumesi}
              /*
               * İŞARETLEME SÜRERKEN EKRAN SEÇİLMİYOR.
               *
               * Sabit ekranlar tıklanabilir (üstlerine basınca düzenlemeye
               * giriliyor). Ama alan işaretlenirken kullanıcı tam onların
               * köşesine nokta koymak istiyor — uç uca getirmenin yolu bu.
               * O sırada tıklama ekranı seçiyordu ve nokta hiç konmuyordu.
               */
              onSec={
                olcuAraciAcik
                  ? null
                  : (id, shift) => {
                      /* Shift: seçime ekle/çıkar. Düz tıklama: düzenlemeye al. */
                      if (shift) {
                        /*
                         * Shift artık yalnızca işaretliyor, BİRLEŞİMDEN
                         * çıkarmıyor: ekranların hepsi her zaman birleşik
                         * (bkz. "BİRDEN ÇOK EKRAN = TEK BİRLEŞİM").
                         */
                        setSecimKumesi((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))
                        return
                      }
                      /*
                       * ─────────────────────────────────────────────────
                       * YERLEŞMİŞ EKRAN FOTOĞRAFTA SABİT.
                       *
                       * Düz tıklama ekranı düzenlemeye alıyordu: ekran sabit
                       * katmandan çıkıp "elde duran" ekran oluyor, çizimi de
                       * baştan kuruluyordu. Elde duran ekranın dörtgeni ölçü
                       * değişimlerini izlediği için (bkz. sonOlcuRef etkisi)
                       * ekran yerinden oynuyor, eğimi ve ölçüsü bozuluyordu —
                       * üstelik üst üste tıklandıkça bozulma birikiyordu.
                       *
                       * Fotoğrafın üstünde bir ekrana DOKUNMAK onu
                       * değiştirmemeli. Yerleştirilen ekran yerinde duruyor;
                       * oynatmak istenirse fareyle sürükleniyor, ayarları
                       * değişecekse sağdaki listede o ekranın satırından
                       * düzenlemeye giriliyor. İkisi de açık birer eylem.
                       *
                       * Shift ile seçmek eskisi gibi (bkz. yukarısı).
                       * ─────────────────────────────────────────────────
                       */
                      ipucunuGoster()
                    }
              }
            />
          )}

          {/* Salonda açılı duvar: kanadın arkasında, odanın duvar renginde. */}
          {salonKoseYuzu && !lKoseKipi && !refKipi && (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              width={tuvalBoyut.w}
              height={tuvalBoyut.h}
            >
              <polygon points={salonKoseYuzu.map((q) => q.x + ',' + q.y).join(' ')} fill="#e6e9ef" />
              <line
                x1={salonKoseYuzu[lKose === 'sol' ? 1 : 0].x}
                y1={salonKoseYuzu[lKose === 'sol' ? 1 : 0].y}
                x2={salonKoseYuzu[lKose === 'sol' ? 2 : 3].x}
                y2={salonKoseYuzu[lKose === 'sol' ? 2 : 3].y}
                stroke="rgba(43, 52, 66, 0.12)"
                strokeWidth="1"
              />
            </svg>
          )}
          {/* Çizilmiş mekânda duvarın yuvarlak köşesi (fotoğraflıda DuvarKose çiziyor). */}
          {lCizimMekan && lDuvarYayi && !lKoseKipi && !refKipi && (
            <DuvarYayi
              dilimler={lDuvarYayi.dilimler}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
              solMu={lKose !== 'sag'}
              cephe={scene === CEPHE_ID}
            />
          )}
          {lKoseCizimi && !lKoseKipi && !refKipi && (
            <LKoseEkran
              /*
                İşaretleme sürerken taşıma kapalı: o sırada tuvale yapılan
                tıklama köşe noktalarına gitmeli, tasarıma değil.
              */
              onSurukle={!uKoseGeo && !lKoseKipi && !refKipi ? lKoseSurukle : null}
              /* Kısıtlıyken imleç de çizgi boyunca olduğunu söylüyor. */
              surukleImleci={lTasimaSerbest ? 'move' : 'ns-resize'}
              geo={lKoseCizimi}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
              cols={uKoseGeo ? ekranParcalari.reduce((t, x) => t + (x.cols || 1), 0) : lEkran?.cols || cols}
              rows={uKoseGeo ? ekranParcalari[0].rows || 1 : lEkran?.rows || rows}
              /* İki ekranlı L'de ortak görsel 1. ekranınki. */
              content={lCokluMekan || uKoseGeo ? ekranParcalari[0]?.content || content : content}
              contentUrl={lCokluMekan || uKoseGeo ? ekranParcalari[0]?.contentUrl || contentUrl : contentUrl}
              model={previewModel}
            />
          )}


          {/*
            KABİN KALINLIĞI — tasarımın yan yüzü.

            Yalnızca duvarın düzlemi biliniyorken çiziliyor: orada tasarımın
            dörtgeni kesin (dunyaDortgeni) ve yan yüz doğrudan ondan
            türetiliyor, yerleşime hiç dokunmuyor. Düz bakışta kendiliğinden
            gizleniyor (bkz. KalinlikKatmani).
          */}
          {/*
            TASMA — tasarimin duvarin disinda kalan kismi.

            Olculen alandan buyuk bir tasarim gercek olcusunde ciziliyor ve
            onizleme penceresinden tasip kenarlardan kirpiliyor. Cizim dogru
            ama kirpilmis bir kare genis bir bant gibi gorundugu icin
            kullanicida "oran bozuldu" izlenimi birakiyordu. Tasarim
            kucultulmuyor; yalnizca duvarin disinda kalan bolge taraniyor.
          */}
          {/*
            KÖŞE KİPİNDE ÇİZİLMİYOR.

            Taşma, tasarımın DÜZ dörtgeninden (koseMutlak) hesaplanıyor. Köşede
            ekran o dörtgende değil, iki ayrı düzlemde duruyor; düz dörtgene
            göre taranan bölge ekranla ilgisiz bir yere düşüyor ve ikinci bir
            tasarım gibi görünüyor.
          */}
          {duvarTuval && koseMutlak && !lTipiVar && !refKipi && !yer3dAcik && scene === 'ozel' && ozelSahne && (
            <TasmaKatmani
              tasarim={koseMutlak}
              duvar={duvarTuval}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
            />
          )}

          {/*
            KÖŞE KİPİNDE ÇİZİLMİYOR — ikinci tasarımın asıl sebebi buydu.

            Kabin gövdesi tasarımın düz dörtgeninden türüyor: tek bir kutu,
            tek bir duruş. Köşede ekran katlı olduğu için o kutu ekranın
            durduğu yerde değil, düz hâlinin durduğu yerde çiziliyor ve
            kullanıcı aynı tasarımı iki kere görüyor. Köşenin kendi gövdesi
            ayrı bir iş (bkz. LKoseEkran).
          */}
          {PANEL.kabinGovdesi && duvarDunya && !tasarimGizli && kabinYuzleri && !lTipiVar && !refKipi && !yer3dAcik && scene === 'ozel' && ozelSahne && (
            <KalinlikKatmani
              yuzler={kabinYuzleri.yuzler}
              on={kabinYuzleri.on}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
            />
          )}

          {/*
            TASARIM FOTOĞRAFIN ÜSTÜNDE — 3B.

            Grubun tamamı gerçek açıları, köşeli/yuvarlak birleşimleri ve
            görselleriyle çiziliyor; ölçü referanstan geliyor ve kilitli
            (bkz. FotoYerlesim3D). Kapalıyken aşağıdaki dört köşe akışı
            olduğu gibi çalışıyor.
          */}
          {yer3dAcik && (
            <FotoYerlesim3D
              ekranlar={yer3dEkranlar}
              pxPerM={yer3dOlcek}
              model={previewModel}
              resolution={resolution}
              curveAmount={curveAmount}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
              durum={yer3d}
              grupTipi={grup?.tip || null}
              kilitli={!!yer3d.kilit}
              /* Köşe tutamakları oranı bozuyordu (Rabia: oran asla değişmesin). */
              koseTutamagi={GETIR_PERSPEKTIF}
              cerceveCizgisi={!hizliKip}
              onDegis={(y) => setYer3d((eski) => ({ ...eski, ...y }))}
            />
          )}
          {/*
            MOBİL ARAÇ ÇUBUĞU — perspektif ayarları fotoğrafın altında.
            Çekmece açmadan kullanılıyor; tasarım hep görünür kalıyor.
            Masaüstünde aynı ayarlar sağ panelde.
          */}
          {yer3dAcik && !alanKipi && (
            <div
              data-mobil-arac
              className="absolute inset-x-1.5 bottom-1.5 z-30 rounded-lg bg-black/45 px-2 py-1 text-white backdrop-blur-sm lg:hidden"
              style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
            >
              <PerspAyarlari
                t={t}
                yer3d={yer3d}
                setYer3d={setYer3d}
                refEgimDerece={refEgimDerece}
                tasarimWm={tasarimWm}
                tasarimHm={tasarimHm}
                arac
              />
              <div className="mt-0.5 flex items-center gap-2">
                <p className="m-0 min-w-0 flex-1 text-[10px] leading-tight text-white/80">{t('yer3d.ipucu')}</p>
                <button
                  type="button"
                  onClick={() => setYer3d((y) => ({ ...y, yaw: 0, egim: 0, donme: refEgimDerece, olcek: 1, kose: null }))}
                  className="shrink-0 rounded border border-white/40 px-2 py-0.5 text-[11px] font-medium"
                >
                  {t('persp.sifirla')}
                </button>
              </div>
            </div>
          )}

          {/*
            EKRANI YERLEŞTİRME — DÖRT KÖŞE.

            Sıradaki ekranın duracağı yerin dört köşesi tıklanıyor;
            perspektif oradan geliyor. Katman en üstte: alttaki katmanlar
            tıklamaları yutuyordu.
          */}
          {/*
            KENAR ÇİZİMİ — köşe görünmediğinde açılan alt kip.
            Köşe seçici bu sırada kapalı ki tıklamalar karışmasın.
          */}
          {yerAktif && yerKenarKipi && fotoYer?.genislik > 0 && scene === 'ozel' && ozelSahne && (
            <div style={{ position: 'absolute', inset: 0, zIndex: 18 }}>
              <ReferansSecici
                foto={isaretFoto}
                kenaraYapis={kenaraYapis}
                olcek={isaretZoom}
                onKaydir={isaretKaydir}
                kenarCizim
                /* İki kenar = dört nokta; kesişimleri aranan köşe. */
                enCokNokta={4}
                kesisimNoktasi={yerKenarKesisimi}
                noktalar={yerCizgi}
                onDegis={setYerCizgi}
                tuvalW={tuvalBoyut.w}
                tuvalH={tuvalBoyut.h}
                sinir={fotoSinir}
              />
            </div>
          )}

          {/*
            DUVARIN DÖRT KÖŞESİ — yerleştirme işaretçisiyle aynı araç.
            Aynı anda ikisi açık olamaz: kullanıcı duvarı işaretlerken
            tıkladığı köşe ekranın köşesi sanılmamalı.
          */}
          {duvarOlcuKipi && fotoYer?.genislik > 0 && scene === 'ozel' && ozelSahne && (
            <div style={{ position: 'absolute', inset: 0, zIndex: 19 }}>
              <ReferansSecici
                foto={isaretFoto}
                olcek={isaretZoom}
                onKaydir={isaretKaydir}
                noktalar={duvarOlcuNokta}
                onDegis={setDuvarOlcuNokta}
                enCokNokta={4}
                tuvalW={tuvalBoyut.w}
                tuvalH={tuvalBoyut.h}
                sinir={fotoSinir}
              />
            </div>
          )}

          {yerAktif && !yerKenarKipi && !duvarOlcuKipi && fotoYer?.genislik > 0 && scene === 'ozel' && ozelSahne && (
              <div style={{ position: 'absolute', inset: 0, zIndex: 18 }}>
                <ReferansSecici
                  foto={isaretFoto}
                  olcek={isaretZoom}
                  onKaydir={isaretKaydir}
                  noktalar={yerNokta}
                  onDegis={yerNoktaDegisti}
                  /* Ortak kenar sürüklenmiyor: köşe birleşik kalsın. */
                  kilitliSayisi={yerKilit}
                  enCokNokta={4}
                  tuvalW={tuvalBoyut.w}
                  tuvalH={tuvalBoyut.h}
                  sinir={fotoSinir}
                  /*
                   * YERLEŞMİŞ EKRANLARIN KÖŞELERİNE YAPIŞMA.
                   *
                   * İkinci ekranı birincinin kenarına denk getirmek göz
                   * kararıyla yapılınca arada birkaç piksellik boşluk ya da
                   * üst üste binme kalıyordu. Konan köşeler yakındaki
                   * köşeye yapışıyor; hizalama elle uğraşmadan tutuyor.
                   */
                />
              </div>
          )}

          {/*
            ───────────────────────────────────────────────────────────────
            BAŞLANGIÇ KENARI SEÇİMİ.

            Birleşik tipte yeni ekran bir öncekinin kenarından başlıyor;
            hangisi olduğunu kullanıcı seçiyor. Tıklanan kenarın iki köşesi
            yeni ekrana kilitli geliyor (bkz. kenariSec).

            KENAR ÇİZİMİNDE DE DURUYOR. Önce yalnızca köşe seçme kipinde
            çiziliyordu: ikinci ekranın köşesi görünmüyorsa kullanıcı
            kenarlardan bulma kipine giriyor ve orada birleşim çubuğu
            kayboluyordu — yani aynı anda hem köşeyi bulup hem ekranı
            komşusuna birleştiremiyordu.

            BİRLEŞİM SEÇİLİNCE KAYBOLUYOR. Çubuğun görünmez tıklama
            şeridi 16 piksel genişti ve birleşim çizgisinin iki yanındaki
            her tıklamayı yutuyordu: birleşim çizgisinin tam üstüne köşe
            koymak isteyen kullanıcı nokta koyamıyordu. Kenar seçimi bir
            kerelik bir iş ve seçildiği anda iki köşe zaten kilitleniyor;
            o andan sonra çubuk çekiliyor ve çizginin üstü tamamen
            işaretlemeye kalıyor. Şerit de 16'dan 9'a indi.
            ───────────────────────────────────────────────────────────────
          */}
          {yerAktif &&
            fotoYer?.genislik > 0 &&
            scene === 'ozel' &&
            ozelSahne &&
            kenarSecenekleri.length > 0 &&
            !yerKenarSecim[yerEkran?.id] && (
                <svg
                  className="absolute inset-0"
                  width={tuvalBoyut.w}
                  height={tuvalBoyut.h}
                  style={{ pointerEvents: 'none', zIndex: 19 }}
                >
                  {kenarSecenekleri.map((s) => (
                    <g key={s.yon}>
                      <line
                        x1={s.uc[0].x}
                        y1={s.uc[0].y}
                        x2={s.uc[1].x}
                        y2={s.uc[1].y}
                        stroke={s.secili ? 'rgba(41,98,173,0.85)' : 'rgba(41,98,173,0.35)'}
                        strokeWidth={s.secili ? 4 : 3}
                        strokeLinecap="round"
                      />
                      <line
                        x1={s.uc[0].x}
                        y1={s.uc[0].y}
                        x2={s.uc[1].x}
                        y2={s.uc[1].y}
                        stroke="transparent"
                        strokeWidth="9"
                        strokeLinecap="butt"
                        style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                        onPointerDown={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          kenariSec(s.yon)
                        }}
                      />
                    </g>
                  ))}
                </svg>
            )}

          {refKipi && fotoYer?.genislik > 0 && scene === 'ozel' && ozelSahne && (
            <ReferansSecici
              /* 2.1 — büyüteç, kenara/köşeye yapışma, yakınlaştırma. */
              foto={isaretFoto}
              kenaraYapis={kenaraYapis}
              olcek={isaretZoom}
              onKaydir={isaretKaydir}
              noktalar={refNokta.map(oranTuvale)}
              onDegis={refNoktaDegisti}
              enCokNokta={refTur === 'dortgen' ? 4 : 2}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
              /*
               * Rozetteki piksel sayısı ölçeğe giren sayı olmalı: tuval
               * pikseli değil, fotoğrafın kendi çözünürlüğündeki piksel.
               * Çarpan ikisi arasındaki oran — fotoğraf tuvale en-boy oranı
               * korunarak oturduğu için tek bir sayı iki eksen için de geçerli.
               */
              gorselCarpani={
                ozelSahne?.kaynak?.w > 0 && fotoYer?.genislik > 0
                  ? ozelSahne.kaynak.w / (fotoYer.genislik * (sahneYakinlik || 1))
                  : 1
              }
              /* Kısa referans uyarısı artık aynı birimde: görsel pikseli. */
              enAzPiksel={EN_AZ_PIKSEL}
              /* İşaretler fotoğrafın dışına çıkamıyor. */
              sinir={fotoSinir}
              /*
               * Tuvalin üstünde yönerge şeridi YOK.
               *
               * Bir ara "Bilinen uzunluğun BİRİNCİ ucuna tıklayın" diye koyu
               * bir şerit çiziliyordu; fotoğrafın üstünü kapatıyordu ve aynı
               * bilgi zaten sağ paneldeki adım kartında yazıyor. Tuvalin içi
               * temiz kalıyor.
               */
            />
          )}

          {/*
            İŞARETLENEN ALANIN SINIRI — işaretleme bittikten sonra da duruyor.

            Alan onaylanınca çizgiler kayboluyordu; tasarımın oraya oturup
            oturmadığını görmenin bir yolu kalmıyordu. İnce kesik bir çizgi
            olarak kalıyor: hem kullanıcı hizayı gözüyle denetleyebiliyor hem
            de bir sapma varsa nerede olduğu görünüyor. Fareyi hiç görmüyor.
          */}
          {alanTuval &&
            !yer3dAcik &&
            !alanKipi &&
            /*
             * ÖLÇÜM BİTİNCE İZ KALMIYOR.
             *
             * Kesik çizgi ve köşe noktaları ölçüm kapandıktan sonra da
             * duruyordu: fotoğrafın üstünde işi bitmiş bir yardımcı çizgi,
             * teklif ekran görüntüsüne de giriyordu. Çizgi yalnızca ölçüm
             * açıkken görünüyor.
             */
            olcuAcik &&
            /* Tutamaklar varken seçicinin kendi dörtgeni çiziliyor; ikisi üst üste gelmesin. */
            !alanTutamaklari &&
            !refKipi &&
            !lKoseKipi &&
            /* Yerleşim bitince işaretleme izi kalmıyor. */
            !yerlesimBitti &&

            scene === 'ozel' &&
            ozelSahne && (
            <svg
              className="absolute inset-0"
              width={tuvalBoyut.w}
              height={tuvalBoyut.h}
              style={{ pointerEvents: 'none', zIndex: 12 }}
            >
              <polygon
                points={alanTuval.map((k) => `${k.x},${k.y}`).join(' ')}
                fill="none"
                stroke="#ff8a3d"
                strokeWidth="1.5"
                strokeDasharray="7 5"
                opacity="0.9"
              />
            </svg>
          )}

          {/*
            BİRLEŞME YERİNDE ÇİZGİ YOK.

            Kenarlar bitiştiğinde oraya sarı bir çizgi çiziliyordu
            ("birleşti" işareti olsun diye); tasarımın ortasında olmayan bir
            kenarlık gibi duruyordu. İki ekran arada hiçbir çizgi, kenarlık
            ya da renkli şerit olmadan birleşik görünüyor. Yapışmanın
            kendisi duruyor (bkz. alanIcindeSurukle → kenarKaymasi).
          */}

          {/*
            ALAN İÇİNDE TAŞIMA KATMANI.

            Tasarımın kendi dörtgeninin üstünde duran saydam bir yüzey;
            yalnızca işaretlenmiş bir alan varken ve hiçbir işaretleme kipi
            açık değilken. Sürükleme alanın birim karesinde hesaplanıyor,
            dolayısıyla ekran alanın dışına çıkamıyor.
          */}
          {alanTuval &&
            !yer3dAcik &&
            !alanKipi &&
            !refKipi &&
            !lKoseKipi &&
            !koseKipi &&
            scene === 'ozel' &&
            ozelSahne &&
            Array.isArray(koseMutlak) &&
            koseMutlak.length === 4 &&
            (() => {
              const enPx = Math.hypot(koseMutlak[1].x - koseMutlak[0].x, koseMutlak[1].y - koseMutlak[0].y)
              const boyPx = Math.hypot(koseMutlak[3].x - koseMutlak[0].x, koseMutlak[3].y - koseMutlak[0].y)
              if (!(enPx > 2) || !(boyPx > 2)) return null
              const d = koseDonusumu(enPx, boyPx, koseMutlak)
              if (!d) return null
              return (
                <div
                  onPointerDown={alanIcindeSurukle}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: enPx,
                    height: boyPx,
                    transform: d,
                    transformOrigin: '0 0',
                    cursor: 'move',
                    touchAction: 'none',
                    zIndex: 11,
                  }}
                />
              )
            })()}

          {/*
            YERLEŞİM ALANI SEÇİCİ — dört nokta.

            Referans seçiciyle aynı bileşen; ayrı bir araç yazmak aynı
            davranışı (sürüklenebilir işaretler, fotoğrafın dışına çıkmama)
            ikinci kez yazmak olurdu.
          */}
          {/* İKİNCİ REFERANS — iki nokta, ilkiyle aynı araç. */}
          {ref2Kipi && fotoYer?.genislik > 0 && scene === 'ozel' && ozelSahne && (
            <ReferansSecici
              /* 2.1 — büyüteç, kenara/köşeye yapışma, yakınlaştırma. */
              foto={isaretFoto}
              kenaraYapis={kenaraYapis}
              olcek={isaretZoom}
              onKaydir={isaretKaydir}
              noktalar={ref2Nokta.map(oranTuvale)}
              onDegis={(tuvalNoktalari) => setRef2Nokta(tuvalNoktalari.map(tuvalOrana))}
              enCokNokta={2}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
              sinir={fotoSinir}
            />
          )}

          {/*
            KENARDAN KÖŞE — iki kenar, dört nokta, kesişim.
            Kendi seçicisiyle çiziliyor; alan seçicisi bu sırada kapalı ki
            tıklamalar karışmasın.
          */}
          {/*
            ALANIN KENAR ÇİZGİLERİ.

            Tek tip tutamak: çizgilerin uçları. Ayrı bir köşe tutamağı yok —
            köşeler çizgilerin kesişimi, kendileri çekilmiyor. Düzenlemede de
            aynı araç açılıyor, dolayısıyla kullanıcı iki ayrı tutamak takımı
            arasında seçim yapmak zorunda kalmıyor.
          */}
          {/* KENAR ÇİZİMİ — yalnızca köşe görünmediğinde açılan alt kip. */}
          {alanKipi && alanKenarKipi && fotoYer?.genislik > 0 && scene === 'ozel' && ozelSahne && (
            <ReferansSecici
              foto={isaretFoto}
              kenaraYapis={kenaraYapis}
              olcek={isaretZoom}
              onKaydir={isaretKaydir}
              kenarCizim
              /* İki kenar = dört nokta; kesişimleri aranan köşe. */
              enCokNokta={4}
              kesisimNoktasi={kenarKesisimi}
              noktalar={alanCizgi.map(oranTuvale)}
              onDegis={kenarCizgileriDegisti}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
            />
          )}

          {/* KÖŞE SEÇME — varsayılan yol. */}
          {(alanKipi || alanTutamaklari) && !alanKenarKipi && fotoYer?.genislik > 0 && scene === 'ozel' && ozelSahne && (
            <ReferansSecici
              /* 2.1 — büyüteç, kenara/köşeye yapışma, yakınlaştırma. */
              foto={isaretFoto}
              kenaraYapis={kenaraYapis}
              olcek={isaretZoom}
              onKaydir={isaretKaydir}
              /* Alan köşelerinde ölçü de anlık: sürüklerken panele bakmaya gerek yok. */
              olcuYazi={
                alanOlculenCm
                  ? Math.round(alanOlculenCm.enCm) + ' × ' + Math.round(alanOlculenCm.boyCm) + ' cm'
                  : null
              }
              enCokNokta={4}
              noktalar={alanNokta.map(oranTuvale)}
              onDegis={(tuvalNoktalari) => {
                /*
                 * DÜZENLEMEDE DÖRTGEN BÜKÜLEMİYOR.
                 *
                 * Tek köşe serbestçe oynatılınca dörtgen bir dikdörtgenin
                 * görüntüsü olmaktan çıkıyor ve ölçü anlamsız bir yere
                 * atlıyordu. Duvarın düzlemi ilk işaretlemede belli; köşe
                 * çekilince o düzlemde yeni bir DİKDÖRTGEN kuruluyor:
                 * çekilen köşenin karşısı sabit kalıyor, öteki iki köşe
                 * kendiliğinden kayıyor. İlk işaretleme serbest.
                 */
                if (alanTutamaklari && tuvalNoktalari.length === 4 && alanNokta.length === 4) {
                  const eski = alanNokta.map(oranTuvale)
                  let hangi = -1
                  let sayi = 0
                  for (let k = 0; k < 4; k++) {
                    const q = tuvalNoktalari[k]
                    if (!q || !eski[k]) continue
                    if (Math.hypot(q.x - eski[k].x, q.y - eski[k].y) > 0.5) {
                      hangi = k
                      sayi++
                    }
                  }
                  const odak =
                    fotoOdak > 1
                      ? fotoOdak
                      : fotoYer?.genislik > 0
                        ? fotoYer.genislik * (sahneYakinlik || 1) * 0.785
                        : 0
                  if (sayi === 1 && odak > 1) {
                    const yeniKose = dikdortgeneOtur(
                      eski,
                      oranTuvale({ x: 0.5, y: 0.5 }),
                      odak,
                      hangi,
                      tuvalNoktalari[hangi],
                    )
                    if (yeniKose) {
                      setAlanNokta(yeniKose.map(tuvalOrana))
                      return
                    }
                  }
                }
                setAlanNokta(tuvalNoktalari.map(tuvalOrana))
              }}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
              /*
               * SINIR FOTOĞRAF DEĞİL TUVAL.
               *
               * Köşe kadrajın dışında kalabiliyor (kenarlardan bulunan kesişim
               * çoğu zaman öyle). Fotoğrafa kilitlenirse köşe yanlış yere
               * oturuyordu. Hesap görüntü düzleminde çalıştığı için pikselin
               * fotoğrafın içinde olması gerekmiyor.
               */
            />
          )}

          {/*
            KÖŞE ÇİZGİSİ SEÇİCİ — yalnızca L tipinde, kendi fotoğrafında.

            Referans seçiciyle aynı bileşen: iki nokta, sürüklenebilir, fotoğrafın
            dışına çıkamıyor. Ayrı bir araç yazmak aynı davranışı ikinci kez
            yazmak olurdu.
          */}
          {lKoseKipi && fotoYer?.genislik > 0 && scene === 'ozel' && ozelSahne && (
            <ReferansSecici
              /* 2.1 — büyüteç, kenara/köşeye yapışma, yakınlaştırma. */
              foto={isaretFoto}
              kenaraYapis={kenaraYapis}
              olcek={isaretZoom}
              onKaydir={isaretKaydir}
              noktalar={lKoseNokta.map(oranTuvale)}
              onDegis={(tuvalNoktalari) => setLKoseNokta(tuvalNoktalari.map(tuvalOrana))}
              enCokNokta={2}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
              gorselCarpani={
                ozelSahne?.kaynak?.w > 0 && fotoYer?.genislik > 0
                  ? ozelSahne.kaynak.w / (fotoYer.genislik * (sahneYakinlik || 1))
                  : 1
              }
              sinir={fotoSinir}
            />
          )}

          {/*
            ÖLÇÜ KUTUSU — tasarımın yerleşeceği alan.

            Dört köşesinden serbestçe ayarlanıyor: fotoğraftaki duvara gözle
            oturtuluyor, gerekirse perspektif veriliyor. Bu ayar kutunun
            GERÇEK ölçüsünü değiştirmiyor — o, panele yazılan santimetredir.
          */}
          {/*
            DÜZENLEME KAPALIYKEN KUTU ÇİZİLMİYOR.

            Kutunun işi duvarı tanıtmak; tanıttıktan sonra müşteriye
            gösterilecek karenin üstünde çizgi bırakmasının anlamı yok.
            Bir ara bu yapılmış ama geri alınmıştı: o zaman kutu olmayınca
            Düzenle bölümü de boşalıyor ve kullanıcı araçları kaybediyordu.
            O sebep ortadan kalktı (Düzenle artık kutu yokken de ölçü alanı
            ve kurma düğmesi gösteriyor), dolayısıyla kutu yalnızca sihirbaz
            ya da Düzenle açıkken çiziliyor.
          */}
          {/*
            TEK TAKIM KÖŞE TUTAMAĞI.

            Alan işaretlendiğinde fotoğrafta İKİ takım tutamak oluyordu:
            alanın dört köşesi ve kutunun dört köşesi. İkisi birbirinin
            üstüne biniyor, hangisinin ne yaptığı anlaşılmıyordu. Alan
            varsa tasarım zaten onun içine kendiliğinden oturuyor
            (bkz. alanaYerlestir); kutuyu ayrıca köşesinden ayarlamaya
            gerek yok. Serbest yerleştirmede alan yok, dolayısıyla orada
            kutunun tutamakları tek takım olarak duruyor.
          */}
          {taslakKutuAcik && (
            <TaslakKutu
              koseler={taslakKutu.map(oranTuvale)}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
              onKose={olcuKutusuDegisti}
              /*
               * KONUMLANDIRIRKEN TIKLAMA TASARIMI AÇMIYOR.
               *
               * Kutuya tıklamak bir ara "tasarımı göster" demekti. Ama
               * konumlandırma kipinde kullanıcı kutuyu TUTMAK için tıklıyor;
               * sürüklemeden önceki o tıklama kipi kapatıyor ve kutu bir daha
               * sürüklenemiyordu — sağdaki düğmeye basmak gerekiyordu.
               *
               * Tasarımı açmanın yeri artık 4. adımdaki "Bitir ve tasarımı
               * göster" düğmesi. Kip kapalıyken kutu zaten soluk ve tıklanamaz
               * olduğu için bu kanca hiç gerekmiyor.
               */
              /*
               * Kip kapalıyken kutu SOLUK ve köşeleri KAPALI: gövdesi
               * pointerEvents almıyor, tutamakları hiç çizilmiyor. Böylece
               * tasarımı taşırken kutunun açısı yanlışlıkla bozulamıyor.
               */
              soluk={!kutuKipi}
              /*
               * Düzlem kipinde köşe tutamağı yok: perspektif düzlemden
               * geliyor, köşeyi elle çekmek o bilgiyi bozardı. Kutu yalnızca
               * taşınıyor ve taşındıkça perspektifi kendiliğinden düzeliyor.
               */
              koseKapali={!kutuKipi || !!refDuzlem}
              /* Taşıma kipinde açı, eğim kipinde yer yanlışlıkla bozulamıyor. */
              /*
               * Düzenleme açıkken taşıma da eğim de açık: kullanıcı iki ayrı
               * düğme arasında gidip gelmek istemiyor, tek kip yetiyor.
               */
              tasimaAcik={kutuKipi}
              egimAcik={kutuKipi}
              /*
               * Perspektif tutamağı yalnızca iki nokta kipinde: düzlem
               * kipinde perspektif ölçülmüş durumda, elle çevirmek o ölçümü
               * bozardı.
               */
              onDurus={refDuzlem ? null : kutuDurusunuCevir}
              onDurusBasla={kutuDurusuBasladi}
              /* Kutu da tutamakları da fotoğrafın içinde kalıyor. */
              sinir={fotoSinir}
              /*
               * YÖNERGE FOTOĞRAFIN ÜSTÜNDE DEĞİL, PANELDE.
               *
               * "Taşı · köşelerden açı ver…" şeridi kutunun üstünde
               * duruyordu ve tam da bakılmak istenen yeri kapatıyordu.
               * Aynı cümle 4. adım kartında yazıyor (sih.4.aciklama).
               */
              etiket={tasarimGizli ? t('kutu.tiklaGoster') : null}
            />
          )}

          {/*
            MANUEL DÖRT KÖŞE KATMANI — tuvalin üstünde.
            Otomatik bulma her fotoğrafta doğru sonuç veremez; kesin sonucu
            kullanıcının kendi işaretlediği dört köşe verir.
          */}
          {/*
            ADAY KARELER — manuel köşe kipi kapalıyken gösteriliyor; ikisi
            birden açık olsaydı tutamaklar karelerin altında kalırdı.
          */}
          {/*
            ÖLÇÜLER GİZLİYKEN YERLEŞİM KATMANLARI DA GİZLİ.

            "Ölçüleri gizle" temiz bir görüntü almak için kullanılıyor —
            ekran görüntüsü, PDF, müşteriye gösterme. Ölçü etiketleri gidip
            köşe tutamakları ve aday kareler ekranın üstünde kalınca amaç
            gerçekleşmiyordu.
          */}
          {showMeasurements && !koseKipi && adayTuval && (
            <AdaySecici
              adaylar={adayTuval}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
              onSec={(a) => adayiUygula(adaylar[adayTuval.indexOf(a)])}
            />
          )}



          {/*
            KÖŞELERDEN AYARLA = DUVARI KALİBRE ET.

            Önce ekranın kendi dörtgenini düzenliyordu; ekran duvardan bağımsız
            eğilebiliyor, ölçü sistemiyle ilişkisi kopuyordu. Artık düzenlenen
            şey DUVAR: kullanıcı dört köşeyi fotoğraftaki duvara oturtuyor,
            ekran da duvarın koordinat sisteminden kendiliğinden doğru yere ve
            doğru perspektife düşüyor.

            Duvar ölçüsü bilinmiyorsa (hazır mekânlar) eski davranış duruyor.
          */}
          {showMeasurements && koseKipi && (duvarOlcu ? duvarTuval : koseMutlak) && (
            <KoseSecici
              koseler={duvarOlcu ? duvarTuval : koseMutlak}
              onDegis={koseleriTasi}
              tuvalW={tuvalBoyut.w}
              tuvalH={tuvalBoyut.h}
              /* Köşeler fotoğrafın dışına çıkamıyor. */
              sinir={fotoSinir}
            />
          )}
          </div>

        </main>

        {/*
          BETA DAVET KAPISI — yalnızca sunucu kod istediğinde açılır.
          Kod doğrulanınca 24 saatlik misafir jetonu oturuma yazılıyor ve
          kullanıcı kaldığı yerden devam ediyor.
        */}
        {/*
          ÖLÇÜ SORUSU — küçük pop-up.

          Karar anı burada: yerleşim yeni uygulandı. Panelde de aynı seçim
          kalıcı duruyor, yani pop-up kapandıktan sonra fikir değiştirmek
          mümkün.
        */}
        {olcuSorusu && secilenYuzeyOlcu && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#001334]/45 p-4"
            onClick={() => setOlcuSorusu(false)}
          >
            <div
              className="w-full max-w-[340px] rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_18px_50px_-18px_rgba(0,19,52,0.45)] dark:border-[#2c333f] dark:bg-[#161a21]"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="m-0 text-[15.5px] font-bold text-neutral-900 dark:text-neutral-50">
                {t('scene.fitAsk')}
              </h3>
              <div className="mt-2.5 rounded-lg bg-neutral-50 px-3 py-2.5 dark:bg-[#1b2029]">
                <div className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400 dark:text-neutral-500">
                  {t('scene.fitAskDetail')}
                </div>
                <div className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">
                  {Math.round(secilenYuzeyOlcu.wm * 100)} ×{' '}
                  {Math.round(secilenYuzeyOlcu.hm * 100)} cm
                </div>
                <div className="mt-2 text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400 dark:text-neutral-500">
                  {t('scene.fitAskNow')}
                </div>
                <div className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">
                  {Math.round(tasarimWm * 100)} × {Math.round(tasarimHm * 100)} cm
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={olcuyuYuzeyeUydur}
                  className="flex-1 rounded-full bg-brand py-2.5 text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
                >
                  {t('scene.fitApply')}
                </button>
                <button
                  type="button"
                  onClick={() => setOlcuSorusu(false)}
                  className="flex-1 rounded-full border border-neutral-200 py-2.5 text-[14px] font-medium text-neutral-600 transition-colors hover:border-brand hover:text-brand dark:border-[#2c333f] dark:text-neutral-300"
                >
                  {t('scene.fitKeep')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/*
          DUVAR ÖLÇÜSÜ SORUSU — fotoğraftan önce.

          Kullanıcı fotoğrafı seçmeden önce fotoğraftaki duvarın gerçek
          ölçüsünü yazıyor. Onay verilince dosya seçici açılıyor; fotoğraf
          yüklenir yüklenmez taslak kutu bu ölçüyle kuruluyor ve sahnenin
          ölçeği ilk andan itibaren doğru oluyor.
        */}
        <DavetKapisi
          acik={davetAcik}
          onKapat={() => setDavetAcik(false)}
          /* Davet kodu bayi hesabı açıyor: sunucudan gelen rol ve ad kullanılıyor. */
          onJeton={(veri) =>
            setSessionData({
              accessToken: veri.accessToken,
              refreshToken: veri.refreshToken,
              role: veri.role || 'Dealer',
              email: veri.email || null,
              displayName: veri.displayName || 'Bayi',
              firma: veri.companyName || null,
              firmaTelefon: veri.companyPhone || null,
              firmaEposta: veri.companyEmail || null,
              firmaNot: veri.companyNote || null,
            })
          }
        />

        {/*
          yatay-sag: telefon yatayken iki panel TEK kaydırma sütunu olur; normalde
          (dikey telefon / masaüstü) display:contents ile görünmez, yerleşimi
          değiştirmez. Ayrı ayrı kaydırılan iki kutu olduğunda alttaki İletişim /
          PDF bloğu sabit duruyor, panelle birlikte kaymıyordu.
        */}
        <div className="yatay-sag">
        <aside
          className={`yatay-panel yatay-panel-model w-full min-w-0 lg:w-[340px] shrink-0 order-2 lg:order-1 border-t lg:border-t-0 lg:border-r border-neutral-200 dark:border-[#2c333f] px-4 sm:px-6 lg:px-5 py-5 flex flex-col lg:overflow-hidden${
            yatayPanel === 'sol' ? ' yatay-acik' : ''
          }`}
        >
          {/* panel-kucuk: masaüstünde içerik bir tık küçülüyor (bkz. index.css). */}
          {/*
            ALTTAKİ YATAY ÇUBUK KAPALI.

            Dikey kaydırma açık olunca tarayıcı yatayı da "auto" yapıyor:
            içerik tam sığsa bile bir pikselik yuvarlama (zoom kesirli
            ölçü üretiyor) ya da beliren dikey çubuğun yediği genişlik
            panelin altında bir yatay çubuk çıkarıyordu. Panelde yatayda
            gidilecek bir yer yok — ölçtüm, taşan öğe yok — çubuk da
            kapatıldı.
          */}
          <Sigdir sarmal="lg:overflow-x-hidden" className="panel-kucuk flex flex-col gap-2" kaydir={isAdmin}>
          {/*
            MODEL SEÇİLMEDEN PANEL BOŞ KALMIYOR.

            Panelin bütün blokları modele bağlı olduğu için sol taraf model
            seçilene kadar bomboş duruyordu; kullanıcı nereden başlayacağını
            bilmiyordu. Kart ilk adımı veriyor, altındaki kilitli satırlar da
            sıranın ne olduğunu gösteriyor.
          */}
          {!hasModel && (
            <div className="mb-1 flex flex-col gap-3">
              <div className="rounded-2xl border-2 border-brand bg-brand/5 p-4 dark:bg-brand/10">
                <h2 className="m-0 text-[18px] font-bold tracking-tight">{t('ilk.baslik')}</h2>
                <p className="m-0 mt-1 text-[13.5px] leading-snug text-neutral-600 dark:text-neutral-300">
                  {t('ilk.aciklama')}
                </p>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="mt-3 w-full rounded-full bg-brand px-5 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark"
                >
                  {t('ilk.dugme')}
                </button>
                <button
                  type="button"
                  onClick={() => setWizardOpen(true)}
                  className="mt-2 w-full text-[12.5px] font-medium text-brand hover:underline"
                >
                  {t('wiz.entry')}
                </button>
              </div>

              {/* Sonraki adımlar: soluk ve tıklanamaz — yalnızca sırayı anlatıyor. */}
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {/*
                  DUVAR ÖLÇÜSÜ ADIMI KALKTI.

                  Duvar artık ekranın kendi kartında (her ekranın ya da
                  grubun kendi duvarı var); ayrı bir adım olarak sayılması
                  kullanıcıyı olmayan bir ekranı aramaya gönderiyordu.
                */}
                {[t('ilk.adim3'), t('ilk.adim4')].map((ad) => (
                  <li
                    key={ad}
                    className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-neutral-400 dark:border-[#2c333f] dark:bg-[#161a21] dark:text-neutral-500"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width="14"
                      height="14"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="shrink-0"
                    >
                      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
                      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
                    </svg>
                    <span className="text-[14px] font-semibold">{ad}</span>
                    <span className="ml-auto text-[11.5px] font-normal">{t('ilk.kilit')}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/*
            DUVAR EKRAN KARTINDA (bkz. "---- Duvar ----").
            Panelin en üstündeydi ve bütün ekranlar için ortaktı. Her ekranın
            kendi duvarı olunca yeri o ekranın kartı oldu; panel uzamadı,
            çünkü üstteki bölüm kalktı.
          */}
          {/*
            EKRANLAR — TEK SİSTEM, AKORDEON.

            Aynı iş iki ayrı yerde yapılıyordu: üstteki "Çoklu Ekran"
            penceresi ve fotoğraf akışındaki ekran listesi. İkisi birleşti.

            AÇIK SATIR ELDE DURAN EKRANDIR. Ayarları global durumda tutuluyor
            (bkz. ekranAyariAnlik), denetimler de burada BİR KEZ yazılı; bu
            yüzden 2. ya da 3. ekranın ayarı 1. ekrandan eksik kalamıyor.
            Kapalı satıra tıklamak o ekranı ele alıyor (bkz. ekraniDuzenle),
            fotoğraftaki ekrana tıklamak da aynı yola çıkıyor.
          */}
          {hasModel && (
            <div className="mb-1">
              {/*
                KÜÇÜK RESİM EKRANIN ŞEKLİNİ GÖSTERİYOR.

                Kartlardaki kutucuk her ekranda aynı dikdörtgendi: listeye
                bakan, hangisinin kavisli olduğunu göremiyordu. Kutucuk artık
                ekranın biçimine kırpılıyor — dışa kavisli yukarı kemer,
                içe kavisli aşağı çukur, düz dümdüz. Yazı eklenmedi; şekil
                zaten söylüyor. Yollar oran (0–1) cinsinden, yani kutucuğun
                her ölçüsünde aynı duruyor.
              */}
              <svg width="0" height="0" aria-hidden="true" className="absolute">
                <defs>
                  <clipPath id="vds-kavis-dis" clipPathUnits="objectBoundingBox">
                    <path d="M0,0.16 Q0.5,0 1,0.16 L1,1 Q0.5,0.84 0,1 Z" />
                  </clipPath>
                  <clipPath id="vds-kavis-ic" clipPathUnits="objectBoundingBox">
                    <path d="M0,0 Q0.5,0.16 1,0 L1,0.84 Q0.5,1 0,0.84 Z" />
                  </clipPath>
                </defs>
              </svg>
              {/*
                BAŞLIK VE EKLEME TEK SATIRDA.

                Ekleme kutusu kutularla aynı boydaydı ve üç ekranda tek
                başına bir satır kaplıyordu; ekranlardan daha çok yer
                tutan bir "artı" anlamsız. Düğme başlığın yanında, normal
                boyda ve marka renginde.
              */}
              {/*
                KİOSKTA EKRAN EKLEME YOK.

                Kiosk bitmiş bir ürün: içinde tek bir ekran var ve ölçüsü
                gövdeden geliyor. İkinci bir ekran eklemek gövdesi olmayan
                bir ekranı kioskun yanına koymak demekti.
              */}
              {/* Dar panelde başlık ile düğme üst üste biniyordu: sığmazsa alt satıra. */}
              <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <h2 className="m-0 min-w-0 text-[18px] font-bold tracking-tight">
                  {t(kioskVar ? 'kiosk.ekranBaslik' : 'ekran.coklu')}
                </h2>
                <span data-ekle="1" className={kioskVar ? 'hidden' : 'shrink-0'}>
                  <button
                    type="button"
                    onClick={() => {
                      koseOtoRef.current = true
                      ekranEkle()
                    }}
                    /*
                     * EKLEME HER MEKÂNDA AÇIK.
                     *
                     * Düğme kendi fotoğrafında, eldeki ekranın dört köşesi
                     * işaretlenmeden pasifti — dört köşe akışı kalkınca
                     * (bkz. yerleşim etkisi) o koşul hiç sağlanmıyor ve
                     * fotoğraf kipinde ekran eklenemiyordu. Ekran listesi
                     * mekândan bağımsız; yeni ekran gruba katılıp tasarımla
                     * birlikte fotoğrafın üstünde çiziliyor.
                     */
                    className="rounded-lg bg-brand px-3 py-1.5 text-[14px] font-semibold text-white transition-opacity enabled:hover:opacity-90 disabled:opacity-40"
                  >
                    + {t('ekran.ekle')}
                  </button>
                </span>
              </div>
              {/*
                KARELER — hangisinin hangisi olduğu tek bakışta.
                Satıra sığmayan kutu alt satıra geçiyor; "+ Ekran ekle" de
                aynı boyda ve dizinin sonunda.
              */}
              {/* Beş sütun: beş ekran tek satıra sığsın, liste paneli yutmasın. */}
              {/* Tek ekranlı kioskta kutucuk listesi bir şey anlatmıyor. */}
              <ul className={`m-0 list-none grid-cols-5 gap-1 p-0 ${kioskVar ? 'hidden' : 'grid'}`}>
                {ekranOzetleri.map((e) => {
                  const secili = icerikHavuzuTam.find((x) => x.id === e.havuzId)
                  /* Birleşik ekranlar burada da bir arada görünsün. */
                  const grupta = !!grup && Array.isArray(grup.uyeler) && grup.uyeler.includes(e.id)
                  /*
                   * ÜST EKRANIN KUTUCUĞU DA ÖTEKİLER GİBİ.
                   *
                   * Beşinci ekranın kutucuğunda dört yan ekranın görseli
                   * dört üçgen olarak çiziliyordu. İçerik LED'ken geriye
                   * yalnızca köşegenlerden oluşan bir X kalıyor, üstelik
                   * üçgenlerin ikisi AYNALANIYORDU (scaleX/scaleY) — yani
                   * kutucuk ne üst ekranı ne de tuvaldeki kapağı
                   * gösteriyordu. Kutucuk artık ekranın KENDİ içeriğini
                   * gösteriyor, öteki dört kartla aynı kuralla; kapağın
                   * açılımı tuvalde ve 3B'de zaten görünüyor.
                   */
                  /*
                   * KUTU SABİT, ÖNİZLEME EKRANIN ORANINDA.
                   *
                   * Önce kutu kareydi ve önizleme yüksekliğin %38'ine
                   * sıkıştırılıyordu: geniş bir ekran ince bir şerit olarak
                   * çiziliyordu. Sonra kutunun boyunu ekranın oranı
                   * belirledi; bu sefer 1×6 gibi uzun bir ekran kutuyu
                   * boyuna uzatıp panelde kocaman yer kaplıyordu.
                   *
                   * Kutu artık her ekranda AYNI: kare bir çerçeve. Ekranın
                   * gerçek oranı onun içinde, ortalanmış olarak duruyor —
                   * hangi ekranın geniş hangisinin uzun olduğu görünüyor
                   * ama liste hep aynı yüksekliklerde kalıyor.
                   */
                  const onizlemeOrani = Math.min(6, Math.max(0.17, (e.enM || 1) / (e.boyM || 1)))
                  /* Ekranın biçimi: düz, dışa kavisli (kemer), içe kavisli (çukur). */
                  const kavisKirp =
                    e.ayar?.screenType === 'curved'
                      ? 'url(#vds-kavis-dis)'
                      : e.ayar?.screenType === 'curvedIn'
                        ? 'url(#vds-kavis-ic)'
                        : null
                  return (
                    <li key={e.id || 'aktif'} data-ekran={e.sira} className="relative m-0 p-0">
                      {/*
                        SİLME HER KUTUDA.

                        Çöp kutusu yalnızca AÇIK ekranın başlığındaydı:
                        başka bir ekranı silmek için önce onu açmak
                        gerekiyordu. Düğme kutunun kendi köşesinde; kutu
                        bir <button> olduğu için içine değil, üstüne
                        konuyor (iç içe düğme geçersiz).
                      */}
                      {ekranOzetleri.length > 1 && (
                        <button
                          type="button"
                          onClick={() => ekraniKaldir(e.id)}
                          aria-label={`${t('ekran.no').replace('{0}', String(e.sira))} — ${t('ekran.kaldir')}`}
                          title={t('ekran.kaldir')}
                          className="absolute right-0.5 top-0.5 z-10 rounded-md bg-white/85 p-0.5 text-neutral-600 transition-colors hover:bg-white hover:text-red-600 dark:bg-[#1b2029]/85 dark:text-neutral-300 dark:hover:bg-[#1b2029]"
                        >
                          <CopKutusu />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (SOL_PANEL_SEKMELI) setPanelSekme('ekran')
                          if (!e.acik) ekraniDuzenle(e.id)
                        }}
                        className={`flex h-full w-full flex-col gap-0.5 rounded-lg p-1 text-left transition-colors ${
                          e.acik
                            ? 'border-2 border-brand bg-brand/5 dark:bg-brand/10'
                            : 'border border-neutral-200 hover:border-brand dark:border-[#2c333f]'
                        } ${grupta ? 'ring-2 ring-brand/35' : ''}`}
                      >
                        <span className="flex aspect-square w-full shrink-0 items-center justify-center">
                          <span
                            className={`relative block overflow-hidden ${
                              kavisKirp ? '' : 'rounded border border-neutral-200 dark:border-[#2c333f]'
                            }`}
                            style={{
                              aspectRatio: String(onizlemeOrani),
                              /* Geniş ekran enden, uzun ekran boydan sığıyor. */
                              width: onizlemeOrani >= 1 ? '100%' : undefined,
                              height: onizlemeOrani >= 1 ? undefined : '100%',
                              /* Kavisli ekranda kenarlık kırpmayı takip edemiyor: yalnızca şekil. */
                              clipPath: kavisKirp || undefined,
                            }}
                          >
                            <IcerikOnizleme oge={secili} dilim={e.dilim} oynatImi />
                          </span>
                        </span>
                        <span className="block truncate text-[13px] font-bold leading-tight text-neutral-900 dark:text-neutral-50">
                          {t('ekran.no').replace('{0}', String(e.sira))}
                        </span>
                        <span
                          className="block truncate text-[11.5px] font-medium leading-tight tabular-nums text-neutral-700 dark:text-neutral-200"
                          title={ayriDuvar && e.ayar.duvar?.en > 0 ? `${t('wall.heading')} ${sayiYaz(e.ayar.duvar.en, 2)} × ${sayiYaz(e.ayar.duvar.boy, 2)} m · ${e.ayar.cols || 1}×${e.ayar.rows || 1}` : undefined}
                        >
                          {/* Ayrı duvarda ekranın duvarı yazıyor; sütun × satır kartta. */}
                          {ayriDuvar && e.ayar.duvar?.en > 0
                            ? `${(Number(e.ayar.duvar.en) || 0).toFixed(2).replace('.', ',')}×${(Number(e.ayar.duvar.boy) || 0).toFixed(2).replace('.', ',')} m`
                            : `${e.ayar.cols || 1}×${e.ayar.rows || 1}`}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>

              {/* İKİ SEKME: seçili ekranın ayarları | bütün ekranların birleşimi. */}
              {sekmeli && (
                <div role="tablist" className="mt-2 grid grid-cols-2 border-b border-neutral-200 dark:border-[#2c333f]">
                  {[
                    ['ekran', t('ekran.no').replace('{0}', String(ekranOzetleri.find((x) => x.acik)?.sira ?? ''))],
                    ['birlesim', t('panel.birlesim')],
                  ].map(([k, ad]) => (
                    <button
                      key={k}
                      type="button"
                      role="tab"
                      aria-selected={panelSekme === k}
                      onClick={() => setPanelSekme(k)}
                      className={`-mb-px border-b-[3px] py-2 text-[13.5px] transition-colors ${
                        panelSekme === k
                          ? 'border-brand font-bold text-brand'
                          : 'border-transparent font-semibold text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200'
                      }`}
                    >
                      {ad}
                    </button>
                  ))}
                </div>
              )}

              {/*
                AYARLAR — KUTULARIN ALTINDA, SEÇİLİ EKRANA AİT.

                Gövde satırın içinden buraya taşındı; içi değişmedi. Başka
                bir kutuya tıklamak o ekranı ele alıyor (bkz. ekraniDuzenle)
                ve ayarlar kendiliğinden ona geçiyor.
              */}
              {(() => {
                const acik = ekranOzetleri.find((x) => x.acik)
                if (!acik || birlesimSekmesi) return null
                /* Gövde satırdan taşındığı gibi duruyor; oradaki adla eşleşsin. */
                const e = acik
                /*
                 * PANELDE YAZAN TÜR, ÇİZİLEN TÜR.
                 *
                 * L, U ve küp grubundaki ekran DÜZ çiziliyor (kavis o
                 * şekillerle çakışıyor, bkz. ekranParcalariHam). Panelde ise
                 * kullanıcının en son seçtiği "İçbükey" seçili duruyordu:
                 * ekranda düz bir yüzey, panelde kavisli bir seçim. Seçili
                 * olan artık ÇİZİLEN tür; kavis ayarı da o zaman gizleniyor.
                 * Ekranın kendi seçimi silinmiyor, gruptan çıkınca geri
                 * geliyor.
                 */
                const katiSekilde =
                  !!grup &&
                  ['l', 'u', 'kutu'].includes(grup.tip) &&
                  (grup.uyeler || []).includes(acik.id)
                const etkinTur = katiSekilde ? 'flat' : screenType
                /*
                 * TASARIM DUVARDAN BÜYÜK OLAMAZ — "+" ORADA DURUYOR.
                 *
                 * Sütun/satır üst sınırı yalnızca donanımdandı (200) ve
                 * tasarım duvarı rahatça aşıyordu; duvar da bunu "kendini
                 * büyüterek" kapatıyordu. Artık ters: duvar sabit,
                 * sığmayan kabin eklenmiyor ve sebebi yazıyor.
                 *
                 * Kendi fotoğrafında duvar kutusunun bir karşılığı yok
                 * (ölçek referanstan geliyor, tasarım fotoğrafın üstünde
                 * duruyor), orada sınır yine donanım sınırı.
                 */
                /* Sınırlar gövdede, tek yerde (bkz. colsSinir). */
                return (
                  <div
                    data-ekran={acik.sira}
                    data-acik="1"
                    className="mt-2 overflow-hidden rounded-lg border-2 border-brand"
                  >
                    <div className="flex items-center gap-2 bg-brand px-2 py-1 text-white">
                      <span className="flex-1 text-[15px] font-semibold">
                        {t('ekran.no').replace('{0}', String(acik.sira))}
                      </span>
                      {/* Son ekran kaldırılamaz: tasarımda hiç ekran kalmaması demekti. */}
                      {!kioskVar && ekranOzetleri.length > 1 && (
                        <button
                          type="button"
                          onClick={() => ekraniKaldir(acik.id)}
                          aria-label={t('ekran.kaldir')}
                          title={t('ekran.kaldir')}
                          className="shrink-0 rounded-md p-1 text-white/85 transition-colors hover:bg-white/20 hover:text-white"
                        >
                          <CopKutusu />
                        </button>
                      )}
                    </div>
                      <div className="flex flex-col gap-2 bg-neutral-100 px-2 py-1.5 dark:bg-[#1b2029]">
                        {/* ---- Duvar ---- (bu ekranın; tek ekranda ortak duvar) */}
                        <div data-duvar-satiri="">
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
                              {t('wall.heading')}
                            </span>
                            {/* Ayrı duvarda: bu ekranın duvarını öteki ekranlara da yaz. */}
                            {ayriDuvar && (
                              <button
                                type="button"
                                onClick={duvariHepsineUygula}
                                className="text-[12.5px] font-semibold text-brand underline underline-offset-2 hover:opacity-80"
                              >
                                {t('duvar.hepsine')}
                              </button>
                            )}
                          </div>
                          {/*
                            GENİŞLİK VE YÜKSEKLİK TEK SATIRDA.

                            Etiketler denetimin ÜSTÜNDEYDİ, yani iki satır kaplıyordu.
                            İkisi de kendi etiketiyle aynı hizada; satır sarması kapalı
                            (flex-nowrap), dar panelde sayı kutusu birkaç piksel
                            daralıyor ama alt alta düşmüyor.
                          */}
                          {/* Dar panelde (telefon) alt alta: kutular büyüdüğü için yan yana sığmıyor. */}
                          <div className="flex flex-wrap lg:flex-nowrap items-center gap-x-5 gap-y-1">
                            <SayiKutusu
                              sik
                              etiket={t('wall.width')}
                              /* Duvar ölçüsü metre (ör. 6,00 m; adım 0,10 m). */
                              deger={Number(kartDuvarEn) || 0}
                              onChange={(v) => kartDuvarYaz('en', v)}
                              onAltSinir={(enAz) => setDuvarUyari(enAz == null ? null : { yon: 'en', enAz })}
                              min={DUVAR_SABIT ? widthMin : Math.ceil((Number(kartDuvarEnAz) || 0) * 100 - 1e-6) / 100}
                              altIpucu={t('duvar.tasarimdanKucuk')}
                              max={40}
                              adim={0.1}
                              ondalik
                              birim="m"
                            />
                            <SayiKutusu
                              sik
                              etiket={t('wall.height')}
                              /* Duvar ölçüsü metre (ör. 6,00 m; adım 0,10 m). */
                              deger={Number(kartDuvarBoy) || 0}
                              onChange={(v) => kartDuvarYaz('boy', v)}
                              onAltSinir={(enAz) => setDuvarUyari(enAz == null ? null : { yon: 'boy', enAz })}
                              min={DUVAR_SABIT ? heightMin : Math.ceil((Number(kartDuvarBoyAz) || 0) * 100 - 1e-6) / 100}
                              altIpucu={t('duvar.tasarimdanKucuk')}
                              max={20}
                              adim={0.1}
                              ondalik
                              birim="m"
                            />
                          </div>
                          {/*
                            YAZILAN DEĞER NEDEN GİRMEDİ.

                            Ekranların sığmayacağı bir ölçü yazılınca kutu eski değerine
                            dönüyor; sebebi burada yazıyor. Tek satır, iki kutu için
                            ortak: aynı anda ikisinden biri yazılabiliyor.
                          */}
                          {duvarUyari && (
                            <p className="m-0 mt-0.5 text-[12.5px] leading-snug text-red-600 dark:text-red-400">
                              {t('wall.enAz').replace('{0}', (Math.ceil(duvarUyari.enAz * 100 - 1e-6) / 100).toFixed(2).replace('.', ','))}
                            </p>
                          )}
                          {/* Duvar tasarımdan küçük: çizimde taşan kısım zaten görünüyor. */}
                          {tasarimDuvardanBuyuk && (
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                              <p className="m-0 text-[12.5px] leading-snug text-amber-600 dark:text-amber-400">
                                {t('duvar.tasarimBuyuk')}
                              </p>
                              {/*
                                DUVARI BÜYÜT — UYARININ YANINDA KENDİ ÇÖZÜMÜ.

                                Tasarım duvarı aşınca kullanıcının elinde iki yol vardı:
                                ekranı küçültmek ya da iki duvar kutusunu tek tek doğru
                                sayıya getirmek. Düğme YALNIZCA küçük kalan kenarı
                                büyütüyor (alt sınırlar zaten tasarımın ölçüsü), diğerine
                                dokunmuyor.
                              */}
                              <button
                                type="button"
                                onClick={() => {
                                  setDuvarUyari(null)
                                  if (kartDuvarEnAz > (Number(kartDuvarEn) || 0) + 1e-9) kartDuvarYaz('en', kartDuvarEnAz)
                                  if (kartDuvarBoyAz > (Number(kartDuvarBoy) || 0) + 1e-9) kartDuvarYaz('boy', kartDuvarBoyAz)
                                }}
                                className="rounded-full border border-amber-500 px-2.5 py-0.5 text-[12.5px] font-semibold text-amber-700 transition-colors hover:bg-amber-50 dark:border-amber-400/70 dark:text-amber-300 dark:hover:bg-amber-400/10"
                              >
                                {t('duvar.buyut')}
                              </button>
                            </div>
                          )}
                        </div>
                        {/* ---- Tür ---- */}
                        {!SOL_PANEL_SEKMELI && (
                          <>
                        {/* Kioskta tür seçimi yok: gövdenin ekranı düzdür. */}
                        {!isVideoWall && !kioskVar && (
                          <div>
                            <div className="mb-1 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
                              {t('screen.type')}
                            </div>
                            <Segmented
                              cols={3}
                              value={etkinTur}
                              onChange={setScreenType}
                              options={[
                                { v: 'flat', l: t('screen.flat') },
                                { v: 'curved', l: t('screen.curved') },
                                { v: 'curvedIn', l: t('screen.curvedIn') },
                              ]}
                            />
                            {(etkinTur === 'curved' || etkinTur === 'curvedIn') && (
                              <KavisAyari
                                t={t}
                                deger={curveAmount}
                                onChange={setCurveAmount}
                                icbukey={etkinTur === 'curvedIn'}
                                genislikM={tasarimWm}
                              />
                            )}
                          </div>
                        )}

                          </>
                        )}
                        {/* ---- Boyut ---- */}
                        <div>
                          <div className="mb-1 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
                            {t('screen.boyut')}
                          </div>
                          {/*
                            Sütun ve satır KENDİ kutularında: etiketle sayı
                            aynı satırdayken panel daraldıkça bitişiyor ve
                            + düğmesi dışarı düşüyordu.
                          */}
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                            {/* Pasif "+"ın sebebi fare ucunda yazıyor (bkz. ustIpucu). */}
                            <SayiKutusu etiket={t('screen.colsShort')} deger={cols} onChange={setCols} min={1} max={colsSinir} ustIpucu={duvarSinirli || fotoKutuSinirli ? t('ekran.duvarDolu') : null} />
                            <SayiKutusu etiket={t('screen.rowsShort')} deger={rows} onChange={setRows} min={1} max={rowsSinir} ustIpucu={duvarSinirli || fotoKutuSinirli ? t('ekran.duvarDolu') : null} />
                          </div>
                          {/*
                            "Duvar dolu" satırı kalktı: aynı şey zaten pasif
                            "+" düğmesinin üstüne gelince yazıyor
                            (bkz. ustIpucu) ve panelde sürekli duran turuncu
                            bir uyarıya gerek yok.
                          */}
                          {/*
                            Kioskta "duvara sığdır" yok: duvar zaten kioskun
                            kendi dış ölçüsü (bkz. kioskSec), ekranı duvara
                            sığdırmak gövdeyi duvardan taşırırdı.
                          */}
                          {!kioskVar && (
                            <button
                              type="button"
                              onClick={fitToWall}
                              className="mt-1.5 w-full rounded-lg border border-neutral-300 py-1 text-[13.5px] font-medium text-neutral-700 transition-colors hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
                            >
                              {t('conf.fitToWall')}
                            </button>
                          )}

                          {/*
                            Metre ve piksel ALTTA tek satırda: kullanıcı kabin
                            sayısını değil kurulacak ekranın ölçüsünü soruyor.
                          */}
                          {/* En ve boy SANTİMLE (Rabia'nın isteği); metre küsuratı okunmuyordu. */}
                          <div className="mt-1 text-[13.5px] tabular-nums text-neutral-600 dark:text-neutral-300">
                            {t('dizilim.en')} {cmYazi(e.enM * 100)} × {t('dizilim.boy')} {cmYazi(e.boyM * 100)} cm
                            {e.resW > 0 && ` · ${fmt(e.resW)} × ${fmt(e.resH)} ${t('birim.piksel')}`}
                          </div>

                          {/* Yatay/dikey karşılaştırması — yalnızca yönetici görüyor. */}
                          {isAdmin && !kioskVar && dizilimKarsilastirma && (
                            <div data-dizilim-karsilastirma className="mt-2 rounded-lg border border-neutral-300 p-1.5 dark:border-[#39414f]">
                              <div className="mb-1 flex items-baseline justify-between gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
                                <span>{t('dizilim.baslik')}</span>
                                <span className="font-normal normal-case tracking-normal tabular-nums">
                                  {t('dizilim.duvar')} {cmYazi(dizilimKarsilastirma.duvarEnCm)} × {cmYazi(dizilimKarsilastirma.duvarBoyCm)} cm
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                {['yatay', 'dikey'].map((yon) => {
                                  const d = dizilimKarsilastirma[yon]
                                  const secili = (yon === 'dikey') === portrait && d.cols === cols && d.rows === rows
                                  const kazanan = dizilimKarsilastirma.kazanan === yon
                                  return (
                                    <button
                                      key={yon}
                                      type="button"
                                      onClick={() => dizilimUygula(yon)}
                                      className={`rounded-md border px-1.5 py-1 text-left text-[12.5px] tabular-nums transition-colors ${
                                        secili
                                          ? 'border-brand bg-brand/10'
                                          : 'border-neutral-300 hover:border-brand dark:border-[#39414f]'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-1 font-semibold text-neutral-800 dark:text-neutral-100">
                                        <span>{t(yon === 'yatay' ? 'conf.layoutHorizontal' : 'conf.layoutVertical')}</span>
                                        {/* Kazanma sebebi: öteki taşıyorsa "Sığan", ikisi de sığıyorsa "En çok LED". */}
                                        {kazanan && (
                                          <span className="rounded bg-emerald-600 px-1 text-[10.5px] font-semibold text-white">
                                            {t(dizilimKarsilastirma[yon === 'yatay' ? 'dikey' : 'yatay'].sigar ? 'dizilim.enCok' : 'dizilim.sigan')}
                                          </span>
                                        )}
                                        {!d.sigar && (
                                          <span className="rounded bg-red-600 px-1 text-[10.5px] font-semibold text-white">
                                            {t('dizilim.tasiyor')}
                                          </span>
                                        )}
                                        {dizilimKarsilastirma.kazanan === 'esit' && (
                                          <span className="rounded bg-neutral-200 px-1 text-[10.5px] font-semibold text-neutral-600 dark:bg-[#2a313d] dark:text-neutral-300">
                                            {t('dizilim.esit')}
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-neutral-600 dark:text-neutral-300">
                                        {d.cols} × {d.rows} = {fmt(d.cols * d.rows)} {t('birim.kabin')}
                                      </div>
                                      <div className="text-neutral-600 dark:text-neutral-300">
                                        {cmYazi(d.enCm)} × {cmYazi(d.boyCm)} cm
                                      </div>
                                      {d.resW > 0 && (
                                        <div className="text-neutral-500 dark:text-neutral-400">
                                          {fmt(d.resW)} × {fmt(d.resH)} px
                                        </div>
                                      )}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* ---- Yüzey (sekmeli düzende Boyut'un ardında) ---- */}
                        {SOL_PANEL_SEKMELI && (
                          <>
                        {/* Kioskta tür seçimi yok: gövdenin ekranı düzdür. */}
                        {!isVideoWall && !kioskVar && (
                          <div>
                            <div className="mb-1 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
                              {t('panel.yuzey')}
                            </div>
                            <Segmented
                              cols={3}
                              value={etkinTur}
                              onChange={setScreenType}
                              options={[
                                { v: 'flat', l: t('screen.flat') },
                                { v: 'curved', l: t('screen.curved') },
                                { v: 'curvedIn', l: t('screen.curvedIn') },
                              ]}
                            />
                            {(etkinTur === 'curved' || etkinTur === 'curvedIn') && (
                              <KavisAyari
                                t={t}
                                deger={curveAmount}
                                onChange={setCurveAmount}
                                icbukey={etkinTur === 'curvedIn'}
                                genislikM={tasarimWm}
                              />
                            )}
                          </div>
                        )}

                          </>
                        )}
                        {/* ---- İçerik ---- */}
                        <div>
                          <div className="mb-1 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
                            {t('content.heading')}
                          </div>
                          {/*
                            KÜÇÜK RESİMLER VE EKLEME TEK SATIRDA.

                            Kocaman bir önizleme kutusu kartın yarısını
                            kaplıyordu; oysa seçili içerik havuzda zaten
                            halkalı duruyor. Sürükle-bırak satırın kendisinde.
                          */}
                          <div
                            onDragOver={(ev) => {
                              ev.preventDefault()
                              setIcerikSurukle(true)
                            }}
                            onDragLeave={() => setIcerikSurukle(false)}
                            onDrop={(ev) => {
                              ev.preventDefault()
                              setIcerikSurukle(false)
                              dosyayiHavuzaAl(ev.dataTransfer?.files?.[0])
                            }}
                            className={`flex gap-1.5 overflow-x-auto rounded-lg pb-0.5 pl-0.5 pr-1.5 pt-1.5 ${
                              icerikSurukle ? 'ring-2 ring-brand' : ''
                            }`}
                          >
                            {/* "Resim yok" ayrı bir seçenek değil: kapalı LED zaten o. */}
                            {icerikHavuzuTam
                              .filter((h) => h.id !== 'none')
                              .map((h) => (
                              <span key={h.id} className="relative shrink-0">
                                <button
                                  type="button"
                                  onClick={() => icerikAta(e.id, h.id)}
                                  title={h.ad}
                                  className={`relative block h-7 w-10 overflow-hidden rounded ${
                                    e.havuzId === h.id
                                      ? 'ring-2 ring-brand'
                                      : 'border border-neutral-300 dark:border-[#39414f]'
                                  }`}
                                >
                                  <IcerikOnizleme oge={h} oynatImi />
                                </button>
                                {/* Yüklenen öğe havuzdan çıkarılabiliyor; sabitler duruyor. */}
                                {h.id.startsWith('y') && (
                                  <button
                                    type="button"
                                    onClick={(ev) => {
                                      ev.stopPropagation()
                                      havuzdanCikar(h.id)
                                    }}
                                    aria-label={t('content.havuzCikar')}
                                    title={t('content.havuzCikar')}
                                    className="absolute -right-1.5 -top-1.5 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-neutral-700 text-[11px] leading-none text-white hover:bg-red-600"
                                  >
                                    ×
                                  </button>
                                )}
                              </span>
                            ))}
                            {/* Ekleme düğmesi küçük resimlerle AYNI satırda. */}
                            <button
                              type="button"
                              onClick={() => havuzInputRef.current?.click()}
                              className="flex h-7 shrink-0 items-center gap-1 rounded border border-dashed border-neutral-300 px-1.5 text-[12px] font-medium text-neutral-500 transition-colors hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-400"
                            >
                              + {t('content.ekleKisa')}
                            </button>
                          </div>

                          {/* Hazırlanacak görselin ölçüsü. Bölünmüş görselde bütün ekranların toplamı. */}
                          <OnerilenGorsel
                            t={t}
                            resW={e.resW * (tasarimDilimleri.get(e.id)?.sw || 1)}
                            resH={e.resH * (tasarimDilimleri.get(e.id)?.sh || 1)}
                          />

                          {/*
                            GÖRSEL PAYLAŞIMI — İÇERİĞİN HEMEN ALTINDA.

                            Birden çok ekran varsa tek görsel VARSAYILAN
                            olarak hepsine bölünerek dağıtılıyor (bkz.
                            grup.tekGorsel, doğuşta true). Bu düğmeler o
                            kararı geri alabilmek için: "Her ekran ayrı"
                            denince her ekran görselin tamamını gösteriyor.

                            Yeri İÇERİK bölümü, çünkü soru içeriğe ait:
                            "bu görsel kaç ekrana yayılacak". Tek ekranda
                            paylaşılacak bir şey olmadığı için hiç çıkmıyor.
                          */}
                          {!sekmeli && grup && grup.uyeler?.length > 1 && (
                            <div className="mt-2">
                              <Segmented
                                cols={2}
                                value={grup.tekGorsel === false ? 'ayri' : 'tek'}
                                onChange={(v) => setGrup((g) => (g ? { ...g, tekGorsel: v === 'tek' } : g))}
                                options={[
                                  { v: 'tek', l: t('icerik.boluns') },
                                  { v: 'ayri', l: t('icerik.ayriGorsel') },
                                ]}
                              />
                              <div className="mt-1 text-[12.5px] leading-snug text-neutral-500 dark:text-neutral-400">
                                {t(grup.tekGorsel === false ? 'icerik.ayriNot' : 'icerik.bolNot')}
                              </div>
                              {/*
                                EKRANLAR NASIL DİZİLSİN (bkz. DIZILIM_SECIMI).
                                Yalnızca düz birleşimde; L, U, küp ve köşe duvarda yok.
                              */}
                              {DIZILIM_SECIMI && grup.tip !== 'kutu' && !grup.koseDuvar && yerlesimSekli(grup, grupTipi) === 'duz' && (
                                <div className="mt-2" data-dizilim-secimi="">
                                  <div className="mb-1 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
                                    {t('dizilimSec.baslik')}
                                  </div>
                                  <Segmented
                                    cols={3}
                                    value={dizilim || 'yan'}
                                    onChange={dizilimSec}
                                    options={[
                                      { v: 'yan', l: t('dizilim.yan') },
                                      { v: 'ust', l: t('dizilim.ust') },
                                      { v: 'izgara', l: t('dizilim.izgara') },
                                    ]}
                                  />
                                  {dizilim === 'izgara' && (
                                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                                      <SayiKutusu etiket={t('screen.colsShort')} deger={izgaraSut} onChange={(v) => izgaraDegis('sut', v)} min={1} max={10} />
                                      <SayiKutusu etiket={t('screen.rowsShort')} deger={izgaraSat} onChange={(v) => izgaraDegis('sat', v)} min={1} max={10} />
                                    </div>
                                  )}
                                </div>
                              )}
                              {(() => {
                                /*
                                 * BİRLEŞİM ÖNİZLEMESİ.
                                 * Bölünen görselin üstünde ekranların birleşim yerleri
                                 * kesik çizgiyle; logo/yazı oraya denk gelmesin.
                                 */
                                if (!BOLME_ONIZLEME || grup.tekGorsel === false) return null
                                const h = icerikHavuzuTam.find((x) => x.id === e.havuzId)
                                if (!h || !String(h.id).startsWith('y')) return null
                                const kume = paylasimKumesi(e.id)
                                const uyeler = (kume || [])
                                  .map((id) => ekranParcalari.find((x) => x.id === id))
                                  .filter((x) => x && x.wm > 0 && x.hm > 0)
                                if (uyeler.length < 2) return null
                                const toplam = uyeler.reduce((s, x) => s + x.wm, 0)
                                const boy = Math.max(...uyeler.map((x) => x.hm))
                                let akan = 0
                                return (
                                  <div className="mt-1.5">
                                    <div
                                      className="relative w-full overflow-hidden rounded border border-neutral-300 bg-black dark:border-[#39414f]"
                                      style={{ aspectRatio: `${toplam} / ${boy}`, maxHeight: 120 }}
                                    >
                                      <div className="absolute inset-0">
                                        <IcerikOnizleme oge={h} />
                                      </div>
                                      {uyeler.map((u, i) => {
                                        const sol = (akan / toplam) * 100
                                        akan += u.wm
                                        return (
                                          <Fragment key={u.id}>
                                            {i > 0 && (
                                              <span
                                                className="pointer-events-none absolute inset-y-0 border-l-2 border-dashed border-white"
                                                style={{ left: `${sol}%`, filter: 'drop-shadow(0 0 1px rgba(0,0,0,0.9))' }}
                                              />
                                            )}
                                            <span
                                              className="pointer-events-none absolute top-0.5 rounded bg-black/60 px-1 text-[10px] font-semibold leading-tight text-white"
                                              style={{ left: `calc(${sol}% + 3px)` }}
                                            >
                                              {t('icerik.ekranNo').replace('{n}', String(i + 1))}
                                            </span>
                                          </Fragment>
                                        )
                                      })}
                                    </div>
                                    <p className="m-0 mt-1 text-[12px] leading-snug text-amber-600 dark:text-amber-400">
                                      {t('icerik.birlesimUyari')}
                                    </p>
                                  </div>
                                )
                              })()}
                            </div>
                          )}

                          {/*
                            PAYLAŞIM NOTU.
                            Görselin bu ekrana nereden geldiğini söylüyor;
                            paylaşımda olmayan ekranda hiç çıkmıyor çünkü
                            söylenecek bir şey yok.
                          */}
                          {paylasimNotu(e.id) && (
                            <div className="mt-1.5 flex items-center gap-2 text-[12.5px] text-neutral-500 dark:text-neutral-400">
                              <span className="min-w-0 flex-1 truncate">{paylasimNotu(e.id).metin}</span>
                              {paylasimNotu(e.id).ayrilabilir && (
                                <button
                                  type="button"
                                  onClick={() => icerikGrubunuAyir(e.id)}
                                  className="shrink-0 underline underline-offset-2 transition-colors hover:text-brand"
                                >
                                  {t('yerlesim.ayir')}
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/*
                          ALAN İŞLERİ.
                          "Alana sığdır" her zaman var: fotoğraf varsa işaretli
                          alana, yoksa duvar ölçüsüne sığdırıyor. "Alanı düzenle"
                          fotoğrafsız sahnede düzenlenecek bir alan olmadığı
                          için gizli.
                        */}
                        {/*
                          "ALANA SIĞDIR" TEK YERDE.

                          Düğme hem burada hem sağdaki Ölçüm bölümünde
                          duruyordu: aynı işi yapan iki düğme, biri pasif
                          biri aktif görünebiliyor ve hangisinin geçerli
                          olduğu belli olmuyordu. İşaretlenen alan ölçümün
                          parçası; düğme de orada kaldı.
                        */}
                      </div>
                  </div>
                )
              })()}

              {/* Havuza yükleme girişi: büyük kutu ve sürükle-bırak buraya basıyor. */}
              <input
                ref={havuzInputRef}
                type="file"
                accept="image/jpeg,image/png,video/mp4,video/webm,video/ogg"
                onChange={havuzaYukle}
                className="hidden"
              />
            </div>
          )}
              {/*
                EKRAN YERLEŞİMİ — birleştirme.

                İki ya da daha çok ekran seçilip duruş biçimi veriliyor;
                ekranlar kenarlarından birleşiyor ve aralarında boşluk
                kalmıyor. Grup liderden TÜRETİLDİĞİ için tek parça taşınıyor
                ve dikiş hiç açılmıyor (bkz. grupKoseleri). "Ayır" grubu
                bozuyor, ekranlar bulundukları yerde kalıyor.

                Birleştirme isteğe bağlı: seçilmeyen ekranlar bağımsız.
              */}
              {/*
                YERLEŞİM HEP AÇIK.

                Ekran kutucukları ve şekil düğmeleri her zaman görünüyor;
                her değişiklik ANINDA uygulanıyor. Önce "şekli seç, sonra
                Birleştir'e bas" iki adımdı ve ilk adım hiçbir şey
                yapmadığı için düğmeler işlevsiz görünüyordu.

                Birleştirecek ikinci bir ekran yoksa bölümün de işi yok.
              */}
              {/* Kioskta tek ekran var: birleştirilecek ikinci ekran yok. */}
              {hasModel && !kioskVar && ekranOzetleri.length > 1 && (!sekmeli || birlesimSekmesi) && (
                /*
                  BÖLÜM TEK SATIRA İNDİ.

                  Başlık, şekil düğmeleri, çipler ve alttaki iki denetim alt
                  alta duruyordu: 245 piksel. Hiçbiri kalkmadı, yalnızca
                  sarmal "flex-wrap" oldu ve her öğeye sıra (order) verildi:
                  başlık + şekiller bir satır, çipler bir satır, "tek görsel"
                  ile "Ayır" bir satır. JSX sırası değişmediği için okuma
                  sırası (ekran okuyucu, sekme) aynı kaldı.
                */
                <div
                  className={
                    sekmeli
                      ? 'mt-2 flex flex-col gap-3 rounded-lg border border-neutral-200 dark:border-[#2c333f] p-3'
                      : 'mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-lg border border-neutral-200 dark:border-[#2c333f] p-1.5'
                  }
                >
                  <div
                    className={
                      sekmeli
                        ? 'order-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400'
                        : 'order-1 shrink-0 text-[12px] font-semibold text-neutral-700 dark:text-neutral-200'
                    }
                  >
                    {t(sekmeli ? 'panel.bicim' : 'yerlesim.baslik')}
                  </div>
                  {/* BİÇİM — yerleşim ve dizilim tek seçimde, her biri küçük çizimli (bkz. BicimSimgesi). */}
                  {sekmeli && (
                    <div className="order-1 grid w-full grid-cols-4 gap-1.5" role="radiogroup" aria-label={t('panel.bicim')}>
                      {[
                        ['yan', t('dizilim.yan'), false, DIZILIM_SECIMI || true],
                        ['ust', t('dizilim.ust'), false, DIZILIM_SECIMI],
                        ['izgara', t('dizilim.izgara'), false, DIZILIM_SECIMI],
                        ['l', t('yerlesim.l'), ekranOzetleri.length < (GRUP_EN_AZ.l || 2), true],
                        ['u', t('yerlesim.u'), ekranOzetleri.length < (GRUP_EN_AZ.u || 2), true],
                        ['kutu', t('yerlesim.kutu'), ekranOzetleri.length < (GRUP_EN_AZ.kutu || 2), true],
                        ['kose', t('yerlesim.kose'), ekranOzetleri.length < 2 || ekranOzetleri.length > 3, KOSE_DUVARLAR],
                      ]
                        .filter((x) => x[3])
                        .map(([b, ad, kapali]) => (
                          <button
                            key={b}
                            type="button"
                            role="radio"
                            aria-checked={bicimSecili === b}
                            disabled={kapali}
                            onClick={() => bicimSec(b)}
                            className={`flex flex-col items-center gap-1 rounded-lg px-1 pb-1.5 pt-2 text-[11.5px] font-semibold leading-tight transition-colors disabled:opacity-40 ${
                              b === 'kose' ? 'col-span-2' : ''
                            } ${
                              bicimSecili === b
                                ? 'border-2 border-brand bg-brand/10 text-brand'
                                : 'border border-neutral-300 text-neutral-600 enabled:hover:border-brand enabled:hover:text-brand dark:border-[#39414f] dark:text-neutral-300'
                            }`}
                          >
                            <BicimSimgesi tur={b} />
                            {ad}
                          </button>
                        ))}
                    </div>
                  )}

                  {/*
                    ÇİP SEÇİMİ KALKTI — EKRANLAR HER ZAMAN BİRLEŞİK.
                  
                    Burada "1 · 3×6" gibi çipler vardı ve hangi ekranların
                    birleşeceği oradan seçiliyordu. Seçilmeyen ekran tasarımın
                    yanında ayrı duruyor, kullanıcı da onu bozuk sanıyordu.
                    Bütün ekranlar artık tek birleşim (bkz. "BİRDEN ÇOK EKRAN =
                    TEK BİRLEŞİM"); ayırmak isteyen "Ayır" düğmesini kullanıyor.
                  */}

                  {/*
                    Şekil düğmesi doğrudan işi yapıyor; ayrıca onay istemiyor.
                    Her şeklin kendi en az ekran sayısı var: U üç, küp dört
                    yüzeyden oluşuyor.
                  */}
                  {/*
                    DÖRT DÜĞME, İKİ SATIR.

                    Beş düğme tek sıradaydı ve yazılar 10,5 piksele kadar
                    küçülmüştü. "Açılı" kalktı: o bir şekil değil, grubun iç
                    tipi — ekranlar zaten her zaman açılı kuruluyor (bkz.
                    grupTipi), yani düğme hiçbir şeyi değiştirmiyordu ama
                    sürekli seçili görünen tek düğme oydu.
                  */}
                  {!sekmeli && (
                  <div className="order-1 grid min-w-0 flex-1 grid-cols-2 gap-0.5">
                    {['duz', 'l', 'u', 'kutu'].map((tip) => (
                      <button
                        key={tip}
                        type="button"
                        /*
                          TİPE BASMAK BİRLEŞTİRİYOR.

                          Düğme önce çip seçmeyi bekliyordu: hiçbir çip
                          seçilmemişken tipe basmak hiçbir şey yapmıyor,
                          kullanıcı da düğmenin bozuk olduğunu sanıyordu.
                          Çip seçilmemişse BÜTÜN ekranlar birleşiyor;
                          seçim varsa yalnızca seçilenler.
                        */
                        /*
                          SEÇİLİ EKRAN SAYISI TUTMUYORSA DÜĞME PASİF.

                          L iki, U üç, küp dört ekranla kurulur; düz ve
                          açılı her sayıda. Hiç çip seçilmemişse sayı
                          bütün ekranlardan okunuyor — düğmeye basmak da
                          hepsini birleştiriyor.
                        */
                        /*
                          DÜĞME SAYI TUTMUYOR DİYE KAPANMIYOR.

                          L iki, U üç, küp dört ekranla kurulur; eldeki ekran
                          sayısı bunlardan biri değilse düğme pasif oluyordu.
                          Beş ekranla Açılı dışında hepsi soluktu ve HİÇBİR
                          YERDE sebebi yazmıyordu (ölçüldü). Artık şeklin
                          istediği kadar ekran SIRAYLA alınıyor, kalanlar ayrı
                          duruyor; hangi ekranların gireceğini kullanıcı
                          çiplerden seçebiliyor.
                        */
                        /* Küp dört yüz ister; ötekiler iki ekrandan sonra serbest. */
                        disabled={ekranOzetleri.length < (GRUP_EN_AZ[tip] || 2)}
                        onClick={() => sekilSec(tip)}
                        title={t('yerlesim.' + tip)}
                        className={`rounded-md px-1 py-1 text-[11.5px] font-semibold leading-tight transition-colors disabled:opacity-40 ${
                          grup && (!grup.koseDuvar || (KOSE_DUVAR_VARSAYILAN && (tip === 'l' || tip === 'u'))) && yerlesimSekli(grup, grupTipi) === tip
                            ? 'bg-brand text-white'
                            : 'border border-neutral-300 text-neutral-600 enabled:hover:border-brand enabled:hover:text-brand dark:border-[#39414f] dark:text-neutral-400'
                        }`}
                      >
                        {t('yerlesim.' + tip)}
                      </button>
                    ))}
                    {KOSE_DUVARLAR && (
                      <button
                        type="button"
                        data-kose-duvar-dugme
                        disabled={ekranOzetleri.length < 2 || ekranOzetleri.length > 3}
                        title={t('yerlesim.koseNot')}
                        onClick={() => koseDuvarlariniKur()}
                        className={`col-span-2 rounded-md px-1 py-1 text-[11.5px] font-semibold leading-tight transition-colors disabled:opacity-40 ${
                          grup?.koseDuvar
                            ? 'bg-brand text-white'
                            : 'border border-neutral-300 text-neutral-600 enabled:hover:border-brand enabled:hover:text-brand dark:border-[#39414f] dark:text-neutral-400'
                        }`}
                      >
                        {t('yerlesim.kose')}
                      </button>
                    )}
                  </div>
                  )}
                  {/*
                    KAÇ EKRAN GEREKTİĞİ YAZILMIYOR.

                    Düğmelerin altında kırmızı bir satır duruyordu (örn.
                    "Küp için 4 ekran seçin"). Uymayan düğme zaten soluk ve
                    tıklanamaz; aynı şeyi bir de yazıyla söylemek paneli
                    gereksiz kalabalıklaştırıyordu.
                  */}

                  {/*
                    KÖŞE YÖNÜ — oda köşesi mi kolon köşesi mi.
                    İkisi bambaşka görünür; hangisinin kurulacağını
                    ancak kullanıcı bilir.
                  */}
                  {/*
                    KIRILMANIN YÖNÜ — DÜĞMELER PANELE GERİ GELDİ.

                    Düğmeler yalnızca grubun TİPİ "l" ya da "u" iken
                    çiziliyordu. Şekil düğmeleri artık kısayol (bkz.
                    yerlesimSekli): hangisine basılırsa basılsın tip "acili"
                    kalıyor, dolayısıyla yön düğmeleri hiçbir zaman
                    görünmüyordu. Ölçüt artık ŞEKİL: kırık bir dizilim varsa
                    düğmeler duruyor. Küpte ve dümdüz dizilimde yönün
                    anlamı yok.

                    İçe doğru: kollar kullanıcıya doğru kapanıyor (oda
                    köşesi). Dışa doğru: kollar geriye katlanıyor (kolon
                    köşesi). İkisi bambaşka görünür; hangisinin kurulacağını
                    ancak kullanıcı bilir.
                  */}
                  {grup && !grup.koseDuvar && grupTipi !== 'kutu' && yerlesimSekli(grup, grupTipi) !== 'duz' && (
                    <div className="order-4 flex w-full overflow-hidden rounded-lg border border-neutral-300 dark:border-[#39414f]">
                      {['ice', 'disa'].map((y) => (
                        <button
                          key={y}
                          type="button"
                          onClick={() => {
                            setLYonSecim(y)
                            /*
                             * EKLEM AÇILARI KORUNUYOR.
                             *
                             * Düğme birleşimi baştan kuruyordu: tek bir açıyla
                             * (grupAcisi) kurulduğu için elle yazılmış eklem
                             * açıları siliniyordu. Değişen tek şey kırılmanın
                             * yönü; o da grubun kendi alanında duruyor
                             * (bkz. birlesimGeometrisi → yon).
                             */
                            setGrup((g) => (g ? { ...g, lYon: y } : g))
                          }}
                          className={`flex-1 px-1 py-1 text-[13.5px] ${
                            (grup?.lYon || lYonSecim) === y
                              ? 'bg-brand text-white'
                              : 'text-neutral-600 dark:text-neutral-300'
                          }`}
                        >
                          {t('yerlesim.' + y)}
                        </button>
                      ))}
                    </div>
                  )}

                  {/*
                    BİRLEŞİMLER — her köşenin kendi açısı.

                    Tek bir açı kutusu vardı ve hangi köşeye ait olduğu
                    belli değildi; üç ekranlı bir dizide iki köşeyi farklı
                    açıda kurmak da mümkün değildi.

                    L VE U'DA DA VAR. Oralarda açılar koda gömülüydü;
                    kullanıcı köşeyi yumuşatamıyor, açıyı değiştiremiyordu.
                    Satırlar aynı, yalnızca başlangıç değerleri tipten
                    geliyor (bkz. eklemVarsayilanAcisi).
                  */}
                  {['acili', 'l', 'u'].includes(grupTipi) && grup && !grup.koseDuvar && (!sekmeli || bicimSekli !== 'duz') && Array.isArray(grup.uyeler) && grup.uyeler.length > 1 && (
                    <div className="order-5 w-full">
                      <div className="mb-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
                        {t('eklem.baslik')}
                      </div>
                      {/*
                        İki sütun: dört eklem alt alta dizilince panelin
                        yarısını yiyordu. Satırın kendisi değişmiyor,
                        yalnızca yan yana ikişer diziliyor.
                      */}
                      <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
                        {grup.uyeler.slice(0, -1).map((id, j) => {
                          const solSira = ekranParcalari.find((x) => x.id === id)?.sira ?? j + 1
                          const sagSira =
                            ekranParcalari.find((x) => x.id === grup.uyeler[j + 1])?.sira ?? j + 2
                          /*
                           * ═══════════════════════════════════════════
                           * DIŞA DÖNÜNCE AÇI DA DÖNÜYOR: 90 → 270.
                           *
                           * Saklanan açı her zaman İÇERİDEN ölçülen açı
                           * (10–180); yön ayrı bir alanda (lYon). Kutuda
                           * da hep o sayı yazıyordu: kullanıcı "Dışa
                           * doğru"ya basınca ekranlar dönüyor ama kutuda
                           * yine 90 duruyordu. Oysa aynı köşe dışarıdan
                           * 270 derecedir; sayı yönü söylemiyordu.
                           *
                           * Kutuda artık BAKILAN TARAFTAN ölçülen açı
                           * yazıyor. 180’den büyük bir sayı yazmak da
                           * köşeyi dışa çeviriyor, yani düğmeye basmakla
                           * sayıyı yazmak aynı şey. İkisi toplamda hep
                           * 360 ediyor: içe 135 ↔ dışa 225.
                           * ═══════════════════════════════════════════
                           */
                          const disaDonuk = (grup.lYon || 'ice') === 'disa'
                          const icAci =
                            grup.eklemler?.[j]?.aci ??
                            eklemVarsayilanAcisi(grupTipi, j, grup.uyeler.length)
                          const deger = disaDonuk && icAci !== 180 ? 360 - icAci : icAci
                          const disinda = !(icAci >= 90 && icAci <= 180)
                          return (
                            <div key={id} className="flex min-w-0 flex-col gap-1">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="shrink-0 text-[13.5px] font-medium tabular-nums text-neutral-700 dark:text-neutral-200">
                                  {solSira} – {sagSira}
                                </span>
                                <input
                                  type="number"
                                  min="10"
                                  max="350"
                                  step="1"
                                  value={deger}
                                  onChange={(e) => {
                                    const yazilan = Number(e.target.value)
                                    /* 180’in üstü dışa dönük köşe demek. */
                                    const disa = Number.isFinite(yazilan) && yazilan > 180
                                    const v = disa ? 360 - yazilan : yazilan
                                    setGrup((g) => {
                                      if (!g) return g
                                      const liste = Array.from(
                                        { length: Math.max(0, g.uyeler.length - 1) },
                                        (_, k) => ({
                                          aci:
                                            g.eklemler?.[k]?.aci ??
                                            eklemVarsayilanAcisi(g.tip, k, g.uyeler.length),
                                          kose: g.eklemler?.[k]?.kose || 'yuvarlak',
                                        }),
                                      )
                                      liste[j] = {
                                        aci: Number.isFinite(v)
                                          ? v
                                          : eklemVarsayilanAcisi(g.tip, j, g.uyeler.length),
                                        /* Köşe biçimi açı yazılırken kaybolmuyor. */
                                        kose: g.eklemler?.[j]?.kose || 'yuvarlak',
                                      }
                                      /*
                                       * Yön grubun tamamına ait: bir köşeye 270
                                       * yazmak bütün grubu dışa çeviriyor — "Dışa
                                       * doğru" düğmesine basmakla aynı şey.
                                       */
                                      return { ...g, eklemler: liste, lYon: disa ? 'disa' : 'ice' }
                                    })
                                  }}
                                  className="w-16 shrink-0 rounded-md border border-neutral-300 bg-white px-1.5 py-1 text-[15px] tabular-nums text-neutral-800 outline-none focus:border-brand dark:border-[#39414f] dark:bg-[#232936] dark:text-neutral-200"
                                />
                                <span className="shrink-0 text-[15px] text-neutral-500 dark:text-neutral-400">°</span>
                              </div>
                              {/* Köşe keskin mi bitiyor, yumuşak mı dönüyor: hücrenin alt satırı. */}
                              <div className="flex w-full overflow-hidden rounded-md border border-neutral-300 dark:border-[#39414f]">
                                {['koseli', 'yuvarlak'].map((kb) => (
                                  <button
                                    key={kb}
                                    type="button"
                                    onClick={() =>
                                      setGrup((g) => {
                                        if (!g) return g
                                        const liste = Array.from(
                                          { length: Math.max(0, g.uyeler.length - 1) },
                                          (_, q) => ({
                                            aci:
                                              g.eklemler?.[q]?.aci ??
                                              eklemVarsayilanAcisi(g.tip, q, g.uyeler.length),
                                            kose: g.eklemler?.[q]?.kose || 'yuvarlak',
                                          }),
                                        )
                                        liste[j] = { ...liste[j], kose: kb }
                                        return { ...g, eklemler: liste }
                                      })
                                    }
                                    className={`flex-1 px-1 py-1 text-[12px] ${
                                      (grup.eklemler?.[j]?.kose || 'yuvarlak') === kb
                                        ? 'bg-brand text-white'
                                        : 'text-neutral-600 dark:text-neutral-300'
                                    }`}
                                  >
                                    {t('eklem.' + kb)}
                                  </button>
                                ))}
                              </div>
                              {disinda && (
                                <span className="text-[12.5px] leading-snug text-amber-600 dark:text-amber-400">
                                  {t('eklem.uyari')}
                                </span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/*
                    AYIRMA — HEP GÖRÜNÜYOR.

                    Eskiden yalnızca birleşim kurulduktan sonra beliriyordu;
                    kullanıcı seçeneğin varlığını ancak bir tipe tıklayınca
                    öğreniyordu. Ekran tipi düğmeleri gibi hep duruyor,
                    birleşim yokken sönük ve tıklanamaz.

                    GÖRSEL PAYLAŞIMI ARTIK BURADA DEĞİL. "Tek görsel /
                    Her ekran ayrı" ikilisi bu satırda 11 puntoluk iki
                    düğmeydi; görseli seçen kullanıcı buraya değil İÇERİK
                    bölümüne bakıyor ve ayarın varlığını fark etmiyordu.
                    Aynı ayarı iki yerde tutmamak için oraya taşındı.
                  */}
                  {/* IZGARA: sütun × satır kadar ekran (bkz. izgaraDegis). */}
                  {sekmeli && dizilim === 'izgara' && (
                    <div className="order-5 w-full border-t border-neutral-200 pt-3 dark:border-[#2c333f]">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        <SayiKutusu etiket={t('screen.colsShort')} deger={izgaraSut} onChange={(v) => izgaraDegis('sut', v)} min={1} max={10} />
                        <SayiKutusu etiket={t('screen.rowsShort')} deger={izgaraSat} onChange={(v) => izgaraDegis('sat', v)} min={1} max={10} />
                      </div>
                      <div className="mt-1 text-[12.5px] text-neutral-500 dark:text-neutral-400">
                        {t('panel.izgaraEkran').replace('{0}', String(izgaraSut)).replace('{1}', String(izgaraSat)).replace('{2}', String(izgaraSut * izgaraSat))}
                      </div>
                    </div>
                  )}
                  {/* GÖRSEL — bütün ekranlara ait olduğu için Birleşim sekmesinde. */}
                  {sekmeli && grup && grup.uyeler?.length > 1 && (
                    <div className="order-6 w-full border-t border-neutral-200 pt-3 dark:border-[#2c333f]">
                      <div className="mb-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
                        {t('panel.gorsel')}
                      </div>
                      <Segmented
                        cols={2}
                        value={grup.tekGorsel === false ? 'ayri' : 'tek'}
                        onChange={(v) => setGrup((g) => (g ? { ...g, tekGorsel: v === 'tek' } : g))}
                        options={[
                          { v: 'tek', l: t('panel.tekGorsel') },
                          { v: 'ayri', l: t('panel.ayriGorsel') },
                        ]}
                      />
                      <div className="mt-1 text-[12.5px] leading-snug text-neutral-500 dark:text-neutral-400">
                        {t(grup.tekGorsel === false ? 'icerik.ayriNot' : 'icerik.bolNot')}
                      </div>
                    </div>
                  )}
                  {sekmeli ? (
                    <button
                      type="button"
                      disabled={!grup}
                      onClick={grubuAyir}
                      className="order-7 self-end text-[12.5px] font-semibold text-red-700 underline underline-offset-2 transition-opacity hover:opacity-80 disabled:opacity-40 dark:text-red-400"
                    >
                      {t('panel.birlesimKaldir')}
                    </button>
                  ) : (
                  <button
                    type="button"
                    disabled={!grup}
                    onClick={grubuAyir}
                    className="order-6 shrink-0 rounded-lg border border-neutral-200 px-2 py-0.5 text-[11px] font-medium text-neutral-600 transition-colors enabled:hover:border-brand enabled:hover:text-brand disabled:opacity-40 dark:border-[#2c333f] dark:text-neutral-400"
                  >
                    {t('yerlesim.ayir')}
                  </button>
                  )}
                </div>
              )}
          {/*
            TOPLAM — tasarımın tamamı tek satırda.

            Teknik Özellikler ve PDF ile AYNI kaynaktan (ekranOzetleri)
            okunuyor; iki yerde ayrı formül tutulmuyor.
          */}
          {hasModel && (
            <div className="rounded-lg border border-neutral-200 dark:border-[#2c333f] px-2.5 py-1.5 text-[13.5px] tabular-nums text-neutral-700 dark:text-neutral-200">
              <span className="font-semibold">{t('panel.toplam')}:</span> {ekranOzetleri.length}{' '}
              {t(ekranOzetleri.length === 1 ? 'ekran.tekil' : 'ekran.cogul')} ·{' '}
              {fmt(tasarimToplami.kabin)} {birimSozcugu(selectedModel?.productType, t)} · {fmt(tasarimToplami.resW)} × {fmt(tasarimToplami.resH)} {t('birim.piksel')}
            </div>
          )}
          </Sigdir>
        </aside>


        {/* SAĞ: Panel */}
        <aside
          className={`yatay-panel yatay-panel-ayar w-full min-w-0 lg:w-[340px] shrink-0 order-3 lg:order-3 border-t lg:border-t-0 lg:border-l border-neutral-200 dark:border-[#2c333f] px-4 sm:px-6 lg:px-5 py-5 flex flex-col lg:overflow-hidden${
            yatayPanel === 'sag' ? ' yatay-acik' : ''
          }`}
        >
          <Sigdir className="flex flex-col gap-2">

          {/* ---- ADIM 4: İçerik ---- */}
          {hasModel && (
            <>
              {/*
                "Ekran Ayarları" BAŞLIĞI KALDIRILDI.

                Çözünürlük ve İçerik sol panele taşındıktan sonra bu panelde
                yalnızca Mini PC ve mekân işleri kaldı; başlık altındaki
                içeriği artık anlatmıyordu.
              */}

{/*
                ÇÖZÜNÜRLÜK: seçilebilen bir ayar değil, HESAPLANAN bir sonuç.
                Eskiden burada FHD/UHD düğmeleri vardı; bunlar ekrana gönderilen
                sinyalin standardıydı, ekranın kendi çözünürlüğü değil. Kullanıcı
                "çözünürlük" başlığı altında ekranının kaç piksel olduğunu
                görmeyi bekliyor — o değer de kabin sayısıyla birlikte değişiyor.

                Değer Teknik Özellikler'deki "Optik Parametre → Çözünürlük"
                satırıyla AYNI kaynaktan (computeSpecs) geliyor; iki yerde ayrı
                formül tutulmuyor, ayrı state de yok.
              */}
              


              {/*
                S-KUTU YEDEKLİLİĞİ ALANI KALDIRILDI (ikinci kez — bkz. 7944640).
                Bir dal birleşmesiyle geri gelmişti. sboxRedundancy state'i
                duruyor ('no'): Teknik Özellikler'deki bileşen listesi, donanım
                hesabı ve kayıtlı teklifler hâlâ onu okuyor.
              */}

              {/*
                Mini PC sorusu burada yok: canvas ve modül seçimi LED
                geometrisidir; Mini PC teklif/BOM kararıdır. Soru
                "PDF Raporu Al" penceresindedir.
              */}

              {/*
                MEKÂN — ekranın arkasına çizilen oda.
                İçerik ekranın İÇİNE, mekân ekranın ARKASINA gider; ikisi
                birbirinden bağımsız seçilir, o yüzden ayrı bir başlık altında.
              */}
              <div className="mb-2">
                {/*
                  MEKÂN HER ZAMAN AÇIK.

                  Ölçü akışı sürerken gizleniyordu ("akışın ortasında mekânı
                  değiştirmek yapılan işi çöpe atar" diye). Sonuç tersine
                  çıktı: akış yarıda kalınca ya da bağlantı kopunca mekân
                  düğmeleri hiç geri gelmiyor, kullanıcı fotoğraftan
                  çıkamıyordu. Mekân değiştirmek fotoğraftaki yerleştirmeyi
                  silmiyor (bkz. koseTuval); geri dönülünce yerinde duruyor.
                */}
                <PanelBolum
                  baslik={
                    sagBolum === 'mekan'
                      ? t('scene.heading')
                      : `${t('scene.heading')}: ${mekanAdi}`
                  }
                  acik={sagBolum === 'mekan'}
                  onAc={() => setSagBolum('mekan')}
                >
                  <p className="text-[14px] text-neutral-400 dark:text-neutral-500 m-0 mb-3">{t('scene.hint')}</p>
                  {/*
                    SANAL MEKÂN — HAZIR MEKÂNLARIN ÜSTÜNDE.

                    Aşağıdaki kartlar hazır sahneler: ekranın "bir" mekânda
                    nasıl durduğunu gösteriyorlar. Buradaki düğme ise
                    müşterinin kendi senaryosu için: ölçüsü bizim bildiğimiz
                    sabit bir 3B odada tasarımı yüzeye oturtacak.

                    "Kendi mekânında dene" burada duruyordu; fotoğraftan ölçü
                    çıkarma yolundan vazgeçildiği için kaldırıldı
                    (bkz. featureFlags → MEKAN_DENE_ACIK). Bayrak true
                    yapılınca iki düğme yine yan yana geliyor.
                  */}
                  {!kioskVar && (
                    <div className={`mb-3 grid grid-cols-1 gap-2${MEKAN_DENE_ACIK ? ' sm:grid-cols-2' : ''}`}>
                      {MEKAN_DENE_ACIK && (
                        <button
                          type="button"
                          onClick={() => setMekanDeneAcik(true)}
                          className="rounded-xl border-2 border-brand bg-brand-tint px-3 py-3 text-left transition-colors hover:bg-brand hover:text-white dark:bg-[#15253c] dark:hover:bg-brand"
                        >
                          <span className="block text-[15px] font-semibold leading-tight">{t('mekan.dene')}</span>
                          <span className="mt-0.5 block text-[12px] leading-snug opacity-70">{t('mekan.deneAlt')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSanalMekanAcik(true)}
                        disabled={!hasModel}
                        className="rounded-xl border-2 border-brand bg-brand-tint px-3 py-3 text-left transition-colors hover:bg-brand hover:text-white disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-brand-tint disabled:hover:text-inherit dark:bg-[#15253c] dark:hover:bg-brand"
                      >
                        <span className="block text-[15px] font-semibold leading-tight">{t('mekan.sanal')}</span>
                        <span className="mt-0.5 block text-[12px] leading-snug opacity-70">{t('mekan.sanalAlt')}</span>
                      </button>
                    </div>
                  )}
                  {/*
                    İki mekân: iç mekân (Salon.jsx) ve dış mekân (Cephe.jsx).
                    İkisi de aynı mantıkta çizim — "Duvar" alanları mekânın
                    yüzeyini, "Ekran" alanları ekranı belirler, ikisi de gerçek
                    metre.

                    LİSTEDEN ÇIKARILANLAR (kod duruyor, ileride lazım olabilir):
                    fotoğraflı mekânlar (sahneler.js: cadde panosu, ofis duvarı)
                    ve yol kenarı panosu (Pano.jsx). Hepsinin çizim/ölçek kodu
                    yerinde; geri getirmek için buraya bir satır eklemek yeterli.
                  */}
                  <div className="grid grid-cols-3 gap-2">
                    {[{ id: SALON_ID, ad: 'scene.salon' },
                      { id: CEPHE_ID, ad: 'scene.cephe' },
                      { id: AVM_FOTO_YENI ? 'avm-foto' : 'avm', ad: 'avm.title' },
                      { id: MEYDAN_FOTO ? 'meydan-foto' : 'meydan-gece', ad: 'dis.title' },
                      /* Fotoğraf henüz yokken de listede: seçmek dosya seçiciyi açıyor. */
                      { id: 'ozel', ad: 'scene.custom' },
                      { id: 'none', ad: 'scene.customOff' }]
                      .filter((s) => !kioskVar || KIOSK_MEKANLARI.includes(s.id))
                      .filter((s) => s.id !== 'ozel' || FOTO_YERLESIM_V1)
                      .map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          /*
                           * KÜPTE DUVAR GÖRÜNÜMLE BİRLİKTE DEĞİŞİYOR.
                           *
                           * Mekâna geçerken kullanıcının kendi ölçüsüne
                           * dönüyor (yoksa oda kutunun çevresine büzülüyor),
                           * çizime dönerken yine kutuya oturuyor
                           * (bkz. kupDuvarinaOturt).
                           */
                          if (grup?.tip === 'kutu' && cizimGorunumu(s.id) !== cizimGorunumu(scene)) {
                            if (cizimGorunumu(s.id)) kupDuvarinaOturt(grupSecim)
                            else kupDuvariniGeriAl()
                          }
                          setScene(s.id)
                          /*
                           * ÖLÇÜM BÖLÜMÜ KENDİLİĞİNDEN AÇILIYOR.
                           *
                           * Mekân değişince açılıyordu (bkz. sagBolum etkisi),
                           * ama "Kendi fotoğrafım" zaten seçiliyken ikinci kez
                           * basıldığında mekân DEĞİŞMİYOR: etki işlemiyor ve
                           * panel mekân listesinde kalıyordu. Burada doğrudan
                           * yazılıyor.
                           */
                          if (s.id === 'ozel') setSagBolum('olcum')
                          /*
                           * "Kendi fotoğrafım" seçildi ama ortada fotoğraf yok:
                           * kullanıcıdan ayrıca bir düğme aramasını istemek
                           * yerine dosya seçici doğrudan açılıyor.
                           */
                          if (s.id === 'ozel' && !ozelSahne) ozelDosyaRef.current?.click()
                        }}
                        className={`py-2.5 rounded-lg ${lang === 'tr' ? 'text-[16px]' : 'px-1 text-[14px] leading-tight'} transition-colors hover:border-neutral-300 dark:hover:border-[#39414f] ${
                          scene === s.id
                            ? 'btn-selected border-2'
                            : 'border border-neutral-200 dark:border-[#2c333f] text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {t(s.ad)}
                      </button>
                    ))}
                  </div>

                {/*
                  L KÖŞESİ — MEKÂN SEÇİMİNİN YANINDA.

                  Köşe seçimi bir EKRAN ayarı değil, bir YERLEŞİM kararı:
                  ekran mekânın hangi köşesine kuruluyor. Bu yüzden yeri
                  mekân bölümü. Yalnızca L tipi seçiliyken görünüyor; başka
                  hiçbir ekran türünde panel değişmiyor.
                */}
                {/* Mekân seçilmeden köşe kararı anlamsız: hangi mekânın köşesi? */}
                {PANEL.lKoseTarafi && lTipiAktif && !kioskVar && scene !== 'none' && (
                  <div className="mt-2">
                    <div className="mb-1 text-[15px] font-semibold text-neutral-600 dark:text-neutral-400">
                      {t('screen.lKoseBaslik')}
                    </div>
                    <Segmented
                      cols={3}
                      value={lKose}
                      onChange={setLKoseSecim}
                      options={[
                        { v: 'sol', l: t('screen.lKoseSol') },
                        { v: 'orta', l: t('screen.lKoseOrta') },
                        { v: 'sag', l: t('screen.lKoseSag') },
                      ]}
                    />
                    {/*
                      OTOMATİK SEÇİM GÖRÜNÜR OLUYOR.

                      Seçim kendiliğinden yapıldıysa bunun söylenmesi gerekiyor;
                      yoksa kullanıcı düğmenin neden o tarafta durduğunu bilmiyor.
                      Elle değiştirildiyse geri dönüş yolu duruyor.
                    */}
                    {scene === 'ozel' && ozelSahne && lKoseNokta.length === 2 && (
                      <div className="mt-1 text-[13px] leading-snug text-neutral-500 dark:text-neutral-400">
                        {lKoseSecim == null ? (
                          <span>
                            {t('screen.lKoseOto')}{' '}
                            {lKoseOtomatik === 'sag' ? t('screen.lKoseOtoSag') : t('screen.lKoseOtoSol')}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setLKoseSecim(null)}
                            className="text-brand hover:underline"
                          >
                            {t('screen.lKoseOtoDon')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/*
                  KAMERADA DENE — akışın içinde, mekân seçiminin hemen altında.
                  Yeri burası: "ekran gerçekte nasıl durur" sorusunun ikinci
                  cevabı. Başlık çubuğundaki simge de duruyor.

                  Düğme HER ZAMAN görünür. Önce yalnızca canlı kamera mümkünse
                  gösteriliyordu; yanlıştı — kamera açılamayan cihazda düğme
                  sessizce yok oluyor, kullanıcı özelliğin var olduğunu bile
                  bilmiyordu. Şimdi ekran her hâlükârda açılıyor ve sorun varsa
                  sebebini yazıp fotoğrafla devam etme yolu sunuyor.
                */}
                {/* Kendi fotoğrafı: ekleme, öneri ve ölçek */}
                <input
                  ref={ozelDosyaRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={mekanFotoSecildi}
                  className="hidden"
                />
                {/*
                  Fotoğrafı değiştirmek akışın ortasında yapılacak iş değil;
                  hazır mekânda ya da mekânsız çalışırken ise değiştirilecek
                  bir fotoğraf yok.
                */}
                {/*
                  FOTOĞRAF DÜĞMESİ HİÇ KAYBOLMUYOR.

                  Düğme ölçüm akışı açıkken gizleniyordu; fotoğraf yüklenir
                  yüklenmez akış kendiliğinden açıldığı için düğme de aynı
                  anda yok oluyordu. Yanlış fotoğrafı yükleyen kullanıcının
                  onu değiştirecek yeri kalmıyordu.
                */}
                {scene === 'ozel' && (
                <button
                  type="button"
                  onClick={() => ozelDosyaRef.current?.click()}
                  className="mt-2 w-full py-2.5 rounded-lg text-[16px] font-semibold border border-brand text-brand hover:bg-brand-tint dark:hover:bg-[#1b2436] transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3 16 5-5 4 4 3-3 6 6" />
                  </svg>
                  {ozelSahne ? t('scene.customChange') : t('scene.customAdd')}
                </button>
                )}
                </PanelBolum>

                {/*
                  ÖLÇÜM — yalnızca "Kendi fotoğrafım" seçiliyken.

                  Hazır mekânda ölçülecek bir şey yok: ölçek fotoğrafın
                  kendi kaydından geliyor. Bölümün içeriği ve adımları
                  değişmedi, yalnızca tek bir başlığın altına girdi.
                */}
                <PanelBolum
                  gorunur={scene === 'ozel'}
                  baslik={t('bolum.olcum')}
                  ozet={olcumOzeti}
                  acik={sagBolum === 'olcum'}
                  onAc={() => setSagBolum('olcum')}
                >

                {/* Referans satırı bölümün İLK şeyi: ölçek her şeyin öncülü. */}
                {/*
                  ───────────────────────────────────────────────────────────
                  REFERANS BİTTİ — İKİ ADIMLIK KART TEK SATIRA İNİYOR.

                  Referans bir kez soruluyor, ama sorulduğu kart kapanınca
                  panelde ölçeğin kurulu olduğuna dair hiçbir iz kalmıyordu:
                  kullanıcı "acaba silindi mi, yeniden mi yazsam" diye
                  başa dönüyordu. Tek satır hem ölçeğin durduğunu söylüyor
                  hem de değiştirmenin tek kapısı oluyor — başka hiçbir
                  düğme referansı tekrar sormuyor.
                  ───────────────────────────────────────────────────────────
                */}
                {scene === 'ozel' && ozelSahne && refPxCm && !refKipi && sihirbazAdim !== 1 && sihirbazAdim !== 2 && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-neutral-200 px-3.5 py-2.5 dark:border-[#2c333f]">
                    <span className="flex items-center gap-1.5 text-[13px] text-neutral-600 dark:text-neutral-300">
                      <span aria-hidden="true" className="font-bold text-emerald-700 dark:text-emerald-400">
                        ✓
                      </span>
                      {t('yer.referans')}
                      <span className="font-semibold text-neutral-800 dark:text-neutral-100">
                        {sayiYaz(Number(String(refUzunlukCm).replace(',', '.')), 0)} cm
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={referansiDegistir}
                      className="shrink-0 text-[13px] font-medium text-brand transition-opacity hover:opacity-80"
                    >
                      {t('yer.degistir')}
                    </button>
                  </div>
                )}


                {/*
                  TASARIMI ALANA SIĞDIR — bir adımın içinde saklı değil.
                  Fotoğrafta alan işaretlendiği anda yapılacak ilk iş bu;
                  menü arkasında durunca kimse bulamıyordu.
                */}
                {/*
                  YERLEŞİMİ DÜZENLE — bitirdikten sonra geri dönüş.

                  "Yerleşimi bitir" dendiğinde ölçüm katmanları kapanıyor;
                  kullanıcı bir köşeyi düzeltmek isterse buradan geri
                  açıyor (bkz. yerlesimBitti).
                */}
                {/*
                  Ölçü akışı AÇIKKEN yazılmıyor: akış sürerken "Yerleşimi
                  düzenle" ile referans kartı yan yana çıkıyor, panel iki
                  adımı birden gösteriyordu.
                */}
                {/*
                  TASARIMI EKRANA GETİR.

                  Dört köşe işaretleme tek ekranı tek düzleme oturtuyor;
                  birleşik bir tasarımın açıları orada anlatılamıyordu.
                  Bu düğme grubun TAMAMINI fotoğrafın üstüne koyuyor.
                  Referans yoksa ölçek de yok: düğme pasif ve altında
                  önce ne yapılacağı yazıyor.
                */}
                {/*
                  Alan işaretlenirken yazılmıyor (tıklamalar oraya gidiyor);
                  referans adımlarında duruyor ama PASİF: kullanıcı özelliğin
                  var olduğunu ve önce neyi yapması gerektiğini orada görüyor.
                */}
                {/*
                  ───────────────────────────────────────────────────────────
                  EKRANLAR VE "DÜZENLE" — PANELİN ASIL İÇERİĞİ.

                  Yerleştirme bittiğinde panelde ekranlardan hiç iz
                  kalmıyordu: hangi ekranın nerede durduğunu, kaç metre
                  olduğunu görmenin ve birine dönmenin yolu tek bir
                  "Yerleşimi düzenle" düğmesiydi — hangi ekrana gideceğini
                  söylemeyen bir düğme. Oysa paneldeki bilgi bu: ekranlar ve
                  her birinin yanında kendi "Düzenle"si.

                  Sıra akışı sürerken yazılmıyor: o sırada aynı liste
                  sihirbaz kartının içinde zaten duruyor (bkz. OlcuSihirbazi
                  3. adım) ve ikisi üst üste binerdi.
                  ───────────────────────────────────────────────────────────
                */}
                {scene === 'ozel' &&
                  ozelSahne &&
                  sihirbazAdim !== 3 &&
                  !alanKipi &&
                  !refKipi &&
                  yerlesmisIdler.length > 0 && (
                    <div className="mt-2 flex flex-col gap-1.5">
                      {ekranOzetleri
                        .filter((x) => yerlesmisIdler.includes(x.id))
                        .map((x) => (
                          <div
                            key={x.id}
                            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 dark:border-[#24402f] dark:bg-[#15241c]"
                          >
                            <span
                              aria-hidden="true"
                              className="text-[13px] font-bold text-emerald-700 dark:text-emerald-400"
                            >
                              ✓
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[14px] font-medium text-neutral-700 dark:text-neutral-200">
                                {t('yer.ekranN').replace('{0}', String(x.sira))}
                              </span>
                              <span className="block text-[11.5px] tabular-nums text-neutral-500 dark:text-neutral-400">
                                {(x.ayar?.cols || 1) + ' × ' + (x.ayar?.rows || 1)} ·{' '}
                                {mYazi(x.enM)} × {mYazi(x.boyM)} cm
                                {yerSigdirilanIdler.includes(x.id)
                                  ? ' · ' + t('yer.sigdirildi')
                                  : ''}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                /* Bitmiş yerleşimi yeniden açıp o ekrana gidiyor. */
                                setYerlesimBitti(false)
                                yerEkraniSec(x.sira)
                              }}
                              className="shrink-0 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-[12px] font-semibold text-brand transition-colors hover:border-brand dark:border-[#2c333f] dark:bg-[#1b2029]"
                            >
                              {t('yer.duzenleKisa')}
                            </button>
                          </div>
                        ))}
                    </div>
                  )}

                {PDF_IKI_GORUNUM && !FOTO_HIZLI_YERLESIM && scene === 'ozel' && ozelSahne && (
                  <button
                    type="button"
                    onClick={fotoyuPdfeKaydet}
                    disabled={fotoPdfDurum === 'bekle'}
                    title={t('pdf.fotoKaydetIpucu')}
                    className="mt-2 w-full rounded-md border border-neutral-300 px-2 py-1 text-[12px] font-medium text-neutral-600 transition-colors hover:border-brand hover:text-brand disabled:opacity-50 dark:border-[#39414f] dark:text-neutral-300"
                  >
                    {fotoPdfDurum === 'tamam' ? '✓ ' + t('pdf.fotoKaydedildi') : t('pdf.fotoKaydet')}
                  </button>
                )}
                {scene === 'ozel' && ozelSahne && hizliKip && (
                  <div className="mt-2">
                    {!yer3d ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSihirbazAdim(0)
                          setRefKipi(false)
                          setYerSira(null)
                          setYerNokta([])
                          setTasarimAcik(true)
                          setYerlesimBitti(false)
                          const th = tuvalBoyut.h
                          const hPx = tasarimHm * yer3dOlcek
                          const fh = yer3dFoto.h || th
                          const orta = yer3dFoto.ust + fh / 2
                          const sinir = yer3dFoto.ust + fh * 0.65 - hPx / 2
                          const y = Math.max(yer3dFoto.ust + hPx / 2, Math.min(orta, sinir))
                          setYer3d({
                            ux: 0.5,
                            uy: th > 0 && yer3dOlcek > 0 ? Math.max(0.05, Math.min(0.95, y / th)) : 0.5,
                            olcek: 1,
                            yaw: 0,
                            egim: 0,
                            donme: refEgimDerece,
                            kilit: false,
                          })
                        }}
                        className="w-full rounded-lg bg-brand px-4 py-2.5 text-[16px] font-semibold text-white transition-opacity hover:opacity-90"
                      >
                        {t('hizli.getir')}
                      </button>
                    ) : !yer3d.kilit ? (
                      <>
                        <div data-perspektif className="rounded-lg border border-neutral-200 p-2.5 dark:border-[#2c333f]">
                          <PerspAyarlari
                            t={t}
                            yer3d={yer3d}
                            setYer3d={setYer3d}
                            refEgimDerece={refEgimDerece}
                            tasarimWm={tasarimWm}
                            tasarimHm={tasarimHm}
                          />
                        </div>
                        <p className="m-0 mt-1 text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">
                          {t('yer3d.ipucu')}
                        </p>
                        <button
                          type="button"
                          disabled={fotoPdfDurum === 'bekle'}
                          onClick={() => {
                            setYer3d((y) => ({ ...y, kilit: true }))
                            setYerlesimBitti(true)
                            /* Kilitli hâl çizilsin, sonra kare PDF'e kaydedilsin. */
                            setTimeout(() => fotoyuPdfeKaydet(), 400)
                          }}
                          className="mt-2 w-full rounded-lg bg-brand px-4 py-2.5 text-[16px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                        >
                          {t('hizli.bitir')}
                        </button>
                      </>
                    ) : (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 px-3.5 py-2.5 dark:border-[#2c333f]">
                        <span className="text-[13px] text-neutral-600 dark:text-neutral-300">
                          <span aria-hidden="true" className="font-bold text-emerald-700 dark:text-emerald-400">✓ </span>
                          {t('hizli.kaydedildi')}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setYer3d((y) => ({ ...y, kilit: false }))
                            setYerlesimBitti(false)
                          }}
                          className="shrink-0 text-[13px] font-medium text-brand transition-opacity hover:opacity-80"
                        >
                          {t('hizli.duzenle')}
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setGercekOlcuKipi(true)
                        setYer3d(null)
                        setYerlesimBitti(false)
                        setRefNokta([])
                        setRefKipi(REFERANS_ADIMI)
                        setSihirbazAdim(REFERANS_ADIMI ? 1 : 0)
                      }}
                      className="mt-3 w-full text-center text-[12px] font-medium text-neutral-500 underline underline-offset-2 hover:text-brand dark:text-neutral-400"
                    >
                      {t('hizli.gercekOlcu')}
                    </button>
                  </div>
                )}
                {scene === 'ozel' && ozelSahne && !alanKipi && !hizliKip && (
                  <div className="mt-2">
                    {/*
                      "TASARIMI EKRANA GETİR" AÇILI GRUBUN YÖNTEMİ.

                      Bir yerleşim tipi seçiliyse (L, U, küp, açılı) tasarım
                      zaten bütün hâlinde geliyor, bu düğmeye gerek kalmıyor.
                      Tip seçili değilken ekranlar tek tek yerleşiyor ve bütün
                      hâlinde getirmek bir seçenek olarak duruyor. Bir kez
                      başlatılmışsa düğme her durumda görünüyor: bitir ve
                      düzenle oradan yapılıyor.
                    */}
                    {!yer3d ? (
                      <>
                        <button
                          type="button"
                          disabled={GETIR_PERSPEKTIF ? duvarOlcuKipi : !yer3dHazir}
                          onClick={() => {
                            /*
                             * PERSPEKTİFLİ GETİRME: ölçülmüş duvar varsa tasarım
                             * hemen ona oturuyor (son ölçülen); yoksa önce o
                             * duvarın dört köşesi ve ölçüsü isteniyor.
                             */
                            if (GETIR_PERSPEKTIF) {
                              const son = duvarlar[duvarlar.length - 1]
                              if (son && tasarimiDuvaraGetir(son)) return
                              setSihirbazAdim(0)
                              setYerSira(null)
                              setYerNokta([])
                              setGetirBekliyor(true)
                              duvarOlcusuneBasla()
                              return
                            }
                            /* Dört köşe akışı kapanıyor: iki katman aynı tıklamayı beklemesin. */
                            setSihirbazAdim(0)
                            setYerSira(null)
                            setYerNokta([])
                            /* Tasarım görünür olsun: akış sırasında gizleniyordu. */
                            setTasarimAcik(true)
                            /*
                             * TASARIM EKRANDAKİ HÂLİYLE GELİYOR.
                             *
                             * Çevirme ve yatırma sıfır: fotoğrafta tasarım
                             * ekranındaki duruşunun aynısı duruyor. Tek
                             * eğim REFERANSTAN geliyor (bkz. refEgimDerece)
                             * — çizgi fotoğrafta ne kadar eğikse tasarım da
                             * o kadar eğik, kullanıcı elle çevirmesin.
                             */
                            setYer3d({
                              ux: 0.5,
                              /* Alt kenar zemin payının üstünde (fotoğrafın %82si): zeminin altına inmiyor. */
                              /*
                               * Fotoğrafın ortasında; alt kenar fotoğrafın en alt
                               * %20'sine inmiyor (gerekirse yukarı alınıyor).
                               */
                              uy: (() => {
                                const th = tuvalBoyut.h
                                const carpan = Number(yer3d?.olcek) > 0 ? Number(yer3d.olcek) : 1
                                if (!(th > 0) || !(yer3dOlcek > 0)) return 0.5
                                const hPx = (tasarimHm * yer3dOlcek) / carpan
                                const fh = yer3dFoto.h || th
                                const orta = yer3dFoto.ust + fh / 2
                                /* Alt kenar fotoğraf yüksekliğinin %65'inden aşağı inmiyor (zemine taşmıyor). */
                                const sinir = yer3dFoto.ust + fh * 0.65 - hPx / 2
                                const y = Math.max(yer3dFoto.ust + hPx / 2, Math.min(orta, sinir))
                                return Math.max(0.05, Math.min(0.95, y / th))
                              })(),
                              olcek: 1,
                              yaw: 0,
                              egim: 0,
                              donme: refEgimDerece,
                              kilit: false,
                            })
                          }}
                          /*
                            ANA DÜĞME ARTIK "ALANA SIĞDIR".

                            Panelde iki dolu mavi düğme vardı ve ikisi ayrı
                            şey yapıyordu: biri tasarımı bütün hâlinde
                            fotoğrafa koyuyor, öteki işaretlenen alana
                            sığdırıyor. Asıl iş sığdırmak; bu ise yanındaki
                            seçenek, o yüzden çerçeveli.
                          */
                          className="w-full rounded-lg border border-brand px-4 py-2.5 text-[16px] font-semibold text-brand transition-colors hover:bg-brand-tint disabled:cursor-not-allowed disabled:border-neutral-300 disabled:text-neutral-400 dark:hover:bg-[#1b2436] dark:disabled:border-[#2c333f]"
                        >
                          {t('yer3d.getir')}
                        </button>
                        {!GETIR_PERSPEKTIF && !yer3dHazir && (
                          <p className="m-0 mt-1 text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">
                            {t('yer3d.refYok')}
                          </p>
                        )}
                        {/*
                          DUVAR ÖLÇÜSÜ — GETİRMEDEN ÖNCE.
                          Kullanıcı duvarın dört köşesine fotoğrafta tıklıyor
                          (katman: duvarOlcuKipi), sonra en ve boyu yazıyor.
                          Kaydedince tasarım o duvara perspektifli geliyor.
                        */}
                        {GETIR_PERSPEKTIF && duvarOlcuKipi && getirBekliyor && (
                          <div className="mt-2 rounded-lg border border-brand bg-brand-tint p-2.5 dark:bg-[#1b2436]">
                            <p className="m-0 text-[12.5px] leading-snug text-neutral-700 dark:text-neutral-200">
                              {t('getir.duvarIste')}
                            </p>
                            <p className="m-0 mt-1 text-[12px] font-semibold tabular-nums text-brand">
                              {t('dolcu.kose').replace('{0}', String(duvarOlcuNokta.length))}
                            </p>
                            {duvarOlcuNokta.length === 4 && (
                              <div className="mt-2 flex items-center gap-2">
                                {[
                                  { e: t('dolcu.en'), v: duvarEnGiris, ata: setDuvarEnGiris },
                                  { e: t('dolcu.boy'), v: duvarBoyGiris, ata: setDuvarBoyGiris },
                                ].map((k) => (
                                  <label key={k.e} className="flex min-w-0 flex-1 flex-col gap-0.5 text-[12px] text-neutral-600 dark:text-neutral-300">
                                    {k.e}
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.1"
                                      inputMode="decimal"
                                      value={k.v}
                                      onChange={(e) => k.ata(e.target.value)}
                                      className="w-full min-w-0 rounded border border-neutral-300 bg-white px-1.5 py-1 text-[13px] tabular-nums dark:border-[#39414f] dark:bg-[#141922]"
                                    />
                                  </label>
                                ))}
                              </div>
                            )}
                            <div className="mt-2 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => { setGetirBekliyor(false); duvarOlcusunuBirak() }}
                                className="flex-1 rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-[12.5px] font-semibold text-neutral-600 dark:border-[#39414f] dark:bg-[#141922] dark:text-neutral-300"
                              >
                                {t('sih.vazgec')}
                              </button>
                              <button
                                type="button"
                                onClick={duvarOlcusunuKaydet}
                                disabled={!duvarOlcusuHazir}
                                className="flex-1 rounded-md bg-brand px-2 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-40"
                              >
                                {t('yer3d.getir')}
                              </button>
                            </div>
                          </div>
                        )}
                        {GETIR_PERSPEKTIF && !duvarOlcuKipi && duvarlar.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSihirbazAdim(0)
                              setYerSira(null)
                              setYerNokta([])
                              setGetirBekliyor(true)
                              duvarOlcusuneBasla()
                            }}
                            className="mt-1 w-full text-center text-[12px] font-medium text-neutral-500 underline underline-offset-2 hover:text-brand dark:text-neutral-400"
                          >
                            {t('getir.baskaDuvar')}
                          </button>
                        )}
                      </>
                    ) : (
                      /*
                       * "YERLEŞİMİ BİTİR" KALDIRILDI.
                       *
                       * Düğme tasarımı kilitliyordu. Bitirilecek bir adım yok:
                       * tasarım fotoğrafın üstünde duruyor ve istendiği an
                       * yeri değiştirilebiliyor. Kilit yalnızca kullanıcının
                       * sürüklemesini sessizce etkisiz kılıyor, sonra da
                       * "neden taşıyamıyorum" sorusunu doğuruyordu. Geriye
                       * ne yapılacağını söyleyen tek satır kalıyor.
                       */
                      <>
                        {/*
                          PERSPEKTİF — kaba ayar kaydırıcıyla, ince ayar köşelerden.
                          Tasarım bütün hâlinde (L açıları dahil) geliyor; burada
                          bakış açısı ayarlanıyor. Köşe tutamakları fotoğrafta,
                          tasarımın çevresinde (bkz. FotoYerlesim3D).
                        */}
                        <div data-perspektif className="mt-1 hidden rounded-lg border border-neutral-200 p-2.5 lg:block dark:border-[#2c333f]">
                          <div className="mb-1.5 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
                            {t('persp.baslik')}
                          </div>
                          <PerspAyarlari
                            t={t}
                            yer3d={yer3d}
                            setYer3d={setYer3d}
                            refEgimDerece={refEgimDerece}
                            tasarimWm={tasarimWm}
                            tasarimHm={tasarimHm}
                          />
                          <div className="mt-1.5 flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setYer3d((y) => ({ ...y, yaw: 0, egim: 0, donme: refEgimDerece, olcek: 1, kose: null }))}
                              className="flex-1 rounded-md border border-neutral-300 px-2 py-1 text-[12px] font-medium text-neutral-700 hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
                            >
                              {t('persp.sifirla')}
                            </button>
                          </div>
                        </div>
                        <p className="m-0 mt-1 hidden text-[12px] leading-snug text-neutral-500 lg:block dark:text-neutral-400">
                          {t('yer3d.ipucu')}
                        </p>
                        {/*
                          TEK TEK YERLEŞTİRMEYE DÖNÜŞ.

                          Varsayılan yol ekranları sırayla yerleştirmek;
                          "Tasarımı ekrana getir" ondan çıkıyor. Geri dönecek
                          bir kapı yoksa kullanıcının elinde yalnızca fotoğrafı
                          silen "Baştan başla" kalıyordu.

                          Küpte gizli: kutunun arka yüzleri ve kapağı
                          fotoğrafta işaretlenemiyor.
                        */}
                        {/*
                          "4 KÖŞE İLE YERLEŞTİR" KALDIRILDI — GEREKSİZ.

                          Dört köşe akışı zaten varsayılan: referans bitince
                          kendiliğinden başlıyor ve her ekranın sırası
                          panelde açık duruyor. Buradaki düğme çalışan
                          yöntemi yeniden başlatmaktan başka bir şey
                          yapmıyor, üstelik iki ayrı yöntem varmış gibi
                          gösteriyordu. Geri dönüş yolu "Yerleşimi düzenle".
                        */}
                      </>
                    )}
                    {/*
                      DÖRT KÖŞE SEÇENEĞİ PANELDEN KALKMIYOR.

                      İki yerleştirme yolu var ve ikisi de her zaman
                      seçilebilir olmalı: tasarımı bütün hâlinde fotoğrafa
                      koymak, ya da ekranları tek tek dört köşesinden
                      yerleştirmek. Önceden 3B yerleşime geçildiğinde
                      ikincisi panelden tamamen kayboluyordu.
                    */}
                    {/*
                      "4 KÖŞE İLE YERLEŞTİR" YALNIZCA GERİ DÖNÜŞ OLARAK.

                      Düğme her zaman duruyordu; oysa dört köşe akışı ZATEN
                      varsayılan: referans bitince kendiliğinden başlıyor ve
                      panelde "1. ekranı yerleştirin" adımı açık duruyor.
                      O sırada düğme çalışan yöntemi yeniden başlatmaktan
                      başka bir şey yapmıyor, üstelik kullanıcıya iki ayrı
                      yöntem varmış gibi görünüyordu. Artık yalnızca BAŞKA
                      bir yöntem açıkken (tasarım bütün hâlinde fotoğrafta,
                      yani yer3d) görünüyor: oradan dört köşeye dönüş yolu.

                      KÜPTE TEK TEK YERLEŞTİRME YOK.

                      Kutunun arka yüzleri ve üst kapağı fotoğrafta hiç
                      görünmüyor; dört köşesini işaretlemek için bakılacak
                      bir yüzey de yok. Küp bütün hâlinde geliyor, seçenek
                      de karıştırmasın diye gizleniyor.
                    */}
                    {/*
                      "4 KÖŞE İLE YERLEŞTİR" KALDIRILDI — TEK YÖNTEM VAR.

                      İki yerleştirme yolu sunmak, kullanıcıya bizim
                      çözemediğimiz bir kararı devretmekti. Ölçü referanstan
                      zaten biliniyor; dört köşe işaretlemek aynı bilgiyi
                      elle, daha zahmetli ve daha hatalı biçimde yeniden
                      üretiyordu (bkz. yukarıdaki yerleşim etkisi).
                    */}
                  </div>
                )}

                {/*
                  "YERLEŞİMİ DÜZENLE" KALDIRILDI.

                  Hangi ekrana gideceğini söylemeyen bir düğmeydi: basınca
                  akış açılıyor ama kullanıcı aradığı ekranı yine listeden
                  seçiyordu. Artık her ekranın kendi satırında kendi
                  "Düzenle"si var (yukarıda) — aynı yere bir adım eksikle
                  gidiyor.
                */}

                {/*
                  "ALANA SIĞDIR" HİÇ KAYBOLMUYOR.

                  Düğme yalnızca işaretli bir alan varken çiziliyordu: alan
                  henüz yokken panelde hiç görünmüyor, kullanıcı böyle bir
                  şeyin var olduğunu bilmiyordu. Artık her zaman duruyor;
                  sığdırılacak alan yokken PASİF ve altında ne yapılması
                  gerektiği yazıyor. Kaybolan düğme, pasif düğmeden kötü.
                */}
                {/*
                  YAPILACAK ADIM PASİF DEĞİL, ÇALIŞIR.

                  Düğme alan işaretlenmemişken pasifti ve altında "önce
                  fotoğrafta alanı işaretleyin" yazıyordu — ama işaretlemeyi
                  BAŞLATAN bir yer yoktu: o düğme ölçü sihirbazının içinde
                  duruyor ve sihirbaz referans bitince kapanıyor. Yani
                  kullanıcıya yapması gereken şey söyleniyor, yapabileceği
                  yer verilmiyordu. Aynı düğme artık sıradaki adımı yapıyor:
                  alan yoksa işaretlemeyi başlatıyor, alan varsa sığdırıyor.
                */}
                {/*
                  ÖNCE REFERANS, SONRA ALAN.

                  Düğme fotoğraf yüklenir yüklenmez çıkıyordu; oysa ölçek
                  henüz yok, işaretlenen alanın kaç metre olduğu da
                  bilinemiyor. Sırayı bozan bir seçenek, yapılamayacak bir
                  işi öneriyordu. Referans alınınca görünüyor.
                */}
                {/*
                  SIRALI YERLEŞTİRME SÜRERKEN BU DÜĞME GİZLİ.

                  Sıra kartının içinde o ekrana ait bir "Alana sığdır"
                  duruyor (bkz. OlcuSihirbazi, 3. adım). Panelde ikinci bir
                  tane daha olması aynı adı taşıyan ama BAŞKA iş yapan iki
                  düğme demekti: karttaki yalnızca sırası gelen ekranı,
                  buradaki tasarımın tamamını büyütüyor. Yerleştirme bitince
                  bu yine görünüyor.
                */}
                {scene === 'ozel' && ozelSahne && !hizliKip && sihirbazAdim !== 3 && (refPxCm || alanIsaretli) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        /* Geri al için basmadan önceki hâl saklanıyor. */
                        if (yerlesmisIdler.length > 0 || alanIsaretli) sigdirOncesiniSakla()
                        /* Yerleşmiş ekran varsa her biri kendi alanına sığıyor. */
                        if (tumEkranlariAlanlarinaSigdir()) return
                        if (alanIsaretli) {
                          tasarimiAlanaSigdir()
                          return
                        }
                        setSigdirOncesi(null)
                        setAlanNokta([])
                        setRefKipi(false)
                        setAlanKipi(true)
                      }}
                      /*
                        DOLU MAVİ YALNIZCA YAPILACAK ADIMDA.

                        Düğme iki iş yapıyor: alan yoksa işaretlemeyi
                        BAŞLATIYOR (sıradaki adım, dolayısıyla vurgulu),
                        alan varsa sığdırıyor (isteğe bağlı bir ayar).
                        İkisi de dolu maviyken panelde üst üste iki ana
                        düğme duruyordu — "Tasarımı ekrana getir" ile
                        yan yana hangisinin asıl iş olduğu belirsizdi.
                      */
                      className="mt-2 w-full rounded-lg bg-brand px-4 py-2.5 text-[16px] font-semibold text-white transition-opacity hover:opacity-90"
                    >
                      {alanIsaretli || yerlesmisIdler.length > 0
                        ? t('ekran.alanaSigdir')
                        : t('sih.sec.alan')}
                    </button>
                    {sigdirOncesi && (
                      <button
                        type="button"
                        onClick={sigdirmayiGeriAl}
                        className="mt-1.5 w-full rounded-lg border border-neutral-300 px-4 py-1.5 text-[13.5px] font-medium text-neutral-700 transition-colors hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
                      >
                        ↶ {t('ekran.sigdirGeriAl')}
                      </button>
                    )}
                    {!alanIsaretli && (
                      <p className="m-0 mt-1 text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">
                        {t('ekran.alanaSigdirNot')}
                      </p>
                    )}
                  </>
                )}

                {/*
                  ÇEKİM MESAFESİ ARTIK AYRI BİR ALAN DEĞİL.

                  Kendi fotoğrafında ölçeği belirleyen tek sayı vardı ama iki
                  yerde soruluyordu: burada "fotoğraf kaç metreden çekildi",
                  aşağıda da "izleme mesafesi". İkisi de aynı şeyi anlatıyor —
                  kamera ile ekran arasındaki uzaklık. Bu alan kaldırıldı,
                  değer aşağıdaki MESAFE alanından alınıyor.
                */}
                {scene === 'ozel' && ozelSahne && !hizliKip && (
                  <div className="mt-2 border border-neutral-200 dark:border-[#2c333f] rounded-lg p-2.5 empty:hidden">
                    {/*
                      YERLEŞİM DENETİMLERİ — iş sırasına göre.

                      Önce tek tuşla en iyi yer (birincil, dolu buton),
                      altında iki yardımcı yan yana: başka yerleri görmek
                      ve köşelerden elle ayarlamak. Sıfırlama en altta ve
                      yalnızca gerçekten bir düzenleme varken görünüyor.
                      Önceden dördü de aynı görünümde alt alta duruyordu;
                      hangisinin ana iş olduğu belli olmuyordu.
                    */}
                    {/*
                      DUVAR ÖLÇÜSÜ ÖNCE SORULUYOR.

                      Öneri üretimi kalktı: ölçeği tahmin etmek yerine
                      kullanıcıya soruyoruz. Duvarın gerçek eni ve boyu
                      girilince fotoğrafın ortasına o oranda bir taslak kutu
                      konuyor ve sahnenin ölçeği o andan itibaren biliniyor.
                      Kullanıcı kutuyu köşelerinden gerçek duvara oturtuyor.
                    */}
                    {/*
                      ÖLÇÜ KUTUSU — fotoğraftaki yerleşim alanı.
                    
                      Bir ara bu bölüm fotoğraftan gerçek santimetre çıkarmaya çalışıyordu
                      (referans nesne + homografi kalibrasyonu). O yol kaldırıldı: tek bir
                      fotoğraftan gerçek ölçü çıkarmak matematiksel olarak mümkün değil ve
                      kullanıcıya her seferinde fazladan bir iş yüklüyordu.
                    
                      Yeni kural basit: alanın gerçek ölçüsünü KULLANICI yazar. Fotoğraftaki
                      kutu yalnızca görsel yerleşim ve perspektif alanıdır; köşelerinden
                      serbestçe ayarlanır ve bu ayar fiziksel ölçüyü DEĞİŞTİRMEZ.
                    */}
                    {TASLAK_KIPI && (
                      <>
                        {kutuMesaj && (
                          <p className="mb-1 mt-0 text-[13px] leading-snug text-amber-600 dark:text-amber-400">
                            {kutuMesaj}
                          </p>
                        )}
                        {/*
                          SAĞ PANEL: SİHİRBAZ ya da ÖZET.
                        
                          Akış sürerken adım kartı burada duruyor; bitince yerini o anki durumun
                          özetine ve üç eyleme bırakıyor. Ayarların ikinci bir kopyası yok —
                          bir ara hem panelde hem kartta aynı alanlar vardı ve hangisinin
                          geçerli olduğu belirsizdi.
                        */}
                        {sihirbazAdim > 0 || alanKipi ? (
                          <div className={olcuPencereSinifi}>
                          <OlcuSihirbazi
                            adim={sihirbazAdim}
                            t={t}
                            refNoktaSayisi={refNokta.length}
                            /* Yerleştir adımının ana düğmesi. */
                            onYerOnayla={yerAktif ? yerEkraniOnayla : null}
                            yerOnayHazir={yerNokta.length === 4}
                            onYerBitir={() => {
                              /* Ölçüm katmanları kapanıyor; tasarım ve fotoğraf kalıyor. */
                              if (yerSira != null && yerNokta.length === 4 && yerEkran) {
                                yerKaydet(yerEkran, yerNokta)
                              }
                              setYerNokta([])
                              setYerKilit(0)
                              setYerSira(null)
                              setSihirbazAdim(0)
                              setYerlesimBitti(true)
                            }}
                            /*
                              SIRA KARTININ BÜTÜN YAZILARI BURADA HAZIRLANIYOR.
                              Sihirbaz ölçü ya da kabin hesabı yapmıyor; aynı
                              sayıyı iki yerde hesaplamak ikisinin ayrışması
                              demek olurdu (bkz. alanaSigdirmaHesabi).
                            */
                            /*
                              SAYAÇ TOPLAMI AŞMIYOR.

                              "Yerleşen + 1" yazıyordu; doğru okunuşu
                              "şu an kaçıncı ekrandasın". Üç ekran da
                              yerleştikten sonra birini DÜZENLE ile geri
                              açınca yerleşen 3 kalıyor ve sayaç "4 / 3"
                              oluyordu — olmayan bir dördüncü ekran.

                              Düzenlenen ekran zaten yerleşmişse kendi
                              sırası yazılıyor; yeni bir ekran
                              yerleştiriliyorsa yerleşen + 1, toplamla
                              sınırlı.
                            */
                            yerSayi={(() => {
                              if (!yerAktif) return 0
                              const sira = yerlesecekIdler.indexOf(yerEkran?.id)
                              if (yerEkran?.id && yerlesmisIdler.includes(yerEkran.id)) {
                                return sira >= 0 ? sira + 1 : 1
                              }
                              const yerlesen = yerlesmisIdler.filter((id) => yerlesecekIdler.includes(id)).length
                              return Math.min(yerlesen + 1, yerlesecekIdler.length)
                            })()}
                            yerToplam={yerlesecekIdler.length}
                            yerKoseSayisi={yerNokta.length}
                            yerAktifKabin={yerAktifOzet ? (yerAktifOzet.ayar?.cols || 1) + ' × ' + (yerAktifOzet.ayar?.rows || 1) : ''}
                            yerAktifOlcu={yerAktifOzet ? mYazi(yerAktifOzet.enM) + ' × ' + mYazi(yerAktifOzet.boyM) + ' cm' : ''}
                            yerAlanYazi={
                              yerSigdirma
                                ? t('yer.alanOlcusu')
                                    .replace('{0}', mYazi(yerSigdirma.alanEnM))
                                    .replace('{1}', mYazi(yerSigdirma.alanBoyM))
                                : ''
                            }
                            yerYerlestirNot={
                              yerAktifOzet && yerNokta.length === 4
                                ? t('yer.yerlestirNot')
                                    .replace('{0}', mYazi(yerAktifOzet.enM))
                                    .replace('{1}', mYazi(yerAktifOzet.boyM))
                                : ''
                            }
                            /*
                              ÖLÇÜ YAKLAŞIKSA ÖNCE O SÖYLENİYOR.
                              Kullanıcı "Alana sığdır" sonucuna bakıp karar
                              veriyor; sayının nereden geldiğini bilmeden
                              verdiği karar kendi kararı değil.
                            */
                            yerOlcuUyarisi={yerNokta.length === 4 && yerSigdirma?.yaklasik ? t('yer.yaklasikOlcu') : ''}
                            /* Duvar ölçüsü girme — yerleştirmenin yan kapısı. */
                            duvarKipi={duvarOlcuKipi}
                            duvarKoseSayisi={duvarOlcuNokta.length}
                            duvarEn={duvarEnGiris}
                            duvarBoy={duvarBoyGiris}
                            duvarSayisi={duvarlar.length}
                            onDuvarEn={setDuvarEnGiris}
                            onDuvarBoy={setDuvarBoyGiris}
                            onDuvarBasla={yerAktif && !yerKenarKipi ? duvarOlcusuneBasla : null}
                            onDuvarVazgec={duvarOlcusunuBirak}
                            onDuvarKaydet={duvarOlcusuHazir ? duvarOlcusunuKaydet : null}
                            yerSigdirNot={
                              yerNokta.length !== 4
                                ? ''
                                : yerSigdirma?.degisti
                                  ? t('yer.sigdirNot')
                                      .replace('{0}', String(yerSigdirma.c))
                                      .replace('{1}', String(yerSigdirma.r))
                                      .replace('{2}', mYazi(yerSigdirma.enM))
                                      .replace('{3}', mYazi(yerSigdirma.boyM))
                                      .replace('{4}', mYazi(yerSigdirma.alanEnM))
                                      .replace('{5}', mYazi(yerSigdirma.alanBoyM))
                                  : t('yer.sigdirYok')
                            }
                            yerSigdirHazir={yerNokta.length === 4 && !!yerSigdirma?.degisti}
                            /* Kenarlardan köşe bulma — yerleştirmenin kendi kipi. */
                            yerKenarKipi={yerKenarKipi}
                            yerKenarSayisi={Math.floor(yerCizgi.length / 2)}
                            yerKenarHazir={!!yerKenarKesisimi}
                            onYerKenarBasla={yerAktif ? yerKenarCizimeGec : null}
                            onYerKenarVazgec={yerKenarVazgec}
                            onKoseGeriAl={yerNokta.length > yerKilit ? yerKoseGeriAl : null}
                            onYerKenardanKur={yerKenardanKur}
                            onYerSigdir={yerAktif ? yerEkraniSigdir : null}
                            yerBitirHazir={
                              yerlesecekIdler.length > 0 &&
                              yerlesecekIdler.every(
                                (id) =>
                                  yerlesmisIdler.includes(id) ||
                                  (yerEkran?.id === id && yerNokta.length === 4),
                              )
                            }
                            yerListe={ekranParcalari
                              .filter((x) => yerlesecekIdler.includes(x.id))
                              .map((x) => {
                                const o = ekranOzetleri.find((y) => y.id === x.id)
                                const olcu = o ? mYazi(o.enM) + ' × ' + mYazi(o.boyM) + ' cm' : ''
                                return {
                                  id: x.id,
                                  sira: x.sira,
                                  yerlesti: yerlesmisIdler.includes(x.id),
                                  aktif: ekranParcalari[yerSira]?.id === x.id,
                                  bilgi:
                                    olcu +
                                    (yerSigdirilanIdler.includes(x.id)
                                      ? ' · ' + t('yer.sigdirildi')
                                      : ' · ' + t('yer.yerlesti')),
                                }
                              })}
                            onYerSec={yerEkraniSec}
                            onIsaretle={() => {
                              setRefNokta([])
                              setRefKipi(true)
                            }}
                            refUzunlukCm={refUzunlukCm}
                            setRefUzunlukCm={setRefUzunlukCm}
                            refOlcek={refOlcek}
                            refPxCm={refPxCm}
                            refAci={refAci}
                            refTur={refTur}
                            setRefTur={(tur) => {
                              setRefTur(tur)
                              setRefNokta([])
                              setRefKipi(true)
                            }}
                            refBoyCm={refBoyCm}
                            setRefBoyCm={setRefBoyCm}
                            refDuzlem={refDuzlem}
                            refAciKullan={refAciKullan}
                            setRefAciKullan={setRefAciKullan}
                            kutuEn={kutuEn}
                            setKutuEn={setKutuEn}
                            kutuBoy={kutuBoy}
                            setKutuBoy={setKutuBoy}
                            kutuMesaj={kutuMesaj}
                            /* L tipinde 3. adım kutu değil köşe çizgisi. */
                            lKose={lYerlesimKipi}
                            lKoseNoktaSayisi={lKoseNokta.length}
                            lKoseBoyCm={lKoseBoyCm}
                            setLKoseBoyCm={setLKoseBoyCm}
                            lKoseKabinSolCm={lKabinGenislik.sol}
                            lKoseKabinSagCm={lKabinGenislik.sag}
                            lKoseIsaretle={() => {
                              setLKoseNokta([])
                              setLKoseKayma({ x: 0, y: 0 })
                              setLSolUst(0)
                              setLSolAlt(0)
                              setLSagUst(0)
                              setLSagAlt(0)
                              setLKoseKipi(true)
                            }}
                            lKoseOran={lKoseOran}
                            lKoseDikMi={lKoseDikMi}
                            onGeri={sihirbazGeri}
                            onIleri={sihirbazIleri}
                            onKutuKur={sihirbazKutuKur}
                            onBitir={sihirbazBitir}
                            onKapat={sihirbaziKapat}
                            /*
                             * ÇEKİM MESAFESİ ARTIK KİLİTLİ DEĞİL.
                             *
                             * Kutu kurulduktan sonra kilitlenmesinin sebebi, mesafenin o
                             * noktadan sonra ölçeği değiştirmesiydi — ölçek referanstan
                             * geldiği için mesafe işsiz kalmış, kilit de anlamını
                             * yitirmişti. Şimdi mesafenin gerçek bir işi var:
                             * perspektifin sertliğini belirliyor (bkz. durusKutusu.js),
                             * yani kameranın kutudan ne kadar uzakta durduğunu. Ölçüye
                             * hâlâ dokunmuyor, bu yüzden serbest bırakmak güvenli.
                             */
                            mesafeM={izlemeMesafesi}
                            onMesafe={setIzlemeM}
                            mesafeKilitli={false}
                            onEgim={egimDugmesiVar ? kutuEgiminiCevir : null}
                            egimVar={egimVar}
                            /*
                             * İKİNCİ REFERANS — ölçüm tahmine dayanıyorsa teklif ediliyor.
                             */
                            /*
                             * ÖLÇÜM KALİBRE Mİ.
                             *
                             * Uyarı yalnızca "tek kaçış noktası" durumuna
                             * bağlıydı; oysa perspektif hesabı hiç çıkmadığında
                             * (dörtgen bir dikdörtgenin görüntüsü değilse ya da
                             * yüzey karşıdan görünüyorsa) tek ölçekli hesaba
                             * düşülüyor ve o da eğimli yüzeyde çok şaşıyor —
                             * ama hiçbir şey söylenmiyordu. Kullanıcı "ikinci
                             * referans diye bir şey yok, ölçüler hâlâ çok
                             * farklı" derken bunu görüyordu.
                             *
                             * Artık ölçü KESİN bir odakla kurulmadıysa uyarı
                             * ve ikinci referans teklifi çıkıyor.
                             */
                            odakTahminMi={alanNokta.length === 4 && !odakKesin && !alanOlcusuYazildi}
                            odakCozuldu={odakKesin || alanOlcusuYazildi}
                            odakExiften={exifOdak > 1 && !(cozulenOdak > 1) && !(odakYazilandan > 1)}
                            ref2Kipi={ref2Kipi}
                            ref2NoktaSayisi={ref2Nokta.length}
                            ref2UzunlukCm={ref2UzunlukCm}
                            setRef2UzunlukCm={setRef2UzunlukCm}
                            onRef2Isaretle={() => {
                              setRef2Nokta([])
                              setRef2UzunlukCm('')
                              setRefKipi(false)
                              setAlanKipi(false)
                              setRef2Kipi(true)
                            }}
                            onRef2Bitir={() => setRef2Kipi(false)}
                            /* ÖLÇÜM İLE AYARLA — dört noktayla yerleşim alanı. */
                            alanKipi={alanKipi}
                            /*
                             * Alan duruyorsa yeniden işaretlemeden yerleştirmeye.
                             * Referans işaretleme KAPANIYOR: açık kalırsa alan
                             * çizgisi ve tasarım gizleniyor, fotoğrafa yapılan
                             * tıklamalar da referans noktalarına gidiyor.
                             */
                            onYerlesim={
                              alanNokta.length === 4
                                ? () => {
                                    setRefKipi(false)
                                    setAlanKipi(false)
                                    setSihirbazAdim(0)
                                    tasarimiAlanaSigdir()
                                  }
                                : null
                            }
                            /* Ölçülen değer yazılı duruyor; elle düzeltilebiliyor. */
                            alanOlculenEn={alanOlculenCm ? Math.round(alanOlculenCm.enCm) : null}
                            alanOlculenBoy={alanOlculenCm ? Math.round(alanOlculenCm.boyCm) : null}
                            alanElleEn={alanElleEn}
                            alanElleBoy={alanElleBoy}
                            setAlanElleEn={setAlanElleEn}
                            setAlanElleBoy={setAlanElleBoy}
                            alanNoktaSayisi={alanNokta.length}
                            alanVar={!!alanTuval}
                            onAlanIsaretle={() => {
                              setAlanNokta([])
                              setRefKipi(false)
                              setAlanKipi(true)
                            }}
                            /* Görünmeyen köşeyi kenarlarından bulma. */
                            duzenlemede={duzenlemede}
                            onAlanTemizle={alaniTemizle}
                            /* Alan varken: çizgileri yeniden açar (tutamaklar geri gelir). */
                            alanGecerli={alanGecerli}
                            /* Kenar çizimi alt kipi: köşe görünmediğinde. */
                            kenarCizim={alanKenarKipi}
                            kenarCizgiSayisi={Math.floor(alanCizgi.length / 2)}
                            kenarAlaniHazir={!!kenarKesisimi}
                            onKenarCizimeGec={kenarCizimeGec}
                            onKenarVazgec={kenarCizimdenVazgec}
                            onKenarlardanKur={gorunmeyenKoseyiEkle}
                            onAlanBitir={alaniBitir}
                            /* Sarmalayici sart: dogrudan verilince React tiklama olayini
                               ilk parametre olarak gecirir ve dortgen sanilir. */
                            onAlanSigdir={() => tasarimiAlanaSigdir()}
                            /* L'nin son adımı: kanat şekli (bkz. lSekilPaneli). */
                            kanatSekli={lSekilPaneli}
                          />
                          {/*
                            BAŞTAN BAŞLA HER ADIMDA.

                            Düğme yalnızca akış KAPALIYKEN, özetin altında
                            duruyordu: ölçüm sırasında yanlış bir nokta
                            koyan kullanıcının çıkış kapısı yoktu (sihirbaz
                            kartında kapatma düğmesi de bilerek yok).
                            Kartın hemen altında, her adımda.
                          */}
                          <button
                            type="button"
                            onClick={bastanBasla}
                            className="mt-2 w-full rounded-lg border border-neutral-300 py-2 text-[14px] font-semibold text-neutral-600 transition-colors hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
                          >
                            {t('sih.yeniden')}
                          </button>
                          </div>
                        ) : (
                          <>
                            {/*
                              L'DE ÖZET DE BAŞKA.

                              Orada ayrı bir referans adımı yok: ölçek köşe
                              çizgisinin kendisinden geliyor. "Henüz ölçek yok"
                              yazmak yanlıştı — eksik bir şey yokken eksikmiş
                              gibi duruyordu.
                            */}
                            {/*
                              ───────────────────────────────────────────────
                              ÖLÇEK KURULUYSA BU BAŞLIK HİÇ YOK.

                              Burada "● Referans ölçü" başlığı ve altında
                              "436 px / 200 cm = 2,179 px/cm" yazıyordu. İkisi
                              de fazlaydı:

                              Referans panelde ZATEN iki yerde duruyor —
                              bölüm başlığındaki "✓ 200 cm" ve hemen
                              yukarıdaki "Referans 200 cm · Değiştir" satırı.
                              Üçüncüsü hiçbir şey eklemiyordu.

                              px/cm ise bizim hesabımızın ARA SONUCU:
                              fotoğrafta bir santimin kaç piksel ettiği.
                              Doğru çalıştığını görmek için konmuştu;
                              kullanıcının bakacağı sayı 200 cm, bu değil.

                              Ölçek HENÜZ YOKKEN başlık duruyor: orada
                              söylenecek bir şey var — eksik olan şey.
                              ───────────────────────────────────────────────
                            */}
                            {(REFERANS_ADIMI || lYerlesimKipi) && !(lYerlesimKipi ? lKoseOlcek : refPxCm) && (
                              <>
                                <div className="flex items-center gap-1.5 text-[14px] font-semibold text-neutral-700 dark:text-neutral-200">
                                  <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-neutral-300 dark:bg-[#39404d]" />
                                  {lYerlesimKipi ? t('refL.baslik') : t('ref2.baslik')}
                                </div>
                                <p className="mt-0.5 mb-0 text-[13.5px] leading-snug text-neutral-500 dark:text-neutral-400">
                                  {lYerlesimKipi ? t('refL.yok') : t('sih.ozetYok')}
                                </p>
                              </>
                            )}
                            {olcuKutu && !lYerlesimKipi && (
                              <p className="mt-0.5 mb-0 text-[13px] leading-snug text-neutral-500 dark:text-neutral-400">
                                {t('ref.kutuBaslik')}: {olcuKutu.enCm} × {olcuKutu.boyCm} cm
                              </p>
                            )}
                            {/* L'de kutu yerine köşe çizgisi duruyor. */}
                            {lKoseCizgiGeo && (
                              <p className="mt-0.5 mb-0 text-[13px] leading-snug text-neutral-500 dark:text-neutral-400">
                                {t('refL.ozet')}: {Math.round(Number(String(lKoseBoyCm).replace(',', '.')))} cm ·{' '}
                                {Math.round(lKabinGenislik.sol)} + {Math.round(lKabinGenislik.sag)} cm
                              </p>
                            )}
                            {refEskidi && (
                              <p className="mt-1 mb-0 text-[13.5px] leading-snug text-amber-600 dark:text-amber-400">
                                {t('ref2.eskidi')}
                              </p>
                            )}
                            {/*
                              ───────────────────────────────────────────────
                              MAVİ DÜĞME YALNIZCA ÖLÇEK YOKKEN.

                              Burada tek bir düğme iki ayrı iş yapıyordu:
                              ölçek yoksa "Referans ölçü al" (zararsız, akışı
                              başlatıyor), varsa "Baştan başla" (referansı ve
                              bütün yerleşimleri siliyor). İkisi de panelin
                              TEK dolu mavi düğmesiydi — yani göz ilk oraya
                              gidiyor ve gördüğü şey her şeyi silen düğme
                              oluyordu.

                              Ayrıldılar: başlatmak burada ve mavi kalıyor,
                              sıfırlamak kartın en altına, çizginin altına,
                              sessiz yazı olarak indi (aşağıda).
                              ───────────────────────────────────────────────
                            */}
                            {(REFERANS_ADIMI || lYerlesimKipi) && !(lYerlesimKipi ? lKoseOlcek : olcuKutu || refPxCm) && (
                              <button
                                type="button"
                                /* Hiç ölçü yok: fotoğrafa dokunmadan akışı başlatıyor. */
                                onClick={sihirbaziBaslat}
                                className="mt-1.5 w-full py-2 rounded-lg text-[14.5px] font-semibold bg-brand text-white hover:opacity-90 transition-opacity"
                              >
                                {lYerlesimKipi ? t('refL.basla') : t('sih.basla')}
                              </button>
                            )}
                            {/*
                              KANAT ŞEKLİ — DÜĞME ARKASINDA DEĞİL, AÇIKTA.

                              Sihirbazın son adımında zaten gösteriliyor;
                              akış bitince burada durmaya devam ediyor ki
                              sonradan düzeltmek için bir yere girmek
                              gerekmesin.
                            */}
                            {/*
                              İKİ ANA EYLEM: BAŞTAN BAŞLA ve DÜZENLE.

                              Önce dört düğme alt alta duruyordu — ölçüyü
                              değiştir, konumlandır, baştan başla — ve her
                              küçük düzeltme için hangisine basılacağı belli
                              olmuyordu. Artık üstte yalnızca iki şey var:
                              her şeyi silip baştan kurmak, ya da duran kutuyu
                              düzenlemek. Düzenlemenin ayrıntıları açılır
                              bölümün içinde.
                            */}
                            {(refPxCm || olcuKutu) && (
                              <>
                                {/*
                                  GENEL "DÜZENLE" KALDIRILDI.

                                  Her ekranın kendi satırında kendi
                                  "Düzenle"si var (yukarıda) ve referansın
                                  kendi "Değiştir"i. Bu düğme ikisinin de
                                  gittiği yere gidiyordu, yalnızca hangi
                                  ekranla ilgilendiğini sormadan.
                                */}
                                {/*
                                  ÇİZGİYİ GİZLE — müşteriye gösterilecek kare temiz kalsın.
                                  Düzenlemeye girilince çizgi kendiliğinden geri geliyor.
                                */}
                                {/*
                                  "ÇİZGİLERİ GİZLE" KALDIRILDI.

                                  Çizgileri müşteriye gösterilecek kareden
                                  kaldırmak için ayrı bir anahtar gerekmiyor:
                                  yerleşim bittiğinde (yerlesimBitti) işaretler
                                  zaten kalkıyor, düzenlemeye girince geri
                                  geliyor. Panelde iki ayrı yerden yapılan tek
                                  bir iş duruyordu.
                                */}

                                {/*
                                  SIFIRLAMA EN ALTTA, ÇİZGİNİN ALTINDA.
                                  Yerleştirme kartındakiyle aynı duruş: sessiz
                                  yazı ve altında ne sileceği (bkz.
                                  OlcuSihirbazi, yer.sifirlaNot).
                                */}
                                <div className="mt-2 border-t border-neutral-200 pt-2 dark:border-[#2c333f]">
                                  <button
                                    type="button"
                                    onClick={bastanBasla}
                                    className="w-full py-1.5 rounded-lg text-[13px] font-medium text-neutral-500 transition-colors hover:text-brand dark:text-neutral-400"
                                  >
                                    {lYerlesimKipi ? t('refL.yeniden') : t('sih.yeniden')}
                                  </button>
                                  <p className="m-0 text-center text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
                                    {t('yer.sifirlaNot')}
                                  </p>
                                </div>
                                {PANEL.olcuDuzenlePaneli && duzenleAcik && (
                                  <div className="mt-1.5 rounded-lg border border-neutral-200 p-2 dark:border-[#2c333f]">
                                    {/*
                                      DÜZENLEMENİN TAMAMI TEK YERDE.

                                      Önce her iş ayrı bir düğmenin arkasındaydı — ölçü
                                      için sihirbaz açılıyor, taşımak ve eğmek için iki
                                      ayrı kip seçiliyordu. Kullanıcı aynı anda yapmak
                                      istiyor: kutuyu tutup oynatırken santimi de
                                      düzeltebilmeli. Araçlar burada yan yana, kip ayrımı
                                      yok.
                                    */}
                                    {/*
                                      ÖLÇÜ ALANLARI KUTU YOKKEN DE DURUYOR.

                                      Alanlar `olcuKutu` varken çiziliyordu. Ölçü
                                      reddedildiğinde (örneğin metre yerine santim
                                      yazıldığında) kutu kurulamıyor, kutu olmayınca da
                                      bu alanlar kayboluyordu: kullanıcı ölçüyü
                                      düzeltmek için gereken tek yeri kaybediyor ve
                                      "her şeyi kaldırmışsın" durumuna düşüyordu.
                                      Çıkış yolu yalnızca "Baştan başla" idi.

                                      Artık referans varsa alanlar her zaman duruyor;
                                      düğme kutu yoksa KURUYOR, varsa yerinde
                                      güncelliyor.
                                    */}
                                    {(refPxCm || refDuzlem) && (
                                      <>
                                        <div className="text-[13px] font-semibold text-neutral-600 dark:text-neutral-300">
                                          {t('sih.3.baslik')}
                                        </div>
                                        <div className="mt-1 flex items-center gap-1.5">
                                          <input
                                            type="number"
                                            min="1"
                                            value={kutuEn}
                                            onChange={(e) => setKutuEn(e.target.value)}
                                            placeholder={t('ref.en')}
                                            className="w-full min-w-0 rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-[15px] text-neutral-800 outline-none focus:border-brand dark:border-[#39414f] dark:bg-[#232936] dark:text-neutral-200"
                                          />
                                          <span className="text-[14px] text-neutral-400">×</span>
                                          <input
                                            type="number"
                                            min="1"
                                            value={kutuBoy}
                                            onChange={(e) => setKutuBoy(e.target.value)}
                                            placeholder={t('ref.boy')}
                                            className="w-full min-w-0 rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-[15px] text-neutral-800 outline-none focus:border-brand dark:border-[#39414f] dark:bg-[#232936] dark:text-neutral-200"
                                          />
                                          <span className="text-[14px] font-semibold text-neutral-500 dark:text-neutral-400">
                                            cm
                                          </span>
                                        </div>
                                        {/*
                                          Ölçü YERİNDE güncelleniyor: kutu referansın
                                          yanına geri dönmüyor, merkezi ve duruşu
                                          korunuyor (bkz. olcuyuGuncelle).
                                        */}
                                        {PANEL.olcuKutusu && (
                                        <button
                                          type="button"
                                          onClick={olcuKutu ? olcuyuGuncelle : olcuKutusunuKur}
                                          className="mt-1.5 w-full py-2 rounded-lg text-[14px] font-medium border border-neutral-200 dark:border-[#2c333f] text-neutral-600 dark:text-neutral-400 hover:border-brand hover:text-brand transition-colors"
                                        >
                                          {olcuKutu ? t('ref2.olcuUygula') : t('ref2.kutuKur')}
                                        </button>
                                        )}
                                        {/* Reddedilen ölçünün sebebi burada da görünsün. */}
                                        {kutuMesaj && (
                                          <p className="mt-1.5 mb-0 text-[13px] leading-snug text-amber-600 dark:text-amber-400">
                                            {kutuMesaj}
                                          </p>
                                        )}
                                      </>
                                    )}

                                    {/* Çekim mesafesi: perspektifin sertliği. */}
                                    {!refDuzlem && (
                                      <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-neutral-200 bg-white px-2 py-1.5 dark:border-[#2c333f] dark:bg-[#1b2029]">
                                        <span className="text-[13px] text-neutral-600 dark:text-neutral-400">
                                          {t('scene.viewDist')}
                                        </span>
                                        <span className="flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => mesafeAdim(-0.1)}
                                            className="h-7 w-7 rounded-md border border-neutral-300 text-[16px] leading-none text-neutral-600 hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
                                          >
                                            −
                                          </button>
                                          <input
                                            type="text"
                                            inputMode="decimal"
                                            value={mesafeGoster}
                                            onChange={(e) => mesafeYaz(e.target.value)}
                                            onBlur={() => setMesafeYazi(null)}
                                            className="w-14 rounded-md border border-neutral-300 bg-white px-1 py-1 text-center text-[14px] font-semibold tabular-nums text-neutral-800 outline-none focus:border-brand dark:border-[#39414f] dark:bg-[#232936] dark:text-neutral-200"
                                          />
                                          <span className="text-[13px] font-semibold text-neutral-500 dark:text-neutral-400">
                                            cm
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => mesafeAdim(0.1)}
                                            className="h-7 w-7 rounded-md border border-neutral-300 text-[16px] leading-none text-neutral-600 hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300"
                                          >
                                            +
                                          </button>
                                        </span>
                                      </div>
                                    )}

                                    {PANEL.egim && olcuKutu && egimDugmesiVar && (
                                      <button
                                        type="button"
                                        onClick={kutuEgiminiCevir}
                                        className="mt-1.5 w-full py-2 rounded-lg text-[13.5px] font-medium border border-neutral-200 bg-white text-neutral-600 hover:border-brand hover:text-brand dark:border-[#39414f] dark:bg-[#1b2029] dark:text-neutral-300"
                                      >
                                        {/*
                                          DERECE DÜĞMENİN ÜSTÜNDE.

                                          Düğme referansın eğimini uyguluyor; o eğim
                                          1 derece ise kutuda birkaç piksellik dönme
                                          oluyor ve düğme "hiçbir şey yapmıyor" gibi
                                          görünüyordu. Kaç derece uygulanacağı yazınca
                                          ne bekleneceği belli oluyor.
                                        */}
                                        {egimVar
                                          ? t('sih.egimSifirla')
                                          : refDuzlem
                                            ? t('sih.egimDuzleme')
                                            : t('sih.egimAyarla') +
                                              ': ' +
                                              ((refEgimi * 180) / Math.PI).toFixed(1).replace('.', ',') +
                                              '°'}
                                      </button>
                                    )}

                                    {/*
                                      "Referansı yeniden seç" kaldırıldı: aynı işi
                                      ekran listesindeki "Düzenle" yapıyor ve akışı
                                      1. adımdan açıyor (bkz. ekraniDuzenle).
                                    */}

                                    <p className="mt-1.5 mb-0 text-[13px] leading-snug text-neutral-500 dark:text-neutral-400">
                                      {t('ref2.duzenleIpucu')}
                                    </p>
                                  </div>
                                )}
                              </>
                            )}
                          </>
                        )}

                        {/*
                          EKRANLAR bölümü SOL PANELE taşındı: ekran eklemek
                          modelin ve dizilimin yanında, yani ekranın kendisiyle
                          ilgili işlerin olduğu yerde duruyor. Sağ panel
                          ölçü/yerleşim işlerine kaldı.
                        */}

                        {/*
                          YERLEŞİM başlığı — altındaki düğmeler kapalı olduğu
                          için boş bir satır olarak duruyordu (bkz. PANEL).
                        */}
                        {PANEL.yerlesimBasligi && (
                          <div className="mt-3 text-[14px] font-semibold text-neutral-700 dark:text-neutral-200">
                            {t('scene.placeHeading')}
                          </div>
                        )}
                        {/*
                          KUTUYA YERLEŞTİR — fareyle uğraşmadan.
                          Kutu küçükken tasarımı elle içine oturtmak neredeyse
                          imkânsızdı; bu düğme sürükleme kaymasını sıfırlayıp
                          tasarımı kutunun ortasına koyuyor.
                        */}
                        {PANEL.kutuyaYerlestir && duvarOlcu && (
                          <button
                            type="button"
                            onClick={tasarimiKutuyaYerlestir}
                            className="mt-1.5 w-full py-2 rounded-lg text-[14px] font-medium border border-neutral-200 dark:border-[#2c333f] text-neutral-600 dark:text-neutral-400 hover:border-brand hover:text-brand transition-colors"
                          >
                            {t('scene.kutuyaYerlestir')}
                          </button>
                        )}
                        {PANEL.duvaraSigdir && duvarOlcu && (
                          <button
                            type="button"
                            onClick={tasarimiDuvaraSigdir}
                            className="mt-1.5 w-full py-2 rounded-lg text-[14px] font-medium border border-neutral-200 dark:border-[#2c333f] text-neutral-600 dark:text-neutral-400 hover:border-brand hover:text-brand transition-colors"
                          >
                            {t('scene.fitWall')}
                          </button>
                        )}
                        {/*
                          CANLI ÖLÇÜ KARŞILAŞTIRMASI.

                          Kutunun ve tasarımın o ANKİ ölçüsü yan yana yazıyor.
                          Eskiyen bir cümle değil, her değişiklikte kendiliğinden
                          güncellenen bir satır: hangisi büyük, eşit mi, tek
                          bakışta görünüyor.
                        */}
                        {duvarOlcu && (
                          <p className="mt-1.5 mb-0 text-[13px] leading-snug text-neutral-600 dark:text-neutral-300">
                            {t('scene.olcuKarsilastir')}{' '}
                            <strong>
                              {Math.round(duvarOlcu.wm * 100)} ×{' '}
                              {Math.round(duvarOlcu.hm * 100)} cm
                            </strong>{' '}
                            · {t('scene.olcuTasarim')}{' '}
                            <strong>
                              {Math.round(tasarimWm * 100)} ×{' '}
                              {Math.round(tasarimHm * 100)} cm
                            </strong>
                            {Math.abs(duvarOlcu.wm - tasarimWm) < 0.005 &&
                            Math.abs(duvarOlcu.hm - tasarimHm) < 0.005
                              ? ' · ' + t('scene.olcuTamOturuyor')
                              : ''}
                          </p>
                        )}
                        {/*
                          SONUCU SÖYLE.

                          Düğme sonucu ozelUyari'ya yazıyordu ama o değer
                          hiçbir yerde çizilmiyordu. Duvara sığan en büyük
                          düzen zaten seçiliyse ekranda hiçbir şey değişmiyor
                          ve kullanıcı düğmenin bozuk olduğunu sanıyordu —
                          oysa düğme doğru çalışıyor, söyleyecek yeri yoktu.
                        */}
                        {duvarOlcu && ozelUyari && (
                          <p className="mt-1.5 mb-0 text-[13px] leading-snug text-neutral-600 dark:text-neutral-300">
                            {ozelUyari}
                          </p>
                        )}
                        {PANEL.izgara && duvarDunya && (
                          <button
                            type="button"
                            onClick={() => setIzgaraAcik((v) => !v)}
                            className="mt-1.5 w-full py-2 rounded-lg text-[14.5px] font-medium border border-neutral-200 dark:border-[#2c333f] text-neutral-600 dark:text-neutral-400 hover:border-brand hover:text-brand transition-colors"
                          >
                            {izgaraAcik ? t('scene.gridOff') : t('scene.gridOn')}
                          </button>
                        )}
                      </>
                    )}
                    {PANEL.enUygunYer && !TASLAK_KIPI && (
                      <button
                        type="button"
                        onClick={() => oneriyiTazele()}
                        className="w-full py-2.5 rounded-lg text-[15px] font-semibold bg-brand text-white hover:opacity-90 transition-opacity"
                      >
                        {t('scene.suggest')}
                      </button>
                    )}
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      {PANEL.digerYerler && !TASLAK_KIPI && adaylar.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setAdayKipi((v) => !v)}
                          className={`py-2 rounded-lg text-[14px] font-medium border border-neutral-200 dark:border-[#2c333f] text-neutral-600 dark:text-neutral-400 hover:border-brand hover:text-brand transition-colors ${adayKipi ? 'border-brand text-brand' : ''}`}
                        >
                          {adayKipi ? t('scene.spotsOff') : t('scene.spots')}
                        </button>
                      )}
                      {/*
                        "DUVARI KÖŞELERDEN KALİBRE ET" KALKTI.

                        Aynı işi ölçü kutusunun kendi düzenleme kipi yapıyor:
                        orada köşeler serbestçe çekiliyor ve tasarım kutuyla
                        birlikte gidiyor. İki ayrı yerden aynı dörtgeni
                        düzenlemek, hangisinin geçerli olduğunu belirsiz
                        bırakıyordu.
                      */}
                    </div>
                    {adayKipi && adaylar.length > 0 && (
                      <p className="mt-1.5 mb-0 text-[13px] leading-snug text-neutral-500 dark:text-neutral-400">
                        {t('scene.spotsHint')}
                      </p>
                    )}
                    {/*
                      ÖLÇÜ SEÇİMİ PANELDE KALIYOR.

                      Pop-up yalnızca karar anında çıkıyor; seçim burada
                      duruyor ki kullanıcı sonradan fikrini değiştirebilsin.
                      Etkin seçenek işaretli.
                    */}
                    {PANEL.koseAyariniSifirla &&
                      (elleKose || elleAci.yaw !== 0 || elleAci.tilt !== 0 || hedefKose) && (
                      <button
                        type="button"
                        onClick={() => {
                          setElleKose(null)
                          setKilitliKose([])
                          setElleAci({ yaw: 0, tilt: 0 })
                          setKoseKipi(false)
                          setHedefKose(null)
                          setHedefTur(null)
                        }}
                        className="mt-1.5 w-full py-1 text-[13px] text-neutral-500 dark:text-neutral-400 hover:text-brand transition-colors underline underline-offset-2 decoration-neutral-300 dark:decoration-[#3a4150]"
                      >
                        {t('scene.cornersReset')}
                      </button>
                    )}
                    {ozelInceleniyor && (
                      <p className="mt-2 mb-0 text-[13px] leading-snug text-neutral-500 dark:text-neutral-400">
                        {t('scene.analysing')}
                      </p>
                    )}
                    {/*
                      "Fotoğrafta görülenler" listesi ve yüzey güven uyarısı
                      kaldırıldı: kullanıcıya yapacak bir iş vermiyor, sonucu
                      da değiştirmiyorlardı. Yerleşim doğru değilse zaten
                      köşelerden düzeltiliyor.
                    */}
                    {sigmazUyari && (
                      <p className="mt-2 mb-0 text-[13px] leading-snug text-amber-600 dark:text-amber-400">
                        {sigmazUyari}
                      </p>
                    )}
                  </div>
                )}

                {/*
                  İZLEME MESAFESİ — yalnızca fotoğraflı mekânda.
                  Varsayılanı modelin önerilen mesafesi; artırınca ekran
                  uzaktan bakılmış gibi küçülür.
                */}
                {/*
                  Sihirbaz açıkken mesafe onun 4. adımında gösteriliyor;
                  aynı sayıyı iki yerde göstermek hangisinin geçerli olduğunu
                  belirsizleştiriyordu.
                */}
                {/*
                  BOŞ ÇERÇEVE KALMIYOR.

                  Kutunun içindeki iki satır da kendi koşuluyla
                  gizlenebiliyor; ikisi birden gizlenince geriye içi boş
                  bir çerçeve kalıyordu (hazır mekânlarda her seferinde).
                */}
                {surukleAktif &&
                  mesafeKartiVar &&
                  !(sihirbazAdim > 0) &&
                  ((!taslakKutu && PANEL.mesafe) ||
                    !((scene === 'ozel' && ozelSahne) || izlemeBilgiSahnesi)) && (
                  <div className="mt-2 border border-neutral-200 dark:border-[#2c333f] rounded-lg p-2.5 empty:hidden">
                    {/*
                      TASLAK KUTU VARKEN BU SATIR YOK.

                      Mesafe yukarıda, en/boy ile aynı yerde soruluyor. Aynı
                      sayıyı bir de burada göstermek kafa karıştırıyordu:
                      kullanıcı hangisinin geçerli olduğunu bilmiyordu. Kutu
                      yokken (hazır mekânlar) burası hâlâ tek adres.
                    */}
                    <div
                      className={
                        (taslakKutu || !PANEL.mesafe ? 'hidden' : 'flex') +
                        ' items-center justify-between gap-3'
                      }
                    >
                      <span className="text-[15px] text-neutral-600 dark:text-neutral-400">
                        {izlemeBilgiSahnesi ? t('scene.viewDistFixed') : t('scene.viewDist')}
                      </span>
                      {izlemeBilgiSahnesi ? (
                        /* Salt bilgi: modelin kendi izleme mesafesi. */
                        <span className="text-[15px] font-semibold tabular-nums text-neutral-800 dark:text-neutral-200">
                          {Math.round(onerilenIzlemeM * 100)} cm
                        </span>
                      ) : /*
                          TASLAK KUTU VARSA MESAFE ELLE DEĞİŞTİRİLEMİYOR.

                          Ölçek kutudan geliyor; mesafeyi buradan oynatmak
                          kadrajı değiştirip kutuyla tasarımın ilişkisini
                          bozuyordu. Kutu duvara oturtuldukça bu sayı zaten
                          kendiliğinden doğruyu gösteriyor.
                        */
                      (izlemeM == null && !(scene === 'ozel' && ozelSahne)) ||
                        (scene === 'ozel' && ozelSahne && taslakKutu) ? (
                        <span className="text-[15px] font-semibold tabular-nums text-neutral-800 dark:text-neutral-200">
                          {Math.round((Number(izlemeMesafesi) || 0) * 100)}{' '}
                          cm
                        </span>
                      ) : (
                        /*
                          METRENİN ALTI DA GİRİLEBİLİR.

                          Yakın çekim fotoğraflarda (bir masa üstü ekranı, bir
                          vitrin) kamera bir metreden yakın olabiliyor; alt
                          sınır 1 m iken ölçek olduğundan büyük çıkıyordu.
                          Alt sınır 0,2 m'ye indi ve adım 0,1 m oldu; kutuya
                          elle istenen değer de yazılabiliyor.
                        */
                        <span className="flex items-center gap-1.5">
                          <Stepper
                            value={Math.round((Number(izlemeMesafesi) || 0) * 100)}
                            onChange={(v) => setIzlemeM(Math.round(v) / 100)}
                            min={20}
                            max={scene === 'ozel' && ozelSahne ? 30000 : 6000}
                            step={10}
                            decimals={0}
                          />
                          <span className="text-[13px] font-semibold text-neutral-500 dark:text-neutral-400">cm</span>
                        </span>
                      )}
                    </div>
                    {/*
                      MESAFE KAPALIYKEN AÇIKLAMASI DA YOK.

                      Mesafe alanı gizlendi (bkz. PANEL.mesafe) ama onu
                      anlatan yazı ortada kalmıştı: olmayan bir alanı
                      tarif eden bir cümle.
                    */}
                    {PANEL.mesafe && (
                      <p
                        className={(taslakKutu ? 'hidden ' : '') + 'mt-1 mb-0 text-[13px] leading-snug text-neutral-500 dark:text-neutral-400'}
                      >
                        {izlemeBilgiSahnesi
                          ? t('scene.viewDistFixedHint')
                          : scene === 'ozel' && ozelSahne
                          ? t('scene.photoDistanceHint')
                          : t('scene.viewDistHint')}
                      </p>
                    )}
                    {/*
                      ÖLÇEK UYARISI.

                      Tasarım, verilen mesafeden görünen kadrajdan genişse
                      çizim zaten taşıyor. Sessizce sığdırmak yerine sebebi
                      söyleniyor: ya mesafe yanlış girilmiş ya da o ekran o
                      mekâna gerçekten sığmıyor.
                    */}
                    {/*
                      DUVARA SIĞMA UYARISI.

                      Duvar tanıtıldıysa ölçüt odur; kadraj denetimi yalnızca
                      duvar yokken anlamlı (o zaman elimizdeki tek referans
                      fotoğrafın kendisi).
                    */}
                    {birimSuphesi && (
                      <p className="mt-2 mb-0 text-[13px] leading-snug text-amber-600 dark:text-amber-400">
                        {t('scene.unitDoubt')}{' '}
                        {t('scene.unitDoubtFix')}{' '}
                        {birimSuphesi.wm.toFixed(2).replace('.', ',')} ×{' '}
                        {birimSuphesi.hm.toFixed(2).replace('.', ',')} cm ={' '}
                        {(birimSuphesi.wm / 100).toFixed(3).replace('.', ',')} ×{' '}
                        {(birimSuphesi.hm / 100).toFixed(3).replace('.', ',')} cm.
                      </p>
                    )}
                    {duvaraSigma && (
                      <p className="mt-2 mb-0 text-[13px] leading-snug text-amber-600 dark:text-amber-400">
                        {t('scene.tooBigForWall')}{' '}
                        {t('scene.wallIs')} {Math.round(duvaraSigma.duvar.wm * 100)} ×{' '}
                        {Math.round(duvaraSigma.duvar.hm * 100)} cm,{' '}
                        {t('scene.designIs')}{' '}
                        {Math.round(duvaraSigma.olcutEn * 100)} ×{' '}
                        {Math.round(duvaraSigma.olcutBoy * 100)} cm.
                        {duvaraSigma.sutun > 0 && duvaraSigma.satir > 0 && (
                          <>
                            {' '}
                            {t('scene.wallFitsAtMost')}{' '}
                            {Math.round(duvaraSigma.wm * 100)} ×{' '}
                            {Math.round(duvaraSigma.hm * 100)} cm ({duvaraSigma.sutun} ×{' '}
                            {duvaraSigma.satir} {t('scene.cabinets')}).
                          </>
                        )}
                      </p>
                    )}
                    {!duvarOlcu && scene === 'ozel' && ozelSahne && tasarimWm > kadrajGenisligi(ozelMesafeM) && (
                      <p className="mt-2 mb-0 text-[13px] leading-snug text-amber-600 dark:text-amber-400">
                        {t('scene.tooBigForFrame')}{' '}
                        {/*
                          Kullanıcıya "mesafeyi düzelt" demek yetmiyor, KAÇ
                          olması gerektiğini de söylemek gerekiyor: kadraj
                          genişliği = mesafe × 1,11 olduğuna göre bu ekranın
                          sığdığı en küçük mesafe doğrudan hesaplanabiliyor.
                        */}
                        {t('scene.needDistance')}{' '}
                        {Math.ceil((tasarimWm / KADRAJ_KATSAYISI) * 10) * 10}{' '}
                        cm
                      </p>
                    )}
                    {/* Fotoğrafta otomatik mesafe yok: ölçek ondan geliyor. */}
                    <div className={`mt-2 items-center justify-between gap-3 ${(scene === 'ozel' && ozelSahne) || izlemeBilgiSahnesi ? 'hidden' : 'flex'}`}>
                      <span className="text-[14px] text-neutral-600 dark:text-neutral-400">
                        {t('scene.viewDistAuto')}
                      </span>
                      <div className="flex rounded-lg overflow-hidden border border-neutral-200 dark:border-[#2c333f]">
                        {[true, false].map((oto) => (
                          <button
                            key={String(oto)}
                            type="button"
                            onClick={() => setIzlemeM(oto ? null : +izlemeMesafesi.toFixed(1))}
                            className={`px-3 py-1.5 text-[14px] transition-colors ${
                              (izlemeM == null) === oto
                                ? 'bg-brand text-white'
                                : 'text-neutral-600 dark:text-neutral-400 hover:text-brand'
                            }`}
                          >
                            {t(oto ? 'scene.on' : 'scene.off')}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/*
                  KIOSK TİPİ — yalnızca fotoğraflı mekânda.

                  Aynı ekran gerçekte farklı biçimlerde kuruluyor; müşteriye
                  gösterilecek görüntü de buna göre değişmeli. Varsayılan
                  duvara monte: ekranların çoğu öyle kuruluyor ve gövde
                  çizmemek en az varsayım içeren seçenek.
                */}
                {/*
                  Ölçüm akışı sürerken gizli: ekranın gövdesiyle ilgisi yok.
                  KIOSK_GOVDESI_ACIK: gövde ölçüleri netleşene kadar seçenek
                  arayüzde hiç görünmüyor (kod duruyor, bkz. featureFlags).
                */}
                {KIOSK_GOVDESI_ACIK && surukleAktif && !olcuAcik && (
                  <div className="mt-2">
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <span className="text-[14px] text-neutral-600 dark:text-neutral-400">
                        {t('scene.kiosk')}
                      </span>
                      <div className="flex rounded-lg border border-neutral-200 dark:border-[#2c333f] overflow-hidden">
                        {[true, false].map((v) => (
                          <button
                            key={String(v)}
                            type="button"
                            onClick={() => setKioskVar(v)}
                            className={`py-1.5 px-3 text-[13px] font-medium transition-colors ${
                              kioskVar === v
                                ? 'bg-brand text-white'
                                : 'text-neutral-600 dark:text-neutral-400 hover:text-brand'
                            }`}
                          >
                            {t(v ? 'scene.kioskOn' : 'scene.kioskOff')}
                          </button>
                        ))}
                      </div>
                    </div>
                    {/*
                      MODEL KARTLARI — fotoğrafı gönderilen üç ürün.

                      Eskiden beş satır yazı vardı ve hiçbiri gerçek bir
                      ürün değildi; kullanıcı neyi seçtiğini ancak mekâna
                      bakınca görüyordu. Kartta modelin kendi çizimi ve
                      adı duruyor, çizim de mekândakiyle aynı tablodan
                      geliyor (bkz. kioskModelleri.js).
                    */}
                    {kioskVar && (
                      <div className="mt-1">
                        <div className="mb-1 text-[14px] text-neutral-600 dark:text-neutral-400">
                          {t('kiosk.model')}
                        </div>
                        {/*
                          GRUP BAŞLIKLARI KALKTI: listede üç model var,
                          üçünü totem/pult diye ayırmak satır yiyor.
                        */}
                        <div className="mb-2 grid grid-cols-3 gap-1.5">
                          {KIOSK_MODELLERI.map((m) => (
                            <button
                              key={m.kod}
                              type="button"
                              onClick={() => setKioskKod(m.kod)}
                              title={t(m.ad)}
                              className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 transition-colors ${
                                kioskKod === m.kod
                                  ? 'border-2 border-brand bg-brand/5 dark:bg-brand/10'
                                  : 'border-neutral-200 hover:border-brand dark:border-[#2c333f]'
                              }`}
                            >
                              <KioskSimge model={m} boy={46} />
                              <span className="w-full truncate text-center text-[11.5px] font-semibold text-neutral-700 dark:text-neutral-200">
                                {t(m.ad)}
                              </span>
                            </button>
                          ))}
                        </div>
                        {/* Ölçü uydurulmuyor; durum açıkça yazıyor. */}
                        <p className="m-0 text-[12.5px] leading-snug text-neutral-500 dark:text-neutral-400">
                          {t('kiosk.olcuNotu')}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/*
                  YÖN VER KALDIRILDI — yerini dört köşe yerleşimi aldı.
                  Tek açıyla döndürmek yamuk bir yüzeye tam oturmuyordu; dört
                  köşe hem kesin hem kullanıcının denetiminde. Sürükleyerek
                  taşıma eskisi gibi açık.
                */}


                {/*
                  ORTALA — yalnızca ekran mekân içinde taşınmışken görünür.
                  Fotoğraflı mekânda ekran sürüklenerek taşınabiliyor; bu düğme
                  onu açılıştaki yerine geri koyar. Hiç taşınmamışken göstermek,
                  yapılmamış bir şeyi geri alma seçeneği sunmak olurdu.
                */}
                {PANEL.ortala && surukleAktif && mekanTasindi && (
                  <button
                    type="button"
                    onClick={mekaniOrtala}
                    className="mt-2 w-full py-2 rounded-lg text-[15px] font-medium border border-neutral-200 dark:border-[#2c333f] text-neutral-600 dark:text-neutral-400 hover:border-brand hover:text-brand transition-colors"
                  >
                    {t('scene.recenter')}
                  </button>
                )}

                {/*
                  ÖLÇÜMÜ BİTİR — bölümü kapatıp Mekân'ı açıyor.

                  Ölçümün adımlarına dokunmuyor: yerleştirme, referans ve
                  yerleşim durumu olduğu gibi kalıyor. Yalnızca panelde
                  hangi bölümün açık olduğunu değiştiriyor; kapalı başlıkta
                  referansın kaç santim olduğu yazıyor.
                */}
                <button
                  type="button"
                  onClick={() => setSagBolum('mekan')}
                  className="mt-3 w-full rounded-lg border border-brand px-4 py-2 text-[15px] font-semibold text-brand transition-colors hover:bg-brand-tint dark:hover:bg-[#1b2436]"
                >
                  {t('bolum.olcumBitir')}
                </button>
                </PanelBolum>
              </div>
            </>
          )}

          </Sigdir>

          {/*
            İLETİŞİM + PDF PANELİN EN ALTINDA SABİT.

            Düğmeler küçülen alanın içindeydi: içerik uzadıkça onlar da
            küçülüyor ve panelin ortasında bir yerde kalıyorlardı. Artık
            sığdırma kutusunun DIŞINDA, panelin dibinde duruyorlar — her
            tasarımda aynı yerde ve aynı boyda.
          */}
          {/*
            İLETİŞİM + PDF HER ZAMAN YERİNDE.

            Ölçüm akışı sürerken gizleniyorlardı ("ölçü oturduktan sonraki
            işler" diye). Akış yarıda kalınca ya da bağlantı kopunca panelde
            hiçbir çıkış kalmıyor, kullanıcı sıkışıyordu. PDF kendi şartını
            zaten pasiflikle ve altındaki notla söylüyor.
          */}
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="flex-1 rounded-full text-[16px] font-semibold py-2.5 border border-brand text-brand hover:bg-brand-tint transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
              </svg>
              {t('contact.heading')}
            </button>

          {/*
            DÜĞME MODEL SEÇİLİYSE HEP AÇIK.

            Mini PC "PDF Raporu Al" penceresinde; indirme orada cevaba bağlı.
          */}
          <button
            type="button"
            disabled={!hasModel}
            onClick={() => setExportOpen(true)}
            className={`flex-1 rounded-full text-[16px] font-semibold py-2.5 transition-colors ${
              hasModel
                ? 'btn-brand-primary cursor-pointer'
                : 'bg-neutral-100 dark:bg-[#222833] text-neutral-400 dark:text-neutral-500 cursor-not-allowed'
            }`}
          >
            {t('pdf.professional')}
          </button>
          </div>

          {/*
            Gizlilik ve Güvenlik Notu — sağ panelin en altında, iletişim/PDF
            düğmelerinin hemen ardında. Önce sayfanın sol alt köşesinde
            position:fixed duruyordu; orada tuvalin üstünde yüzen, hangi bölüme
            ait olduğu belirsiz bir etiketti. Panelin sonu bilgi/onay
            metinlerinin doğal yeri.
          */}
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="mt-2 w-full text-center text-[12px] text-neutral-400 hover:text-brand dark:text-neutral-500 dark:hover:text-brand-light underline-offset-2 hover:underline transition-colors"
          >
            {t('privacy.footerLink')}
          </button>
        </aside>
        </div>
      </div>
      </div>

      {/* Teknik Özellikler + Bileşenler pop-up'ı — sol simge şeridinden açılır */}
      <SpecsSection
        open={specsOpen}
        onClose={() => setSpecsOpen(false)}
        model={previewModel}
        cols={cols}
        rows={rows}
        sboxRedundancy={sboxRedundancy}
        hasMiniPc={hasMiniPc}
        screenType={screenType}
        isVideoWall={isVideoWall}
        ekranlar={raporEkranlari}
        /* Kiosk gövdesi seçiliyse hangi model: teklifle aynı kod. */
        kioskKod={kioskVar && surukleAktif ? kioskKod : null}
        toplam={tasarimToplami}
        preview={hwPreview}
        matchError={hwMatchMetni}
        campaignPreview={campaignQuote.preview}
        campaignRewardId={campaignQuote.rewardOptionId}
        onCampaignReward={campaignQuote.selectReward}
        campaignLoading={campaignQuote.loading}
        campaignLocked={campaignQuote.locked}
        confirmAcceptedRevision={confirmAcceptedRevision}
        onConfirmAcceptedRevision={setConfirmAcceptedRevision}
      />

      <ModelSelectModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        /* "Hangi modeli seçeceğinizi bilmiyorum" yardımı pencerenin içinde. */
        onWizard={() => {
          setModalOpen(false)
          setWizardOpen(true)
        }}
        cabinets={displayCabinets}
        onChoose={handleChoose}
      />


      {/* AR / kamera simülasyonu — tam ekran, yapılandırmanın üstünde */}
      <ArView
        open={arAcik && hasModel}
        onClose={() => setArAcik(false)}
        model={previewModel}
        cols={cols}
        rows={rows}
        /* Çoklu düzen kuruluysa kamerada da AYNI düzen çizilsin diye
           ekran listesi geçilir; tek ekranda null kalır. */
        screens={cokluAktif ? ekranSeridi : null}
        content={content}
        contentUrl={contentUrl}
        screenType={screenType}
        lYon={lYon}
        resolution={resolution}
        curveAmount={curveAmount}
        hideRegions={isVideoWall}
        /* Kamerada "Kaydet" denen kare rapora da girsin (bkz. kareKaydedildi) */
        onSaved={kareKaydedildi}
      />


      {/*
        AVM KORİDORU — fotoğraflı mekân.
        Ölçüler burada da uygulamanın kendi kabin ızgarasından geliyor;
        pencerede değiştirilenler doğrudan yapılandırmayı değiştirir.
      */}


      <RecommendationWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        cabinets={displayCabinets}
        onChoose={handleChoose}
        onOpenFullList={() => setModalOpen(true)}
      />

      {/* Gerçek 3D sahne — HDRI ışıklandırma, serbest kamera, GLB dışa aktarma ile
          WebXR/Scene Viewer/Quick Look AR. Yalnızca açıldığında yüklenir (lazy). */}
      {scene3dOpen && hasModel && (
        <Sahne3DKapi t={t} onClose={() => setScene3dOpen(false)} cizim={(Scene3D) => (
          <Scene3D
            open={scene3dOpen && hasModel}
            onClose={() => setScene3dOpen(false)}
            model={previewModel}
            cols={cols}
            rows={rows}
            content={content}
            contentUrl={contentUrl}
            /*
             * Ekran biçimi 3D'de de görünsün. Tek ekranda seçilen tip; çoklu
             * ekran kuruluysa listenin tamamı geçilir ve her ekran kendi
             * biçimiyle (düz / kavisli / iç L) yan yana çizilir.
             */
            screenType={screenType}
            lYon={lYon}
            curveAmount={curveAmount}
            /* Çoklu tasarımda bütün ekranlar (kendi fotoğrafım dâhil): 3D tasarımla aynı. */
            screens={ekranParcalari.length > 1 ? ekranSeridi : null}
            /* Küp gerçek kutu olarak çizilsin: birleşim tipi 3B'ye de gidiyor. */
            grupTipi={ekranParcalari.length > 1 ? grup?.tip || null : null}
            /* Tasarım ekranındaki bakış açısıyla açılıyor (3D = tasarım). */
            bakis={fotoYerlesim3d ? null : cokluAktif ? grupDonus : null}
            fotoYerlesim={fotoYerlesim3d}
            /*
             * ARKA PLAN 2D İLE AYNI.
             * Seçili mekânın kendi fotoğrafı varsa (AVM koridoru, şehir
             * meydanı) o; "Kendi fotoğrafım"da kullanıcının yüklediği.
             */
            sahneFoto={scene !== 'ozel' ? sahneBul(scene)?.dosya || null : null}
            kullaniciFoto={ozelSahne?.dosya || null}
            /* AR'de "Kaydet" denen kare de rapora girsin */
            onSaved={kareKaydedildi}
          />
        )} />
      )}

      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />

      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />

      <ChatHelp open={chatOpen} onClose={() => setChatOpen(false)} />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        tasarimEkraninaGec={PDF_IKI_GORUNUM ? pdfIcinTasarimEkrani : null}
        /* Mini PC kararı PDF penceresinde; cevap buraya dönüyor. */
        onMiniPc={setHasMiniPc}
        campaignPreview={campaignQuote.preview}
        campaignRewardId={campaignQuote.rewardOptionId}
        onCampaignReward={campaignQuote.selectReward}
        campaignLoading={campaignQuote.loading}
        campaignLocked={campaignQuote.locked}
        sourceQuoteId={sourceQuoteId}
        sourceQuoteStatus={sourceQuoteStatus}
        confirmAcceptedRevision={confirmAcceptedRevision}
        onConfirmAcceptedRevision={setConfirmAcceptedRevision}
        summary={{
          modelCode: selectedModel?.modelCode,
          // Rapordaki teknik özet (ağırlık, güç, ısı) modelin kendi
          // değerlerinden hesaplanıyor — kod tek başına yetmiyor.
          model: previewModel,
          width,
          height,
          cols,
          rows,
          screenType,
          resolution,
          /* Sayılan şeyin adı ürün tipinden türüyor (bkz. birimSozcugu). */
          productType: selectedModel?.productType ?? null,
          /* Ekranlar tek listeden; biri de olsa üçü de aynı yoldan geçsin. */
          screenMode: raporEkranlari.length > 1 ? 'multi' : 'single',
          screens: raporEkranlari,
          // Teknik özellik sayfası da aynı PDF'in içine giriyor; o sayfanın
          // ihtiyaç duyduğu iki alan yalnızca burada mevcut.
          /* Kiosk gövdesi seçiliyse hangi model: teklifte ürün kodu yazsın. */
          kioskKod: kioskVar && surukleAktif ? kioskKod : null,
          sboxRedundancy,
          hasMiniPc,
          isVideoWall,
          /* Kamerada ve AR'de kaydedilen kareler — her biri PDF'e ek sayfa olur.
             Rapora yalnızca görüntü gider; kaynak (kamera/AR) arayüzde,
             hangi karenin hangisinin yerine geçeceğini bilmek için tutuluyor. */
          arFotolar: arFotolar.map((k) => k.veri),
          /*
           * Tasarımın TAMAMI teklifle birlikte saklansın diye. Teklif kaydında
           * yalnızca özet vardı (model kodu, toplam sütun/satır, okunur bir
           * çoklu ekran cümlesi) ve tasarım geri açılamıyordu. Bu alan
           * "Tekliflerim → Düzenle"nin birebir çalışmasını sağlıyor.
           */
          tasarim: taslakOlustur({
            selectedModel, width, height, cols, rows, screenType,
            orientation, curveAmount, resolution, sboxRedundancy, hasMiniPc, scene,
            ekranlar: sabitEkranlar, content,
            /* Birleşim ve kimlikler olmadan teklif düzenlenirken düzen dağılıyor. */
            lSolCols, lYon, aktifEkranId, aktifSira, aktifDuvar, grup, icerikGruplari,
            sourceQuoteId, sourceQuoteStatus, sourceQuoteRevision,
            campaignId: campaignQuote.preview?.campaign?.id ?? null,
            rewardOptionId: campaignQuote.rewardOptionId,
            previousTierId: campaignQuote.preview?.tier?.id ?? null,
          }),
        }}
      />

      {/*
        TASLAK UYARISI — geri yüklemede tam olarak eski hâline dönülemediyse
        kullanıcı bunu bilmeli (model listeden kalkmış ya da yüklediği
        görsel/video geri gelememiş olabilir).
      */}
      {taslakUyari && (
        <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] inset-x-0 z-[70] flex justify-center px-4 pointer-events-none">
          <div className="pointer-events-auto max-w-md rounded-xl bg-neutral-900 text-white text-[13px] px-4 py-3 shadow-2xl flex items-start gap-3">
            <span className="flex-1">{taslakUyari}</span>
            <button
              type="button"
              onClick={() => setTaslakUyari(null)}
              className="text-white/60 hover:text-white font-semibold shrink-0"
            >
              {t('ar.close')}
            </button>
          </div>
        </div>
      )}

      {/*
        Yeni kare geldiğinde çıkan seçim. AR/kamera katmanlarının ÜSTÜNDE
        durmalı (onlar z-50/z-60), yoksa kullanıcı soruyu göremez.
        Dışına tıklamak kapatmaz: üç seçenekten biri bilinçli seçilmeli.
      */}
      {kareSorusu && (
        <div className="fixed inset-0 z-[90] bg-[#001334]/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#161a21] rounded-3xl p-6 sm:p-8 w-full max-w-md max-h-[92vh] overflow-y-auto shadow-2xl">
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100 text-center">
              {t('frame.title')}
            </h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 text-center mt-2">
              {t('frame.body')
                .replace('{n}', String(ayniTurKareler.length))
                .replace('{k}', t(kareSorusu.kaynak === 'ar' ? 'frame.kindAr' : kareSorusu.kaynak === 'foto' ? 'frame.kindFoto' : 'frame.kindCamera'))}
            </p>

            {/*
              RAPORDA HÂLİHAZIRDA NE VAR — kullanıcı "hangi kareler?" diye
              tahmin etmesin. Yeni kare hemen yanında duruyor ki karşılaştırıp
              karar verebilsin.
            */}
            <div className="mt-5">
              <p className="m-0 text-[11px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400 text-center">
                {t('frame.existing')}
              </p>
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                {ayniTurKareler.map((k, i) => (
                  <img
                    key={i}
                    src={k.veri}
                    alt=""
                    className="w-20 h-14 object-cover rounded-lg border border-neutral-200 dark:border-[#2c333f]"
                  />
                ))}
              </div>
            </div>

            {/* Hangi kareden söz edildiği görünsün diye küçük önizleme */}
            <div className="mt-5 flex justify-center">
              <figure className="w-40">
                <img
                  src={kareSorusu.veri}
                  alt=""
                  className="w-40 h-28 object-cover rounded-xl border border-neutral-200 dark:border-[#2c333f]"
                />
                <figcaption className="text-[11px] text-neutral-500 dark:text-neutral-400 text-center mt-1.5">
                  {t('frame.newLabel')}
                </figcaption>
              </figure>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => kareKarariVer('hepsi')}
                className="rounded-2xl bg-brand text-white text-left px-5 py-3.5 hover:bg-brand-dark"
              >
                <span className="block font-semibold">{t('frame.keepAll')}</span>
                <span className="block text-[12px] text-white/80 mt-0.5">{t('frame.keepAllNote')}</span>
              </button>
              <button
                type="button"
                onClick={() => kareKarariVer('yalniz')}
                className="rounded-2xl border border-neutral-300 dark:border-[#39414f] text-left px-5 py-3.5 hover:bg-neutral-50 dark:hover:bg-[#1b2029]"
              >
                <span className="block font-semibold text-neutral-800 dark:text-neutral-200">{t('frame.replace')}</span>
                <span className="block text-[12px] text-neutral-500 dark:text-neutral-400 mt-0.5">{t('frame.replaceNote')}</span>
              </button>
              <button
                type="button"
                onClick={() => kareKarariVer('ekleme')}
                className="rounded-2xl border border-neutral-300 dark:border-[#39414f] text-left px-5 py-3.5 hover:bg-neutral-50 dark:hover:bg-[#1b2029]"
              >
                <span className="block font-semibold text-neutral-800 dark:text-neutral-200">{t('frame.discard')}</span>
                <span className="block text-[12px] text-neutral-500 dark:text-neutral-400 mt-0.5">{t('frame.discardNote')}</span>
              </button>
            </div>

            {arFotolar.length > ayniTurKareler.length && (
              <p className="text-[12px] text-neutral-500 dark:text-neutral-400 text-center mt-4">
                {t('frame.otherKept')}
              </p>
            )}

            {arFotolar.length >= 6 && (
              <p className="text-[12px] text-neutral-500 dark:text-neutral-400 text-center mt-4">
                {t('frame.full')}
              </p>
            )}
          </div>
        </div>
      )}

      {/*
        ONAY KUTULARI — üçü de aynı bileşen.

        Tarayıcının kendi penceresi uygulamanın dışında duruyordu; yazı
        tipi, renk ve düğme dili onun. Hepsi artık uygulamanın parçası
        (bkz. Onay.jsx): dışına tıklamak, Esc ve "Vazgeç" aynı kapı.
      */}
      <Onay
        acik={resetConfirmOpen}
        baslik={t('reset.title')}
        metin={t('reset.body')}
        onayEtiketi={t('onay.sifirla')}
        vazgecEtiketi={t('onay.vazgec')}
        tehlike
        onOnay={resetAll}
        onVazgec={() => setResetConfirmOpen(false)}
      />

      <Onay
        acik={!!soru}
        baslik={soru?.baslik}
        metin={soru?.metin}
        onayEtiketi={soru?.onayEtiketi}
        vazgecEtiketi={t('onay.vazgec')}
        tehlike={!!soru?.tehlike}
        onOnay={() => {
          const yap = soru?.yap
          setSoru(null)
          yap?.()
        }}
        onVazgec={() => setSoru(null)}
      />

      <Onay
        acik={!!bilgi}
        baslik={t('onay.bilgi')}
        metin={bilgi || ''}
        onayEtiketi={t('common.ok')}
        bilgi
        onVazgec={() => setBilgi(null)}
      />
    </div>
  )
}

/**
 * KAVİS MİKTARI DENETİMİ.
 *
 * Hem tek ekranda hem ÇOKLU ekranda kullanılıyor. Önce yalnızca tek ekran
 * dalında duruyordu: çoklu düzende kavisli bir ekran seçildiğinde kavisi
 * ayarlayacak hiçbir denetim yoktu ve tasarım %60'a mahkûm kalıyordu.
 *
 * Değer TASARIMIN TAMAMI için tek: kavisli ekranların hepsi aynı kavisle
 * çiziliyor (2D önizleme, kamera ve 3D sahne aynı değeri okuyor). Çoklu
 * düzende bunu kullanıcıya da söylüyoruz.
 */
function KavisAyari({ t, deger, onChange, icbukey, coklu = false, genislikM = 0 }) {
  /*
   * ÇAP, KAVİSİN ASIL ÖLÇÜSÜ.
   *
   * Montajcı da müşteri de kavisi çapla konuşuyor ("3 m çapında"); yüzde
   * bizim iç ölçümüz. Bu yüzden çap doğrudan girilebiliyor ve yüzdeye
   * çevriliyor; kaydırıcı yerinde kalıyor, ikisi bağlı.
   */
  const cap = curveDiameterM(deger, icbukey, genislikM)
  /*
   * KURULABİLİR AÇILAR.
   *
   * Kabin kilitleri yüzünden toplam yay 32°'nin katı olmak zorunda; ara
   * değerler sahada kurulamıyor. Kaydırıcı artık bu duraklar arasında
   * geziyor, çap alanı da en yakın durağa oturuyor. Yüzde iç ölçümüz
   * olarak kalıyor ama kullanıcı artık açıyı seçiyor.
   */
  const acilar = kavisAciSecenekleri(icbukey)
  const aci = curveArcDegrees(deger, icbukey)
  let durak = 0
  acilar.forEach((a, i) => { if (Math.abs(a - aci) < Math.abs(acilar[durak] - aci)) durak = i })
  const acidanYuzde = (a) => Math.round(curveAmountForArc(a, icbukey))
  /* Açık olmayan bir değerle gelindiyse (eski kayıt, varsayılan) en yakın durağa çekiliyor. */
  useEffect(() => {
    const oturmus = kavisYuzdesiniOturt(deger, icbukey)
    if (oturmus !== deger) onChange(oturmus)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [icbukey])
  return (
    <div className="mt-2">
      <div className="flex items-center justify-between mb-1">
        {/* EKRAN TÜRÜ / BOYUT / İÇERİK başlıklarıyla birebir aynı stil. */}
        <span className="text-[12.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
          {t('screen.curveAmount')}
        </span>
        <span className="text-[12.5px] font-semibold text-brand">{acilar[durak]}°</span>
      </div>
      {/*
        KAYDIRICI YERİNE İKİ AÇI.

        Kurulabilir açılar 32°'nin katları; kaydırıcı iki durak arasında
        gidip geliyor, hangi değerde olduğunu da ayrı bir yazıdan okumak
        gerekiyordu. Düğmeler seçeneği doğrudan gösteriyor.
      */}
      <div className="grid grid-cols-2 gap-1.5">
        {/*
          DÜĞMELER LİSTEDEN GELİYOR, ELLE YAZILMIYOR.

          Seçenekler [32, 64] diye koda gömülüydü ama kurulabilir açılar
          kavis derinliğinden türüyor. İçe kavisin derinlik oranı farklı
          olduğu için listesi 58°'de bitiyordu: 64° düğmesi görünüyor,
          basınca çizim değişiyor, vurgu ve yazı 32°'de kalıyordu. İki
          tip artık aynı derinlik modelini kullanıyor (bkz. content.js)
          ve düğmeler o listeden doğuyor — bir daha ayrışamazlar.
        */}
        {acilar.filter((a) => a > 0).map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => onChange(acidanYuzde(a))}
            className={`rounded-md px-2 py-1.5 text-[12px] font-semibold transition-colors ${
              acilar[durak] === a
                ? 'bg-brand text-white'
                : 'border border-neutral-300 text-neutral-600 hover:border-brand hover:text-brand dark:border-[#39414f] dark:text-neutral-300'
            }`}
          >
            {a}°
          </button>
        ))}
      </div>
      {/*
        Yüzde tek başına anlamsız: "%60 kavis" kaç derece demek, kullanıcı
        bilemiyordu. Yüzde derinliği (sagitta) ölçer, açı ondan türer —
        karşılığını burada gösteriyoruz. Açı ekran boyutundan bağımsız, o
        yüzden kabin sayısı değişince de doğru kalır.
      */}
      <div className="mt-1 text-[13px] text-neutral-500 dark:text-neutral-400">
        {t('screen.curveArc')}: {acilar[durak]}° · {KAVIS_ACI_ADIMI}° {t('screen.curveStepNote')}
      </div>
      {coklu && (
        <div className="mt-1 text-[13px] text-neutral-500 dark:text-neutral-400">
          {t('screen.curveAllScreens')}
        </div>
      )}
    </div>
  )
}

/**
 * EKRAN NUMARASI ROZETLERİ.
 *
 * Her ekranın dörtgeninin ağırlık merkezine sırasını yazıyor. Tıklama
 * geçiyor (pointerEvents: none): altta duran ekranın kendi seçimi
 * engellenmesin.
 */
function EkranNumaralari({ ekranlar, aktifId }) {
  if (!Array.isArray(ekranlar) || ekranlar.length < 1) return null
  return (
    /*
     * ROZETLER EKRANLARIN ÜSTÜNDE.
     *
     * Katman zIndex 6 ile çiziliyordu; sabit ekranlar katmanı ise 13.
     * Yani kayıtlı bir ekranın rozeti KENDİ ekranının arkasında kalıyor
     * ve hiç görünmüyordu: iki ekranlı bir birleşimde yalnızca elde
     * duran ekranın numarası okunuyordu.
     */
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 14 }}>
      {ekranlar.map((e) => {
        const k = e.koseler
        if (!Array.isArray(k) || k.length !== 4) return null
        if (k.some((pt) => !Number.isFinite(pt?.x) || !Number.isFinite(pt?.y))) return null
        const x = k.reduce((a, pt) => a + pt.x, 0) / 4
        const y = k.reduce((a, pt) => a + pt.y, 0) / 4
        const acik = e.id === aktifId
        /*
         * KÜÇÜK EKRANIN ROZETİ EKRANIN ÜSTÜNDE.
         *
         * Rozet her zaman dörtgenin ORTASINDAYDI. Fotoğrafa gerçek
         * ölçüsüyle oturan 0,32 × 0,16 m'lik bir ekran tuvalde rozetten
         * küçük kalıyor ve numara ekranı tamamen kapatıyordu. Ekran
         * rozete yer vermiyorsa rozet küçülüp üst kenarın dışına çıkıyor.
         */
        const enPx = Math.min(
          Math.hypot(k[1].x - k[0].x, k[1].y - k[0].y),
          Math.hypot(k[2].x - k[3].x, k[2].y - k[3].y),
        )
        const boyPx = Math.min(
          Math.hypot(k[3].x - k[0].x, k[3].y - k[0].y),
          Math.hypot(k[2].x - k[1].x, k[2].y - k[1].y),
        )
        const cap = acik ? 30 : 24
        const sigmiyor = Math.min(enPx, boyPx) < cap * 1.35
        const kucukCap = 18
        const capSon = sigmiyor ? kucukCap : cap
        /* Üst kenarın ortası: rozet oraya, biraz da yukarı çıkıyor. */
        const ustX = (k[0].x + k[1].x) / 2
        const ustY = (k[0].y + k[1].y) / 2
        return (
          <span
            key={e.id ?? e.sira}
            style={{
              position: 'absolute',
              left: sigmiyor ? ustX : x,
              top: sigmiyor ? ustY - capSon * 0.75 : y,
              transform: 'translate(-50%, -50%)',
              width: capSon,
              height: capSon,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: sigmiyor ? 11 : acik ? 15 : 12.5,
              fontWeight: 700,
              color: '#ffffff',
              /* Ekranın dışına çıkan rozet fotoğrafın üstünde okunsun. */
              background: acik ? '#2962ad' : sigmiyor ? 'rgba(0,19,52,0.8)' : 'rgba(0,19,52,0.55)',
              boxShadow: acik ? '0 0 0 3px rgba(41,98,173,0.35)' : 'none',
            }}
          >
            {e.sira}
          </span>
        )
      })}
    </div>
  )
}

function ScreenThumb({ content, contentUrl, type }) {
  return (
    <div className="w-14 h-9 rounded-lg overflow-hidden border border-neutral-200 dark:border-[#2c333f] shrink-0 relative bg-neutral-900">
      {content === 'led' && <div className="absolute inset-0" style={{ backgroundImage: LED_GRADIENT }} />}
      {content === 'photo' && (
        <div style={{ position: 'absolute', inset: 0, backgroundImage: `url("${DEFAULT_CONTENT_SRC}")`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
      )}
      {content === 'upload' && contentUrl && <img src={contentUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />}
      {/*
        Video içerikte küçük önizleme VİDEONUN KENDİSİ — içerik seçicideki
        "Örnek video" karesiyle aynı davranış. Eskiden burada yeşil bir degrade
        duruyordu; ekranda video oynarken listede alakasız yeşil bir kare
        görünüyordu. Sessiz ve döngülü; ses ya da denetim yok.
      */}
      {videoSrcFor(content, contentUrl) && (
        <video
          src={videoSrcFor(content, contentUrl)}
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      {content === 'none' && <div className="absolute inset-0 bg-white dark:bg-[#161a21]" />}
      {content === 'led' && <div className="absolute inset-0" style={ledDotsStyle(3)} />}
      {type === 'lshape' && (
        <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-2" style={{ background: 'linear-gradient(90deg,transparent,rgba(0,0,0,0.45),transparent)' }} />
      )}
    </div>
  )
}

/* ---- Dil seçimi ---- */
/* Bayraklar satır içi SVG: dış dosya/emoji gerekmiyor (Windows'ta bayrak emojileri
   harf olarak görünüyor, bu yüzden çizildiler). */

function FlagTR() {
  return (
    <svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
      <rect width="60" height="40" fill="#E30A17" />
      <circle cx="23" cy="20" r="9" fill="#fff" />
      <circle cx="26.5" cy="20" r="7.2" fill="#E30A17" />
      <polygon
        fill="#fff"
        points="37,15.5 38.06,18.54 41.28,18.61 38.71,20.56 39.65,23.64 37,21.8 34.35,23.64 35.29,20.56 32.72,18.61 35.94,18.54"
      />
    </svg>
  )
}

function FlagGB() {
  return (
    <svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
      <rect width="60" height="40" fill="#012169" />
      <path d="M0,0 L60,40 M60,0 L0,40" stroke="#fff" strokeWidth="8" />
      <path d="M0,0 L60,40 M60,0 L0,40" stroke="#C8102E" strokeWidth="4" />
      <path d="M30,0 V40 M0,20 H60" stroke="#fff" strokeWidth="13" />
      <path d="M30,0 V40 M0,20 H60" stroke="#C8102E" strokeWidth="8" />
    </svg>
  )
}

function FlagSA() {
  return (
    <svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
      <rect width="60" height="40" fill="#165D31" />
      {/* Şehâdet yazısı yerine sade beyaz şerit + kılıç (yer tutucu gösterim) */}
      <rect x="12" y="14" width="36" height="3.2" rx="1.6" fill="#fff" />
      <rect x="12" y="20" width="30" height="2.4" rx="1.2" fill="#fff" />
      <path d="M12 27 H44" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M44 27 l4 -2.2 v4.4 z" fill="#fff" />
    </svg>
  )
}

function FlagDE() {
  return (
    <svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
      <rect width="60" height="13.34" fill="#000" />
      <rect y="13.33" width="60" height="13.34" fill="#DD0000" />
      <rect y="26.66" width="60" height="13.34" fill="#FFCE00" />
    </svg>
  )
}

/*
 * BİÇİM SİMGELERİ — sol paneldeki Biçim seçiminin küçük çizimleri. Renk
 * düğmenin yazı renginden (currentColor): seçilince mavi, karanlıkta açık.
 */
function BicimSimgesi({ tur }) {
  const a = { fill: 'currentColor' }
  const b = { fill: 'currentColor', fillOpacity: 0.55 }
  const c = { fill: 'currentColor', fillOpacity: 0.3 }
  const w = { fill: 'none', stroke: 'currentColor', strokeOpacity: 0.45 }
  return (
    <svg width="46" height="28" viewBox="0 0 46 28" aria-hidden="true">
      {tur === 'yan' && (<><rect x="3" y="7" width="19.5" height="14" rx="1.5" style={a} /><rect x="23.5" y="7" width="19.5" height="14" rx="1.5" style={a} /></>)}
      {tur === 'ust' && (<><rect x="11" y="2" width="24" height="11.5" rx="1.5" style={a} /><rect x="11" y="14.5" width="24" height="11.5" rx="1.5" style={a} /></>)}
      {tur === 'izgara' && (<><rect x="7" y="2" width="15.5" height="11.5" rx="1.5" style={a} /><rect x="23.5" y="2" width="15.5" height="11.5" rx="1.5" style={a} /><rect x="7" y="14.5" width="15.5" height="11.5" rx="1.5" style={a} /><rect x="23.5" y="14.5" width="15.5" height="11.5" rx="1.5" style={a} /></>)}
      {tur === 'l' && (<><rect x="4" y="7" width="22" height="15" rx="1.5" style={a} /><path d="M27 7 L41 3 L41 26 L27 22 Z" style={b} /></>)}
      {tur === 'u' && (<><path d="M3 3 L12 7 L12 22 L3 26 Z" style={b} /><rect x="13" y="7" width="20" height="15" rx="1.5" style={a} /><path d="M34 7 L43 3 L43 26 L34 22 Z" style={b} /></>)}
      {tur === 'kutu' && (<><path d="M23 1 L37 6 L23 11 L9 6 Z" style={c} /><path d="M9 7.2 L22.3 12 L22.3 27 L9 22.2 Z" style={a} /><path d="M23.7 12 L37 7.2 L37 22.2 L23.7 27 Z" style={b} /></>)}
      {tur === 'kose' && (<><path d="M2 1 L23 6 L23 27 L2 27 Z" style={w} /><path d="M23 6 L44 1 L44 27 L23 27 Z" style={w} /><path d="M8 9.5 L19 12 L19 20 L8 19.5 Z" style={a} /><path d="M27 12 L38 9.5 L38 19.5 L27 20 Z" style={b} /></>)}
    </svg>
  )
}

/* Rusya bayrağı: beyaz, mavi, kırmızı yatay şerit. */
function FlagRU() {
  return (
    <svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
      <rect width="60" height="13.34" fill="#fff" />
      <rect y="13.33" width="60" height="13.34" fill="#0039A6" />
      <rect y="26.66" width="60" height="13.34" fill="#D52B1E" />
    </svg>
  )
}

// Bayraklar dil kodlarıyla eşleştirilir; dil listesi i18n.js'ten gelir
const FLAGS = { tr: FlagTR, en: FlagGB, ar: FlagSA, de: FlagDE, ru: FlagRU }

function LanguageSelect({ value, onChange }) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  // Panel ekran dışına taşmasın diye konum düğmeye göre kıstırılarak hesaplanır
  const panelKonum = useAcilirKonum(ref, open, 170)
  const current = LANGUAGES.find((l) => l.code === value) || LANGUAGES[0]
  const CurrentFlag = FLAGS[current.code] || FlagTR

  // Dışarı tıklayınca kapat
  useEffect(() => {
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t('app.langLabel')}
        aria-expanded={open}
        className="h-9 pl-1.5 pr-2.5 rounded-full border border-neutral-300 dark:border-[#39414f] hover:border-brand flex items-center gap-1.5 transition-colors"
      >
        <span className="w-6 h-6 rounded-full overflow-hidden border border-neutral-200 dark:border-[#2c333f] block shrink-0">
          <CurrentFlag />
        </span>
        <span className="text-[12px] font-semibold text-neutral-700 dark:text-neutral-300 uppercase">{current.code}</span>
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="#64748b"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div style={panelKonum || undefined} className="absolute end-0 top-11 bg-white dark:bg-[#161a21] border border-neutral-200 dark:border-[#2c333f] rounded-lg shadow-lg py-1 z-50 min-w-[150px]">
          {LANGUAGES.map((l) => {
            const F = FLAGS[l.code] || FlagTR
            return (
              <button
                key={l.code}
                type="button"
                onClick={() => {
                  onChange(l.code)
                  setOpen(false)
                }}
                className={`flex items-center gap-2.5 w-full px-3 py-2 text-sm hover:bg-neutral-50 dark:hover:bg-[#1b2029] ${
                  l.code === value ? 'text-neutral-900 dark:text-neutral-100 font-medium' : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                <span className="w-6 h-6 rounded-full overflow-hidden border border-neutral-200 dark:border-[#2c333f] block shrink-0">
                  <F />
                </span>
                {l.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

/**
 * Panelin üstündeki adım çubuğu.
 * Model seçilmeden 2–4. adımlara geçilemez; tamamlanan adımlara tıklanarak dönülür.
 */
/**
 * Ayar grubu kartı. Düz liste yerine hafif çerçeveli kutu —
 * hangi ayarların bir arada olduğu görsel olarak belli olur.
 */
/**
 * Bölmeli düğme (segmented control) — radyo düğmelerinin yerine.
 * Seçili olan dolgulu; tarayıcının varsayılan radyo görünümünden uzak.
 */
function Segmented({ options, value, onChange, cols, buyuk = false }) {
  return (
    <div className={`grid gap-1.5 p-1 bg-neutral-100 dark:bg-[#222833] rounded-lg`} style={{ gridTemplateColumns: `repeat(${cols || options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={`py-1.5 px-2 rounded-md ${buyuk ? 'text-[15px]' : 'text-[12px]'} font-semibold transition-colors ${
            value === o.v
              ? 'btn-selected'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
          }`}
        >
          {o.l}
        </button>
      ))}
    </div>
  )
}

/*
 * PANELDE KAYDIRMA YOK — İÇERİK KÜÇÜLEREK SIĞIYOR.
 *
 * Panel bir ara kaydırılıyordu: yazı boyu sabit kalıyor ama uzun içerikte
 * (beş ekran, Açılı, Birleşimler açık) alt kısım görünmüyor, kullanıcı
 * tasarımın yarısını kaydırmadan göremiyordu. İki ayrı kaydırılan kutu
 * (sol ve sağ panel) aynı anda da kafa karıştırıyordu.
 *
 * Artık hiçbir şey gizlenmiyor ve hiçbir şey kaydırılmıyor: içerik sığmaz
 * olduğunda panelin TAMAMI (yazı, düğme, aralık) orantılı olarak
 * küçülüyor. Küçültme CSS 'zoom' ile: transform scale'in aksine zoom
 * yerleşimi yeniden hesaplıyor, yani panel darken genişliğin tamamını
 * kullanmaya devam ediyor, yanlarda boşluk kalmıyor.
 *
 * Ölçüm döngüye girmesin diye: içeriğin kendi yüksekliği (scrollHeight)
 * zoom'dan etkilenmiyor, kutunun yüksekliği ise etkileniyor; ikisi aynı
 * birime çevrilip karşılaştırılıyor ve değişim eşiğin altındaysa yeni
 * değer yazılmıyor.
 */
const SIGDIR_EN_AZ = 0.62
/* Ölçek bu adımlara oturuyor: komşu iki değer arasında gidip gelme olmuyor. */
const SIGDIR_ADIM = 0.02

/*
 * kaydir: küçültmek yerine KAYDIRILIYOR. Yöneticide Yatay/Dikey kutusu
 * paneli uzatıyor ve küçültme sınırında en alttaki bölüm görünmüyordu
 * (Rabia'nın isteği: yalnızca yöneticide kaydırılabilir olsun).
 */
function Sigdir({ children, className = '', sarmal = '', kaydir = false }) {
  const disRef = useRef(null)
  const icRef = useRef(null)
  const [olcek, setOlcek] = useState(1)
  const olcekRef = useRef(1)
  olcekRef.current = olcek
  const kaydirRef = useRef(kaydir)
  kaydirRef.current = kaydir
  /* Kaydırmaya geçince küçültme hemen kalkıyor. */
  useEffect(() => {
    if (kaydir) setOlcek(1)
  }, [kaydir])

  useEffect(() => {
    const dis = disRef.current
    const ic = icRef.current
    if (!dis || !ic) return undefined
    let sira = 0
    /* Son 1,5 saniyede uygulanmak istenen ölçekler (bkz. salınım kilidi). */
    let gecmis = []
    /*
     * TİTREME NEDEN OLUYORDU.
     *
     * Küçültme (zoom) yerleşimi yeniden hesaplıyor, yani içeriğin kendi
     * yüksekliği de değişiyor. Yeni yükseklikten hesaplanan ölçek bir tık
     * büyük çıkıyor, büyüyünce içerik yine taşıyor ve döngü iki değer
     * arasında salınıyordu — panel gözle görülür biçimde titriyordu.
     *
     * İki önlem: ölçek 0,02'lik adımlara OTURUYOR (aradaki küçük farklar
     * yeni bir çizime yol açmıyor) ve BÜYÜME isteksiz — küçülme hemen,
     * büyüme ancak belirgin bir boşluk varken (%6) oluyor. Ölçüm de
     * çizimden sonraya bırakılıyor (rAF), yoksa yarım kalmış yerleşim
     * okunuyordu.
     */
    const olc = () => {
      /* Dar ekranda (mobil) panel zaten alt alta akıyor: küçültme yok. */
      if (window.innerWidth < 1024 || kaydirRef.current) {
        if (olcekRef.current !== 1) setOlcek(1)
        return
      }
      const bos = dis.clientHeight
      const gerek = ic.scrollHeight
      if (!(bos > 0) || !(gerek > 0)) return
      /* 2 px pay: yuvarlama yüzünden son satır bir piksel taşıyordu. */
      const ham = Math.min(1, Math.max(SIGDIR_EN_AZ, (bos - 2) / gerek))
      const basamakli = Math.max(SIGDIR_EN_AZ, Math.floor(ham / SIGDIR_ADIM) * SIGDIR_ADIM)
      const simdi = olcekRef.current
      const kucul = basamakli < simdi - 1e-6
      const buyu = basamakli > simdi + 0.06
      if (!kucul && !buyu) return
      /*
       * SALINIM KİLİDİ.
       *
       * Basamaklama ve isteksiz büyüme çoğu durumda yetiyor; ama beşinci
       * ekran eklenince içerik iki basamak arasında kalıyor (küçülünce satır
       * sarması değişip yer açılıyor, büyüyünce yine taşıyor) ve panel
       * gözle görülür biçimde titriyordu. Kısa sürede dörtten çok değişim
       * olursa en KÜÇÜK ölçekte kilitleniyor: taşma olmayan taraf o.
       * Liste 1,5 saniyede eskiyor, yani gerçek bir değişiklikten sonra
       * panel yine kendini ayarlıyor.
       */
      const an = typeof performance === 'undefined' ? Date.now() : performance.now()
      gecmis = gecmis.filter((x) => an - x.t < 1500)
      gecmis.push({ t: an, v: basamakli })
      if (gecmis.length > 4) {
        const enKucuk = Math.min(...gecmis.map((x) => x.v))
        if (enKucuk < simdi - 1e-6) setOlcek(enKucuk)
        return
      }
      setOlcek(Math.min(1, basamakli))
    }
    const sonra = () => {
      cancelAnimationFrame(sira)
      sira = requestAnimationFrame(olc)
    }
    sonra()
    const izle = new ResizeObserver(sonra)
    izle.observe(dis)
    izle.observe(ic)
    window.addEventListener('resize', sonra)
    return () => {
      cancelAnimationFrame(sira)
      izle.disconnect()
      window.removeEventListener('resize', sonra)
    }
  }, [])

  return (
    <div
      ref={disRef}
      className={`flex-none lg:flex-1 lg:min-h-0 ${kaydir ? 'lg:overflow-y-auto' : 'lg:overflow-hidden'} ${sarmal}`}
      /*
       * KAYDIRMA DENEMESİ DE KALKIYOR.
       *
       * Çubuk çıkmıyordu ama bir öğeye odaklanınca tarayıcı kutuyu
       * kaydırmaya çalışıyor, panel birkaç piksel yukarı kayıp geri
       * geliyordu. İçerik zaten sığdığı için kaydıracak yer yok;
       * tarayıcıya da bunu söylüyoruz.
       */
      style={{ overscrollBehavior: 'contain' }}
    >
      <div ref={icRef} className={className} style={{ zoom: olcek < 1 ? olcek : undefined }}>
        {children}
      </div>
    </div>
  )
}


function Card({ title, children, className = '' }) {
  return (
    <div className={`border border-neutral-200 dark:border-[#2c333f] rounded-xl p-3.5 mb-3 ${className}`}>
      {title && (
        <div className="flex items-center gap-2 mb-3">
          <span className="w-1 h-3.5 rounded-full bg-brand shrink-0" />
          <h3 className="text-[11px] font-bold tracking-[0.09em] uppercase text-neutral-500 dark:text-neutral-400 m-0">
            {title}
          </h3>
        </div>
      )}
      {children}
    </div>
  )
}

/** Kart içindeki küçük alan etiketi — büyük harf, harf aralıklı. */
function FieldLabel({ children, muted = false }) {
  return (
    <span className={`text-[15px] font-semibold tracking-[0.06em] uppercase ${muted ? 'text-neutral-400 dark:text-neutral-500' : 'text-neutral-600 dark:text-neutral-400'}`}>
      {children}
    </span>
  )
}

/**
 * Üst çubuk düğmesi.
 *
 * : yazı hiç çizilmez, yalnızca simge kalır. Üst çubuk dar
 * ekranlarda sıkışıyordu; adı zaten simgesinden anlaşılan düğmelerde yazıyı
 * taşımak yer israfı. Ad, ipucu (title) ve ekran okuyucu etiketi olarak
 * duruyor — erişilebilirlik kaybı yok.
 */
/*
 * ÜST ÇUBUK DÜĞMESİ.
 *
 * "active" burada bir açık/kapalı durumu değil, düğmenin KULLANILABİLİR
 * olup olmadığı: hepsi model seçilmişken çalışıyor. Düğme kapalı görünümde
 * çiziliyordu ama gerçekten kapalı DEĞİLDİ; basınca hiçbir şey olmuyor ve
 * hiçbir şey de söylenmiyordu (kullanıcı "tepkisiz kalıyor" diye bildirdi).
 * Artık gerçekten kapalı ve sebebini yazıyor.
 */
/*
 * HAVUZ ÖĞESİNİN KÜÇÜK ÖNİZLEMESİ.
 *
 * Hem havuz karelerinde hem ekran satırlarında aynı görünüm kullanılıyor;
 * ikisi birbirinden ayrı düşmesin diye tek yerde.
 *
 * Kapsayıcı konumlandırmayı kendi yapıyor (relative + overflow-hidden);
 * burası yalnızca içini dolduruyor.
 */
/**
 * DAR PANELDE DE TAM GÖRÜNEN SAYI KUTUSU.
 *
 * Etiket üstte, altında eksi–sayı–artı. Düğmeler sabit boyda, sayı
 * aradaki esnek alanda: kutu ne kadar daralırsa daralsın düğmeler
 * kırpılmıyor. (Stepper daraldıkça etiketle bitişip + düğmesini dışarı
 * düşürüyordu.)
 */
/*
 * `etiketUstte`: etiket denetimin ÜSTÜNDE duruyor.
 *
 * Duvar satırında genişlik ve yükseklik yan yana; etiketler denetimlerin
 * yanında dururken ikisi tek satıra sığmıyor, sayı kutusu birkaç piksele
 * iniyor ve değer kırpılıyordu. Etiket üste alınınca hücre daralıyor,
 * yazı boyutu küçülmeden ikisi yan yana sığıyor.
 */
/*
 * ETİKET SARMALI BİLEŞENİN DIŞINDA.
 *
 * Bu sarmal SayiKutusu'nun İÇİNDE tanımlıydı: her çizimde yeni bir bileşen
 * türü doğuyor, React de eskisini söküp yenisini kuruyordu. Yani kutuya
 * yazılan her karakterde <input> DOM'dan çıkıp yeniden doğuyor, odak
 * kayboluyordu: ardından basılan Enter kutuya hiç ulaşmıyor, odak da hiç
 * çıkmadığı için değer UYGULANMIYORDU — kutuda "3" yazarken duvar 1,00
 * kalıyordu. Dışarı alındı: kutu artık aynı kutu olarak kalıyor.
 */
function KutuSarmali({ etiket, etiketUstte, sik, children }) {
  if (etiketUstte) {
    return (
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[13.5px] text-neutral-600 dark:text-neutral-300">{etiket}</span>
        <span className="flex min-w-0 items-center gap-1">{children}</span>
      </span>
    )
  }
  return (
    <span className={`flex min-w-0 items-center ${sik ? 'gap-0.5' : 'gap-1'}`}>
      <span
        className={`shrink-0 text-neutral-600 dark:text-neutral-300 ${sik ? 'text-[12px]' : 'text-[13.5px]'}`}
      >
        {etiket}
      </span>
      {children}
    </span>
  )
}

/*
 * altIpucu / ustIpucu: düğme sınıra dayanıp pasifleştiğinde SEBEBİ.
 * Pasif <button> fare olaylarını almadığı için title kabına konuyor.
 */
function SayiKutusu({ etiket, deger, onChange, min = 1, max = 99, adim = 1, birim = null, etiketUstte = false, sik = false, onAltSinir = null, altIpucu = null, ustIpucu = null, ondalik = false }) {
  const sarmala = (govde, ipucu, pasif) =>
    pasif && ipucu ? (
      <span title={ipucu} className="flex shrink-0">
        {govde}
      </span>
    ) : (
      govde
    )
  const [taslak, setTaslak] = useState(null)
  const dugme =
    (sik ? 'h-8 w-7 lg:h-[22px] lg:w-[17px] ' : 'h-9 w-9 lg:h-6 lg:w-6 ') +
    'shrink-0 rounded border border-neutral-300 text-[15px] leading-none text-neutral-700 transition-colors enabled:hover:border-brand enabled:hover:text-brand disabled:opacity-35 dark:border-[#39414f] dark:text-neutral-200'
  /* Ondalık adımda kayan nokta kalıntısı kalmasın (0,1+0,2). */
  const yuvarla = (v) => Number(v.toFixed(2))
  /*
   * DEĞER ELLE DE YAZILABİLİYOR.
   *
   * Yazarken değer serbest (kutu boşaltılabiliyor); sınırlara ancak odaktan
   * çıkınca çekiliyor, yoksa "3" yazarken sayı anında en küçük değere düşer.
   */
  /* Kutu her zaman ÇİZİLEN değeri gösteriyor; dile göre nokta ya da virgül. */
  const bicim = (v) =>
    ondalik ? (Number(v) || 0).toFixed(2).replace('.', ',') : adim < 1 ? sayiYaz(v || 0, 2) : String(v ?? '')
  /* Virgül de nokta da kabul: kullanıcı hangisini yazarsa. */
  const sayiya = (m) => Number(String(m).replace(',', '.'))
  /*
   * SINIRIN ALTI SESSİZCE DÜZELTİLMİYOR.
   *
   * Küçük bir değer en küçük değere çekiliyordu: kullanıcı 1 yazıyor,
   * kutuda bambaşka bir sayı beliriyor ve neden olduğu yazmıyordu. Artık
   * değer OLDUĞU GİBİ kalıyor, kutu eski değerine dönüyor ve altında en az
   * ne olabileceği yazıyor (bkz. duvarUyari).
   */
  const bitir = () => {
    if (taslak == null) return
    const v = sayiya(taslak)
    const bos = taslak.trim() === ''
    setTaslak(null)
    if (!Number.isFinite(v) || bos) return
    /*
     * SINIRIN ALTI YAZILINCA EN KÜÇÜK DEĞER GİRİLİYOR (Rabia'nın isteği).
     * Kutu eski değerine dönüyordu; kullanıcı uyarıdaki sayıyı elle
     * yazmak zorunda kalıyordu. Artık o sayı kendiliğinden giriliyor,
     * uyarı da neden o sayı olduğunu söylemek için duruyor. Sıra önemli:
     * onChange uyarıyı siliyor, uyarı ondan SONRA yazılıyor.
     */
    if (v < min - 1e-9) {
      /* Yukarı yuvarlanıyor: 3,843 → 3,85; aşağı yuvarlanırsa yine sığmaz. */
      onChange(Math.ceil(min * 100 - 1e-6) / 100)
      onAltSinir?.(min)
      return
    }
    onAltSinir?.(null)
    onChange(yuvarla(Math.min(max, v)))
  }
  return (
    <KutuSarmali etiket={etiket} etiketUstte={etiketUstte} sik={sik}>
      {sarmala(
        <button
          type="button"
          aria-label="−"
          onClick={() => onChange(Math.max(min, yuvarla((Number(deger) || 0) - adim)))}
          disabled={(Number(deger) || 0) <= min}
          className={dugme}
        >
          −
        </button>,
        altIpucu,
        (Number(deger) || 0) <= min,
      )}
      <input
        type="text"
        inputMode="decimal"
        value={taslak ?? bicim(deger)}
        onChange={(e) => setTaslak(e.target.value)}
        onBlur={bitir}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') setTaslak(null)
        }}
        onFocus={(e) => e.currentTarget.select()}
        aria-label={etiket}
        className={`min-w-0 rounded border border-neutral-200 bg-transparent px-0.5 text-center font-semibold tabular-nums text-neutral-800 outline-none transition-colors hover:border-neutral-300 focus:border-brand dark:border-[#2c333f] dark:text-neutral-100 dark:hover:border-[#39414f] ${
          sik
            ? 'w-[3rem] shrink-0 text-[16px] lg:w-[2.2rem] lg:text-[13px] lg:border-transparent'
            : 'w-[3.6rem] text-[16px] lg:w-[3.4rem] lg:text-[14.5px] lg:border-transparent'
        }`}
      />
      {sarmala(
        <button
          type="button"
          aria-label="+"
          onClick={() => onChange(Math.min(max, yuvarla((Number(deger) || 0) + adim)))}
          disabled={(Number(deger) || 0) >= max}
          className={dugme}
        >
          +
        </button>,
        ustIpucu,
        (Number(deger) || 0) >= max,
      )}
      {birim && (
        <span
          className={`shrink-0 text-neutral-500 dark:text-neutral-400 ${sik ? 'text-[12px]' : 'text-[13px]'}`}
        >
          {birim}
        </span>
      )}
    </KutuSarmali>
  )
}

/* Ekran satırlarındaki iki küçük ikon — ayrı bileşen, iki yerde kullanılıyor. */
function CopKutusu() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 7V5h6v2" />
      <path d="M6.5 7l1 13h9l1-13" />
    </svg>
  )
}

function Kalem() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20h4l10-10-4-4L4 16v4z" />
      <path d="M13.5 6.5l4 4" />
    </svg>
  )
}

/*
 * KÜÇÜK RESİMDE VİDEO DEĞİL, İLK KARESİ.
 *
 * Her kutucuk kendi <video> öğesini kuruyordu: beş ekran kartı, beş
 * yerleşim çipi ve içerik havuzuyla birlikte on bir video. Tarayıcının
 * aynı anda çözebildiği video sayısı sınırlı — kutucukların çoğu hiç
 * başlamıyor (boş görünüyor), tasarımdaki video da kasıyor ve ekranlar
 * birbirinden kayıyordu.
 *
 * Kutucuk artık ilk kareyi gösteriyor: kare bir kez çizilip veri adresi
 * olarak saklanıyor, aynı kaynağı kullanan bütün kutucuklar onu
 * paylaşıyor. Kod çözücüler tasarımın kendisine kalıyor.
 */
const videoKareleri = new Map()

function videoIlkKaresi(src) {
  if (videoKareleri.has(src)) return Promise.resolve(videoKareleri.get(src))
  const bekleyen = new Promise((coz) => {
    const v = document.createElement('video')
    v.muted = true
    v.playsInline = true
    v.preload = 'auto'
    const bitir = (deger) => {
      /* Kare alındı: öğe bırakılıyor, kod çözücü boşa tutulmasın. */
      v.removeAttribute('src')
      v.load()
      videoKareleri.set(src, deger)
      coz(deger)
    }
    v.addEventListener(
      'loadeddata',
      () => {
        try {
          const tuval = document.createElement('canvas')
          const oran = v.videoHeight ? v.videoWidth / v.videoHeight : 16 / 9
          tuval.width = 320
          tuval.height = Math.max(1, Math.round(320 / (oran || 16 / 9)))
          tuval.getContext('2d').drawImage(v, 0, 0, tuval.width, tuval.height)
          bitir(tuval.toDataURL('image/jpeg', 0.72))
        } catch {
          bitir(null)
        }
      },
      { once: true },
    )
    v.addEventListener('error', () => bitir(null), { once: true })
    v.src = src
  })
  videoKareleri.set(src, bekleyen)
  return bekleyen
}

function useVideoKaresi(src) {
  const [kare, setKare] = useState(() => {
    const hazir = src ? videoKareleri.get(src) : null
    return typeof hazir === 'string' ? hazir : null
  })
  useEffect(() => {
    if (!src) {
      setKare(null)
      return undefined
    }
    const hazir = videoKareleri.get(src)
    if (typeof hazir === 'string') {
      setKare(hazir)
      return undefined
    }
    let iptal = false
    videoIlkKaresi(src).then((d) => {
      if (!iptal) setKare(d)
    })
    return () => {
      iptal = true
    }
  }, [src])
  return kare
}

/*
 * KÜPÜN ÜST YÜZÜ — KUTUCUKTA DA DÖRT ÜÇGEN.
 *
 * Beşinci ekranın kutucuğu kapakta GERÇEKTEN görüneni göstersin diye
 * çizimdeki kompozisyonun aynısını kuruyor: köşegenlerle dört üçgen, her
 * üçgen altındaki yan yüzün devamı. Üçgenlerin yeri ve yönü Kup2D'deki
 * `ucgenler` ile birebir aynı — ikisi ayrışırsa kutucuk yine çizimden
 * başka bir şey gösterir.
 */
function IcerikOnizleme({ oge, dilim = null, oynatImi = false }) {
  /* Kanca koşulsuz çağrılıyor: öğe yokken de sıra bozulmasın. */
  const videoKaresiCanli = useVideoKaresi(oge?.tip === 'video' && !oge.kapak ? oge.url : null)
  /* Örnek videonun sabit küçük resmi varsa o (ilk karesi karanlık). */
  const videoKaresi = oge?.kapak || videoKaresiCanli
  if (!oge) return null
  /*
   * DİLİM YÜZDEYLE: kutunun kaç piksel olduğunu bilmeye gerek kalmıyor.
   * Görsel kutunun sw katı büyütülüyor; CSS'te yüzdeli konum "kutu eksi
   * görsel" farkına oranlandığı için kayma sx/(sw-1) oluyor.
   */
  const dilimStili = dilim
    ? {
        backgroundSize: `${(dilim.sw || 1) * 100}% ${(dilim.sh || 1) * 100}%`,
        backgroundPosition: `${dilim.sw > 1 ? (dilim.sx / (dilim.sw - 1)) * 100 : 0}% ${
          dilim.sh > 1 ? (dilim.sy / (dilim.sh - 1)) * 100 : 0
        }%`,
      }
    : null
  if (oge.id === 'led')
    return (
      <>
        <div style={{ position: 'absolute', inset: 0, backgroundImage: LED_GRADIENT }} />
        <div style={{ position: 'absolute', inset: 0, ...ledDotsStyle(3) }} />
      </>
    )
  if (oge.tip === 'bos')
    return <div style={{ position: 'absolute', inset: 0, background: '#ffffff' }} />
  if (oge.tip === 'video')
    return (
      <>
        {/*
          VİDEO DA KENDİ DİLİMİNİ GÖSTERİYOR.

          Görselde dilim uygulanıyor, videoda uygulanmıyordu: aynı kutuda
          görsel kendi parçasını, video tamamını gösteriyordu. İlk kare de
          görsel gibi dilimleniyor (bkz. dilimStili).
        */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: '#0a0a0a',
            ...(videoKaresi
              ? {
                  backgroundImage: `url("${videoKaresi}")`,
                  backgroundSize: '100% 100%',
                  backgroundPosition: 'center',
                  ...(dilimStili || {}),
                }
              : null),
          }}
        />
        {oynatImi && (
          <span className="absolute inset-0 flex items-center justify-center">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="#ffffff" style={{ filter: 'drop-shadow(0 0 2px rgba(0,0,0,.7))' }}>
              <polygon points="8 5 19 12 8 19" />
            </svg>
          </span>
        )}
      </>
    )
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: `url("${oge.url}")`,
        /* Kutuyu tam dolduruyor: çizimdeki kuralla aynı (kırpma yok). */
        backgroundSize: '100% 100%',
        backgroundPosition: 'center',
        ...(dilimStili || {}),
      }}
    />
  )
}

/*
 * AÇIK/KAPALI DÜĞMEDE GENİŞLİK SABİT (esEtiket).
 *
 * "Ölçüleri gizle" basılınca yazı "Ölçüleri göster"e dönüyor; iki yazı aynı
 * uzunlukta olmadığı için şerit bir durumda sığıyor, ötekinde sığmayıp alt
 * satıra sarıyordu (ADMİN aşağı kayıyordu). esEtiket ÖTEKİ durumun yazısı:
 * ikisi aynı hücreye konup görünmeyeni yer kaplıyor, yani düğme her zaman
 * UZUN yazının eninde duruyor ve basmak şeridin düzenini değiştirmiyor.
 */
function IconButton({ children, label, active, onClick, sadeceIkon = false, pasifNot = null, esEtiket = null, yazi = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={active === false}
      title={active === false && pasifNot ? pasifNot : label}
      aria-label={label}
      /* Dar masaüstünde yazılar ancak bu sıkı ölçülerle tek satıra sığıyor; 2xl'de rahatlıyor. */
      className={`arac-dugme h-9 rounded-full px-2 2xl:pl-2.5 2xl:pr-3 inline-flex items-center gap-1 2xl:gap-1.5 text-[11.5px] 2xl:text-[12px] font-semibold whitespace-nowrap transition-colors shrink-0 ${
        active
          ? 'btn-selected'
          : 'border border-neutral-300 dark:border-[#39414f] text-neutral-400 dark:text-neutral-500 cursor-not-allowed'
      }`}
    >
      <span className="shrink-0 flex items-center justify-center">{children}</span>
      {/* Yatay telefonda da görünür (bkz. .arac-etiket). */}
      {/*
        YAZILAR GERİ GELDİ.

        Yazılar yalnızca 1700 px'ten itibaren açılıyordu; sıradan bir dizüstü
        ekranında (1366–1536) şerit dokuz anlamsız ikondan ibaret kalıyordu.
        Yazılar 1180 px'ten itibaren açık; şerit sığmazsa alt satıra inmiyor,
        kendi içinde yatay kayıyor (bkz. arac-serit, index.css).
      */}
      {!sadeceIkon && (
        <span className={`arac-etiket ${yazi ? 'inline' : 'hidden'}`}>
          {/*
            Öteki yazı sözde öğeye (::after) konuyor: yer kaplıyor ama
            düğmenin metnine karışmıyor — aria-label, title ve testler
            hâlâ tek bir yazı görüyor (bkz. index.css .vds-esli).
          */}
          {esEtiket ? (
            <span className="vds-esli" data-es={esEtiket}>
              <span>{label}</span>
            </span>
          ) : (
            label
          )}
        </span>
      )}
    </button>
  )
}

function Stepper({ value, onChange, min = 0, max = Infinity, step = 1, decimals = 0 }) {
  // draft: kullanıcı yazarken kutunun tamamen boşaltılabilmesi için geçici metin.
  // null iken gerçek değer gösterilir; odaktan çıkınca sınırlara kırpılır.
  const [draft, setDraft] = useState(null)
  const v = Number(value) || 0
  const atMin = v <= min
  const atMax = v >= max
  // Ondalık işlemlerde kayan nokta hatasını önlemek için yuvarla (0,1+0,2 = 0,30000000004)
  const round = (n) => Number(n.toFixed(decimals))
  const EPS = 1e-9
  // Adım tam sayıysa butonlar TAM SAYIYA oturtur: 4,5 → (+) 5 → (+) 6, (−) 4.
  // Klavyeden ondalık yazmak serbest; yalnızca +/- butonları tam sayıya çeker.
  const dec = () => {
    if (atMin) return
    const next = Number.isInteger(step) ? Math.ceil(v - EPS) - step : v - step
    onChange(round(Math.max(min, next)))
  }
  const inc = () => {
    if (atMax) return
    const next = Number.isInteger(step) ? Math.floor(v + EPS) + step : v + step
    onChange(round(Math.min(max, next)))
  }

  /*
   * VİRGÜL DE ONDALIK AYIRACI.
   *
   * Alan type="number" idi ve tarayıcı virgüllü yazımı geçersiz sayıp
   * değeri boşaltıyordu; odaktan çıkınca da boş değer EN KÜÇÜK sınıra
   * düşüyordu. Kullanıcının gördüğü "virgüllü sayıyı kabul etmiyor,
   * yuvarlıyor" tam olarak buydu — yuvarlama değil, sıfırlamaydı.
   *
   * Alan artık metin; sayıya çevirirken virgül noktaya dönüyor. Telefonda
   * sayı tuş takımı yine açılıyor (inputMode="decimal").
   */
  const sayiya = (metin) => Number(String(metin).replace(',', '.'))
  const handleChange = (e) => {
    const t = e.target.value
    setDraft(t)
    if (t === '') return // boş bırakmaya izin ver; kırpma odaktan çıkınca
    const n = sayiya(t)
    if (!Number.isNaN(n)) onChange(Math.min(max, n))
  }
  const handleBlur = () => {
    const n = sayiya(draft)
    if (draft === '' || draft === null || Number.isNaN(n)) onChange(min)
    else onChange(round(Math.min(max, Math.max(min, n))))
    setDraft(null)
  }

  return (
    <div className="flex items-stretch text-neutral-500 dark:text-neutral-400">
      <button
        type="button"
        onClick={dec}
        disabled={atMin}
        className={`w-9 h-9 border border-neutral-200 dark:border-[#2c333f] rounded-l-md flex items-center justify-center ${
          atMin ? 'text-neutral-300 cursor-not-allowed' : 'hover:bg-neutral-50 dark:hover:bg-[#1b2029]'
        }`}
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <line x1="6" y1="12" x2="18" y2="12" />
        </svg>
      </button>
      <input
        type="text"
        inputMode="decimal"
        value={draft !== null ? draft : value}
        onChange={handleChange}
        onBlur={handleBlur}
        className="w-16 h-9 border-y border-neutral-200 dark:border-[#2c333f] text-center text-[16px] text-neutral-700 dark:text-neutral-300 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        type="button"
        onClick={inc}
        disabled={atMax}
        className={`w-9 h-9 border border-neutral-200 dark:border-[#2c333f] rounded-r-lg flex items-center justify-center ${
          atMax ? 'text-neutral-300 cursor-not-allowed' : 'hover:bg-neutral-50 dark:hover:bg-[#1b2029]'
        }`}
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <line x1="12" y1="6" x2="12" y2="18" />
          <line x1="6" y1="12" x2="18" y2="12" />
        </svg>
      </button>
    </div>
  )
}

export default App

/*
 * PERSPEKTİF AYARLARI — kaydırıcı + yazılabilen sayı.
 * Adımlar tam sayı (0° ve %100 kolayca tutturuluyor); satıra çift
 * tıklayınca o ayar sıfırlanıyor. Boyutun yanında tasarımın gerçek ölçüsü.
 */
function PerspSatiri({ etiket, deger, min, max, birim, onDegis, onSifirla, arac, ek = null }) {
  const { t } = useLang()
  const [taslak, setTaslak] = useState(null)
  const bitir = () => {
    if (taslak == null) return
    const v = Number(String(taslak).replace(',', '.').replace(/[%°\s]/g, ''))
    setTaslak(null)
    if (String(taslak).trim() !== '' && Number.isFinite(v)) onDegis(Math.round(Math.min(max, Math.max(min, v))))
  }
  const kutu = arac
    ? 'w-9 rounded border border-white/40 bg-black/30 px-0.5 py-0 text-center text-[11px] text-white outline-none focus:border-white'
    : 'w-11 rounded border border-neutral-300 bg-white px-1 py-0.5 text-center text-[12px] text-neutral-800 outline-none focus:border-brand dark:border-[#39414f] dark:bg-[#1b2029] dark:text-neutral-100'
  const yuzde = birim === '%'
  return (
    <div
      onDoubleClick={onSifirla}
      title={t('persp.ciftTikla')}
      className={`flex min-w-0 items-center ${arac ? 'gap-1 text-[11px] leading-tight' : 'mb-1 gap-2 text-[12.5px] text-neutral-600 dark:text-neutral-300'}`}
    >
      <span className={`shrink-0 ${arac ? 'w-[58px] whitespace-normal break-words' : 'w-[92px]'}`}>{etiket}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={deger}
        onChange={(ev) => onDegis(Number(ev.target.value))}
        className={`min-w-0 flex-1 ${arac ? 'h-5 accent-white' : 'accent-[#2563eb]'}`}
      />
      <span className="flex shrink-0 items-center gap-0.5 tabular-nums">
        {yuzde && <span>%</span>}
        <input
          value={taslak ?? String(deger)}
          inputMode="numeric"
          onFocus={(ev) => ev.currentTarget.select()}
          onChange={(ev) => setTaslak(ev.target.value)}
          onBlur={bitir}
          onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.blur() }}
          className={kutu}
        />
        {!yuzde && <span>{birim}</span>}
        {ek}
      </span>
    </div>
  )
}

function PerspAyarlari({ t, yer3d, setYer3d, refEgimDerece = 0, tasarimWm = 0, tasarimHm = 0, arac = false }) {
  const deger = (k) => (k === 'olcek' ? Math.round((Number(yer3d?.olcek) || 1) * 100) : Math.round(Number(yer3d?.[k]) || 0))
  const ata = (k, n) => setYer3d((y) => ({ ...y, [k]: k === 'olcek' ? n / 100 : n }))
  const varsayilan = { yaw: 0, egim: 0, donme: Math.round(Number(refEgimDerece) || 0), olcek: 100 }
  const olcek = deger('olcek') / 100
  const enCm = Math.round(tasarimWm * 100 * olcek)
  const boyCm = Math.round(tasarimHm * 100 * olcek)
  const satirlar = [
    { k: 'yaw', e: t('persp.yaw'), min: -80, max: 80, b: '°' },
    { k: 'egim', e: t('persp.egim'), min: -35, max: 55, b: '°' },
    { k: 'donme', e: t('persp.donme'), min: -45, max: 45, b: '°' },
    { k: 'olcek', e: t('persp.olcek'), min: 20, max: 300, b: '%' },
  ]
  return (
    <div className={arac ? 'grid grid-cols-2 gap-x-3 gap-y-0.5' : ''}>
      {satirlar.map((x) => (
        <PerspSatiri
          key={x.k}
          etiket={x.e}
          deger={deger(x.k)}
          min={x.min}
          max={x.max}
          birim={x.b}
          arac={arac}
          onDegis={(n) => ata(x.k, n)}
          onSifirla={() => ata(x.k, varsayilan[x.k])}
        />
      ))}
      {tasarimWm > 0 && tasarimHm > 0 && (
        <div className={arac ? 'col-span-2 text-right text-[10.5px] tabular-nums text-white/85' : 'mb-1 text-right text-[12px] tabular-nums text-neutral-500 dark:text-neutral-400'}>
          {t('persp.olcek')}: %{deger('olcek')} · {enCm} × {boyCm} cm
        </div>
      )}
    </div>
  )
}
