import { apiFetch, safely } from './api';
import type { CategoryNode } from './types';

export interface NavCategory {
  slug: string;
  name: string;
  href: string;
}

/** Названия стартовых категорий в базе — русские; кыргызам показываем перевод, пока название не изменено в админке. */
export const SEED_NAMES: Record<string, string> = {
  psychology: 'Психология',
  'self-development': 'Саморазвитие',
  'islamic-literature': 'Исламская литература',
  kids: 'Детские книги',
};

export function categoryHref(slug: string): string {
  return slug === 'kids' ? '/kids' : `/books?category=${slug}`;
}

export function flattenCategories(nodes: CategoryNode[]): CategoryNode[] {
  return nodes.flatMap((node) => [node, ...flattenCategories(node.children)]);
}

/** Дерево категорий из админки (кэш 60 секунд; правка в админке сбрасывает кэш API). */
export function loadCategoryTree(): Promise<CategoryNode[]> {
  return safely(
    () => apiFetch<CategoryNode[]>('/categories', { next: { revalidate: 30 } } as RequestInit),
    [],
    'categories',
  );
}

/**
 * Корневые категории для меню, подвала и фильтров. Если админка пока недоступна,
 * используем переводы стартового набора, чтобы меню не оставалось пустым.
 */
export async function loadNavCategories(
  locale: string,
  translate: (slug: string) => string,
  has: (slug: string) => boolean,
): Promise<NavCategory[]> {
  const tree = await loadCategoryTree();
  const source: { slug: string; name: string }[] = tree.length
    ? tree
    : Object.keys(SEED_NAMES).map((slug) => ({ slug, name: SEED_NAMES[slug] }));
  return source.map((category) => ({
    slug: category.slug,
    name:
      locale !== 'ru' && has(category.slug) && category.name === SEED_NAMES[category.slug]
        ? translate(category.slug)
        : category.name,
    href: categoryHref(category.slug),
  }));
}
