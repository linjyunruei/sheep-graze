import { ROLES } from '../data/roles';
import {
  EliminationReason,
  GamePhase,
  GameState,
  PendingVoteOutcome,
  Player,
  RoleId,
  SpeechEntry,
} from '../types/game';
import { GameActionDoc } from '../types/online';
import {
  buildDaySpeechOrder,
  checkVictory,
  computeAIBellDecision,
  computeAIDogInspectTarget,
  computeAIGreedyTarget,
  computeAIGuardianTarget,
  computeAIHerbalistAction,
  computeAIHypnotistTarget,
  computeAIMowerDecision,
  computeAIOwlTarget,
  computeAIRuminatingHoldDecision,
  computeAIRuminatingSpitTarget,
  computeAIScapegoatDecision,
  computeAIScarecrowTarget,
  computeAIStinkyTarget,
  createEmptyNight,
  createLog,
  decideAITriggerTarget,
  decideAIVote,
  evaluateWolfAwakeningFlag,
  getActiveNightGreedyPack,
  getNextSoloNightPhase,
  isDetectedAsGreedy,
  isGreedyRole,
  resolveNightPhase,
} from './gameLogic';

function enterNextNightState(base: GameState): GameState {
  const victory = checkVictory(base);
  if (victory) {
    return {
      ...base,
      phase: 'GAME_OVER',
      victory,
      logs: [
        ...base.logs,
        createLog(base.day, 'end', `${victory.title} ${victory.reason}`),
      ],
    };
  }

  const nextDay = base.day + 1;
  const resetSeed: GameState = {
    ...base,
    day: nextDay,
    currentNight: createEmptyNight(),
    nightDeaths: [],
    votes: {},
    onlineVotes: {},
    onlineGreedyVotes: {},
    onlineReadySeats: [],
    onlineMowerKnownId: null,
    onlineLastDogSniff: null,
    voteTieCandidates: null,
    spitSilencedIds: [],
    pendingVoteOutcome: null,
    passPlayCursor: 0,
    passPlayCurtainOpen: false,
  };

  const nextPhase = getNextSoloNightPhase(resetSeed);
  return {
    ...resetSeed,
    phase: nextPhase,
  };
}

function advanceNightFromPhase(state: GameState, afterPhase: GamePhase): GameState {
  const nextPhase = getNextSoloNightPhase(state, afterPhase);
  if (nextPhase === 'DAWN_ANNOUNCE') {
    const resolved = resolveNightPhase(state, null);
    return {
      ...resolved,
      onlineReadySeats: [],
      onlineGreedyVotes: {},
      onlineLastDogSniff: null,
    };
  }
  return {
    ...state,
    phase: nextPhase,
  };
}

export function isOnlineNightPhaseControlledByHuman(state: GameState): boolean {
  switch (state.phase) {
    case 'NIGHT_WOLF_AWAKEN':
      return state.players.some(
        (p) => p.isAlive && p.isHuman && p.role === 'wolf_in_sheep_clothing'
      );
    case 'NIGHT_HYPNOTIST':
      return state.players.some(
        (p) => p.isAlive && p.isHuman && p.role === 'hypnotic_sheep'
      );
    case 'NIGHT_MOWER':
      return state.players.some(
        (p) => p.isAlive && p.isHuman && p.role === 'mower_goat'
      );
    case 'NIGHT_GUARDIAN':
      return state.players.some(
        (p) => p.isAlive && p.isHuman && p.role === 'guardian'
      );
    case 'NIGHT_GREEDY': {
      if (state.greedyBlockedTonight) return false;
      const pack = getActiveNightGreedyPack(state.players, state.wolfAwakened);
      return pack.some((p) => p.isHuman);
    }
    case 'NIGHT_STINKY':
      return state.players.some(
        (p) => p.isAlive && p.isHuman && p.role === 'stinky_sheep'
      );
    case 'NIGHT_HERBALIST':
      return state.players.some(
        (p) => p.isAlive && p.isHuman && p.role === 'herbalist'
      );
    case 'NIGHT_DOG':
      return state.players.some(
        (p) => p.isAlive && p.isHuman && p.role === 'shepherd_dog'
      );
    case 'NIGHT_OWL':
      return state.players.some((p) => p.isAlive && p.isHuman && p.role === 'owl');
    case 'NIGHT_SCARECROW':
      return state.players.some(
        (p) => p.isAlive && p.isHuman && p.role === 'scarecrow'
      );
    case 'NIGHT_BELL':
      return state.players.some(
        (p) => p.isAlive && p.isHuman && p.role === 'bell_sheep'
      );
    case 'NIGHT_TWIN_SACRIFICE': {
      const targetId = state.currentNight.greedyFinalTargetId;
      return state.players.some(
        (p) =>
          p.isAlive &&
          p.isHuman &&
          p.role === 'twin_sheep' &&
          p.id !== targetId &&
          p.id !== state.currentNight.herbalistPoisonTargetId
      );
    }
    default:
      return false;
  }
}

export function canOnlineSeatActInPhase(state: GameState, seatId: number): boolean {
  const player = state.players.find((p) => p.id === seatId);
  if (!player) return false;

  if (state.phase === 'ROLE_REVEAL') {
    return !(state.onlineReadySeats ?? []).includes(seatId);
  }
  if (state.phase === 'DAWN_ANNOUNCE') {
    return !(state.onlineReadySeats ?? []).includes(seatId);
  }
  if (state.phase === 'PENDING_TRIGGER') {
    return state.pendingTriggers[0]?.actorId === seatId;
  }
  if (state.phase === 'DAY_DISCUSSION') {
    return state.speechOrder[state.speechCursor] === seatId;
  }
  if (state.phase === 'DAY_VOTING') {
    return (
      player.isAlive &&
      player.hasVote &&
      !state.spitSilencedIds.includes(seatId) &&
      !Object.prototype.hasOwnProperty.call(state.onlineVotes ?? {}, seatId)
    );
  }
  if (state.phase === 'DAY_SCAPEGOAT_DECISION') {
    return player.isAlive && player.role === 'scapegoat';
  }
  if (state.phase === 'DAY_RUMINATING_SPIT') {
    return player.isAlive && player.role === 'ruminating_sheep';
  }

  if (!player.isAlive) return false;
  switch (state.phase) {
    case 'NIGHT_WOLF_AWAKEN':
      return player.role === 'wolf_in_sheep_clothing';
    case 'NIGHT_HYPNOTIST':
      return player.role === 'hypnotic_sheep';
    case 'NIGHT_MOWER':
      return player.role === 'mower_goat';
    case 'NIGHT_GUARDIAN':
      return player.role === 'guardian';
    case 'NIGHT_GREEDY':
      return (
        !state.greedyBlockedTonight &&
        getActiveNightGreedyPack(state.players, state.wolfAwakened).some(
          (p) => p.id === seatId
        ) &&
        !Object.prototype.hasOwnProperty.call(state.onlineGreedyVotes ?? {}, seatId)
      );
    case 'NIGHT_STINKY':
      return player.role === 'stinky_sheep';
    case 'NIGHT_HERBALIST':
      return player.role === 'herbalist';
    case 'NIGHT_DOG':
      return player.role === 'shepherd_dog';
    case 'NIGHT_OWL':
      return player.role === 'owl';
    case 'NIGHT_SCARECROW':
      return player.role === 'scarecrow';
    case 'NIGHT_BELL':
      return player.role === 'bell_sheep';
    case 'NIGHT_TWIN_SACRIFICE':
      return (
        player.role === 'twin_sheep' &&
        player.id !== state.currentNight.greedyFinalTargetId &&
        player.id !== state.currentNight.herbalistPoisonTargetId
      );
    default:
      return false;
  }
}

export function advanceOnlineAINightStep(state: GameState): GameState {
  switch (state.phase) {
    case 'NIGHT_WOLF_AWAKEN':
      return advanceNightFromPhase(
        {
          ...state,
          wolfAwakened: true,
          wolfAwakenPendingNotice: false,
          logs: [
            ...state.logs,
            createLog(
              state.day,
              'night',
              '暗夜裡似乎有一隻潛伏已久的小羊被主持人悄悄拍醒，正式覺醒加入偷吃集團！'
            ),
          ],
        },
        'NIGHT_WOLF_AWAKEN'
      );
    case 'NIGHT_HYPNOTIST': {
      const targetId = computeAIHypnotistTarget(state);
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: { ...state.currentNight, hypnotizedTargetId: targetId },
        },
        'NIGHT_HYPNOTIST'
      );
    }
    case 'NIGHT_MOWER': {
      const mower = state.players.find((p) => p.isAlive && p.role === 'mower_goat');
      const activate = computeAIMowerDecision(state);
      const hypnotized =
        mower && state.currentNight.hypnotizedTargetId === mower.id;
      return advanceNightFromPhase(
        {
          ...state,
          onlineMowerKnownId: activate && !hypnotized && mower ? mower.id : null,
          currentNight: { ...state.currentNight, mowerActive: activate },
        },
        'NIGHT_MOWER'
      );
    }
    case 'NIGHT_GUARDIAN': {
      const targetId = computeAIGuardianTarget(state);
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: { ...state.currentNight, guardianTargetId: targetId },
        },
        'NIGHT_GUARDIAN'
      );
    }
    case 'NIGHT_GREEDY': {
      if (state.greedyBlockedTonight) {
        return advanceNightFromPhase(
          {
            ...state,
            currentNight: {
              ...state.currentNight,
              greedyFinalTargetId: null,
              ruminatingHoldCud: false,
            },
          },
          'NIGHT_GREEDY'
        );
      }
      const holdCud = computeAIRuminatingHoldDecision(state);
      const targetId = holdCud ? null : computeAIGreedyTarget(state);
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: {
            ...state.currentNight,
            ruminatingHoldCud: holdCud,
            greedyFinalTargetId: targetId,
          },
        },
        'NIGHT_GREEDY'
      );
    }
    case 'NIGHT_STINKY': {
      const targetId = computeAIStinkyTarget(state);
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: { ...state.currentNight, stinkyTargetId: targetId },
        },
        'NIGHT_STINKY'
      );
    }
    case 'NIGHT_HERBALIST': {
      const { useHeal, poisonTargetId } = computeAIHerbalistAction(
        state,
        state.currentNight.greedyFinalTargetId
      );
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: {
            ...state.currentNight,
            herbalistHealUsed: useHeal,
            herbalistPoisonTargetId: poisonTargetId,
          },
        },
        'NIGHT_HERBALIST'
      );
    }
    case 'NIGHT_DOG': {
      const dog = state.players.find((p) => p.isAlive && p.role === 'shepherd_dog');
      const targetId = computeAIDogInspectTarget(state);
      const target = targetId
        ? state.players.find((p) => p.id === targetId)
        : undefined;
      const isHypnotized =
        dog && state.currentNight.hypnotizedTargetId === dog.id;
      const nextInspections =
        !isHypnotized && target
          ? [
              ...state.dogInspections,
              {
                night: state.day,
                targetId: target.id,
                result: isDetectedAsGreedy(target.role, state.wolfAwakened)
                  ? ('greedy' as const)
                  : ('good' as const),
              },
            ]
          : state.dogInspections;
      return advanceNightFromPhase(
        {
          ...state,
          dogInspections: nextInspections,
          currentNight: { ...state.currentNight, dogInspectTargetId: targetId },
        },
        'NIGHT_DOG'
      );
    }
    case 'NIGHT_OWL': {
      const targetId = computeAIOwlTarget(state);
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: { ...state.currentNight, owlTargetId: targetId },
        },
        'NIGHT_OWL'
      );
    }
    case 'NIGHT_SCARECROW': {
      const targetId = computeAIScarecrowTarget(state);
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: { ...state.currentNight, scarecrowTargetId: targetId },
        },
        'NIGHT_SCARECROW'
      );
    }
    case 'NIGHT_BELL': {
      const ring = computeAIBellDecision(state);
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: { ...state.currentNight, bellRung: ring },
        },
        'NIGHT_BELL'
      );
    }
    case 'NIGHT_TWIN_SACRIFICE': {
      const resolved = resolveNightPhase(state, null);
      return { ...resolved, onlineReadySeats: [] };
    }
    default:
      return state;
  }
}

export function fastForwardOnlineAINight(state: GameState): GameState {
  let cursor = state;
  let guard = 0;
  while (
    cursor.phase.startsWith('NIGHT_') &&
    !isOnlineNightPhaseControlledByHuman(cursor) &&
    guard < 16
  ) {
    cursor = advanceOnlineAINightStep(cursor);
    guard++;
  }
  return cursor;
}

function transitionAfterOnlineVote(base: GameState): GameState {
  const victory = checkVictory(base);
  if (victory) {
    return {
      ...base,
      phase: 'GAME_OVER',
      victory,
      logs: [
        ...base.logs,
        createLog(base.day, 'end', `${victory.title} ${victory.reason}`),
      ],
    };
  }

  const scapegoat = base.players.find(
    (p) => p.isAlive && p.role === 'scapegoat'
  );
  if (
    scapegoat &&
    base.pendingVoteOutcome &&
    (base.pendingVoteOutcome.isTie || base.pendingVoteOutcome.isCloseVote)
  ) {
    return resolvePendingOnlineAISteps({
      ...base,
      phase: 'DAY_SCAPEGOAT_DECISION',
    });
  }

  const ruminatingAlive = base.players.find(
    (p) => p.isAlive && p.role === 'ruminating_sheep'
  );
  if (base.ruminatingCudPending && !base.ruminatingUsed && ruminatingAlive) {
    return resolvePendingOnlineAISteps({
      ...base,
      phase: 'DAY_RUMINATING_SPIT',
    });
  }

  return enterNextNightState(base);
}

function finalizeOnlineVoteTally(
  currentState: GameState,
  allVotes: Record<number, number | null>
): GameState {
  const tally: Record<number, number> = {};
  const details: Array<{ voterName: string; targetName: string | null }> = [];

  currentState.players.forEach((p) => {
    if (!p.isAlive || !p.hasVote || currentState.spitSilencedIds.includes(p.id)) {
      return;
    }
    const targetId = allVotes[p.id] ?? null;
    const target = targetId
      ? currentState.players.find((x) => x.id === targetId)
      : null;
    details.push({ voterName: p.name, targetName: target ? target.name : null });
    if (targetId) {
      tally[targetId] = (tally[targetId] || 0) + 1;
    }
  });

  if (currentState.cursedByOwlId) {
    const owlTarget = currentState.players.find(
      (p) => p.id === currentState.cursedByOwlId && p.isAlive
    );
    if (owlTarget) {
      tally[owlTarget.id] = (tally[owlTarget.id] || 0) + 1;
      details.push({
        voterName: '貓頭鷹詛咒（咕咕叫）',
        targetName: owlTarget.name,
      });
    }
  }

  const entries = Object.entries(tally).map(([id, count]) => ({
    id: Number(id),
    count,
  }));
  const maxVotes = entries.length ? Math.max(...entries.map((e) => e.count)) : 0;
  const topIds = entries.filter((e) => e.count === maxVotes).map((e) => e.id);

  const nonTopCounts = entries
    .filter((e) => e.count < maxVotes)
    .map((e) => e.count);
  const secondMaxVotes = nonTopCounts.length > 0 ? Math.max(...nonTopCounts) : 0;
  const isTie = topIds.length > 1 && maxVotes > 0;
  const isCloseVote =
    topIds.length === 1 && maxVotes >= 1 && maxVotes - secondMaxVotes === 1;

  const pendingVoteOutcome: PendingVoteOutcome = {
    tally,
    details,
    isTie,
    isCloseVote,
    topIds,
    maxVotes,
    allVotes,
  };

  const scapegoatPlayer = currentState.players.find(
    (p) => p.isAlive && p.role === 'scapegoat'
  );

  if (scapegoatPlayer && scapegoatPlayer.isHuman && (isTie || isCloseVote)) {
    const tieLabel = isTie
      ? `出現平票（${topIds.map((id) => `${id}號`).join('、')} 各 ${maxVotes} 票）`
      : `出現 1 票之差險勝（${topIds[0]}號 以 ${maxVotes} 票險出局）`;
    const nextState: GameState = {
      ...currentState,
      votes: allVotes,
      onlineVotes: {},
      pendingVoteOutcome,
      logs: [
        ...currentState.logs,
        createLog(
          currentState.day,
          'vote',
          `牧場大會投票結束，${tieLabel}！等待替罪羔羊決定是否挺身而出。`
        ),
      ],
    };
    return { ...nextState, phase: 'DAY_SCAPEGOAT_DECISION' };
  }

  if (scapegoatPlayer && !scapegoatPlayer.isHuman && (isTie || isCloseVote)) {
    const aiDecision = computeAIScapegoatDecision({
      ...currentState,
      pendingVoteOutcome,
    });
    if (aiDecision.intervene) {
      const updatedPlayers = currentState.players.map((p) =>
        p.id === scapegoatPlayer.id
          ? {
              ...p,
              isAlive: false,
              eliminationReason: 'scapegoat_sacrifice' as const,
              eliminatedDay: currentState.day,
            }
          : p
      );
      const speaker = aiDecision.firstSpeakerId
        ? updatedPlayers.find((p) => p.id === aiDecision.firstSpeakerId)
        : null;
      const sacrificeMsg = `替罪羔羊（${scapegoatPlayer.id}號 ${scapegoatPlayer.name}）挺身而出大喊：「都是我吃的！」主動代替大家被關進柵欄，指定明早由 ${
        speaker ? `${speaker.id}號 ${speaker.name}` : '順時針首位'
      } 優先發言，且今晚貪吃羊受義氣感動無法偷吃！`;
      const sacrificedState: GameState = {
        ...currentState,
        players: updatedPlayers,
        votes: allVotes,
        onlineVotes: {},
        voteTieCandidates: null,
        pendingVoteOutcome: null,
        greedyBlockedTonight: true,
        forcedFirstSpeakerId: aiDecision.firstSpeakerId,
        logs: [...currentState.logs, createLog(currentState.day, 'skill', sacrificeMsg)],
      };
      return transitionAfterOnlineVote(sacrificedState);
    }
  }

  return applyOnlineVoteOutcome(currentState, allVotes, pendingVoteOutcome);
}

function applyOnlineVoteOutcome(
  currentState: GameState,
  allVotes: Record<number, number | null>,
  pendingVoteOutcome: PendingVoteOutcome
): GameState {
  const { topIds, maxVotes } = pendingVoteOutcome;

  if (maxVotes === 0) {
    const nextState: GameState = {
      ...currentState,
      votes: allVotes,
      onlineVotes: {},
      pendingVoteOutcome,
      logs: [
        ...currentState.logs,
        createLog(currentState.day, 'vote', '牧場大會全員棄權，無人被關進柵欄。'),
      ],
    };
    return transitionAfterOnlineVote(nextState);
  }

  if (topIds.length > 1) {
    if (!currentState.voteTieCandidates) {
      return {
        ...currentState,
        votes: {},
        onlineVotes: {},
        voteTieCandidates: topIds,
        logs: [
          ...currentState.logs,
          createLog(
            currentState.day,
            'vote',
            `投票出現平票（${topIds.map((id) => `${id}號`).join('、')} 各 ${maxVotes} 票），進行第二輪複投！`
          ),
        ],
      };
    } else {
      const nextState: GameState = {
        ...currentState,
        votes: allVotes,
        onlineVotes: {},
        voteTieCandidates: null,
        pendingVoteOutcome,
        logs: [
          ...currentState.logs,
          createLog(currentState.day, 'vote', '複投仍平票，本輪無人出局。'),
        ],
      };
      return transitionAfterOnlineVote(nextState);
    }
  }

  const targetId = topIds[0];
  const target = currentState.players.find((p) => p.id === targetId)!;

  if (target.role === 'dazed_sheep' && !target.revealedIdiot) {
    const updatedPlayers = currentState.players.map((p) =>
      p.id === target.id ? { ...p, revealedIdiot: true, hasVote: false } : p
    );
    const nextState: GameState = {
      ...currentState,
      players: updatedPlayers,
      votes: allVotes,
      onlineVotes: {},
      voteTieCandidates: null,
      pendingVoteOutcome,
      logs: [
        ...currentState.logs,
        createLog(
          currentState.day,
          'vote',
          `${target.id}號 ${target.name} 被投最高票，翻牌證明自己是【呆萌綿羊】，免於出局但失去投票權！`
        ),
      ],
    };
    return transitionAfterOnlineVote(nextState);
  }

  let updatedPlayers = currentState.players.map((p) =>
    p.id === target.id
      ? {
          ...p,
          isAlive: false,
          eliminationReason: 'voted_out' as const,
          eliminatedDay: currentState.day,
        }
      : p
  );

  const logsToAdd = [
    createLog(
      currentState.day,
      'vote',
      `${target.id}號 ${target.name} 以 ${maxVotes} 票被關進柵欄！`
    ),
  ];

  const triggers: GameState['pendingTriggers'] = [];
  if (target.role === 'ram') {
    triggers.push({ type: 'iron_headbutt', actorId: target.id, sourcePhase: 'vote' });
  } else if (target.role === 'glutton_sheep') {
    triggers.push({ type: 'mud_pit', actorId: target.id, sourcePhase: 'vote' });
  }

  if (
    target.role === 'stinky_sheep' &&
    currentState.currentStinkyTargetId !== null
  ) {
    const charmed = updatedPlayers.find(
      (p) => p.id === currentState.currentStinkyTargetId && p.isAlive
    );
    if (charmed) {
      updatedPlayers = updatedPlayers.map((p) =>
        p.id === charmed.id
          ? {
              ...p,
              isAlive: false,
              eliminationReason: 'stinky_faint' as const,
              eliminatedDay: currentState.day,
            }
          : p
      );
      logsToAdd.push(
        createLog(
          currentState.day,
          'skill',
          `臭屁羊放的屁太濃了！${charmed.id}號 ${charmed.name} 當場被臭暈，跟著一起出局！`
        )
      );
      if (charmed.role === 'ram') {
        triggers.push({ type: 'iron_headbutt', actorId: charmed.id, sourcePhase: 'vote' });
      }
    }
  }

  const wolfFlag = evaluateWolfAwakeningFlag(
    updatedPlayers,
    currentState.wolfAwakened,
    currentState.wolfAwakenPendingNotice
  );

  const nextState: GameState = {
    ...currentState,
    players: updatedPlayers,
    votes: allVotes,
    onlineVotes: {},
    voteTieCandidates: null,
    pendingVoteOutcome,
    wolfAwakenPendingNotice: wolfFlag,
    logs: [...currentState.logs, ...logsToAdd],
  };

  const victory = checkVictory(nextState);
  if (victory) {
    return {
      ...nextState,
      phase: 'GAME_OVER',
      victory,
      logs: [
        ...nextState.logs,
        createLog(nextState.day, 'end', `${victory.title} ${victory.reason}`),
      ],
    };
  }

  if (triggers.length > 0) {
    return resolvePendingOnlineAISteps({
      ...nextState,
      phase: 'PENDING_TRIGGER',
      pendingTriggers: triggers,
    });
  }

  return transitionAfterOnlineVote(nextState);
}

export function applyOnlineAction(
  state: GameState,
  action: GameActionDoc
): GameState {
  const { seatId, actionType, payload } = action;
  const actor = state.players.find((p) => p.id === seatId);
  if (!actor) return state;

  switch (actionType) {
    case 'ROLE_REVEAL_READY': {
      if (state.phase !== 'ROLE_REVEAL') return state;
      const readySet = new Set(state.onlineReadySeats ?? []);
      readySet.add(seatId);
      const nextReady = Array.from(readySet);
      const allHumanIds = state.players.filter((p) => p.isHuman).map((p) => p.id);
      const everyoneReady = allHumanIds.every((id) => nextReady.includes(id));

      if (!everyoneReady) {
        return { ...state, onlineReadySeats: nextReady };
      }
      const nextPhase = getNextSoloNightPhase(state);
      return {
        ...state,
        phase: nextPhase,
        onlineReadySeats: [],
        onlineMowerKnownId: null,
        onlineLastDogSniff: null,
      };
    }

    case 'WOLF_AWAKEN_ACK': {
      if (state.phase !== 'NIGHT_WOLF_AWAKEN' || actor.role !== 'wolf_in_sheep_clothing') {
        return state;
      }
      return advanceNightFromPhase(
        {
          ...state,
          wolfAwakened: true,
          wolfAwakenPendingNotice: false,
          logs: [
            ...state.logs,
            createLog(
              state.day,
              'night',
              '暗夜裡似乎有一隻潛伏已久的小羊被主持人悄悄拍醒，正式覺醒加入偷吃集團！'
            ),
          ],
        },
        'NIGHT_WOLF_AWAKEN'
      );
    }

    case 'NIGHT_HYPNOTIST': {
      if (state.phase !== 'NIGHT_HYPNOTIST' || actor.role !== 'hypnotic_sheep') {
        return state;
      }
      const targetId =
        typeof payload.targetId === 'number' ? payload.targetId : null;
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: { ...state.currentNight, hypnotizedTargetId: targetId },
        },
        'NIGHT_HYPNOTIST'
      );
    }

    case 'NIGHT_MOWER': {
      if (state.phase !== 'NIGHT_MOWER' || actor.role !== 'mower_goat') return state;
      const activate = Boolean(payload.activate) && state.mowerUsesRemaining > 0;
      const hypnotized = state.currentNight.hypnotizedTargetId === actor.id;
      return advanceNightFromPhase(
        {
          ...state,
          onlineMowerKnownId: activate && !hypnotized ? actor.id : null,
          currentNight: { ...state.currentNight, mowerActive: activate },
        },
        'NIGHT_MOWER'
      );
    }

    case 'NIGHT_GUARDIAN': {
      if (state.phase !== 'NIGHT_GUARDIAN' || actor.role !== 'guardian') return state;
      const targetId =
        typeof payload.targetId === 'number' ? payload.targetId : null;
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: { ...state.currentNight, guardianTargetId: targetId },
        },
        'NIGHT_GUARDIAN'
      );
    }

    case 'NIGHT_GREEDY': {
      if (state.phase !== 'NIGHT_GREEDY') return state;
      if (state.greedyBlockedTonight) {
        return advanceNightFromPhase(
          {
            ...state,
            currentNight: {
              ...state.currentNight,
              greedyFinalTargetId: null,
              ruminatingHoldCud: false,
            },
          },
          'NIGHT_GREEDY'
        );
      }
      const pack = getActiveNightGreedyPack(state.players, state.wolfAwakened);
      if (!pack.some((p) => p.id === seatId)) return state;

      const targetId =
        typeof payload.targetId === 'number' ? payload.targetId : null;
      const holdCud =
        actor.role === 'ruminating_sheep' &&
        !state.ruminatingUsed &&
        Boolean(payload.holdCud);

      const nextGreedyVotes = {
        ...(state.onlineGreedyVotes ?? {}),
        [seatId]: { targetId, holdCud },
      };

      const humanPack = pack.filter((p) => p.isHuman);
      const allHumansVoted = humanPack.every((p) =>
        Object.prototype.hasOwnProperty.call(nextGreedyVotes, p.id)
      );

      if (!allHumansVoted) {
        return { ...state, onlineGreedyVotes: nextGreedyVotes };
      }

      const anyHoldCud = Object.values(nextGreedyVotes).some((v) => v.holdCud);
      if (anyHoldCud) {
        return advanceNightFromPhase(
          {
            ...state,
            onlineGreedyVotes: {},
            currentNight: {
              ...state.currentNight,
              ruminatingHoldCud: true,
              greedyFinalTargetId: null,
            },
          },
          'NIGHT_GREEDY'
        );
      }

      const counts: Record<number, number> = {};
      Object.values(nextGreedyVotes).forEach((v) => {
        if (v.targetId !== null) {
          counts[v.targetId] = (counts[v.targetId] || 0) + 1;
        }
      });
      const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      const finalTarget =
        ranked.length > 0 ? Number(ranked[0][0]) : computeAIGreedyTarget(state);

      return advanceNightFromPhase(
        {
          ...state,
          onlineGreedyVotes: {},
          currentNight: {
            ...state.currentNight,
            ruminatingHoldCud: false,
            greedyFinalTargetId: finalTarget,
          },
        },
        'NIGHT_GREEDY'
      );
    }

    case 'NIGHT_STINKY': {
      if (state.phase !== 'NIGHT_STINKY' || actor.role !== 'stinky_sheep') return state;
      const targetId =
        typeof payload.targetId === 'number' ? payload.targetId : null;
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: { ...state.currentNight, stinkyTargetId: targetId },
        },
        'NIGHT_STINKY'
      );
    }

    case 'NIGHT_HERBALIST': {
      if (state.phase !== 'NIGHT_HERBALIST' || actor.role !== 'herbalist') return state;
      const useHeal = Boolean(payload.useHeal) && state.herbalistHealAvailable;
      const poisonTargetId =
        typeof payload.poisonTargetId === 'number' && state.herbalistPoisonAvailable
          ? payload.poisonTargetId
          : null;
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: {
            ...state.currentNight,
            herbalistHealUsed: useHeal,
            herbalistPoisonTargetId: poisonTargetId,
          },
        },
        'NIGHT_HERBALIST'
      );
    }

    case 'NIGHT_DOG_SNIFF': {
      if (state.phase !== 'NIGHT_DOG' || actor.role !== 'shepherd_dog') return state;
      const targetId =
        typeof payload.targetId === 'number' ? payload.targetId : null;
      if (!targetId) return state;
      const target = state.players.find((p) => p.id === targetId);
      if (!target) return state;

      const isHypnotized = state.currentNight.hypnotizedTargetId === actor.id;
      if (isHypnotized) {
        return {
          ...state,
          onlineLastDogSniff: {
            night: state.day,
            targetId,
            result: 'hypnotized',
          },
          currentNight: { ...state.currentNight, dogInspectTargetId: targetId },
        };
      }

      const result: 'good' | 'greedy' = isDetectedAsGreedy(
        target.role,
        state.wolfAwakened
      )
        ? 'greedy'
        : 'good';

      return {
        ...state,
        dogInspections: [
          ...state.dogInspections,
          { night: state.day, targetId, result },
        ],
        onlineLastDogSniff: { night: state.day, targetId, result },
        currentNight: { ...state.currentNight, dogInspectTargetId: targetId },
      };
    }

    case 'NIGHT_DOG_DONE': {
      if (state.phase !== 'NIGHT_DOG' || actor.role !== 'shepherd_dog') return state;
      return advanceNightFromPhase(
        {
          ...state,
          onlineLastDogSniff: null,
        },
        'NIGHT_DOG'
      );
    }

    case 'NIGHT_OWL': {
      if (state.phase !== 'NIGHT_OWL' || actor.role !== 'owl') return state;
      const targetId =
        typeof payload.targetId === 'number' ? payload.targetId : null;
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: { ...state.currentNight, owlTargetId: targetId },
        },
        'NIGHT_OWL'
      );
    }

    case 'NIGHT_SCARECROW': {
      if (state.phase !== 'NIGHT_SCARECROW' || actor.role !== 'scarecrow') return state;
      const targetId =
        typeof payload.targetId === 'number' ? payload.targetId : null;
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: { ...state.currentNight, scarecrowTargetId: targetId },
        },
        'NIGHT_SCARECROW'
      );
    }

    case 'NIGHT_BELL': {
      if (state.phase !== 'NIGHT_BELL' || actor.role !== 'bell_sheep') return state;
      const ring = Boolean(payload.ring) && state.bellUsesRemaining > 0;
      return advanceNightFromPhase(
        {
          ...state,
          currentNight: { ...state.currentNight, bellRung: ring },
        },
        'NIGHT_BELL'
      );
    }

    case 'NIGHT_TWIN_SACRIFICE': {
      if (state.phase !== 'NIGHT_TWIN_SACRIFICE' || actor.role !== 'twin_sheep') {
        return state;
      }
      const sacrifice = Boolean(payload.sacrifice);
      const resolved = resolveNightPhase(state, sacrifice ? actor.id : null);
      return {
        ...resolved,
        onlineReadySeats: [],
      };
    }

    case 'DAWN_READY': {
      if (state.phase !== 'DAWN_ANNOUNCE') return state;
      const forceSkip = Boolean(payload.forceSkip);
      const readySet = new Set(state.onlineReadySeats ?? []);
      readySet.add(seatId);
      const nextReady = Array.from(readySet);

      const aliveHumanIds = state.players
        .filter((p) => p.isAlive && p.isHuman)
        .map((p) => p.id);
      const allConfirmed =
        forceSkip ||
        aliveHumanIds.length === 0 ||
        aliveHumanIds.every((id) => nextReady.includes(id));

      if (!allConfirmed) {
        return { ...state, onlineReadySeats: nextReady };
      }

      if (state.pendingTriggers.length > 0) {
        return resolvePendingOnlineAISteps({
          ...state,
          phase: 'PENDING_TRIGGER',
          onlineReadySeats: [],
        });
      }

      return {
        ...state,
        phase: 'DAY_DISCUSSION',
        speechOrder: buildDaySpeechOrder(state.players, state.forcedFirstSpeakerId),
        speechCursor: 0,
        forcedFirstSpeakerId: null,
        onlineReadySeats: [],
      };
    }

    case 'TRIGGER_ACTION': {
      if (state.phase !== 'PENDING_TRIGGER') return state;
      const currentTrigger = state.pendingTriggers[0];
      if (!currentTrigger || currentTrigger.actorId !== seatId) return state;

      const targetId =
        typeof payload.targetId === 'number' ? payload.targetId : null;
      const remaining = state.pendingTriggers.slice(1);
      const reason: EliminationReason =
        currentTrigger.type === 'iron_headbutt' ? 'iron_headbutt' : 'mud_pit';

      let updatedPlayers = state.players;
      let logText = `${actor.id}號 ${actor.name} 放棄發動出局技能。`;
      const extraTriggers = [...remaining];

      if (targetId) {
        const target = state.players.find((p) => p.id === targetId);
        if (target && target.isAlive) {
          updatedPlayers = state.players.map((p) =>
            p.id === target.id
              ? {
                  ...p,
                  isAlive: false,
                  eliminationReason: reason,
                  eliminatedDay: state.day,
                }
              : p
          );
          logText =
            currentTrigger.type === 'iron_headbutt'
              ? `${actor.id}號（大角公羊）發動「鐵頭功」，頂飛了 ${target.id}號 ${target.name}！`
              : `${actor.id}號（大胃王羊）趁亂拉著 ${target.id}號 ${target.name} 一起掉進泥巴坑！`;

          if (target.role === 'ram') {
            extraTriggers.push({
              type: 'iron_headbutt',
              actorId: target.id,
              sourcePhase: currentTrigger.sourcePhase,
            });
          } else if (target.role === 'glutton_sheep') {
            extraTriggers.push({
              type: 'mud_pit',
              actorId: target.id,
              sourcePhase: currentTrigger.sourcePhase,
            });
          }
        }
      }

      const wolfFlag = evaluateWolfAwakeningFlag(
        updatedPlayers,
        state.wolfAwakened,
        state.wolfAwakenPendingNotice
      );

      const nextState: GameState = {
        ...state,
        players: updatedPlayers,
        pendingTriggers: extraTriggers,
        wolfAwakenPendingNotice: wolfFlag,
        logs: [...state.logs, createLog(state.day, 'skill', logText)],
      };

      const victory = checkVictory(nextState);
      if (victory) {
        return {
          ...nextState,
          phase: 'GAME_OVER',
          victory,
          logs: [
            ...nextState.logs,
            createLog(nextState.day, 'end', `${victory.title} ${victory.reason}`),
          ],
        };
      }

      if (extraTriggers.length > 0) {
        return { ...nextState, phase: 'PENDING_TRIGGER' };
      }

      if (currentTrigger.sourcePhase === 'dawn') {
        return {
          ...nextState,
          phase: 'DAY_DISCUSSION',
          speechOrder: buildDaySpeechOrder(
            nextState.players,
            nextState.forcedFirstSpeakerId
          ),
          speechCursor: 0,
          forcedFirstSpeakerId: null,
        };
      }

      return transitionAfterOnlineVote(nextState);
    }

    case 'DAY_SPEECH': {
      if (state.phase !== 'DAY_DISCUSSION') return state;
      if (state.speechOrder[state.speechCursor] !== seatId) return state;

      const isSpatOn = state.spitSilencedIds.includes(seatId);
      const isSilenced = state.silencedByScarecrowId === seatId;
      const rawText = typeof payload.text === 'string' ? payload.text.trim() : '';
      const accusedId =
        typeof payload.accusedId === 'number' ? payload.accusedId : null;
      const claimedRole =
        typeof payload.claimedRole === 'string' && payload.claimedRole in ROLES
          ? (payload.claimedRole as RoleId)
          : undefined;

      const finalText = isSpatOn
        ? '呸呸呸！（昨晚偷襲羊駝被吐了一臉口水，今日只能這樣喊，也無法投票）'
        : isSilenced
        ? '（昨晚被稻草人嚇到說不出話，只能默默比手畫腳表達懷疑…）'
        : rawText || '我目前還在觀察大家的發言，先過麥。';

      const entry: SpeechEntry = {
        id: `${Date.now()}-${seatId}`,
        day: state.day,
        speakerId: actor.id,
        speakerName: actor.name,
        text: finalText.slice(0, 240),
        claimedRole: isSilenced || isSpatOn ? undefined : claimedRole,
        accusedId: isSilenced || isSpatOn ? null : accusedId,
      };

      const nextCursor = state.speechCursor + 1;
      const finishedDiscussion = nextCursor >= state.speechOrder.length;

      return {
        ...state,
        speeches: [...state.speeches, entry],
        speechCursor: nextCursor,
        phase: finishedDiscussion ? 'DAY_VOTING' : 'DAY_DISCUSSION',
        onlineVotes: finishedDiscussion ? {} : state.onlineVotes,
        votes: finishedDiscussion ? {} : state.votes,
      };
    }

    case 'DAY_SKILL': {
      if (state.phase !== 'DAY_DISCUSSION' || !actor.isAlive) return state;
      const skill = payload.skill;
      const targetId =
        typeof payload.targetId === 'number' ? payload.targetId : null;
      if (!targetId) return state;
      const target = state.players.find((p) => p.id === targetId && p.isAlive);
      if (!target || target.id === actor.id) return state;

      if (skill === 'shearer' && actor.role === 'shearer') {
        const targetIsGreedy = isGreedyRole(target.role);
        let updatedPlayers: Player[];
        let logMsg = '';
        let enterNightDirectly = false;

        if (targetIsGreedy) {
          updatedPlayers = state.players.map((p) =>
            p.id === target.id
              ? {
                  ...p,
                  isAlive: false,
                  eliminationReason: 'sheared_greedy' as const,
                  eliminatedDay: state.day,
                }
              : p
          );
          logMsg = `剪毛工（${actor.id}號）亮出大剪刀檢查 ${target.id}號 ${target.name}！剪下羊毛竟露出了貪吃草漬，${target.name} 羞愧光溜溜出局，直接進入黑夜！`;
          enterNightDirectly = true;
        } else {
          updatedPlayers = state.players.map((p) =>
            p.id === actor.id
              ? {
                  ...p,
                  isAlive: false,
                  eliminationReason: 'sheared_wrong_self' as const,
                  eliminatedDay: state.day,
                }
              : p
          );
          logMsg = `剪毛工（${actor.id}號）亮出大剪刀檢查 ${target.id}號 ${target.name}，結果對方竟是清白好羊！剪毛工理虧自行離開牧場。`;
        }

        const wolfFlag = evaluateWolfAwakeningFlag(
          updatedPlayers,
          state.wolfAwakened,
          state.wolfAwakenPendingNotice
        );
        const nextState: GameState = {
          ...state,
          players: updatedPlayers,
          wolfAwakenPendingNotice: wolfFlag,
          logs: [...state.logs, createLog(state.day, 'skill', logMsg)],
        };

        const victory = checkVictory(nextState);
        if (victory) {
          return {
            ...nextState,
            phase: 'GAME_OVER',
            victory,
            logs: [
              ...nextState.logs,
              createLog(nextState.day, 'end', `${victory.title} ${victory.reason}`),
            ],
          };
        }
        return enterNightDirectly ? enterNextNightState(nextState) : nextState;
      }

      if (skill === 'loud_sheep' && actor.role === 'loud_sheep') {
        const updatedPlayers = state.players.map((p) => {
          if (p.id === actor.id) {
            return {
              ...p,
              isAlive: false,
              eliminationReason: 'loud_scream_self' as const,
              eliminatedDay: state.day,
            };
          }
          if (p.id === target.id) {
            return {
              ...p,
              isAlive: false,
              eliminationReason: 'loud_scream_target' as const,
              eliminatedDay: state.day,
            };
          }
          return p;
        });

        const logMsg = `大嗓門羊（${actor.id}號）突然大聲咩叫自爆，打斷所有發言並把 ${target.id}號 ${target.name} 嚇跑出局！牧場立刻進入黑夜！`;
        const wolfFlag = evaluateWolfAwakeningFlag(
          updatedPlayers,
          state.wolfAwakened,
          state.wolfAwakenPendingNotice
        );
        const nextState: GameState = {
          ...state,
          players: updatedPlayers,
          wolfAwakenPendingNotice: wolfFlag,
          logs: [...state.logs, createLog(state.day, 'skill', logMsg)],
        };

        const victory = checkVictory(nextState);
        if (victory) {
          return {
            ...nextState,
            phase: 'GAME_OVER',
            victory,
            logs: [
              ...nextState.logs,
              createLog(nextState.day, 'end', `${victory.title} ${victory.reason}`),
            ],
          };
        }
        return enterNextNightState(nextState);
      }

      return state;
    }

    case 'DAY_VOTE': {
      if (state.phase !== 'DAY_VOTING') return state;
      if (
        !actor.isAlive ||
        !actor.hasVote ||
        state.spitSilencedIds.includes(actor.id)
      ) {
        return state;
      }

      const targetId =
        typeof payload.targetId === 'number' ? payload.targetId : null;
      const nextVotes = { ...(state.onlineVotes ?? {}), [seatId]: targetId };

      const eligibleHumans = state.players.filter(
        (p) =>
          p.isHuman &&
          p.isAlive &&
          p.hasVote &&
          !state.spitSilencedIds.includes(p.id)
      );

      const allHumansVoted = eligibleHumans.every((p) =>
        Object.prototype.hasOwnProperty.call(nextVotes, p.id)
      );

      if (!allHumansVoted) {
        return { ...state, onlineVotes: nextVotes };
      }

      const candidates = state.voteTieCandidates
        ? state.players.filter((p) => state.voteTieCandidates!.includes(p.id))
        : state.players.filter((p) => p.isAlive);

      const allVotes: Record<number, number | null> = { ...nextVotes };
      state.players.forEach((p) => {
        if (
          !p.isHuman &&
          p.isAlive &&
          p.hasVote &&
          !state.spitSilencedIds.includes(p.id)
        ) {
          allVotes[p.id] = decideAIVote(state, p, candidates);
        }
      });

      return finalizeOnlineVoteTally(state, allVotes);
    }

    case 'SCAPEGOAT_DECISION': {
      if (state.phase !== 'DAY_SCAPEGOAT_DECISION' || actor.role !== 'scapegoat') {
        return state;
      }
      const sacrifice = Boolean(payload.sacrifice);
      const firstSpeakerId =
        typeof payload.firstSpeakerId === 'number'
          ? payload.firstSpeakerId
          : null;

      if (!sacrifice) {
        if (state.pendingVoteOutcome) {
          return applyOnlineVoteOutcome(state, state.votes, state.pendingVoteOutcome);
        }
        return transitionAfterOnlineVote(state);
      }

      const updatedPlayers = state.players.map((p) =>
        p.id === actor.id
          ? {
              ...p,
              isAlive: false,
              eliminationReason: 'scapegoat_sacrifice' as const,
              eliminatedDay: state.day,
            }
          : p
      );
      const speaker = firstSpeakerId
        ? updatedPlayers.find((p) => p.id === firstSpeakerId)
        : null;
      const sacrificeMsg = `替罪羔羊（${actor.id}號 ${actor.name}）挺身而出大喊：「都是我吃的！」主動代替大家被關進柵欄，指定明早由 ${
        speaker ? `${speaker.id}號 ${speaker.name}` : '順時針首位'
      } 優先發言，且今晚貪吃羊受義氣感動無法偷吃！`;

      const nextState: GameState = {
        ...state,
        players: updatedPlayers,
        votes: {},
        onlineVotes: {},
        voteTieCandidates: null,
        pendingVoteOutcome: null,
        greedyBlockedTonight: true,
        forcedFirstSpeakerId: firstSpeakerId,
        logs: [...state.logs, createLog(state.day, 'skill', sacrificeMsg)],
      };

      return transitionAfterOnlineVote(nextState);
    }

    case 'RUMINATING_SPIT': {
      if (
        state.phase !== 'DAY_RUMINATING_SPIT' ||
        actor.role !== 'ruminating_sheep'
      ) {
        return state;
      }
      const targetId =
        typeof payload.targetId === 'number' ? payload.targetId : null;
      let nextState = state;

      if (targetId) {
        const target = state.players.find((p) => p.id === targetId && p.isAlive);
        if (target) {
          const updatedPlayers = state.players.map((p) =>
            p.id === target.id
              ? {
                  ...p,
                  isAlive: false,
                  eliminationReason: 'ruminating_scapegoat' as const,
                  eliminatedDay: state.day,
                }
              : p
          );
          const wolfFlag = evaluateWolfAwakeningFlag(
            updatedPlayers,
            state.wolfAwakened,
            state.wolfAwakenPendingNotice
          );
          nextState = {
            ...state,
            players: updatedPlayers,
            ruminatingUsed: true,
            ruminatingCudPending: false,
            wolfAwakenPendingNotice: wolfFlag,
            logs: [
              ...state.logs,
              createLog(
                state.day,
                'skill',
                `投票結束的瞬間，暗處傳來一聲輕呸！反芻羊吐出昨晚含在嘴裡的草渣，${target.id}號 ${target.name} 滿身草渣直接頂罪出局！`
              ),
            ],
          };
        }
      } else {
        nextState = {
          ...state,
          ruminatingCudPending: false,
          logs: [
            ...state.logs,
            createLog(state.day, 'skill', '反芻羊選擇吞下草渣，本局仍保留延遲頂罪機會。'),
          ],
        };
      }

      return enterNextNightState(nextState);
    }

    default:
      return state;
  }
}

export function resolvePendingOnlineAISteps(initialState: GameState): GameState {
  let cursor = initialState;
  let guard = 0;

  while (guard < 12) {
    guard++;

    if (cursor.phase === 'PENDING_TRIGGER') {
      const trigger = cursor.pendingTriggers[0];
      if (!trigger) break;
      const actor = cursor.players.find((p) => p.id === trigger.actorId);
      if (!actor || actor.isHuman) break;

      const targetId = decideAITriggerTarget(cursor, trigger);
      cursor = applyOnlineAction(cursor, {
        actionId: `ai_trigger_${guard}`,
        roomId: 'AAAAAA',
        hostUid: 'ai',
        senderUid: 'ai',
        seatId: actor.id,
        day: cursor.day,
        phase: 'PENDING_TRIGGER',
        actionType: 'TRIGGER_ACTION',
        payload: { targetId },
        processed: true,
      });
      continue;
    }

    if (cursor.phase === 'DAY_SCAPEGOAT_DECISION') {
      const scapegoat = cursor.players.find(
        (p) => p.isAlive && p.role === 'scapegoat'
      );
      if (!scapegoat || scapegoat.isHuman) break;
      const decision = computeAIScapegoatDecision(cursor);
      cursor = applyOnlineAction(cursor, {
        actionId: `ai_scapegoat_${guard}`,
        roomId: 'AAAAAA',
        hostUid: 'ai',
        senderUid: 'ai',
        seatId: scapegoat.id,
        day: cursor.day,
        phase: 'DAY_SCAPEGOAT_DECISION',
        actionType: 'SCAPEGOAT_DECISION',
        payload: {
          sacrifice: decision.intervene,
          firstSpeakerId: decision.firstSpeakerId,
        },
        processed: true,
      });
      continue;
    }

    if (cursor.phase === 'DAY_RUMINATING_SPIT') {
      const ruminating = cursor.players.find(
        (p) => p.isAlive && p.role === 'ruminating_sheep'
      );
      if (!ruminating || ruminating.isHuman) break;
      const targetId = computeAIRuminatingSpitTarget(cursor);
      cursor = applyOnlineAction(cursor, {
        actionId: `ai_ruminating_${guard}`,
        roomId: 'AAAAAA',
        hostUid: 'ai',
        senderUid: 'ai',
        seatId: ruminating.id,
        day: cursor.day,
        phase: 'DAY_RUMINATING_SPIT',
        actionType: 'RUMINATING_SPIT',
        payload: { targetId },
        processed: true,
      });
      continue;
    }

    break;
  }

  return cursor;
}
