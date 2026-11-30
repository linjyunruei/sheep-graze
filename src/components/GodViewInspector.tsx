import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Eye, LogOut, X } from 'lucide-react';
import { ROLES } from '../data/roles';
import { GameState } from '../types/game';

interface GodViewInspectorProps {
  gameState: GameState | null;
  isOpen: boolean;
  onClosePanel: () => void;
  onLogout: () => void;
}

export const GodViewInspector: React.FC<GodViewInspectorProps> = ({
  gameState,
  isOpen,
  onClosePanel,
  onLogout,
}) => {
  const [minimized, setMinimized] = useState(false);

  if (!isOpen) return null;

  return (
    <aside
      aria-label="上帝視角檢視器"
      className="fixed bottom-4 right-4 z-40 w-[340px] sm:w-[390px] max-w-[calc(100vw-2rem)] bg-slate-950 text-slate-100 border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden"
    >
      {/* Floating Header */}
      <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Eye className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-display text-sm font-bold text-amber-200 truncate">
            上帝視角檢視器
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            aria-label={minimized ? '展開檢視器' : '收合檢視器'}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            {minimized ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onLogout}
            title="登出管理者"
            aria-label="登出管理者"
            className="p-1.5 rounded-lg text-slate-300 hover:text-rose-300 hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClosePanel}
            title="暫時關閉視窗"
            aria-label="暫時關閉視窗"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="p-4 space-y-3 max-h-[65vh] overflow-y-auto">
          {!gameState ? (
            <div className="py-5 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-200">
                管理者已登入 · 尚未開局
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                請在大廳點擊「開始遊戲」，此檢視器將立即顯示所有玩家的角色分配與即時存活狀態。
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs text-slate-300 border-b border-slate-800 pb-2">
                <span className="font-mono-tabular">
                  第 {gameState.day} 回合 · 嫩草 {gameState.grassRemaining}/
                  {gameState.grassTotal}
                </span>
                <span className="font-mono-tabular">
                  存活 {gameState.players.filter((p) => p.isAlive).length}/
                  {gameState.players.length}
                </span>
              </div>

              <div className="divide-y divide-slate-800/80">
                {gameState.players.map((player) => {
                  const role = ROLES[player.role];
                  const isGreedy = role.faction === 'greedy';
                  return (
                    <div
                      key={player.id}
                      className={`py-2 flex items-center justify-between gap-2 text-xs ${
                        player.isAlive ? 'text-slate-100' : 'text-slate-500'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="font-mono-tabular font-bold w-8 shrink-0 text-amber-300">
                          {player.id}號
                        </span>
                        <span className="truncate font-medium">
                          {player.name}
                          {player.isHuman && gameState.config.mode === 'solo' ? ' (你)' : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-semibold ${
                            isGreedy ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {role.name}
                          {player.role === 'wolf_in_sheep_clothing'
                            ? gameState.wolfAwakened
                              ? ' (已覺醒)'
                              : ' (潛伏中)'
                            : ''}
                        </span>
                        <span className="text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={
                            !player.isAlive
                              ? 'text-rose-500 font-medium'
                              : player.revealedIdiot
                                ? 'text-amber-400 font-medium'
                                : 'text-slate-300'
                          }
                        >
                          {!player.isAlive
                            ? '出局'
                            : player.revealedIdiot
                              ? '翻牌無票'
                              : '存活'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </aside>
  );
};
