import process from 'node:process';

// The daily latest-version workflow signals when to update both desktop test runners.
export const PINNED_OBSIDIAN = '1.16.2';
export const desktopVersion = process.env.E2E_OBSIDIAN || PINNED_OBSIDIAN;
