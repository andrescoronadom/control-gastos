import { useThemeSync } from '../presentation/hooks/useThemeSync';
import { AppRouter } from './router';

export function App() {
  useThemeSync();
  return <AppRouter />;
}
