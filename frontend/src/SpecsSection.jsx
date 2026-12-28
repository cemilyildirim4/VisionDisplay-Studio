/**
 * "Teknik Özellikler" pop-up'ı.
 *
 * Değerler seçilen modelin verisinden HESAPLANIR (specsData.js). Model yoksa
 * "-" gösterilir. Bu dosya yalnızca SUNUM katmanıdır: hiçbir sayıyı kendisi
 * üretmez, biçimlendirmeyi `fmt` yapar.
 *
 * TASARIM NOTU:
 * Kartlar duruyor — ama hepsi TEK bir sistemin parçası: aynı çerçeve, aynı
 * başlık biçimi (sitenin her yerindeki mavi şerit + ayırıcı), aynı iç
 * boşluk. Kartların GENİŞLİĞİ içerik miktarına göre veriliyor: uzun listeler
 * (güç, katalog donanımı, toplam paket) iki sütun kaplıyor, kısa olanlar
 * bir sütun. Böylece ızgara hizalı kalıyor, kartlar rastgele dizilmiş
 * görünmüyor. Renkler index.css'teki değişkenlerden: brand #2962ad ve
 * gövdedeki nötr tonlar; yeni palet yok.
 *
 * NOT: Bileşenler bölümündeki aksesuar parça kodları (S-Kutu, Jig, Güç Kablosu vb.)
 * yer tutucudur; kendi katalog kodlarınızla değiştirilecek.
 */

import { useEffect } from 'react'
import { useGovdeKilidi } from './hooks/useGovdeKilidi.js'
import { useLang } from './useLang.js'
import { useSession } from './SessionContext.jsx'
import { DASH, fmt, computeSpecs } from './specsData.js'
import { patchCableCount } from './hardwareRules.js'
import { birimBasligi, birimSozcugu } from './productType.js'
import { kioskModeli } from './kioskModelleri.js'
import CampaignQuoteCard from './CampaignQuoteCard.jsx'

/* ------------------------------------------------------------- yapı taşları */

/**
 * Tek veri: ETİKET ÜSTTE küçük ve gri, DEĞER ALTTA koyu.
 *
 * Etiket ile değer aynı satırda karşılıklı dururken uzun model adları dar
 * kartta kırpılıyordu; alt alta dizilince hem sığıyor hem de göz doğrudan
 * değeri buluyor. `buyuk` yalnızca kartın ana sayısı için.
 */
function Veri({ label, value, buyuk = false }) {
  return (
    <div className="min-w-0">
      <div className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400 dark:text-neutral-500">
        {label}
      </div>
      <div
        className={`mt-0.5 whitespace-pre-line break-words text-neutral-900 dark:text-neutral-50 ${
          buyuk ? 'text-[21px] leading-tight font-bold tracking-tight' : 'text-[14.5px] leading-snug font-semibold'
        }`}
      >
        {value}
      </div>
    </div>
  )
}

/**
 * Kart.
 *
 * `genis` = ızgarada iki sütun kaplar (uzun listeler için). Kart yüksekliği
 * içeriğe göre; `self-start` ile kısa kartlar boşuna uzamıyor.
 */
/*
 * tamGenis: kart bütün satırı kaplar (dört sütunlu ızgarada da).
 * duz: gövde ızgaraya girmez, tek blok kalır.
 *
 * Izgara gözü içeriğinden dar OLAMAZ (min-width:auto). Tablo ızgaranın
 * içindeyken kutuyu şişiriyor, sarmalayıcıdaki yatay kaydırma hiç devreye
 * girmiyor ve son sütun pencerenin dışında kalıyordu.
 */
function Kart({ baslik, genis = false, tamGenis = false, vurgulu = false, duz = false, children }) {
  return (
    <div
      className={`flex h-full min-w-0 flex-col rounded-xl border px-4 py-3.5 ${
        tamGenis ? 'sm:col-span-2 xl:col-span-4' : genis ? 'sm:col-span-2' : ''
      } ${
        vurgulu
          ? 'border-brand/25 bg-brand/[0.06] dark:bg-brand/10'
          : 'border-neutral-200 bg-white dark:border-[#2c333f] dark:bg-[#161a21]'
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="h-4 w-1 shrink-0 rounded-full bg-brand" />
        <h3 className="m-0 text-[12.5px] font-bold uppercase tracking-[0.06em] text-neutral-700 dark:text-neutral-200">
          {baslik}
        </h3>
      </div>
      <div className="mt-2.5 min-w-0 flex-1 border-t border-neutral-100 pt-3 dark:border-[#242b36]">
        {duz ? (
          <div className="min-w-0">{children}</div>
        ) : (
          <div className={`grid content-start gap-x-6 gap-y-3 ${genis ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
            {children}
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Kit kartı ("Miktarı görüntüle").
 *
 * Eskiden kartın ortasında iri bir yazıydı, tıklanabilir görünmüyordu.
 * Artık ok işaretli sade bir satır; davranışı değişmedi.
 */
function KitKarti({ baslik, eylem, genis = false }) {
  return (
    <div className={`flex h-full min-w-0 flex-col rounded-xl border border-neutral-200 bg-white px-4 py-3.5 dark:border-[#2c333f] dark:bg-[#161a21] ${genis ? 'sm:col-span-2' : ''}`}>
      <div className="flex items-center gap-2">
        <span className="h-4 w-1 shrink-0 rounded-full bg-brand" />
        <h3 className="m-0 text-[12.5px] font-bold uppercase tracking-[0.06em] text-neutral-700 dark:text-neutral-200">
          {baslik}
        </h3>
      </div>
      <button
        type="button"
        className="group mt-2.5 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-neutral-600 transition-colors hover:text-brand dark:text-neutral-300"
      >
        {eylem}
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12h13M13 6l6 6-6 6" />
        </svg>
      </button>
    </div>
  )
}

/**
 * Kartların dizildiği ızgara: geniş 4, tablet 2, mobil 1 sütun.
 *
 * Kartlar satırın yüksekliğini DOLDURUYOR (items-stretch). Önce içerik
 * kadar yükseliyorlardı; yan yana duran kısa ve uzun kartlar arasında
 * boşluklar kalıyor, ızgara dağınık görünüyordu. Kart sırası da satırların
 * tam dolacağı biçimde seçildi: 1+2+1, 2+1+1, 2+2, 1+1+1+1, 1+1.
 */
function Izgara({ children }) {
  return <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
}

/* ------------------------------------------------------------------ içerik */

/** Pop-up içeriği (Teknik Özellikler + Bileşenler tek ızgarada). */
function SpecsBody({
  model,
  cols = 1,
  rows = 1,
  sboxRedundancy = 'no',
  screenType = 'flat',
  isVideoWall = false,
  hasMiniPc = false,
  preview = null,
  matchError = null,
  ekranlar = [],
  toplam = null,
  kioskKod = null,
  campaignPreview = null,
  campaignRewardId = null,
  onCampaignReward,
  campaignLoading = false,
  campaignLocked = false,
  confirmAcceptedRevision = false,
  onConfirmAcceptedRevision,
}) {
  const { t } = useLang()
  const { isAdmin } = useSession()
  const has = !!model
  /*
   * SAYILAN KABİN/PANEL: TASARIMIN TAMAMI.
   * cols × rows yalnızca elde duran ekranı sayıyor; birden çok ekran
   * varken üstteki dökümle çelişiyordu.
   */
  const cokEkranVar = Array.isArray(ekranlar) && ekranlar.length > 1
  const total = cokEkranVar && toplam ? toplam.kabin : cols * rows
  const s = computeSpecs(model, cols, rows)
  if (s && preview) {
    if (Number(preview.totalMaxPowerWatts) > 0) s.pMax = Number(preview.totalMaxPowerWatts)
    if (Number(preview.totalAvgPowerWatts) > 0) s.pTyp = Number(preview.totalAvgPowerWatts)
    if (Number(preview.heatDissipationBtu) > 0) s.btuMax = Number(preview.heatDissipationBtu)
  }
  const breakdown = Array.isArray(preview?.hardwareBreakdown) ? preview.hardwareBreakdown : []
  const modulesPerCard = Number(model?.defaultModulesPerCard) > 0 ? Number(model.defaultModulesPerCard) : 10
  const baglanti = preview?.connectionType === 'loopless'
    ? 'Loopsuz'
    : preview?.connectionType === 'loop'
      ? 'Looplamalı'
      : null
  const receivingCards = preview?.receivingCardCount
    ? Number(preview.receivingCardCount)
    : String(model?.productType || '').toUpperCase() === 'MODULE'
      ? Math.ceil(total / modulesPerCard)
      : total

  const lineQty = (key, fallbackQty) => {
    const item = breakdown.find((x) => x.key === key)
    if (!item) return `${fmt(fallbackQty)} ${t('sp.unit')}`
    const name = item.name ? ` · ${item.name}` : ''
    return `${fmt(item.quantity)} ${t('sp.unit')}${name}`
  }

  const circuitText = (c) =>
    has ? `${c.circuits} ${t('sp.circuit')}\n${t('sp.perCircuit')}: ${c.perCircuit} ${birimAdi}` : DASH

  /*
   * EKRAN DÖKÜMÜ — yalnızca birden çok ekran varsa.
   *
   * Sayılar App'teki tek kaynaktan hazır geliyor (bkz. raporEkranlari);
   * burada hiçbir ölçü yeniden hesaplanmıyor. Yeniden hesaplamak, her
   * ekranın kendi yönünü kaybetmek demekti.
   */
  /* Sayılan şey kabin mi panel mi — modelin ürün tipinden. */
  const birim = (anahtar) => birimBasligi(model?.productType, t, anahtar)
  const birimAdi = birimSozcugu(model?.productType, t)
  /* Tek ekrana ait değerler, birden çok ekran varken ne olduklarını söylesin. */
  const ekranBasina = (etiket) => (cokEkranVar ? etiket + ' ' + t('sp.perScreenNote') : etiket)
  /*
   * ÖLÇÜ VE KÖŞEGEN "EKRAN BAŞINA" DEĞİL, TOPLAM.
   *
   * Etiket "(ekran başına)" diyordu ama değer grubun tamamınınkiydi
   * (bkz. aşağıdaki toplam ataması). Ekranlar farklı boyutlardayken tek
   * bir "ekran başına" sayı zaten yazılamaz; ekran ekran döküm üstteki
   * tabloda duruyor.
   */
  const toplamEtiket = (etiket) => (cokEkranVar ? etiket + ' ' + t('sp.totalNote') : etiket)
  const cokEkran = cokEkranVar
  /*
   * TOPLAM GEREKTİREN ALANLAR DÖKÜMLE AYNI.
   *
   * computeSpecs tek bir ekranı hesaplıyor; birden çok ekran varsa
   * aşağıdaki kartlar tasarımın tamamını göstermeli, yoksa üstteki
   * dökümle çelişiyorlar. Ölçü/köşegen gibi EKRANA ait alanlar elde
   * duran ekranın kalıyor — onların tasarım geneli karşılığı yok.
   */
  if (s && cokEkran && toplam) {
    s.total = toplam.kabin
    /*
     * ÖLÇÜ DE GRUBUN — eldeki ekranınki değil.
     *
     * Çoklu tasarımda alan, ağırlık ve güç gruba göre yazılıyordu ama
     * en/boy elde duran TEK ekranınki kalıyordu: teklifte grubun
     * ölçüsü diye hiçbir yerde olmayan bir sayı görünüyordu.
     */
    if (toplam.enM > 0) s.W = toplam.enM
    if (toplam.boyM > 0) s.H = toplam.boyM
    /* Köşegen de grubun dış ölçüsünden: tek ekranınki yanında yazan
       en/boy ile çelişiyordu. */
    if (toplam.enM > 0 && toplam.boyM > 0) s.diagIn = Math.hypot(toplam.enM, toplam.boyM) / 0.0254
    s.area = toplam.alan
    s.weight = toplam.agirlik
    s.pMax = toplam.gucMax
    s.pTyp = toplam.gucTip
    s.btuMax = toplam.gucMax * 3.412
    s.btuTyp = toplam.gucTip * 3.412
    s.resW = toplam.resW
    s.resH = toplam.resH
  }
  /*
   * SEÇENEKLER — sol panelden taşındı.
   * Mini PC bir donanım seçeneği; yeri tasarımın sayılarıyla birlikte.
   * ("Maksimum kapasite" kalktı: aynı hesabı "Duvara sığdır" kendisi
   * yapıp uyguluyor, ayrıca sormaya gerek yok.)
   */
  const secenekler = null

  const ekranDokumu = cokEkran ? (
    <Kart baslik={t('sp.perScreen')} tamGenis duz vurgulu>
      {/* Dar pencerede sütunlar sıkışıp kesilmesin: tablo en az bu kadar
          geniş kalıyor ve sığmazsa kutu YATAY KAYDIRILIYOR. */}
      <div className="-mx-1 min-w-0 overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse text-[13px] tabular-nums">
          <thead>
            <tr className="text-left text-[11.5px] uppercase tracking-[0.06em] text-neutral-400 dark:text-neutral-500">
              <th className="py-1 pr-2 font-medium">#</th>
              <th className="py-1 pr-2 font-medium">{t('content.heading')}</th>
              <th className="py-1 pr-2 font-medium">{t('sp.lengthHeight')}</th>
              <th className="py-1 pr-2 font-medium">{t('sp.totalScreens')}</th>
              <th className="py-1 pr-2 font-medium">{t('res.heading')}</th>
              <th className="py-1 pr-2 font-medium">{t('sp.weight')}</th>
              {isAdmin && <th className="py-1 font-medium">{t('sp.max')}</th>}
            </tr>
          </thead>
          <tbody className="text-neutral-800 dark:text-neutral-100">
            {ekranlar.map((e) => (
              <tr key={e.sira} className="border-t border-neutral-100 dark:border-[#242b36]">
                <td className="py-1.5 pr-2 font-semibold">{e.sira}</td>
                <td className="py-1.5 pr-2">
                  <span className="block max-w-[150px] truncate">{e.icerik || DASH}</span>
                  <span className="block text-[11.5px] text-neutral-400 dark:text-neutral-500">
                    {t(`screen.${e.type || 'flat'}`)}
                    {e.bolunmus ? ' · ' + t('icerik.tekGorsel') : ''}
                  </span>
                </td>
                <td className="py-1.5 pr-2">
                  {fmt(e.wm, 2)} × {fmt(e.hm, 2)} m
                  <span className="block text-[11.5px] text-neutral-400 dark:text-neutral-500">
                    {e.cols} × {e.rows}
                  </span>
                </td>
                <td className="py-1.5 pr-2">{fmt(e.adet)}</td>
                <td className="py-1.5 pr-2">
                  {fmt(e.resW)} × {fmt(e.resH)}
                </td>
                <td className="py-1.5 pr-2">{fmt(e.agirlik, 1)} kg</td>
                {isAdmin && <td className="py-1.5">{fmt(e.gucMax, 0)} W</td>}
              </tr>
            ))}
            {toplam && (
              <tr className="border-t-2 border-neutral-300 font-bold dark:border-[#39414f]">
                <td className="py-1.5 pr-2" colSpan={2}>
                  {t('panel.toplam')}
                </td>
                <td className="py-1.5 pr-2">
                  {/* Grubun duvarda kapladığı gerçek dış ölçü. */}
                  {toplam.enM > 0 ? fmt(toplam.enM, 2) + ' × ' + fmt(toplam.boyM, 2) + ' m' : fmt(toplam.alan, 2) + ' m²'}
                  {toplam.enM > 0 && (
                    <span className="block text-[11.5px] font-normal text-neutral-400 dark:text-neutral-500">
                      {fmt(toplam.alan, 2)} m²
                    </span>
                  )}
                </td>
                <td className="py-1.5 pr-2">{fmt(toplam.kabin)}</td>
                <td className="py-1.5 pr-2">
                  {fmt(toplam.resW)} × {fmt(toplam.resH)}
                </td>
                <td className="py-1.5 pr-2">{fmt(toplam.agirlik, 1)} kg</td>
                {isAdmin && <td className="py-1.5">{fmt(toplam.gucMax, 0)} W</td>}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Kart>
  ) : null

  // ---- VİDEO DUVARI: sadeleştirilmiş özellikler, "Bileşenler" bölümü yok ----
  if (isVideoWall) {
    const depthM = has ? (model.depthMm || 0) / 1000 : 0
    return (
      <>
      {(campaignPreview || campaignLocked || campaignLoading) && (
        <div className="mb-4">
          <CampaignQuoteCard
            preview={campaignPreview}
            rewardOptionId={campaignRewardId}
            onSelectReward={onCampaignReward}
            loading={campaignLoading}
            locked={campaignLocked}
            isAdmin={isAdmin}
            confirmAccepted={confirmAcceptedRevision}
            onConfirmAccepted={onConfirmAcceptedRevision}
          />
        </div>
      )}
      <Izgara>
        {ekranDokumu}
        {secenekler}
        <Kart baslik={t('sp.screenConfig')}>
          <Veri buyuk label={t('sp.lengthHeight')} value={has ? `${cols} ${t('sp.unit')} x ${rows} ${t('sp.unit')}` : DASH} />
          <Veri label={t('sp.totalScreens')} value={has ? `${fmt(total)} ${t('sp.unit')}` : DASH} />
        </Kart>

        <Kart baslik={t('sp.screenSpecs')} genis>
          <Veri
            label={t('sp.lengthHeightDepth')}
            value={has ? `${fmt(s.W, 3)} x ${fmt(s.H, 3)} x ${fmt(depthM, 2)} m` : DASH}
          />
          <Veri label={t('sp.diagonal')} value={has ? `${fmt(s.diagIn, 3)} ${t('sp.inch')}` : DASH} />
          <Veri label={t('sp.weight')} value={has ? `${fmt(s.weight, 1)} kg` : DASH} />
        </Kart>

        {isAdmin && (
        <Kart baslik={t('sp.power')}>
            <Veri buyuk label={t('sp.max')} value={has ? `${fmt(s.pMax, 2)} (W/h)` : DASH} />
            <Veri buyuk label={t('sp.typical')} value={has ? `${fmt(s.pTyp, 2)} (W/h)` : DASH} />
        </Kart>
        )}
      </Izgara>
      </>
    )
  }

  // Teknik özellikler ve bileşenler TEK ızgarada.
  return (
    <>
      {has && isAdmin && matchError && (
        <div className="mb-4 rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-500/10">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-amber-700 dark:text-amber-400">
            {t('sp.hwMatchError')}
          </div>
          <p className="m-0 mt-1 text-[13px] leading-relaxed text-amber-700 dark:text-amber-300">{matchError}</p>
        </div>
      )}

      {(campaignPreview || campaignLocked || campaignLoading) && (
        <div className="mb-4">
          <CampaignQuoteCard
            preview={campaignPreview}
            rewardOptionId={campaignRewardId}
            onSelectReward={onCampaignReward}
            loading={campaignLoading}
            locked={campaignLocked}
            isAdmin={isAdmin}
            confirmAccepted={confirmAcceptedRevision}
            onConfirmAccepted={onConfirmAcceptedRevision}
          />
        </div>
      )}

      <Izgara>
        {ekranDokumu}
        {secenekler}
        {/*
          Dizilim kendi kartını hak etmiyordu: tek satırlık bilgi için bir
          kart, hem yer yiyor hem de çoklu ekranda üstteki dökümü tekrar
          ediyordu. Ölçülerin yanında duruyor.
        */}
        <Kart baslik={t('sp.screenSpecs')} genis>
          <Veri label={toplamEtiket(t('sp.lengthHeight'))} value={has ? `${fmt(s.W, 3)} x ${fmt(s.H, 3)} m` : DASH} />
          <Veri label={t('sp.area')} value={has ? `${fmt(s.area, 3)} m²` : DASH} />
          {/* Kiosk gövdesi seçilmediyse satır yok. */}
          {/* Kod değil ürünün adı: kullanıcı kartlarda da adı görüyor. */}
          {kioskKod && <Veri label={t('kiosk.model')} value={t(kioskModeli(kioskKod).ad)} />}
          {/* Kalınlık bilgisi olmayan modelde satır yok: tahmin edilmiyor. */}
          {has && s.depthMm > 0 && (
            <Veri label={t('sp.depth')} value={`${fmt(s.depthMm)} mm`} />
          )}
          <Veri label={toplamEtiket(t('sp.diagonal'))} value={has ? `${fmt(s.diagIn, 1)} ${t('sp.inch')}` : DASH} />
          <Veri label={has ? birim('sp.weightCabinets') : t('sp.weight')} value={has ? `${fmt(s.weight, 1)} kg` : DASH} />
          {has && (
            <Veri
              label={t('sp.viewingDistance')}
              value={`${t('sp.viewDistNear')} ${fmt(s.viewDistBase, 1)} m · ${t('sp.viewDistBest')} ${fmt(s.viewDist, 1)} m`}
            />
          )}
        </Kart>

        {has && (
          <Kart baslik={t('sp.optical')}>
            <Veri buyuk label={t('sp.resolution')} value={`${fmt(s.resW)} x ${fmt(s.resH)}`} />
          </Kart>
        )}

        {has && isAdmin && (
          <Kart baslik={t('sp.power')} genis>
            <Veri buyuk label={t('sp.max')} value={`${fmt(s.pMax, 2)} ${t('sp.watt')}`} />
            <Veri buyuk label={t('sp.typical')} value={`${fmt(s.pTyp, 2)} ${t('sp.watt')}`} />
            <Veri label={`110V 20A ${t('sp.circuits')}`} value={circuitText(s.circuits.c110_20)} />
            <Veri label={`208V 20A ${t('sp.circuits')}`} value={circuitText(s.circuits.c208_20)} />
            <Veri label={`230V 13A ${t('sp.circuits')}`} value={circuitText(s.circuits.c230_13)} />
            <Veri label={`230V 16A ${t('sp.circuits')}`} value={circuitText(s.circuits.c230_16)} />
          </Kart>
        )}

        {has && isAdmin && (
          <Kart baslik={t('sp.heat')}>
            <Veri buyuk label={t('sp.max')} value={`${fmt(s.btuMax)} BTU`} />
            <Veri buyuk label={t('sp.typical')} value={`${fmt(s.btuTyp)} BTU`} />
          </Kart>
        )}

        {has && (
          <Kart baslik={t('sp.customerSelection')}>
            <Veri label={t('screen.type')} value={t(`screen.${screenType}`)} />
            <Veri label={t('sbox.heading')} value={sboxRedundancy === 'yes' ? t('common.yes') : t('common.no')} />
            <Veri
              label={t('sp.miniPc')}
              value={hasMiniPc === true ? t('common.yes') : hasMiniPc === false ? t('common.no') : DASH}
            />
          </Kart>
        )}

        {has && isAdmin && breakdown.length > 0 && (
          <Kart baslik={t('sp.matchedHardware')} genis>
            {baglanti && <Veri label={t('sp.link')} value={`${t('sp.baglantiTipi')}: ${baglanti}`} />}
            {breakdown.filter((x) => x.quantity > 0).map((x) => (
              <Veri key={x.key} label={x.name} value={`${fmt(x.quantity)} ${t('sp.unit')}`} />
            ))}
          </Kart>
        )}

        {has && isAdmin && (
          <Kart baslik={t('sp.package')} genis vurgulu>
            {baglanti && <Veri label={t('sp.link')} value={`${t('sp.baglantiTipi')}: ${baglanti}`} />}
            <Veri label={t('sp.pkg.module')} value={`${fmt(total)} ${t('sp.unit')}`} />
            <Veri label={t('sp.pkg.processor')} value={lineQty('processor', 1)} />
            {Number(preview?.alternativeProcessorQuantity) > 0 && preview?.alternativeProcessor && (
              <Veri
                label={t('sp.pkg.processorAlt')}
                value={`${fmt(preview.alternativeProcessorQuantity)} ${t('sp.unit')} · ${preview.alternativeProcessor}`}
              />
            )}
            <Veri label={t('sp.pkg.psu')} value={lineQty('powerSupply', total)} />
            <Veri
              label={t('sp.pkg.miniPc')}
              value={hasMiniPc ? lineQty('miniPc', 1) : t('sp.pkg.viaProcessor')}
            />
            <Veri label={t('sp.pkg.patch')} value={lineQty('patchCable', patchCableCount(receivingCards, preview?.requiredRj45Ports ?? 1))} />
            <Veri label={t('sp.pkg.receiving')} value={lineQty('receivingCard', receivingCards)} />
            {preview?.loopCardPlan && (
              <>
                <Veri
                  label={t('sp.pkg.loopMax')}
                  value={`${fmt(preview.loopCardPlan.maxCapacityCardCount)} ${t('sp.unit')} · ${preview.loopCardPlan.maxHorizontalGroups?.join(' + ') || '—'}`}
                />
                <Veri
                  label={t('sp.pkg.loopRec')}
                  value={`${fmt(preview.loopCardPlan.recommendedCardCount)} ${t('sp.unit')} · yatay ${preview.loopCardPlan.recommendedHorizontalGroups?.join(' + ') || '—'} · dikey ${preview.loopCardPlan.recommendedVerticalGroups?.join(' + ') || '—'}${preview.loopCardPlan.sizeSummary ? ` · ${preview.loopCardPlan.sizeSummary}` : ''}`}
                />
              </>
            )}
          </Kart>
        )}

        {/* --- Buradan sonrası eski "Bileşenler" bölümüydü, aynı ızgarada --- */}

        <Kart baslik={t('sp.ledCabinets')}>
          <Veri label={birim('sp.cabinetCount')} value={has ? `${fmt(total)} ${t('sp.unit')}` : DASH} />
          {has && <Veri label={birim('sp.spareCabinets')} value={`0 ${t('sp.unit')}`} />}
          {has && <Veri label={`${birim('sp.totalCabinets')} (${model.modelCode})`} value={`${fmt(total)} ${t('sp.units')}`} />}
        </Kart>

        {has && isAdmin && (
          <Kart baslik={t('sp.sbox')}>
            <Veri label={t('sp.model')} value={model.sboxCode || DASH} />
            <Veri label={t('sp.spare')} value={`${sboxRedundancy === 'yes' ? 1 : 0} ${t('sp.unit')}`} />
          </Kart>
        )}

        {has && isAdmin && (
          <Kart baslik={t('sp.jig')}>
            <Veri label={t('sp.model')} value={model.jigCode || DASH} />
          </Kart>
        )}

        {has && isAdmin && (
          <Kart baslik={t('sp.powerCord')}>
            <Veri label="110V" value={model.powerCord110Code || DASH} />
            <Veri label="220V" value={model.powerCord220Code || DASH} />
          </Kart>
        )}

        {has && isAdmin && <KitKarti genis baslik={t('sp.frameKit')} eylem={t('sp.viewQuantity')} />}
        {has && isAdmin && <KitKarti genis baslik={t('sp.decoKit')} eylem={t('sp.viewQuantity')} />}
      </Izgara>
    </>
  )
}

/**
 * Teknik Özellikler pop-up'ı (Bileşenler de bunun içinde).
 *
 * Dışarıdan kontrol edilir: `open` false ise hiç render edilmez.
 * Başlık şeridi sabit kalır, yalnızca içerik kayar.
 */
export default function SpecsSection({ open = false, onClose, ...props }) {
  const { t } = useLang()

  // Esc ile kapatma
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Pencere açıkken arkadaki sayfa kaymasın (mobilde kaydırma devri)
  useGovdeKilidi(open)

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#001334]/45 p-0 sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex h-full max-h-full w-full flex-col overflow-hidden border border-neutral-200 bg-white shadow-[0_18px_50px_-18px_rgba(0,19,52,0.35)] dark:border-[#2c333f] dark:bg-[#12161d] sm:h-[88vh] sm:w-[92vw] sm:max-w-[1360px] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Başlık şeridi — içerik kayarken yerinde kalır */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-neutral-200 px-4 py-4 dark:border-[#2c333f] sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="mt-1 h-5 w-1 shrink-0 rounded-full bg-brand" />
            <div className="min-w-0">
              <h2 className="m-0 text-[19px] font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
                {t('sp.title')}
              </h2>
              <p className="m-0 mt-0.5 text-[12.5px] leading-snug text-neutral-500 dark:text-neutral-400">
                {t('sp.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('exp.close')}
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-brand dark:text-neutral-500 dark:hover:bg-[#1b2029]"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {/* İçerik */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-neutral-50 px-4 py-5 dark:bg-[#12161d] sm:px-6">
          <SpecsBody {...props} />
          <div className="mt-5 space-y-1 border-t border-neutral-200 pt-4 text-[11px] leading-relaxed text-neutral-400 dark:border-[#2c333f] dark:text-neutral-500">
            <p className="m-0">{t('sp.footnote1')}</p>
            <p className="m-0">{t('sp.footnote2')}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
