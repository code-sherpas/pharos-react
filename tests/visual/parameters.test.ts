import { describe, expect, it } from 'vitest';
import { planVisualCapture, referenceName } from './parameters';

const STORY = 'components-dialog--compact';

describe('planVisualCapture', () => {
  it('captures a story that says nothing on the base screen', () => {
    expect(planVisualCapture(STORY, undefined)).toEqual({
      kind: 'capture',
      modes: [['base', { width: 1200 }]],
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
    });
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
});

describe('referenceName', () => {
  it('names a reference by story and mode, with nothing about browser or system', () => {
    expect(referenceName(STORY, 'phone')).toBe('components-dialog__compact__phone');
  });
});
