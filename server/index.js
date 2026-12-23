import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  runCpp,
  wrapSnippet,
  getSupportedStandards,
  getDefaultStandard,
} from './runner.js';
import {
  listNotebooks,
  getNotebook,
  createNotebook,
  saveNotebook,
  deleteNotebook,
} from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(express.json({ limit: '2mb' }));

// Detect compiler version once at startup
let compilerVersion = 'g++ (unavailable)';
try {
  compilerVersion = execSync('g++ --version', { encoding: 'utf8' }).split('\n')[0].trim();
} catch {
  // Handled gracefully
}

const supportedStandards = getSupportedStandards();
const defaultStandard = getDefaultStandard();

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    compiler: compilerVersion,
    supportedStandards,
    defaultStandard,
    storage: 'local-file',
  });
});

app.post('/api/run', async (req, res) => {
  try {
    const { code, stdin = '', standard = 'c++20', autoWrap = false } = req.body || {};
    const result = await runCpp({ code, stdin, standard, autoWrap });
    res.json(result);
  } catch (err) {
    res.status(500).json({
      status: 'error',
      stdout: '',
      stderr: err?.message || 'Internal runner error.',
      compileError: false,
      diagnostics: [],
      hints: [],
      compileMs: 0,
      runMs: 0,
    });
  }
});

app.post('/api/wrap', (req, res) => {
  const { code = '' } = req.body || {};
  res.json({ code: wrapSnippet(String(code)) });
});

app.get('/api/notebooks', async (_req, res) => {
  try {
    const items = await listNotebooks();
    res.json({ notebooks: items });
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Failed to load notebooks' });
  }
});

app.get('/api/notebooks/:id', async (req, res) => {
  try {
    const nb = await getNotebook(req.params.id);
    if (!nb) return res.status(404).json({ error: 'Notebook not found' });
    res.json(nb);
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Failed to read notebook' });
  }
});

app.post('/api/notebooks', async (req, res) => {
  try {
    const nb = await createNotebook(req.body || {});
    res.status(201).json(nb);
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Failed to create notebook' });
  }
});

app.put('/api/notebooks/:id', async (req, res) => {
  try {
    const nb = await saveNotebook(req.params.id, req.body || {});
    res.json(nb);
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Failed to save notebook' });
  }
});

app.delete('/api/notebooks/:id', async (req, res) => {
  try {
    const removed = await deleteNotebook(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Notebook not found' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Failed to delete notebook' });
  }
});

// Serve built frontend in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`codeLab server listening on http://localhost:${PORT} (${compilerVersion})`);
});
