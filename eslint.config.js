// ESLint：不具合を拾うルールだけ（整形はしない。docs/decisions.md の D6）
// prototype/ の classic script は、ほかのファイルのトップレベルの名前を共有している。
// その名前はここでファイルを読んで自動で集めるので、関数を足しても設定を直す必要はない。
const fs = require('fs');
const path = require('path');
const globals = require('globals');
const espree = require('espree');

const PROTO = path.join(__dirname, 'prototype');
const protoFiles = fs.readdirSync(PROTO).filter(f => f.endsWith('.js'));

// トップレベルの const / let / var / function / class を、そのファイルが出す名前として拾う
// （ESLint に付いてくる構文解析器 espree を使う。const a = 1, b = 2; や分割代入も拾える）
function topLevelNames(file) {
  const names = {};
  const src = fs.readFileSync(path.join(PROTO, file), 'utf8');
  const add = (id, kind) => { names[id] = kind === 'const' ? 'readonly' : 'writable'; };
  const collect = (node, kind) => {
    if (!node) return;
    if (node.type === 'Identifier') add(node.name, kind);
    else if (node.type === 'ObjectPattern') node.properties.forEach(p => collect(p.type === 'RestElement' ? p.argument : p.value, kind));
    else if (node.type === 'ArrayPattern') node.elements.forEach(e => collect(e, kind));
    else if (node.type === 'AssignmentPattern') collect(node.left, kind);
    else if (node.type === 'RestElement') collect(node.argument, kind);
  };
  for (const n of espree.parse(src, { ecmaVersion: 2022, sourceType: 'script' }).body) {
    if (n.type === 'VariableDeclaration') n.declarations.forEach(d => collect(d.id, n.kind));
    else if ((n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') && n.id) names[n.id.name] = 'readonly';
  }
  return names;
}
const exported = Object.fromEntries(protoFiles.map(f => [f, topLevelNames(f)]));
const sharedFor = file => Object.assign({}, ...protoFiles.filter(f => f !== file).map(f => exported[f]));

const bugRules = {
  'no-undef': 'error',
  'no-const-assign': 'error',
  'no-redeclare': ['error', { builtinGlobals: false }],   // render-core.js の moveTo はブラウザの window.moveTo と同名（わざと上書きしている）
  'no-dupe-keys': 'error',
  'no-dupe-args': 'error',
  'no-duplicate-case': 'error',
  'no-unreachable': 'error',
  'no-self-assign': 'error',
  'no-func-assign': 'error',
  'no-import-assign': 'error',
  'no-unsafe-negation': 'error',
  'use-isnan': 'error',
  'valid-typeof': 'error',
  'no-unused-vars': ['warn', { vars: 'local', args: 'none', caughtErrors: 'none' }],
};

module.exports = [
  { ignores: ['node_modules/**', 'test-results/**', 'playwright-report/**'] },
  ...protoFiles.map(file => ({
    files: [`prototype/${file}`],
    languageOptions: { sourceType: 'script', ecmaVersion: 2022, globals: { ...globals.browser, ...sharedFor(file) } },
    rules: bugRules,
  })),
  {
    files: ['tools/**/*.js', 'eslint.config.js', 'playwright.config.js'],
    languageOptions: { sourceType: 'commonjs', ecmaVersion: 2022, globals: globals.node },
    rules: bugRules,
  },
  {
    // テストは Node で動くが、page.evaluate の中はブラウザで動く
    files: ['tests/**/*.js'],
    languageOptions: { sourceType: 'commonjs', ecmaVersion: 2022, globals: { ...globals.node, localStorage: 'readonly' } },
    rules: bugRules,
  },
];
