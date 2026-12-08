// The `visual` parameter a story (or its meta, or the preview) declares to say
// how the visual tests capture it. Read by tests/visual/capture-stories.ts.
//
//   parameters: { visual: { modes: { mobile: { width: 375 } } } }
//   parameters: { visual: { modes: {
//     base: { width: 1200 },
//     'reduced-motion': { width: 1200, reducedMotion: true },
//     rtl: { width: 1200, direction: 'rtl' },
//     iphone: { width: 390, safeArea: { top: 59, right: 0, bottom: 34, left: 0 } },
//   } } }
//   parameters: { visual: { states: ['hover', 'focus'] } }
//   parameters: { visual: { threshold: 0.05, ignore: ['[data-clock]'] } }
//   parameters: { visual: { disable: true } }
//
// A key the harness does not know fails the story, so a typo never silently
// captures the wrong thing.

/**
 * The browser engines every story is captured in, each compared with its own
 * references: Chromium (Chrome, Edge, Chrome on Android), WebKit (Safari, and
 * every browser on iOS) and Gecko (Firefox).
 */
export const VISUAL_ENGINES = ['chromium', 'webkit', 'firefox'] as const;

export type VisualEngine = (typeof VISUAL_ENGINES)[number];

export function isVisualEngine(value: unknown): value is VisualEngine {
  return VISUAL_ENGINES.includes(value as VisualEngine);
}

/** One variant a story is captured in. Every mode renders the story from scratch. */
export interface VisualMode {
  /** Width of the screen, in CSS pixels. The height stays at the base screen's. */
  readonly width: number;
  /**
   * `true` captures with the browser reporting `prefers-reduced-motion:
   * reduce`. Animations are frozen in every capture anyway, so what this
   * guards is how the component looks when it honours the preference.
   */
  readonly reducedMotion?: boolean;
  /** `'rtl'` captures with `dir="rtl"` on the document, as a right-to-left page has it. */
  readonly direction?: 'ltr' | 'rtl';
  /**
   * The areas of the screen the system takes, in CSS pixels — an iPhone's
   * island at the top and home bar at the bottom — as
   * `env(safe-area-inset-*)` reports them to an app that fills the screen.
   * Without it they are all 0. Only Chromium can be made to report them (a
   * DevTools override), so a mode with safe areas is captured in Chromium
   * only, and has no reference in the other engines.
   */
  readonly safeArea?: SafeArea;
}

/** What `env(safe-area-inset-*)` reports on each edge, in CSS pixels. */
export interface SafeArea {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

const SAFE_AREA_EDGES = ['top', 'right', 'bottom', 'left'] as const;

/**
 * An interaction state captured on top of the story's own capture, in every
 * mode: `hover` puts the pointer over the target, `focus` gives it keyboard
 * focus (what `:focus-visible` matches).
 */
export type VisualState = 'hover' | 'focus';

export const VISUAL_STATES: readonly VisualState[] = ['hover', 'focus'];

export interface VisualParameters {
  /** `true` and the story has no reference capture at all. */
  readonly disable?: boolean;
  /**
   * The modes to capture, by a name that becomes part of the reference file
   * name. Replaces the default (`{ base: { width: 1200 } }`) instead of adding
   * to it, as Chromatic's `viewports` did.
   */
  readonly modes?: Readonly<Record<string, VisualMode>>;
  /**
   * Interaction states to capture as well, each its own reference in every
   * mode, each rendered from scratch. A story that names none gets none.
   */
  readonly states?: readonly VisualState[];
  /**
   * CSS selector of the element the states are applied to. By default, the
   * first element the story rendered that the keyboard can reach (document
   * order, `tabindex` ≥ 0, enabled, visible). Only with `states`.
   */
  readonly target?: string;
  /**
   * How far apart two colours may be before a pixel counts as different
   * (pixelmatch's YIQ distance, 0–1), for this story only, instead of
   * {@link DEFAULT_THRESHOLD}. Raising it lets real changes through: only for
   * a story whose rendering cannot be made stable otherwise.
   */
  readonly threshold?: number;
  /**
   * CSS selectors of elements left out of the comparison: their box is
   * painted over with one flat colour in every capture, so what they show may
   * change. Each must match at least one element. Their size and position
   * still count, as does everything else in the story.
   */
  readonly ignore?: readonly string[];
}

/**
 * The colour distance every story is compared with unless it sets its own
 * `threshold` (vitest.config.ts explains the number).
 */
export const DEFAULT_THRESHOLD = 0.01;

/** The base screen every story is captured on unless a mode says otherwise. */
export const BASE_SCREEN = { width: 1200, height: 900 } as const;

export const DEFAULT_MODES: Readonly<Record<string, VisualMode>> = {
  base: { width: BASE_SCREEN.width },
};

const KNOWN_PARAMETER_KEYS = new Set([
  'disable',
  'modes',
  'states',
  'target',
  'threshold',
  'ignore',
]);
const KNOWN_MODE_KEYS = new Set(['width', 'reducedMotion', 'direction', 'safeArea']);
const MODE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** What a story asked for, once checked: either nothing, or what to capture. */
export type VisualPlan =
  | { readonly kind: 'disabled' }
  | {
      readonly kind: 'capture';
      readonly modes: ReadonlyArray<[string, VisualMode]>;
      readonly states: readonly VisualState[];
      readonly target?: string;
      /** Only when the story sets its own. */
      readonly threshold?: number;
      readonly ignore: readonly string[];
    };

/** One reference a story is compared with: a mode, and maybe a state in it, in one engine. */
export interface VisualCapture {
  readonly reference: string;
  readonly engine: VisualEngine;
  readonly mode: string;
  readonly settings: VisualMode;
  /** `undefined` for the story as it renders, with no interaction. */
  readonly state?: VisualState;
}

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
  const { reducedMotion } = value;
  if (reducedMotion !== undefined && typeof reducedMotion !== 'boolean') {
    throw new Error(
      `${storyId}: visual mode "${name}" has a \`reducedMotion\` that is not a boolean.`,
    );
  }
  const { direction } = value;
  if (direction !== undefined && direction !== 'ltr' && direction !== 'rtl') {
    throw new Error(`${storyId}: visual mode "${name}" needs a \`direction\` of "ltr" or "rtl".`);
  }
  const safeArea = readSafeArea(storyId, name, value.safeArea);
  return {
    width,
    ...(reducedMotion === true ? { reducedMotion } : {}),
    ...(direction === 'rtl' ? { direction } : {}),
    ...(safeArea === undefined ? {} : { safeArea }),
  };
}

function readSafeArea(storyId: string, name: string, value: unknown): SafeArea | undefined {
  if (value === undefined) return undefined;
  const shape = `${storyId}: visual mode "${name}" needs a \`safeArea\` like { top: 59, right: 0, bottom: 34, left: 0 }`;
  if (!isRecord(value)) throw new Error(`${shape}.`);
  const keys = Object.keys(value);
  const wrong = keys.filter((key) => !(SAFE_AREA_EDGES as readonly string[]).includes(key));
  const missing = SAFE_AREA_EDGES.filter((edge) => !keys.includes(edge));
  if (wrong.length > 0 || missing.length > 0)
    throw new Error(`${shape}: every edge, and nothing else.`);
  for (const edge of SAFE_AREA_EDGES) {
    const inset = value[edge];
    if (typeof inset !== 'number' || !Number.isInteger(inset) || inset < 0) {
      throw new Error(`${shape}: whole pixels, 0 or more (${edge} is ${String(inset)}).`);
    }
  }
  return {
    top: value.top as number,
    right: value.right as number,
    bottom: value.bottom as number,
    left: value.left as number,
  };
}

/**
 * Turns a story's `parameters.visual` into what to capture. Throws — failing
 * that story's test — when the parameter is malformed: a story is a test, and
 * a test with an unreadable configuration must not pass.
 */
export function planVisualCapture(storyId: string, parameter: unknown): VisualPlan {
  if (parameter === undefined) {
    return { kind: 'capture', modes: Object.entries(DEFAULT_MODES), states: [], ignore: [] };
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
  const modes =
    parameter.modes === undefined
      ? Object.entries(DEFAULT_MODES)
      : readModes(storyId, parameter.modes);
  const states = readStates(storyId, parameter.states);
  const target = readTarget(storyId, parameter.target, states);
  const threshold = readThreshold(storyId, parameter.threshold);
  const ignore = readIgnore(storyId, parameter.ignore);
  return {
    kind: 'capture',
    modes,
    states,
    ...(target === undefined ? {} : { target }),
    ...(threshold === undefined ? {} : { threshold }),
    ignore,
  };
}

function readThreshold(storyId: string, value: unknown): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`${storyId}: parameters.visual.threshold must be a number from 0 to 1.`);
  }
  return value;
}

function readIgnore(storyId: string, value: unknown): string[] {
  if (value === undefined) return [];
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    !value.every((selector) => typeof selector === 'string' && selector.trim().length > 0)
  ) {
    throw new Error(`${storyId}: parameters.visual.ignore must list at least one CSS selector.`);
  }
  return value as string[];
}

function readModes(storyId: string, value: unknown): Array<[string, VisualMode]> {
  if (!isRecord(value) || Object.keys(value).length === 0) {
    throw new Error(`${storyId}: parameters.visual.modes must name at least one mode.`);
  }
  return Object.entries(value).map(function checkMode([name, mode]) {
    return [name, readMode(storyId, name, mode)] as [string, VisualMode];
  });
}

function isVisualState(value: unknown): value is VisualState {
  return VISUAL_STATES.includes(value as VisualState);
}

function readStates(storyId: string, value: unknown): VisualState[] {
  if (value === undefined) return [];
  const allowed = VISUAL_STATES.map((state) => `"${state}"`).join(', ');
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`${storyId}: parameters.visual.states must list at least one of ${allowed}.`);
  }
  const unknown = value.filter((state) => !isVisualState(state));
  if (unknown.length > 0) {
    throw new Error(
      `${storyId}: parameters.visual.states has unknown states: ${unknown.map(String).join(', ')} (allowed: ${allowed}).`,
    );
  }
  if (new Set(value).size !== value.length) {
    throw new Error(`${storyId}: parameters.visual.states names a state twice.`);
  }
  return value as VisualState[];
}

function readTarget(
  storyId: string,
  value: unknown,
  states: readonly VisualState[],
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${storyId}: parameters.visual.target must be a CSS selector.`);
  }
  if (states.length === 0) {
    throw new Error(
      `${storyId}: parameters.visual.target only applies to \`states\`, and none are listed.`,
    );
  }
  return value;
}

/**
 * Whether an engine can render a mode as the mode asks: the safe areas can
 * only be emulated in Chromium (tests/visual/commands.ts), so a mode that
 * declares them is not captured anywhere else.
 */
export function modeRunsIn(settings: VisualMode, engine: VisualEngine): boolean {
  return settings.safeArea === undefined || engine === 'chromium';
}

/** Every reference a plan expects in an engine, in the order they are captured. */
export function plannedCaptures(
  storyId: string,
  plan: VisualPlan,
  engine: VisualEngine,
): VisualCapture[] {
  if (plan.kind === 'disabled') return [];
  return plan.modes
    .filter(function runsInThisEngine([, settings]) {
      return modeRunsIn(settings, engine);
    })
    .flatMap(function capturesOfMode([mode, settings]) {
      return [undefined, ...plan.states].map(function capture(state): VisualCapture {
        return {
          reference: referenceName(storyId, mode, engine, state),
          engine,
          mode,
          settings,
          ...(state === undefined ? {} : { state }),
        };
      });
    });
}

/**
 * The reference file name, without extension: story, mode, state and engine.
 * Vitest keeps only word characters and single dashes in a name, so the
 * fields are joined with `__`, which no story id, mode name or state
 * contains: `components-button--primary` in mode `base` in Chromium →
 * `components-button__primary__base__chromium`, and hovered →
 * `…__base__hover__chromium`. The engine goes last, so each engine's
 * references are told apart by the end of the name.
 */
export function referenceName(
  storyId: string,
  mode: string,
  engine: VisualEngine,
  state?: VisualState,
): string {
  const name = `${storyId.replace('--', '__')}__${mode}`;
  return `${state === undefined ? name : `${name}__${state}`}__${engine}`;
}

/**
 * The engine a reference file belongs to, read from the end of its name, or
 * `undefined` for a name that ends in no engine (one no capture can expect).
 */
export function referenceEngine(reference: string): VisualEngine | undefined {
  return VISUAL_ENGINES.find(function endsWithEngine(engine) {
    return reference.endsWith(`__${engine}`);
  });
}
