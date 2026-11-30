import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { PRESETS } from '../data/roles';
import { createEmptyNight, createInitialGameState, getActiveNightGreedyPack, isGreedyRole } from '../engine/gameLogic';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GameConfig, GameState, PresetId, RoleId } from '../types/game';
import {
  GameActionDoc,
  GameActionType,
  HostStateDoc,
  PlayerSecretDoc,
  RoomDoc,
  RoomMemberDoc,
} from '../types/online';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().slice(0, 20);
  return cleaned.length > 0 ? cleaned : '牧場旅羊';
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function isValidRoomCodeInput(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

export function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) {
    return null as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

export async function createOnlineRoom(
  user: User,
  preset: PresetId,
  startingGrass: number,
  slaughterEdge: boolean,
  displayName: string
): Promise<string> {
  const safeName = sanitizeDisplayName(displayName || user.displayName || '房主小羊');
  const maxPlayers = PRESETS[preset].playerCount;

  let roomCode = generateRoomCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    const roomPath = `rooms/${roomCode}`;
    try {
      const snap = await getDoc(doc(db, 'rooms', roomCode));
      if (!snap.exists()) break;
      roomCode = generateRoomCode();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, roomPath);
    }
  }

  const roomRef = doc(db, 'rooms', roomCode);
  const memberRef = doc(db, 'rooms', roomCode, 'members', user.uid);
  const batch = writeBatch(db);

  batch.set(roomRef, {
    roomCode,
    hostUid: user.uid,
    status: 'waiting',
    preset,
    startingGrass,
    slaughterEdge,
    maxPlayers,
    memberUids: [user.uid],
    seatUidMap: {},
    publicState: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(memberRef, {
    uid: user.uid,
    roomId: roomCode,
    displayName: safeName,
    isHost: true,
    ready: true,
    seatId: 0,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomCode}`);
  }

  return roomCode;
}

export async function joinOnlineRoom(
  user: User,
  rawRoomCode: string,
  displayName: string
): Promise<{ ok: boolean; roomCode: string; error?: string }> {
  const roomCode = normalizeRoomCode(rawRoomCode);
  if (!isValidRoomCodeInput(roomCode)) {
    return { ok: false, roomCode, error: '請輸入 6 碼大寫英數房號' };
  }

  const roomRef = doc(db, 'rooms', roomCode);
  let roomSnap;
  try {
    roomSnap = await getDoc(roomRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `rooms/${roomCode}`);
  }

  if (!roomSnap.exists()) {
    return { ok: false, roomCode, error: '找不到此房號，請確認後再試。' };
  }

  const roomData = roomSnap.data() as RoomDoc;
  if (roomData.memberUids.includes(user.uid)) {
    return { ok: true, roomCode };
  }

  if (roomData.status !== 'waiting') {
    return { ok: false, roomCode, error: '此房間遊戲已開始或已結束。' };
  }

  if (roomData.memberUids.length >= roomData.maxPlayers) {
    return { ok: false, roomCode, error: '此房間人數已滿。' };
  }

  const safeName = sanitizeDisplayName(displayName || user.displayName || '牧場旅羊');
  const memberRef = doc(db, 'rooms', roomCode, 'members', user.uid);
  const batch = writeBatch(db);

  batch.update(roomRef, {
    memberUids: [...roomData.memberUids, user.uid],
    updatedAt: serverTimestamp(),
  });

  batch.set(memberRef, {
    uid: user.uid,
    roomId: roomCode,
    displayName: safeName,
    isHost: false,
    ready: false,
    seatId: 0,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomCode}`);
  }

  return { ok: true, roomCode };
}

export async function leaveOnlineWaitingRoom(
  userUid: string,
  room: RoomDoc
): Promise<void> {
  const roomRef = doc(db, 'rooms', room.roomCode);
  const memberRef = doc(db, 'rooms', room.roomCode, 'members', userUid);

  if (room.hostUid === userUid) {
    if (room.status === 'waiting') {
      try {
        await deleteDoc(roomRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `rooms/${room.roomCode}`);
      }
    }
    return;
  }

  if (room.status !== 'waiting') return;

  const nextMembers = room.memberUids.filter((u) => u !== userUid);
  const batch = writeBatch(db);
  batch.update(roomRef, {
    memberUids: nextMembers,
    updatedAt: serverTimestamp(),
  });
  batch.delete(memberRef);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${room.roomCode}`);
  }
}

export async function updateMemberProfile(
  roomCode: string,
  uid: string,
  ready: boolean,
  displayName: string
): Promise<void> {
  const path = `rooms/${roomCode}/members/${uid}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode, 'members', uid), {
      ready,
      displayName: sanitizeDisplayName(displayName),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateWaitingRoomSettings(
  roomCode: string,
  preset: PresetId,
  startingGrass: number,
  slaughterEdge: boolean
): Promise<void> {
  const path = `rooms/${roomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      preset,
      startingGrass,
      slaughterEdge,
      maxPlayers: PRESETS[preset].playerCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function buildSanitizedPublicState(fullState: GameState): GameState {
  const revealAll = fullState.phase === 'GAME_OVER';

  const maskedPlayers = fullState.players.map((p) => ({
    ...p,
    role: (revealAll || p.revealedIdiot ? p.role : 'normal_sheep') as RoleId,
  }));

  const maskedVotesCountOnly: Record<number, number | null> = {};
  if (fullState.onlineVotes) {
    Object.keys(fullState.onlineVotes).forEach((seatKey) => {
      maskedVotesCountOnly[Number(seatKey)] = 0;
    });
  }

  const publicLogs = revealAll
    ? fullState.logs
    : fullState.logs.filter((l) => l.phase !== 'night');

  return stripUndefinedDeep({
    ...fullState,
    players: maskedPlayers,
    dogInspections: [],
    currentNight: createEmptyNight(),
    nightDeaths: [],
    aiSuspicion: {},
    aiClaimedDogs: [],
    votes: revealAll ? fullState.votes : {},
    onlineVotes: maskedVotesCountOnly,
    onlineGreedyVotes: {},
    onlineMowerKnownId: null,
    onlineLastDogSniff: null,
    logs: publicLogs,
  });
}

export function buildPlayerSecretDoc(
  roomCode: string,
  hostUid: string,
  uid: string,
  seatId: number,
  state: GameState
): Omit<PlayerSecretDoc, 'updatedAt'> {
  const player = state.players.find((p) => p.id === seatId);
  const trueRole: RoleId = player?.role ?? 'normal_sheep';
  const effectiveRole: RoleId =
    trueRole === 'wolf_in_sheep_clothing' && !state.wolfAwakened
      ? 'normal_sheep'
      : trueRole;

  const activePack = getActiveNightGreedyPack(state.players, state.wolfAwakened);
  const inActiveGreedyPack =
    isGreedyRole(trueRole) &&
    trueRole !== 'clean_mouth_sheep' &&
    (trueRole !== 'wolf_in_sheep_clothing' || state.wolfAwakened);

  const fellowGreedyIds = inActiveGreedyPack
    ? activePack.map((p) => p.id)
    : [];

  const fellowTwinIds =
    trueRole === 'twin_sheep'
      ? state.players.filter((p) => p.role === 'twin_sheep').map((p) => p.id)
      : [];

  const isHerbalist = trueRole === 'herbalist';
  const herbalistVictimId =
    isHerbalist &&
    state.phase === 'NIGHT_HERBALIST' &&
    !state.greedyBlockedTonight &&
    !state.currentNight.ruminatingHoldCud
      ? state.currentNight.greedyFinalTargetId ?? null
      : null;

  return {
    uid,
    roomId: roomCode,
    hostUid,
    seatId,
    trueRole,
    effectiveRole,
    fellowGreedyIds,
    fellowTwinIds,
    dogInspections: trueRole === 'shepherd_dog' ? state.dogInspections : [],
    dogLastSniff:
      trueRole === 'shepherd_dog' ? state.onlineLastDogSniff ?? null : null,
    herbalistVictimId,
    herbalistHealAvailable: isHerbalist ? state.herbalistHealAvailable : false,
    herbalistPoisonAvailable: isHerbalist ? state.herbalistPoisonAvailable : false,
    mowerKnownId: inActiveGreedyPack ? state.onlineMowerKnownId ?? null : null,
    wolfAwakenNotice:
      trueRole === 'wolf_in_sheep_clothing' &&
      state.phase === 'NIGHT_WOLF_AWAKEN',
    ruminatingCudPending:
      trueRole === 'ruminating_sheep' && state.ruminatingCudPending,
  };
}

export async function hostStartOnlineGame(
  room: RoomDoc,
  members: RoomMemberDoc[]
): Promise<GameState> {
  const orderedMembers = [...members].sort((a, b) => {
    if (a.uid === room.hostUid) return -1;
    if (b.uid === room.hostUid) return 1;
    return a.displayName.localeCompare(b.displayName);
  });

  const config: GameConfig = {
    mode: 'online',
    preset: room.preset,
    startingGrass: room.startingGrass,
    slaughterEdge: room.slaughterEdge,
    preferredRole: 'random',
    customNames: [],
  };

  const initialState = createInitialGameState(
    config,
    orderedMembers.map((m) => ({ uid: m.uid, displayName: m.displayName }))
  );

  const seatUidMap = initialState.onlineSeatUidMap || {};
  const publicState = buildSanitizedPublicState(initialState);
  const cleanFullState = stripUndefinedDeep(initialState);

  const batch = writeBatch(db);
  batch.update(doc(db, 'rooms', room.roomCode), {
    status: 'playing',
    seatUidMap,
    publicState,
    updatedAt: serverTimestamp(),
  });

  orderedMembers.forEach((m, idx) => {
    const seatId = idx + 1;
    batch.update(doc(db, 'rooms', room.roomCode, 'members', m.uid), {
      seatId,
      updatedAt: serverTimestamp(),
    });
    const secret = buildPlayerSecretDoc(
      room.roomCode,
      room.hostUid,
      m.uid,
      seatId,
      initialState
    );
    batch.set(doc(db, 'rooms', room.roomCode, 'playerSecrets', m.uid), {
      ...secret,
      updatedAt: serverTimestamp(),
    });
  });

  batch.set(doc(db, 'rooms', room.roomCode, 'hostState', 'main'), {
    roomId: room.roomCode,
    hostUid: room.hostUid,
    gameState: cleanFullState,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${room.roomCode}`);
  }

  return initialState;
}

export async function hostCommitOnlineGameState(
  roomCode: string,
  hostUid: string,
  nextState: GameState,
  processedActionIds: string[] = []
): Promise<void> {
  const cleanFullState = stripUndefinedDeep(nextState);
  const publicState = buildSanitizedPublicState(nextState);
  const seatUidMap = nextState.onlineSeatUidMap || {};
  const nextStatus = nextState.phase === 'GAME_OVER' ? 'finished' : 'playing';

  const batch = writeBatch(db);

  batch.update(doc(db, 'rooms', roomCode, 'hostState', 'main'), {
    gameState: cleanFullState,
    updatedAt: serverTimestamp(),
  });

  Object.entries(seatUidMap).forEach(([seatKey, uid]) => {
    const secret = buildPlayerSecretDoc(
      roomCode,
      hostUid,
      uid,
      Number(seatKey),
      nextState
    );
    batch.set(doc(db, 'rooms', roomCode, 'playerSecrets', uid), {
      ...secret,
      updatedAt: serverTimestamp(),
    });
  });

  processedActionIds.forEach((actionId) => {
    batch.update(doc(db, 'rooms', roomCode, 'actions', actionId), {
      processed: true,
      updatedAt: serverTimestamp(),
    });
  });

  batch.update(doc(db, 'rooms', roomCode), {
    status: nextStatus,
    publicState,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomCode}`);
  }
}

export async function submitOnlineAction(
  roomCode: string,
  hostUid: string,
  senderUid: string,
  seatId: number,
  day: number,
  phase: string,
  actionType: GameActionType,
  payload: Record<string, unknown> = {}
): Promise<void> {
  const actionId = `${Date.now()}_${seatId}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `rooms/${roomCode}/actions/${actionId}`;
  const cleanPayload = stripUndefinedDeep(payload);

  try {
    await writeBatch(db)
      .set(doc(db, 'rooms', roomCode, 'actions', actionId), {
        actionId,
        roomId: roomCode,
        hostUid,
        senderUid,
        seatId,
        day,
        phase,
        actionType,
        payload: cleanPayload,
        processed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      .commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToRoom(
  roomCode: string,
  onRoom: (room: RoomDoc | null) => void
): Unsubscribe {
  const path = `rooms/${roomCode}`;
  return onSnapshot(
    doc(db, 'rooms', roomCode),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(snap.data() as RoomDoc);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeToRoomMembers(
  roomCode: string,
  memberUids: string[],
  onMembers: (members: RoomMemberDoc[]) => void
): Unsubscribe {
  const map = new Map<string, RoomMemberDoc>();
  const unsubs: Unsubscribe[] = [];

  memberUids.forEach((uid) => {
    const path = `rooms/${roomCode}/members/${uid}`;
    const unsub = onSnapshot(
      doc(db, 'rooms', roomCode, 'members', uid),
      (snap) => {
        if (snap.exists()) {
          map.set(uid, snap.data() as RoomMemberDoc);
        } else {
          map.delete(uid);
        }
        onMembers(
          memberUids
            .map((id) => map.get(id))
            .filter((m): m is RoomMemberDoc => Boolean(m))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
    unsubs.push(unsub);
  });

  return () => {
    unsubs.forEach((u) => u());
  };
}

export function subscribeToMySecret(
  roomCode: string,
  uid: string,
  onSecret: (secret: PlayerSecretDoc | null) => void
): Unsubscribe {
  const path = `rooms/${roomCode}/playerSecrets/${uid}`;
  return onSnapshot(
    doc(db, 'rooms', roomCode, 'playerSecrets', uid),
    (snap) => {
      onSecret(snap.exists() ? (snap.data() as PlayerSecretDoc) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeToHostState(
  roomCode: string,
  onHostState: (hostState: HostStateDoc | null) => void
): Unsubscribe {
  const path = `rooms/${roomCode}/hostState/main`;
  return onSnapshot(
    doc(db, 'rooms', roomCode, 'hostState', 'main'),
    (snap) => {
      onHostState(snap.exists() ? (snap.data() as HostStateDoc) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeToPendingActions(
  roomCode: string,
  hostUid: string,
  onActions: (actions: GameActionDoc[]) => void
): Unsubscribe {
  const path = `rooms/${roomCode}/actions`;
  const q = query(
    collection(db, 'rooms', roomCode, 'actions'),
    where('hostUid', '==', hostUid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const pending = snap.docs
        .map((d) => d.data() as GameActionDoc)
        .filter((a) => !a.processed)
        .sort((a, b) => {
          const tA = a.createdAt?.toMillis?.() ?? 0;
          const tB = b.createdAt?.toMillis?.() ?? 0;
          return tA - tB;
        });
      onActions(pending);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function mergePublicAndSecretState(
  publicState: GameState,
  secret: PlayerSecretDoc | null
): GameState {
  if (!secret || publicState.phase === 'GAME_OVER') {
    return publicState;
  }

  const players = publicState.players.map((p) => {
    if (p.id === secret.seatId) {
      return { ...p, role: secret.trueRole as RoleId };
    }
    if (secret.fellowTwinIds.includes(p.id)) {
      return { ...p, role: 'twin_sheep' as RoleId };
    }
    if (secret.fellowGreedyIds.includes(p.id) && !p.revealedIdiot) {
      return { ...p, role: 'greedy_sheep' as RoleId };
    }
    return p;
  });

  return {
    ...publicState,
    players,
    dogInspections: secret.dogInspections,
    onlineLastDogSniff: secret.dogLastSniff ?? null,
    onlineMowerKnownId: secret.mowerKnownId ?? null,
    herbalistHealAvailable: secret.herbalistHealAvailable,
    herbalistPoisonAvailable: secret.herbalistPoisonAvailable,
    ruminatingCudPending: secret.ruminatingCudPending,
    wolfAwakenPendingNotice: secret.wolfAwakenNotice,
    currentNight: {
      ...publicState.currentNight,
      greedyFinalTargetId: secret.herbalistVictimId ?? null,
    },
  };
}
