// Regression guard for the published artifact's public surface.
//
// Originally added for the empty-barrel bug (fix/dts-rollup-empty), where
// `dist/index.d.ts` shipped as a 12-byte `export {}` and consumers got
// "Module has no exported member 'Button'" at typecheck time even though the
// runtime JS exported everything. `pnpm typecheck` only checks `src/`, never
// the built artifact, so the bug was silent.
//
// Extended for #80 (per-component RSC build): the library now ships one file
// per atom (`dist/components/Button.js`) with per-file `"use client"`, plus an
// additive deep-import subpath per component in `package.json` `exports`. This
// file asserts, against the BUILT `dist/`, that
//   (1) every public symbol still resolves from the barrel (surface unchanged),
//   (2) every deep-import subpath resolves WITH types.
// Any release that drops a barrel export or breaks a subpath fails
// `pnpm verify:dist-types` — which runs in `prepublishOnly` and CI, so the
// regression cannot ship. Directive placement + single-CSS bundle are checked
// separately by `scripts/verify-dist-rsc.mjs` (`pnpm verify:dist-rsc`).

import { createElement } from 'react';

// (1) Full public surface, from the barrel.
import {
  Button,
  buttonVariants,
  IconButton,
  iconButtonVariants,
  CopyButton,
  Badge,
  badgeVariants,
  Input,
  inputVariants,
  Textarea,
  textareaVariants,
  Spinner,
  Progress,
  FileUpload,
  spinnerVariants,
  Separator,
  ScrollArea,
  LanguagesIcon,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  cardVariants,
  Avatar,
  AvatarImage,
  AvatarFallback,
  AvatarGroup,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  Popover,
  PopoverTrigger,
  PopoverContent,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxItem,
  Sheet,
  SheetTrigger,
  SheetContent,
  sheetVariants,
  SidePanel,
  SidePanelTrigger,
  SidePanelContent,
  SidePanelHeader,
  SidePanelTitle,
  SidePanelDescription,
  SidePanelFooter,
  SidePanelClose,
  Dialog,
  DialogTrigger,
  DialogContent,
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogAction,
  AlertDialogCancel,
  Checkbox,
  Switch,
  RadioGroup,
  RadioGroupItem,
  ToggleGroup,
  ToggleGroupItem,
  TreeView,
  TreeViewItem,
  TreeViewItemLabel,
  TreeViewItemDescription,
  TreeViewGroup,
  ToastProvider,
  Toaster,
  useToast,
  Alert,
  AlertTitle,
  AlertDescription,
  AlertAction,
  alertVariants,
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbText,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Stat,
  StatValue,
  StatLabel,
  StatGroup,
  cn,
  type ButtonProps,
  type IconButtonProps,
  type CopyButtonProps,
  type CopyToClipboardError,
  type BadgeProps,
  type InputProps,
  type TextareaProps,
  type SpinnerProps,
  type ProgressProps,
  type ProgressStatus,
  type FileUploadProps,
  type FileRejection,
  type SeparatorProps,
  type ScrollAreaProps,
  type LanguagesIconProps,
  type CardProps,
  type AvatarProps,
  type SelectProps,
  type ComboboxProps,
  type SheetProps,
  type SidePanelProps,
  type SidePanelContentProps,
  type DialogProps,
  type AlertDialogProps,
  type AlertDialogActionProps,
  type CheckboxProps,
  type SwitchProps,
  type RadioGroupProps,
  type RadioGroupItemProps,
  type ToggleGroupProps,
  type ToggleGroupItemProps,
  type TreeViewProps,
  type TreeViewItemProps,
  type TreeViewItemLabelProps,
  type TreeViewItemDescriptionProps,
  type TreeViewGroupProps,
  type ToasterProps,
  type ToastOptions,
  type ToastProviderProps,
  type UseToastReturnValue,
  type AlertProps,
  type AlertTitleProps,
  type AlertDescriptionProps,
  type AlertActionProps,
  type AlertVariant,
  type BreadcrumbProps,
  type BreadcrumbListProps,
  type BreadcrumbItemProps,
  type BreadcrumbLinkProps,
  type BreadcrumbTextProps,
  type BreadcrumbPageProps,
  type BreadcrumbSeparatorProps,
  type StatProps,
  type StatValueProps,
  type StatLabelProps,
  type StatGroupProps,
} from '../dist/index.js';

// (2) Deep-import subpaths (#80): each component's primary symbol (and a type
// for a representative one), resolved from its own subpath, proving the
// `exports` map entry and its per-file `.d.ts` are wired.
import {
  Button as ButtonDeep,
  type ButtonProps as ButtonPropsDeep,
} from '../dist/components/Button.js';
import { IconButton as IconButtonDeep } from '../dist/components/IconButton.js';
import { CopyButton as CopyButtonDeep } from '../dist/components/CopyButton.js';
import { Badge as BadgeDeep } from '../dist/components/Badge.js';
import { Input as InputDeep } from '../dist/components/Input.js';
import { Textarea as TextareaDeep } from '../dist/components/Textarea.js';
import { Spinner as SpinnerDeep } from '../dist/components/Spinner.js';
import { Progress as ProgressDeep } from '../dist/components/Progress.js';
import { FileUpload as FileUploadDeep } from '../dist/components/FileUpload.js';
import { Separator as SeparatorDeep } from '../dist/components/Separator.js';
import { ScrollArea as ScrollAreaDeep } from '../dist/components/ScrollArea.js';
import { LanguagesIcon as LanguagesIconDeep } from '../dist/icons/LanguagesIcon.js';
import { Card as CardDeep } from '../dist/components/Card.js';
import { Avatar as AvatarDeep } from '../dist/components/Avatar.js';
import { DropdownMenu as DropdownMenuDeep } from '../dist/components/DropdownMenu.js';
import { Popover as PopoverDeep } from '../dist/components/Popover.js';
import { Select as SelectDeep } from '../dist/components/Select.js';
import { Combobox as ComboboxDeep } from '../dist/components/Combobox.js';
import { Sheet as SheetDeep } from '../dist/components/Sheet.js';
import { SidePanel as SidePanelDeep } from '../dist/components/SidePanel.js';
import { Dialog as DialogDeep } from '../dist/components/Dialog.js';
import { AlertDialog as AlertDialogDeep } from '../dist/components/AlertDialog.js';
import { Checkbox as CheckboxDeep } from '../dist/components/Checkbox.js';
import { Switch as SwitchDeep } from '../dist/components/Switch.js';
import {
  RadioGroup as RadioGroupDeep,
  RadioGroupItem as RadioGroupItemDeep,
} from '../dist/components/RadioGroup.js';
import { Toaster as ToasterDeep } from '../dist/components/Toast.js';
import {
  Alert as AlertDeep,
  AlertTitle as AlertTitleDeep,
  AlertDescription as AlertDescriptionDeep,
  AlertAction as AlertActionDeep,
} from '../dist/components/Alert.js';
import {
  Breadcrumb as BreadcrumbDeep,
  BreadcrumbLink as BreadcrumbLinkDeep,
  BreadcrumbPage as BreadcrumbPageDeep,
} from '../dist/components/Breadcrumb.js';
import {
  ToggleGroup as ToggleGroupDeep,
  ToggleGroupItem as ToggleGroupItemDeep,
} from '../dist/components/ToggleGroup.js';
import { TreeView as TreeViewDeep } from '../dist/components/TreeView.js';
import {
  Stat as StatDeep,
  StatValue as StatValueDeep,
  StatLabel as StatLabelDeep,
  StatGroup as StatGroupDeep,
} from '../dist/components/Stat.js';

// A couple of representative typed prop checks (surface shape, not just names).
const _buttonProps: ButtonProps = { intent: 'primary', size: 'md' };
const _iconButtonProps: IconButtonProps = { intent: 'ghost', size: 'md', 'aria-label': 'Close' };
const _badgeProps: BadgeProps = { variant: 'success', children: 'ok' };
const _avatarProps: AvatarProps = { size: 'md', shape: 'circle' };
const _switchProps: SwitchProps = { checked: true };
const _radioItemProps: RadioGroupItemProps = { value: 'a' };
const _toggleGroupProps: ToggleGroupProps = { size: 'sm', defaultValue: ['list'] };
const _toggleGroupItemProps: ToggleGroupItemProps = { value: 'list' };
const _treeViewProps: TreeViewProps = { 'aria-label': 'Taxonomy', defaultExpanded: ['a'] };
const _treeViewItemProps: TreeViewItemProps = { value: 'a', disabled: true };
const _toasterProps: ToasterProps = {
  position: 'top-center',
  label: 'Notifications',
  closeLabel: 'Close',
};
const _toastOptions: ToastOptions = { title: 'Saved', variant: 'success' };
const _alertProps: AlertProps = { variant: 'warning' };
// `render` makes the title a heading of the consumer's level.
const _alertTitleProps: AlertTitleProps = { render: createElement('h3') };
// The navigation region must be named; `render` hands a level to a router link.
const _breadcrumbProps: BreadcrumbProps = { 'aria-label': 'Breadcrumb' };
const _breadcrumbLinkProps: BreadcrumbLinkProps = { render: createElement('a', { href: '/' }) };
// While it overflows the zone is a region: its name is required.
const _scrollAreaProps: ScrollAreaProps = { 'aria-label': 'Brief summary' };
const _alertDialogActionProps: AlertDialogActionProps = { intent: 'destructive' };
// The list of figures must be named; `render` makes a Stat a link to what it counts.
const _statGroupProps: StatGroupProps = { 'aria-labelledby': 'hosting' };
const _statProps: StatProps = { render: createElement('a', { href: '/lessons' }) };
// A visible label, or an icon-only button named by `aria-label`; the copied,
// failed and manual-copy texts are the application's, required.
const _copyButtonProps: CopyButtonProps = {
  value: 'https://example.com/consent',
  copiedLabel: 'Link copied',
  failedLabel: "The link couldn't be copied",
  manualCopyHint: 'Select it and copy it with Ctrl+C.',
  children: 'Copy the link',
};
const _iconOnlyCopyButtonProps: CopyButtonProps = {
  value: 'ABC-123',
  copiedLabel: 'Code copied',
  failedLabel: "The code couldn't be copied",
  manualCopyHint: 'Select it and copy it with Ctrl+C.',
  'aria-label': 'Copy the code',
};
// A status the person must be told about carries its words: `statusText` is
// required for stalled, failed and complete, optional while progressing.
const _progressProps: ProgressProps = {
  label: 'Uploading panama.html',
  value: 4.2,
  max: 11,
  valueText: '4.2 MB of 11 MB',
};
const _failedProgressProps: ProgressProps = {
  label: 'Uploading panama.html',
  value: null,
  status: 'failed',
  statusText: 'The upload failed.',
};
// @ts-expect-error A failed task without the words that announce it.
const _silentFailureProps: ProgressProps = { label: 'Uploading', value: 3, status: 'failed' };
const _progressStatus: ProgressStatus = 'stalled';
// Every word is the application's: the label, what is accepted and the four
// button and hint texts are required.
const _fileUploadProps: FileUploadProps = {
  label: 'Presentation file',
  description: 'One .html file, 100 MB at most.',
  accept: '.html,text/html',
  maxSize: 100_000_000,
  chooseLabel: 'Choose a file',
  dropHint: 'or drop it here',
  changeLabel: 'Choose another',
  removeLabel: 'Remove',
};
// @ts-expect-error A FileUpload without the words of its buttons.
const _wordlessFileUploadProps: FileUploadProps = { label: 'File', description: 'Any file.' };
function _explainTheRejection(rejection: FileRejection): string {
  switch (rejection.reason) {
    case 'type':
      return rejection.accept;
    case 'size':
      return `${rejection.size} > ${rejection.maxSize}`;
    case 'count':
      return `${rejection.files.length} files`;
  }
}
const _buttonPropsDeep: ButtonPropsDeep = { intent: 'secondary' };

// Type-level presence guard for the remaining public prop types (referencing
// each here counts as a use, so `noUnusedLocals` / no-unused-vars pass while
// still failing the build if any type disappears from the barrel).
export type _PublicPropTypes = [
  InputProps,
  TextareaProps,
  SpinnerProps,
  SeparatorProps,
  LanguagesIconProps,
  CardProps,
  SelectProps<string>,
  ComboboxProps<string>,
  SheetProps,
  SidePanelProps,
  SidePanelContentProps,
  DialogProps,
  AlertDialogProps,
  CheckboxProps,
  RadioGroupProps,
  ToggleGroupProps,
  TreeViewItemLabelProps,
  TreeViewItemDescriptionProps,
  TreeViewGroupProps,
  ToastProviderProps,
  UseToastReturnValue,
  AlertDescriptionProps,
  AlertActionProps,
  AlertVariant,
  BreadcrumbListProps,
  BreadcrumbItemProps,
  BreadcrumbTextProps,
  BreadcrumbPageProps,
  BreadcrumbSeparatorProps,
  StatValueProps,
  StatLabelProps,
  CopyToClipboardError,
];

// Touch every binding so nothing is flagged as unused (surface presence check).
export const _smoke = [
  Button,
  buttonVariants,
  IconButton,
  iconButtonVariants,
  CopyButton,
  Badge,
  badgeVariants,
  Input,
  inputVariants,
  Textarea,
  textareaVariants,
  Spinner,
  spinnerVariants,
  Progress,
  _progressProps,
  _failedProgressProps,
  _silentFailureProps,
  _progressStatus,
  FileUpload,
  _fileUploadProps,
  _wordlessFileUploadProps,
  _explainTheRejection,
  Separator,
  ScrollArea,
  LanguagesIcon,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  cardVariants,
  Avatar,
  AvatarImage,
  AvatarFallback,
  AvatarGroup,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  Popover,
  PopoverTrigger,
  PopoverContent,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxItem,
  Sheet,
  SheetTrigger,
  SheetContent,
  sheetVariants,
  SidePanel,
  SidePanelTrigger,
  SidePanelContent,
  SidePanelHeader,
  SidePanelTitle,
  SidePanelDescription,
  SidePanelFooter,
  SidePanelClose,
  Dialog,
  DialogTrigger,
  DialogContent,
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogAction,
  AlertDialogCancel,
  Checkbox,
  Switch,
  RadioGroup,
  RadioGroupItem,
  cn,
  // deep-import subpaths
  ButtonDeep,
  IconButtonDeep,
  CopyButtonDeep,
  _copyButtonProps,
  _iconOnlyCopyButtonProps,
  BadgeDeep,
  InputDeep,
  TextareaDeep,
  SpinnerDeep,
  ProgressDeep,
  FileUploadDeep,
  SeparatorDeep,
  ScrollAreaDeep,
  _scrollAreaProps,
  LanguagesIconDeep,
  CardDeep,
  AvatarDeep,
  DropdownMenuDeep,
  PopoverDeep,
  SelectDeep,
  ComboboxDeep,
  SheetDeep,
  SidePanelDeep,
  DialogDeep,
  AlertDialogDeep,
  _alertDialogActionProps,
  CheckboxDeep,
  SwitchDeep,
  RadioGroupDeep,
  RadioGroupItemDeep,
  ToggleGroupDeep,
  ToggleGroupItemDeep,
  ToggleGroup,
  ToggleGroupItem,
  _toggleGroupProps,
  _toggleGroupItemProps,
  TreeView,
  TreeViewItem,
  TreeViewItemLabel,
  TreeViewItemDescription,
  TreeViewGroup,
  TreeViewDeep,
  _treeViewProps,
  _treeViewItemProps,
  ToasterDeep,
  ToastProvider,
  Toaster,
  useToast,
  _toasterProps,
  _toastOptions,
  Alert,
  AlertTitle,
  AlertDescription,
  AlertAction,
  alertVariants,
  AlertDeep,
  AlertTitleDeep,
  AlertDescriptionDeep,
  AlertActionDeep,
  _alertProps,
  _alertTitleProps,
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbText,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbDeep,
  BreadcrumbLinkDeep,
  BreadcrumbPageDeep,
  _breadcrumbProps,
  _breadcrumbLinkProps,
  Stat,
  StatValue,
  StatLabel,
  StatGroup,
  StatDeep,
  StatValueDeep,
  StatLabelDeep,
  StatGroupDeep,
  _statGroupProps,
  _statProps,
  _buttonProps,
  _iconButtonProps,
  _badgeProps,
  _avatarProps,
  _switchProps,
  _radioItemProps,
  _buttonPropsDeep,
];
