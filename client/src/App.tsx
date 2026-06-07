import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import type { User } from '@supabase/supabase-js';
import Editor from './components/Editor';
import UserSidebar from './components/UserSidebar';
import Logo from './components/Logo';
import { supabase } from './lib/supabase';
import type { RoomUser } from './types';
import { LANGUAGES, DEFAULT_LANG } from './languages';

function generateRoomId(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function getInitialRoomId(): string {
  const params = new URLSearchParams(window.location.search);
  return params.get('room') ?? generateRoomId();
}

type ConnStatus = 'connected' | 'reconnecting' | null;

export default function App() {
  const navigate = useNavigate();
  const [authUser,        setAuthUser]        = useState<User | null>(null);
  const [joined,          setJoined]          = useState(false);
  const [username,        setUsername]        = useState('');
  const [roomId,          setRoomId]          = useState(getInitialRoomId);
  const [initialLanguage, setInitialLanguage] = useState(DEFAULT_LANG);
  const [users,           setUsers]           = useState<RoomUser[]>([]);
  const [mySocketId,      setMySocketId]      = useState<string | null>(null);
  const [copied,          setCopied]          = useState(false);
  const [connStatus,      setConnStatus]      = useState<ConnStatus>(null);
  // socketId → timestamp of last activity (cursor-move or heartbeat)
  const [lastSeenMap,     setLastSeenMap]     = useState<Record<string, number>>({});

  const socketRef          = useRef<Socket | null>(null);
  const hasDisconnectedRef = useRef(false);
  const connTimerRef       = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Stores join payload so we can re-emit on reconnect
  const joinInfoRef        = useRef<{ roomId: string; username: string } | null>(null);

  // Load Supabase user and pre-fill display name
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setAuthUser(data.user);
        const name = data.user.user_metadata?.display_name
          ?? data.user.email?.split('@')[0]
          ?? '';
        setUsername(name);
      }
    });
  }, []);

  async function handleSignOut() {
    await supabase.auth.signOut();
    navigate('/login');
  }

  useEffect(() => {
    // io() with no arg uses window.location.origin — Vite proxy forwards
    // /socket.io → localhost:3001 in dev; Express serves client directly in prod.
    const socket: Socket = import.meta.env.PROD
      ? io(window.location.origin)
      : io();
    socketRef.current = socket;

    socket.on('connect', () => {
      setMySocketId(socket.id ?? null);
      if (hasDisconnectedRef.current) {
        // Rejoin room after reconnect — server removed us on disconnect
        if (joinInfoRef.current) {
          socket.emit('join-room', joinInfoRef.current);
        }
        if (connTimerRef.current) clearTimeout(connTimerRef.current);
        setConnStatus('connected');
        connTimerRef.current = setTimeout(() => setConnStatus(null), 2000);
      }
    });

    socket.on('disconnect', () => {
      hasDisconnectedRef.current = true;
      setConnStatus('reconnecting');
      setMySocketId(null);
    });

    socket.on('room-users', (userList: RoomUser[]) => {
      setUsers(userList);
      if (socket.id) setMySocketId(socket.id);
      // Initialise any new users as "active" (they just joined / we just joined)
      setLastSeenMap(prev => {
        const next = { ...prev };
        userList.forEach(u => { if (!(u.id in next)) next[u.id] = Date.now(); });
        return next;
      });
    });

    // Track activity from other users for the inactivity indicator
    socket.on('cursor-move', ({ socketId }: { socketId: string }) => {
      setLastSeenMap(prev => ({ ...prev, [socketId]: Date.now() }));
    });

    socket.on('user-activity', ({ socketId }: { socketId: string }) => {
      setLastSeenMap(prev => ({ ...prev, [socketId]: Date.now() }));
    });

    socket.on('user-left', ({ id }: { id: string }) => {
      setLastSeenMap(prev => { const { [id]: _, ...rest } = prev; return rest; });
    });

    socket.on('error', ({ message }: { message: string }) => {
      console.error('[socket] server error:', message);
    });

    return () => {
      if (connTimerRef.current) clearTimeout(connTimerRef.current);
      socket.disconnect();
    };
  }, []);

  // Heartbeat — keeps "last seen" fresh for users who are watching but not typing
  useEffect(() => {
    if (!joined) return;
    const id = setInterval(() => {
      socketRef.current?.emit('heartbeat', { roomId });
    }, 60_000);
    return () => clearInterval(id);
  }, [joined, roomId]);

  const handleCopyLink = useCallback(() => {
    const url = `${window.location.origin}/app?room=${roomId}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(console.error);
  }, [roomId]);

  function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = username.trim();
    if (!trimmed || !roomId.trim()) return;
    const payload = { roomId, username: trimmed };
    joinInfoRef.current = payload;
    socketRef.current?.emit('join-room', payload);
    setJoined(true);
  }

  function handleLeave() {
    socketRef.current?.emit('leave-room', { roomId });
    joinInfoRef.current = null;
    setJoined(false);
    setUsers([]);
    setMySocketId(null);
    setLastSeenMap({});
    setRoomId(generateRoomId()); // fresh room ID so next join doesn't re-enter same room
  }

  // ── Join Screen ──────────────────────────────────────────────────────────────
  if (!joined) {
    return (
      <div className="grain h-full flex items-center justify-center bg-editor-bg">
        <div className="w-full max-w-sm mx-4">
          {/* Card */}
          <div className="bg-panel-bg border border-[#2e2e2e] rounded-xl p-8 shadow-2xl shadow-black/60">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <Logo size={32} wordmarkSize="text-base" />
              <div className="flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75 animate-ping" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
                </span>
                <span className="text-text-muted text-[10px] font-mono uppercase tracking-wider">
                  live
                </span>
              </div>
            </div>

            {authUser && (
              <p className="text-text-muted text-[11px] mb-5 -mt-2 truncate">
                Signed in as{' '}
                <span className="text-text-secondary">{authUser.email}</span>
                {' · '}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-red-400/70 hover:text-red-400 transition-colors"
                >
                  Sign out
                </button>
              </p>
            )}

            <p className="text-text-muted text-xs mb-7">
              Real-time collaborative code editing
            </p>

            <form onSubmit={handleJoin} className="space-y-4">
              {/* Username */}
              <div>
                <label className="font-mono text-text-secondary text-[11px] tracking-tight block mb-1.5">
                  your_name
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. Priya"
                  autoFocus
                  autoComplete="off"
                  className="w-full bg-[#242424] text-text-primary text-sm rounded-md px-3 py-2 border border-[#2e2e2e] focus:border-accent focus:outline-none placeholder:text-text-muted transition-colors duration-150"
                />
              </div>

              {/* Room ID */}
              <div>
                <label className="font-mono text-text-secondary text-[11px] tracking-tight block mb-1.5">
                  room_id
                </label>
                <input
                  type="text"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                  placeholder="e.g. ABC123"
                  autoComplete="off"
                  className="w-full bg-[#242424] text-text-primary text-sm rounded-md px-3 py-2 border border-[#2e2e2e] focus:border-accent focus:outline-none placeholder:text-text-muted font-mono tracking-[0.15em] transition-colors duration-150"
                />
                <button
                  type="button"
                  onClick={() => setRoomId(generateRoomId())}
                  className="mt-1.5 text-[11px] text-text-muted hover:text-accent transition-colors duration-150"
                >
                  ↻ Create new room
                </button>
              </div>

              {/* Language */}
              <div>
                <label className="font-mono text-text-secondary text-[11px] tracking-tight block mb-1.5">
                  language
                </label>
                <select
                  value={initialLanguage}
                  onChange={(e) => setInitialLanguage(e.target.value)}
                  className="w-full bg-[#242424] text-text-primary text-sm rounded-md px-3 py-2 border border-[#2e2e2e] focus:border-accent focus:outline-none transition-colors duration-150 cursor-pointer"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id} className="bg-[#242424]">
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={!username.trim() || !roomId.trim()}
                className="w-full bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium rounded-md py-2 transition-colors duration-150"
              >
                Join Room →
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ── Editor Layout ─────────────────────────────────────────────────────────────
  const myUser = users.find((u) => u.id === mySocketId);

  return (
    <div className="flex flex-col h-full bg-editor-bg overflow-hidden">
      {/* Top bar — fixed 44px */}
      <div className="h-[44px] shrink-0 flex items-center justify-between px-4 bg-panel-bg border-b border-[#2e2e2e]">
        {/* Left: branding + room ID */}
        <div className="flex items-center gap-3 min-w-0">
          <Logo size={24} wordmarkSize="text-sm" className="shrink-0" />
          <span className="text-[#2e2e2e] text-xs">|</span>
          <span className="font-mono text-xs text-accent tracking-[0.12em] truncate">
            {roomId}
          </span>
        </div>

        {/* Right: connection badge + copy link + leave */}
        <div className="flex items-center gap-2 shrink-0">
          {connStatus === 'reconnecting' && (
            <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-yellow-900/40 text-yellow-400 border border-yellow-800/60">
              Reconnecting…
            </span>
          )}
          {connStatus === 'connected' && (
            <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-green-900/40 text-green-400 border border-green-800/60">
              Connected
            </span>
          )}
          <button
            onClick={handleCopyLink}
            className="text-xs text-[#bbb] hover:text-text-primary bg-[#1f1f1f] hover:bg-[#2a2a2a] border border-[#3a3a3a] hover:border-[#555] px-3 py-1 rounded-md transition-colors duration-150"
          >
            {copied ? '✓ Copied!' : 'Copy link'}
          </button>
          <button
            onClick={handleLeave}
            className="text-xs text-red-400 hover:text-red-300 bg-[#1f1f1f] hover:bg-[#2a2020] border border-[#4a2020] hover:border-[#6a2020] px-3 py-1 rounded-md transition-colors duration-150"
          >
            Leave
          </button>
          {authUser && (
            <button
              onClick={handleSignOut}
              title={authUser.email ?? 'Sign out'}
              className="text-xs text-[#bbb] hover:text-text-primary bg-[#1f1f1f] hover:bg-[#2a2a2a] border border-[#3a3a3a] hover:border-[#555] px-3 py-1 rounded-md transition-colors duration-150"
            >
              Sign out
            </button>
          )}
        </div>
      </div>

      {/* Main: sidebar + editor */}
      <div className="flex flex-1 overflow-hidden">
        <UserSidebar
          users={users}
          currentUserId={mySocketId ?? ''}
          onCopyLink={handleCopyLink}
          copied={copied}
          lastSeenMap={lastSeenMap}
        />
        <div className="flex-1 overflow-hidden">
          <Editor
            socket={socketRef.current!}
            roomId={roomId}
            username={username}
            userColor={myUser?.color ?? '#3b82f6'}
            initialLanguage={initialLanguage}
          />
        </div>
      </div>
    </div>
  );
}
