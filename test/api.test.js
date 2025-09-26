const request = require('supertest');
const path = require('path');
const fs = require('fs').promises;
const os = require('os');

let app, tempFile;

beforeAll(async () => {
  tempFile = path.join(os.tmpdir(), `events-api-${Date.now()}.json`);
  process.env.DATA_FILE = tempFile;
  await fs.writeFile(tempFile, JSON.stringify({ events: [] }, null, 2));
  app = require('../server'); // ahora importa app
});

afterAll(async () => {
  try { await fs.unlink(tempFile); } catch {}
  delete process.env.DATA_FILE;
  jest.resetModules();
});

test('POST crea evento y evita duplicados de hora en el mismo día', async () => {
  const payload = { date: '2025-09-26', time: '09:00', title: 'A', priority: 'high' };
  const res1 = await request(app).post('/api/events').send(payload);
  expect(res1.status).toBe(201);

  const res2 = await request(app).post('/api/events').send(payload);
  expect(res2.status).toBe(409);
});