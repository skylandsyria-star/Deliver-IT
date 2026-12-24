import type { SVGProps } from 'react'
import type { IconName } from './data'

const paths: Record<IconName, string> = {
  home: 'M4 10.8 12 4l8 6.8V20a1 1 0 0 1-1 1h-5.2v-6.2h-5.6V21H5a1 1 0 0 1-1-1z',
  orders: 'M7 3.5h10v17H7z M9 8h6M9 12h6M9 16h4',
  captains: 'M7 17a3 3 0 1 0 .01 0M17 17a3 3 0 1 0 .01 0M7 17h4l2-6h5M13 11l2 6',
  customers: 'M12 8a3 3 0 1 0 .01 0M5.5 19c1.2-3 3.3-4.5 6.5-4.5s5.3 1.5 6.5 4.5',
  collection: 'M3.5 8h17v11h-17z M3.5 12h17M15.5 15.5h3',
  inventory: 'M5 4h14v16H5z M8 8h8M8 12h8M8 16h5',
  debts: 'M12 3.5v17M8 7.5h6.2a2.8 2.8 0 0 1 0 5.6H9a2.8 2.8 0 0 0 0 5.6h7',
  expenses: 'M6 4h12v16H6z M8.5 9h7M8.5 13h7M8.5 17h4',
  activity: 'M3 12h4l2.2-5 4.2 10L16 12h5',
  reports: 'M5 19V10M12 19V5M19 19v-7',
  settings: 'M4 8h16M4 16h16M9 8a2 2 0 1 0 .01 0M15 16a2 2 0 1 0 .01 0',
  close: 'M6 6l12 12M18 6 6 18',
}

export function Icon({ name, ...props }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" {...props}>
      <path d={paths[name]} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
