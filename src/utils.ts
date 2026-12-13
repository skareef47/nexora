import type { Urgency } from './types';

export const URGENCY_META: Record<Urgency, { label: string; hi: string; color: string; bg: string; dot: string }> = {
  critical: { label: 'Critical', hi: 'गंभीर', color: '#991b1b', bg: 'rgba(254, 226, 226, 0.62)', dot: '#dc2626' },
  high: { label: 'High', hi: 'उच्च', color: '#9a3412', bg: 'rgba(255, 237, 213, 0.62)', dot: '#ea580c' },
  medium: { label: 'Medium', hi: 'मध्यम', color: '#854d0e', bg: 'rgba(254, 249, 195, 0.58)', dot: '#ca8a04' },
  low: { label: 'Low', hi: 'कम', color: '#166534', bg: 'rgba(220, 252, 231, 0.58)', dot: '#16a34a' },
};

export function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
