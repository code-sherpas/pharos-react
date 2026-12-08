import { cn } from './cn';
import styles from './scrollEdge.module.css';

/** The edge of a scrolling element past which some content may remain. */
export type ScrollEdge = 'top' | 'bottom';

interface ScrollEdgeShadowProps {
  edge: ScrollEdge;
  /** Its `data-pharos-slot`, which tests and consumers select it by. */
  slot: string;
  /** Where it is placed: the zone's or the layer's own rules. */
  className?: string;
  /**
   * Marked `hidden` (and shown by its CSS) so a layer's rules that tell its
   * first and last children apart — skipping what renders nothing, `[hidden]`
   * among it — skip it too: the header stays «first» and the footer «last».
   */
  hidden?: boolean;
}

/**
 * The shadow on an edge past which content remains (pharos-tokens
 * `shadow.scroll-edge-top` / `shadow.scroll-edge-bottom`), the one signal
 * ScrollArea and the layers (Dialog, AlertDialog, Sheet, SidePanel) give for
 * "there is more on this side". A transparent strip that casts it, painted
 * over the content, letting clicks through and hidden from assistive
 * technology: the content is all in the DOM. It shows only while the element
 * that scrolls says some content remains on its side
 * (`data-pharos-overflow-top` / `data-pharos-overflow-bottom`), fading by its
 * opacity — nothing moves.
 */
export function ScrollEdgeShadow({ edge, slot, className, hidden }: ScrollEdgeShadowProps) {
  return (
    <div
      aria-hidden="true"
      hidden={hidden}
      data-pharos-slot={slot}
      data-pharos-edge={edge}
      className={cn(styles.shadow, edge === 'top' ? styles.top : styles.bottom, className)}
    />
  );
}

/**
 * The shadow on one edge of a layer's panel (Dialog, AlertDialog, Sheet, and
 * SidePanel's inline body), rendered first (`top`) and last (`bottom`) in the
 * element that scrolls. It sticks under the pinned header (or over the pinned
 * footer), or to the panel's own edge where nothing is pinned, and takes no
 * room in the panel's layout. It carries `hidden`, which its CSS overrides,
 * so the panel's «first» and «last» rules skip it, as they skip what renders
 * nothing.
 */
export function LayerScrollEdgeShadow({ edge }: { edge: ScrollEdge }) {
  return (
    <ScrollEdgeShadow edge={edge} slot="scroll-edge-shadow" className={styles.inLayer} hidden />
  );
}
