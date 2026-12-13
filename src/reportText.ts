import type { Analysis } from './types';
import type { UiStrings } from './strings';
import { STRINGS } from './strings';

type DateFormatter = (iso: string) => string;

/** Builds the plain-text field report shared by copy, download and WhatsApp. */
export function buildShareText(r: Analysis, formatDate: DateFormatter, strings: UiStrings = STRINGS.en): string {
  const lines = [
    `${strings.fieldReport} ${r.id}`,
    r.headline,
    `${strings.shareCategory}: ${r.category} | ${strings.shareUrgency}: ${r.urgency.toUpperCase()} | ${formatDate(r.createdAt)}`,
    '',
    r.summary,
    '',
    strings.shareRisks,
    ...r.risks.map((x) => `- ${x}`),
    '',
    strings.shareNeeds,
    ...r.needs.map((x) => `- ${x}`),
    '',
    strings.shareActionPlan,
    ...r.actionPlan.map((s, i) => `${i + 1}. ${s.title} (${s.owner}, ${s.eta}) — ${s.detail}`),
    '',
    strings.shareCall,
    ...r.contactsToCall.map((c) => `- ${c}`),
    '',
    `${strings.shareOriginal}: "${r.originalText}"`,
    strings.shareFooter,
  ];
  return lines.join('\n');
}

export function downloadTextFile(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Builds the WhatsApp deep-link text for a report. */
export function buildWhatsAppText(r: Analysis, topContacts: string[], strings: UiStrings = STRINGS.en): string {
  return encodeURIComponent(
    `🆘 ${strings.waReport} ${r.id} — ${r.headline}\n${strings.waUrgency}: ${r.urgency.toUpperCase()} | ${r.category}\n${r.summary}\n\n${strings.waActionPlan}:\n${r.actionPlan.map((s, i) => `${i + 1}. ${s.title}`).join('\n')}\n\n${strings.waCall}: ${topContacts.join(' • ')}\n${strings.waOriginal}: "${r.originalText}"`,
  );
}
