import { useCallback, useEffect, useRef, useState } from 'react'
import { API_URL, apiFetch } from './apiClient.js'
import { quoteCampaignBlocked } from './campaignQuote.js'

/**
 * Taslak teklifte kampanyayı canlı hesaplar. Sunucu kademe ve ödülü seçer;
 * istemci yalnızca seçimi ve kilit durumunu taşır.
 */
export function useCampaignQuote({
  hardwareSubtotal,
  laborCost,
  enabled,
  isAuthenticated,
  sourceStatus,
  isAdmin,
  confirmAccepted = false,
}) {
  const [preview, setPreview] = useState(null)
  const [rewardOptionId, setRewardOptionId] = useState(null)
  const [loading, setLoading] = useState(false)
  const rewardRef = useRef(null)
  const previousTierRef = useRef(null)
  const [rewardNonce, setRewardNonce] = useState(0)
  const locked = quoteCampaignBlocked(sourceStatus, isAdmin, confirmAccepted)

  const selectReward = useCallback((id) => {
    rewardRef.current = id
    setRewardOptionId(id)
    setRewardNonce((n) => n + 1)
  }, [])

  const hydrate = useCallback(({ rewardOptionId: reward, previousTierId } = {}) => {
    rewardRef.current = reward ?? null
    previousTierRef.current = previousTierId ?? null
    setRewardOptionId(reward ?? null)
  }, [])

  useEffect(() => {
    if (!isAuthenticated || !enabled) {
      setPreview(null)
      setLoading(false)
      return
    }
    if (locked) {
      setPreview({ locked: true, qualified: false })
      setLoading(false)
      return
    }

    const hw = Number(hardwareSubtotal)
    const labor = Number(laborCost)
    /*
     * Mini PC evet/hayır donanım önizlemesini yeniden çeker; o sırada
     * tutarlar bir an tanımsız kalabilir. Önizlemeyi silmek kampanya
     * kartını unmount eder (gel-git). Son geçerli kart durur.
     */
    if (!Number.isFinite(hw) || !Number.isFinite(labor) || hw < 0 || labor < 0) {
      return
    }

    setLoading(true)
    const ac = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch(`${API_URL}/api/campaigns/quote-preview`, {
          method: 'POST',
          auth: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hardwareSubtotal: hw,
            laborCost: labor,
            rewardOptionId: rewardRef.current,
            previousTierId: previousTierRef.current,
          }),
          signal: ac.signal,
        })
        const body = await res.json().catch(() => ({}))
        if (ac.signal.aborted) return
        if (!res.ok) return
        setPreview(body)
        if (body.selectedReward?.id && body.selectedReward.id !== rewardRef.current) {
          rewardRef.current = body.selectedReward.id
          setRewardOptionId(body.selectedReward.id)
        } else if (body.needsRewardSelection) {
          rewardRef.current = null
          setRewardOptionId(null)
        }
        previousTierRef.current = body.tier?.id ?? null
      } catch {
        /* Önceki kart kalsın; Mini PC geçişinde boşalma olmasın. */
      } finally {
        if (!ac.signal.aborted) setLoading(false)
      }
    }, 280)

    return () => {
      ac.abort()
      clearTimeout(timer)
    }
  }, [hardwareSubtotal, laborCost, enabled, isAuthenticated, locked, rewardNonce])

  return {
    preview,
    rewardOptionId,
    selectReward,
    hydrate,
    loading,
    locked,
  }
}
