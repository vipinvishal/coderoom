import { useEffect, useState } from 'react';
import type { RoomUser } from '../types';

const INACTIVE_MS = 10 * 60 * 1000; // 10 minutes

interface UserSidebarProps {
  users: RoomUser[];
  currentUserId: string;
  onCopyLink: () => void;
  copied: boolean;
  lastSeenMap: Record<string, number>;
}

interface UserRowProps {
  user: RoomUser;
  isCurrentUser: boolean;
  isInactive: boolean;
}

function UserRow({ user, isCurrentUser, isInactive }: UserRowProps) {
  const initial = (user.username[0] ?? '?').toUpperCase();

  return (
    <div
      className={[
        'flex items-center gap-2.5 px-3 py-2 mx-1 rounded-md animate-slide-in',
        'transition-colors duration-150',
        isCurrentUser ? 'bg-[#242424]' : 'hover:bg-[#1f1f1f]',
      ].join(' ')}
    >
      {/* Avatar with online/away dot */}
      <div className="relative shrink-0">
        <div
          className={[
            'w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white select-none transition-opacity duration-300',
            isInactive ? 'opacity-40' : 'opacity-100',
          ].join(' ')}
          style={{ backgroundColor: user.color }}
        >
          {initial}
        </div>

        {isInactive ? (
          /* Static grey dot — away */
          <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5">
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-gray-500 border border-[#1a1a1a]" />
          </span>
        ) : (
          /* Pulsing green dot — online */
          <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75 animate-ping" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-500 border border-[#1a1a1a]" />
          </span>
        )}
      </div>

      {/* Username */}
      <span
        className={[
          'text-xs font-medium truncate flex-1 leading-none transition-colors duration-300',
          isInactive ? 'text-text-muted' : 'text-text-primary',
        ].join(' ')}
      >
        {user.username}
      </span>

      {/* Right-side badges */}
      {isCurrentUser && (
        <span className="text-[10px] text-text-muted font-mono shrink-0">you</span>
      )}
      {isInactive && !isCurrentUser && (
        <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-[#2a2a2a] text-text-muted shrink-0">
          away
        </span>
      )}
    </div>
  );
}

export default function UserSidebar({ users, currentUserId, onCopyLink, copied, lastSeenMap }: UserSidebarProps) {
  // Tick every 30s so inactive badges appear without waiting for a user event
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  const now = Date.now();

  const sortedUsers = [
    ...users.filter((u) => u.id === currentUserId),
    ...users.filter((u) => u.id !== currentUserId),
  ];

  const othersCount = users.filter((u) => u.id !== currentUserId).length;

  return (
    <div className="w-[200px] shrink-0 bg-panel-bg border-r border-[#2e2e2e] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-3 pt-3 pb-2 border-b border-[#2e2e2e]">
        <h2 className="font-mono text-text-muted text-[10px] font-medium tracking-tight flex items-center gap-1.5">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-500" />
          online · {users.length}
        </h2>
      </div>

      {/* User list */}
      <div className="flex-1 overflow-y-auto py-1.5 space-y-0.5">
        {sortedUsers.map((user) => {
          const isCurrentUser = user.id === currentUserId;
          const lastSeen = lastSeenMap[user.id];
          // Current user is always shown as active (we don't track our own events)
          const isInactive = !isCurrentUser && lastSeen !== undefined && (now - lastSeen > INACTIVE_MS);
          return (
            <UserRow
              key={user.id}
              user={user}
              isCurrentUser={isCurrentUser}
              isInactive={isInactive}
            />
          );
        })}
      </div>

      {/* Empty state */}
      {othersCount === 0 && (
        <div className="px-3 py-3 border-t border-[#2e2e2e]">
          <p className="text-text-muted text-[11px] leading-snug mb-2">
            Share room ID to invite collaborators
          </p>
          <button
            onClick={onCopyLink}
            className="w-full text-[11px] font-medium py-1.5 px-2 rounded bg-[#242424] hover:bg-[#2e2e2e] text-text-secondary hover:text-text-primary border border-[#2e2e2e] transition-colors duration-150"
          >
            {copied ? '✓ Copied!' : 'Copy invite link'}
          </button>
        </div>
      )}
    </div>
  );
}
