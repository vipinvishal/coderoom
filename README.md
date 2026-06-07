# CodeRoom

A real-time collaborative code editor. Join a shared room by ID, edit code together in Monaco, and see each other live — cursors, selections, and names included. Conflict-free editing is powered by Yjs (CRDT). The full stack runs in a single Docker container.

## Features

- **Real-time collaboration** — multiple people edit the same file with sub-100ms sync (Yjs CRDT, no merge conflicts).
- **Live presence** — see who's in the room, their cursor position, and their highlighted selection, each in a unique color.
- **Per-user undo** — `Ctrl+Z` only undoes *your* edits, never a teammate's (`Y.UndoManager`).
- **Snapshots** — save named versions of the document, preview before restoring, and auto-save every 5 minutes. Persisted to Supabase.
- **Push to GitHub** — push the current file straight to a GitHub repo from the editor via GitHub OAuth.
- **Auth** — email + password sign-up / sign-in via Supabase.

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React 18, Vite, TypeScript, Tailwind CSS |
| Editor | Monaco Editor (`@monaco-editor/react`) |
| CRDT | Yjs + `y-monaco` |
| Realtime | Socket.io (client + server) |
| Backend | Node.js 20, Express |
| Auth & storage | Supabase |
| Container | Docker (multi-stage) |

## Monorepo Structure

```
coderoom/
├── client/   # React + Vite frontend
├── server/   # Node + Express + Socket.io backend
├── Dockerfile
└── package.json   # npm workspaces (client + server)
```

## Getting Started

### Prerequisites
- Node.js 20+
- A Supabase project (URL + publishable key)

### Install & run

```bash
# Install all dependencies (from repo root)
npm install

# Start client and server together
npm run dev
```

- Client: http://localhost:5173
- Server: http://localhost:3001

### Configuration

The Supabase URL and publishable key live in [`client/src/lib/supabase.ts`](client/src/lib/supabase.ts).

Server environment variables (create `server/.env` for local dev — it is gitignored):

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Server port |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin (dev only) |
| `NODE_ENV` | `development` | Set to `production` in Docker |

## Build

```bash
npm run build         # build client + server
npm run build:client
npm run build:server
```

## Docker

```bash
docker build -t coderoom .
docker run -p 3001:3001 coderoom
```

The Express server serves the built React app as static files in production, so a single container runs the whole app. Health check: `GET /health`.

## How It Works

- The client binds Monaco's model to a shared `Y.Doc` via `y-monaco`. Local edits produce Yjs updates, broadcast over Socket.io and applied on every other client.
- Late joiners receive the full document state (`Y.encodeStateAsUpdate`) on join, then live updates after.
- Presence (cursors, selections, user list) is signaled over dedicated Socket.io events.

## License

Private project.
