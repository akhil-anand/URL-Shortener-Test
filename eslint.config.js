import js from '@eslint/js'
import globals from 'globals'

export default [
  { ignores: ['coverage/**', 'dist/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: { globals: globals.nodeBuiltin }
  }
]
