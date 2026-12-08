// Vitest reporter of the visual tests, added by scripts/visual-tests.sh next to
// the default one. At the end of the run it:
//
//   • gathers, for every story mode whose capture failed in an engine, the
//     actual capture, the reference and the difference into
//     visual-test-results/<reference>/ — the reference's name ends in its
//     engine (CI uploads that folder as the engine's artifact when its check
//     fails);
//   • writes what differs, and in which engine, to the check's summary
//     ($GITHUB_STEP_SUMMARY) and to the console;
//   • finds the orphan references of the engines it ran — files in
//     tests/visual/references/ that no story or mode captures any more in
//     that engine — and fails the run naming them, or, when the run updates
//     the references, deletes them.
//
// Orphans are only looked for when the script says the whole suite ran
// (PHAROS_VISUAL_WHOLE_SUITE=1): a filtered run cannot tell an orphan from a
// reference of a story it did not run.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Reporter, SerializedError, TestModule, TestRunEndReason, Vitest } from 'vitest/node';
import type { VisualFailureArtifact, VisualPlanArtifact } from './artifacts';
import { isVisualEngine, type VisualEngine } from './parameters';
import { checkOrphans, summaryMarkdown, type VisualFailure } from './report';

/** The label that makes CI regenerate and commit the references (.github/workflows/update-visual-references.yml). */
export const UPDATE_LABEL = 'update-visual-references';
/** The artifact CI uploads an engine's visual-test-results/ as (.github/workflows/ci.yml). */
export function differencesArtifact(engine: VisualEngine): string {
  return `visual-differences-${engine}`;
}
export const RESULTS_DIRECTORY = 'visual-test-results';
export const REFERENCES_DIRECTORY = 'tests/visual/references';
/** Where vitest.config.ts's resolveDiffPath puts the captures of failed comparisons. */
export const CAPTURES_DIRECTORY = '.vitest-attachments/visual';

function isPlan(artifact: { type: string }): artifact is VisualPlanArtifact {
  return artifact.type === 'pharos-visual:plan';
}

function isFailure(artifact: { type: string }): artifact is VisualFailureArtifact {
  return artifact.type === 'pharos-visual:failure';
}

function referenceFiles(directory: string): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory)
    .filter((file) => file.endsWith('.png'))
    .map((file) => basename(file, '.png'));
}

export default class VisualReporter implements Reporter {
  private root = process.cwd();
  private updating = false;

  onInit(vitest: Vitest): void {
    this.root = vitest.config.root;
    this.updating = vitest.config.snapshotOptions.updateSnapshot === 'all';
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

  onTestRunEnd(
    testModules: ReadonlyArray<TestModule>,
    _unhandledErrors: ReadonlyArray<SerializedError>,
    reason: TestRunEndReason,
  ): void {
    const planned = new Set<string>();
    const engines = new Set<VisualEngine>();
    const testsWithoutPlan: string[] = [];
    const failures: VisualFailure[] = [];
    let incomplete = reason === 'interrupted';
    for (const testModule of testModules) {
      if (testModule.errors().length > 0) incomplete = true;
      const engine = testModule.project.config.browser.name;
      if (isVisualEngine(engine)) engines.add(engine);
      else incomplete = true;
      for (const testCase of testModule.children.allTests()) {
        const artifacts = testCase.artifacts();
        const plan = artifacts.find(isPlan);
        if (plan === undefined) testsWithoutPlan.push(testCase.fullName);
        else for (const reference of plan.references) planned.add(reference);
        for (const failure of artifacts.filter(isFailure)) {
          failures.push({
            reference: failure.reference,
            storyId: failure.storyId,
            engine: failure.engine,
            mode: failure.mode,
            ...(failure.state === undefined ? {} : { state: failure.state }),
            message: failure.message,
            images: this.collectImages(failure.reference),
          });
        }
      }
    }

    const referencesDirectory = join(this.root, REFERENCES_DIRECTORY);
    const orphans = checkOrphans({
      wholeSuite: process.env.PHAROS_VISUAL_WHOLE_SUITE === '1',
      engines: [...engines],
      incomplete,
      testsWithoutPlan,
      planned,
      referenceFiles: referenceFiles(referencesDirectory),
    });
    const removedOrphans: string[] = [];
    if (orphans.kind === 'checked' && this.updating) {
      for (const name of orphans.orphans) {
        rmSync(join(referencesDirectory, `${name}.png`));
        removedOrphans.push(name);
      }
    }

    const summary = summaryMarkdown({
      failures,
      orphans,
      removedOrphans,
      updating: this.updating,
      artifactName: differencesArtifact,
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
    if (orphans.kind === 'checked' && orphans.orphans.length > 0 && !this.updating) {
      // Every story passed or not, an orphan fails the run: the reference no
      // longer tests anything, and keeping it would hide that its story is gone.
      process.exitCode = 1;
    }
  }
}
