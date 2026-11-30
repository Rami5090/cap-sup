// Qualité et reconnaissance d'une formation, à partir de sources officielles :
// 1. la garantie de l'État sur le diplôme (diplôme national accrédité après évaluation du Hcéres, titre d'ingénieur
//    habilité par la CTI, diplôme visé après avis de la CEFDG, diplôme d'État) ; type de formation ONISEP / Parcoursup ;
// 2. l'attractivité : candidats par place, rangée parmi les formations du même type (Mon Master, Parcoursup) ;
// 3. après le bac, le niveau des admis : part de mentions Bien et Très bien (Parcoursup).
import { TYPES } from './constants';
import { fmtInt, fmtPct } from './format';
import type { CriterionScore, Offer, OfferType } from './types';

/** Candidats par place, triés, pour chaque type de formation. */
export type DemandIndex = Map<OfferType, number[]>;

/** Candidats par place ; ignoré sous 10 places, où le ratio est trop instable pour être comparé. */
const ratio = (o: Offer): number | null => (o.nc && o.ca && o.ca >= 10 ? o.nc / o.ca : null);

export function computeDemand(offers: Offer[]): DemandIndex {
  const out: DemandIndex = new Map();
  for (const o of offers) {
    const r = ratio(o);
    if (r == null) continue;
    const list = out.get(o.ty) ?? [];
    list.push(r);
    out.set(o.ty, list);
  }
  for (const list of out.values()) list.sort((a, b) => a - b);
  return out;
}

/** Part des valeurs strictement inférieures à x dans une liste triée (0 à 1). */
function rankIn(sorted: number[], x: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return sorted.length > 1 ? lo / (sorted.length - 1) : 0.5;
}

const NATIONAL = 'Diplôme national : accrédité par l’État après évaluation du Hcéres';
const CHECK_RNCP = 'vérifie son inscription au RNCP (France Compétences) et son niveau';

/** Garantie de l'État sur le diplôme préparé (0-100). */
export function recognition(o: Offer): { score: number; text: string } {
  switch (o.ty) {
    case 'master':
    case 'l3':
    case 'licence':
    case 'las':
    case 'pass':
    case 'lp':
    case 'but':
    case 'but3':
    case 'bts':
      return { score: 100, text: NATIONAL };
    case 'inge':
    case 'inge_post':
      return { score: 100, text: 'Titre d’ingénieur diplômé : formation habilitée par la Commission des titres d’ingénieur (CTI)' };
    case 'de':
    case 'ifsi':
    case 'efts':
      return { score: 100, text: 'Diplôme d’État' };
    case 'cpge':
      return (o.st ?? 0) <= 1
        ? { score: 95, text: 'Classe préparatoire publique ou sous contrat : programmes nationaux' }
        : { score: 60, text: `Classe préparatoire privée hors contrat : ${CHECK_RNCP}` };
    case 'ecom':
      return { score: 90, text: 'Diplôme d’école de commerce visé par l’État après avis de la CEFDG (grade de master selon le programme)' };
    case 'ecom_post':
      return { score: 70, text: 'Bachelor d’école de commerce : vérifie s’il est visé ou confère le grade de licence (CEFDG)' };
    case 'bachelor':
      return { score: 60, text: `Bachelor d’école : reconnaissance variable (visa, grade de licence ou titre RNCP) ; ${CHECK_RNCP}` };
    case 'msc':
      return { score: 45, text: `MSc : label d’école, pas un diplôme d’État ; ${CHECK_RNCP}` };
    case 'ecole5':
      return /architect|dnsep|expression plastique|diplome d.etat|diplôme d.état/i.test(o.nm)
        ? { score: 100, text: 'Diplôme d’État ou diplôme national d’école' }
        : { score: 60, text: `Titre d’école : ${CHECK_RNCP}` };
    default:
      return { score: 60, text: `Reconnaissance à vérifier : ${CHECK_RNCP}` };
  }
}

export function scoreQualite(o: Offer, ctx: { demand?: DemandIndex }, x: boolean): Omit<CriterionScore, 'id'> {
  const rec = recognition(o);
  const parts: [number, number][] = [[rec.score, 0.5]];
  const details: string[] = [rec.text];
  let summary = rec.score >= 90 ? 'Diplôme reconnu par l’État' : 'Reconnaissance du diplôme à vérifier';

  const r = ratio(o);
  const list = ctx.demand?.get(o.ty);
  if (r != null && list && list.length >= 5) {
    const pct = rankIn(list, r);
    parts.push([20 + 80 * pct, 0.35]);
    if (x) {
      summary = `${fmtInt(r)} candidats par place, plus que ${fmtPct(pct * 100)} des formations « ${TYPES[o.ty].short} »`;
      details.push(`${fmtInt(o.nc)} candidats pour ${fmtInt(o.ca)} places : une formation très demandée est en général reconnue par les étudiants`);
    }
  }
  if (o.mt) {
    const good = o.mt[2] + o.mt[3] + o.mt[4];
    parts.push([Math.max(0, Math.min(100, 20 + good * 1.1)), 0.15]);
    if (x) details.push(`${fmtPct(good)} des admis avaient une mention Bien ou Très bien`);
  }
  const sw = parts.reduce((s, [, k]) => s + k, 0);
  const score = Math.round(parts.reduce((s, [v, k]) => s + v * k, 0) / sw);
  return {
    score,
    confidence: 'data',
    summary: x ? summary : '',
    details: x ? details : undefined,
    source: x ? 'ONISEP, Parcoursup et Mon Master (MESR-SIES), CTI, CEFDG' : undefined
  };
}
