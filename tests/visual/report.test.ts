import { describe, expect, it } from 'vitest';
import {
  checkOrphans,
  escapeCell,
  summaryMarkdown,
  type RunFacts,
  type VisualFailure,
} from './report';

const WHOLE_RUN: RunFacts = {
  wholeSuite: true,
  engines: ['chromium'],
  incomplete: false,
  testsWithoutPlan: [],
  planned: new Set([
    'components-button__primary__base__chromium',
    'components-dialog__open__phone__chromium',
  ]),
  referenceFiles: [
    'components-button__primary__base__chromium',
    'components-dialog__open__phone__chromium',
  ],
};

const BUTTON_DIFFERENCE: VisualFailure = {
  reference: 'components-button__primary__base__chromium',
  storyId: 'components-button--primary',
  engine: 'chromium',
  mode: 'base',
  // As Vitest reports it, colours included.
  message:
    '\u001b[2mexpect(\u001b[22m\u001b[31melement\u001b[39m\u001b[2m).\u001b[22mtoMatchScreenshot\u001b[2m()\u001b[22m\n\nScreenshot does not match the stored reference.\n4209 pixels (ratio 0.38) differ.\n\nReference screenshot:\n  tests/visual/references/components-button__primary__base.png\n\nActual screenshot:\n  .vitest-attachments/visual/components-button__primary__base-actual.png',
  images: { actual: true, reference: true, diff: true },
};

describe('checkOrphans', () => {
  it('finds no orphan when every reference has its story and mode', () => {
    expect(checkOrphans(WHOLE_RUN)).toEqual({ kind: 'checked', orphans: [] });
  });

  it('names the references no story or mode expects any more', () => {
    expect(
      checkOrphans({
        ...WHOLE_RUN,
        referenceFiles: [...WHOLE_RUN.referenceFiles, 'components-gone__story__base__chromium'],
      }),
    ).toEqual({ kind: 'checked', orphans: ['components-gone__story__base__chromium'] });
  });

  it("leaves another engine's references to that engine's run", () => {
    expect(
      checkOrphans({
        ...WHOLE_RUN,
        referenceFiles: [...WHOLE_RUN.referenceFiles, 'components-button__primary__base__webkit'],
      }),
    ).toEqual({ kind: 'checked', orphans: [] });
  });

  it('judges the references of every engine the run captured in', () => {
    expect(
      checkOrphans({
        ...WHOLE_RUN,
        engines: ['chromium', 'webkit', 'firefox'],
        referenceFiles: [
          ...WHOLE_RUN.referenceFiles,
          'components-gone__story__base__webkit',
          'components-gone__story__base__firefox',
        ],
      }),
    ).toEqual({
      kind: 'checked',
      orphans: ['components-gone__story__base__firefox', 'components-gone__story__base__webkit'],
    });
  });

  it('names a reference whose name ends in no engine as an orphan in any engine', () => {
    expect(
      checkOrphans({
        ...WHOLE_RUN,
        engines: ['firefox'],
        planned: new Set(),
        referenceFiles: [
          'components-button__primary__base',
          'components-button__primary__base__chromium',
        ],
      }),
    ).toEqual({ kind: 'checked', orphans: ['components-button__primary__base'] });
  });

  it('does not look for orphans in a run of part of the stories', () => {
    expect(
      checkOrphans({ ...WHOLE_RUN, wholeSuite: false, planned: new Set(), referenceFiles: ['x'] }),
    ).toMatchObject({ kind: 'not-checked' });
  });

  it('does not look for orphans when a stories file failed to load', () => {
    expect(checkOrphans({ ...WHOLE_RUN, incomplete: true })).toMatchObject({
      kind: 'not-checked',
    });
  });

  it('does not look for orphans when a story could not say which references it expects', () => {
    expect(checkOrphans({ ...WHOLE_RUN, testsWithoutPlan: ['Components/Button Primary'] })).toEqual(
      {
        kind: 'not-checked',
        reason:
          'these stories could not say which references they expect: Components/Button Primary',
      },
    );
  });
});

const NO_ORPHANS = { kind: 'checked', orphans: [] } as const;

function summary(overrides: Partial<Parameters<typeof summaryMarkdown>[0]>): string {
  return summaryMarkdown({
    failures: [],
    orphans: NO_ORPHANS,
    removedOrphans: [],
    updating: false,
    artifactName: (engine) => `visual-differences-${engine}`,
    label: 'update-visual-references',
    ...overrides,
  });
}

describe('escapeCell', () => {
  it('keeps a backslash, a pipe, a backtick and a line break inside one cell, as written', () => {
    expect(escapeCell('a\\|b `c`\nd')).toBe('a\\\\\\|b \\`c\\` d');
  });

  it('does not let a trailing backslash escape the cell border', () => {
    expect(escapeCell('ends with \\')).toBe('ends with \\\\');
  });
});

describe('summaryMarkdown', () => {
  it('says nothing when every story matches and nothing is orphaned', () => {
    expect(summary({})).toBe('');
  });

  it('lists each story and mode that differs, with what happened and the images it left', () => {
    const text = summary({ failures: [BUTTON_DIFFERENCE] });
    expect(text).toContain('### 1 visual difference');
    expect(text).toContain(
      '| `components-button--primary` | chromium | base | — | Screenshot does not match the stored reference. 4209 pixels (ratio 0.38) differ. | actual, reference, diff |',
    );
    expect(text).toContain('`visual-differences-chromium` artifact');
    expect(text).toContain('`update-visual-references` label');
  });

  it('names the interaction state of a capture that differs', () => {
    const text = summary({
      failures: [
        {
          ...BUTTON_DIFFERENCE,
          reference: 'components-button__primary__base__hover__chromium',
          state: 'hover',
        },
      ],
    });
    expect(text).toContain(
      '| `components-button--primary` | chromium | base | hover | Screenshot does not match',
    );
  });

  it('says in which engine each capture differs, and the artifact of each engine', () => {
    const text = summary({
      failures: [
        BUTTON_DIFFERENCE,
        {
          ...BUTTON_DIFFERENCE,
          reference: 'components-button__primary__base__firefox',
          engine: 'firefox',
        },
      ],
    });
    expect(text).toContain('### 2 visual differences');
    expect(text).toContain('| `components-button--primary` | firefox | base | — |');
    expect(text).toContain(
      'in the `visual-differences-chromium`, `visual-differences-firefox` artifacts',
    );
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

  it('names the orphan references so they can be deleted', () => {
    const text = summary({
      orphans: { kind: 'checked', orphans: ['components-gone__story__base'] },
    });
    expect(text).toContain('### 1 orphan reference');
    expect(text).toContain('- `tests/visual/references/components-gone__story__base.png`');
  });

  it('reports the orphans an update deleted instead of asking to delete them', () => {
    const text = summary({
      updating: true,
      orphans: { kind: 'checked', orphans: ['components-gone__story__base'] },
      removedOrphans: ['components-gone__story__base'],
    });
    expect(text).toContain('### 1 orphan reference deleted');
    expect(text).not.toContain('No story or mode captures these any more');
  });

  it('says an update of part of the stories left the orphans alone', () => {
    const text = summary({
      updating: true,
      orphans: { kind: 'not-checked', reason: 'only part of the stories ran' },
    });
    expect(text).toBe('Orphan references were not checked: only part of the stories ran.');
  });
});
