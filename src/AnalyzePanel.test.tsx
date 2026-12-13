import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import AnalyzePanel from './components/AnalyzePanel';
import SosBar from './components/SosBar';
import { LanguageProvider } from './LanguageContext';
import type { Analysis } from './types';

const flush = () => new Promise((r) => setTimeout(r, 0));

function renderPanel() {
  const onAnalyzed = vi.fn();
  const utils = render(<AnalyzePanel onAnalyzed={onAnalyzed} latest={null} />);
  return { ...utils, onAnalyzed };
}

describe('AnalyzePanel — empty submit guard', () => {
  it('shows an alert and does not analyse when there is no text and no image', async () => {
    const { onAnalyzed } = renderPanel();
    const textarea = screen.getByLabelText(/Describe the problem in Hindi or English/i);
    fireEvent.change(textarea, { target: { value: '   ' } });
    await userEvent.click(screen.getByRole('button', { name: /Analyse & build action plan/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Describe the problem first/i);
    expect(onAnalyzed).not.toHaveBeenCalled();
  });
});

describe('AnalyzePanel — examples + analyse flow (demo engine)', () => {
  it('one-tap flood example fills the textarea, then Analyse produces a critical result', async () => {
    // Examples now live in the single side panel; drive them through SosBar
    // wrapping the panel exactly as App does, then assert the full flow.
    const onAnalyzed = vi.fn();
    function Harness() {
      const [panelPrefill, setPanelPrefill] = useState<{ text: string; nonce: number } | null>(null);
      return (
        <LanguageProvider>
          <SosBar
            reports={[]}
            onPickExample={(text) => setPanelPrefill({ text, nonce: Date.now() })}
          >
            <AnalyzePanel onAnalyzed={onAnalyzed} latest={null} prefill={panelPrefill} />
          </SosBar>
        </LanguageProvider>
      );
    }
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: /Children are stuck near the school/i }));
    const textarea = screen.getByLabelText(/Describe the problem in Hindi or English/i) as HTMLTextAreaElement;
    expect(textarea.value).toContain('Children are stuck near the school');

    await userEvent.click(screen.getByRole('button', { name: /Analyse & build action plan/i }));
    await waitFor(() => expect(onAnalyzed).toHaveBeenCalledTimes(1), { timeout: 8000 });
    const result = onAnalyzed.mock.calls[0][0] as Analysis;
    expect(result.category).toBe('Flood & Water');
    expect(result.urgency).toBe('critical');
    expect(result.source).toBe('demo-engine');
  }, 15000);
});

describe('AnalyzePanel — result checklist', () => {
  const latest: Analysis = {
    id: 'NXR-TEST1',
    createdAt: new Date().toISOString(),
    source: 'demo-engine',
    originalText: 'test report',
    language: 'en',
    headline: 'Test headline',
    summary: 'Test summary.',
    category: 'Flood & Water',
    urgency: 'critical',
    confidence: 0.8,
    risks: ['risk one'],
    needs: ['boat'],
    actionPlan: [
      { title: 'Call emergency services', detail: 'Dial 112 now', owner: 'Reporter', eta: 'now' },
      { title: 'Move to high ground', detail: 'With children', owner: 'Reporter', eta: '10 min' },
    ],
    contactsToCall: ['National Emergency Number — 112'],
  };

  it('ticking a step updates pressed state and progress', async () => {
    render(<AnalyzePanel onAnalyzed={vi.fn()} latest={latest} />);
    const step = screen.getByRole('button', { name: /Mark step done: Call emergency services/i });
    expect(step).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(step);
    expect(step).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/1\/2 done \(50%\)/)).toBeTruthy();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
  });
});

describe('AnalyzePanel — draft + GPS', () => {
  it('autosaves the draft to localStorage and clears it', async () => {
    localStorage.removeItem('nexora-draft-v1');
    renderPanel();
    const textarea = screen.getByLabelText(/Describe the problem in Hindi or English/i);
    fireEvent.change(textarea, { target: { value: 'Road collapsed near market' } });
    await waitFor(() => expect(localStorage.getItem('nexora-draft-v1')).toContain('Road collapsed'));
    await userEvent.click(screen.getByRole('button', { name: /^Clear$/i }));
    await waitFor(() => expect(localStorage.getItem('nexora-draft-v1')).toBeNull());
  });

  it('attaches GPS coordinates to the report text', async () => {
    const getCurrentPosition = vi.fn((ok: (p: unknown) => void) => {
      ok({ coords: { latitude: 15.4909, longitude: 73.8278, accuracy: 12 } });
    });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });
    renderPanel();
    await userEvent.click(screen.getByRole('button', { name: /Attach GPS location/i }));
    await waitFor(() => expect(getCurrentPosition).toHaveBeenCalled());
    expect((await screen.findAllByText(/My location: https:\/\/maps\.google\.com/)).length).toBeGreaterThan(0);
    const textarea = screen.getByLabelText(/Describe the problem in Hindi or English/i) as HTMLTextAreaElement;
    expect(textarea.value).toContain('15.490900');
  });
});

describe('AnalyzePanel — image validation', () => {
  it('rejects non-image files and files over 8 MB', async () => {
    const { container } = renderPanel();
    await userEvent.click(screen.getByRole('tab', { name: /Image \/ Screenshot/i }));
    const input = container.querySelector('#image-upload') as HTMLInputElement;
    expect(input).toBeTruthy();

    const notImage = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [notImage] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/choose an image file/i);

    const huge = new File([new Uint8Array(9 * 1024 * 1024)], 'huge.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [huge] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/larger than 8 MB/i);
    await flush();
  });
});

describe('AnalyzePanel — APG tabs pattern', () => {
  it('wires tabs to tabpanels with roving tabindex; only the active panel is visible', async () => {
    const { container } = renderPanel();
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(3);

    const textTab = screen.getByRole('tab', { name: /^Text$/ });
    const imageTab = screen.getByRole('tab', { name: /Image \/ Screenshot/i });
    const voiceTab = screen.getByRole('tab', { name: /^Voice$/ });

    expect(textTab).toHaveAttribute('aria-selected', 'true');
    expect(textTab).toHaveAttribute('tabindex', '0');
    expect(imageTab).toHaveAttribute('tabindex', '-1');
    expect(voiceTab).toHaveAttribute('tabindex', '-1');
    expect(textTab).toHaveAttribute('aria-controls', 'panel-text');
    expect((container.querySelector('#panel-text') as HTMLElement).hidden).toBe(false);
    expect((container.querySelector('#panel-image') as HTMLElement).hidden).toBe(true);
    expect((container.querySelector('#panel-voice') as HTMLElement).hidden).toBe(true);

    await userEvent.click(imageTab);
    expect(imageTab).toHaveAttribute('aria-selected', 'true');
    expect(imageTab).toHaveAttribute('tabindex', '0');
    expect((container.querySelector('#panel-image') as HTMLElement).hidden).toBe(false);
    expect((container.querySelector('#panel-text') as HTMLElement).hidden).toBe(true);
  });

  it('Arrow keys move selection + focus with wrap-around; Home/End jump', async () => {
    const user = userEvent.setup();
    renderPanel();
    const textTab = screen.getByRole('tab', { name: /^Text$/ });
    const imageTab = screen.getByRole('tab', { name: /Image \/ Screenshot/i });
    const voiceTab = screen.getByRole('tab', { name: /^Voice$/ });

    textTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(imageTab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(imageTab);

    await user.keyboard('{ArrowRight}');
    expect(voiceTab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(voiceTab);

    // wraps past the end back to Text
    await user.keyboard('{ArrowRight}');
    expect(textTab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(textTab);

    // ArrowLeft wraps backwards to Voice
    await user.keyboard('{ArrowLeft}');
    expect(voiceTab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(voiceTab);

    await user.keyboard('{Home}');
    expect(textTab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(textTab);

    await user.keyboard('{End}');
    expect(voiceTab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(voiceTab);
  });
});
