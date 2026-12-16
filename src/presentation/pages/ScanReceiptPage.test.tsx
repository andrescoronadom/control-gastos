import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import type { IImageCompressor } from '../../domain/ports/media';
import type { IReceiptExtractor } from '../../domain/ports/receipt-extractor';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { seedDatabase } from '../../infrastructure/persistence/seeds';
import { ScanReceiptPage } from './ScanReceiptPage';

const openDbs: AppDatabase[] = [];

async function createSeededTestDb(): Promise<AppDatabase> {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return database;
}

const mockCompressor: IImageCompressor = {
  async compress() {
    return {
      blob: new Blob(['compressed-webp'], { type: 'image/webp' }),
      mimeType: 'image/webp',
      sizeBytes: 98_000,
      width: 800,
      height: 1200,
    };
  },
};

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('ScanReceiptPage', () => {
  it('completa el flujo 1 -> 2 -> 3 y guarda gasto, asignación y recibo en IndexedDB', async () => {
    const testDb = await createSeededTestDb();
    const okExtractor: IReceiptExtractor = {
      engine: 'gemini',
      async extract() {
        return {
          engine: 'gemini',
          overallConfidence: 'high',
          merchant: { value: 'Restaurante El Patio', confidence: 'high' },
          occurredOn: { value: '2026-12-12', confidence: 'high' },
          totalAmountMinor: { value: 64000, confidence: 'high' },
          suggestedCategorySlug: { value: 'restaurante', confidence: 'high' },
          items: [{ description: 'Plato del día', totalPriceMinor: 64000 }],
          rawText: 'RESTAURANTE EL PATIO TOTAL 64000',
        };
      },
    };

    render(
      <MemoryRouter initialEntries={['/escanear']}>
        <DatabaseProvider
          database={testDb}
          services={{
            compressor: mockCompressor,
            extractorFactory: () => okExtractor,
          }}
        >
          <Routes>
            <Route path="/escanear" element={<ScanReceiptPage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const fileInput = screen.getByLabelText('Seleccionar imagen de galería');
    const file = new File(['receipt-bytes'], 'factura.jpg', {
      type: 'image/jpeg',
    });
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(
      await screen.findByDisplayValue('Restaurante El Patio'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Verificado').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Ítems detectados (1)')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Continuar a clasificar' }),
    );

    const saveBtn = await screen.findByRole('button', {
      name: 'Confirmar y Guardar',
    });
    fireEvent.click(saveBtn);

    expect(
      await screen.findByText('Gasto guardado con factura'),
    ).toBeInTheDocument();
    expect(await testDb.expenses.count()).toBe(1);
    expect(await testDb.allocations.count()).toBe(1);
    expect(await testDb.receipts.count()).toBe(1);

    const saved = (await testDb.expenses.toArray())[0];
    expect(saved.receiptId).toBeTruthy();
    expect(saved.source).toBe('ocr_gemini');
  });

  it('conserva la foto en manual_fallback cuando falla la extracción y permite guardar manualmente', async () => {
    const testDb = await createSeededTestDb();
    const failingExtractor: IReceiptExtractor = {
      engine: 'tesseract',
      async extract() {
        throw new Error('OCR falló');
      },
    };

    render(
      <MemoryRouter initialEntries={['/escanear']}>
        <DatabaseProvider
          database={testDb}
          services={{
            compressor: mockCompressor,
            extractorFactory: () => failingExtractor,
          }}
        >
          <Routes>
            <Route path="/escanear" element={<ScanReceiptPage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const fileInput = screen.getByLabelText('Seleccionar imagen de galería');
    const file = new File(['receipt-bytes'], 'borrosa.jpg', {
      type: 'image/jpeg',
    });
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(
      await screen.findByText(/Tu foto quedó guardada/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Monto Total/i), {
      target: { value: '28000' },
    });
    fireEvent.change(screen.getByLabelText('Nombre del comercio'), {
      target: { value: 'Farmacia Local' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Continuar a clasificar' }),
    );

    fireEvent.click(await screen.findByRole('radio', { name: 'Medicamentos' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar y Guardar' }),
    );

    expect(
      await screen.findByText('Gasto guardado con factura'),
    ).toBeInTheDocument();
    expect(await testDb.receipts.count()).toBe(1);
  });

  it('usa inputs táctiles directos de área completa y permite omitir OCR mientras procesa', async () => {
    const testDb = await createSeededTestDb();
    let resolvePending!: () => void;
    const hangingExtractor: IReceiptExtractor = {
      engine: 'tesseract',
      extract() {
        return new Promise((resolve) => {
          resolvePending = () =>
            resolve({
              engine: 'tesseract',
              overallConfidence: 'low',
              items: [],
            });
        });
      },
    };

    render(
      <MemoryRouter initialEntries={['/escanear']}>
        <DatabaseProvider
          database={testDb}
          services={{
            compressor: mockCompressor,
            extractorFactory: () => hangingExtractor,
          }}
        >
          <Routes>
            <Route path="/escanear" element={<ScanReceiptPage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const cameraInput = screen.getByLabelText('Capturar foto con cámara');
    const galleryInput = screen.getByLabelText('Seleccionar imagen de galería');
    expect(cameraInput).toHaveClass('absolute', 'inset-0', 'opacity-0');
    expect(cameraInput).not.toHaveClass('hidden');
    expect(cameraInput).not.toHaveClass('sr-only');
    expect(cameraInput).toHaveAttribute('accept', 'image/*');

    expect(galleryInput).toHaveClass('absolute', 'inset-0', 'opacity-0');
    expect(galleryInput).not.toHaveClass('hidden');
    expect(galleryInput).not.toHaveClass('sr-only');
    expect(galleryInput).toHaveAttribute('accept', 'image/*');

    expect(
      screen.getByRole('button', { name: /Usar cámara integrada/i }),
    ).toBeInTheDocument();

    const file = new File(['receipt-bytes'], 'lenta.jpg', {
      type: 'image/jpeg',
    });
    fireEvent.change(cameraInput, { target: { files: [file] } });

    const skipButton = await screen.findByRole('button', {
      name: 'Omitir lectura y llenar manualmente',
    });
    fireEvent.click(skipButton);

    expect(
      await screen.findByText(/Lectura automática omitida/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Factura adjunta')).toBeInTheDocument();

    resolvePending?.();
  });

  it('preselecciona método de pago, IVA y ajusta grupo compatible para la categoría sugerida al guardar', async () => {
    const testDb = await createSeededTestDb();
    await testDb.settings.update('singleton', { defaultGroupId: 'grp-business' });

    const pasteurExtractor: IReceiptExtractor = {
      engine: 'tesseract',
      async extract() {
        return {
          engine: 'tesseract',
          overallConfidence: 'high',
          merchant: { value: 'DISTRIBUIDORA PASTEUR', confidence: 'medium' },
          occurredOn: { value: '2026-12-15', confidence: 'high' },
          totalAmountMinor: { value: 53667, confidence: 'high' },
          taxAmountMinor: { value: 51, confidence: 'medium' },
          suggestedCategorySlug: { value: 'medicamentos', confidence: 'high' },
          paymentMethod: { value: 'debit_card', confidence: 'high' },
          items: [
            { description: 'SILIMARINA MINERALIN CAPSULAS', totalPriceMinor: 39585 },
          ],
        };
      },
    };

    render(
      <MemoryRouter initialEntries={['/escanear']}>
        <DatabaseProvider
          database={testDb}
          services={{
            compressor: mockCompressor,
            extractorFactory: () => pasteurExtractor,
          }}
        >
          <Routes>
            <Route path="/escanear" element={<ScanReceiptPage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const galleryInput = screen.getByLabelText('Seleccionar imagen de galería');
    fireEvent.change(galleryInput, {
      target: {
        files: [new File(['pasteur'], 'pasteur.jpg', { type: 'image/jpeg' })],
      },
    });

    expect(
      await screen.findByDisplayValue('DISTRIBUIDORA PASTEUR'),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue('2026-12-15')).toBeInTheDocument();
    expect(screen.getByDisplayValue('53.667')).toBeInTheDocument();
    expect(screen.getByDisplayValue('51')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Continuar a clasificar' }),
    );

    const medRadio = await screen.findByRole('radio', { name: 'Medicamentos' });
    expect(medRadio).toHaveAttribute('aria-checked', 'true');
    const debitRadio = screen.getByRole('radio', { name: 'Débito' });
    expect(debitRadio).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar y Guardar' }));

    expect(
      await screen.findByText('Gasto guardado con factura'),
    ).toBeInTheDocument();

    const saved = (await testDb.expenses.toArray())[0];
    expect(saved.totalAmountMinor).toBe(53667);
    expect(saved.taxAmountMinor).toBe(51);
    expect(saved.paymentMethod).toBe('debit_card');
    expect(saved.occurredOn).toBe('2026-12-15');

    const alloc = (await testDb.allocations.toArray())[0];
    expect(alloc.groupId).toBe('grp-personal');
  });
});
