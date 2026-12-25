export const MAX_LOGO_BYTES = 10 * 1024 * 1024
export const LOGO_SIZE = 256

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'image/bmp', 'image/avif']

type Source = ImageBitmap | HTMLImageElement

async function loadSource(file: File): Promise<Source> {
  try {
    if (typeof createImageBitmap === 'function') {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    }
  } catch {
    // نحاول الطريقة الثانية أدناه.
  }
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('تعذّر قراءة الصورة. الملف تالف أو غير مدعوم.'))
    }
    image.src = url
  })
}

function sizeOf(source: Source) {
  if (source instanceof HTMLImageElement) return { width: source.naturalWidth, height: source.naturalHeight }
  return { width: source.width, height: source.height }
}

/** تقصّ الصورة إلى مربع وتضغطها إلى PNG بحجم 256×256. ترفع خطأً عربياً واضحاً عند أي مشكلة. */
export async function processLogo(file: File | null | undefined): Promise<string> {
  if (!file) throw new Error('لم يتم اختيار ملف.')
  if (file.size === 0) throw new Error('الملف فارغ.')
  const type = (file.type || '').toLowerCase()
  if (type.startsWith('video/')) throw new Error('الفيديو غير مدعوم. ارفع صورة فقط.')
  if (type === 'image/svg+xml') throw new Error('صيغة SVG غير مدعومة. استخدم PNG أو JPG أو WEBP.')
  if (!type.startsWith('image/') || !ALLOWED_TYPES.includes(type)) {
    throw new Error('نوع الملف غير مدعوم. الأنواع المدعومة: PNG، JPG، WEBP، GIF.')
  }
  if (file.size > MAX_LOGO_BYTES) throw new Error('حجم الصورة أكبر من 10 ميغابايت. اختر صورة أصغر.')

  let source: Source | null = null
  try {
    source = await loadSource(file)
    const { width, height } = sizeOf(source)
    if (!width || !height) throw new Error('تعذّر قراءة أبعاد الصورة.')
    const canvas = document.createElement('canvas')
    canvas.width = LOGO_SIZE
    canvas.height = LOGO_SIZE
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('المتصفح لا يدعم معالجة الصور.')
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    const scale = Math.max(LOGO_SIZE / width, LOGO_SIZE / height)
    const cropWidth = LOGO_SIZE / scale
    const cropHeight = LOGO_SIZE / scale
    const sx = (width - cropWidth) / 2
    const sy = (height - cropHeight) / 2
    ctx.drawImage(source, sx, sy, cropWidth, cropHeight, 0, 0, LOGO_SIZE, LOGO_SIZE)
    const data = canvas.toDataURL('image/png')
    if (!data.startsWith('data:image/png;base64,')) throw new Error('تعذّر تحويل الصورة إلى PNG.')
    return data
  } catch (error) {
    if (error instanceof Error && error.message) throw error
    throw new Error('تعذّر معالجة الصورة. جرّب صورة أخرى.')
  } finally {
    if (source && 'close' in source && typeof source.close === 'function') source.close()
  }
}
