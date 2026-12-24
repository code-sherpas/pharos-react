import { describe, expect, it, vi } from 'vitest';
import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { FileUpload, type FileRejection, type FileUploadProps } from '../src/components/FileUpload';

const words = {
  label: 'Presentation file',
  description: 'One .html file, 100 MB at most.',
  chooseLabel: 'Choose a file',
  dropHint: 'or drop it here',
  changeLabel: 'Choose another',
  removeLabel: 'Remove',
} as const;

const MB = 1_000_000;

/** A file of `size` bytes; its content is never read. */
function aFile(name: string, size: number, type = 'text/html'): File {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function renderFileUpload(props: Partial<FileUploadProps> = {}) {
  const onFileChange = vi.fn();
  const onFileReject = vi.fn();
  const result = render(
    <FileUpload
      {...words}
      accept=".html,text/html"
      maxSize={100 * MB}
      onFileChange={onFileChange}
      onFileReject={onFileReject}
      {...props}
    />,
  );
  const field = result.container.querySelector('input[type="file"]') as HTMLInputElement;
  return { ...result, field, onFileChange, onFileReject };
}

/** The person drops `files` on the zone, as a browser reports it. */
function dropOn(zone: Element, files: File[]) {
  const dataTransfer = { files, types: ['Files'], dropEffect: 'none' };
  fireEvent.dragEnter(zone, { dataTransfer });
  fireEvent.dragOver(zone, { dataTransfer });
  fireEvent.drop(zone, { dataTransfer });
}

/**
 * The person picks `file` in the system's picker, opened from the button:
 * the browser fills the native field and fires its change, the focus still
 * on the button that opened it.
 */
function chooseInThePicker(field: HTMLInputElement, file: File) {
  Object.defineProperty(field, 'files', { value: [file], configurable: true });
  fireEvent.change(field);
}

function zone() {
  return document.querySelector('[data-pharos-slot="file-upload-zone"]') as HTMLElement;
}

describe('FileUpload', function describeFileUpload() {
  it('is a group named by its label, saying what it accepts before anything is chosen', function before() {
    renderFileUpload();
    expect(screen.getByRole('group', { name: 'Presentation file' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Choose a file' })).toHaveAccessibleDescription(
      'One .html file, 100 MB at most.',
    );
    expect(screen.getByText('or drop it here')).toBeInTheDocument();
  });

  it('opens the system’s picker from its button, and keeps the native field out of the tab order', async function opensThePicker() {
    const { field } = renderFileUpload();
    const click = vi.spyOn(field, 'click');
    await userEvent.click(screen.getByRole('button', { name: 'Choose a file' }));
    expect(click).toHaveBeenCalledOnce();
    expect(field).toHaveAttribute('tabindex', '-1');
    expect(field).toHaveAttribute('accept', '.html,text/html');
  });

  it('takes a file chosen in the picker, shows its name and size, and moves the focus to choose another', async function chosen() {
    const { field, onFileChange } = renderFileUpload({ locale: 'en' });
    screen.getByRole('button', { name: 'Choose a file' }).focus();
    const file = aFile('panama.html', 11_500_000);
    chooseInThePicker(field, file);
    expect(onFileChange).toHaveBeenCalledWith(file);
    expect(screen.getByText('panama.html')).toBeVisible();
    expect(screen.getByText('11.5 MB')).toBeVisible();
    const change = screen.getByRole('button', { name: 'Choose another' });
    expect(change).toHaveFocus();
    expect(change).toHaveAccessibleDescription(
      'panama.html 11.5 MB One .html file, 100 MB at most.',
    );
  });

  it('formats the size in the application’s locale', async function locale() {
    const { field } = renderFileUpload({ locale: 'es-ES' });
    chooseInThePicker(field, aFile('panama.html', 11_500_000));
    expect(screen.getByText('11,5 MB')).toBeVisible();
  });

  it('takes a file dropped on the zone, highlighting it while dragged over', function dropped() {
    const { onFileChange } = renderFileUpload();
    const group = screen.getByRole('group');
    const dataTransfer = { files: [], types: ['Files'], dropEffect: 'none' };
    fireEvent.dragEnter(zone(), { dataTransfer });
    expect(group).toHaveAttribute('data-pharos-dragging');
    fireEvent.dragLeave(zone(), { dataTransfer });
    expect(group).not.toHaveAttribute('data-pharos-dragging');
    const file = aFile('panama.html', 11 * MB);
    dropOn(zone(), [file]);
    expect(onFileChange).toHaveBeenCalledWith(file);
    expect(group).not.toHaveAttribute('data-pharos-dragging');
    expect(group).toHaveAttribute('data-pharos-state', 'chosen');
  });

  it('accepts by extension a dropped file that comes without a type', function noType() {
    const { onFileChange } = renderFileUpload();
    const file = aFile('PANAMA.HTML', MB, '');
    dropOn(zone(), [file]);
    expect(onFileChange).toHaveBeenCalledWith(file);
  });

  it.each<[string, File[], (rejection: FileRejection) => void]>([
    [
      'a type it does not accept',
      [aFile('panama.pdf', MB, 'application/pdf')],
      function isType(rejection) {
        expect(rejection).toMatchObject({ reason: 'type', accept: '.html,text/html' });
      },
    ],
    [
      'a file over the largest size',
      [aFile('panama.html', 140 * MB)],
      function isSize(rejection) {
        expect(rejection).toMatchObject({ reason: 'size', size: 140 * MB, maxSize: 100 * MB });
      },
    ],
    [
      'several files at once',
      [aFile('a.html', MB), aFile('b.html', MB)],
      function isCount(rejection) {
        expect(rejection).toMatchObject({ reason: 'count', maxCount: 1 });
        expect(rejection.reason === 'count' && rejection.files).toHaveLength(2);
      },
    ],
  ])('turns away %s, saying why, and never hands it over', function rejects(_case, files, check) {
    const { onFileChange, onFileReject } = renderFileUpload();
    dropOn(zone(), files);
    expect(onFileChange).not.toHaveBeenCalled();
    expect(onFileReject).toHaveBeenCalledOnce();
    check(onFileReject.mock.calls[0]?.[0] as FileRejection);
    expect(screen.getByRole('group')).toHaveAttribute('data-pharos-state', 'empty');
  });

  it('turns away a file over the size chosen in the picker too', async function pickerRejects() {
    const { field, onFileChange, onFileReject } = renderFileUpload();
    chooseInThePicker(field, aFile('panama.html', 101 * MB));
    expect(onFileChange).not.toHaveBeenCalled();
    expect(onFileReject).toHaveBeenCalledWith(expect.objectContaining({ reason: 'size' }));
  });

  it('accepts any file when nothing limits it', function anyFile() {
    const { onFileChange } = renderFileUpload({ accept: undefined, maxSize: undefined });
    const file = aFile('photo.jpg', 900 * MB, 'image/jpeg');
    dropOn(zone(), [file]);
    expect(onFileChange).toHaveBeenCalledWith(file);
  });

  it('accepts a media type family', function family() {
    const { onFileChange } = renderFileUpload({ accept: 'image/*', maxSize: undefined });
    dropOn(zone(), [aFile('photo.jpg', MB, 'image/jpeg')]);
    expect(onFileChange).toHaveBeenCalledOnce();
  });

  it('shows the application’s error, tied to the controls, from a region that was already there', function error() {
    const { rerender } = renderFileUpload();
    const region = screen.getByRole('alert');
    expect(region).toBeEmptyDOMElement();
    rerender(
      <FileUpload {...words} error="panama.pdf is a PDF. Choose the .html file Claude exports." />,
    );
    expect(screen.getByRole('alert')).toBe(region);
    expect(region).toHaveTextContent('panama.pdf is a PDF. Choose the .html file Claude exports.');
    expect(screen.getByRole('group')).toHaveAttribute('data-pharos-invalid');
    expect(screen.getByRole('button', { name: 'Choose a file' })).toHaveAccessibleDescription(
      'One .html file, 100 MB at most. panama.pdf is a PDF. Choose the .html file Claude exports.',
    );
  });

  it('shows an error about the chosen file beside it', function contentError() {
    renderFileUpload({
      defaultFile: aFile('panama.html', MB),
      error: 'This is not a presentation exported from Claude.',
    });
    expect(screen.getByText('panama.html')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Choose another' })).toHaveAccessibleDescription(
      'panama.html 1 MB One .html file, 100 MB at most. This is not a presentation exported from Claude.',
    );
  });

  it('removes the file and puts the focus back on choosing one', async function removes() {
    const { onFileChange } = renderFileUpload({ defaultFile: aFile('panama.html', MB) });
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onFileChange).toHaveBeenCalledWith(null);
    expect(screen.queryByText('panama.html')).toBeNull();
    expect(screen.getByRole('button', { name: 'Choose a file' })).toHaveFocus();
  });

  it('does not move the focus when a file arrives while the person is elsewhere', function focusElsewhere() {
    render(
      <>
        <input aria-label="Title" />
        <FileUpload {...words} />
      </>,
    );
    const title = screen.getByRole('textbox', { name: 'Title' });
    title.focus();
    dropOn(zone(), [aFile('panama.html', MB)]);
    expect(title).toHaveFocus();
  });

  it('follows the application when controlled', function controlled() {
    function Controlled() {
      const [file, setFile] = useState<File | null>(null);
      return (
        <>
          <FileUpload {...words} file={file} onFileChange={setFile} />
          <p>{file ? `Chosen: ${file.name}` : 'Nothing chosen'}</p>
        </>
      );
    }
    render(<Controlled />);
    dropOn(zone(), [aFile('panama.html', MB)]);
    expect(screen.getByText('Chosen: panama.html')).toBeInTheDocument();
  });

  it('stays as the application says when controlled and the application keeps its file', function controlledKept() {
    renderFileUpload({ file: null });
    dropOn(zone(), [aFile('panama.html', MB)]);
    expect(screen.getByRole('group')).toHaveAttribute('data-pharos-state', 'empty');
  });

  it('takes nothing while disabled', function disabled() {
    const { onFileChange } = renderFileUpload({ disabled: true });
    expect(screen.getByRole('button', { name: 'Choose a file' })).toBeDisabled();
    dropOn(zone(), [aFile('panama.html', MB)]);
    expect(onFileChange).not.toHaveBeenCalled();
    expect(screen.getByRole('group')).not.toHaveAttribute('data-pharos-dragging');
  });

  it('keeps the browser from leaving the page when a file is dropped beside the zone', function guard() {
    renderFileUpload();
    const outside = createEvent.drop(document.body, {
      dataTransfer: { files: [], types: ['Files'] },
    });
    fireEvent(document.body, outside);
    expect(outside.defaultPrevented).toBe(true);
  });

  it('lets other drops on the page through', function otherDrops() {
    renderFileUpload();
    const text = createEvent.drop(document.body, {
      dataTransfer: { files: [], types: ['text/plain'] },
    });
    fireEvent(document.body, text);
    expect(text.defaultPrevented).toBe(false);
  });

  it('gives the native field the form name', function formName() {
    const { field } = renderFileUpload({ name: 'presentation' });
    expect(field).toHaveAttribute('name', 'presentation');
  });
});
