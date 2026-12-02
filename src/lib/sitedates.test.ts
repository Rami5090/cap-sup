import { describe, expect, it } from 'vitest';
import { admissionLinks, extractDates } from './sitedates';

const URL_F = 'https://ecole.example/master-logistique';
const PAGE = `Master Management de la chaîne logistique
Candidatures pour la rentrée 2027 : du 2 février au 16 mars 2027 sur notre plateforme.
Date limite de dépôt du dossier : 1er avril 2027
Entretiens du 12 au 14 avril 2027
Résultats d'admissibilité le 30/04/2027.
Session précédente : candidatures closes le 15 mars 2026.
Notre école a été fondée le 3 mai 1990 et fête ses 36 ans le 3 mai 2027.
Journée portes ouvertes : samedi 23 janvier 2027`;

describe('dates trouvées sur le site d’une formation', () => {
  it('repère les périodes et dates à venir liées à la candidature', () => {
    const found = extractDates(PAGE, URL_F, '2026-11-30');
    expect(found.map((d) => [d.start, d.end ?? null])).toEqual([
      ['2027-01-23', null],
      ['2027-02-02', '2027-03-16'],
      ['2027-04-01', null],
      ['2027-04-12', '2027-04-14'],
      ['2027-04-30', null]
    ]);
    expect(found[1].label).toContain('Candidatures pour la rentrée 2027');
    expect(found.every((d) => d.url === URL_F)).toBe(true);
  });

  it('lit une période dont les jours de la semaine sont écrits', () => {
    const found = extractDates('Épreuves du concours : du lundi 12 au samedi 24 avril 2027', URL_F, '2026-11-30');
    expect(found.map((d) => [d.start, d.end])).toEqual([['2027-04-12', '2027-04-24']]);
  });

  it('prend le contexte d’un intitulé placé juste au-dessus de la date', () => {
    const found = extractDates('Date limite de candidature\n15 mars 2027\nPlan du site\n3 mai 2027', URL_F, '2026-11-30');
    expect(found.map((d) => d.start)).toEqual(['2027-03-15']);
    expect(found[0].label).toBe('Date limite de candidature 15 mars 2027');
  });

  it('ignore les dates passées, impossibles ou sans rapport avec la candidature', () => {
    const found = extractDates('Date limite : 31 février 2027. Fête de l’école le 3 mai 2027.\nCandidature avant le 10 janvier 2026', URL_F, '2026-11-30');
    expect(found).toEqual([]);
  });

  it('suit seulement les pages d’admission du même site', () => {
    const links = [
      { href: 'https://ecole.example/admissions', text: 'Admissions' },
      { href: 'https://ecole.example/vie-etudiante', text: 'Vie étudiante' },
      { href: 'https://ecole.example/master/candidater', text: 'Je postule' },
      { href: 'https://autre.example/candidature', text: 'Candidature' },
      { href: URL_F, text: 'Candidater' }
    ];
    expect(admissionLinks(links, URL_F)).toEqual(['https://ecole.example/admissions', 'https://ecole.example/master/candidater']);
  });
});
