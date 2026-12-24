import { useEffect, useRef, useState } from 'react';
import {
  Button,
  Checkbox,
  Progress,
  RadioGroup,
  RadioGroupItem,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  useToast,
} from '@code-sherpas/pharos-react';
import { PANEL_SIDES, WORKSPACE_EXPORT, type PanelSide } from '../data';
import {
  EXPORT_CHUNK_MB,
  WORKSPACE_EXPORT_MB,
  beginWorkspaceExport,
  sendExportChunk,
} from '../api';

const SIDES = Object.keys(PANEL_SIDES) as PanelSide[];

function isPanelSide(value: unknown): value is PanelSide {
  return typeof value === 'string' && value in PANEL_SIDES;
}

/**
 * Exporting the workspace reads what the export holds first, in a Sheet docked
 * to the edge the person picks (top, right, bottom or left). The list is long
 * on purpose: in a low window (a phone turned sideways, a small laptop window,
 * 400 % zoom) the panel is taller than the screen, so its title stays pinned
 * at the top, «Cancel» / «Start the export» at the bottom, and only the list
 * scrolls between them, on every side (e2e/low-window-sheets.spec.ts).
 * Starting it confirms in a toast.
 *
 * Once started, a Progress follows the export part by part, with «Cancel»
 * beside it (e2e/progress.spec.ts). Losing the connection stalls it, and it
 * carries on when the connection is back; an export with archived projects
 * fails half way the first time, and «Retry» starts it again; at the end it is
 * complete. Every change of status is announced once.
 */
export function ExportWorkspaceSheet() {
  const [side, setSide] = useState<PanelSide>('right');
  const [includeArchived, setIncludeArchived] = useState(false);
  const toast = useToast();
  const exporting = useWorkspaceExport();
  const exportButton = useRef<HTMLButtonElement>(null);

  function pickSide(value: unknown) {
    if (isPanelSide(value)) setSide(value);
  }

  function changeIncludeArchived(checked: boolean) {
    setIncludeArchived(checked);
  }

  function startExport() {
    exporting.start(includeArchived);
    toast.add({
      id: 'export-started',
      title: includeArchived ? 'Export started, archived projects included.' : 'Export started.',
      variant: 'success',
    });
  }

  return (
    <div className="export-workspace">
      <h2>Export the workspace</h2>
      <div className="field">
        <label id="export-side-label">Open the export panel from</label>
        <RadioGroup
          aria-labelledby="export-side-label"
          value={side}
          onValueChange={pickSide}
          className="export-sides"
        >
          {SIDES.map(function sideOption(option) {
            return (
              <label key={option} htmlFor={`export-side-${option}`} className="export-side">
                <RadioGroupItem id={`export-side-${option}`} value={option} />
                {PANEL_SIDES[option]}
              </label>
            );
          })}
        </RadioGroup>
      </div>
      <Sheet>
        <SheetTrigger
          render={
            <Button ref={exportButton} intent="secondary">
              Export workspace
            </Button>
          }
        />
        <SheetContent side={side}>
          <SheetHeader>
            <SheetTitle>Export the workspace</SheetTitle>
            <SheetDescription>
              Read what the export holds before you start it. We email you a link when it is ready.
            </SheetDescription>
          </SheetHeader>
          <div className="leave-body">
            <h3 className="leave-heading">What the export holds</h3>
            <ul className="leave-list">
              {WORKSPACE_EXPORT.map(function exportItem(item) {
                return <li key={item}>{item}</li>;
              })}
            </ul>
            <label className="leave-drafts">
              <Checkbox checked={includeArchived} onCheckedChange={changeIncludeArchived} />
              Include archived projects
            </label>
          </div>
          <SheetFooter>
            <SheetClose render={<Button intent="ghost">Cancel</Button>} />
            <SheetClose render={<Button onClick={startExport}>Start the export</Button>} />
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <ExportProgress
        job={exporting.job}
        onCancel={function cancelExport() {
          exporting.cancel();
          // The «Cancel» pressed is gone: the focus goes back to where an export starts.
          exportButton.current?.focus();
        }}
        onRetry={exporting.retry}
      />
    </div>
  );
}

/** Where the export stands. */
type ExportJob =
  | { kind: 'none' }
  | { kind: 'running'; doneMb: number; stalled: boolean; recovered: boolean }
  | { kind: 'failed'; doneMb: number }
  | { kind: 'complete' };

const megabytes = new Intl.NumberFormat('en', { style: 'unit', unit: 'megabyte' });

function sizeDone(doneMb: number) {
  return `${megabytes.format(doneMb)} of ${megabytes.format(WORKSPACE_EXPORT_MB)}`;
}

function ExportProgress({
  job,
  onCancel,
  onRetry,
}: {
  job: ExportJob;
  onCancel: () => void;
  onRetry: () => void;
}) {
  const label = 'Exporting the workspace';
  switch (job.kind) {
    case 'none':
      return null;
    case 'running': {
      const cancel = (
        <Button intent="secondary" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      );
      if (job.stalled) {
        return (
          <Progress
            label={label}
            value={job.doneMb}
            max={WORKSPACE_EXPORT_MB}
            valueText={sizeDone(job.doneMb)}
            status="stalled"
            statusText="No connection. The export carries on by itself when it is back."
            action={cancel}
          />
        );
      }
      return (
        <Progress
          label={label}
          value={job.doneMb}
          max={WORKSPACE_EXPORT_MB}
          valueText={sizeDone(job.doneMb)}
          statusText={job.recovered ? 'Connection back.' : undefined}
          action={cancel}
        />
      );
    }
    case 'failed':
      return (
        <Progress
          label={label}
          value={job.doneMb}
          max={WORKSPACE_EXPORT_MB}
          valueText={sizeDone(job.doneMb)}
          status="failed"
          statusText="The export failed. Nothing was sent."
          action={
            <Button intent="secondary" size="sm" onClick={onRetry}>
              Retry
            </Button>
          }
        />
      );
    case 'complete':
      return (
        <Progress
          label={label}
          value={WORKSPACE_EXPORT_MB}
          max={WORKSPACE_EXPORT_MB}
          valueText={sizeDone(WORKSPACE_EXPORT_MB)}
          status="complete"
          statusText="Export ready. We emailed you the link."
        />
      );
  }
}

/**
 * Runs the demo export part by part. A run that was cancelled or replaced
 * stops at its next answer; while the browser is offline no part is sent.
 */
function useWorkspaceExport() {
  const [job, setJob] = useState<ExportJob>({ kind: 'none' });
  const run = useRef(0);
  const includeArchived = useRef(false);

  useEffect(function followTheConnection() {
    function lost() {
      setJob(function stall(current) {
        return current.kind === 'running' ? { ...current, stalled: true } : current;
      });
    }
    function back() {
      setJob(function resume(current) {
        return current.kind === 'running' && current.stalled
          ? { ...current, stalled: false, recovered: true }
          : current;
      });
    }
    window.addEventListener('offline', lost);
    window.addEventListener('online', back);
    return function stopFollowing() {
      window.removeEventListener('offline', lost);
      window.removeEventListener('online', back);
    };
  }, []);

  async function exportPartByPart(thisRun: number) {
    const { failsAtMb } = beginWorkspaceExport(includeArchived.current);
    let doneMb = 0;
    while (doneMb < WORKSPACE_EXPORT_MB) {
      if (!navigator.onLine) await theConnectionBack();
      if (run.current !== thisRun) return;
      const fails = failsAtMb !== null && doneMb === failsAtMb;
      const outcome = await sendExportChunk(fails ? 'failed' : 'sent');
      if (run.current !== thisRun) return;
      // A part sent while the connection dropped never arrived: send it again.
      if (!navigator.onLine) continue;
      if (outcome === 'failed') {
        setJob({ kind: 'failed', doneMb });
        return;
      }
      doneMb += EXPORT_CHUNK_MB;
      const sent = doneMb;
      setJob(function advance(current) {
        return current.kind === 'running'
          ? { ...current, doneMb: sent }
          : { kind: 'running', doneMb: sent, stalled: false, recovered: false };
      });
    }
    setJob({ kind: 'complete' });
  }

  function begin() {
    run.current += 1;
    setJob({ kind: 'running', doneMb: 0, stalled: !navigator.onLine, recovered: false });
    void exportPartByPart(run.current);
  }

  return {
    job,
    start(withArchived: boolean) {
      includeArchived.current = withArchived;
      begin();
    },
    retry: begin,
    cancel() {
      run.current += 1;
      setJob({ kind: 'none' });
    },
  };
}

function theConnectionBack(): Promise<void> {
  return new Promise(function waitForOnline(resolve) {
    window.addEventListener(
      'online',
      function connectionBack() {
        resolve();
      },
      { once: true },
    );
  });
}
