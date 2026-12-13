/**
 * Genera un identificador único UUID v4 usando la API estándar del entorno.
 */
export function createId(): string {
  return crypto.randomUUID();
}
