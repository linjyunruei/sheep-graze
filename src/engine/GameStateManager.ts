import { ROLES } from '../data/roles';
import {
  EliminationReason,
  GameState,
  ModeratorAnnouncement,
  NightActionState,
  PendingTrigger,
  Player,
  RoleId,
  VictoryResult,
} from '../types/game';

export function isGreedyRole(role: RoleId): boolean {
  return ROLES[role].faction === 'greedy';
}

/**
 * 判斷牧羊犬嗅聞時的結果：
 * - 擦嘴羊會擦乾淨嘴角，聞起來像清白好羊
 * - 披著羊皮的狼在覺醒前，聞起來也像清白好羊
 */
export function isDetectedAsGreedy(role: RoleId, wolfAwakened = false): boolean {
  if (!isGreedyRole(role)) return false;
  if (role === 'clean_mouth_sheep') return false;
  if (role === 'wolf_in_sheep_clothing' && !wolfAwakened) return false;
  return true;
}

/**
 * 取得今晚實際睜眼偷吃與陷害的貪吃羊成員：
 * - 未覺醒的「披著羊皮的狼」不參與睜眼
 * - 若仍有其他貪吃羊存活，擦嘴羊不參與睜眼；僅當其他可行動貪吃羊全滅時，擦嘴羊接手偷吃任務
 */
export function getActiveNightGreedyPack(
  players: Player[],
  wolfAwakened = false
): Player[] {
  const primaryAlive = players.filter(
    (p) =>
      p.isAlive &&
      isGreedyRole(p.role) &&
      p.role !== 'clean_mouth_sheep' &&
      (p.role !== 'wolf_in_sheep_clothing' || wolfAwakened)
  );
  if (primaryAlive.length > 0) return primaryAlive;
  return players.filter((p) => p.isAlive && p.role === 'clean_mouth_sheep');
}

/**
 * 檢查是否觸發「披著羊皮的狼」覺醒條件：
 * 當場上第一隻貪吃羊（非披著羊皮的狼本身）出局，且狼仍存活並尚未覺醒時，標記今晚將拍醒覺醒。
 */
export function evaluateWolfAwakeningFlag(
  players: Player[],
  wolfAwakened: boolean,
  alreadyPending: boolean
): boolean {
  if (wolfAwakened || alreadyPending) return alreadyPending;
  const wolfAlive = players.some(
    (p) => p.isAlive && p.role === 'wolf_in_sheep_clothing'
  );
  if (!wolfAlive) return false;
  const anyOtherGreedyEliminated = players.some(
    (p) =>
      !p.isAlive &&
      isGreedyRole(p.role) &&
      p.role !== 'wolf_in_sheep_clothing'
  );
  return anyOtherGreedyEliminated;
}

export interface NightPipelineInput {
  hypnotizedTargetId: number | null;
  mowerActive: boolean;
  guardianTargetId: number | null;
  greedyFrameTargetId: number | null;
  ruminatingHoldCud: boolean;
  stinkyTargetId: number | null;
  herbalistHealUsed: boolean;
  herbalistPoisonTargetId: number | null;
  dogInspectTargetId: number | null;
  owlTargetId: number | null;
  scarecrowTargetId: number | null;
  bellRung: boolean;
  twinSacrificeActorId?: number | null;
}

/**
 * 遊戲狀態管理器（GameStateManager）
 * 維護：當前回合數 (round)、剩餘草地數量 (remainingGrass)、所有玩家的角色分配與存活狀態 (players)
 * 並負責嚴格順序的夜晚流程結算、主持人公告產生與勝負條件判定。
 */
export class GameStateManager {
  private state: GameState;

  constructor(initialState: GameState) {
    this.state = initialState;
  }

  get round(): number {
    return this.state.day;
  }

  get remainingGrass(): number {
    return this.state.grassRemaining;
  }

  get players(): Player[] {
    return this.state.players;
  }

  getState(): GameState {
    return this.state;
  }

  /**
   * 檢查是否滿足任一陣營的獲勝條件
   * （每個夜晚結束後會自動呼叫，白天出局後亦同步檢查）
   */
  checkVictory(targetState: GameState = this.state): VictoryResult | null {
    const alive = targetState.players.filter((p) => p.isAlive);
    const aliveGreedy = alive.filter((p) => isGreedyRole(p.role));
    const aliveGood = alive.filter((p) => !isGreedyRole(p.role));
    const alivePower = aliveGood.filter((p) => ROLES[p.role].category === 'power');
    const aliveVillagers = aliveGood.filter((p) => ROLES[p.role].category === 'villager');

    // 1. 所有貪吃羊陣營角色全數出局 -> 好羊陣營勝利
    if (aliveGreedy.length === 0) {
      return {
        winner: 'good',
        title: '牧場守護者大獲全勝！',
        reason: `所有貪吃羊已被關進柵欄，牧場成功保住了剩餘的 ${targetState.grassRemaining} 株黃金嫩草！`,
      };
    }

    // 2. 黃金嫩草被啃光 -> 貪吃羊陣營勝利
    if (targetState.grassRemaining <= 0) {
      return {
        winner: 'greedy',
        title: '偷吃集團啃光黃金嫩草！',
        reason: '牧場裡最後一株黃金嫩草已於夜晚被啃光，貪吃羊群取得勝利！',
      };
    }

    // 3. 貪吃羊數量 >= 好羊數量 -> 貪吃羊陣營勝利
    if (aliveGreedy.length >= aliveGood.length) {
      return {
        winner: 'greedy',
        title: '貪吃羊掌控大牧場！',
        reason: `場上存活貪吃羊（${aliveGreedy.length}）已達好羊數量（${aliveGood.length}）以上，無法再公投抗衡！`,
      };
    }

    // 4. 進階「屠邊」目標：普通小羊全滅 或 牧場能手（神職）全滅
    if (targetState.config.slaughterEdge) {
      const hadVillagers = targetState.players.some(
        (p) => ROLES[p.role].category === 'villager'
      );
      const hadPower = targetState.players.some(
        (p) => ROLES[p.role].category === 'power'
      );

      if (hadVillagers && aliveVillagers.length === 0) {
        return {
          winner: 'greedy',
          title: '貪吃羊達成「屠邊」勝利！',
          reason: '所有普通小羊都已離開牧場，偷吃集團成功奪下草地！',
        };
      }

      if (hadPower && alivePower.length === 0) {
        return {
          winner: 'greedy',
          title: '貪吃羊達成「屠邊」勝利！',
          reason: '所有牧場能手都已被趕出牧場，好羊陣營失去反制能力！',
        };
      }
    }

    return null;
  }

  /**
   * 夜晚階段完整流程管道：
   * 前置：催眠綿羊催眠、除草機山羊護草
   * 嚴格順序：1. 牧羊人保護 -> 2. 貪吃羊啃草與陷害 -> 3. 草藥師操作 -> 4. 牧羊犬檢測
   * 後續：貓頭鷹、牧場稻草人、牧場鈴鐺羊、雙胞胎替死、羊駝被動吐口水
   * 最後產出「主持人公告」並在夜晚結束後自動判斷獲勝條件。
   */
  executeNightPipeline(input: NightPipelineInput): GameState {
    const s = this.state;

    // 0a. 催眠綿羊判定（若對象睡過頭，其今晚技能靜默失效）
    const hypnotistAlive = s.players.some(
      (p) => p.isAlive && p.role === 'hypnotic_sheep'
    );
    const hypnotizedId =
      hypnotistAlive &&
      input.hypnotizedTargetId !== null &&
      s.players.some((p) => p.isAlive && p.id === input.hypnotizedTargetId)
        ? input.hypnotizedTargetId
        : null;

    // 0b. 除草機山羊判定
    const mowerGoat = s.players.find((p) => p.isAlive && p.role === 'mower_goat');
    const mowerAttempted = Boolean(
      mowerGoat && input.mowerActive && s.mowerUsesRemaining > 0
    );
    const mowerEffective = mowerAttempted && mowerGoat?.id !== hypnotizedId;
    const nextMowerUses = mowerEffective
      ? Math.max(0, s.mowerUsesRemaining - 1)
      : s.mowerUsesRemaining;

    // 步驟 1：牧羊人保護（若被催眠則靜默無效）
    const guardian = s.players.find((p) => p.isAlive && p.role === 'guardian');
    const guardianHypnotized = Boolean(guardian && guardian.id === hypnotizedId);
    const protectedId = guardianHypnotized
      ? null
      : this.stepGuardianProtection(input.guardianTargetId);

    // 步驟 2：貪吃羊啃草與陷害（含反芻羊延遲、除草機護草、替罪羔羊阻擋、擦嘴羊接班、臭屁羊放臭屁）
    const {
      grassEatenTonight,
      framedTargetId,
      stinkyTargetId,
      ruminatingHeld,
      activePack,
    } = this.stepGreedyStealAndFrame(
      input.greedyFrameTargetId,
      input.stinkyTargetId,
      input.ruminatingHoldCud,
      mowerEffective
    );

    // 步驟 3：草藥師操作（若被催眠則藥水靜默失效）
    const herbalist = s.players.find((p) => p.isAlive && p.role === 'herbalist');
    const herbalistHypnotized = Boolean(herbalist && herbalist.id === hypnotizedId);
    const { healed, poisonTargetId } = herbalistHypnotized
      ? { healed: false, poisonTargetId: null }
      : this.stepHerbalistAction(input.herbalistHealUsed, input.herbalistPoisonTargetId);

    // 步驟 4：牧羊犬檢測（若被催眠則聞不到味道，不產生有效紀錄）
    const dog = s.players.find((p) => p.isAlive && p.role === 'shepherd_dog');
    const dogHypnotized = Boolean(dog && dog.id === hypnotizedId);
    const { dogInspections, suspicionDelta } = dogHypnotized
      ? { dogInspections: [...s.dogInspections], suspicionDelta: {} }
      : this.stepShepherdDogCheck(input.dogInspectTargetId);

    // 結算今晚出局名單
    const nightDeaths: Array<{ playerId: number; reason: EliminationReason }> = [];
    let twinSacrificeUsed = false;

    if (framedTargetId !== null) {
      const isProtected = protectedId === framedTargetId;
      if (!isProtected && !healed) {
        const victim = s.players.find((p) => p.id === framedTargetId);
        if (
          victim?.role === 'twin_sheep' &&
          input.twinSacrificeActorId &&
          input.twinSacrificeActorId !== victim.id
        ) {
          const savior = s.players.find(
            (p) => p.id === input.twinSacrificeActorId && p.isAlive && p.role === 'twin_sheep'
          );
          if (savior) {
            twinSacrificeUsed = true;
            nightDeaths.push({
              playerId: savior.id,
              reason: 'twin_sacrifice',
            });
          } else {
            nightDeaths.push({ playerId: framedTargetId, reason: 'framed_by_greedy' });
          }
        } else {
          nightDeaths.push({ playerId: framedTargetId, reason: 'framed_by_greedy' });
        }
      }
    }

    if (poisonTargetId !== null) {
      if (!nightDeaths.some((d) => d.playerId === poisonTargetId)) {
        nightDeaths.push({ playerId: poisonTargetId, reason: 'chili_grass' });
      }
    }

    const updatedPlayers = s.players.map((p) => {
      const death = nightDeaths.find((d) => d.playerId === p.id);
      if (!death) return p;
      return {
        ...p,
        isAlive: false,
        eliminationReason: death.reason,
        eliminatedDay: s.day,
      };
    });

    // 羊駝／草泥馬被動吐口水結算：任何人在今晚對羊駝發動技能，隔天白天該玩家被吐口水
    const alpaca = s.players.find((p) => p.isAlive && p.role === 'alpaca');
    const spitSet = new Set<number>();
    if (alpaca) {
      // 1. 貪吃羊陷害羊駝
      if (framedTargetId === alpaca.id && activePack.length > 0) {
        spitSet.add(activePack[0].id);
      }
      // 2. 草藥師下毒羊駝（未遭催眠時）
      if (poisonTargetId === alpaca.id && herbalist) {
        spitSet.add(herbalist.id);
      }
      // 3. 臭屁羊放臭屁給羊駝
      const stinkySheep = s.players.find((p) => p.isAlive && p.role === 'stinky_sheep');
      if (stinkyTargetId === alpaca.id && stinkySheep) {
        spitSet.add(stinkySheep.id);
      }
      // 4. 催眠綿羊對羊駝唱歌
      const hypnotistSheep = s.players.find(
        (p) => p.isAlive && p.role === 'hypnotic_sheep'
      );
      if (hypnotizedId === alpaca.id && hypnotistSheep) {
        spitSet.add(hypnotistSheep.id);
      }
    }
    const spitSilencedIds = Array.from(spitSet);

    // 檢查大角公羊或大胃王羊夜間出局（吃到辣椒草不可發動）
    const pendingTriggers: PendingTrigger[] = [];
    nightDeaths.forEach((d) => {
      const pl = updatedPlayers.find((p) => p.id === d.playerId);
      if (!pl) return;
      if (pl.role === 'ram' && d.reason !== 'chili_grass') {
        pendingTriggers.push({
          type: 'iron_headbutt',
          actorId: pl.id,
          sourcePhase: 'dawn',
        });
      } else if (pl.role === 'glutton_sheep' && d.reason !== 'chili_grass') {
        pendingTriggers.push({
          type: 'mud_pit',
          actorId: pl.id,
          sourcePhase: 'dawn',
        });
      }
    });

    // 更新貓頭鷹與牧場稻草人效果（需存活且未被催眠）
    const owlPlayer = updatedPlayers.find((p) => p.isAlive && p.role === 'owl');
    const owlHypnotized = Boolean(owlPlayer && owlPlayer.id === hypnotizedId);
    const owlTargetId =
      owlPlayer && !owlHypnotized && input.owlTargetId !== s.lastOwlTargetId
        ? input.owlTargetId
        : null;

    const scarecrowPlayer = updatedPlayers.find(
      (p) => p.isAlive && p.role === 'scarecrow'
    );
    const scarecrowHypnotized = Boolean(
      scarecrowPlayer && scarecrowPlayer.id === hypnotizedId
    );
    const scarecrowTargetId =
      scarecrowPlayer &&
      !scarecrowHypnotized &&
      input.scarecrowTargetId !== s.lastScarecrowTargetId
        ? input.scarecrowTargetId
        : null;

    // 牧場鈴鐺羊結算
    const bellSheep = s.players.find((p) => p.isAlive && p.role === 'bell_sheep');
    const bellAttempted = Boolean(bellSheep && input.bellRung && s.bellUsesRemaining > 0);
    const bellEffective = bellAttempted && bellSheep?.id !== hypnotizedId;
    const nextBellUses = bellEffective
      ? Math.max(0, s.bellUsesRemaining - 1)
      : s.bellUsesRemaining;

    let bellMessage: string | null = null;
    if (bellEffective && bellSheep) {
      if (grassEatenTonight > 0) {
        // 以發動時存活的座位順序找左右鄰座
        const aliveBeforeDeaths = s.players.filter((p) => p.isAlive);
        const bellIdx = aliveBeforeDeaths.findIndex((p) => p.id === bellSheep.id);
        let hasGreedyNeighbor = false;
        if (bellIdx !== -1 && aliveBeforeDeaths.length > 1) {
          const leftNeighbor =
            aliveBeforeDeaths[
              (bellIdx - 1 + aliveBeforeDeaths.length) % aliveBeforeDeaths.length
            ];
          const rightNeighbor =
            aliveBeforeDeaths[(bellIdx + 1) % aliveBeforeDeaths.length];
          const checkGreedy = (p: Player) =>
            isGreedyRole(p.role) &&
            (p.role !== 'wolf_in_sheep_clothing' || s.wolfAwakened);
          hasGreedyNeighbor =
            (leftNeighbor.id !== bellSheep.id && checkGreedy(leftNeighbor)) ||
            (rightNeighbor.id !== bellSheep.id && checkGreedy(rightNeighbor));
        }
        bellMessage = hasGreedyNeighbor
          ? `【鈴鐺情報】${bellSheep.id}號 ${bellSheep.name}（牧場鈴鐺羊）昨晚搖響鈴鐺！昨晚貪吃羊就在鈴鐺羊的左邊或右邊！`
          : `【鈴鐺情報】${bellSheep.id}號 ${bellSheep.name}（牧場鈴鐺羊）昨晚搖響鈴鐺，但牠的左右鄰座都不是偷吃集團成員！`;
      } else {
        bellMessage = `【鈴鐺情報】${bellSheep.id}號 ${bellSheep.name}（牧場鈴鐺羊）昨晚搖響鈴鐺，但貪吃羊昨晚沒有吃到嫩草，未探得鄰座氣息！`;
      }
    }

    const grassRemaining = Math.max(0, s.grassRemaining - grassEatenTonight);

    // 產生主持人公告
    const announcement = this.buildModeratorAnnouncement({
      day: s.day,
      grassEatenTonight,
      grassRemaining,
      nightDeaths,
      players: updatedPlayers,
      owlTargetId,
      scarecrowTargetId,
      bellMessage,
      alpacaSpitOccurred: spitSilencedIds.length > 0,
    });

    const nextSuspicion = { ...s.aiSuspicion };
    Object.entries(suspicionDelta).forEach(([idStr, delta]) => {
      const id = Number(idStr);
      nextSuspicion[id] = (nextSuspicion[id] ?? 0) + delta;
    });

    const wolfAwakenPendingNotice = evaluateWolfAwakeningFlag(
      updatedPlayers,
      s.wolfAwakened,
      s.wolfAwakenPendingNotice
    );

    const nightSnapshot: NightActionState = {
      hypnotizedTargetId: hypnotizedId,
      mowerActive: mowerEffective,
      guardianTargetId: protectedId,
      greedyVotes: s.currentNight.greedyVotes,
      greedyFinalTargetId: framedTargetId,
      ruminatingHoldCud: ruminatingHeld,
      stinkyTargetId,
      herbalistHealUsed: healed,
      herbalistPoisonTargetId: poisonTargetId,
      dogInspectTargetId: dogHypnotized ? null : input.dogInspectTargetId,
      owlTargetId,
      scarecrowTargetId,
      bellRung: bellEffective,
      twinSacrificeUsed,
    };

    const nextState: GameState = {
      ...s,
      players: updatedPlayers,
      grassRemaining,
      lastProtectedId: protectedId,
      lastStinkyTargetId: stinkyTargetId ?? s.lastStinkyTargetId,
      currentStinkyTargetId: stinkyTargetId,
      lastOwlTargetId: owlTargetId ?? s.lastOwlTargetId,
      cursedByOwlId: owlTargetId,
      lastScarecrowTargetId: scarecrowTargetId ?? s.lastScarecrowTargetId,
      silencedByScarecrowId: scarecrowTargetId,
      herbalistHealAvailable: s.herbalistHealAvailable && !healed,
      herbalistPoisonAvailable: s.herbalistPoisonAvailable && poisonTargetId === null,
      ruminatingUsed: s.ruminatingUsed || ruminatingHeld,
      ruminatingCudPending: ruminatingHeld,
      wolfAwakenPendingNotice,
      bellUsesRemaining: nextBellUses,
      mowerUsesRemaining: nextMowerUses,
      greedyBlockedTonight: false,
      spitSilencedIds,
      dogInspections,
      currentNight: nightSnapshot,
      nightDeaths,
      moderatorAnnouncement: announcement,
      pendingTriggers,
      aiSuspicion: nextSuspicion,
      logs: [
        ...s.logs,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          day: s.day,
          phase: 'dawn',
          text: announcement.message,
        },
      ],
      phase: 'DAWN_ANNOUNCE',
    };

    // 每個夜晚結束後自動判斷是否滿足獲勝條件
    const victory =
      pendingTriggers.length === 0 ? this.checkVictory(nextState) : null;

    if (victory) {
      nextState.victory = victory;
      nextState.phase = 'GAME_OVER';
      nextState.logs = [
        ...nextState.logs,
        {
          id: `${Date.now()}-end`,
          day: s.day,
          phase: 'end',
          text: `${victory.title} ${victory.reason}`,
        },
      ];
    }

    this.state = nextState;
    return nextState;
  }

  private stepGuardianProtection(targetId: number | null): number | null {
    const guardianAlive = this.state.players.some(
      (p) => p.isAlive && p.role === 'guardian'
    );
    if (!guardianAlive || targetId === null) return null;
    if (targetId === this.state.lastProtectedId) return null;
    const valid = this.state.players.some((p) => p.isAlive && p.id === targetId);
    return valid ? targetId : null;
  }

  private stepGreedyStealAndFrame(
    frameTargetId: number | null,
    stinkyTargetId: number | null,
    ruminatingHoldCud: boolean,
    mowerEffective: boolean
  ): {
    grassEatenTonight: number;
    framedTargetId: number | null;
    stinkyTargetId: number | null;
    ruminatingHeld: boolean;
    activePack: Player[];
  } {
    if (this.state.greedyBlockedTonight) {
      return {
        grassEatenTonight: 0,
        framedTargetId: null,
        stinkyTargetId: null,
        ruminatingHeld: false,
        activePack: [],
      };
    }

    const activePack = getActiveNightGreedyPack(
      this.state.players,
      this.state.wolfAwakened
    );
    if (activePack.length === 0) {
      return {
        grassEatenTonight: 0,
        framedTargetId: null,
        stinkyTargetId: null,
        ruminatingHeld: false,
        activePack: [],
      };
    }

    const ruminatingAlive = activePack.some((p) => p.role === 'ruminating_sheep');
    const ruminatingHeld = Boolean(
      ruminatingHoldCud && ruminatingAlive && !this.state.ruminatingUsed
    );

    const stinkyAlive = this.state.players.some(
      (p) => p.isAlive && p.role === 'stinky_sheep'
    );
    const validStinky =
      stinkyAlive &&
      stinkyTargetId !== null &&
      stinkyTargetId !== this.state.lastStinkyTargetId &&
      this.state.players.some((p) => p.isAlive && p.id === stinkyTargetId)
        ? stinkyTargetId
        : null;

    return {
      grassEatenTonight: mowerEffective ? 0 : 1,
      framedTargetId: ruminatingHeld ? null : frameTargetId,
      stinkyTargetId: validStinky,
      ruminatingHeld,
      activePack,
    };
  }

  private stepHerbalistAction(
    useHeal: boolean,
    poisonTargetId: number | null
  ): { healed: boolean; poisonTargetId: number | null } {
    const herbalist = this.state.players.find(
      (p) => p.isAlive && p.role === 'herbalist'
    );
    if (!herbalist) return { healed: false, poisonTargetId: null };

    const healed = Boolean(useHeal && this.state.herbalistHealAvailable);
    const validPoison =
      this.state.herbalistPoisonAvailable &&
      poisonTargetId !== null &&
      poisonTargetId !== herbalist.id &&
      this.state.players.some((p) => p.isAlive && p.id === poisonTargetId)
        ? poisonTargetId
        : null;

    return { healed, poisonTargetId: validPoison };
  }

  private stepShepherdDogCheck(inspectTargetId: number | null): {
    dogInspections: GameState['dogInspections'];
    suspicionDelta: Record<number, number>;
  } {
    const dog = this.state.players.find(
      (p) => p.isAlive && p.role === 'shepherd_dog'
    );
    const inspections = [...this.state.dogInspections];
    const suspicionDelta: Record<number, number> = {};

    if (!dog || inspectTargetId === null) {
      return { dogInspections: inspections, suspicionDelta };
    }

    const target = this.state.players.find((p) => p.id === inspectTargetId);
    if (!target) {
      return { dogInspections: inspections, suspicionDelta };
    }

    // 擦嘴羊與未覺醒的披羊皮的狼會顯示為好羊 ('good')
    const result = isDetectedAsGreedy(target.role, this.state.wolfAwakened)
      ? 'greedy'
      : 'good';
    const already = inspections.some(
      (i) => i.night === this.state.day && i.targetId === inspectTargetId
    );
    if (!already) {
      inspections.push({
        night: this.state.day,
        targetId: inspectTargetId,
        result,
      });
    }

    if (!dog.isHuman) {
      suspicionDelta[inspectTargetId] = result === 'greedy' ? 6 : -3;
    }

    return { dogInspections: inspections, suspicionDelta };
  }

  private buildModeratorAnnouncement(params: {
    day: number;
    grassEatenTonight: number;
    grassRemaining: number;
    nightDeaths: Array<{ playerId: number; reason: EliminationReason }>;
    players: Player[];
    owlTargetId: number | null;
    scarecrowTargetId: number | null;
    bellMessage: string | null;
    alpacaSpitOccurred: boolean;
  }): ModeratorAnnouncement {
    const eliminatedPlayers = params.nightDeaths
      .map((d) => {
        const pl = params.players.find((p) => p.id === d.playerId);
        return pl
          ? { playerId: pl.id, name: pl.name, reason: d.reason }
          : null;
      })
      .filter(Boolean) as ModeratorAnnouncement['eliminatedPlayers'];

    const grassPart =
      params.grassEatenTonight > 0
        ? `昨晚共有 ${params.grassEatenTonight} 株黃金嫩草被偷偷啃食，牧場目前還剩下 ${params.grassRemaining} 株黃金嫩草。`
        : `昨晚沒有黃金嫩草被啃食，牧場仍保有 ${params.grassRemaining} 株黃金嫩草。`;

    let playerPart = '';
    if (eliminatedPlayers.length === 0) {
      playerPart = '昨晚沒有玩家被趕出牧場，是個平安夜！';
    } else {
      const desc = eliminatedPlayers
        .map((ep) => {
          if (ep.reason === 'chili_grass') {
            return `${ep.playerId}號 ${ep.name}（吃到超級辣椒草衝出牧場）`;
          }
          if (ep.reason === 'twin_sacrifice') {
            return `${ep.playerId}號 ${ep.name}（代替雙胞胎同伴受罰離開牧場）`;
          }
          return `${ep.playerId}號 ${ep.name}（沾滿草汁被趕出牧場）`;
        })
        .join('、');
      playerPart = `昨晚被趕出牧場的玩家有：${desc}。`;
    }

    const extraNotes: string[] = [];
    if (params.bellMessage) {
      extraNotes.push(params.bellMessage);
    }
    if (params.alpacaSpitOccurred) {
      extraNotes.push(
        '昨晚牧場傳來「呸！」的一聲，有人對羊駝／草泥馬動手而被吐了滿臉口水，今天白天將無法投票且只能喊「呸呸呸」！'
      );
    }
    if (params.scarecrowTargetId) {
      const sc = params.players.find((p) => p.id === params.scarecrowTargetId);
      if (sc && sc.isAlive) {
        extraNotes.push(
          `此外，${sc.id}號 ${sc.name} 昨晚被稻草人嚇壞了，今天白天只能比手畫腳無法發言。`
        );
      }
    }
    if (params.owlTargetId) {
      const ow = params.players.find((p) => p.id === params.owlTargetId);
      if (ow && ow.isAlive) {
        extraNotes.push(
          `屋頂傳來貓頭鷹的咕咕叫聲，${ow.id}號 ${ow.name} 在今日牧場投票將自帶 1 票。`
        );
      }
    }

    return {
      day: params.day,
      grassEatenTonight: params.grassEatenTonight,
      grassRemaining: params.grassRemaining,
      eliminatedPlayers,
      silencedPlayerId: params.scarecrowTargetId,
      owlCursedPlayerId: params.owlTargetId,
      bellMessage: params.bellMessage,
      alpacaSpitOccurred: params.alpacaSpitOccurred,
      message: `【主持人公告 · 第 ${params.day} 天】${grassPart}${playerPart}${
        extraNotes.length > 0 ? ' ' + extraNotes.join(' ') : ''
      }`,
    };
  }
}
