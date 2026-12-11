import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@code-sherpas/pharos-react';

const TRANSCRIPT = [
  'Ana: Let us start with the release checklist, since it slipped twice.',
  'Luis: The second slip was the migration review. Nobody owned it.',
  'Ana: Then the checklist needs an owner per step, not per release.',
  'Marta: I can pair with Luis on the next one and write down what we learn.',
  'Luis: That works. I would also move the review to the start of the week.',
  'Ana: Agreed. Who checks that the checklist is up to date after each release?',
  'Marta: I will, for the next two releases, and then we rotate.',
  'Luis: One more thing: the staging data is a month old again.',
  'Ana: Let us add refreshing it as the first step of the checklist.',
  'Marta: Done. I will share the new checklist in the channel today.',
  'Ana: Good. Next review in two weeks, same time.',
];

/**
 * The review's recording, in a Dialog that paints itself to its edges: the
 * player spans the whole panel, so the app sets the panel's public padding to
 * nothing (`--pharos-dialog-padding-inline` / `-block`, in styles.css) and
 * keeps its own room around the title, the transcript and the actions. The
 * pinned header and footer and the edge shadows still span exactly the
 * panel's width, so it never scrolls sideways (e2e/layer-padding.spec.ts).
 */
export function RecordingDialog() {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button size="sm" intent="secondary" className="report-scoring">
            Watch the review
          </Button>
        }
      />
      <DialogContent className="recording-viewer">
        <DialogHeader>
          <div className="recording-viewer-room">
            <DialogTitle>Quarterly review</DialogTitle>
            <DialogDescription>Recorded on 4 December, 42 minutes.</DialogDescription>
          </div>
        </DialogHeader>
        <div className="recording-player" role="img" aria-label="The review's video" />
        <ol aria-label="Transcript" className="recording-transcript">
          {TRANSCRIPT.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
        <DialogFooter>
          <div className="recording-viewer-room">
            <DialogClose render={<Button intent="ghost">Close</Button>} />
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
