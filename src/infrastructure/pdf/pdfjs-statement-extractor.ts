import type { CurrencyCode } from '../../domain/models/common';
import type {
  IPdfStatementExtractor,
  PdfImportExtraction,
} from '../../domain/ports/pdf-importer';
import {
  parsePdfStatementText,
  type PdfCategoryHint,
} from '../../domain/services/pdf-statement-parser';

interface TextContentItemLike {
  str?: string;
  transform?: number[];
}

function groupPdfItemsIntoLines(items: ReadonlyArray<TextContentItemLike>): string {
  const lines: Array<{ y: number; parts: Array<{ x: number; text: string }> }> =
    [];

  for (const rawItem of items) {
    const text = rawItem.str?.trim();
    if (!text) continue;
    const x = rawItem.transform?.[4] ?? 0;
    const y = rawItem.transform?.[5] ?? 0;

    let bucket = lines.find((l) => Math.abs(l.y - y) <= 3.5);
    if (!bucket) {
      bucket = { y, parts: [] };
      lines.push(bucket);
    }
    bucket.parts.push({ x, text });
  }

  return lines
    .sort((a, b) => b.y - a.y)
    .map((line) =>
      line.parts
        .sort((a, b) => a.x - b.x)
        .map((p) => p.text)
        .join(' '),
    )
    .join('\n');
}

export class PdfjsStatementExtractor implements IPdfStatementExtractor {
  private readonly currency: CurrencyCode;
  private readonly categories: ReadonlyArray<PdfCategoryHint>;

  constructor(options: {
    currency?: CurrencyCode;
    categories?: ReadonlyArray<PdfCategoryHint>;
  } = {}) {
    this.currency = options.currency ?? 'COP';
    this.categories = options.categories ?? [];
  }

  async extract(file: File): Promise<PdfImportExtraction> {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    ).toString();

    const data = new Uint8Array(await file.arrayBuffer());
    let doc: Awaited<ReturnType<typeof pdfjsLib.getDocument>['promise']>;

    try {
      const loadingTask = pdfjsLib.getDocument({ data });
      doc = await loadingTask.promise;
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      const msg = err instanceof Error ? err.message : '';
      if (
        name === 'PasswordException' ||
        /password/i.test(msg)
      ) {
        throw new Error(
          'Este PDF tiene contraseña. Desbloquéalo antes de importarlo o sube una captura de pantalla.',
        );
      }
      throw new Error(
        'No pudimos abrir el archivo PDF. Verifica que no esté dañado o usa una imagen.',
      );
    }

    const maxPages = Math.min(doc.numPages, 15);
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= maxPages; pageNum += 1) {
      const page = await doc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = groupPdfItemsIntoLines(
        textContent.items as TextContentItemLike[],
      );
      if (pageText) {
        pageTexts.push(pageText);
      }
    }

    const combinedText = pageTexts.join('\n');
    const parsed = parsePdfStatementText(combinedText, {
      pageCount: doc.numPages,
      currency: this.currency,
      categories: this.categories,
    });

    if (parsed.mode === 'image_fallback_needed' && doc.numPages >= 1) {
      try {
        const firstPage = await doc.getPage(1);
        const viewport = firstPage.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await firstPage.render({
            canvasContext: ctx,
            canvas,
            viewport,
          }).promise;
          const renderedPageBlob = await new Promise<Blob | undefined>(
            (resolve) =>
              canvas.toBlob(
                (blob) => resolve(blob ?? undefined),
                'image/jpeg',
                0.9,
              ),
          );
          return {
            ...parsed,
            renderedPageBlob,
          };
        }
      } catch {
        // Devolver fallback sin blob si canvas no está disponible
      }
    }

    return parsed;
  }
}
