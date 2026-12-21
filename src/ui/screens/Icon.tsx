/** Small line icons for the home screen. Inline SVG: no icon font, no third-party assets. */
const PATHS = {
  play: 'M8 5.5v13l10.5-6.5z',
  bolt: 'M13 3 5 13.5h6L10 21l8-10.5h-6z',
  target:
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-4.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0-3.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  map: 'M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6zm0 0v14m6-12v14',
  chart: 'M4 20h16M7 16v-4m5 4V8m5 8v-6',
  data: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  flask: 'M9.5 3h5M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7.5 15h9',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
