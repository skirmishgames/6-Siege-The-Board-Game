// Add a reviewed fan mission to js/data/fanmissions.js from the link in a submission email.
// Usage:
//   node tools/add-fan-mission.js "<mission link or .6siege.json file>" [--credit "Name"] [--id slug] [--version 1]
//     [--test "What should playtesters check?"]... [--change "1.1: what changed"] [--note "design note"]
// --test can be repeated; the questions show as "What to test" and go into the feedback email.
// Updating a mission: run it again with the same --id and a new --version. Its test notes, changes and playtest log are kept
// unless new ones are given (a --change line is added to the list).
// Log a playtest by adding { date, version, players, result, notes } to its "playtests" list in js/data/fanmissions.js.
// A mission counts as playtested after 3 logged playtests.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');

const root = path.join(__dirname, '..');
const dataFile = path.join(root, 'js/data/fanmissions.js');
const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : undefined; };
const opts = name => args.flatMap((a, i) => a === '--' + name ? [args[i + 1]] : []);
const src = args[0];
if (!src) { console.error('Give the mission link or file as the first argument.'); process.exit(1); }

function decodeLink(s) {
  let code = s.trim();
  const at = code.indexOf('#/shared/');
  if (at >= 0) code = code.slice(at + 9);
  code = code.replace(/[^A-Za-z0-9_-]/g, '');
  const bytes = Buffer.from(code.slice(1).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  if (code[0] === 'z') return JSON.parse(zlib.inflateRawSync(bytes).toString('utf8'));
  if (code[0] === 'j') return JSON.parse(bytes.toString('utf8'));
  throw new Error('That does not look like a mission link.');
}

const raw = fs.existsSync(src) ? JSON.parse(fs.readFileSync(src, 'utf8')) : decodeLink(src);
const ctx = { window: {} }; ctx.SIEGE = ctx.window.SIEGE = {};
vm.createContext(ctx);
['maps.js', 'fanmissions.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, 'js/data', f), 'utf8'), ctx));
const maps = ctx.SIEGE.maps.map(m => m.id);
if (!maps.includes(raw.map)) throw new Error('Unknown map: ' + raw.map);

const keep = ['title', 'author', 'map', 'mode', 'rounds', 'squad', 'briefing', 'objective', 'winAtt', 'winDef', 'rules', 'squads', 'modules', 'components', 'markers'];
const mission = {};
keep.forEach(k => { if (raw[k] !== undefined) mission[k] = raw[k]; });
if (opt('credit')) mission.author = opt('credit');
const slug = s => String(s || 'mission').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
const id = opt('id') || slug(mission.title);
const entry = {
  id,
  version: opt('version') || '1',
  added: new Date().toISOString().slice(0, 10),
  designNote: opt('note') || '',
  testNotes: opts('test'),
  changes: opts('change'),
  playtests: [],
  mission
};
const list = ctx.SIEGE.fanMissions.filter(f => f.id !== id);
const old = ctx.SIEGE.fanMissions.find(f => f.id === id);
if (old) {
  entry.added = old.added;
  entry.playtests = old.playtests || [];
  if (!entry.designNote) entry.designNote = old.designNote || '';
  if (!entry.testNotes.length) entry.testNotes = old.testNotes || [];
  entry.changes = (old.changes || []).concat(entry.changes);
}
list.push(entry);
const head = fs.readFileSync(dataFile, 'utf8').split('SIEGE.fanMissions')[0];
fs.writeFileSync(dataFile, head + 'SIEGE.fanMissions = ' + JSON.stringify(list, null, 1) + ';\n');
console.log(`${old ? 'Updated' : 'Added'} "${mission.title}" as ${id} v${entry.version} (${mission.markers ? mission.markers.length : 0} markers, ${list.length} fan missions in total).`);
