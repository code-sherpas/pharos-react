// What the capture hook (tests/visual/capture-stories.ts, in the browser)
// tells the visual reporter (tests/visual/reporter.ts, in Node) about each
// story, through Vitest's test artifacts: the only channel that crosses from
// the test page to the reporter with the test it belongs to.
import type { TestArtifactBase } from 'vitest';
import type { VisualEngine } from './parameters';

/**
 * The references a story's test expects in the engine it ran in: one per
 * mode that engine can render, and one per state in each mode, none when the
 * story disables its capture. Recorded for every story whose `visual` parameter
 * could be read, even when its test failed, so the reporter knows every
 * reference that still has a story and can name the rest as orphans.
 */
export interface VisualPlanArtifact extends TestArtifactBase {
  readonly type: 'pharos-visual:plan';
  readonly references: readonly string[];
}

/**
 * One capture of a story — a mode, and maybe an interaction state in it, in
 * one engine — that failed: it differed from its reference, had no reference, or could not be
 * captured at all. `message` is the failure, as Vitest reported it.
 */
export interface VisualFailureArtifact extends TestArtifactBase {
  readonly type: 'pharos-visual:failure';
  readonly reference: string;
  readonly storyId: string;
  readonly engine: VisualEngine;
  readonly mode: string;
  readonly state?: string;
  readonly message: string;
}

const planKey = Symbol('pharos-visual:plan');
const failureKey = Symbol('pharos-visual:failure');

declare module 'vitest' {
  interface TestArtifactRegistry {
    [planKey]: VisualPlanArtifact;
    [failureKey]: VisualFailureArtifact;
  }
}
