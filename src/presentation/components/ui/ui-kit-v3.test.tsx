import { fireEvent, render, screen } from '@testing-library/react';
import { ArrowUpRight, Plus, Wallet } from 'lucide-react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { HeroCard } from './Card';
import { FilterChip } from './FilterChip';
import { IconBadge } from './IconBadge';
import { KpiCard } from './KpiCard';
import { PastelAddTile, PastelTile } from './PastelTile';
import { QuickActionDock } from './QuickActionDock';
import { SegmentedControl } from './SegmentedControl';
import { TabBar } from './TabBar';

describe('UI Kit v3 (Carbon & Lime Neo-Fintech + Pastel Tiles)', () => {
  it('renderiza variantes Carbon & Lime de Button con contraste accesible', () => {
    render(
      <div>
        <Button variant="primary">Guardar</Button>
        <Button variant="dark">Confirmar</Button>
        <Button variant="secondary">Cancelar</Button>
      </div>,
    );

    const primary = screen.getByRole('button', { name: 'Guardar' });
    expect(primary.className).toContain('bg-[#C4F82A]');
    expect(primary.className).toContain('text-[#111315]');

    const dark = screen.getByRole('button', { name: 'Confirmar' });
    expect(dark.className).toContain('bg-[#141517]');
    expect(dark.className).toContain('text-white');
  });

  it('renderiza PastelTile y PastelAddTile con círculo blanco de ícono y monto tabular', () => {
    const onSelect = vi.fn();
    const onAdd = vi.fn();
    render(
      <div>
        <PastelTile
          tone="mint"
          icon={Wallet}
          title="Bolsa Personal"
          amountText="$ 1.250.000"
          subtitle="Personal · 3 movs."
          selected
          onClick={onSelect}
        />
        <PastelAddTile label="Nueva bolsa" onClick={onAdd} />
      </div>,
    );

    const tileBtn = screen.getByRole('button', { name: /Bolsa Personal/i });
    expect(tileBtn).toHaveAttribute('aria-pressed', 'true');
    expect(tileBtn.className).toContain('pastel-mint');
    expect(tileBtn.className).toContain('w-full');
    expect(tileBtn.className).toContain('h-full');
    expect(screen.getByText('$ 1.250.000')).toBeInTheDocument();

    fireEvent.click(tileBtn);
    expect(onSelect).toHaveBeenCalledTimes(1);

    const addBtn = screen.getByRole('button', { name: 'Nueva bolsa' });
    expect(addBtn.className).toContain('pastel-neutral');
    expect(addBtn.className).toContain('w-full');
    expect(addBtn.className).toContain('h-full');
    fireEvent.click(addBtn);
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('renderiza FilterChip (obsidian/lime), KpiCard, IconBadge y HeroCard Dual-Tone', () => {
    render(
      <MemoryRouter>
        <FilterChip tone="obsidian" active>
          Mes
        </FilterChip>
        <FilterChip tone="lime" active>
          Activo
        </FilterChip>
        <IconBadge variant="lime-circle" icon={Wallet} />
        <KpiCard
          label="Flujo neto"
          value="+$ 500.000"
          caption="3 movimientos"
        />
        <HeroCard
          variant="dual"
          banner={<span>Saldo disponible en bolsas</span>}
        >
          <span>$ 800.000</span>
          <QuickActionDock
            items={[
              { id: 'exp', label: 'Gasto', icon: Plus, to: '/gastos/nuevo', highlighted: true },
              { id: 'inc', label: 'Ingreso', icon: ArrowUpRight, to: '/ingresos/nuevo' },
            ]}
          />
        </HeroCard>
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: 'Mes' }).className).toContain(
      'bg-[#141517]',
    );
    expect(screen.getByRole('button', { name: 'Activo' }).className).toContain(
      'bg-[#C4F82A]',
    );
    expect(screen.getByText('+$ 500.000')).toBeInTheDocument();
    expect(screen.getByText('Saldo disponible en bolsas')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gasto' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ingreso' })).toBeInTheDocument();
  });

  it('renderiza QuickActionDock variant="light" con círculos flotantes y micro-badge OCR', () => {
    render(
      <MemoryRouter>
        <QuickActionDock
          variant="light"
          items={[
            { id: 'exp', label: 'Gasto', icon: Plus, to: '/gastos/nuevo', highlighted: true },
            { id: 'scan', label: 'Escanear', icon: Wallet, to: '/escanear', badge: 'OCR' },
          ]}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('OCR')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gasto' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Escanear/i })).toBeInTheDocument();
  });

  it('renderiza TabBar y SegmentedControl con estilo unificado sin relleno de botón', () => {
    const onTabChange = vi.fn();
    const onSegChange = vi.fn();
    render(
      <div>
        <TabBar
          label="Vistas"
          hideLabel
          value="uno"
          options={[
            { value: 'uno', label: 'Uno' },
            { value: 'dos', label: 'Dos' },
          ]}
          onChange={onTabChange}
        />
        <SegmentedControl
          label="Ámbito"
          tone="lime"
          value="a"
          options={[
            { value: 'a', label: 'Opción A' },
            { value: 'b', label: 'Opción B' },
          ]}
          onChange={onSegChange}
        />
      </div>,
    );

    const activeTab = screen.getByRole('tab', { name: 'Uno' });
    expect(activeTab).toHaveAttribute('aria-selected', 'true');
    expect(activeTab.className).not.toContain('bg-[#C4F82A]');
    expect(activeTab.className).not.toContain('rounded-full');

    const inactiveTab = screen.getByRole('tab', { name: 'Dos' });
    expect(inactiveTab).toHaveAttribute('aria-selected', 'false');
    fireEvent.click(inactiveTab);
    expect(onTabChange).toHaveBeenCalledWith('dos');

    const activeRadio = screen.getByRole('radio', { name: 'Opción A' });
    expect(activeRadio).toHaveAttribute('aria-checked', 'true');
    expect(activeRadio.className).not.toContain('bg-[#C4F82A]');
    fireEvent.click(screen.getByRole('radio', { name: 'Opción B' }));
    expect(onSegChange).toHaveBeenCalledWith('b');
  });
});
