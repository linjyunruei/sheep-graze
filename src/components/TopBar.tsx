import React from 'react';

export type AppView = 'lobby' | 'game' | 'codex' | 'rules';

interface TopBarProps {
  activeView: AppView;
  hasActiveGame: boolean;
  isNight: boolean;
  onNavigate: (view: AppView) => void;
  onPrimaryAction: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  hasActiveGame,
  isNight,
  onNavigate,
  onPrimaryAction,
}) => {
  const linkBase =
    'text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2';

  const headerTheme = isNight
    ? 'bg-[#0B1422]/90 border-slate-800 text-slate-100'
    : 'bg-white/95 border-emerald-950/10 text-[#16241B]';

  const linkInactive = isNight
    ? 'border-transparent text-slate-300 hover:text-white'
    : 'border-transparent text-slate-600 hover:text-[#16241B]';

  const linkActive = isNight
    ? 'border-amber-400 text-amber-300'
    : 'border-emerald-700 text-emerald-900';

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors duration-200 ${headerTheme}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigate('lobby')}
          className="font-display text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded"
        >
          黃金嫩草保衛戰
        </button>

        <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
          <button
            type="button"
            onClick={() => onNavigate('lobby')}
            className={`${linkBase} ${activeView === 'lobby' ? linkActive : linkInactive}`}
          >
            牧場大廳
          </button>
          {hasActiveGame && (
            <button
              type="button"
              onClick={() => onNavigate('game')}
              className={`${linkBase} ${activeView === 'game' ? linkActive : linkInactive}`}
            >
              對局舞台
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('codex')}
            className={`${linkBase} ${activeView === 'codex' ? linkActive : linkInactive}`}
          >
            角色圖鑑
          </button>
          <button
            type="button"
            onClick={() => onNavigate('rules')}
            className={`${linkBase} ${activeView === 'rules' ? linkActive : linkInactive}`}
          >
            規則說明
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className={`px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              isNight
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'bg-[#174E36] text-white hover:bg-[#113B29]'
            }`}
          >
            {hasActiveGame && activeView !== 'game' ? '回到對局' : '重新開局'}
          </button>
        </div>
      </div>
    </header>
  );
};
