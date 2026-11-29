/** Изменённые в админке тексты главной: ключ вида «hero.title» → { ru, ky }. */
export type ContentOverrides = Record<string, { ru: string | null; ky: string | null }>;

/**
 * Подставляет тексты из админки поверх переводов. Копируются только затронутые
 * ветки сообщений, остальной объект не клонируется.
 */
export function applyOverrides<T extends Record<string, unknown>>(
  messages: T,
  overrides: ContentOverrides,
  locale: string,
): T {
  const field = locale === 'ky' ? 'ky' : 'ru';
  const root: Record<string, unknown> = { ...messages };
  for (const [key, value] of Object.entries(overrides)) {
    const text = value[field];
    if (!text) continue;
    const path = key.split('.');
    let node = root;
    for (const part of path.slice(0, -1)) {
      const next = node[part];
      if (typeof next !== 'object' || next === null) {
        node = {};
        break;
      }
      node[part] = { ...(next as Record<string, unknown>) };
      node = node[part] as Record<string, unknown>;
    }
    const last = path[path.length - 1];
    if (last in node) node[last] = text;
  }
  return root as T;
}
