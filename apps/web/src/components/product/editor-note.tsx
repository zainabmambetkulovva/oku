import { getTranslations } from 'next-intl/server';
import type { BookDetails } from '@/lib/types';

/**
 * «OKU24 рекомендует» — несколько слов магазина о книге (подписаны магазином, без звёзд),
 * и отзыв известного человека или издания с источником. Нет текста — блок не показывается.
 */
export async function EditorNote({
  book,
  locale,
}: {
  book: Pick<BookDetails, 'editorNote' | 'praise'>;
  locale: string;
}) {
  const t = await getTranslations('productPage');
  const note =
    (locale === 'ky' ? book.editorNote?.ky : book.editorNote?.ru) ??
    book.editorNote?.ky ??
    book.editorNote?.ru ??
    null;
  const praise = book.praise ?? null;
  if (!note && !praise) return null;

  const sourceIsLink = praise?.source ? /^https?:\/\//.test(praise.source) : false;

  return (
    <div className="space-y-4" data-testid="editor-note">
      {note && (
        <section
          className="relative overflow-hidden rounded-2xl border border-gold/30 bg-gradient-to-br from-milk to-sand/40 p-5 shadow-sm"
          aria-labelledby="editor-note-heading"
        >
          <h2
            id="editor-note-heading"
            className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-gold-dark uppercase"
          >
            <span aria-hidden="true">✦</span>
            {t('editorNote')}
          </h2>
          <p className="mt-2 text-[0.95rem] leading-relaxed whitespace-pre-line text-ink/85">
            {note}
          </p>
        </section>
      )}
      {praise && (
        <figure className="rounded-2xl border border-sand bg-white/60 p-5" data-testid="praise">
          <figcaption className="text-xs font-semibold tracking-[0.14em] text-gold-dark uppercase">
            {t('praise')}
          </figcaption>
          <blockquote className="mt-2 font-display text-lg leading-snug text-cocoa">
            «{praise.text}»
          </blockquote>
          <p className="mt-2 text-sm text-ink/70">
            — {praise.author}
            {praise.source &&
              (sourceIsLink ? (
                <>
                  ,{' '}
                  <a
                    href={praise.source}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="underline hover:text-cocoa"
                  >
                    {t('praiseSource')}
                  </a>
                </>
              ) : (
                <>, {praise.source}</>
              ))}
          </p>
        </figure>
      )}
    </div>
  );
}
