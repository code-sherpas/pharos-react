'use client';

/* The `'use client'` directive is load-bearing: `StatGroupContext` is created
 * at module scope, which Next.js's RSC analysis cannot evaluate (see the note
 * in `Avatar.tsx`). */

import { createContext, useContext, type ComponentPropsWithoutRef } from 'react';
import { useRender } from '@base-ui/react/use-render';
import { cn } from '../lib/cn';
import styles from './Stat.module.css';

/**
 * A quantity that means something, shown so the eye finds it without reading:
 * the figure large, and what it counts under it, in words — "5 / lessons and
 * meetings ahead". For the counts a person looks for or compares (how many
 * lessons someone hosts in each organization, how many assessments use an
 * item, how many recordings a deletion takes with it), never a number inside
 * a sentence. Names and parts follow Chakra and Elastic (`Stat`), the
 * shortest of the names design systems give it; shadcn, Base UI and the ARIA
 * APG have none (D49).
 *
 * - **Parts.** `StatValue` (the figure) then `StatLabel` (what it counts),
 *   in that order: the DOM order is the visual one, and a screen reader reads
 *   the two together, "5 lessons and meetings ahead".
 * - **Several that answer one question** go in a `StatGroup`: a list (`<ul>`)
 *   in a row that wraps, one `Stat` per kind, so they can be compared. The
 *   group is named by the sentence before it that says what is counted
 *   (`aria-labelledby`), required by its type: every list says what it is.
 * - **A count can lead to what it counts.** `render={<a href="…" />}` (or the
 *   application's router link, or a `<button>`) makes the whole `Stat` the
 *   control: named by the figure and what it counts, seablue with the label
 *   underlined — told from text by more than colour — and Pharos's shared
 *   focus ring. In a `StatGroup` the link sits inside its list item.
 * - **Pharos puts no text and formats no number.** The application formats
 *   the figure for the locale (`Intl.NumberFormat`, a unit with it when there
 *   is one: "3 h", "75 %"), and writes what it counts as a message whose
 *   plural follows the figure ("1 lesson", "5 lessons").
 * - No box: it is typography, so it sits the same in a `Card`, a list row or
 *   a confirmation. The figure uses tabular digits, so figures side by side
 *   compare digit by digit. Nothing is cut: long figures and labels wrap, down
 *   to 320 px.
 *
 * @example
 * <p id="hosting">Lessons and meetings ahead that you host</p>
 * <StatGroup aria-labelledby="hosting">
 *   <Stat>
 *     <StatValue>{format(5)}</StatValue>
 *     <StatLabel>{t('lessons', { count: 5 })}</StatLabel>
 *   </Stat>
 *   <Stat render={<Link href="/meetings" />}>
 *     <StatValue>{format(2)}</StatValue>
 *     <StatLabel>{t('meetings', { count: 2 })}</StatLabel>
 *   </Stat>
 * </StatGroup>
 */

const StatGroupContext = createContext(false);

/**
 * Either `aria-label` or `aria-labelledby` is required at the type level: a
 * list of figures says what it counts (the same rule as `Breadcrumb`).
 */
type StatGroupRequiredName =
  | { 'aria-label': string; 'aria-labelledby'?: never }
  | { 'aria-label'?: never; 'aria-labelledby': string };

export type StatGroupProps = Omit<
  ComponentPropsWithoutRef<'ul'>,
  'aria-label' | 'aria-labelledby'
> &
  StatGroupRequiredName;

/** Several `Stat`s that answer the same question: a list, in a row that wraps. */
export function StatGroup({ className, children, ...rest }: StatGroupProps) {
  return (
    <ul data-pharos-slot="stat-group" className={cn(styles.group, className)} {...rest}>
      <StatGroupContext.Provider value={true}>{children}</StatGroupContext.Provider>
    </ul>
  );
}

StatGroup.displayName = 'StatGroup';

export interface StatProps extends useRender.ComponentProps<'div'> {}

/**
 * One quantity: a `StatValue` and the `StatLabel` that says what it counts.
 * A `div` by default; `render` makes it a link or a button to what it counts.
 * Inside a `StatGroup` it sits in its own list item.
 */
export function Stat({ render, className, ref, ...rest }: StatProps) {
  const inGroup = useContext(StatGroupContext);
  const stat = useRender({
    render: render ?? <div />,
    ref,
    defaultTagName: 'div',
    props: {
      'data-pharos-slot': 'stat',
      className: cn(styles.stat, className),
      ...rest,
    },
  });
  if (!inGroup) return stat;
  return (
    <li data-pharos-slot="stat-group-item" className={styles.item}>
      {stat}
    </li>
  );
}

Stat.displayName = 'Stat';

export interface StatValueProps extends ComponentPropsWithoutRef<'span'> {}

/**
 * The figure, formatted by the application for its locale. A `span`, so a
 * `Stat` can be a link or a button.
 */
export function StatValue({ className, ...rest }: StatValueProps) {
  // The space after the figure keeps it a word apart from what it counts
  // wherever the text is read as one run — the accessible name of a `Stat`
  // that is a link, a copy, a reader mode — whatever the layout says. Between
  // the two flex items it takes no room on screen.
  return (
    <>
      <span data-pharos-slot="stat-value" className={cn(styles.value, className)} {...rest} />{' '}
    </>
  );
}

StatValue.displayName = 'StatValue';

export interface StatLabelProps extends ComponentPropsWithoutRef<'span'> {}

/**
 * What the figure counts, in words, after it. A `span`, so a `Stat` can be a
 * link or a button.
 */
export function StatLabel({ className, ...rest }: StatLabelProps) {
  return <span data-pharos-slot="stat-label" className={cn(styles.label, className)} {...rest} />;
}

StatLabel.displayName = 'StatLabel';
