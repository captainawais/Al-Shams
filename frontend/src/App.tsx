import { AppProviders } from "@/app/providers/app-providers";
import { AppRouter } from "@/app/router/AppRouter";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";

/** Application root: error boundary → providers → router. */
export default function App() {
  return (
    <ErrorBoundary>
      <AppProviders>
        <AppRouter />
      </AppProviders>
    </ErrorBoundary>
  );
}
