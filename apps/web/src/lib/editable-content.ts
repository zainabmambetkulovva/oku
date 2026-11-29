/** Тексты главной, редактируемые в админке (те же ключи, что в API). Группа → ключи. */
export const EDITABLE_GROUPS = [
  {
    id: 'hero',
    keys: ['hero.eyebrow', 'hero.title', 'hero.subtitle', 'hero.explore', 'hero.aboutUs'],
  },
  {
    id: 'categories',
    keys: ['sections.categories', 'sections.categoriesSubtitle', 'sections.allCategories'],
  },
  {
    id: 'catalog',
    keys: [
      'sections.bestsellers',
      'sections.bestsellersSubtitle',
      'sections.new',
      'sections.newSubtitle',
      'sections.audiobooks',
      'sections.audiobooksSubtitle',
      'sections.player',
      'sections.featuredTitle',
      'sections.featuredSubtitle',
    ],
  },
  {
    id: 'about',
    keys: [
      'about.eyebrow',
      'about.title',
      'about.text',
      'about.more',
      'about.features.quality',
      'about.features.delivery',
      'about.features.support',
    ],
  },
  {
    id: 'strip',
    keys: ['strip.label', 'strip.selected', 'strip.delivery', 'strip.love', 'strip.quote'],
  },
] as const;

export function readPath(messages: unknown, key: string): string {
  let node = messages as Record<string, unknown> | string | undefined;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return '';
    node = node[part] as Record<string, unknown> | string | undefined;
  }
  return typeof node === 'string' ? node : '';
}
