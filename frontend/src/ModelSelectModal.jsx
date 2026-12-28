import { useEffect, useMemo, useState } from 'react'
import { useGovdeKilidi } from './hooks/useGovdeKilidi.js'
import { useLang } from './useLang.js'
import { translateOption } from './i18n.js'
import { baseViewingDistance } from './viewingDistance.js'
import ProductTypeBadge from './ProductTypeBadge.jsx'
import { normalizeProductType, PRODUCT_TYPES } from './productType.js'
import { mmYazi } from './birim.js'
import { KIOSK_MODELLERI, kioskModeli, kioskOlcusu } from './kioskModelleri.js'
import { KioskSimge } from './KioskGovde.jsx'

/**
 * Model seçme pop-up'ı ("Yapılandırma için bir model seçin").
 *
 * Filtre alt menüleri Samsung'daki gerçek değerlerle dolduruldu.
 *  - field'ı olanlar (pitch/brightness/distance) tabloyu ARALIK bazlı GERÇEKTEN filtreler.
 *  - field'ı olmayan kategorik filtreler demo veride nitelik olmadığı için tabloyu daraltmaz
 *    (gerçek ürün nitelikleri eklendiğinde çalışır).
 *  - option.info=true olan seçeneklerde (?) bilgi butonu var; tooltip metni sonra girilecek.
 */

const TAB_META = {
  led: {
    labelKey: 'msm.tabLed',
    columnKeys: [
      'col.modelName',
      'col.pitch',
      'col.maxBrightness',
      'col.dimensions',
      'col.refreshRate',
      'col.viewingDistance',
      'col.compare',
    ],
    /* Ad sütunu geniş: uzun model adları iki harfte kesilmesin. */
    grid: 'minmax(160px,2fr) 0.8fr 1.5fr 1.9fr 1fr 1.3fr 0.9fr',
  },
  videowall: {
    labelKey: 'msm.tabVideowall',
    columnKeys: ['col.modelName', 'col.size', 'col.bezel', 'col.maxBrightness', 'col.dimensions', 'col.compare'],
    grid: 'minmax(160px,2fr) 0.8fr 1.4fr 1.2fr 1.9fr 0.9fr',
  },
  /*
   * KİOSK BİR TASARIM DEĞİL, BİTMİŞ ÜRÜN.
   *
   * Öteki iki sekme kabin seçtiriyor; kullanıcı sonra ondan bir ekran
   * KURUYOR (sütun, satır, birleşim). Kiosk öyle değil: gövdesi, ekranı
   * ve ölçüsü fabrikada belli. Bu yüzden burada tablo değil KART var ve
   * sütun tanımı yok — tablo bloğu bu sekmede hiç çizilmiyor.
   */
  kiosk: {
    labelKey: 'msm.tabKiosk',
    kart: true,
  },
}

// Model listesinde ekran yapılandırması yok; modelin KENDİ mesafesi gösterilir.
// Ekran boyutuna göre değişen değer tuvalde ve Teknik Özellikler'de görünür.
/* İzleme mesafesi cm olarak gösteriliyor. */
const viewingDistance = (c) => Math.round((Number(baseViewingDistance(c)) || 0) * 100)

// Bir seçenek: string veya { l, info, min, max }
const optLabel = (o) => (typeof o === 'string' ? o : o.l)


function buildFilters(tab) {
  if (tab === 'videowall') {
    return [
      {
        label: 'Boyut',
        labelKey: 'col.size',
        field: 'size',
        options: [
          { l: '46"', min: 46, max: 47 },
          { l: '55"', min: 55, max: 56 },
        ],
      },
      {
        label: 'Çerçeveden çerçeveye',
        labelKey: 'col.bezel',
        field: 'bezel',
        options: [
          { l: '0.0 ~ 1.0', min: 0, max: 1 },
          { l: '1.0 ~ 2.0', min: 1, max: 2 },
          { l: '2.0 ~ 3.0', min: 2, max: 3 },
          { l: '3.0 ~ 4.0', min: 3, max: 4 },
        ],
      },
      {
        label: 'Panel Parlaklığı',
        labelKey: 'f.panelBrightness',
        field: 'brightness',
        options: [
          { l: '500', min: 500, max: 501 },
          { l: '700', min: 700, max: 701 },
        ],
      },
    ]
  }
  // attr: modeldeki hangi alana bakılacağı (veritabanından gelir, virgülle ayrılmış olabilir)
  return [
    { label: 'Kategori', labelKey: 'f.category', attr: 'filterCategory', options: ['Kapalı', 'Duvar', 'Dış Mekan'] },
    { label: 'Kullanım', labelKey: 'f.usage', attr: 'usage', options: ['Ticari İç Mekan', 'Pencereye bakan', 'Sanal Üretim', 'Sinema', 'Dış Mekan'] },
    {
      label: 'Kurulum',
      labelKey: 'f.installation',
      attr: 'installation',
      options: [
        { l: 'Düz', info: true },
        { l: 'Dışbükey', info: true },
        { l: 'İçbükey', info: true },
        { l: 'İç L Tipi', info: true },
        { l: 'Dış L Tipi', info: true },
        { l: 'Asılı', info: true },
        { l: 'İstifleme', info: true },
      ],
    },
    { label: 'Yapılandırılabilir', labelKey: 'f.configurable', attr: 'configurable', options: [{ l: 'Hepsi Bir Arada', info: true }, 'Dolap'] },
    { label: 'Hizmet', labelKey: 'f.service', attr: 'service', options: ['Ön', 'Arka', 'Kısmen Ön ve Kısmen Arka'] },
    {
      label: 'LED Tipi',
      labelKey: 'f.ledType',
      attr: 'ledType',
      options: [{ l: 'CoB', info: true }, { l: 'SMD', info: true }, { l: 'MIP', info: true }],
    },
    { label: 'Koruma', labelKey: 'f.protection', attr: 'protection', options: [{ l: 'CoB', info: true }, { l: 'Ağız', info: true }] },
    {
      label: 'Sertifikasyon',
      labelKey: 'f.certification',
      attr: 'certification',
      options: [
        'EMC B Sınıfı',
        { l: 'TÜV Göz Konforu', info: true },
        { l: 'TÜV Düşük Gri Tonlamalı Görüntü Netliği', info: true },
        { l: 'Pantone Renk ve Cilt Tonu Doğrulama', info: true },
        { l: 'Yangın Yönetmeliği', info: true },
        { l: 'Deprem Testi', info: true },
      ],
    },
    {
      label: 'Piksel Aralığı',
      labelKey: 'f.pixelPitch',
      field: 'pitch',
      options: [
        { l: '0.0 ~ 1.0', min: 0, max: 1 },
        { l: '1.0 ~ 1.5', min: 1, max: 1.5 },
        { l: '1.5 ~ 2.0', min: 1.5, max: 2 },
        { l: '2.0 ~ 3.0', min: 2, max: 3 },
        { l: '3.0 ~ 4.0', min: 3, max: 4 },
        { l: '4.0 veya üzeri', min: 4, max: Infinity },
      ],
    },
    {
      label: 'Maksimum Parlaklık',
      labelKey: 'col.maxBrightness',
      field: 'brightness',
      options: [
        { l: '0 ~ 500', min: 0, max: 500 },
        { l: '500 ~ 1.000', min: 500, max: 1000 },
        { l: '1.000 ~ 1.500', min: 1000, max: 1500 },
        { l: '1.500 ~ 2.000', min: 1500, max: 2000 },
        { l: '2.000 veya daha fazla', min: 2000, max: Infinity },
      ],
    },
    {
      label: 'En Uygun İzleme Mesafesi',
      labelKey: 'f.viewingDistance',
      field: 'distance',
      options: [
        { l: '0 ~ 3.0', min: 0, max: 3 },
        { l: '3.0 ~ 6.0', min: 3, max: 6 },
        { l: '6.0 ~ 9.0', min: 6, max: 9 },
        { l: '9.0 ~ 15.0', min: 9, max: 15 },
        { l: '15 veya daha fazla', min: 15, max: Infinity },
      ],
    },
    {
      label: 'Vesaire',
      labelKey: 'f.etc',
      attr: 'features',
      options: ['LED HDR', 'HDR 10/10+', { l: 'VXT', info: true }, { l: 'SmartThings Pro', info: true }, 'Güç Yedekliliği'],
    },
  ]
}

/**
 * Sütun başlığına tıklayınca neye göre sıralanacağı.
 * Değeri olmayan sütunlar (boyutlar, karşılaştır) listede yok — tıklanmaz.
 */
const SORT_BY = {
  'col.modelName': (c) => String(c.modelCode || '').toLowerCase(),
  'col.pitch': (c) => c.pixelPitchMm ?? 0,
  'col.maxBrightness': (c) => c.brightnessNits ?? 0,
  'col.refreshRate': (c) => c.refreshRateHz ?? 0,
  'col.viewingDistance': (c) => viewingDistance(c),
  'col.size': (c) => c.sizeInch ?? 0,
  'col.bezel': (c) => c.bezelMm ?? 0,
}

function SortArrow({ dir }) {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
      style={{ transform: dir === 'desc' ? 'rotate(180deg)' : undefined }}>
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  )
}

/**
 * Model satırındaki küçük ürün görseli.
 * Veritabanında adres yoksa genel bir ekran ikonu konuyor — boş kutu
 * bırakmak satırları hizasız gösteriyordu.
 */
function UrunGorseli({ kaynak }) {
  return (
    <span className="flex h-7 w-10 shrink-0 items-center justify-center overflow-hidden rounded border border-neutral-200 bg-neutral-50 dark:border-[#2c333f] dark:bg-[#1b2029]">
      {kaynak ? (
        <img src={kaynak} alt="" className="h-full w-full object-cover" />
      ) : (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2.5" y="5" width="19" height="12" rx="1" />
          <line x1="8" y1="20" x2="16" y2="20" />
          <line x1="12" y1="17" x2="12" y2="20" />
        </svg>
      )}
    </span>
  )
}

/** Üst şeritteki açılır filtre düğmesi. */
function FilterDropdown({ filter, selected, onToggle, isOpen, onOpen }) {
  const { t } = useLang()
  const count = selected.length
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onOpen}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 min-h-[44px] text-sm transition-colors max-w-full ${
          count > 0
            ? 'btn-selected border'
            : 'border-neutral-300 dark:border-[#39414f] text-neutral-700 dark:text-neutral-300 hover:border-neutral-400 dark:hover:border-[#4a5364]'
        }`}
      >
        {filter.labelKey ? t(filter.labelKey) : filter.label}
        {count > 0 && <span className="font-semibold">({count})</span>}
        <ChevronDown open={isOpen} />
      </button>

      {isOpen && (
        <div className="absolute z-20 mt-2 w-64 max-w-[calc(100vw-2rem)] max-h-72 overflow-y-auto rounded-lg border border-neutral-200 dark:border-[#2c333f] bg-white dark:bg-[#161a21] p-3 shadow-xl flex flex-col gap-2.5 left-0">
          {filter.options.map((opt) => (
            <OptionRow
              key={optLabel(opt)}
              filterLabel={filter.label}
              option={opt}
              selected={selected}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function ChevronDown({ open }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`transition-transform ${open ? 'rotate-180' : ''}`}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

function OptionRow({ filterLabel, option, selected, onToggle }) {
  const { t, lang } = useLang()
  const label = optLabel(option)
  const hasInfo = typeof option === 'object' && option.info
  const [showInfo, setShowInfo] = useState(false)
  return (
    <div>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-2.5 text-sm text-neutral-600 dark:text-neutral-400 cursor-pointer flex-1">
          <input
            type="checkbox"
            checked={selected.includes(label)}
            onChange={() => onToggle(filterLabel, label)}
            className="w-4 h-4 accent-brand shrink-0"
          />
          {translateOption(label, lang)}
        </label>
        {hasInfo && (
          <button
            type="button"
            onClick={() => setShowInfo((s) => !s)}
            aria-label={t('msm.info')}
            className="w-4 h-4 rounded-full border border-neutral-400 text-neutral-400 dark:text-neutral-500 text-[10px] leading-none flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#222833] shrink-0"
          >
            ?
          </button>
        )}
      </div>
      {showInfo && (
        <div className="mt-1 ml-6 text-xs text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-[#1b2029] border border-neutral-200 dark:border-[#2c333f] rounded-lg p-2">
          {t('msm.info')}
        </div>
      )}
    </div>
  )
}

// Karşılaştırma tablosunda satır olarak gösterilecek nitelikler.
// "Seç" (choose) akışından bağımsız — birden fazla model işaretlenebilir.
const COMPARE_ROWS = [
  { key: 'compare.type', get: (c) => (normalizeProductType(c.productType) === PRODUCT_TYPES.MODULE ? 'Panel' : 'Kabin') },
  { key: 'compare.pitch', get: (c) => (c.pixelPitchMm ? `${mmYazi(c.pixelPitchMm)} mm` : '—') },
  { key: 'compare.brightness', get: (c) => (c.brightnessNits ? `${c.brightnessNits} nit` : '—') },
  { key: 'compare.dimensions', get: (c) => `${mmYazi(c.widthMm)} × ${mmYazi(c.heightMm)} × ${mmYazi(c.depthMm)} mm` },
  { key: 'compare.weight', get: (c) => (c.weightKg ? `${c.weightKg} kg` : '—') },
  { key: 'compare.powerTypical', get: (c) => (c.powerTypicalWatts ? `${c.powerTypicalWatts} W` : '—') },
  { key: 'compare.powerMax', get: (c) => (c.powerMaxWatts ? `${c.powerMaxWatts} W` : '—') },
  { key: 'compare.refreshRate', get: (c) => (c.refreshRateHz ? `${c.refreshRateHz} Hz` : '—') },
  { key: 'compare.viewingDistance', get: (c) => `${viewingDistance(c)} cm` },
]

const MAX_COMPARE = 4

export default function ModelSelectModal({ open, onClose, cabinets, onChoose, onWizard = null }) {
  const { t, lang } = useLang()
  const [tab, setTab] = useState('led')
  /* Kiosk sekmesinde seçilen modelin kodu; tablo seçimiyle karışmasın. */
  const [kioskKod, setKioskKod] = useState(null)
  /*
   * Dar telefonlarda on bir filtre düğmesi alt alta sarıp modalın tamamını
   * kaplıyor, model listesi alt çubuğun arkasında kalıyordu. Telefonda şerit
   * KAPALI başlar, "Filtre" düğmesiyle açılır; sm ve üzerinde eskisi gibi hep
   * açık (aşağıdaki sm:flex).
   */
  const [filtreAcik, setFiltreAcik] = useState(false)
  /*
   * Şeridin katlanması yalnızca GENİŞLİĞE bağlanamaz: telefon yan çevrildiğinde
   * ekran 844 px geniş ama 390 px alçak oluyor, filtreler açık kalıp modalın
   * tamamını yiyor ve model listesi görünüm dışında kalıyordu. Ölçüt "dar VEYA
   * alçak".
   */
  const [kucukEkran, setKucukEkran] = useState(false)
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return
    const mq = window.matchMedia("(max-width: 639px), (max-height: 640px)")
    const uygula = () => setKucukEkran(mq.matches)
    uygula()
    mq.addEventListener("change", uygula)
    return () => mq.removeEventListener("change", uygula)
  }, [])
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [filters, setFilters] = useState({}) // { [label]: string[] }
  const [openFilter, setOpenFilter] = useState(null) // üstte açık duran filtre
  const [sort, setSort] = useState({ key: null, dir: 'asc' })
  const [compareIds, setCompareIds] = useState([])
  const [compareOpen, setCompareOpen] = useState(false)
  const [typeFilter, setTypeFilter] = useState('all') // all | CABINET | MODULE

  /*
   * Açık filtre listesi görünüm değişince kapanır.
   *
   * Filtre açıkken karşılaştırma tablosuna geçildiğinde (ya da sekme
   * değiştiğinde) liste ekranda asılı kalıyordu: artık ait olmadığı bir
   * görünümün üstünde, tıklanınca arkadaki listeyi filtreleyen hayalet bir
   * kutu. Kapatmak için kullanıcının geri dönmesi gerekiyordu.
   */
  useEffect(() => {
    setOpenFilter(null)
  }, [compareOpen, tab, open])

  const toggleCompare = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= MAX_COMPARE) return prev
      return [...prev, id]
    })
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  /*
   * MODEL PENCERESİ HER AÇILIŞTA TEMİZ BAŞLIYOR.
   *
   * Seçim pencere kapanınca duruyordu. Satıra tıklamak SEÇİMİ ÇEVİRİYOR
   * (aynı modele ikinci kez tıklamak seçimi kaldırıyor), dolayısıyla
   * sıfırlayıp aynı modeli yeniden seçmek isteyen kullanıcı tıklıyor ve
   * seçim hemen kalkıyordu: "Seçmek" gri kalıyor, hiçbir şey olmuyordu.
   * Kullanıcının gördüğü "sıfırlayınca bozuluyor" buydu.
   */
  useEffect(() => {
    if (open) setSelectedId(null)
  }, [open])

  const filterList = useMemo(() => buildFilters(tab), [tab])

  // Pencere açıkken arkadaki sayfa kaymasın (mobilde kaydırma devri)
  useGovdeKilidi(open)

  if (!open) return null

  /*
   * TABLO TANIMI HER ZAMAN GEÇERLİ BİR SEKMEDEN.
   *
   * Kiosk sekmesinin sütunları yok (orada kart var, tablo yok) ama tablo
   * bloğu yine de çiziliyor — yalnızca gizleniyor. Tanım boş kalınca
   * sütun döngüsü hata veriyor ve uygulama açılışta hata ekranına
   * düşüyordu. Kart sekmelerinde LED tanımı kullanılıyor: görünmeyen bir
   * tabloya hangi sütunların verildiğinin bir önemi yok.
   */
  const cfg = TAB_META[tab]?.columnKeys ? TAB_META[tab] : TAB_META.led
  const filterCount = Object.values(filters).reduce((n, arr) => n + arr.length, 0)

  const toggleFilter = (label, opt) => {
    setFilters((prev) => {
      const cur = prev[label] || []
      const next = cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt]
      return { ...prev, [label]: next }
    })
  }

  const clearFilters = () => setFilters({})
  const removeFilter = (label, opt) =>
    setFilters((prev) => ({ ...prev, [label]: (prev[label] || []).filter((x) => x !== opt) }))

  const switchTab = (key) => {
    setTab(key)
    setSelectedId(null)
    setKioskKod(null)
    setFilters({})
    setOpenFilter(null)
    setTypeFilter('all')
    setSort({ key: null, dir: 'asc' })
    setCompareIds([])
    setCompareOpen(false)
  }

  // Aynı başlığa tekrar tıklanınca yön değişir
  const toggleSort = (key) => {
    if (!SORT_BY[key]) return
    setSort((p) => (p.key === key ? { key, dir: p.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  }

  // Aralık bazlı veri filtreleri (pitch / parlaklık / mesafe)
  const dataFilters = filterList.filter((f) => f.field && (filters[f.label] || []).length > 0)
  const matchRanges = (f, value) => {
    const sel = filters[f.label]
    const ranges = f.options.filter((o) => sel.includes(o.l))
    return ranges.some((r) => value >= r.min && value < r.max)
  }

  // Kategorik filtreler: modeldeki virgülle ayrılmış metinle eşleşme.
  // Seçilen değerlerden EN AZ BİRİ modelde varsa geçer (VEYA mantığı).
  const catFilters = filterList.filter((f) => f.attr && (filters[f.label] || []).length > 0)
  const matchAttr = (f, c) => {
    const raw = c[f.attr]
    if (!raw) return false // niteliği girilmemiş model, o filtreye takılır
    const have = String(raw).split(',').map((s) => s.trim())
    return filters[f.label].some((sel) => have.includes(sel))
  }

  const wantCat = tab === 'videowall' ? 'videowall' : 'led'
  const rows = cabinets.filter((c) => {
    if ((c.category || 'led') !== wantCat) return false
    if (typeFilter !== 'all' && normalizeProductType(c.productType) !== typeFilter) return false
    if (!(c.modelCode || '').toLowerCase().includes(query.toLowerCase())) return false
    const rangesOk = dataFilters.every((f) => {
      if (f.field === 'pitch') return matchRanges(f, c.pixelPitchMm)
      if (f.field === 'brightness') return matchRanges(f, c.brightnessNits)
      if (f.field === 'distance') return matchRanges(f, viewingDistance(c))
      if (f.field === 'size') return matchRanges(f, c.sizeInch ?? -1)
      if (f.field === 'bezel') return matchRanges(f, c.bezelMm ?? -1)
      return true
    })
    return rangesOk && catFilters.every((f) => matchAttr(f, c))
  })

  // Sıralama seçiliyse uygula (seçili değilse veritabanı sırası korunur)
  const sortedRows =
    sort.key && SORT_BY[sort.key]
      ? [...rows].sort((a, b) => {
          const va = SORT_BY[sort.key](a)
          const vb = SORT_BY[sort.key](b)
          const cmp = typeof va === 'string' ? va.localeCompare(vb, 'tr') : va - vb
          return sort.dir === 'asc' ? cmp : -cmp
        })
      : rows

  const selected = rows.find((r) => r.id === selectedId) || null
  /* Alt barda yazan ad: kabin sekmelerinde model kodu, kioskta kiosk kodu. */
  const secilenAd = tab === 'kiosk' ? (kioskKod ? t(kioskModeli(kioskKod).ad) : null) : selected?.modelCode || null

  // Satıra çift tıklama: seç ve pop-up’ı kapat
  const confirmChoice = (c) => {
    onChoose(c)
    onClose()
  }

  const rowValues = (c) =>
    tab === 'videowall'
      ? [c.modelCode, `${c.sizeInch}"`, `${mmYazi(c.bezelMm)} mm`, `${c.brightnessNits} nit`, `${mmYazi(c.widthMm)} x ${mmYazi(c.heightMm)} x ${mmYazi(c.depthMm)} mm`]
      : [
          c.modelCode,
          `${mmYazi(c.pixelPitchMm)} mm`,
          `${c.brightnessNits} nit`,
          `${mmYazi(c.widthMm)} x ${mmYazi(c.heightMm)} x ${mmYazi(c.depthMm)} mm`,
          `${c.refreshRateHz} Hz`,
          `${viewingDistance(c)} cm`,
        ]

  return (
    <div className="fixed inset-0 z-50 bg-[#001334]/45 flex items-center justify-center p-0 sm:p-4 select-none" onClick={onClose}>
      <div
        className="bg-white dark:bg-[#161a21] rounded-2xl sm:rounded-3xl w-full max-w-[calc(100%-2rem)] mx-4 md:mx-auto md:max-w-[1040px] max-h-[90vh] overflow-y-auto flex flex-col relative shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Başlık — koyu şerit; iki kocaman sekme yerine bölmeli düğme */}
        <div className="bg-[#12151c] text-white px-4 sm:px-6 py-3.5 shrink-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 rounded-t-2xl sm:rounded-t-3xl">
          <h2 className="text-base sm:text-lg font-bold m-0 truncate">{t('msm.title')}</h2>
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex bg-white/10 rounded-lg p-1 gap-1">
              {Object.entries(TAB_META).map(([key, meta]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => switchTab(key)}
                  className={`px-3.5 py-2 min-h-[44px] rounded-md text-[12.5px] font-semibold transition-colors ${
                    tab === key ? 'btn-selected' : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  {t(meta.labelKey)}
                </button>
              ))}
            </div>
            <button type="button" onClick={onClose} aria-label={t('exp.close')} className="text-white/70 hover:text-white transition-colors inline-flex items-center justify-center min-h-[44px] min-w-[44px]">
              <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="18" y1="6" x2="6" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Gövde */}
        {/*
          Dar telefonlarda filtre şeridi çok satıra yayılıyor ve geriye kalan
          yükseklik model listesine yetmiyordu: satırlar alt çubuğun ARKASINA
          düşüyor, dokunulamıyordu. Gövde artık kendi içinde dikey kayıyor
          (overflow-y-auto), böylece filtre de liste de erişilebilir kalıyor.
        */}
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto px-4 sm:px-6 pt-4">
          {/* Dar ekranda sekmeler başlığa sığmaz, buraya düşer */}
          <div className="sm:hidden grid grid-cols-2 gap-2 mb-3 shrink-0">
            {Object.entries(TAB_META).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => switchTab(key)}
                className={`py-2 min-h-[44px] rounded-lg text-[13px] font-semibold transition-colors ${
                  tab === key ? 'btn-selected' : 'bg-neutral-100 dark:bg-[#222833] text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {t(meta.labelKey)}
              </button>
            ))}
          </div>

          {/*
            ÜST ŞERİT TEK SATIR.

            Arama, ürün tipi ve filtre ayrı ayrı üç satır kaplıyordu; alçak
            ekranlarda listeye birkaç piksel kalıyordu. Filtreler artık her
            ekranda kapalı başlıyor — seçilmiş filtre varsa sayısı düğmede
            yazıyor, yani kapalıyken de ne olduğu belli.
          */}
          {/*
            ───────────────────────────────────────────────────────────────
            KİOSK SEKMESİ — TABLO DEĞİL KART.

            Kabin sekmelerinde kullanıcı bir kabin seçip ondan ekran
            kuruyor: sütun, satır, birleşim. Kioskta kurulacak bir şey yok,
            ürün olduğu gibi geliyor. Bu yüzden burada filtre ve tablo
            değil, modelin kendi çizimini gösteren kartlar var — çizim
            mekândakiyle aynı tablodan (bkz. kioskModelleri.js), yani
            kartta görülen şekil ile sahnede duran gövde ayrışamıyor.
            ───────────────────────────────────────────────────────────────
          */}
          {tab === 'kiosk' && (
            <div className="flex-1 min-h-[220px] overflow-y-auto pb-3">
              {/*
                GRUP BAŞLIKLARI KALKTI. Katalogdan türetilmiş on dört gövde
                vardı ve totem/self-servis/pult diye ayrılıyordu. Geriye
                fotoğrafı gönderilen üç ürün kaldı; üç karta başlık atmak
                listeyi uzatmaktan başka bir şey yapmıyor.
              */}
              <div className="mb-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                {KIOSK_MODELLERI.map((m) => {
                  const o = kioskOlcusu(m)
                  const secili = kioskKod === m.kod
                  return (
                    <button
                      key={m.kod}
                      type="button"
                      onClick={() => setKioskKod(m.kod)}
                      onDoubleClick={() => {
                        onChoose({ kioskKod: m.kod })
                        onClose()
                      }}
                      className={`flex flex-col items-center gap-2 rounded-xl border p-3 transition-colors ${
                        secili
                          ? 'border-brand border-2 bg-brand-tint dark:bg-[#1b2436]'
                          : 'border-neutral-200 dark:border-[#2c333f] hover:border-brand'
                      }`}
                    >
                      <KioskSimge model={m} boy={96} />
                      <span className="text-[12.5px] font-semibold text-neutral-700 dark:text-neutral-200">
                        {t(m.ad)}
                      </span>
                      <span className="text-[11.5px] tabular-nums text-neutral-500 dark:text-neutral-400">
                        {o.enCm} × {o.boyCm} × {o.derinlikCm} cm
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="m-0 text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">
                {t('msm.kioskOlcuNotu')}
              </p>
            </div>
          )}

          <div className={`mb-3 items-center gap-2 shrink-0 ${kucukEkran ? 'flex-nowrap' : 'flex-wrap'} ${tab === 'kiosk' ? 'hidden' : 'flex'}`}>
            <div className={`relative flex-1 ${kucukEkran ? 'min-w-0' : 'min-w-[160px]'}`}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('msm.modelNamePh')}
                className="w-full max-w-full bg-neutral-100 dark:bg-[#222833] rounded-lg py-2 min-h-[40px] pl-10 pr-3 text-sm text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>
            {kucukEkran && (
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="shrink-0 rounded-full border border-neutral-300 bg-white px-2 py-2 min-h-[40px] text-[12px] font-semibold text-neutral-700 dark:border-[#39414f] dark:bg-[#161a21] dark:text-neutral-200"
              >
                <option value="all">{t('msm.allTypes')}</option>
                <option value={PRODUCT_TYPES.CABINET}>{t('type.cabinet')}</option>
                <option value={PRODUCT_TYPES.MODULE}>{t('type.panel')}</option>
              </select>
            )}
            {!kucukEkran && [
              { v: 'all', labelKey: 'msm.allTypes' },
              { v: PRODUCT_TYPES.CABINET, labelKey: 'type.cabinet' },
              { v: PRODUCT_TYPES.MODULE, labelKey: 'type.panel' },
            ].map((f) => (
              <button
                key={f.v}
                type="button"
                onClick={() => setTypeFilter(f.v)}
                className={`rounded-full px-3 py-2 min-h-[40px] text-[12px] font-semibold border transition-colors ${
                  typeFilter === f.v
                    ? 'btn-selected border'
                    : 'border-neutral-300 dark:border-[#39414f] text-neutral-600 dark:text-neutral-300 hover:border-brand'
                }`}
              >
                {t(f.labelKey)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setFiltreAcik((a) => !a)}
              aria-expanded={filtreAcik}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 min-h-[40px] text-[12px] font-semibold transition-colors ${
                filtreAcik || filterCount > 0
                  ? 'border-brand text-brand'
                  : 'border-neutral-300 dark:border-[#39414f] text-neutral-600 dark:text-neutral-300 hover:border-brand'
              }`}
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              {t('msm.filter')}
              {filterCount > 0 && <span>({filterCount})</span>}
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${filtreAcik ? 'rotate-180' : ''}`}>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          </div>

          {/*
            HANGİ MODELİ SEÇECEĞİNİ BİLMEYENE KISAYOL.
            Soru burada soruluyor; yardımın yeri de burası.
          */}
          {onWizard && (
            <button
              type="button"
              onClick={onWizard}
              className="mb-3 flex shrink-0 items-center gap-1.5 self-start text-[13px] font-medium text-brand hover:underline"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand text-white">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9.2 9a3 3 0 1 1 4 2.8c-.8.3-1.2 1-1.2 1.8v.4" />
                  <path d="M12 17.4h.01" />
                </svg>
              </span>
              {t('wiz.entry')}
            </button>
          )}

          <div className="shrink-0 mb-3">
            {filtreAcik && (
              <div className="flex flex-wrap items-center gap-2">
                {filterList.map((f) => (
                  <FilterDropdown
                    key={f.label}
                    filter={f}
                    selected={filters[f.label] || []}
                    onToggle={toggleFilter}
                    isOpen={openFilter === f.label}
                    onOpen={() => setOpenFilter((p) => (p === f.label ? null : f.label))}
                  />
                ))}
              </div>
            )}

            {/* Seçili filtreler rozet olarak — tek tek kaldırılabilir */}
            {filterCount > 0 && (
              <div className={`flex flex-wrap items-center gap-2 ${filtreAcik ? 'mt-2.5' : ''}`}>
                {filterList.flatMap((f) =>
                  (filters[f.label] || []).map((opt) => (
                    <button
                      key={f.label + opt}
                      type="button"
                      onClick={() => removeFilter(f.label, opt)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-brand-tint text-brand dark:text-brand-light text-xs px-2.5 py-1 hover:bg-brand hover:text-white transition-colors"
                    >
                      {translateOption(opt, lang)}
                      <span aria-hidden>✕</span>
                    </button>
                  ))
                )}
                <button type="button" onClick={clearFilters} className="text-xs text-neutral-500 dark:text-neutral-400 hover:text-brand underline">
                  {t('msm.clear')}
                </button>
              </div>
            )}
          </div>

          {/* Sonuç sayısı */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 sm:gap-0 mb-1.5 shrink-0 max-w-full">
            <span className="text-[11px] font-semibold tracking-[0.06em] uppercase text-neutral-500 dark:text-neutral-400">
              {rows.length} {t('msm.results')}
            </span>
            <span className="text-[11px] text-neutral-400 dark:text-neutral-500 truncate ml-3">{t('msm.availability')}</span>
          </div>

          {/*
            Dar ekranda sütunlar sıkışıp okunmaz hale geliyordu. Başlık ve gövde
            birlikte YATAY kaydırılır; min-w sayesinde sütunlar ezilmez.
          */}
          {/*
            min-h-[220px]: tablo bloğu esneyip sıfıra inmesin. Alçak ekranda
            (telefon yatay) üstteki arama + filtre bloğu bütün yüksekliği
            yiyor, liste birkaç piksele düşüyor ve hiçbir model görünmüyordu.
            Taban yükseklik verilince gövde taşıyor ve DİKEY KAYIYOR — liste
            kaydırarak erişilebilir hale geliyor.
          */}
          {kucukEkran && tab !== 'kiosk' && (
            <div className="grid grid-cols-1 gap-2 pb-3 min-[480px]:grid-cols-2 min-[720px]:grid-cols-3">
              {sortedRows.length === 0 ? (
                <div className="col-span-full py-10 text-center text-sm text-neutral-400 dark:text-neutral-500">{t('msm.empty')}</div>
              ) : (
                sortedRows.map((c) => {
                  const isSel = c.id === selectedId
                  const kars = compareIds.includes(c.id)
                  return (
                    <div
                      key={c.id}
                      className={`flex flex-col gap-1.5 rounded-xl border p-2.5 ${
                        isSel ? 'border-brand bg-brand-tint' : 'border-neutral-200 dark:border-[#2c333f]'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <UrunGorseli kaynak={c.imageUrl} />
                        <span className={`min-w-0 flex-1 break-words text-[13.5px] font-semibold leading-snug ${isSel ? 'text-brand dark:text-brand-light' : 'text-neutral-900 dark:text-neutral-100'}`}>
                          {c.modelCode}
                        </span>
                        <ProductTypeBadge productType={c.productType} />
                      </div>
                      <dl className="m-0 grid grid-cols-3 gap-1 text-[11.5px]">
                        {[
                          ['compare.pitch', c.pixelPitchMm ? `${mmYazi(c.pixelPitchMm)} mm` : '—'],
                          ['compare.brightness', c.brightnessNits ? `${c.brightnessNits} nit` : '—'],
                          ['compare.viewingDistance', `${viewingDistance(c)} cm`],
                        ].map(([k, v]) => (
                          <div key={k} className="min-w-0">
                            <dt className="truncate text-neutral-400 dark:text-neutral-500">{t(k)}</dt>
                            <dd className="m-0 font-medium tabular-nums text-neutral-700 dark:text-neutral-200">{v}</dd>
                          </div>
                        ))}
                      </dl>
                      <div className="mt-auto flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => confirmChoice(c)}
                          className="flex-1 rounded-lg bg-brand px-2 py-1.5 min-h-[36px] text-[12.5px] font-semibold text-white"
                        >
                          {t('msm.choose')}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCompare(c.id)}
                          aria-pressed={kars}
                          className={`flex-1 rounded-lg border px-2 py-1.5 min-h-[36px] text-[12.5px] font-semibold ${
                            kars ? 'border-brand bg-brand text-white' : 'border-neutral-300 text-neutral-700 dark:border-[#39414f] dark:text-neutral-200'
                          }`}
                        >
                          {t('msm.karsilastir')}
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}
          <div className={`flex-1 flex-col min-h-[220px] overflow-x-auto ${tab === 'kiosk' || kucukEkran ? 'hidden' : 'flex'}`}>
          <div className="min-w-[680px] flex-1 flex flex-col min-h-[220px]">
          {/* Tablo başlığı — sıralanabilir sütunlar */}
          <div
            className="grid items-center text-[11px] font-bold tracking-[0.04em] uppercase text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-[#1b2029] border-y border-neutral-200 dark:border-[#2c333f] py-2 px-2 shrink-0"
            style={{ gridTemplateColumns: cfg.grid }}
          >
            {cfg.columnKeys.map((colKey) => {
              const sortable = !!SORT_BY[colKey]
              const active = sort.key === colKey
              return (
                <span key={colKey} className={colKey === 'col.compare' ? 'text-center' : ''}>
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(colKey)}
                      className={`inline-flex items-center gap-1 hover:text-brand ${active ? 'text-brand' : ''}`}
                    >
                      {t(colKey)}
                      {active ? <SortArrow dir={sort.dir} /> : <span className="text-neutral-300">↕</span>}
                    </button>
                  ) : (
                    t(colKey)
                  )}
                </span>
              )
            })}
          </div>

          {/* Tablo gövdesi — satırın herhangi bir yerine tıklanabilir */}
          <div className="flex-1 overflow-y-auto min-h-[200px]">
            {sortedRows.length === 0 ? (
              <div className="h-full flex items-center justify-center text-neutral-400 dark:text-neutral-500 text-sm py-10">
                {t('msm.empty')}
              </div>
            ) : (
              sortedRows.map((c) => {
                const isSel = c.id === selectedId
                return (
                  <div
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId((prev) => (prev === c.id ? null : c.id))}
                    onDoubleClick={() => confirmChoice(c)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedId(c.id)
                      }
                    }}
                    className={`grid items-center text-[13.5px] py-2.5 px-2 cursor-pointer transition-colors border-l-[3px] border-b border-b-neutral-100 ${
                      isSel
                        ? 'bg-brand-tint border-l-brand'
                        : 'border-l-transparent hover:bg-neutral-50 dark:hover:bg-[#1b2029] hover:border-l-neutral-300'
                    }`}
                    style={{ gridTemplateColumns: cfg.grid }}
                  >
                    {rowValues(c).map((val, idx) => (
                      <span
                        key={idx}
                        /*
                          UZUN AD KESİLİYOR, TAŞMIYOR.

                          Hücrenin kendisinde min-w-0 yoktu: ızgara hücresi
                          içeriğinin altına inemediği için "truncate" hiç
                          devreye girmiyor, uzun ad yandaki sütunun üstüne
                          taşıyordu. Ad artık üç nokta ile kesiliyor, tamamı
                          ipucunda (title) duruyor; rozet de alt satıra
                          kaçmıyor.
                        */
                        className={
                          idx === 0
                            ? `min-w-0 font-medium ${isSel ? 'text-brand dark:text-brand-light' : 'text-neutral-900 dark:text-neutral-100'}`
                            : 'min-w-0 truncate text-neutral-600 dark:text-neutral-300'
                        }
                        title={typeof val === 'string' || typeof val === 'number' ? String(val) : undefined}
                      >
                        {idx === 0 ? (
                          <span className="flex min-w-0 items-center gap-2">
                            {/* Ürün görseli: kod okumadan hangi ürün olduğu anlaşılsın. */}
                            <UrunGorseli kaynak={c.imageUrl} />
                            <span className="min-w-0 flex-1 truncate">{val}</span>
                            <ProductTypeBadge productType={c.productType} />
                          </span>
                        ) : (
                          val
                        )}
                      </span>
                    ))}
                    <span className="flex justify-center items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isSel}
                        onChange={() => setSelectedId((prev) => (prev === c.id ? null : c.id))}
                        onClick={(e) => e.stopPropagation()}
                        className="w-4 h-4 accent-brand cursor-pointer"
                        title={t('msm.choose')}
                      />
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); toggleCompare(c.id) }}
                        title={t('compare.add')}
                        className={`w-5 h-5 rounded border text-[11px] font-bold flex items-center justify-center transition-colors ${
                          compareIds.includes(c.id)
                            ? 'bg-brand border-brand text-white'
                            : 'border-neutral-300 dark:border-[#39414f] text-neutral-400 dark:text-neutral-500 hover:border-brand hover:text-brand'
                        }`}
                      >
                        ⇄
                      </button>
                    </span>
                  </div>
                )
              })
            )}
          </div>
          </div>
          </div>
        </div>

        {/* Karşılaştırmaya eklenen modeller varsa, altta uyarı çubuğu */}
        {compareIds.length > 0 && !compareOpen && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-t border-neutral-200 dark:border-[#2c333f] bg-brand-tint shrink-0">
            <span className="text-sm text-brand dark:text-brand-light font-medium">
              {compareIds.length} {t('compare.selectedCount')}
            </span>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
              <button type="button" onClick={() => setCompareIds([])} className="text-xs text-neutral-500 dark:text-neutral-400 hover:underline min-h-[44px] inline-flex items-center justify-center">
                {t('msm.clear')}
              </button>
              <button
                type="button"
                disabled={compareIds.length < 2}
                onClick={() => setCompareOpen(true)}
                className={`rounded-full px-4 py-1.5 min-h-[44px] text-sm font-semibold text-white transition-colors w-full sm:w-auto ${
                  compareIds.length >= 2 ? 'bg-brand hover:bg-brand-dark' : 'bg-neutral-300 dark:bg-[#2c333f] cursor-not-allowed'
                }`}
              >
                {t('compare.view')} ({compareIds.length})
              </button>
            </div>
          </div>
        )}

        {/* Alt: Seç butonu */}
        {/* Alt bar — seçilen model solda, onay sağda */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t border-neutral-200 dark:border-[#2c333f] bg-neutral-50 dark:bg-[#1b2029] shrink-0 rounded-b-2xl sm:rounded-b-3xl">
          {/* Kiosk sekmesinde seçim tablodan değil karttan geliyor. */}
          <div className="min-w-0 text-sm">
            {secilenAd ? (
              <>
                <span className="text-neutral-500 dark:text-neutral-400">{t('mse.selectedModel')}: </span>
                <span className="font-semibold text-brand">{secilenAd}</span>
              </>
            ) : (
              <span className="text-neutral-400 dark:text-neutral-500">{t('msm.pickHint')}</span>
            )}
          </div>
          <button
            type="button"
            disabled={!secilenAd}
            onClick={() => {
              if (tab === 'kiosk') {
                if (kioskKod) {
                  onChoose({ kioskKod })
                  onClose()
                }
                return
              }
              if (selected) {
                onChoose(selected)
                onClose()
              }
            }}
            className={`rounded-lg px-6 sm:px-10 py-2.5 min-h-[44px] text-sm font-semibold text-white transition-colors w-full sm:w-auto shrink-0 ${
              secilenAd
                ? 'bg-brand hover:bg-brand-dark'
                : 'bg-neutral-300 dark:bg-[#2c333f] dark:text-neutral-500 cursor-not-allowed'
            }`}
          >
            {t('msm.choose')}
          </button>
        </div>
      </div>

      {/* Karşılaştırma tablosu — modelleri yan yana gösterir, buradan doğrudan seçilebilir */}
      {compareOpen && (
        <div className="absolute inset-0 z-10 bg-white dark:bg-[#161a21] rounded-2xl sm:rounded-3xl flex flex-col" onClick={(e) => e.stopPropagation()}>
          <div className="bg-[#12151c] text-white px-4 sm:px-6 py-3.5 shrink-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 rounded-t-2xl sm:rounded-t-3xl">
            <h2 className="text-base sm:text-lg font-bold m-0">{t('compare.title')}</h2>
            <button type="button" onClick={() => setCompareOpen(false)} aria-label={t('exp.close')} className="text-white/70 hover:text-white transition-colors inline-flex items-center justify-center min-h-[44px] min-w-[44px]">
              <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="18" y1="6" x2="6" y2="18" />
              </svg>
            </button>
          </div>
          <div className="flex-1 overflow-auto p-4 sm:p-6">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr>
                  <th className="text-left text-neutral-400 dark:text-neutral-500 text-xs font-semibold pb-3 pr-4 w-40">{t('compare.attribute')}</th>
                  {compareIds.map((id) => {
                    const c = cabinets.find((x) => x.id === id)
                    if (!c) return null
                    return (
                      <th key={id} className="text-left pb-3 px-4 min-w-[160px]">
                        <div className="font-bold text-brand dark:text-brand-light">{c.modelCode}</div>
                        <button
                          type="button"
                          onClick={() => confirmChoice(c)}
                          className="mt-1.5 rounded-full bg-brand text-white text-xs font-semibold px-3 py-2 min-h-[44px] hover:bg-brand-dark inline-flex items-center"
                        >
                          {t('msm.choose')}
                        </button>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((row) => (
                  <tr key={row.key} className="border-t border-neutral-100 dark:border-[#242b36]">
                    <td className="py-2.5 pr-4 text-neutral-500 dark:text-neutral-400 whitespace-nowrap">{t(row.key)}</td>
                    {compareIds.map((id) => {
                      const c = cabinets.find((x) => x.id === id)
                      return <td key={id} className="py-2.5 px-4 font-medium">{c ? row.get(c) : '—'}</td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
