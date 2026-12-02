// Recherche des dates de candidature sur le site d'une formation : dans Unaa OS, le serveur lit la page
// (/api/modules/page), Cap Sup y repère les dates à venir proches de mots comme « candidature », « date limite »,
// « entretien », puis lit aussi jusqu'à 3 pages « admission / candidater » du même site. Chaque date proposée reste
// à valider par l'étudiant, avec son lien.
import { UNAA } from './scope';

export interface FoundDate {
  start: string; // AAAA-MM-JJ
  end?: string;
  label: string; // phrase de la page où figure la date
  url: string;
}

const MONTHS: [RegExp, number][] = [
  [/^janv/, 1], [/^f[ée]v/, 2], [/^mars/, 3], [/^avr/, 4], [/^mai/, 5], [/^juin/, 6], [/^juil/, 7], [/^ao[uû]/, 8],
  [/^sept?/, 9], [/^oct/, 10], [/^nov/, 11], [/^d[ée]c/, 12]
];
const M = '(janvier|janv\\.?|f[ée]vrier|f[ée]vr?\\.?|mars|avril|avr\\.?|mai|juin|juillet|juil\\.?|ao[ûu]t|septembre|sept?\\.?|octobre|oct\\.?|novembre|nov\\.?|d[ée]cembre|d[ée]c\\.?)';
const D = '(?:(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\\s+)?(\\d{1,2})(?:er)?';
const RANGE_FULL = new RegExp(`(?:du|entre le)\\s+${D}\\s+${M}(?:\\s+(\\d{4}))?\\s+(?:au|et le|-|–)\\s+${D}\\s+${M}\\s+(\\d{4})`, 'gi');
const RANGE_MONTH = new RegExp(`(?:du|entre le)\\s+${D}\\s+(?:au|et le|-|–)\\s+${D}\\s+${M}\\s+(\\d{4})`, 'gi');
const SINGLE = new RegExp(`${D}\\s+${M}\\s+(\\d{4})`, 'gi');
const NUM_RANGE = /(?:du|entre le)\s+(\d{1,2})[/.](\d{1,2})[/.](\d{4})\s+(?:au|et le|-|–)\s+(\d{1,2})[/.](\d{1,2})[/.](\d{4})/gi;
const NUM = /\b(\d{1,2})[/.](\d{1,2})[/.](20\d\d)\b/g;
const KEYWORDS =
  /candidat|inscri|dossier|depot|limite|clotur|entretien|epreuve|ecrit|oral|concours|admission|admissib|resultat|jury|session|recrutement|selection|rentree|portes? ouvertes|postuler/;

const month = (s: string) => MONTHS.find(([re]) => re.test(s.toLowerCase()))?.[1] ?? 0;
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function iso(y: number, m: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (!m || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

function addDays(day: string, n: number): string {
  const dt = new Date(`${day}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

function snippet(line: string, at: number): string {
  if (line.length <= 180) return line;
  const from = Math.max(0, at - 90);
  return `${from ? '…' : ''}${line.slice(from, from + 180).trim()}…`;
}

/** Dates à venir (jusqu'à 18 mois) citées près d'un mot de la candidature, dans l'ordre chronologique. */
export function extractDates(text: string, url: string, today: string): FoundDate[] {
  const out: FoundDate[] = [];
  const last = addDays(today, 548);
  const keep = (start: string | null, end: string | null, line: string, at: number) => {
    if (!start || (end && end < start)) return;
    if ((end ?? start) < today || start > last) return;
    out.push({ start, ...(end && end !== start ? { end } : {}), label: snippet(line, at), url });
  };
  const sentences = text.split('\n').flatMap((l) => l.split(/(?<=[.;!?])\s+/).map((s, j) => ({ s, first: j === 0 })));
  for (let i = 0; i < sentences.length; i++) {
    let line = sentences[i].s;
    // « Date limite de candidature » puis, seule sur la ligne suivante, « 15 mars 2027 » : l'intitulé donne le contexte.
    if (!KEYWORDS.test(plain(line))) {
      const prev = sentences[i - 1]?.s ?? '';
      if (!sentences[i].first || line.length > 40 || prev.length > 120 || !KEYWORDS.test(plain(prev))) continue;
      line = `${prev} ${line}`;
    }
    let rest = line;
    const take = (re: RegExp, f: (m: RegExpExecArray) => [string | null, string | null]) => {
      for (const m of rest.matchAll(re)) {
        const [s, e] = f(m);
        keep(s, e, line, m.index);
        rest = rest.slice(0, m.index) + ' '.repeat(m[0].length) + rest.slice(m.index + m[0].length); // déjà lue
      }
    };
    take(RANGE_FULL, (m) => [iso(+(m[3] ?? m[6]), month(m[2]), +m[1]), iso(+m[6], month(m[5]), +m[4])]);
    take(RANGE_MONTH, (m) => [iso(+m[4], month(m[3]), +m[1]), iso(+m[4], month(m[3]), +m[2])]);
    take(NUM_RANGE, (m) => [iso(+m[3], +m[2], +m[1]), iso(+m[6], +m[5], +m[4])]);
    take(SINGLE, (m) => [iso(+m[3], month(m[2]), +m[1]), null]);
    take(NUM, (m) => [iso(+m[3], +m[2], +m[1]), null]);
  }
  const seen = new Set<string>();
  return out
    .filter((d) => {
      const k = `${d.start}|${d.end ?? ''}|${d.label}`;
      return !seen.has(k) && !!seen.add(k);
    })
    .sort((a, b) => a.start.localeCompare(b.start));
}

const ADMISSION = /admission|candidat|inscri|recrutement|calendrier|concours|postuler|apply|selection/i;

/** Jusqu'à 3 pages du même site qui parlent d'admission ou de candidature. */
export function admissionLinks(links: { href: string; text: string }[], base: string): string[] {
  const host = new URL(base).host;
  const out: string[] = [];
  for (const l of links) {
    let u: URL;
    try {
      u = new URL(l.href);
    } catch {
      continue;
    }
    if (u.host !== host || l.href === base || out.includes(l.href)) continue;
    if (ADMISSION.test(`${plain(l.text)} ${u.pathname}`)) out.push(l.href);
    if (out.length === 3) break;
  }
  return out;
}

export const CAN_SEARCH = UNAA;

interface Page {
  url: string;
  text: string;
  links: { href: string; text: string }[];
}

async function readPage(url: string): Promise<Page> {
  const res = await fetch(`/api/modules/page?url=${encodeURIComponent(url)}`, { cache: 'no-store' });
  if (!res.ok) {
    const detail = ((await res.json().catch(() => ({}))) as { detail?: string }).detail;
    throw new Error(detail ?? `Lecture impossible (${res.status})`);
  }
  return (await res.json()) as Page;
}

/** Lit la page de la formation puis ses pages d'admission ; renvoie les dates trouvées et les pages lues. */
export async function searchSiteDates(url: string, today: string): Promise<{ dates: FoundDate[]; pages: string[] }> {
  const first = await readPage(url);
  const pages = [first];
  for (const link of admissionLinks(first.links, first.url)) {
    try {
      pages.push(await readPage(link));
    } catch {
      /* une page annexe illisible n'empêche pas le reste */
    }
  }
  const seen = new Set<string>();
  const dates = pages
    .flatMap((p) => extractDates(p.text, p.url, today))
    .filter((d) => {
      const k = `${d.start}|${d.end ?? ''}`;
      return !seen.has(k) && !!seen.add(k);
    })
    .sort((a, b) => a.start.localeCompare(b.start));
  return { dates, pages: pages.map((p) => p.url) };
}
