/** Story Point and Clue commands (docs/spec/story-points.md). GM only. */
import type { Command } from '../commands/registry';
import { readElement } from '../elements/element';
import type { WorkingCopy } from '../working-copy';
import { canBeStoryPoint } from './story-points';
import type { Tracker } from './tracker';

export function storyPointCommands(tracker: Tracker, workingCopy: () => WorkingCopy): Command[] {
  const tracking = (ctx: { isGM: boolean }) => ctx.isGM && tracker.available();
  return [
    {
      name: 'storyPoint.mark',
      title: 'GARN.Commands.storyPoint.mark',
      available: (ctx) => ctx.isGM,
      /** Player Characters (and non-elements) among `ids` are skipped. */
      async run({ ids, marked = true }: { ids: string[]; marked?: boolean }) {
        const wc = workingCopy();
        const changed = ids.flatMap((id) => {
          const record = wc.get(id);
          const el = readElement(record);
          if (!record || !el || !canBeStoryPoint(el.class) || !!el.storyPoint === marked) return [];
          const data = { ...record.data };
          if (marked) data.storyPoint = true;
          else delete data.storyPoint;
          return [{ ...record, data }];
        });
        if (changed.length) await wc.set(changed);
      },
    },
    {
      name: 'storyPoint.setCurrent',
      title: 'GARN.Commands.storyPoint.setCurrent',
      available: tracking,
      run: ({ id }: { id: string }) => tracker.setCurrent(id),
    },
    {
      name: 'storyPoint.setVisited',
      title: 'GARN.Commands.storyPoint.setVisited',
      available: tracking,
      run: ({ id, visited = true }: { id: string; visited?: boolean }) =>
        tracker.setVisited(id, visited),
    },
    {
      name: 'clue.setFound',
      title: 'GARN.Commands.clue.setFound',
      available: tracking,
      run: ({ id, found = true }: { id: string; found?: boolean }) => tracker.setFound(id, found),
    },
  ];
}
