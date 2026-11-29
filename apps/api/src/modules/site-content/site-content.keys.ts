/**
 * Тексты сайта, которые можно менять из админки (раздел «Главная страница»).
 * Ключ — путь сообщения в файлах переводов. Остальные тексты (формы, ошибки, кабинет)
 * из админки не меняются, чтобы случайно не сломать интерфейс.
 */
export const EDITABLE_CONTENT_KEYS = [
  'hero.eyebrow',
  'hero.title',
  'hero.subtitle',
  'hero.explore',
  'hero.aboutUs',
  'sections.categories',
  'sections.categoriesSubtitle',
  'sections.allCategories',
  'sections.bestsellers',
  'sections.bestsellersSubtitle',
  'sections.new',
  'sections.newSubtitle',
  'sections.audiobooks',
  'sections.audiobooksSubtitle',
  'sections.player',
  'sections.featuredTitle',
  'sections.featuredSubtitle',
  'about.eyebrow',
  'about.title',
  'about.text',
  'about.more',
  'about.features.quality',
  'about.features.delivery',
  'about.features.support',
  'strip.label',
  'strip.selected',
  'strip.delivery',
  'strip.love',
  'strip.quote',
] as const;

export type EditableContentKey = (typeof EDITABLE_CONTENT_KEYS)[number];
