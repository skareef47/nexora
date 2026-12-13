export type Urgency = 'critical' | 'high' | 'medium' | 'low';

export const URGENCIES: readonly Urgency[] = ['critical', 'high', 'medium', 'low'];

export type Category =
  | 'Flood & Water'
  | 'Fire & Safety'
  | 'Medical Emergency'
  | 'Missing Person'
  | 'Infrastructure Damage'
  | 'Food & Shelter'
  | 'Community Safety'
  | 'General Help';

export const CATEGORIES: readonly Category[] = [
  'Flood & Water',
  'Fire & Safety',
  'Medical Emergency',
  'Missing Person',
  'Infrastructure Damage',
  'Food & Shelter',
  'Community Safety',
  'General Help',
];

export interface ActionStep {
  title: string;
  detail: string;
  owner: string;
  eta: string;
}

export interface Resource {
  name: string;
  type: 'Emergency' | 'NGO' | 'Shelter' | 'Hospital' | 'Helpline';
  phone: string;
  area: string;
  distanceKm: number;
  services: string[];
  verified: boolean;
  why: string;
}

export interface Analysis {
  id: string;
  createdAt: string;
  source: 'gemini' | 'demo-engine';
  originalText: string;
  language: 'en' | 'hi' | 'mixed';
  headline: string;
  summary: string;
  category: Category;
  urgency: Urgency;
  confidence: number;
  risks: string[];
  needs: string[];
  actionPlan: ActionStep[];
  contactsToCall: string[];
  imageDescription?: string;
  locationHint?: string;
}

export interface ReportRecord extends Analysis {
  status: 'Open' | 'In progress' | 'Resolved';
  starred: boolean;
  reporter: string;
  /** Confirmed incident group (Feature: duplicate detection). Undefined = singleton. */
  incidentId?: string;
  /** GPS captured at report time (lat/lng). Used by heatmap + geo alerts. */
  geo?: { lat: number; lng: number; accuracy?: number };
}
