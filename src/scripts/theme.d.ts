export type Theme = 'light' | 'dark'

export const THEMES: readonly Theme[]
export const THEME_CHANGE_EVENT: 'theme-change'

export function getTheme(): Theme
export function setTheme(theme: Theme): void
export function toggleTheme(): void
/** Applies the saved theme. Without one, keeps the `data-theme` of the page or, if it has none, follows the system */
export function restoreTheme(): void
