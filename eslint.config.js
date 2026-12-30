import typescript from '@typescript-eslint/eslint-plugin'
import parser from '@typescript-eslint/parser'
import hooks from 'eslint-plugin-react-hooks'

export default [
  {
    files: ['**/*.{ts,tsx,mjs}'],
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      'no-prototype-builtins': 'error',
      'no-unsafe-finally': 'error',
      'no-unsafe-optional-chaining': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser },
    plugins: { '@typescript-eslint': typescript, 'react-hooks': hooks },
    rules: {
      '@typescript-eslint/no-unsafe-declaration-merging': 'error',
      '@typescript-eslint/no-non-null-asserted-optional-chain': 'error',
      'react-hooks/rules-of-hooks': 'error',
    },
  },
]
