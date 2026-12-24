'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { err, ok, type Result } from 'neverthrow';
import { cn } from '../lib/cn';
import { Button } from './Button';
import styles from './FileUpload.module.css';

/**
 * Gives the application a file the person has on their computer or phone
 * (decision D52): a button that opens the system's file picker, and, where a
 * pointer can drag, a zone to drop it on. It chooses and checks the file; it
 * does not upload it — that is the application's, and `Progress` follows it.
 *
 * - **Before choosing**, `label` says what the file is for and `description`
 *   what is accepted ("One .html file, 100 MB at most"), visible and tied to
 *   the controls.
 * - **Choosing.** The button opens the picker with a click, Enter, Space or a
 *   tap, and works with a screen reader. A file dragged over the zone
 *   highlights it, and dropping it there chooses it; dragging is never the
 *   only way (WCAG 2.5.7). A file dropped elsewhere on the page does not make
 *   the browser leave the page to open it.
 * - **Checking.** With `accept` (as on `<input type="file">`: extensions and
 *   media types) and `maxSize` (bytes, counted in thousands like "MB"),
 *   a file that does not fit is turned away as soon as it is chosen or
 *   dropped, by mouse, keyboard or finger alike, and never reaches
 *   `onFileChange`: `onFileReject` gets the reason and the facts that explain
 *   it (`type`, `size` with both sizes, or `count` when several were dropped).
 *   The application then says why in `error`, in its words.
 * - **Chosen.** The zone shows the file's name and size, formatted for
 *   `locale`, with `changeLabel` (choose another) and `removeLabel`. When a
 *   file is chosen while the focus is on the component, the focus moves to
 *   `changeLabel`, which reads the file's name and size; removing it puts the
 *   focus back on `chooseLabel`.
 * - **Errors.** `error` is the application's message — a rejection, or what
 *   it found reading the file ("This is not a presentation exported from
 *   Claude") — shown under the zone with an icon, tied to the controls and
 *   announced from a region that exists from the start. The application
 *   clears it when a new file arrives in `onFileChange`.
 * - **One file.** It takes one file; dropping several is a `count` rejection.
 *   Several files is a later, compatible addition.
 * - **In a form**, `name` sends the chosen file with the form, as a native
 *   file field would.
 *
 * Controlled with `file` and `onFileChange`, or not with `defaultFile`.
 * Pharos puts no text in it: `label`, `description`, `chooseLabel`,
 * `dropHint`, `changeLabel`, `removeLabel` and `error` come from the
 * application, localised.
 *
 * @example
 * <FileUpload
 *   label="Presentation file"
 *   description="One .html file exported from Claude, 100 MB at most."
 *   accept=".html,text/html"
 *   maxSize={100_000_000}
 *   chooseLabel="Choose a file"
 *   dropHint="or drop it here"
 *   changeLabel="Choose another"
 *   removeLabel="Remove"
 *   file={file}
 *   onFileChange={setFile}
 *   onFileReject={explainTheRejection}
 *   error={rejectionMessage}
 * />
 */
export interface FileUploadProps {
  /** What the file is for, visible above the zone; it names the group. */
  label: ReactNode;
  /** What is accepted, visible before choosing and tied to the controls. */
  description: ReactNode;
  /**
   * The files accepted, as `<input type="file" accept>` takes them: a comma-
   * separated list of extensions (`.html`) and media types (`text/html`,
   * `image/*`). Without it any type is accepted.
   */
  accept?: string;
  /** The largest file accepted, in bytes. */
  maxSize?: number;
  /** The chosen file, controlled. `null` when none is chosen. */
  file?: File | null;
  /** The file chosen at first, uncontrolled. */
  defaultFile?: File | null;
  /** A file was chosen and fits, or (`null`) the chosen one was removed. */
  onFileChange?: (file: File | null) => void;
  /** A file was turned away: why, and the facts that explain it. */
  onFileReject?: (rejection: FileRejection) => void;
  /** The application's message about the file, shown under the zone and announced. */
  error?: ReactNode;
  /** The button that opens the picker: "Choose a file". */
  chooseLabel: string;
  /** Beside it, where a pointer can drag: "or drop it here". */
  dropHint: string;
  /** Once chosen, the button that chooses another: "Choose another". */
  changeLabel: string;
  /** Once chosen, the button that removes it: "Remove". */
  removeLabel: string;
  /** Nothing can be chosen, dropped or removed — while it uploads, say. */
  disabled?: boolean;
  /** Sends the chosen file with the form under this name. */
  name?: string;
  /** The locale the file's size is formatted in. Defaults to the browser's. */
  locale?: Intl.LocalesArgument;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

/** Why a file was turned away, with the facts that explain it. */
export type FileRejection =
  | { reason: 'type'; file: File; accept: string }
  | { reason: 'size'; file: File; size: number; maxSize: number }
  | { reason: 'count'; files: File[]; maxCount: 1 };

export function FileUpload({
  label,
  description,
  accept,
  maxSize,
  file: controlledFile,
  defaultFile = null,
  onFileChange,
  onFileReject,
  error,
  chooseLabel,
  dropHint,
  changeLabel,
  removeLabel,
  disabled = false,
  name,
  locale,
  className,
  ref,
}: FileUploadProps) {
  const [uncontrolledFile, setUncontrolledFile] = useState<File | null>(defaultFile);
  const file = controlledFile === undefined ? uncontrolledFile : controlledFile;
  const [dragging, setDragging] = useState(false);
  // Each choice in the picker gets a new native field: Firefox does not open
  // the picker again from a field that already opened it, every time.
  const [fieldKey, setFieldKey] = useState(0);
  const dragDepth = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement | null>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const changeButton = useRef<HTMLButtonElement>(null);
  const focusAfterChange = useRef<'change' | 'choose' | null>(null);
  const labelId = useId();
  const descriptionId = useId();
  const fileId = useId();
  const errorId = useId();
  const hasError = error !== undefined && error !== null && error !== false && error !== '';

  useGuardAgainstLeavingThePageOnDrop();

  useEffect(
    function keepTheFormFieldInStep() {
      if (!input.current || name === undefined) return;
      putInTheField(input.current, file);
    },
    [file, name, fieldKey],
  );

  useEffect(
    function moveTheFocusAfterAChange() {
      const target = focusAfterChange.current;
      focusAfterChange.current = null;
      if (target === 'change') changeButton.current?.focus();
      if (target === 'choose') chooseButton.current?.focus();
    },
    [file],
  );

  function focusIsHere(): boolean {
    const active = document.activeElement;
    return active === null || active === document.body || !!root.current?.contains(active);
  }

  function setFile(next: File | null) {
    if (controlledFile === undefined) setUncontrolledFile(next);
    onFileChange?.(next);
  }

  function receive(files: File[]) {
    checkTheFiles(files, accept, maxSize).match(
      function accepted(accepted) {
        if (focusIsHere()) focusAfterChange.current = 'change';
        setFile(accepted);
      },
      function rejected(rejection) {
        // The new native field gets the file chosen before, if any, from
        // `keepTheFormFieldInStep`.
        onFileReject?.(rejection);
      },
    );
  }

  function openThePicker() {
    input.current?.click();
  }

  function remove() {
    focusAfterChange.current = 'choose';
    if (input.current) input.current.value = '';
    setFile(null);
  }

  function chosenInThePicker(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    if (files.length === 0) return;
    // A new field takes its place, empty, so choosing the same file again is
    // a change; a form gets the accepted file in it from `keepTheFormFieldInStep`.
    setFieldKey(function nextField(key) {
      return key + 1;
    });
    receive(files);
  }

  function dragEnter(event: DragEvent<HTMLDivElement>) {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    if (disabled) return;
    dragDepth.current += 1;
    setDragging(true);
  }

  function dragOver(event: DragEvent<HTMLDivElement>) {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
  }

  function dragLeave(event: DragEvent<HTMLDivElement>) {
    if (!carriesFiles(event) || disabled) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (disabled) return;
    receive(Array.from(event.dataTransfer.files));
  }

  function setRootRef(node: HTMLDivElement | null) {
    root.current = node;
    if (typeof ref === 'function') return ref(node);
    if (ref) ref.current = node;
  }

  const describedBy = cn(descriptionId, hasError && errorId);

  return (
    <div
      ref={setRootRef}
      role="group"
      aria-labelledby={labelId}
      data-pharos-state={file ? 'chosen' : 'empty'}
      data-pharos-dragging={dragging || undefined}
      data-pharos-invalid={hasError || undefined}
      data-pharos-disabled={disabled || undefined}
      className={cn(styles.fileUpload, className)}
    >
      <div id={labelId} data-pharos-slot="file-upload-label" className={styles.label}>
        {label}
      </div>
      <div
        id={descriptionId}
        data-pharos-slot="file-upload-description"
        className={styles.description}
      >
        {description}
      </div>
      <div
        data-pharos-slot="file-upload-zone"
        className={styles.zone}
        onDragEnter={dragEnter}
        onDragOver={dragOver}
        onDragLeave={dragLeave}
        onDrop={drop}
      >
        {file ? (
          <>
            <div className={styles.file}>
              <FileIcon />
              <div id={fileId} className={styles.fileText}>
                <span data-pharos-slot="file-upload-name" className={styles.fileName}>
                  {file.name}
                </span>{' '}
                <span data-pharos-slot="file-upload-size" className={styles.fileSize}>
                  {formatSize(file.size, locale)}
                </span>
              </div>
            </div>
            <div className={styles.actions}>
              <Button
                ref={changeButton}
                intent="secondary"
                size="sm"
                disabled={disabled}
                aria-describedby={cn(fileId, describedBy)}
                onClick={openThePicker}
              >
                {changeLabel}
              </Button>
              <Button intent="ghost" size="sm" disabled={disabled} onClick={remove}>
                {removeLabel}
              </Button>
            </div>
          </>
        ) : (
          <div className={styles.empty}>
            <UploadIcon />
            <Button
              ref={chooseButton}
              intent="secondary"
              disabled={disabled}
              aria-describedby={describedBy}
              onClick={openThePicker}
            >
              {chooseLabel}
            </Button>
            <span data-pharos-slot="file-upload-drop-hint" className={styles.dropHint}>
              {dropHint}
            </span>
          </div>
        )}
      </div>
      <div id={errorId} role="alert" data-pharos-slot="file-upload-error" className={styles.error}>
        {hasError && (
          <>
            <ErrorIcon />
            <span>{error}</span>
          </>
        )}
      </div>
      <input
        key={fieldKey}
        ref={input}
        type="file"
        name={name}
        accept={accept}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        className={styles.input}
        onChange={chosenInThePicker}
      />
    </div>
  );
}

FileUpload.displayName = 'FileUpload';

/**
 * The one file that fits, or why the files were turned away: several files,
 * a type `accept` does not list, or a size over `maxSize`.
 */
function checkTheFiles(
  files: File[],
  accept: string | undefined,
  maxSize: number | undefined,
): Result<File, FileRejection> {
  if (files.length !== 1) return err({ reason: 'count', files, maxCount: 1 });
  const [file] = files as [File];
  if (accept !== undefined && !isAccepted(file, accept)) {
    return err({ reason: 'type', file, accept });
  }
  if (maxSize !== undefined && file.size > maxSize) {
    return err({ reason: 'size', file, size: file.size, maxSize });
  }
  return ok(file);
}

/**
 * Whether `accept` lists the file, the way the browser's picker reads it: an
 * extension matches the end of the name, ignoring case; `type/*` any subtype;
 * a full media type the file's own. A dropped file may come without a type,
 * so its extension is what decides then.
 */
function isAccepted(file: File, accept: string): boolean {
  const tokens = accept
    .split(',')
    .map(function trimmed(token) {
      return token.trim().toLowerCase();
    })
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const fileName = file.name.toLowerCase();
  const fileType = file.type.toLowerCase();
  return tokens.some(function matches(token) {
    if (token.startsWith('.')) return fileName.endsWith(token);
    if (token.endsWith('/*')) return fileType.startsWith(token.slice(0, -1));
    return fileType === token;
  });
}

const SIZE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;

/** "11.5 MB", in thousands like the size the application states in `description`. */
function formatSize(bytes: number, locale: Intl.LocalesArgument): string {
  let unit = 0;
  let amount = bytes;
  while (amount >= 1000 && unit < SIZE_UNITS.length - 1) {
    amount /= 1000;
    unit += 1;
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: SIZE_UNITS[unit],
    unitDisplay: 'short',
    maximumFractionDigits: unit === 0 ? 0 : 1,
  }).format(amount);
}

function carriesFiles(event: { dataTransfer: DataTransfer | null }): boolean {
  return !!event.dataTransfer && Array.from(event.dataTransfer.types).includes('Files');
}

/** Puts the file in the native field, so a form sends it; empties it with `null`. */
function putInTheField(field: HTMLInputElement, file: File | null) {
  if (file === null) {
    field.value = '';
    return;
  }
  if (field.files?.length === 1 && field.files[0] === file) return;
  // `DataTransfer` builds a FileList; a browser without it keeps the field as it is.
  if (typeof DataTransfer === 'undefined') return;
  const transfer = new DataTransfer();
  transfer.items.add(file);
  field.files = transfer.files;
}

/**
 * A file dropped outside a zone makes the browser open it in place of the
 * page, and the person loses what they were doing. While a FileUpload is on
 * the page, such a drop does nothing — unless something else there takes it
 * (it called `preventDefault` first) or it lands on a native file field.
 */
function useGuardAgainstLeavingThePageOnDrop() {
  useEffect(function guardThePage() {
    function keepThePage(event: globalThis.DragEvent) {
      if (event.defaultPrevented || !carriesFiles(event)) return;
      const target = event.target;
      if (target instanceof HTMLInputElement && target.type === 'file') return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    }
    window.addEventListener('dragover', keepThePage);
    window.addEventListener('drop', keepThePage);
    return function stopGuarding() {
      window.removeEventListener('dragover', keepThePage);
      window.removeEventListener('drop', keepThePage);
    };
  }, []);
}

/** Lucide `upload` (ISC; see THIRD-PARTY-NOTICES.md). Decorative. */
function UploadIcon() {
  return (
    <svg
      data-pharos-icon="upload"
      className={styles.zoneIcon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m17 8-5-5-5 5" />
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    </svg>
  );
}

/** Lucide `file` (ISC; see THIRD-PARTY-NOTICES.md). Decorative: the name says it. */
function FileIcon() {
  return (
    <svg
      data-pharos-icon="file"
      className={styles.fileIcon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
      <path d="M14 2v5a1 1 0 0 0 1 1h5" />
    </svg>
  );
}

/** Lucide `circle-alert`, as `Alert`'s destructive icon. Decorative: the message says it. */
function ErrorIcon() {
  return (
    <svg
      data-pharos-icon="circle-alert"
      className={styles.errorIcon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  );
}
