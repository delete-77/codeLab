import React from 'react';
import { Plus, BookOpen, Trash2, Terminal } from 'lucide-react';

function formatRelative(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function Sidebar({
  open,
  notebooks,
  activeId,
  compilerInfo,
  onSelect,
  onCreate,
  onDelete,
}) {
  if (!open) return null;

  return (
    <aside className="sidebar" aria-label="Notebooks sidebar">
      <div className="sidebar-header">
        <span className="sidebar-title">Notebooks</span>
        <button
          id="btn-new-notebook"
          className="btn btn-new-nb"
          onClick={onCreate}
          title="Create a new blank notebook"
        >
          <Plus size={14} />
          <span>New</span>
        </button>
      </div>

      <div className="notebook-list">
        {notebooks.map((nb) => {
          const isActive = nb.id === activeId;
          return (
            <div
              key={nb.id}
              id={`nb-item-${nb.id}`}
              className={`notebook-item ${isActive ? 'active' : ''}`}
              onClick={() => onSelect(nb.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(nb.id);
                }
              }}
            >
              <BookOpen size={15} className="nb-icon" />
              <div className="nb-meta">
                <div className="nb-name">{nb.title}</div>
                <div className="nb-sub">
                  {nb.cellCount} {nb.cellCount === 1 ? 'cell' : 'cells'} · {formatRelative(nb.updatedAt)}
                </div>
              </div>
              {notebooks.length > 1 && (
                <button
                  className="nb-delete"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(nb.id);
                  }}
                  title="Delete notebook"
                  aria-label={`Delete ${nb.title}`}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="sidebar-footer">
        <div className="compiler-chip">
          <Terminal size={13} />
          <span className="compiler-text" title={compilerInfo || 'Checking g++...'}>
            {compilerInfo ? compilerInfo.replace(/^g\+\+\s*\([^)]+\)\s*/, 'g++ ') : 'g++ ready'}
          </span>
        </div>
        <div className="shortcut-hint">
          <kbd>Shift</kbd> + <kbd>Enter</kbd> to run cell
        </div>
      </div>
    </aside>
  );
}
