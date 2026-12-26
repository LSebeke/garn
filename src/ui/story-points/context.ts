/** What the Story Points window talks to (docs/spec/story-points.md). Built by `module.ts`. */
import type { Tracker } from '../../core/story-points';
import type { DetailContext } from '../detail/context';

export interface StoryPointsContext extends DetailContext {
  tracker: Pick<Tracker, 'subscribe' | 'refresh'>;
}
