import { describe, expect, it } from 'vitest';
import { computeDemand, recognition, scoreQualite } from './quality';
import type { Commune, Offer, OfferType } from './types';

const commune: Commune = {
  code: '69123', nom: 'Lyon', lat: 45.76, lon: 4.84, loyerM2: 15, loyerCommunal: true, zone: 'A', crous10: 5, crousNearestKm: 1, dep: '69', pop: 500000
};
const offer = (ty: OfferType, extra: Partial<Offer> = {}): Offer => ({
  id: `x-${Math.random()}`, ty, nm: 'Formation', et: 0, cm: 0, dm: ['info'], en: [3], etab: 'Établissement', uai: '0690000A',
  commune, lat: 45.76, lon: 4.84, url: '', urlLabel: '', ...extra
});

describe('reconnaissance par l’État', () => {
  it('distingue un diplôme national ou un titre CTI d’un MSc ou d’un titre d’école', () => {
    expect(recognition(offer('master')).score).toBe(100);
    expect(recognition(offer('inge')).score).toBe(100);
    expect(recognition(offer('msc')).score).toBeLessThan(60);
    expect(recognition(offer('ecole5', { nm: 'Diplôme d’État d’architecte' })).score).toBe(100);
    expect(recognition(offer('ecole5', { nm: 'Manager du marketing digital' })).score).toBeLessThan(100);
  });
});

describe('critère qualité', () => {
  const masters = [3, 6, 10, 20, 40].map((r) => offer('master', { nc: r * 10, ca: 10 }));
  const ctx = { demand: computeDemand(masters) };

  it('classe l’attractivité parmi les formations du même type', () => {
    const top = scoreQualite(masters[4], ctx, true);
    const low = scoreQualite(masters[0], ctx, true);
    expect(top.score!).toBeGreaterThan(low.score!);
    expect(top.summary).toContain('40 candidats par place');
    expect(top.confidence).toBe('data');
  });

  it('sans donnée de candidatures, repose sur la reconnaissance du diplôme', () => {
    const s = scoreQualite(offer('msc'), ctx, true);
    expect(s.score).toBe(recognition(offer('msc')).score);
    expect(s.details?.join(' ')).toContain('RNCP');
  });

  it('tient compte du niveau des admis après le bac', () => {
    const strong = scoreQualite(offer('licence', { mt: [5, 15, 30, 35, 15] }), ctx, true);
    const weak = scoreQualite(offer('licence', { mt: [50, 35, 10, 5, 0] }), ctx, true);
    expect(strong.score!).toBeGreaterThan(weak.score!);
  });
});
