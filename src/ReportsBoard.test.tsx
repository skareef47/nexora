import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ReportsBoard from './components/ReportsBoard';
import type { ReportRecord } from './types';

function makeReport(over: Partial<ReportRecord> = {}): ReportRecord {
  return {
    id: 'NXR-TEST1',
    createdAt: new Date().toISOString(),
    source: 'demo-engine',
    originalText: 'children stuck near school',
    language: 'en',
    headline: 'Flooding reported — rescue needed',
    summary: 'Water rising near the school.',
    category: 'Flood & Water',
    urgency: 'critical',
    confidence: 0.85,
    risks: ['drowning'],
    needs: ['rescue boat'],
    actionPlan: [{ title: 'Call 112', detail: 'Now', owner: 'Reporter', eta: 'now' }],
    contactsToCall: ['National Emergency Number — 112'],
    status: 'Open',
    starred: false,
    reporter: 'You (this device)',
    ...over,
  };
}

describe('ReportsBoard — filters, search, star, status, delete', () => {
  it('filters by Critical and searches by text', async () => {
    const reports = [
      makeReport({ id: 'NXR-A', urgency: 'critical', headline: 'Flood rescue needed' }),
      makeReport({ id: 'NXR-B', urgency: 'low', headline: 'Streetlight broken', category: 'Infrastructure Damage', originalText: 'streetlight out' }),
    ];
    render(<ReportsBoard reports={reports} onUpdate={vi.fn()} notify={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Critical' }));
    expect(screen.getByText('Flood rescue needed')).toBeTruthy();
    expect(screen.queryByText('Streetlight broken')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'All' }));
    await userEvent.type(screen.getByLabelText(/Search reports/i), 'streetlight');
    expect(screen.getByText('Streetlight broken')).toBeTruthy();
    expect(screen.queryByText('Flood rescue needed')).toBeNull();
  });

  it('star toggles aria-pressed and calls onUpdate', async () => {
    const onUpdate = vi.fn();
    render(<ReportsBoard reports={[makeReport()]} onUpdate={onUpdate} notify={vi.fn()} />);
    const star = screen.getByRole('button', { name: /Star NXR-TEST1/i });
    expect(star).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(star);
    expect(onUpdate).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ starred: true })]));
  });

  it('status select updates the report', async () => {
    const onUpdate = vi.fn();
    render(<ReportsBoard reports={[makeReport()]} onUpdate={onUpdate} notify={vi.fn()} />);
    await userEvent.selectOptions(screen.getByLabelText(/Status for NXR-TEST1/i), 'Resolved');
    expect(onUpdate).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ status: 'Resolved' })]));
  });

  it('delete removes the report and notifies', async () => {
    const onUpdate = vi.fn();
    const notify = vi.fn();
    render(<ReportsBoard reports={[makeReport()]} onUpdate={onUpdate} notify={notify} />);
    await userEvent.click(screen.getByRole('button', { name: /Delete NXR-TEST1/i }));
    expect(onUpdate).toHaveBeenCalledWith([]);
    expect(notify).toHaveBeenCalledWith(expect.stringContaining('deleted'));
  });
});

describe('ReportsBoard — modal accessibility', () => {
  it('opens a dialog, moves focus inside, traps Tab, closes on Escape and returns focus', async () => {
    render(<ReportsBoard reports={[makeReport()]} onUpdate={vi.fn()} notify={vi.fn()} />);
    const opener = screen.getByRole('button', { name: 'Open report' });
    opener.focus();
    await userEvent.click(opener);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeTruthy();
    const closeBtn = screen.getByRole('button', { name: 'Close report' });
    await waitFor(() => expect(document.activeElement).toBe(closeBtn));

    // Tab wraps from last focusable back to first.
    const panelButtons = dialog.querySelectorAll('button');
    const last = panelButtons[panelButtons.length - 1] as HTMLElement;
    last.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(panelButtons[0]);

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});
