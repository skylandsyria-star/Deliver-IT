import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  tryAddActivity,
  tryAddCaptain,
  tryAddCustomer,
  tryAddCustomerCategory,
  INDIVIDUAL_CUSTOMER,
  tryAddDebt,
  tryAddExpense,
  tryAssign,
  tryCancel,
  tryComplete,
  tryCreate,
  tryCloseDay,
  tryDeleteCaptain,
  tryOpenBook,
  tryPay,
  tryRestoreOrder,
  trySetCaptainActive,
  trySetCaptainShift,
  trySettleDebt,
  tryUpdateCustomer,
  tryUpdateFee,
  tryUpdateSettings,
  type ActivityDraft,
  type CaptainDraft,
  type CustomerDraft,
  type CustomerResult,
  type DebtDraft,
  type ExpenseDraft,
  type OfficeState,
  type OrderDraft,
  type Result,
} from './logic'
import { EMPTY_CYCLE, customersFromOrders } from './logic'
import { createSeed } from './seed'
import { IMPORTED_CUSTOMERS } from './imported-customers'
import { notifyDayClosed, notifyOrderEvent, notifyPaymentRecorded } from '../webhooks/svix'

const STORAGE_KEY = 'deliverit.orders.v1'

function cycleFields(parsed: {
  lastClosedAt?: number
  lastClosedDay?: string | null
  carriedByCaptain?: Record<string, number>
  closes?: OfficeState['closes']
}) {
  return {
    lastClosedAt: Number(parsed.lastClosedAt) > 0 ? Number(parsed.lastClosedAt) : EMPTY_CYCLE.lastClosedAt,
    lastClosedDay: typeof parsed.lastClosedDay === 'string' ? parsed.lastClosedDay : EMPTY_CYCLE.lastClosedDay,
    carriedByCaptain:
      parsed.carriedByCaptain && typeof parsed.carriedByCaptain === 'object' ? parsed.carriedByCaptain : EMPTY_CYCLE.carriedByCaptain,
    closes: Array.isArray(parsed.closes) ? parsed.closes : EMPTY_CYCLE.closes,
  }
}

function withImportedCustomers(customers: OfficeState['customers']): OfficeState['customers'] {
  const known = new Set(customers.map((customer) => customer.id))
  const missing = IMPORTED_CUSTOMERS.filter((customer) => !known.has(customer.id))
  return missing.length ? [...customers, ...missing] : customers
}

function loadState(): OfficeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createSeed()
    const parsed = JSON.parse(raw) as Omit<Partial<OfficeState>, 'version'> & {
      version?: number
      nextNumber?: number
      captains?: OfficeState['captains']
      orders?: OfficeState['orders']
      customers?: OfficeState['customers']
      customerCategories?: OfficeState['customerCategories']
    }
    if (!Array.isArray(parsed.orders) || !Array.isArray(parsed.captains) || parsed.nextNumber == null) {
      return createSeed()
    }
    const seed = createSeed()
    const storedBranch = parsed.settings?.branch?.replaceAll('فرع', 'مكتب')
    const desk = {
      debts: Array.isArray(parsed.debts) ? parsed.debts : seed.debts,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : seed.expenses,
      activity: Array.isArray(parsed.activity) ? parsed.activity : seed.activity,
      settings: storedBranch ? { branch: storedBranch } : seed.settings,
    }
    const captains = parsed.captains.map((captain) => ({ ...captain, shiftId: captain.shiftId ?? null }))
    const rawCustomers = Array.isArray(parsed.customers) ? parsed.customers : customersFromOrders(parsed.orders)
    const customers = withImportedCustomers(
      rawCustomers.map((customer) => ({
        ...customer,
        category: typeof customer.category === 'string' && customer.category.trim() ? customer.category : INDIVIDUAL_CUSTOMER,
        logo: typeof customer.logo === 'string' && customer.logo.startsWith('data:image/') ? customer.logo : null,
      })),
    )
    const customerCategories = Array.isArray(parsed.customerCategories)
      ? parsed.customerCategories.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : []
    if (parsed.version === 3) {
      return {
        version: 8,
        nextNumber: parsed.nextNumber,
        captains,
        orders: parsed.orders,
        customers,
        customerCategories,
        payments: [],
        ...desk,
        ...EMPTY_CYCLE,
      }
    }
    if (
      parsed.version === 4 ||
      parsed.version === 5 ||
      parsed.version === 6 ||
      parsed.version === 7 ||
      parsed.version === 8
    ) {
      if (parsed.version === 4 && !Array.isArray(parsed.payments)) return createSeed()
      return {
        version: 8,
        nextNumber: parsed.nextNumber,
        captains,
        orders: parsed.orders,
        customers,
        customerCategories,
        payments: Array.isArray(parsed.payments) ? parsed.payments : [],
        ...desk,
        ...cycleFields(parsed),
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
  updateFee: (orderNumber: number, fee: string) => Result
  cancelOrder: (orderNumber: number, reason: string, consumeSheet: boolean) => Result
  restoreOrder: (orderNumber: number) => Result
  openBook: (captainId: string) => Result
  payCaptain: (captainId: string, amount: number) => Result
  closeDay: () => Result
  addDebt: (draft: DebtDraft) => Result
  settleDebt: (debtId: string, amount: string) => Result
  addExpense: (draft: ExpenseDraft) => Result
  addActivity: (draft: ActivityDraft) => Result
  updateSettings: (branch: string) => Result
  addCaptain: (draft: CaptainDraft) => Result
  addCustomer: (draft: CustomerDraft) => CustomerResult
  updateCustomer: (customerId: string, draft: CustomerDraft) => CustomerResult
  addCustomerCategory: (name: string) => CustomerResult
  setCaptainActive: (captainId: string, active: boolean) => Result
  deleteCaptain: (captainId: string) => Result
  setCaptainShift: (captainId: string, shiftId: string | null) => Result
  resetDemo: () => void
}

const OrdersContext = createContext<OrdersApi | null>(null)

export function OrdersProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OfficeState>(loadState)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // التخزين ممتلئ أو غير متاح. نُبقي الحالة في الذاكرة حتى لا يتعطل التطبيق.
    }
  }, [state])

  const api = useMemo<OrdersApi>(() => {
    const commit = (result: Result) => {
      if (result.ok) setState(result.state)
      return result
    }
    const commitCustomer = (result: CustomerResult) => {
      if (result.ok) setState(result.state)
      return result
    }
    const notify = (result: Result, event: 'order.created' | 'order.assigned' | 'order.completed' | 'order.cancelled') => {
      if (result.ok) notifyOrderEvent(event, result.state, result.orderNumber)
      return result
    }
    return {
      state,
      createOrder: (draft) => notify(commit(tryCreate(stateRef.current, draft, Date.now())), 'order.created'),
      assignOrder: (orderNumber, captainId, overrideReason) =>
        notify(commit(tryAssign(stateRef.current, orderNumber, captainId, overrideReason, Date.now())), 'order.assigned'),
      completeOrder: (orderNumber) =>
        notify(commit(tryComplete(stateRef.current, orderNumber, Date.now())), 'order.completed'),
      updateFee: (orderNumber, fee) => commit(tryUpdateFee(stateRef.current, orderNumber, fee)),
      cancelOrder: (orderNumber, reason, consumeSheet) =>
        notify(commit(tryCancel(stateRef.current, orderNumber, reason, consumeSheet, Date.now())), 'order.cancelled'),
      restoreOrder: (orderNumber) =>
        notify(commit(tryRestoreOrder(stateRef.current, orderNumber, Date.now())), 'order.created'),
      openBook: (captainId) => commit(tryOpenBook(stateRef.current, captainId, Date.now())),
      payCaptain: (captainId, amount) => {
        const result = commit(tryPay(stateRef.current, captainId, amount, Date.now()))
        if (result.ok) notifyPaymentRecorded(result.state, captainId, amount)
        return result
      },
      closeDay: () => {
        const result = commit(tryCloseDay(stateRef.current, Date.now()))
        if (result.ok) notifyDayClosed(result.state)
        return result
      },
      addDebt: (draft) => commit(tryAddDebt(stateRef.current, draft, Date.now())),
      settleDebt: (debtId, amount) => commit(trySettleDebt(stateRef.current, debtId, amount, Date.now())),
      addExpense: (draft) => commit(tryAddExpense(stateRef.current, draft, Date.now())),
      addActivity: (draft) => commit(tryAddActivity(stateRef.current, draft, Date.now())),
      updateSettings: (branch) => commit(tryUpdateSettings(stateRef.current, branch)),
      addCaptain: (draft) => commit(tryAddCaptain(stateRef.current, draft, Date.now())),
      addCustomer: (draft) => commitCustomer(tryAddCustomer(stateRef.current, draft, Date.now())),
      updateCustomer: (customerId, draft) => commitCustomer(tryUpdateCustomer(stateRef.current, customerId, draft)),
      addCustomerCategory: (name) => commitCustomer(tryAddCustomerCategory(stateRef.current, name)),
      setCaptainActive: (captainId, active) => commit(trySetCaptainActive(stateRef.current, captainId, active)),
      deleteCaptain: (captainId) => commit(tryDeleteCaptain(stateRef.current, captainId)),
      setCaptainShift: (captainId, shiftId) => commit(trySetCaptainShift(stateRef.current, captainId, shiftId)),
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
