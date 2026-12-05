// Stand-in headshots for the Avatar demos, drawn here instead of fetched from
// a photo service: a story that loads an image from the network renders
// differently whenever that service is slow, down or changes its photo, and
// every story is a visual test. Demo artwork only — never part of the bundle.

function headshot(background: string, skin: string, clothes: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
<rect width="96" height="96" fill="${background}"/>
<circle cx="48" cy="38" r="18" fill="${skin}"/>
<path d="M14 96c2-20 16-32 34-32s32 12 34 32z" fill="${clothes}"/>
</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const HEADSHOT_A = headshot('#c7d2fe', '#f1c7a5', '#3730a3');
export const HEADSHOT_B = headshot('#fde68a', '#8d5a3b', '#065f46');
export const HEADSHOT_C = headshot('#fbcfe8', '#e0ac85', '#9d174d');
export const HEADSHOT_D = headshot('#bae6fd', '#c68863', '#1e3a8a');
export const HEADSHOT_E = headshot('#d9f99d', '#f5d0b5', '#3f6212');
