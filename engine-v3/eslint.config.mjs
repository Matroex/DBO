import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import {queryHandled} from './tools/query-rule.mjs';
import {ownKey} from './tools/own-key-rule.mjs';

// Only rules that catch bugs, no style rules. Old violations are frozen in
// eslint-suppressions.json; new ones fail. Fix some, then: npm run lint -- --prune-suppressions
// A player's INSERT takes FOR KEY SHARE on the revision it references while already holding its table. FOR UPDATE on
// the revision makes it wait there, and a publication's LOCK TABLE ... NOWAIT then fails (M44).
const revisionLock = {
  message: 'Lock content_revisions rows with FOR NO KEY UPDATE: FOR UPDATE stalls player inserts that reference the revision.',
  // Without OF every joined row is locked; with OF only the named ones, so look for the revision or its alias there.
  selector: `:matches(${[
    'content_revisions[^;]*FOR\\s+UPDATE(?!\\s+OF)',
    'FOR\\s+UPDATE\\s+OF\\s+(?:\\w+\\s*,\\s*)*content_revisions\\b',
    'content_revisions(?:\\s+AS)?\\s+(\\w+)\\b[^;]*FOR\\s+UPDATE\\s+OF\\s+(?:\\w+\\s*,\\s*)*\\1\\b',
  ].flatMap(sql => [`Literal[value=/${sql}/i]`, `TemplateElement[value.raw=/${sql}/i]`]).join(', ')})`,
};
// [T-056] the tests of the pace of the climb pass their own timer to autoSend; a second argument in the game would replace it.
const towerPace = {
  message: 'Pass only the callback: the timer argument of autoSend is for tests.',
  selector: 'CallExpression[callee.property.name="autoSend"][arguments.length>1]',
};
// The default ceiling of 10 ignores the published item_scaling.maxUpgrade (ADR 0024): take it from publishedCeiling
// or from the audited definitions.
const upgradeCeiling = {
  message: 'Pass the ceiling: without the fourth argument questUpgradeDestination ignores the published upgrade limit.',
  selector: 'CallExpression:matches([callee.name="questUpgradeDestination"], [callee.property.name="questUpgradeDestination"])[arguments.length<4]',
};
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
  {files: ['public/**'], rules: {'no-restricted-syntax': ['error', towerPace]}},
  {
    files: ['test/**'],
    languageOptions: {globals: {...globals.browser, ...globals.node}},
    // A test that matches the text of a module passes while the behaviour is broken and fails on a rename.
    rules: {'no-restricted-syntax': ['error', {
      selector: ':matches(CallExpression, NewExpression) > Literal[value=/^\\.\\.\\/(public|src)\\/.+\\.(mjs|ts)$/]',
      message: 'Do not assert on the source text of a module. Import the function and call it; if it is buried in public/play.mjs, move it to its own module.',
    }, {
      selector: 'CallExpression[callee.object.name="browser"][callee.property.name="newPage"], CallExpression[callee.property.name=/^(newContext|launchPersistentContext)$/]',
      message: 'Open tabs with isolatedPage() from test/browser-page.mjs: without it a request can hang when the last route is removed.',
    }]},
  },
  // The first two walk the import graph, so the source is their subject; browser-page.mjs is the one place that may open a context.
  {files: ['test/served-imports.test.mjs', 'test/play-preload.test.mjs', 'test/browser-page.mjs'], rules: {'no-restricted-syntax': 'off'}},
  {
    files: ['src/**/*.mjs', 'src/**/*.ts'],
    languageOptions: {parser: tseslint.parser, parserOptions: {project: './tsconfig.check.json', tsconfigRootDir: import.meta.dirname}},
    plugins: {'@typescript-eslint': tseslint.plugin, local: {rules: {'query-handled': queryHandled, 'own-key': ownKey}}},
    rules: {
      // An unhandled rejection kills the server process.
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/await-thenable': 'error',
      'local/query-handled': 'error',
      'local/own-key': 'error',
      '@typescript-eslint/ban-ts-comment': ['error', {'ts-expect-error': true}],
    },
  },
  // loadMap asks the database about the publication and copies the map with its geometry on every call,
  // so one call per row is an N+1 (M22, M24). For names or existence use loadMapNames, which is exempt.
  {files: ['src/battle/world-map-names.mjs', 'src/**/*.ts'], rules: {'no-restricted-syntax': ['error', revisionLock]}},
  {
    files: ['src/**/*.mjs'],
    ignores: ['src/battle/world-map-names.mjs'],
    rules: {'no-restricted-syntax': ['error', revisionLock, towerPace, upgradeCeiling, ...[
      ':matches(ForStatement, ForInStatement, ForOfStatement, WhileStatement, DoWhileStatement) > .body',
      'CallExpression[callee.property.name=/^(map|flatMap|forEach|filter|find|some|every|reduce)$/] > :function',
    ].map(repeated => ({
      selector: `${repeated} CallExpression:matches([callee.name="loadMap"], [callee.property.name="loadMap"])`,
      message: 'loadMap once per row is an N+1. Use loadMapNames (src/battle/world-map-names.mjs) for names or existence, loadMapsById from the same file for whole maps. loadMaps is not a drop-in: it also returns unapproved maps, without geometry, so keep only ids that loadMapNames knows.',
    }))]},
  },
  {files: ['**/*.ts'], rules: {'no-undef': 'off', 'no-unused-vars': 'off'}},
];
