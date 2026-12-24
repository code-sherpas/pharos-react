import { useState } from 'react';
import { FileUpload, type FileRejection } from '@code-sherpas/pharos-react';

/** The largest logo the demo takes, in bytes: 2 MB. */
const LOGO_MAX_BYTES = 2_000_000;

const megabytes = new Intl.NumberFormat('en', {
  style: 'unit',
  unit: 'megabyte',
  maximumFractionDigits: 1,
});

/** What the demo says when a file is turned away, with the facts FileUpload gives. */
function explain(rejection: FileRejection): string {
  switch (rejection.reason) {
    case 'type':
      return `${rejection.file.name} is not a PNG or SVG image. Choose your logo as a .png or .svg file.`;
    case 'size':
      return `${rejection.file.name} is ${megabytes.format(rejection.size / 1_000_000)}, over the ${megabytes.format(rejection.maxSize / 1_000_000)} limit. Choose a smaller image.`;
    case 'count':
      return `You dropped ${rejection.files.length} files. Choose only your logo.`;
  }
}

/**
 * Giving the workspace a logo: a FileUpload that takes one PNG or SVG of
 * 2 MB at most (e2e/file-upload.spec.ts). A file of the wrong type or size is
 * turned away and the page says why; an empty file is chosen and then found
 * wanting, as an application that reads the file would; removing the logo
 * brings the button back.
 */
export function WorkspaceLogoField() {
  const [logo, setLogo] = useState<File | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);

  function keep(file: File | null) {
    setLogo(file);
    setError(file && file.size === 0 ? `${file.name} is empty. Choose another image.` : undefined);
  }

  return (
    <div className="workspace-logo">
      <h2>Workspace logo</h2>
      <FileUpload
        label="Logo"
        description="One PNG or SVG image, 2 MB at most. It shows in the top bar."
        accept=".png,.svg,image/png,image/svg+xml"
        maxSize={LOGO_MAX_BYTES}
        chooseLabel="Choose an image"
        dropHint="or drop it here"
        changeLabel="Choose another"
        removeLabel="Remove"
        locale="en"
        file={logo}
        onFileChange={keep}
        onFileReject={function sayWhy(rejection) {
          setError(explain(rejection));
        }}
        error={error}
      />
    </div>
  );
}
