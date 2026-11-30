// Calendriers des procédures de candidature, recopiés des sites officiels (à revérifier à chaque nouvelle campagne :
// changer CHECKED et les dates, puis republier). Une campagne non encore publiée garde les dates de l'année
// précédente, signalées « pour repère » et jamais exportées dans l'agenda.
import type { Offer } from './types';

export const CHECKED = '2026-11-30';

export type PlatformId = 'parcoursup' | 'monmaster' | 'etab';

export interface KeyDate {
  start: string; // AAAA-MM-JJ
  end?: string; // inclus
  label: string;
}

export interface Platform {
  id: PlatformId;
  name: string;
  campaign: string;
  official: boolean; // calendrier de la campagne visée publié
  url: string;
  source: string; // page ou document officiel d'où viennent les dates
  limits: string;
  max?: { initial: number; alternance: number };
  dates: KeyDate[];
  documents: string[];
}

export const PLATFORMS: Record<PlatformId, Platform> = {
  parcoursup: {
    id: 'parcoursup',
    name: 'Parcoursup',
    campaign: '2027',
    official: true,
    url: 'https://www.parcoursup.gouv.fr/',
    source: 'https://www.parcoursup.gouv.fr/sites/default/files/database/documents/2026-10/calendrier-parcoursup-2027-805_1.pdf',
    limits: 'Jusqu’à 10 vœux (sous-vœux possibles pour certaines formations), plus 10 vœux en apprentissage. Les vœux ne sont pas classés.',
    max: { initial: 10, alternance: 10 },
    dates: [
      { start: '2026-12-17', label: 'Ouverture de la carte des formations 2027' },
      { start: '2027-01-18', end: '2027-03-11', label: 'Inscription et formulation des vœux' },
      { start: '2027-03-11', label: 'Dernier jour pour formuler ses vœux' },
      { start: '2027-04-01', label: 'Dernier jour pour compléter son dossier et confirmer ses vœux' },
      { start: '2027-06-01', label: 'Début de la phase d’admission principale : réponses des formations' },
      { start: '2027-06-04', end: '2027-06-07', label: 'Classer ses vœux en attente' },
      { start: '2027-06-10', label: 'Début de la phase complémentaire (jusqu’à 10 nouveaux vœux)' },
      { start: '2027-07-10', label: 'Fin de la phase principale' },
      { start: '2027-09-09', label: 'Fin de la phase complémentaire' }
    ],
    documents: [
      'Un projet de formation motivé pour chaque vœu',
      'Bulletins et notes (remontés automatiquement pour les lycéens, à déposer sinon)',
      'La rubrique « Activités et centres d’intérêt »',
      'Les pièces propres à certaines formations (voir chaque fiche)'
    ]
  },
  monmaster: {
    id: 'monmaster',
    name: 'Mon Master',
    campaign: '2027',
    official: false,
    url: 'https://www.monmaster.gouv.fr/',
    source: 'https://information.monmaster.gouv.fr/calendrier/',
    limits: 'Jusqu’à 15 vœux hors alternance et 15 vœux en alternance.',
    max: { initial: 15, alternance: 15 },
    dates: [
      { start: '2026-02-02', label: 'Publication de l’offre de formation et création du compte candidat' },
      { start: '2026-02-17', end: '2026-03-17', label: 'Dépôt des candidatures' },
      { start: '2026-04-30', label: 'Alternance : réponses (placement en recherche de contrat ou refus)' },
      { start: '2026-06-03', end: '2026-06-16', label: 'Phase principale d’admission' },
      { start: '2026-06-19', end: '2026-07-19', label: 'Phase complémentaire' },
      { start: '2026-07-20', end: '2026-08-30', label: 'Gestion des désistements' }
    ],
    documents: [
      'CV',
      'Lettre de motivation adaptée à chaque master',
      'Relevés de notes de licence (tous les semestres disponibles) et attestation de réussite',
      'Justificatifs demandés par la formation : stages, certification en langue…'
    ]
  },
  etab: {
    id: 'etab',
    name: 'Candidature auprès de l’établissement',
    campaign: '',
    official: true,
    url: '',
    source: '',
    limits: 'Pas de limite nationale : chaque école ou université fixe sa procédure et ses dates.',
    dates: [],
    documents: [
      'CV et lettre de motivation',
      'Relevés de notes et attestation de diplôme',
      'Frais de dossier éventuels, épreuves écrites ou entretien selon l’établissement'
    ]
  }
};

/** Procédure par laquelle on candidate à une formation. */
export function platformOf(o: Offer): PlatformId {
  if (o.id.startsWith('ps-')) return 'parcoursup';
  if (o.id.startsWith('mm-')) return 'monmaster';
  return 'etab';
}

/** Précision pour une candidature directe, selon le type de formation. */
export function etabHint(o: Offer): string {
  switch (o.ty) {
    case 'l3':
    case 'lp':
    case 'but3':
      return 'Université ou IUT : candidature sur sa plateforme (souvent eCandidat), aux dates qu’il fixe.';
    case 'inge':
      return 'Admission sur titre : dossier, épreuves ou concours commun selon l’école, aux dates qu’elle fixe.';
    case 'ecom':
      return 'Admissions parallèles : concours commun (Passerelle, Tremplin…) ou concours propre de l’école.';
    default:
      return 'Candidature directe auprès de l’établissement, aux dates qu’il fixe.';
  }
}

/** Les étapes à venir (ou en cours) à une date donnée. */
export function upcoming(p: Platform, today: string): KeyDate[] {
  return p.dates.filter((d) => (d.end ?? d.start) >= today);
}

const FR = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const day = (iso: string) => FR.format(new Date(`${iso}T12:00:00`));
export const fmtDate = (d: KeyDate): string => (d.end ? `du ${day(d.start)} au ${day(d.end)}` : day(d.start));
