import React, { useState } from 'react';
import { Pencil, Check, ArrowUp, ArrowDown, Trash2 } from 'lucide-react';
import { renderMarkdown } from '../utils/markdown.js';

export default function NoteCell({
  cell,
  isFirst,
  isLast,
  onChange,
  onMoveUp,
  onMoveDown,
  onDelete,
}) {
  const [editing, setEditing] = useState(!cell.content || cell.content.trim() === '');

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.shiftKey || e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      setEditing(false);
    }
  };

  return (
    <section
      id={`cell-${cell.id}`}
      className={`cell note-cell ${editing ? 'is-editing' : ''}`}
    >
      <div className="cell-actions note-actions">
        <button
          className="cell-icon-btn"
          onClick={() => setEditing((v) => !v)}
          title={editing ? 'Preview note (Shift+Enter)' : 'Edit note'}
          aria-label={editing ? 'Done editing note' : 'Edit note'}
        >
          {editing ? <Check size={14} /> : <Pencil size={13} />}
        </button>
        <button
          className="cell-icon-btn"
          onClick={onMoveUp}
          disabled={isFirst}
          title="Move up"
          aria-label="Move cell up"
        >
          <ArrowUp size={13} />
        </button>
        <button
          className="cell-icon-btn"
          onClick={onMoveDown}
          disabled={isLast}
          title="Move down"
          aria-label="Move cell down"
        >
          <ArrowDown size={13} />
        </button>
        <button
          className="cell-icon-btn danger"
          onClick={onDelete}
          title="Delete cell"
          aria-label="Delete cell"
        >
          <Trash2 size={13} />
        </button>
      </div>

      {editing ? (
        <div className="note-editor-wrap">
          <textarea
            className="note-textarea"
            value={cell.content}
            onChange={(e) => onChange({ content: e.target.value })}
            onKeyDown={handleKeyDown}
            placeholder="Write notes in Markdown (# Heading, **bold**, `code`)…"
            rows={Math.max(4, (cell.content || '').split('\n').length + 1)}
            autoFocus
          />
          <div className="note-editor-footer">
            <span>Markdown supported · Shift + Enter to preview</span>
            <button className="btn btn-subtle btn-xs" onClick={() => setEditing(false)}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <div
          className="note-rendered"
          onDoubleClick={() => setEditing(true)}
          title="Double-click to edit"
          dangerouslySetInnerHTML={{
            __html: renderMarkdown(cell.content || '_Empty note — double-click to edit._'),
          }}
        />
      )}
    </section>
  );
}
