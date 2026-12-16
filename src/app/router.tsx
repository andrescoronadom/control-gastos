import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { DashboardPage } from '../presentation/pages/DashboardPage';
import { ExpenseDetailPage } from '../presentation/pages/ExpenseDetailPage';
import { HomePage } from '../presentation/pages/HomePage';
import { ImportPdfPage } from '../presentation/pages/ImportPdfPage';
import { IncomeDetailPage } from '../presentation/pages/IncomeDetailPage';
import { IncomeFormPage } from '../presentation/pages/IncomeFormPage';
import { ManagementPage } from '../presentation/pages/ManagementPage';
import { ManualExpensePage } from '../presentation/pages/ManualExpensePage';
import { MovementsPage } from '../presentation/pages/MovementsPage';
import { OrderDetailPage } from '../presentation/pages/OrderDetailPage';
import { OrderFormPage } from '../presentation/pages/OrderFormPage';
import { OrdersPage } from '../presentation/pages/OrdersPage';
import { QuickAssistantPage } from '../presentation/pages/QuickAssistantPage';
import { ScanReceiptPage } from '../presentation/pages/ScanReceiptPage';

export const appRoutes = [
  { path: '/', element: <HomePage /> },
  { path: '/pedidos', element: <OrdersPage /> },
  { path: '/pedidos/nuevo', element: <OrderFormPage /> },
  { path: '/pedidos/:id', element: <OrderDetailPage /> },
  { path: '/pedidos/:id/editar', element: <OrderFormPage /> },
  { path: '/movimientos', element: <MovementsPage /> },
  { path: '/tableros', element: <DashboardPage /> },
  { path: '/gestion', element: <ManagementPage /> },
  { path: '/perfil', element: <ManagementPage /> },
  { path: '/perfil/:section', element: <ManagementPage /> },
  { path: '/asistente', element: <QuickAssistantPage /> },
  { path: '/importar-pdf', element: <ImportPdfPage /> },
  { path: '/escanear', element: <ScanReceiptPage /> },
  { path: '/gastos/nuevo', element: <ManualExpensePage /> },
  { path: '/gastos/:id', element: <ExpenseDetailPage /> },
  { path: '/gastos/:id/editar', element: <ManualExpensePage /> },
  { path: '/ingresos/nuevo', element: <IncomeFormPage /> },
  { path: '/ingresos/:id', element: <IncomeDetailPage /> },
  { path: '/ingresos/:id/editar', element: <IncomeFormPage /> },
  { path: '*', element: <Navigate to="/" replace /> },
];

const router = createBrowserRouter(appRoutes);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
