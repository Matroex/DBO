import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Only rules that catch bugs, no style rules. Old violations are frozen in
// eslint-suppressions.json; new ones fail. Fix some, then: npm run lint -- --prune-suppressions
export default [
  {ignores: ['dist/**', 'node_modules/**', 'backups/**']},
  js.configs.recommended,
  {
    languageOptions: {ecmaVersion: 2023, sourceType: 'module', globals: globals.node},
    // No eslint-disable comments: an exception belongs in this file, where review sees it.
      linterOptions: {noInlineConfig: true},
    rules: {
      'no-unused-vars': ['error', {args: 'none', caughtErrors: 'none', ignoreRestSiblings: true}],
      'no-empty': ['error', {allowEmptyCatch: false}],
      eqeqeq: ['error', 'smart'],
    },
  },
  // Browser code must not see Node globals; Playwright tests need both (page.evaluate).
  {files: ['public/**', 'src/client/**'], languageOptions: {globals: {...globals.browser, ...Object.fromEntries(Object.keys(globals.node).filter(name => !(name in globals.browser)).map(name => [name, 'off']))}}},
  {files: ['test/**'], languageOptions: {globals: {...globals.browser, ...globals.node}}},
  {
    files: ['src/**/*.mjs', 'src/**/*.ts'],
    languageOptions: {parser: tseslint.parser, parserOptions: {project: './tsconfig.check.json', tsconfigRootDir: import.meta.dirname}},
    plugins: {'@typescript-eslint': tseslint.plugin},
    rules: {
      // An unhandled rejection kills the server process.
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/await-thenable': 'error',
      // pool and client are untyped (any), so the promise rules above cannot see database queries.
      'no-restricted-syntax': ['error', {selector: 'ExpressionStatement > CallExpression[callee.property.name="query"]', message: 'await the query or handle it with .catch'}],
      '@typescript-eslint/ban-ts-comment': ['error', {'ts-expect-error': true}],
    },
  },
  {files: ['**/*.ts'], rules: {'no-undef': 'off', 'no-unused-vars': 'off'}},
];
