/**
 * Даты на кыргызском и русском. Браузеры (Chrome, Android) не знают кыргызских
 * названий месяцев и показывали «November 28, 2026» — поэтому кыргызский формат
 * собираем сами, по правилам кыргызского языка: «2026-жылдын 28-ноябры, 12:04».
 * Время — по Бишкеку.
 */
const KY_MONTHS = [
  'январы',
  'февралы',
  'марты',
  'апрели',
  'майы',
  'июну',
  'июлу',
  'августу',
  'сентябры',
  'октябры',
  'ноябры',
  'декабры',
];

function bishkekParts(value: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Bishkek',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(value)
      .map((part) => [part.type, part.value]),
  );
  return {
    year: parts.year,
    month: Number(parts.month),
    day: Number(parts.day),
    time: `${parts.hour}:${parts.minute}`,
  };
}

export function formatDate(
  value: string | Date,
  locale: string,
  options: { withTime?: boolean } = {},
): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (locale === 'ky') {
    const { year, month, day, time } = bishkekParts(date);
    const text = `${year}-жылдын ${day}-${KY_MONTHS[month - 1]}`;
    return options.withTime ? `${text}, ${time}` : text;
  }
  return new Intl.DateTimeFormat('ru-RU', {
    dateStyle: 'long',
    ...(options.withTime && { timeStyle: 'short' }),
    timeZone: 'Asia/Bishkek',
  }).format(date);
}

/** Только время «12:04» по Бишкеку. */
export function formatTime(value: string | Date): string {
  return bishkekParts(typeof value === 'string' ? new Date(value) : value).time;
}
