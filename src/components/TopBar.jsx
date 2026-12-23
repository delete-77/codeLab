import React from 'react';
import {
  PanelLeft,
  Play,
  Plus,
  FileText,
  Download,
  Upload,
  Sun,
  Moon,
  Trash2,
  Check,
  Loader2,
  Code2,
} from 'lucide-react';

export default function TopBar({
  notebook,
  saveState,
  runningAll,
  sidebarOpen,
  onToggleSidebar,
  onRename,
  onStandardChange,
  supportedStandards,
  onRunAll,
  onClearAll,
  onAddCode,
  onAddNote,
  onExportJson,
  onImportJson,
  theme,
  onToggleTheme,
}) {
  const stdOptions =
    Array.isArray(supportedStandards) && supportedStandards.length > 0
      ? supportedStandards
      : ['c++17', 'c++20', 'c++23'];
  const currentStd = stdOptions.includes(notebook?.standard)
    ? notebook.standard
    : stdOptions[stdOptions.length - 1];

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          id="btn-toggle-sidebar"
          className="icon-btn"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Hide notebooks' : 'Show notebooks'}
          aria-label="Toggle sidebar"
        >
          <PanelLeft size={18} />
        </button>

        <div className="brand">
          <div className="brand-mark">
            <Code2 size={16} strokeWidth={2.4} />
          </div>
          <span className="brand-name">codeLab</span>
        </div>

        <span className="topbar-divider" />

        {notebook && (
          <input
            id="notebook-title-input"
            className="title-input"
            value={notebook.title}
            onChange={(e) => onRename(e.target.value)}
            aria-label="Notebook title"
            placeholder="Untitled Notebook"
            spellCheck={false}
          />
        )}

        <div className={`save-badge save-${saveState}`} title="Auto-save status">
          {saveState === 'saving' ? (
            <>
              <Loader2 size={12} className="spin" />
              <span>Saving…</span>
            </>
          ) : saveState === 'error' ? (
            <span>Saved locally</span>
          ) : (
            <>
              <Check size={12} />
              <span>Saved</span>
            </>
          )}
        </div>
      </div>

      <div className="topbar-right">
        <div className="toolbar-group">
          <button
            id="btn-add-code"
            className="btn btn-subtle"
            onClick={onAddCode}
            title="Add new C++ code cell"
          >
            <Plus size={15} />
            <span>Code</span>
          </button>
          <button
            id="btn-add-note"
            className="btn btn-subtle"
            onClick={onAddNote}
            title="Add new Markdown note cell"
          >
            <FileText size={14} />
            <span>Note</span>
          </button>
        </div>

        <select
          id="select-cpp-standard"
          className="std-select"
          value={currentStd}
          onChange={(e) => onStandardChange(e.target.value)}
          title="C++ language standard supported by your installed g++"
          aria-label="C++ standard"
        >
          {stdOptions.map((std) => (
            <option key={std} value={std}>
              {std.toUpperCase()}
            </option>
          ))}
        </select>

        <button
          id="btn-run-all"
          className="btn btn-primary"
          onClick={onRunAll}
          disabled={runningAll || !notebook}
          title="Compile and run all code cells in order"
        >
          {runningAll ? <Loader2 size={15} className="spin" /> : <Play size={14} fill="currentColor" />}
          <span>{runningAll ? 'Running…' : 'Run All'}</span>
        </button>

        <button
          id="btn-clear-outputs"
          className="icon-btn"
          onClick={onClearAll}
          title="Clear all outputs"
          aria-label="Clear all outputs"
        >
          <Trash2 size={16} />
        </button>

        <button
          id="btn-export-notebook"
          className="icon-btn"
          onClick={onExportJson}
          title="Export notebook (.codelab.json)"
          aria-label="Export notebook"
        >
          <Download size={16} />
        </button>

        <label
          id="label-import-notebook"
          className="icon-btn"
          title="Import notebook (.codelab.json)"
          aria-label="Import notebook"
        >
          <Upload size={16} />
          <input
            id="input-import-notebook"
            type="file"
            accept=".json,.codelab.json"
            onChange={onImportJson}
            hidden
          />
        </label>

        <button
          id="btn-toggle-theme"
          className="icon-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </header>
  );
}
