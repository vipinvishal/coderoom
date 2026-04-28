# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

# CLAUDE.md — Collab Editor

This file tells Claude Code how to work with this project. Read it fully before making any changes.

---

## Project Overview

A real-time collaborative code editor. Users join a shared room by ID, edit code together with Monaco Editor, and see each other's names in a sidebar. Conflict resolution is handled by Yjs (CRDT). The full stack runs in a single Docker container deployed to AWS ECS.

**Monorepo structure:**
```
collab-editor/
├── client/          # React + Vite + TypeScript frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Editor.tsx       # Monaco + Yjs binding
│   │   │   └── UserSidebar.tsx  # Connected users list
│   │   ├── App.tsx              # Root component + join flow
│   │   ├── main.tsx
│   │   └── types.ts             # Shared TypeScript interfaces
│   ├── index.html
│   ├── tailwind.config.ts
│   └── vite.config.ts
├── server/          # Node.js + Express + Socket.io backend
│   └── src/
│       └── index.ts             # Main server entry point
├── Dockerfile
├── .dockerignore
├── PLAN.md
├── CLAUDE.md        # This file
└── package.json     # Root workspace config
```

---

## Commands

```bash
# Install all dependencies (run from root)
npm install

# Start both client and server in development
npm run dev

# Build client only
npm run build:client

# Build server only
npm run build:server

# Build Docker image
docker build -t collab-editor .

# Run Docker image locally
docker run -p 3001:3001 collab-editor

# Run tests (when added)
npm run test
```

---

## Tech Stack

| Layer | Tech | Version |
|---|---|---|
| Frontend framework | React | 18+ |
| Build tool | Vite | 5+ |
| Language | TypeScript | 5+ |
| Styling | Tailwind CSS | 3+ |
| Code editor | Monaco Editor (@monaco-editor/react) | latest |
| CRDT | Yjs | latest |
| Monaco-Yjs binding | y-monaco | latest |
| WebSocket (client) | y-websocket (client), socket.io-client | latest |
| Backend runtime | Node.js | 20+ |
| HTTP server | Express | 4+ |
| WebSocket (server) | Socket.io | 4+ |
| Container | Docker | multi-stage |
| Cloud | Render (Docker, free tier) | latest |
| Auth | Supabase (email + password) | latest |

---

## Architecture Decisions

### Why Yjs for CRDT?
Yjs is the most mature JavaScript CRDT library. It has a first-class `y-monaco` binding that handles all the low-level syncing between Monaco Editor's model and the Yjs document. Do not replace Yjs with Automerge or OT-based approaches — the ecosystem integration here is critical.

### Why Socket.io instead of raw WebSockets?
Socket.io handles reconnection, fallbacks, and room management natively. We use it for two things:
1. Signaling (join room, user list updates)
2. Yjs document update broadcast (`ydoc-update` events)

The Yjs `y-websocket` provider is configured to also connect to the same Socket.io server.

### Why a monorepo?
The Docker multi-stage build needs access to both client and server source at build time. Keeping them in one repo makes this trivial. The root `package.json` uses npm workspaces.

### Single container
The Express server serves the built React app as static files in production. There is no separate nginx. This keeps the deployment simple for an MVP.

### Per-user undo with Y.UndoManager
Monaco Editor's built-in undo history is global — Ctrl+Z would undo a teammate's change. We override Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z with `Y.UndoManager`, which only tracks operations from the local client origin. Remote changes are never in the local undo stack.

### Cursor awareness + named selections
`onDidChangeCursorSelection` fires on click, arrow keys, and typing — so cursor positions are always up to date. The `cursor-move` event carries an optional `selection` range; the receiving client renders a coloured highlight decoration over the selected text using `createDecorationsCollection`. Labels (floating name badges) use Monaco `IContentWidget`.

### Snapshot API
Snapshots are stored in-memory on the server (`RoomState.snapshots`, max 20 per room). They are lost when the server restarts. Routes: `GET /api/rooms/:roomId/snapshots`, `POST /api/rooms/:roomId/snapshots`. Restoring a snapshot is a Yjs transaction that replaces the full `YText` content and updates the `meta.language` map entry — all collaborators see it immediately.

---

## Code Style Rules

Follow these rules in all code you write for this project:

### TypeScript
- Always use explicit types — no `any` unless absolutely unavoidable, and add a comment explaining why
- Put shared interfaces in `client/src/types.ts`
- Use `interface` for object shapes, `type` for unions and primitives
- All React components: functional components with explicit prop interfaces
- No default exports except for React components — use named exports everywhere else

### React
- Keep components small — if a component exceeds 100 lines, consider splitting
- Use `useEffect` cleanup functions to destroy Socket.io connections and Yjs providers
- Never store Socket.io socket or Yjs provider in component state — use `useRef`
- Prop drilling is acceptable for this MVP — no Redux or Zustand yet

### CSS / Tailwind
- Use Tailwind utility classes only — no custom CSS files
- Dark theme by default — editor background `bg-gray-900`, sidebar `bg-gray-800`
- Text: `text-gray-100` on dark backgrounds, `text-gray-400` for secondary text
- Consistent spacing: use `p-4`, `gap-4`, `space-y-2` increments

### Node.js / Express
- All async route handlers must catch errors (try/catch or `.catch()`)
- Log all Socket.io events with `console.log('[event]', data)` format for debugging
- No database in MVP — all state is in-memory Maps

---

## Socket.io Event Reference

This is the canonical list of all Socket.io events. Do not add new events without updating this table.

### Client → Server

| Event | Payload | Description |
|---|---|---|
| `join-room` | `{ roomId: string, username: string }` | User joins a collaborative room |
| `ydoc-update` | `{ roomId: string, update: ArrayBuffer }` | Yjs document update to broadcast |
| `leave-room` | `{ roomId: string }` | Explicit room leave (optional, disconnect handles this too) |
| `cursor-move` | `{ roomId, line, column, selection }` | Cursor position + optional selection range |
| `heartbeat` | `{ roomId: string }` | Keeps user's "last seen" fresh when idle |

### Server → Client

| Event | Payload | Description |
|---|---|---|
| `room-users` | `RoomUser[]` | Full list of users currently in the room |
| `user-joined` | `RoomUser` | A new user connected to the room |
| `user-left` | `{ id: string }` | A user disconnected |
| `ydoc-update` | `ArrayBuffer` | A Yjs update from another client |
| `sync-state` | `ArrayBuffer` | Full Y.Doc state for late-joining clients |
| `cursor-move` | `{ socketId, username, color, line, column, selection }` | Another user's cursor + selection |
| `user-activity` | `{ socketId: string }` | Heartbeat relay for inactivity indicator |
| `error` | `{ message: string }` | Server-side error |

---

## TypeScript Interfaces

Always import these from `client/src/types.ts` on the client side. Mirror them manually on the server side in `server/src/types.ts`.

```typescript
// Shared types (keep in sync between client and server)

export interface RoomUser {
  id: string;          // Socket.io socket ID
  username: string;    // Display name chosen by user
  color: string;       // Hex color assigned by server, e.g. "#FF6B6B"
}

export interface Snapshot {
  id: string;
  content: string;
  language: string;
  savedBy: string;
  savedAt: number;   // Unix ms timestamp
}

export interface RoomState {
  users: Map<string, RoomUser>;
  ydoc: import('yjs').Doc;
  snapshots: Snapshot[];  // in-memory, max 20 per room, lost on server restart
}

export interface JoinRoomPayload {
  roomId: string;
  username: string;
}

export interface YdocUpdatePayload {
  roomId: string;
  update: ArrayBuffer;
}
```

---

## User Colors

The server assigns colors from this fixed list in round-robin order. Do not change these — they are chosen for visibility on both dark and light backgrounds.

```typescript
const USER_COLORS = [
  '#FF6B6B', // coral red
  '#4ECDC4', // teal
  '#45B7D1', // sky blue
  '#96CEB4', // sage green
  '#FFEAA7', // soft yellow
  '#DDA0DD', // plum
  '#98D8C8', // mint
  '#F7DC6F', // golden yellow
];
```

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Server port |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin (dev only) |
| `NODE_ENV` | `development` | Set to `production` in Docker |

In production (Docker), `CLIENT_URL` is not needed because the server serves the client directly.

Create a `.env` file in `/server` for local dev. Never commit it.

---

## Common Pitfalls

### Yjs updates are Uint8Array, not plain objects
When sending Yjs updates over Socket.io, the update is a `Uint8Array`. Socket.io will serialize this as binary. On the receiving end, reconstruct it with `new Uint8Array(update)` before passing to `Y.applyUpdate()`.

### Late-joining clients need full document state
When a new user joins a room, the server must send them the current Y.Doc state, not just future updates. Emit a `sync-state` event with `Y.encodeStateAsUpdate(ydoc)` immediately after the user joins.

### Monaco Editor requires a container with explicit height
The Monaco Editor component will render with 0px height if its parent has no explicit height. Always set `height: 100%` on the editor wrapper and ensure the parent has a defined height (e.g. `h-screen` or `calc(100vh - 48px)`).

### Socket.io CORS in development
Set CORS on the Socket.io server, not just Express:
```typescript
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  }
});
```

### Docker build: TypeScript must be compiled before running
The Dockerfile runs `npm run build` for the server (tsc output to `/server/dist`). Make sure `tsconfig.json` has `"outDir": "./dist"` and the CMD uses `node dist/index.js`, not `ts-node src/index.ts`.

---

## Testing Checklist (Manual)

Run through this before every commit:

- [ ] Two tabs, same room: typing in one appears in the other within 100ms
- [ ] Both usernames appear in both sidebars
- [ ] Closing one tab removes that user from the other's sidebar
- [ ] Refreshing a tab and rejoining preserves the existing document content
- [ ] Opening a brand new room starts with an empty editor
- [ ] Docker build completes without errors: `docker build -t collab-editor .`
- [ ] Docker run serves the app correctly at `http://localhost:3001`

---

## File Change Guidelines

When modifying files, follow this order to avoid breaking things:

1. **Types first** — update `types.ts` before any component or server changes
2. **Server second** — update event handlers and room logic
3. **Components last** — update React components after the contract is confirmed

When adding a new Socket.io event:
1. Add it to the Event Reference table in this file
2. Add the handler in `server/src/index.ts`
3. Add the listener in the relevant React component
4. Test both directions manually

---

## Deployment Reference

### Build and push to ECR
```bash
# 1. Authenticate
aws ecr get-login-password --region <region> | \
  docker login --username AWS --password-stdin \
  <account-id>.dkr.ecr.<region>.amazonaws.com

# 2. Build
docker build -t collab-editor .

# 3. Tag
docker tag collab-editor:latest \
  <account-id>.dkr.ecr.<region>.amazonaws.com/collab-editor:latest

# 4. Push
docker push \
  <account-id>.dkr.ecr.<region>.amazonaws.com/collab-editor:latest
```

### ECS Task Definition key settings
```json
{
  "cpu": "512",
  "memory": "1024",
  "networkMode": "awsvpc",
  "portMappings": [{ "containerPort": 3001, "protocol": "tcp" }]
}
```

### ALB Health Check
Configure the ALB target group health check to `GET /health` on port 3001. Add this route to Express:
```typescript
app.get('/health', (req, res) => res.json({ status: 'ok' }));
```
