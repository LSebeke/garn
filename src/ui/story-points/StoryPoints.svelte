<script lang="ts">
  /**
   * Story Points view (docs/spec/story-points.md), for running a Play Session: every Story
   * Point with its state on the left; the current one (or the one clicked, as a preview) with
   * its Clues on the right. All commands.
   */
  import { untrack } from 'svelte';
  import { storyPointsView, type ClueRow, type StoryPoint } from '../../core/story-points';
  import { liveRecords, runner } from '../detail/live.svelte';
  import type { StoryPointsContext } from './context';

  let props: { ctx: StoryPointsContext } = $props();
  const ctx = untrack(() => props.ctx);
  const { reveal, tracker } = ctx;
  const live = liveRecords(ctx);
  const run = runner(ctx);
  const t = (key: string) => ctx.localize(`GARN.StoryPoint.${key}`);

  const view = $derived(storyPointsView(live.current, $tracker));
  const current = $derived(view.points.find((p) => p.current)?.id);
  /** A preview lasts until the current Story Point changes. */
  let preview = $state<string>();
  $effect.pre(() => {
    void current;
    preview = undefined;
  });
  const shown = $derived(
    (preview ? view.detail(preview) : undefined) ?? (current ? view.detail(current) : undefined),
  );
  const canTrack = $derived.by(() => {
    void $tracker;
    void live.current;
    return ctx.available('clue.setFound');
  });

  const ICONS = {
    current: ['fa-location-dot', 'Current'],
    visited: ['fa-circle-check', 'Visited'],
    known: ['fa-circle-half-stroke', 'Known'],
    unknown: ['fa-circle', 'Unknown'],
  } as const;
  const iconOf = (p: StoryPoint) => (p.current ? 'current' : p.state);
  const openElement = (id: string) => run('element.openDetail', { id });
</script>

{#snippet link(end: { id: string; name: string })}
  <button
    type="button"
    class="link"
    title={ctx.title('element.openDetail')}
    onclick={() => openElement(end.id)}
    data-garn-story-point-element={end.id}
  >
    {end.name}
  </button>
{/snippet}

{#snippet clueRow(clue: ClueRow, here: boolean, point: string)}
  {@const revealed = $reveal && ctx.reveal.isRevealed('connection', clue.id)}
  <li class:found={clue.found} data-garn-clue={clue.id} data-garn-clue-found={clue.found}>
    <input
      type="checkbox"
      checked={clue.found}
      disabled={!canTrack}
      title={canTrack ? t('Found') : t('NeedsAdventure')}
      aria-label="{t('Found')}: {clue.label || t('Unlabelled')}"
      onchange={async (e) => {
        const box = e.currentTarget;
        await run('clue.setFound', { id: clue.id, found: box.checked });
        // A failed write leaves the state as it was.
        box.checked = $tracker.clues.includes(clue.id);
      }}
    />
    <span class="clue">
      <button
        type="button"
        class="link label"
        title={ctx.title('connection.openDetail')}
        onclick={() => run('connection.openDetail', { id: clue.id })}
        data-garn-clue-open
      >
        {clue.label || t('Unlabelled')}
      </button>
      {#if here}
        <span class="ends">
          → {@render link(clue.to)}
          {#if clue.at.id !== point}<span class="at">
              ({ctx.format('GARN.StoryPoint.At', { name: clue.at.name })})
            </span>{/if}
        </span>
      {:else}
        <span class="ends">({@render link(clue.at)})</span>
      {/if}
    </span>
    <button
      type="button"
      class="icon"
      class:on={revealed}
      disabled={!canTrack}
      title={canTrack ? t(revealed ? 'HideClue' : 'RevealClue') : t('NeedsAdventure')}
      onclick={() => run('reveal.connection', { id: clue.id, revealed: !revealed })}
      data-garn-eye={revealed ? 'on' : 'off'}
    >
      <i class="fa-solid {revealed ? 'fa-eye' : 'fa-eye-slash'}"></i>
    </button>
  </li>
{/snippet}

{#snippet clueList(title: string, clues: ClueRow[], empty: string, here: boolean, point: string)}
  <section data-garn-clues={here ? 'here' : 'leads'}>
    <h3>
      {title}
      {#if clues.length}
        <span class="count" data-garn-clue-count>
          {clues.filter((c) => c.found).length}/{clues.length}
        </span>
      {/if}
    </h3>
    {#if clues.length}
      <ul>
        {#each clues as clue (clue.id)}{@render clueRow(clue, here, point)}{/each}
      </ul>
    {:else}
      <p class="hint">{empty}</p>
    {/if}
  </section>
{/snippet}

<div class="garn-story-points" data-garn-story-points>
  {#if !canTrack}
    <p class="hint banner" data-garn-story-points-hint>{t('NeedsAdventure')}</p>
  {/if}
  {#if !view.points.length}
    <p class="hint banner">{t('Empty')}</p>
  {:else}
    <div class="columns">
      <ul class="points" aria-label={t('Title')}>
        {#each view.points as p (p.id)}
          {@const state = iconOf(p)}
          <li
            class="point {state}"
            class:shown={shown?.point.id === p.id}
            data-garn-story-point={p.id}
            data-garn-story-point-state={state}
          >
            <i
              class="{state === 'unknown' ? 'fa-regular' : 'fa-solid'} {ICONS[state][0]} state"
              role="img"
              aria-label={t(ICONS[state][1])}
              title={t(ICONS[state][1])}
            ></i>
            <button
              type="button"
              class="link name"
              onclick={() => (preview = p.current ? undefined : p.id)}
              data-garn-story-point-show
            >
              {p.name}
            </button>
            {#if p.missed}
              <i
                class="fa-solid fa-triangle-exclamation missed"
                role="img"
                aria-label={t('Missed')}
                title={t('Missed')}
                data-garn-story-point-missed
              ></i>
            {/if}
            {#if !p.current}
              <button
                type="button"
                class="icon"
                disabled={!canTrack}
                title={ctx.title('storyPoint.setCurrent')}
                onclick={() => run('storyPoint.setCurrent', { id: p.id })}
                data-garn-story-point-go
              >
                <i class="fa-solid fa-play"></i>
              </button>
            {/if}
          </li>
        {/each}
      </ul>
      <div class="detail">
        {#if shown}
          {@const point = shown.point}
          <header data-garn-story-point-shown={point.id}>
            <div class="heading">
              <span class="kicker" class:now={point.current}>
                {point.current ? t('Now') : t('Preview')}
              </span>
              <h2>{@render link(point)}</h2>
            </div>
            {#if !point.current}
              <button
                type="button"
                class="go"
                disabled={!canTrack}
                onclick={() => run('storyPoint.setCurrent', { id: point.id })}
                data-garn-story-point-current
              >
                {t('MakeCurrent')}
              </button>
            {/if}
            <label class="visited">
              <input
                type="checkbox"
                checked={point.state === 'visited'}
                disabled={!canTrack}
                onchange={async (e) => {
                  const box = e.currentTarget;
                  await run('storyPoint.setVisited', { id: point.id, visited: box.checked });
                  box.checked = $tracker.visited.includes(point.id);
                }}
                data-garn-story-point-visited
              />
              {t('Visited')}
            </label>
          </header>
          {#if shown.present.length}
            <p class="present" data-garn-story-point-present>
              <strong>{t('Present')}:</strong>
              {#each shown.present as who, i (who.id)}{i ? ', ' : ' '}{@render link(who)}{/each}
            </p>
          {/if}
          {@render clueList(t('CluesHere'), shown.clues, t('NoClues'), true, point.id)}
          {@render clueList(t('LeadsHere'), shown.leadsHere, t('NothingLeads'), false, point.id)}
        {:else}
          <p class="hint">{t('NoCurrent')}</p>
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .garn-story-points {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    height: 100%;
    min-height: 0;
    container-type: inline-size;
  }
  .columns {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(170px, 2fr) 3fr;
    min-height: 0;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .points {
    padding: 6px;
    overflow-y: auto;
    border-right: 1px solid #8886;
  }
  .detail {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    padding: 8px 14px;
    overflow-y: auto;
  }
  li {
    display: flex;
    gap: 6px;
    align-items: center;
    margin: 0;
    padding: 3px 6px;
    border-radius: 4px;
  }
  .point.shown {
    background: #8883;
  }
  .state {
    flex: none;
    width: 16px;
    text-align: center;
    opacity: 0.6;
  }
  .visited > .state,
  .known > .state {
    color: #2b9490;
    opacity: 1;
  }
  .current > .state {
    color: #d0602f;
    opacity: 1;
  }
  .current > .name {
    font-weight: 700;
  }
  .missed {
    flex: none;
    color: #c98a12;
  }
  .link {
    display: inline;
    width: auto;
    height: auto;
    min-height: 0;
    margin: 0;
    padding: 0;
    font: inherit;
    line-height: 1.35;
    color: inherit;
    text-align: left;
    white-space: normal;
    overflow-wrap: anywhere;
    background: none;
    border: 0;
    box-shadow: none;
    cursor: pointer;
  }
  .link:hover {
    text-decoration: underline;
  }
  .link:focus-visible,
  .icon:focus-visible {
    outline: 2px solid #2b6cb0;
  }
  .name {
    flex: 1;
    min-width: 0;
  }
  .icon {
    flex: none;
    width: 26px;
    height: 22px;
    min-height: 0;
    margin: 0;
    padding: 0;
    font-size: 11px;
    color: inherit;
    background: none;
    border: 0;
    box-shadow: none;
    opacity: 0.55;
    cursor: pointer;
  }
  .icon:hover:not(:disabled),
  .icon.on {
    opacity: 1;
  }
  .icon.on {
    color: #3b82c4;
  }
  .icon:disabled {
    opacity: 0.25;
    cursor: help;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    align-items: center;
  }
  .heading {
    flex: 1;
    min-width: 140px;
  }
  .kicker {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .kicker.now {
    color: #d0602f;
    opacity: 1;
  }
  h2,
  h3 {
    margin: 0;
    border: 0;
  }
  h2 {
    font-size: 18px;
  }
  h3 {
    display: flex;
    justify-content: space-between;
    margin-bottom: 2px;
    font-size: 13px;
    border-bottom: 1px solid #8886;
  }
  .go {
    flex: none;
    width: auto;
    padding: 0 10px;
  }
  label.visited {
    display: flex;
    flex: none;
    gap: 4px;
    align-items: center;
  }
  input[type='checkbox'] {
    flex: none;
    margin: 0;
  }
  .present {
    margin: 0;
  }
  .clue {
    flex: 1;
    min-width: 0;
  }
  .label {
    font-weight: 600;
  }
  .found .label {
    text-decoration: line-through;
    opacity: 0.65;
  }
  .at {
    opacity: 0.75;
  }
  .hint {
    margin: 0;
    font-style: italic;
    opacity: 0.8;
  }
  .banner {
    padding: 8px 14px;
  }
  @container (max-width: 460px) {
    .columns {
      grid-template-rows: minmax(90px, 2fr) 3fr;
      grid-template-columns: 1fr;
    }
    .points {
      border-right: 0;
      border-bottom: 1px solid #8886;
    }
  }
</style>
