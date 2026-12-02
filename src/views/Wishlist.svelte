<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import OfferDetail from '../components/OfferDetail.svelte';
  import ScoreRing from '../components/ui/ScoreRing.svelte';
  import { CHECKED, PLATFORMS, etabHint, fmtDate, platformOf, upcoming } from '../lib/calendar';
  import { STATUT_LABELS, TYPES } from '../lib/constants';
  import { fmtEuro } from '../lib/format';
  import { LEVEL_LABELS } from '../lib/profile';
  import { evaluate } from '../lib/scoring';
  import { app } from '../lib/state.svelte';
  import { data } from '../lib/store.svelte';
  import type { Offer, Profile, Weights } from '../lib/types';
  import WishDates from '../components/WishDates.svelte';
  import {
    STATUS_LABELS, download, emptyWish, formationDeadlines, icsCalendar, platformCounts, synthesisHtml, type WishItem,
    type WishStatus
  } from '../lib/wishlist';

  $effect(() => {
    data.ensure(app.profile.level);
  });

  const today = new Date().toLocaleDateString('sv-SE'); // AAAA-MM-JJ, heure locale
  const profile = $derived($state.snapshot(app.profile) as Profile);
  const weights = $derived($state.snapshot(app.weights) as Weights);
  const offers = $derived(app.favorites.map((id) => data.byId.get(id)).filter((o): o is Offer => !!o));
  const evals = $derived(offers.map((o) => evaluate(o, profile, weights, data.ctx)));
  const missing = $derived(data.offers.length ? app.favorites.filter((id) => !data.byId.has(id)) : []);
  const items = $derived<WishItem[]>(evals.map((ev) => ({ ev, wish: app.wishes[ev.offer.id] ?? emptyWish() })));
  const counts = $derived(platformCounts(items));
  const calendars = $derived(counts.map((c) => PLATFORMS[c.id]).filter((p) => p.id !== 'etab'));
  const own = $derived(formationDeadlines(items, today));
  const canIcs = $derived(own.length > 0 || calendars.some((p) => p.official && upcoming(p, today).length));
  let openId = $state<string | null>(null);

  const who = $derived(`Profil ${LEVEL_LABELS[profile.level]}${profile.home ? ` · ${profile.home.nom}` : ''}`);
  const STATUSES = Object.entries(STATUS_LABELS) as [WishStatus, string][];

  function exportSynthesis() {
    download(`ma-liste-de-voeux-${today}.html`, synthesisHtml(items, who, today), 'text/html;charset=utf-8');
  }
  function exportAgenda() {
    download('echeances-candidatures.ics', icsCalendar(calendars.map((p) => p.id), today, own), 'text/calendar;charset=utf-8');
  }
</script>

<div class="wishes container">
  <header class="top">
    <div>
      <span class="eyebrow"><Icon name="starfill" size={16} /> {who}</span>
      <h1>Ma liste de vœux</h1>
      <p class="muted lead">
        Classe tes vœux par ordre de préférence, suis l’avancement de chaque candidature, puis exporte une synthèse
        avec les dates publiées par chaque formation pour lancer tes inscriptions.
      </p>
    </div>
    <div class="tools">
      <button class="btn btn-primary" onclick={exportSynthesis} disabled={!items.length}><Icon name="download" size={18} /> Télécharger la synthèse</button>
      <button class="btn btn-outline" onclick={exportAgenda} disabled={!canIcs} title="Fichier .ics pour Google Agenda, Outlook, Apple Calendrier…">
        <Icon name="calendar" size={18} /> Ajouter les échéances à mon agenda
      </button>
      {#if items.length && !canIcs}
        <p class="small muted">Agenda : ajoute d’abord des dates à tes vœux (bloc « Dates de la formation »).</p>
      {/if}
    </div>
  </header>

  {#if data.error}
    <div class="card empty"><Icon name="alert" size={28} /><p class="muted">{data.error}</p></div>
  {:else if !app.favorites.length}
    <div class="card empty">
      <Icon name="star" size={28} />
      <h2>Ta liste est vide</h2>
      <p class="muted">Dans les résultats, touche l’étoile d’une formation pour l’ajouter à tes vœux.</p>
      <a class="btn btn-primary" href="#/resultats">Voir mes formations compatibles</a>
    </div>
  {:else}
    {#each counts.filter((c) => c.warning) as c (c.id)}
      <p class="notice warn"><Icon name="alert" size={18} /> {c.warning}</p>
    {/each}

    <div class="layout">
      <ol class="list">
        {#each evals as ev, i (ev.offer.id)}
          {@const o = ev.offer}
          {@const p = platformOf(o)}
          {@const w = app.wishes[o.id] ?? emptyWish()}
          <li class="card item">
            <div class="order">
              <span class="n">{i + 1}</span>
              <button class="btn btn-ghost btn-icon btn-sm" aria-label="Monter" disabled={i === 0} onclick={() => app.moveFavorite(o.id, -1)}><Icon name="up" size={18} /></button>
              <button class="btn btn-ghost btn-icon btn-sm" aria-label="Descendre" disabled={i === evals.length - 1} onclick={() => app.moveFavorite(o.id, 1)}><Icon name="down" size={18} /></button>
            </div>
            <div class="main">
              <div class="row tags">
                <span class="badge badge-brand">{TYPES[o.ty].short}</span>
                <span class="badge">{STATUT_LABELS[o.st ?? 0]}</span>
                {#if (o.al ?? 0) >= 1}<span class="badge badge-accent">{o.al === 2 ? 'En alternance' : 'Alternance possible'}</span>{/if}
                <span class="badge badge-{p === 'etab' ? 'fair' : 'good'}">{PLATFORMS[p].name}</span>
              </div>
              <h3><button class="linklike" onclick={() => (openId = o.id)}>{o.nm}</button></h3>
              <p class="small muted">{o.etab} · {o.commune.nom} ({o.commune.dep}){o.fe != null ? ` · ${fmtEuro(o.fe)}/an` : ''}</p>
              {#if p === 'etab'}<p class="small hint">{etabHint(o)}</p>{/if}
              <div class="edit">
                <label class="small">
                  <span class="muted">Statut</span>
                  <select class="select" value={w.status} onchange={(e) => (app.wish(o.id).status = e.currentTarget.value as WishStatus)}>
                    {#each STATUSES as [v, label] (v)}<option value={v}>{label}</option>{/each}
                  </select>
                </label>
                <label class="small note">
                  <span class="muted">Notes (pièces, entretien, contact…)</span>
                  <textarea class="input" rows="2" value={w.note} oninput={(e) => (app.wish(o.id).note = e.currentTarget.value)}></textarea>
                </label>
              </div>
              <WishDates offer={o} {today} />
              <div class="row links">
                <a class="btn btn-outline btn-sm" href={o.url} target="_blank" rel="noopener">{o.urlLabel} <Icon name="external" size={16} /></a>
                <button class="btn btn-ghost btn-sm" onclick={() => app.toggleFavorite(o.id)}><Icon name="trash" size={16} /> Retirer</button>
              </div>
            </div>
            <ScoreRing score={ev.total} size={62} />
          </li>
        {/each}
        {#each missing as id (id)}
          <li class="card item missing">
            <p class="small muted">Une formation de ta liste n’existe plus dans les données de ton niveau actuel ({id}).</p>
            <button class="btn btn-ghost btn-sm" onclick={() => app.toggleFavorite(id)}><Icon name="trash" size={16} /> Retirer</button>
          </li>
        {/each}
      </ol>

      <aside class="side">
        <section class="card card-flat box">
          <h2 class="h"><Icon name="calendar" size={18} /> Mes prochaines échéances</h2>
          {#if own.length}
            <ul class="dates">
              {#each own as { name, date }, j (name + date.start + date.label)}
                <li class:next={j === 0}><strong>{fmtDate(date)}</strong><span>{date.label}</span><span class="small muted">{name}</span></li>
              {/each}
            </ul>
          {:else}
            <p class="small muted">Les dates publiées par tes formations (candidature, épreuves, entretiens, résultats) s’affichent ici : ouvre « Dates de la formation » dans chaque vœu.</p>
          {/if}
        </section>
        {#each calendars as cal (cal.id)}
          <section class="card card-flat box">
            <h2 class="h"><Icon name="calendar" size={18} /> {cal.name} {cal.campaign}</h2>
            {#if cal.official}
              <ul class="dates">
                {#each upcoming(cal, today) as d (d.label)}
                  <li><strong>{fmtDate(d)}</strong><span>{d.label}</span></li>
                {/each}
              </ul>
            {:else}
              <p class="small notice">{cal.pending}</p>
            {/if}
            <p class="small muted">{cal.limits}</p>
            <p class="small"><a href={cal.source} target="_blank" rel="noopener">Source officielle</a> · vérifiée le {fmtDate({ start: CHECKED, label: '' })}</p>
          </section>
        {/each}
        {#if counts.some((c) => c.id === 'etab')}
          <section class="card card-flat box">
            <h2 class="h"><Icon name="building" size={18} /> Candidatures directes</h2>
            <p class="small muted">{PLATFORMS.etab.limits}</p>
          </section>
        {/if}
      </aside>
    </div>
  {/if}
</div>

<OfferDetail id={openId} onclose={() => (openId = null)} />

<style>
  .wishes {
    padding-top: 32px;
    padding-bottom: 64px;
  }
  .top {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 20px;
    flex-wrap: wrap;
    margin-bottom: 24px;
  }
  .top h1 {
    margin: 8px 0 6px;
    font-size: clamp(1.7rem, 1.2rem + 1.6vw, 2.4rem);
  }
  .lead {
    margin: 0;
    max-width: 60ch;
  }
  .tools {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    max-width: 560px;
  }
  .tools p {
    margin: 0;
  }
  .layout {
    display: grid;
    grid-template-columns: 1fr 340px;
    gap: 28px;
    align-items: start;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 14px;
  }
  .item {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 16px;
    padding: 18px;
    align-items: start;
  }
  .item.missing {
    grid-template-columns: 1fr auto;
    align-items: center;
  }
  .order {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }
  .n {
    font-weight: 800;
    font-size: 1.3rem;
    color: var(--brand);
  }
  .main {
    min-width: 0;
  }
  .tags {
    gap: 6px;
    flex-wrap: wrap;
  }
  h3 {
    margin: 8px 0 4px;
    font-size: 1.05rem;
  }
  .linklike {
    border: 0;
    background: none;
    padding: 0;
    text-align: left;
    font: inherit;
    color: var(--text);
    cursor: pointer;
  }
  .linklike:hover {
    color: var(--brand);
    text-decoration: underline;
  }
  .hint {
    margin: 4px 0 0;
  }
  .edit {
    display: grid;
    grid-template-columns: 200px 1fr;
    gap: 10px;
    margin: 12px 0;
  }
  .edit label {
    display: grid;
    gap: 4px;
  }
  .edit textarea {
    resize: vertical;
    min-height: 44px;
  }
  .links {
    gap: 8px;
    flex-wrap: wrap;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 16px;
    position: sticky;
    top: 88px;
  }
  .box {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .box p {
    margin: 0;
  }
  .h {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 1.02rem;
    margin: 0;
  }
  .dates {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 8px;
    font-size: 0.9rem;
  }
  .dates li {
    display: grid;
    gap: 2px;
    padding-left: 10px;
    border-left: 3px solid var(--border);
  }
  .dates li.next {
    border-left-color: var(--brand);
  }
  .notice {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 10px 14px;
    border-radius: var(--r-md);
    background: var(--accent-soft);
    margin: 0 0 16px;
  }
  .box .notice {
    margin: 0;
  }
  .empty {
    text-align: center;
    padding: 48px 24px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }
  @media (max-width: 980px) {
    .layout {
      grid-template-columns: 1fr;
    }
    .side {
      position: static;
    }
  }
  @media (max-width: 600px) {
    .item {
      grid-template-columns: auto 1fr;
    }
    .item :global(.ring) {
      display: none;
    }
    .edit {
      grid-template-columns: 1fr;
    }
  }
</style>
