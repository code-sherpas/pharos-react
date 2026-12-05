// What the capture hook (tests/visual/capture-stories.ts, in the browser)
// tells the visual reporter (tests/visual/reporter.ts, in Node) about each
// story, through Vitest's test artifacts: the only channel that crosses from
// the test page to the reporter with the test it belongs to.
import type { TestArtifactBase } from 'vitest';

/**
 * One mode of a story whose capture failed: it differed from its reference,
 * had no reference, or could not be captured at all. `message` is the
 * failure, as Vitest reported it.
 */
export interface VisualFailureArtifact extends TestArtifactBase {
  readonly type: 'pharos-visual:failure';
  readonly reference: string;
  readonly storyId: string;
  readonly mode: string;
  readonly message: string;
}

const failureKey = Symbol('pharos-visual:failure');

declare module 'vitest' {
  interface TestArtifactRegistry {
    [failureKey]: VisualFailureArtifact;
  }
}
