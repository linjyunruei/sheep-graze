import React from 'react';
import { Check, ShieldAlert, Skull, Vote } from 'lucide-react';
import { ROLES } from '../data/roles';
import { Player } from '../types/game';
import { RoleArtwork } from './RoleArtwork';

interface PlayerSeatCardProps {
  player: Player;
  isNight: boolean;
  showRole: boolean;
  isSelf: boolean;
  isSelected: boolean;
  isSelectable: boolean;
  voteCount?: number;
  isSpeaking?: boolean;
  inspectedResult?: 'good' | 'greedy' | null;
  statusTag?: string | null;
  onSelect?: (playerId: number) => void;
}

export const PlayerSeatCard: React.FC<PlayerSeatCardProps> = ({
  player,
  isNight,
  showRole,
  isSelf,
  isSelected,
  isSelectable,
  voteCount = 0,
  isSpeaking = false,
  inspectedResult = null,
  statusTag = null,
  onSelect,
}) => {
  const role = ROLES[player.role];

  const cardSurface = !player.isAlive
    ? isNight
      ? 'bg-slate-900/60 border-slate-800/80 opacity-60'
      : 'bg-slate-100/80 border-slate-200 opacity-65'
    : isSelected
      ? isNight
        ? 'bg-amber-950/50 border-amber-400 ring-2 ring-amber-400/60'
        : 'bg-emerald-50 border-emerald-700 ring-2 ring-emerald-700/30'
      : isSpeaking
        ? isNight
          ? 'bg-slate-800 border-amber-300/70'
          : 'bg-amber-50/60 border-amber-500'
        : isNight
          ? 'bg-slate-900/90 border-slate-700/80 hover:border-slate-500'
          : 'bg-white border-slate-200 hover:border-slate-300';

  const textPrimary = isNight ? 'text-slate-100' : 'text-[#16241B]';
  const textSecondary = isNight ? 'text-slate-400' : 'text-slate-500';

  return (
    <button
      type="button"
      disabled={!isSelectable}
      onClick={() => isSelectable && onSelect?.(player.id)}
      className={`relative w-full text-left rounded-xl border p-3.5 transition-all duration-150 ${cardSurface} ${
        isSelectable ? 'cursor-pointer' : 'cursor-default'
      } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500`}
    >
      <div className="flex items-center gap-3">
        {showRole || player.revealedIdiot ? (
          <RoleArtwork roleId={player.role} size="sm" />
        ) : (
          <div
            className={`w-14 h-14 rounded-xl flex items-center justify-center font-mono-tabular text-base font-bold shrink-0 ring-1 ring-inset ${
              !player.isAlive
                ? isNight
                  ? 'bg-slate-800 text-slate-500 ring-slate-700'
                  : 'bg-slate-200 text-slate-500 ring-slate-300'
                : isNight
                  ? 'bg-slate-800 text-amber-200 ring-slate-700'
                  : 'bg-emerald-900/10 text-emerald-900 ring-emerald-900/15'
            }`}
          >
            {player.id}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-sm font-bold truncate ${textPrimary}`}>
              <span className="font-mono-tabular mr-1.5">{player.id}號</span>
              {player.name}
            </span>
            {isSelected && (
              <span
                className={`shrink-0 inline-flex items-center justify-center w-5 h-5 rounded-full ${
                  isNight ? 'bg-amber-400 text-slate-950' : 'bg-emerald-700 text-white'
                }`}
                aria-label="已選擇"
              >
                <Check className="w-3.5 h-3.5" />
              </span>
            )}
          </div>

          <div className={`text-xs mt-1 flex items-center gap-1.5 flex-wrap ${textSecondary}`}>
            {isSelf && (
              <span className={isNight ? 'text-amber-300 font-semibold' : 'text-emerald-800 font-semibold'}>
                你的座位
              </span>
            )}
            {isSelf && (showRole || !player.isAlive || player.revealedIdiot) && (
              <span aria-hidden="true">·</span>
            )}

            {(showRole || player.revealedIdiot) && (
              <span
                className={
                  role.faction === 'greedy'
                    ? isNight
                      ? 'text-rose-300 font-medium'
                      : 'text-rose-700 font-medium'
                    : isNight
                      ? 'text-emerald-300 font-medium'
                      : 'text-emerald-800 font-medium'
                }
              >
                {role.name}
              </span>
            )}

            {!player.isAlive && (
              <span className="inline-flex items-center gap-1 text-rose-500 font-medium">
                <Skull className="w-3.5 h-3.5" />
                已出局
              </span>
            )}

            {player.isAlive && player.revealedIdiot && (
              <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                <ShieldAlert className="w-3.5 h-3.5" />
                翻牌無投票權
              </span>
            )}

            {inspectedResult && (
              <span
                className={
                  inspectedResult === 'greedy'
                    ? 'text-rose-500 font-semibold'
                    : 'text-emerald-500 font-semibold'
                }
              >
                · 嗅聞：{inspectedResult === 'greedy' ? '貪吃羊' : '好羊'}
              </span>
            )}

            {statusTag && <span className="text-amber-500 font-medium">· {statusTag}</span>}
          </div>
        </div>
      </div>

      {voteCount > 0 && (
        <div
          className={`mt-2.5 pt-2 border-t flex items-center justify-between text-xs font-medium ${
            isNight ? 'border-slate-800 text-amber-300' : 'border-slate-100 text-amber-800'
          }`}
        >
          <span className="inline-flex items-center gap-1">
            <Vote className="w-3.5 h-3.5" />
            當前得票
          </span>
          <span className="font-mono-tabular font-bold">{voteCount} 票</span>
        </div>
      )}
    </button>
  );
};
