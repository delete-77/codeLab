import React, { useCallback, useEffect, useRef, useState } from 'react';
import TopBar from './components/TopBar.jsx';
import Sidebar from './components/Sidebar.jsx';
import CodeCell from './components/CodeCell.jsx';
import NoteCell from './components/NoteCell.jsx';
import InsertBar from './components/InsertBar.jsx';
import {
  fetchHealth,
  fetchNotebooks,
  fetchNotebook,
  createNotebookApi,
  saveNotebookApi,
  deleteNotebookApi,
  runCodeApi,
  downloadFile,
} from './api.js';

function makeId(prefix = 'c') {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function makeCodeCell(count = 1) {
  return {
    id: makeId('code'),
    type: 'code',
    title: `Cell ${count}`,
    stdin: '',
    autoWrap: false,
    code: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello from cell ${count}!" << endl;
    return 0;
}`,
    output: null,
  };
}

function makeNoteCell() {
  return {
    id: makeId('note'),
    type: 'note',
    content: '',
  };
}

export default function App() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('codelab_theme') || 'light';
    } catch {
      return 'light';
    }
  });
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notebooks, setNotebooks] = useState([]);
  const [activeNb, setActiveNb] = useState(null);
  const [compilerInfo, setCompilerInfo] = useState('');
  const [supportedStandards, setSupportedStandards] = useState([]);
  const [runningCells, setRunningCells] = useState({});
  const [runningAll, setRunningAll] = useState(false);
  const [saveState, setSaveState] = useState('saved'); // saved | saving | error
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);

  const saveTimerRef = useRef(null);
  const activeNbRef = useRef(activeNb);
  useEffect(() => {
    activeNbRef.current = activeNb;
  }, [activeNb]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('codelab_theme', theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone });
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 2600);
  }, []);

  // Load notebooks and compiler health on startup
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [health, list] = await Promise.all([
          fetchHealth().catch(() => null),
          fetchNotebooks(),
        ]);
        if (cancelled) return;
        if (health?.compiler) setCompilerInfo(health.compiler);
        if (Array.isArray(health?.supportedStandards) && health.supportedStandards.length > 0) {
          setSupportedStandards(health.supportedStandards);
        }
        setNotebooks(list);

        if (list.length > 0) {
          const nb = await fetchNotebook(list[0].id);
          if (!cancelled) setActiveNb(nb);
        } else {
          const created = await createNotebookApi({ title: 'My First C++ Notebook' });
          if (!cancelled) {
            setActiveNb(created);
            setNotebooks([
              {
                id: created.id,
                title: created.title,
                standard: created.standard,
                cellCount: created.cells.length,
                updatedAt: created.updatedAt,
              },
            ]);
          }
        }
      } catch (err) {
        if (!cancelled) showToast('Could not reach codeLab server.', 'error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const persistNotebook = useCallback(async (nb) => {
    if (!nb) return;
    setSaveState('saving');
    try {
      const saved = await saveNotebookApi(nb.id, {
        title: nb.title,
        standard: nb.standard,
        cells: nb.cells,
      });
      setSaveState('saved');
      setNotebooks((prev) =>
        prev
          .map((item) =>
            item.id === saved.id
              ? {
                  ...item,
                  title: saved.title,
                  standard: saved.standard,
                  cellCount: saved.cells.length,
                  updatedAt: saved.updatedAt,
                }
              : item
          )
          .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      );
    } catch {
      setSaveState('error');
    }
  }, []);

  const scheduleSave = useCallback(
    (nextNb) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      setSaveState('saving');
      saveTimerRef.current = setTimeout(() => {
        persistNotebook(nextNb);
      }, 450);
    },
    [persistNotebook]
  );

  // Ctrl/Cmd+S force save
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        if (activeNbRef.current) {
          persistNotebook(activeNbRef.current);
          showToast('Notebook saved');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [persistNotebook, showToast]);

  const updateNotebook = useCallback(
    (updater, immediate = false) => {
      setActiveNb((prev) => {
        if (!prev) return prev;
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (immediate) {
          if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
          persistNotebook(next);
        } else {
          scheduleSave(next);
        }
        return next;
      });
    },
    [persistNotebook, scheduleSave]
  );

  const handleSelectNotebook = async (id) => {
    if (activeNb?.id === id) return;
    try {
      if (saveTimerRef.current && activeNbRef.current) {
        clearTimeout(saveTimerRef.current);
        await persistNotebook(activeNbRef.current);
      }
      const nb = await fetchNotebook(id);
      setActiveNb(nb);
      setRunningCells({});
    } catch {
      showToast('Failed to open notebook', 'error');
    }
  };

  const handleCreateNotebook = async () => {
    try {
      const nb = await createNotebookApi({ title: `Notebook ${notebooks.length + 1}` });
      setNotebooks((prev) => [
        {
          id: nb.id,
          title: nb.title,
          standard: nb.standard,
          cellCount: nb.cells.length,
          updatedAt: nb.updatedAt,
        },
        ...prev,
      ]);
      setActiveNb(nb);
      showToast('Created new notebook');
    } catch {
      showToast('Could not create notebook', 'error');
    }
  };

  const handleDeleteNotebook = async (id) => {
    const target = notebooks.find((n) => n.id === id);
    if (!target) return;
    if (!window.confirm(`Delete "${target.title}"? This cannot be undone.`)) return;

    try {
      await deleteNotebookApi(id);
      const remaining = notebooks.filter((n) => n.id !== id);
      setNotebooks(remaining);
      if (activeNb?.id === id && remaining.length > 0) {
        const next = await fetchNotebook(remaining[0].id);
        setActiveNb(next);
      }
      showToast('Notebook deleted');
    } catch {
      showToast('Could not delete notebook', 'error');
    }
  };

  const handleInsertCell = (type, atIndex) => {
    updateNotebook((prev) => {
      const codeCount = prev.cells.filter((c) => c.type === 'code').length + 1;
      const newCell = type === 'code' ? makeCodeCell(codeCount) : makeNoteCell();
      const cells = [...prev.cells];
      const idx = atIndex === undefined ? cells.length : atIndex;
      cells.splice(idx, 0, newCell);
      return { ...prev, cells };
    }, true);
  };

  const handleUpdateCell = (cellId, patch) => {
    updateNotebook((prev) => ({
      ...prev,
      cells: prev.cells.map((c) => (c.id === cellId ? { ...c, ...patch } : c)),
    }));
  };

  const handleMoveCell = (cellId, delta) => {
    updateNotebook((prev) => {
      const idx = prev.cells.findIndex((c) => c.id === cellId);
      const target = idx + delta;
      if (idx === -1 || target < 0 || target >= prev.cells.length) return prev;
      const cells = [...prev.cells];
      const [item] = cells.splice(idx, 1);
      cells.splice(target, 0, item);
      return { ...prev, cells };
    }, true);
  };

  const handleDuplicateCell = (cellId) => {
    updateNotebook((prev) => {
      const idx = prev.cells.findIndex((c) => c.id === cellId);
      if (idx === -1) return prev;
      const original = prev.cells[idx];
      const copy = {
        ...original,
        id: makeId(original.type === 'code' ? 'code' : 'note'),
        title: original.title ? `${original.title} (copy)` : undefined,
        output: null,
      };
      const cells = [...prev.cells];
      cells.splice(idx + 1, 0, copy);
      return { ...prev, cells };
    }, true);
  };

  const handleDeleteCell = (cellId) => {
    updateNotebook((prev) => {
      if (prev.cells.length <= 1) {
        return { ...prev, cells: [makeCodeCell(1)] };
      }
      return { ...prev, cells: prev.cells.filter((c) => c.id !== cellId) };
    }, true);
  };

  const handleRunCell = useCallback(
    async (cellId) => {
      const nb = activeNbRef.current;
      if (!nb) return;
      const cell = nb.cells.find((c) => c.id === cellId);
      if (!cell || cell.type !== 'code') return;

      setRunningCells((prev) => ({ ...prev, [cellId]: true }));
      try {
        const result = await runCodeApi({
          code: cell.code || '',
          stdin: cell.stdin || '',
          standard: nb.standard || 'c++20',
          autoWrap: Boolean(cell.autoWrap),
        });
        updateNotebook((prev) => ({
          ...prev,
          cells: prev.cells.map((c) => (c.id === cellId ? { ...c, output: result } : c)),
        }), true);
      } catch (err) {
        updateNotebook((prev) => ({
          ...prev,
          cells: prev.cells.map((c) =>
            c.id === cellId
              ? {
                  ...c,
                  output: {
                    status: 'error',
                    stdout: '',
                    stderr: err?.message || 'Could not reach compiler backend.',
                    compileError: false,
                    diagnostics: [],
                    hints: ['Check that the codeLab server is running.'],
                    compileMs: 0,
                    runMs: 0,
                  },
                }
              : c
          ),
        }));
      } finally {
        setRunningCells((prev) => {
          const next = { ...prev };
          delete next[cellId];
          return next;
        });
      }
    },
    [updateNotebook]
  );

  const handleRunAll = async () => {
    if (!activeNb || runningAll) return;
    setRunningAll(true);
    try {
      const codeCells = activeNb.cells.filter((c) => c.type === 'code');
      for (const cell of codeCells) {
        await handleRunCell(cell.id);
      }
      showToast(`Finished running ${codeCells.length} code cell${codeCells.length === 1 ? '' : 's'}`);
    } finally {
      setRunningAll(false);
    }
  };

  const handleClearAllOutputs = () => {
    updateNotebook((prev) => ({
      ...prev,
      cells: prev.cells.map((c) => (c.type === 'code' ? { ...c, output: null } : c)),
    }), true);
    showToast('Cleared all outputs');
  };

  const handleExportJson = () => {
    if (!activeNb) return;
    const slug = activeNb.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const payload = JSON.stringify(
      {
        format: 'codelab-cpp-v1',
        title: activeNb.title,
        standard: activeNb.standard,
        cells: activeNb.cells,
      },
      null,
      2
    );
    downloadFile(`${slug || 'notebook'}.codelab.json`, payload, 'application/json');
    showToast('Exported notebook');
  };

  const handleImportJson = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.cells)) {
        showToast('Invalid .codelab.json file', 'error');
        return;
      }
      const created = await createNotebookApi({
        title: parsed.title || file.name.replace(/\.codelab\.json$|\.json$/i, ''),
        standard: parsed.standard || 'c++20',
        cells: parsed.cells,
      });
      setNotebooks((prev) => [
        {
          id: created.id,
          title: created.title,
          standard: created.standard,
          cellCount: created.cells.length,
          updatedAt: created.updatedAt,
        },
        ...prev,
      ]);
      setActiveNb(created);
      showToast(`Imported "${created.title}"`);
    } catch {
      showToast('Could not import notebook file', 'error');
    }
  };

  let codeCounter = 0;

  return (
    <div className="app-shell">
      <TopBar
        notebook={activeNb}
        saveState={saveState}
        runningAll={runningAll}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onRename={(title) => updateNotebook((prev) => ({ ...prev, title }))}
        onStandardChange={(standard) => updateNotebook((prev) => ({ ...prev, standard }), true)}
        supportedStandards={supportedStandards}
        onRunAll={handleRunAll}
        onClearAll={handleClearAllOutputs}
        onAddCode={() => handleInsertCell('code')}
        onAddNote={() => handleInsertCell('note')}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />

      <div className="workspace">
        <Sidebar
          open={sidebarOpen}
          notebooks={notebooks}
          activeId={activeNb?.id}
          compilerInfo={compilerInfo}
          onSelect={handleSelectNotebook}
          onCreate={handleCreateNotebook}
          onDelete={handleDeleteNotebook}
        />

        <main className="canvas" aria-label="Notebook workspace">
          {loading ? (
            <div className="canvas-empty">Loading codeLab…</div>
          ) : !activeNb ? (
            <div className="canvas-empty">No notebook selected.</div>
          ) : (
            <div className="notebook-container">
              <InsertBar
                onInsertCode={() => handleInsertCell('code', 0)}
                onInsertNote={() => handleInsertCell('note', 0)}
              />

              {activeNb.cells.map((cell, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === activeNb.cells.length - 1;
                if (cell.type === 'code') {
                  const currentCodeIndex = codeCounter;
                  codeCounter += 1;
                  return (
                    <React.Fragment key={cell.id}>
                      <CodeCell
                        cell={cell}
                        index={currentCodeIndex}
                        isFirst={isFirst}
                        isLast={isLast}
                        running={Boolean(runningCells[cell.id])}
                        theme={theme}
                        onRun={() => handleRunCell(cell.id)}
                        onChange={(patch) => handleUpdateCell(cell.id, patch)}
                        onMoveUp={() => handleMoveCell(cell.id, -1)}
                        onMoveDown={() => handleMoveCell(cell.id, 1)}
                        onDuplicate={() => handleDuplicateCell(cell.id)}
                        onDelete={() => handleDeleteCell(cell.id)}
                        onClearOutput={() => handleUpdateCell(cell.id, { output: null })}
                      />
                      <InsertBar
                        onInsertCode={() => handleInsertCell('code', idx + 1)}
                        onInsertNote={() => handleInsertCell('note', idx + 1)}
                        alwaysVisible={isLast}
                      />
                    </React.Fragment>
                  );
                }

                return (
                  <React.Fragment key={cell.id}>
                    <NoteCell
                      cell={cell}
                      isFirst={isFirst}
                      isLast={isLast}
                      onChange={(patch) => handleUpdateCell(cell.id, patch)}
                      onMoveUp={() => handleMoveCell(cell.id, -1)}
                      onMoveDown={() => handleMoveCell(cell.id, 1)}
                      onDelete={() => handleDeleteCell(cell.id)}
                    />
                    <InsertBar
                      onInsertCode={() => handleInsertCell('code', idx + 1)}
                      onInsertNote={() => handleInsertCell('note', idx + 1)}
                      alwaysVisible={isLast}
                    />
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {toast && (
        <div className={`toast toast-${toast.tone}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  );
}
