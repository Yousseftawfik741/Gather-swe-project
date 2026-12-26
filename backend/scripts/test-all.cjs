const { spawnSync } = require('node:child_process');
const { readdirSync, readFileSync } = require('node:fs');
require('dotenv').config({ quiet: true });

const mainName = 'gather_pr16_test';
const builderName = 'gather_event_builder_test';
function testUrl(value, name) {
  const url = new URL(value);
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || url.hostname !== 'localhost' || url.pathname !== '/' + name) {
    throw new Error('Testing requires the isolated localhost database ' + name);
  }
  return url.href;
}
const original = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
if (!original) throw new Error('Set TEST_DATABASE_URL to the local gather_pr16_test database.');
const main = testUrl(original, mainName);
const builderCandidate = new URL(main);
builderCandidate.pathname = '/' + builderName;
const builder = testUrl(process.env.BUILDER_TEST_DATABASE_URL || builderCandidate.href, builderName);
const files = readdirSync('src/tests').filter(file => file.endsWith('.test.ts')).map(file => 'src/tests/' + file);
const grouped = files.reduce((groups, file) => {
  groups[readFileSync(file, 'utf8').includes(builderName) ? 1 : 0].push(file);
  return groups;
}, [[], []]);
let status = 0;
for (let i = 0; i < 2; i++) {
  if (!grouped[i].length) continue;
  console.log('Running tests:', i ? builderName : mainName);
  const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-concurrency=1', ...grouped[i]], {
    stdio: 'inherit', env: { ...process.env, DATABASE_URL: i ? builder : main }
  });
  if (result.error) throw result.error;
  if (result.status !== 0) status = 1;
}
process.exitCode = status;
