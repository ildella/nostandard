# Custom rules

NoStandard ships five custom rules from the `nostandard` plugin.

## `nostandard/max-destructured-properties`

`max-params` counts formal parameters only, so a single options object with
a dozen keys looks like one parameter. This rule counts the properties
destructured in a function parameter instead.

Enabled in `base` as `['warn', {max: 3}]`.

```js
// warn: destructures 4 properties, max is 3
const issueLaunch = ({label, planPath, workspace, card}) => {}
```

The message asks to split the function: moving the destructuring into the
body leaves the payload unchanged and simply hides the count.

### Options

- `max` (integer, default `3`) — how many properties a single parameter may
  destructure.

```js
{
  rules: {
    'nostandard/max-destructured-properties': ['warn', {max: 8}],
  },
}
```

### Details

- Applies to `FunctionDeclaration`, `FunctionExpression` and
  `ArrowFunctionExpression` parameters.
- Default parameters are unwrapped: `({a, b} = {}) => {}` is counted.
- `RestElement` (`...rest`) is not counted.
- Only top-level keys of the parameter's `ObjectPattern` are counted.
- Destructuring outside parameters (`const {a} = obj`) is not counted.

## `nostandard/no-empty-sentinel`

`null` and `''` are not a way to say "nothing happened". Absence is `[]`,
or an exception. Enabled only in the functional config, as `'warn'`. It is
not part of `recommended`.

The literal is banned when it is the value of a return (including an arrow
body and a ternary branch), an assignment or initializer, or an operand of
`||` or `??`.

```js
// warn
const missing = null
const blank = ''
const fallback = value || null
const fn = () => null
```

Not banned: comparisons (`x === null`), call arguments (`fn(null)`),
array elements (`[null]`), object properties, `' '`, `{}`, `undefined`.

`undefined` stays on `no-undefined` in `base`. `unicorn/no-null` is a
separate warn and is not this rule.

## `nostandard/no-dynamic-import`

Dynamic `import()` is a second, invisible module graph: no static analysis of
the specifier, a runtime failure mode where a static import gives a build
error, and code splitting that nobody declared. This rule bans the
`ImportExpression` node outright, whatever the specifier.

Enabled in `base` as `'warn'`.

```js
// warn: Dynamic import() is banned.
const mod = await import(specifier)
```

If a project genuinely needs lazy loading, turn the rule off for that project
or for the specific file — instead of banning it in one project with a
`no-restricted-syntax` selector, which is the same ban without a name.

```js
{
  rules: {
    'nostandard/no-dynamic-import': 'off',
  },
}
```

### Details

- Takes no options.
- Matches `ImportExpression`, the AST node introduced by ES2020: dynamic
  imports with a literal specifier, a computed one, a template literal and a
  second `options` argument are all caught.
- Static `import` statements are not affected.
- A dynamic import hidden behind `eval`, `new Function` or a bundled API is
  out of scope: this is an AST rule, not a runtime policy.

## `nostandard/no-schrodinger`

A Schrödinger variable is a value that may or may not exist at a point in the
flow. Our code creates values in one of three ways only: complete, complete
with declared defaults, or not at all (throw). After creation a value is never
indeterminate, so `?.` and the existence checks around it are evidence that
creation is incomplete, not defensive hardening.

The rule is **off by default**: a codebase that never used it has findings to
clean before enabling it at `warn`, and projects that run with
`--max-warnings 0` would fail immediately.

```js
{
  rules: {
    'nostandard/no-schrodinger': ['warn', {}],
  },
}
```

```js
// warn: user is created here, so it must be complete or throw
const user = users.find(item => item.id === id)
return user?.name
```

The fix is not a guard at the consumer: trace the value to where it is
created, make that total, delete the access. A `find`/`get`/`Map.get` that
can miss returns a closed result or throws at the lookup site.

### Scope

The rule reports an optional access only when the value being accessed is a
binding declared in the same file (`const`, `let`, `var`, a function or class
name, including destructuring). These are skipped by default:

- function parameters — optional by contract
- imports — a boundary the file does not own
- globals and `import.meta` (`process.env?.X`, `window?.x`)
- the `catch` binding — unknown by definition
- call results (`getUser()?.name`) and `this.x?.y`

`find`/`get` results held in a local are reported on purpose: the lookup is
where absence must be handled.

### Options

- `allow` (string[], default `[]`) — regular expressions tested against the
  receiver's source text; a match is not reported.
- `checkParameters` (boolean, default `false`) — also report parameters.
- `checkImports` (boolean, default `false`) — also report imported bindings.
- `checkOptionalCalls` (boolean, default `false`) — also report `fn?.()`.
- `checkNullish` (boolean, default `false`) — also report `value ?? fallback`.
- `checkUndefinedChecks` (boolean, default `true`) — report
  `typeof x === 'undefined'` and `x == null` (and `!=`, `===`, `!==` for
  `null`). `x === undefined` is already covered by `no-undefined`.

```js
{
  rules: {
    'nostandard/no-schrodinger': ['warn', {
      allow: ['^cached'],
      checkOptionalCalls: true,
      checkNullish: true,
    }],
  },
}
```

### Details

- Reports `MemberExpression` with `optional: true`, one report per optional
  link: `a?.b?.c` is two findings.
- Optional chains inside a comparison are reported once, at the chain, not
  again at the comparison.
- A ternary used as an existence check (`x ? x.y : …`) and truthiness checks
  (`if (!x.prop)`) are out of scope: they are review findings, not syntax.
- `this.x?.y` is not reported in this version.

## `nostandard/restricted-syntax`

A copy of the core `no-restricted-syntax` under our own ruleId, same options
and same selector language (ESQuery). It exists for one reason: the core rule
is a single global `ruleId`, so a project that configures its own
`no-restricted-syntax` **replaces** the base one — flat config does not merge
rules. With this rule the two can coexist: the project keeps
`no-restricted-syntax` for its local bans, and ours stays on.

Enabled in `base` as `'warn'` with the selectors below.

| Selector | Why |
| --- | --- |
| `MethodDefinition[kind="get"]`, `MethodDefinition[kind="set"]` | no accessors on classes |
| `Property[kind="get"]`, `Property[kind="set"]` | no accessors on object literals |
| `Promise.resolve(null)` | use an exception or a real value |

Spying on `console` is not banned: `spyOn(console, 'log')` and
`jest.spyOn(console, 'log')` are allowed, and there is no selector for them
in the default list.

Options are the core rule's, unchanged:

```js
{
  rules: {
    'nostandard/restricted-syntax': [
      'error',
      'WithStatement',
      {selector: 'TryStatement', message: 'No try/catch blocks.'},
    ],
  },
}
```

A string entry gets the core rule's generated message
(`Using 'Selector' is not allowed.`).

### Details

- The default list lives in `src/configs/restricted-syntax.js`.
- The accessor selectors are exported as `accessorSyntaxList` and the
  `Promise.resolve(null)` one as `promiseSyntaxList`.
- The svelte config applies the rule only to `**/*.svelte`, `**/*.svelte.js`
  and `**/*.svelte.ts`, with the accessor bans off: those files keep the
  `Promise.resolve(null)` ban only.
- Severity is yours: `'off'` silences the whole list for a project, and a
  project-level array replaces it.
- It is still **one** ruleId for all entries: `eslint-disable-next-line
  nostandard/restricted-syntax` silences the whole list on that line. Use the
  named rules (`no-dynamic-import`, `no-accessors`) when you need per-ban
  disables.
- Accessors are a strong opinion. If your project has classes, ORM entities or
  framework components with getters, override the rule or narrow the list.

The plugin is also exported directly, for advanced config composition:

```js
import {plugin} from 'eslint-nostandard/plugin'
```
