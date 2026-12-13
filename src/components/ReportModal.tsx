import { useEffect, useRef } from 'react';
import { FileDown, Printer, Share2, X } from 'lucide-react';
import type { ReportRecord } from '../types';
import { URGENCY_META, formatDateTime } from '../utils';
import { useLanguage } from '../LanguageContext';
import type { UiStrings } from '../strings';

interface Props {
  report: ReportRecord;
  onClose: () => void;
  onDownload: (r: ReportRecord) => void;
  onShare: (r: ReportRecord) => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], select, input, [tabindex]:not([tabindex="-1"])';

const STATUS_LABEL_KEY: Record<ReportRecord['status'], keyof UiStrings> = {
  Open: 'fOpen',
  'In progress': 'fInProgress',
  Resolved: 'fResolved',
};

/**
 * Print-ready field report dialog. Owns the focus trap: focus moves to the
 * close button on open, Tab wraps inside, Escape closes, and focus returns
 * to the element that opened it (handled by the unmount cleanup).
 */
export default function ReportModal({ report: r, onClose, onDownload, onShare }: Props) {
  const { lang, strings: s, t } = useLanguage();
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusables = () =>
      Array.from(modalRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [])
        .filter((el) => !el.hasAttribute('disabled'));

    const autofocusTarget =
      (modalRef.current?.querySelector('[data-autofocus]') as HTMLElement | null) ?? focusables()[0];
    autofocusTarget?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus();
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={onClose}>
      <div ref={modalRef} className="modal-panel print-area" onClick={(e) => e.stopPropagation()}>
        <div className="flex-row-start">
          <div>
            <div className="modal-kicker">{s.fieldReport} • {r.id}</div>
            <h3 id="modal-title" className="serif modal-headline">{r.headline}</h3>
            <div className="muted-line">
              {formatDateTime(r.createdAt, lang.locale)} • {r.category} • {URGENCY_META[r.urgency].label} {s.urgencyWord} • {t(s.confidencePct, { n: Math.round(r.confidence * 100) })} • {s.statusWord}: {s[STATUS_LABEL_KEY[r.status]]}
            </div>
          </div>
          <button type="button" data-autofocus className="icon-btn no-print modal-close" aria-label={s.closeReport} onClick={onClose}>
            <X size={18} aria-hidden />
          </button>
        </div>

        <p className="modal-summary">{r.summary}</p>

        <div className="two-col">
          <div className="mini-box risk">
            <h4>{s.risks}</h4>
            <ul>{r.risks.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </div>
          <div className="mini-box need">
            <h4>{s.needs}</h4>
            <ul>{r.needs.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </div>
        </div>

        <h4 className="section-title section-title-spaced">{s.actionPlan}</h4>
        <ol className="step-list">
          {r.actionPlan.map((step, i) => (
            <li key={i}>
              <span className="step-num" aria-hidden />
              <div className="step-body">
                <h5>{step.title}</h5>
                <p>{step.detail}</p>
                <div className="step-tags">
                  <span className="tag">{step.owner}</span>
                  <span className="tag time">{step.eta}</span>
                </div>
              </div>
            </li>
          ))}
        </ol>

        <h4 className="section-title section-title-spaced">{s.verifiedContacts}</h4>
        <ul className="modal-contacts">
          {r.contactsToCall.map((c, i) => <li key={i}>{c}</li>)}
        </ul>

        <div className="mini-box modal-original-box">
          <h4>{s.originalReport}</h4>
          <p className="modal-original">"{r.originalText}"</p>
          {r.imageDescription && (
            <p className="modal-image-note"><b>{s.metaImage}:</b> {r.imageDescription}</p>
          )}
        </div>

        <p className="modal-disclaimer">{s.modalDisclaimer}</p>

        <div className="no-print flex-row-10">
          <button type="button" className="btn btn-dark btn-sm" onClick={() => window.print()}><Printer size={15} aria-hidden /> {s.printPdf}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDownload(r)}><FileDown size={15} aria-hidden /> {s.downloadTxt}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void onShare(r)}><Share2 size={15} aria-hidden /> {s.share}</button>
        </div>
      </div>
    </div>
  );
}
