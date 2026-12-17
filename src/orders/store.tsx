import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  tryAssign,
  tryCancel,
  tryComplete,
  tryCreate,
  tryOpenBook,
  type OfficeState,
  type OrderDraft,
  type Result,
} from './logic'
import { createSeed } from './seed'

const STORAGE_KEY = 'deliverit.orders.v1'

function loadState(): OfficeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createSeed()
    const parsed = JSON.parse(raw) as OfficeState
    if (parsed?.version !== 2 || !Array.isArray(parsed.orders) || !Array.isArray(parsed.captains)) {
      return createSeed()
    }
    return parsed
  } catch {
    return createSeed()
  }
}

type OrdersApi = {
  state: OfficeState
  createOrder: (draft: OrderDraft) => Result
  assignOrder: (orderNumber: number, captainId: string, overrideReason: string) => Result
  completeOrder: (orderNumber: number) => Result
  cancelOrder: (orderNumber: number, reason: string, consumeSheet: boolean) => Result
  openBook: (captainId: string) => Result
  resetDemo: () => void
}

const OrdersContext = createContext<OrdersApi | null>(null)

export function OrdersProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OfficeState>(loadState)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }, [state])

  const api = useMemo<OrdersApi>(() => {
    const commit = (result: Result) => {
      if (result.ok) setState(result.state)
      return result
    }
    return {
      state,
      createOrder: (draft) => commit(tryCreate(stateRef.current, draft, Date.now())),
      assignOrder: (orderNumber, captainId, overrideReason) =>
        commit(tryAssign(stateRef.current, orderNumber, captainId, overrideReason, Date.now())),
      completeOrder: (orderNumber) => commit(tryComplete(stateRef.current, orderNumber, Date.now())),
      cancelOrder: (orderNumber, reason, consumeSheet) =>
        commit(tryCancel(stateRef.current, orderNumber, reason, consumeSheet, Date.now())),
      openBook: (captainId) => commit(tryOpenBook(stateRef.current, captainId, Date.now())),
      resetDemo: () => setState(createSeed(Date.now())),
    }
  }, [state])

  return <OrdersContext.Provider value={api}>{children}</OrdersContext.Provider>
}

export function useOrders() {
  const value = useContext(OrdersContext)
  if (!value) throw new Error('useOrders must be used inside OrdersProvider')
  return value
}
