import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from '@/App.jsx';
import { Provider } from 'react-redux';
import store, { persistor } from '@/redux/store';
import { PersistGate } from 'redux-persist/integration/react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import './i18n';
import { registerSW } from 'virtual:pwa-register';
import { toast } from 'sonner';
import OfflineBanner from '@/components/common/OfflineBanner';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import AppBootLoader from '@/components/common/AppBootLoader';
import { reloadOnce } from '@/utils/reloadOnce';

// a lazy file from before the last deploy is gone: reload once to pick up the new ones
window.addEventListener('vite:preloadError', (event) => {
  if (navigator.onLine && reloadOnce()) event.preventDefault();
});

registerSW({
  immediate: true,
  onNeedRefresh() {
    toast('A new version is available', {
      description: 'Reload to get the latest updates.',
      action: {
        label: 'Reload',
        onClick: () => window.location.reload(),
      },
      duration: Infinity,
    });
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <OfflineBanner />
      <Provider store={store}>
        <PersistGate loading={<AppBootLoader />} persistor={persistor}>
          <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
            <App />
          </GoogleOAuthProvider>
        </PersistGate>
      </Provider>
    </ErrorBoundary>
  </StrictMode>,
);
