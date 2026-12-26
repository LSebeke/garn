import { describe, expect, it } from 'vitest';
import { emptyProgress, setCurrent, setFound, type Progress } from '../campaigns';
import type { CanonRecord } from '../canon';
import { createRegistry } from '../commands/registry';
import { connectionRecord, type ConnectionType } from '../connections/connection';
import { elementRecord, readElement, type ElementClassId } from '../elements';
import { createMemoryBackend, createWorkingCopy } from '../working-copy';
import { storyPointCommands } from './commands';
import { storyPointOf, storyPointsView } from './story-points';
import { createTracker } from './tracker';

const el = (id: string, cls: ElementClassId, storyPoint = false) =>
  elementRecord(id, {
    class: cls,
    name: id,
    position: { x: 0, y: 0 },
    ...(storyPoint ? { storyPoint: true as const } : {}),
  });
const link = (id: string, from: string, type: ConnectionType, to: string, label = '') =>
  connectionRecord(id, { from, to, type, direction: 'directed', label });
const snapshot = (...records: CanonRecord[]) => new Map(records.map((r) => [r.id, r]));

/** Corpse (Event) in the harbour (a plain Location); clues to office and cave. */
const story = () => [
  el('corpse', 'event', true),
  el('cave', 'location', true),
  el('office', 'location', true),
  el('finale', 'event', true),
  el('harbour', 'location'),
  el('shed', 'location'),
  el('brawl', 'event'),
  el('alrike', 'person'),
  el('thug', 'person'),
  el('ring', 'item'),
  el('rope', 'item'),
  link('p1', 'alrike', 'presentAt', 'corpse'),
  link('p2', 'thug', 'presentAt', 'brawl'),
  link('t1', 'corpse', 'takesPlaceAt', 'harbour'),
  link('t2', 'brawl', 'takesPlaceAt', 'harbour'),
  link('l1', 'shed', 'locatedIn', 'harbour'),
  link('l2', 'rope', 'locatedIn', 'shed'),
  link('l3', 'cave', 'locatedIn', 'harbour'),
  link('o1', 'alrike', 'owns', 'ring'),
  link('c1', 'ring', 'clue', 'office', 'seal'),
  link('c2', 'corpse', 'clue', 'cave', 'salt'),
  link('c3', 'rope', 'clue', 'cave', 'knot'),
  link('c4', 'thug', 'clue', 'finale', 'boast'),
  link('c5', 'cave', 'clue', 'finale', 'map'),
];

const states = (p: Progress, records = snapshot(...story())) =>
  Object.fromEntries(
    storyPointsView(records, p).points.map((x) => [
      x.id,
      `${x.current ? 'current ' : ''}${x.state}${x.missed ? '!' : ''}`,
    ]),
  );

describe('storyPointsView', () => {
  it('lists marked elements by name, all unknown at first', () => {
    const { points } = storyPointsView(snapshot(...story()), emptyProgress());
    expect(points.map((p) => p.id)).toEqual(['cave', 'corpse', 'finale', 'office']);
    expect(points.every((p) => p.state === 'unknown' && !p.missed && !p.current)).toBe(true);
  });

  it('known by a found Clue; flagged while the party was at Clues but found none', () => {
    const at = setCurrent(emptyProgress(), 'corpse');
    expect(states(at)).toEqual({
      corpse: 'current visited',
      cave: 'unknown!',
      office: 'unknown!',
      finale: 'unknown',
    });
    expect(states(setFound(at, 'c3', true))).toMatchObject({ cave: 'known', office: 'unknown!' });
  });

  it('collects Clues on the spot, not those of other Events or Story Points there', () => {
    const d = storyPointsView(snapshot(...story()), setFound(emptyProgress(), 'c1', true)).detail(
      'corpse',
    );
    expect(d?.present).toEqual([{ id: 'alrike', name: 'alrike' }]);
    expect(d?.clues.map((c) => [c.label, c.at.id, c.to.id, c.found])).toEqual([
      ['knot', 'rope', 'cave', false],
      ['salt', 'corpse', 'cave', false],
      ['seal', 'ring', 'office', true],
    ]);
    expect(d?.leadsHere).toEqual([]);
  });

  it('a Location includes its Events; "leads here" lists Clues from anywhere', () => {
    const records = snapshot(...story(), el('harbour', 'location', true));
    const view = storyPointsView(records, emptyProgress());
    expect(view.detail('harbour')?.clues.map((c) => c.label)).toEqual(['boast', 'knot']);
    expect(view.detail('corpse')?.clues.map((c) => c.label)).toEqual(['salt', 'seal']);
    expect(view.detail('finale')?.leadsHere.map((c) => c.label)).toEqual(['boast', 'map']);
    expect(view.detail('alrike')).toBeUndefined();
  });

  it('ignores Progress and Connections of deleted records', () => {
    const records = snapshot(...story().filter((r) => r.id !== 'cave'));
    const view = storyPointsView(records, setCurrent(emptyProgress(), 'cave'));
    expect(view.points.some((p) => p.current)).toBe(false);
    expect(view.detail('corpse')?.clues.map((c) => c.label)).toEqual(['seal']);
  });
});

describe('storyPointOf', () => {
  it('the element, else its Location, else a containing one', () => {
    const records = snapshot(...story());
    expect(storyPointOf(records, 'corpse')).toBe('corpse');
    expect(storyPointOf(records, 'brawl')).toBeUndefined();
    expect(storyPointOf(records, undefined)).toBeUndefined();
    records.set('harbour', el('harbour', 'location', true));
    expect(storyPointOf(records, 'brawl')).toBe('harbour');
    expect(storyPointOf(records, 'shed')).toBe('harbour');
  });
});

describe('tracker and commands', () => {
  async function setup() {
    const wc = createWorkingCopy(createMemoryBackend(), { canWrite: () => true });
    await wc.set([...story(), el('hero', 'playerCharacter')]);
    const world = { campaign: 'a' as string | null, scene: undefined as string | undefined };
    const stored = new Map<string, Progress>();
    const tracker = createTracker({
      records: () => wc.records(),
      adventure: () => world.campaign !== null,
      campaigns: () => ({
        checkedOutCampaign: async () => (world.campaign ? ({ id: world.campaign } as never) : null),
        readProgress: async (id) => stored.get(id) ?? emptyProgress(),
        writeProgress: async (id, p) => void stored.set(id, p),
      }),
      sceneElement: () => world.scene,
    });
    let seen = emptyProgress();
    tracker.subscribe((p) => (seen = p));
    const registry = createRegistry(() => ({ isGM: true }));
    for (const c of storyPointCommands(tracker, () => wc)) registry.register(c);
    return { wc, world, stored, tracker, registry, seen: () => seen };
  }

  it('keeps Found and visited per Campaign', async () => {
    const { registry, tracker, world, seen, stored } = await setup();
    await registry.run('clue.setFound', { id: 'c1' });
    await registry.run('storyPoint.setCurrent', { id: 'corpse' });
    expect(seen()).toEqual({ clues: ['c1'], visited: ['corpse'], current: 'corpse' });
    world.campaign = 'b';
    await tracker.refresh();
    expect(seen()).toEqual(emptyProgress());
    expect(stored.get('a')?.clues).toEqual(['c1']);
  });

  it('does not lose changes: queued ticks and another World', async () => {
    const { registry, stored } = await setup();
    stored.set('a', setFound(emptyProgress(), 'c5', true));
    await Promise.all(['c1', 'c2'].map((id) => registry.run('clue.setFound', { id })));
    expect(stored.get('a')?.clues).toEqual(['c1', 'c2', 'c5']);
  });

  it('follows the active Scene; one without a Story Point changes nothing', async () => {
    const { tracker, world, seen } = await setup();
    world.scene = 'corpse';
    await tracker.followScene();
    world.scene = 'brawl';
    await tracker.followScene();
    expect(seen()).toMatchObject({ current: 'corpse', visited: ['corpse'] });
  });

  it('refresh takes the Scene only while there is no current Story Point', async () => {
    const { tracker, world, registry, seen } = await setup();
    world.scene = 'corpse';
    await tracker.refresh();
    expect(seen().current).toBe('corpse');
    await registry.run('storyPoint.setCurrent', { id: 'cave' });
    await tracker.refresh();
    expect(seen().current).toBe('cave');
  });

  it('is unavailable under main, and never written there', async () => {
    const { tracker, world, registry, stored } = await setup();
    world.campaign = null;
    world.scene = 'corpse';
    expect(registry.isAvailable('clue.setFound')).toBe(false);
    expect(registry.isAvailable('storyPoint.mark')).toBe(true);
    await tracker.followScene();
    await tracker.refresh();
    expect(stored.size).toBe(0);
  });

  it('rejects what is no Clue or no Story Point', async () => {
    const { registry } = await setup();
    await expect(registry.run('clue.setFound', { id: 'p1' })).rejects.toThrow(/no Clue/);
    await expect(registry.run('storyPoint.setCurrent', { id: 'harbour' })).rejects.toThrow(
      /no Story Point/,
    );
  });

  it('storyPoint.mark marks and unmarks, never a Player Character', async () => {
    const { registry, wc } = await setup();
    await registry.run('storyPoint.mark', { ids: ['harbour', 'hero'] });
    expect(readElement(wc.get('harbour'))?.storyPoint).toBe(true);
    expect(readElement(wc.get('hero'))?.storyPoint).toBeUndefined();
    await registry.run('storyPoint.mark', { ids: ['harbour'], marked: false });
    expect(wc.get('harbour')?.data).not.toHaveProperty('storyPoint');
  });
});
