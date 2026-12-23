const LOCAL_KEY_PREFIX = 'codelab_nb_';
const LOCAL_INDEX_KEY = 'codelab_nb_index';

function writeLocalNotebook(nb) {
  try {
    localStorage.setItem(`${LOCAL_KEY_PREFIX}${nb.id}`, JSON.stringify(nb));
    const raw = localStorage.getItem(LOCAL_INDEX_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const entry = {
      id: nb.id,
      title: nb.title,
      standard: nb.standard || 'c++20',
      cellCount: Array.isArray(nb.cells) ? nb.cells.length : 0,
      updatedAt: nb.updatedAt || new Date().toISOString(),
    };
    const next = [entry, ...list.filter((item) => item.id !== nb.id)];
    localStorage.setItem(LOCAL_INDEX_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

export async function fetchHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error('Backend unavailable');
  return res.json();
}

export async function fetchNotebooks() {
  const res = await fetch('/api/notebooks');
  if (!res.ok) throw new Error('Failed to load notebooks');
  const data = await res.json();
  return data.notebooks || [];
}

export async function fetchNotebook(id) {
  const res = await fetch(`/api/notebooks/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error('Notebook not found');
  const nb = await res.json();
  writeLocalNotebook(nb);
  return nb;
}

export async function createNotebookApi(payload = {}) {
  const res = await fetch('/api/notebooks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create notebook');
  const nb = await res.json();
  writeLocalNotebook(nb);
  return nb;
}

export async function saveNotebookApi(id, payload) {
  writeLocalNotebook({ id, ...payload, updatedAt: new Date().toISOString() });
  const res = await fetch(`/api/notebooks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to save notebook');
  return res.json();
}

export async function deleteNotebookApi(id) {
  try {
    localStorage.removeItem(`${LOCAL_KEY_PREFIX}${id}`);
  } catch {
    // Ignore
  }
  const res = await fetch(`/api/notebooks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete notebook');
  return res.json();
}

export async function runCodeApi({ code, stdin = '', standard = 'c++20', autoWrap = false }) {
  const res = await fetch('/api/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, stdin, standard, autoWrap }),
  });
  if (!res.ok) throw new Error('Runner request failed');
  return res.json();
}

export async function wrapCodeApi(code) {
  const res = await fetch('/api/wrap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!res.ok) throw new Error('Wrap failed');
  return res.json();
}

export function downloadFile(filename, content, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
