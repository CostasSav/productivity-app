// Desktop-only tests for MyWorkspaceGoals. Never transfer this file to Scriptable. No network or real credentials.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const key = 'myworkspace.widget.read.v1';
const synthetic = 'x'.repeat(43);
const endpoint = 'https://productivity-server-production-3494.up.railway.app/api/widgets/goals';

function goal(id, attention, daysQuiet, extra = {}) {
  return { id, title: 'Goal ' + id, icon: '🎯', color: '#14b8a6', attention, daysQuiet,
    lastActivityDay: attention === 'ok' ? '2026-12-15' : '2026-11-01', recent: attention === 'ok' ? 3 : 0,
    nextMilestone: 'Milestone ' + id, milestones: { done: 1, total: 3 }, ...extra };
}
function snapshot(total = 7, extra = {}) {
  const attention = i => (i === 0 ? 'neglected' : i === 1 ? 'quiet' : 'ok');
  const items = Array.from({ length: Math.min(total, 5) }, (_, i) => goal(i + 1, attention(i), [98, 20, 2, 0, 1][i]));
  return { schemaVersion: 1, date: '2026-12-17', timeZone: 'Europe/Paris', generatedAt: '2026-12-17T12:00:00Z',
    total, needAttention: Math.min(total, 2), reviewDue: true, truncated: total > 5, items, ...extra };
}

async function run(options = {}) {
  const text = [], requests = [], previews = [], stacks = [];
  const store = new Map(options.missing ? [] : [[key, synthetic]]);
  if (options.action) store.set('myworkspace.widget.action.v1', 'y'.repeat(43));
  let widget, completed = false;
  class Element {
    addText(value) { assert.equal(typeof value, 'string'); text.push(value); return {}; }
    addDate(value) { assert.ok(Number.isFinite(value.getTime())); return { applyRelativeStyle() {} }; }
    addStack() { const stack = new Element(); stacks.push(stack); return stack; }
    addImage() { return {}; }
    addSpacer() {}
    centerAlignContent() {}
    setPadding() {}
    async presentSmall() { previews.push('small'); }
    async presentMedium() { previews.push('medium'); }
    async presentLarge() { previews.push('large'); }
  }
  class Request {
    constructor(url) { assert.equal(url, endpoint); requests.push(this); }
    async loadString() {
      assert.equal(this.method, 'GET');
      assert.equal(this.headers.Authorization, 'Bearer ' + synthetic);
      assert.equal(this.allowInsecureRequest, false);
      assert.equal(this.onRedirect({ url: 'https://untrusted.test' }), null);
      assert.equal(this.timeoutInterval, 12);
      if (options.network) throw new Error('Do not expose ' + synthetic);
      this.response = { statusCode: options.status || 200 };
      return options.body === undefined ? JSON.stringify(options.data || snapshot()) : options.body;
    }
  }
  const context = {
    config: { runsInApp: !!options.app, runsInWidget: !options.app, widgetFamily: options.family || 'medium' },
    Keychain: { contains: k => store.has(k), get: k => store.get(k), set: () => assert.fail('must not write Keychain'), remove: () => assert.fail('must not remove') },
    Request, ListWidget: Element, Color: class { constructor(hex) { this.hex = hex; } }, LinearGradient: class {},
    Font: { systemFont() {}, semiboldSystemFont() {} }, Size: class {}, Rect: class {},
    Script: { setWidget: value => { widget = value; }, complete: () => { completed = true; } },
    console: { log() { assert.fail('must not log'); }, error() { assert.fail('must not log errors'); } },
  };
  let code = fs.readFileSync(new URL('../MyWorkspaceGoals.js', import.meta.url), 'utf8');
  if (options.website !== undefined) code = code.replace('const WEBSITE_URL = "";', 'const WEBSITE_URL = ' + JSON.stringify(options.website) + ';');
  await vm.runInNewContext('(async () => {\n' + code + '\n})()', context, { timeout: 2000 });
  assert.ok(completed);
  assert.ok(!JSON.stringify({ text, stacks }).includes(synthetic));
  return { text, requests, previews, widget, stacks };
}
const rows = r => r.text.filter(t => /^Goal \d$/.test(t));

test('goals medium: three rows in server order (most neglected first), status in words, overflow, review due', async () => {
  const r = await run();
  assert.deepEqual(rows(r), ['Goal 1', 'Goal 2', 'Goal 3']);
  assert.ok(r.text.includes('⚠ Neglected 98d'));
  assert.ok(r.text.includes('◷ Quiet 20d'));
  assert.ok(r.text.includes('Active 2d ago'));
  assert.ok(r.text.includes('+4 more'));
  assert.ok(r.text.includes('Weekly review due'));
  assert.ok(!r.text.some(t => t.startsWith('Next:')));
  const refreshDelay = r.widget.refreshAfterDate.getTime() - Date.now();
  assert.ok(refreshDelay > 59 * 60000 && refreshDelay <= 60 * 60000);
  assert.equal(r.requests.length, 1);
});

test('goals large: five rows with next milestones; small: attention summary and no rows', async () => {
  const large = await run({ family: 'large', app: true });
  assert.equal(rows(large).length, 5);
  assert.ok(large.text.includes('Next: Milestone 1'));
  assert.ok(large.text.includes('+2 more'));
  assert.deepEqual(large.previews, ['large']);
  const small = await run({ family: 'small', app: true });
  assert.equal(rows(small).length, 0);
  assert.ok(small.text.includes('2 need attention'));
  assert.ok(small.text.includes('7 active goals'));
  assert.ok(small.text.includes('Weekly review due'));
  assert.deepEqual(small.previews, ['small']);
  const calm = await run({ family: 'small', data: snapshot(1, { needAttention: 0, reviewDue: false, items: [goal(1, 'ok', 0)] }) });
  assert.ok(calm.text.includes('All moving ✓'));
  assert.ok(calm.text.includes('1 active goal'));
  assert.ok(!calm.text.includes('Weekly review due'));
});

test('goals: no active goal, today and never-active wording, long titles bounded', async () => {
  const empty = await run({ data: snapshot(0, { needAttention: 0, reviewDue: false }) });
  assert.ok(empty.text.some(t => t.startsWith('No active goals')));
  const data = snapshot(2, { needAttention: 0, items: [
    goal(1, 'ok', 0, { lastActivityDay: '2026-12-17' }), goal(2, 'ok', 0, { lastActivityDay: null, title: 'A'.repeat(120) }) ] });
  const r = await run({ data });
  assert.ok(r.text.includes('Active today'));
  assert.ok(r.text.includes('No activity yet'));
  assert.ok(r.text.includes('A'.repeat(100)));
  assert.ok(!r.text.includes('A'.repeat(101)));
});

test('goals widget is read-only: no row links even with an action token; homepage link only when safe', async () => {
  const r = await run({ action: true, website: 'https://workspace.example/' });
  assert.equal(r.stacks.filter(s => s.url).length, 0);
  assert.equal(r.widget.url, 'https://workspace.example/');
  for (const website of ['', 'http://workspace.example', 'javascript:alert(1)', 'https://workspace.example/?token=private', 'https://workspace.example/deep-link']) {
    assert.equal((await run({ website })).widget.url, undefined);
  }
});

test('goals: missing credential never requests network', async () => {
  const r = await run({ missing: true });
  assert.equal(r.requests.length, 0);
  assert.ok(r.text.some(t => t.includes('MyWorkspaceSetup')));
});

for (const status of [401, 403, 404, 429, 503, 302]) {
  test('goals: safe HTTP ' + status + ', no private rows', async () => {
    const r = await run({ status });
    assert.equal(rows(r).length, 0);
    assert.equal(r.text.length, 3); // heading, message, footer
  });
}

test('goals: offline, invalid JSON, schema and count failures show no rows', async () => {
  for (const options of [{ network: true }, { body: '<html>failure</html>' }, { body: 'x'.repeat(50001) },
    { data: snapshot(7, { schemaVersion: 2 }) }, { data: snapshot(7, { total: 3 }) }, { data: snapshot(7, { needAttention: 9 }) },
    { data: snapshot(7, { truncated: false }) }, { data: snapshot(3, { items: [goal(1, 'fine', 0), goal(2, 'ok', 0), goal(3, 'ok', 0)] }) },
    { data: snapshot(1, { items: [goal(1, 'ok', 0, { milestones: { done: 4, total: 3 } })] }) }]) {
    const r = await run(options);
    assert.equal(rows(r).length, 0);
  }
});
