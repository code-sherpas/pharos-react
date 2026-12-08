// The decisions of the visual reporter (tests/visual/reporter.ts), kept free of
// the file system and of Vitest so they can be unit tested: which references
// are orphans, whether a run can tell, and what the check's summary says.
import { referenceEngine, type VisualEngine } from './parameters';

/** A story's capture (a mode, maybe a state in it) that failed, as the capture hook recorded it. */
export interface VisualFailure {
  readonly reference: string;
  readonly storyId: string;
  /** The engine whose capture differs from that engine's reference. */
  readonly engine: VisualEngine;
  readonly mode: string;
  /** The interaction state captured (`hover`, `focus`), if any. */
  readonly state?: string;
  readonly message: string;
  /** Which of the three images the run left for it. */
  readonly images: {
    readonly actual: boolean;
    readonly reference: boolean;
    readonly diff: boolean;
  };
}

/** What a run says about the references that have no story any more. */
export type OrphanCheck =
  | { readonly kind: 'checked'; readonly orphans: readonly string[] }
  | { readonly kind: 'not-checked'; readonly reason: string };

export interface RunFacts {
  /** The run covered every story file, with no filter. */
  readonly wholeSuite: boolean;
  /** The engines the stories were captured in by this run. */
  readonly engines: readonly VisualEngine[];
  /** The run was interrupted, or a stories file could not be loaded. */
  readonly incomplete: boolean;
  /** Story tests that ran without recording which references they expect. */
  readonly testsWithoutPlan: readonly string[];
  /** Every reference some story expects. */
  readonly planned: ReadonlySet<string>;
  /** The reference files in tests/visual/references/, without extension. */
  readonly referenceFiles: readonly string[];
}

/**
 * The orphans: references no story expects any more. Only a run that saw
 * every story can say a reference has none — a filtered run, an interrupted
 * one, or one where a story could not say what it expects would name the
 * references of the stories it did not see. A run judges the references of
 * the engines it captured in, and every reference whose name ends in no
 * engine at all; another engine's references are that engine's run to judge.
 */
export function checkOrphans(facts: RunFacts): OrphanCheck {
  if (!facts.wholeSuite) {
    return {
      kind: 'not-checked',
      reason: 'only part of the stories ran; orphans are checked on a run of the whole suite',
    };
  }
  if (facts.incomplete) {
    return {
      kind: 'not-checked',
      reason: 'the run was interrupted or a stories file failed to load',
    };
  }
  if (facts.testsWithoutPlan.length > 0) {
    return {
      kind: 'not-checked',
      reason: `these stories could not say which references they expect: ${facts.testsWithoutPlan.join(', ')}`,
    };
  }
  const orphans = facts.referenceFiles
    .filter(function judgedByThisRun(name) {
      const engine = referenceEngine(name);
      return engine === undefined || facts.engines.includes(engine);
    })
    .filter((name) => !facts.planned.has(name))
    .sort();
  return { kind: 'checked', orphans };
}

const ANSI_ESCAPE = /\u001b\[[0-9;]*m/g;
const IMAGE_PATHS = /^(Reference screenshot|Actual screenshot|Diff image):/;

/**
 * What happened, in one line: Vitest's message without its colours, the
 * matcher's name or the image paths (the artifact has the images), e.g.
 * "Screenshot does not match the stored reference. 4209 pixels (ratio 0.38) differ."
 */
function whatHappened(message: string): string {
  const lines = message.replace(ANSI_ESCAPE, '').split('\n');
  const end = lines.findIndex((line) => IMAGE_PATHS.test(line.trim()));
  const kept = (end === -1 ? lines : lines.slice(0, end))
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('expect('));
  return kept.join(' ') || message.trim();
}

/**
 * Text that stays inside one Markdown table cell, shown as written: the
 * backslash is escaped first (so it cannot escape what follows), then the
 * characters that would end the cell or open code, and line breaks become
 * spaces.
 */
export function escapeCell(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/[|`]/g, '\\$&').replace(/\r?\n/g, ' ');
}

function imagesCell(images: VisualFailure['images']): string {
  const names = (['actual', 'reference', 'diff'] as const).filter((name) => images[name]);
  return names.length > 0 ? names.join(', ') : 'none';
}

export interface SummaryInput {
  readonly failures: readonly VisualFailure[];
  readonly orphans: OrphanCheck;
  /** References removed because this run updated them. */
  readonly removedOrphans: readonly string[];
  readonly updating: boolean;
  /** Name of the artifact the CI uploads an engine's images in, when it does. */
  readonly artifactName: (engine: VisualEngine) => string;
  readonly label: string;
}

/**
 * The Markdown the check's summary shows (and the local run prints): every
 * story, engine, mode and state that differs, with the images the artifact carries, and the
 * orphans. Empty when there is nothing to say.
 */
export function summaryMarkdown(input: SummaryInput): string {
  const sections: string[] = [];
  if (input.failures.length > 0) {
    const rows = input.failures.map(function failureRow(failure) {
      return `| \`${failure.storyId}\` | ${failure.engine} | ${failure.mode} | ${failure.state ?? '—'} | ${escapeCell(whatHappened(failure.message))} | ${imagesCell(failure.images)} |`;
    });
    const engines = [...new Set(input.failures.map((failure) => failure.engine))];
    const artifacts = engines.map((engine) => `\`${input.artifactName(engine)}\``).join(', ');
    sections.push(
      [
        `### ${input.failures.length} visual ${input.failures.length === 1 ? 'difference' : 'differences'}`,
        '',
        '| Story | Engine | Mode | State | What happened | Images |',
        '| --- | --- | --- | --- | --- | --- |',
        ...rows,
        '',
        `The actual capture, the reference and the difference of each one are in the ${artifacts} ${engines.length === 1 ? 'artifact' : 'artifacts'} of this run, in a folder named after the reference, which ends in its engine.`,
        `If the change is intended, add the \`${input.label}\` label to the pull request or run \`pnpm test:visual:update\`, and commit the new references.`,
      ].join('\n'),
    );
  }
  if (input.orphans.kind === 'checked' && input.orphans.orphans.length > 0 && !input.updating) {
    sections.push(
      [
        `### ${input.orphans.orphans.length} orphan ${input.orphans.orphans.length === 1 ? 'reference' : 'references'}`,
        '',
        'No story or mode captures these any more:',
        '',
        ...input.orphans.orphans.map((name) => `- \`tests/visual/references/${name}.png\``),
        '',
        `Delete them, or let \`pnpm test:visual:update\` or the \`${input.label}\` label do it.`,
      ].join('\n'),
    );
  }
  if (input.removedOrphans.length > 0) {
    sections.push(
      [
        `### ${input.removedOrphans.length} orphan ${input.removedOrphans.length === 1 ? 'reference' : 'references'} deleted`,
        '',
        ...input.removedOrphans.map((name) => `- \`tests/visual/references/${name}.png\``),
      ].join('\n'),
    );
  }
  if (input.orphans.kind === 'not-checked' && (input.updating || input.failures.length > 0)) {
    sections.push(`Orphan references were not checked: ${input.orphans.reason}.`);
  }
  return sections.join('\n\n');
}
