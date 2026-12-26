/**
 * Story Points view (docs/spec/story-points.md): the planned stops of the Story, the Clues at
 * each, and what the party has found. Derived from records + the Campaign's Progress. Pure.
 */
import type { Snapshot } from '../canon';
import type { Progress } from '../campaigns';
import type { Connection } from '../connections/connection';
import { connectionsIn } from '../connections/rules';
import { readElement, type StoryElement } from '../elements/element';
import type { ElementClassId } from '../elements/classes';

export const canBeStoryPoint = (cls: ElementClassId): boolean => cls !== 'playerCharacter';

/** Visited > known (a Clue to it was found) > unknown. */
export type PointState = 'visited' | 'known' | 'unknown';

export interface StoryPoint {
  id: string;
  name: string;
  class: ElementClassId;
  state: PointState;
  current: boolean;
  /**
   * Still unknown although the party was at a Clue pointing here: it may miss this Story Point.
   */
  missed: boolean;
}

export interface End {
  id: string;
  name: string;
}

export interface ClueRow {
  id: string;
  label: string;
  found: boolean;
  /** The element that holds the Clue. */
  at: End;
  to: End;
}

export interface PointDetail {
  point: StoryPoint;
  /** Persons and Creatures on the spot. */
  present: End[];
  /** Clues to find here, on the Story Point or on anything on the spot. */
  clues: ClueRow[];
  /** Clues elsewhere that point here. */
  leadsHere: ClueRow[];
}

export interface StoryPointsView {
  /** Every Story Point of the Checkout, by name. */
  points: StoryPoint[];
  detail(id: string): PointDetail | undefined;
}

/**
 * The Story Point and everything on the spot: actors present at an Event, the Event's
 * Location, Events at a Location, contents of a Location, belongings. Other Story Points are
 * left out with all they hold: their Clues are found there.
 */
function onTheSpot(
  start: string,
  element: (id: string) => StoryElement | undefined,
  connections: readonly Connection[],
): Set<string> {
  const seen = new Set([start]);
  const queue = [start];
  // From an Event into its Location, but not on to the Location's other Events.
  const throughEvents = element(start)?.class !== 'event';
  for (let at = queue.shift(); at !== undefined; at = queue.shift())
    for (const c of connections) {
      let next: string | undefined;
      if (c.from === at && (c.type === 'owns' || c.type === 'takesPlaceAt')) next = c.to;
      else if (c.to === at)
        if (c.type === 'presentAt' || c.type === 'locatedIn') next = c.from;
        else if (c.type === 'takesPlaceAt' && throughEvents) next = c.from;
      if (next === undefined || seen.has(next)) continue;
      const el = element(next);
      if (!el || el.storyPoint) continue;
      seen.add(next);
      queue.push(next);
    }
  return seen;
}

export function storyPointsView(records: Snapshot, progress: Progress): StoryPointsView {
  const elements = new Map<string, StoryElement>();
  for (const record of records.values()) {
    const el = readElement(record);
    if (el) elements.set(el.id, el);
  }
  const element = (id: string) => elements.get(id);
  const connections = connectionsIn(records).filter(
    (c) => elements.has(c.from) && elements.has(c.to),
  );
  const clues = connections.filter((c) => c.type === 'clue');
  const found = new Set(progress.clues);
  const visited = new Set(progress.visited);
  const known = new Set(clues.filter((c) => found.has(c.id)).map((c) => c.to));

  const marked = [...elements.values()].filter((el) => el.storyPoint);
  const spots = new Map(marked.map((el) => [el.id, onTheSpot(el.id, element, connections)]));
  /** Elements the party has been at. */
  const been = new Set(
    marked.flatMap((el) => (visited.has(el.id) ? [...(spots.get(el.id) ?? [])] : [])),
  );
  const offered = new Set(clues.filter((c) => been.has(c.from)).map((c) => c.to));

  const byName = (a: { name: string }, b: { name: string }) =>
    a.name.localeCompare(b.name, undefined, { numeric: true });
  const points = marked
    .map((el): StoryPoint => {
      const state = visited.has(el.id) ? 'visited' : known.has(el.id) ? 'known' : 'unknown';
      return {
        id: el.id,
        name: el.name,
        class: el.class,
        state,
        current: el.id === progress.current,
        missed: state === 'unknown' && offered.has(el.id),
      };
    })
    .sort(byName);

  const end = (id: string): End => ({ id, name: element(id)?.name ?? '' });
  const row = (c: Connection): ClueRow => ({
    id: c.id,
    label: c.label,
    found: found.has(c.id),
    at: end(c.from),
    to: end(c.to),
  });
  const byLabel = (a: ClueRow, b: ClueRow) =>
    a.label.localeCompare(b.label, undefined, { numeric: true }) || (a.id < b.id ? -1 : 1);

  return {
    points,
    detail(id) {
      const point = points.find((p) => p.id === id);
      const spot = spots.get(id);
      if (!point || !spot) return undefined;
      return {
        point,
        present: [...spot]
          .filter((x) => x !== id && ['person', 'creature'].includes(element(x)?.class ?? ''))
          .map(end)
          .sort(byName),
        clues: clues
          .filter((c) => spot.has(c.from))
          .map(row)
          .sort(byLabel),
        leadsHere: clues
          .filter((c) => c.to === id)
          .map(row)
          .sort(byLabel),
      };
    },
  };
}

/**
 * The Story Point a Scene's element stands for: itself, else the Location the Event takes
 * place at, else the nearest Location around it that is one.
 */
export function storyPointOf(records: Snapshot, elementId: string | undefined): string | undefined {
  const connections = connectionsIn(records);
  const seen = new Set<string>();
  for (let at = elementId; at !== undefined && !seen.has(at);) {
    if (readElement(records.get(at))?.storyPoint) return at;
    seen.add(at);
    const id = at;
    at = connections.find(
      (c) => c.from === id && (c.type === 'takesPlaceAt' || c.type === 'locatedIn'),
    )?.to;
  }
  return undefined;
}
