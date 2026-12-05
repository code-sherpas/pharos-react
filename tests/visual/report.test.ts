import { describe, expect, it } from 'vitest';
import { summaryMarkdown, type VisualFailure } from './report';

const BUTTON_DIFFERENCE: VisualFailure = {
  reference: 'components-button__primary__base',
  storyId: 'components-button--primary',
  mode: 'base',
  // As Vitest reports it, colours included.
  message:
    '\u001b[2mexpect(\u001b[22m\u001b[31melement\u001b[39m\u001b[2m).\u001b[22mtoMatchScreenshot\u001b[2m()\u001b[22m\n\nScreenshot does not match the stored reference.\n4209 pixels (ratio 0.38) differ.\n\nReference screenshot:\n  tests/visual/references/components-button__primary__base.png\n\nActual screenshot:\n  .vitest-attachments/visual/components-button__primary__base-actual.png',
  images: { actual: true, reference: true, diff: true },
};

function summary(overrides: Partial<Parameters<typeof summaryMarkdown>[0]>): string {
  return summaryMarkdown({
    failures: [],
    artifactName: 'visual-differences',
    label: 'update-visual-references',
    ...overrides,
  });
}

describe('summaryMarkdown', () => {
  it('says nothing when every story matches', () => {
    expect(summary({})).toBe('');
  });

  it('lists each story and mode that differs, with what happened and the images it left', () => {
    const text = summary({ failures: [BUTTON_DIFFERENCE] });
    expect(text).toContain('### 1 visual difference');
    expect(text).toContain(
      '| `components-button--primary` | base | Screenshot does not match the stored reference. 4209 pixels (ratio 0.38) differ. | actual, reference, diff |',
    );
    expect(text).toContain('`visual-differences` artifact');
    expect(text).toContain('`update-visual-references` label');
  });

  it('says which images a story without a reference left', () => {
    const text = summary({
      failures: [
        {
          ...BUTTON_DIFFERENCE,
          message: 'No existing reference screenshot found.',
          images: { actual: true, reference: false, diff: false },
        },
      ],
    });
    expect(text).toContain('| No existing reference screenshot found. | actual |');
  });
});
