# Campus Textbook Exchange — one-page summary

## English

**The problem.** At Kuwait University, students finish a semester with clean textbooks sitting at home, while the next students buy new copies or turn to chat groups where they meet scams, no-shows and the wrong edition. No official, verified way exists to pass a book on.

**What we built.** A working web system for the University Library (our client, Eng. Mohammed):
- Students list a used textbook by course and ISBN; the system checks it against the library's approved edition for the semester and shows a "Verified" badge.
- Buyers browse, search and filter the catalog, request a book, and agree on a time at a library-approved campus location — no phone numbers or emails shared.
- The seller accepts or declines, the buyer can cancel, and the seller marks the handoff done.
- The library moderates: students report listings, staff remove or restore them with a reason, and every action is logged.
- The library sees which textbooks sell fastest and which never sell, how active the exchange is each semester, and how much students saved.

**Where it stands.** 41 stories delivered over four sprints, each accepted by our Client Lead, reviewed by a teammate and merged; it runs today at https://isom472-fall2026.github.io/team4/.

**The next stage.** A one-year pilot run by the library for all students of one college, then every college.

**The ask.** See ask.md: the cost of the pilot year, what it buys and what it returns.

**Try it yourself (two minutes).** Open https://isom472-fall2026.github.io/team4/ and sign in with a test account from the README (password Demo2026!):
1. As **buyer.demo@ku.edu.kw**: Browse textbooks → open the ECON 101 book → see the "Verified" badge → request it for tomorrow at a campus location.
2. As **seller.demo@ku.edu.kw**: Incoming requests → accept it; the book leaves the catalog.
3. As **admin.demo@ku.edu.kw**: Admin → Textbook sales, Exchange activity and Student savings — the numbers the library will use to decide on the next stage.

**How it was built.** Four sprints, each story accepted by the Client Lead before the merge:

| Sprint | What a user can now do | Stories |
|---|---|---|
| Phase 3 | Sign up with a university email, list a book, and have its edition checked against the syllabus | 10 |
| Phase 4 | Find a book: catalog, search, filters, course pages, verified badge | 10 |
| Phase 5 | Request a book and agree on a handoff on campus | 10 |
| Phase 6 | Report and moderate listings; analytics for the library | 11 |

## العربية

**المشكلة.** في جامعة الكويت، ينهي الطلاب الفصل وكتبهم النظيفة في البيت، بينما يشتري الطلاب الجدد نسخاً جديدة أو يلجؤون إلى مجموعات المحادثة حيث الاحتيال والمواعيد التي لا يحضرها أحد والطبعة الخاطئة. لا توجد طريقة رسمية وموثوقة لتمرير الكتاب.

**ما بنيناه.** نظام ويب يعمل لصالح مكتبة الجامعة (العميل، م. محمد):
- الطالب يعرض كتابه المستعمل برمز المادة والـ ISBN، والنظام يطابقه مع الطبعة المعتمدة من المكتبة للفصل، ويضع شارة "Verified".
- المشتري يتصفح ويبحث ويفلتر، ثم يطلب الكتاب ويتفق على موعد في مكان معتمد داخل الحرم، دون مشاركة رقم الهاتف أو البريد.
- البائع يقبل أو يرفض، والمشتري يستطيع الإلغاء، والبائع يؤكد أن التسليم تم.
- المكتبة تراقب: الطلاب يبلّغون عن الكتب، والموظفون يحذفون أو يسترجعون مع ذكر السبب، وكل إجراء مسجّل.
- المكتبة ترى أي الكتب تُباع أسرع وأيها لا يُباع، ونشاط التبادل في كل فصل، وكم وفّر الطلاب.

**أين وصلنا.** 41 قصة سُلّمت خلال أربع مراحل عمل، كل قصة قبلها الـ Client Lead وراجعها زميل ودُمجت، والنظام يعمل اليوم على https://isom472-fall2026.github.io/team4/.

**المرحلة القادمة.** تجربة لمدة سنة تديرها المكتبة لطلاب كلية واحدة، ثم كل الكليات.

**الطلب.** انظر ask.md: تكلفة سنة التجربة، وماذا تشتري، وماذا تُرجع.

**جرّبه بنفسك (دقيقتان).** افتح https://isom472-fall2026.github.io/team4/ وادخل بأحد الحسابات التجريبية في README (كلمة السر Demo2026!):
1. بحساب **buyer.demo@ku.edu.kw**: تصفّح الكتب، افتح كتاب ECON 101، لاحظ شارة "Verified"، واطلبه لموعد غداً في مكان داخل الحرم.
2. بحساب **seller.demo@ku.edu.kw**: من الطلبات الواردة اقبل الطلب، فيختفي الكتاب من الكتالوج.
3. بحساب **admin.demo@ku.edu.kw**: من Admin افتح Textbook sales و Exchange activity و Student savings، وهي الأرقام التي ستعتمد عليها المكتبة لتقرر المرحلة القادمة.

**كيف بُني.** أربع مراحل عمل، وكل قصة قبلها الـ Client Lead قبل دمجها:

| المرحلة | ما يستطيع المستخدم فعله الآن | القصص |
|---|---|---|
| Phase 3 | التسجيل ببريد الجامعة، وعرض كتاب، والتحقق من طبعته مقابل المقرر | 10 |
| Phase 4 | إيجاد الكتاب: الكتالوج، والبحث، والفلاتر، وصفحات المواد، وشارة التحقق | 10 |
| Phase 5 | طلب الكتاب والاتفاق على تسليمه داخل الحرم | 10 |
| Phase 6 | البلاغ عن الكتب ومراقبتها، والتحليلات للمكتبة | 11 |
