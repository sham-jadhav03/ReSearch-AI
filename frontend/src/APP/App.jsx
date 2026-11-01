import { RouterProvider } from "react-router";
import { router } from "./routes/AppRoutes.jsx";
import { useEffect } from "react";
import { useAuth } from "../features/auth/hooks/useAuth.js";
import ErrorBoundary from "../components/ErrorBoundary.jsx";
import { ThemeProvider } from "./ThemeProvider.jsx";
import "remixicon/fonts/remixicon.css";

function App() {
  const { handleGetMe } = useAuth();

  useEffect(() => {
    handleGetMe();
  }, [handleGetMe]);

  return (
    <ThemeProvider>
      <ErrorBoundary>
        <RouterProvider router={router} />
      </ErrorBoundary>
    </ThemeProvider>
  );
}

export default App;
