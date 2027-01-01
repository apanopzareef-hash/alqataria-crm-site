/* وضع العرض (الديمو): false في الإنتاج — بيشيل زر "دخول سريع للعرض"،
   شرايب الحسابات التجريبية، وسطر "نسخة تجريبية" من صفحة الدخول. */
window.DEMO_MODE = false;

window.CRM_CONFIG = {
  /* إجبار الأدمن والمالك على تفعيل التحقق بخطوتين قبل استخدام النظام.
     false = نسخة العرض/الديمو، true = نسخة الإنتاج */
  forceMfaEnroll: true,
  /* المظهر (skin). كل الألوان بتتغيّر من بلوك واحد في styles.css:
     html[data-skin="gold"]. عشان تجرب مظهر تاني: بلوك جديد + السطر ده. */
  skin: "gold",
  /* publishable key (sb_publishable_…) — المفتاح القديم eyJ (legacy anon) مش بيرجع بعد أي pause/restore
     على المشاريع المستعادة بعد نوفمبر ٢٠٢٥، فمتستخدموش تاني. */
  url: "https://rtwjbvmoqpbajzostgnr.supabase.co",
  anonKey: "sb_publishable_wIFAqGj3UbT5BPh4Zt2p_Q_0-nml7Xe"
};
