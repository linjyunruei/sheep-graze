import { DEFAULT_SHEEP_NAMES, PRESETS, ROLES } from '../data/roles';
import {
  GameConfig,
  GamePhase,
  GameState,
  LogEntry,
  NightActionState,
  PendingTrigger,
  Player,
  SpeechEntry,
  VictoryResult,
} from '../types/game';
import {
  GameStateManager,
  evaluateWolfAwakeningFlag,
  getActiveNightGreedyPack,
  isDetectedAsGreedy,
  isGreedyRole,
} from './GameStateManager';

export {
  evaluateWolfAwakeningFlag,
  getActiveNightGreedyPack,
  isDetectedAsGreedy,
  isGreedyRole,
};

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createEmptyNight(): NightActionState {
  return {
    hypnotizedTargetId: null,
    mowerActive: false,
    guardianTargetId: null,
    greedyVotes: {},
    greedyFinalTargetId: null,
    ruminatingHoldCud: false,
    stinkyTargetId: null,
    herbalistHealUsed: false,
    herbalistPoisonTargetId: null,
    dogInspectTargetId: null,
    owlTargetId: null,
    scarecrowTargetId: null,
    bellRung: false,
    twinSacrificeUsed: false,
  };
}

export function createLog(
  day: number,
  phase: LogEntry['phase'],
  text: string
): LogEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    day,
    phase,
    text,
  };
}

export function createInitialGameState(
  config: GameConfig,
  onlineMembers?: Array<{ uid: string; displayName: string }>
): GameState {
  const preset = PRESETS[config.preset];
  const rolePool = [...preset.roles];

  const humanSeat =
    config.mode === 'solo' ? Math.floor(Math.random() * preset.playerCount) + 1 : 0;

  // 若單人模式指定特定角色且不在該人數預設池中，進行智慧替換
  if (config.mode === 'solo' && config.preferredRole !== 'random') {
    const wanted = config.preferredRole;
    if (!rolePool.includes(wanted)) {
      if (wanted === 'twin_sheep') {
        const replaceable = rolePool
          .map((r, i) => ({ r, i }))
          .filter((item) => !isGreedyRole(item.r));
        if (replaceable.length >= 2) {
          rolePool[replaceable[replaceable.length - 1].i] = 'twin_sheep';
          rolePool[replaceable[replaceable.length - 2].i] = 'twin_sheep';
        }
      } else {
        const wantedFaction = ROLES[wanted].faction;
        const idxToReplace = rolePool.findIndex(
          (r) =>
            ROLES[r].faction === wantedFaction &&
            r !== 'greedy_sheep' &&
            r !== 'shepherd_dog'
        );
        if (idxToReplace !== -1) {
          rolePool[idxToReplace] = wanted;
        } else {
          const fallbackIdx = rolePool.findIndex(
            (r) => ROLES[r].faction === wantedFaction
          );
          if (fallbackIdx !== -1) rolePool[fallbackIdx] = wanted;
        }
      }
    }
  }

  const shuffledRoles = shuffle(rolePool);

  if (config.mode === 'solo' && config.preferredRole !== 'random') {
    const idx = shuffledRoles.indexOf(config.preferredRole);
    if (idx !== -1) {
      const targetIdx = humanSeat - 1;
      [shuffledRoles[targetIdx], shuffledRoles[idx]] = [
        shuffledRoles[idx],
        shuffledRoles[targetIdx],
      ];
    }
  }

  const onlineSeatUidMap: Record<string, string> = {};

  const players: Player[] = Array.from({ length: preset.playerCount }, (_, idx) => {
    const seat = idx + 1;
    const onlineMember =
      config.mode === 'online' && onlineMembers ? onlineMembers[idx] : undefined;
    const isHuman =
      config.mode === 'pass_and_play' ||
      (config.mode === 'solo' && seat === humanSeat) ||
      (config.mode === 'online' && Boolean(onlineMember));

    if (onlineMember) {
      onlineSeatUidMap[String(seat)] = onlineMember.uid;
    }

    const customName = config.customNames[idx]?.trim();
    const defaultName = DEFAULT_SHEEP_NAMES[idx] || `小羊${seat}`;
    const name =
      config.mode === 'online'
        ? onlineMember?.displayName || `${defaultName} (AI)`
        : config.mode === 'solo' && isHuman
        ? customName || '你（玩家）'
        : customName || defaultName;

    return {
      id: seat,
      name,
      role: shuffledRoles[idx],
      isHuman,
      isAlive: true,
      hasVote: true,
      revealedIdiot: false,
    };
  });

  const suspicion: Record<number, number> = {};
  players.forEach((p) => {
    suspicion[p.id] = 0;
  });

  return {
    config,
    phase: 'ROLE_REVEAL',
    day: 1,
    grassRemaining: config.startingGrass,
    grassTotal: config.startingGrass,
    players,
    lastProtectedId: null,
    lastStinkyTargetId: null,
    currentStinkyTargetId: null,
    lastOwlTargetId: null,
    cursedByOwlId: null,
    lastScarecrowTargetId: null,
    silencedByScarecrowId: null,
    herbalistHealAvailable: true,
    herbalistPoisonAvailable: true,
    ruminatingUsed: false,
    ruminatingCudPending: false,
    wolfAwakened: false,
    wolfAwakenPendingNotice: false,
    bellUsesRemaining: 2,
    mowerUsesRemaining: 2,
    greedyBlockedTonight: false,
    spitSilencedIds: [],
    forcedFirstSpeakerId: null,
    pendingVoteOutcome: null,
    dogInspections: [],
    currentNight: createEmptyNight(),
    nightDeaths: [],
    moderatorAnnouncement: null,
    speeches: [],
    speechOrder: [],
    speechCursor: 0,
    votes: {},
    voteTieCandidates: null,
    passPlayQueue: players.map((p) => p.id),
    passPlayCursor: 0,
    passPlayCurtainOpen: false,
    pendingTriggers: [],
    logs: [
      createLog(
        1,
        'dawn',
        `牧場開局！共有 ${preset.playerCount} 隻羊與 ${config.startingGrass} 株黃金嫩草。`
      ),
    ],
    victory: null,
    aiSuspicion: suspicion,
    aiClaimedDogs: [],
    onlineSeatUidMap,
    onlineReadySeats: [],
    onlineVotes: {},
    onlineGreedyVotes: {},
    onlineMowerKnownId: null,
    onlineLastDogSniff: null,
  };
}

export function getHumanPlayer(state: GameState): Player | undefined {
  return state.players.find((p) => p.isHuman);
}

export function checkVictory(state: GameState): VictoryResult | null {
  return new GameStateManager(state).checkVictory(state);
}

/**
 * 建立白天發言順序（若替罪羔羊指定了首位發言者，將從該玩家開始順時針發言）
 */
export function buildDaySpeechOrder(players: Player[], forcedFirstId: number | null): number[] {
  const aliveIds = players.filter((p) => p.isAlive).map((p) => p.id);
  if (!forcedFirstId || !aliveIds.includes(forcedFirstId)) {
    return aliveIds;
  }
  const idx = aliveIds.indexOf(forcedFirstId);
  return [...aliveIds.slice(idx), ...aliveIds.slice(0, idx)];
}

/**
 * 嚴格維持核心夜晚順序：
 * 0. 披著羊皮的狼覺醒（若場上已有貪吃羊出局） -> 催眠綿羊 -> 除草機山羊
 * 1. 牧羊人保護 -> 2. 貪吃羊啃草與陷害（含臭屁羊後續） -> 3. 草藥師操作 -> 4. 牧羊犬檢測
 * 再接續夜間輔助技能（貓頭鷹、稻草人、牧場鈴鐺羊、雙胞胎替死確認）
 */
export function getNextSoloNightPhase(state: GameState, after?: GamePhase): GamePhase {
  const order: GamePhase[] = [
    'NIGHT_WOLF_AWAKEN',
    'NIGHT_HYPNOTIST',
    'NIGHT_MOWER',
    'NIGHT_GUARDIAN',
    'NIGHT_GREEDY',
    'NIGHT_STINKY',
    'NIGHT_HERBALIST',
    'NIGHT_DOG',
    'NIGHT_OWL',
    'NIGHT_SCARECROW',
    'NIGHT_BELL',
    'NIGHT_TWIN_SACRIFICE',
  ];

  const startIndex = after ? order.indexOf(after) + 1 : 0;

  for (let i = startIndex; i < order.length; i++) {
    const phase = order[i];

    if (phase === 'NIGHT_WOLF_AWAKEN') {
      const wolfAlive = state.players.some(
        (p) => p.isAlive && p.role === 'wolf_in_sheep_clothing'
      );
      if (state.wolfAwakenPendingNotice && !state.wolfAwakened && wolfAlive) {
        return phase;
      }
    } else if (phase === 'NIGHT_HYPNOTIST') {
      if (state.players.some((p) => p.isAlive && p.role === 'hypnotic_sheep')) {
        return phase;
      }
    } else if (phase === 'NIGHT_MOWER') {
      if (
        state.mowerUsesRemaining > 0 &&
        state.players.some((p) => p.isAlive && p.role === 'mower_goat')
      ) {
        return phase;
      }
    } else if (phase === 'NIGHT_GUARDIAN') {
      if (state.players.some((p) => p.isAlive && p.role === 'guardian')) return phase;
    } else if (phase === 'NIGHT_GREEDY') {
      if (
        state.greedyBlockedTonight ||
        getActiveNightGreedyPack(state.players, state.wolfAwakened).length > 0
      ) {
        return phase;
      }
    } else if (phase === 'NIGHT_STINKY') {
      if (
        !state.greedyBlockedTonight &&
        state.players.some((p) => p.isAlive && p.role === 'stinky_sheep')
      ) {
        return phase;
      }
    } else if (phase === 'NIGHT_HERBALIST') {
      if (state.players.some((p) => p.isAlive && p.role === 'herbalist')) return phase;
    } else if (phase === 'NIGHT_DOG') {
      if (state.players.some((p) => p.isAlive && p.role === 'shepherd_dog')) return phase;
    } else if (phase === 'NIGHT_OWL') {
      if (state.players.some((p) => p.isAlive && p.role === 'owl')) return phase;
    } else if (phase === 'NIGHT_SCARECROW') {
      if (state.players.some((p) => p.isAlive && p.role === 'scarecrow')) return phase;
    } else if (phase === 'NIGHT_BELL') {
      if (
        state.bellUsesRemaining > 0 &&
        state.players.some((p) => p.isAlive && p.role === 'bell_sheep')
      ) {
        return phase;
      }
    } else if (phase === 'NIGHT_TWIN_SACRIFICE') {
      const targetId = state.currentNight.greedyFinalTargetId;
      const target = targetId
        ? state.players.find((p) => p.id === targetId && p.isAlive)
        : undefined;
      const protectedByGuardian =
        state.currentNight.guardianTargetId === targetId &&
        state.currentNight.hypnotizedTargetId !==
          state.players.find((p) => p.role === 'guardian')?.id;
      const savedByHerbalist =
        state.currentNight.herbalistHealUsed &&
        state.currentNight.hypnotizedTargetId !==
          state.players.find((p) => p.role === 'herbalist')?.id;
      if (
        !state.greedyBlockedTonight &&
        !state.currentNight.ruminatingHoldCud &&
        target?.role === 'twin_sheep' &&
        !protectedByGuardian &&
        !savedByHerbalist
      ) {
        const otherTwin = state.players.find(
          (p) =>
            p.isAlive &&
            p.role === 'twin_sheep' &&
            p.id !== target.id &&
            p.id !== state.currentNight.herbalistPoisonTargetId
        );
        if (otherTwin) return phase;
      }
    }
  }

  return 'DAWN_ANNOUNCE';
}

export function resolveNightPhase(
  state: GameState,
  twinSacrificeActorId?: number | null
): GameState {
  const manager = new GameStateManager(state);
  return manager.executeNightPipeline({
    hypnotizedTargetId: state.currentNight.hypnotizedTargetId,
    mowerActive: state.currentNight.mowerActive,
    guardianTargetId: state.currentNight.guardianTargetId,
    greedyFrameTargetId: state.currentNight.greedyFinalTargetId,
    ruminatingHoldCud: state.currentNight.ruminatingHoldCud,
    stinkyTargetId: state.currentNight.stinkyTargetId,
    herbalistHealUsed: state.currentNight.herbalistHealUsed,
    herbalistPoisonTargetId: state.currentNight.herbalistPoisonTargetId,
    dogInspectTargetId: state.currentNight.dogInspectTargetId,
    owlTargetId: state.currentNight.owlTargetId,
    scarecrowTargetId: state.currentNight.scarecrowTargetId,
    bellRung: state.currentNight.bellRung,
    twinSacrificeActorId: twinSacrificeActorId ?? null,
  });
}

// --- AI 夜晚與特殊技能決策 ---

export function computeAIHypnotistTarget(state: GameState): number | null {
  const hypnotist = state.players.find(
    (p) => p.isAlive && p.role === 'hypnotic_sheep'
  );
  if (!hypnotist) return null;

  const candidates = state.players.filter(
    (p) => p.isAlive && !isGreedyRole(p.role) && p.id !== hypnotist.id
  );
  if (candidates.length === 0) return null;

  // 優先催眠自稱牧羊犬或神職機率高的對象
  const claimedDog = candidates.find((p) => state.aiClaimedDogs.includes(p.id));
  if (claimedDog && Math.random() < 0.72) return claimedDog.id;

  const powerCandidates = candidates.filter((p) =>
    ['shepherd_dog', 'herbalist', 'guardian', 'mower_goat', 'bell_sheep'].includes(
      p.role
    )
  );
  if (powerCandidates.length > 0 && Math.random() < 0.65) {
    return powerCandidates[Math.floor(Math.random() * powerCandidates.length)].id;
  }

  return candidates[Math.floor(Math.random() * candidates.length)].id;
}

export function computeAIMowerDecision(state: GameState): boolean {
  if (state.mowerUsesRemaining <= 0) return false;
  if (state.grassRemaining <= 2) return true;
  return state.day >= 2 ? Math.random() < 0.75 : Math.random() < 0.45;
}

export function computeAIBellDecision(state: GameState): boolean {
  if (state.bellUsesRemaining <= 0) return false;
  return state.day >= 2 ? Math.random() < 0.7 : Math.random() < 0.5;
}

export function computeAIRuminatingHoldDecision(state: GameState): boolean {
  const ruminatingAlive = getActiveNightGreedyPack(
    state.players,
    state.wolfAwakened
  ).some((p) => p.role === 'ruminating_sheep');
  if (!ruminatingAlive || state.ruminatingUsed) return false;
  return state.day >= 2 && Math.random() < 0.45;
}

export function computeAIRuminatingSpitTarget(state: GameState): number | null {
  const ruminating = state.players.find(
    (p) => p.isAlive && p.role === 'ruminating_sheep'
  );
  if (!ruminating) return null;
  const goodAlive = state.players.filter(
    (p) => p.isAlive && !isGreedyRole(p.role) && p.id !== ruminating.id
  );
  if (goodAlive.length === 0) {
    const anyAlive = state.players.filter((p) => p.isAlive && p.id !== ruminating.id);
    return anyAlive[0]?.id ?? null;
  }
  const claimedDog = goodAlive.find((p) => state.aiClaimedDogs.includes(p.id));
  if (claimedDog) return claimedDog.id;
  return goodAlive[Math.floor(Math.random() * goodAlive.length)].id;
}

export function computeAIScapegoatDecision(state: GameState): {
  intervene: boolean;
  firstSpeakerId: number | null;
} {
  const scapegoat = state.players.find((p) => p.isAlive && p.role === 'scapegoat');
  if (!scapegoat || !state.pendingVoteOutcome) {
    return { intervene: false, firstSpeakerId: null };
  }

  const topId = state.pendingVoteOutcome.topIds[0];
  const topPlayer = state.players.find((p) => p.id === topId);
  const topIsSuspectedGood =
    topPlayer &&
    (state.aiClaimedDogs.includes(topPlayer.id) ||
      (state.aiSuspicion[topPlayer.id] ?? 0) < 2);

  const shouldIntervene =
    state.pendingVoteOutcome.isTie ||
    (Boolean(topIsSuspectedGood) && Math.random() < 0.72) ||
    Math.random() < 0.35;

  const others = state.players.filter(
    (p) => p.isAlive && p.id !== scapegoat.id
  );
  const preferredSpeaker =
    others.find((p) => state.aiClaimedDogs.includes(p.id)) || others[0] || null;

  return {
    intervene: shouldIntervene,
    firstSpeakerId: preferredSpeaker?.id ?? null,
  };
}

export function computeAIGuardianTarget(state: GameState): number | null {
  const guardian = state.players.find((p) => p.isAlive && p.role === 'guardian');
  if (!guardian) return null;

  const candidates = state.players.filter(
    (p) => p.isAlive && p.id !== state.lastProtectedId
  );
  if (candidates.length === 0) return null;

  const claimedDog = candidates.find(
    (p) => state.aiClaimedDogs.includes(p.id) && p.id !== guardian.id
  );
  if (claimedDog && Math.random() < 0.78) return claimedDog.id;

  if (state.day === 1 && Math.random() < 0.4) return guardian.id;

  const sorted = [...candidates].sort(
    (a, b) => (state.aiSuspicion[a.id] ?? 0) - (state.aiSuspicion[b.id] ?? 0)
  );
  const topPool = sorted.slice(0, Math.min(3, sorted.length));
  return topPool[Math.floor(Math.random() * topPool.length)].id;
}

export function computeAIGreedyTarget(state: GameState): number | null {
  const goodAlive = state.players.filter((p) => p.isAlive && !isGreedyRole(p.role));
  if (goodAlive.length === 0) return null;

  const claimedDog = goodAlive.find((p) => state.aiClaimedDogs.includes(p.id));
  if (claimedDog && Math.random() < 0.75) return claimedDog.id;

  const sorted = [...goodAlive].sort(
    (a, b) => (state.aiSuspicion[a.id] ?? 0) - (state.aiSuspicion[b.id] ?? 0)
  );
  const pool = sorted.slice(0, Math.min(3, sorted.length));
  return pool[Math.floor(Math.random() * pool.length)].id;
}

export function computeAIStinkyTarget(state: GameState): number | null {
  const candidates = state.players.filter(
    (p) => p.isAlive && !isGreedyRole(p.role) && p.id !== state.lastStinkyTargetId
  );
  if (candidates.length === 0) return null;
  const claimedDog = candidates.find((p) => state.aiClaimedDogs.includes(p.id));
  if (claimedDog) return claimedDog.id;
  return candidates[Math.floor(Math.random() * candidates.length)].id;
}

export function computeAIHerbalistAction(
  state: GameState,
  attackedId: number | null
): { useHeal: boolean; poisonTargetId: number | null } {
  const herbalist = state.players.find((p) => p.isAlive && p.role === 'herbalist');
  if (!herbalist) return { useHeal: false, poisonTargetId: null };

  let useHeal = false;
  let poisonTargetId: number | null = null;

  if (
    state.herbalistHealAvailable &&
    attackedId !== null &&
    attackedId !== herbalist.id
  ) {
    if (state.day === 1) {
      useHeal = Math.random() < 0.8;
    } else if (state.aiClaimedDogs.includes(attackedId)) {
      useHeal = true;
    } else {
      useHeal = (state.aiSuspicion[attackedId] ?? 0) < 2 && Math.random() < 0.65;
    }
  }

  if (state.herbalistPoisonAvailable && state.day >= 2) {
    const candidates = state.players.filter(
      (p) => p.isAlive && p.id !== herbalist.id && p.id !== attackedId
    );
    const sorted = [...candidates].sort(
      (a, b) => (state.aiSuspicion[b.id] ?? 0) - (state.aiSuspicion[a.id] ?? 0)
    );
    const topSuspect = sorted[0];
    if (topSuspect && ((state.aiSuspicion[topSuspect.id] ?? 0) >= 3 || state.day >= 3)) {
      if (Math.random() < 0.72) poisonTargetId = topSuspect.id;
    }
  }

  return { useHeal, poisonTargetId };
}

export function computeAIDogInspectTarget(state: GameState): number | null {
  const dog = state.players.find((p) => p.isAlive && p.role === 'shepherd_dog');
  if (!dog) return null;

  const alreadyChecked = new Set(state.dogInspections.map((i) => i.targetId));
  const candidates = state.players.filter(
    (p) => p.isAlive && p.id !== dog.id && !alreadyChecked.has(p.id)
  );
  if (candidates.length === 0) return null;

  const sorted = [...candidates].sort(
    (a, b) => (state.aiSuspicion[b.id] ?? 0) - (state.aiSuspicion[a.id] ?? 0)
  );
  const pool = sorted.slice(0, Math.min(3, sorted.length));
  return pool[Math.floor(Math.random() * pool.length)].id;
}

export function computeAIOwlTarget(state: GameState): number | null {
  const owl = state.players.find((p) => p.isAlive && p.role === 'owl');
  if (!owl) return null;
  const candidates = state.players.filter(
    (p) => p.isAlive && p.id !== owl.id && p.id !== state.lastOwlTargetId
  );
  if (candidates.length === 0) return null;
  const sorted = [...candidates].sort(
    (a, b) => (state.aiSuspicion[b.id] ?? 0) - (state.aiSuspicion[a.id] ?? 0)
  );
  return sorted[0].id;
}

export function computeAIScarecrowTarget(state: GameState): number | null {
  const scarecrow = state.players.find((p) => p.isAlive && p.role === 'scarecrow');
  if (!scarecrow) return null;
  const candidates = state.players.filter(
    (p) => p.isAlive && p.id !== scarecrow.id && p.id !== state.lastScarecrowTargetId
  );
  if (candidates.length === 0) return null;
  const sorted = [...candidates].sort(
    (a, b) => (state.aiSuspicion[b.id] ?? 0) - (state.aiSuspicion[a.id] ?? 0)
  );
  return sorted[0].id;
}

// --- AI 白天發言與投票 ---

export function generateAISpeech(state: GameState, speaker: Player): SpeechEntry {
  // 1. 羊駝被動技能：昨晚對羊駝動手者，今天發言只能喊「呸呸呸」
  if (state.spitSilencedIds.includes(speaker.id)) {
    return {
      id: `${state.day}-${speaker.id}-${Date.now()}`,
      day: state.day,
      speakerId: speaker.id,
      speakerName: speaker.name,
      text: '呸呸呸！（昨晚對羊駝動手被吐了滿臉口水，今天只能不停呸呸呸且無法投票...）',
    };
  }

  // 2. 若昨晚被牧場稻草人嚇唬，今天無法發出聲音發言
  if (state.silencedByScarecrowId === speaker.id) {
    return {
      id: `${state.day}-${speaker.id}-${Date.now()}`,
      day: state.day,
      speakerId: speaker.id,
      speakerName: speaker.name,
      text: '（被牧場稻草人嚇得說不出話，只能焦急地比手畫腳示意自己無辜...）',
    };
  }

  const alive = state.players.filter((p) => p.isAlive && p.id !== speaker.id);
  const randomTarget = alive[Math.floor(Math.random() * alive.length)];
  const recentDeaths = state.nightDeaths
    .map((d) => state.players.find((p) => p.id === d.playerId))
    .filter(Boolean) as Player[];

  const suspicion = { ...state.aiSuspicion };

  if (speaker.role === 'shepherd_dog') {
    const greedyHit = state.dogInspections.find((i) => i.result === 'greedy');
    const latestCheck = state.dogInspections[state.dogInspections.length - 1];
    if (greedyHit || state.day >= 2 || state.aiClaimedDogs.length > 0) {
      if (latestCheck) {
        const target = state.players.find((p) => p.id === latestCheck.targetId);
        if (target) {
          const isBad = latestCheck.result === 'greedy';
          return {
            id: `${state.day}-${speaker.id}-${Date.now()}`,
            day: state.day,
            speakerId: speaker.id,
            speakerName: speaker.name,
            claimedRole: 'shepherd_dog',
            accusedId: isBad ? target.id : null,
            trustedId: isBad ? null : target.id,
            text: isBad
              ? `我是真牧羊犬！昨晚聞了 ${target.id}號 ${target.name} 的嘴巴，滿嘴黃金草渣！今天一定要把牠關進柵欄！`
              : `我是牧羊犬，昨晚聞過 ${target.id}號 ${target.name}，嘴角乾乾淨淨是清白好羊（不過小心擦嘴羊與未覺醒狼的偽裝）。`,
          };
        }
      }
    }
  }

  if (speaker.role === 'twin_sheep') {
    const twinPartner = state.players.find(
      (p) => p.role === 'twin_sheep' && p.id !== speaker.id
    );
    if (twinPartner && twinPartner.isAlive && state.day >= 2 && Math.random() < 0.45) {
      return {
        id: `${state.day}-${speaker.id}-${Date.now()}`,
        day: state.day,
        speakerId: speaker.id,
        speakerName: speaker.name,
        trustedId: twinPartner.id,
        text: `我是雙胞胎小羊之一，${twinPartner.id}號 ${twinPartner.name} 是我的雙胞胎好同伴，我們絕對是清白的好羊陣營！`,
      };
    }
  }

  // 披著羊皮的狼在覺醒前，AI 行為完全跟好羊一樣
  const actsAsGreedy =
    isGreedyRole(speaker.role) &&
    (speaker.role !== 'wolf_in_sheep_clothing' || state.wolfAwakened);

  if (actsAsGreedy) {
    const shouldFakeClaim =
      state.aiClaimedDogs.length === 0 && state.day <= 2 && Math.random() < 0.28;
    const goodAlive = alive.filter((p) => !isGreedyRole(p.role));
    const scapegoat =
      goodAlive.sort((a, b) => (suspicion[b.id] ?? 0) - (suspicion[a.id] ?? 0))[0] ||
      randomTarget;

    if (shouldFakeClaim && scapegoat) {
      return {
        id: `${state.day}-${speaker.id}-${Date.now()}`,
        day: state.day,
        speakerId: speaker.id,
        speakerName: speaker.name,
        claimedRole: 'shepherd_dog',
        accusedId: scapegoat.id,
        text: `大家聽我說，我是牧羊犬！昨晚聞到 ${scapegoat.id}號 ${scapegoat.name} 嘴角有金色草屑，牠就是偷吃草的貪吃羊！`,
      };
    }

    if (scapegoat) {
      const lines = [
        `我昨晚睡得很沉，剛才看 ${scapegoat.id}號 ${scapegoat.name} 一直在舔嘴唇，特別心虛，建議重點關注牠。`,
        `目前草地只剩 ${state.grassRemaining} 株嫩草了，我這隻小羊絕對清白。${scapegoat.id}號 ${scapegoat.name} 眼神飄忽，先投牠試試？`,
        `聽前面幾位發言，我覺得 ${scapegoat.id}號 ${scapegoat.name} 在轉移焦點，像是在幫偷吃同夥打掩護。`,
      ];
      return {
        id: `${state.day}-${speaker.id}-${Date.now()}`,
        day: state.day,
        speakerId: speaker.id,
        speakerName: speaker.name,
        accusedId: scapegoat.id,
        text: lines[Math.floor(Math.random() * lines.length)],
      };
    }
  }

  const sortedSuspects = [...alive].sort(
    (a, b) => (suspicion[b.id] ?? 0) - (suspicion[a.id] ?? 0)
  );
  const topSuspect = sortedSuspects[0];

  if (topSuspect && (suspicion[topSuspect.id] ?? 0) >= 2) {
    return {
      id: `${state.day}-${speaker.id}-${Date.now()}`,
      day: state.day,
      speakerId: speaker.id,
      speakerName: speaker.name,
      accusedId: topSuspect.id,
      text: `黃金嫩草只剩 ${state.grassRemaining} 株了！從線索來看 ${topSuspect.id}號 ${topSuspect.name} 最可疑，今天我傾向把牠關進柵欄。`,
    };
  }

  if (recentDeaths.length === 0 && state.day === 1) {
    return {
      id: `${state.day}-${speaker.id}-${Date.now()}`,
      day: state.day,
      speakerId: speaker.id,
      speakerName: speaker.name,
      text: `昨晚是平安夜，牧羊人、草藥師或除草機立功了！我是清白好羊，先聽後面有沒有牧羊犬出來報查驗。`,
    };
  }

  if (speaker.revealedIdiot) {
    return {
      id: `${state.day}-${speaker.id}-${Date.now()}`,
      day: state.day,
      speakerId: speaker.id,
      speakerName: speaker.name,
      accusedId: topSuspect?.id ?? null,
      text: `雖然我這隻呆萌綿羊沒牙齒也沒投票權了，但我眼睛雪亮著呢！${
        topSuspect
          ? `${topSuspect.id}號 ${topSuspect.name} 看起來就很像偷吃草的！`
          : '大家一定要守住剩下的嫩草！'
      }`,
    };
  }

  const genericGood = [
    `我是守規矩的好羊，昨晚乖乖待在柵欄裡。${
      randomTarget
        ? `我覺得 ${randomTarget.id}號 ${randomTarget.name} 剛才有點緊張，多留意一下。`
        : '先聽後面發言。'
    }`,
    `牧場只剩 ${state.grassRemaining} 株黃金嫩草，我們要提防擦嘴羊和催眠綿羊的干擾，仔細比對每個人的邏輯！`,
  ];

  return {
    id: `${state.day}-${speaker.id}-${Date.now()}`,
    day: state.day,
    speakerId: speaker.id,
    speakerName: speaker.name,
    accusedId: randomTarget?.id ?? null,
    text: genericGood[Math.floor(Math.random() * genericGood.length)],
  };
}

export function decideAIVote(
  state: GameState,
  voter: Player,
  candidates: Player[]
): number | null {
  if (!voter.isAlive || !voter.hasVote) return null;
  if (state.spitSilencedIds.includes(voter.id)) return null;

  // 雙胞胎小羊白天不能互相投票
  const eligible = candidates.filter((c) => {
    if (c.id === voter.id || !c.isAlive) return false;
    if (voter.role === 'twin_sheep' && c.role === 'twin_sheep') return false;
    return true;
  });

  if (eligible.length === 0) return null;

  const actsAsGreedy =
    isGreedyRole(voter.role) &&
    (voter.role !== 'wolf_in_sheep_clothing' || state.wolfAwakened);

  if (actsAsGreedy) {
    const goodTargets = eligible.filter((c) => !isGreedyRole(c.role));
    if (goodTargets.length > 0) {
      const claimedDog = goodTargets.find((c) => state.aiClaimedDogs.includes(c.id));
      if (claimedDog && Math.random() < 0.65) return claimedDog.id;
      const sorted = [...goodTargets].sort(
        (a, b) => (state.aiSuspicion[b.id] ?? 0) - (state.aiSuspicion[a.id] ?? 0)
      );
      return sorted[0].id;
    }
    return eligible[Math.floor(Math.random() * eligible.length)].id;
  }

  if (voter.role === 'shepherd_dog') {
    const foundGreedy = state.dogInspections.find(
      (i) => i.result === 'greedy' && eligible.some((c) => c.id === i.targetId)
    );
    if (foundGreedy) return foundGreedy.targetId;
    const goodKnown = new Set(
      state.dogInspections.filter((i) => i.result === 'good').map((i) => i.targetId)
    );
    const nonGood = eligible.filter((c) => !goodKnown.has(c.id));
    if (nonGood.length > 0) {
      const sorted = [...nonGood].sort(
        (a, b) => (state.aiSuspicion[b.id] ?? 0) - (state.aiSuspicion[a.id] ?? 0)
      );
      return sorted[0].id;
    }
  }

  const sorted = [...eligible].sort(
    (a, b) => (state.aiSuspicion[b.id] ?? 0) - (state.aiSuspicion[a.id] ?? 0)
  );
  const topScore = state.aiSuspicion[sorted[0].id] ?? 0;
  const topTied = sorted.filter((c) => (state.aiSuspicion[c.id] ?? 0) >= topScore - 1);
  return topTied[Math.floor(Math.random() * topTied.length)].id;
}

export function decideAITriggerTarget(
  state: GameState,
  trigger: PendingTrigger
): number | null {
  const actor = state.players.find((p) => p.id === trigger.actorId);
  const alive = state.players.filter((p) => p.isAlive && p.id !== trigger.actorId);
  if (!actor || alive.length === 0) return null;

  if (trigger.type === 'mud_pit') {
    const good = alive.filter((p) => !isGreedyRole(p.role));
    if (good.length === 0) return alive[0].id;
    const claimedDog = good.find((p) => state.aiClaimedDogs.includes(p.id));
    if (claimedDog) return claimedDog.id;
    return good[Math.floor(Math.random() * good.length)].id;
  }

  const sorted = [...alive].sort(
    (a, b) => (state.aiSuspicion[b.id] ?? 0) - (state.aiSuspicion[a.id] ?? 0)
  );
  return sorted[0].id;
}
