import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { SUPPORTED_LANGUAGES } from './languages';

const LANG_KEY = 'nexora-lang-v1';

describe('language selector (left rail)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    document.documentElement.lang = '';
  });

  it('lists English + the 10 most-spoken Indian languages with endonyms', () => {
    render(<App />);
    const select = screen.getByLabelText(/Language/i) as HTMLSelectElement;
    expect(select).toBeTruthy();
    expect(select.options).toHaveLength(11);
    const labels = [...select.options].map((o) => o.textContent ?? '');
    expect(labels).toContain('English');
    expect(labels).toContain('हिंदी (Hindi)');
    expect(labels).toContain('বাংলা (Bengali)');
    expect(labels).toContain('తెలుగు (Telugu)');
    expect(labels).toContain('मराठी (Marathi)');
    expect(labels).toContain('தமிழ் (Tamil)');
    expect(labels).toContain('اردو (Urdu)');
    expect(labels).toContain('ગુજરાતી (Gujarati)');
    expect(labels).toContain('ಕನ್ನಡ (Kannada)');
    expect(labels).toContain('മലയാളം (Malayalam)');
    expect(labels).toContain('ଓଡ଼ିଆ (Odia)');
    // Default stays English so existing accessible names keep working.
    expect(select.value).toBe('en');
  });

  it('switching to Hindi localises tiles + dashboard, keeps numbers, and persists', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText(/Language/i), 'hi');

    // Hindi tile label renders; the verified number is untouched.
    expect(screen.getByText('एम्बुलेंस')).toBeTruthy();
    expect(screen.getByRole('link', { name: /एम्बुलेंस • 108/ }).getAttribute('href')).toBe('tel:108');
    expect(screen.getByText('आपका प्रभाव डैशबोर्ड')).toBeTruthy();
    // Native-language template chip appears; clicking it prefills the panel.
    const chip = screen.getByRole('button', { name: /बाढ़ बचाव टेम्पलेट/ });
    expect(chip).toBeTruthy();
    // Choice persists to localStorage and sets the document lang for screen readers.
    expect(localStorage.getItem(LANG_KEY)).toBe('hi');
    expect(document.documentElement.lang).toBe('hi-IN');
  });

  it('switching to Tamil localises the quick-calls heading', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText(/Language/i), 'ta');
    expect(screen.getByRole('heading', { name: 'விரைவு அவசர அழைப்புகள்' })).toBeTruthy();
    expect(screen.getByText('ஆம்புலன்ஸ்')).toBeTruthy();
    expect(localStorage.getItem(LANG_KEY)).toBe('ta');
  });

  it('restores the saved language on reload', async () => {
    localStorage.setItem(LANG_KEY, 'bn');
    render(<App />);
    const select = screen.getByLabelText(/ভাষা/i) as HTMLSelectElement;
    expect(select.value).toBe('bn');
    expect(screen.getByText('অ্যাম্বুলেন্স')).toBeTruthy();
    expect(document.documentElement.lang).toBe('bn-IN');
    // All 11 languages are valid options in the data module.
    expect(SUPPORTED_LANGUAGES).toHaveLength(11);
  });

  it('Hindi switches the WHOLE app (nav, title, CTA, disclaimer, footer) — but never the Nexora name', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText(/Language/i), 'hi');

    // Brand name is the one thing that never translates.
    expect(screen.getAllByText('Nexora')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Nexora/ })).toBeTruthy();

    // Header nav + live mode pill + emergency call.
    expect(screen.getByRole('button', { name: /विश्लेषण करें/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /रिपोर्ट/ })).toBeTruthy();
    expect(screen.getByText(/112 पर कॉल करें/)).toBeTruthy();

    // Page title + analyse CTA.
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('समस्या बताएं। योजना पाएं।');
    expect(screen.getByRole('button', { name: /विश्लेषण करें और योजना बनाएं/ })).toBeTruthy();

    // Emergency disclaimer + footer labels.
    expect(screen.getByText(/यदि कोई तत्काल खतरे में है/)).toBeTruthy();
    expect(screen.getByText(/पुलिस/)).toBeTruthy();

    // Numbers stay untouched in every language.
    expect(screen.getAllByRole('link', { name: /112/ }).length).toBeGreaterThanOrEqual(2);
  });

  it('keeps selector, calls, dashboard, examples and how-it-works inside ONE side panel', async () => {
    render(<App />);
    const panel = screen.getByRole('complementary');
    expect(panel).toBeTruthy();

    // Language selector lives in the panel.
    expect(within(panel).getByLabelText(/Language/i)).toBeTruthy();

    // Quick-call tiles live in the panel.
    expect(within(panel).getByRole('link', { name: /Call Ambulance on 108/i })).toBeTruthy();

    // Impact dashboard + templates live in the panel.
    expect(within(panel).getByText(/Your impact dashboard/i)).toBeTruthy();
    expect(within(panel).getByRole('button', { name: /Flood rescue template/i })).toBeTruthy();

    // One-tap examples + how-it-works moved into the panel too.
    expect(within(panel).getByText(/Try a one-tap example/i)).toBeTruthy();
    expect(within(panel).getByRole('button', { name: /Children are stuck near the school/i })).toBeTruthy();
    expect(within(panel).getByRole('heading', { name: /How Nexora works/i })).toBeTruthy();

    // The form itself stays in the main column, outside the panel.
    expect(within(panel).queryByLabelText(/Describe the problem in Hindi or English/i)).toBeNull();
    expect(screen.getByLabelText(/Describe the problem in Hindi or English/i)).toBeTruthy();
  });
});
