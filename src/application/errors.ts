export class DomainValidationError extends Error {
  readonly fieldErrors?: Record<string, string>;

  constructor(message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'DomainValidationError';
    this.fieldErrors = fieldErrors;
  }
}
