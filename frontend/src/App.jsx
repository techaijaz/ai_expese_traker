import { BrowserRouter as Router } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/context/ThemeContext";
import AppRoutes from "@/routes/AppRoutes";

function App() {
  return (
    <div className="w-full min-h-[100dvh] bg-background text-on-surface">
      <Router>
        <ThemeProvider>
          <AppRoutes />
          <Toaster />
        </ThemeProvider>
      </Router>
    </div>
  );
}

export default App;
