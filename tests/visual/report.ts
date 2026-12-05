// The decisions of the visual reporter (tests/visual/reporter.ts), kept free of
// the file system and of Vitest so they can be unit tested: what the check's
// summary says.

/** A story's mode whose capture failed, as the capture hook recorded it. */
export interface VisualFailure {
  readonly reference: string;
  readonly storyId: string;
  readonly mode: string;
  readonly message: string;
  /** Which of the three images the run left for it. */
  readonly images: {
    readonly actual: boolean;
    readonly reference: boolean;
    readonly diff: boolean;
  };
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

function escapeCell(text: string): string {
  return text.replace(/\|/g, '\\|');
}

function imagesCell(images: VisualFailure['images']): string {
  const names = (['actual', 'reference', 'diff'] as const).filter((name) => images[name]);
  return names.length > 0 ? names.join(', ') : 'none';
}

export interface SummaryInput {
  readonly failures: readonly VisualFailure[];
  /** Name of the artifact the CI uploads the images in, when it does. */
  readonly artifactName: string;
  readonly label: string;
}

/**
 * The Markdown the check's summary shows (and the local run prints): every
 * story and mode that differs, with the images the artifact carries. Empty
 * when there is nothing to say.
 */
export function summaryMarkdown(input: SummaryInput): string {
  const sections: string[] = [];
  if (input.failures.length > 0) {
    const rows = input.failures.map(function failureRow(failure) {
      return `| \`${failure.storyId}\` | ${failure.mode} | ${escapeCell(whatHappened(failure.message))} | ${imagesCell(failure.images)} |`;
    });
    sections.push(
      [
        `### ${input.failures.length} visual ${input.failures.length === 1 ? 'difference' : 'differences'}`,
        '',
        '| Story | Mode | What happened | Images |',
        '| --- | --- | --- | --- |',
        ...rows,
        '',
        `The actual capture, the reference and the difference of each one are in the \`${input.artifactName}\` artifact of this run, in a folder named after the reference.`,
        `If the change is intended, add the \`${input.label}\` label to the pull request or run \`pnpm test:visual:update\`, and commit the new references.`,
      ].join('\n'),
    );
  }
  return sections.join('\n\n');
}
