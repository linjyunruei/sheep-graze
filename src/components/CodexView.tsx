import React from 'react';
import { ROLES } from '../data/roles';
import { RoleId } from '../types/game';
import { RoleArtwork } from './RoleArtwork';

const ROLE_GROUPS: Array<{
  title: string;
  subtitle: string;
  roles: RoleId[];
}> = [
  {
    title: '貪吃羊陣營 · 偷吃集團',
    subtitle: '夜晚偷啃黃金嫩草並指認背黑鍋的目標，各自擁有擦嘴偽裝、放臭屁連坐、反芻延遲陷害、催眠干擾或潛伏覺醒的絕招。',
    roles: [
      'greedy_sheep',
      'glutton_sheep',
      'clean_mouth_sheep',
      'stinky_sheep',
      'loud_sheep',
      'ruminating_sheep',
      'hypnotic_sheep',
      'wolf_in_sheep_clothing',
    ],
  },
  {
    title: '好羊陣營 · 牧場能手',
    subtitle: '掌握嗅覺查驗、草藥救治、圍欄保護、剪毛驗身、鈴鐺鄰座偵查、除草機護草、替罪犧牲與羊駝吐口水反擊！',
    roles: [
      'shepherd_dog',
      'herbalist',
      'guardian',
      'ram',
      'dazed_sheep',
      'shearer',
      'owl',
      'twin_sheep',
      'scarecrow',
      'bell_sheep',
      'mower_goat',
      'scapegoat',
      'alpaca',
    ],
  },
  {
    title: '好羊陣營 · 普通羊群',
    subtitle: '人數穩固的牧場住民，靠白天細心聆聽發言與投票將偷吃羊關進柵欄。',
    roles: ['normal_sheep'],
  },
];

export const CodexView: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      <div className="max-w-2xl space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#16241B] text-balance">
          牧場角色圖鑑
        </h1>
        <p className="text-slate-600 text-base leading-relaxed">
          認識大牧場裡的所有角色定位、夜間行動順序與特殊互動機制。
        </p>
      </div>

      <div className="space-y-12">
        {ROLE_GROUPS.map((group) => (
          <section key={group.title} className="space-y-5">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#16241B]">
                {group.title}
              </h2>
              <p className="text-sm text-slate-600 mt-1">{group.subtitle}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {group.roles.map((roleId) => {
                const role = ROLES[roleId];
                const isGreedy = role.faction === 'greedy';
                return (
                  <article
                    key={role.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex gap-4 items-start shadow-xs"
                  >
                    <RoleArtwork roleId={role.id} size="lg" />
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="text-lg font-bold text-[#16241B] truncate">
                          {role.name}
                        </h3>
                        <span
                          className={`text-xs font-medium shrink-0 ${
                            isGreedy ? 'text-amber-800' : 'text-emerald-800'
                          }`}
                        >
                          {isGreedy ? '貪吃羊陣營' : '好羊陣營'}
                        </span>
                      </div>

                      <p className="text-sm text-slate-700 leading-relaxed">
                        {role.shortDesc}
                      </p>

                      <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                        <div>
                          <span className="font-semibold text-slate-800">夜間行動：</span>
                          {role.nightActionDesc}
                        </div>
                        {role.specialRuleNote && (
                          <div className="text-amber-800">
                            <span className="font-semibold">特別提示：</span>
                            {role.specialRuleNote}
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
