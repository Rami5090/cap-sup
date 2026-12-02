import { describe, expect, it } from 'vitest';
import { platformOf } from './calendar';
import type { Commune, Evaluation, Offer } from './types';
import { emptyWish, icsCalendar, platformCounts, synthesisHtml, type WishItem } from './wishlist';

const commune: Commune = {
  code: '69123', nom: 'Lyon', lat: 45.76, lon: 4.84, loyerM2: 15, loyerCommunal: true, zone: 'A', crous10: 5, crousNearestKm: 1, dep: '69', pop: 500000
};
const offer = (id: string, extra: Partial<Offer> = {}): Offer => ({
  id, ty: 'master', nm: 'Master informatique', et: 0, cm: 0, dm: ['info'], en: [3], etab: 'Université Lyon 1', uai: '0691774D',
  commune, lat: 45.76, lon: 4.84, url: 'https://exemple.fr/fiche', urlLabel: 'Fiche Mon Master', ...extra
});
const item = (o: Offer, note = ''): WishItem => ({
  ev: {
    offer: o, total: 72, reliability: 0.8, alerts: [],
    scores: { admission: { id: 'admission', score: 55, confidence: 'data', summary: '' } } as Evaluation['scores'],
    mobility: {} as Evaluation['mobility'],
    budget: { resources: 900, costs: 800, balance: 100, lines: [] }
  },
  wish: { ...emptyWish(), note }
});

describe('liste de vœux', () => {
  it('reconnaît la procédure de chaque formation', () => {
    expect(platformOf(offer('mm-123'))).toBe('monmaster');
    expect(platformOf(offer('ps-456'))).toBe('parcoursup');
    expect(platformOf(offer('on-AF.1'))).toBe('etab');
  });

  it('signale un dépassement du nombre de vœux autorisé', () => {
    const many = Array.from({ length: 16 }, (_, i) => item(offer(`mm-${i}`)));
    const [mm] = platformCounts(many);
    expect(mm.initial).toBe(16);
    expect(mm.warning).toContain('15 vœux');
    expect(platformCounts(many.slice(0, 15))[0].warning).toBeNull();
  });

  it('produit une synthèse lisible, sans laisser passer de HTML saisi par l’utilisateur', () => {
    const it1 = item(offer('mm-1'), '<script>alert(1)</script> entretien le 12/03');
    it1.wish.dates = [{ start: '2027-03-16', label: 'Date limite de candidature', url: 'https://univ.example/master', checked: '2026-11-30' }];
    const html = synthesisHtml([it1], 'Profil Bac+3', '2026-11-30');
    expect(html).toContain('Master informatique');
    expect(html).toContain('Mon Master 2027');
    expect(html).toContain('pas encore publié');
    expect(html).toContain('Dates publiées par mes formations');
    expect(html).toContain('16 mars 2027');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('exporte dans l’agenda les seules échéances officielles à venir', () => {
    const ics = icsCalendar(['parcoursup', 'monmaster'], '2027-03-01');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270311');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270118'); // période en cours : vœux du 18 janvier au 11 mars
    expect(ics).toContain('DTEND;VALUE=DATE:20270312');
    expect(ics).not.toContain('20261217'); // passé
    expect(ics).not.toContain('Mon Master'); // calendrier 2027 pas encore publié
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });

  it('met dans l’agenda les dates publiées par les formations', () => {
    const own = [{ name: 'Master informatique – Université Lyon 1', date: { start: '2027-03-16', label: 'Date limite', url: 'https://univ.example/m', checked: '2026-11-30' } }];
    const ics = icsCalendar(['monmaster'], '2026-11-30', own);
    expect(ics).toContain('DTSTART;VALUE=DATE:20270316');
    expect(ics.replace(/\r\n /g, '')).toContain('SUMMARY:Master informatique – Université Lyon 1 : Date limite');
  });
});
