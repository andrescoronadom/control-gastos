import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { FabMenu } from './FabMenu';

describe('FabMenu (Material 3 Expressive)', () => {
  it('renderiza el FAB colapsado con atributos ARIA correctos', () => {
    render(
      <MemoryRouter>
        <FabMenu open={false} onToggle={vi.fn()} onClose={vi.fn()} />
      </MemoryRouter>,
    );

    const toggle = screen.getByRole('button', { name: 'Agregar movimiento' });
    expect(toggle).toHaveAttribute('aria-haspopup', 'menu');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('muestra las 4 opciones con role="menuitem" al expandirse y enfoca el botón de cierre', () => {
    render(
      <MemoryRouter>
        <FabMenu
          open={true}
          onToggle={vi.fn()}
          onClose={vi.fn()}
          queryString="?group=all"
        />
      </MemoryRouter>,
    );

    const closeBtn = screen.getByRole('button', { name: 'Cerrar menú agregar' });
    expect(closeBtn).toHaveAttribute('aria-expanded', 'true');
    expect(closeBtn).toHaveFocus();

    const items = screen.getAllByRole('menuitem');
    expect(items).toHaveLength(4);
    expect(items.map((el) => el.textContent?.trim())).toEqual([
      'Por voz o escribiendo',
      'Foto del ticket',
      'Factura o resumen PDF',
      'A mano',
    ]);
    expect(items[0]).toHaveAttribute('href', '/asistente?group=all');
    expect(items[3]).toHaveAttribute('href', '/gastos/nuevo?group=all');
  });

  it('cierra el menú al presionar Escape y soporta navegación con flechas', () => {
    const onClose = vi.fn();
    render(
      <MemoryRouter>
        <FabMenu open={true} onToggle={vi.fn()} onClose={onClose} />
      </MemoryRouter>,
    );

    const items = screen.getAllByRole('menuitem');
    fireEvent.keyDown(items[0], { key: 'ArrowDown' });
    expect(items[0]).toHaveFocus();

    fireEvent.keyDown(items[0], { key: 'ArrowDown' });
    expect(items[1]).toHaveFocus();

    fireEvent.keyDown(items[1], { key: 'ArrowUp' });
    expect(items[0]).toHaveFocus();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
