export interface RoomUser {
  id: string;
  username: string;
  color: string;
}

export interface RoomState {
  users: Map<string, RoomUser>;
  ydoc: import('yjs').Doc;
}

export interface JoinRoomPayload {
  roomId: string;
  username: string;
}

export interface YdocUpdatePayload {
  roomId: string;
  update: ArrayBuffer;
}
