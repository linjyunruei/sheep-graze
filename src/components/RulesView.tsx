import React from 'react';

export const RulesView: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#16241B] text-balance">
          大牧場規則指南
        </h1>
        <p className="text-slate-600 text-base leading-relaxed">
          黃金嫩草保衛戰結合牧場陣營推理與「黃金嫩草倒數」壓力機制，好羊必須在草皮被啃光前揪出所有偷吃賊。
        </p>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-[#16241B]">
          01. 雙方陣營勝利條件
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <div className="space-y-2">
            <h3 className="font-bold text-emerald-800 text-base">
              好羊陣營（牧場守護者）
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              在黃金嫩草被啃光前，透過白天牧場大會與特殊角色能力找出所有貪吃羊陣營成員並將牠們全部關進柵欄（出局），即可獲勝。
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-bold text-amber-800 text-base">
              貪吃羊陣營（偷吃集團）
            </h3>
            <ul className="text-sm text-slate-700 space-y-1.5 list-disc pl-5 leading-relaxed">
              <li>
                <strong>啃光嫩草：</strong>讓牧場剩餘黃金嫩草歸零（每晚只要有偷吃羊行動就會啃掉 1 株）。
              </li>
              <li>
                <strong>人數壓制：</strong>存活的貪吃羊數量大於或等於存活的好羊數量。
              </li>
              <li>
                <strong>進階「屠邊」：</strong>把所有「普通小羊」或所有「牧場能手」都趕出牧場，即刻獲勝。
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-[#16241B]">
          02. 每一輪遊戲流程
        </h2>
        <div className="space-y-4 pt-1 text-sm text-slate-700 leading-relaxed">
          <div className="pb-3 border-b border-slate-100">
            <div className="font-bold text-slate-900">1. 天黑請閉眼（夜晚階段嚴格順序）</div>
            <p className="mt-1">
              若有貪吃羊出局，<strong>披著羊皮的狼</strong>會於入夜被悄悄拍醒覺醒。隨後依序執行：
              <strong>催眠綿羊</strong>（使目標當晚技能靜默失效） →{' '}
              <strong>除草機山羊</strong>（護草並暴露自身） →{' '}
              <strong>牧羊人保護</strong> →{' '}
              <strong>貪吃羊啃草與陷害</strong>（含反芻羊延遲頂罪、臭屁羊標記） →{' '}
              <strong>草藥師操作</strong> →{' '}
              <strong>牧羊犬檢測</strong>。最後由貓頭鷹、稻草人、鈴鐺羊與雙胞胎結算。
            </p>
          </div>
          <div className="pb-3 border-b border-slate-100">
            <div className="font-bold text-slate-900">2. 天亮請睜眼（主持人公告）</div>
            <p className="mt-1">
              主持人宣布昨晚被啃的黃金嫩草數量、出局名單、是否有人被稻草人禁言、貓頭鷹自帶 1 票、鈴鐺羊搖鈴的左右鄰座情報，以及是否觸發了羊駝的「呸呸呸」口水反擊。
            </p>
          </div>
          <div>
            <div className="font-bold text-slate-900">3. 牧場大會（發言、主動技與投票）</div>
            <p className="mt-1">
              白天發言階段，<strong>剪毛工</strong>與<strong>大嗓門羊</strong>可隨時發動主動技能。進入投票若出現平票或 1 票之差，<strong>替罪羔羊</strong>可主動頂罪並阻擋當晚偷吃；投票結束後，持有草渣的<strong>反芻羊</strong>可秘密吐草渣頂罪一人。
            </p>
          </div>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h2 className="font-display text-xl font-bold text-[#16241B]">
          03. 進階角色與特殊互動細則
        </h2>
        <ul className="text-sm text-slate-700 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            <strong>催眠綿羊與羊駝／草泥馬：</strong>被催眠的牧場能手當晚技能會靜默失效且不會收到提醒；而夜晚任何對羊駝動手（陷害、下毒、放臭屁、催眠）的玩家，隔天白天將無法投票且發言只能喊「呸呸呸」。
          </li>
          <li>
            <strong>披著羊皮的狼與擦嘴羊：</strong>披著羊皮的狼開局連自己都以為是普通小羊，直到第一隻貪吃羊被淘汰的當晚才覺醒；擦嘴羊則騙得過牧羊犬嗅覺，並在其他貪吃羊全滅後接班。
          </li>
          <li>
            <strong>反芻羊與替罪羔羊：</strong>反芻羊每局可於夜晚扣留一次草渣，並在隔天投票後直接吐在一名存活玩家身上使其頂罪；替罪羔羊於險勝或平票時可主動犧牲並指定隔天首位發言者，同時讓貪吃羊當晚無法出來偷吃。
          </li>
          <li>
            <strong>鈴鐺羊與除草機山羊：</strong>鈴鐺羊搖鈴（限 2 次）若當晚草皮有減少，天亮會公布貪吃羊是否在自己左右鄰座；除草機山羊（限 2 次）可阻止當晚掉草，但會直接被貪吃羊得知身分。
          </li>
          <li>
            <strong>不連對同一人限制：</strong>牧羊人保護、臭屁羊放臭屁、貓頭鷹咕咕叫、牧場稻草人嚇唬，皆不可連續兩晚指定同一名玩家。
          </li>
        </ul>
      </section>
    </div>
  );
};
