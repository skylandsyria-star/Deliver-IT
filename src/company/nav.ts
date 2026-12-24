import type { IconName } from '../data'

export type ManagerSectionId =
  | 'home'
  | 'orders'
  | 'supervisors'
  | 'captains'
  | 'customers'
  | 'collection'
  | 'inventory'
  | 'debts'
  | 'expenses'
  | 'activity'
  | 'reports'
  | 'subscription'
  | 'settings'

export type ManagerNavItem = {
  id: ManagerSectionId
  label: string
  icon: IconName
}

export const MANAGER_NAV: ManagerNavItem[] = [
  { id: 'home', label: 'لوحة الشركة', icon: 'home' },
  { id: 'orders', label: 'الطلبات', icon: 'orders' },
  { id: 'supervisors', label: 'المشرفون', icon: 'customers' },
  { id: 'captains', label: 'الكباتن', icon: 'captains' },
  { id: 'customers', label: 'العملاء', icon: 'customers' },
  { id: 'collection', label: 'التحصيل', icon: 'collection' },
  { id: 'inventory', label: 'جرد الأيام', icon: 'inventory' },
  { id: 'debts', label: 'الديون', icon: 'debts' },
  { id: 'expenses', label: 'المصروفات', icon: 'expenses' },
  { id: 'activity', label: 'النشاطات', icon: 'activity' },
  { id: 'reports', label: 'التقارير', icon: 'reports' },
  { id: 'subscription', label: 'الاشتراك', icon: 'collection' },
  { id: 'settings', label: 'الإعدادات', icon: 'settings' },
]
