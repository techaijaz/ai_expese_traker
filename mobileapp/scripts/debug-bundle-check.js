const fs = require('fs');
const path = require('path');

const LOG = path.join(__dirname, '..', '..', 'debug-ab13c3.log');
const sessionId = 'ab13c3';

function log(hypothesisId, message, data) {
  const entry = JSON.stringify({
    sessionId,
    runId: 'pre-fix',
    hypothesisId,
    location: 'scripts/debug-bundle-check.js',
    message,
    data,
    timestamp: Date.now(),
  });
  fs.appendFileSync(LOG, `${entry}\n`);
}

const root = path.join(__dirname, '..');
const interPkg = path.join(root, 'node_modules', '@expo-google-fonts', 'inter');

const fontFiles = [
  '100Thin/Inter_100Thin.ttf',
  '400Regular/Inter_400Regular.ttf',
  '500Medium/Inter_500Medium.ttf',
  '600SemiBold/Inter_600SemiBold.ttf',
];

const fontStatus = fontFiles.map((rel) => {
  const full = path.join(interPkg, rel);
  return { file: rel, exists: fs.existsSync(full), size: fs.existsSync(full) ? fs.statSync(full).size : 0 };
});

log('A', 'Inter font file existence check', { fontStatus, allExist: fontStatus.every((f) => f.exists) });

const nestedImports = [
  'app/admin/dashboard.js',
  'app/transaction/[id].js',
  'app/reset-password/[token].js',
];

const importChecks = nestedImports.map((rel) => {
  const full = path.join(root, rel);
  const content = fs.readFileSync(full, 'utf8');
  const usesWrongPath = /from ['"]\.\.\/src\//.test(content);
  const usesCorrectPath = /from ['"]\.\.\/\.\.\/src\//.test(content);
  return { file: rel, usesWrongPath, usesCorrectPath };
});

log('D', 'Nested route import path check', { importChecks });

const layoutContent = fs.readFileSync(path.join(root, 'app', '_layout.js'), 'utf8');
log('B', 'Font import style in _layout.js', {
  usesBarrelInter: /from '@expo-google-fonts\/inter'/.test(layoutContent),
  usesBarrelManrope: /from '@expo-google-fonts\/manrope'/.test(layoutContent),
  usesDirectTtf: /\.ttf'/.test(layoutContent),
});

console.log('Debug checks written to', LOG);
