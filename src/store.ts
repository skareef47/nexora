import type { ReportRecord } from './types';

const KEY = 'nexora-reports-v1';
const KEY_SEEDED = 'nexora-seeded-v1';

const SEED: ReportRecord[] = [
  {
    id: 'NXR-DEMO1',
    createdAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
    source: 'demo-engine',
    originalText: 'Children are stuck near the school, roads are blocked and water levels are rising.',
    language: 'en',
    headline: 'Flooding reported — people may be trapped, rescue needed',
    summary: 'Demo report: flood water rising near a school, roads blocked, children stranded. Rescue boat and evacuation needed immediately.',
    category: 'Flood & Water',
    urgency: 'critical',
    confidence: 0.88,
    risks: ['Rising water can turn life-threatening within minutes.'],
    needs: ['Rescue boat / evacuation team', 'Dry shelter for stranded families'],
    actionPlan: [
      { title: 'Call 112 now and give your exact location', detail: 'Tell the operator: people trapped, water level, and a landmark.', owner: 'You / reporter', eta: '2 min' },
      { title: 'Move people to the highest safe point', detail: 'Terrace or first floor. Take medicines and documents.', owner: 'Families on site', eta: '10 min' },
    ],
    contactsToCall: ['National Emergency Number — 112', 'National Disaster Helpline (NDMA) — 1078'],
    status: 'In progress',
    starred: true,
    reporter: 'Demo Volunteer',
  },
  {
    id: 'NXR-DEMO2',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    source: 'demo-engine',
    originalText: 'हमारे गाँव में बिजली नहीं है और पानी खत्म हो गया है, बुजुर्ग परेशान हैं।',
    language: 'hi',
    headline: 'Relief needed — food, water and shelter required',
    summary: 'Demo report (Hindi input): village without electricity and drinking water; elderly residents distressed.',
    category: 'Food & Shelter',
    urgency: 'high',
    confidence: 0.81,
    risks: ['Elderly people deteriorate fastest without water and power.'],
    needs: ['Clean drinking water', 'Relief camp support'],
    actionPlan: [{ title: 'Contact 112 / district disaster cell', detail: 'Give headcount and exact location.', owner: 'Reporter', eta: '5 min' }],
    contactsToCall: ['National Emergency Number — 112'],
    status: 'Open',
    starred: false,
    reporter: 'Demo Volunteer',
  },
];

export function loadReports(): ReportRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as ReportRecord[];
    if (!localStorage.getItem(KEY_SEEDED)) {
      localStorage.setItem(KEY, JSON.stringify(SEED));
      localStorage.setItem(KEY_SEEDED, '1');
      return SEED;
    }
    return [];
  } catch {
    return SEED;
  }
}

export function saveReports(reports: ReportRecord[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(reports));
  } catch {
    /* storage full/blocked — app still works in-memory */
  }
}
