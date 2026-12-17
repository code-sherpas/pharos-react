import type { ComponentPropsWithoutRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../lib/cn';
import styles from './Badge.module.css';

/**
 * Maps the `variant` axis to per-class names inside `Badge.module.css`.
 * The variant set follows shadcn/ui — `default`, `secondary`, `destructive`,
 * `outline` — extended with the semantic tones every modern DS exposes
 * (`success`, `warning`, `info`) and the brand terracotta (`accent`,
 * `accent-soft`, D25). Naming stays asymmetric on purpose:
 * `destructive` is the canonical shadcn name for "negative tone" and we
 * keep it instead of renaming it to `error`, so consumers familiar with
 * shadcn pick the right value without re-learning the API.
 *
 * The semantic tones are for system state only; the accent tones are for
 * content identity only — a module mark, a topic tag, a category — never for
 * an action, a selection or a state, which stay blue or semantic.
 *
 * A Badge is information, never an action: it is a `<span>`, with no role of
 * a control, and it does not look like a Button even beside one — a small
 * radius where Button is a pill, and never the border that marks a control
 * (see `Badge.module.css`).
 */
const badgeVariants = cva(styles.badge, {
  variants: {
    variant: {
      default: styles.default,
      secondary: styles.secondary,
      destructive: styles.destructive,
      outline: styles.outline,
      success: styles.success,
      warning: styles.warning,
      info: styles.info,
      accent: styles.accent,
      'accent-soft': styles.accentSoft,
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

type BadgeVariantProps = VariantProps<typeof badgeVariants>;

export interface BadgeProps extends ComponentPropsWithoutRef<'span'>, BadgeVariantProps {}

export function Badge({ variant, className, ...rest }: BadgeProps) {
  const resolvedVariant = variant ?? 'default';
  return (
    <span
      data-pharos-variant={resolvedVariant}
      className={cn(badgeVariants({ variant: resolvedVariant }), className)}
      {...rest}
    />
  );
}

Badge.displayName = 'Badge';

export { badgeVariants };
