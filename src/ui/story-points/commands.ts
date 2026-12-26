/** `storyPoint.open` (docs/spec/story-points.md). The window is a lazy chunk. */
import type { Command } from '../../core/commands/registry';
import type { StoryPointsContext } from './context';

export function storyPointUiCommands(getContext: () => StoryPointsContext): Command[] {
  return [
    {
      name: 'storyPoint.open',
      title: 'GARN.Commands.storyPoint.open',
      available: (ctx) => ctx.isGM,
      async run() {
        const ctx = getContext();
        const { openStoryPointsWindow } = await import('./StoryPointsWindow');
        await openStoryPointsWindow(ctx);
        // Progress may have changed in another World of the Campaign. None without a Canon.
        await ctx.tracker.refresh().catch((error: unknown) => console.error(error));
      },
    },
  ];
}
