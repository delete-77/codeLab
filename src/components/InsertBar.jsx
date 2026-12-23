import React from 'react';
import { Plus, FileText } from 'lucide-react';

export default function InsertBar({ onInsertCode, onInsertNote, alwaysVisible = false }) {
  return (
    <div className={`insert-bar ${alwaysVisible ? 'always-visible' : ''}`}>
      <div className="insert-line" />
      <div className="insert-actions">
        <button className="insert-btn" onClick={onInsertCode}>
          <Plus size={13} />
          <span>Code</span>
        </button>
        <button className="insert-btn" onClick={onInsertNote}>
          <FileText size={12} />
          <span>Note</span>
        </button>
      </div>
      <div className="insert-line" />
    </div>
  );
}
