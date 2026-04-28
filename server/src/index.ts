import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import * as Y from 'yjs';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { exec } from 'child_process';
import { writeFile, mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: process.env.NODE_ENV === 'production'
    ? { origin: false }
    : { origin: process.env.CLIENT_URL || 'http://localhost:5173', methods: ['GET', 'POST'] },
});

// ─── Types ────────────────────────────────────────────────────────────────────

interface RoomUser {
  id: string;
  username: string;
  color: string;
}

interface RoomState {
  users: Map<string, RoomUser>;
  ydoc: Y.Doc;
}

// ─── State ────────────────────────────────────────────────────────────────────

const rooms = new Map<string, RoomState>();

const USER_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
  '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
];

let colorIndex = 0;

function getNextColor(): string {
  const color = USER_COLORS[colorIndex % USER_COLORS.length];
  colorIndex++;
  return color;
}

function getOrCreateRoom(roomId: string): RoomState {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      users: new Map(),
      ydoc: new Y.Doc(),
    });
  }
  return rooms.get(roomId)!;
}

function cleanupRoom(roomId: string) {
  const room = rooms.get(roomId);
  if (room && room.users.size === 0) {
    room.ydoc.destroy();
    rooms.delete(roomId);
    console.log(`[room] Cleaned up empty room: ${roomId}`);
  }
}

// ─── Middleware ───────────────────────────────────────────────────────────────

app.use(morgan('dev'));
app.use(express.json());

// ─── Socket.io Events ─────────────────────────────────────────────────────────

io.on('connection', (socket) => {
  console.log(`[connect] ${socket.id}`);

  let currentRoomId: string | null = null;

  socket.on('join-room', ({ roomId, username }: { roomId: string; username: string }) => {
    console.log(`[join-room] ${username} → ${roomId}`);

    currentRoomId = roomId;
    const room = getOrCreateRoom(roomId);

    const user: RoomUser = {
      id: socket.id,
      username: username.trim() || 'Anonymous',
      color: getNextColor(),
    };

    room.users.set(socket.id, user);
    socket.join(roomId);

    // Send full Y.Doc state to the new user so they get existing content
    const stateUpdate = Y.encodeStateAsUpdate(room.ydoc);
    socket.emit('sync-state', stateUpdate);

    // Broadcast updated user list to everyone in the room
    const userList = Array.from(room.users.values());
    io.to(roomId).emit('room-users', userList);

    // Notify others that someone joined
    socket.to(roomId).emit('user-joined', user);
  });

  socket.on('cursor-move', ({ roomId, line, column, selection }: {
    roomId: string; line: number; column: number;
    selection: { startLine: number; startCol: number; endLine: number; endCol: number } | null;
  }) => {
    const room = rooms.get(roomId);
    if (!room) return;
    const user = room.users.get(socket.id);
    if (!user) return;
    socket.to(roomId).emit('cursor-move', {
      socketId: socket.id, username: user.username, color: user.color, line, column, selection,
    });
  });

  socket.on('ydoc-update', ({ roomId, update }: { roomId: string; update: ArrayBuffer }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    const uint8Update = new Uint8Array(update);
    Y.applyUpdate(room.ydoc, uint8Update);

    // Broadcast to all OTHER clients in the room
    socket.to(roomId).emit('ydoc-update', update);
  });

  socket.on('heartbeat', ({ roomId }: { roomId: string }) => {
    socket.to(roomId).emit('user-activity', { socketId: socket.id });
  });

  socket.on('leave-room', ({ roomId }: { roomId: string }) => {
    console.log(`[leave-room] ${socket.id} ← ${roomId}`);
    socket.leave(roomId);

    const room = rooms.get(roomId);
    if (!room) return;

    room.users.delete(socket.id);
    io.to(roomId).emit('user-left', { id: socket.id });
    io.to(roomId).emit('room-users', Array.from(room.users.values()));
    cleanupRoom(roomId);

    if (currentRoomId === roomId) currentRoomId = null;
  });

  socket.on('disconnect', () => {
    console.log(`[disconnect] ${socket.id}`);

    if (!currentRoomId) return;

    const room = rooms.get(currentRoomId);
    if (!room) return;

    room.users.delete(socket.id);
    io.to(currentRoomId).emit('user-left', { id: socket.id });
    io.to(currentRoomId).emit('room-users', Array.from(room.users.values()));
    cleanupRoom(currentRoomId);
  });
});

// ─── Snapshots ────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toSnap(row: any) {
  return {
    id:        row.id,
    content:   row.content,
    language:  row.language,
    savedBy:   row.saved_by,
    savedAt:   row.saved_at,
    label:     row.label,
    isAuto:    row.is_auto,
  };
}

app.get('/api/rooms/:roomId/snapshots', async (req, res) => {
  const { data, error } = await supabase
    .from('snapshots')
    .select('*')
    .eq('room_id', req.params.roomId)
    .order('saved_at', { ascending: false })
    .limit(20);
  if (error) { res.status(500).json({ error: error.message }); return; }
  res.json((data ?? []).map(toSnap));
});

app.post('/api/rooms/:roomId/snapshots', async (req, res) => {
  const { content, language, savedBy, label = '', isAuto = false } = req.body as {
    content: string; language: string; savedBy: string; label: string; isAuto: boolean;
  };
  const { data, error } = await supabase
    .from('snapshots')
    .insert({
      id:       Math.random().toString(36).substring(2, 8),
      room_id:  req.params.roomId,
      content,  language,
      saved_by: savedBy,
      saved_at: Date.now(),
      label,    is_auto: isAuto,
    })
    .select()
    .single();
  if (error) { res.status(500).json({ error: error.message }); return; }
  res.json(toSnap(data));
});

// ─── GitHub OAuth ─────────────────────────────────────────────────────────────

app.get('/auth/github', (req, res) => {
  const state = (req.query.room as string) ?? '';
  const appUrl = process.env.APP_URL || 'http://localhost:5173';
  const params = new URLSearchParams({
    client_id:    process.env.GITHUB_CLIENT_ID!,
    scope:        'repo',
    state,
    redirect_uri: `${appUrl}/auth/github/callback`,
  });
  res.redirect(`https://github.com/login/oauth/authorize?${params}`);
});

app.get('/auth/github/callback', async (req, res) => {
  const { code, state } = req.query as { code: string; state: string };
  try {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method:  'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        client_id:     process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
      }),
    });
    const { access_token } = await tokenRes.json() as { access_token: string };
    const room = state ? `?room=${encodeURIComponent(state)}` : '';
    // Token in URL hash — never logged by the server, never sent in future requests
    res.redirect(`/app${room}#github_token=${access_token}`);
  } catch {
    res.redirect('/app?github_error=1');
  }
});

// ─── Health Check ─────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', rooms: rooms.size });
});

// ─── Static Files (Production) ────────────────────────────────────────────────

if (process.env.NODE_ENV === 'production') {
  const clientDist = path.join(__dirname, '../../client/dist');
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// ─── Code Execution ───────────────────────────────────────────────────────────

interface LangConfig {
  filename: string;
  buildCmd?: (dir: string) => string;
  runCmd:    (dir: string) => string;
}

const LANG_CONFIGS: Record<string, LangConfig> = {
  python:     { filename: 'main.py',    runCmd: (d) => `python3 "${path.join(d,'main.py')}"` },
  javascript: { filename: 'main.js',    runCmd: (d) => `node "${path.join(d,'main.js')}"` },
  typescript: { filename: 'main.ts',    runCmd: (d) => `cd "${d}" && npx ts-node --skipProject main.ts` },
  go:         { filename: 'main.go',    runCmd: (d) => `cd "${d}" && go run main.go` },
  ruby:       { filename: 'main.rb',    runCmd: (d) => `ruby "${path.join(d,'main.rb')}"` },
  php:        { filename: 'main.php',   runCmd: (d) => `php "${path.join(d,'main.php')}"` },
  shell:      { filename: 'main.sh',    runCmd: (d) => `bash "${path.join(d,'main.sh')}"` },
  swift:      { filename: 'main.swift', runCmd: (d) => `swift "${path.join(d,'main.swift')}"` },
  java: {
    filename: 'Main.java',
    buildCmd: (d) => `javac "${path.join(d,'Main.java')}"`,
    runCmd:   (d) => `java -cp "${d}" Main`,
  },
  cpp: {
    filename: 'main.cpp',
    buildCmd: (d) => `g++ -o "${path.join(d,'out')}" "${path.join(d,'main.cpp')}"`,
    runCmd:   (d) => `"${path.join(d,'out')}"`,
  },
  c: {
    filename: 'main.c',
    buildCmd: (d) => `gcc -o "${path.join(d,'out')}" "${path.join(d,'main.c')}"`,
    runCmd:   (d) => `"${path.join(d,'out')}"`,
  },
  rust: {
    filename: 'main.rs',
    buildCmd: (d) => `rustc -o "${path.join(d,'out')}" "${path.join(d,'main.rs')}"`,
    runCmd:   (d) => `"${path.join(d,'out')}"`,
  },
  kotlin: {
    filename: 'Main.kt',
    buildCmd: (d) => `kotlinc "${path.join(d,'Main.kt')}" -include-runtime -d "${path.join(d,'out.jar')}"`,
    runCmd:   (d) => `java -jar "${path.join(d,'out.jar')}"`,
  },
  csharp: {
    filename: 'Main.cs',
    buildCmd: (d) => `mcs "${path.join(d,'Main.cs')}"`,
    runCmd:   (d) => `mono "${path.join(d,'Main.exe')}"`,
  },
};

function runShell(cmd: string, timeoutMs = 10000): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve) => {
    let settled = false;
    const settle = (r: { stdout: string; stderr: string; exitCode: number }) => {
      if (!settled) { settled = true; resolve(r); }
    };

    const child = exec(cmd, { maxBuffer: 1024 * 512 }, (err, stdout, stderr) => {
      clearTimeout(timer);
      settle({ stdout, stderr, exitCode: err ? (err.code as number ?? 1) : 0 });
    });

    const timer = setTimeout(() => {
      try { child.kill('SIGTERM'); } catch (_) { /* ignore */ }
      settle({ stdout: '', stderr: 'Execution timed out (10s limit).', exitCode: 124 });
    }, timeoutMs);
  });
}

app.post('/api/execute', async (req, res) => {
  const { language, code } = req.body as { language: string; code: string };
  const config = LANG_CONFIGS[language];

  if (!config) {
    res.json({ stdout: '', stderr: `No runtime configured for "${language}".`, exitCode: 1 });
    return;
  }

  let dir = '';
  try {
    dir = await mkdtemp(path.join(tmpdir(), 'coderoom-'));
    await writeFile(path.join(dir, config.filename), code, 'utf8');

    if (config.buildCmd) {
      const build = await runShell(config.buildCmd(dir));
      if (build.exitCode !== 0) {
        res.json(build);
        return;
      }
    }

    res.json(await runShell(config.runCmd(dir)));
  } catch (err) {
    res.json({ stdout: '', stderr: String(err), exitCode: 1 });
  } finally {
    if (dir) rm(dir, { recursive: true, force: true }).catch(() => { /* ignore cleanup errors */ });
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
