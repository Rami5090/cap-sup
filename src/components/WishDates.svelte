<script lang="ts">
  import { fmtDate } from '../lib/calendar';
  import { CAN_SEARCH, searchSiteDates, type FoundDate } from '../lib/sitedates';
  import { app } from '../lib/state.svelte';
  import type { Offer } from '../lib/types';
  import { emptyWish, type SiteDate } from '../lib/wishlist';
  import Icon from './Icon.svelte';

  let { offer, today }: { offer: Offer; today: string } = $props();

  const w = $derived(app.wishes[offer.id] ?? emptyWish());
  const dates = $derived([...(w.dates ?? [])].sort((a, b) => a.start.localeCompare(b.start)));
  const site = $derived(w.site ?? offer.ur ?? '');
  const findSite = $derived(`https://duckduckgo.com/?q=${encodeURIComponent(`${offer.nm} ${offer.etab} candidature`)}`);

  let busy = $state(false);
  let found = $state<FoundDate[] | null>(null);
  let pages = $state<string[]>([]);
  let error = $state('');
  let manual = $state({ start: '', end: '', label: '' });

  const same = (a: { start: string; end?: string }, b: { start: string; end?: string }) => a.start === b.start && (a.end ?? '') === (b.end ?? '');

  async function search() {
    busy = true;
    error = '';
    found = null;
    try {
      const r = await searchSiteDates(site, today);
      found = r.dates.filter((d) => !dates.some((x) => same(x, d)));
      pages = r.pages;
    } catch (e) {
      error = (e as Error).message;
    } finally {
      busy = false;
    }
  }

  function add(d: Omit<SiteDate, 'checked'>) {
    const wish = app.wish(offer.id);
    wish.dates = [...(wish.dates ?? []), { ...d, checked: today }];
    found = found?.filter((x) => !same(x, d)) ?? null;
  }

  function addManual() {
    if (!manual.start || !manual.label.trim()) return;
    add({ start: manual.start, ...(manual.end && manual.end > manual.start ? { end: manual.end } : {}), label: manual.label.trim(), url: site || undefined });
    manual = { start: '', end: '', label: '' };
  }

  function remove(d: SiteDate) {
    const wish = app.wish(offer.id);
    wish.dates = wish.dates.filter((x) => x !== d && !(same(x, d) && x.label === d.label));
  }
</script>

<details class="dates" open={dates.length > 0}>
  <summary><Icon name="calendar" size={16} /> Dates de la formation {#if dates.length}<span class="badge">{dates.length}</span>{/if}</summary>

  {#if dates.length}
    <ul class="saved">
      {#each dates as d (d.start + (d.end ?? '') + d.label)}
        <li class:past={(d.end ?? d.start) < today}>
          <strong>{fmtDate(d)}</strong>
          <span>{d.label}{#if d.url} · <a href={d.url} target="_blank" rel="noopener">source</a>{/if}</span>
          <button class="btn btn-ghost btn-icon btn-sm" aria-label="Retirer cette date" onclick={() => remove(d)}><Icon name="x" size={16} /></button>
        </li>
      {/each}
    </ul>
  {/if}

  <div class="site">
    <label class="small">
      <span class="muted">Site de la formation (page admission ou candidature)</span>
      <input class="input" type="url" placeholder="https://…" value={site} oninput={(e) => (app.wish(offer.id).site = e.currentTarget.value.trim())} />
    </label>
    <div class="row">
      {#if CAN_SEARCH}
        <button class="btn btn-outline btn-sm" onclick={search} disabled={busy || !/^https?:\/\//.test(site)}>
          <Icon name="search" size={16} /> {busy ? 'Lecture du site…' : 'Chercher les dates sur le site'}
        </button>
      {/if}
      <a class="btn btn-ghost btn-sm" href={findSite} target="_blank" rel="noopener">Trouver le site <Icon name="external" size={14} /></a>
    </div>
    {#if !CAN_SEARCH}<p class="small muted">La recherche automatique fonctionne dans Unaa OS ; ici, ajoute les dates à la main.</p>{/if}
  </div>

  {#if error}<p class="small err"><Icon name="alert" size={16} /> {error}</p>{/if}
  {#if found}
    {#if found.length}
      <p class="small muted">Dates à venir trouvées sur {pages.length} page{pages.length > 1 ? 's' : ''} : vérifie-les avant de les ajouter.</p>
      <ul class="found">
        {#each found as d (d.start + (d.end ?? '') + d.label)}
          <li>
            <strong>{fmtDate(d)}</strong>
            <span>« {d.label} » · <a href={d.url} target="_blank" rel="noopener">voir la page</a></span>
            <button class="btn btn-primary btn-sm" onclick={() => add(d)}><Icon name="plus" size={16} /> Ajouter</button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="small muted">
        Aucune date à venir trouvée sur {pages.length} page{pages.length > 1 ? 's' : ''} lue{pages.length > 1 ? 's' : ''}. Les dates de la
        prochaine rentrée ne sont peut-être pas encore publiées : réessaie plus tard, indique la page « admission » de la
        formation, ou ajoute la date à la main.
      </p>
    {/if}
  {/if}

  <form class="manual" onsubmit={(e) => { e.preventDefault(); addManual(); }}>
    <input class="input lbl" placeholder="Ajouter une date à la main : ex. date limite de candidature" aria-label="Intitulé" bind:value={manual.label} required />
    <input class="input" type="date" aria-label="Date" bind:value={manual.start} required />
    <input class="input" type="date" aria-label="Jusqu’au (facultatif)" title="Jusqu’au (facultatif)" bind:value={manual.end} />
    <button class="btn btn-ghost btn-sm" type="submit"><Icon name="plus" size={16} /> Ajouter</button>
  </form>
</details>

<style>
  .dates {
    margin: 4px 0 12px;
    border: 1px solid var(--border);
    border-radius: var(--r-md);
    padding: 10px 12px;
  }
  summary {
    cursor: pointer;
    font-weight: 650;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .saved,
  .found {
    list-style: none;
    margin: 10px 0 0;
    padding: 0;
    display: grid;
    gap: 8px;
    font-size: 0.9rem;
  }
  .saved li,
  .found li {
    display: grid;
    grid-template-columns: minmax(130px, auto) 1fr auto;
    gap: 10px;
    align-items: center;
  }
  .saved li.past {
    opacity: 0.55;
  }
  .found li {
    padding: 8px;
    border-radius: var(--r-md);
    background: var(--surface-2);
  }
  .site {
    display: grid;
    gap: 8px;
    margin-top: 12px;
  }
  .site label {
    display: grid;
    gap: 4px;
  }
  .row {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .err {
    color: var(--danger, #b42318);
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .manual {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
    gap: 8px;
    margin-top: 12px;
  }
  .manual .lbl {
    grid-column: 1 / -1;
  }
  p {
    margin: 8px 0 0;
  }
  @media (max-width: 700px) {
    .saved li,
    .found li {
      grid-template-columns: 1fr;
    }
  }
</style>
