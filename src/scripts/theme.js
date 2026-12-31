export const THEMES = ['light', 'dark']
export const THEME_CHANGE_EVENT = 'theme-change'

const STORAGE_KEY = 'theme'

function applyTheme(theme) {
	document.documentElement.dataset.theme = theme
	window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: { theme } }))
}

function saveTheme(theme) {
	try {
		localStorage.setItem(STORAGE_KEY, theme)
	} catch {
		// The storage can be blocked: the theme still works, only until the page is closed
	}
}

function getSystemTheme() {
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function readSavedTheme() {
	try {
		return localStorage.getItem(STORAGE_KEY)
	} catch {
		// The storage can be blocked, which is the same as having nothing saved
		return null
	}
}

// Returns the theme of the page. Without a known one, the styles show the light theme
export function getTheme() {
	const { theme } = document.documentElement.dataset
	return THEMES.includes(theme) ? theme : 'light'
}

// Changes the theme of the page and of the next visits. Expects one of THEMES and ignores the rest
export function setTheme(theme) {
	if (!THEMES.includes(theme)) return

	applyTheme(theme)
	saveTheme(theme)
}

// Changes from light to dark and back
export function toggleTheme() {
	setTheme(getTheme() === 'dark' ? 'light' : 'dark')
}

// Applies the theme that setTheme saved in a previous visit. Without one, it is the theme that the
// page already has in data-theme or, if it has none, the one of the system
export function restoreTheme() {
	const theme = readSavedTheme()

	if (THEMES.includes(theme)) applyTheme(theme)
	else if (!THEMES.includes(document.documentElement.dataset.theme)) applyTheme(getSystemTheme())
}
