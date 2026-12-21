# dourek-web

الواجهة الأمامية لمنصة «دورك» لحجز مواعيد الوثائق البيومترية في البلدية (React 19 + Vite + Tailwind)، تطبيق ويب قابل للتثبيت (PWA).
الخادم في المستودع `dourek-api`.

## التشغيل محليًا

```bash
npm install
VITE_API_URL=http://127.0.0.1:8000/api npm run dev   # http://127.0.0.1:5173
```

## الأوامر

```bash
npm run lint    # ESLint
npm run build   # نسخة الإنتاج في dist/
```

## بنية مختصرة

- `src/pages`: صفحات الزائر والمواطن والعون والمدير.
- `src/components`: مكوّنات مشتركة (النوافذ، القوائم المنبثقة، الجرس، هيكل التحميل...).
- `src/components/ServerGate.jsx`: هيكل تحميل حتى يجيب الخادم.
- `src/components/LiveSync.jsx`: تزامن الحساب بين الأجهزة.
- `public/sw.js`: Service Worker (التثبيت وإشعارات الهاتف).
- `docs/`: دفتر الشروط (cahier des charges).
