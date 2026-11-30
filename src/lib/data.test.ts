import { describe, expect, it } from 'vitest';
import { decodeDataset } from './data';
import type { OfferDataset, RawOffer } from './types';

const raw = (id: string, et: number): RawOffer => ({ id, ty: 'inge', nm: 'Diplôme d’ingénieur', et, cm: 0, dm: ['meca'], en: [3] });

describe('decodeDataset', () => {
  it('donne un identifiant unique à une formation proposée sur plusieurs campus', () => {
    const ds: OfferDataset = {
      v: 1,
      etabs: [['ESTACA Laval', '0530001A'], ['ESTACA Saint-Quentin', '0780002B'], ['ESTACA Bordeaux', '0330003C']],
      communes: [['53130', 'Laval', 48.07, -0.77, 10, 1, 'C', 1, 1, '53', 50000]],
      sectors: [],
      offers: [raw('on-AF.1', 0), raw('on-AF.1', 1), raw('on-AF.1', 2), raw('on-AF.2', 0)]
    };
    const ids = decodeDataset(ds).map((o) => o.id);
    expect(ids).toEqual(['on-AF.1', 'on-AF.1-2', 'on-AF.1-3', 'on-AF.2']);
  });
});
