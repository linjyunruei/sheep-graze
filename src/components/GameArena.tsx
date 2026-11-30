import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Droplets,
  Eye,
  EyeOff,
  Flame,
  FlaskConical,
  Footprints,
  HeartHandshake,
  Lock,
  Megaphone,
  MessageSquare,
  Moon,
  Scissors,
  Shield,
  SkipForward,
  Sparkles,
  Sprout,
  Sun,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
} from 'lucide-react';
import { ROLES } from '../data/roles';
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
  generateAISpeech,
  getActiveNightGreedyPack,
  getHumanPlayer,
  getNextSoloNightPhase,
  isDetectedAsGreedy,
  isGreedyRole,
  resolveNightPhase,
} from '../engine/gameLogic';
import {
  advanceOnlineAINightStep,
  applyOnlineAction,
  canOnlineSeatActInPhase,
  fastForwardOnlineAINight,
  isOnlineNightPhaseControlledByHuman,
  resolvePendingOnlineAISteps,
} from '../engine/onlineActionProcessor';
import {
  EliminationReason,
  GamePhase,
  GameState,
  PendingTrigger,
  PendingVoteOutcome,
  Player,
  RoleId,
  SpeechEntry,
} from '../types/game';
import { GameActionType } from '../types/online';
import { soundFX } from '../utils/sound';
import { PlayerSeatCard } from './PlayerSeatCard';
import { RoleArtwork } from './RoleArtwork';

export interface OnlineArenaContext {
  roomCode: string;
  hostUid: string;
  myUid: string;
  mySeatId: number;
  isRoomHost: boolean;
  onSubmitAction: (
    actionType: GameActionType,
    payload?: Record<string, unknown>
  ) => Promise<void>;
  onHostCommitState: (nextState: GameState) => Promise<void>;
}

interface GameArenaProps {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState | null>>;
  isAdminAuthed: boolean;
  godViewEnabled: boolean;
  onOpenAdminLogin: () => void;
  onToggleGodView: () => void;
  onRestartSameConfig: () => void;
  onReturnLobby: () => void;
  onlineContext?: OnlineArenaContext;
}

const NIGHT_PHASES: GamePhase[] = [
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

export const GameArena: React.FC<GameArenaProps> = ({
  gameState,
  setGameState,
  isAdminAuthed,
  godViewEnabled,
  onOpenAdminLogin,
  onToggleGodView,
  onRestartSameConfig,
  onReturnLobby,
  onlineContext,
}) => {
  const [selectedTargetId, setSelectedTargetId] = useState<number | null>(null);
  const [poisonTargetId, setPoisonTargetId] = useState<number | null>(null);
  const [useHealChoice, setUseHealChoice] = useState<boolean>(false);
  const [ruminatingHoldChoice, setRuminatingHoldChoice] = useState<boolean>(false);
  const [scapegoatSpeakerId, setScapegoatSpeakerId] = useState<number | ''>('');
  const [dogSniffFeedback, setDogSniffFeedback] = useState<{
    targetId: number;
    result: 'good' | 'greedy' | 'hypnotized';
  } | null>(null);
  const [peekOwnRole, setPeekOwnRole] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(soundFX.muted);
  const [backdropError, setBackdropError] = useState<boolean>(false);

  // Speech & Daytime Action states
  const [speechText, setSpeechText] = useState<string>('');
  const [speechAccusedId, setSpeechAccusedId] = useState<number | ''>('');
  const [speechClaimRole, setSpeechClaimRole] = useState<RoleId | ''>('');
  const [autoSpeaking, setAutoSpeaking] = useState<boolean>(false);
  const [daySkillMode, setDaySkillMode] = useState<'none' | 'shearer' | 'loud_sheep'>('none');

  // Vote summary state
  const [lastVoteSummary, setLastVoteSummary] = useState<{
    tally: Record<number, number>;
    details: Array<{ voterName: string; targetName: string | null }>;
    outcomeText: string;
  } | null>(null);

  const speechContainerRef = useRef<HTMLDivElement | null>(null);

  const isNight = NIGHT_PHASES.includes(gameState.phase);
  const isPassPlay = gameState.config.mode === 'pass_and_play';
  const isOnline = gameState.config.mode === 'online' && Boolean(onlineContext);
  const isRoomHost = Boolean(isOnline && onlineContext?.isRoomHost);
  const humanPlayer = isOnline
    ? gameState.players.find((p) => p.id === onlineContext?.mySeatId)
    : getHumanPlayer(gameState);

  const dispatchOnlineAction = (
    actionType: GameActionType,
    payload: Record<string, unknown> = {}
  ) => {
    if (!onlineContext) return;
    if (onlineContext.isRoomHost) {
      const next = applyOnlineAction(gameState, {
        actionId: `host_${Date.now()}`,
        roomId: onlineContext.roomCode,
        hostUid: onlineContext.hostUid,
        senderUid: onlineContext.myUid,
        seatId: onlineContext.mySeatId,
        day: gameState.day,
        phase: gameState.phase,
        actionType,
        payload,
        processed: true,
      });
      void onlineContext.onHostCommitState(next);
    } else {
      void onlineContext.onSubmitAction(actionType, payload);
    }
  };

  const alivePlayers = useMemo(
    () => gameState.players.filter((p) => p.isAlive),
    [gameState.players]
  );

  const activeGreedyPack = useMemo(
    () => getActiveNightGreedyPack(gameState.players, gameState.wolfAwakened),
    [gameState.players, gameState.wolfAwakened]
  );

  const getDisplayRole = (player: Player): RoleId => {
    if (godViewEnabled || gameState.phase === 'GAME_OVER') return player.role;
    if (player.role === 'wolf_in_sheep_clothing' && !gameState.wolfAwakened) {
      return 'normal_sheep';
    }
    return player.role;
  };

  useEffect(() => {
    setSelectedTargetId(null);
    setPoisonTargetId(null);
    setUseHealChoice(false);
    setRuminatingHoldChoice(false);
    setScapegoatSpeakerId('');
    setDogSniffFeedback(null);
    setDaySkillMode('none');
  }, [gameState.phase, gameState.passPlayCursor, gameState.day]);

  useEffect(() => {
    if (speechContainerRef.current) {
      speechContainerRef.current.scrollTop = speechContainerRef.current.scrollHeight;
    }
  }, [gameState.speeches.length]);

  const toggleMute = () => {
    soundFX.muted = !muted;
    setMuted(!muted);
  };

  const enterNextNightSeed = (base: GameState): GameState => {
    soundFX.nightFall();
    const seed: GameState = {
      ...base,
      day: base.day + 1,
      currentNight: createEmptyNight(),
      nightDeaths: [],
      votes: {},
      voteTieCandidates: null,
      pendingVoteOutcome: null,
      cursedByOwlId: null,
      silencedByScarecrowId: null,
      spitSilencedIds: [],
      passPlayCurtainOpen: false,
      wolfAwakenPendingNotice: evaluateWolfAwakeningFlag(
        base.players,
        base.wolfAwakened,
        base.wolfAwakenPendingNotice
      ),
    };
    return {
      ...seed,
      phase: getNextSoloNightPhase(seed),
    };
  };

  const transitionAfterDayVoting = (base: GameState): GameState => {
    const victory = checkVictory(base);
    if (victory) {
      soundFX.victory(victory.winner === 'good');
      return {
        ...base,
        victory,
        phase: 'GAME_OVER',
        logs: [
          ...base.logs,
          createLog(base.day, 'end', `${victory.title} ${victory.reason}`),
        ],
      };
    }

    const ruminatingAlive = base.players.some(
      (p) => p.isAlive && p.role === 'ruminating_sheep'
    );
    if (base.ruminatingCudPending && ruminatingAlive) {
      return {
        ...base,
        phase: 'DAY_RUMINATING_SPIT',
        passPlayCurtainOpen: false,
      };
    }

    return enterNextNightSeed({ ...base, ruminatingCudPending: false });
  };

  // Helper to advance from Role Reveal to Night 1
  const enterFirstNight = () => {
    soundFX.nightFall();
    if (isOnline) {
      dispatchOnlineAction('ROLE_REVEAL_READY');
      return;
    }
    setGameState((prev) => {
      if (!prev) return prev;
      const nextPhase = getNextSoloNightPhase(prev);
      return {
        ...prev,
        phase: nextPhase,
        currentNight: createEmptyNight(),
        passPlayCurtainOpen: false,
      };
    });
  };

  const advanceOrResolveNight = (
    updatedState: GameState,
    justFinished: GamePhase,
    twinSacrificeActorId?: number | null
  ): GameState => {
    const nextPhase = getNextSoloNightPhase(updatedState, justFinished);
    if (nextPhase === 'DAWN_ANNOUNCE') {
      soundFX.dawnBreak();
      return resolveNightPhase(updatedState, twinSacrificeActorId);
    }
    return { ...updatedState, phase: nextPhase, passPlayCurtainOpen: false };
  };

  // --- Solo AI Night Manual Confirmation (lets player read every night step) ---
  const applySingleAINightStep = (state: GameState): GameState => {
    switch (state.phase) {
      case 'NIGHT_WOLF_AWAKEN': {
        return advanceOrResolveNight(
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
        const targetId = computeAIHypnotistTarget(state);
        return advanceOrResolveNight(
          {
            ...state,
            currentNight: { ...state.currentNight, hypnotizedTargetId: targetId },
          },
          'NIGHT_HYPNOTIST'
        );
      }
      case 'NIGHT_MOWER': {
        const active = computeAIMowerDecision(state);
        return advanceOrResolveNight(
          {
            ...state,
            currentNight: { ...state.currentNight, mowerActive: active },
          },
          'NIGHT_MOWER'
        );
      }
      case 'NIGHT_GUARDIAN': {
        const targetId = computeAIGuardianTarget(state);
        return advanceOrResolveNight(
          {
            ...state,
            currentNight: { ...state.currentNight, guardianTargetId: targetId },
          },
          'NIGHT_GUARDIAN'
        );
      }
      case 'NIGHT_GREEDY': {
        if (state.greedyBlockedTonight) {
          return advanceOrResolveNight(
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
        return advanceOrResolveNight(
          {
            ...state,
            currentNight: {
              ...state.currentNight,
              greedyFinalTargetId: targetId,
              ruminatingHoldCud: holdCud,
            },
          },
          'NIGHT_GREEDY'
        );
      }
      case 'NIGHT_STINKY': {
        const targetId = computeAIStinkyTarget(state);
        return advanceOrResolveNight(
          {
            ...state,
            currentNight: { ...state.currentNight, stinkyTargetId: targetId },
          },
          'NIGHT_STINKY'
        );
      }
      case 'NIGHT_HERBALIST': {
        const action = computeAIHerbalistAction(
          state,
          state.currentNight.greedyFinalTargetId
        );
        return advanceOrResolveNight(
          {
            ...state,
            currentNight: {
              ...state.currentNight,
              herbalistHealUsed: action.useHeal,
              herbalistPoisonTargetId: action.poisonTargetId,
            },
          },
          'NIGHT_HERBALIST'
        );
      }
      case 'NIGHT_DOG': {
        const targetId = computeAIDogInspectTarget(state);
        return advanceOrResolveNight(
          {
            ...state,
            currentNight: { ...state.currentNight, dogInspectTargetId: targetId },
          },
          'NIGHT_DOG'
        );
      }
      case 'NIGHT_OWL': {
        const targetId = computeAIOwlTarget(state);
        return advanceOrResolveNight(
          {
            ...state,
            currentNight: { ...state.currentNight, owlTargetId: targetId },
          },
          'NIGHT_OWL'
        );
      }
      case 'NIGHT_SCARECROW': {
        const targetId = computeAIScarecrowTarget(state);
        return advanceOrResolveNight(
          {
            ...state,
            currentNight: { ...state.currentNight, scarecrowTargetId: targetId },
          },
          'NIGHT_SCARECROW'
        );
      }
      case 'NIGHT_BELL': {
        const bellRung = computeAIBellDecision(state);
        return advanceOrResolveNight(
          {
            ...state,
            currentNight: { ...state.currentNight, bellRung },
          },
          'NIGHT_BELL'
        );
      }
      case 'NIGHT_TWIN_SACRIFICE': {
        const victimId = state.currentNight.greedyFinalTargetId;
        const otherTwin = state.players.find(
          (p) => p.isAlive && p.role === 'twin_sheep' && p.id !== victimId
        );
        const shouldSave = otherTwin ? Math.random() < 0.55 : false;
        soundFX.dawnBreak();
        return resolveNightPhase(
          state,
          shouldSave && otherTwin ? otherTwin.id : null
        );
      }
      default:
        return state;
    }
  };

  const isCurrentPhaseHumanTurn = (state: GameState): boolean => {
    const human = getHumanPlayer(state);
    if (!human || !human.isAlive) return false;
    const pack = getActiveNightGreedyPack(state.players, state.wolfAwakened);
    switch (state.phase) {
      case 'NIGHT_WOLF_AWAKEN':
        return human.role === 'wolf_in_sheep_clothing';
      case 'NIGHT_HYPNOTIST':
        return human.role === 'hypnotic_sheep';
      case 'NIGHT_MOWER':
        return human.role === 'mower_goat';
      case 'NIGHT_GUARDIAN':
        return human.role === 'guardian';
      case 'NIGHT_GREEDY':
        return !state.greedyBlockedTonight && pack.some((p) => p.id === human.id);
      case 'NIGHT_STINKY':
        return human.role === 'stinky_sheep';
      case 'NIGHT_HERBALIST':
        return human.role === 'herbalist';
      case 'NIGHT_DOG':
        return human.role === 'shepherd_dog';
      case 'NIGHT_OWL':
        return human.role === 'owl';
      case 'NIGHT_SCARECROW':
        return human.role === 'scarecrow';
      case 'NIGHT_BELL':
        return human.role === 'bell_sheep';
      case 'NIGHT_TWIN_SACRIFICE': {
        const victimId = state.currentNight.greedyFinalTargetId;
        return human.role === 'twin_sheep' && human.id !== victimId;
      }
      default:
        return false;
    }
  };

  const handleConfirmAINightStep = () => {
    soundFX.click();
    if (isOnline) {
      if (isRoomHost && onlineContext && !isOnlineNightPhaseControlledByHuman(gameState)) {
        void onlineContext.onHostCommitState(advanceOnlineAINightStep(gameState));
      }
      return;
    }
    setGameState((prev) => {
      if (!prev || isCurrentPhaseHumanTurn(prev)) return prev;
      return applySingleAINightStep(prev);
    });
  };

  const handleFastForwardAINight = () => {
    soundFX.click();
    if (isOnline) {
      if (isRoomHost && onlineContext) {
        void onlineContext.onHostCommitState(fastForwardOnlineAINight(gameState));
      }
      return;
    }
    setGameState((prev) => {
      if (!prev) return prev;
      let cursor = prev;
      let guard = 0;
      while (
        NIGHT_PHASES.includes(cursor.phase) &&
        !isCurrentPhaseHumanTurn(cursor) &&
        guard < 16
      ) {
        cursor = applySingleAINightStep(cursor);
        guard++;
      }
      return cursor;
    });
  };

  // Auto-speak timer for AI speakers
  useEffect(() => {
    if (
      !autoSpeaking ||
      gameState.phase !== 'DAY_DISCUSSION' ||
      isPassPlay ||
      (isOnline && !isRoomHost)
    ) {
      return;
    }
    const currentSpeakerId = gameState.speechOrder[gameState.speechCursor];
    const currentSpeaker = gameState.players.find((p) => p.id === currentSpeakerId);
    if (!currentSpeaker || currentSpeaker.isHuman) {
      setAutoSpeaking(false);
      return;
    }
    const timer = window.setTimeout(() => {
      handleNextAISpeech();
    }, 650);
    return () => window.clearTimeout(timer);
  });

  // --- Human / Pass&Play / Online Night Action Handlers ---
  const submitWolfAwaken = () => {
    soundFX.click();
    if (isOnline) {
      dispatchOnlineAction('WOLF_AWAKEN_ACK');
      return;
    }
    setGameState((prev) =>
      prev
        ? advanceOrResolveNight(
            {
              ...prev,
              wolfAwakened: true,
              wolfAwakenPendingNotice: false,
              logs: [
                ...prev.logs,
                createLog(
                  prev.day,
                  'night',
                  '暗夜裡似乎有一隻潛伏已久的小羊被主持人悄悄拍醒，正式覺醒加入偷吃集團！'
                ),
              ],
            },
            'NIGHT_WOLF_AWAKEN'
          )
        : prev
    );
  };

  const submitHypnotistAction = (targetId: number | null) => {
    soundFX.click();
    if (isOnline) {
      dispatchOnlineAction('NIGHT_HYPNOTIST', { targetId });
      return;
    }
    setGameState((prev) =>
      prev
        ? advanceOrResolveNight(
            {
              ...prev,
              currentNight: { ...prev.currentNight, hypnotizedTargetId: targetId },
            },
            'NIGHT_HYPNOTIST'
          )
        : prev
    );
  };

  const submitMowerAction = (active: boolean) => {
    soundFX.click();
    if (isOnline) {
      dispatchOnlineAction('NIGHT_MOWER', { activate: active });
      return;
    }
    setGameState((prev) =>
      prev
        ? advanceOrResolveNight(
            {
              ...prev,
              currentNight: { ...prev.currentNight, mowerActive: active },
            },
            'NIGHT_MOWER'
          )
        : prev
    );
  };

  const submitGuardianAction = (targetId: number | null) => {
    soundFX.click();
    if (isOnline) {
      dispatchOnlineAction('NIGHT_GUARDIAN', { targetId });
      return;
    }
    setGameState((prev) =>
      prev
        ? advanceOrResolveNight(
            {
              ...prev,
              currentNight: { ...prev.currentNight, guardianTargetId: targetId },
            },
            'NIGHT_GUARDIAN'
          )
        : prev
    );
  };

  const submitGreedyAction = (targetId: number | null, holdCud = false) => {
    soundFX.click();
    if (isOnline) {
      dispatchOnlineAction('NIGHT_GREEDY', { targetId, holdCud });
      return;
    }
    setGameState((prev) =>
      prev
        ? advanceOrResolveNight(
            {
              ...prev,
              currentNight: {
                ...prev.currentNight,
                greedyFinalTargetId: holdCud ? null : targetId,
                ruminatingHoldCud: holdCud,
              },
            },
            'NIGHT_GREEDY'
          )
        : prev
    );
  };

  const submitStinkyAction = (targetId: number | null) => {
    soundFX.click();
    if (isOnline) {
      dispatchOnlineAction('NIGHT_STINKY', { targetId });
      return;
    }
    setGameState((prev) =>
      prev
        ? advanceOrResolveNight(
            {
              ...prev,
              currentNight: { ...prev.currentNight, stinkyTargetId: targetId },
            },
            'NIGHT_STINKY'
          )
        : prev
    );
  };

  const submitHerbalistAction = () => {
    soundFX.click();
    if (isOnline) {
      dispatchOnlineAction('NIGHT_HERBALIST', {
        useHeal: useHealChoice,
        poisonTargetId,
      });
      return;
    }
    setGameState((prev) =>
      prev
        ? advanceOrResolveNight(
            {
              ...prev,
              currentNight: {
                ...prev.currentNight,
                herbalistHealUsed: useHealChoice,
                herbalistPoisonTargetId: poisonTargetId,
              },
            },
            'NIGHT_HERBALIST'
          )
        : prev
    );
  };

  const triggerDogSniff = (targetId: number) => {
    if (isOnline) {
      soundFX.click();
      dispatchOnlineAction('NIGHT_DOG_SNIFF', { targetId });
      return;
    }
    const target = gameState.players.find((p) => p.id === targetId);
    if (!target) return;
    const dog = gameState.players.find((p) => p.isAlive && p.role === 'shepherd_dog');
    const isDogHypnotized = Boolean(
      dog && gameState.currentNight.hypnotizedTargetId === dog.id
    );

    if (isDogHypnotized) {
      soundFX.click();
      setDogSniffFeedback({ targetId, result: 'hypnotized' });
      setGameState((prev) =>
        prev
          ? {
              ...prev,
              currentNight: { ...prev.currentNight, dogInspectTargetId: null },
            }
          : prev
      );
      return;
    }

    // 擦嘴羊與未覺醒的披著羊皮的狼會被判定為好羊
    const result = isDetectedAsGreedy(target.role, gameState.wolfAwakened)
      ? 'greedy'
      : 'good';
    soundFX.sniffResult(result === 'greedy');
    setDogSniffFeedback({ targetId, result });

    setGameState((prev) => {
      if (!prev) return prev;
      const already = prev.dogInspections.some(
        (i) => i.night === prev.day && i.targetId === targetId
      );
      return {
        ...prev,
        currentNight: { ...prev.currentNight, dogInspectTargetId: targetId },
        dogInspections: already
          ? prev.dogInspections
          : [...prev.dogInspections, { night: prev.day, targetId, result }],
      };
    });
  };

  const finishDogStep = () => {
    soundFX.click();
    if (isOnline) {
      dispatchOnlineAction('NIGHT_DOG_DONE');
      return;
    }
    setGameState((prev) =>
      prev ? advanceOrResolveNight(prev, 'NIGHT_DOG') : prev
    );
  };

  const submitOwlAction = (targetId: number | null) => {
    soundFX.click();
    if (isOnline) {
      dispatchOnlineAction('NIGHT_OWL', { targetId });
      return;
    }
    setGameState((prev) =>
      prev
        ? advanceOrResolveNight(
            {
              ...prev,
              currentNight: { ...prev.currentNight, owlTargetId: targetId },
            },
            'NIGHT_OWL'
          )
        : prev
    );
  };

  const submitScarecrowAction = (targetId: number | null) => {
    soundFX.click();
    if (isOnline) {
      dispatchOnlineAction('NIGHT_SCARECROW', { targetId });
      return;
    }
    setGameState((prev) =>
      prev
        ? advanceOrResolveNight(
            {
              ...prev,
              currentNight: { ...prev.currentNight, scarecrowTargetId: targetId },
            },
            'NIGHT_SCARECROW'
          )
        : prev
    );
  };

  const submitBellAction = (ring: boolean) => {
    soundFX.click();
    if (isOnline) {
      dispatchOnlineAction('NIGHT_BELL', { ring });
      return;
    }
    setGameState((prev) =>
      prev
        ? advanceOrResolveNight(
            {
              ...prev,
              currentNight: { ...prev.currentNight, bellRung: ring },
            },
            'NIGHT_BELL'
          )
        : prev
    );
  };

  const submitTwinSacrifice = (sacrificeActorId: number | null) => {
    soundFX.dawnBreak();
    if (isOnline) {
      dispatchOnlineAction('NIGHT_TWIN_SACRIFICE', {
        sacrifice: sacrificeActorId !== null,
      });
      return;
    }
    setGameState((prev) =>
      prev ? resolveNightPhase(prev, sacrificeActorId) : prev
    );
  };

  // --- Dawn -> Triggers or Day Discussion ---
  const proceedFromDawn = (forceSkip = false) => {
    soundFX.click();
    setLastVoteSummary(null);
    if (isOnline) {
      dispatchOnlineAction('DAWN_READY', { forceSkip });
      return;
    }
    setGameState((prev) => {
      if (!prev) return prev;
      if (prev.pendingTriggers.length > 0) {
        return { ...prev, phase: 'PENDING_TRIGGER' };
      }
      const victory = checkVictory(prev);
      if (victory) {
        soundFX.victory(victory.winner === 'good');
        return {
          ...prev,
          victory,
          phase: 'GAME_OVER',
          logs: [...prev.logs, createLog(prev.day, 'end', `${victory.title} ${victory.reason}`)],
        };
      }
      const order = buildDaySpeechOrder(prev.players, prev.forcedFirstSpeakerId);
      return {
        ...prev,
        phase: 'DAY_DISCUSSION',
        speechOrder: order,
        speechCursor: 0,
        forcedFirstSpeakerId: null,
      };
    });
  };

  // --- Pending Trigger Resolution ---
  const resolveTrigger = (targetId: number | null) => {
    const activeTrigger = gameState.pendingTriggers[0];
    if (!activeTrigger) return;
    soundFX.alert();
    if (isOnline) {
      dispatchOnlineAction('TRIGGER_ACTION', { targetId });
      return;
    }

    setGameState((prev) => {
      if (!prev) return prev;
      const actor = prev.players.find((p) => p.id === activeTrigger.actorId);
      const target = targetId
        ? prev.players.find((p) => p.id === targetId && p.isAlive)
        : undefined;

      const reason: EliminationReason =
        activeTrigger.type === 'iron_headbutt' ? 'iron_headbutt' : 'mud_pit';
      const updatedPlayers = prev.players.map((p) =>
        target && p.id === target.id
          ? {
              ...p,
              isAlive: false,
              eliminationReason: reason,
              eliminatedDay: prev.day,
            }
          : p
      );

      const logText = target
        ? activeTrigger.type === 'iron_headbutt'
          ? `${actor?.id}號 ${actor?.name}（大角公羊）發動「鐵頭功」，將 ${target.id}號 ${target.name} 頂出牧場！`
          : `${actor?.id}號 ${actor?.name}（大胃王羊）臨走前發動技能，將 ${target.id}號 ${target.name} 拉進泥巴坑出局！`
        : `${actor?.id}號 ${actor?.name} 放棄發動出局技能。`;

      const remainingTriggers = [...prev.pendingTriggers.slice(1)];

      if (target) {
        if (target.role === 'ram') {
          remainingTriggers.push({
            type: 'iron_headbutt',
            actorId: target.id,
            sourcePhase: activeTrigger.sourcePhase,
          });
        } else if (target.role === 'glutton_sheep') {
          remainingTriggers.push({
            type: 'mud_pit',
            actorId: target.id,
            sourcePhase: activeTrigger.sourcePhase,
          });
        }
      }

      const nextState: GameState = {
        ...prev,
        players: updatedPlayers,
        pendingTriggers: remainingTriggers,
        wolfAwakenPendingNotice: evaluateWolfAwakeningFlag(
          updatedPlayers,
          prev.wolfAwakened,
          prev.wolfAwakenPendingNotice
        ),
        logs: [...prev.logs, createLog(prev.day, 'skill', logText)],
      };

      if (remainingTriggers.length > 0) {
        return { ...nextState, phase: 'PENDING_TRIGGER' };
      }

      const victory = checkVictory(nextState);
      if (victory) {
        soundFX.victory(victory.winner === 'good');
        return {
          ...nextState,
          victory,
          phase: 'GAME_OVER',
          logs: [
            ...nextState.logs,
            createLog(prev.day, 'end', `${victory.title} ${victory.reason}`),
          ],
        };
      }

      if (activeTrigger.sourcePhase === 'dawn') {
        const order = buildDaySpeechOrder(
          nextState.players,
          nextState.forcedFirstSpeakerId
        );
        return {
          ...nextState,
          phase: 'DAY_DISCUSSION',
          speechOrder: order,
          speechCursor: 0,
          forcedFirstSpeakerId: null,
        };
      } else {
        return transitionAfterDayVoting(nextState);
      }
    });
  };

  const handleConfirmAITrigger = () => {
    if (isOnline) {
      if (isRoomHost) {
        setGameState((prev) => (prev ? resolvePendingOnlineAISteps(prev) : prev));
      }
      return;
    }
    const trigger = gameState.pendingTriggers[0];
    if (!trigger) return;
    const targetId = decideAITriggerTarget(gameState, trigger);
    resolveTrigger(targetId);
  };

  // --- Daytime Active Skills: 剪毛工 & 大嗓門羊 ---
  const executeShearerCut = (shearerId: number, targetId: number) => {
    soundFX.alert();
    setDaySkillMode('none');
    setSelectedTargetId(null);
    if (isOnline && shearerId === humanPlayer?.id) {
      dispatchOnlineAction('DAY_SKILL', { skill: 'shearer', targetId });
      return;
    }

    setGameState((prev) => {
      if (!prev) return prev;
      const shearer = prev.players.find((p) => p.id === shearerId);
      const target = prev.players.find((p) => p.id === targetId && p.isAlive);
      if (!shearer || !target) return prev;

      const targetIsGreedy = isGreedyRole(target.role);

      if (targetIsGreedy) {
        const updatedPlayers = prev.players.map((p) =>
          p.id === target.id
            ? {
                ...p,
                isAlive: false,
                eliminationReason: 'sheared_greedy' as const,
                eliminatedDay: prev.day,
              }
            : p
        );
        const logMsg = `【大剪刀檢查】剪毛工（${shearer.id}號 ${shearer.name}）剪開了 ${target.id}號 ${target.name} 的毛，發現滿身黃金草屑！${target.id}號光溜溜羞愧出局，直接進入黑夜！`;
        const nextState: GameState = {
          ...prev,
          players: updatedPlayers,
          ruminatingCudPending:
            target.role === 'ruminating_sheep' ? false : prev.ruminatingCudPending,
          logs: [...prev.logs, createLog(prev.day, 'skill', logMsg)],
        };

        const victory = checkVictory(nextState);
        if (victory) {
          soundFX.victory(victory.winner === 'good');
          return {
            ...nextState,
            victory,
            phase: 'GAME_OVER',
            logs: [...nextState.logs, createLog(prev.day, 'end', `${victory.title} ${victory.reason}`)],
          };
        }

        return enterNextNightSeed(nextState);
      } else {
        const updatedPlayers = prev.players.map((p) =>
          p.id === shearer.id
            ? {
                ...p,
                isAlive: false,
                eliminationReason: 'sheared_wrong_self' as const,
                eliminatedDay: prev.day,
              }
            : p
        );
        const logMsg = `【大剪刀檢查】剪毛工（${shearer.id}號 ${shearer.name}）誤剪了清白的 ${target.id}號 ${target.name}，剪毛工理虧自己離開牧場！`;
        const nextState: GameState = {
          ...prev,
          players: updatedPlayers,
          logs: [...prev.logs, createLog(prev.day, 'skill', logMsg)],
        };
        const victory = checkVictory(nextState);
        if (victory) {
          soundFX.victory(victory.winner === 'good');
          return {
            ...nextState,
            victory,
            phase: 'GAME_OVER',
            logs: [...nextState.logs, createLog(prev.day, 'end', `${victory.title} ${victory.reason}`)],
          };
        }
        return nextState;
      }
    });
  };

  const executeLoudSheepScream = (loudId: number, targetId: number) => {
    soundFX.alert();
    setDaySkillMode('none');
    setSelectedTargetId(null);
    if (isOnline && loudId === humanPlayer?.id) {
      dispatchOnlineAction('DAY_SKILL', { skill: 'loud_sheep', targetId });
      return;
    }

    setGameState((prev) => {
      if (!prev) return prev;
      const loud = prev.players.find((p) => p.id === loudId);
      const target = prev.players.find((p) => p.id === targetId && p.isAlive);
      if (!loud || !target) return prev;

      const updatedPlayers = prev.players.map((p) => {
        if (p.id === loud.id) {
          return {
            ...p,
            isAlive: false,
            eliminationReason: 'loud_scream_self' as const,
            eliminatedDay: prev.day,
          };
        }
        if (p.id === target.id) {
          return {
            ...p,
            isAlive: false,
            eliminationReason: 'loud_scream_target' as const,
            eliminatedDay: prev.day,
          };
        }
        return p;
      });

      const logMsg = `【大聲咩叫】${loud.id}號 ${loud.name}（大嗓門羊）突然發出震耳欲聾的咩叫打斷發言，將 ${target.id}號 ${target.name} 嚇跑出局並一同離場，立刻進入黑夜！`;
      const nextState: GameState = {
        ...prev,
        players: updatedPlayers,
        ruminatingCudPending:
          target.role === 'ruminating_sheep' ? false : prev.ruminatingCudPending,
        logs: [...prev.logs, createLog(prev.day, 'skill', logMsg)],
      };

      const victory = checkVictory(nextState);
      if (victory) {
        soundFX.victory(victory.winner === 'good');
        return {
          ...nextState,
          victory,
          phase: 'GAME_OVER',
          logs: [...nextState.logs, createLog(prev.day, 'end', `${victory.title} ${victory.reason}`)],
        };
      }

      return enterNextNightSeed(nextState);
    });
  };

  // --- Day Discussion Speech Handlers ---
  const applySpeechToState = (prev: GameState, entry: SpeechEntry): GameState => {
    const suspicion = { ...prev.aiSuspicion };
    const claimedDogs = [...prev.aiClaimedDogs];

    if (entry.claimedRole === 'shepherd_dog' && !claimedDogs.includes(entry.speakerId)) {
      claimedDogs.push(entry.speakerId);
    }
    if (entry.accusedId) {
      suspicion[entry.accusedId] = (suspicion[entry.accusedId] ?? 0) + 1.5;
    }
    if (entry.trustedId) {
      suspicion[entry.trustedId] = (suspicion[entry.trustedId] ?? 0) - 1;
    }

    const nextCursor = prev.speechCursor + 1;
    const onlineDone =
      prev.config.mode === 'online' && nextCursor >= prev.speechOrder.length;

    return {
      ...prev,
      speeches: [...prev.speeches, entry],
      speechCursor: nextCursor,
      aiSuspicion: suspicion,
      aiClaimedDogs: claimedDogs,
      phase: onlineDone ? 'DAY_VOTING' : prev.phase,
      onlineVotes: onlineDone ? {} : prev.onlineVotes,
      votes: onlineDone ? {} : prev.votes,
    };
  };

  const handleNextAISpeech = () => {
    if (isOnline && !isRoomHost) return;
    const speakerId = gameState.speechOrder[gameState.speechCursor];
    const speaker = gameState.players.find((p) => p.id === speakerId);
    if (!speaker || speaker.isHuman) return;

    // AI Shearer opportunistic daytime cut
    if (
      speaker.role === 'shearer' &&
      gameState.silencedByScarecrowId !== speaker.id &&
      !gameState.spitSilencedIds.includes(speaker.id) &&
      gameState.day >= 2
    ) {
      const suspects = alivePlayers
        .filter((p) => p.id !== speaker.id)
        .sort(
          (a, b) =>
            (gameState.aiSuspicion[b.id] ?? 0) - (gameState.aiSuspicion[a.id] ?? 0)
        );
      if (suspects[0] && (gameState.aiSuspicion[suspects[0].id] ?? 0) >= 4.5 && Math.random() < 0.55) {
        executeShearerCut(speaker.id, suspects[0].id);
        return;
      }
    }

    // AI Loud Sheep opportunistic scream when threatened
    if (
      speaker.role === 'loud_sheep' &&
      gameState.silencedByScarecrowId !== speaker.id &&
      !gameState.spitSilencedIds.includes(speaker.id) &&
      (gameState.aiSuspicion[speaker.id] ?? 0) >= 4.5 &&
      Math.random() < 0.65
    ) {
      const goodTargets = alivePlayers.filter((p) => !isGreedyRole(p.role));
      const target =
        goodTargets.find((p) => gameState.aiClaimedDogs.includes(p.id)) ||
        goodTargets[0];
      if (target) {
        executeLoudSheepScream(speaker.id, target.id);
        return;
      }
    }

    setGameState((prev) => {
      if (!prev || prev.phase !== 'DAY_DISCUSSION') return prev;
      const speech = generateAISpeech(prev, speaker);
      return applySpeechToState(prev, speech);
    });
  };

  const submitHumanSpeech = () => {
    if (!humanPlayer) return;
    soundFX.click();

    if (isOnline) {
      const accused = speechAccusedId ? Number(speechAccusedId) : null;
      dispatchOnlineAction('DAY_SPEECH', {
        text: speechText.trim(),
        accusedId: accused,
        claimedRole: speechClaimRole || undefined,
      });
      setSpeechText('');
      setSpeechAccusedId('');
      setSpeechClaimRole('');
      return;
    }

    const isSpatOn = gameState.spitSilencedIds.includes(humanPlayer.id);
    if (isSpatOn) {
      const entry: SpeechEntry = {
        id: `${gameState.day}-${humanPlayer.id}-${Date.now()}`,
        day: gameState.day,
        speakerId: humanPlayer.id,
        speakerName: humanPlayer.name,
        text: '呸呸呸！（昨晚對羊駝動手被吐了滿臉口水，只能不停呸呸呸...）',
      };
      setGameState((prev) => (prev ? applySpeechToState(prev, entry) : prev));
      return;
    }

    const isSilenced = gameState.silencedByScarecrowId === humanPlayer.id;
    if (isSilenced) {
      const entry: SpeechEntry = {
        id: `${gameState.day}-${humanPlayer.id}-${Date.now()}`,
        day: gameState.day,
        speakerId: humanPlayer.id,
        speakerName: humanPlayer.name,
        text: '（昨晚被牧場稻草人嚇到說不出話，只能比手畫腳表達清白...）',
      };
      setGameState((prev) => (prev ? applySpeechToState(prev, entry) : prev));
      return;
    }

    const accused = speechAccusedId ? Number(speechAccusedId) : null;
    const accusedPlayer = accused
      ? gameState.players.find((p) => p.id === accused)
      : null;

    let finalText = speechText.trim();
    if (!finalText) {
      if (speechClaimRole === 'shepherd_dog' && accusedPlayer) {
        finalText = `我是牧羊犬！查驗過 ${accusedPlayer.id}號 ${accusedPlayer.name}，牠的嘴角很可疑！`;
      } else if (accusedPlayer) {
        finalText = `我是好羊，今天我懷疑 ${accusedPlayer.id}號 ${accusedPlayer.name} 偷吃黃金嫩草！`;
      } else {
        finalText = `我是清白好羊，目前先聽大家發言再決定投票方向。`;
      }
    }

    const entry: SpeechEntry = {
      id: `${gameState.day}-${humanPlayer.id}-${Date.now()}`,
      day: gameState.day,
      speakerId: humanPlayer.id,
      speakerName: humanPlayer.name,
      text: finalText,
      claimedRole: speechClaimRole || undefined,
      accusedId: accused,
    };

    setSpeechText('');
    setSpeechAccusedId('');
    setSpeechClaimRole('');
    setGameState((prev) => (prev ? applySpeechToState(prev, entry) : prev));
  };

  const enterVotingPhase = () => {
    if (isOnline && !isRoomHost) return;
    soundFX.click();
    setLastVoteSummary(null);
    setGameState((prev) => {
      if (!prev) return prev;
      const voters = prev.players.filter(
        (p) => p.isAlive && p.hasVote && !prev.spitSilencedIds.includes(p.id)
      );
      return {
        ...prev,
        phase: 'DAY_VOTING',
        votes: {},
        onlineVotes: {},
        voteTieCandidates: null,
        pendingVoteOutcome: null,
        passPlayQueue: voters.map((v) => v.id),
        passPlayCursor: 0,
        passPlayCurtainOpen: false,
      };
    });
  };

  // --- Voting Tally & Resolution ---
  const applyVoteOutcome = (
    currentState: GameState,
    outcomeData: PendingVoteOutcome
  ) => {
    const { tally, details, topIds, maxVotes } = outcomeData;

    if (maxVotes === 0 || topIds.length > 1) {
      if (topIds.length > 1 && !currentState.voteTieCandidates) {
        const names = topIds
          .map((id) => {
            const p = currentState.players.find((pl) => pl.id === id);
            return p ? `${p.id}號 ${p.name}` : '';
          })
          .join('、');
        setLastVoteSummary({
          tally,
          details,
          outcomeText: `出現平票（${names} 各得 ${maxVotes} 票），請針對平票羊進行第二輪最終投票！`,
        });
        const voters = currentState.players.filter(
          (p) => p.isAlive && p.hasVote && !currentState.spitSilencedIds.includes(p.id)
        );
        setGameState({
          ...currentState,
          phase: 'DAY_VOTING',
          votes: {},
          voteTieCandidates: topIds,
          pendingVoteOutcome: null,
          passPlayQueue: voters.map((v) => v.id),
          passPlayCursor: 0,
          passPlayCurtainOpen: false,
          logs: [
            ...currentState.logs,
            createLog(
              currentState.day,
              'vote',
              `平票：${names} 各得 ${maxVotes} 票，進入加賽重投。`
            ),
          ],
        });
        return;
      }

      setLastVoteSummary({
        tally,
        details,
        outcomeText: '投票再次平手或全員棄權，今天沒有羊被關進柵欄！',
      });

      const nextState: GameState = {
        ...currentState,
        votes: {},
        voteTieCandidates: null,
        pendingVoteOutcome: null,
        logs: [
          ...currentState.logs,
          createLog(
            currentState.day,
            'vote',
            `第 ${currentState.day} 天投票平手，無人被關進柵欄。`
          ),
        ],
      };

      setGameState(transitionAfterDayVoting(nextState));
      return;
    }

    const exiledId = topIds[0];
    const exiledPlayer = currentState.players.find((p) => p.id === exiledId)!;

    // 呆萌綿羊翻牌保命
    if (exiledPlayer.role === 'dazed_sheep' && !exiledPlayer.revealedIdiot) {
      soundFX.alert();
      const updatedPlayers = currentState.players.map((p) =>
        p.id === exiledId ? { ...p, revealedIdiot: true, hasVote: false } : p
      );
      const outcome = `${exiledPlayer.id}號 ${exiledPlayer.name} 翻牌自證是「呆萌綿羊」（沒有牙齒吃草），免於出局但失去投票權！`;
      setLastVoteSummary({ tally, details, outcomeText: outcome });

      const nextState: GameState = {
        ...currentState,
        players: updatedPlayers,
        votes: {},
        voteTieCandidates: null,
        pendingVoteOutcome: null,
        logs: [...currentState.logs, createLog(currentState.day, 'vote', outcome)],
      };

      setGameState(transitionAfterDayVoting(nextState));
      return;
    }

    soundFX.alert();
    let updatedPlayers = currentState.players.map((p) =>
      p.id === exiledId
        ? {
            ...p,
            isAlive: false,
            eliminationReason: 'voted_out' as const,
            eliminatedDay: currentState.day,
          }
        : p
    );

    let outcome = `${exiledPlayer.id}號 ${exiledPlayer.name} 獲得最高票（${maxVotes} 票），被大家關進柵欄出局！`;
    const logsToAdd = [createLog(currentState.day, 'vote', outcome)];

    // 臭屁羊白天被投票趕出牧場 -> 被放臭屁的玩家一起被臭暈出局
    let stinkyVictim: Player | undefined;
    if (
      exiledPlayer.role === 'stinky_sheep' &&
      currentState.currentStinkyTargetId
    ) {
      stinkyVictim = updatedPlayers.find(
        (p) => p.id === currentState.currentStinkyTargetId && p.isAlive
      );
      if (stinkyVictim) {
        updatedPlayers = updatedPlayers.map((p) =>
          p.id === stinkyVictim!.id
            ? {
                ...p,
                isAlive: false,
                eliminationReason: 'stinky_faint' as const,
                eliminatedDay: currentState.day,
              }
            : p
        );
        const faintMsg = `臭屁羊發威！曾被放臭屁的 ${stinkyVictim.id}號 ${stinkyVictim.name} 被臭暈跟著一起出局！`;
        outcome += ` ${faintMsg}`;
        logsToAdd.push(createLog(currentState.day, 'skill', faintMsg));
      }
    }

    setLastVoteSummary({ tally, details, outcomeText: outcome });

    const pendingTriggers: PendingTrigger[] = [...currentState.pendingTriggers];
    [exiledPlayer, stinkyVictim].forEach((victim) => {
      if (!victim) return;
      if (victim.role === 'ram') {
        pendingTriggers.push({
          type: 'iron_headbutt',
          actorId: victim.id,
          sourcePhase: 'vote',
        });
      } else if (victim.role === 'glutton_sheep') {
        pendingTriggers.push({
          type: 'mud_pit',
          actorId: victim.id,
          sourcePhase: 'vote',
        });
      }
    });

    const updated: GameState = {
      ...currentState,
      players: updatedPlayers,
      votes: {},
      voteTieCandidates: null,
      pendingVoteOutcome: null,
      pendingTriggers,
      wolfAwakenPendingNotice: evaluateWolfAwakeningFlag(
        updatedPlayers,
        currentState.wolfAwakened,
        currentState.wolfAwakenPendingNotice
      ),
      logs: [...currentState.logs, ...logsToAdd],
    };

    if (pendingTriggers.length > 0) {
      setGameState({ ...updated, phase: 'PENDING_TRIGGER' });
      return;
    }

    setGameState(transitionAfterDayVoting(updated));
  };

  const finalizeVoteTally = (
    currentState: GameState,
    allVotes: Record<number, number | null>
  ) => {
    const candidates = currentState.voteTieCandidates
      ? currentState.players.filter((p) =>
          currentState.voteTieCandidates!.includes(p.id)
        )
      : currentState.players.filter((p) => p.isAlive);

    const tally: Record<number, number> = {};
    candidates.forEach((c) => {
      // 貓頭鷹咕咕叫：若在候選名單中，自帶 1 票
      tally[c.id] = currentState.cursedByOwlId === c.id ? 1 : 0;
    });

    const details: Array<{ voterName: string; targetName: string | null }> = [];
    if (
      currentState.cursedByOwlId &&
      tally[currentState.cursedByOwlId] !== undefined
    ) {
      const cursed = currentState.players.find(
        (p) => p.id === currentState.cursedByOwlId
      );
      if (cursed) {
        details.push({
          voterName: '貓頭鷹咕咕叫',
          targetName: `${cursed.id}號 ${cursed.name} (+1票)`,
        });
      }
    }

    Object.entries(allVotes).forEach(([voterIdStr, targetId]) => {
      const voter = currentState.players.find((p) => p.id === Number(voterIdStr));
      const target = targetId
        ? currentState.players.find((p) => p.id === targetId)
        : null;
      if (voter) {
        details.push({
          voterName: `${voter.id}號 ${voter.name}`,
          targetName: target ? `${target.id}號 ${target.name}` : null,
        });
      }
      if (targetId && tally[targetId] !== undefined) {
        tally[targetId] += 1;
      }
    });

    let maxVotes = 0;
    Object.values(tally).forEach((v) => {
      if (v > maxVotes) maxVotes = v;
    });

    const topIds = Object.entries(tally)
      .filter(([, count]) => count === maxVotes && maxVotes > 0)
      .map(([id]) => Number(id));

    const otherVotes = Object.entries(tally)
      .filter(([id]) => !topIds.includes(Number(id)))
      .map(([, count]) => count);
    const secondMaxVotes = otherVotes.length > 0 ? Math.max(...otherVotes) : 0;

    const isTie = maxVotes > 0 && topIds.length > 1;
    const isCloseVote =
      maxVotes > 0 && topIds.length === 1 && secondMaxVotes === maxVotes - 1;

    const pendingOutcome: PendingVoteOutcome = {
      tally,
      details,
      isTie,
      isCloseVote,
      topIds,
      maxVotes,
      allVotes,
    };

    // 替罪羔羊介入檢查：平票 或 僅差 1 票就要被趕出去
    const scapegoatAlive = currentState.players.find(
      (p) => p.isAlive && p.role === 'scapegoat'
    );
    if (scapegoatAlive && (isTie || isCloseVote)) {
      setGameState({
        ...currentState,
        pendingVoteOutcome: pendingOutcome,
        phase: 'DAY_SCAPEGOAT_DECISION',
        passPlayCurtainOpen: false,
      });
      return;
    }

    applyVoteOutcome(currentState, pendingOutcome);
  };

  const resolveScapegoatDecision = (
    intervene: boolean,
    firstSpeakerId: number | null
  ) => {
    const outcome = gameState.pendingVoteOutcome;
    const scapegoat = gameState.players.find(
      (p) => p.isAlive && p.role === 'scapegoat'
    );
    if (!outcome || !scapegoat || !intervene) {
      if (outcome) {
        applyVoteOutcome(gameState, outcome);
      }
      return;
    }

    soundFX.alert();
    const updatedPlayers = gameState.players.map((p) =>
      p.id === scapegoat.id
        ? {
            ...p,
            isAlive: false,
            eliminationReason: 'scapegoat_sacrifice' as const,
            eliminatedDay: gameState.day,
          }
        : p
    );
    const chosenSpeaker = firstSpeakerId
      ? updatedPlayers.find((p) => p.id === firstSpeakerId && p.isAlive)
      : null;

    const sacrificeMsg = `【替罪羔羊挺身而出】${scapegoat.id}號 ${scapegoat.name} 大喊「都是我吃的！」主動代替被關進柵欄，貪吃羊被牠的義氣感動今晚無法出來偷吃！${
      chosenSpeaker
        ? `並指定明日由 ${chosenSpeaker.id}號 ${chosenSpeaker.name} 首位發言。`
        : ''
    }`;

    setLastVoteSummary({
      tally: outcome.tally,
      details: outcome.details,
      outcomeText: sacrificeMsg,
    });

    const nextState: GameState = {
      ...gameState,
      players: updatedPlayers,
      votes: {},
      voteTieCandidates: null,
      pendingVoteOutcome: null,
      greedyBlockedTonight: true,
      forcedFirstSpeakerId: chosenSpeaker?.id ?? null,
      logs: [...gameState.logs, createLog(gameState.day, 'skill', sacrificeMsg)],
    };

    setGameState(transitionAfterDayVoting(nextState));
  };

  const resolveScapegoatDecisionWrapper = (
    sacrifice: boolean,
    firstSpeakerId: number | null
  ) => {
    if (isOnline) {
      soundFX.click();
      dispatchOnlineAction('SCAPEGOAT_DECISION', { sacrifice, firstSpeakerId });
      return;
    }
    resolveScapegoatDecision(sacrifice, firstSpeakerId);
  };

  const resolveRuminatingSpit = (targetId: number | null) => {
    if (isOnline) {
      soundFX.alert();
      dispatchOnlineAction('RUMINATING_SPIT', { targetId });
      return;
    }
    const ruminating = gameState.players.find(
      (p) => p.isAlive && p.role === 'ruminating_sheep'
    );
    if (!targetId || !ruminating) {
      setGameState((prev) =>
        prev
          ? enterNextNightSeed({
              ...prev,
              ruminatingCudPending: false,
            })
          : prev
      );
      return;
    }

    soundFX.alert();
    setGameState((prev) => {
      if (!prev) return prev;
      const target = prev.players.find((p) => p.id === targetId && p.isAlive);
      if (!target) {
        return enterNextNightSeed({ ...prev, ruminatingCudPending: false });
      }

      const updatedPlayers = prev.players.map((p) =>
        p.id === target.id
          ? {
              ...p,
              isAlive: false,
              eliminationReason: 'ruminating_scapegoat' as const,
              eliminatedDay: prev.day,
            }
          : p
      );

      const spitMsg = `【反芻羊吐草渣頂罪】${ruminating.id}號 偷偷比出暗號，將昨晚含在嘴裡的草渣吐到 ${target.id}號 ${target.name} 身上！${target.id}號 直接替其頂罪被趕出牧場！`;

      const pendingTriggers: PendingTrigger[] = [];
      if (target.role === 'ram') {
        pendingTriggers.push({
          type: 'iron_headbutt',
          actorId: target.id,
          sourcePhase: 'vote',
        });
      } else if (target.role === 'glutton_sheep') {
        pendingTriggers.push({
          type: 'mud_pit',
          actorId: target.id,
          sourcePhase: 'vote',
        });
      }

      const nextState: GameState = {
        ...prev,
        players: updatedPlayers,
        ruminatingCudPending: false,
        pendingTriggers,
        wolfAwakenPendingNotice: evaluateWolfAwakeningFlag(
          updatedPlayers,
          prev.wolfAwakened,
          prev.wolfAwakenPendingNotice
        ),
        logs: [...prev.logs, createLog(prev.day, 'skill', spitMsg)],
      };

      if (pendingTriggers.length > 0) {
        return { ...nextState, phase: 'PENDING_TRIGGER' };
      }

      const victory = checkVictory(nextState);
      if (victory) {
        soundFX.victory(victory.winner === 'good');
        return {
          ...nextState,
          victory,
          phase: 'GAME_OVER',
          logs: [
            ...nextState.logs,
            createLog(prev.day, 'end', `${victory.title} ${victory.reason}`),
          ],
        };
      }

      return enterNextNightSeed(nextState);
    });
  };

  const submitSoloVote = (targetId: number | null) => {
    soundFX.click();
    if (isOnline) {
      dispatchOnlineAction('DAY_VOTE', { targetId });
      return;
    }
    const candidates = gameState.voteTieCandidates
      ? gameState.players.filter((p) => gameState.voteTieCandidates!.includes(p.id))
      : alivePlayers;

    const allVotes: Record<number, number | null> = {};
    gameState.players.forEach((p) => {
      if (!p.isAlive || !p.hasVote || gameState.spitSilencedIds.includes(p.id)) return;
      if (p.isHuman) {
        allVotes[p.id] = targetId;
      } else {
        allVotes[p.id] = decideAIVote(gameState, p, candidates);
      }
    });

    finalizeVoteTally(gameState, allVotes);
  };

  const submitPassPlayVote = (targetId: number | null) => {
    soundFX.click();
    const currentVoterId = gameState.passPlayQueue[gameState.passPlayCursor];
    const nextVotes = { ...gameState.votes, [currentVoterId]: targetId };
    const nextCursor = gameState.passPlayCursor + 1;

    if (nextCursor >= gameState.passPlayQueue.length) {
      finalizeVoteTally(gameState, nextVotes);
    } else {
      setGameState((prev) =>
        prev
          ? {
              ...prev,
              votes: nextVotes,
              passPlayCursor: nextCursor,
              passPlayCurtainOpen: false,
            }
          : prev
      );
    }
  };

  // --- Role visibility (including God View & Wolf Disguise!) ---
  const shouldRevealSeatRole = (seat: Player): boolean => {
    if (godViewEnabled) return true;
    if (gameState.phase === 'GAME_OVER') return true;
    if (seat.revealedIdiot) return true;
    if (!isPassPlay && humanPlayer) {
      if (seat.id === humanPlayer.id) return true;
      // 雙胞胎小羊彼此相認
      if (humanPlayer.role === 'twin_sheep' && seat.role === 'twin_sheep') {
        return true;
      }
      // 貪吃羊同夥互認（擦嘴羊與未覺醒的披著羊皮的狼除外）
      const humanInActivePack =
        isGreedyRole(humanPlayer.role) &&
        humanPlayer.role !== 'clean_mouth_sheep' &&
        (humanPlayer.role !== 'wolf_in_sheep_clothing' || gameState.wolfAwakened);
      const seatInActivePack =
        isGreedyRole(seat.role) &&
        seat.role !== 'clean_mouth_sheep' &&
        (seat.role !== 'wolf_in_sheep_clothing' || gameState.wolfAwakened);
      if (humanInActivePack && seatInActivePack) {
        return true;
      }
    }
    return false;
  };

  // --- Seat Clickability ---
  const { selectableIds, selectionHandler } = useMemo(() => {
    const empty = {
      selectableIds: new Set<number>(),
      selectionHandler: (_id: number) => {},
    };

    if (gameState.phase === 'NIGHT_HYPNOTIST') {
      const canAct =
        (isPassPlay && gameState.passPlayCurtainOpen) ||
        (!isPassPlay && humanPlayer?.isAlive && humanPlayer.role === 'hypnotic_sheep');
      if (!canAct) return empty;
      const hypnotist = gameState.players.find((p) => p.role === 'hypnotic_sheep');
      return {
        selectableIds: new Set(
          alivePlayers.filter((p) => p.id !== hypnotist?.id).map((p) => p.id)
        ),
        selectionHandler: (id: number) => setSelectedTargetId(id),
      };
    }

    if (gameState.phase === 'NIGHT_GUARDIAN') {
      const canAct =
        (isPassPlay && gameState.passPlayCurtainOpen) ||
        (!isPassPlay && humanPlayer?.isAlive && humanPlayer.role === 'guardian');
      if (!canAct) return empty;
      return {
        selectableIds: new Set(
          alivePlayers
            .filter((p) => p.id !== gameState.lastProtectedId)
            .map((p) => p.id)
        ),
        selectionHandler: (id: number) => setSelectedTargetId(id),
      };
    }

    if (gameState.phase === 'NIGHT_GREEDY') {
      if (gameState.greedyBlockedTonight || ruminatingHoldChoice) return empty;
      if (
        isOnline &&
        humanPlayer &&
        Object.prototype.hasOwnProperty.call(
          gameState.onlineGreedyVotes ?? {},
          humanPlayer.id
        )
      ) {
        return empty;
      }
      const canAct =
        (isPassPlay && gameState.passPlayCurtainOpen) ||
        (!isPassPlay &&
          humanPlayer?.isAlive &&
          activeGreedyPack.some((p) => p.id === humanPlayer.id));
      if (!canAct) return empty;
      return {
        selectableIds: new Set(alivePlayers.map((p) => p.id)),
        selectionHandler: (id: number) => setSelectedTargetId(id),
      };
    }

    if (gameState.phase === 'NIGHT_STINKY') {
      const canAct =
        (isPassPlay && gameState.passPlayCurtainOpen) ||
        (!isPassPlay && humanPlayer?.isAlive && humanPlayer.role === 'stinky_sheep');
      if (!canAct) return empty;
      const stinky = gameState.players.find((p) => p.role === 'stinky_sheep');
      return {
        selectableIds: new Set(
          alivePlayers
            .filter((p) => p.id !== stinky?.id && p.id !== gameState.lastStinkyTargetId)
            .map((p) => p.id)
        ),
        selectionHandler: (id: number) => setSelectedTargetId(id),
      };
    }

    if (gameState.phase === 'NIGHT_HERBALIST') {
      const canAct =
        (isPassPlay && gameState.passPlayCurtainOpen) ||
        (!isPassPlay && humanPlayer?.isAlive && humanPlayer.role === 'herbalist');
      if (!canAct || !gameState.herbalistPoisonAvailable) return empty;
      const herbalist = gameState.players.find((p) => p.role === 'herbalist');
      return {
        selectableIds: new Set(
          alivePlayers.filter((p) => p.id !== herbalist?.id).map((p) => p.id)
        ),
        selectionHandler: (id: number) =>
          setPoisonTargetId((prev) => (prev === id ? null : id)),
      };
    }

    if (gameState.phase === 'NIGHT_DOG') {
      const canAct =
        (isPassPlay && gameState.passPlayCurtainOpen) ||
        (!isPassPlay && humanPlayer?.isAlive && humanPlayer.role === 'shepherd_dog');
      const activeDogSniff = isOnline
        ? (gameState.onlineLastDogSniff ?? null)
        : dogSniffFeedback;
      if (!canAct || activeDogSniff) return empty;
      const dog = gameState.players.find((p) => p.role === 'shepherd_dog');
      return {
        selectableIds: new Set(
          alivePlayers.filter((p) => p.id !== dog?.id).map((p) => p.id)
        ),
        selectionHandler: (id: number) => setSelectedTargetId(id),
      };
    }

    if (gameState.phase === 'NIGHT_OWL') {
      const canAct =
        (isPassPlay && gameState.passPlayCurtainOpen) ||
        (!isPassPlay && humanPlayer?.isAlive && humanPlayer.role === 'owl');
      if (!canAct) return empty;
      const owl = gameState.players.find((p) => p.role === 'owl');
      return {
        selectableIds: new Set(
          alivePlayers
            .filter((p) => p.id !== owl?.id && p.id !== gameState.lastOwlTargetId)
            .map((p) => p.id)
        ),
        selectionHandler: (id: number) => setSelectedTargetId(id),
      };
    }

    if (gameState.phase === 'NIGHT_SCARECROW') {
      const canAct =
        (isPassPlay && gameState.passPlayCurtainOpen) ||
        (!isPassPlay && humanPlayer?.isAlive && humanPlayer.role === 'scarecrow');
      if (!canAct) return empty;
      const scarecrow = gameState.players.find((p) => p.role === 'scarecrow');
      return {
        selectableIds: new Set(
          alivePlayers
            .filter((p) => p.id !== scarecrow?.id && p.id !== gameState.lastScarecrowTargetId)
            .map((p) => p.id)
        ),
        selectionHandler: (id: number) => setSelectedTargetId(id),
      };
    }

    if (gameState.phase === 'DAY_DISCUSSION' && daySkillMode !== 'none') {
      const actorRole = daySkillMode === 'shearer' ? 'shearer' : 'loud_sheep';
      const actor = gameState.players.find((p) => p.isAlive && p.role === actorRole);
      if (!actor) return empty;
      return {
        selectableIds: new Set(
          alivePlayers.filter((p) => p.id !== actor.id).map((p) => p.id)
        ),
        selectionHandler: (id: number) => setSelectedTargetId(id),
      };
    }

    if (gameState.phase === 'DAY_RUMINATING_SPIT') {
      const ruminating = gameState.players.find(
        (p) => p.isAlive && p.role === 'ruminating_sheep'
      );
      const canAct =
        (isPassPlay && gameState.passPlayCurtainOpen) ||
        (!isPassPlay &&
          (isOnline ? ruminating?.id === humanPlayer?.id : ruminating?.isHuman));
      if (!canAct || !ruminating) return empty;
      return {
        selectableIds: new Set(
          alivePlayers.filter((p) => p.id !== ruminating.id).map((p) => p.id)
        ),
        selectionHandler: (id: number) => setSelectedTargetId(id),
      };
    }

    if (gameState.phase === 'PENDING_TRIGGER') {
      const trigger = gameState.pendingTriggers[0];
      if (!trigger) return empty;
      const actor = gameState.players.find((p) => p.id === trigger.actorId);
      if (
        !actor ||
        (!isPassPlay && (isOnline ? actor.id !== humanPlayer?.id : !actor.isHuman))
      ) {
        return empty;
      }
      return {
        selectableIds: new Set(
          alivePlayers.filter((p) => p.id !== actor.id).map((p) => p.id)
        ),
        selectionHandler: (id: number) => setSelectedTargetId(id),
      };
    }

    if (gameState.phase === 'DAY_VOTING') {
      if (isPassPlay && !gameState.passPlayCurtainOpen) return empty;
      if (
        !isPassPlay &&
        (!humanPlayer?.isAlive ||
          !humanPlayer?.hasVote ||
          gameState.spitSilencedIds.includes(humanPlayer.id))
      ) {
        return empty;
      }
      if (
        isOnline &&
        humanPlayer &&
        Object.prototype.hasOwnProperty.call(
          gameState.onlineVotes ?? {},
          humanPlayer.id
        )
      ) {
        return empty;
      }

      const currentVoterId = isPassPlay
        ? gameState.passPlayQueue[gameState.passPlayCursor]
        : humanPlayer?.id;
      const currentVoter = gameState.players.find((p) => p.id === currentVoterId);

      const candidates = gameState.voteTieCandidates
        ? alivePlayers.filter((p) => gameState.voteTieCandidates!.includes(p.id))
        : alivePlayers;

      return {
        selectableIds: new Set(
          candidates
            .filter((p) => {
              if (p.id === currentVoterId) return false;
              // 雙胞胎小羊白天不能互相投票
              if (currentVoter?.role === 'twin_sheep' && p.role === 'twin_sheep') {
                return false;
              }
              return true;
            })
            .map((p) => p.id)
        ),
        selectionHandler: (id: number) => setSelectedTargetId(id),
      };
    }

    return empty;
  }, [
    gameState,
    isPassPlay,
    isOnline,
    humanPlayer,
    alivePlayers,
    activeGreedyPack,
    dogSniffFeedback,
    daySkillMode,
    ruminatingHoldChoice,
  ]);

  const canMySeatActNow = isOnline
    ? canOnlineSeatActInPhase(gameState, onlineContext!.mySeatId)
    : true;

  const phaseLabel = useMemo(() => {
    if (isOnline && isNight && !canMySeatActNow) {
      return '天黑請閉眼 · 牧場夜晚進行中';
    }
    if (isOnline && gameState.phase === 'DAY_SCAPEGOAT_DECISION' && !canMySeatActNow) {
      return '牧場大會 · 投票結果確認中';
    }
    if (isOnline && gameState.phase === 'DAY_RUMINATING_SPIT' && !canMySeatActNow) {
      return '黃昏結算 · 牧場暮色低垂';
    }
    switch (gameState.phase) {
      case 'ROLE_REVEAL':
        return '領取身分牌';
      case 'NIGHT_WOLF_AWAKEN':
        return '天黑 · 潛伏狼影覺醒';
      case 'NIGHT_HYPNOTIST':
        return '天黑 · 催眠綿羊搖籃曲';
      case 'NIGHT_MOWER':
        return '天黑 · 除草機山羊巡田';
      case 'NIGHT_GUARDIAN':
        return '天黑（1/4）· 牧羊人保護';
      case 'NIGHT_GREEDY':
        return '天黑（2/4）· 貪吃羊啃草與陷害';
      case 'NIGHT_STINKY':
        return '天黑（2/4）· 臭屁羊施放臭屁';
      case 'NIGHT_HERBALIST':
        return '天黑（3/4）· 草藥師操作';
      case 'NIGHT_DOG':
        return '天黑（4/4）· 牧羊犬檢測';
      case 'NIGHT_OWL':
        return '天黑 · 貓頭鷹咕咕叫';
      case 'NIGHT_SCARECROW':
        return '天黑 · 牧場稻草人嚇唬';
      case 'NIGHT_BELL':
        return '天黑 · 牧場鈴鐺羊探查';
      case 'NIGHT_TWIN_SACRIFICE':
        return '天黑 · 雙胞胎替罰抉擇';
      case 'DAWN_ANNOUNCE':
        return '天亮 · 主持人清晨公告';
      case 'PENDING_TRIGGER':
        return '突發 · 出局觸發技能';
      case 'DAY_DISCUSSION':
        return '牧場大會 · 輪流發言';
      case 'DAY_VOTING':
        return '牧場大會 · 投票關進柵欄';
      case 'DAY_SCAPEGOAT_DECISION':
        return '關鍵時刻 · 替罪羔羊抉擇';
      case 'DAY_RUMINATING_SPIT':
        return '黃昏暗號 · 反芻羊吐草渣頂罪';
      case 'GAME_OVER':
        return '對局結算 · 牧場結局';
      default:
        return '進行中';
    }
  }, [gameState.phase, isOnline, isNight, canMySeatActNow]);

  const currentSpeakerId =
    gameState.phase === 'DAY_DISCUSSION'
      ? gameState.speechOrder[gameState.speechCursor]
      : null;

  const todaySpeeches = useMemo(
    () => gameState.speeches.filter((s) => s.day === gameState.day),
    [gameState.speeches, gameState.day]
  );

  const getVisibleInspection = (seatId: number): 'good' | 'greedy' | null => {
    if (gameState.phase === 'GAME_OVER' || godViewEnabled) return null;
    const isDogViewer =
      (!isPassPlay && humanPlayer?.role === 'shepherd_dog') ||
      (isPassPlay &&
        gameState.phase === 'NIGHT_DOG' &&
        gameState.passPlayCurtainOpen);
    if (!isDogViewer) return null;
    const found = gameState.dogInspections.find((i) => i.targetId === seatId);
    return found ? found.result : null;
  };

  const containerTheme = isNight
    ? 'bg-[#0C1524] text-slate-100'
    : 'bg-[#F4F6F0] text-[#16241B]';

  const panelTheme = isNight
    ? 'bg-[#131F33] border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-[#16241B]';

  const aliveShearer = gameState.players.find(
    (p) => p.isAlive && p.role === 'shearer'
  );
  const aliveLoudSheep = gameState.players.find(
    (p) => p.isAlive && p.role === 'loud_sheep'
  );

  const canUseShearerInDay =
    gameState.phase === 'DAY_DISCUSSION' &&
    aliveShearer !== undefined &&
    (isPassPlay ||
      (isOnline ? aliveShearer.id === humanPlayer?.id : aliveShearer.isHuman));

  const canUseLoudSheepInDay =
    gameState.phase === 'DAY_DISCUSSION' &&
    aliveLoudSheep !== undefined &&
    (isPassPlay ||
      (isOnline ? aliveLoudSheep.id === humanPlayer?.id : aliveLoudSheep.isHuman));

  return (
    <div className={`min-h-[calc(100vh-4rem)] transition-colors duration-300 ${containerTheme}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Atmospheric Pasture HUD Banner */}
        <section className="relative rounded-2xl overflow-hidden border border-black/15">
          {!backdropError ? (
            <img
              src={
                isNight
                  ? '/src/assets/images/meadow_night_backdrop_1795907920590.jpg'
                  : '/src/assets/images/meadow_day_backdrop_1795907919422.jpg'
              }
              alt={isNight ? '夜晚牧場' : '白天牧場'}
              referrerPolicy="no-referrer"
              onError={() => setBackdropError(true)}
              className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
            />
          ) : (
            <div
              className={`absolute inset-0 ${
                isNight
                  ? 'bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900'
                  : 'bg-gradient-to-r from-emerald-900 via-emerald-800 to-amber-900'
              }`}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/65 to-black/75" />

          <div className="relative z-10 px-5 sm:px-7 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-white">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 text-xs font-medium text-amber-300">
                {isNight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                <span className="font-mono-tabular">第 {gameState.day} 回合</span>
                <span aria-hidden="true">·</span>
                <span>
                  {isPassPlay
                    ? '同機輪流傳遞'
                    : isOnline
                      ? `線上即時連線（房號 ${onlineContext!.roomCode}）`
                      : '單人智能對局'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  存活 {alivePlayers.length} / {gameState.players.length} 隻羊
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                {phaseLabel}
              </h1>
            </div>

            {/* Golden Grass Meter & Admin God-View Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-black/45 backdrop-blur-sm border border-white/15 rounded-xl px-4 py-2.5 flex items-center gap-3">
                <div className="text-xs text-slate-200 font-medium whitespace-nowrap">
                  黃金嫩草
                </div>
                <div
                  className="flex items-center gap-1"
                  aria-label={`剩餘 ${gameState.grassRemaining} 株`}
                >
                  {Array.from({ length: gameState.grassTotal }, (_, i) => {
                    const intact = i < gameState.grassRemaining;
                    return (
                      <Sprout
                        key={i}
                        className={`w-5 h-5 transition-opacity ${
                          intact ? 'text-amber-400' : 'text-slate-600 opacity-40'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="font-mono-tabular text-sm font-bold text-amber-300 whitespace-nowrap">
                  {gameState.grassRemaining} / {gameState.grassTotal} 株
                </span>
              </div>

              {!isPassPlay && humanPlayer && (
                <button
                  type="button"
                  onClick={() => setPeekOwnRole((p) => !p)}
                  className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  {peekOwnRole
                    ? `隱藏身分（${ROLES[getDisplayRole(humanPlayer)].name}）`
                    : '查看我的身分'}
                </button>
              )}

              {!isAdminAuthed ? (
                <button
                  type="button"
                  onClick={onOpenAdminLogin}
                  className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Lock className="w-3.5 h-3.5" />
                  管理者上帝視角
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onToggleGodView}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    godViewEnabled
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-white/15 text-white border-white/20'
                  }`}
                >
                  {godViewEnabled ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                  {godViewEnabled ? '上帝視角：已開啟' : '上帝視角：已隱藏'}
                </button>
              )}

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? '開啟音效' : '靜音'}
                className="p-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </section>

        {/* Solo Role Peek Drawer */}
        {peekOwnRole && !isPassPlay && humanPlayer && (() => {
          const visibleRoleId = getDisplayRole(humanPlayer);
          const visibleRole = ROLES[visibleRoleId];
          return (
            <div className={`rounded-xl border p-4 flex items-center gap-4 ${panelTheme}`}>
              <RoleArtwork roleId={visibleRoleId} size="md" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <span>
                    {humanPlayer.id}號 {humanPlayer.name} · {visibleRole.name}
                  </span>
                  <span className="text-xs font-normal opacity-75">
                    （{visibleRole.faction === 'greedy' ? '貪吃羊陣營' : '好羊陣營'}）
                  </span>
                </div>
                <p className="text-xs opacity-85 mt-1">{visibleRole.shortDesc}</p>
              </div>
            </div>
          );
        })()}

        {/* Main 2-Column Arena */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Pasture Seats */}
          <section className={`lg:col-span-7 rounded-2xl border p-5 space-y-4 ${panelTheme}`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">牧場座位席</h2>
              <span className={`text-xs ${isNight ? 'text-slate-400' : 'text-slate-500'}`}>
                {selectableIds.size > 0
                  ? '請點擊下方高亮座位選擇目標'
                  : `共 ${gameState.players.length} 隻羊 · ${
                      gameState.config.slaughterEdge ? '啟用屠邊規則' : '標準殲滅規則'
                    }`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {gameState.players.map((seat) => {
                const isSelected =
                  selectedTargetId === seat.id || poisonTargetId === seat.id;
                const isSelectable = selectableIds.has(seat.id);
                const isSpeaking = currentSpeakerId === seat.id;
                const displaySeat: Player = {
                  ...seat,
                  role: getDisplayRole(seat),
                };

                const tags: string[] = [];
                if (
                  gameState.phase === 'NIGHT_GUARDIAN' &&
                  gameState.lastProtectedId === seat.id
                ) {
                  tags.push('上晚已守');
                }
                if (
                  (gameState.phase === 'DAY_DISCUSSION' ||
                    gameState.phase === 'DAY_VOTING') &&
                  gameState.spitSilencedIds.includes(seat.id)
                ) {
                  tags.push('被吐口水 · 呸呸呸');
                }
                if (
                  gameState.phase === 'DAY_DISCUSSION' &&
                  gameState.silencedByScarecrowId === seat.id
                ) {
                  tags.push('被嚇到禁言');
                }
                if (
                  (gameState.phase === 'DAY_DISCUSSION' ||
                    gameState.phase === 'DAY_VOTING') &&
                  gameState.cursedByOwlId === seat.id
                ) {
                  tags.push('貓頭鷹 +1票');
                }
                if (godViewEnabled) {
                  if (gameState.currentNight.hypnotizedTargetId === seat.id) tags.push('被催眠');
                  if (gameState.currentNight.guardianTargetId === seat.id) tags.push('已守護');
                  if (gameState.currentNight.greedyFinalTargetId === seat.id) tags.push('被陷害');
                  if (gameState.currentStinkyTargetId === seat.id) tags.push('臭屁標記');
                }

                return (
                  <PlayerSeatCard
                    key={seat.id}
                    player={displaySeat}
                    isNight={isNight}
                    showRole={shouldRevealSeatRole(seat)}
                    isSelf={!isPassPlay && humanPlayer?.id === seat.id}
                    isSelected={isSelected}
                    isSelectable={isSelectable}
                    isSpeaking={isSpeaking}
                    voteCount={
                      gameState.phase === 'DAY_VOTING' &&
                      gameState.cursedByOwlId === seat.id
                        ? 1
                        : 0
                    }
                    inspectedResult={getVisibleInspection(seat.id)}
                    statusTag={tags.length > 0 ? tags.join(' · ') : null}
                    onSelect={selectionHandler}
                  />
                );
              })}
            </div>
          </section>

          {/* Right: Active Phase Console & Chronicle */}
          <section className="lg:col-span-5 space-y-5">
            <div className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${panelTheme}`}>
              {/* 1. ROLE_REVEAL */}
              {gameState.phase === 'ROLE_REVEAL' && (
                <>
                  {!isPassPlay && humanPlayer ? (
                    (() => {
                      const shownRoleId = getDisplayRole(humanPlayer);
                      const shownRole = ROLES[shownRoleId];
                      const seesGreedyPack =
                        isGreedyRole(shownRoleId) &&
                        shownRoleId !== 'clean_mouth_sheep';
                      return (
                        <div className="space-y-4">
                          <div className="flex items-center gap-4">
                            <RoleArtwork roleId={shownRoleId} size="lg" />
                            <div className="space-y-1">
                              <div className="text-xs font-medium text-emerald-700">
                                你的座位：{humanPlayer.id}號 {humanPlayer.name}
                              </div>
                              <h3 className="font-display text-2xl font-bold">
                                {shownRole.name}
                              </h3>
                              <div className="text-xs text-slate-600">
                                {shownRole.faction === 'greedy'
                                  ? '貪吃羊陣營（偷吃集團）'
                                  : '好羊陣營（牧場守護者）'}
                              </div>
                            </div>
                          </div>
                          <p className="text-sm text-slate-700 leading-relaxed">
                            {shownRole.shortDesc}
                          </p>
                          {shownRole.specialRuleNote && (
                            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                              {shownRole.specialRuleNote}
                            </p>
                          )}
                          {seesGreedyPack && (
                            <div className="text-xs bg-rose-50 border border-rose-200 rounded-lg p-3 text-rose-900">
                              <span className="font-bold">今晚一起睜眼的偷吃同夥：</span>
                              {gameState.players
                                .filter(
                                  (p) =>
                                    isGreedyRole(p.role) &&
                                    p.role !== 'clean_mouth_sheep' &&
                                    (p.role !== 'wolf_in_sheep_clothing' ||
                                      gameState.wolfAwakened) &&
                                    p.id !== humanPlayer.id
                                )
                                .map((p) => `${p.id}號 ${p.name}（${ROLES[p.role].name}）`)
                                .join('、') || '無'}
                            </div>
                          )}
                          {shownRoleId === 'twin_sheep' && (
                            <div className="text-xs bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-emerald-900">
                              <span className="font-bold">你的雙胞胎好羊同伴：</span>
                              {gameState.players
                                .filter(
                                  (p) => p.role === 'twin_sheep' && p.id !== humanPlayer.id
                                )
                                .map((p) => `${p.id}號 ${p.name}`)
                                .join('、') || '無'}
                            </div>
                          )}
                          {isOnline ? (
                            (() => {
                              const readySeats = gameState.onlineReadySeats ?? [];
                              const humanIds = gameState.players
                                .filter((p) => p.isHuman)
                                .map((p) => p.id);
                              const readyCount = humanIds.filter((id) =>
                                readySeats.includes(id)
                              ).length;
                              const myReady = readySeats.includes(humanPlayer.id);
                              return (
                                <div className="space-y-2.5">
                                  <div className="text-xs text-slate-600 text-center">
                                    已確認身分：{readyCount} / {humanIds.length} 位真人玩家
                                  </div>
                                  <button
                                    type="button"
                                    disabled={myReady}
                                    onClick={enterFirstNight}
                                    className="w-full py-3 px-5 rounded-xl bg-[#174E36] hover:bg-[#113B29] disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer"
                                  >
                                    {myReady
                                      ? '已確認身分，等待其他真人玩家...'
                                      : '我已記住身分，準備進入第 1 夜'}
                                  </button>
                                </div>
                              );
                            })()
                          ) : (
                            <button
                              type="button"
                              onClick={enterFirstNight}
                              className="w-full py-3 px-5 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm transition-colors cursor-pointer"
                            >
                              進入第 1 夜（天黑請閉眼）
                            </button>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    (() => {
                      const currentId = gameState.passPlayQueue[gameState.passPlayCursor];
                      const currentPlayer = gameState.players.find(
                        (p) => p.id === currentId
                      )!;
                      const shownRoleId = getDisplayRole(currentPlayer);
                      const shownRole = ROLES[shownRoleId];
                      const seesGreedyPack =
                        isGreedyRole(shownRoleId) &&
                        shownRoleId !== 'clean_mouth_sheep';
                      const isLast =
                        gameState.passPlayCursor === gameState.passPlayQueue.length - 1;

                      if (!gameState.passPlayCurtainOpen) {
                        return (
                          <div className="py-6 text-center space-y-4">
                            <div className="text-xs font-medium text-emerald-800">
                              同機傳遞領取身分（{gameState.passPlayCursor + 1} /{' '}
                              {gameState.passPlayQueue.length}）
                            </div>
                            <h3 className="font-display text-2xl font-bold">
                              請將裝置交給 {currentPlayer.id}號 {currentPlayer.name}
                            </h3>
                            <p className="text-sm text-slate-600">
                              確認周圍其他玩家沒有偷看螢幕後，點擊揭開你的秘密身分。
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.click();
                                setGameState((prev) =>
                                  prev ? { ...prev, passPlayCurtainOpen: true } : prev
                                );
                              }}
                              className="w-full py-3 px-5 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm transition-colors cursor-pointer"
                            >
                              揭開我的身分牌
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-4">
                          <div className="flex items-center gap-4">
                            <RoleArtwork roleId={shownRoleId} size="lg" />
                            <div className="space-y-1">
                              <div className="text-xs font-medium text-emerald-800">
                                {currentPlayer.id}號 {currentPlayer.name} 的身分
                              </div>
                              <h3 className="font-display text-2xl font-bold">
                                {shownRole.name}
                              </h3>
                              <div className="text-xs text-slate-600">
                                {shownRole.faction === 'greedy'
                                  ? '貪吃羊陣營'
                                  : '好羊陣營'}
                              </div>
                            </div>
                          </div>
                          <p className="text-sm text-slate-700 leading-relaxed">
                            {shownRole.shortDesc}
                          </p>
                          {seesGreedyPack && (
                            <div className="text-xs bg-rose-50 border border-rose-200 rounded-lg p-3 text-rose-900">
                              <span className="font-bold">偷吃同夥：</span>
                              {gameState.players
                                .filter(
                                  (p) =>
                                    isGreedyRole(p.role) &&
                                    p.role !== 'clean_mouth_sheep' &&
                                    (p.role !== 'wolf_in_sheep_clothing' ||
                                      gameState.wolfAwakened) &&
                                    p.id !== currentPlayer.id
                                )
                                .map((p) => `${p.id}號 ${p.name}（${ROLES[p.role].name}）`)
                                .join('、') || '無'}
                            </div>
                          )}
                          {shownRoleId === 'twin_sheep' && (
                            <div className="text-xs bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-emerald-900">
                              <span className="font-bold">雙胞胎同伴：</span>
                              {gameState.players
                                .filter(
                                  (p) =>
                                    p.role === 'twin_sheep' && p.id !== currentPlayer.id
                                )
                                .map((p) => `${p.id}號 ${p.name}`)
                                .join('、') || '無'}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (isLast) {
                                enterFirstNight();
                              } else {
                                soundFX.click();
                                setGameState((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        passPlayCursor: prev.passPlayCursor + 1,
                                        passPlayCurtainOpen: false,
                                      }
                                    : prev
                                );
                              }
                            }}
                            className="w-full py-3 px-5 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm transition-colors cursor-pointer"
                          >
                            {isLast ? '全員就緒，天黑請閉眼' : '記住了，交給下一位'}
                          </button>
                        </div>
                      );
                    })()
                  )}
                </>
              )}

              {/* 1b-8. NIGHT PHASES (Unified waiting curtain for non-acting online seats) */}
              {isOnline && isNight && !canMySeatActNow ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-amber-300 text-sm font-bold">
                    <Moon className="w-4 h-4" />
                    天黑請閉眼 · 牧場夜晚進行中
                  </div>
                  {isRoomHost && !isOnlineNightPhaseControlledByHuman(gameState) ? (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        目前由牧場 AI 角色在暗夜中秘密行動（房主可逐步推進，或直接略過完成 AI 夜間階段）。
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAINightStep}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          確定，繼續下一步
                        </button>
                        <button
                          type="button"
                          onClick={handleFastForwardAINight}
                          className="py-2.5 px-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          略過待機
                        </button>
                      </div>
                    </div>
                  ) : gameState.phase === 'NIGHT_GREEDY' &&
                    humanPlayer?.isAlive &&
                    activeGreedyPack.some((p) => p.id === humanPlayer.id) &&
                    Object.prototype.hasOwnProperty.call(
                      gameState.onlineGreedyVotes ?? {},
                      humanPlayer.id
                    ) ? (
                    <p className="text-sm text-slate-300 leading-relaxed">
                      你已送出今晚的偷吃決定，正在等待其他線上貪吃羊同夥確認目標...
                    </p>
                  ) : (
                    <p className="text-sm text-slate-300 leading-relaxed">
                      月色籠罩牧場，請閉眼靜候夜間角色完成秘密行動...
                    </p>
                  )}
                </div>
              ) : (
                <>
              {/* 1b. NIGHT_WOLF_AWAKEN */}
              {gameState.phase === 'NIGHT_WOLF_AWAKEN' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-rose-300 text-sm font-bold">
                    <Sparkles className="w-4 h-4" />
                    潛伏者覺醒（披著羊皮的狼）
                  </div>
                  {isPassPlay && !gameState.passPlayCurtainOpen ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-sm text-slate-300">
                        {(() => {
                          const wolf = gameState.players.find(
                            (p) => p.isAlive && p.role === 'wolf_in_sheep_clothing'
                          );
                          return `主持人悄悄拍醒了 ${wolf?.id ?? ''}號 ${
                            wolf?.name ?? ''
                          }！請本人接過裝置確認祕密變化。`;
                        })()}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? { ...prev, passPlayCurtainOpen: true } : prev
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm cursor-pointer"
                      >
                        我就是該玩家，查看發生什麼事
                      </button>
                    </div>
                  ) : isPassPlay ||
                    (humanPlayer?.isAlive &&
                      humanPlayer.role === 'wolf_in_sheep_clothing') ? (
                    <div className="space-y-3">
                      <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/50 text-sm text-rose-100 leading-relaxed">
                        場上第一隻貪吃羊已經被趕出牧場！主持人悄悄拍醒了你——原來你正是潛伏已久的
                        <strong className="text-amber-300 mx-1">「披著羊皮的狼」</strong>
                        ，從今晚起正式加入偷吃集團！
                      </div>
                      <div className="text-xs bg-slate-800/80 border border-slate-700 rounded-lg p-3 text-slate-200">
                        <span className="font-bold">目前同夥貪吃羊：</span>
                        {gameState.players
                          .filter(
                            (p) =>
                              p.isAlive &&
                              isGreedyRole(p.role) &&
                              p.role !== 'clean_mouth_sheep' &&
                              p.role !== 'wolf_in_sheep_clothing'
                          )
                          .map((p) => `${p.id}號 ${p.name}（${ROLES[p.role].name}）`)
                          .join('、') || '無（現在由你帶領偷吃！）'}
                      </div>
                      <button
                        type="button"
                        onClick={submitWolfAwaken}
                        className="w-full py-2.5 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm cursor-pointer"
                      >
                        我已覺醒，進入今晚行動
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        第一隻貪吃羊已出局，暗夜中主持人似乎悄悄拍醒了某位潛伏者...
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAINightStep}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          確定，繼續下一步
                        </button>
                        <button
                          type="button"
                          onClick={handleFastForwardAINight}
                          className="py-2.5 px-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          略過待機
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 1c. NIGHT_HYPNOTIST */}
              {gameState.phase === 'NIGHT_HYPNOTIST' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-purple-300 text-sm font-bold">
                    <Sparkles className="w-4 h-4" />
                    催眠綿羊行動（唱搖籃曲）
                  </div>
                  {isPassPlay && !gameState.passPlayCurtainOpen ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-sm text-slate-300">
                        全員請閉眼！請【催眠綿羊】接過裝置並睜眼操作。
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? { ...prev, passPlayCurtainOpen: true } : prev
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-bold text-sm cursor-pointer"
                      >
                        我是催眠綿羊，選擇催眠目標
                      </button>
                    </div>
                  ) : isPassPlay ||
                    (humanPlayer?.isAlive && humanPlayer.role === 'hypnotic_sheep') ? (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        選擇一名玩家唱搖籃曲讓牠「睡過頭」，該玩家今晚所有技能將靜默失效且不會收到提醒。
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={selectedTargetId === null}
                          onClick={() => submitHypnotistAction(selectedTargetId)}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-purple-500 hover:bg-purple-400 disabled:opacity-40 text-white font-bold text-sm cursor-pointer"
                        >
                          {selectedTargetId
                            ? `催眠 ${selectedTargetId}號`
                            : '請在左側點選目標'}
                        </button>
                        <button
                          type="button"
                          onClick={() => submitHypnotistAction(null)}
                          className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm cursor-pointer"
                        >
                          略過
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        微風中飄來輕柔的搖籃曲「一隻羊、兩隻羊...」，催眠綿羊正準備讓某位能手睡過頭...
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAINightStep}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          確定，繼續下一步
                        </button>
                        <button
                          type="button"
                          onClick={handleFastForwardAINight}
                          className="py-2.5 px-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          略過待機
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 1d. NIGHT_MOWER */}
              {gameState.phase === 'NIGHT_MOWER' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-emerald-300 text-sm font-bold">
                    <Wrench className="w-4 h-4" />
                    除草機山羊行動（修剪保護草皮）
                  </div>
                  {isPassPlay && !gameState.passPlayCurtainOpen ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-sm text-slate-300">
                        請【除草機山羊】接過裝置睜眼（剩餘可使用次數：{gameState.mowerUsesRemaining} 次）。
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? { ...prev, passPlayCurtainOpen: true } : prev
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
                      >
                        我是除草機山羊，決定是否發動
                      </button>
                    </div>
                  ) : isPassPlay ||
                    (humanPlayer?.isAlive && humanPlayer.role === 'mower_goat') ? (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        發動除草機修剪草皮可讓今晚貪吃羊「無法啃食黃金嫩草」（草量不會減少），但因機器聲音太大，貪吃羊會直接得知你是誰！（剩餘 {gameState.mowerUsesRemaining} 次）
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={gameState.mowerUsesRemaining <= 0}
                          onClick={() => submitMowerAction(true)}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          發動除草機護草
                        </button>
                        <button
                          type="button"
                          onClick={() => submitMowerAction(false)}
                          className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm cursor-pointer"
                        >
                          今晚休息
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        草地上方傳來引擎低鳴，除草機山羊正在考量今晚是否冒著曝光風險發動除草機護草...
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAINightStep}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          確定，繼續下一步
                        </button>
                        <button
                          type="button"
                          onClick={handleFastForwardAINight}
                          className="py-2.5 px-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          略過待機
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 2. NIGHT_GUARDIAN */}
              {gameState.phase === 'NIGHT_GUARDIAN' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-amber-300 text-sm font-bold">
                    <Shield className="w-4 h-4" />
                    步驟 1：牧羊人保護（修補圍欄）
                  </div>
                  {isPassPlay && !gameState.passPlayCurtainOpen ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-sm text-slate-300">
                        全員請閉眼！請【牧羊人】接過裝置並睜眼操作。
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? { ...prev, passPlayCurtainOpen: true } : prev
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                      >
                        我是牧羊人，開始守護
                      </button>
                    </div>
                  ) : isPassPlay ||
                    (humanPlayer?.isAlive && humanPlayer.role === 'guardian') ? (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        選擇一名玩家修補圍欄，免受今晚貪吃羊陷害（不可連續兩晚守同一隻羊）。
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={selectedTargetId === null}
                          onClick={() => submitGuardianAction(selectedTargetId)}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          {selectedTargetId
                            ? `守護 ${selectedTargetId}號`
                            : '請在左側點選目標'}
                        </button>
                        <button
                          type="button"
                          onClick={() => submitGuardianAction(null)}
                          className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm font-medium cursor-pointer"
                        >
                          不守護
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        月色低垂，牧羊人正在巡視木柵欄並挑選今晚要修補守護的對象...
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAINightStep}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          確定，繼續下一步
                        </button>
                        <button
                          type="button"
                          onClick={handleFastForwardAINight}
                          className="py-2.5 px-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          略過待機
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 3. NIGHT_GREEDY */}
              {gameState.phase === 'NIGHT_GREEDY' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-rose-300 text-sm font-bold">
                    <Footprints className="w-4 h-4" />
                    步驟 2：貪吃羊啃草與陷害
                  </div>
                  {gameState.greedyBlockedTonight ? (
                    <div className="space-y-3">
                      <div className="p-3.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-sm text-amber-100 leading-relaxed">
                        昨日「替罪羔羊」的義氣深深感動了貪吃羊群，今晚偷吃集團全體休兵，無法啃食黃金嫩草也無法陷害任何人！
                      </div>
                      <button
                        type="button"
                        onClick={() => submitGreedyAction(null, false)}
                        className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                      >
                        確定，繼續下一步
                      </button>
                    </div>
                  ) : isPassPlay && !gameState.passPlayCurtainOpen ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-sm text-slate-300">
                        {activeGreedyPack.every((p) => p.role === 'clean_mouth_sheep')
                          ? '其他貪吃羊已全數出局，請【擦嘴羊】接手睜眼！'
                          : '全員請閉眼！請【貪吃羊陣營（擦嘴羊與未覺醒狼除外）】一起睜眼並接過裝置。'}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? { ...prev, passPlayCurtainOpen: true } : prev
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm cursor-pointer"
                      >
                        已睜眼，決定今晚目標
                      </button>
                    </div>
                  ) : isPassPlay ||
                    (humanPlayer?.isAlive &&
                      activeGreedyPack.some((p) => p.id === humanPlayer.id)) ? (
                    (() => {
                      const mowerGoat = isOnline
                        ? gameState.onlineMowerKnownId
                          ? gameState.players.find(
                              (p) => p.id === gameState.onlineMowerKnownId
                            )
                          : undefined
                        : gameState.players.find(
                            (p) => p.isAlive && p.role === 'mower_goat'
                          );
                      const mowerHeard = isOnline
                        ? Boolean(mowerGoat)
                        : Boolean(
                            gameState.currentNight.mowerActive &&
                              mowerGoat &&
                              gameState.currentNight.hypnotizedTargetId !== mowerGoat.id
                          );
                      const ruminatingAlive = isOnline
                        ? humanPlayer?.isAlive &&
                          humanPlayer.role === 'ruminating_sheep'
                        : activeGreedyPack.some(
                            (p) => p.role === 'ruminating_sheep'
                          );
                      const canHoldCud = ruminatingAlive && !gameState.ruminatingUsed;

                      return (
                        <div className="space-y-3">
                          {mowerHeard && mowerGoat ? (
                            <div className="p-3 rounded-xl bg-amber-950/70 border border-amber-400/50 text-xs text-amber-100 leading-relaxed">
                              轟隆隆！你們聽見{' '}
                              <strong>
                                {mowerGoat.id}號 {mowerGoat.name}
                              </strong>{' '}
                              發動了「除草機」！今晚無法啃食黃金嫩草（草量不減），但仍可指定背黑鍋玩家。
                            </div>
                          ) : (
                            <p className="text-sm text-slate-300 leading-relaxed">
                              今晚你們將合力啃掉 1 株黃金嫩草！請在左側點選一名羊群成員背黑鍋。
                            </p>
                          )}

                          {canHoldCud && (
                            <button
                              type="button"
                              onClick={() => {
                                setRuminatingHoldChoice((v) => !v);
                                setSelectedTargetId(null);
                              }}
                              className={`w-full p-3 rounded-xl border text-left text-xs leading-relaxed transition-colors cursor-pointer ${
                                ruminatingHoldChoice
                                  ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                                  : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <div className="font-bold">
                                {ruminatingHoldChoice
                                  ? '已啟動【反芻羊】：把草渣含在嘴裡（今晚不陷害人）'
                                  : '反芻羊技能：把草渣含在嘴裡延遲陷害（每局限 1 次）'}
                              </div>
                              <div className="opacity-80 mt-0.5">
                                隔天白天投票結束後，可秘密吐草渣讓任一名存活玩家頂罪出局。
                              </div>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={!ruminatingHoldChoice && selectedTargetId === null}
                            onClick={() =>
                              submitGreedyAction(selectedTargetId, ruminatingHoldChoice)
                            }
                            className="w-full py-2.5 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white font-bold text-sm cursor-pointer"
                          >
                            {ruminatingHoldChoice
                              ? '確認把草渣含在嘴裡（今晚不立即陷害）'
                              : selectedTargetId
                                ? `確認行動並陷害 ${selectedTargetId}號`
                                : '請先點選今晚背黑鍋的羊'}
                          </button>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        草叢裡傳來細微的咀嚼聲，偷吃集團正在商討今晚要啃草還是含住草渣並挑選代罪羔羊...
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAINightStep}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          確定，繼續下一步
                        </button>
                        <button
                          type="button"
                          onClick={handleFastForwardAINight}
                          className="py-2.5 px-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          略過待機
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 3b. NIGHT_STINKY */}
              {gameState.phase === 'NIGHT_STINKY' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-lime-300 text-sm font-bold">
                    <Wind className="w-4 h-4" />
                    臭屁羊行動（偷偷放臭屁）
                  </div>
                  {isPassPlay && !gameState.passPlayCurtainOpen ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-sm text-slate-300">
                        請【臭屁羊】留下操作，選擇今晚要放臭屁的對象。
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? { ...prev, passPlayCurtainOpen: true } : prev
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-bold text-sm cursor-pointer"
                      >
                        我是臭屁羊，選擇目標
                      </button>
                    </div>
                  ) : isPassPlay ||
                    (humanPlayer?.isAlive && humanPlayer.role === 'stinky_sheep') ? (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300">
                        選擇一名玩家放臭屁（不可連兩晚對同一人）。若你隔天被公投出局，牠會被臭暈一起出局。
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={selectedTargetId === null}
                          onClick={() => submitStinkyAction(selectedTargetId)}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-lime-500 hover:bg-lime-400 disabled:opacity-40 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          {selectedTargetId
                            ? `對 ${selectedTargetId}號 放臭屁`
                            : '請在左側點選目標'}
                        </button>
                        <button
                          type="button"
                          onClick={() => submitStinkyAction(null)}
                          className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm cursor-pointer"
                        >
                          略過
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        牧場空氣中飄來一絲詭異的氣味，臭屁羊正在悄悄挑選放臭屁的對象...
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAINightStep}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          確定，繼續下一步
                        </button>
                        <button
                          type="button"
                          onClick={handleFastForwardAINight}
                          className="py-2.5 px-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          略過待機
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 4. NIGHT_HERBALIST */}
              {gameState.phase === 'NIGHT_HERBALIST' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-emerald-300 text-sm font-bold">
                    <FlaskConical className="w-4 h-4" />
                    步驟 3：草藥師操作（生髮水與超級辣椒草）
                  </div>
                  {isPassPlay && !gameState.passPlayCurtainOpen ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-sm text-slate-300">
                        貪吃羊請閉眼！現在請【草藥師】接過裝置睜眼。
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? { ...prev, passPlayCurtainOpen: true } : prev
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
                      >
                        我是草藥師，查看今晚藥草
                      </button>
                    </div>
                  ) : isPassPlay ||
                    (humanPlayer?.isAlive && humanPlayer.role === 'herbalist') ? (
                    (() => {
                      const herbalist = gameState.players.find(
                        (p) => p.role === 'herbalist'
                      );
                      const attackedId = gameState.currentNight.greedyFinalTargetId;
                      const attackedPlayer = attackedId
                        ? gameState.players.find((p) => p.id === attackedId)
                        : null;
                      const canHeal =
                        gameState.herbalistHealAvailable &&
                        attackedPlayer !== null &&
                        attackedPlayer !== undefined &&
                        attackedPlayer.id !== herbalist?.id;

                      return (
                        <div className="space-y-4">
                          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3 text-sm">
                            {attackedPlayer ? (
                              <span>
                                今晚被貪吃羊陷害的是：
                                <strong className="text-amber-300 ml-1">
                                  {attackedPlayer.id}號 {attackedPlayer.name}
                                </strong>
                              </span>
                            ) : (
                              <span>今晚沒有羊被貪吃羊陷害。</span>
                            )}
                          </div>

                          <div className="space-y-2">
                            <div className="text-xs font-semibold text-slate-300">
                              法寶 1：生髮水（
                              {gameState.herbalistHealAvailable ? '剩餘 1 次' : '已用完'}）
                            </div>
                            {gameState.herbalistHealAvailable &&
                              (attackedPlayer?.id === herbalist?.id ? (
                                <div className="text-xs text-amber-300">
                                  今晚被陷害的是你自己，生髮水不可自救。
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!canHeal}
                                  onClick={() => setUseHealChoice((v) => !v)}
                                  className={`w-full py-2 px-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                                    useHealChoice
                                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                      : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                                  }`}
                                >
                                  {useHealChoice
                                    ? `已選擇：使用生髮水救回 ${attackedPlayer?.id}號`
                                    : `點擊使用生髮水救回 ${attackedPlayer?.id ?? ''}號`}
                                </button>
                              ))}
                          </div>

                          <div className="space-y-2">
                            <div className="text-xs font-semibold text-slate-300">
                              法寶 2：超級辣椒草（
                              {gameState.herbalistPoisonAvailable ? '剩餘 1 次' : '已用完'}）
                            </div>
                            {gameState.herbalistPoisonAvailable && (
                              <div className="text-xs text-slate-400">
                                {poisonTargetId
                                  ? `已選擇將超級辣椒草塞給 ${poisonTargetId}號（再次點擊可取消）`
                                  : '若要下毒，請直接點擊左側座位；不用毒可直接按確認結束。'}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={submitHerbalistAction}
                            className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
                          >
                            結束草藥師行動
                          </button>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        木屋裡微光閃爍，草藥師正在檢視今晚是否使用生髮水或超級辣椒草...
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAINightStep}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          確定，繼續下一步
                        </button>
                        <button
                          type="button"
                          onClick={handleFastForwardAINight}
                          className="py-2.5 px-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          略過待機
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 5. NIGHT_DOG */}
              {gameState.phase === 'NIGHT_DOG' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-amber-300 text-sm font-bold">
                    <Flame className="w-4 h-4" />
                    步驟 4：牧羊犬檢測（嗅聞查驗）
                  </div>
                  {isPassPlay && !gameState.passPlayCurtainOpen ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-sm text-slate-300">
                        草藥師請閉眼！現在請【牧羊犬】接過裝置睜眼。
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? { ...prev, passPlayCurtainOpen: true } : prev
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                      >
                        我是牧羊犬，開始嗅聞
                      </button>
                    </div>
                  ) : isPassPlay ||
                    (humanPlayer?.isAlive && humanPlayer.role === 'shepherd_dog') ? (
                    (() => {
                      const effectiveDogFeedback = isOnline
                        ? (gameState.onlineLastDogSniff ?? null)
                        : dogSniffFeedback;
                      return (
                        <div className="space-y-3">
                          {!effectiveDogFeedback ? (
                            <>
                              <p className="text-sm text-slate-300">
                                請點擊左側任一隻存活的羊，聞聞牠嘴巴有沒有偷吃黃金嫩草！
                              </p>
                              <button
                                type="button"
                                disabled={selectedTargetId === null}
                                onClick={() =>
                                  selectedTargetId && triggerDogSniff(selectedTargetId)
                                }
                                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm cursor-pointer"
                              >
                                {selectedTargetId
                                  ? `嗅聞 ${selectedTargetId}號 的嘴巴`
                                  : '請先點選要查驗的羊'}
                              </button>
                            </>
                          ) : (
                            <div className="space-y-3">
                              <div
                                className={`p-4 rounded-xl border ${
                                  effectiveDogFeedback.result === 'greedy'
                                    ? 'bg-rose-950/60 border-rose-500/60 text-rose-100'
                                    : effectiveDogFeedback.result === 'hypnotized'
                                      ? 'bg-slate-800/80 border-slate-600 text-slate-200'
                                      : 'bg-emerald-950/60 border-emerald-500/60 text-emerald-100'
                                }`}
                              >
                                <div className="text-xs opacity-80">查驗結果</div>
                                <div className="text-base font-bold mt-1">
                                  {effectiveDogFeedback.result === 'hypnotized' ? (
                                    <>
                                      鼻子睡迷糊了，對 {effectiveDogFeedback.targetId}號 什麼氣味也沒聞出來，無法確認身分...
                                    </>
                                  ) : (
                                    <>
                                      {effectiveDogFeedback.targetId}號{' '}
                                      {
                                        gameState.players.find(
                                          (p) => p.id === effectiveDogFeedback.targetId
                                        )?.name
                                      }{' '}
                                      聞起來是{' '}
                                      {effectiveDogFeedback.result === 'greedy'
                                        ? '「偷吃草的貪吃羊」'
                                        : '「清白好羊」'}
                                    </>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={finishDogStep}
                                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                              >
                                記下結果，進入下一步
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        牧羊犬正在牧場角落仔細嗅聞某隻羊的嘴角氣味...
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAINightStep}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          確定，繼續下一步
                        </button>
                        <button
                          type="button"
                          onClick={handleFastForwardAINight}
                          className="py-2.5 px-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          略過待機
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 6. NIGHT_OWL */}
              {gameState.phase === 'NIGHT_OWL' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-amber-300 text-sm font-bold">
                    <Moon className="w-4 h-4" />
                    貓頭鷹行動（咕咕叫詛咒）
                  </div>
                  {isPassPlay && !gameState.passPlayCurtainOpen ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-sm text-slate-300">
                        請【貓頭鷹】接過裝置並睜眼選擇目標。
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? { ...prev, passPlayCurtainOpen: true } : prev
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                      >
                        我是貓頭鷹，選擇對象
                      </button>
                    </div>
                  ) : isPassPlay ||
                    (humanPlayer?.isAlive && humanPlayer.role === 'owl') ? (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300">
                        對一名玩家「咕咕叫」（不可連兩晚對同一人），使其隔天白天投票自帶 1 票！
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={selectedTargetId === null}
                          onClick={() => submitOwlAction(selectedTargetId)}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          {selectedTargetId
                            ? `對 ${selectedTargetId}號 咕咕叫`
                            : '請在左側點選目標'}
                        </button>
                        <button
                          type="button"
                          onClick={() => submitOwlAction(null)}
                          className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm cursor-pointer"
                        >
                          略過
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        穀倉屋頂傳來貓頭鷹的咕咕叫聲，正在選定隔天自帶 1 票的對象...
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAINightStep}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          確定，繼續下一步
                        </button>
                        <button
                          type="button"
                          onClick={handleFastForwardAINight}
                          className="py-2.5 px-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          略過待機
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 7. NIGHT_SCARECROW */}
              {gameState.phase === 'NIGHT_SCARECROW' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-amber-300 text-sm font-bold">
                    <Users className="w-4 h-4" />
                    牧場稻草人行動（夜間嚇唬）
                  </div>
                  {isPassPlay && !gameState.passPlayCurtainOpen ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-sm text-slate-300">
                        請【牧場稻草人】接過裝置並睜眼選擇嚇唬對象。
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? { ...prev, passPlayCurtainOpen: true } : prev
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                      >
                        我是稻草人，選擇嚇唬對象
                      </button>
                    </div>
                  ) : isPassPlay ||
                    (humanPlayer?.isAlive && humanPlayer.role === 'scarecrow') ? (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300">
                        站到一名玩家身旁嚇唬牠（不可連兩晚嚇同一人），讓牠明天白天只能比手畫腳無法發言。
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={selectedTargetId === null}
                          onClick={() => submitScarecrowAction(selectedTargetId)}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          {selectedTargetId
                            ? `嚇唬 ${selectedTargetId}號`
                            : '請在左側點選目標'}
                        </button>
                        <button
                          type="button"
                          onClick={() => submitScarecrowAction(null)}
                          className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm cursor-pointer"
                        >
                          略過
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        夜風吹過稻草人的草帽，影子在牧場上晃動，準備嚇唬一名玩家使其明天禁言...
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAINightStep}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          確定，繼續下一步
                        </button>
                        <button
                          type="button"
                          onClick={handleFastForwardAINight}
                          className="py-2.5 px-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          略過待機
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 7b. NIGHT_BELL */}
              {gameState.phase === 'NIGHT_BELL' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-amber-300 text-sm font-bold">
                    <Bell className="w-4 h-4" />
                    牧場鈴鐺羊行動（搖響大鈴鐺）
                  </div>
                  {isPassPlay && !gameState.passPlayCurtainOpen ? (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-sm text-slate-300">
                        請【牧場鈴鐺羊】接過裝置睜眼（剩餘可搖響次數：{gameState.bellUsesRemaining} 次）。
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? { ...prev, passPlayCurtainOpen: true } : prev
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                      >
                        我是鈴鐺羊，決定是否搖鈴
                      </button>
                    </div>
                  ) : isPassPlay ||
                    (humanPlayer?.isAlive && humanPlayer.role === 'bell_sheep') ? (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        搖響大鈴鐺後，若今晚貪吃羊有出來偷吃嫩草，天亮主持人會公布「貪吃羊就在鈴鐺羊的左邊或右邊」（但會暴露你的身分，剩餘 {gameState.bellUsesRemaining} 次）。
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={gameState.bellUsesRemaining <= 0}
                          onClick={() => submitBellAction(true)}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          搖響鈴鐺探查
                        </button>
                        <button
                          type="button"
                          onClick={() => submitBellAction(false)}
                          className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm cursor-pointer"
                        >
                          保持安靜
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        夜色深沉，牧場鈴鐺羊正輕扶著脖子上的銅鈴，思考今晚是否搖響鈴鐺探聽左右鄰座...
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAINightStep}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                        >
                          確定，繼續下一步
                        </button>
                        <button
                          type="button"
                          onClick={handleFastForwardAINight}
                          className="py-2.5 px-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          略過待機
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 8. NIGHT_TWIN_SACRIFICE */}
              {gameState.phase === 'NIGHT_TWIN_SACRIFICE' &&
                (() => {
                  const victimId = gameState.currentNight.greedyFinalTargetId;
                  const victim = gameState.players.find((p) => p.id === victimId);
                  const otherTwin = gameState.players.find(
                    (p) => p.isAlive && p.role === 'twin_sheep' && p.id !== victimId
                  );
                  if (!victim || !otherTwin) return null;
                  const canHumanChoose =
                    isPassPlay ||
                    (isOnline ? otherTwin.id === humanPlayer?.id : otherTwin.isHuman);

                  return (
                    <div className="space-y-4">
                      <div className="text-emerald-300 text-sm font-bold">
                        雙胞胎心電感應（代替受罰抉擇）
                      </div>
                      {isPassPlay && !gameState.passPlayCurtainOpen ? (
                        <div className="py-4 text-center space-y-3">
                          <p className="text-sm text-slate-300">
                            請【未遇襲的雙胞胎小羊】接過裝置睜眼！
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setGameState((prev) =>
                                prev ? { ...prev, passPlayCurtainOpen: true } : prev
                              )
                            }
                            className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
                          >
                            查看同伴狀況
                          </button>
                        </div>
                      ) : canHumanChoose ? (
                        <div className="space-y-3">
                          <p className="text-sm text-slate-200 leading-relaxed">
                            你的雙胞胎同伴{' '}
                            <strong>
                              {victim.id}號 {victim.name}
                            </strong>{' '}
                            今晚被貪吃羊陷害即將出局！你要代替牠受罰離場嗎？
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => submitTwinSacrifice(otherTwin.id)}
                              className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
                            >
                              我代替同伴受罰
                            </button>
                            <button
                              type="button"
                              onClick={() => submitTwinSacrifice(null)}
                              className="py-2.5 px-4 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm cursor-pointer"
                            >
                              不代替
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <p className="text-sm text-slate-300 leading-relaxed">
                            雙胞胎小羊正在暗夜裡做出最後的心電感應抉擇...
                          </p>
                          <button
                            type="button"
                            onClick={handleConfirmAINightStep}
                            className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                          >
                            確定，迎接天亮
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
                </>
              )}

              {/* 9. DAWN_ANNOUNCE */}
              {gameState.phase === 'DAWN_ANNOUNCE' && (
                <div className="space-y-4">
                  <h3 className="font-display text-xl font-bold">
                    第 {gameState.day} 天清晨 · 主持人公告
                  </h3>
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950 space-y-2 leading-relaxed">
                    <p className="font-semibold">
                      {gameState.moderatorAnnouncement?.message ??
                        `牧場目前還剩下 ${gameState.grassRemaining} 株黃金嫩草。`}
                    </p>
                  </div>

                  {isOnline ? (
                    (() => {
                      const readySeats = gameState.onlineReadySeats ?? [];
                      const aliveHumanIds = gameState.players
                        .filter((p) => p.isAlive && p.isHuman)
                        .map((p) => p.id);
                      const readyCount = aliveHumanIds.filter((id) =>
                        readySeats.includes(id)
                      ).length;
                      const myReady = Boolean(
                        humanPlayer && readySeats.includes(humanPlayer.id)
                      );
                      const myAlive = Boolean(humanPlayer?.isAlive);

                      return (
                        <div className="space-y-2.5">
                          <div className="text-xs text-slate-600 text-center">
                            已詳閱公告：{readyCount} / {aliveHumanIds.length} 位存活玩家
                          </div>
                          {!myAlive || myReady ? (
                            <div className="space-y-2">
                              <div className="text-xs text-slate-500 text-center py-2 bg-slate-50 border border-slate-200 rounded-xl">
                                {myAlive
                                  ? '你已確認公告，等待其他存活玩家確認...'
                                  : '你已離場，正在等待存活玩家確認公告...'}
                              </div>
                              {isRoomHost && (
                                <button
                                  type="button"
                                  onClick={() => proceedFromDawn(true)}
                                  className="w-full py-2.5 px-4 rounded-xl border border-emerald-700 text-emerald-800 hover:bg-emerald-50 font-semibold text-xs cursor-pointer"
                                >
                                  房主強制進入下一步
                                </button>
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => proceedFromDawn(false)}
                              className="w-full py-3 px-5 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
                            >
                              {gameState.pendingTriggers.length > 0
                                ? '我已詳閱，處理出局觸發技能'
                                : '我已詳閱，展開牧場大會'}
                            </button>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    <button
                      type="button"
                      onClick={() => proceedFromDawn(false)}
                      className="w-full py-3 px-5 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
                    >
                      {gameState.pendingTriggers.length > 0
                        ? '處理出局觸發技能'
                        : '展開牧場大會（開始發言）'}
                    </button>
                  )}
                </div>
              )}

              {/* 10. PENDING_TRIGGER */}
              {gameState.phase === 'PENDING_TRIGGER' &&
                (() => {
                  const trigger = gameState.pendingTriggers[0];
                  if (!trigger) return null;
                  const actor = gameState.players.find((p) => p.id === trigger.actorId);
                  const isHumanActor =
                    isPassPlay ||
                    (isOnline ? actor?.id === humanPlayer?.id : actor?.isHuman);
                  return (
                    <div className="space-y-4">
                      <h3 className="font-display text-xl font-bold text-rose-700">
                        {trigger.type === 'iron_headbutt'
                          ? '大角公羊發動「鐵頭功」！'
                          : '大胃王羊拉人掉進「泥巴坑」！'}
                      </h3>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {actor?.id}號 {actor?.name} 臨走前脾氣發作，可以帶走場上另一名存活玩家一起出局。
                      </p>
                      {isHumanActor ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={selectedTargetId === null}
                            onClick={() => resolveTrigger(selectedTargetId)}
                            className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold text-sm cursor-pointer"
                          >
                            {selectedTargetId
                              ? `帶走 ${selectedTargetId}號`
                              : '請點選左側目標'}
                          </button>
                          <button
                            type="button"
                            onClick={() => resolveTrigger(null)}
                            className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                          >
                            放棄發動
                          </button>
                        </div>
                      ) : isOnline && actor?.isHuman ? (
                        <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
                          正在等待 {actor.id}號 {actor.name} 決定要帶走的目標...
                        </div>
                      ) : isOnline && !isRoomHost ? (
                        <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
                          {actor?.id}號 {actor?.name} 正在鎖定反擊目標，等待房主結算...
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <p className="text-sm text-slate-600">
                            {actor?.id}號 {actor?.name} 正在鎖定要一起帶走的目標...
                          </p>
                          <button
                            type="button"
                            onClick={handleConfirmAITrigger}
                            className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm cursor-pointer"
                          >
                            確定，查看反擊結果
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

              {/* 11. DAY_DISCUSSION */}
              {gameState.phase === 'DAY_DISCUSSION' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-display text-lg font-bold">
                      <MessageSquare className="w-4 h-4 text-emerald-700" />
                      牧場大會發言
                    </div>
                    {!isPassPlay &&
                      (!isOnline || isRoomHost) &&
                      gameState.speechCursor < gameState.speechOrder.length && (
                        <button
                          type="button"
                          onClick={() => setAutoSpeaking((v) => !v)}
                          className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
                        >
                          {autoSpeaking ? '暫停自動輪流' : '自動輪流發言'}
                        </button>
                      )}
                  </div>

                  {/* Daytime Instant Skills Bar (剪毛工 & 大嗓門羊) */}
                  {(canUseShearerInDay || canUseLoudSheepInDay) && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                      <div className="flex flex-wrap gap-2">
                        {canUseShearerInDay && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTargetId(null);
                              setDaySkillMode((m) =>
                                m === 'shearer' ? 'none' : 'shearer'
                              );
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                              daySkillMode === 'shearer'
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-white text-emerald-900 border-emerald-300 hover:bg-emerald-50'
                            }`}
                          >
                            <Scissors className="w-3.5 h-3.5" />
                            {daySkillMode === 'shearer'
                              ? '取消剪毛工技能'
                              : '剪毛工：亮出大剪刀'}
                          </button>
                        )}
                        {canUseLoudSheepInDay && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTargetId(null);
                              setDaySkillMode((m) =>
                                m === 'loud_sheep' ? 'none' : 'loud_sheep'
                              );
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                              daySkillMode === 'loud_sheep'
                                ? 'bg-rose-700 text-white border-rose-700'
                                : 'bg-white text-rose-900 border-rose-300 hover:bg-rose-50'
                            }`}
                          >
                            <Megaphone className="w-3.5 h-3.5" />
                            {daySkillMode === 'loud_sheep'
                              ? '取消大聲咩叫'
                              : '大嗓門羊：大聲咩叫（自爆）'}
                          </button>
                        )}
                      </div>

                      {daySkillMode === 'shearer' && aliveShearer && (
                        <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                          <span className="text-slate-700">
                            點選左側任一羊剪毛：剪對對方出局且立刻入夜，剪錯則自己離場！
                          </span>
                          <button
                            type="button"
                            disabled={selectedTargetId === null}
                            onClick={() =>
                              selectedTargetId &&
                              executeShearerCut(aliveShearer.id, selectedTargetId)
                            }
                            className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white font-bold shrink-0 cursor-pointer"
                          >
                            {selectedTargetId ? `剪 ${selectedTargetId}號` : '請選目標'}
                          </button>
                        </div>
                      )}

                      {daySkillMode === 'loud_sheep' && aliveLoudSheep && (
                        <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                          <span className="text-slate-700">
                            點選左側任一羊一同嚇跑出局，直接打斷發言進入黑夜！
                          </span>
                          <button
                            type="button"
                            disabled={selectedTargetId === null}
                            onClick={() =>
                              selectedTargetId &&
                              executeLoudSheepScream(aliveLoudSheep.id, selectedTargetId)
                            }
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold shrink-0 cursor-pointer"
                          >
                            {selectedTargetId ? `嚇跑 ${selectedTargetId}號` : '請選目標'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {isPassPlay ? (
                    <div className="space-y-4">
                      <p className="text-sm text-slate-700 leading-relaxed">
                        請存活的玩家輪流發言推理！
                        {gameState.silencedByScarecrowId
                          ? `（注意：${gameState.silencedByScarecrowId}號昨晚被稻草人嚇到，今日禁止開口，只能比手畫腳！）`
                          : ''}
                        {gameState.spitSilencedIds.length > 0
                          ? `（注意：${gameState.spitSilencedIds.map((id) => `${id}號`).join('、')} 昨晚被羊駝吐了口水，今日無法投票，發言只能說「呸呸呸！」）`
                          : ''}
                      </p>
                      <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
                        建議發言順序：
                        {(gameState.speechOrder.length > 0
                          ? gameState.speechOrder
                              .map((id) => alivePlayers.find((p) => p.id === id))
                              .filter((p): p is NonNullable<typeof p> => Boolean(p))
                          : alivePlayers
                        )
                          .map((p) => `${p.id}號${p.name}`)
                          .join(' → ')}
                      </div>
                      <button
                        type="button"
                        onClick={enterVotingPhase}
                        className="w-full py-3 px-5 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
                      >
                        討論完畢，進入投票表決
                      </button>
                    </div>
                  ) : (
                    <>
                      <div
                        ref={speechContainerRef}
                        className="max-h-60 overflow-y-auto space-y-2.5 pr-1"
                      >
                        {todaySpeeches.length === 0 ? (
                          <div className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-xl">
                            點擊下方按鈕開始今日牧場大會發言。
                          </div>
                        ) : (
                          todaySpeeches.map((sp) => (
                            <div
                              key={sp.id}
                              className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-sm space-y-1"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-[#16241B]">
                                  {sp.speakerId}號 {sp.speakerName}
                                </span>
                                {sp.accusedId && (
                                  <span className="text-rose-700 font-medium">
                                    懷疑 {sp.accusedId}號
                                  </span>
                                )}
                              </div>
                              <p className="text-slate-700 leading-relaxed">{sp.text}</p>
                            </div>
                          ))
                        )}
                      </div>

                      {gameState.speechCursor >= gameState.speechOrder.length ? (
                        isOnline && !isRoomHost ? (
                          <div className="text-xs text-slate-500 text-center py-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                            全體發言完畢，正在進入投票表決...
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={enterVotingPhase}
                            className="w-full py-3 px-5 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
                          >
                            全體發言完畢，進入投票表決
                          </button>
                        )
                      ) : currentSpeakerId === humanPlayer?.id ? (
                        gameState.spitSilencedIds.includes(humanPlayer.id) ? (
                          <div className="space-y-3 pt-2 border-t border-slate-100">
                            <div className="text-xs font-bold text-sky-900 bg-sky-50 border border-sky-200 rounded-lg p-3 flex items-center gap-2">
                              <Droplets className="w-4 h-4 shrink-0 text-sky-600" />
                              <span>
                                你昨晚對羊駝／草泥馬動手，被吐了滿臉口水！今天無法投票，且發言只能喊「呸呸呸」！
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={submitHumanSpeech}
                              className="w-full py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
                            >
                              大喊：呸呸呸！
                            </button>
                          </div>
                        ) : gameState.silencedByScarecrowId === humanPlayer.id ? (
                          <div className="space-y-3 pt-2 border-t border-slate-100">
                            <div className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                              你昨晚被牧場稻草人嚇得說不出話，今天只能比手畫腳（但稍後仍可正常投票）！
                            </div>
                            <button
                              type="button"
                              onClick={submitHumanSpeech}
                              className="w-full py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
                            >
                              比手畫腳跳過發言
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-3 pt-2 border-t border-slate-100">
                            <div className="text-xs font-bold text-emerald-800">
                              輪到你發言了（{humanPlayer.id}號 {humanPlayer.name}）
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <select
                                value={speechClaimRole}
                                onChange={(e) =>
                                  setSpeechClaimRole(e.target.value as RoleId | '')
                                }
                                className="px-2.5 py-2 rounded-lg border border-slate-200 text-xs bg-white"
                              >
                                <option value="">立場：低調表水好羊</option>
                                <option value="shepherd_dog">聲稱自己是牧羊犬</option>
                                <option value="herbalist">聲稱自己是草藥師</option>
                                <option value="guardian">聲稱自己是牧羊人</option>
                              </select>
                              <select
                                value={speechAccusedId}
                                onChange={(e) =>
                                  setSpeechAccusedId(
                                    e.target.value ? Number(e.target.value) : ''
                                  )
                                }
                                className="px-2.5 py-2 rounded-lg border border-slate-200 text-xs bg-white"
                              >
                                <option value="">暫不點名懷疑對象</option>
                                {alivePlayers
                                  .filter((p) => p.id !== humanPlayer.id)
                                  .map((p) => (
                                    <option key={p.id} value={p.id}>
                                      懷疑 {p.id}號 {p.name}
                                    </option>
                                  ))}
                              </select>
                            </div>
                            <textarea
                              rows={2}
                              value={speechText}
                              onChange={(e) => setSpeechText(e.target.value)}
                              placeholder="輸入你的推理發言（留空則依所選立場自動產生）"
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
                            />
                            <button
                              type="button"
                              onClick={submitHumanSpeech}
                              className="w-full py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
                            >
                              送出發言
                            </button>
                          </div>
                        )
                      ) : isOnline ? (
                        (() => {
                          const currentSpeaker = gameState.players.find(
                            (p) => p.id === currentSpeakerId
                          );
                          if (currentSpeaker?.isHuman) {
                            return (
                              <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                                等待 {currentSpeaker.id}號 {currentSpeaker.name} 發言中...
                              </div>
                            );
                          }
                          if (!isRoomHost) {
                            return (
                              <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                                等待房主推進 AI（{currentSpeakerId}號{' '}
                                {currentSpeaker?.name ?? ''}）發言...
                              </div>
                            );
                          }
                          return (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={handleNextAISpeech}
                                className="flex-1 py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
                              >
                                聆聽下一位 AI 發言（{currentSpeakerId}號）
                              </button>
                              <button
                                type="button"
                                onClick={() => setAutoSpeaking(true)}
                                className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <SkipForward className="w-3.5 h-3.5" />
                                自動輪播
                              </button>
                            </div>
                          );
                        })()
                      ) : (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={handleNextAISpeech}
                            className="flex-1 py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
                          >
                            聆聽下一位發言（{currentSpeakerId}號）
                          </button>
                          <button
                            type="button"
                            onClick={() => setAutoSpeaking(true)}
                            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                            自動輪播
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* 12. DAY_VOTING */}
              {gameState.phase === 'DAY_VOTING' && (
                <div className="space-y-4">
                  <h3 className="font-display text-xl font-bold">
                    {gameState.voteTieCandidates
                      ? '平票加賽投票'
                      : '投票將嫌疑羊關進柵欄'}
                  </h3>

                  {gameState.cursedByOwlId && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      貓頭鷹咕咕叫效果：{gameState.cursedByOwlId}號 本輪開票將自帶 1 票！
                    </div>
                  )}

                  {lastVoteSummary && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                      {lastVoteSummary.outcomeText}
                    </div>
                  )}

                  {isPassPlay ? (
                    (() => {
                      const currentVoterId =
                        gameState.passPlayQueue[gameState.passPlayCursor];
                      const currentVoter = gameState.players.find(
                        (p) => p.id === currentVoterId
                      );
                      if (!currentVoter) return null;

                      if (!gameState.passPlayCurtainOpen) {
                        return (
                          <div className="py-4 text-center space-y-3">
                            <p className="text-sm text-slate-700">
                              請{' '}
                              <strong>
                                {currentVoter.id}號 {currentVoter.name}
                              </strong>{' '}
                              接過裝置進行秘密投票（{gameState.passPlayCursor + 1} /{' '}
                              {gameState.passPlayQueue.length}）
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setGameState((prev) =>
                                  prev ? { ...prev, passPlayCurtainOpen: true } : prev
                                )
                              }
                              className="w-full py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
                            >
                              開始投票
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-3">
                          <p className="text-sm text-slate-700">
                            {currentVoter.id}號 {currentVoter.name}，請點選左側座位投出你的一票。
                            {currentVoter.role === 'twin_sheep'
                              ? '（雙胞胎小羊不可互投）'
                              : ''}
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={selectedTargetId === null}
                              onClick={() => submitPassPlayVote(selectedTargetId)}
                              className="flex-1 py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] disabled:opacity-40 text-white font-bold text-sm cursor-pointer"
                            >
                              {selectedTargetId
                                ? `投票給 ${selectedTargetId}號`
                                : '請在左側點選嫌疑羊'}
                            </button>
                            <button
                              type="button"
                              onClick={() => submitPassPlayVote(null)}
                              className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                            >
                              棄票
                            </button>
                          </div>
                        </div>
                      );
                    })()
                  ) : isOnline ? (
                    (() => {
                      const eligibleHumans = gameState.players.filter(
                        (p) =>
                          p.isHuman &&
                          p.isAlive &&
                          p.hasVote &&
                          !gameState.spitSilencedIds.includes(p.id)
                      );
                      const votedCount = eligibleHumans.filter((p) =>
                        Object.prototype.hasOwnProperty.call(
                          gameState.onlineVotes ?? {},
                          p.id
                        )
                      ).length;
                      const myAlreadyVoted = Boolean(
                        humanPlayer &&
                          Object.prototype.hasOwnProperty.call(
                            gameState.onlineVotes ?? {},
                            humanPlayer.id
                          )
                      );
                      const canVote = Boolean(
                        humanPlayer?.isAlive &&
                          humanPlayer?.hasVote &&
                          !gameState.spitSilencedIds.includes(humanPlayer.id)
                      );

                      return (
                        <div className="space-y-3">
                          <div className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                            線上投票進度：{votedCount} / {eligibleHumans.length} 位真人玩家已完成投票
                          </div>

                          {myAlreadyVoted ? (
                            <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                              你已完成本輪投票，正在等待其他玩家投票...
                            </div>
                          ) : canVote ? (
                            <div className="space-y-3">
                              <p className="text-sm text-slate-700">
                                {gameState.voteTieCandidates
                                  ? `僅能投票給平票候選人：${gameState.voteTieCandidates
                                      .map((id) => `${id}號`)
                                      .join('、')}`
                                  : '請從左側點選你認為是貪吃羊的玩家並送出投票。'}
                              </p>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={selectedTargetId === null}
                                  onClick={() => submitSoloVote(selectedTargetId)}
                                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] disabled:opacity-40 text-white font-bold text-sm cursor-pointer"
                                >
                                  {selectedTargetId
                                    ? `確認投給 ${selectedTargetId}號`
                                    : '請在左側點選嫌疑羊'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => submitSoloVote(null)}
                                  className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                                >
                                  棄票
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
                              {humanPlayer &&
                              gameState.spitSilencedIds.includes(humanPlayer.id)
                                ? '你昨晚被羊駝／草泥馬吐了一臉口水，今天無法參與投票，正在等待其他玩家投票...'
                                : humanPlayer?.revealedIdiot
                                  ? '你已翻牌為呆萌綿羊失去投票權，正在等待存活羊群表決...'
                                  : '你已出局，正在等待場上存活玩家完成投票...'}
                            </div>
                          )}
                        </div>
                      );
                    })()
                  ) : humanPlayer?.isAlive &&
                    humanPlayer?.hasVote &&
                    !gameState.spitSilencedIds.includes(humanPlayer.id) ? (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-700">
                        {gameState.voteTieCandidates
                          ? `僅能投票給平票候選人：${gameState.voteTieCandidates
                              .map((id) => `${id}號`)
                              .join('、')}`
                          : '請從左側點選你認為是貪吃羊的玩家，送出後即刻統計全員票數。'}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={selectedTargetId === null}
                          onClick={() => submitSoloVote(selectedTargetId)}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] disabled:opacity-40 text-white font-bold text-sm cursor-pointer"
                        >
                          {selectedTargetId
                            ? `確認投給 ${selectedTargetId}號`
                            : '請在左側點選嫌疑羊'}
                        </button>
                        <button
                          type="button"
                          onClick={() => submitSoloVote(null)}
                          className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                        >
                          棄票
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-600">
                        {humanPlayer && gameState.spitSilencedIds.includes(humanPlayer.id)
                          ? '你昨晚被羊駝／草泥馬吐了一臉口水，今天無法參與投票！'
                          : humanPlayer?.revealedIdiot
                            ? '你已翻牌為呆萌綿羊失去投票權，由場上其他存活羊群進行表決。'
                            : '你已出局，由存活羊群進行本輪表決。'}
                      </p>
                      <button
                        type="button"
                        onClick={() => submitSoloVote(null)}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
                      >
                        結算本輪牧場投票
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* 12b. DAY_SCAPEGOAT_DECISION */}
              {gameState.phase === 'DAY_SCAPEGOAT_DECISION' &&
                gameState.pendingVoteOutcome &&
                (() => {
                  const outcome = gameState.pendingVoteOutcome;
                  const scapegoat = gameState.players.find(
                    (p) => p.isAlive && p.role === 'scapegoat'
                  );
                  if (!scapegoat) return null;
                  const isHumanActor =
                    isPassPlay ||
                    (isOnline ? scapegoat.id === humanPlayer?.id : scapegoat.isHuman);
                  const topNames = outcome.topIds
                    .map((id) => {
                      const p = gameState.players.find((pl) => pl.id === id);
                      return p ? `${p.id}號 ${p.name}` : `${id}號`;
                    })
                    .join('、');

                  if (isOnline && !isHumanActor) {
                    return (
                      <div className="space-y-3">
                        <h3 className="font-display text-xl font-bold">
                          投票結果確認中
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          牧場大會投票已結束，正在確認最終結算結果...
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 text-amber-800 text-sm font-bold">
                        <HeartHandshake className="w-4 h-4" />
                        替罪羔羊關鍵時刻
                      </div>
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950 leading-relaxed">
                        {outcome.isTie
                          ? `投票出現平手（${topNames} 各得 ${outcome.maxVotes} 票）！`
                          : `投票戰況膠著，${topNames} 僅以 1 票之差（${outcome.maxVotes} 票）面臨被關進柵欄！`}
                      </div>

                      {isPassPlay && !gameState.passPlayCurtainOpen ? (
                        <div className="py-4 text-center space-y-3">
                          <p className="text-sm text-slate-700">
                            請【替罪羔羊】接過裝置決定是否站出來大喊「都是我吃的！」（若放棄則不會暴露身分）。
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setGameState((prev) =>
                                prev ? { ...prev, passPlayCurtainOpen: true } : prev
                              )
                            }
                            className="w-full py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm cursor-pointer"
                          >
                            我是替罪羔羊，查看抉擇
                          </button>
                        </div>
                      ) : isHumanActor ? (
                        <div className="space-y-3">
                          <p className="text-sm text-slate-700 leading-relaxed">
                            你可以主動代替出局、指定明日首位發言者，並感動貪吃羊使其今晚無法出來偷吃！
                          </p>
                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-slate-700">
                              若選擇挺身而出，指定明日首位發言者：
                            </label>
                            <select
                              value={scapegoatSpeakerId}
                              onChange={(e) =>
                                setScapegoatSpeakerId(
                                  e.target.value ? Number(e.target.value) : ''
                                )
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
                            >
                              <option value="">自動依序輪流</option>
                              {alivePlayers
                                .filter((p) => p.id !== scapegoat.id)
                                .map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.id}號 {p.name}
                                  </option>
                                ))}
                            </select>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                resolveScapegoatDecisionWrapper(
                                  true,
                                  scapegoatSpeakerId ? Number(scapegoatSpeakerId) : null
                                )
                              }
                              className="flex-1 py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm cursor-pointer"
                            >
                              大喊「都是我吃的！」代替出局
                            </button>
                            <button
                              type="button"
                              onClick={() => resolveScapegoatDecisionWrapper(false, null)}
                              className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                            >
                              保持沉默
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <p className="text-sm text-slate-600 leading-relaxed">
                            牧場上有「替罪羔羊」正在猶豫是否要在此關鍵時刻挺身而出頂罪...
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              const decision = computeAIScapegoatDecision(gameState);
                              resolveScapegoatDecisionWrapper(
                                decision.intervene,
                                decision.firstSpeakerId
                              );
                            }}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
                          >
                            確定，查看投票最終結果
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

              {/* 12c. DAY_RUMINATING_SPIT */}
              {gameState.phase === 'DAY_RUMINATING_SPIT' &&
                (() => {
                  const ruminating = gameState.players.find(
                    (p) => p.isAlive && p.role === 'ruminating_sheep'
                  );
                  if (!ruminating) return null;
                  const isHumanActor =
                    isPassPlay ||
                    (isOnline
                      ? ruminating.id === humanPlayer?.id
                      : ruminating.isHuman);

                  if (isOnline && !isHumanActor) {
                    return (
                      <div className="space-y-3">
                        <h3 className="font-display text-xl font-bold">
                          黃昏階段結算中
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          投票已結束，牧場即將入夜，正在進行黃昏結算...
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-4">
                      <h3 className="font-display text-xl font-bold text-rose-700">
                        黃昏暗號 · 反芻羊吐草渣頂罪
                      </h3>
                      {isPassPlay && !gameState.passPlayCurtainOpen ? (
                        <div className="py-4 text-center space-y-3">
                          <p className="text-sm text-slate-700">
                            白天投票結束！請嘴裡仍含著草渣的【反芻羊】接過裝置並選擇頂罪對象。
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setGameState((prev) =>
                                prev ? { ...prev, passPlayCurtainOpen: true } : prev
                              )
                            }
                            className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm cursor-pointer"
                          >
                            我是反芻羊，吐出草渣
                          </button>
                        </div>
                      ) : isHumanActor ? (
                        <div className="space-y-3">
                          <p className="text-sm text-slate-700 leading-relaxed">
                            請從左側點選任一名存活玩家，將昨晚含在嘴裡的草渣吐到牠身上，讓牠直接替你頂罪出局！
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={selectedTargetId === null}
                              onClick={() => resolveRuminatingSpit(selectedTargetId)}
                              className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold text-sm cursor-pointer"
                            >
                              {selectedTargetId
                                ? `把草渣吐在 ${selectedTargetId}號 身上`
                                : '請在左側點選頂罪對象'}
                            </button>
                            <button
                              type="button"
                              onClick={() => resolveRuminatingSpit(null)}
                              className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                            >
                              放棄吐出
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <p className="text-sm text-slate-600 leading-relaxed">
                            投票剛結束，嘴裡含著草渣的反芻羊正在秘密比暗號，準備把草渣吐在某隻羊身上頂罪...
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              const targetId = computeAIRuminatingSpitTarget(gameState);
                              resolveRuminatingSpit(targetId);
                            }}
                            className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm cursor-pointer"
                          >
                            確定，揭曉頂罪結果
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

              {/* 13. GAME_OVER */}
              {gameState.phase === 'GAME_OVER' && gameState.victory && (
                <div className="space-y-5">
                  <div
                    className={`p-4 rounded-xl border ${
                      gameState.victory.winner === 'good'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : 'bg-rose-50 border-rose-200 text-rose-950'
                    }`}
                  >
                    <div className="text-xs font-bold">
                      {gameState.victory.winner === 'good'
                        ? '好羊陣營勝利'
                        : '貪吃羊陣營勝利'}
                    </div>
                    <h3 className="font-display text-2xl font-bold mt-1">
                      {gameState.victory.title}
                    </h3>
                    <p className="text-sm mt-2 leading-relaxed">
                      {gameState.victory.reason}
                    </p>
                  </div>

                  {lastVoteSummary && (
                    <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                      <div className="font-semibold text-slate-800">最終輪投票結果：</div>
                      <div>{lastVoteSummary.outcomeText}</div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2.5">
                    {!isOnline && (
                      <button
                        type="button"
                        onClick={onRestartSameConfig}
                        className="flex-1 py-3 px-5 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer whitespace-nowrap"
                      >
                        再玩一局
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onReturnLobby}
                      className={`${
                        isOnline
                          ? 'flex-1 py-3 px-5 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold'
                          : 'py-3 px-5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold'
                      } text-sm cursor-pointer whitespace-nowrap`}
                    >
                      {isOnline ? '回到牧場大廳開新房間' : '回到牧場大廳'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {lastVoteSummary &&
              gameState.phase !== 'DAY_VOTING' &&
              gameState.phase !== 'GAME_OVER' && (
                <div className={`rounded-2xl border p-4 space-y-2 text-xs ${panelTheme}`}>
                  <div className="font-bold">上一輪牧場投票結果</div>
                  <p className={isNight ? 'text-slate-300' : 'text-slate-700'}>
                    {lastVoteSummary.outcomeText}
                  </p>
                  <div
                    className={`pt-1 flex flex-wrap gap-x-3 gap-y-1 ${
                      isNight ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    {lastVoteSummary.details.map((d, idx) => (
                      <span key={idx}>
                        {d.voterName} → {d.targetName ?? '棄票'}
                      </span>
                    ))}
                  </div>
                </div>
              )}

            {/* Pasture Chronicle Log */}
            <div className={`rounded-2xl border p-5 space-y-3 ${panelTheme}`}>
              <h3 className="font-display text-base font-bold">牧場記事簿</h3>
              <div className="max-h-56 overflow-y-auto space-y-2 pr-1 text-xs">
                {[...gameState.logs].reverse().map((log) => (
                  <div
                    key={log.id}
                    className={`pb-2 border-b last:border-b-0 ${
                      isNight
                        ? 'border-slate-800 text-slate-300'
                        : 'border-slate-100 text-slate-700'
                    }`}
                  >
                    <span className="font-mono-tabular font-semibold mr-2 opacity-75">
                      第{log.day}天
                    </span>
                    <span>{log.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
