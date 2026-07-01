import express from 'express';
import cors from 'cors';
import { getAllState, setState, deleteState, ALLOWED_KEYS } from './db.js';
import { complete, chatAvailable } from './anthropic.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const PORT = process.env.PORT || 8080;

app.get('/api/health', (req, res) => {
  res.json({ ok: true, chat: chatAvailable() });
});

// Load the full persisted budget document.
app.get('/api/state', (req, res) => {
  res.json(getAllState());
});

// Persist a single slice. DELETE semantics when value is null/undefined so the
// client can "reset to default" simply by clearing a key.
app.put('/api/state/:key', (req, res) => {
  const { key } = req.params;
  if (!ALLOWED_KEYS.has(key)) {
    return res.status(400).json({ error: `Unknown state key: ${key}` });
  }
  const value = req.body?.value;
  if (value === null || value === undefined) {
    deleteState(key);
    return res.json({ ok: true, deleted: true });
  }
  setState(key, value);
  res.json({ ok: true });
});

// Grounded budget-helper chat. The client sends the same context string the
// design built plus the running conversation; we proxy to Anthropic.
app.post('/api/chat', async (req, res) => {
  const { system, messages, lang } = req.body || {};
  if (!Array.isArray(messages)) {
    return res.status(400).json({ error: 'messages must be an array' });
  }
  try {
    const reply = await complete({ system: String(system || ''), messages });
    res.json({ reply });
  } catch (e) {
    if (e.code === 'offline') {
      return res.status(503).json({
        error: 'offline',
        reply:
          lang === 'fr'
            ? "L’assistant n’est pas configuré (clé API manquante). Ajoutez ANTHROPIC_API_KEY pour l’activer."
            : 'The helper is not configured (missing API key). Set ANTHROPIC_API_KEY to enable it.',
      });
    }
    console.error('chat error', e);
    res.status(500).json({
      error: 'server',
      reply:
        lang === 'fr'
          ? 'Une erreur est survenue — réessayez dans un instant.'
          : 'Something went wrong — try again in a moment.',
    });
  }
});

app.listen(PORT, () => {
  console.log(`Family Budget backend listening on :${PORT} (chat ${chatAvailable() ? 'enabled' : 'offline'})`);
});
