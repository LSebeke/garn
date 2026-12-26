/**
 * Progress of one Campaign (docs/spec/story-points.md): the Clues its party found, the Story
 * Points it visited, and the current one. Current state only, unversioned, stored beside the
 * Revelation Map at `campaigns/<id>/progress.json`; another Campaign in the Canon has its own.
 * Ids of deleted records may stay; readers ignore them. Pure and immutable.
 */
import type { JsonValue } from '../canon';

export interface Progress {
  /** Found Clues (Connection ids), sorted. */
  readonly clues: readonly string[];
  /** Visited Story Points (element ids), sorted. */
  readonly visited: readonly string[];
  /** The current Story Point. */
  readonly current?: string;
}

export const PROGRESS_FORMAT = 1;

export const emptyProgress = (): Progress => ({ clues: [], visited: [] });

const normalize = (ids: readonly string[]) => [...new Set(ids)].sort();
const toggled = (ids: readonly string[], id: string, on: boolean) =>
  normalize(on ? [...ids, id] : ids.filter((x) => x !== id));

export const setFound = (p: Progress, id: string, found: boolean): Progress => ({
  ...p,
  clues: toggled(p.clues, id, found),
});

export const setVisited = (p: Progress, id: string, visited: boolean): Progress => ({
  ...p,
  visited: toggled(p.visited, id, visited),
});

/** The current Story Point counts as visited. */
export const setCurrent = (p: Progress, id: string): Progress => ({
  ...setVisited(p, id, true),
  current: id,
});

/** Join Campaigns: found or visited by either group; the target stays where it is. */
export const joinProgress = (target: Progress, source: Progress): Progress => ({
  ...target,
  clues: normalize([...target.clues, ...source.clues]),
  visited: normalize([...target.visited, ...source.visited]),
});

/** Read the stored JSON (or `null` for a Campaign without one). Junk entries are dropped. */
export function parseProgress(json: JsonValue | null): Progress {
  const doc = json && typeof json === 'object' && !Array.isArray(json) ? json : {};
  const ids = (v: unknown) =>
    Array.isArray(v) ? normalize(v.filter((x): x is string => typeof x === 'string')) : [];
  const { current } = doc;
  return {
    clues: ids(doc.clues),
    visited: ids(doc.visited),
    ...(typeof current === 'string' && current ? { current } : {}),
  };
}

export const serializeProgress = (p: Progress): JsonValue => ({
  formatVersion: PROGRESS_FORMAT,
  clues: [...p.clues],
  visited: [...p.visited],
  ...(p.current ? { current: p.current } : {}),
});
