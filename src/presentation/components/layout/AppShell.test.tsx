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

  it('renderiza la barra móvil v3 (Inicio | Movimientos | Pedidos | Tableros | Perfil) y abre el FAB Menu M3', async () => {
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
    const mobileLinks = within(mobileNav).getAllByRole('link');
    expect(mobileLinks.map((el) => el.textContent?.trim())).toEqual([
      'Inicio',
      'Movimientos',
      'Pedidos',
      'Tableros',
      'Perfil',
    ]);
    expect(within(mobileNav).queryByText('Agregar')).not.toBeInTheDocument();

    const sidebar = screen.getByLabelText('Navegación principal escritorio');
    expect(within(sidebar).getByText('Perfil & Gestión')).toBeInTheDocument();
    expect(within(sidebar).getByText('Control de Finanzas')).toBeInTheDocument();
    expect(within(sidebar).queryByText('Agregar')).not.toBeInTheDocument();
    expect(within(sidebar).queryByText('Control de Gastos')).not.toBeInTheDocument();
    expect(within(sidebar).queryByText(/Qué Gusto/i)).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Agregar movimiento' }),
    );

    const menu = await screen.findByRole('menu', {
      name: 'Opciones para agregar movimiento',
    });
    expect(
      within(menu).getByRole('menuitem', { name: /Por voz o escribiendo/i }),
    ).toHaveAttribute('href', expect.stringContaining('/asistente'));
    expect(
      within(menu).getByRole('menuitem', { name: /Foto del ticket/i }),
    ).toHaveAttribute('href', expect.stringContaining('/escanear'));
    expect(
      within(menu).getByRole('menuitem', { name: /Factura o resumen PDF/i }),
    ).toHaveAttribute('href', expect.stringContaining('/importar-pdf'));
    expect(
      within(menu).getByRole('menuitem', { name: /A mano/i }),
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
