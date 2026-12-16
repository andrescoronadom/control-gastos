import { useThemeSync } from '../presentation/hooks/useThemeSync';
import { AuthGate } from '../presentation/components/auth/AuthGate';
import { AppRouter } from './router';

export function App() {
  useThemeSync();
  return (
    <AuthGate>
      <AppRouter />
    </AuthGate>
  );
}
