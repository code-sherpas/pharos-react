// Vitest reporter of the visual tests, added by scripts/visual-tests.sh next to
// the default one. At the end of the run it:
//
//   • gathers, for every story mode whose capture failed, the actual capture,
//     the reference and the difference into visual-test-results/<reference>/
//     (CI uploads that folder as an artifact when the check fails);
//   • writes what differs to the check's summary ($GITHUB_STEP_SUMMARY) and to
//     the console.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Reporter, TestModule, Vitest } from 'vitest/node';
import type { VisualFailureArtifact } from './artifacts';
import { summaryMarkdown, type VisualFailure } from './report';

/** The label that makes CI regenerate and commit the references (.github/workflows/update-visual-references.yml). */
export const UPDATE_LABEL = 'update-visual-references';
/** The artifact CI uploads visual-test-results/ as (.github/workflows/ci.yml). */
export const DIFFERENCES_ARTIFACT = 'visual-differences';
export const RESULTS_DIRECTORY = 'visual-test-results';
export const REFERENCES_DIRECTORY = 'tests/visual/references';
/** Where vitest.config.ts's resolveDiffPath puts the captures of failed comparisons. */
export const CAPTURES_DIRECTORY = '.vitest-attachments/visual';

function isFailure(artifact: { type: string }): artifact is VisualFailureArtifact {
  return artifact.type === 'pharos-visual:failure';
}

export default class VisualReporter implements Reporter {
  private root = process.cwd();

  onInit(vitest: Vitest): void {
    this.root = vitest.config.root;
    // Only this run's images: a leftover from an earlier run must not end up
    // in the artifact as if it were a difference of this one.
    rmSync(join(this.root, RESULTS_DIRECTORY), { recursive: true, force: true });
    rmSync(join(this.root, CAPTURES_DIRECTORY), { recursive: true, force: true });
  }

  /** Copies the three images of a failed capture next to each other, saying which existed. */
  private collectImages(reference: string): VisualFailure['images'] {
    const captures = join(this.root, CAPTURES_DIRECTORY);
    // A missing reference leaves the new capture under the `-reference` name
    // (Vitest writes it there instead of creating the reference in CI).
    const sources = {
      actual: [
        join(captures, `${reference}-actual.png`),
        join(captures, `${reference}-reference.png`),
      ],
      reference: [join(this.root, REFERENCES_DIRECTORY, `${reference}.png`)],
      diff: [join(captures, `${reference}-diff.png`)],
    };
    const target = join(this.root, RESULTS_DIRECTORY, reference);
    const found = { actual: false, reference: false, diff: false };
    for (const kind of ['actual', 'reference', 'diff'] as const) {
      const source = sources[kind].find((path) => existsSync(path));
      if (source === undefined) continue;
      mkdirSync(target, { recursive: true });
      copyFileSync(source, join(target, `${kind}.png`));
      found[kind] = true;
    }
    return found;
  }

  onTestRunEnd(testModules: ReadonlyArray<TestModule>): void {
    const failures: VisualFailure[] = [];
    for (const testModule of testModules) {
      for (const testCase of testModule.children.allTests()) {
        for (const failure of testCase.artifacts().filter(isFailure)) {
          failures.push({
            reference: failure.reference,
            storyId: failure.storyId,
            mode: failure.mode,
            message: failure.message,
            images: this.collectImages(failure.reference),
          });
        }
      }
    }

    const summary = summaryMarkdown({
      failures,
      artifactName: DIFFERENCES_ARTIFACT,
      label: UPDATE_LABEL,
    });
    if (summary.length === 0) return;
    console.log(`\n${summary}\n`);
    if (failures.length > 0) {
      mkdirSync(join(this.root, RESULTS_DIRECTORY), { recursive: true });
      appendFileSync(join(this.root, RESULTS_DIRECTORY, 'summary.md'), `${summary}\n`);
    }
    const stepSummary = process.env.GITHUB_STEP_SUMMARY;
    if (stepSummary) appendFileSync(stepSummary, `## Visual tests\n\n${summary}\n`);
  }
}
