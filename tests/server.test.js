import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('dev command serves all entry-point assets with module MIME types, keeps repository files private, and persists --playlog receipts', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'uju-playlog-'));
  const playlogFile = join(tempDir, 'playlogs.jsonl');
  await writeFile(playlogFile, '{"gameId":"runner","who":"우주","note":"preserved_other_line"}\n', 'utf8');
  const child = spawn(process.execPath, ['scripts/serve.mjs', '--port', '0', '--playlog', playlogFile], {
    cwd: new URL('../', import.meta.url), stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    const port = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Dev server did not start')), 5000);
      let output = '';
      child.stdout.on('data', (data) => {
        output += data;
        const match = output.match(/http:\/\/localhost:(\d+)/);
        if (match) { clearTimeout(timeout); resolve(match[1]); }
      });
      child.once('error', (error) => { clearTimeout(timeout); reject(error); });
      child.once('exit', (code) => { clearTimeout(timeout); reject(new Error(`Dev server exited: ${code}`)); });
    });
    const base = `http://127.0.0.1:${port}`;
    const index = await fetch(base);
    assert.equal(index.status, 200);
    assert.match(await index.text(), /type="module" src="\.\/js\/boot.js"/);
    for (const module of ['main', 'config', 'game', 'input', 'renderer', 'audio']) {
      const response = await fetch(`${base}/js/${module}.js`);
      assert.equal(response.status, 200, module);
      assert.match(response.headers.get('content-type'), /text\/javascript/);
    }
    assert.equal((await fetch(`${base}/css/style.css`)).status, 200);
    for(const path of ['/manifest.json','/sw.js','/icons/icon-192.png'])assert.equal((await fetch(base+path)).status,200,path);
    for (const path of ['/README.md', '/.git/config', '/tests/production.test.js']) {
      assert.equal((await fetch(base + path)).status, 404, path);
    }

    // POST /__playlog records and updates (upserts by roundId) 1-round playtest receipt
    const post1 = await fetch(`${base}/__playlog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roundId: 'stairs-test-1',
        who: '우주 (총괄)',
        startedAt: '2026-12-26T14:55:00+09:00',
        endedAt: '2026-12-26T14:55:32+09:00',
        gameId: 'stairs',
        gameTitle: '블록 계단 점프',
        peakStep: 28,
        firstStumbleStep: 14,
        stumbles: 1,
        taps: 29,
        avgTapMs: 210,
        maxCombo: 14,
        bridgeSolved: 0,
        durationMs: 32000,
        reaction: null,
        retried: false,
      }),
    });
    assert.equal(post1.status, 200);

    const post2 = await fetch(`${base}/__playlog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roundId: 'stairs-test-1',
        who: '우주 (총괄)',
        startedAt: '2026-12-26T14:55:00+09:00',
        endedAt: '2026-12-26T14:55:32+09:00',
        gameId: 'stairs',
        gameTitle: '블록 계단 점프',
        peakStep: 28,
        firstStumbleStep: 14,
        stumbles: 1,
        taps: 29,
        avgTapMs: 210,
        maxCombo: 14,
        bridgeSolved: 0,
        durationMs: 32000,
        reaction: 'fun_again',
        retried: true,
      }),
    });
    assert.equal(post2.status, 200);

    const lines = (await readFile(playlogFile, 'utf8')).trim().split('\n').map(l => JSON.parse(l));
    assert.equal(lines.length, 2, 'preserves pre-existing non-stairs lines while upserting matching roundId');
    assert.equal(lines[0].gameId, 'runner');
    assert.equal(lines[1].who, '우주 (총괄)');
    assert.equal(lines[1].peakStep, 28);
    assert.equal(lines[1].reaction, 'fun_again');
    assert.equal(lines[1].retried, true);

    // Out-of-order late initial POST (reaction: null, retried: false) must NEVER clobber recorded verdict
    const latePost = await fetch(`${base}/__playlog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roundId: 'stairs-test-1',
        who: '우주 (총괄)',
        startedAt: '2026-12-26T14:55:00+09:00',
        endedAt: '2026-12-26T14:55:31+09:00',
        gameId: 'stairs',
        gameTitle: '블록 계단 점프',
        peakStep: 28,
        firstStumbleStep: 14,
        stumbles: 1,
        taps: 29,
        avgTapMs: 210,
        maxCombo: 14,
        bridgeSolved: 0,
        durationMs: 31000,
        reaction: null,
        retried: false,
      }),
    });
    assert.equal(latePost.status, 200);
    const afterLate = (await readFile(playlogFile, 'utf8')).trim().split('\n').map(l => JSON.parse(l));
    assert.equal(afterLate[1].reaction, 'fun_again', 'monotonic merge preserves reaction against out-of-order POST');
    assert.equal(afterLate[1].retried, true, 'monotonic merge preserves retried against out-of-order POST');

    // Error handling: invalid payload (0 peakStep / bad roundId) is rejected with 400 and does not corrupt jsonl
    const badRes = await fetch(`${base}/__playlog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roundId: '../bad', who: '', peakStep: 0 }),
    });
    assert.equal(badRes.status, 400);
    const linesAfterBad = (await readFile(playlogFile, 'utf8')).trim().split('\n');
    assert.equal(linesAfterBad.length, 2);

    // Command-injection guard: invalid --open argument exits non-zero immediately
    const badOpen = spawn(process.execPath, ['scripts/serve.mjs', '--port', '0', '--open', '?play=stairs|calc.exe'], {
      cwd: new URL('../', import.meta.url), stdio: 'ignore',
    });
    const [badCode] = await once(badOpen, 'exit');
    assert.notEqual(badCode, 0, 'rejects unsafe shell characters in --open');
  } finally {
    const exited = once(child, 'exit');
    child.kill();
    await exited;
    await rm(tempDir, { recursive: true, force: true });
  }
});
