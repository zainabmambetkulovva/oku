/**
 * Создаёт официальные категории магазина, если их ещё нет в базе: Психология,
 * Саморазвитие, Исламская литература, Детские книги. Аудиокниги — отдельный раздел,
 * не категория. Существующие категории не меняются (название, картинку и порядок
 * можно править в админке), поэтому команду безопасно запускать повторно.
 *
 *   pnpm categories:create
 *
 * В production — кнопкой: Actions → Production database → create-categories.
 */
import { PrismaClient } from '@prisma/client';
import { DEFAULT_CATEGORIES } from '../modules/categories/default-categories';

export const OFFICIAL_CATEGORIES = DEFAULT_CATEGORIES;

export async function createCategories(
  prisma: PrismaClient,
): Promise<{ created: string[]; existing: string[] }> {
  const created: string[] = [];
  const existing: string[] = [];
  for (const category of OFFICIAL_CATEGORIES) {
    const found = await prisma.category.findUnique({ where: { slug: category.slug } });
    if (found) {
      existing.push(category.slug);
      continue;
    }
    await prisma.category.create({ data: { ...category, isActive: true } });
    created.push(category.slug);
  }
  return { created, existing };
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const { created, existing } = await createCategories(prisma);
    console.log(`Created: ${created.join(', ') || '—'}`);
    console.log(`Already existed: ${existing.join(', ') || '—'}`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
