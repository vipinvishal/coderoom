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

interface Snapshot {
  id: string;
  content: string;
  language: string;
  savedBy: string;
  savedAt: number;
  label: string;
  isAuto: boolean;
}

type Selection = { startLine: number; startCol: number; endLine: number; endCol: number } | null;

// ── Remote cursor / selection helpers ─────────────────────────────────────────

function injectCursorCSS(socketId: string, color: string): void {
  const barId = `rcs-${socketId}`;
  if (!document.getElementById(barId)) {
    const el = document.createElement('style');
    el.id = barId;
    el.textContent = `.rc-bar-${socketId}{border-left:2px solid ${color};margin-left:-1px}`;
    document.head.appendChild(el);
  }
  const selId = `rss-${socketId}`;
  if (!document.getElementById(selId)) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    const el = document.createElement('style');
    el.id = selId;
    el.textContent = `.rs-sel-${socketId}{background:rgba(${r},${g},${b},0.25)!important}`;
    document.head.appendChild(el);
  }
}

function removeCursorCSS(socketId: string): void {
  document.getElementById(`rcs-${socketId}`)?.remove();
  document.getElementById(`rss-${socketId}`)?.remove();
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
  moveTo(line: number, col: number): void { this.pos = { lineNumber: line, column: col }; }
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

// ── Gist helpers ──────────────────────────────────────────────────────────────

const LANG_EXT: Record<string, string> = {
  python: 'py', javascript: 'js', typescript: 'ts', go: 'go',
  ruby: 'rb', php: 'php', shell: 'sh', swift: 'swift',
  java: 'java', cpp: 'cpp', c: 'c', rust: 'rs',
  kotlin: 'kt', csharp: 'cs', html: 'html', css: 'css',
  json: 'json', markdown: 'md',
};

// ── Code execution ────────────────────────────────────────────────────────────

interface OutputLine { text: string; kind: 'log' | 'error' | 'warn' }

const NOT_EXECUTABLE = new Set(['html', 'css', 'json', 'markdown']);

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
interface RemoteCursor { bar: DecCollection; sel: DecCollection; label: CursorLabel; hideTimer: ReturnType<typeof setTimeout> | null }

const AUTO_SAVE_INTERVAL = 5 * 60 * 1000; // 5 minutes

export default function Editor({ socket, roomId, username, userColor: _userColor, initialLanguage }: EditorProps) {
  const ydocRef             = useRef<Y.Doc | null>(null);
  const bindingRef          = useRef<MonacoBinding | null>(null);
  const editorRef           = useRef<MonacoEditorType.IStandaloneCodeEditor | null>(null);
  const monacoRef           = useRef<typeof import('monaco-editor') | null>(null);
  const remoteCursorsRef    = useRef<Map<string, RemoteCursor>>(new Map());
  const undoManagerRef      = useRef<Y.UndoManager | null>(null);
  const isApplyingRemoteRef = useRef(false);
  const metaUnobserveRef    = useRef<(() => void) | null>(null);
  // refs kept in sync for use inside the auto-save interval (avoids stale closures)
  const languageRef         = useRef(initialLanguage);
  const lastAutoContentRef  = useRef(''); // tracks content at last auto-save

  const [language,     setLanguage]     = useState(initialLanguage);
  const [outputLines,  setOutputLines]  = useState<OutputLine[]>([]);
  const [isRunning,    setIsRunning]    = useState(false);
  const [snapshots,    setSnapshots]    = useState<Snapshot[]>([]);
  const [showHistory,  setShowHistory]  = useState(false);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveLabel,    setSaveLabel]    = useState('');
  const [savingSnap,   setSavingSnap]   = useState(false);
  const [previewId,    setPreviewId]    = useState<string | null>(null);

  // ── GitHub push state ────────────────────────────────────────────────────
  const GH_LS_KEY = 'coderoom_github_token';
  const [ghToken,         setGhToken]         = useState(() => localStorage.getItem('coderoom_github_token') ?? '');
  const [showGhPanel,     setShowGhPanel]     = useState(false);
  const [ghRepos,         setGhRepos]         = useState<{ full_name: string; default_branch: string }[]>([]);
  const [ghReposLoading,  setGhReposLoading]  = useState(false);
  const [ghRepo,          setGhRepo]          = useState('');
  const [ghBranches,      setGhBranches]      = useState<string[]>([]);
  const [ghBranchLoading, setGhBranchLoading] = useState(false);
  const [ghBranch,        setGhBranch]        = useState('');
  const [ghFilePath,      setGhFilePath]      = useState(`coderoom.${LANG_EXT[initialLanguage] ?? 'txt'}`);
  const [ghCommitMsg,     setGhCommitMsg]     = useState('Update from CodeRoom');
  const [ghPushing,       setGhPushing]       = useState(false);
  const [ghPushUrl,       setGhPushUrl]       = useState<string | null>(null);
  const [ghError,         setGhError]         = useState<string | null>(null);

  // keep languageRef in sync with state
  useEffect(() => { languageRef.current = language; }, [language]);

  if (!ydocRef.current) {
    ydocRef.current = new Y.Doc();
  }

  // ── Snapshot API ──────────────────────────────────────────────────────────

  async function saveSnapshot(label: string, isAuto: boolean) {
    const content = editorRef.current?.getValue() ?? '';
    if (!content.trim()) return;
    setSavingSnap(true);
    try {
      const res  = await fetch(`/api/rooms/${roomId}/snapshots`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, language: languageRef.current, savedBy: username, label, isAuto }),
      });
      const snap: Snapshot = await res.json();
      setSnapshots(prev => [snap, ...prev]);
      if (isAuto) lastAutoContentRef.current = content;
    } catch (_) { /* ignore */ }
    setSavingSnap(false);
  }

  function handleManualSave() {
    saveSnapshot(saveLabel.trim(), false);
    setSaveLabel('');
    setShowSaveForm(false);
    setShowHistory(true);
  }

  function restoreSnapshot(snap: Snapshot) {
    const ydoc = ydocRef.current;
    if (!ydoc) return;
    const yText = ydoc.getText('monaco');
    ydoc.transact(() => {
      yText.delete(0, yText.length);
      yText.insert(0, snap.content);
      ydoc.getMap<string>('meta').set('language', snap.language);
    });
    setPreviewId(null);
    setShowHistory(false);
  }

  // ── GitHub OAuth push ────────────────────────────────────────────────────

  // Detect token from URL hash after OAuth redirect (runs once on mount)
  useEffect(() => {
    const match = window.location.hash.match(/github_token=([^&]+)/);
    if (match) {
      const t = decodeURIComponent(match[1]);
      localStorage.setItem('coderoom_github_token', t);
      setGhToken(t);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      setShowGhPanel(true);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep filePath in sync with language
  useEffect(() => {
    setGhFilePath(`coderoom.${LANG_EXT[language] ?? 'txt'}`);
  }, [language]);

  // Load repos when panel opens for the first time
  useEffect(() => {
    if (!showGhPanel || !ghToken || ghRepos.length > 0) return;
    void ghLoadRepos(ghToken);
  }, [showGhPanel, ghToken]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load branches when selected repo changes
  useEffect(() => {
    if (!ghRepo || !ghToken) return;
    setGhBranchLoading(true);
    setGhBranches([]);
    fetch(`https://api.github.com/repos/${ghRepo}/branches?per_page=100`, {
      headers: { Authorization: `Bearer ${ghToken}`, Accept: 'application/vnd.github+json' },
    })
      .then(r => r.json())
      .then((data: { name: string }[]) => {
        const names = data.map(b => b.name);
        setGhBranches(names);
        const repo = ghRepos.find(r => r.full_name === ghRepo);
        setGhBranch(repo?.default_branch ?? names[0] ?? 'main');
      })
      .catch(() => {})
      .finally(() => setGhBranchLoading(false));
  }, [ghRepo]); // eslint-disable-line react-hooks/exhaustive-deps

  async function ghLoadRepos(token: string) {
    setGhReposLoading(true);
    setGhError(null);
    try {
      const res = await fetch(
        'https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator',
        { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } },
      );
      if (res.status === 401) { ghDisconnect(); return; }
      if (!res.ok) { setGhError(`GitHub error: ${res.status}`); return; }
      const data = await res.json() as { full_name: string; default_branch: string }[];
      setGhRepos(data);
      if (data.length > 0) { setGhRepo(data[0].full_name); setGhBranch(data[0].default_branch); }
    } catch { setGhError('Could not reach GitHub API.'); }
    finally { setGhReposLoading(false); }
  }

  function ghConnect() {
    window.location.href = `/auth/github?room=${encodeURIComponent(roomId)}`;
  }

  function ghDisconnect() {
    localStorage.removeItem(GH_LS_KEY);
    setGhToken(''); setGhRepos([]); setGhRepo('');
    setGhBranches([]); setGhBranch('');
    setGhPushUrl(null); setGhError(null);
  }

  async function ghPush() {
    const code = editorRef.current?.getValue() ?? '';
    if (!code.trim() || !ghRepo || !ghBranch) return;
    setGhPushing(true); setGhPushUrl(null); setGhError(null);
    const head = { Authorization: `Bearer ${ghToken}`, Accept: 'application/vnd.github+json' };
    try {
      let sha: string | undefined;
      const getRes = await fetch(
        `https://api.github.com/repos/${ghRepo}/contents/${ghFilePath}?ref=${ghBranch}`,
        { headers: head },
      );
      if (getRes.ok) sha = (await getRes.json() as { sha: string }).sha;

      const putRes = await fetch(`https://api.github.com/repos/${ghRepo}/contents/${ghFilePath}`, {
        method: 'PUT',
        headers: { ...head, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: ghCommitMsg || 'Update from CodeRoom',
          content: btoa(Array.from(new TextEncoder().encode(code), b => String.fromCharCode(b)).join('')),
          branch: ghBranch,
          ...(sha ? { sha } : {}),
        }),
      });
      if (putRes.status === 401) { ghDisconnect(); setGhError('Token expired — reconnect GitHub.'); return; }
      if (!putRes.ok) {
        const err = await putRes.json() as { message: string };
        setGhError(err.message ?? `GitHub error: ${putRes.status}`); return;
      }
      const result = await putRes.json() as { content: { html_url: string } };
      setGhPushUrl(result.content.html_url);
      navigator.clipboard.writeText(result.content.html_url).catch(() => {});
    } catch { setGhError('Network error — could not reach GitHub.'); }
    finally { setGhPushing(false); }
  }

  // ── Auto-save every 5 min if content changed ──────────────────────────────

  useEffect(() => {
    const id = setInterval(() => {
      const content = editorRef.current?.getValue() ?? '';
      if (content && content !== lastAutoContentRef.current) {
        saveSnapshot('', true);
      }
    }, AUTO_SAVE_INTERVAL);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Remote cursor management ──────────────────────────────────────────────

  function updateRemoteCursor(
    socketId: string, color: string, name: string,
    line: number, col: number, selection: Selection,
  ): void {
    const ed = editorRef.current;
    const mc = monacoRef.current;
    if (!ed || !mc) return;

    injectCursorCSS(socketId, color);

    const cursorRange = new mc.Range(line, col, line, col + 1);
    const barOpts = {
      className: `rc-bar-${socketId}`,
      stickiness: mc.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
    };

    const hasSelection = selection &&
      (selection.startLine !== selection.endLine || selection.startCol !== selection.endCol);
    const selDecorations = hasSelection ? [{
      range: new mc.Range(selection.startLine, selection.startCol, selection.endLine, selection.endCol),
      options: {
        className: `rs-sel-${socketId}`,
        stickiness: mc.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
      },
    }] : [];

    const existing = remoteCursorsRef.current.get(socketId);
    if (existing) {
      existing.bar.set([{ range: cursorRange, options: barOpts }]);
      existing.sel.set(selDecorations);
      existing.label.moveTo(line, col);
      ed.layoutContentWidget(existing.label as unknown as MonacoEditorType.IContentWidget);
      existing.label.dom.style.display = 'inline-block';
      if (existing.hideTimer) clearTimeout(existing.hideTimer);
      existing.hideTimer = setTimeout(() => {
        existing.label.dom.style.display = 'none';
        existing.bar.clear();
        existing.sel.clear();
        existing.hideTimer = null;
      }, 3000);
    } else {
      const bar   = ed.createDecorationsCollection([{ range: cursorRange, options: barOpts }]);
      const sel   = ed.createDecorationsCollection(selDecorations);
      const label = new CursorLabel(socketId, name, color, line, col);
      ed.addContentWidget(label as unknown as MonacoEditorType.IContentWidget);
      const cursor: RemoteCursor = { bar, sel, label, hideTimer: null };
      cursor.hideTimer = setTimeout(() => {
        cursor.label.dom.style.display = 'none';
        cursor.bar.clear();
        cursor.sel.clear();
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
      try { existing.sel.clear(); } catch (_) { /* ignore */ }
      if (ed) try { ed.removeContentWidget(existing.label as unknown as MonacoEditorType.IContentWidget); } catch (_) { /* ignore */ }
    }
    remoteCursorsRef.current.delete(socketId);
    removeCursorCSS(socketId);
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
    const onCursorMove = ({ socketId, username: name, color, line, column, selection }: {
      socketId: string; username: string; color: string;
      line: number; column: number; selection: Selection;
    }) => updateRemoteCursor(socketId, color, name, line, column, selection);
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
      undoManagerRef.current?.destroy();
      const ed = editorRef.current;
      remoteCursorsRef.current.forEach(({ bar, sel, label, hideTimer }) => {
        if (hideTimer) clearTimeout(hideTimer);
        try { bar.clear(); } catch (_) { /* ignore */ }
        try { sel.clear(); } catch (_) { /* ignore */ }
        if (ed) try { ed.removeContentWidget(label as unknown as MonacoEditorType.IContentWidget); } catch (_) { /* ignore */ }
      });
      remoteCursorsRef.current.clear();
      document.querySelectorAll('[id^="rcs-"],[id^="rss-"]').forEach(el => el.remove());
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
    _monaco: typeof import('monaco-editor'),
  ) {
    editorRef.current = editor;
    monacoRef.current = _monaco;

    const ydoc  = ydocRef.current!;
    const yText = ydoc.getText('monaco');
    const meta  = ydoc.getMap<string>('meta');
    const model = editor.getModel();
    if (!model) { console.error('[Editor] Monaco model not ready'); return; }

    bindingRef.current = new MonacoBinding(yText, model, new Set([editor]));

    // Per-user undo — Ctrl+Z only undoes this client's own changes
    const undoManager = new Y.UndoManager(yText);
    undoManagerRef.current = undoManager;
    editor.addCommand(_monaco.KeyMod.CtrlCmd | _monaco.KeyCode.KeyZ, () => undoManager.undo());
    editor.addCommand(_monaco.KeyMod.CtrlCmd | _monaco.KeyCode.KeyY, () => undoManager.redo());
    editor.addCommand(_monaco.KeyMod.CtrlCmd | _monaco.KeyMod.Shift | _monaco.KeyCode.KeyZ, () => undoManager.redo());

    editor.focus();

    const roomLang   = meta.get('language');
    const activeLang = roomLang ?? initialLanguage;
    setLanguage(activeLang);

    if (yText.length === 0) {
      meta.set('language', activeLang);
      yText.insert(0, SAMPLE_CODES[activeLang] ?? SAMPLE_CODES[DEFAULT_LANG]);
    }

    const syncLanguage = () => {
      const lang = meta.get('language') ?? DEFAULT_LANG;
      setLanguage(lang);
      if (isApplyingRemoteRef.current) return;
      const current = yText.toString();
      if (current.trim() === '' || SAMPLE_VALUES.has(current)) {
        yText.delete(0, yText.length);
        yText.insert(0, SAMPLE_CODES[lang] ?? '');
      }
    };
    meta.observe(syncLanguage);
    metaUnobserveRef.current = () => meta.unobserve(syncLanguage);

    // Broadcast cursor + selection on every move (click, arrow keys, typing)
    let lastEmit = 0;
    editor.onDidChangeCursorSelection((e) => {
      if (isApplyingRemoteRef.current) return;
      const pos = editor.getPosition();
      if (!pos) return;
      const now = Date.now();
      if (now - lastEmit < 50) return;
      lastEmit = now;
      const sel = e.selection;
      const hasSelection = sel.startLineNumber !== sel.endLineNumber || sel.startColumn !== sel.endColumn;
      socket.emit('cursor-move', {
        roomId,
        line: pos.lineNumber, column: pos.column,
        selection: hasSelection ? {
          startLine: sel.startLineNumber, startCol: sel.startColumn,
          endLine:   sel.endLineNumber,   endCol:   sel.endColumn,
        } : null,
      });
    });

    // Load existing snapshots
    fetch(`/api/rooms/${roomId}/snapshots`)
      .then(r => r.json())
      .then((data: Snapshot[]) => setSnapshots(data))
      .catch(() => {});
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

  // ── Helpers ───────────────────────────────────────────────────────────────

  function formatTime(ts: number) {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function previewLines(content: string, max = 18) {
    const lines = content.split('\n');
    const shown = lines.slice(0, max).join('\n');
    return lines.length > max ? `${shown}\n  …${lines.length - max} more lines` : shown;
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full w-full">

      {/* Toolbar */}
      <div className="h-[40px] shrink-0 flex items-center gap-2 px-3 bg-panel-bg border-b border-[#2e2e2e]">
        <select
          value={language}
          onChange={e => handleLanguageChange(e.target.value)}
          className="bg-[#1a1a1a] text-text-secondary text-[12px] border border-[#2e2e2e] rounded px-2 py-1 focus:outline-none focus:border-accent cursor-pointer"
        >
          {LANGUAGES.map(l => (
            <option key={l.id} value={l.id} className="bg-[#1a1a1a]">{l.label}</option>
          ))}
        </select>

        <button
          onClick={handleRun}
          disabled={isRunning}
          className="flex items-center gap-1.5 text-[12px] font-medium px-3 py-1 rounded bg-green-800 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors duration-150"
        >
          <span>▶</span><span>Run</span>
        </button>

        {outputLines.length > 0 && (
          <button
            onClick={() => setOutputLines([])}
            className="text-xs text-[#999] hover:text-text-primary transition-colors duration-150"
          >
            Clear output
          </button>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          <button
            onClick={() => { setShowSaveForm(v => !v); setShowHistory(false); setPreviewId(null); }}
            className={`text-xs border rounded px-2.5 py-1 transition-colors duration-150 ${
              showSaveForm
                ? 'text-accent border-accent/50 bg-accent/10'
                : 'text-[#bbb] hover:text-text-primary border-[#3a3a3a] hover:border-[#555] bg-[#1f1f1f] hover:bg-[#252525]'
            }`}
          >
            📸 Save
          </button>
          <button
            onClick={() => { setShowHistory(v => !v); setShowSaveForm(false); setPreviewId(null); setShowGhPanel(false); }}
            className={`text-xs border rounded px-2.5 py-1 transition-colors duration-150 ${
              showHistory
                ? 'text-accent border-accent/50 bg-accent/10'
                : 'text-[#bbb] hover:text-text-primary border-[#3a3a3a] hover:border-[#555] bg-[#1f1f1f] hover:bg-[#252525]'
            }`}
          >
            🕐 History{snapshots.length > 0 ? ` (${snapshots.length})` : ''}
          </button>
          <button
            onClick={() => { setShowGhPanel(v => !v); setShowSaveForm(false); setShowHistory(false); setPreviewId(null); setGhPushUrl(null); setGhError(null); }}
            className={`text-xs border rounded px-2.5 py-1 transition-colors duration-150 ${
              showGhPanel
                ? 'text-accent border-accent/50 bg-accent/10'
                : `text-[#bbb] hover:text-text-primary border-[#3a3a3a] hover:border-[#555] bg-[#1f1f1f] hover:bg-[#252525] ${ghToken ? '' : 'border-dashed'}`
            }`}
          >
            🐙 {ghToken ? 'GitHub' : 'Connect GitHub'}
          </button>
        </div>
      </div>

      {/* Save form */}
      {showSaveForm && (
        <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#0d1117] border-b border-[#2e2e2e]">
          <span className="text-text-muted text-[11px] shrink-0">Label:</span>
          <input
            type="text"
            value={saveLabel}
            onChange={e => setSaveLabel(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleManualSave(); if (e.key === 'Escape') { setShowSaveForm(false); setSaveLabel(''); } }}
            placeholder="e.g. Before the refactor  (optional)"
            autoFocus
            maxLength={60}
            className="flex-1 bg-[#1a1a1a] text-text-primary text-[11px] rounded px-2 py-1 border border-[#2e2e2e] focus:border-accent focus:outline-none placeholder:text-text-muted"
          />
          <button
            onClick={handleManualSave}
            disabled={savingSnap}
            className="text-[11px] font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-50 rounded px-3 py-1 transition-colors duration-150"
          >
            {savingSnap ? 'Saving…' : 'Save'}
          </button>
          <button
            onClick={() => { setShowSaveForm(false); setSaveLabel(''); }}
            className="text-[11px] text-text-muted hover:text-text-secondary transition-colors"
          >
            ✕
          </button>
        </div>
      )}

      {/* GitHub push panel */}
      {showGhPanel && (
        <div className="shrink-0 flex flex-col gap-2 px-3 py-2.5 bg-[#0d1117] border-b border-[#2e2e2e]">

          {/* Not connected */}
          {!ghToken && (
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-text-muted">Connect your GitHub account to push code to a real repository.</span>
              <button
                onClick={ghConnect}
                className="text-[11px] font-medium text-white bg-[#238636] hover:bg-[#2ea043] rounded px-3 py-1 transition-colors duration-150 shrink-0"
              >
                Connect with GitHub ↗
              </button>
              <button onClick={() => setShowGhPanel(false)} className="text-[11px] text-text-muted hover:text-text-secondary ml-auto">✕</button>
            </div>
          )}

          {/* Connected — show form */}
          {ghToken && (
            <>
              {/* Row 1: repo + branch */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-text-muted shrink-0 w-10">Repo</span>
                {ghReposLoading
                  ? <span className="text-[11px] text-text-muted flex-1">Loading repositories…</span>
                  : (
                    <select
                      value={ghRepo}
                      onChange={e => setGhRepo(e.target.value)}
                      className="flex-1 bg-[#1a1a1a] text-text-primary text-[11px] rounded px-2 py-1 border border-[#2e2e2e] focus:border-accent focus:outline-none"
                    >
                      {ghRepos.map(r => <option key={r.full_name} value={r.full_name}>{r.full_name}</option>)}
                    </select>
                  )
                }
                <span className="text-[11px] text-text-muted shrink-0">Branch</span>
                {ghBranchLoading
                  ? <span className="text-[11px] text-text-muted w-28">Loading…</span>
                  : (
                    <select
                      value={ghBranch}
                      onChange={e => setGhBranch(e.target.value)}
                      className="w-28 bg-[#1a1a1a] text-text-primary text-[11px] rounded px-2 py-1 border border-[#2e2e2e] focus:border-accent focus:outline-none"
                    >
                      {ghBranches.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  )
                }
                <button onClick={() => setShowGhPanel(false)} className="text-[11px] text-text-muted hover:text-text-secondary shrink-0">✕</button>
              </div>

              {/* Row 2: path + commit message + push */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-text-muted shrink-0 w-10">Path</span>
                <input
                  value={ghFilePath}
                  onChange={e => setGhFilePath(e.target.value)}
                  className="w-36 bg-[#1a1a1a] text-text-primary text-[11px] font-mono rounded px-2 py-1 border border-[#2e2e2e] focus:border-accent focus:outline-none"
                />
                <span className="text-[11px] text-text-muted shrink-0">Commit</span>
                <input
                  value={ghCommitMsg}
                  onChange={e => setGhCommitMsg(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') void ghPush(); }}
                  placeholder="Update from CodeRoom"
                  className="flex-1 bg-[#1a1a1a] text-text-primary text-[11px] rounded px-2 py-1 border border-[#2e2e2e] focus:border-accent focus:outline-none placeholder:text-text-muted"
                />
                <button
                  onClick={() => void ghPush()}
                  disabled={ghPushing || !ghRepo || !ghBranch}
                  className="text-[11px] font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-50 rounded px-3 py-1 transition-colors duration-150 shrink-0"
                >
                  {ghPushing ? 'Pushing…' : '⬆ Push'}
                </button>
                <button onClick={ghDisconnect} className="text-[11px] text-text-muted hover:text-red-400 transition-colors shrink-0">Disconnect</button>
              </div>

              {/* Success */}
              {ghPushUrl && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-green-400 shrink-0">✓ Pushed! URL copied —</span>
                  <a href={ghPushUrl} target="_blank" rel="noreferrer" className="flex-1 font-mono text-[11px] text-accent hover:underline truncate">{ghPushUrl}</a>
                  <button onClick={() => setGhPushUrl(null)} className="text-[11px] text-text-muted hover:text-text-secondary">✕</button>
                </div>
              )}

              {/* Error */}
              {ghError && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-red-400">{ghError}</span>
                  <button onClick={() => setGhError(null)} className="text-[11px] text-text-muted hover:text-text-secondary ml-auto">✕</button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* History panel */}
      {showHistory && (
        <div className="shrink-0 bg-[#0d1117] border-b border-[#2e2e2e] max-h-[260px] overflow-y-auto">
          {snapshots.length === 0 ? (
            <p className="text-text-muted text-[11px] px-4 py-3">
              No snapshots yet. Click "📸 Save" to capture the current state.
            </p>
          ) : (
            <div className="divide-y divide-[#1a1a1a]">
              {snapshots.map(snap => (
                <div key={snap.id} className="px-4 py-2.5">
                  {/* Snapshot header row */}
                  <div
                    className="flex items-center justify-between cursor-pointer group"
                    onClick={() => setPreviewId(previewId === snap.id ? null : snap.id)}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] shrink-0" title={snap.isAuto ? 'Auto-save' : 'Manual save'}>
                        {snap.isAuto ? '🕐' : '📸'}
                      </span>
                      <span className={`text-[11px] font-medium truncate ${snap.isAuto ? 'text-text-muted italic' : 'text-text-secondary'}`}>
                        {snap.label || (snap.isAuto ? 'Auto save' : 'Snapshot')}
                      </span>
                      <span className="text-text-muted text-[10px] shrink-0">· {snap.savedBy} · {snap.language} · {formatTime(snap.savedAt)}</span>
                    </div>
                    <span className="text-text-muted text-[10px] ml-2 shrink-0 group-hover:text-text-secondary transition-colors">
                      {previewId === snap.id ? '▲' : '▼'}
                    </span>
                  </div>

                  {/* Preview + restore — expands on click */}
                  {previewId === snap.id && (
                    <div className="mt-2">
                      <pre className="bg-[#0a0a0a] border border-[#1e1e1e] rounded p-3 text-[11px] font-mono text-green-300/80 overflow-x-auto max-h-[140px] overflow-y-auto whitespace-pre leading-relaxed">
                        {previewLines(snap.content)}
                      </pre>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          onClick={() => restoreSnapshot(snap)}
                          className="text-[11px] font-medium text-white bg-accent hover:bg-accent-hover rounded px-3 py-1 transition-colors duration-150"
                        >
                          Restore this version
                        </button>
                        <button
                          onClick={() => setPreviewId(null)}
                          className="text-[11px] text-text-muted hover:text-text-secondary transition-colors"
                        >
                          Cancel
                        </button>
                        <span className="text-[10px] text-text-muted ml-auto">
                          This replaces code for everyone in the room
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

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

      {/* Output panel */}
      {(isRunning || outputLines.length > 0) && (
        <div className="h-[180px] shrink-0 bg-[#0a0a0a] border-t border-[#2e2e2e] flex flex-col overflow-hidden">
          <div className="px-3 py-1.5 border-b border-[#1e1e1e] flex items-center gap-2 shrink-0">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-text-muted">Output</span>
            {isRunning && <span className="text-[10px] text-accent animate-pulse">running…</span>}
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5 font-mono text-[12px]">
            {isRunning && outputLines.length === 0 && (
              <div className="text-text-muted animate-pulse">Sending to execution server…</div>
            )}
            {outputLines.map((line, i) => (
              <div key={i} className={
                line.kind === 'error' ? 'text-red-400' :
                line.kind === 'warn'  ? 'text-yellow-400' : 'text-green-300'
              }>
                {line.text}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
