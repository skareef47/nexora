import { useMemo } from 'react';
import { Ambulance, Baby, Flame, HeartHandshake, ShieldAlert, Siren, Waves } from 'lucide-react';
import type { ReportRecord } from '../types';
import { URGENCY_META } from '../utils';

const SOS_TILES = [
  { label: 'Emergency', sub: '112 • All services', phone: '112', icon: Siren, tint: 'rgba(220,38,38,0.16)', color: '#b91c1c' },
  { label: 'Ambulance', sub: '108 • Medical', phone: '108', icon: Ambulance, tint: 'rgba(22,163,74,0.15)', color: '#15803d' },
  { label: 'Fire', sub: '101 • Fire brigade', phone: '101', icon: Flame, tint: 'rgba(234,88,12,0.16)', color: '#c2410c' },
  { label: 'Flood / Disaster', sub: '1078 • NDMA', phone: '1078', icon: Waves, tint: 'rgba(37,99,235,0.14)', color: '#1d4ed8' },
  { label: 'Women safety', sub: '181 • 24×7 helpline', phone: '181', icon: ShieldAlert, tint: 'rgba(190,24,93,0.13)', color: '#be185d' },
  { label: 'Child in danger', sub: '1098 • Childline', phone: '1098', icon: Baby, tint: 'rgba(232,80,26,0.14)', color: '#c2410c' },
];

const URGENCY_ORDER = ['critical', 'high', 'medium', 'low'] as const;

interface Props {
  reports: ReportRecord[];
  onPickCategory: (sampleText: string) => void;
}

export default function SosBar({ reports, onPickCategory }: Props) {
  const stats = useMemo(() => {
    const byUrgency = Object.fromEntries(URGENCY_ORDER.map((u) => [u, 0])) as Record<string, number>;
    const byCategory = new Map<string, number>();
    for (const r of reports) {
      byUrgency[r.urgency] = (byUrgency[r.urgency] ?? 0) + 1;
      byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + 1);
    }
    const topCategory = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0];
    const resolved = reports.filter((r) => r.status === 'Resolved').length;
    const maxUrgency = Math.max(1, ...URGENCY_ORDER.map((u) => byUrgency[u]));
    return { byUrgency, topCategory, resolved, maxUrgency };
  }, [reports]);

  const total = reports.length;

  return (
    <div style={{ marginBottom: 22 }}>
      <h2 className="sr-only">Quick emergency calls</h2>
      <div className="sos-grid" role="group" aria-label="One-tap emergency numbers">
        {SOS_TILES.map((t) => {
          const Icon = t.icon;
          return (
            <a key={t.phone} href={`tel:${t.phone}`} className="sos-tile" aria-label={`Call ${t.label} on ${t.phone}`}>
              <span className="sos-icon" style={{ background: t.tint, color: t.color }} aria-hidden><Icon size={21} /></span>
              <span className="sos-label">{t.label}</span>
              <span className="sos-sub">{t.sub}</span>
            </a>
          );
        })}
      </div>

      <section className="card insights-card" aria-labelledby="insights-title">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 id="insights-title" className="section-title" style={{ margin: 0 }}>
            <HeartHandshake size={15} aria-hidden /> Your impact dashboard
          </h2>
          <span className="tag" style={{ marginLeft: 'auto' }}>
            {stats.resolved} of {total} cases resolved
          </span>
        </div>

        {total === 0 ? (
          <p style={{ margin: '14px 0 0', fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>
            No reports yet — analyse your first situation below and this dashboard will light up with live counts.
          </p>
        ) : (
          <>
            <div className="insight-bars" role="img" aria-label={`Reports by urgency: ${URGENCY_ORDER.map((u) => `${URGENCY_META[u].label} ${stats.byUrgency[u]}`).join(', ')}`}>
              {URGENCY_ORDER.map((u) => (
                <div key={u} className="insight-row">
                  <span className="insight-name" style={{ color: URGENCY_META[u].color }}>{URGENCY_META[u].label}</span>
                  <span className="insight-track" aria-hidden>
                    <span className="insight-fill" style={{ width: `${Math.round((stats.byUrgency[u] / stats.maxUrgency) * 100)}%`, background: URGENCY_META[u].dot }} />
                  </span>
                  <span className="insight-count">{stats.byUrgency[u]}</span>
                </div>
              ))}
            </div>
            {stats.topCategory && (
              <p style={{ margin: '12px 0 0', fontSize: 13.5, color: 'var(--muted)' }}>
                Most reported right now: <b style={{ color: 'var(--ink)' }}>{stats.topCategory[0]}</b> ({stats.topCategory[1]}×)
              </p>
            )}
            <div className="insight-chips">
              <button type="button" className="lang-chip" onClick={() => onPickCategory('Children are stuck near the school, roads are blocked and water levels are rising. We need a rescue boat urgently.')}>+ Flood rescue template</button>
              <button type="button" className="lang-chip" onClick={() => onPickCategory('हमारे क्षेत्र में बाढ़ का पानी घरों में घुस गया है, बुजुर्ग और बच्चे फंसे हैं। तुरंत मदद चाहिए।')}>+ बाढ़ template (हिंदी)</button>
              <button type="button" className="lang-chip" onClick={() => onPickCategory('Fire and thick smoke on the second floor of our apartment building. People are evacuating via stairs, one elderly woman is still inside.')}>+ Fire template</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
