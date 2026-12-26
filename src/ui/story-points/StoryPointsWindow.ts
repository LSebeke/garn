/** Story Points window (docs/spec/story-points.md). Loaded lazily by `storyPoint.open`. */
import { SvelteApplication } from '../SvelteApplication.svelte';
import type { StoryPointsContext } from './context';
import StoryPoints from './StoryPoints.svelte';

export class StoryPointsWindow extends SvelteApplication<{ ctx: StoryPointsContext }> {
  static readonly ID = 'garn-story-points';

  static override persistWindowState = true;

  static override DEFAULT_OPTIONS = {
    id: StoryPointsWindow.ID,
    classes: ['garn', 'garn-story-points-window'],
    window: { title: 'GARN.StoryPoint.Title', resizable: true, icon: 'fa-solid fa-flag' },
    position: { width: 640, height: 460 },
  };

  protected readonly component = StoryPoints;

  readonly #ctx: StoryPointsContext;

  constructor(ctx: StoryPointsContext) {
    super();
    this.#ctx = ctx;
  }

  protected getProps() {
    return { ctx: this.#ctx };
  }
}

/** Opens (or raises) the window. */
export async function openStoryPointsWindow(ctx: StoryPointsContext): Promise<void> {
  const existing = foundry.applications.instances.get(StoryPointsWindow.ID);
  if (existing) {
    await existing.render({ force: true });
    existing.bringToFront();
    return;
  }
  const app = new StoryPointsWindow(ctx);
  // v14 forgets detached windows across reloads; re-detach (spec §2).
  const detached = app.savedWindowState().detached;
  await app.render({ force: true, ...(detached ? { window: { detached: true } } : {}) });
}
