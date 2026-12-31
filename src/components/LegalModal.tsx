import { FileText, ShieldCheck, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { UI_TEXT } from '../i18n/translations';
import type { Language } from '../types/institution';

export type LegalTab = 'privacy' | 'terms';

interface LegalModalProps {
  language: Language;
  isOpen: boolean;
  activeTab: LegalTab;
  onChangeTab: (tab: LegalTab) => void;
  onClose: () => void;
}

export function LegalModal({
  language,
  isOpen,
  activeTab,
  onChangeTab,
  onClose,
}: LegalModalProps) {
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen && scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [activeTab, isOpen]);

  if (!isOpen) return null;
  const t = UI_TEXT[language];
  const isAr = language === 'ar';

  return (
    <div
      className="fixed inset-0 z-[1250] flex items-center justify-center bg-zinc-950/60 p-4 dark:bg-black/75"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl transform-gpu dark:border-zinc-800 dark:bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-100">
              {t.privacyAndTerms}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            aria-label={t.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="border-b border-zinc-200/80 bg-zinc-50/70 px-5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/40">
          <div className="grid grid-cols-2 rounded-lg bg-zinc-200/70 p-0.5 text-xs dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => onChangeTab('privacy')}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 font-semibold transition ${
                activeTab === 'privacy'
                  ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t.privacyPolicy}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('terms')}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 font-semibold transition ${
                activeTab === 'terms'
                  ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{t.termsOfUse}</span>
            </button>
          </div>
        </div>

        {/* Body (GPU-composited scroll container without backdrop-blur overhead) */}
        <div
          ref={scrollBodyRef}
          className="edu-scroll flex-1 space-y-4 overflow-y-auto p-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300"
        >
          {activeTab === 'privacy' ? (
            isAr ? (
              <>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  آخر تحديث: كانون الأول / ديسمبر 2026 — منصة EduSyria مفتوحة ومجانية بالكامل للطلاب بدون إعلانات أو تتبّع تجاري.
                </p>

                <section className="space-y-1.5">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    1. التصفح بدون تسجيل دخول
                  </h3>
                  <p className="text-xs sm:text-sm">
                    يمكنك استكشاف الخريطة، البحث عن الجامعات والاختصاصات، وحفظ المفضلة، ومقارنة الجامعات مجاناً بالكامل دون الحاجة لإنشاء حساب أو مشاركة أي بيانات شخصية.
                  </p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    2. تسجيل الدخول عبر Google / Gmail
                  </h3>
                  <p className="text-xs sm:text-sm">
                    نطلب تسجيل الدخول بحساب Gmail عبر خدمة <strong>Firebase Authentication</strong> فقط عندما تختار إضافة تقييم/تعليق لجامعة أو إرسال اقتراح تصحيح معلومات، وذلك لمنع التقييمات الوهمية والمتكررة (يُسمح بتقييم واحد لكل حساب Gmail لكل حرم جامعي).
                  </p>
                  <ul className="list-disc space-y-1 ps-5 text-xs sm:text-sm">
                    <li>
                      <strong>ما يظهر للعامة في التقييمات:</strong> الاسم الظاهر (الاسم الذي تكتبه أو اسم حساب غوغل)، عدد النجوم، التعليق الاختياري، وتاريخ النشر. <strong>لا يتم نشر بريدك الإلكتروني أو عرضه للعامة أبداً.</strong>
                    </li>
                    <li>
                      <strong>ما يُحفظ في اقتراحات التصحيح:</strong> عند إرسال اقتراح تعديل لمعلومات جامعة، يُحفظ بريدك ومعرّف الحساب بشكل خاص ليطّلع عليه مشرف المنصة فقط لغرض المراجعة ومنع الإساءة.
                    </li>
                  </ul>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    3. التخزين المحلي في متصفحك (Local Storage)
                  </h3>
                  <p className="text-xs sm:text-sm">
                    يحتفظ متصفحك محلياً فقط بإعدادات اللغة، الوضع الفاتح/الداكن، الجامعات المحفوظة في المفضلة، نسخة مؤقتة للبيانات لتسريع التصفح، ومؤقت حماية بسيط (30 ثانية) بين التقييمات. لا تستخدم المنصة أي ملفات تعريف ارتباط إعلانية أو شبكات تتبّع.
                  </p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    4. خدمات الطرف الثالث
                  </h3>
                  <ul className="list-disc space-y-1 ps-5 text-xs sm:text-sm">
                    <li>
                      <strong>Google Firebase (Auth و Cloud Firestore):</strong> لإدارة تسجيل الدخول وتخزين دليل الجامعات وتقييمات الطلاب واقتراحات التعديل.
                    </li>
                    <li>
                      <strong>OpenStreetMap / CARTO:</strong> لتحميل خرائط الشوارع مباشرة في متصفحك.
                    </li>
                    <li>
                      <strong>روابط المواقع الرسمية وخرائط غوغل:</strong> عند فتح موقع جامعة أو رابط الاتجاهات GPS، تنتقل إلى مواقع خارجية تخضع لسياسات الخصوصية الخاصة بها.
                    </li>
                  </ul>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    5. حقوقك وحذف بياناتك
                  </h3>
                  <p className="text-xs sm:text-sm">
                    يمكنك حذف تقييمك الخاص لأي جامعة في أي وقت مباشرة من زر <strong>حذف</strong> داخل بطاقة الجامعة، كما يمكنك إلغاء ارتباط حساب غوغل بالمنصة في أي وقت عبر إعدادات حساب Google (الأمان &gt; التطبيقات المرتبطة).
                  </p>
                </section>
              </>
            ) : (
              <>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Last updated: December 2026 — EduSyria is a free, non-commercial student guide with no ads or third-party tracking.
                </p>

                <section className="space-y-1.5">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    1. Browsing Without Signing In
                  </h3>
                  <p className="text-xs sm:text-sm">
                    You can explore the campus map, search universities and majors, compare options, and save favorites without creating an account or sharing personal data.
                  </p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    2. Google / Gmail Sign-In
                  </h3>
                  <p className="text-xs sm:text-sm">
                    Gmail sign-in via <strong>Firebase Authentication</strong> is requested only when you choose to rate a campus or submit an info fix suggestion. This limits spam and duplicate trolling by enforcing one review per Gmail account per campus.
                  </p>
                  <ul className="list-disc space-y-1 ps-5 text-xs sm:text-sm">
                    <li>
                      <strong>Shown publicly on reviews:</strong> your chosen display name (or Google profile name), star rating, optional comment, and timestamp. <strong>Your Gmail address is never published or exposed in public reviews.</strong>
                    </li>
                    <li>
                      <strong>Stored on info fix suggestions:</strong> your email and UID are stored privately and readable only by the site Admin for moderation.
                    </li>
                  </ul>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    3. Browser Local Storage
                  </h3>
                  <p className="text-xs sm:text-sm">
                    Your browser stores only your language, light/dark theme preference, saved bookmarks, offline directory cache, and a 30-second anti-spam review cooldown. No advertising cookies or analytics trackers are used.
                  </p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    4. Third-Party Services
                  </h3>
                  <ul className="list-disc space-y-1 ps-5 text-xs sm:text-sm">
                    <li>
                      <strong>Google Firebase (Auth &amp; Cloud Firestore):</strong> handles Gmail login and stores reviews, campus directory updates, and fix suggestions.
                    </li>
                    <li>
                      <strong>OpenStreetMap / CARTO:</strong> delivers interactive street map tiles to your browser.
                    </li>
                    <li>
                      <strong>External University &amp; Google Maps Links:</strong> visiting university websites or opening GPS directions leaves EduSyria under those services&apos; own terms.
                    </li>
                  </ul>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    5. Deleting Your Data
                  </h3>
                  <p className="text-xs sm:text-sm">
                    You can delete your own rating at any time using the <strong>Delete</strong> button inside the campus review box, and revoke EduSyria&apos;s access anytime from your Google Account security settings.
                  </p>
                </section>
              </>
            )
          ) : isAr ? (
            <>
              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  1. دليل طلابي غير رسمي
                </h3>
                <p className="text-xs sm:text-sm">
                  منصة <strong>EduSyria</strong> هي دليل إرشادي مستقل للطلاب ولا تمثّل وزارة التعليم العالي والبحث العلمي السورية أو أي جامعة بشكل رسمي. قد تتغير المفاضلات أو الفروع أو الأنظمة الدراسية بقرارات رسمية دورية.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  2. توضيح حول مستويات الرسوم والأقساط
                </h3>
                <ul className="list-disc space-y-1 ps-5 text-xs sm:text-sm">
                  <li>
                    <strong>الجامعات الحكومية:</strong> التعليم العام مجاني برسوم تسجيل رمزية بالليرة السورية، بينما تُحدد رسوم التعليم الموازي والمفتوح والمقررات في الجامعة الافتراضية بقرارات الوزارة سنوياً.
                  </li>
                  <li>
                    <strong>الجامعات الخاصة:</strong> تُحتسب الأقساط بنظام <strong>الساعة المعتمدة</strong> وفق سقوف وزارة التعليم العالي بالليرة السورية للطلاب السوريين (وبالدولار للطلاب غير السوريين). التصنيفات المعروضة في المنصة (<em>رسوم متوسطة</em> / <em>رسوم مرتفعة</em>) هي <strong>تصنيف إرشادي نسبي</strong> يعتمد على توفر كلية الطب البشري وطبيعة الكليات السريرية في الحرم الجامعي، وليست تسعيرة رسمية ثابتة.
                  </li>
                  <li>
                    يُرجى دائماً مراجعة مديرية شؤون الطلاب أو الموقع الرسمي للجامعة المعنية لتأكيد قيمة الساعة الفصلية وشروط التسجيل الحالية.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  3. قواعد تقييمات الطلاب والاقتراحات
                </h3>
                <p className="text-xs sm:text-sm">
                  تعكس التقييمات والتعليقات آراء أصحابها الشخصية فقط. يُمنع نشر الروابط أو الإعلانات أو السبام أو الإساءة الشخصية، ويحق للإدارة إخفاء أو حذف أي تعليق مخالف. إذا لاحظت معلومة غير محدثة (مثل رقم هاتف أو كلية أو موقع حرم)، يمكنك استخدام زر <strong>اقتراح تعديل</strong> لإرسال التصحيح.
                </p>
              </section>
            </>
          ) : (
            <>
              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  1. Independent Student Guide
                </h3>
                <p className="text-xs sm:text-sm">
                  <strong>EduSyria</strong> is an independent community directory and is not officially affiliated with the Syrian Ministry of Higher Education &amp; Scientific Research (MOHE) or any listed university. Admissions rules, branch openings, and decrees change annually.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  2. How Tuition Levels Are Classified
                </h3>
                <ul className="list-disc space-y-1 ps-5 text-xs sm:text-sm">
                  <li>
                    <strong>Public Universities:</strong> General admission (التعليم العام) is state-funded with nominal SYP registration fees; Parallel (الموازي), Open Learning, and SVU per-course tariffs are set annually by MOHE.
                  </li>
                  <li>
                    <strong>Private Universities:</strong> Syrian private universities bill <strong>per credit hour</strong> under official MOHE SYP fee ceilings for Syrian students (with separate USD credit-hour tariffs for non-Syrian students). EduSyria&apos;s labels (<em>Mid-Range Tuition</em> vs <em>Higher Tuition</em>) are a <strong>relative structural indicator</strong> based on whether a campus operates Human Medicine / clinical dental programs rather than an official price quote.
                  </li>
                  <li>
                    Always confirm current semester credit-hour rates, scholarships, and admission cutoffs directly with each university&apos;s official admissions office.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  3. Community Reviews &amp; Corrections
                </h3>
                <p className="text-xs sm:text-sm">
                  Campus ratings and comments reflect the personal views of signed-in users. Links, advertising spam, repeated-character flooding, and abusive remarks are blocked or removed. If you spot outdated contact details, coordinates, or faculties, please tap the pencil icon (<strong>Suggest info fix</strong>) on that campus page.
                </p>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
