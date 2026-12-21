import { FluentProvider, createLightTheme } from '@fluentui/react-components';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import AppRoutes from './routes/AppRoutes';

const parkTheme = createLightTheme({
  10: '#040a1a',
  20: '#0a183b',
  30: '#10265c',
  40: '#15357e',
  50: '#1943a0',
  60: '#1d4ed8',
  70: '#2563eb',
  80: '#3b82f6',
  90: '#60a5fa',
  100: '#93c5fd',
  110: '#bfdbfe',
  120: '#dbeafe',
  130: '#e8f1ff',
  140: '#eff6ff',
  150: '#f5f9ff',
  160: '#ffffff',
});

export default function App() {
  return (
    <FluentProvider theme={parkTheme}>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </FluentProvider>
  );
}
