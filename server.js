/* server.js */
const express = require('express');
const path = require('path');
const fs = require('fs');
const { v4: uuid } = require('uuid');
const store = require('./src/storage/eventsStore');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Middleware seguro de contenido estático (buenas prácticas)
app.disable('x-powered-by');

// --- Helpers de validación ---
function isValidDate(dateStr) {
  // YYYY-MM-DD
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}
function isValidTime(timeStr) {
  // HH:MM 24h
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(timeStr);
}
function isValidPriority(p) {
  return ['high', 'medium', 'low'].includes(p);
}

// --- Rutas API ---
// Listar por mes (year & month 1-12)
app.get('/api/events', async (req, res) => {
  const year = parseInt(req.query.year, 10);
  const month = parseInt(req.query.month, 10); // 1..12
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return res.status(400).json({ error: 'Parámetros inválidos: year y month (1-12) son requeridos.' });
  }
  const events = await store.getAll();
  const filtered = events.filter(e => {
    const [y, m] = e.date.split('-').map(Number);
    return y === year && m === month;
  });
  res.json(filtered);
});

// Listar por día YYYY-MM-DD
app.get('/api/events/:date', async (req, res) => {
  const { date } = req.params;
  if (!isValidDate(date)) return res.status(400).json({ error: 'Fecha inválida (YYYY-MM-DD).' });
  const events = await store.getByDate(date);
  res.json(events);
});

// Crear evento
app.post('/api/events', async (req, res) => {
  const { date, time, title, priority } = req.body || {};
  if (!isValidDate(date) || !isValidTime(time) || typeof title !== 'string' || !isValidPriority(priority)) {
    return res.status(400).json({ error: 'Datos inválidos. Revisa date, time, title, priority.' });
  }

  // ✅ Validar que la fecha no sea pasada
  const today = new Date();
  const eventDate = new Date(date + 'T00:00:00');
  if (eventDate < new Date(today.getFullYear(), today.getMonth(), today.getDate())) {
    return res.status(400).json({ error: 'No se pueden registrar eventos en fechas pasadas.' });
  }

  // No permitir hora repetida el mismo día
  const sameDay = await store.getByDate(date);
  if (sameDay.some(e => e.time === time)) {
    return res.status(409).json({ error: 'Ya existe un evento para esa fecha y hora.' });
  }

  const newEvent = { id: uuid(), date, time, title: title.trim(), priority, done: false, createdAt: Date.now() };
  await store.add(newEvent);
  res.status(201).json(newEvent);
});


// Modificar evento
app.put('/api/events/:id', async (req, res) => {
  const { id } = req.params;
  const { date, time, title, priority, done } = req.body || {};
  if (date && !isValidDate(date)) return res.status(400).json({ error: 'Fecha inválida (YYYY-MM-DD).' });
  if (time && !isValidTime(time)) return res.status(400).json({ error: 'Hora inválida (HH:MM).' });
  if (priority && !isValidPriority(priority)) return res.status(400).json({ error: 'Prioridad inválida.' });

  // Si se cambia fecha/hora, validar choques
  if (date && time) {
    const sameDay = await store.getByDate(date);
    if (sameDay.some(e => e.time === time && e.id !== id)) {
      return res.status(409).json({ error: 'Ya existe un evento para esa fecha y hora.' });
    }
  }

  const updated = await store.update(id, { date, time, title, priority, done });
  if (!updated) return res.status(404).json({ error: 'Evento no encontrado.' });
  res.json(updated);
});

// Eliminar evento
app.delete('/api/events/:id', async (req, res) => {
  const ok = await store.remove(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Evento no encontrado.' });
  res.status(204).end();
});

// Crear archivo de datos si no existe (robustez)
const dataDir = path.join(__dirname, 'data');
const dataFile = path.join(dataDir, 'events.json');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);
if (!fs.existsSync(dataFile)) fs.writeFileSync(dataFile, JSON.stringify({ events: [] }, null, 2));


// al final de server.js
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Servidor iniciado en http://localhost:${PORT}`);
  });
}

module.exports = app; // exporta app para tests