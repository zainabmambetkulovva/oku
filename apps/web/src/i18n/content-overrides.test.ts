import { applyOverrides } from './content-overrides';

const messages = {
  hero: { title: 'Заголовок', subtitle: 'Подзаголовок' },
  about: { features: { quality: 'Качество' } },
};

describe('applyOverrides', () => {
  it('replaces only the edited message of the current language', () => {
    const result = applyOverrides(
      messages,
      {
        'hero.title': { ru: 'Новый', ky: 'Жаңы' },
        'about.features.quality': { ru: null, ky: 'Сапат' },
      },
      'ky',
    );
    expect(result.hero).toEqual({ title: 'Жаңы', subtitle: 'Подзаголовок' });
    expect(result.about.features.quality).toBe('Сапат');
    // Исходные переводы не меняются
    expect(messages.hero.title).toBe('Заголовок');
  });

  it('keeps defaults for empty values and ignores unknown paths', () => {
    const result = applyOverrides(
      messages,
      { 'hero.title': { ru: null, ky: 'Жаңы' }, 'nope.path': { ru: 'x', ky: 'x' } },
      'ru',
    );
    expect(result).toEqual(messages);
  });
});
