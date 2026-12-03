import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Check, Copy, LogIn, LogOut, Radio, UserPlus, Users } from 'lucide-react';
import { DEFAULT_SHEEP_NAMES, PRESETS, ROLES } from '../data/roles';
import {
  createOnlineRoom,
  hostStartOnlineGame,
  joinOnlineRoom,
  leaveOnlineWaitingRoom,
  normalizeRoomCode,
  updateMemberProfile,
  updateWaitingRoomSettings,
} from '../services/onlineRoomService';
import { GameConfig, GameMode, PresetId, RoleId } from '../types/game';
import { RoomDoc, RoomMemberDoc } from '../types/online';
import { RoleArtwork } from './RoleArtwork';

interface LobbyViewProps {
  onStartGame: (config: GameConfig) => void;
  onOpenCodex: () => void;
  isAdminAuthed: boolean;
  godViewOpen: boolean;
  onOpenAdminLogin: () => void;
  onToggleGodView: () => void;
  currentUser: User | null;
  authReady: boolean;
  activeRoom: RoomDoc | null;
  roomMembers: RoomMemberDoc[];
  initialJoinCode?: string;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onEnterOnlineRoom: (roomCode: string) => void;
  onLeaveOnlineRoom: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  onStartGame,
  onOpenCodex,
  isAdminAuthed,
  godViewOpen,
  onOpenAdminLogin,
  onToggleGodView,
  currentUser,
  authReady,
  activeRoom,
  roomMembers,
  initialJoinCode = '',
  onSignInGoogle,
  onSignOutGoogle,
  onEnterOnlineRoom,
  onLeaveOnlineRoom,
}) => {
  const [mode, setMode] = useState<GameMode>(
    activeRoom || initialJoinCode ? 'online' : 'solo'
  );
  const [preset, setPreset] = useState<PresetId>('9p');
  const [startingGrass, setStartingGrass] = useState<number>(5);
  const [slaughterEdge, setSlaughterEdge] = useState<boolean>(true);
  const [preferredRole, setPreferredRole] = useState<RoleId | 'random'>('random');
  const [customNames, setCustomNames] = useState<string[]>([...DEFAULT_SHEEP_NAMES]);
  const [backdropError, setBackdropError] = useState(false);

  // Online multiplayer UI states
  const [onlineName, setOnlineName] = useState<string>('');
  const [joinCodeInput, setJoinCodeInput] = useState<string>(initialJoinCode);
  const [onlineBusy, setOnlineBusy] = useState<boolean>(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [copiedFeedback, setCopiedFeedback] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (currentUser?.displayName && !onlineName) {
      setOnlineName(currentUser.displayName.slice(0, 20));
    }
  }, [currentUser, onlineName]);

  useEffect(() => {
    if (initialJoinCode) {
      setMode('online');
      setJoinCodeInput(normalizeRoomCode(initialJoinCode));
    }
  }, [initialJoinCode]);

  useEffect(() => {
    if (activeRoom) {
      setMode('online');
    }
  }, [activeRoom]);

  const selectedPreset = PRESETS[preset];
  const allRoleIds = Object.keys(ROLES) as RoleId[];

  const isHost =
    Boolean(activeRoom && currentUser && activeRoom.hostUid === currentUser.uid);
  const myMember =
    currentUser && roomMembers.find((m) => m.uid === currentUser.uid);

  const handlePresetChange = (nextPreset: PresetId) => {
    setPreset(nextPreset);
    setStartingGrass(PRESETS[nextPreset].defaultGrass);
    if (activeRoom && isHost && activeRoom.status === 'waiting') {
      void updateWaitingRoomSettings(
        activeRoom.roomCode,
        nextPreset,
        PRESETS[nextPreset].defaultGrass,
        activeRoom.slaughterEdge
      );
    }
  };

  const handleGrassChange = (count: number) => {
    setStartingGrass(count);
    if (activeRoom && isHost && activeRoom.status === 'waiting') {
      void updateWaitingRoomSettings(
        activeRoom.roomCode,
        activeRoom.preset,
        count,
        activeRoom.slaughterEdge
      );
    }
  };

  const handleSlaughterToggle = () => {
    const next = !slaughterEdge;
    setSlaughterEdge(next);
    if (activeRoom && isHost && activeRoom.status === 'waiting') {
      void updateWaitingRoomSettings(
        activeRoom.roomCode,
        activeRoom.preset,
        activeRoom.startingGrass,
        next
      );
    }
  };

  const handleStart = () => {
    onStartGame({
      mode,
      preset,
      startingGrass,
      slaughterEdge,
      preferredRole,
      customNames: customNames.slice(0, selectedPreset.playerCount),
    });
  };

  const handleGoogleSignIn = async () => {
    setOnlineError(null);
    setOnlineBusy(true);
    try {
      await onSignInGoogle();
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : 'Google 登入未完成，請再試一次。'
      );
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleCreateRoom = async () => {
    if (!currentUser) return;
    setOnlineError(null);
    setOnlineBusy(true);
    try {
      const code = await createOnlineRoom(
        currentUser,
        preset,
        startingGrass,
        slaughterEdge,
        onlineName || currentUser.displayName || '房主小羊'
      );
      onEnterOnlineRoom(code);
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : '建立房間失敗，請稍後再試。'
      );
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!currentUser) return;
    setOnlineError(null);
    setOnlineBusy(true);
    try {
      const res = await joinOnlineRoom(
        currentUser,
        joinCodeInput,
        onlineName || currentUser.displayName || '牧場旅羊'
      );
      if (!res.ok) {
        setOnlineError(res.error || '無法加入房間');
      } else {
        onEnterOnlineRoom(res.roomCode);
      }
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : '加入房間失敗，請確認房號與連線。'
      );
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleLeaveRoom = async () => {
    if (!currentUser || !activeRoom) return;
    setOnlineError(null);
    setOnlineBusy(true);
    try {
      await leaveOnlineWaitingRoom(currentUser.uid, activeRoom);
      onLeaveOnlineRoom();
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : '離開房間時發生錯誤');
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleToggleReady = async () => {
    if (!currentUser || !activeRoom || !myMember) return;
    setOnlineError(null);
    try {
      await updateMemberProfile(
        activeRoom.roomCode,
        currentUser.uid,
        !myMember.ready,
        onlineName || myMember.displayName
      );
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : '更新準備狀態失敗');
    }
  };

  const handleStartOnlineMatch = async () => {
    if (!activeRoom || !isHost) return;
    setOnlineError(null);
    setOnlineBusy(true);
    try {
      await hostStartOnlineGame(activeRoom, roomMembers);
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : '開始線上對局失敗，請再試一次。'
      );
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!activeRoom) return;
    const text =
      kind === 'code'
        ? activeRoom.roomCode
        : `${window.location.origin}${window.location.pathname}?room=${activeRoom.roomCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFeedback(kind);
      window.setTimeout(() => setCopiedFeedback(null), 2000);
    } catch {
      setOnlineError(`請手動複製：${text}`);
    }
  };

  const displayedPreset = activeRoom ? activeRoom.preset : preset;
  const displayedGrass = activeRoom ? activeRoom.startingGrass : startingGrass;
  const displayedSlaughter = activeRoom ? activeRoom.slaughterEdge : slaughterEdge;
  const activePresetInfo = PRESETS[displayedPreset];
  const lockRoomControls = Boolean(activeRoom && !isHost);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      {/* 2-Column Balanced Hero & Setup */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Setup Control Panel */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-emerald-800 tracking-wide">
              牧場推理桌遊 · 守護黃金嫩草
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#16241B] leading-tight text-balance">
              天黑請閉眼，守住牧場最後的黃金嫩草
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              白天大家一起守護草地，一到夜晚貪吃羊就會溜出來偷啃嫩草並陷害好羊。在草地被啃光前，揪出全部偷吃賊！
            </p>
          </div>

          <div className="space-y-5 pt-2 border-t border-slate-100">
            {/* Mode Switch */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                遊玩模式
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  disabled={Boolean(activeRoom)}
                  onClick={() => setMode('solo')}
                  className={`py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                    mode === 'solo'
                      ? 'bg-white text-[#16241B] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  單人智能推理
                </button>
                <button
                  type="button"
                  disabled={Boolean(activeRoom)}
                  onClick={() => setMode('pass_and_play')}
                  className={`py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                    mode === 'pass_and_play'
                      ? 'bg-white text-[#16241B] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  同機多人傳遞
                </button>
                <button
                  type="button"
                  onClick={() => setMode('online')}
                  className={`py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                    mode === 'online'
                      ? 'bg-white text-emerald-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5 text-emerald-600" />
                  線上多人連線
                </button>
              </div>
            </div>

            {/* Preset Size */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                牧場規模與角色配置
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(Object.keys(PRESETS) as PresetId[]).map((pid) => {
                  const p = PRESETS[pid];
                  const active = displayedPreset === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      disabled={lockRoomControls}
                      onClick={() => handlePresetChange(pid)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed ${
                        active
                          ? 'border-emerald-700 bg-emerald-50/70 text-[#16241B]'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-sm font-bold whitespace-nowrap">{p.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5 font-mono-tabular">
                        {p.playerCount} 人 · {p.defaultGrass} 株草
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-600 pt-0.5">{activePresetInfo.summary}</p>
            </div>

            {/* Grass Count & Slaughter Edge */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  開局黃金嫩草數量
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
                  {[4, 5, 6].map((count) => (
                    <button
                      key={count}
                      type="button"
                      disabled={lockRoomControls}
                      onClick={() => handleGrassChange(count)}
                      className={`py-2 rounded-lg text-sm font-semibold font-mono-tabular transition-colors cursor-pointer disabled:opacity-75 ${
                        displayedGrass === count
                          ? 'bg-white text-amber-800 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {count} 株
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  進階「屠邊」勝利條件
                </label>
                <button
                  type="button"
                  disabled={lockRoomControls}
                  onClick={handleSlaughterToggle}
                  className={`w-full py-2.5 px-3.5 rounded-xl border text-sm font-medium flex items-center justify-between transition-colors cursor-pointer disabled:opacity-75 ${
                    displayedSlaughter
                      ? 'border-amber-600/50 bg-amber-50/70 text-amber-950'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <span>屠邊規則（氣走能手或小羊）</span>
                  <span className="font-mono-tabular text-xs font-bold">
                    {displayedSlaughter ? '開啟' : '關閉'}
                  </span>
                </button>
              </div>
            </div>

            {/* Mode-Specific Panel */}
            {mode === 'solo' && (
              <div className="space-y-2">
                <label
                  htmlFor="preferred-role-select"
                  className="block text-xs font-semibold text-slate-700"
                >
                  你的扮演身分（可自由體驗 22 種牧場角色）
                </label>
                <select
                  id="preferred-role-select"
                  value={preferredRole}
                  onChange={(e) => setPreferredRole(e.target.value as RoleId | 'random')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#16241B] focus:outline-none focus:ring-2 focus:ring-emerald-700"
                >
                  <option value="random">隨機分配身分（推薦）</option>
                  {allRoleIds.map((rId) => (
                    <option key={rId} value={rId}>
                      {ROLES[rId].name}（{ROLES[rId].faction === 'greedy' ? '貪吃羊陣營' : '好羊陣營'}）
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mode === 'pass_and_play' && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  同機玩家暱稱（共 {selectedPreset.playerCount} 位）
                </label>
                <div className="grid grid-cols-3 gap-2 max-h-36 overflow-y-auto pr-1">
                  {Array.from({ length: selectedPreset.playerCount }, (_, i) => (
                    <input
                      key={i}
                      type="text"
                      value={customNames[i] ?? ''}
                      maxLength={10}
                      onChange={(e) => {
                        const copy = [...customNames];
                        copy[i] = e.target.value;
                        setCustomNames(copy);
                      }}
                      placeholder={`${i + 1}號羊`}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  ))}
                </div>
              </div>
            )}

            {mode === 'online' && (
              <div className="space-y-4 pt-1">
                {!authReady ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                    正在連接 Firebase 牧場伺服器...
                  </div>
                ) : !currentUser ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
                    <div className="text-sm font-bold text-[#16241B]">
                      登入後即可建立或加入線上房間
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      線上多人模式透過 Firestore 即時同步房間狀態、身分機密與夜晚行動，需先使用 Google 帳號完成驗證登入。
                    </p>
                    <button
                      type="button"
                      disabled={onlineBusy}
                      onClick={handleGoogleSignIn}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      {onlineBusy ? '正在開啟登入視窗...' : '使用 Google 帳號登入'}
                    </button>
                  </div>
                ) : !activeRoom ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                      <span>
                        已登入：
                        <strong className="text-[#16241B]">
                          {currentUser.displayName || currentUser.email}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={onSignOutGoogle}
                        className="text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        登出
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="online-nickname"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        牧場遊戲暱稱
                      </label>
                      <input
                        id="online-nickname"
                        type="text"
                        maxLength={20}
                        value={onlineName}
                        onChange={(e) => setOnlineName(e.target.value)}
                        placeholder="輸入你在房間顯示的名字"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <button
                        type="button"
                        disabled={onlineBusy}
                        onClick={handleCreateRoom}
                        className="py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Users className="w-4 h-4" />
                        建立房間產生房號
                      </button>

                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          maxLength={6}
                          value={joinCodeInput}
                          onChange={(e) =>
                            setJoinCodeInput(normalizeRoomCode(e.target.value))
                          }
                          placeholder="輸入6碼房號"
                          className="w-full px-3 py-2 text-sm font-mono-tabular uppercase tracking-wider rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                        />
                        <button
                          type="button"
                          disabled={onlineBusy || joinCodeInput.length !== 6}
                          onClick={handleJoinRoom}
                          className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white font-bold text-sm shrink-0 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserPlus className="w-4 h-4" />
                          加入
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-emerald-800">
                          線上等待大廳 · 即時同步中
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="font-mono-tabular text-2xl font-bold tracking-widest text-[#16241B]">
                            {activeRoom.roomCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy('code')}
                            className="px-2.5 py-1 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-xs font-semibold text-emerald-900 inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedFeedback === 'code' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedFeedback === 'code' ? '已複製' : '複製房號'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy('link')}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedFeedback === 'link' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedFeedback === 'link' ? '已複製連結' : '邀請連結'}
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={onlineBusy}
                        onClick={handleLeaveRoom}
                        className="text-xs font-semibold text-rose-700 hover:text-rose-900 cursor-pointer"
                      >
                        {isHost ? '解散房間' : '離開房間'}
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span className="font-semibold text-slate-700">
                          玩家列表（{roomMembers.length} / {activeRoom.maxPlayers} 位真人）
                        </span>
                        {roomMembers.length < activeRoom.maxPlayers && (
                          <span>
                            開局時其餘 {activeRoom.maxPlayers - roomMembers.length} 席由 AI 補位
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
                        {roomMembers.map((m, idx) => (
                          <div
                            key={m.uid}
                            className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-1.5 ${
                              m.uid === currentUser.uid
                                ? 'border-emerald-400 bg-white font-semibold'
                                : 'border-slate-200 bg-white/80'
                            }`}
                          >
                            <span className="truncate text-[#16241B]">
                              {idx + 1}. {m.displayName}
                              {m.isHost ? '（房主）' : ''}
                            </span>
                            <span
                              className={`shrink-0 font-bold ${
                                m.ready ? 'text-emerald-700' : 'text-amber-600'
                              }`}
                            >
                              {m.ready ? '已就緒' : '等待'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {onlineError && (
                  <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    {onlineError}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            {mode !== 'online' ? (
              <button
                type="button"
                onClick={handleStart}
                className="flex-1 min-w-[180px] py-3 px-6 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-base transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              >
                開始遊戲
              </button>
            ) : activeRoom ? (
              isHost ? (
                <button
                  type="button"
                  disabled={onlineBusy || roomMembers.length === 0}
                  onClick={handleStartOnlineMatch}
                  className="flex-1 min-w-[180px] py-3 px-6 rounded-xl bg-[#174E36] hover:bg-[#113B29] disabled:opacity-50 text-white font-bold text-base transition-colors cursor-pointer"
                >
                  {onlineBusy
                    ? '正在發牌同步中...'
                    : `開始線上對局（${roomMembers.length} 真人 + ${Math.max(
                        0,
                        activeRoom.maxPlayers - roomMembers.length
                      )} AI）`}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={onlineBusy}
                  onClick={handleToggleReady}
                  className={`flex-1 min-w-[180px] py-3 px-6 rounded-xl font-bold text-base transition-colors cursor-pointer ${
                    myMember?.ready
                      ? 'bg-amber-600 hover:bg-amber-700 text-white'
                      : 'bg-[#174E36] hover:bg-[#113B29] text-white'
                  }`}
                >
                  {myMember?.ready ? '已準備就緒（等待房主開局）' : '點擊準備就緒'}
                </button>
              )
            ) : (
              <div className="flex-1 min-w-[180px] py-3 px-4 rounded-xl bg-slate-100 text-slate-600 text-sm font-medium text-center">
                請先建立房間或輸入房號加入對局
              </div>
            )}

            <button
              type="button"
              onClick={onOpenCodex}
              className="py-3 px-5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              查看 22 種角色
            </button>
          </div>
        </div>

        {/* Visual Pasture Hero Panel */}
        <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 min-h-[380px] bg-emerald-950 flex flex-col justify-end">
          {!backdropError ? (
            <img
             src={`${import.meta.env.BASE_URL}src/assets/images/meadow_day_backdrop_1795907919422.jpg`}
              alt=" sunlit golden grass pasture"
              referrerPolicy="no-referrer"
              onError={() => setBackdropError(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-800 via-emerald-950 to-slate-900" />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />

          <div className="relative z-10 p-6 sm:p-8 text-white space-y-5">
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-amber-300">
                22 種牧場角色同台登場 · 支援線上即時連線
              </div>
              <h2 className="font-display text-2xl font-bold text-balance">
                催眠干擾、鈴鐺偵查、反芻頂罪與牧場攻防戰
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                ['greedy_sheep', 'shepherd_dog', 'herbalist', 'guardian'] as RoleId[]
              ).map((rId) => (
                <div
                  key={rId}
                  className="bg-black/45 backdrop-blur-sm border border-white/15 rounded-xl p-2.5 flex items-center gap-2.5"
                >
                  <RoleArtwork roleId={rId} size="sm" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {ROLES[rId].name}
                    </div>
                    <div className="text-[11px] text-slate-300 truncate">
                      {ROLES[rId].faction === 'greedy' ? '偷吃集團' : '牧場守護者'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3-Column Overview Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="text-xs font-semibold text-amber-800">
            偷吃集團 · 八位貪吃高手
          </div>
          <h3 className="font-display text-lg font-bold text-[#16241B]">
            反芻延遲、催眠綿羊、披羊皮的狼
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            反芻羊能隔天吐草渣讓人頂罪、催眠綿羊可讓神職睡過頭失效，披著羊皮的狼連自己都騙過並靜待覺醒！
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="text-xs font-semibold text-emerald-800">
            牧場能手 · 十三位守護神職
          </div>
          <h3 className="font-display text-lg font-bold text-[#16241B]">
            鈴鐺情報、除草護草與羊駝反擊
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            鈴鐺羊探查鄰座氣息、除草機山羊阻止掉草、替罪羔羊能關鍵頂罪擋刀，羊駝更會朝偷襲者吐滿臉口水！
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="text-xs font-semibold text-slate-700">
            線上多人 · 單人推理 · 同機傳遞
          </div>
          <h3 className="font-display text-lg font-bold text-[#16241B]">
            建立房號與好友即時同步開局
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            隨時建立 6 碼房號邀請好友連線同樂，人數未滿時由 AI 小羊自動補位，身分與夜晚情報各自加密隔離同步！
          </p>
        </div>
      </section>

      {/* Discreet hidden Administrator Login trigger */}
      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={isAdminAuthed ? onToggleGodView : onOpenAdminLogin}
          className="text-xs text-slate-400 opacity-35 hover:opacity-100 focus-visible:opacity-100 hover:text-slate-700 transition-opacity cursor-pointer px-2 py-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          {isAdminAuthed
            ? godViewOpen
              ? '隱藏上帝視角檢視器'
              : '開啟上帝視角檢視器'
            : '管理者登入'}
        </button>
      </div>
    </div>
  );
};
