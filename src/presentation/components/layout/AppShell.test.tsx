import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { useFilterStore } from '../../state/filter-store';
import { StatusBadge } from '../ui/StatusBadge';
import { AppShell } from './AppShell';

describe('AppShell y StatusBadge', () => {
  beforeEach(() => {
    useFilterStore.setState({ groupId: 'all', period: 'month' });
  });

  it('renderiza los 5 destinos persistentes de navegación móvil', () => {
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
    expect(within(mobileNav).getByText('Pedidos')).toBeInTheDocument();
    expect(within(mobileNav).getByText('Movimientos')).toBeInTheDocument();
    expect(within(mobileNav).getByText('Tableros')).toBeInTheDocument();
    expect(within(mobileNav).getByText('Gestión')).toBeInTheDocument();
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
