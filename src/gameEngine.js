import {
  HERO_DEFINITIONS,
  BOSS_MALAKOR,
  createVillainDeck,
  createScenarioDeck
} from './gameData.js';

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function rollDie() {
  return Math.floor(Math.random() * 6) + 1;
}

let dieSeq = 1;
export function makeDie(ownerId, value = null) {
  return {
    id: `d-${dieSeq++}`,
    ownerId,
    value: value ?? rollDie()
  };
}

export function createInitialGameState({
  selectedHeroIds = ['vanguardia', 'tejedora', 'acechador'],
  botHeroIds = []
} = {}) {
  const playerCount = selectedHeroIds.length;
  const maxBossHp = BOSS_MALAKOR.hpByPlayers[playerCount] ?? 18;

  const heroes = selectedHeroIds.map((hid) => {
    const def = HERO_DEFINITIONS.find((h) => h.id === hid);
    return {
      ...def,
      hp: def.maxHp,
      shields: 0,
      equipment: [],
      consumables: [],
      isBot: botHeroIds.includes(hid),
      actedThisRound: false,
      lentOutThisRound: 0,
      lockedDiceCount: 0,
      guanteletesUsedThisTurn: false,
      firstCardDieCancelledThisTurn: false
    };
  });

  const villainDeck = shuffle(createVillainDeck());
  const scenarioDeck = shuffle(createScenarioDeck());

  // Prepare initial draft for Hero 0
  const firstDraftOptions = scenarioDeck.splice(0, 2);

  return {
    phase: 'draft', // draft | threat | hero_select | hero_loan | hero_action | boss_resolution | victory | defeat
    round: 1,
    heroes,
    boss: {
      ...BOSS_MALAKOR,
      hp: maxBossHp,
      maxHp: maxBossHp,
      baseAttack: BOSS_MALAKOR.baseAttack,
      summonBlockedNextRound: false,
      uniqueEffectBlockedThisRound: false,
      containmentSlots: [null, null], // volatile dice
      interruptionSlot: null // volatile die
    },
    villainDeck,
    villainDiscard: [],
    scenarioDeck,
    scenarioDiscard: [],
    activeMinions: [], // { ...card, facedHeroId, placedDice: [die|null, ...] }
    activeCurses: [], // { ...card, placedDice: [die|null, ...] }
    draftState: {
      heroIndex: 0,
      options: firstDraftOptions,
      unchosenPool: []
    },
    activeHeroId: null,
    loanedDiceFrom: [], // array of heroIds who lent a die this turn
    elixirUsedForLoan: false,
    rolledPool: [], // dice available to assign in active turn
    rerollsLeft: 0,
    pendingLoot: null, // { heroId, options: [], keepCount, burnVillainAfter }
    pendingEquipOverflow: null, // { heroId, newCard }
    freedDiceNextRound: {}, // { [heroId]: count }
    logs: [
      `Partida iniciada con ${playerCount} héroes contra ${BOSS_MALAKOR.name} (${maxBossHp} PV).`,
      'Fase de Preparación: Cada héroe roba 2 cartas de La Forja Volcánica y se queda 1.'
    ]
  };
}

export function addLog(state, msg) {
  return {
    ...state,
    logs: [msg, ...state.logs].slice(0, 80)
  };
}

export function getHeroBaseDiceCount(hero) {
  const hammerBonus = hero.equipment.filter((e) => e.cardId === 'martillo_forja').length;
  return hero.baseDice + hammerBonus;
}

export function getHeroAvailableDiceForTurn(hero) {
  return Math.max(0, getHeroBaseDiceCount(hero) - hero.lockedDiceCount - hero.lentOutThisRound);
}

export function getHeroRerolls(state, hero) {
  const amuletoBonus = hero.equipment.filter((e) => e.cardId === 'amuleto_brasas').length;
  const piromantePenalty = state.activeMinions.some((m) => m.cardId === 'piromante_oscuro') ? 1 : 0;
  return Math.max(0, hero.baseRerolls + amuletoBonus - piromantePenalty);
}

export function isLendingBlocked(state) {
  return state.activeCurses.some((c) => c.cardId === 'calor_sofocante');
}

export function isFirstDieCancelledActive(state) {
  return state.activeCurses.some((c) => c.cardId === 'cadena_hierro');
}

export function isBossHeartUnlocked(state, heroId = state.activeHeroId) {
  if (!heroId) return state.activeMinions.length === 0;
  return !state.activeMinions.some((m) => m.facedHeroId === heroId);
}

export function canSlotAcceptDie(card, slotIndex, dieValue) {
  const slot = card.slots[slotIndex];
  if (!slot) return false;
  if (card.placedDice[slotIndex] !== null) return false;

  if (slot.type === 'exact') return dieValue === slot.value;
  if (slot.type === 'gte') return dieValue >= slot.value;
  if (slot.type === 'pair') {
    const otherIdx = slotIndex === 0 ? 1 : 0;
    const otherDie = card.placedDice[otherIdx];
    if (!otherDie) return true; // first die of pair can be anything
    return otherDie.value === dieValue;
  }
  return false;
}

export function isCardComplete(card) {
  if (!card.placedDice.every((d) => d !== null)) return false;
  return card.slots.every((slot, idx) => {
    const val = card.placedDice[idx].value;
    if (slot.type === 'exact') return val === slot.value;
    if (slot.type === 'gte') return val >= slot.value;
    if (slot.type === 'pair') {
      const otherIdx = idx === 0 ? 1 : 0;
      return val === card.placedDice[otherIdx]?.value;
    }
    return false;
  });
}

export function resolveDraftChoice(state, chosenCardUid) {
  if (state.phase !== 'draft' || !state.draftState) return state;
  const { heroIndex, options, unchosenPool } = state.draftState;
  const chosen = options.find((c) => c.uid === chosenCardUid) || options[0];
  const unchosen = options.filter((c) => c.uid !== chosen.uid);

  let next = { ...state };
  const hero = next.heroes[heroIndex];
  let newLogs = [...next.logs];

  if (chosen.category === 'evento' && chosen.cardId === 'derrumbe_controlado') {
    const burned = next.villainDeck.slice(0, 2);
    next.villainDeck = next.villainDeck.slice(2);
    next.villainDiscard = [...next.villainDiscard, ...burned];
    next.scenarioDiscard = [...next.scenarioDiscard, chosen];
    newLogs.unshift(
      `${hero.name} eligió ${chosen.name}: ¡quema ${burned.length} carta(s) del Mazo del Villano!`
    );
  } else if (chosen.category === 'equipo') {
    next.heroes = next.heroes.map((h, i) =>
      i === heroIndex ? { ...h, equipment: [...h.equipment, chosen] } : h
    );
    newLogs.unshift(`${hero.name} equipó ${chosen.name}.`);
  } else {
    next.heroes = next.heroes.map((h, i) =>
      i === heroIndex ? { ...h, consumables: [...h.consumables, chosen] } : h
    );
    newLogs.unshift(`${hero.name} guardó ${chosen.name}.`);
  }

  const nextUnchosen = [...unchosenPool, ...unchosen];
  const nextHeroIndex = heroIndex + 1;

  if (nextHeroIndex < next.heroes.length) {
    const nextOpts = next.scenarioDeck.slice(0, 2);
    next.scenarioDeck = next.scenarioDeck.slice(2);
    next.draftState = {
      heroIndex: nextHeroIndex,
      options: nextOpts,
      unchosenPool: nextUnchosen
    };
    next.logs = newLogs.slice(0, 80);
    return next;
  }

  // Draft complete: shuffle unchosen back into scenarioDeck
  next.scenarioDeck = shuffle([...next.scenarioDeck, ...nextUnchosen]);
  next.draftState = null;
  next.phase = 'threat';
  newLogs.unshift('Preparación completada. ¡Comienza la Ronda 1 (Fase de Amenaza)!');
  next.logs = newLogs.slice(0, 80);
  return next;
}

export function resolveThreatPhase(state) {
  if (state.phase !== 'threat') return state;
  let next = { ...state };
  const newLogs = [...next.logs];

  if (next.boss.summonBlockedNextRound) {
    newLogs.unshift(`Ronda ${next.round}: Contención activa — Malakor no invoca cartas este turno.`);
    next.boss = { ...next.boss, summonBlockedNextRound: false };
    next.phase = 'hero_select';
    next.logs = newLogs.slice(0, 80);
    return next;
  }

  if (next.villainDeck.length === 0) {
    newLogs.unshift(`Ronda ${next.round}: El Mazo del Villano está agotado. ¡Sin nuevas amenazas!`);
    next.phase = 'hero_select';
    next.logs = newLogs.slice(0, 80);
    return next;
  }

  const drawnCards = [];
  const deckCopy = [...next.villainDeck];
  const newMinions = [...next.activeMinions];
  const newCurses = [...next.activeCurses];

  for (const hero of next.heroes) {
    if (deckCopy.length === 0) break;
    const card = deckCopy.shift();
    drawnCards.push({ hero, card });
    if (card.type === 'esbirro') {
      newMinions.push({
        ...card,
        facedHeroId: hero.id,
        placedDice: card.slots.map(() => null)
      });
      newLogs.unshift(`Amenaza: ${card.name} aparece frente a ${hero.name}.`);
    } else {
      newCurses.push({
        ...card,
        placedDice: card.slots.map(() => null)
      });
      newLogs.unshift(`Maldición: ${card.name} entra en juego.`);
    }
  }

  next.villainDeck = deckCopy;
  next.activeMinions = newMinions;
  next.activeCurses = newCurses;
  next.phase = 'hero_select';
  next.logs = newLogs.slice(0, 80);
  return next;
}

export function selectActiveHero(state, heroId) {
  if (state.phase !== 'hero_select') return state;
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero || hero.actedThisRound) return state;

  return {
    ...state,
    phase: 'hero_loan',
    activeHeroId: heroId,
    loanedDiceFrom: [],
    elixirUsedForLoan: false,
    rolledPool: []
  };
}

export function lendDieToActiveHero(state, lenderHeroId) {
  if (state.phase !== 'hero_loan' || !state.activeHeroId) return state;
  if (isLendingBlocked(state)) return state;
  if (lenderHeroId === state.activeHeroId) return state;

  const lender = state.heroes.find((h) => h.id === lenderHeroId);
  if (!lender || lender.actedThisRound) return state;
  if (getHeroAvailableDiceForTurn(lender) <= 0) return state;

  const totalLoans = state.loanedDiceFrom.length;
  const loansFromThisLender = state.loanedDiceFrom.filter((id) => id === lenderHeroId).length;
  const isTwoPlayer = state.heroes.length === 2;
  const baseMaxTotal = isTwoPlayer ? 2 : state.heroes.length - 1;
  const maxTotal = baseMaxTotal + (state.elixirUsedForLoan ? 2 : 0);

  if (totalLoans >= maxTotal) return state;
  if (!isTwoPlayer && !state.elixirUsedForLoan && loansFromThisLender >= 1) return state;

  const nextHeroes = state.heroes.map((h) =>
    h.id === lenderHeroId ? { ...h, lentOutThisRound: h.lentOutThisRound + 1 } : h
  );

  return addLog(
    {
      ...state,
      heroes: nextHeroes,
      loanedDiceFrom: [...state.loanedDiceFrom, lenderHeroId]
    },
    `${lender.name} presta 1 dado a ciegas.`
  );
}

export function unlendDieFromActiveHero(state, lenderHeroId) {
  if (state.phase !== 'hero_loan') return state;
  const idx = state.loanedDiceFrom.lastIndexOf(lenderHeroId);
  if (idx === -1) return state;

  const nextLoans = [...state.loanedDiceFrom];
  nextLoans.splice(idx, 1);

  const nextHeroes = state.heroes.map((h) =>
    h.id === lenderHeroId ? { ...h, lentOutThisRound: Math.max(0, h.lentOutThisRound - 1) } : h
  );

  return {
    ...state,
    heroes: nextHeroes,
    loanedDiceFrom: nextLoans
  };
}

export function rollActiveHeroPool(state) {
  if (state.phase !== 'hero_loan' || !state.activeHeroId) return state;
  const activeHero = state.heroes.find((h) => h.id === state.activeHeroId);
  if (!activeHero) return state;

  const ownCount = getHeroAvailableDiceForTurn(activeHero);
  const pool = [];
  for (let i = 0; i < ownCount; i++) {
    pool.push(makeDie(activeHero.id));
  }
  for (const lenderId of state.loanedDiceFrom) {
    pool.push(makeDie(lenderId));
  }

  const rerolls = getHeroRerolls(state, activeHero);
  const valuesStr = pool.map((d) => d.value).join(', ');

  return addLog(
    {
      ...state,
      phase: 'hero_action',
      rolledPool: pool,
      rerollsLeft: rerolls
    },
    `${activeHero.name} lanza ${pool.length} dado(s): [${valuesStr || 'ninguno'}].`
  );
}

export function rerollSelectedDice(state, dieIds) {
  if (state.phase !== 'hero_action' || state.rerollsLeft <= 0) return state;
  if (!dieIds || dieIds.length === 0) return state;

  const nextPool = state.rolledPool.map((d) =>
    dieIds.includes(d.id) ? { ...d, value: rollDie() } : d
  );

  return addLog(
    {
      ...state,
      rolledPool: nextPool,
      rerollsLeft: state.rerollsLeft - 1
    },
    `Relanzamiento usado (${dieIds.length} dado(s) → [${nextPool.map((d) => d.value).join(', ')}]).`
  );
}

export function useGuanteletesPrecision(state, dieId) {
  if (state.phase !== 'hero_action') return state;
  const activeHero = state.heroes.find((h) => h.id === state.activeHeroId);
  if (!activeHero || activeHero.guanteletesUsedThisTurn) return state;
  if (!activeHero.equipment.some((e) => e.cardId === 'guanteletes_precision')) return state;

  const target = state.rolledPool.find((d) => d.id === dieId && d.value === 1);
  if (!target) return state;

  return addLog(
    {
      ...state,
      rolledPool: state.rolledPool.map((d) => (d.id === dieId ? { ...d, value: 6 } : d)),
      heroes: state.heroes.map((h) =>
        h.id === activeHero.id ? { ...h, guanteletesUsedThisTurn: true } : h
      )
    },
    `${activeHero.name} usa Guanteletes de Precisión: convierte un 1 en 6.`
  );
}

// Helper: ensure activeHero absorbs locked dice first per v1.0 rule
function attributeLockedDieToActiveHeroFirst(state, die) {
  const activeHeroId = state.activeHeroId;
  if (die.ownerId === activeHeroId) {
    return { updatedDie: die, updatedPool: state.rolledPool };
  }
  // Check if activeHero has an unlocked own die in rolledPool to swap ownership with
  const ownIdx = state.rolledPool.findIndex((d) => d.ownerId === activeHeroId);
  if (ownIdx !== -1) {
    const updatedPool = state.rolledPool.map((d, i) =>
      i === ownIdx ? { ...d, ownerId: die.ownerId } : d
    );
    return { updatedDie: { ...die, ownerId: activeHeroId }, updatedPool };
  }
  // Active hero already has all own dice locked/used; lender absorbs lock
  return { updatedDie: die, updatedPool: state.rolledPool };
}

function consumeFirstDieCancellationIfNeeded(state, die) {
  const activeHero = state.heroes.find((h) => h.id === state.activeHeroId);
  if (
    activeHero &&
    isFirstDieCancelledActive(state) &&
    !activeHero.firstCardDieCancelledThisTurn
  ) {
    const nextHeroes = state.heroes.map((h) =>
      h.id === activeHero.id ? { ...h, firstCardDieCancelledThisTurn: true } : h
    );
    const nextPool = state.rolledPool.filter((d) => d.id !== die.id);
    return {
      cancelled: true,
      nextState: addLog(
        {
          ...state,
          heroes: nextHeroes,
          rolledPool: nextPool
        },
        `Cadena de Hierro anula el primer dado (${die.value}) de ${activeHero.name}.`
      )
    };
  }
  return { cancelled: false, nextState: state };
}

function resolveDefeatedCard(state, card, isMinion) {
  let next = { ...state };
  const activeHero = next.heroes.find((h) => h.id === next.activeHeroId);
  const newLogs = [...next.logs];

  // Free locked dice for NEXT round (and decrement lockedDiceCount)
  if (card.lockMode === 'locked') {
    const lockedOwners = card.placedDice.filter(Boolean).map((d) => d.ownerId);
    const freed = { ...next.freedDiceNextRound };
    for (const oid of lockedOwners) {
      freed[oid] = (freed[oid] || 0) + 1;
    }
    next.freedDiceNextRound = freed;
    if (lockedOwners.length > 0) {
      newLogs.unshift(
        `Los ${lockedOwners.length} dado(s) bloqueado(s) en ${card.name} se liberan para la siguiente ronda.`
      );
    }
  }

  // Remove card from board and put in discard
  if (isMinion) {
    next.activeMinions = next.activeMinions.filter((m) => m.uid !== card.uid);
  } else {
    next.activeCurses = next.activeCurses.filter((c) => c.uid !== card.uid);
  }
  next.villainDiscard = [...next.villainDiscard, card];
  newLogs.unshift(
    `${activeHero?.name || 'Héroes'} ${isMinion ? 'derrota' : 'disipa'} a ${card.name}!`
  );

  // Rewards
  const r = card.reward || {};
  if (r.healAll > 0) {
    next.heroes = next.heroes.map((h) => ({
      ...h,
      hp: Math.min(h.maxHp, h.hp + r.healAll)
    }));
    newLogs.unshift(`Recompensa: Todos los héroes curan ${r.healAll} PV.`);
  }

  if (r.burnVillain > 0 && next.villainDeck.length > 0) {
    const burned = next.villainDeck.slice(0, r.burnVillain);
    next.villainDeck = next.villainDeck.slice(r.burnVillain);
    next.villainDiscard = [...next.villainDiscard, ...burned];
    newLogs.unshift(`Recompensa: Quema ${burned.length} carta(s) del Mazo del Villano.`);
  }

  if (r.drawScenario > 0 && next.scenarioDeck.length > 0) {
    const drawn = next.scenarioDeck.slice(0, r.drawScenario);
    next.scenarioDeck = next.scenarioDeck.slice(r.drawScenario);

    // If only 1 drawn and it's an immediate event, trigger it right away
    if (drawn.length === 1 && drawn[0].category === 'evento') {
      const ev = drawn[0];
      const burned = next.villainDeck.slice(0, 2);
      next.villainDeck = next.villainDeck.slice(2);
      next.villainDiscard = [...next.villainDiscard, ...burned];
      next.scenarioDiscard = [...next.scenarioDiscard, ev];
      newLogs.unshift(`¡${ev.name}! Quema ${burned.length} carta(s) del Mazo del Villano.`);
    } else if (drawn.length === 1 && r.keepScenario === 1) {
      next = grantScenarioCardToHero(next, next.activeHeroId, drawn[0], newLogs);
    } else {
      next.pendingLoot = {
        heroId: next.activeHeroId,
        options: drawn,
        keepCount: r.keepScenario || 1
      };
    }
  }

  next.logs = newLogs.slice(0, 80);
  return next;
}

export function grantScenarioCardToHero(state, heroId, card, externalLogs = null) {
  let next = { ...state };
  const logs = externalLogs ? [...externalLogs] : [...next.logs];
  const hero = next.heroes.find((h) => h.id === heroId);
  if (!hero) return next;

  if (card.category === 'evento' && card.cardId === 'derrumbe_controlado') {
    const burned = next.villainDeck.slice(0, 2);
    next.villainDeck = next.villainDeck.slice(2);
    next.villainDiscard = [...next.villainDiscard, ...burned];
    next.scenarioDiscard = [...next.scenarioDiscard, card];
    logs.unshift(`¡${card.name}! Quema ${burned.length} carta(s) del Mazo del Villano.`);
  } else if (card.category === 'equipo') {
    if (hero.equipment.length < 2) {
      next.heroes = next.heroes.map((h) =>
        h.id === heroId ? { ...h, equipment: [...h.equipment, card] } : h
      );
      logs.unshift(`${hero.name} equipa ${card.name}.`);
    } else {
      next.pendingEquipOverflow = { heroId, newCard: card };
      logs.unshift(`${hero.name} ya tiene 2 equipos: elige qué hacer con ${card.name}.`);
    }
  } else {
    next.heroes = next.heroes.map((h) =>
      h.id === heroId ? { ...h, consumables: [...h.consumables, card] } : h
    );
    logs.unshift(`${hero.name} obtiene ${card.name}.`);
  }

  next.logs = logs.slice(0, 80);
  return next;
}

export function resolvePendingLoot(state, chosenCardUid) {
  if (!state.pendingLoot) return state;
  const { heroId, options } = state.pendingLoot;
  const chosen = options.find((c) => c.uid === chosenCardUid) || options[0];
  const unchosen = options.filter((c) => c.uid !== chosen.uid);

  let next = {
    ...state,
    pendingLoot: null,
    scenarioDeck: shuffle([...state.scenarioDeck, ...unchosen])
  };
  return grantScenarioCardToHero(next, heroId, chosen);
}

export function resolveEquipOverflow(state, action) {
  // action: { type: 'replace', replaceUid } | { type: 'give', targetHeroId } | { type: 'discard' }
  if (!state.pendingEquipOverflow) return state;
  const { heroId, newCard } = state.pendingEquipOverflow;
  let next = { ...state, pendingEquipOverflow: null };

  if (action.type === 'replace') {
    const hero = next.heroes.find((h) => h.id === heroId);
    const oldCard = hero.equipment.find((e) => e.uid === action.replaceUid);
    next.heroes = next.heroes.map((h) =>
      h.id === heroId
        ? { ...h, equipment: [...h.equipment.filter((e) => e.uid !== action.replaceUid), newCard] }
        : h
    );
    if (oldCard) next.scenarioDiscard = [...next.scenarioDiscard, oldCard];
    return addLog(next, `${hero.name} sustituye ${oldCard?.name} por ${newCard.name}.`);
  }

  if (action.type === 'give') {
    const target = next.heroes.find((h) => h.id === action.targetHeroId);
    if (target && target.equipment.length < 2) {
      next.heroes = next.heroes.map((h) =>
        h.id === target.id ? { ...h, equipment: [...h.equipment, newCard] } : h
      );
      return addLog(next, `${newCard.name} se entrega a ${target.name}.`);
    }
  }

  next.scenarioDiscard = [...next.scenarioDiscard, newCard];
  return addLog(next, `${newCard.name} se descarta.`);
}

export function assignDieToCard(state, targetType, cardUid, slotIndex, dieId) {
  if (state.phase !== 'hero_action') return state;
  const die = state.rolledPool.find((d) => d.id === dieId);
  if (!die) return state;

  const listKey = targetType === 'esbirro' ? 'activeMinions' : 'activeCurses';
  const card = state[listKey].find((c) => c.uid === cardUid);
  if (!card || !canSlotAcceptDie(card, slotIndex, die.value)) return state;
  if (targetType === 'esbirro' && card.facedHeroId !== state.activeHeroId) return state;

  const cancelCheck = consumeFirstDieCancellationIfNeeded(state, die);
  if (cancelCheck.cancelled) return cancelCheck.nextState;

  let next = { ...state };
  let finalDie = die;
  let nextPool = next.rolledPool.filter((d) => d.id !== die.id);

  if (card.lockMode === 'locked') {
    const attr = attributeLockedDieToActiveHeroFirst(
      { ...next, rolledPool: nextPool },
      die
    );
    finalDie = attr.updatedDie;
    nextPool = attr.updatedPool;
    next.heroes = next.heroes.map((h) =>
      h.id === finalDie.ownerId ? { ...h, lockedDiceCount: h.lockedDiceCount + 1 } : h
    );
  }

  const updatedCard = {
    ...card,
    placedDice: card.placedDice.map((d, i) => (i === slotIndex ? finalDie : d))
  };

  next = {
    ...next,
    rolledPool: nextPool,
    [listKey]: next[listKey].map((c) => (c.uid === cardUid ? updatedCard : c))
  };
  next = addLog(next, `Dado ${finalDie.value} asignado a ${card.name}.`);

  if (isCardComplete(updatedCard)) {
    next = resolveDefeatedCard(next, updatedCard, targetType === 'esbirro');
  }
  return next;
}

export function assignDieToContainment(state, slotIndex, dieId) {
  if (state.phase !== 'hero_action') return state;
  if (slotIndex !== 0 && slotIndex !== 1) return state;
  if (state.boss.containmentSlots[slotIndex] !== null) return state;

  const die = state.rolledPool.find((d) => d.id === dieId);
  if (!die) return state;

  const cancelCheck = consumeFirstDieCancellationIfNeeded(state, die);
  if (cancelCheck.cancelled) return cancelCheck.nextState;

  const nextSlots = state.boss.containmentSlots.map((d, i) => (i === slotIndex ? die : d));
  const sum = (nextSlots[0]?.value || 0) + (nextSlots[1]?.value || 0);
  const completed = nextSlots[0] !== null && nextSlots[1] !== null && sum >= 9;

  let next = {
    ...state,
    rolledPool: state.rolledPool.filter((d) => d.id !== die.id),
    boss: {
      ...state.boss,
      containmentSlots: nextSlots,
      summonBlockedNextRound: state.boss.summonBlockedNextRound || completed
    }
  };

  next = addLog(
    next,
    completed
      ? `¡Contención completada (${sum}/9)! Malakor no invocará en la siguiente ronda.`
      : `Dado ${die.value} colocado en Contención.`
  );
  return next;
}

export function assignDieToInterruption(state, dieId) {
  if (state.phase !== 'hero_action') return state;
  if (state.boss.interruptionSlot !== null) return state;

  const die = state.rolledPool.find((d) => d.id === dieId);
  if (!die || die.value !== 6) return state;

  const cancelCheck = consumeFirstDieCancellationIfNeeded(state, die);
  if (cancelCheck.cancelled) return cancelCheck.nextState;

  return addLog(
    {
      ...state,
      rolledPool: state.rolledPool.filter((d) => d.id !== die.id),
      boss: {
        ...state.boss,
        interruptionSlot: die,
        uniqueEffectBlockedThisRound: true
      }
    },
    `¡Interrupción completada con un 6! Combustión queda bloqueada esta ronda.`
  );
}

export function assignDieToBossHeart(state, dieId) {
  if (state.phase !== 'hero_action') return state;
  if (!isBossHeartUnlocked(state, state.activeHeroId)) return state;

  const die = state.rolledPool.find((d) => d.id === dieId);
  if (!die || die.value < 4) return state;

  const cancelCheck = consumeFirstDieCancellationIfNeeded(state, die);
  if (cancelCheck.cancelled) return cancelCheck.nextState;

  const activeHero = state.heroes.find((h) => h.id === state.activeHeroId);
  const dmg = activeHero?.id === 'acechador' && die.value === 6 ? 2 : 1;
  const newHp = Math.max(0, state.boss.hp - dmg);

  let next = addLog(
    {
      ...state,
      rolledPool: state.rolledPool.filter((d) => d.id !== die.id),
      boss: { ...state.boss, hp: newHp }
    },
    `${activeHero.name} golpea el Corazón de Malakor con un ${die.value} → ${dmg} de daño (Boss: ${newHp} PV).`
  );

  if (newHp <= 0) {
    next.phase = 'victory';
    next = addLog(next, '¡VICTORIA! Malakor, el Señor de las Cenizas ha caído.');
  }
  return next;
}

export function useVanguardiaShield(state, dieId) {
  if (state.phase !== 'hero_action') return state;
  const activeHero = state.heroes.find((h) => h.id === state.activeHeroId);
  if (!activeHero || activeHero.id !== 'vanguardia') return state;

  const die = state.rolledPool.find((d) => d.id === dieId);
  if (!die) return state;

  const gain = die.value >= 5 ? 2 : 1;
  return addLog(
    {
      ...state,
      rolledPool: state.rolledPool.filter((d) => d.id !== die.id),
      heroes: state.heroes.map((h) =>
        h.id === 'vanguardia' ? { ...h, shields: h.shields + gain } : h
      )
    },
    `Vanguardia activa Muro de Acero (dado ${die.value}) → +${gain} Escudo(s).`
  );
}

export function useTejedoraArcaneManipulation(state, spentDieId, targetLocation, delta) {
  // targetLocation: { kind: 'pool', dieId } | { kind: 'card', targetType, cardUid, slotIndex }
  if (state.phase !== 'hero_action') return state;
  const activeHero = state.heroes.find((h) => h.id === state.activeHeroId);
  if (!activeHero || activeHero.id !== 'tejedora') return state;

  const spentDie = state.rolledPool.find((d) => d.id === spentDieId);
  if (!spentDie) return state;
  if (delta !== 1 && delta !== -1) return state;

  if (targetLocation.kind === 'pool') {
    if (targetLocation.dieId === spentDieId) return state;
    const target = state.rolledPool.find((d) => d.id === targetLocation.dieId);
    if (!target) return state;
    const newVal = target.value + delta;
    if (newVal < 1 || newVal > 6) return state;

    return addLog(
      {
        ...state,
        rolledPool: state.rolledPool
          .filter((d) => d.id !== spentDieId)
          .map((d) => (d.id === target.id ? { ...d, value: newVal } : d))
      },
      `Tejedora gasta ${spentDie.value} y ajusta su dado ${target.value} → ${newVal}.`
    );
  }

  if (targetLocation.kind === 'card') {
    const listKey = targetLocation.targetType === 'esbirro' ? 'activeMinions' : 'activeCurses';
    const card = state[listKey].find((c) => c.uid === targetLocation.cardUid);
    if (!card) return state;
    const targetDie = card.placedDice[targetLocation.slotIndex];
    if (!targetDie) return state;
    const newVal = targetDie.value + delta;
    if (newVal < 1 || newVal > 6) return state;

    const updatedCard = {
      ...card,
      placedDice: card.placedDice.map((d, i) =>
        i === targetLocation.slotIndex ? { ...d, value: newVal } : d
      )
    };

    let next = {
      ...state,
      rolledPool: state.rolledPool.filter((d) => d.id !== spentDieId),
      [listKey]: state[listKey].map((c) => (c.uid === card.uid ? updatedCard : c))
    };
    next = addLog(
      next,
      `Tejedora gasta ${spentDie.value} y altera dado en ${card.name}: ${targetDie.value} → ${newVal}.`
    );

    if (isCardComplete(updatedCard)) {
      next = resolveDefeatedCard(next, updatedCard, targetLocation.targetType === 'esbirro');
    }
    return next;
  }

  return state;
}

export function useConsumableCard(state, ownerHeroId, cardUid, extra = {}) {
  const owner = state.heroes.find((h) => h.id === ownerHeroId);
  if (!owner) return state;
  const card = owner.consumables.find((c) => c.uid === cardUid);
  if (!card) return state;

  if (card.cardId === 'pocion_vitalidad') {
    const targetId = extra.targetHeroId || ownerHeroId;
    const target = state.heroes.find((h) => h.id === targetId);
    if (!target) return state;

    return addLog(
      {
        ...state,
        heroes: state.heroes.map((h) => {
          let updated = h;
          if (h.id === ownerHeroId) {
            updated = { ...updated, consumables: updated.consumables.filter((c) => c.uid !== cardUid) };
          }
          if (updated.id === targetId) {
            updated = { ...updated, hp: Math.min(updated.maxHp, updated.hp + 4) };
          }
          return updated;
        }),
        scenarioDiscard: [...state.scenarioDiscard, card]
      },
      `${owner.name} usa Poción de Vitalidad: ${target.name} cura +4 PV.`
    );
  }

  if (card.cardId === 'elixir_coordinacion' && state.phase === 'hero_loan') {
    return addLog(
      {
        ...state,
        elixirUsedForLoan: true,
        heroes: state.heroes.map((h) =>
          h.id === ownerHeroId
            ? { ...h, consumables: h.consumables.filter((c) => c.uid !== cardUid) }
            : h
        ),
        scenarioDiscard: [...state.scenarioDiscard, card]
      },
      `${owner.name} activa Elixir de Coordinación (+2 al límite de préstamo este turno).`
    );
  }

  if (card.cardId === 'yunque_runico' && state.phase === 'hero_action') {
    const { targetType, cardUid: targetCardUid } = extra;
    const listKey = targetType === 'esbirro' ? 'activeMinions' : 'activeCurses';
    const targetCard = state[listKey]?.find((c) => c.uid === targetCardUid);
    if (!targetCard) return state;

    const lockedOwners = targetCard.placedDice.filter(Boolean).map((d) => d.ownerId);
    if (lockedOwners.length === 0) return state;

    const freed = { ...state.freedDiceNextRound };
    for (const oid of lockedOwners) {
      freed[oid] = (freed[oid] || 0) + 1;
    }

    return addLog(
      {
        ...state,
        freedDiceNextRound: freed,
        [listKey]: state[listKey].map((c) =>
          c.uid === targetCardUid ? { ...c, placedDice: c.placedDice.map(() => null) } : c
        ),
        heroes: state.heroes.map((h) =>
          h.id === ownerHeroId
            ? { ...h, consumables: h.consumables.filter((c) => c.uid !== cardUid) }
            : h
        ),
        scenarioDiscard: [...state.scenarioDiscard, card]
      },
      `${owner.name} usa Yunque Rúnico y libera ${lockedOwners.length} dado(s) de ${targetCard.name} para la próxima ronda.`
    );
  }

  return state;
}

export function endActiveHeroTurn(state) {
  if (state.phase !== 'hero_action' || !state.activeHeroId) return state;

  const nextHeroes = state.heroes.map((h) =>
    h.id === state.activeHeroId
      ? {
          ...h,
          actedThisRound: true,
          guanteletesUsedThisTurn: false,
          firstCardDieCancelledThisTurn: false
        }
      : h
  );

  const allActed = nextHeroes.every((h) => h.actedThisRound);

  return addLog(
    {
      ...state,
      heroes: nextHeroes,
      activeHeroId: null,
      rolledPool: [],
      rerollsLeft: 0,
      loanedDiceFrom: [],
      phase: allActed ? 'boss_resolution' : 'hero_select'
    },
    allActed
      ? 'Todos los héroes han actuado. Pasa a Fase de Resolución del Boss.'
      : 'Turno terminado. Elige el siguiente héroe.'
  );
}

export function resolveBossPhase(state) {
  if (state.phase !== 'boss_resolution') return state;
  let next = { ...state };
  const newLogs = [...next.logs];

  // 1. Escudo de Escoria (+1 shield at start of Phase 3)
  let heroes = next.heroes.map((h) => {
    const autoShields = h.equipment.filter((e) => e.cardId === 'escudo_escoria').length;
    if (autoShields > 0) {
      newLogs.unshift(`${h.name} gana +${autoShields} Escudo por Escudo de Escoria.`);
    }
    return { ...h, shields: h.shields + autoShields };
  });

  // 2. Boss Unique Effect: Combustión
  if (!next.boss.uniqueEffectBlockedThisRound) {
    newLogs.unshift('¡Malakor desata Combustión! Cada héroe pierde 1 PV directo (ignora escudos).');
    heroes = heroes.map((h) => ({ ...h, hp: Math.max(0, h.hp - 1) }));

    // Hero with most equipment discards 1
    const maxEquip = Math.max(...heroes.map((h) => h.equipment.length));
    if (maxEquip > 0) {
      const targetIdx = heroes.findIndex((h) => h.equipment.length === maxEquip);
      const discarded = heroes[targetIdx].equipment[heroes[targetIdx].equipment.length - 1];
      heroes[targetIdx] = {
        ...heroes[targetIdx],
        equipment: heroes[targetIdx].equipment.slice(0, -1)
      };
      next.scenarioDiscard = [...next.scenarioDiscard, discarded];
      newLogs.unshift(`Combustión: ${heroes[targetIdx].name} descarta ${discarded.name}.`);
    }
  } else {
    newLogs.unshift('Combustión fue interrumpida esta ronda.');
  }

  // 3. Surviving minions attack their faced hero + Boss base attack (2 to all)
  for (const hero of heroes) {
    const minionDmg = next.activeMinions
      .filter((m) => m.facedHeroId === hero.id)
      .reduce((sum, m) => sum + m.attack, 0);
    const totalIncoming = minionDmg + next.boss.baseAttack;
    const blocked = Math.min(hero.shields, totalIncoming);
    const finalDmg = Math.max(0, totalIncoming - hero.shields);
    hero.hp = Math.max(0, hero.hp - finalDmg);
    newLogs.unshift(
      `${hero.name} recibe ${totalIncoming} de daño (${blocked} bloqueado) → ${finalDmg} PV perdidos (${hero.hp}/${hero.maxHp}).`
    );
  }

  // Check defeat
  const fallenHero = heroes.find((h) => h.hp <= 0);
  if (fallenHero) {
    newLogs.unshift(`¡DERROTA! ${fallenHero.name} ha caído a 0 PV.`);
    return {
      ...next,
      heroes,
      phase: 'defeat',
      logs: newLogs.slice(0, 80)
    };
  }

  // 4. Reset round state & free unlocked dice for next round
  const freed = next.freedDiceNextRound;
  heroes = heroes.map((h) => ({
    ...h,
    shields: 0,
    actedThisRound: false,
    lentOutThisRound: 0,
    lockedDiceCount: Math.max(0, h.lockedDiceCount - (freed[h.id] || 0)),
    guanteletesUsedThisTurn: false,
    firstCardDieCancelledThisTurn: false
  }));

  // Volatile dice on incomplete Boss slots / Piromante return automatically
  const clearedMinions = next.activeMinions.map((m) =>
    m.lockMode === 'volatile' ? { ...m, placedDice: m.placedDice.map(() => null) } : m
  );

  newLogs.unshift(`Fin de la Ronda ${next.round}.`);

  return {
    ...next,
    round: next.round + 1,
    heroes,
    activeMinions: clearedMinions,
    boss: {
      ...next.boss,
      uniqueEffectBlockedThisRound: false,
      containmentSlots: [null, null],
      interruptionSlot: null
    },
    freedDiceNextRound: {},
    phase: 'threat',
    logs: newLogs.slice(0, 80)
  };
}
