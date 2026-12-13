import type { Expense } from '../../domain/models/expense';
import { DomainValidationError } from '../errors';

export class DuplicateExpenseError extends DomainValidationError {
  readonly matches: Expense[];

  constructor(matches: Expense[]) {
    super('Posible gasto duplicado encontrado.');
    this.name = 'DuplicateExpenseError';
    this.matches = matches;
  }
}
