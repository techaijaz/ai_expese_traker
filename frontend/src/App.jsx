import { BrowserRouter as Router } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/context/ThemeContext";
import AppRoutes from "@/routes/AppRoutes";
import AppLockGate from "@/features/appLock/AppLockGate";
import useKeyboardInset from "@/hooks/useKeyboardInset";

function App() {
  useKeyboardInset();
  return (
    <div className="w-full min-h-[100dvh] bg-background text-on-surface">
      <Router>
        <ThemeProvider>
          <AppLockGate>
            <AppRoutes />
          </AppLockGate>
          <Toaster />
        </ThemeProvider>
      </Router>
    </div>
  );
}

export default App;
