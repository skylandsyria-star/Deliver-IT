// الشعار النصي الرسمي (الأيقونة + كلمة Deliverit).
// نعرض نسختين: فاتحة للخلفيات الداكنة وداكنة للخلفيات الفاتحة، ونبدّل بينهما بالـ CSS حسب الثيمة.
export function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`brand-logo${className ? ` ${className}` : ''}`}>
      <img className="brand-logo-on-dark" src="/brand/logo.png" alt="DeliverIT" />
      <img className="brand-logo-on-light" src="/brand/logo-dark.png" alt="" aria-hidden="true" />
    </span>
  )
}
