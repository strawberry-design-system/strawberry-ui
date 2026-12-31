// Reads the API of the components from the code itself: the names, the types and the descriptions come
// from src/index.d.ts, and the defaults, the parts and the slots from the classes. It only understands
// what that file uses, and not TypeScript in general

const toAttribute = name => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)

const cleanComment = comment => comment?.replace(/^\s*\*/gm, '').replace(/\s+/g, ' ').trim() ?? ''

const COMMENT = String.raw`(?:/\*\*((?:(?!\*/)[^])*)\*/\s*)?`

function parseAliases(types) {
	const aliases = Object.fromEntries([...types.matchAll(/^export type (\w+) = (.+)$/gm)].map(([, name, type]) => [name, type]))

	// Any other string is also accepted there, which is what the description says
	for (const name of Object.keys(aliases)) aliases[name] = aliases[name].replace(' | (string & {})', '')

	return aliases
}

// Changes the names of the types by their options, so that the table shows them
function expand(type, aliases) {
	const expanded = type.replace(/\b[A-Z]\w+\b/g, name => aliases[name] ?? name)
	const [, options, excluded] = expanded.match(/^Exclude<(.+), (.+)>$/) ?? []

	return options ? options.split(' | ').filter(option => option !== excluded).join(' | ') : expanded
}

function parseMembers(body, aliases) {
	const members = new Map()

	for (const [, comment, modifier, name, parameters, type] of body.matchAll(
		new RegExp(String.raw`^\t${COMMENT}(readonly |get |set )?(\w+)(\(.*?\))?(?:: (.+))?$`, 'gm')
	)) {
		const isAccessor = modifier === 'get ' || modifier === 'set '
		const isMethod = Boolean(parameters) && !isAccessor

		// The getter and the setter are the same property
		if (members.has(name)) continue

		members.set(name, {
			name: isMethod ? `${name}${parameters}` : name,
			isMethod,
			isReadonly: modifier === 'readonly ',
			type: expand(type, aliases),
			description: cleanComment(comment)
		})
	}

	return [...members.values()]
}

function parseClasses(types, aliases) {
	const pattern = new RegExp(String.raw`${COMMENT}(?:export|declare) class (\w+) extends (\w+) \{([^]*?)\n?\}\n`, 'g')

	return Object.fromEntries([...types.matchAll(pattern)].map(([, comment, name, parent, body]) => [name, {
		parent,
		description: cleanComment(comment),
		members: parseMembers(body, aliases)
	}]))
}

function formatDefault(value) {
	const [first] = [value].flat()
	return typeof first === 'string' ? `'${first}'` : String(first)
}

function getTokens(template, attribute) {
	const pattern = new RegExp(String.raw`\s${attribute}="([^"]+)"`, 'g')
	return [...new Set([...template.matchAll(pattern)].flatMap(([, value]) => value.split(/,?\s+/)))]
}

// Returns, for each tag: description, members, parts and slots
export function readApi(types, getComponent = tag => customElements.get(tag)) {
	const aliases = parseAliases(types)
	const classes = parseClasses(types, aliases)

	const read = tag => {
		const [, className] = types.match(new RegExp(`'${tag}': (\\w+)`))
		const component = getComponent(tag)
		const { props, template, observedAttributes } = component
		const members = []
		let description = ''

		for (let name = className; classes[name]; name = classes[name].parent) {
			description ||= classes[name].description

			// What every native form field also has is explained once, in the page
			const inherited = classes[name].members.filter(member => name !== 'SbFormElement' || member.name in props)
			members.push(...inherited.filter(member => !member.isReadonly && !members.some(other => other.name === member.name)))
		}

		return {
			description,
			members: members.map(member => ({
				...member,
				attribute: observedAttributes.includes(toAttribute(member.name)) ? toAttribute(member.name) : null,
				default: member.name in props ? formatDefault(props[member.name]) : null
			})),
			parts: ['part', 'exportparts'].flatMap(attribute => getTokens(template, attribute)),
			slots: [...template.matchAll(/<slot name="([^"]+)"/g)].map(([, name]) => name)
		}
	}

	return Object.fromEntries([...types.matchAll(/^\t\t'(sb-[\w-]+)'/gm)].map(([, tag]) => [tag, read(tag)]))
}
