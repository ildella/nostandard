import {
  comparisonExpression,
  hasOptionalLink,
  isLocalValue,
} from './no-schrodinger-ast.js'

const DEFAULTS = {
  allow: [],
  checkParameters: false,
  checkImports: false,
  checkOptionalCalls: false,
  checkNullish: false,
  checkUndefinedChecks: true,
}

const isReportable = (expression, options, context) =>
  Boolean(expression) &&
  !hasOptionalLink(expression) &&
  isLocalValue(expression, options, context)

const shortText = (node, context) => {
  const text = context.sourceCode.getText(node)
  return text.length > 60 ? `${text.slice(0, 57)}...` : text
}

const memberHandler = (options, context, report) => node => {
  if (!node.optional)
    return
  if (!isLocalValue(node, options, context))
    return
  report(node, node.object)
}

const callHandler = (options, context, report) => node => {
  if (!options.checkOptionalCalls || !node.optional)
    return
  if (!isLocalValue(node.callee, options, context))
    return
  report(node, node.callee)
}

const nullishHandler = (options, context, report) => node => {
  if (!options.checkNullish || node.operator !== '??')
    return
  if (hasOptionalLink(node.left))
    return
  if (!isLocalValue(node.left, options, context))
    return
  report(node, node.left)
}

const comparisonHandler = (options, context, report) => node => {
  if (!options.checkUndefinedChecks)
    return
  const expression = comparisonExpression(node)
  if (!isReportable(expression, options, context))
    return
  report(node, expression)
}

export const noSchrodinger = {
  meta: {
    type: 'suggestion',

    docs: {
      description: 'Disallow defensive optional access on values the code' +
        ' creates',
    },

    schema: [
      {
        type: 'object',
        properties: {
          allow: {type: 'array', items: {type: 'string'}},
          checkParameters: {type: 'boolean'},
          checkImports: {type: 'boolean'},
          checkOptionalCalls: {type: 'boolean'},
          checkNullish: {type: 'boolean'},
          checkUndefinedChecks: {type: 'boolean'},
        },
        additionalProperties: false,
      },
    ],

    messages: {
      schrodinger: 'Schrodinger access: {{expr}} may or may not exist.' +
        ' A value your code creates is complete or it throws.' +
        ' Find where it is created and make it total; do not guard here.',
    },
  },

  create: context => {
    const options = {...DEFAULTS, ...context.options[0] ?? {}}
    const allow = options.allow.map(pattern => new RegExp(pattern))

    const isAllowed = expression => allow.some(pattern =>
      pattern.test(context.sourceCode.getText(expression)))

    const report = (node, receiver) => {
      if (isAllowed(receiver))
        return
      context.report({
        node,
        messageId: 'schrodinger',
        data: {expr: shortText(node, context)},
      })
    }

    return {
      MemberExpression: memberHandler(options, context, report),
      CallExpression: callHandler(options, context, report),
      LogicalExpression: nullishHandler(options, context, report),
      BinaryExpression: comparisonHandler(options, context, report),
    }
  },
}
