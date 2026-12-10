import {maxDestructuredProperties} from './max-destructured-properties.js'
import {noDynamicImport} from './no-dynamic-import.js'
import {noEmptySentinel} from './no-empty-sentinel.js'
import {noSchrodinger} from './no-schrodinger.js'
import {restrictedSyntax} from './restricted-syntax.js'

export const plugin = {
  meta: {
    name: 'eslint-nostandard',
  },

  rules: {
    'max-destructured-properties': maxDestructuredProperties,
    'no-dynamic-import': noDynamicImport,
    'no-empty-sentinel': noEmptySentinel,
    'no-schrodinger': noSchrodinger,
    'restricted-syntax': restrictedSyntax,
  },
}
