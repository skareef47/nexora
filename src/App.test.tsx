import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';

describe('Nexora app shell', () => {
  beforeEach(() => {
    // Each test starts from the same seeded state.
    localStorage.clear();
    sessionStorage.clear();
  });
  it('renders brand, compact title with the problem-statement scenario, and analyse CTA', () => {
    render(<App />);
    // Brand only in header now (footer tagline removed) — exactly one.
    expect(screen.getAllByText('Nexora')).toHaveLength(1);
    expect(screen.queryByText(/Hack2Skill/)).toBeNull();
    // Title is conditional (critical cases exist by default) — accept either variant.
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Report a problem|Something needs your attention/i);
    expect(screen.getByRole('button', { name: /Analyse & build action plan/i })).toBeTruthy();
    expect(screen.getByText(/Children are stuck near the school/i)).toBeTruthy();
    // SOS quick-call tiles + impact dashboard are present.
    expect(screen.getByRole('link', { name: /Call Ambulance on 108/i }).getAttribute('href')).toBe('tel:108');
    expect(screen.getByText(/Your impact dashboard/i)).toBeTruthy();
  });

  it('shows the honest demo-mode / emergency labelling', () => {
    render(<App />);
    expect(screen.getByText(/call 112 now/i)).toBeTruthy();
    // Header emergency button (aria-label) + footer tel:112 link both dial 112.
    const links = screen.getAllByRole('link', { name: /112/i });
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const l of links) expect(l.getAttribute('href')).toBe('tel:112');
  });

  it('exposes navigation for all five advanced intelligence features', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: /Incidents/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Damage AI/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Heatmap/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Public alerts/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Offline mode/ })).toBeTruthy();
  });
});
