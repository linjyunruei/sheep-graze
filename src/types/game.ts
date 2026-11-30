export type RoleId =
  | 'greedy_sheep'
  | 'glutton_sheep'
  | 'clean_mouth_sheep'
  | 'stinky_sheep'
  | 'loud_sheep'
  | 'ruminating_sheep'
  | 'hypnotic_sheep'
  | 'wolf_in_sheep_clothing'
  | 'shepherd_dog'
  | 'herbalist'
  | 'guardian'
  | 'ram'
  | 'dazed_sheep'
  | 'shearer'
  | 'owl'
  | 'twin_sheep'
  | 'scarecrow'
  | 'bell_sheep'
  | 'mower_goat'
  | 'scapegoat'
  | 'alpaca'
  | 'normal_sheep';

export type Faction = 'good' | 'greedy';

export type RoleCategory = 'greedy' | 'power' | 'villager';

export type GameMode = 'solo' | 'pass_and_play' | 'online';

export type PresetId = '6p' | '9p' | '12p' | '15p' | '18p';

export type EliminationReason =
  | 'framed_by_greedy'
  | 'chili_grass'
  | 'voted_out'
  | 'iron_headbutt'
  | 'mud_pit'
  | 'stinky_faint'
  | 'loud_scream_target'
  | 'loud_scream_self'
  | 'sheared_greedy'
  | 'sheared_wrong_self'
  | 'twin_sacrifice'
  | 'ruminating_scapegoat'
  | 'scapegoat_sacrifice';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  faction: Faction;
  category: RoleCategory;
  shortDesc: string;
  nightActionDesc: string;
  specialRuleNote?: string;
  imagePath?: string;
}

export interface Player {
  id: number; // 1-indexed seat number
  name: string;
  role: RoleId;
  isHuman: boolean;
  isAlive: boolean;
  hasVote: boolean;
  revealedIdiot: boolean;
  eliminationReason?: EliminationReason;
  eliminatedDay?: number;
}

export interface DogInspection {
  night: number;
  targetId: number;
  result: Faction;
}

export interface NightActionState {
  hypnotizedTargetId: number | null;
  mowerActive: boolean;
  guardianTargetId: number | null;
  greedyVotes: Record<number, number>;
  greedyFinalTargetId: number | null;
  ruminatingHoldCud: boolean;
  stinkyTargetId: number | null;
  herbalistHealUsed: boolean;
  herbalistPoisonTargetId: number | null;
  dogInspectTargetId: number | null;
  owlTargetId: number | null;
  scarecrowTargetId: number | null;
  bellRung: boolean;
  twinSacrificeUsed: boolean;
}

export interface ModeratorAnnouncement {
  day: number;
  grassEatenTonight: number;
  grassRemaining: number;
  eliminatedPlayers: Array<{
    playerId: number;
    name: string;
    reason: EliminationReason;
  }>;
  silencedPlayerId: number | null;
  owlCursedPlayerId: number | null;
  bellMessage: string | null;
  alpacaSpitOccurred: boolean;
  message: string;
}

export interface SpeechEntry {
  id: string;
  day: number;
  speakerId: number;
  speakerName: string;
  text: string;
  claimedRole?: RoleId;
  accusedId?: number | null;
  trustedId?: number | null;
}

export interface LogEntry {
  id: string;
  day: number;
  phase: 'night' | 'dawn' | 'day' | 'vote' | 'skill' | 'end';
  text: string;
}

export interface PendingTrigger {
  type: 'iron_headbutt' | 'mud_pit';
  actorId: number;
  sourcePhase: 'dawn' | 'vote';
}

export interface PendingVoteOutcome {
  tally: Record<number, number>;
  details: Array<{ voterName: string; targetName: string | null }>;
  isTie: boolean;
  isCloseVote: boolean;
  topIds: number[];
  maxVotes: number;
  allVotes: Record<number, number | null>;
}

export interface VictoryResult {
  winner: Faction;
  title: string;
  reason: string;
}

export type GamePhase =
  | 'LOBBY'
  | 'ROLE_REVEAL'
  | 'NIGHT_WOLF_AWAKEN'
  | 'NIGHT_HYPNOTIST'
  | 'NIGHT_MOWER'
  | 'NIGHT_GUARDIAN'
  | 'NIGHT_GREEDY'
  | 'NIGHT_STINKY'
  | 'NIGHT_HERBALIST'
  | 'NIGHT_DOG'
  | 'NIGHT_OWL'
  | 'NIGHT_SCARECROW'
  | 'NIGHT_BELL'
  | 'NIGHT_TWIN_SACRIFICE'
  | 'DAWN_ANNOUNCE'
  | 'DAY_DISCUSSION'
  | 'DAY_VOTING'
  | 'DAY_SCAPEGOAT_DECISION'
  | 'DAY_RUMINATING_SPIT'
  | 'PENDING_TRIGGER'
  | 'GAME_OVER';

export interface GameConfig {
  mode: GameMode;
  preset: PresetId;
  startingGrass: number;
  slaughterEdge: boolean;
  preferredRole: RoleId | 'random';
  customNames: string[];
}

export interface GameState {
  config: GameConfig;
  phase: GamePhase;
  day: number;
  grassRemaining: number;
  grassTotal: number;
  players: Player[];
  lastProtectedId: number | null;
  lastStinkyTargetId: number | null;
  currentStinkyTargetId: number | null;
  lastOwlTargetId: number | null;
  cursedByOwlId: number | null;
  lastScarecrowTargetId: number | null;
  silencedByScarecrowId: number | null;
  herbalistHealAvailable: boolean;
  herbalistPoisonAvailable: boolean;
  // Original role states
  ruminatingUsed: boolean;
  ruminatingCudPending: boolean;
  wolfAwakened: boolean;
  wolfAwakenPendingNotice: boolean;
  bellUsesRemaining: number;
  mowerUsesRemaining: number;
  greedyBlockedTonight: boolean;
  spitSilencedIds: number[]; // Players spat on by Alpaca (no vote & "呸呸呸" speech today)
  forcedFirstSpeakerId: number | null; // Set by Scapegoat
  pendingVoteOutcome: PendingVoteOutcome | null;
  dogInspections: DogInspection[];
  currentNight: NightActionState;
  nightDeaths: Array<{ playerId: number; reason: EliminationReason }>;
  moderatorAnnouncement: ModeratorAnnouncement | null;
  speeches: SpeechEntry[];
  speechOrder: number[];
  speechCursor: number;
  votes: Record<number, number | null>;
  voteTieCandidates: number[] | null;
  passPlayQueue: number[];
  passPlayCursor: number;
  passPlayCurtainOpen: boolean;
  pendingTriggers: PendingTrigger[];
  logs: LogEntry[];
  victory: VictoryResult | null;
  aiSuspicion: Record<number, number>;
  aiClaimedDogs: number[];
  // Online multiplayer coordination fields
  onlineSeatUidMap?: Record<string, string>;
  onlineReadySeats?: number[];
  onlineVotes?: Record<number, number | null>;
  onlineGreedyVotes?: Record<number, { targetId: number | null; holdCud: boolean }>;
  onlineMowerKnownId?: number | null;
  onlineLastDogSniff?: {
    night: number;
    targetId: number;
    result: 'good' | 'greedy' | 'hypnotized';
  } | null;
}
