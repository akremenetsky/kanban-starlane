import { render } from 'preact/compat';

import { c } from './helpers';

// Original Starlane welcome artwork. Obsidian custom icons use a 100 × 100 grid.
const star = 'M351 13Q354 37 376 40Q354 43 351 67Q348 43 326 40Q348 37 351 13Z';
export const starIcon = `<path fill="currentColor" stroke="none" transform="translate(50 50) scale(1.85) translate(-351 -40)" d="${star}"/>`;

export function Star() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="1em"
      height="1em"
      viewBox="324 13 54 54"
      className={c('star')}
    >
      <path d={star} fill="currentColor" />
    </svg>
  );
}

export function Landscape() {
  return (
    <svg className={c('landscape')} viewBox="0 0 480 140" aria-hidden="true" focusable="false">
      <circle cx="351" cy="69" r="48" fill="var(--sl-sun)" />
      <path d="M0 100Q65 29 168 92T342 90T480 70V140H0" fill="var(--sl-far)" />
      <path d="M0 108Q74 67 168 121T371 100T480 87V140H0" fill="var(--sl-mid)" />
      <path d="M0 120Q90 98 174 135T375 119T480 106V140H0" fill="var(--sl-near)" />
      <path
        d="M29 99Q137 115 225 62T350 40"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="4 5"
      />
      <g fill="currentColor">
        <circle cx="95" cy="99" r="5" />
        <circle cx="223" cy="63" r="5" />
        <path d={star} />
      </g>
    </svg>
  );
}

export function addLandscape(container: HTMLElement) {
  render(<Landscape />, container.createDiv());
}

export function Horizon() {
  return (
    <svg className={c('horizon')} viewBox="0 0 330 150" aria-hidden="true" focusable="false">
      <circle cx="207" cy="89" r="52" fill="var(--sl-sun)" />
      <path d="M0 150 Q90 26 175 100 T330 34V150" fill="var(--sl-far)" />
      <path d="M42 150 Q120 68 198 125 T330 68V150" fill="var(--sl-mid)" />
      <path d="M100 150 Q180 144 233 106 T330 116V150" fill="var(--sl-near)" />
      <path d="M24 123Q150 113 195 43" fill="none" stroke="currentColor" strokeDasharray="4 5" />
      <path
        d="M200 14Q202 34 219 36Q202 38 200 56Q198 38 181 36Q198 34 200 14"
        fill="currentColor"
      />
    </svg>
  );
}
