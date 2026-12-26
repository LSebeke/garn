/**
 * Garn's scene-control button (v14 `getSceneControlButtons` record shape). One button for
 * everyone: `canvas.open` opens the World Canvas for a GM, the Player Canvas for a player (§9).
 * A second one, GM only, opens the Story Points view (docs/spec/story-points.md).
 */

export interface SceneControlTool {
  name: string;
  order: number;
  title?: string;
  icon?: string;
  button?: boolean;
  visible?: boolean;
  onChange?: (event: Event, active: boolean) => void;
}

export type SceneControls = Record<string, { tools?: Record<string, SceneControlTool> }>;

export function addGarnSceneControl(
  controls: SceneControls,
  { run, isGM }: { run: (command: string) => Promise<unknown>; isGM: boolean },
): void {
  const notes = controls['notes'];
  if (!notes) return;
  const tools = (notes.tools ??= {});
  tools['garn'] = {
    name: 'garn',
    title: 'GARN.Commands.canvas.open',
    icon: 'fa-solid fa-diagram-project',
    order: Object.keys(tools).length,
    button: true,
    visible: true,
    onChange: () => void run('canvas.open').catch((error: unknown) => console.error(error)),
  };
  tools['garnStoryPoints'] = {
    name: 'garnStoryPoints',
    title: 'GARN.Commands.storyPoint.open',
    icon: 'fa-solid fa-flag',
    order: Object.keys(tools).length,
    button: true,
    visible: isGM,
    onChange: () => void run('storyPoint.open').catch((error: unknown) => console.error(error)),
  };
}
