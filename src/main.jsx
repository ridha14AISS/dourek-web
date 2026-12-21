import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import ServerGate from './components/ServerGate.jsx';
import './index.css';
import { captureInstallPrompt } from './utils/install';

// يُلتقط حدث التثبيت قبل تركيب React كي لا يضيع
captureInstallPrompt();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      {/* الموقع كله يبقى على هيكل التحميل حتى يجيب الخادم */}
      <ServerGate>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ServerGate>
    </BrowserRouter>
  </React.StrictMode>
);

// تسجيل Service Worker في الإنتاج فقط (لتمكين تثبيت التطبيق)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
