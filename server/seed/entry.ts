// مدخل توليد بيانات البذور من منطق الواجهة الأمامية (يُبنى بـ esbuild إلى seeders.mjs).
export { createCompanySeed } from '../../src/company/model.ts'
export { createEmptyState, createSeed } from '../../src/orders/seed.ts'
