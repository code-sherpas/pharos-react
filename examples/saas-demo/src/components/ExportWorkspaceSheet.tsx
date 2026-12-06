import { useState } from 'react';
import {
  Button,
  Checkbox,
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
 */
export function ExportWorkspaceSheet() {
  const [side, setSide] = useState<PanelSide>('right');
  const [includeArchived, setIncludeArchived] = useState(false);
  const toast = useToast();

  function pickSide(value: unknown) {
    if (isPanelSide(value)) setSide(value);
  }

  function changeIncludeArchived(checked: boolean) {
    setIncludeArchived(checked);
  }

  function startExport() {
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
        <SheetTrigger render={<Button intent="secondary">Export workspace</Button>} />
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
    </div>
  );
}
