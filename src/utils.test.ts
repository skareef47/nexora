import { describe, expect, it } from 'vitest';
import { formatDateTime, timeAgo, URGENCY_META } from './utils';

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('timeAgo buckets', () => {
  it('says "just now" under a minute', () => {
    expect(timeAgo(ago(5_000))).toBe('just now');
    expect(timeAgo(new Date().toISOString())).toBe('just now');
  });

  it('reports minutes, then hours, then days', () => {
    expect(timeAgo(ago(3 * MIN))).toBe('3m ago');
    expect(timeAgo(ago(59 * MIN))).toBe('59m ago');
    expect(timeAgo(ago(2 * HOUR))).toBe('2h ago');
    expect(timeAgo(ago(23 * HOUR))).toBe('23h ago');
    expect(timeAgo(ago(2 * DAY))).toBe('2d ago');
    expect(timeAgo(ago(30 * DAY))).toBe('30d ago');
  });

  it('clamps future timestamps to "just now" instead of going negative', () => {
    expect(timeAgo(ago(-5 * MIN))).toBe('just now');
  });
});

describe('formatDateTime', () => {
  it('renders an en-IN short-month date with time', () => {
    const out = formatDateTime('2026-12-13T08:30:00');
    expect(out).toContain('2026');
    expect(out).toMatch(/Dec/i);
    expect(out).toContain('13');
  });
});

describe('URGENCY_META completeness', () => {
  it('covers all four urgency levels with label, Hindi name and colours', () => {
    for (const level of ['critical', 'high', 'medium', 'low'] as const) {
      const meta = URGENCY_META[level];
      expect(meta.label.length).toBeGreaterThan(0);
      expect(/[ऀ-ॿ]/.test(meta.hi)).toBe(true);
      expect(meta.color).toMatch(/^#/);
      expect(meta.bg).toContain('rgba');
      expect(meta.dot).toMatch(/^#/);
    }
  });

  it('labels are human-readable and distinct', () => {
    const labels = Object.values(URGENCY_META).map((m) => m.label);
    expect(new Set(labels).size).toBe(4);
    expect(labels).toEqual(expect.arrayContaining(['Critical', 'High', 'Medium', 'Low']));
  });
});
