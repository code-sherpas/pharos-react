import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Stat, StatGroup, StatLabel, StatValue } from './Stat';

/**
 * `Stat` shows a quantity that means something so the eye finds it without
 * reading: the figure large, and what it counts under it. Use it for the
 * counts a person looks for or compares — how many lessons someone hosts, how
 * many assessments use an item, how many recordings a deletion takes with it —
 * instead of a number inside a sentence or a label and a value of the same
 * weight. Several that answer one question go in a `StatGroup`, a list named
 * by the sentence before it that says what is counted.
 *
 * The application writes every word and formats every figure for its locale;
 * what a figure counts is a message whose plural follows the figure. A `Stat`
 * can lead to what it counts with `render` (a link or a button). No box: put
 * it in a `Card` when it needs one.
 *
 * Not for a status (a `Badge`), nor for a figure that is part of what a
 * sentence says ("Saved 2 minutes ago").
 */
const meta: Meta<typeof Stat> = {
  title: 'Components/Stat',
  component: Stat,
};

export default meta;
type Story = StoryObj<typeof Stat>;

const formatNumber = new Intl.NumberFormat('en').format;

/** One figure and what it counts. */
export const Default: Story = {
  render: function Default() {
    return (
      <Stat>
        <StatValue>{formatNumber(5)}</StatValue>
        <StatLabel>lessons and meetings ahead</StatLabel>
      </Stat>
    );
  },
  play: async function figureThenWhatItCounts({ canvasElement }) {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('5').closest('[data-pharos-slot="stat"]')).toHaveTextContent(
      /^5 lessons and meetings ahead$/,
    );
  },
};

/**
 * One figure per kind, side by side so they compare: what someone hosts in
 * one organization. The sentence before the list says what is counted, once,
 * and names the list.
 */
export const Group: Story = {
  parameters: {
    visual: { modes: { base: { width: 1200 }, rtl: { width: 1200, direction: 'rtl' } } },
  },
  render: function Group() {
    return (
      <div style={{ display: 'grid', gap: 'var(--pharos-spacing-3)' }}>
        <p id="hosting" style={{ margin: 0, fontSize: 'var(--pharos-font-size-sm)' }}>
          What you host in this organization from today on
        </p>
        <StatGroup aria-labelledby="hosting">
          <Stat>
            <StatValue>{formatNumber(5)}</StatValue>
            <StatLabel>lessons</StatLabel>
          </Stat>
          <Stat>
            <StatValue>{formatNumber(1)}</StatValue>
            <StatLabel>meeting</StatLabel>
          </Stat>
          <Stat>
            <StatValue>{formatNumber(0)}</StatValue>
            <StatLabel>assessments</StatLabel>
          </Stat>
        </StatGroup>
      </div>
    );
  },
  play: async function aNamedListOfFigures({ canvasElement }) {
    const canvas = within(canvasElement);
    const list = canvas.getByRole('list', {
      name: 'What you host in this organization from today on',
    });
    const items = within(list).getAllByRole('listitem');
    await expect(items).toHaveLength(3);
    await expect(items[1]).toHaveTextContent(/^1 meeting$/);
  },
};

/**
 * Each count leads to what it counts: the whole `Stat` is the link, named by
 * the figure and what it counts. Seablue with the label underlined, and
 * Pharos's focus ring.
 */
export const LeadsToWhatItCounts: Story = {
  parameters: { visual: { states: ['hover', 'focus'] } },
  render: function LeadsToWhatItCounts() {
    return (
      <div style={{ display: 'grid', gap: 'var(--pharos-spacing-3)' }}>
        <p id="uses" style={{ margin: 0, fontSize: 'var(--pharos-font-size-sm)' }}>
          Where «System design» is used
        </p>
        <StatGroup aria-labelledby="uses">
          <Stat render={<a href="#templates" />}>
            <StatValue>{formatNumber(1)}</StatValue>
            <StatLabel>assessment template</StatLabel>
          </Stat>
          <Stat render={<a href="#assessments" />}>
            <StatValue>{formatNumber(7)}</StatValue>
            <StatLabel>assessments</StatLabel>
          </Stat>
          <Stat render={<a href="#ratings" />}>
            <StatValue>{formatNumber(6)}</StatValue>
            <StatLabel>ratings</StatLabel>
          </Stat>
        </StatGroup>
      </div>
    );
  },
  play: async function eachCountIsALinkReachedWithTab({ canvasElement }) {
    const canvas = within(canvasElement);
    const templates = canvas.getByRole('link', { name: '1 assessment template' });
    await expect(templates).toHaveAttribute('href', '#templates');
    await userEvent.tab();
    await expect(templates).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: '7 assessments' })).toHaveFocus();
    // Blur so the capture after `play` starts from rest.
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

/**
 * In another language, with the figures formatted for its locale and each
 * label's plural following its figure: what a deletion takes with it.
 */
export const LocalisedFigures: Story = {
  render: function LocalisedFigures() {
    const formatSpanish = new Intl.NumberFormat('es').format;
    return (
      <div lang="es" style={{ display: 'grid', gap: 'var(--pharos-spacing-3)' }}>
        <p id="deleted" style={{ margin: 0, fontSize: 'var(--pharos-font-size-sm)' }}>
          Se borrará con la lección:
        </p>
        <StatGroup aria-labelledby="deleted">
          <Stat>
            <StatValue>{formatSpanish(12840)}</StatValue>
            <StatLabel>mensajes del chat</StatLabel>
          </Stat>
          <Stat>
            <StatValue>{formatSpanish(1)}</StatValue>
            <StatLabel>grabación</StatLabel>
          </Stat>
          <Stat>
            <StatValue>{formatSpanish(3)}</StatValue>
            <StatLabel>recursos</StatLabel>
          </Stat>
        </StatGroup>
      </div>
    );
  },
  play: async function figuresAsTheLocaleWritesThem({ canvasElement }) {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('12.840')).toBeInTheDocument();
  },
};

/**
 * Long figures and labels on a phone: the row wraps, a label wraps inside its
 * figure's column, and nothing is cut, at 320 px.
 */
export const LongOnAPhone: Story = {
  decorators: [
    function Phone(Story) {
      return (
        <div style={{ inlineSize: '288px', outline: '1px dashed currentColor' }}>
          <Story />
        </div>
      );
    },
  ],
  render: function LongOnAPhone() {
    return (
      <StatGroup aria-label="Storage used by the academy">
        <Stat>
          <StatValue>{formatNumber(1234567890)}</StatValue>
          <StatLabel>bytes of recordings kept for the whole academy</StatLabel>
        </Stat>
        <Stat render={<a href="#lessons" />}>
          <StatValue>{formatNumber(48)}</StatValue>
          <StatLabel>lessons and meetings ahead that you host in every organization</StatLabel>
        </Stat>
      </StatGroup>
    );
  },
  play: async function nothingOverflowsTheRow({ canvasElement }) {
    const canvas = within(canvasElement);
    const list = canvas.getByRole('list', { name: 'Storage used by the academy' });
    await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
  },
};
