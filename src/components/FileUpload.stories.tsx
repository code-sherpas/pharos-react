import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { FileUpload, type FileRejection, type FileUploadProps } from './FileUpload';

/**
 * `FileUpload` gives the application a file the person has on their computer
 * or phone: a button that opens the system's picker, and, where a pointer can
 * drag, a zone to drop it on. It says what is accepted before anything is
 * chosen, turns away a file of the wrong type or size at once — the
 * application says why, in `error` — shows the chosen file's name and size,
 * and lets the person choose another or remove it.
 *
 * It does not upload the file: the application does, and follows it with
 * `Progress`. One file at a time. The application writes every word.
 */
const meta: Meta<typeof FileUpload> = {
  title: 'Components/FileUpload',
  component: FileUpload,
  decorators: [
    function Column(Story) {
      return (
        <div style={{ maxInlineSize: '36rem' }}>
          <Story />
        </div>
      );
    },
  ],
};

export default meta;
type Story = StoryObj<typeof FileUpload>;

const MB = 1_000_000;

const words = {
  label: 'Presentation file',
  description: 'One .html file exported from Claude, 100 MB at most.',
  accept: '.html,text/html',
  maxSize: 100 * MB,
  chooseLabel: 'Choose a file',
  dropHint: 'or drop it here',
  changeLabel: 'Choose another',
  removeLabel: 'Remove',
} satisfies Partial<FileUploadProps>;

/** A file of `size` bytes, as the person's computer would give it. */
function aFile(name: string, size: number, type = 'text/html'): File {
  const file = new File(['<!doctype html>'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

/** Drops `files` on `target` the way a browser reports a drag from the desktop. */
function dropFiles(target: Element, files: File[]) {
  const dataTransfer = new DataTransfer();
  for (const file of files) dataTransfer.items.add(file);
  for (const type of ['dragenter', 'dragover', 'drop']) {
    target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
  }
}

/** The application's words for each rejection, as Stories would write them. */
function explain(rejection: FileRejection): string {
  const megabytes = new Intl.NumberFormat('en', { style: 'unit', unit: 'megabyte' });
  switch (rejection.reason) {
    case 'type':
      return `${rejection.file.name} is not an .html file. In Claude, choose Share › Export › HTML and pick that file.`;
    case 'size':
      return `${rejection.file.name} is ${megabytes.format(Math.round(rejection.size / MB))}, over the ${megabytes.format(rejection.maxSize / MB)} limit. Export it again with smaller images.`;
    case 'count':
      return `You dropped ${rejection.files.length} files. Choose only the presentation's .html file.`;
  }
}

/** The application around it: keeps the file and says why one was turned away. */
function Uploader(props: Partial<FileUploadProps>) {
  const [file, setFile] = useState<File | null>(props.defaultFile ?? null);
  const [error, setError] = useState<string | undefined>(undefined);
  return (
    <FileUpload
      {...words}
      {...props}
      defaultFile={undefined}
      file={file}
      onFileChange={function keep(next) {
        setFile(next);
        setError(undefined);
      }}
      onFileReject={function sayWhy(rejection) {
        setError(explain(rejection));
      }}
      error={props.error ?? error}
    />
  );
}

/** Nothing chosen yet: what is accepted, the button, and where a pointer can, the zone to drop on. */
export const Default: Story = {
  render: function DefaultStory() {
    return <Uploader />;
  },
  parameters: {
    visual: { modes: { base: { width: 1200 }, narrow: { width: 320 } }, states: ['focus'] },
  },
  play: async function saysWhatItAccepts({ canvasElement }) {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('group', { name: 'Presentation file' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Choose a file' })).toHaveAccessibleDescription(
      'One .html file exported from Claude, 100 MB at most.',
    );
  },
};

/**
 * Dropping a file that fits chooses it: its name and size, and the buttons to
 * choose another or remove it. Removing it brings the button back, focused.
 */
export const Chosen: Story = {
  render: function ChosenStory() {
    return <Uploader />;
  },
  parameters: { visual: { modes: { base: { width: 1200 }, narrow: { width: 320 } } } },
  play: async function dropAndRemove({ canvasElement }) {
    const canvas = within(canvasElement);
    const zone = canvasElement.querySelector('[data-pharos-slot="file-upload-zone"]') as Element;
    dropFiles(zone, [aFile('code-sherpas-panama.html', 11_500_000)]);
    await expect(await canvas.findByText('code-sherpas-panama.html')).toBeVisible();
    await expect(canvas.getByText('11.5 MB')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Remove' }));
    await expect(canvas.getByRole('button', { name: 'Choose a file' })).toHaveFocus();
    dropFiles(zone, [aFile('code-sherpas-panama.html', 11_500_000)]);
    await expect(await canvas.findByText('code-sherpas-panama.html')).toBeVisible();
  },
};

/**
 * A file over the size is turned away at once: it is never chosen, and the
 * application says why under the zone, announced. The person can choose
 * another right there.
 */
export const TurnedAway: Story = {
  render: function TurnedAwayStory() {
    return <Uploader />;
  },
  parameters: { visual: { modes: { base: { width: 1200 }, narrow: { width: 320 } } } },
  play: async function tooLarge({ canvasElement }) {
    const canvas = within(canvasElement);
    const zone = canvasElement.querySelector('[data-pharos-slot="file-upload-zone"]') as Element;
    dropFiles(zone, [aFile('code-sherpas-panama.html', 140 * MB)]);
    const alert = canvas.getByRole('alert');
    await waitFor(function explained() {
      return expect(alert).toHaveTextContent(
        'code-sherpas-panama.html is 140 MB, over the 100 MB limit.',
      );
    });
    await expect(canvas.getByRole('group')).toHaveAttribute('data-pharos-state', 'empty');
    await expect(canvas.getByRole('button', { name: 'Choose a file' })).toBeEnabled();
  },
};

/**
 * Every reason a file is turned away reaches the application with its facts:
 * a type it does not accept, a size over the limit, or several files at once.
 */
export const EveryRejection: Story = {
  render: function EveryRejectionStory() {
    return <Uploader />;
  },
  parameters: { visual: { disable: true } },
  play: async function eachReason({ canvasElement }) {
    const canvas = within(canvasElement);
    const zone = canvasElement.querySelector('[data-pharos-slot="file-upload-zone"]') as Element;
    const alert = canvas.getByRole('alert');
    dropFiles(zone, [aFile('panama.pdf', MB, 'application/pdf')]);
    await waitFor(function wrongType() {
      return expect(alert).toHaveTextContent('panama.pdf is not an .html file.');
    });
    dropFiles(zone, [aFile('a.html', MB), aFile('b.html', MB)]);
    await waitFor(function several() {
      return expect(alert).toHaveTextContent('You dropped 2 files.');
    });
    dropFiles(zone, [aFile('panama.html', MB)]);
    await expect(await canvas.findByText('panama.html')).toBeVisible();
    await expect(alert).toBeEmptyDOMElement();
  },
};

/**
 * The application read the chosen file and found it is not what it needs:
 * its message shows under the file, which stays chosen, with the button to
 * choose another.
 */
export const ContentError: Story = {
  render: function ContentErrorStory() {
    return (
      <Uploader
        defaultFile={aFile('notes.html', 240_000)}
        error="notes.html is not a presentation exported from Claude. Choose the file you exported with Share › Export › HTML."
      />
    );
  },
  parameters: { visual: { modes: { base: { width: 1200 }, narrow: { width: 320 } } } },
  play: async function errorBesideTheFile({ canvasElement }) {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('notes.html')).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: 'Choose another' }),
    ).toHaveAccessibleDescription(
      'notes.html 240 kB One .html file exported from Claude, 100 MB at most. notes.html is not a presentation exported from Claude. Choose the file you exported with Share › Export › HTML.',
    );
  },
};

/** A file dragged over the zone highlights it: a solid blue border on a blue fill. */
export const DraggedOver: Story = {
  render: function DraggedOverStory() {
    return <Uploader />;
  },
  play: async function dragOver({ canvasElement }) {
    const zone = canvasElement.querySelector('[data-pharos-slot="file-upload-zone"]') as Element;
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(aFile('panama.html', MB));
    zone.dispatchEvent(
      new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer }),
    );
    const group = within(canvasElement).getByRole('group');
    await waitFor(function highlighted() {
      return expect(group).toHaveAttribute('data-pharos-dragging');
    });
  },
};

/** While the chosen file uploads, nothing can be chosen, dropped or removed. */
export const Disabled: Story = {
  render: function DisabledStory() {
    return <Uploader defaultFile={aFile('code-sherpas-panama.html', 11_500_000)} disabled />;
  },
  play: async function nothingCanChange({ canvasElement }) {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Choose another' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Remove' })).toBeDisabled();
  },
};

/**
 * In a form, `name` sends the chosen file with it, as a native file field
 * would; a file turned away afterwards leaves the earlier one in place.
 */
export const InAForm: Story = {
  render: function InAFormStory() {
    return (
      <form aria-label="New presentation">
        <Uploader name="presentation" />
      </form>
    );
  },
  parameters: { visual: { disable: true } },
  play: async function sentWithTheForm({ canvasElement }) {
    const canvas = within(canvasElement);
    const form = canvas.getByRole('form', { name: 'New presentation' }) as HTMLFormElement;
    const zone = canvasElement.querySelector('[data-pharos-slot="file-upload-zone"]') as Element;
    dropFiles(zone, [aFile('panama.html', 11 * MB)]);
    await expect(await canvas.findByText('panama.html')).toBeVisible();
    await waitFor(function sent() {
      return expect((new FormData(form).get('presentation') as File | null)?.name).toBe(
        'panama.html',
      );
    });
    dropFiles(zone, [aFile('huge.html', 140 * MB)]);
    await waitFor(function explained() {
      return expect(canvas.getByRole('alert')).toHaveTextContent('huge.html is 140 MB');
    });
    await expect((new FormData(form).get('presentation') as File | null)?.name).toBe('panama.html');
  },
};

/** Long names and messages wrap inside the column; nothing scrolls sideways at 320 px. */
export const LongTexts: Story = {
  render: function LongTextsStory() {
    return (
      <Uploader
        label="The presentation you exported from Claude, ready to share with clients"
        defaultFile={aFile(
          'code-sherpas-panama-final-version-with-every-client-figure-and-contact.html',
          99_400_000,
        )}
        error="This presentation has an embedded video on slide 12, which Stories cannot show yet. Remove it in Claude, export it again and choose the new file."
      />
    );
  },
  parameters: { visual: { modes: { narrow: { width: 320 } } } },
  play: async function staysInside({ canvasElement }) {
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
  },
};
