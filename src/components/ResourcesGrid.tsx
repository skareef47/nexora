import { useMemo, useState } from 'react';
import { BadgeCheck, PhoneCall, Search } from 'lucide-react';
import { VERIFIED_RESOURCES } from '../resources';

export default function ResourcesGrid() {
  const [query, setQuery] = useState('');
  const [type, setType] = useState<'All' | 'Emergency' | 'Helpline' | 'NGO'>('All');

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return VERIFIED_RESOURCES.filter((r) => {
      if (type !== 'All' && r.type !== type) return false;
      if (q && !`${r.name} ${r.services.join(' ')} ${r.phone}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [query, type]);

  return (
    <section aria-labelledby="resources-title">
      <h2 id="resources-title" className="serif" style={{ fontSize: 30, margin: '38px 0 4px' }}>Verified help directory</h2>
      <p style={{ color: 'var(--muted)', margin: '0 0 6px', fontSize: 14.5, maxWidth: 720 }}>
        Real, well-known public service numbers only — nothing invented, nothing AI-guessed. Tap any number to call.
      </p>

      <div className="filters" role="group" aria-label="Filter resources">
        {(['All', 'Emergency', 'Helpline', 'NGO'] as const).map((t) => (
          <button key={t} type="button" className={`filter-btn ${type === t ? 'active' : ''}`} aria-pressed={type === t} onClick={() => setType(t)}>{t}</button>
        ))}
        <label className="sr-only" htmlFor="resource-search">Search services</label>
        <input id="resource-search" className="search-input" type="search" placeholder="Search: ambulance, women, child…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {list.length === 0 ? (
        <div className="card empty-state">
          <Search size={34} aria-hidden style={{ margin: '0 auto', color: 'var(--faint)' }} />
          <h3>No service matches that search</h3>
          <p>Try “112”, “ambulance” or “child” — or call 112 for any emergency.</p>
        </div>
      ) : (
        <div className="report-grid">
          {list.map((r) => (
            <article key={r.phone + r.name} className="card resource-card">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="type-tag">{r.type}</span>
                <span className="verified-tag"><BadgeCheck size={13} aria-hidden /> Verified</span>
              </div>
              <h3>{r.name}</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.55 }}>{r.why}</p>
              <div className="svc-tags">
                {r.services.map((s) => <span key={s} className="tag">{s}</span>)}
                <span className="tag">{r.area}</span>
              </div>
              <div style={{ marginTop: 'auto', paddingTop: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 19, fontWeight: 800, letterSpacing: '-0.01em' }}>{r.phone}</span>
                <a className="call-btn" style={{ marginLeft: 'auto' }} href={`tel:${r.phone.replace(/[^0-9+]/g, '')}`} aria-label={`Call ${r.name} on ${r.phone}`}>
                  <PhoneCall size={14} aria-hidden /> Call now
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
