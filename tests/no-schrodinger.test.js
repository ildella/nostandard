import {Linter} from 'eslint'
import {nostandard} from '../src/index.js'
import {plugin} from '../src/rules/index.js'

const RULE = 'nostandard/no-schrodinger'

const linter = new Linter()

const lint = (source, options) => {
  const config = {
    ...nostandard.base,
    rules: {
      ...nostandard.base.rules,
      [RULE]: ['warn', options ?? {}],
    },
  }
  return linter
    .verify(source, [config])
    .filter(message => message.ruleId === RULE)
}

const LOCAL = 'export const f = () => { const user = {}; return user?.name }'
const PARAMETER = 'export const f = user => user?.name'
const IMPORT = 'import {api} from \'./api.js\'; export const f = () => api?.get'
const OPTIONAL_CALL =
  'export const f = () => { const handler = () => 1; return handler?.() }'
const NULLISH =
  'export const f = () => { const config = {}; return config ?? 80 }'
const UNDEFINED_CHECKS = 'export const f = () => {' +
  ' const user = {};' +
  ' return [typeof user.name === \'undefined\', user.name == null] }'

const REPORTED = [
  {name: 'a local const', source: LOCAL, hits: 1},
  {
    name: 'every optional link in a chain',
    hits: 2,
    source: 'export const f = () => { const user = {};' +
      ' return user?.profile?.name }',
  },
  {
    name: 'computed optional access',
    hits: 1,
    source: 'export const f = () => { const list = []; return list?.[0] }',
  },
  {
    name: 'a destructured local',
    hits: 1,
    source: 'export const f = obj => {' +
      ' const {name} = obj; return name?.length }',
  },
  {
    name: 'a typeof undefined check on a local',
    hits: 1,
    source: 'export const f = () => {' +
      ' const user = {}; return typeof user.name === \'undefined\' }',
  },
  {
    name: 'a loose null check on a local',
    hits: 1,
    source: 'export const f = () => {' +
      ' const user = {}; return user.name == null }',
  },
  {
    name: 'a chain inside a null check, once',
    hits: 1,
    source: 'export const f = () => {' +
      ' const user = {}; return user?.name == null }',
  },
]

const SKIPPED = [
  {name: 'a parameter', source: PARAMETER},
  {name: 'an import', source: IMPORT},
  {name: 'a global', source: 'export const f = () => process.env?.HOME'},
  {name: 'import.meta', source: 'export const f = () => import.meta.env?.MODE'},
  {
    name: 'a catch binding',
    source: 'export const f = () => {' +
      ' try { return 1 } catch (error) { return error?.message } }',
  },
  {
    name: 'a call result',
    source: 'const g = () => ({}); export const f = () => g()?.name',
  },
  {
    name: 'this access',
    source: 'export class Box {' +
      ' constructor (v) { this.value = v }' +
      ' read () { return this.value?.length } }',
  },
  {name: 'an optional call by default', source: OPTIONAL_CALL},
  {name: 'a nullish fallback by default', source: NULLISH},
  {
    name: 'a typeof check on a parameter',
    source: 'export const f = user => typeof user.name === \'undefined\'',
  },
]

const OPTIONS = [
  {
    name: 'checkParameters',
    source: PARAMETER,
    options: {checkParameters: true},
    hits: 1,
  },
  {
    name: 'checkImports',
    source: IMPORT,
    options: {checkImports: true},
    hits: 1,
  },
  {
    name: 'checkOptionalCalls',
    source: OPTIONAL_CALL,
    options: {checkOptionalCalls: true},
    hits: 1,
  },
  {
    name: 'checkNullish',
    source: NULLISH,
    options: {checkNullish: true},
    hits: 1,
  },
  {
    name: 'allow', source: LOCAL, options: {allow: ['^user$']}, hits: 0,
  },
  {
    name: 'checkUndefinedChecks off',
    source: UNDEFINED_CHECKS,
    options: {checkUndefinedChecks: false},
    hits: 0,
  },
]

test('the plugin exports the rule', () => {
  expect(plugin.rules['no-schrodinger']).toBeDefined()
})

test('the rule is off in the base config', () => {
  expect(nostandard.base.rules[RULE]).toBeUndefined()
})

test.each(REPORTED)('$name is reported', ({source, hits}) => {
  expect(lint(source)).toHaveLength(hits)
})

test.each(SKIPPED)('$name is not reported', ({source}) => {
  expect(lint(source)).toHaveLength(0)
})

test.each(OPTIONS)('$name changes the result', ({source, options, hits}) => {
  expect(lint(source, options)).toHaveLength(hits)
})

test('the message explains the concept', () => {
  const [hit] = lint(LOCAL)
  expect(hit.message).toContain('Schrodinger access')
  expect(hit.message).toContain('make it total')
})
