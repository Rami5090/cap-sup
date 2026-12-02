// Liste de vœux : regroupement par procédure, contrôle des limites et exports (synthèse imprimable, agenda .ics).
import { CHECKED, PLATFORMS, etabHint, fmtDate, platformOf, upcoming, type PlatformId } from './calendar';
import { STATUT_LABELS, TYPES } from './constants';
import { fmtEuro, fmtPct } from './format';
import type { Evaluation } from './types';

export type WishStatus = 'etudier' | 'dossier' | 'envoye' | 'attente' | 'admis' | 'refus';
export const STATUS_LABELS: Record<WishStatus, string> = {
  etudier: 'À étudier',
  dossier: 'Dossier en préparation',
  envoye: 'Candidature envoyée',
  attente: 'En attente',
  admis: 'Admis·e',
  refus: 'Refusé·e'
};
/** Date publiée par la formation elle-même (trouvée sur son site ou saisie), validée par l'étudiant. */
export interface SiteDate {
  start: string; // AAAA-MM-JJ
  end?: string;
  label: string;
  url?: string; // page où la date a été lue
  checked: string; // jour où elle a été relevée
}
export interface Wish {
  status: WishStatus;
  note: string;
  site?: string; // adresse du site de la formation, si elle n'est pas dans les données
  dates: SiteDate[];
}
export const emptyWish = (): Wish => ({ status: 'etudier', note: '', dates: [] });

/** Échéances de toutes les formations de la liste, à venir, dans l'ordre chronologique. */
export function formationDeadlines(items: WishItem[], today: string): { name: string; date: SiteDate }[] {
  return items
    .flatMap(({ ev, wish }) => (wish.dates ?? []).map((date) => ({ name: `${ev.offer.nm} – ${ev.offer.etab}`, date })))
    .filter(({ date }) => (date.end ?? date.start) >= today)
    .sort((a, b) => a.date.start.localeCompare(b.date.start));
}

export interface WishItem {
  ev: Evaluation;
  wish: Wish;
}

/** Nombre de vœux par procédure et dépassement des limites nationales. */
export function platformCounts(items: WishItem[]): { id: PlatformId; initial: number; alternance: number; warning: string | null }[] {
  const out = new Map<PlatformId, { initial: number; alternance: number }>();
  for (const { ev } of items) {
    const id = platformOf(ev.offer);
    const c = out.get(id) ?? { initial: 0, alternance: 0 };
    if (ev.offer.al === 2) c.alternance++;
    else c.initial++;
    out.set(id, c);
  }
  return [...out].map(([id, c]) => {
    const max = PLATFORMS[id].max;
    const over = max && (c.initial > max.initial || c.alternance > max.alternance);
    return { id, ...c, warning: over ? `Plus de vœux que ce que ${PLATFORMS[id].name} autorise : ${PLATFORMS[id].limits}` : null };
  });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const datesHtml = (dates: SiteDate[]) =>
  dates.length
    ? `<ul class="d">${[...dates].sort((a, b) => a.start.localeCompare(b.start)).map((d) => `<li><strong>${fmtDate(d)}</strong> : ${esc(d.label)}</li>`).join('')}</ul>`
    : '';

/** Synthèse autonome (une page HTML à ouvrir, imprimer ou enregistrer en PDF). */
export function synthesisHtml(items: WishItem[], who: string, today: string): string {
  const used = [...new Set(items.map(({ ev }) => platformOf(ev.offer)))];
  const counts = platformCounts(items);
  const rows = items
    .map(({ ev, wish }, i) => {
      const o = ev.offer;
      const p = platformOf(o);
      const fees = o.fe != null ? `${fmtEuro(o.fe)}/an` : '–';
      return `<tr>
  <td class="n">${i + 1}</td>
  <td><strong>${esc(o.nm)}</strong>${o.pc ? `<br><span class="m">${esc(o.pc)}</span>` : ''}<br><span class="m">${esc(TYPES[o.ty].label)} · ${STATUT_LABELS[o.st ?? 0]}${(o.al ?? 0) >= 1 ? (o.al === 2 ? ' · en alternance' : ' · alternance possible') : ''}</span></td>
  <td>${esc(o.etab)}<br><span class="m">${esc(o.commune.nom)} (${esc(o.commune.dep)})</span></td>
  <td>${esc(PLATFORMS[p].name)}${p === 'etab' ? `<br><span class="m">${esc(etabHint(o))}</span>` : ''}<br><a href="${esc(o.url)}">${esc(o.urlLabel)}</a>${datesHtml(wish.dates ?? [])}</td>
  <td class="n">${ev.total} %<br><span class="m">admission ${ev.scores.admission.score ?? '–'}/100${o.ta != null ? ` · ${fmtPct(o.ta)} de propositions` : ''}</span></td>
  <td>${fees}<br><span class="m">${ev.budget.balance >= 0 ? `reste ${fmtEuro(ev.budget.balance)}/mois` : `manque ${fmtEuro(-ev.budget.balance)}/mois`}</span></td>
  <td>${STATUS_LABELS[wish.status]}${wish.note ? `<br><span class="m">${esc(wish.note)}</span>` : ''}</td>
</tr>`;
    })
    .join('\n');
  const own = formationDeadlines(items, today);
  const ownHtml = own.length
    ? `<h3>Dates publiées par mes formations</h3><ul>${own
        .map(({ name, date }) => `<li><strong>${fmtDate(date)}</strong> : ${esc(date.label)} — <em>${esc(name)}</em>${date.url ? ` (<a href="${esc(date.url)}">source</a>, relevée le ${fmtDate({ start: date.checked, label: '' })})` : ''}</li>`)
        .join('')}</ul>`
    : '';
  const calendars =
    ownHtml +
    used
      .filter((id) => id !== 'etab')
      .map((id) => {
        const p = PLATFORMS[id];
        if (!p.official) return `<h3>${esc(p.name)} ${p.campaign}</h3><p class="m">${esc(p.pending)} ${esc(p.limits)}</p>`;
        const dates = upcoming(p, today).map((d) => `<li><strong>${fmtDate(d)}</strong> : ${esc(d.label)}</li>`).join('');
        return `<h3>${esc(p.name)} ${p.campaign} — calendrier officiel</h3><ul>${dates}</ul><p class="m">${esc(p.limits)} Source : <a href="${p.source}">${p.source}</a></p>`;
      })
      .join('');
  const checklists = used
    .map((id) => `<h3>${esc(PLATFORMS[id].name)}</h3><ul class="check">${PLATFORMS[id].documents.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>`)
    .join('');
  const warnings = counts.filter((c) => c.warning).map((c) => `<p class="warn">${esc(c.warning!)}</p>`).join('');
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ma liste de vœux — Cap Sup</title>
<style>
body{font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1b2733;background:#fff;max-width:1100px;margin:0 auto;padding:24px}
h1{margin:0 0 4px}h2{margin:28px 0 8px;border-bottom:2px solid #dde3ea;padding-bottom:4px}h3{margin:16px 0 6px;font-size:1rem}
table{width:100%;border-collapse:collapse;font-size:.9rem}th,td{border:1px solid #dde3ea;padding:6px 8px;vertical-align:top;text-align:left}
th{background:#f2f5f8}.n{text-align:center;white-space:nowrap}.m{color:#5b6b7b;font-size:.85em}a{color:#1f5fbf}
.warn{background:#fff3e0;border-left:4px solid #e08a00;padding:8px 12px}.check li{list-style:"☐  "}
ul.d{margin:6px 0 0;padding-left:16px;font-size:.85em}
@media print{body{padding:0}a{color:inherit}h2{break-after:avoid}tr{break-inside:avoid}}
</style></head><body>
<h1>Ma liste de vœux</h1>
<p class="m">${esc(who)} · synthèse Cap Sup du ${fmtDate({ start: today, label: '' })} · dates vérifiées sur les sites officiels le ${fmtDate({ start: CHECKED, label: '' })}</p>
${warnings}
<h2>Mes vœux, par ordre de préférence</h2>
<table><thead><tr><th>#</th><th>Formation</th><th>Établissement</th><th>Où candidater</th><th>Compatibilité</th><th>Frais et budget</th><th>Statut et notes</th></tr></thead>
<tbody>${rows}</tbody></table>
<h2>Calendrier</h2>${calendars || '<p>Candidatures directes : les dates sont fixées par chaque établissement (voir sa fiche).</p>'}
<h2>Pièces à préparer</h2>${checklists}
<p class="m">Les dates et règles peuvent évoluer : vérifie toujours sur la plateforme officielle et la fiche de chaque formation avant de candidater.</p>
</body></html>`;
}

const icsDate = (iso: string, plusDays = 0) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + plusDays);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
};
const icsText = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
/** Lignes de 75 octets au plus (RFC 5545) : 60 caractères laissent la place aux lettres accentuées. */
const fold = (line: string) => line.match(/.{1,60}/g)!.join('\r\n ');

function vevent(uid: string, stamp: string, start: string, end: string | undefined, summary: string, description: string, url?: string): string {
  return [
    'BEGIN:VEVENT',
    `UID:${uid}@cap-sup`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${icsDate(start)}`,
    `DTEND;VALUE=DATE:${icsDate(end ?? start, 1)}`,
    `SUMMARY:${icsText(summary)}`,
    `DESCRIPTION:${icsText(description)}`,
    ...(url ? [`URL:${url}`] : []),
    'END:VEVENT'
  ]
    .map(fold)
    .join('\r\n');
}

/** Agenda : dates publiées par les formations (validées par l'étudiant) et calendriers officiels des procédures. */
export function icsCalendar(platforms: PlatformId[], today: string, own: { name: string; date: SiteDate }[] = []): string {
  const stamp = `${today.replace(/-/g, '')}T000000Z`;
  const official = platforms
    .map((id) => PLATFORMS[id])
    .filter((p) => p.official && p.dates.length)
    .flatMap((p) =>
      upcoming(p, today).map((d, i) => vevent(`capsup-${p.id}-${p.campaign}-${i}-${d.start}`, stamp, d.start, d.end, `${p.name} : ${d.label}`, `Source : ${p.source}`, p.url))
    );
  const formations = own.map(({ name, date }, i) =>
    vevent(`capsup-formation-${i}-${date.start}`, stamp, date.start, date.end, `${name} : ${date.label}`.slice(0, 200), date.url ? `Source : ${date.url}` : 'Date saisie dans Cap Sup', date.url)
  );
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cap Sup//Liste de voeux//FR', 'CALSCALE:GREGORIAN', ...formations, ...official, 'END:VCALENDAR', ''].join('\r\n');
}

/** Fait télécharger un fichier produit dans le navigateur. */
export function download(name: string, body: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
