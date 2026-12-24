import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  tryAddActivity,
  tryAddDebt,
  tryAddExpense,
  tryAssign,
  tryCancel,
  tryComplete,
  tryCreate,
  tryOpenBook,
  tryPay,
  trySettleDebt,
  tryUpdateSettings,
  type ActivityDraft,
  type DebtDraft,
  type ExpenseDraft,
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
    const parsed = JSON.parse(raw) as {
      version?: number
      nextNumber?: number
      captains?: OfficeState['captains']
      orders?: OfficeState['orders']
      payments?: OfficeState['payments']
      debts?: OfficeState['debts']
      expenses?: OfficeState['expenses']
      activity?: OfficeState['activity']
      settings?: OfficeState['settings']
    }
    if (!Array.isArray(parsed.orders) || !Array.isArray(parsed.captains) || parsed.nextNumber == null) {
      return createSeed()
    }
    const seed = createSeed()
    const desk = {
      debts: Array.isArray(parsed.debts) ? parsed.debts : seed.debts,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : seed.expenses,
      activity: Array.isArray(parsed.activity) ? parsed.activity : seed.activity,
      settings: parsed.settings?.branch ? parsed.settings : seed.settings,
    }
    if (parsed.version === 3) {
      return {
        version: 5,
        nextNumber: parsed.nextNumber,
        captains: parsed.captains,
        orders: parsed.orders,
        payments: [],
        ...desk,
      }
    }
    if (parsed.version === 4 || parsed.version === 5) {
      if (parsed.version === 4 && !Array.isArray(parsed.payments)) return createSeed()
      return {
        version: 5,
        nextNumber: parsed.nextNumber,
        captains: parsed.captains,
        orders: parsed.orders,
        payments: Array.isArray(parsed.payments) ? parsed.payments : [],
        ...desk,
      }
    }
    return createSeed()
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
  payCaptain: (captainId: string, amount: number) => Result
  addDebt: (draft: DebtDraft) => Result
  settleDebt: (debtId: string, amount: string) => Result
  addExpense: (draft: ExpenseDraft) => Result
  addActivity: (draft: ActivityDraft) => Result
  updateSettings: (branch: string) => Result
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
      payCaptain: (captainId, amount) => commit(tryPay(stateRef.current, captainId, amount, Date.now())),
      addDebt: (draft) => commit(tryAddDebt(stateRef.current, draft, Date.now())),
      settleDebt: (debtId, amount) => commit(trySettleDebt(stateRef.current, debtId, amount, Date.now())),
      addExpense: (draft) => commit(tryAddExpense(stateRef.current, draft, Date.now())),
      addActivity: (draft) => commit(tryAddActivity(stateRef.current, draft, Date.now())),
      updateSettings: (branch) => commit(tryUpdateSettings(stateRef.current, branch)),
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
