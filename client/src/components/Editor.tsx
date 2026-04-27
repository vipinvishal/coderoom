import { useEffect, useRef, useState } from 'react';
import MonacoEditor from '@monaco-editor/react';
import * as Y from 'yjs';
import { MonacoBinding } from 'y-monaco';
import type { Socket } from 'socket.io-client';
import type { editor as MonacoEditorType } from 'monaco-editor';
import { LANGUAGES, SAMPLE_CODES, SAMPLE_VALUES, DEFAULT_LANG } from '../languages';

interface EditorProps {
  socket: Socket;
  roomId: string;
  username: string;
  userColor: string;
  initialLanguage: string;
}

// ── Remote cursor helpers ─────────────────────────────────────────────────────

function injectCursorBarCSS(socketId: string, color: string): void {
  const id = `rcs-${socketId}`;
  if (document.getElementById(id)) return;
  const el = document.createElement('style');
  el.id = id;
  el.textContent = `.rc-bar-${socketId}{border-left:2px solid ${color};margin-left:-1px}`;
  document.head.appendChild(el);
}

function removeCursorBarCSS(socketId: string): void {
  document.getElementById(`rcs-${socketId}`)?.remove();
}

class CursorLabel {
  private pos: { lineNumber: number; column: number };
  readonly dom: HTMLElement;
  readonly socketId: string;

  constructor(socketId: string, username: string, color: string, line: number, col: number) {
    this.socketId = socketId;
    this.pos = { lineNumber: line, column: col };
    this.dom = document.createElement('span');
    this.dom.textContent = username;
    Object.assign(this.dom.style, {
      background: color, color: '#fff',
      fontSize: '11px', fontFamily: 'ui-sans-serif,system-ui,sans-serif',
      fontWeight: '600', padding: '1px 6px',
      borderRadius: '3px 3px 3px 0',
      whiteSpace: 'nowrap', pointerEvents: 'none',
      userSelect: 'none', lineHeight: '18px', display: 'inline-block',
    });
  }

  getId(): string { return `rcw-${this.socketId}`; }
  getDomNode(): HTMLElement { return this.dom; }
  getPosition(): MonacoEditorType.IContentWidgetPosition {
    return {
      position: { ...this.pos },
      preference: [1 as MonacoEditorType.ContentWidgetPositionPreference, 2 as MonacoEditorType.ContentWidgetPositionPreference],
    };
  }
  moveTo(line: number, col: number): void {
    this.pos = { lineNumber: line, column: col };
  }
}

// ── Theme ─────────────────────────────────────────────────────────────────────

function defineCollabTheme(monaco: typeof import('monaco-editor')) {
  monaco.editor.defineTheme('collab-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment',  foreground: '555555', fontStyle: 'italic' },
      { token: 'keyword',  foreground: '7dd3fc' },
      { token: 'string',   foreground: '86efac' },
      { token: 'number',   foreground: 'fca5a5' },
      { token: 'type',     foreground: 'c4b5fd' },
      { token: 'function', foreground: '93c5fd' },
    ],
    colors: {
      'editor.background':                     '#0f0f0f',
      'editor.foreground':                     '#e5e5e5',
      'editorLineNumber.foreground':            '#555555',
      'editorLineNumber.activeForeground':      '#888888',
      'editorCursor.foreground':                '#3b82f6',
      'editor.selectionBackground':             '#3b82f633',
      'editor.inactiveSelectionBackground':     '#3b82f61a',
      'editor.lineHighlightBackground':         '#1a1a1a',
      'editorGutter.background':                '#0f0f0f',
      'editorWidget.background':                '#1a1a1a',
      'editorWidget.border':                    '#2e2e2e',
      'editorSuggestWidget.background':         '#1a1a1a',
      'editorSuggestWidget.border':             '#2e2e2e',
      'editorSuggestWidget.selectedBackground': '#242424',
      'input.background':                       '#242424',
      'input.border':                           '#2e2e2e',
      'focusBorder':                            '#3b82f6',
      'scrollbarSlider.background':             '#2e2e2e80',
      'scrollbarSlider.hoverBackground':        '#3b3b3b',
      'scrollbarSlider.activeBackground':       '#3b82f666',
    },
  });
}

// ── Code execution ────────────────────────────────────────────────────────────

interface OutputLine { text: string; kind: 'log' | 'error' | 'warn' }

// Languages with no meaningful "run" action
const NOT_EXECUTABLE = new Set(['html', 'css', 'json', 'markdown']);

// Client-side JS execution (instant, no network)
function execJS(code: string): OutputLine[] {
  const lines: OutputLine[] = [];
  const orig = { log: console.log, error: console.error, warn: console.warn };
  console.log   = (...args: unknown[]) => lines.push({ text: args.map(String).join(' '), kind: 'log' });
  console.error = (...args: unknown[]) => lines.push({ text: args.map(String).join(' '), kind: 'error' });
  console.warn  = (...args: unknown[]) => lines.push({ text: args.map(String).join(' '), kind: 'warn' });
  try {
    new Function(code)();
    if (lines.length === 0) lines.push({ text: '(no output)', kind: 'log' });
  } catch (e) {
    lines.push({ text: String(e), kind: 'error' });
  } finally {
    console.log   = orig.log;
    console.error = orig.error;
    console.warn  = orig.warn;
  }
  return lines;
}

// Server-side execution via our own /api/execute endpoint
async function execRemote(language: string, code: string): Promise<OutputLine[]> {
  const res = await fetch('/api/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language, code }),
  });
  if (!res.ok) throw new Error(`Server error: HTTP ${res.status}`);

  const { stdout, stderr } = await res.json() as { stdout: string; stderr: string; exitCode: number };
  const lines: OutputLine[] = [];

  if (stdout) stdout.split('\n').forEach(l => lines.push({ text: l, kind: 'log' }));
  if (stderr) stderr.trimEnd().split('\n').forEach(l => { if (l) lines.push({ text: l, kind: 'error' }); });
  if (lines.length === 0) lines.push({ text: '(no output)', kind: 'log' });
  return lines;
}

// ── Component ─────────────────────────────────────────────────────────────────

type DecCollection = ReturnType<MonacoEditorType.IStandaloneCodeEditor['createDecorationsCollection']>;
interface RemoteCursor { bar: DecCollection; label: CursorLabel; hideTimer: ReturnType<typeof setTimeout> | null }

export default function Editor({ socket, roomId, username: _username, userColor: _userColor, initialLanguage }: EditorProps) {
  const ydocRef             = useRef<Y.Doc | null>(null);
  const bindingRef          = useRef<MonacoBinding | null>(null);
  const editorRef           = useRef<MonacoEditorType.IStandaloneCodeEditor | null>(null);
  const monacoRef           = useRef<typeof import('monaco-editor') | null>(null);
  const remoteCursorsRef    = useRef<Map<string, RemoteCursor>>(new Map());
  const isApplyingRemoteRef = useRef(false);
  const metaUnobserveRef    = useRef<(() => void) | null>(null);

  const [language,    setLanguage]    = useState(initialLanguage);
  const [outputLines, setOutputLines] = useState<OutputLine[]>([]);
  const [isRunning,   setIsRunning]   = useState(false);

  if (!ydocRef.current) {
    ydocRef.current = new Y.Doc();
  }

  // ── Remote cursor management ──────────────────────────────────────────────

  function updateRemoteCursor(socketId: string, color: string, username: string, line: number, col: number): void {
    const ed = editorRef.current;
    const mc = monacoRef.current;
    if (!ed || !mc) return;

    injectCursorBarCSS(socketId, color);
    const range = new mc.Range(line, col, line, col + 1);
    const decOptions = {
      className: `rc-bar-${socketId}`,
      stickiness: mc.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
    };

    const existing = remoteCursorsRef.current.get(socketId);
    if (existing) {
      existing.bar.set([{ range, options: decOptions }]);
      existing.label.moveTo(line, col);
      ed.layoutContentWidget(existing.label as unknown as MonacoEditorType.IContentWidget);
      existing.label.dom.style.display = 'inline-block';
      if (existing.hideTimer) clearTimeout(existing.hideTimer);
      existing.hideTimer = setTimeout(() => {
        existing.label.dom.style.display = 'none';
        existing.bar.clear();
        existing.hideTimer = null;
      }, 3000);
    } else {
      const bar   = ed.createDecorationsCollection([{ range, options: decOptions }]);
      const label = new CursorLabel(socketId, username, color, line, col);
      ed.addContentWidget(label as unknown as MonacoEditorType.IContentWidget);
      const cursor: RemoteCursor = { bar, label, hideTimer: null };
      cursor.hideTimer = setTimeout(() => {
        cursor.label.dom.style.display = 'none';
        cursor.bar.clear();
        cursor.hideTimer = null;
      }, 3000);
      remoteCursorsRef.current.set(socketId, cursor);
    }
  }

  function removeRemoteCursor(socketId: string): void {
    const ed = editorRef.current;
    const existing = remoteCursorsRef.current.get(socketId);
    if (existing) {
      if (existing.hideTimer) clearTimeout(existing.hideTimer);
      try { existing.bar.clear(); } catch (_) { /* ignore */ }
      if (ed) try { ed.removeContentWidget(existing.label as unknown as MonacoEditorType.IContentWidget); } catch (_) { /* ignore */ }
    }
    remoteCursorsRef.current.delete(socketId);
    removeCursorBarCSS(socketId);
  }

  // ── Yjs ↔ Socket.io sync ──────────────────────────────────────────────────

  useEffect(() => {
    const ydoc = ydocRef.current!;

    const onYdocUpdate = (update: ArrayBuffer) => {
      isApplyingRemoteRef.current = true;
      Y.applyUpdate(ydoc, new Uint8Array(update), 'remote');
      isApplyingRemoteRef.current = false;
    };
    const onSyncState = (state: ArrayBuffer) => {
      isApplyingRemoteRef.current = true;
      Y.applyUpdate(ydoc, new Uint8Array(state), 'remote');
      isApplyingRemoteRef.current = false;
      socket.emit('ydoc-update', { roomId, update: Y.encodeStateAsUpdate(ydoc) });
    };
    const onDocUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin === 'remote') return;
      socket.emit('ydoc-update', { roomId, update });
    };
    const onCursorMove = ({ socketId, username, color, line, column }: {
      socketId: string; username: string; color: string; line: number; column: number;
    }) => updateRemoteCursor(socketId, color, username, line, column);
    const onUserLeft = ({ id }: { id: string }) => removeRemoteCursor(id);

    socket.on('ydoc-update', onYdocUpdate);
    socket.on('sync-state',  onSyncState);
    socket.on('cursor-move', onCursorMove);
    socket.on('user-left',   onUserLeft);
    ydoc.on('update', onDocUpdate);

    return () => {
      socket.off('ydoc-update', onYdocUpdate);
      socket.off('sync-state',  onSyncState);
      socket.off('cursor-move', onCursorMove);
      socket.off('user-left',   onUserLeft);
      ydoc.off('update', onDocUpdate);
    };
  }, [socket, roomId]);

  // ── Cleanup on unmount ────────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      metaUnobserveRef.current?.();
      const ed = editorRef.current;
      remoteCursorsRef.current.forEach(({ bar, label, hideTimer }) => {
        if (hideTimer) clearTimeout(hideTimer);
        try { bar.clear(); } catch (_) { /* ignore */ }
        if (ed) try { ed.removeContentWidget(label as unknown as MonacoEditorType.IContentWidget); } catch (_) { /* ignore */ }
      });
      remoteCursorsRef.current.clear();
      document.querySelectorAll('[id^="rcs-"]').forEach(el => el.remove());
      try { bindingRef.current?.destroy(); } catch (_) { /* ignore */ }
      try { ydocRef.current?.destroy(); } catch (_) { /* ignore */ }
      bindingRef.current = null;
      ydocRef.current    = null;
    };
  }, []);

  // ── Monaco callbacks ──────────────────────────────────────────────────────

  function handleBeforeMount(monaco: typeof import('monaco-editor')) {
    defineCollabTheme(monaco);
  }

  function handleEditorDidMount(
    editor: MonacoEditorType.IStandaloneCodeEditor,
    _monaco: typeof import('monaco-editor')
  ) {
    editorRef.current = editor;
    monacoRef.current = _monaco;

    const ydoc  = ydocRef.current!;
    const yText = ydoc.getText('monaco');
    const meta  = ydoc.getMap<string>('meta');
    const model = editor.getModel();
    if (!model) { console.error('[Editor] Monaco model not ready'); return; }

    bindingRef.current = new MonacoBinding(yText, model, new Set([editor]));
    editor.focus();

    // Existing room: use room's language. New room: use what user selected on join screen.
    const roomLang = meta.get('language');
    const activeLang = roomLang ?? initialLanguage;
    setLanguage(activeLang);

    if (yText.length === 0) {
      meta.set('language', activeLang);
      yText.insert(0, SAMPLE_CODES[activeLang] ?? SAMPLE_CODES[DEFAULT_LANG]);
    }

    // Sync language changes from any user in the room
    const syncLanguage = () => {
      const lang = meta.get('language') ?? DEFAULT_LANG;
      setLanguage(lang);
      if (isApplyingRemoteRef.current) return;
      // Local language change — replace content if it's still a default sample
      const current = yText.toString();
      if (current.trim() === '' || SAMPLE_VALUES.has(current)) {
        yText.delete(0, yText.length);
        yText.insert(0, SAMPLE_CODES[lang] ?? '');
      }
    };
    meta.observe(syncLanguage);
    metaUnobserveRef.current = () => meta.unobserve(syncLanguage);

    // Emit cursor-move only for LOCAL edits (isApplyingRemoteRef guards against Yjs remote updates)
    let lastEmit = 0;
    editor.onDidChangeModelContent(() => {
      if (isApplyingRemoteRef.current) return;
      const pos = editor.getPosition();
      if (!pos) return;
      const now = Date.now();
      if (now - lastEmit < 50) return;
      lastEmit = now;
      socket.emit('cursor-move', { roomId, line: pos.lineNumber, column: pos.column });
    });
  }

  // ── Language selector ─────────────────────────────────────────────────────

  function handleLanguageChange(newLang: string) {
    const ydoc = ydocRef.current;
    if (!ydoc) return;
    ydoc.getMap<string>('meta').set('language', newLang);
  }

  // ── Run handler ───────────────────────────────────────────────────────────

  async function handleRun() {
    const code = editorRef.current?.getValue() ?? '';
    setIsRunning(true);
    setOutputLines([]);

    try {
      if (language === 'javascript') {
        setOutputLines(execJS(code));
        return;
      }

      if (NOT_EXECUTABLE.has(language)) {
        const label = LANGUAGES.find(l => l.id === language)?.label ?? language;
        setOutputLines([{ text: `${label} is not a runnable language.`, kind: 'warn' }]);
        return;
      }

      setOutputLines(await execRemote(language, code));
    } catch (e) {
      setOutputLines([{ text: `Execution failed: ${String(e)}`, kind: 'error' }]);
    } finally {
      setIsRunning(false);
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full w-full">
      {/* Toolbar */}
      <div className="h-[40px] shrink-0 flex items-center gap-2 px-3 bg-panel-bg border-b border-[#2e2e2e]">
        {/* Language selector */}
        <select
          value={language}
          onChange={e => handleLanguageChange(e.target.value)}
          className="bg-[#1a1a1a] text-text-secondary text-[12px] border border-[#2e2e2e] rounded px-2 py-1 focus:outline-none focus:border-accent cursor-pointer"
        >
          {LANGUAGES.map(l => (
            <option key={l.id} value={l.id} className="bg-[#1a1a1a]">
              {l.label}
            </option>
          ))}
        </select>

        {/* Run button — always visible; non-JS shows explanation in output */}
        <button
          onClick={handleRun}
          disabled={isRunning}
          className="flex items-center gap-1.5 text-[12px] font-medium px-3 py-1 rounded bg-green-800 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors duration-150"
        >
          <span>▶</span>
          <span>Run</span>
        </button>

        {outputLines.length > 0 && (
          <button
            onClick={() => setOutputLines([])}
            className="text-[11px] text-text-muted hover:text-text-secondary transition-colors duration-150"
          >
            Clear output
          </button>
        )}
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-hidden min-h-0">
        <MonacoEditor
          height="100%"
          language={language}
          theme="collab-dark"
          beforeMount={handleBeforeMount}
          onMount={handleEditorDidMount}
          options={{
            fontSize:                   14,
            fontFamily:                 "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
            fontLigatures:              true,
            minimap:                    { enabled: false },
            wordWrap:                   'on',
            automaticLayout:            true,
            scrollBeyondLastLine:       false,
            renderWhitespace:           'selection',
            tabSize:                    2,
            lineNumbers:                'on',
            glyphMargin:                false,
            folding:                    true,
            lineDecorationsWidth:       0,
            lineNumbersMinChars:        3,
            padding:                    { top: 16, bottom: 16 },
            cursorBlinking:             'smooth',
            cursorSmoothCaretAnimation: 'on',
            smoothScrolling:            true,
          }}
        />
      </div>

      {/* Output panel — visible while running or when there is output */}
      {(isRunning || outputLines.length > 0) && (
        <div className="h-[180px] shrink-0 bg-[#0a0a0a] border-t border-[#2e2e2e] flex flex-col overflow-hidden">
          <div className="px-3 py-1.5 border-b border-[#1e1e1e] flex items-center gap-2 shrink-0">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-text-muted">Output</span>
            {isRunning && (
              <span className="text-[10px] text-accent animate-pulse">running…</span>
            )}
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5 font-mono text-[12px]">
            {isRunning && outputLines.length === 0 && (
              <div className="text-text-muted animate-pulse">Sending to execution server…</div>
            )}
            {outputLines.map((line, i) => (
              <div
                key={i}
                className={
                  line.kind === 'error' ? 'text-red-400' :
                  line.kind === 'warn'  ? 'text-yellow-400' :
                  'text-green-300'
                }
              >
                {line.text}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
