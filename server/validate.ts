// التحقق من شكل وحجم بيانات JSON القادمة من العميل (حدود المدخلات).
export type ShapeLimits = {
  maxDepth?: number
  maxString?: number
  maxArray?: number
  maxKeys?: number
  maxTotal?: number
}

export function validateJsonShape(value: unknown, limits: ShapeLimits = {}): string | null {
  const maxDepth = limits.maxDepth ?? 10
  const maxString = limits.maxString ?? 20_000
  const maxArray = limits.maxArray ?? 20_000
  const maxKeys = limits.maxKeys ?? 200
  const maxTotal = limits.maxTotal ?? 5_000_000

  try {
    const serialized = JSON.stringify(value)
    if (serialized === undefined) return 'البيانات غير صالحة.'
    if (serialized.length > maxTotal) return 'حجم البيانات كبير جداً.'
  } catch {
    return 'البيانات غير صالحة.'
  }

  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }]
  while (stack.length) {
    const { node, depth } = stack.pop()!
    if (node === null || typeof node === 'boolean') continue
    if (typeof node === 'number') {
      if (!Number.isFinite(node)) return 'البيانات تحتوي على أرقام غير صالحة.'
      continue
    }
    if (typeof node === 'string') {
      if (node.length > maxString) return 'أحد الحقول النصية طويل جداً.'
      continue
    }
    if (depth >= maxDepth) return 'بنية البيانات أعمق من المسموح.'
    if (Array.isArray(node)) {
      if (node.length > maxArray) return 'إحدى القوائم أكبر من المسموح.'
      for (const item of node) stack.push({ node: item, depth: depth + 1 })
      continue
    }
    if (typeof node === 'object') {
      const keys = Object.keys(node as Record<string, unknown>)
      if (keys.length > maxKeys) return 'أحد الكائنات يحتوي حقولاً كثيرة جداً.'
      for (const key of keys) {
        if (key.length > 200) return 'أحد أسماء الحقول طويل جداً.'
        stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 })
      }
      continue
    }
    // undefined أو function أو symbol لا تُقبل داخل البيانات.
    return 'البيانات غير صالحة.'
  }
  return null
}
