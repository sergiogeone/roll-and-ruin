import {
  resolveDraftChoice,
  rollActiveHeroPool,
  rerollSelectedDice,
  useGuanteletesPrecision,
  useConsumableCard,
  assignDieToCard,
  assignDieToBossHeart,
  assignDieToInterruption,
  assignDieToContainment,
  useVanguardiaShield,
  resolvePendingLoot,
  resolveEquipOverflow,
  endActiveHeroTurn,
  canSlotAcceptDie,
  isBossHeartUnlocked,
  isFirstDieCancelledActive,
  addLog
} from './gameEngine.js';

function scoreScenarioCard(card) {
  if (card.category === 'equipo') return 10;
  if (card.cardId === 'pocion_vitalidad') return 8;
  if (card.cardId === 'yunque_runico') return 6;
  if (card.cardId === 'elixir_coordinacion') return 5;
  return 4;
}

export function runBotDraftStep(state) {
  if (state.phase !== 'draft' || !state.draftState) return state;
  const hero = state.heroes[state.draftState.heroIndex];
  if (!hero?.isBot) return state;

  const sorted = [...state.draftState.options].sort(
    (a, b) => scoreScenarioCard(b) - scoreScenarioCard(a)
  );
  return resolveDraftChoice(state, sorted[0].uid);
}

export function runBotTurn(initialState) {
  let state = initialState;
  const hero = state.heroes.find((h) => h.id === state.activeHeroId);
  if (!hero || !hero.isBot) return state;

  // Step 1: If in loan phase, roll immediately
  if (state.phase === 'hero_loan') {
    state = rollActiveHeroPool(state);
  }

  if (state.phase !== 'hero_action') return state;

  // Step 2: Use Poción de Vitalidad if any hero is <= 5 HP
  for (const h of state.heroes) {
    const potion = h.consumables.find((c) => c.cardId === 'pocion_vitalidad');
    if (potion) {
      const wounded = [...state.heroes].sort((a, b) => a.hp - b.hp)[0];
      if (wounded && wounded.hp <= Math.max(5, wounded.maxHp - 5)) {
        state = useConsumableCard(state, h.id, potion.uid, { targetHeroId: wounded.id });
      }
    }
  }

  // Step 3: Guanteletes de Precisión (convert a 1 to 6 if useful)
  const active = state.heroes.find((h) => h.id === state.activeHeroId);
  if (
    active &&
    !active.guanteletesUsedThisTurn &&
    active.equipment.some((e) => e.cardId === 'guanteletes_precision')
  ) {
    const oneDie = state.rolledPool.find((d) => d.value === 1);
    if (oneDie) {
      state = useGuanteletesPrecision(state, oneDie.id);
    }
  }

  // Step 4: Reroll low dice (1s and 2s) if rerolls available
  let safety = 0;
  while (state.rerollsLeft > 0 && safety < 5) {
    safety++;
    const lowDice = state.rolledPool.filter((d) => d.value <= 2).map((d) => d.id);
    if (lowDice.length === 0) break;
    state = rerollSelectedDice(state, lowDice);
  }

  // Step 5: If Cadena de Hierro is active and first die hasn't been cancelled, sacrifice lowest die
  const currentHero = state.heroes.find((h) => h.id === state.activeHeroId);
  if (
    currentHero &&
    isFirstDieCancelledActive(state) &&
    !currentHero.firstCardDieCancelledThisTurn &&
    state.rolledPool.length > 0
  ) {
    const lowest = [...state.rolledPool].sort((a, b) => a.value - b.value)[0];
    const ownMinions = state.activeMinions.filter((m) => m.facedHeroId === state.activeHeroId);
    if (ownMinions.length > 0) {
      const m = ownMinions[0];
      const slotIdx = m.placedDice.findIndex((d, i) => canSlotAcceptDie(m, i, lowest.value));
      if (slotIdx !== -1) {
        state = assignDieToCard(state, 'esbirro', m.uid, slotIdx, lowest.id);
      }
    } else if (!state.boss.uniqueEffectBlockedThisRound && lowest.value === 6) {
      state = assignDieToInterruption(state, lowest.id);
    } else if (isBossHeartUnlocked(state, state.activeHeroId) && lowest.value >= 4) {
      state = assignDieToBossHeart(state, lowest.id);
    }
  }

  // Step 6: Main assignment loop
  let loopGuard = 0;
  while (state.phase === 'hero_action' && state.rolledPool.length > 0 && loopGuard < 20) {
    loopGuard++;

    // Handle any pending loot or equipment overflow
    if (state.pendingLoot) {
      const sortedLoot = [...state.pendingLoot.options].sort(
        (a, b) => scoreScenarioCard(b) - scoreScenarioCard(a)
      );
      state = resolvePendingLoot(state, sortedLoot[0].uid);
      continue;
    }
    if (state.pendingEquipOverflow) {
      const teammate = state.heroes.find(
        (h) => h.id !== state.pendingEquipOverflow.heroId && h.equipment.length < 2
      );
      if (teammate) {
        state = resolveEquipOverflow(state, { type: 'give', targetHeroId: teammate.id });
      } else {
        state = resolveEquipOverflow(state, { type: 'discard' });
      }
      continue;
    }

    let placed = false;

    // Priority A: Attack Boss Heart if unlocked (4+) and Boss is close to lethal
    if (isBossHeartUnlocked(state, state.activeHeroId) && state.boss.hp <= 4) {
      const highDie = [...state.rolledPool]
        .filter((d) => d.value >= 4)
        .sort((a, b) => b.value - a.value)[0];
      if (highDie) {
        state = assignDieToBossHeart(state, highDie.id);
        placed = true;
      }
    }

    // Priority B: Defeat own faced minions (sort by highest attack)
    const ownMinions = state.activeMinions.filter((m) => m.facedHeroId === state.activeHeroId);
    if (!placed && ownMinions.length > 0) {
      const sortedMinions = [...ownMinions].sort((a, b) => b.attack - a.attack);
      for (const minion of sortedMinions) {
        for (let sIdx = 0; sIdx < minion.slots.length; sIdx++) {
          // Find lowest die that fits this slot
          const fitting = [...state.rolledPool]
            .filter((d) => canSlotAcceptDie(minion, sIdx, d.value))
            .sort((a, b) => a.value - b.value)[0];
          if (fitting) {
            state = assignDieToCard(state, 'esbirro', minion.uid, sIdx, fitting.id);
            placed = true;
            break;
          }
        }
        if (placed) break;
      }
    }

    // Priority C: Break active curses
    if (!placed && state.activeCurses.length > 0) {
      for (const curse of state.activeCurses) {
        for (let sIdx = 0; sIdx < curse.slots.length; sIdx++) {
          const fitting = [...state.rolledPool]
            .filter((d) => canSlotAcceptDie(curse, sIdx, d.value))
            .sort((a, b) => a.value - b.value)[0];
          if (fitting) {
            state = assignDieToCard(state, 'maldicion', curse.uid, sIdx, fitting.id);
            placed = true;
            break;
          }
        }
        if (placed) break;
      }
    }

    // Priority D: Hit Boss Heart if unlocked (4+)
    if (!placed && isBossHeartUnlocked(state, state.activeHeroId)) {
      const hitDie = [...state.rolledPool]
        .filter((d) => d.value >= 4)
        .sort((a, b) => b.value - a.value)[0];
      if (hitDie) {
        state = assignDieToBossHeart(state, hitDie.id);
        placed = true;
      }
    }

    // Priority E: Interrupt Boss if we have a 6
    if (!placed && !state.boss.uniqueEffectBlockedThisRound && state.boss.interruptionSlot === null) {
      const six = state.rolledPool.find((d) => d.value === 6);
      if (six) {
        state = assignDieToInterruption(state, six.id);
        placed = true;
      }
    }

    // Priority F: Containment if Villain deck not empty and not blocked
    if (!placed && state.villainDeck.length > 0 && !state.boss.summonBlockedNextRound) {
      const openIdx = state.boss.containmentSlots.findIndex((s) => s === null);
      if (openIdx !== -1) {
        const high = [...state.rolledPool].sort((a, b) => b.value - a.value)[0];
        if (high && high.value >= 4) {
          state = assignDieToContainment(state, openIdx, high.id);
          placed = true;
        }
      }
    }

    // Priority G: Vanguardia shield with leftover dice
    if (!placed && state.activeHeroId === 'vanguardia' && state.rolledPool.length > 0) {
      state = useVanguardiaShield(state, state.rolledPool[0].id);
      placed = true;
    }

    if (!placed) break;
  }

  // Resolve any trailing loot/overflow from the final assignment
  if (state.pendingLoot) {
    const sortedLoot = [...state.pendingLoot.options].sort(
      (a, b) => scoreScenarioCard(b) - scoreScenarioCard(a)
    );
    state = resolvePendingLoot(state, sortedLoot[0].uid);
  }
  if (state.pendingEquipOverflow) {
    const teammate = state.heroes.find(
      (h) => h.id !== state.pendingEquipOverflow.heroId && h.equipment.length < 2
    );
    state = resolveEquipOverflow(
      state,
      teammate ? { type: 'give', targetHeroId: teammate.id } : { type: 'discard' }
    );
  }

  if (state.phase === 'hero_action') {
    state = addLog(state, `${currentHero?.name || 'Bot'} finaliza su turno.`);
    state = endActiveHeroTurn(state);
  }

  return state;
}
