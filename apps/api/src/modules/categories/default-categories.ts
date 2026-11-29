/** Стартовые категории магазина (slug совпадают со ссылками сайта: /books?category=…, /kids). */
export const DEFAULT_CATEGORIES = [
  { slug: 'psychology', name: 'Психология', sortOrder: 1 },
  { slug: 'self-development', name: 'Саморазвитие', sortOrder: 2 },
  { slug: 'islamic-literature', name: 'Исламская литература', sortOrder: 3 },
  { slug: 'kids', name: 'Детские книги', sortOrder: 4 },
] as const;
