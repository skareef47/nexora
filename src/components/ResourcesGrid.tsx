import { useMemo, useState } from 'react';
import { BadgeCheck, PhoneCall, Search } from 'lucide-react';
import { VERIFIED_RESOURCES } from '../resources';
import { telHref } from '../utils';
import { useLanguage } from '../LanguageContext';
import type { Resource } from '../types';
import type { UiStrings } from '../strings';

/** Filter ids compare against the canonical `r.type`; labels are translated. */
const TYPE_FILTERS: readonly { id: 'All' | ResourceType; label: keyof UiStrings }[] = [
  { id: 'All', label: 'rAll' },
  { id: 'Emergency', label: 'rEmergency' },
  { id: 'Helpline', label: 'rHelpline' },
  { id: 'NGO', label: 'rNgo' },
];
type ResourceType = 'Emergency' | 'Helpline' | 'NGO';
type TypeFilter = (typeof TYPE_FILTERS)[number]['id'];

const TYPE_LABEL_KEY: Record<Resource['type'], keyof UiStrings> = {
  Emergency: 'rEmergency',
  NGO: 'rNgo',
  Shelter: 'rShelter',
  Hospital: 'rHospital',
  Helpline: 'rHelpline',
};

export default function ResourcesGrid() {
  const { strings: s } = useLanguage();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<TypeFilter>('All');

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
      <h2 id="resources-title" className="serif section-gap-top no-margin">{s.resourcesTitle}</h2>
      <p className="lead-text-tight">{s.resourcesLead}</p>

      <div className="filters" role="group" aria-label={s.filterResources}>
        {TYPE_FILTERS.map((f) => (
          <button key={f.id} type="button" className={`filter-btn ${type === f.id ? 'active' : ''}`} aria-pressed={type === f.id} onClick={() => setType(f.id)}>{s[f.label]}</button>
        ))}
        <label className="sr-only" htmlFor="resource-search">{s.searchServicesLabel}</label>
        <input id="resource-search" className="search-input" type="search" placeholder={s.searchServicesPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {list.length === 0 ? (
        <div className="card empty-state">
          <Search size={34} aria-hidden className="center-icon" />
          <h3>{s.emptyResourcesTitle}</h3>
          <p>{s.emptyResourcesBody}</p>
        </div>
      ) : (
        <div className="report-grid">
          {list.map((r) => (
            <article key={r.phone + r.name} className="card resource-card">
              <div className="flex-row-gap8">
                <span className="type-tag">{s[TYPE_LABEL_KEY[r.type]]}</span>
                <span className="verified-tag"><BadgeCheck size={13} aria-hidden /> {s.verifiedBadge}</span>
              </div>
              <h3>{r.name}</h3>
              <p className="resource-why">{r.why}</p>
              <div className="svc-tags">
                {r.services.map((svc) => <span key={svc} className="tag">{svc}</span>)}
                <span className="tag">{r.area}</span>
              </div>
              <div className="card-footer-row">
                <span className="contact-phone">{r.phone}</span>
                <a className="call-btn contact-call" href={telHref(r.phone)} aria-label={`Call ${r.name} on ${r.phone}`}>
                  <PhoneCall size={14} aria-hidden /> {s.callNowBtn}
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
