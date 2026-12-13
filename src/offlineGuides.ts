import type { Category } from './types';

/**
 * Predefined offline safety guidance — static, locally bundled instructions
 * for common emergencies. Clearly NOT Gemini analysis and NOT live data;
 * every use is labelled as predefined offline guidance.
 */

export interface OfflineGuide {
  id: string;
  /** Maps to a report category when one exists (cyclone/earthquake/road have no direct category). */
  category?: Category;
  /** English label — shown with the UI language word where known. */
  title: string;
  steps: string[];
}

export const OFFLINE_GUIDES: readonly OfflineGuide[] = [
  {
    id: 'flood',
    category: 'Flood & Water',
    title: 'Flood',
    steps: [
      'Call 112 and give your exact location and landmark.',
      'Move to the highest safe point — terrace or first floor.',
      'Switch off electricity mains if water enters the home.',
      'Do not walk or drive through flowing flood water.',
      'Keep medicines, documents and phone in a waterproof bag.',
    ],
  },
  {
    id: 'fire',
    category: 'Fire & Safety',
    title: 'Fire',
    steps: [
      'Call 101 or 112 immediately; alert neighbours.',
      'Evacuate via stairs — never use a lift.',
      'Close doors behind you to slow the fire.',
      'Stay low under smoke; cover mouth and nose with cloth.',
      'Do not re-enter the building for belongings.',
    ],
  },
  {
    id: 'medical',
    category: 'Medical Emergency',
    title: 'Medical Emergency',
    steps: [
      'Call 108 (ambulance) or 112 and describe the patient and location.',
      'Keep the patient warm, still and breathing comfortably.',
      'For bleeding: apply firm pressure with clean cloth.',
      'For choking: back blows, then abdominal thrusts if trained.',
      'Do not give food or water to an unconscious person.',
    ],
  },
  {
    id: 'cyclone',
    category: 'Infrastructure Damage',
    title: 'Cyclone',
    steps: [
      'Stay indoors away from windows during the storm.',
      'Listen for official warnings via radio or SMS.',
      'Secure loose objects that could fly in wind.',
      'Move to the designated cyclone shelter if advised.',
      'Stay away from fallen power lines and damaged structures after.',
    ],
  },
  {
    id: 'earthquake',
    category: 'Infrastructure Damage',
    title: 'Earthquake',
    steps: [
      'Drop, cover and hold on under sturdy furniture.',
      'Stay away from glass, windows and exterior walls.',
      'If outdoors, move to open ground away from buildings.',
      'After shaking stops, exit carefully and avoid lifts.',
      'Expect aftershocks; check for injuries and call 112.',
    ],
  },
  {
    id: 'missing',
    category: 'Missing Person',
    title: 'Missing Person',
    steps: [
      'Call 112 / 100 immediately — do not wait 24 hours.',
      'Share the person’s description, photo and last known location.',
      'Alert nearby hospitals, stations and shelters.',
      'Preserve clothes or items that carry the person’s scent for dogs.',
      'Note every place searched and who you informed.',
    ],
  },
  {
    id: 'road',
    category: 'Infrastructure Damage',
    title: 'Road Accident',
    steps: [
      'Call 112 or highway helpline 1033; give the highway/km marker.',
      'Switch on hazard lights and place a warning triangle.',
      'Do not move seriously injured persons unless in danger.',
      'Control bleeding with pressure; keep the patient warm.',
      'Guide the ambulance in from the nearest landmark.',
    ],
  },
];

export function guideForCategory(category: Category): OfflineGuide | undefined {
  return OFFLINE_GUIDES.find((g) => g.category === category);
}
