import { describe, expect, it } from 'vitest';
import { estimateDamageLocally, normalizeDamageAssessment } from './damage';

describe('damage assessment', () => {
  it('local estimator classifies flood wording and never claims high confidence', () => {
    const est = estimateDamageLocally('Flood water submerged the road and damaged houses, water inside');
    expect(est.category).toBe('Flood Damage');
    expect(est.source).toBe('local-estimate');
    expect(est.confidence).toBeLessThanOrEqual(0.45);
    expect(est.verifiedByPersonnel).toBe(false);
  });

  it('local estimator detects critical structural wording', () => {
    const est = estimateDamageLocally('Building collapsed, completely destroyed, people trapped');
    expect(est.category).toBe('Structural Damage');
    expect(est.severity).toBe('Critical');
  });

  it('empty description yields Unable to Determine, not a fabricated severity', () => {
    const est = estimateDamageLocally('');
    expect(est.severity).toBe('Unable to Determine');
  });

  it('normalise falls back safely for unknown model output', () => {
    const result = normalizeDamageAssessment(
      { category: 'Nonsense', severity: 'Mega', confidence: 5 },
      'Road cracked and blocked',
      'photo.jpg',
      'data:image/jpeg;base64,x',
      'NXR-1',
    );
    expect(['Structural Damage', 'Flood Damage', 'Fire Damage', 'Road Damage', 'Infrastructure Damage', 'Agricultural Damage', 'Vehicle Damage', 'Other Visible Damage']).toContain(result.category);
    expect(result.confidence).toBeLessThanOrEqual(1);
    expect(result.verifiedByPersonnel).toBe(false);
    expect(result.reportId).toBe('NXR-1');
  });

  it('normalise keeps valid model assessment labelled gemini', () => {
    const result = normalizeDamageAssessment(
      {
        category: 'Fire Damage',
        severity: 'Severe',
        observations: ['Charred walls visible'],
        hazards: ['Unstable debris'],
        affectedInfrastructure: ['Homes'],
        recommendedNextSteps: ['Keep away'],
        confidence: 0.8,
        limitations: 'Photo only',
        severityRationale: 'Extensive charring',
      },
      'House burnt',
      'fire.jpg',
    );
    expect(result.source).toBe('gemini');
    expect(result.category).toBe('Fire Damage');
    expect(result.severity).toBe('Severe');
  });
});
