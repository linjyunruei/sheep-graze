/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AdminLoginModal } from './components/AdminLoginModal';
import { CodexView } from './components/CodexView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameArena } from './components/GameArena';
import { GodViewInspector } from './components/GodViewInspector';
import { LobbyView } from './components/LobbyView';
import { RulesView } from './components/RulesView';
import { AppView, TopBar } from './components/TopBar';
import { createInitialGameState } from './engine/gameLogic';
import { applyOnlineAction } from './engine/onlineActionProcessor';
import { auth, signInWithGoogle, signOutFirebase } from './firebase';
import {
  hostCommitOnlineGameState,
  joinOnlineRoom,
  mergePublicAndSecretState,
  normalizeRoomCode,
  submitOnlineAction,
  subscribeToHostState,
  subscribeToMySecret,
  subscribeToPendingActions,
  subscribeToRoom,
  subscribeToRoomMembers,
} from './services/onlineRoomService';
import { GameConfig, GamePhase, GameState } from './types/game';
import {
  GameActionDoc,
  GameActionType,
  PlayerSecretDoc,
  RoomDoc,
  RoomMemberDoc,
} from './types/online';
import { soundFX } from './utils/sound';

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

function AppContent() {
  const [activeView, setActiveView] = useState<AppView>('lobby');
  const [lastConfig, setLastConfig] = useState<GameConfig | null>(null);
  const [localGameState, setLocalGameState] = useState<GameState | null>(null);

  // Global Admin God-View session state
  const [isAdminAuthed, setIsAdminAuthed] = useState<boolean>(false);
  const [godViewOpen, setGodViewOpen] = useState<boolean>(false);
  const [showAdminModal, setShowAdminModal] = useState<boolean>(false);

  // Firebase Auth & Online Multiplayer state
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [initialJoinCode, setInitialJoinCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return normalizeRoomCode(params.get('room') || '');
  });
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<RoomDoc | null>(null);
  const [roomMembers, setRoomMembers] = useState<RoomMemberDoc[]>([]);
  const [mySecret, setMySecret] = useState<PlayerSecretDoc | null>(null);
  const [hostGameState, setHostGameState] = useState<GameState | null>(null);
  const [pendingActions, setPendingActions] = useState<GameActionDoc[]>([]);

  const processingActionsRef = useRef<boolean>(false);
  const processedActionIdsRef = useRef<Set<string>>(new Set());

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Auto-rejoin room if ?room=XXXXXX is in URL and user is signed in
  useEffect(() => {
    if (!authReady || !currentUser || !initialJoinCode || activeRoomCode) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await joinOnlineRoom(
          currentUser,
          initialJoinCode,
          currentUser.displayName || '牧場旅羊'
        );
        if (!cancelled && res.ok) {
          setActiveRoomCode(res.roomCode);
        }
      } catch {
        // Ignore auto-join error; user can manually retry in lobby
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, currentUser, initialJoinCode, activeRoomCode]);

  // Subscribe to Room document when activeRoomCode is set & user authenticated
  useEffect(() => {
    if (!authReady || !currentUser || !activeRoomCode) {
      setActiveRoom(null);
      setRoomMembers([]);
      setMySecret(null);
      setHostGameState(null);
      setPendingActions([]);
      return;
    }

    const unsubRoom = subscribeToRoom(activeRoomCode, (room) => {
      if (!room) {
        setActiveRoom(null);
        setActiveRoomCode(null);
        setActiveView('lobby');
        const url = new URL(window.location.href);
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
        return;
      }
      setActiveRoom(room);
    });

    return () => {
      unsubRoom();
    };
  }, [authReady, currentUser, activeRoomCode]);

  // Subscribe to room members list
  const memberUidsKey = activeRoom?.memberUids.join(',') || '';
  useEffect(() => {
    if (!authReady || !currentUser || !activeRoomCode || !activeRoom) {
      setRoomMembers([]);
      return;
    }
    const unsubMembers = subscribeToRoomMembers(
      activeRoomCode,
      activeRoom.memberUids,
      setRoomMembers
    );
    return () => unsubMembers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, currentUser, activeRoomCode, memberUidsKey]);

  // Subscribe to player's own secret document when game is playing
  useEffect(() => {
    if (
      !authReady ||
      !currentUser ||
      !activeRoomCode ||
      !activeRoom ||
      activeRoom.status === 'waiting'
    ) {
      setMySecret(null);
      return;
    }
    const unsubSecret = subscribeToMySecret(
      activeRoomCode,
      currentUser.uid,
      setMySecret
    );
    return () => unsubSecret();
  }, [authReady, currentUser, activeRoomCode, activeRoom?.status]);

  // Subscribe to HostState and PendingActions ONLY when current user is the Host
  const isRoomHost = Boolean(
    currentUser && activeRoom && activeRoom.hostUid === currentUser.uid
  );

  useEffect(() => {
    if (
      !authReady ||
      !currentUser ||
      !activeRoomCode ||
      !activeRoom ||
      !isRoomHost ||
      activeRoom.status === 'waiting'
    ) {
      setHostGameState(null);
      setPendingActions([]);
      return;
    }

    const unsubHost = subscribeToHostState(activeRoomCode, (docData) => {
      setHostGameState(docData?.gameState ?? null);
    });

    const unsubActions = subscribeToPendingActions(
      activeRoomCode,
      currentUser.uid,
      setPendingActions
    );

    return () => {
      unsubHost();
      unsubActions();
    };
  }, [authReady, currentUser, activeRoomCode, activeRoom?.status, isRoomHost]);

  // Host Action Processor Loop (authoritative & idempotent)
  useEffect(() => {
    if (
      !isRoomHost ||
      !currentUser ||
      !activeRoomCode ||
      !hostGameState ||
      pendingActions.length === 0 ||
      processingActionsRef.current
    ) {
      return;
    }

    const freshActions = pendingActions.filter(
      (a) => !processedActionIdsRef.current.has(a.actionId)
    );
    if (freshActions.length === 0) return;

    processingActionsRef.current = true;
    const appliedIds: string[] = [];
    let nextState = hostGameState;

    for (const action of freshActions) {
      processedActionIdsRef.current.add(action.actionId);
      appliedIds.push(action.actionId);
      nextState = applyOnlineAction(nextState, action);
    }

    void hostCommitOnlineGameState(
      activeRoomCode,
      currentUser.uid,
      nextState,
      appliedIds
    ).finally(() => {
      processingActionsRef.current = false;
    });
  }, [isRoomHost, currentUser, activeRoomCode, hostGameState, pendingActions]);

  // Automatically navigate into GameArena when online room starts playing
  useEffect(() => {
    if (
      activeRoom &&
      (activeRoom.status === 'playing' || activeRoom.status === 'finished') &&
      activeView === 'lobby'
    ) {
      setActiveView('game');
    }
  }, [activeRoom?.status, activeView]);

  const onlineGameState = useMemo<GameState | null>(() => {
    if (!activeRoom || activeRoom.status === 'waiting') return null;
    if (isRoomHost && hostGameState) return hostGameState;
    const pub = activeRoom.publicState as GameState | undefined;
    if (!pub || !pub.phase) return null;
    return mergePublicAndSecretState(pub, mySecret);
  }, [activeRoom, isRoomHost, hostGameState, mySecret]);

  const effectiveGameState =
    activeRoom && onlineGameState ? onlineGameState : localGameState;

  const myOnlineSeatId = useMemo(() => {
    if (!currentUser || !activeRoom?.seatUidMap) return 0;
    const found = Object.entries(activeRoom.seatUidMap).find(
      ([, uid]) => uid === currentUser.uid
    );
    return found ? Number(found[0]) : 0;
  }, [currentUser, activeRoom?.seatUidMap]);

  const handleEnterOnlineRoom = useCallback((roomCode: string) => {
    processedActionIdsRef.current.clear();
    setLocalGameState(null);
    setActiveRoomCode(roomCode);
    setInitialJoinCode(roomCode);
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    window.history.replaceState({}, '', url.toString());
  }, []);

  const handleLeaveOnlineRoom = useCallback(() => {
    processedActionIdsRef.current.clear();
    setActiveRoomCode(null);
    setActiveRoom(null);
    setRoomMembers([]);
    setMySecret(null);
    setHostGameState(null);
    setPendingActions([]);
    setInitialJoinCode('');
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  }, []);

  const handleSubmitOnlineAction = useCallback(
    async (actionType: GameActionType, payload: Record<string, unknown> = {}) => {
      if (!activeRoom || !currentUser || !effectiveGameState || !myOnlineSeatId) {
        return;
      }
      await submitOnlineAction(
        activeRoom.roomCode,
        activeRoom.hostUid,
        currentUser.uid,
        myOnlineSeatId,
        effectiveGameState.day,
        effectiveGameState.phase,
        actionType,
        payload
      );
    },
    [activeRoom, currentUser, effectiveGameState, myOnlineSeatId]
  );

  const handleHostDirectCommit = useCallback(
    async (nextState: GameState) => {
      if (!activeRoom || !currentUser || !isRoomHost) return;
      await hostCommitOnlineGameState(
        activeRoom.roomCode,
        currentUser.uid,
        nextState
      );
    },
    [activeRoom, currentUser, isRoomHost]
  );

  const isNightInGame =
    activeView === 'game' &&
    effectiveGameState !== null &&
    NIGHT_PHASES.includes(effectiveGameState.phase);

  const handleStartGame = (config: GameConfig) => {
    soundFX.click();
    const initial = createInitialGameState(config);
    setLastConfig(config);
    setLocalGameState(initial);
    setActiveView('game');
  };

  const handleRestartSameConfig = () => {
    if (activeRoom) {
      handleLeaveOnlineRoom();
      setActiveView('lobby');
      return;
    }
    if (!lastConfig) {
      setActiveView('lobby');
      return;
    }
    soundFX.click();
    const initial = createInitialGameState(lastConfig);
    setLocalGameState(initial);
    setActiveView('game');
  };

  const handlePrimaryTopBarAction = () => {
    soundFX.click();
    if (effectiveGameState && activeView !== 'game') {
      setActiveView('game');
      return;
    }
    if (activeRoom) {
      handleLeaveOnlineRoom();
      setActiveView('lobby');
      return;
    }
    if (lastConfig && activeView === 'game') {
      handleRestartSameConfig();
      return;
    }
    setActiveView('lobby');
  };

  const setGameStateDispatch: React.Dispatch<React.SetStateAction<GameState | null>> = (
    updater
  ) => {
    if (activeRoom && isRoomHost && hostGameState) {
      const next =
        typeof updater === 'function' ? updater(hostGameState) : updater;
      if (next) {
        void handleHostDirectCommit(next);
      }
      return;
    }
    setLocalGameState(updater);
  };

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        isNightInGame ? 'bg-[#0C1524]' : 'bg-[#F4F6F0]'
      }`}
    >
      <TopBar
        activeView={activeView}
        hasActiveGame={effectiveGameState !== null}
        isNight={isNightInGame}
        onNavigate={(view) => {
          soundFX.click();
          setActiveView(view);
        }}
        onPrimaryAction={handlePrimaryTopBarAction}
      />

      <main>
        {activeView === 'lobby' && (
          <LobbyView
            onStartGame={handleStartGame}
            onOpenCodex={() => {
              soundFX.click();
              setActiveView('codex');
            }}
            isAdminAuthed={isAdminAuthed}
            godViewOpen={godViewOpen}
            onOpenAdminLogin={() => setShowAdminModal(true)}
            onToggleGodView={() => setGodViewOpen((v) => !v)}
            currentUser={currentUser}
            authReady={authReady}
            activeRoom={activeRoom}
            roomMembers={roomMembers}
            initialJoinCode={initialJoinCode}
            onSignInGoogle={async () => {
              await signInWithGoogle();
            }}
            onSignOutGoogle={async () => {
              handleLeaveOnlineRoom();
              await signOutFirebase();
            }}
            onEnterOnlineRoom={handleEnterOnlineRoom}
            onLeaveOnlineRoom={handleLeaveOnlineRoom}
          />
        )}

        {activeView === 'game' && effectiveGameState && (
          <GameArena
            gameState={effectiveGameState}
            setGameState={setGameStateDispatch}
            isAdminAuthed={isAdminAuthed}
            godViewEnabled={godViewOpen}
            onOpenAdminLogin={() => setShowAdminModal(true)}
            onToggleGodView={() => setGodViewOpen((v) => !v)}
            onRestartSameConfig={handleRestartSameConfig}
            onReturnLobby={() => {
              soundFX.click();
              if (activeRoom) {
                handleLeaveOnlineRoom();
              }
              setActiveView('lobby');
            }}
            onlineContext={
              activeRoom && currentUser
                ? {
                    roomCode: activeRoom.roomCode,
                    hostUid: activeRoom.hostUid,
                    myUid: currentUser.uid,
                    mySeatId: myOnlineSeatId,
                    isRoomHost,
                    onSubmitAction: handleSubmitOnlineAction,
                    onHostCommitState: handleHostDirectCommit,
                  }
                : undefined
            }
          />
        )}

        {activeView === 'codex' && <CodexView />}

        {activeView === 'rules' && <RulesView />}
      </main>

      <AdminLoginModal
        isOpen={showAdminModal}
        onClose={() => setShowAdminModal(false)}
        onSuccess={() => {
          setIsAdminAuthed(true);
          setGodViewOpen(true);
          setShowAdminModal(false);
        }}
      />

      <GodViewInspector
        gameState={effectiveGameState}
        isOpen={isAdminAuthed && godViewOpen}
        onClosePanel={() => setGodViewOpen(false)}
        onLogout={() => {
          setIsAdminAuthed(false);
          setGodViewOpen(false);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
