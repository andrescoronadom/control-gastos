import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { seedDatabase } from '../../infrastructure/persistence/seeds';
import { ManagementPage } from './ManagementPage';

const openDbs: AppDatabase[] = [];

async function createSeededTestDb(): Promise<AppDatabase> {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return database;
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('ManagementPage', () => {
  it('muestra grupos semilla y permite crear un nuevo grupo vía formulario', async () => {
    const testDb = await createSeededTestDb();

    render(
      <MemoryRouter initialEntries={['/gestion']}>
        <DatabaseProvider database={testDb}>
          <ManagementPage />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText('Gastos Emprendimiento'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Nuevo grupo' }));

    const dialog = await screen.findByRole('dialog');
    const nameInput = within(dialog).getByLabelText('Nombre del grupo');
    fireEvent.change(nameInput, { target: { value: 'Gastos Cumpleaños' } });

    fireEvent.click(within(dialog).getByRole('radio', { name: 'Evento' }));
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Crear grupo' }),
    );

    expect(await screen.findByText('Gastos Cumpleaños')).toBeInTheDocument();
  });
});
