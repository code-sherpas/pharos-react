import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Badge } from './Badge';
import { Button } from './Button';

const VARIANTS = [
  'default',
  'secondary',
  'destructive',
  'outline',
  'success',
  'warning',
  'info',
  'accent',
  'accent-soft',
] as const;

const meta: Meta<typeof Badge> = {
  title: 'Components/Badge',
  component: Badge,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: VARIANTS,
      description: 'Visual variant. Drives surface, label and border.',
      table: {
        defaultValue: { summary: 'default' },
      },
    },
    children: {
      control: 'text',
      description: 'Badge content. Pass plain text or text + SVG icon.',
    },
  },
  args: {
    children: 'Badge',
    variant: 'default',
  },
};

export default meta;

type Story = StoryObj<typeof Badge>;

export const Playground: Story = {};

export const Default: Story = {
  args: { variant: 'default', children: 'Default' },
};

export const Secondary: Story = {
  args: { variant: 'secondary', children: 'Secondary' },
};

export const Destructive: Story = {
  args: { variant: 'destructive', children: 'Destructive' },
};

export const Outline: Story = {
  args: { variant: 'outline', children: 'Outline' },
};

export const Success: Story = {
  args: { variant: 'success', children: 'Published' },
};

export const Warning: Story = {
  args: { variant: 'warning', children: 'Needs review' },
};

export const Info: Story = {
  args: { variant: 'info', children: 'Beta' },
};

export const Accent: Story = {
  args: { variant: 'accent', children: 'Module 01' },
  parameters: {
    docs: {
      description: {
        story:
          'Brand terracotta for content identity — a module mark, a category. Never an action, ' +
          'a selection or a system state: those stay blue or semantic.',
      },
    },
  },
};

export const AccentSoft: Story = {
  name: 'Accent soft',
  args: { variant: 'accent-soft', children: 'React' },
  parameters: {
    docs: {
      description: {
        story: 'The terracotta tint, for topic tags when many show together.',
      },
    },
  },
};

export const WithIcon: Story = {
  name: 'With leading icon',
  args: {
    variant: 'success',
    children: (
      <>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 8l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Verified
      </>
    ),
  },
  parameters: {
    docs: {
      description: {
        story:
          'Icons compose as plain children. The base style auto-sizes any direct `<svg>` child to ' +
          '0.75em so consumers do not have to set width/height manually.',
      },
    },
  },
};

export const Matrix: Story = {
  parameters: {
    controls: { disable: true },
    actions: { disable: true },
  },
  render: () => (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.75rem',
        alignItems: 'center',
      }}
    >
      {VARIANTS.map((variant) => (
        <Badge key={variant} variant={variant}>
          {variant}
        </Badge>
      ))}
    </div>
  ),
};

/** The corner and the border colour a person sees on an element. */
function cuesOf(element: Element) {
  const style = getComputedStyle(element);
  return { radius: style.borderTopLeftRadius, border: style.borderTopColor };
}

export const BesideItsAction: Story = {
  name: 'Beside the action that changes it',
  parameters: {
    controls: { disable: true },
    docs: {
      description: {
        story:
          'A state and the action that changes it, in each row of a list. The Badge is ' +
          'information and the Button an action: the Badge has a small radius where the Button ' +
          'is a pill, and no Badge carries the border that marks what can be operated — two ' +
          'cues that are not colour.',
      },
    },
  },
  render: () => (
    <ul
      style={{
        display: 'grid',
        gap: 'var(--pharos-spacing-4)',
        margin: 0,
        padding: 0,
        listStyle: 'none',
      }}
    >
      {['Google Calendar', 'Outlook'].map((calendar) => (
        <li
          key={calendar}
          style={{ display: 'grid', gap: 'var(--pharos-spacing-2)', justifyItems: 'start' }}
        >
          <span>{calendar}</span>
          <Badge variant="outline">Not synced</Badge>
          <Button intent="secondary" size="sm">
            Sync
          </Button>
        </li>
      ))}
    </ul>
  ),
  play: async function stateDoesNotLookLikeItsAction({ canvasElement }) {
    const canvas = within(canvasElement);
    const [state] = canvas.getAllByText('Not synced');
    const [action] = canvas.getAllByRole('button', { name: 'Sync' });
    await expect(canvas.queryByRole('button', { name: 'Not synced' })).toBeNull();
    const badge = cuesOf(state!);
    const button = cuesOf(action!);
    await expect(badge.radius).not.toBe(button.radius);
    await expect(Number.parseFloat(badge.radius)).toBeLessThan(
      state!.getBoundingClientRect().height / 2,
    );
    await expect(badge.border).not.toBe(button.border);
  },
};
