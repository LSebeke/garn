/**
 * Keeps the checked-out Campaign's Progress (docs/spec/story-points.md). The Canon file is the
 * truth: every change reads it first, since a parallel World may play the same Campaign.
 * Reads and writes run one at a time.
 */
import type { Snapshot } from '../canon';
import {
  emptyProgress,
  setCurrent,
  setFound,
  setVisited,
  type Campaigns,
  type Progress,
} from '../campaigns';
import { readConnection } from '../connections/connection';
import { readElement } from '../elements/element';
import { storyPointOf } from './story-points';

export interface TrackerDeps {
  records(): Snapshot;
  /** An Adventure is checked out (sync, for command availability). */
  adventure(): boolean;
  campaigns(): Pick<Campaigns, 'checkedOutCampaign' | 'readProgress' | 'writeProgress'>;
  /** Element linked to the active Scene. */
  sceneElement(): string | undefined;
}

export interface Tracker {
  available(): boolean;
  /** Svelte-store shape: called now and on every change. Empty under main. */
  subscribe(fn: (progress: Progress) => void): () => void;
  /** Re-read the Campaign's Progress; without a current Story Point, follow the Scene. */
  refresh(): Promise<void>;
  /** The active Scene changed: its Story Point, if any, becomes current. */
  followScene(): Promise<void>;
  setFound(id: string, found: boolean): Promise<void>;
  setVisited(id: string, visited: boolean): Promise<void>;
  setCurrent(id: string): Promise<void>;
}

export function createTracker(deps: TrackerDeps): Tracker {
  const listeners = new Set<(progress: Progress) => void>();
  let state = emptyProgress();
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(job: () => Promise<T>): Promise<T> => {
    const next = queue.then(job);
    queue = next.catch(() => {});
    return next;
  };
  function publish(next: Progress) {
    if (JSON.stringify(next) === JSON.stringify(state)) return;
    state = next;
    for (const fn of listeners) fn(state);
  }

  const campaign = async () =>
    deps.adventure() ? ((await deps.campaigns().checkedOutCampaign())?.id ?? null) : null;

  async function change(id: string, fn: (p: Progress) => Progress) {
    const before = await deps.campaigns().readProgress(id);
    const after = fn(before);
    if (JSON.stringify(after) !== JSON.stringify(before))
      await deps.campaigns().writeProgress(id, after);
    publish(after);
  }
  const edit = (fn: (p: Progress) => Progress) =>
    serial(async () => {
      const id = await campaign();
      if (!id) throw new Error('Garn: start an Adventure to track Clues and Story Points');
      await change(id, fn);
    });

  const scenePoint = () => storyPointOf(deps.records(), deps.sceneElement());
  const requirePoint = (id: string) => {
    if (!readElement(deps.records().get(id))?.storyPoint)
      throw new Error(`Garn: "${id}" is no Story Point`);
  };

  return {
    available: () => deps.adventure(),
    subscribe(fn) {
      listeners.add(fn);
      fn(state);
      return () => void listeners.delete(fn);
    },
    refresh: () =>
      serial(async () => {
        const id = await campaign();
        if (!id) return publish(emptyProgress());
        await change(id, (p) => {
          const kept = p.current && readElement(deps.records().get(p.current))?.storyPoint;
          const point = kept ? undefined : scenePoint();
          return point ? setCurrent(p, point) : p;
        });
      }),
    followScene: () =>
      serial(async () => {
        const point = scenePoint();
        const id = point ? await campaign() : null;
        if (point && id) await change(id, (p) => setCurrent(p, point));
      }),
    async setFound(id, found) {
      if (readConnection(deps.records().get(id))?.type !== 'clue')
        throw new Error(`Garn: "${id}" is no Clue`);
      await edit((p) => setFound(p, id, found));
    },
    async setVisited(id, visited) {
      requirePoint(id);
      await edit((p) => setVisited(p, id, visited));
    },
    async setCurrent(id) {
      requirePoint(id);
      await edit((p) => setCurrent(p, id));
    },
  };
}
