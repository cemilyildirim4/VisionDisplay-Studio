import { useLang } from './useLang.js'
import { displayUpsell, formatUsdMoney, rewardKindLabel } from './campaignQuote.js'

function Para({ n }) {
  return <span className="tabular-nums">{formatUsdMoney(n)}</span>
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
  if (locked) {
    return (
      <section className="rounded-xl border border-amber-300/80 bg-amber-50 px-4 py-3.5 dark:border-amber-700/60 dark:bg-amber-950/30">
        <h3 className="m-0 text-[14px] font-bold text-neutral-900 dark:text-neutral-50">{t('cq.title')}</h3>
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

  const choices = Array.isArray(preview?.rewardChoices) && preview.rewardChoices.length > 0
    ? preview.rewardChoices
    : (preview?.eligibleRewards || []).map((r) => ({ ...r, productName: r.productName || '' }))
  const selectedId = rewardOptionId || preview?.selectedReward?.id || null
  const selected = choices.find((c) => c.id === selectedId) || preview?.selectedReward
  const upsell = displayUpsell(preview)
  const many = choices.length > 1

  return (
    <section
      className={`rounded-xl border border-brand/25 bg-brand/[0.06] px-4 py-3.5 dark:bg-brand/10 ${
        compact ? '' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-brand">
            {t('cq.title')}
          </div>
          <h3 className="m-0 mt-0.5 text-[15px] font-bold text-neutral-900 dark:text-neutral-50">
            {campaign?.name || t('cq.active')}
          </h3>
        </div>
        {loading && (
          <span className="shrink-0 text-[11px] text-neutral-400">{t('cq.updating')}</span>
        )}
      </div>

      {preview?.qualified ? (
        <p className="m-0 mt-2 text-[13px] text-neutral-700 dark:text-neutral-300">
          {t('cq.tier')}: <strong>{preview.tier?.name}</strong>
          {preview.tier?.basePrice != null && (
            <>
              {' · '}
              <Para n={preview.tier.basePrice} />
            </>
          )}
        </p>
      ) : (
        <p className="m-0 mt-2 text-[13px] text-neutral-600 dark:text-neutral-400">{t('cq.notQualified')}</p>
      )}

      {preview?.changeMessage && (
        <p className="m-0 mt-2 rounded-lg bg-white/80 px-2.5 py-2 text-[12.5px] leading-relaxed text-neutral-800 dark:bg-black/20 dark:text-neutral-100" role="status">
          {preview.changeMessage}
        </p>
      )}

      {preview?.needsRewardSelection && (
        <p className="m-0 mt-2 text-[12.5px] font-semibold text-brand">{t('cq.pickReward')}</p>
      )}

      {preview?.qualified && choices.length > 0 && (
        <ul className={`m-0 mt-3 list-none space-y-2 p-0 ${many ? '' : ''}`}>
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
                      ? 'border-brand bg-white dark:bg-[#161a21]'
                      : 'border-neutral-200 bg-white/70 dark:border-[#2c333f] dark:bg-[#161a21]/70'
                  } ${many ? 'cursor-pointer hover:border-brand' : ''}`}
                >
                  {choice.productImageUrl ? (
                    <img
                      src={choice.productImageUrl}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-md object-cover bg-neutral-100 dark:bg-[#1b2029]"
                    />
                  ) : (
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-neutral-100 text-[10px] font-semibold text-neutral-400 dark:bg-[#1b2029]">
                      LED
                    </span>
                  )}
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

      {preview?.qualified && selected && (
        <div className="mt-3 grid grid-cols-2 gap-2 text-[12.5px]">
          <div>
            <div className="text-[11px] uppercase tracking-[0.06em] text-neutral-400">{t('cq.discount')}</div>
            <div className="font-semibold text-neutral-900 dark:text-neutral-50">
              <Para n={preview.discountAmount || selected.discountAmount || 0} />
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-[0.06em] text-neutral-400">
              {preview.giftValue > 0 || selected.giftValue > 0 ? t('cq.gift') : t('cq.customerPays')}
            </div>
            <div className="font-semibold text-neutral-900 dark:text-neutral-50">
              {preview.giftValue > 0 || selected.giftValue > 0 ? (
                <Para n={preview.giftValue || selected.giftValue} />
              ) : (
                <Para n={preview.customerAmount ?? selected.customerAmount ?? 0} />
              )}
            </div>
          </div>
        </div>
      )}

      {upsell && (
        <p className="m-0 mt-3 text-[12.5px] leading-relaxed text-neutral-700 dark:text-neutral-300">
          {upsell}
        </p>
      )}
    </section>
  )
}
