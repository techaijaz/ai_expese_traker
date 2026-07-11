import React from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { ThemeProvider } from '@/context/ThemeContext';
import AppRoutes from '@/routes/AppRoutes';
import OfflineBanner from '@/components/common/OfflineBanner';

function App() {
  return (
    <div className="w-full min-h-screen bg-background text-on-surface">
      <OfflineBanner />
      <Router>
        <ThemeProvider>
          <AppRoutes />
        </ThemeProvider>
      </Router>
      <Toaster />
    </div>
  );
}

export default App;
