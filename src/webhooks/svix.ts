import { Svix } from 'svix'
import type { OfficeState, Order } from '../orders/logic'

export type WebhookEventType =
  | 'order.created'
  | 'order.assigned'
  | 'order.completed'
  | 'order.cancelled'
  | 'payment.recorded'
  | 'day.closed'

type Env = Record<string, string | undefined>

function readEnv(): Env {
  const viteEnv = (import.meta as { env?: Env }).env
  if (viteEnv?.SVIX_API_KEY) return viteEnv
  const nodeProcess = (globalThis as { process?: { env?: Env } }).process
  return nodeProcess?.env ?? {}
}

/** The Svix API key is read from SVIX_API_KEY. Keep it on the server side. */
export function svixApiKey(): string | null {
  const key = readEnv().SVIX_API_KEY?.trim()
  return key ? key : null
}

/** Create a Svix client from the environment, or null when no key is set. */
export function createSvixClient(): Svix | null {
  const key = svixApiKey()
  return key ? new Svix(key) : null
}

let cachedAppId: string | null = null

async function resolveAppId(client: Svix): Promise<string> {
  if (cachedAppId) return cachedAppId
  const app = await client.application.getOrCreate({ name: 'DeliverIT', uid: 'deliverit' })
  cachedAppId = app.id
  return app.id
}

export type WebhookResult = { delivered: boolean; messageId?: string; reason?: string }

/**
 * Send one signed Standard Webhooks message through Svix.
 * Svix signs it, retries failed deliveries, and keeps the delivery logs.
 */
export async function sendKeyEvent(eventType: WebhookEventType, payload: unknown): Promise<WebhookResult> {
  const client = createSvixClient()
  if (!client) return { delivered: false, reason: 'SVIX_API_KEY is not set' }
  const appId = await resolveAppId(client)
  const message = await client.message.create(appId, { eventType, payload })
  return { delivered: true, messageId: message.id }
}

function orderPayload(order: Order) {
  return {
    number: order.number,
    customerName: order.customerName,
    pickup: order.pickup,
    dropoff: order.dropoff,
    fee: order.fee,
    status: order.status,
    captainId: order.captainId,
    registeredAt: order.registeredAt,
    assignedAt: order.assignedAt,
    closedAt: order.closedAt,
    cancelReason: order.cancelReason,
  }
}

export function notifyOrderEvent(eventType: WebhookEventType, state: OfficeState, orderNumber: number) {
  const order = state.orders.find((item) => item.number === orderNumber)
  if (!order) return
  void sendKeyEvent(eventType, { order: orderPayload(order) }).catch((error: unknown) => {
    console.warn(`Svix webhook ${eventType} failed`, error)
  })
}

export function notifyPaymentRecorded(state: OfficeState, captainId: string, amount: number) {
  const captain = state.captains.find((item) => item.id === captainId)
  void sendKeyEvent('payment.recorded', {
    captainId,
    captainName: captain?.name ?? null,
    amount,
  }).catch((error: unknown) => {
    console.warn('Svix webhook payment.recorded failed', error)
  })
}

export function notifyDayClosed(state: OfficeState) {
  const last = state.closes[state.closes.length - 1]
  if (!last) return
  void sendKeyEvent('day.closed', {
    operatingDay: last.operatingDay,
    closedAt: last.closedAt,
    totalRemaining: last.totalRemaining,
    ordersTotal: last.ordersTotal,
  }).catch((error: unknown) => {
    console.warn('Svix webhook day.closed failed', error)
  })
}
