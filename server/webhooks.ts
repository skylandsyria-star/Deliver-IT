// إشعارات الويب هوك تُرسل من الخادم فقط (المفتاح لا يصل للمتصفح أبداً).
// نرسل أقل قدر من البيانات: رقم الطلب وحالته والكابتن، بلا اسم العميل أو عناوينه.
import { Svix } from 'svix'

export type WebhookEventType =
  | 'order.created'
  | 'order.assigned'
  | 'order.completed'
  | 'order.cancelled'
  | 'payment.recorded'
  | 'day.closed'

function apiKey(): string | null {
  const key = process.env.SVIX_API_KEY?.trim()
  return key ? key : null
}

export function webhooksEnabled(): boolean {
  return apiKey() !== null
}

let client: Svix | null = null
let cachedAppId: string | null = null

async function resolveClient(): Promise<{ client: Svix; appId: string } | null> {
  const key = apiKey()
  if (!key) return null
  if (!client) {
    // SVIX_SERVER_URL اختياري للاختبار المحلي فقط (خادم Svix وهمي).
    const serverUrl = process.env.SVIX_SERVER_URL?.trim()
    client = serverUrl ? new Svix(key, { serverUrl }) : new Svix(key)
  }
  if (!cachedAppId) {
    const app = await client.application.getOrCreate({ name: 'DeliverIT', uid: 'deliverit' })
    cachedAppId = app.id
  }
  return { client, appId: cachedAppId }
}

export async function sendKeyEvent(eventType: WebhookEventType, payload: unknown): Promise<void> {
  const resolved = await resolveClient()
  if (!resolved) return
  await resolved.client.message.create(resolved.appId, { eventType, payload })
}

function safeSend(eventType: WebhookEventType, payload: unknown) {
  void sendKeyEvent(eventType, payload).catch((error: unknown) => {
    console.warn(`[webhooks] فشل إرسال ${eventType}:`, (error as Error).message)
  })
}

type OrderShape = {
  number: number
  status: string
  captainId?: string | null
  registeredAt?: number
  assignedAt?: number | null
  closedAt?: number | null
}
type PaymentShape = { id: string; captainId: string; amount: number }
type CloseShape = { operatingDay?: string; closedAt?: number; totalRemaining?: number; ordersTotal?: number }
type StateShape = { orders?: OrderShape[]; payments?: PaymentShape[]; closes?: CloseShape[] }

function orderPayload(order: OrderShape) {
  return {
    number: order.number,
    status: order.status,
    captainId: order.captainId ?? null,
    registeredAt: order.registeredAt ?? null,
    assignedAt: order.assignedAt ?? null,
    closedAt: order.closedAt ?? null,
  }
}

// يقارن حالة المكتب قبل الحفظ وبعده ويطلق الأحداث المناسبة.
export function emitOfficeEvents(companyId: string, prev: unknown, next: unknown) {
  if (!webhooksEnabled()) return
  const before = (prev ?? {}) as StateShape
  const after = (next ?? {}) as StateShape

  const prevOrders = new Map<number, OrderShape>()
  for (const order of before.orders ?? []) prevOrders.set(order.number, order)
  for (const order of after.orders ?? []) {
    const old = prevOrders.get(order.number)
    if (!old) {
      safeSend('order.created', { companyId, order: orderPayload(order) })
      continue
    }
    if (old.status !== order.status) {
      if (order.status === 'completed') safeSend('order.completed', { companyId, order: orderPayload(order) })
      else if (order.status === 'cancelled') safeSend('order.cancelled', { companyId, order: orderPayload(order) })
      else if (order.status === 'assigned' && order.captainId) {
        safeSend('order.assigned', { companyId, order: orderPayload(order) })
      }
    } else if (order.captainId && old.captainId !== order.captainId) {
      safeSend('order.assigned', { companyId, order: orderPayload(order) })
    }
  }

  const prevPayments = new Set<string>()
  for (const payment of before.payments ?? []) prevPayments.add(payment.id)
  for (const payment of after.payments ?? []) {
    if (prevPayments.has(payment.id)) continue
    safeSend('payment.recorded', { companyId, captainId: payment.captainId, amount: payment.amount })
  }

  const prevCloses = (before.closes ?? []).length
  const closes = after.closes ?? []
  for (const close of closes.slice(prevCloses)) {
    safeSend('day.closed', {
      companyId,
      operatingDay: close.operatingDay ?? null,
      closedAt: close.closedAt ?? null,
      totalRemaining: close.totalRemaining ?? null,
      ordersTotal: close.ordersTotal ?? null,
    })
  }
}
