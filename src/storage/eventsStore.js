/* src/storage/eventsStore.js */
const fs = require('fs').promises;
const path = require('path');

const DATA_FILE = process.env.DATA_FILE ||
  path.join(__dirname, '../../data/events.json');

async function readAll() {
  const raw = await fs.readFile(DATA_FILE, 'utf-8');
  const json = JSON.parse(raw || '{"events":[]}');
  return json.events || [];
}

async function writeAll(events) {
  await fs.writeFile(DATA_FILE, JSON.stringify({ events }, null, 2), 'utf-8');
}

module.exports = {
  async getAll() {
    return await readAll();
  },
  async getByDate(date) {
    const events = await readAll();
    return events.filter(e => e.date === date)
                 .sort((a, b) => a.time.localeCompare(b.time));
  },
  async add(event) {
    const events = await readAll();
    events.push(event);
    await writeAll(events);
    return event;
  },
  async update(id, patch) {
    const events = await readAll();
    const idx = events.findIndex(e => e.id === id);
    if (idx === -1) return null;
    const updated = { ...events[idx], ...Object.fromEntries(
      Object.entries(patch).filter(([,v]) => v !== undefined)
    )};
    events[idx] = updated;
    await writeAll(events);
    return updated;
  },
  async remove(id) {
    const events = await readAll();
    const next = events.filter(e => e.id !== id);
    if (next.length === events.length) return false;
    await writeAll(next);
    return true;
  }
};