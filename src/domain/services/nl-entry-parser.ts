import type { PaymentMethod } from '../models/common';
import type {
  INaturalLanguageParser,
  NaturalLanguageContext,
  ParsedEntryCandidate,
} from '../ports/natural-language';
import { addDaysYmd } from './period';
import { normalizeText } from './text';

const INCOME_KEYWORDS = [
  'sueldo',
  'salario',
  'quincena',
  'nomina',
  'freelance',
  'honorarios',
  'me pagaron',
  'pagaron',
  'recibi',
  'ingreso',
  'venta',
  'bono',
  'prima',
  'aporte',
  'comision',
];

const PAYMENT_HINTS: Array<{ method: PaymentMethod; keywords: string[] }> = [
  {
    method: 'transfer',
    keywords: [
      'nequi',
      'daviplata',
      'transferencia',
      'transfer',
      'pse',
      'bancolombia',
      'bre-b',
      'breb',
    ],
  },
  {
    method: 'credit_card',
    keywords: [
      'credito',
      'tarjeta credito',
      'tarjeta de credito',
      'tc',
      'visa',
      'mastercard',
      'amex',
      'nu credito',
    ],
  },
  {
    method: 'debit_card',
    keywords: ['debito', 'tarjeta debito', 'tarjeta de debito', 'td'],
  },
  {
    method: 'cash',
    keywords: ['efectivo', 'cash', 'plata en mano', 'billete'],
  },
];

const CATEGORY_KEYWORD_MAP: Array<{ slug: string; keywords: string[] }> = [
  {
    slug: 'restaurante',
    keywords: [
      'cafe',
      'tinto',
      'almuerzo',
      'desayuno',
      'cena',
      'restaurante',
      'hamburguesa',
      'pizza',
      'comida',
      'corrientazo',
      'crepes',
    ],
  },
  {
    slug: 'medicamentos',
    keywords: [
      'farmacia',
      'drogueria',
      'medicamento',
      'medicina',
      'pastilla',
      'acetaminofen',
      'ibuprofeno',
      'cruz verde',
      'jarabe',
    ],
  },
  {
    slug: 'recreacion',
    keywords: [
      'cine',
      'netflix',
      'spotify',
      'teatro',
      'boleta',
      'parque',
      'recreacion',
      'salida',
      'concierto',
    ],
  },
  {
    slug: 'mercado-hogar',
    keywords: [
      'mercado',
      'supermercado',
      'exito',
      'd1',
      'ara',
      'carulla',
      'jumbo',
      'fruver',
      'aseo',
      'hogar',
    ],
  },
  {
    slug: 'transporte',
    keywords: [
      'uber',
      'didi',
      'taxi',
      'indriver',
      'metro',
      'bus',
      'gasolina',
      'parqueadero',
      'peaje',
      'transporte',
    ],
  },
  {
    slug: 'servicios',
    keywords: [
      'epm',
      'energia',
      'luz',
      'agua',
      'acueducto',
      'gas',
      'internet',
      'celular',
      'claro',
      'movistar',
      'tigo',
      'servicios',
    ],
  },
  {
    slug: 'insumos',
    keywords: [
      'harina',
      'azucar',
      'mantequilla',
      'chocolate',
      'cacao',
      'huevos',
      'crema de leche',
      'leche condensada',
      'esencia',
      'levadura',
      'insumo',
      'insumos',
      'reposteria',
      'materia prima',
    ],
  },
  {
    slug: 'empaques',
    keywords: [
      'caja',
      'cajas',
      'empaque',
      'empaques',
      'bolsa',
      'blonda',
      'cinta',
      'domo',
      'desechable',
      'portatorta',
    ],
  },
  {
    slug: 'envios',
    keywords: [
      'domicilio',
      'envio',
      'envios',
      'mensajeria',
      'mensajero',
      'rappi',
      'servientrega',
      'interrapidisimo',
    ],
  },
  {
    slug: 'marketing',
    keywords: ['meta ads', 'instagram', 'facebook', 'publicidad', 'canva', 'volantes'],
  },
];

function containsKeyword(normalizedText: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|\\b|\\s)${escaped}(\\b|\\s|$)`, 'i').test(
    normalizedText,
  );
}

function capitalizeTitle(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function parseAmountExpression(rawToken: string): number | null {
  const lower = rawToken.toLowerCase().trim();

  // 2.5m / 2,5 millones / 2m
  const millionMatch = /^(\$?\s*\d+(?:[.,]\d+)?)\s*(m|millon|millones)$/i.exec(
    lower,
  );
  if (millionMatch) {
    const num = Number.parseFloat(
      millionMatch[1].replace(/[^\d.,]/g, '').replace(',', '.'),
    );
    if (Number.isFinite(num) && num > 0) {
      return Math.round(num * 1_000_000);
    }
  }

  // 120k / 45 mil / 12,5k
  const thousandMatch = /^(\$?\s*\d+(?:[.,]\d+)?)\s*(k|mil)$/i.exec(lower);
  if (thousandMatch) {
    const num = Number.parseFloat(
      thousandMatch[1].replace(/[^\d.,]/g, '').replace(',', '.'),
    );
    if (Number.isFinite(num) && num > 0) {
      return Math.round(num * 1_000);
    }
  }

  // Formato con separadores de miles COP (45.000 / 2.500.000 / $38.000) o entero directo (3500)
  const cleaned = lower.replace(/[^\d.,]/g, '');
  if (!cleaned) return null;
  const withoutTrailingZeros = /^([\d.,]+)[.,]00$/.exec(cleaned);
  const digits = (withoutTrailingZeros ? withoutTrailingZeros[1] : cleaned).replace(
    /[.,]/g,
    '',
  );
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function extractOccurredOn(
  rawText: string,
  today: string,
): { occurredOn: string; matchedText?: string } {
  const normalized = normalizeText(rawText);

  if (containsKeyword(normalized, 'antier') || containsKeyword(normalized, 'anteayer')) {
    return {
      occurredOn: addDaysYmd(today, -2),
      matchedText: containsKeyword(normalized, 'antier') ? 'antier' : 'anteayer',
    };
  }
  if (containsKeyword(normalized, 'ayer')) {
    return {
      occurredOn: addDaysYmd(today, -1),
      matchedText: 'ayer',
    };
  }
  if (containsKeyword(normalized, 'hoy')) {
    return {
      occurredOn: today,
      matchedText: 'hoy',
    };
  }

  const isoMatch = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(rawText);
  if (isoMatch) {
    return {
      occurredOn: `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`,
      matchedText: isoMatch[0],
    };
  }

  const dmyMatch = /\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/.exec(rawText);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    return {
      occurredOn: `${dmyMatch[3]}-${month}-${day}`,
      matchedText: dmyMatch[0],
    };
  }

  return { occurredOn: today };
}

/**
 * Parser determinista 100% offline para frases cotidianas de gastos o ingresos en español.
 */
export function parseNaturalLanguageEntry(
  rawInput: string,
  context: NaturalLanguageContext,
): ParsedEntryCandidate {
  const trimmed = rawInput.trim();
  const normalized = normalizeText(trimmed);

  if (!trimmed) {
    return {
      kind: 'expense',
      occurredOn: context.today,
      confidence: 'low',
      rawInput,
    };
  }

  let working = trimmed;

  // 1. Extraer cuotas primero para no confundir "12" de "en 12 cuotas" con un monto
  let installmentCount: number | undefined;
  const installmentMatch = /\b(?:(?:en|a)\s+)?(\d{1,2})\s*cuotas?\b/i.exec(
    working,
  );
  if (installmentMatch) {
    const parsedInstallments = Number.parseInt(installmentMatch[1], 10);
    if (parsedInstallments >= 2 && parsedInstallments <= 60) {
      installmentCount = parsedInstallments;
      working = working.replace(installmentMatch[0], ' ');
    }
  }

  // 2. Extraer fecha relativa o explícita
  const { occurredOn, matchedText: dateMatched } = extractOccurredOn(
    working,
    context.today,
  );
  if (dateMatched) {
    working = working.replace(new RegExp(`\\b${dateMatched}\\b`, 'i'), ' ');
  }

  // 3. Detectar tipo (ingreso vs gasto)
  const isIncome = INCOME_KEYWORDS.some((kw) => containsKeyword(normalized, kw));
  const kind: 'expense' | 'income' = isIncome ? 'income' : 'expense';

  // 4. Detectar medio de pago
  let paymentMethod: PaymentMethod | undefined;
  for (const hint of PAYMENT_HINTS) {
    const matchedKw = hint.keywords.find((kw) => containsKeyword(normalized, kw));
    if (matchedKw) {
      paymentMethod = hint.method;
      working = working.replace(
        new RegExp(`\\b(?:con|en|por|via|tarjeta(?:\\s+de)?)?\\s*${matchedKw}\\b`, 'i'),
        ' ',
      );
      break;
    }
  }
  if (!paymentMethod && installmentCount && installmentCount >= 2) {
    paymentMethod = 'credit_card';
  }

  // 5. Extraer monto
  let amountMinor: number | undefined;
  const amountRegex =
    /(?:\$\s*)?\d+(?:[.,]\d+)?\s*(?:millones|millon|mil|m|k)\b|(?:\$\s*)?\d{1,3}(?:[.,]\d{3})+(?:[.,]00)?\b|\$\s*\d+\b|\b\d{3,9}\b/gi;
  const amountMatches = working.match(amountRegex);
  if (amountMatches && amountMatches.length > 0) {
    // Preferir el primer token con formato monetario o > 99
    for (const token of amountMatches) {
      const candidateAmount = parseAmountExpression(token);
      if (candidateAmount && candidateAmount > 0) {
        amountMinor = candidateAmount;
        working = working.replace(token, ' ');
        break;
      }
    }
  }

  // 6. Emparejar grupo por nombre exacto o kind
  let suggestedGroupId: string | undefined;
  for (const grp of context.groups) {
    const normGroupName = normalizeText(grp.name);
    const words = normGroupName
      .split(/\s+/)
      .filter((w) => w.length >= 4 && w !== 'gastos');
    if (
      containsKeyword(normalized, normGroupName) ||
      words.some((w) => containsKeyword(normalized, w))
    ) {
      suggestedGroupId = grp.id;
      for (const w of words) {
        working = working.replace(new RegExp(`\\b(?:grupo|para|en)?\\s*${w}\\b`, 'i'), ' ');
      }
      break;
    }
  }
  if (!suggestedGroupId) {
    if (
      containsKeyword(normalized, 'negocio') ||
      containsKeyword(normalized, 'pasteleria') ||
      containsKeyword(normalized, 'reposteria')
    ) {
      suggestedGroupId = context.groups.find(
        (g) => g.groupKind === 'business',
      )?.id;
    } else if (containsKeyword(normalized, 'personal')) {
      suggestedGroupId = context.groups.find(
        (g) => g.groupKind === 'personal',
      )?.id;
    }
  }

  // 7. Emparejar categoría por nombre o palabras clave (solo para gastos)
  let suggestedCategoryId: string | undefined;
  if (kind === 'expense') {
    for (const cat of context.categories) {
      if (containsKeyword(normalized, normalizeText(cat.name))) {
        suggestedCategoryId = cat.id;
        break;
      }
    }
    if (!suggestedCategoryId) {
      for (const mapping of CATEGORY_KEYWORD_MAP) {
        const matchedCat = context.categories.find(
          (c) => c.slug === mapping.slug,
        );
        if (!matchedCat) continue;
        if (mapping.keywords.some((kw) => containsKeyword(normalized, kw))) {
          suggestedCategoryId = matchedCat.id;
          break;
        }
      }
    }
    // Si la categoría pertenece exclusivamente al negocio y no se eligió grupo, sugerir grupo negocio
    if (!suggestedGroupId && suggestedCategoryId) {
      const cat = context.categories.find((c) => c.id === suggestedCategoryId);
      if (cat?.scope === 'business') {
        suggestedGroupId = context.groups.find(
          (g) => g.groupKind === 'business',
        )?.id;
      }
    }
  }

  // 8. Limpiar comercio o concepto restante
  const cleanedConcept = working
    .replace(/\b(?:por|para|con|de|del|en|el|la|los|las|un|una|me|pagaron)\b/gi, ' ')
    .replace(/[$.,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const merchantOrTitle =
    capitalizeTitle(cleanedConcept) ||
    capitalizeTitle(trimmed.replace(/\d+/g, '').trim()) ||
    undefined;

  let confidence: 'high' | 'medium' | 'low' = 'low';
  if (amountMinor && merchantOrTitle && merchantOrTitle.length >= 2) {
    confidence =
      suggestedCategoryId || paymentMethod || kind === 'income'
        ? 'high'
        : 'medium';
  } else if (amountMinor) {
    confidence = 'medium';
  }

  return {
    kind,
    amountMinor,
    merchantOrTitle,
    occurredOn,
    paymentMethod,
    suggestedGroupId,
    suggestedCategoryId,
    installmentCount,
    confidence,
    rawInput,
  };
}

export class RuleBasedNaturalLanguageParser implements INaturalLanguageParser {
  async parse(
    text: string,
    context: NaturalLanguageContext,
  ): Promise<ParsedEntryCandidate> {
    return parseNaturalLanguageEntry(text, context);
  }
}
