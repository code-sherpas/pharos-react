import { describe, expect, it } from 'vitest';
import { planVisualCapture, plannedCaptures, referenceEngine, referenceName } from './parameters';

const STORY = 'components-dialog--compact';

describe('planVisualCapture', () => {
  it('captures a story that says nothing on the base screen, with no states', () => {
    expect(planVisualCapture(STORY, undefined)).toEqual({
      kind: 'capture',
      modes: [['base', { width: 1200 }]],
      states: [],
      ignore: [],
    });
  });

  it('captures nothing for a story that disables its capture', () => {
    expect(planVisualCapture(STORY, { disable: true })).toEqual({ kind: 'disabled' });
  });

  it('captures only the modes a story declares, in its order', () => {
    expect(
      planVisualCapture(STORY, { modes: { phone: { width: 375 }, 'small-phone': { width: 320 } } }),
    ).toEqual({
      kind: 'capture',
      modes: [
        ['phone', { width: 375 }],
        ['small-phone', { width: 320 }],
      ],
      states: [],
      ignore: [],
    });
  });

  it('keeps a mode that asks for reduced motion', () => {
    const plan = planVisualCapture(STORY, {
      modes: { base: { width: 1200 }, 'reduced-motion': { width: 1200, reducedMotion: true } },
    });
    expect(plan.kind === 'capture' && plan.modes).toEqual([
      ['base', { width: 1200 }],
      ['reduced-motion', { width: 1200, reducedMotion: true }],
    ]);
  });

  it('refuses a reducedMotion that is not a boolean', () => {
    expect(() =>
      planVisualCapture(STORY, { modes: { calm: { width: 1200, reducedMotion: 'reduce' } } }),
    ).toThrow('`reducedMotion` that is not a boolean');
  });

  it('keeps a mode that reads right to left', () => {
    const plan = planVisualCapture(STORY, {
      modes: { base: { width: 1200 }, rtl: { width: 1200, direction: 'rtl' } },
    });
    expect(plan.kind === 'capture' && plan.modes).toEqual([
      ['base', { width: 1200 }],
      ['rtl', { width: 1200, direction: 'rtl' }],
    ]);
  });

  it('refuses a direction other than ltr or rtl', () => {
    expect(() =>
      planVisualCapture(STORY, { modes: { rtl: { width: 1200, direction: 'right' } } }),
    ).toThrow('`direction` of "ltr" or "rtl"');
  });

  it('keeps a mode with the areas a phone’s system takes', () => {
    const plan = planVisualCapture(STORY, {
      modes: { iphone: { width: 390, safeArea: { top: 59, right: 0, bottom: 34, left: 0 } } },
    });
    expect(plan.kind === 'capture' && plan.modes).toEqual([
      ['iphone', { width: 390, safeArea: { top: 59, right: 0, bottom: 34, left: 0 } }],
    ]);
  });

  it('refuses a safeArea that leaves out an edge or names another', () => {
    expect(() =>
      planVisualCapture(STORY, {
        modes: { iphone: { width: 390, safeArea: { top: 59, bottom: 34 } } },
      }),
    ).toThrow('every edge, and nothing else');
    expect(() =>
      planVisualCapture(STORY, {
        modes: {
          iphone: { width: 390, safeArea: { top: 59, right: 0, bottom: 34, left: 0, notch: 1 } },
        },
      }),
    ).toThrow('every edge, and nothing else');
  });

  it('refuses a safeArea edge that is not a whole number of pixels, 0 or more', () => {
    expect(() =>
      planVisualCapture(STORY, {
        modes: { iphone: { width: 390, safeArea: { top: -1, right: 0, bottom: 34, left: 0 } } },
      }),
    ).toThrow('whole pixels, 0 or more (top is -1)');
    expect(() =>
      planVisualCapture(STORY, { modes: { iphone: { width: 390, safeArea: 34 } } }),
    ).toThrow('needs a `safeArea` like');
  });

  it('keeps the states a story asks for and the element it names for them', () => {
    expect(planVisualCapture(STORY, { states: ['hover', 'focus'], target: 'input' })).toEqual({
      kind: 'capture',
      modes: [['base', { width: 1200 }]],
      states: ['hover', 'focus'],
      target: 'input',
      ignore: [],
    });
  });

  it('keeps a threshold of its own and the elements it leaves out of the comparison', () => {
    expect(planVisualCapture(STORY, { threshold: 0.05, ignore: ['[data-clock]'] })).toEqual({
      kind: 'capture',
      modes: [['base', { width: 1200 }]],
      states: [],
      threshold: 0.05,
      ignore: ['[data-clock]'],
    });
  });

  it('refuses a threshold outside 0 to 1, or that is not a number', () => {
    expect(() => planVisualCapture(STORY, { threshold: 1.5 })).toThrow('from 0 to 1');
    expect(() => planVisualCapture(STORY, { threshold: -0.1 })).toThrow('from 0 to 1');
    expect(() => planVisualCapture(STORY, { threshold: '0.1' })).toThrow('from 0 to 1');
  });

  it('refuses an ignore that is not a list of selectors', () => {
    expect(() => planVisualCapture(STORY, { ignore: [] })).toThrow('at least one CSS selector');
    expect(() => planVisualCapture(STORY, { ignore: '.clock' })).toThrow(
      'at least one CSS selector',
    );
    expect(() => planVisualCapture(STORY, { ignore: ['.clock', ' '] })).toThrow(
      'at least one CSS selector',
    );
  });

  it('refuses a key it does not know, so a typo cannot pass silently', () => {
    expect(() => planVisualCapture(STORY, { mode: { phone: { width: 375 } } })).toThrow(
      'unknown keys: mode',
    );
    expect(() => planVisualCapture(STORY, { modes: { phone: { widht: 375 } } })).toThrow(
      'unknown keys: widht',
    );
  });

  it('refuses a mode without a whole positive width', () => {
    expect(() => planVisualCapture(STORY, { modes: { phone: { width: 37.5 } } })).toThrow(
      'whole positive `width`',
    );
    expect(() => planVisualCapture(STORY, { modes: { phone: {} } })).toThrow(
      'whole positive `width`',
    );
  });

  it('refuses a mode name that cannot be part of a file name', () => {
    expect(() => planVisualCapture(STORY, { modes: { 'Phone 375': { width: 375 } } })).toThrow(
      'lowercase words',
    );
  });

  it('refuses an empty set of modes and a disable that is not a boolean', () => {
    expect(() => planVisualCapture(STORY, { modes: {} })).toThrow('at least one mode');
    expect(() => planVisualCapture(STORY, { disable: 'yes' })).toThrow('must be a boolean');
  });

  it('refuses states it does not know, an empty or repeated list, and a lone state', () => {
    expect(() => planVisualCapture(STORY, { states: ['active'] })).toThrow(
      'unknown states: active',
    );
    expect(() => planVisualCapture(STORY, { states: [] })).toThrow('at least one of');
    expect(() => planVisualCapture(STORY, { states: 'hover' })).toThrow('at least one of');
    expect(() => planVisualCapture(STORY, { states: ['hover', 'hover'] })).toThrow('twice');
  });

  it('refuses a target that is not a selector, or that has no state to apply', () => {
    expect(() => planVisualCapture(STORY, { states: ['focus'], target: '' })).toThrow(
      'must be a CSS selector',
    );
    expect(() => planVisualCapture(STORY, { states: ['focus'], target: 3 })).toThrow(
      'must be a CSS selector',
    );
    expect(() => planVisualCapture(STORY, { target: 'button' })).toThrow('none are listed');
  });
});

describe('plannedCaptures', () => {
  it('expects one reference per mode, and one more per state in every mode', () => {
    const plan = planVisualCapture(STORY, {
      modes: { base: { width: 1200 }, phone: { width: 375 } },
      states: ['hover', 'focus'],
    });
    expect(plannedCaptures(STORY, plan, 'webkit').map((capture) => capture.reference)).toEqual([
      'components-dialog__compact__base__webkit',
      'components-dialog__compact__base__hover__webkit',
      'components-dialog__compact__base__focus__webkit',
      'components-dialog__compact__phone__webkit',
      'components-dialog__compact__phone__hover__webkit',
      'components-dialog__compact__phone__focus__webkit',
    ]);
  });

  it('expects each engine to be compared with its own references', () => {
    const plan = planVisualCapture(STORY, undefined);
    expect(
      (['chromium', 'webkit', 'firefox'] as const).map(
        (engine) => plannedCaptures(STORY, plan, engine)[0]?.reference,
      ),
    ).toEqual([
      'components-dialog__compact__base__chromium',
      'components-dialog__compact__base__webkit',
      'components-dialog__compact__base__firefox',
    ]);
  });

  it('captures a mode with safe areas in Chromium only, the one engine that can emulate them', () => {
    const plan = planVisualCapture(STORY, {
      modes: {
        base: { width: 1200 },
        iphone: { width: 390, safeArea: { top: 59, right: 0, bottom: 34, left: 0 } },
      },
    });
    expect(plannedCaptures(STORY, plan, 'chromium').map((capture) => capture.mode)).toEqual([
      'base',
      'iphone',
    ]);
    expect(plannedCaptures(STORY, plan, 'webkit').map((capture) => capture.mode)).toEqual(['base']);
    expect(plannedCaptures(STORY, plan, 'firefox').map((capture) => capture.mode)).toEqual([
      'base',
    ]);
  });

  it('expects no reference from a story that disables its capture', () => {
    expect(plannedCaptures(STORY, { kind: 'disabled' }, 'chromium')).toEqual([]);
  });
});

describe('referenceName', () => {
  it('names a reference by story, mode and engine', () => {
    expect(referenceName(STORY, 'phone', 'firefox')).toBe(
      'components-dialog__compact__phone__firefox',
    );
  });

  it('adds the state after the mode, before the engine', () => {
    expect(referenceName(STORY, 'phone', 'chromium', 'focus')).toBe(
      'components-dialog__compact__phone__focus__chromium',
    );
  });
});

describe('referenceEngine', () => {
  it('reads the engine from the end of a reference name', () => {
    expect(referenceEngine('components-dialog__compact__phone__focus__webkit')).toBe('webkit');
  });

  it('finds no engine in a name that does not end in one', () => {
    expect(referenceEngine('components-dialog__compact__phone')).toBeUndefined();
    expect(referenceEngine('components-dialog__compact__safari')).toBeUndefined();
  });
});
