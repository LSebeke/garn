/**
 * Story Points view against real Foundry (docs/spec/story-points.md): Found and Reveal are
 * separate, the state follows, and the window opens from the scene controls' command.
 */
import type { Page } from '@playwright/test';
import { ensureAdventure } from './adventure';
import { expect, test } from './fixtures';

const api = <T = unknown>(page: Page, name: string, args: object = {}) =>
  page.evaluate(([n, a]) => game.modules?.get('garn')?.api?.run(n, a), [
    name,
    args,
  ] as const) as Promise<T>;

test('Story Points: current, Clue Found without a Reveal, known', async ({ gm }) => {
  await ensureAdventure(gm);
  const create = async (cls: string, name: string, x: number) =>
    (await api<{ id: string }>(gm, 'element.create', { class: cls, name, at: { x, y: 0 } })).id;
  const corpse = await create('event', 'Leiche im Hafen', 0);
  const cave = await create('location', 'Schmugglerhöhle', 400);
  const { id: clue } = await api<{ id: string }>(gm, 'connection.create', {
    from: corpse,
    to: cave,
    type: 'clue',
    label: 'Salzkruste',
  });
  await api(gm, 'storyPoint.mark', { ids: [corpse, cave] });
  await api(gm, 'storyPoint.open');

  const view = gm.locator('[data-garn-story-points]');
  const row = (id: string) => view.locator(`li[data-garn-story-point="${id}"]`);
  await row(corpse).locator('[data-garn-story-point-go]').click();
  await expect(row(corpse)).toHaveAttribute('data-garn-story-point-state', 'current');
  await expect(row(cave).locator('[data-garn-story-point-missed]')).toBeVisible();

  const line = view.locator(`[data-garn-clue="${clue}"]`);
  await line.locator('input').check();
  await expect(row(cave)).toHaveAttribute('data-garn-story-point-state', 'known');
  await expect(line.locator('[data-garn-eye]')).toHaveAttribute('data-garn-eye', 'off');
});
