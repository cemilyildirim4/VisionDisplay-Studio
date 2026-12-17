import { useState } from 'react'
import { useLang } from './useLang.js'
import {
  catalogChoices,
  currentTierProgress,
  nextGiftChoice,
  nextTierProgress,
  formatUsdMoney,
  rewardKindLabel,
  wonGiftChoice,
} from './campaignQuote.js'

function Para({ n }) {
  return <span className="tabular-nums">{formatUsdMoney(n)}</span>
}

function GiftBadge({ compact }) {
  const { t } = useLang()
  return (
    <span
      className={`inline-flex items-center rounded-full bg-accent px-2 font-bold uppercase tracking-[0.08em] text-white ${
        compact ? 'h-5 text-[9px]' : 'h-5 px-2.5 text-[10px]'
      }`}
    >
      {t('cq.giftBadge')}
    </span>
  )
}

function ProductThumb({ choice, compact, badge }) {
  const { t } = useLang()
  const size = compact ? 'h-16 w-16' : 'h-[4.5rem] w-[4.5rem]'
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-lg ring-1 ring-black/5 dark:ring-white/10 ${size}`}>
      {choice?.productImageUrl ? (
        <img
          src={choice.productImageUrl}
          alt=""
          className={`${size} object-cover bg-neutral-100 dark:bg-[#1b2029]`}
        />
      ) : (
        <span
          className={`flex ${size} items-center justify-center bg-neutral-100 text-[10px] font-semibold text-neutral-400 dark:bg-[#1b2029]`}
        >
          {t('cq.product')}
        </span>
      )}
      {badge && (
        <span className="absolute inset-x-0 bottom-0 bg-accent/95 py-0.5 text-center text-[8px] font-bold uppercase tracking-[0.12em] text-white">
          {t('cq.giftBadge')}
        </span>
      )}
    </div>
  )
}

function ProgressTrack({ progress, complete }) {
  const { t } = useLang()
  if (!progress) return null
  const pct = complete ? 100 : Math.round(progress.percent)
  return (
    <div className="mt-3">
      <div className="flex items-baseline justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
        <span>
          {t('cq.quoteTotal')} <strong className="text-neutral-800 dark:text-neutral-100"><Para n={progress.current} /></strong>
        </span>
        <span>
          {t('cq.progressPct')} <strong className="tabular-nums text-neutral-800 dark:text-neutral-100">%{pct}</strong>
        </span>
      </div>
      <div
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-neutral-200 dark:bg-[#2c333f]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${
            complete ? 'bg-emerald-500' : 'bg-brand'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-neutral-400 dark:text-neutral-500">
        <span className="tabular-nums"><Para n={0} /></span>
        <span className="tabular-nums"><Para n={progress.target} /></span>
      </div>
    </div>
  )
}

function ProductRow({ choice, t }) {
  const isGift = choice.rewardType === 'Gift'
  return (
    <li className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white px-2.5 py-2 dark:border-[#2c333f] dark:bg-[#161a21]">
      <ProductThumb choice={choice} compact badge={isGift} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-neutral-900 dark:text-neutral-50">
          {choice.productName || t('cq.product')}
        </span>
        <span className="block text-[12px] text-neutral-500 dark:text-neutral-400">
          {isGift ? t('cq.giftBadge') : rewardKindLabel(choice)}
        </span>
      </span>
    </li>
  )
}

export default function CampaignQuoteCard({
  preview,
  rewardOptionId,
  onSelectReward,
  loading = false,
  locked = false,
  isAdmin = false,
  confirmAccepted = false,
  onConfirmAccepted,
  compact = false,
}) {
  const { t } = useLang()
  const [showCatalog, setShowCatalog] = useState(false)

  if (locked) {
    return (
      <section className="rounded-xl border border-amber-300/80 bg-amber-50 px-4 py-3.5 dark:border-amber-700/60 dark:bg-amber-950/30">
        <h3 className="m-0 text-[14px] font-bold text-neutral-900 dark:text-neutral-50">{t('cq.opportunityTitle')}</h3>
        <p className="m-0 mt-1.5 text-[13px] leading-relaxed text-amber-800 dark:text-amber-200">{t('cq.acceptedLock')}</p>
        {isAdmin && typeof onConfirmAccepted === 'function' && (
          <label className="mt-3 flex cursor-pointer items-start gap-2 text-[13px] text-neutral-700 dark:text-neutral-300">
            <input
              type="checkbox"
              className="mt-0.5 accent-brand"
              checked={confirmAccepted}
              onChange={(e) => onConfirmAccepted(e.target.checked)}
            />
            {t('cq.adminConfirm')}
          </label>
        )}
      </section>
    )
  }

  if (!preview && !loading) return null
  const campaign = preview?.campaign
  if (!campaign && !loading) return null

  const qualified = !!preview?.qualified
  const won = wonGiftChoice(preview, rewardOptionId)
  const nextGift = nextGiftChoice(preview)
  const nextProgress = nextTierProgress(preview)
  const doneProgress = currentTierProgress(preview)
  const spotlight = qualified ? won : nextGift
  const isGift = (spotlight?.rewardType || 'Gift') === 'Gift'
  const nextChoices = catalogChoices(preview, { next: true })
  const wonChoices = catalogChoices(preview, { next: false })
  const catalog = qualified
    ? [...wonChoices, ...nextChoices.filter((c) => !wonChoices.some((w) => w.id && w.id === c.id))]
    : nextChoices
  const choices = Array.isArray(preview?.rewardChoices) && preview.rewardChoices.length > 0
    ? preview.rewardChoices
    : (preview?.eligibleRewards || []).map((r) => ({ ...r, productName: r.productName || '' }))
  const selectedId = rewardOptionId || preview?.selectedReward?.id || null
  const many = choices.length > 1

  return (
    <section className="overflow-hidden rounded-xl border border-brand/20 bg-white dark:border-brand/30 dark:bg-[#161a21]">
      <div className={`flex items-start justify-between gap-3 border-b border-brand/10 bg-brand/[0.06] dark:bg-brand/10 ${compact ? 'px-3 py-2.5' : 'px-4 py-3'}`}>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-brand">
            {t('cq.opportunityTitle')}
          </div>
          {campaign?.name && (
            <h3 className="m-0 mt-0.5 truncate text-[14px] font-bold text-neutral-900 dark:text-neutral-50">
              {campaign.name}
            </h3>
          )}
        </div>
        {loading && (
          <span className="shrink-0 text-[11px] text-neutral-400">{t('cq.updating')}</span>
        )}
      </div>

      <div className={compact ? 'px-3 py-3' : 'px-4 py-3.5'}>
        {preview?.changeMessage && (
          <p className="m-0 mb-3 rounded-lg bg-amber-50 px-2.5 py-2 text-[12.5px] leading-relaxed text-amber-900 dark:bg-amber-950/40 dark:text-amber-100" role="status">
            {preview.changeMessage}
          </p>
        )}

        {qualified ? (
          <>
            <p className="m-0 rounded-lg bg-emerald-50 px-2.5 py-2 text-[13px] font-semibold leading-relaxed text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              {t('cq.congrats')}
            </p>
            {won && !many && (
              <div className="mt-3 flex items-center gap-3">
                <ProductThumb choice={won} compact={compact} badge={isGift} />
                <div className="min-w-0">
                  <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-400">
                    {isGift ? t('cq.wonGift') : t('cq.tier')}
                  </div>
                  <div className="truncate text-[14px] font-bold text-neutral-900 dark:text-neutral-50">
                    {won.productName || t('cq.product')}
                  </div>
                  {preview.tier?.name && (
                    <div className="mt-0.5 text-[12px] text-neutral-500 dark:text-neutral-400">
                      {preview.tier.name}
                      {preview.tier.basePrice != null && (
                        <>
                          {' · '}
                          <Para n={preview.tier.basePrice} />
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
            <ProgressTrack progress={doneProgress} complete />

            {preview?.needsRewardSelection && (
              <p className="m-0 mt-2 text-[12.5px] font-semibold text-brand">{t('cq.pickReward')}</p>
            )}

            {qualified && many && won?.productName && (
              <p className="m-0 mt-2 text-[13px] text-neutral-700 dark:text-neutral-300">
                {t('cq.wonGift')}: <strong>{won.productName}</strong>
              </p>
            )}

            {many && choices.length > 0 && (
              <ul className="m-0 mt-3 list-none space-y-2 p-0">
                {choices.map((choice) => {
                  const active = choice.id === selectedId
                  const Inner = many ? 'button' : 'div'
                  return (
                    <li key={choice.id}>
                      <Inner
                        type={many ? 'button' : undefined}
                        onClick={many ? () => onSelectReward?.(choice.id) : undefined}
                        className={`flex w-full items-center gap-3 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? 'border-brand bg-brand/[0.06] dark:bg-brand/10'
                            : 'border-neutral-200 bg-white/70 dark:border-[#2c333f] dark:bg-[#161a21]/70'
                        } ${many ? 'cursor-pointer hover:border-brand' : ''}`}
                      >
                        <ProductThumb choice={choice} compact badge={choice.rewardType === 'Gift'} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-semibold text-neutral-900 dark:text-neutral-50">
                            {choice.productName || t('cq.product')}
                          </span>
                          <span className="block text-[12px] text-neutral-500 dark:text-neutral-400">
                            {rewardKindLabel(choice)}
                            {choice.listPrice > 0 && (
                              <>
                                {' · '}
                                <Para n={choice.listPrice} />
                              </>
                            )}
                          </span>
                        </span>
                        {active && (
                          <span className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-brand">
                            {t('cq.selected')}
                          </span>
                        )}
                      </Inner>
                    </li>
                  )
                })}
              </ul>
            )}

            {nextProgress && nextGift && (
              <div className="mt-3 rounded-lg border border-dashed border-brand/30 bg-brand/[0.04] px-3 py-2.5 dark:bg-brand/10">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-brand">
                  {t('cq.nextOpportunity')}
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <ProductThumb choice={nextGift} compact badge={nextGift.rewardType !== 'Discount'} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-semibold text-neutral-900 dark:text-neutral-50">
                      {nextGift.productName || t('cq.product')}
                    </div>
                    <div className="mt-0.5 text-[12px] text-neutral-500">
                      {t('cq.remainingLabel')}{' '}
                      <strong className="tabular-nums text-neutral-800 dark:text-neutral-100">
                        <Para n={nextProgress.remaining} />
                      </strong>
                    </div>
                  </div>
                </div>
                <p className="m-0 mt-2 text-[12px] leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {t('cq.addForNext')}
                </p>
                <ProgressTrack progress={nextProgress} />
              </div>
            )}
          </>
        ) : (
          <>
            {spotlight && (
              <div className="flex items-center gap-3">
                <ProductThumb choice={spotlight} compact={compact} badge={isGift} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-bold leading-snug text-neutral-900 dark:text-neutral-50">
                    {spotlight.productName || t('cq.product')}
                  </div>
                  {isGift && (
                    <div className="mt-1.5">
                      <GiftBadge compact={compact} />
                    </div>
                  )}
                </div>
              </div>
            )}

            {nextProgress && (
              <div className="mt-3">
                <div className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400">
                  {t('cq.remainingLabel')}
                </div>
                <div className="mt-0.5 text-[26px] font-bold leading-none tracking-tight text-brand">
                  <Para n={nextProgress.remaining} />
                </div>
                <p className="m-0 mt-2 text-[12.5px] leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {t('cq.addToQualify')}
                </p>
                <ProgressTrack progress={nextProgress} />
              </div>
            )}
          </>
        )}

        {catalog.length > 0 && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowCatalog((v) => !v)}
              className="inline-flex min-h-[40px] w-full items-center justify-center rounded-lg border border-brand/30 bg-white px-3 text-[13px] font-semibold text-brand transition-colors hover:border-brand hover:bg-brand/[0.06] dark:bg-[#161a21] dark:hover:bg-brand/10"
            >
              {showCatalog ? t('cq.hideProducts') : t('cq.viewProducts')}
            </button>
            {showCatalog && (
              <div className="mt-2">
                <div className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-400">
                  {t('cq.productsTitle')}
                </div>
                <ul className="m-0 list-none space-y-2 p-0">
                  {catalog.map((choice, i) => (
                    <ProductRow key={choice.id || `${choice.productName}-${i}`} choice={choice} t={t} />
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
