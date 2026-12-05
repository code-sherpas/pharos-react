// The `visual` parameter a story (or its meta, or the preview) declares to say
// how the visual tests capture it. Read by tests/visual/capture-stories.ts.
//
//   parameters: { visual: { modes: { mobile: { width: 375 } } } }
//   parameters: { visual: { disable: true } }
//
// The shape is meant to grow: a mode will also be able to ask for reduced
// motion or right-to-left, and the parameter for hover / focus `states`, a
// per-story `threshold` and elements to `ignore`. Until each lands, a key the
// harness does not know fails the story, so a typo never silently captures
// the wrong thing.

/** One variant a story is captured in. Every mode renders the story from scratch. */
export interface VisualMode {
  /** Width of the screen, in CSS pixels. The height stays at the base screen's. */
  readonly width: number;
}

export interface VisualParameters {
  /** `true` and the story has no reference capture at all. */
  readonly disable?: boolean;
  /**
   * The modes to capture, by a name that becomes part of the reference file
   * name. Replaces the default (`{ base: { width: 1200 } }`) instead of adding
   * to it, as Chromatic's `viewports` did.
   */
  readonly modes?: Readonly<Record<string, VisualMode>>;
}

/** The base screen every story is captured on unless a mode says otherwise. */
export const BASE_SCREEN = { width: 1200, height: 900 } as const;

export const DEFAULT_MODES: Readonly<Record<string, VisualMode>> = {
  base: { width: BASE_SCREEN.width },
};

const KNOWN_PARAMETER_KEYS = new Set(['disable', 'modes']);
const KNOWN_MODE_KEYS = new Set(['width']);
const MODE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** What a story asked for, once checked: either nothing, or the modes to capture. */
export type VisualPlan =
  | { readonly kind: 'disabled' }
  | { readonly kind: 'capture'; readonly modes: ReadonlyArray<[string, VisualMode]> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function unknownKeys(value: Record<string, unknown>, known: Set<string>): string[] {
  return Object.keys(value).filter((key) => !known.has(key));
}

function readMode(storyId: string, name: string, value: unknown): VisualMode {
  if (!MODE_NAME.test(name)) {
    throw new Error(
      `${storyId}: visual mode name "${name}" must be lowercase words joined by "-" (it becomes part of a file name).`,
    );
  }
  if (!isRecord(value)) {
    throw new Error(`${storyId}: visual mode "${name}" must be an object like { width: 375 }.`);
  }
  const extra = unknownKeys(value, KNOWN_MODE_KEYS);
  if (extra.length > 0) {
    throw new Error(`${storyId}: visual mode "${name}" has unknown keys: ${extra.join(', ')}.`);
  }
  const { width } = value;
  if (typeof width !== 'number' || !Number.isInteger(width) || width < 1) {
    throw new Error(`${storyId}: visual mode "${name}" needs a whole positive \`width\`.`);
  }
  return { width };
}

/**
 * Turns a story's `parameters.visual` into what to capture. Throws — failing
 * that story's test — when the parameter is malformed: a story is a test, and
 * a test with an unreadable configuration must not pass.
 */
export function planVisualCapture(storyId: string, parameter: unknown): VisualPlan {
  if (parameter === undefined) {
    return { kind: 'capture', modes: Object.entries(DEFAULT_MODES) };
  }
  if (!isRecord(parameter)) {
    throw new Error(`${storyId}: parameters.visual must be an object.`);
  }
  const extra = unknownKeys(parameter, KNOWN_PARAMETER_KEYS);
  if (extra.length > 0) {
    throw new Error(`${storyId}: parameters.visual has unknown keys: ${extra.join(', ')}.`);
  }
  if (parameter.disable === true) {
    return { kind: 'disabled' };
  }
  if (parameter.disable !== undefined && parameter.disable !== false) {
    throw new Error(`${storyId}: parameters.visual.disable must be a boolean.`);
  }
  if (parameter.modes === undefined) {
    return { kind: 'capture', modes: Object.entries(DEFAULT_MODES) };
  }
  if (!isRecord(parameter.modes) || Object.keys(parameter.modes).length === 0) {
    throw new Error(`${storyId}: parameters.visual.modes must name at least one mode.`);
  }
  const modes = Object.entries(parameter.modes).map(function checkMode([name, value]) {
    return [name, readMode(storyId, name, value)] as [string, VisualMode];
  });
  return { kind: 'capture', modes };
}

/**
 * The reference file name, without extension: story and mode, never browser or
 * system. Vitest keeps only word characters and single dashes in a name, so
 * the fields are joined with `__`, which no story id or mode name contains:
 * `components-button--primary` in mode `base` → `components-button__primary__base`.
 */
export function referenceName(storyId: string, mode: string): string {
  return `${storyId.replace('--', '__')}__${mode}`;
}
