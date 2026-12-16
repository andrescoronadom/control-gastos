import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { currentYearMonth } from '../../../domain/services/period';
import { useFilterStore } from '../../state/filter-store';
import { StatusBadge } from '../ui/StatusBadge';
import { AppShell } from './AppShell';

describe('AppShell y StatusBadge', () => {
  beforeEach(() => {
    useFilterStore.setState({
      groupId: 'all',
      period: 'month',
      selectedYm: currentYearMonth(),
    });
  });

  it('renderiza la barra móvil v2 (Inicio | Movimientos | + Agregar | Pedidos | Tableros) y abre el sheet multimodal', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            path="/"
            element={
              <AppShell title="Inicio">
                <div>Contenido</div>
              </AppShell>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    const mobileNav = screen.getByLabelText('Navegación principal móvil');
    expect(within(mobileNav).getByText('Inicio')).toBeInTheDocument();
    expect(within(mobileNav).getByText('Movimientos')).toBeInTheDocument();
    expect(within(mobileNav).getByText('Agregar')).toBeInTheDocument();
    expect(within(mobileNav).getByText('Pedidos')).toBeInTheDocument();
    expect(within(mobileNav).getByText('Tableros')).toBeInTheDocument();
    expect(within(mobileNav).queryByText('Gestión')).not.toBeInTheDocument();

    const sidebar = screen.getByLabelText('Navegación principal escritorio');
    expect(within(sidebar).getByText('Perfil & Gestión')).toBeInTheDocument();
    expect(within(sidebar).getByText('Control de Finanzas')).toBeInTheDocument();
    expect(within(sidebar).queryByText('Control de Gastos')).not.toBeInTheDocument();
    expect(within(sidebar).queryByText(/Qué Gusto/i)).not.toBeInTheDocument();

    fireEvent.click(
      within(mobileNav).getByRole('button', { name: 'Agregar movimiento' }),
    );

    const dialog = await screen.findByRole('dialog', {
      name: 'Agregar movimiento',
    });
    expect(
      within(dialog).getByRole('link', { name: /Por voz o escribiendo/i }),
    ).toHaveAttribute('href', expect.stringContaining('/asistente'));
    expect(
      within(dialog).getByRole('link', { name: /Foto del ticket/i }),
    ).toHaveAttribute('href', expect.stringContaining('/escanear'));
    expect(
      within(dialog).getByRole('link', { name: /Resumen o factura en PDF/i }),
    ).toHaveAttribute('href', expect.stringContaining('/importar-pdf'));
    expect(
      within(dialog).getByRole('link', { name: /A mano/i }),
    ).toHaveAttribute('href', expect.stringContaining('/gastos/nuevo'));
  });

  it('muestra botón visible "Inicio" en subflujos preservando filtros en URL', () => {
    render(
      <MemoryRouter initialEntries={['/escanear?group=emprendimiento&period=7d']}>
        <Routes>
          <Route
            path="/escanear"
            element={
              <AppShell title="Registrar desde Factura" backTo="/" backLabel="Inicio">
                <div>Stepper</div>
              </AppShell>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    const header = screen.getByRole('banner');
    const backLink = within(header).getByRole('link', { name: 'Inicio' });
    expect(backLink).toHaveAttribute('href', '/?group=emprendimiento&period=7d');
  });

  it('renderiza StatusBadge con texto e ícono accesible para daltonismo', () => {
    const { container } = render(<StatusBadge tone="success" label="Pagado" />);
    expect(screen.getByText('Pagado')).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
