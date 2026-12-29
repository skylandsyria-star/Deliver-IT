// ضبط الثيمة المحفوظة قبل رسم الصفحة حتى لا تومض الواجهة.
// التلقائي يتبع ساعة الجهاز: نهاري من 7 الصبح حتى 5 المساء، وليلي في باقي الوقت.
try {
  var savedTheme = localStorage.getItem('deliverit.theme.v1') || 'auto'
  var hour = new Date().getHours()
  var clockIsDark = hour < 7 || hour >= 17
  var isDark =
    savedTheme === 'dark' || (savedTheme === 'auto' && clockIsDark)
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'
} catch (error) {}
