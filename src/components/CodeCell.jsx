import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Loader2,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  Download,
  Terminal,
  X,
  Check,
  Lightbulb,
  AlertCircle,
  Clock,
  Wand2,
} from 'lucide-react';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLineGutter,
  highlightSpecialChars,
  highlightActiveLine,
  drawSelection,
  dropCursor,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  indentOnInput,
  bracketMatching,
  syntaxHighlighting,
  HighlightStyle,
  indentUnit,
} from '@codemirror/language';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { cpp } from '@codemirror/lang-cpp';
import { oneDark } from '@codemirror/theme-one-dark';
import { tags } from '@lezer/highlight';
import { downloadFile, wrapCodeApi } from '../api.js';

const lightHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword], color: '#174ea6', fontWeight: '500' },
  { tag: [tags.typeName, tags.className, tags.standard(tags.name)], color: '#00695c', fontWeight: '500' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#1a56db' },
  { tag: [tags.string, tags.character], color: '#188038' },
  { tag: [tags.number, tags.bool, tags.null], color: '#b06000' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#6b7280', fontStyle: 'italic' },
  { tag: [tags.meta, tags.processingInstruction], color: '#9c27b0' },
  { tag: [tags.operator, tags.punctuation], color: '#374151' },
]);

const lightTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#ffffff',
      color: '#1f2328',
      fontSize: '13.5px',
      fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    },
    '.cm-content': {
      padding: '12px 0',
      caretColor: '#1a73e8',
    },
    '.cm-gutters': {
      backgroundColor: '#f8fafc',
      color: '#94a3b8',
      borderRight: '1px solid #eef2f6',
      minWidth: '42px',
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#eef4ff',
      color: '#1a73e8',
      fontWeight: '600',
    },
    '.cm-activeLine': {
      backgroundColor: '#f5f8ff',
    },
    '.cm-selectionBackground, ::selection': {
      backgroundColor: '#dbeafe !important',
    },
    '.cm-cursor': {
      borderLeftColor: '#1a73e8',
    },
  },
  { dark: false }
);

const darkCustomTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#181a1f',
      fontSize: '13.5px',
      fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    },
    '.cm-content': {
      padding: '12px 0',
    },
    '.cm-gutters': {
      backgroundColor: '#14161a',
      borderRight: '1px solid #262930',
      minWidth: '42px',
    },
  },
  { dark: true }
);

function statusLabel(output) {
  if (!output) return null;
  if (output.status === 'ok') {
    return { text: `Done · ${output.runMs}ms`, cls: 'status-ok' };
  }
  if (output.status === 'compile_error') {
    return { text: 'Compile error', cls: 'status-error' };
  }
  if (output.status === 'runtime_error') {
    const codeText = output.signal ? output.signal : `exit ${output.exitCode}`;
    return { text: `Runtime error (${codeText})`, cls: 'status-error' };
  }
  if (output.status === 'timeout') {
    return { text: 'Timed out', cls: 'status-warn' };
  }
  if (output.status === 'empty') {
    return { text: 'Empty cell', cls: 'status-muted' };
  }
  return { text: 'Error', cls: 'status-error' };
}

export default function CodeCell({
  cell,
  index,
  isFirst,
  isLast,
  running,
  theme,
  onRun,
  onChange,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onDelete,
  onClearOutput,
}) {
  const editorHostRef = useRef(null);
  const viewRef = useRef(null);
  const themeCompRef = useRef(new Compartment());
  const onRunRef = useRef(onRun);
  const onChangeRef = useRef(onChange);

  const [showStdin, setShowStdin] = useState(Boolean(cell.stdin && cell.stdin.length > 0));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    onRunRef.current = onRun;
  }, [onRun]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Mount CodeMirror editor once per cell
  useEffect(() => {
    if (!editorHostRef.current) return;

    const runShortcut = keymap.of([
      {
        key: 'Shift-Enter',
        run: () => {
          onRunRef.current();
          return true;
        },
      },
      {
        key: 'Mod-Enter',
        run: () => {
          onRunRef.current();
          return true;
        },
      },
    ]);

    const themeExtension =
      theme === 'dark'
        ? [oneDark, darkCustomTheme]
        : [lightTheme, syntaxHighlighting(lightHighlight)];

    const state = EditorState.create({
      doc: cell.code || '',
      extensions: [
        runShortcut,
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        history(),
        drawSelection(),
        dropCursor(),
        indentOnInput(),
        indentUnit.of('    '),
        bracketMatching(),
        closeBrackets(),
        highlightActiveLine(),
        cpp(),
        themeCompRef.current.of(themeExtension),
        keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current({ code: update.state.doc.toString() });
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: editorHostRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cell.id]);

  // Update theme compartment dynamically
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const ext =
      theme === 'dark'
        ? [oneDark, darkCustomTheme]
        : [lightTheme, syntaxHighlighting(lightHighlight)];
    view.dispatch({
      effects: themeCompRef.current.reconfigure(ext),
    });
  }, [theme]);

  // Sync external code updates (e.g., Wrap in main())
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (cell.code !== undefined && cell.code !== current) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: cell.code },
      });
    }
  }, [cell.code]);

  const missingMain = Boolean(
    cell.code && cell.code.trim().length > 0 && !/\b(?:int|auto)\s+main\s*\(/.test(cell.code)
  );

  const handleWrapInMain = async () => {
    try {
      const res = await wrapCodeApi(cell.code || '');
      if (res.code) onChange({ code: res.code, autoWrap: false });
    } catch {
      // Ignore
    }
  };

  const handleCopyOutput = async () => {
    const text = [cell.output?.stdout, cell.output?.stderr].filter(Boolean).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore
    }
  };

  const handleDownloadCpp = () => {
    const safeName = (cell.title || `cell_${index + 1}`)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    downloadFile(`${safeName || 'main'}.cpp`, cell.code || '', 'text/plain;charset=utf-8');
  };

  const badge = statusLabel(cell.output);

  return (
    <section
      id={`cell-${cell.id}`}
      className={`cell code-cell ${running ? 'is-running' : ''}`}
    >
      {/* Cell Header */}
      <div className="code-cell-header">
        <div className="code-cell-left">
          <button
            id={`btn-run-${cell.id}`}
            className={`run-btn ${running ? 'running' : ''}`}
            onClick={onRun}
            disabled={running}
            title="Compile & run this cell (Shift + Enter)"
            aria-label={`Run cell ${index + 1}`}
          >
            {running ? <Loader2 size={14} className="spin" /> : <Play size={13} fill="currentColor" />}
          </button>

          <span className="cell-index">[{index + 1}]</span>

          <input
            className="cell-title-input"
            value={cell.title || ''}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder={`Cell ${index + 1}`}
            aria-label="Cell label"
            spellCheck={false}
          />
        </div>

        <div className="code-cell-right">
          <button
            className={`cell-pill-btn ${showStdin ? 'active' : ''}`}
            onClick={() => setShowStdin((v) => !v)}
            title="Provide input (cin) to this cell"
          >
            <Terminal size={12} />
            <span>Input</span>
            {cell.stdin && cell.stdin.length > 0 && <span className="dot" />}
          </button>

          <div className="cell-actions inline">
            <button
              className="cell-icon-btn"
              onClick={handleDownloadCpp}
              title="Download this cell as .cpp"
              aria-label="Download .cpp"
            >
              <Download size={13} />
            </button>
            <button
              className="cell-icon-btn"
              onClick={onDuplicate}
              title="Duplicate cell"
              aria-label="Duplicate cell"
            >
              <Copy size={13} />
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
        </div>
      </div>

      {/* Editor */}
      <div className="editor-container" ref={editorHostRef} />

      {/* Friendly missing main() helper */}
      {missingMain && (
        <div className="snippet-banner">
          <span>
            No <code>int main()</code> found — enable snippet mode or wrap this code to run it.
          </span>
          <div className="snippet-banner-actions">
            <label className="wrap-toggle">
              <input
                type="checkbox"
                checked={Boolean(cell.autoWrap)}
                onChange={(e) => onChange({ autoWrap: e.target.checked })}
              />
              <span>Auto-wrap on Run</span>
            </label>
            <button className="btn btn-subtle btn-xs" onClick={handleWrapInMain}>
              <Wand2 size={12} />
              <span>Wrap in main()</span>
            </button>
          </div>
        </div>
      )}

      {/* Optional stdin box */}
      {showStdin && (
        <div className="stdin-panel">
          <div className="stdin-label">
            <Terminal size={12} />
            <span>Program Input (stdin)</span>
          </div>
          <textarea
            id={`stdin-${cell.id}`}
            className="stdin-textarea"
            value={cell.stdin || ''}
            onChange={(e) => onChange({ stdin: e.target.value })}
            placeholder="Values sent to cin / getline (one per line)…"
            rows={Math.min(6, Math.max(2, (cell.stdin || '').split('\n').length))}
            spellCheck={false}
          />
        </div>
      )}

      {/* Output pane */}
      {(running || cell.output) && (
        <div className="output-panel">
          <div className="output-header">
            <div className="output-status-row">
              {running ? (
                <span className="status-pill status-running">
                  <Loader2 size={12} className="spin" />
                  <span>Compiling &amp; running…</span>
                </span>
              ) : (
                badge && (
                  <span className={`status-pill ${badge.cls}`}>
                    {cell.output.status === 'ok' && <Check size={12} />}
                    {(cell.output.status === 'compile_error' ||
                      cell.output.status === 'runtime_error') && <AlertCircle size={12} />}
                    {cell.output.status === 'timeout' && <Clock size={12} />}
                    <span>{badge.text}</span>
                  </span>
                )
              )}

              {!running && cell.output && cell.output.compileMs > 0 && (
                <span className="timing-meta">compile {cell.output.compileMs}ms</span>
              )}
              {!running && cell.output?.fallbackFrom && cell.output?.usedStandard && (
                <span
                  className="timing-meta"
                  title={`Your installed g++ doesn't support ${cell.output.fallbackFrom}, so codeLab compiled with ${cell.output.usedStandard}.`}
                >
                  used {cell.output.usedStandard.toUpperCase()} (auto)
                </span>
              )}
              {!running && cell.output?.wasWrapped && (
                <span className="timing-meta">auto-wrapped snippet</span>
              )}
            </div>

            {!running && cell.output && (
              <div className="output-controls">
                {(cell.output.stdout || cell.output.stderr) && (
                  <button
                    className="cell-icon-btn"
                    onClick={handleCopyOutput}
                    title="Copy output"
                    aria-label="Copy output"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                )}
                <button
                  className="cell-icon-btn"
                  onClick={onClearOutput}
                  title="Clear output"
                  aria-label="Clear output"
                >
                  <X size={13} />
                </button>
              </div>
            )}
          </div>

          {!running && cell.output && (
            <div className="output-body">
              {cell.output.stdout && (
                <pre className="output-pre output-stdout">{cell.output.stdout}</pre>
              )}

              {cell.output.status === 'ok' && !cell.output.stdout && (
                <div className="output-empty-ok">Program finished with no output.</div>
              )}

              {cell.output.stderr && (
                <pre
                  className={`output-pre ${
                    cell.output.compileError || cell.output.status === 'runtime_error'
                      ? 'output-stderr'
                      : 'output-warn'
                  }`}
                >
                  {cell.output.stderr}
                </pre>
              )}

              {cell.output.warnings && cell.output.status === 'ok' && (
                <details className="warnings-details">
                  <summary>Compiler warnings</summary>
                  <pre className="output-pre output-warn">{cell.output.warnings}</pre>
                </details>
              )}

              {cell.output.truncated && (
                <div className="output-truncated">Output was truncated at 64 KB.</div>
              )}

              {Array.isArray(cell.output.hints) && cell.output.hints.length > 0 && (
                <div className="hints-box">
                  <div className="hints-title">
                    <Lightbulb size={13} />
                    <span>Helpful tip</span>
                  </div>
                  <ul>
                    {cell.output.hints.map((hint, i) => (
                      <li key={i}>{hint}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
