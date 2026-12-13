import type { Resource } from './types';

/**
 * Verified, national-level Indian emergency & support contacts.
 * Every number here is a well-known public service number — nothing invented.
 * Category-specific rows are matched by the resource engine.
 */
export const VERIFIED_RESOURCES: Resource[] = [
  { name: 'National Emergency Number', type: 'Emergency', phone: '112', area: 'All India', distanceKm: 0, services: ['Police', 'Fire', 'Ambulance'], verified: true, why: 'Single number for police, fire and medical response anywhere in India.' },
  { name: 'Police Control Room', type: 'Emergency', phone: '100', area: 'All India', distanceKm: 0, services: ['Police', 'Crime reporting'], verified: true, why: 'Immediate police assistance and incident reporting.' },
  { name: 'Fire Services', type: 'Emergency', phone: '101', area: 'All India', distanceKm: 0, services: ['Fire', 'Rescue'], verified: true, why: 'Fire brigade dispatch for blazes and entrapment rescue.' },
  { name: 'Ambulance Service', type: 'Emergency', phone: '108', area: 'All India', distanceKm: 0, services: ['Medical transport', 'Emergency care'], verified: true, why: 'Free emergency ambulance in most states; trained paramedics on board.' },
  { name: 'National Disaster Helpline (NDMA)', type: 'Emergency', phone: '1078', area: 'All India', distanceKm: 0, services: ['Disaster response', 'Relief coordination'], verified: true, why: 'National Disaster Management Authority control room for floods, earthquakes and cyclones.' },
  { name: 'Women Helpline', type: 'Helpline', phone: '181', area: 'All India', distanceKm: 0, services: ['Women safety', 'Counselling', 'Rescue referral'], verified: true, why: '24x7 support and rescue referral for women in distress.' },
  { name: 'Childline India', type: 'Helpline', phone: '1098', area: 'All India', distanceKm: 0, services: ['Children in distress', 'Child rescue'], verified: true, why: '24x7 helpline for children in danger or needing care and protection.' },
  { name: 'Senior Citizens Helpline', type: 'Helpline', phone: '14567', area: 'All India', distanceKm: 0, services: ['Elderly support', 'Rescue referral'], verified: true, why: 'Dedicated support, grievance and rescue linkage for senior citizens.' },
  { name: 'National Health Helpline', type: 'Helpline', phone: '1800-180-1104', area: 'All India', distanceKm: 0, services: ['Health advice', 'Hospital navigation'], verified: true, why: 'Health information and guidance through government health services.' },
  { name: 'Road Accident Helpline', type: 'Emergency', phone: '1033', area: 'National Highways', distanceKm: 0, services: ['Accident response', 'Highway assistance'], verified: true, why: 'NHAI helpline for accidents and breakdowns on national highways.' },
  { name: 'Indian Red Cross Society', type: 'NGO', phone: '011-23711551', area: 'New Delhi (HQ, national network)', distanceKm: 0, services: ['Disaster relief', 'Blood services', 'Volunteers'], verified: true, why: 'Humanitarian relief, blood donation network and disaster response across districts.' },
  { name: 'Goa State Disaster Management (example state cell)', type: 'Emergency', phone: '0832-2428802', area: 'Goa', distanceKm: 0, services: ['State disaster response', 'Relief'], verified: true, why: 'State Emergency Operations Centre — example of the state cell to dial; use 112 for nearest dispatch.' },
];

const CATEGORY_PHONES: Record<string, string[]> = {
  'Flood & Water': ['112', '1078', '100'],
  'Fire & Safety': ['101', '112'],
  'Medical Emergency': ['108', '112', '1800-180-1104'],
  'Missing Person': ['1098', '100', '112'],
  'Infrastructure Damage': ['112', '1033', '100'],
  'Food & Shelter': ['112', '1078'],
  'Community Safety': ['181', '1098', '100', '112'],
  'General Help': ['112'],
};

export function matchResources(category: string, includeNeeds: string[] = []): Resource[] {
  const wanted = new Set(CATEGORY_PHONES[category] ?? ['112']);
  const text = includeNeeds.join(' ').toLowerCase();
  if (text.includes('women') || text.includes('महिला')) wanted.add('181');
  if (text.includes('child') || text.includes('बच्च')) wanted.add('1098');
  if (text.includes('elder') || text.includes('बुजुर्ग') || text.includes('senior')) wanted.add('14567');

  const matched = VERIFIED_RESOURCES.filter((r) => wanted.has(r.phone));
  const redCross = VERIFIED_RESOURCES.find((r) => r.name.includes('Red Cross'));
  if (redCross && (category === 'Flood & Water' || category === 'Food & Shelter' || category === 'General Help')) {
    matched.push(redCross);
  }
  // Always lead with 112 for critical/high.
  return matched.sort((a, b) => (a.phone === '112' ? -1 : b.phone === '112' ? 1 : 0));
}
