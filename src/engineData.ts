import type { ActionStep, Category, Urgency } from './types';

export interface SignalProfile {
  category: Category;
  words: string[];
  risks: string[];
  needs: string[];
  steps: ActionStep[];
}

export const URGENCY_BY_CATEGORY: Partial<Record<Category, 'critical' | 'high'>> = {
  'Flood & Water': 'critical',
  'Fire & Safety': 'critical',
  'Medical Emergency': 'critical',
};

/**
 * Keyword profiles per category (English + Hindi). `analyzeLocally` scores
 * every profile against the report text and picks the strongest match.
 */
export const SIGNALS: SignalProfile[] = [
  {
    category: 'Flood & Water',
    words: ['flood', 'water rising', 'roads are blocked', 'stuck', 'school', 'बाढ़', 'पानी', 'फंसे', 'बंद'],
    risks: ['Rising water can turn life-threatening within minutes — do not wait for it to recede on its own.', 'Floodwater may hide open drains, live wires and debris.', 'Children and elderly people tire quickly in moving water.'],
    needs: ['Rescue boat / evacuation team', 'Safe drinking water', 'Dry shelter for stranded families'],
    steps: [
      { title: 'Call 112 now and give your exact location', detail: 'Tell the operator: people trapped, water level, and a landmark. Ask for a rescue boat team.', owner: 'You / reporter', eta: '2 min' },
      { title: 'Move people to the highest safe point', detail: 'Terrace, first floor or raised platform. Take medicines, documents and phone chargers.', owner: 'Families on site', eta: '10 min' },
      { title: 'Do not wade through fast or deep water', detail: 'Even knee-deep moving water can knock an adult over. Keep children on shoulders only if no alternative.', owner: 'Everyone on site', eta: 'Now' },
      { title: 'Switch off mains electricity if water enters', detail: 'Only if you can do so without standing in water. Report fallen wires to 112.', owner: 'Adult on site', eta: '5 min' },
      { title: 'Share a live report with Nexora', detail: 'Save the structured report and send it to your local disaster cell / SDM office so relief is dispatched to the right spot.', owner: 'Reporter', eta: '5 min' },
    ],
  },
  {
    category: 'Fire & Safety',
    words: ['fire', 'smoke', 'burning', 'flames', 'आग', 'धुआँ', 'जल रहा'],
    risks: ['Smoke inhalation is more dangerous than flames — stay low and cover your nose/mouth with wet cloth.', 'Fire spreads fastest through doors and lift shafts — never use a lift.', 'Re-entry into a burning building is the leading cause of preventable deaths.'],
    needs: ['Fire brigade (101)', 'Ambulance for smoke/burn injuries', 'Evacuation support'],
    steps: [
      { title: 'Call 101 / 112 and raise the alarm', detail: 'Shout for help, pull the nearest fire alarm if present, and tell the operator the floor and what is burning.', owner: 'You / reporter', eta: '1 min' },
      { title: 'Evacuate via stairs, staying low', detail: 'Close doors behind you to slow the fire. Wet a cloth for your face. Never use lifts.', owner: 'Everyone in building', eta: '5 min' },
      { title: 'Do not re-enter for belongings', detail: 'Wait at the assembly point outside. Tell firefighters about anyone still inside.', owner: 'Evacuated people', eta: 'Now' },
      { title: 'Help anyone with burns', detail: 'Cool burns with clean running water for 10 minutes. Do not apply toothpaste, turmeric or cotton directly.', owner: 'First aider', eta: '10 min' },
    ],
  },
  {
    category: 'Medical Emergency',
    words: ['medical', 'injured', 'hospital', 'ambulance', 'unconscious', 'bleeding', 'accident', 'बीमार', 'घायल', 'अस्पताल'],
    risks: ['Delay in first aid sharply worsens outcomes for bleeding and unconscious patients.', 'Moving a suspected spinal injury can cause permanent harm.', 'Crowds around a patient block air and ambulance access.'],
    needs: ['Ambulance (108)', 'Nearest hospital with emergency ward', 'Blood donor communication'],
    steps: [
      { title: 'Call 108 / 112 immediately', detail: 'Give location, landmarks and the patient\'s condition. Keep the line open if advised.', owner: 'You / reporter', eta: '1 min' },
      { title: 'Start basic first aid', detail: 'Bleeding: press firmly with clean cloth. Unconscious but breathing: recovery position. Not breathing: start CPR if trained.', owner: 'Person on site', eta: 'Now' },
      { title: 'Clear space for the ambulance', detail: 'Send someone to the road/landmark to guide the crew in.', owner: 'Bystander', eta: '2 min' },
      { title: 'Carry documents & medical history', detail: 'Hand over medicines list / reports to the ambulance team.', owner: 'Family / reporter', eta: '3 min' },
    ],
  },
  {
    category: 'Missing Person',
    words: ['missing', 'lost', 'cannot find', 'disappeared', 'गुम', 'नहीं मिल रहा', 'खो गया'],
    risks: ['Early hours matter most in missing-child and vulnerable-person cases.', 'Unverified social-media posts can misdirect search efforts.', 'Phone battery and network outages complicate tracing.'],
    needs: ['Police report (100 / 112)', 'Childline 1098 if a child is missing', 'Community search volunteers'],
    steps: [
      { title: 'File a police report immediately — no waiting period', detail: 'Call 100/112 or go to the nearest station with a recent photo. Missing-child reports must be registered at once.', owner: 'Family / reporter', eta: '15 min' },
      { title: 'Call Childline 1098 if the person is a child', detail: 'Childline coordinates rescue and shelter linkage across India.', owner: 'Family', eta: '2 min' },
      { title: 'Secure last-known details', detail: 'Last location, clothing, phone number, medical conditions. Save call logs and CCTV leads.', owner: 'Family', eta: '10 min' },
      { title: 'Share a structured Nexora report', detail: 'Verified-format reports reach responders faster than forwarded rumours.', owner: 'Reporter', eta: '3 min' },
    ],
  },
  {
    category: 'Infrastructure Damage',
    words: ['collapsed', 'bridge', 'road damaged', 'building damaged', 'power cut', 'wire down', 'गिर गया', 'टूटा', 'बिजली'],
    risks: ['Damaged structures can collapse again without warning.', 'Downed live wires can electrocute through wet ground.', 'Blocked roads delay emergency vehicles.'],
    needs: ['112 for cordon & rescue', '1033 if on a national highway', 'Municipal / PWD repair cell'],
    steps: [
      { title: 'Call 112 and cordon the area', detail: 'Keep people at a safe distance. Do not cross bridges/structures that are visibly cracked or sagging.', owner: 'You / reporter', eta: '2 min' },
      { title: 'Report hazards precisely', detail: 'Note what collapsed, whether people are trapped, and any live wires or gas smell.', owner: 'Reporter', eta: '5 min' },
      { title: 'Reroute traffic', detail: 'Ask helpers to divert vehicles before they reach the damage point.', owner: 'Volunteers', eta: '10 min' },
      { title: 'Document with photos from a safe distance', detail: 'Photos help engineers prioritise repairs. Never enter damaged structures for a photo.', owner: 'Reporter', eta: '5 min' },
    ],
  },
  {
    category: 'Food & Shelter',
    words: ['food', 'hungry', 'shelter', 'no home', 'relief', 'खाना', 'भूख', 'आश्रय', 'राहत'],
    risks: ['Children, pregnant women and elderly people deteriorate fastest without food and dry shelter.', 'Unclean water after disasters causes outbreaks within days.', 'Relief must reach the actual affected spot, not just nearby depots.'],
    needs: ['Relief camp / shelter space', 'Cooked food packets', 'Clean drinking water'],
    steps: [
      { title: 'Contact 112 / district disaster cell', detail: 'Give headcount (adults/children/elderly) and exact location so relief is scaled correctly.', owner: 'Reporter', eta: '5 min' },
      { title: 'Register people needing shelter first', detail: 'Prioritise children, elderly, pregnant women and people with disabilities.', owner: 'Volunteers', eta: '15 min' },
      { title: 'Distribute safe water before food', detail: 'Sealed/bottled or properly chlorinated water prevents disease outbreaks.', owner: 'Relief team', eta: '20 min' },
      { title: 'Keep a simple distribution list', detail: 'Names/counts help authorities replenish stock and prevent duplication.', owner: 'Volunteer lead', eta: 'Ongoing' },
    ],
  },
  {
    category: 'Community Safety',
    words: ['unsafe', 'danger', 'threat', 'violence', 'harassment', 'women', 'खतरा', 'असुरक्षित', 'महिला'],
    risks: ['Do not confront a threatening person alone — safety of the reporter comes first.', 'Preserve evidence (messages, photos) with timestamps.', 'Night-time incidents need a companion and well-lit public routes to help.'],
    needs: ['Police (100 / 112)', 'Women Helpline 181', 'Safe escort / shelter referral'],
    steps: [
      { title: 'Move to a safe, public place', detail: 'Go toward people, shops or a police post. Call while moving if safe to do so.', owner: 'Person at risk', eta: 'Now' },
      { title: 'Call 112 or Women Helpline 181', detail: '181 provides support and rescue referral 24x7 in addition to police response.', owner: 'You / reporter', eta: '2 min' },
      { title: 'Preserve evidence', detail: 'Save screenshots/messages with dates. Note vehicle numbers and descriptions safely from a distance.', owner: 'Reporter', eta: '10 min' },
      { title: 'Ask a trusted person to stay on call', detail: 'Keep someone informed of your live location until help arrives.', owner: 'Person at risk', eta: 'Now' },
    ],
  },
];

export const GENERIC_PROFILE: SignalProfile = {
  category: 'General Help',
  words: [],
  risks: ['Unverified details can misdirect help — confirm location and people affected.', 'Act on the most time-sensitive need first (rescue > medical > shelter > supplies).'],
  needs: ['112 for local dispatch', 'A clear, structured report for responders'],
  steps: [
    { title: 'Call 112 and describe the situation', detail: 'State where you are, what happened, and who is affected. Ask for the right service.', owner: 'You / reporter', eta: '2 min' },
    { title: 'Make the spot safe', detail: 'Move people away from immediate danger. Do not put yourself at risk.', owner: 'People on site', eta: '5 min' },
    { title: 'Save a Nexora report', detail: 'A structured report helps responders, NGOs and officials act without back-and-forth questions.', owner: 'Reporter', eta: '3 min' },
  ],
};

export const HEADLINES: Record<Category, string> = {
  'Flood & Water': 'Flooding reported — people may be trapped, rescue needed',
  'Fire & Safety': 'Fire reported — evacuation and fire brigade needed',
  'Medical Emergency': 'Medical emergency — ambulance and first aid needed',
  'Missing Person': 'Missing person reported — immediate police action needed',
  'Infrastructure Damage': 'Infrastructure damage reported — area must be cordoned',
  'Food & Shelter': 'Relief needed — food, water and shelter required',
  'Community Safety': 'Safety risk reported — police / helpline response needed',
  'General Help': 'Help requested — needs triage and local dispatch',
};

export function urgencyFor(category: Category, score: number): Urgency {
  const floor = URGENCY_BY_CATEGORY[category];
  if (floor) return score >= 2 ? floor : 'high';
  if (score >= 2) return 'high';
  return score === 1 ? 'medium' : 'low';
}
