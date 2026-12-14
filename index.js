const express = require('express');
const db = require('./db');          // our SQLite database
const app = express();
const PORT = process.env.PORT || 3000;

// Log every request: time, method, path, status, how long it took
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
  });
  next();
});

app.use(express.json());

// Stop immediately if the secrets are missing
if (!process.env.ADMIN_API_KEY || !process.env.READONLY_API_KEY) {
  console.error('Missing API keys. Start with: node --env-file=.env index.js');
  process.exit(1);
}

const API_KEYS = {
  [process.env.ADMIN_API_KEY]: 'admin',
  [process.env.READONLY_API_KEY]: 'readonly'
};

// Auth: 401 = who are you?  403 = you're not allowed to do that
app.use((req, res, next) => {
  if (req.path === '/') return next();

  const key = req.get('x-api-key');
  if (!key) return res.status(401).json({ error: 'API key is missing' });

  const role = API_KEYS[key];
  if (!role) return res.status(401).json({ error: 'Invalid API key' });

  if (role === 'readonly' && req.method !== 'GET') {
    return res.status(403).json({ error: 'This API key is read-only and cannot ' + req.method + ' tickets' });
  }

  next();
});

// Helper: read and check the :id from the URL
function getValidId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ error: 'id must be a positive whole number' });
    return null;
  }
  return id;
}

const ALLOWED_STATUSES = ['open', 'pending', 'closed'];

// Home
app.get('/', (req, res) => {
  res.json({ message: 'TicketTrail API is running' });
});

// LIST all tickets
app.get('/tickets', (req, res) => {
  const tickets = db.prepare('SELECT * FROM tickets').all();
  res.status(200).json(tickets);
});

// CREATE a ticket
app.post('/tickets', (req, res) => {
  const title = req.body.title;
  if (!title) {
    return res.status(400).json({ error: 'title is required' });
  }
  const result = db.prepare('INSERT INTO tickets (title) VALUES (?)').run(title);
  const newTicket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(newTicket);
});

// READ ONE ticket
app.get('/tickets/:id', (req, res) => {
  const id = getValidId(req, res);
  if (id === null) return;
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  res.status(200).json(ticket);
});

// UPDATE a ticket (only the fields sent)
app.patch('/tickets/:id', (req, res) => {
  const id = getValidId(req, res);
  if (id === null) return;
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  if (req.body.status !== undefined && !ALLOWED_STATUSES.includes(req.body.status)) {
    return res.status(422).json({ error: 'status must be one of: open, pending, closed' });
  }
  const newTitle = req.body.title !== undefined ? req.body.title : ticket.title;
  const newStatus = req.body.status !== undefined ? req.body.status : ticket.status;
  db.prepare('UPDATE tickets SET title = ?, status = ? WHERE id = ?').run(newTitle, newStatus, id);
  const updated = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  res.status(200).json(updated);
});

// DELETE a ticket
app.delete('/tickets/:id', (req, res) => {
  const id = getValidId(req, res);
  if (id === null) return;
  const result = db.prepare('DELETE FROM tickets WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  res.status(204).send();
});

// Unknown routes → clean 404
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Any error → clean JSON
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON in request body' });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again later.' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});