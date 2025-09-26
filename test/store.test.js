/* _tests_/store.test.js */
const fs = require('fs').promises;
const path = require('path');
const os = require('os');

let store;
let tempFile;

beforeEach(async () => {
  tempFile = path.join(os.tmpdir(), `events-${Date.now()}.json`);
  process.env.DATA_FILE = tempFile;
  await fs.writeFile(tempFile, JSON.stringify({ events: [] }, null, 2));
  // IMPORTANT: require después de setear DATA_FILE
  store = require('../src/storage/eventsStore');
});

afterEach(async () => {
  try { await fs.unlink(tempFile); } catch {}
  delete process.env.DATA_FILE;
  jest.resetModules();
});

test('add & getByDate', async () => {
  const ev = { id: '1', date: '2025-09-26', time: '10:00', title: 'Test', priority: 'medium', done: false };
  await store.add(ev);
  const list = await store.getByDate('2025-09-26');
  expect(list).toHaveLength(1);
  expect(list[0].title).toBe('Test');
});

test('update', async () => {
  const ev = { id: '2', date: '2025-09-26', time: '11:00', title: 'X', priority: 'low', done: false };
  await store.add(ev);
  const up = await store.update('2', { title: 'Y', done: true });
  expect(up.title).toBe('Y');
  expect(up.done).toBe(true);
});

test('remove', async () => {
  const ev = { id: '3', date: '2025-09-26', time: '12:00', title: 'Z', priority: 'high', done: false };
  await store.add(ev);
  const ok = await store.remove('3');
  expect(ok).toBe(true);
  const list = await store.getByDate('2025-09-26');
  expect(list).toHaveLength(0);
});