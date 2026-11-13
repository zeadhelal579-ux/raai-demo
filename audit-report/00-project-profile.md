# نطاق المراجعة

راجعنا مشروع الويب داخل `new/front-end/raai-web-p0-p9-reviewed`. النسخة فيها React 18 وTypeScript وVite وTanStack Query وZustand، وMSW بيحاكي Cloud API في الديمو. ملفات `apps/web/e2e/routes.ts` و`apps/web/src/app/routes/routeConfig.tsx` بتحدد الصفحات والأدوار. ملفات `packages/api-client/src` و`packages/mocks/src/handlers.ts` بتحدد الـ endpoints المتاحة للواجهة.

اختيارات الديمو الظاهرة Admin وصاحب المزرعة. Admin يفتح أدوات Vet وResearch من قائمة الحساب. سجلات الفريق الداخلية وأدوارها موجودة لإدارة المستخدمين واختبارات الصلاحيات. تسجيل الدخول في نسخة الإنتاج يعتمد على Cloud API وJWT. حسابات الديمو وأصوله بتتشال من build الإنتاج.

بيئة العرض على جهاز التطوير تستخدم `npm ci` و`npm run dev -w @raai/web -- --host 127.0.0.1 --port 5186 --strictPort`. تشغيل اختبارات المتصفح يحتاج Chromium من Playwright. مستوى التشغيل يعادل واجهة وديمو API محلي. مجلد backend داخل new فارغ، لذلك قاعدة البيانات الفعلية، المصادقة الخادمية، عزل بيانات العملاء، Live stream وSignalR الحقيقي خارج نتائج التشغيل.
