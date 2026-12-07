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
    if (!enabled || !isAuthenticated) {
      setPreview(null)
      return
    }
    if (locked) {
      setPreview({ locked: true, qualified: false })
      return
    }

    const hw = Number(hardwareSubtotal)
    const labor = Number(laborCost)
    if (!Number.isFinite(hw) || !Number.isFinite(labor) || hw < 0 || labor < 0) {
      setPreview(null)
      return
    }

    const ac = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true)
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
        if (!res.ok) {
          setPreview(null)
          return
        }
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
        if (!ac.signal.aborted) setPreview(null)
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
