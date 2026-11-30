import { Timestamp } from 'firebase/firestore';
import { GameState, PresetId } from './game';

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface RoomDoc {
  roomCode: string;
  hostUid: string;
  status: RoomStatus;
  preset: PresetId;
  startingGrass: number;
  slaughterEdge: boolean;
  maxPlayers: number;
  memberUids: string[];
  seatUidMap: Record<string, string>;
  publicState: GameState | Record<string, never>;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RoomMemberDoc {
  uid: string;
  roomId: string;
  displayName: string;
  isHost: boolean;
  ready: boolean;
  seatId: number;
  joinedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type GameActionType =
  | 'ROLE_REVEAL_READY'
  | 'WOLF_AWAKEN_ACK'
  | 'NIGHT_HYPNOTIST'
  | 'NIGHT_MOWER'
  | 'NIGHT_GUARDIAN'
  | 'NIGHT_GREEDY'
  | 'NIGHT_STINKY'
  | 'NIGHT_HERBALIST'
  | 'NIGHT_DOG_SNIFF'
  | 'NIGHT_DOG_DONE'
  | 'NIGHT_OWL'
  | 'NIGHT_SCARECROW'
  | 'NIGHT_BELL'
  | 'NIGHT_TWIN_SACRIFICE'
  | 'DAWN_READY'
  | 'DAY_SPEECH'
  | 'DAY_SKILL'
  | 'DAY_VOTE'
  | 'SCAPEGOAT_DECISION'
  | 'RUMINATING_SPIT'
  | 'TRIGGER_ACTION';

export interface GameActionDoc {
  actionId: string;
  roomId: string;
  hostUid: string;
  senderUid: string;
  seatId: number;
  day: number;
  phase: string;
  actionType: GameActionType;
  payload: Record<string, unknown>;
  processed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PlayerSecretDoc {
  uid: string;
  roomId: string;
  hostUid: string;
  seatId: number;
  trueRole: string;
  effectiveRole: string;
  fellowGreedyIds: number[];
  fellowTwinIds: number[];
  dogInspections: Array<{
    night: number;
    targetId: number;
    result: 'good' | 'greedy';
  }>;
  dogLastSniff?: {
    night: number;
    targetId: number;
    result: 'good' | 'greedy' | 'hypnotized';
  } | null;
  herbalistVictimId?: number | null;
  herbalistHealAvailable: boolean;
  herbalistPoisonAvailable: boolean;
  mowerKnownId?: number | null;
  wolfAwakenNotice: boolean;
  ruminatingCudPending: boolean;
  updatedAt?: Timestamp;
}

export interface HostStateDoc {
  roomId: string;
  hostUid: string;
  gameState: GameState;
  updatedAt?: Timestamp;
}
