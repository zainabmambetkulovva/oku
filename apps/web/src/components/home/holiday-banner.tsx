import { getTranslations } from 'next-intl/server';
import type { Season } from '@/lib/site-settings';

/** Праздничная полоса под первым экраном: поздравление и фото из настроек админки. */
export async function HolidayBanner({
  season,
  imageUrl,
}: {
  season: Season;
  imageUrl: string | null;
}) {
  if (!season) return null;
  const t = await getTranslations(`season.${season}`);
  return (
    <section className="container-page mt-4" aria-label={t('title')} data-testid="holiday-banner">
      <div className="card relative flex flex-col items-center gap-4 overflow-hidden p-5 text-center sm:flex-row sm:text-left">
        {imageUrl ? (
          // eslint-disable-next-line
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            className="h-32 w-full rounded-2xl object-cover sm:h-28 sm:w-48"
          />
        ) : (
          <span className="text-4xl" aria-hidden="true">
            {season === 'newyear' ? '🎄' : '🌙'}
          </span>
        )}
        <div>
          <h2 className="font-display text-xl text-cocoa">{t('title')}</h2>
          <p className="mt-1 text-sm text-ink/75">{t('text')}</p>
        </div>
      </div>
    </section>
  );
}
