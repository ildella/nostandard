const LOCAL_DEF_TYPES = new Set(['Variable', 'FunctionName', 'ClassName'])
const NULL_OPERATORS = new Set(['==', '!=', '===', '!=='])
const UNDEFINED_OPERATORS = new Set(['===', '!=='])

const UNWRAPPERS = {
  ChainExpression: node => node.expression,
  MemberExpression: node => node.object,
  TaggedTemplateExpression: node => node.tag,
}

const expressionRoot = expression => {
  let current = expression
  while (current && UNWRAPPERS[current.type])
    current = UNWRAPPERS[current.type](current)
  return current
}

const isOptionalLink = node =>
  (node.type === 'MemberExpression' || node.type === 'CallExpression') &&
  node.optional

const isNode = value => Boolean(value) && typeof value.type === 'string'

const childNodes = node => Object.keys(node)
  .filter(key => key !== 'parent')
  .flatMap(key => {
    const value = node[key]
    if (Array.isArray(value))
      return value.filter(isNode)
    return isNode(value) ? [value] : []
  })

export const hasOptionalLink = node =>
  isOptionalLink(node) || childNodes(node).some(hasOptionalLink)

const isNullLiteral = node =>
  node.type === 'Literal' && node.value === null

const otherOperand = node =>
  isNullLiteral(node.right) ? node.left : node.right

const nullOperand = node => {
  if (!NULL_OPERATORS.has(node.operator))
    return null
  if (!isNullLiteral(node.left) && !isNullLiteral(node.right))
    return null
  return otherOperand(node)
}

const isTypeofOperand = node =>
  node.type === 'UnaryExpression' && node.operator === 'typeof'

const isUndefinedLiteral = node =>
  node.type === 'Literal' && node.value === 'undefined'

const typeofArgument = node =>
  isTypeofOperand(node) ? node.argument : null

const undefinedOperand = node => {
  if (!UNDEFINED_OPERATORS.has(node.operator))
    return null
  if (isUndefinedLiteral(node.right))
    return typeofArgument(node.left)
  if (isUndefinedLiteral(node.left))
    return typeofArgument(node.right)
  return null
}

export const comparisonExpression = node =>
  nullOperand(node) ?? undefinedOperand(node)

const findVariable = (name, node, context) => {
  let scope = context.sourceCode.getScope(node)
  while (scope) {
    const variable = scope.set.get(name)
    if (variable)
      return variable
    scope = scope.upper
  }
  return null
}

const defAllows = (def, options) => {
  if (def.type === 'Parameter')
    return options.checkParameters
  if (def.type === 'ImportBinding')
    return options.checkImports
  return LOCAL_DEF_TYPES.has(def.type)
}

export const isLocalValue = (expression, options, context) => {
  const root = expressionRoot(expression)
  if (!root || root.type !== 'Identifier')
    return false
  const variable = findVariable(root.name, root, context)
  if (!variable || variable.defs.length === 0)
    return false
  return defAllows(variable.defs[0], options)
}
