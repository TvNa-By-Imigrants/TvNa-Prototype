import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { Plan, PlanInput } from "@repo/contracts"

import {
  createPlan,
  deletePlan,
  fetchPlanById,
  updatePlan,
} from "@/lib/plans-api"
import { planKeys } from "./keys"

/**
 * UI side effects (local state, toasts) stay with the caller; these hooks own
 * the data concerns: the API call and cache invalidation.
 */

type SavePlanVariables = { id: string | null; input: PlanInput }

export function useSavePlan(callbacks: {
  onSuccess?: (plan: Plan) => void
  onError?: (error: unknown) => void
} = {}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: SavePlanVariables) =>
      id ? updatePlan(id, input) : createPlan(input),
    onSuccess: async (plan) => {
      callbacks.onSuccess?.(plan)
      await queryClient.invalidateQueries({ queryKey: planKeys.all })
    },
    onError: callbacks.onError,
  })
}

/** Loads one plan by id. Does not touch the cache. */
export function useOpenPlan(callbacks: {
  onSuccess?: (plan: Plan) => void
  onError?: (error: unknown) => void
} = {}) {
  return useMutation({
    mutationFn: fetchPlanById,
    onSuccess: callbacks.onSuccess,
    onError: callbacks.onError,
  })
}

export function useDeletePlan(callbacks: {
  onSuccess?: (deletedId: string) => void
  onError?: (error: unknown) => void
} = {}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deletePlan,
    onSuccess: async (_result, deletedId) => {
      callbacks.onSuccess?.(deletedId)
      await queryClient.invalidateQueries({ queryKey: planKeys.all })
    },
    onError: callbacks.onError,
  })
}
