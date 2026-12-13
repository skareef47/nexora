import type { Urgency } from './types';
import type { UiStrings } from './strings';
import { STRINGS } from './strings';

export const URGENCY_META: Record<Urgency, { label: string; hi: string; color: string; bg: string; dot: string }> = {
  critical: { label: 'Critical', hi: 'गंभीर', color: '#991b1b', bg: 'rgba(254, 226, 226, 0.62)', dot: '#dc2626' },
  high: { label: 'High', hi: 'उच्च', color: '#9a3412', bg: 'rgba(255, 237, 213, 0.62)', dot: '#ea580c' },
  medium: { label: 'Medium', hi: 'मध्यम', color: '#854d0e', bg: 'rgba(254, 249, 195, 0.58)', dot: '#ca8a04' },
  low: { label: 'Low', hi: 'कम', color: '#166534', bg: 'rgba(220, 252, 231, 0.58)', dot: '#16a34a' },
};

export function timeAgo(iso: string, strings: UiStrings = STRINGS.en): string {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return strings.justNow;
  if (mins < 60) return strings.minsAgo.replace('{n}', String(mins));
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return strings.hrsAgo.replace('{n}', String(hrs));
  return strings.daysAgo.replace('{n}', String(Math.floor(hrs / 24)));
}

export function formatDateTime(iso: string, locale = 'en-IN'): string {
  return new Date(iso).toLocaleString(locale, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Builds a dialable tel: href from a display phone number (strips dashes/spaces). */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^0-9+]/g, '')}`;
}
