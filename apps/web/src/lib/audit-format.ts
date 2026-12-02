/** Поля, которые не показываем в журнале: служебные идентификаторы и даты изменения. */
const HIDDEN = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'passwordHash',
  'book',
  'bookId',
  'userId',
]);

export interface AuditChange {
  field: string;
  from: unknown;
  to: unknown;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Что изменилось: список «поле: было → стало» вместо сырого JSON. Для создания —
 * только заполненные поля, для удаления — то, что было.
 */
export function auditChanges(oldData: unknown, newData: unknown): AuditChange[] {
  const before = isObject(oldData) ? oldData : {};
  const after = isObject(newData) ? newData : {};
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (key) => !HIDDEN.has(key),
  );
  const result: AuditChange[] = [];
  for (const key of keys) {
    const from = before[key];
    const to = after[key];
    if (JSON.stringify(from) === JSON.stringify(to)) continue;
    if (from == null && to == null) continue;
    result.push({ field: key, from, to });
  }
  return result;
}

/** Значение в человеческом виде: Да/Нет, дата, короткий текст. */
export function auditValue(
  value: unknown,
  labels: { yes: string; no: string; empty: string },
  formatDate: (iso: string) => string,
): string {
  if (value == null || value === '') return labels.empty;
  if (typeof value === 'boolean') return value ? labels.yes : labels.no;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) return formatDate(value);
    return value.length > 140 ? `${value.slice(0, 140)}…` : value;
  }
  return JSON.stringify(value).slice(0, 140);
}
