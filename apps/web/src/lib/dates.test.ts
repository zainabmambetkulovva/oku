import { describe, expect, it } from 'vitest';
import { formatDate, formatTime } from './dates';

describe('dates', () => {
  const value = '2026-11-28T06:04:00Z'; // 12:04 в Бишкеке

  it('formats Kyrgyz dates without relying on browser locale data', () => {
    expect(formatDate(value, 'ky')).toBe('2026-жылдын 28-ноябры');
    expect(formatDate(value, 'ky', { withTime: true })).toBe('2026-жылдын 28-ноябры, 12:04');
  });

  it('formats Russian dates in Bishkek time', () => {
    expect(formatDate(value, 'ru', { withTime: true })).toMatch(/28 ноября 2026.*12:04/);
    expect(formatTime(value)).toBe('12:04');
  });
});
