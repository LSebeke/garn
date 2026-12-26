import { describe, expect, it } from 'vitest';
import { addGarnSceneControl, type SceneControls } from './scene-controls';

const controls = (): SceneControls => ({
  notes: { tools: { select: { name: 'select', order: 0 } } },
});

describe('Garn scene-control button', () => {
  it('adds a button to the notes controls that opens the World Canvas', () => {
    const runs: string[] = [];
    const c = controls();
    addGarnSceneControl(c, { run: async (name) => void runs.push(name), isGM: false });

    const tool = c.notes?.tools?.['garn'];
    expect(tool).toMatchObject({ name: 'garn', button: true, visible: true, order: 1 });
    tool?.onChange?.(new Event('click'), true);
    expect(runs).toEqual(['canvas.open']);
  });

  it('is the same button for players: it runs canvas.open, which routes to the Player Canvas (§9)', () => {
    const runs: string[] = [];
    const c = controls();
    addGarnSceneControl(c, { run: async (name) => void runs.push(name), isGM: false });
    const tool = c.notes?.tools?.['garn'];
    expect(tool?.visible).toBe(true);
    tool?.onChange?.(new Event('click'), true);
    expect(runs).toEqual(['canvas.open']);
  });

  it('has a second button for the GM only: the Story Points view', () => {
    const runs: string[] = [];
    const run = async (name: string) => void runs.push(name);
    const [gm, player] = [controls(), controls()];
    addGarnSceneControl(gm, { run, isGM: true });
    addGarnSceneControl(player, { run, isGM: false });
    expect(player.notes?.tools?.['garnStoryPoints']?.visible).toBe(false);
    const tool = gm.notes?.tools?.['garnStoryPoints'];
    expect(tool).toMatchObject({ visible: true, order: 2 });
    tool?.onChange?.(new Event('click'), true);
    expect(runs).toEqual(['storyPoint.open']);
  });
});
