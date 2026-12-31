import { getTheme, restoreTheme, setTheme } from '../src/index.js'
import { readApi } from './api.js'

const byId = id => document.getElementById(id)

function create(tag, props = {}, ...children) {
	const element = Object.assign(document.createElement(tag), props)
	element.append(...children)
	return element
}

// The descriptions mark the code with backticks
const formatText = text => text.split(/`([^`]+)`/).map((part, index) => index % 2 ? create('code', { textContent: part }) : part)

function setUpTheme() {
	restoreTheme()
	byId('theme').checked = getTheme() === 'dark'
	byId('theme').addEventListener('change', event => setTheme(event.target.checked ? 'dark' : 'light'))
}

// Without the indentation that it has in the page
function getSource(template) {
	const lines = template.innerHTML.replace(/=""/g, '').replace(/^\n|\s+$/g, '').split('\n')
	const indentation = lines[0].match(/^\t*/)[0]
	return lines.map(line => line.replace(indentation, '')).join('\n')
}

function addCopyButton(pre) {
	const button = create('sb-button', { size: 'small', variant: 'ghost', tone: 'neutral', type: 'button', textContent: 'Copy' })

	button.addEventListener('click', async () => {
		await navigator.clipboard.writeText(pre.textContent)
		button.textContent = 'Copied'
		setTimeout(() => { button.textContent = 'Copy' }, 2000)
	})

	// Focusable, so that the keyboard can scroll it
	pre.tabIndex = 0
	const wrapper = create('div', { className: 'code' })
	pre.replaceWith(wrapper)
	wrapper.append(pre, button)
}

// Each <template> becomes the example working, followed by its code. Inside a template nothing runs,
// so the code is still exactly what was written
function showExample(template) {
	const pre = create('pre', {}, create('code', { textContent: getSource(template) }))
	const preview = create('div', { className: 'preview' }, document.importNode(template.content, true))
	template.replaceWith(create('div', { className: 'example' }, preview, pre))
}

function createRow({ name, attribute, isMethod, type, default: defaultValue, description }) {
	const names = create('td', {}, create('code', { textContent: name }))

	if (!isMethod && attribute !== name) {
		names.append(create('br'), create('small', {}, ...(attribute ? [create('code', { textContent: attribute })] : ['only a property'])))
	}

	return create('tr', {},
		names,
		create('td', {}, create('code', { textContent: type })),
		create('td', {}, defaultValue === null ? '' : create('code', { textContent: defaultValue })),
		create('td', {}, ...formatText(description))
	)
}

function createTable(tag, members) {
	const head = create('tr', {}, ...['Name', 'Type', 'Default', 'Description'].map(textContent => create('th', { scope: 'col', textContent })))
	const table = create('table', {}, create('thead', {}, head), create('tbody', {}, ...members.map(createRow)))
	const wrapper = create('div', { className: 'table', tabIndex: 0, role: 'region' }, table)

	wrapper.setAttribute('aria-label', `Properties of ${tag}`)
	return wrapper
}

const createList = (label, names) => create('sb-text', {}, `${label}: `, ...names.flatMap((name, index) => [index ? ', ' : '', create('code', { textContent: name })]))

function createReference(tag, { description, members, parts, slots }) {
	const reference = create('div', { className: 'reference' },
		create('sb-heading', { as: 'h3', size: 'medium', textContent: `<${tag}>` })
	)

	if (description) reference.append(create('sb-text', {}, ...formatText(description)))
	if (members.length > 0) reference.append(createTable(tag, members))
	if (slots.length > 0) reference.append(createList('Slots', slots))
	if (parts.length > 0) reference.append(createList('Parts', parts))
	return reference
}

async function showLinks() {
	const links = await (await fetch('./links.json')).json()
	links.sort((a, b) => a.label.localeCompare(b.label))
	byId('links').append(...links.flatMap(({ label, address }, index) => [index ? ' · ' : '', create('sb-link', { to: address, textContent: label })]))
}

function createMenu(sections) {
	return create('sb-drawer-list', {}, ...sections.map(section => create('sb-drawer-item', {
		to: `#${section.id}`,
		textContent: section.querySelector('sb-heading').textContent
	})))
}

function setUpMenus(sections) {
	const menus = [byId('sidebar'), byId('drawer-menu')].map(parent => {
		const menu = createMenu(sections)
		parent.append(menu)
		return menu
	})

	byId('open-menu').addEventListener('click', () => byId('drawer-menu').show())
	byId('drawer-menu').addEventListener('click', event => {
		if (event.target.localName === 'sb-drawer-item') byId('drawer-menu').close()
	})

	const markCurrent = () => {
		const isAtEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1
		const current = isAtEnd ? sections.length - 1 : Math.max(sections.findLastIndex(section => section.getBoundingClientRect().top < 160), 0)

		for (const menu of menus) {
			const item = menu.children[current]
			if (item.selected) continue

			for (const other of menu.children) other.selected = other === item

			// Not scrollIntoView(), which could also move the page
			menu.scrollTop = item.offsetTop - menu.offsetTop - menu.clientHeight / 2
		}
	}

	window.addEventListener('scroll', markCurrent, { passive: true })
	markCurrent()
}

async function showDocumentation() {
	const sections = [...document.querySelectorAll('main > section')]
	const types = await (await fetch('../src/index.d.ts')).text()
	const api = readApi(types)

	document.querySelectorAll('template').forEach(showExample)
	document.querySelectorAll('pre').forEach(addCopyButton)

	for (const section of sections) {
		for (const tag of section.dataset.tags?.split(' ') ?? []) section.append(createReference(tag, api[tag]))
	}

	setUpMenus(sections)

	// The browser looked for the section before the examples pushed it down
	if (location.hash) byId(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView()
}

setUpTheme()
showLinks()
showDocumentation()
