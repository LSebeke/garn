import { describe, expect, it } from 'vitest';
import {
  emptyProgress,
  joinProgress,
  parseProgress,
  serializeProgress,
  setCurrent,
  setFound,
  setVisited,
} from './progress';

describe('Progress', () => {
  it('ticks and un-ticks; the current Story Point counts as visited', () => {
    let p = setCurrent(setFound(setFound(emptyProgress(), 'b', true), 'a', true), 'inn');
    expect(p).toEqual({ clues: ['a', 'b'], visited: ['inn'], current: 'inn' });
    p = setVisited(setFound(p, 'a', false), 'inn', false);
    expect(p).toEqual({ clues: ['b'], visited: [], current: 'inn' });
  });

  it('joins as a union and keeps the target where it is', () => {
    const target = setCurrent(setFound(emptyProgress(), 'a', true), 'inn');
    const source = setCurrent(setFound(emptyProgress(), 'b', true), 'cave');
    expect(joinProgress(target, source)).toEqual({
      clues: ['a', 'b'],
      visited: ['cave', 'inn'],
      current: 'inn',
    });
  });

  it('round-trips, and drops junk', () => {
    const p = setCurrent(setFound(emptyProgress(), 'a', true), 'inn');
    expect(parseProgress(serializeProgress(p))).toEqual(p);
    expect(parseProgress(null)).toEqual(emptyProgress());
    expect(parseProgress({ clues: ['a', 1, 'a'], visited: 'x', current: 3 })).toEqual({
      clues: ['a'],
      visited: [],
    });
  });
});
