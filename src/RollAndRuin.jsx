import React, { useEffect, useState } from 'react';
import {
  Shield,
  Flame,
  Lock,
  RotateCcw,
  Skull,
  Swords,
  Sparkles,
  Heart,
  Dices,
  Bot,
  User,
  BookOpen,
  SlidersHorizontal,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  X
} from 'lucide-react';
import DieFace from './components/DieFace.jsx';
import coverImg from './assets/cover.jpg';
import { HERO_DEFINITIONS } from './gameData.js';
import {
  createInitialGameState,
  resolveDraftChoice,
  resolveThreatPhase,
  selectActiveHero,
  lendDieToActiveHero,
  unlendDieFromActiveHero,
  rollActiveHeroPool,
  rerollSelectedDice,
  useGuanteletesPrecision,
  assignDieToCard,
  assignDieToContainment,
  assignDieToInterruption,
  assignDieToBossHeart,
  useVanguardiaShield,
  useTejedoraArcaneManipulation,
  useConsumableCard,
  resolvePendingLoot,
  resolveEquipOverflow,
  endActiveHeroTurn,
  resolveBossPhase,
  getHeroAvailableDiceForTurn,
  getHeroBaseDiceCount,
  getHeroRerolls,
  isLendingBlocked,
  isFirstDieCancelledActive,
  isBossHeartUnlocked,
  canSlotAcceptDie,
  addLog
} from './gameEngine.js';
import { runBotDraftStep, runBotTurn } from './botAi.js';

export default function RollAndRuin({ restartSignal = 0 }) {
  // Setup state
  const [setupHeroes, setSetupHeroes] = useState(['vanguardia', 'tejedora', 'acechador']);
  const [botMap, setBotMap] = useState({
    vanguardia: false,
    tejedora: false,
    acechador: false
  });
  const [gameState, setGameState] = useState(null);

  // Interactive UI selection state
  const [selectedDieId, setSelectedDieId] = useState(null);
  const [rerollIds, setRerollIds] = useState([]);
  const [rerollMode, setRerollMode] = useState(false);
  const [arcaneMode, setArcaneMode] = useState(false); // Tejedora: spend selectedDieId to ±1 another die
  const [yunqueMode, setYunqueMode] = useState(null); // { ownerHeroId, cardUid }
  const [potionTargetModal, setPotionTargetModal] = useState(null); // { ownerHeroId, cardUid }
  const [showRules, setShowRules] = useState(false);
  const [showDebug, setShowDebug] = useState(false);

  // Reset when parent toolbar triggers restartSignal
  useEffect(() => {
    if (restartSignal > 0) {
      setGameState(null);
      setSelectedDieId(null);
      setRerollIds([]);
      setRerollMode(false);
      setArcaneMode(false);
      setYunqueMode(null);
    }
  }, [restartSignal]);

  // Auto-advance bot draft step
  useEffect(() => {
    if (!gameState) return;
    if (gameState.phase === 'draft' && gameState.draftState) {
      const draftingHero = gameState.heroes[gameState.draftState.heroIndex];
      if (draftingHero?.isBot) {
        const timer = setTimeout(() => {
          setGameState((prev) => (prev ? runBotDraftStep(prev) : prev));
        }, 450);
        return () => clearTimeout(timer);
      }
    }
  }, [gameState]);

  // Auto-run bot turn when a bot is selected in hero_loan/hero_action
  useEffect(() => {
    if (!gameState) return;
    if (
      (gameState.phase === 'hero_loan' || gameState.phase === 'hero_action') &&
      gameState.activeHeroId
    ) {
      const active = gameState.heroes.find((h) => h.id === gameState.activeHeroId);
      if (active?.isBot && !gameState.pendingLoot && !gameState.pendingEquipOverflow) {
        const timer = setTimeout(() => {
          setGameState((prev) => (prev ? runBotTurn(prev) : prev));
        }, 550);
        return () => clearTimeout(timer);
      }
    }
  }, [gameState]);

  const startGame = () => {
    if (setupHeroes.length < 2) return;
    const bots = setupHeroes.filter((id) => botMap[id]);
    setGameState(
      createInitialGameState({
        selectedHeroIds: setupHeroes,
        botHeroIds: bots
      })
    );
    setSelectedDieId(null);
    setRerollIds([]);
    setArcaneMode(false);
    setYunqueMode(null);
  };

  const toggleSetupHero = (id) => {
    setSetupHeroes((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 2) return prev; // minimum 2 heroes
        return prev.filter((h) => h !== id);
      }
      return [...prev, id];
    });
  };

  const toggleBot = (id) => {
    setBotMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // ==================== SETUP SCREEN ====================
  if (!gameState) {
    return (
      <div className="w-full rounded-2xl overflow-hidden border border-amber-500/30 bg-[#0B0D13] text-zinc-100 shadow-2xl">
        <div className="relative h-56 sm:h-68 overflow-hidden border-b border-amber-500/20">
          <img
            src={coverImg}
            alt="Roll & Ruin"
            className="w-full h-full object-cover object-center opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D13] via-[#0B0D13]/55 to-transparent" />
          <div className="absolute bottom-5 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-widest px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 mb-2">
                <Flame className="w-3.5 h-3.5" /> Boss Battler Cooperativo v1.0
              </span>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                Roll &amp; Ruin
              </h2>
              <p className="text-sm text-zinc-300 max-w-xl mt-1">
                Combate táctico de colocación de dados contra{' '}
                <strong className="text-amber-300">Malakor, el Señor de las Cenizas</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              className="inline-flex items-center gap-2 text-xs font-mono px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer self-start sm:self-auto"
            >
              <BookOpen className="w-4 h-4 text-amber-300" />
              {showRules ? 'Ocultar reglas' : 'Ver reglas rápidas'}
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {showRules && (
            <div className="rounded-xl border border-amber-500/25 bg-amber-950/20 p-4 text-xs sm:text-sm text-zinc-300 space-y-2">
              <p className="font-bold text-amber-300">Resumen de Ronda (v1.0)</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Preparación:</strong> Cada héroe roba 2 cartas de <em>La Forja Volcánica</em> y se queda 1.
                </li>
                <li>
                  <strong>Fase 1 (Amenaza):</strong> Malakor roba 1 carta por héroe de <em>Legión de Ceniza</em> (salvo si se completó Contención).
                </li>
                <li>
                  <strong>Fase 2 (Héroes):</strong> Elegid el orden. Antes de tirar, compañeros sin actuar pueden prestar dados a ciegas (máx. 2 con 2 héroes; 1 por compañero con 3).
                </li>
                <li>
                  <strong>Dados Bloqueados (🔒) vs Volátiles (🔄):</strong> Los bloqueados permanecen en la carta hasta derrotarla (se liberan para la ronda siguiente). Los volátiles vuelven al final de la ronda.
                </li>
                <li>
                  <strong>Fase 3 (Resolución):</strong> Combustión (si no se bloqueó con un 6) + ataque de esbirros vivos + ataque base de Malakor (2 global). Si un héroe cae a 0 PV, derrota.
                </li>
              </ul>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-mono uppercase tracking-wider text-zinc-400">
                Elige Grupo ({setupHeroes.length} Héroes — Mín. 2)
              </h3>
              <span className="text-xs font-mono text-amber-300">
                Vida de Malakor: {setupHeroes.length === 2 ? '18 PV' : '25 PV'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {HERO_DEFINITIONS.map((h) => {
                const isSelected = setupHeroes.includes(h.id);
                const isBot = botMap[h.id];
                return (
                  <div
                    key={h.id}
                    className={`rounded-xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'border-amber-400/60 bg-zinc-900/90 shadow-lg'
                        : 'border-zinc-800 bg-zinc-950/60 opacity-55'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={h.portrait}
                        alt={h.name}
                        className="w-16 h-16 rounded-xl object-cover border border-white/15 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-bold text-white truncate">{h.name}</h4>
                          <button
                            type="button"
                            onClick={() => toggleSetupHero(h.id)}
                            className={`text-[11px] font-mono px-2 py-0.5 rounded-md border cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                                : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                            }`}
                          >
                            {isSelected ? 'Activo' : 'Añadir'}
                          </button>
                        </div>
                        <p className="text-xs text-zinc-400">{h.role}</p>
                        <div className="flex items-center gap-3 mt-1.5 text-xs font-mono text-zinc-300">
                          <span className="text-rose-400">♥ {h.maxHp}</span>
                          <span className="text-amber-300">🎲 {h.baseDice}</span>
                          <span className="text-cyan-300">↻ {h.baseRerolls}</span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-zinc-300 bg-black/35 rounded-lg p-2.5 border border-white/5">
                      <strong className="text-amber-300">{h.skillName}:</strong> {h.skillShort}
                    </p>

                    {isSelected && (
                      <div className="flex items-center justify-between pt-1 border-t border-white/10">
                        <span className="text-xs text-zinc-400 font-mono">Control:</span>
                        <button
                          type="button"
                          onClick={() => toggleBot(h.id)}
                          className={`inline-flex items-center gap-1.5 text-xs font-mono px-2.5 py-1 rounded-lg border cursor-pointer transition ${
                            isBot
                              ? 'bg-purple-500/20 border-purple-400/50 text-purple-300'
                              : 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                          }`}
                        >
                          {isBot ? <Bot className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                          {isBot ? 'Bot IA' : 'Jugador'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-bold shadow-lg shadow-rose-950/50 cursor-pointer transition"
            >
              <Swords className="w-5 h-5" />
              Iniciar Combate contra Malakor
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== DERIVED ACTIVE STATE ====================
  const activeHero = gameState.heroes.find((h) => h.id === gameState.activeHeroId) || null;
  const selectedDie = gameState.rolledPool.find((d) => d.id === selectedDieId) || null;
  const heartUnlocked = isBossHeartUnlocked(gameState, gameState.activeHeroId);
  const lendingBlocked = isLendingBlocked(gameState);
  const firstDieCancelled = isFirstDieCancelledActive(gameState);
  const containmentSum =
    (gameState.boss.containmentSlots[0]?.value || 0) +
    (gameState.boss.containmentSlots[1]?.value || 0);

  const handleAssignToCard = (targetType, cardUid, slotIndex) => {
    if (!selectedDie || arcaneMode || yunqueMode) return;
    setGameState((prev) => assignDieToCard(prev, targetType, cardUid, slotIndex, selectedDie.id));
    setSelectedDieId(null);
  };

  const handleArcaneAdjust = (location, delta) => {
    if (!selectedDie || !arcaneMode) return;
    setGameState((prev) =>
      useTejedoraArcaneManipulation(prev, selectedDie.id, location, delta)
    );
    setSelectedDieId(null);
    setArcaneMode(false);
  };

  const handleYunqueTarget = (targetType, cardUid) => {
    if (!yunqueMode) return;
    setGameState((prev) =>
      useConsumableCard(prev, yunqueMode.ownerHeroId, yunqueMode.cardUid, {
        targetType,
        cardUid
      })
    );
    setYunqueMode(null);
  };

  const phaseLabels = {
    draft: 'Preparación: Draft Inicial',
    threat: 'Fase 1: Amenaza del Villano',
    hero_select: 'Fase 2: Elegir Héroe Activo',
    hero_loan: 'Fase 2: Préstamo de Dados',
    hero_action: 'Fase 2: Turno de Héroe',
    boss_resolution: 'Fase 3: Resolución de Malakor',
    victory: '¡Victoria!',
    defeat: 'Derrota'
  };

  return (
    <div className="w-full rounded-2xl border border-zinc-800 bg-[#090B10] text-zinc-100 shadow-2xl overflow-hidden">
      {/* TOP HUD */}
      <div className="px-4 py-3 bg-[#11141D] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-black text-lg tracking-tight text-amber-300">Roll &amp; Ruin</span>
          <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-white/10 text-zinc-200">
            Ronda {gameState.round}
          </span>
          <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300">
            {phaseLabels[gameState.phase]}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap text-xs font-mono">
          <span
            className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300"
            title="Cartas restantes en el Mazo del Villano"
          >
            💀 Mazo Villano: <strong className="text-rose-300">{gameState.villainDeck.length}</strong>
          </span>
          <span
            className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300"
            title="Cartas restantes en el Mazo de Escenario"
          >
            ⚒️ Escenario: <strong className="text-amber-300">{gameState.scenarioDeck.length}</strong>
          </span>
          <button
            type="button"
            onClick={() => setShowDebug((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer ${
              showDebug
                ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Balanceo
          </button>
          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 hover:bg-zinc-800 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" /> Reglas
          </button>
          <button
            type="button"
            onClick={() => setGameState(null)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Nueva
          </button>
        </div>
      </div>

      {/* COLLAPSIBLE BALANCE / DEBUG PANEL */}
      {showDebug && (
        <div className="px-4 py-3 bg-cyan-950/25 border-b border-cyan-500/30 flex flex-wrap items-center gap-3 text-xs font-mono">
          <span className="text-cyan-300 font-bold">Panel de Balanceo:</span>
          <button
            type="button"
            onClick={() =>
              setGameState((s) =>
                addLog(
                  { ...s, boss: { ...s.boss, hp: Math.max(1, s.boss.hp - 3) } },
                  '[Debug] Malakor -3 PV.'
                )
              )
            }
            className="px-2 py-1 rounded bg-zinc-900 border border-zinc-700 hover:border-cyan-400 cursor-pointer"
          >
            Boss -3 PV
          </button>
          <button
            type="button"
            onClick={() =>
              setGameState((s) =>
                addLog(
                  { ...s, boss: { ...s.boss, hp: s.boss.hp + 3 } },
                  '[Debug] Malakor +3 PV.'
                )
              )
            }
            className="px-2 py-1 rounded bg-zinc-900 border border-zinc-700 hover:border-cyan-400 cursor-pointer"
          >
            Boss +3 PV
          </button>
          <button
            type="button"
            onClick={() =>
              setGameState((s) =>
                addLog(
                  {
                    ...s,
                    boss: {
                      ...s.boss,
                      baseAttack: s.boss.baseAttack === 2 ? 1 : 2
                    }
                  },
                  `[Debug] Ataque base de Malakor ajustado a ${s.boss.baseAttack === 2 ? 1 : 2}.`
                )
              )
            }
            className="px-2 py-1 rounded bg-zinc-900 border border-zinc-700 hover:border-cyan-400 cursor-pointer"
          >
            Ataque Boss: {gameState.boss.baseAttack} (cambiar 1/2)
          </button>
          <button
            type="button"
            onClick={() =>
              setGameState((s) => {
                if (s.villainDeck.length === 0) return s;
                const [burned, ...rest] = s.villainDeck;
                return addLog(
                  {
                    ...s,
                    villainDeck: rest,
                    villainDiscard: [...s.villainDiscard, burned]
                  },
                  `[Debug] Quemada carta del Villano: ${burned.name}.`
                );
              })
            }
            className="px-2 py-1 rounded bg-zinc-900 border border-zinc-700 hover:border-cyan-400 cursor-pointer"
          >
            Quemar 1 carta Villano
          </button>
          <button
            type="button"
            onClick={() =>
              setGameState((s) =>
                addLog(
                  {
                    ...s,
                    heroes: s.heroes.map((h) => ({ ...h, hp: h.maxHp }))
                  },
                  '[Debug] Todos los héroes curados al máximo.'
                )
              )
            }
            className="px-2 py-1 rounded bg-zinc-900 border border-zinc-700 hover:border-cyan-400 cursor-pointer"
          >
            Curar Héroes
          </button>
        </div>
      )}

      {showRules && (
        <div className="px-4 py-3 bg-amber-950/20 border-b border-amber-500/30 text-xs text-zinc-300 space-y-1">
          <p>
            <strong className="text-amber-300">Reglas clave:</strong>{' '}
            <span>
              <strong>🔒 Bloqueados</strong> se quedan en la carta hasta completarla (los absorbe el jugador activo primero y se liberan para la siguiente ronda).{' '}
              <strong>🔄 Volátiles</strong> vuelven si no se completa la carta al final de la ronda.{' '}
              El <strong>Corazón de Malakor (4+)</strong> se abre para cada héroe cuando no tiene Esbirros enfrentados (solo puedes atacar a tus propios Esbirros).
            </span>
          </p>
        </div>
      )}

      {/* MAIN GRID: BOARD + SIDE LOG */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT / CENTER BOARD */}
        <div className="lg:col-span-9 p-4 space-y-4">
          {/* BOSS DASHBOARD */}
          <div className="rounded-2xl border border-rose-500/35 bg-gradient-to-br from-[#1A0D10] via-[#121016] to-[#0D0F16] p-4 shadow-xl">
            <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
              <div className="flex items-center gap-3.5">
                <img
                  src={gameState.boss.portrait}
                  alt={gameState.boss.name}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border-2 border-rose-500/50 shadow-md"
                />
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-white leading-tight">
                    {gameState.boss.name}
                  </h3>
                  <p className="text-xs text-rose-300/90 font-mono mt-0.5">
                    Ataque Base: {gameState.boss.baseAttack} global · Efecto Único:{' '}
                    <span className="text-amber-300">{gameState.boss.uniqueEffectName}</span>
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="w-44 sm:w-56 h-3 rounded-full bg-black/60 border border-rose-500/30 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-rose-600 to-amber-500 transition-all"
                        style={{
                          width: `${Math.max(0, (gameState.boss.hp / gameState.boss.maxHp) * 100)}%`
                        }}
                      />
                    </div>
                    <span className="text-xs font-mono font-bold text-rose-300">
                      {gameState.boss.hp}/{gameState.boss.maxHp} PV
                    </span>
                  </div>
                </div>
              </div>

              {/* BOSS 3 ZONES: CONTAINMENT, INTERRUPTION, HEART */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full md:w-auto">
                {/* Contención */}
                <div
                  className={`rounded-xl border p-2.5 text-xs ${
                    gameState.boss.summonBlockedNextRound
                      ? 'border-emerald-500/60 bg-emerald-950/30'
                      : 'border-white/15 bg-black/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-bold text-amber-300">Contención</span>
                    <span className="text-[10px] font-mono text-zinc-400">🔄 ≥9 ({containmentSum})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {gameState.boss.containmentSlots.map((die, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={!selectedDie || die !== null || gameState.phase !== 'hero_action' || arcaneMode || yunqueMode}
                        onClick={() => {
                          setGameState((prev) => assignDieToContainment(prev, idx, selectedDie.id));
                          setSelectedDieId(null);
                        }}
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center font-mono text-xs transition ${
                          die
                            ? 'border-amber-400 bg-zinc-800 text-amber-300 font-bold'
                            : selectedDie && gameState.phase === 'hero_action' && !arcaneMode && !yunqueMode
                              ? 'border-amber-400/70 border-dashed bg-amber-500/10 hover:bg-amber-500/25 cursor-pointer text-amber-200'
                              : 'border-zinc-700 border-dashed bg-black/30 text-zinc-500'
                        }`}
                      >
                        {die ? die.value : '+'}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-1">
                    {gameState.boss.summonBlockedNextRound ? '✓ Invocación bloqueada' : 'Bloquea robo Fase 1'}
                  </p>
                </div>

                {/* Interrupción */}
                <div
                  className={`rounded-xl border p-2.5 text-xs ${
                    gameState.boss.uniqueEffectBlockedThisRound
                      ? 'border-emerald-500/60 bg-emerald-950/30'
                      : 'border-white/15 bg-black/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-bold text-cyan-300">Interrupción</span>
                    <span className="text-[10px] font-mono text-zinc-400">🔄 6</span>
                  </div>
                  <button
                    type="button"
                    disabled={
                      !selectedDie ||
                      selectedDie.value !== 6 ||
                      gameState.boss.interruptionSlot !== null ||
                      gameState.phase !== 'hero_action' ||
                      arcaneMode ||
                      yunqueMode
                    }
                    onClick={() => {
                      setGameState((prev) => assignDieToInterruption(prev, selectedDie.id));
                      setSelectedDieId(null);
                    }}
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center font-mono text-xs transition ${
                      gameState.boss.interruptionSlot
                        ? 'border-emerald-400 bg-zinc-800 text-emerald-300 font-bold'
                        : selectedDie?.value === 6 && gameState.phase === 'hero_action' && !arcaneMode && !yunqueMode
                          ? 'border-cyan-400 border-dashed bg-cyan-500/15 hover:bg-cyan-500/30 cursor-pointer text-cyan-200'
                          : 'border-zinc-700 border-dashed bg-black/30 text-zinc-500'
                    }`}
                  >
                    {gameState.boss.interruptionSlot ? gameState.boss.interruptionSlot.value : '6'}
                  </button>
                  <p className="text-[10px] text-zinc-400 mt-1">
                    {gameState.boss.uniqueEffectBlockedThisRound ? '✓ Combustión bloqueada' : 'Cancela Combustión'}
                  </p>
                </div>

                {/* Corazón del Boss */}
                <div
                  className={`rounded-xl border p-2.5 text-xs ${
                    heartUnlocked
                      ? 'border-rose-500/60 bg-rose-950/30'
                      : 'border-zinc-800 bg-black/40 opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-bold text-rose-300">Corazón</span>
                    <span className="text-[10px] font-mono text-zinc-400">4+</span>
                  </div>
                  <button
                    type="button"
                    disabled={
                      !heartUnlocked ||
                      !selectedDie ||
                      selectedDie.value < 4 ||
                      gameState.phase !== 'hero_action' ||
                      arcaneMode ||
                      yunqueMode
                    }
                    onClick={() => {
                      setGameState((prev) => assignDieToBossHeart(prev, selectedDie.id));
                      setSelectedDieId(null);
                    }}
                    className={`w-full h-9 rounded-lg border font-mono text-xs flex items-center justify-center gap-1.5 transition ${
                      !heartUnlocked
                        ? 'border-zinc-800 bg-zinc-950 text-zinc-500'
                        : selectedDie && selectedDie.value >= 4 && gameState.phase === 'hero_action' && !arcaneMode && !yunqueMode
                          ? 'border-rose-400 bg-rose-600/30 hover:bg-rose-600/50 text-white cursor-pointer font-bold'
                          : 'border-rose-500/40 bg-rose-950/40 text-rose-300'
                    }`}
                  >
                    {!heartUnlocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5" /> Tus esbirros vivos
                      </>
                    ) : (
                      <>
                        <Swords className="w-3.5 h-3.5" /> Atacar (4+)
                      </>
                    )}
                  </button>
                  <p className="text-[10px] text-zinc-400 mt-1">
                    {activeHero?.id === 'acechador' ? 'Tus 6s hacen 2 daño' : '1 daño por dado'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* ACTIVE CURSES */}
          {gameState.activeCurses.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-mono uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Maldiciones Activas
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {gameState.activeCurses.map((curse) => (
                  <div
                    key={curse.uid}
                    className={`rounded-xl border p-3 bg-purple-950/25 ${
                      yunqueMode
                        ? 'border-amber-400 ring-2 ring-amber-400/40 cursor-pointer'
                        : 'border-purple-500/40'
                    }`}
                    onClick={() => yunqueMode && handleYunqueTarget('maldicion', curse.uid)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-purple-200">{curse.name}</p>
                        <p className="text-xs text-zinc-300 mt-0.5">{curse.effectText}</p>
                        <p className="text-[11px] text-emerald-300 mt-0.5">
                          Al disipar: {curse.rewardText}
                        </p>
                      </div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">
                        🔒 Bloq.
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-2.5">
                      {curse.slots.map((slot, sIdx) => {
                        const placed = curse.placedDice[sIdx];
                        const valid =
                          selectedDie &&
                          !arcaneMode &&
                          !yunqueMode &&
                          gameState.phase === 'hero_action' &&
                          canSlotAcceptDie(curse, sIdx, selectedDie.value);

                        return (
                          <div key={slot.id} className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!valid}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAssignToCard('maldicion', curse.uid, sIdx);
                              }}
                              className={`w-10 h-10 rounded-lg border font-mono text-xs flex items-center justify-center transition ${
                                placed
                                  ? 'border-rose-400 bg-zinc-900 text-white font-bold'
                                  : valid
                                    ? 'border-amber-400 border-dashed bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 cursor-pointer'
                                    : 'border-zinc-700 border-dashed bg-black/40 text-zinc-400'
                              }`}
                            >
                              {placed ? placed.value : slot.label}
                            </button>
                            {arcaneMode && placed && (
                              <div className="flex flex-col gap-0.5">
                                <button
                                  type="button"
                                  disabled={placed.value >= 6}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleArcaneAdjust(
                                      { kind: 'card', targetType: 'maldicion', cardUid: curse.uid, slotIndex: sIdx },
                                      1
                                    );
                                  }}
                                  className="px-1.5 text-[10px] rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-40 cursor-pointer"
                                >
                                  +1
                                </button>
                                <button
                                  type="button"
                                  disabled={placed.value <= 1}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleArcaneAdjust(
                                      { kind: 'card', targetType: 'maldicion', cardUid: curse.uid, slotIndex: sIdx },
                                      -1
                                    );
                                  }}
                                  className="px-1.5 text-[10px] rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-40 cursor-pointer"
                                >
                                  -1
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* HEROES & FACED MINIONS */}
          <div
            className={`grid grid-cols-1 gap-3 ${
              gameState.heroes.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
            }`}
          >
            {gameState.heroes.map((hero) => {
              const isActive = hero.id === gameState.activeHeroId;
              const facedMinions = gameState.activeMinions.filter((m) => m.facedHeroId === hero.id);
              const availDice = getHeroAvailableDiceForTurn(hero);
              const totalBase = getHeroBaseDiceCount(hero);
              const rerolls = getHeroRerolls(gameState, hero);

              return (
                <div
                  key={hero.id}
                  className={`rounded-2xl border p-3.5 flex flex-col gap-3 transition-all ${
                    isActive
                      ? 'border-amber-400 bg-[#141824] ring-1 ring-amber-400/40 shadow-lg'
                      : hero.actedThisRound
                        ? 'border-zinc-800 bg-[#0D1017] opacity-75'
                        : 'border-zinc-700/80 bg-[#10131C]'
                  }`}
                >
                  {/* Hero Header */}
                  <div className="flex items-start gap-2.5">
                    <img
                      src={hero.portrait}
                      alt={hero.name}
                      className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className="font-bold text-sm text-white truncate flex items-center gap-1.5">
                          {hero.name}
                          {hero.isBot && (
                            <Bot className="w-3.5 h-3.5 text-purple-300" title="Bot IA" />
                          )}
                        </h4>
                        {hero.actedThisRound ? (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                            ✓ Actuó
                          </span>
                        ) : isActive ? (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                            Activo
                          </span>
                        ) : null}
                      </div>

                      {/* HP & Shields */}
                      <div className="flex items-center gap-2 mt-1 text-xs font-mono">
                        <span className="inline-flex items-center gap-1 text-rose-400 font-bold">
                          <Heart className="w-3.5 h-3.5 fill-rose-500/30" /> {hero.hp}/{hero.maxHp}
                        </span>
                        {hero.shields > 0 && (
                          <span className="inline-flex items-center gap-1 text-sky-300 font-bold">
                            <Shield className="w-3.5 h-3.5" /> {hero.shields}
                          </span>
                        )}
                        <span className="text-amber-300" title="Dados disponibles / Base">
                          🎲 {availDice}/{totalBase}
                        </span>
                        {hero.lockedDiceCount > 0 && (
                          <span className="text-rose-400" title="Dados bloqueados en cartas">
                            🔒{hero.lockedDiceCount}
                          </span>
                        )}
                        <span className="text-cyan-300" title="Relanzamientos por turno">
                          ↻{rerolls}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Skill & Select Button */}
                  <div className="text-[11px] text-zinc-300 bg-black/30 rounded-lg px-2.5 py-1.5 border border-white/5">
                    <strong className="text-amber-300">{hero.skillName}:</strong> {hero.skillShort}
                  </div>

                  {gameState.phase === 'hero_select' && !hero.actedThisRound && (
                    <button
                      type="button"
                      onClick={() => setGameState((prev) => selectActiveHero(prev, hero.id))}
                      className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <ChevronRight className="w-4 h-4" />
                      Elegir turno de {hero.name}
                    </button>
                  )}

                  {/* Equipment & Consumables */}
                  {(hero.equipment.length > 0 || hero.consumables.length > 0) && (
                    <div className="flex flex-wrap gap-1.5">
                      {hero.equipment.map((eq) => (
                        <span
                          key={eq.uid}
                          title={eq.desc}
                          className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-200"
                        >
                          ⚒️ {eq.name}
                        </span>
                      ))}
                      {hero.consumables.map((cons) => {
                        const canUsePotion = cons.cardId === 'pocion_vitalidad';
                        const canUseElixir =
                          cons.cardId === 'elixir_coordinacion' && gameState.phase === 'hero_loan';
                        const canUseYunque =
                          cons.cardId === 'yunque_runico' &&
                          gameState.phase === 'hero_action' &&
                          isActive;

                        return (
                          <button
                            key={cons.uid}
                            type="button"
                            disabled={!canUsePotion && !canUseElixir && !canUseYunque}
                            title={cons.desc}
                            onClick={() => {
                              if (canUsePotion) {
                                setPotionTargetModal({ ownerHeroId: hero.id, cardUid: cons.uid });
                              } else if (canUseElixir) {
                                setGameState((prev) =>
                                  useConsumableCard(prev, hero.id, cons.uid)
                                );
                              } else if (canUseYunque) {
                                setYunqueMode({ ownerHeroId: hero.id, cardUid: cons.uid });
                              }
                            }}
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-md border transition ${
                              canUsePotion || canUseElixir || canUseYunque
                                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/35 cursor-pointer'
                                : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                            }`}
                          >
                            🧪 {cons.name}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Faced Minions */}
                  <div className="space-y-2 pt-1 border-t border-white/10">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                      Esbirros enfrentados ({facedMinions.length})
                    </p>
                    {facedMinions.length === 0 ? (
                      <p className="text-xs text-zinc-500 italic">Sin esbirros frente a {hero.name}.</p>
                    ) : (
                      facedMinions.map((minion) => (
                        <div
                          key={minion.uid}
                          onClick={() => yunqueMode && handleYunqueTarget('esbirro', minion.uid)}
                          className={`rounded-xl border p-2.5 bg-rose-950/20 ${
                            yunqueMode && minion.lockMode === 'locked'
                              ? 'border-amber-400 ring-2 ring-amber-400/40 cursor-pointer'
                              : 'border-rose-500/35'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-bold text-xs text-rose-200">
                                {minion.name}{' '}
                                <span className="text-rose-400 font-mono">({minion.attack}⚔️)</span>
                              </p>
                              <p className="text-[11px] text-zinc-300 mt-0.5">{minion.effectText}</p>
                              <p className="text-[10px] text-amber-300 mt-0.5">
                                Botín: {minion.rewardText}
                              </p>
                            </div>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-zinc-300 shrink-0">
                              {minion.lockMode === 'locked' ? '🔒 Bloq.' : '🔄 Vol.'}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 mt-2">
                            {minion.slots.map((slot, sIdx) => {
                              const placed = minion.placedDice[sIdx];
                              const valid =
                                isActive &&
                                selectedDie &&
                                !arcaneMode &&
                                !yunqueMode &&
                                gameState.phase === 'hero_action' &&
                                canSlotAcceptDie(minion, sIdx, selectedDie.value);

                              return (
                                <div key={slot.id} className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={!valid}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleAssignToCard('esbirro', minion.uid, sIdx);
                                    }}
                                    className={`px-2.5 h-9 rounded-lg border font-mono text-xs flex items-center justify-center transition ${
                                      placed
                                        ? 'border-rose-400 bg-zinc-900 text-white font-bold'
                                        : valid
                                          ? 'border-amber-400 border-dashed bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 cursor-pointer'
                                          : 'border-zinc-700 border-dashed bg-black/40 text-zinc-400'
                                    }`}
                                  >
                                    {placed ? placed.value : slot.label}
                                  </button>
                                  {arcaneMode && placed && (
                                    <div className="flex flex-col gap-0.5">
                                      <button
                                        type="button"
                                        disabled={placed.value >= 6}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleArcaneAdjust(
                                            {
                                              kind: 'card',
                                              targetType: 'esbirro',
                                              cardUid: minion.uid,
                                              slotIndex: sIdx
                                            },
                                            1
                                          );
                                        }}
                                        className="px-1 text-[10px] rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-40 cursor-pointer"
                                      >
                                        +1
                                      </button>
                                      <button
                                        type="button"
                                        disabled={placed.value <= 1}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleArcaneAdjust(
                                            {
                                              kind: 'card',
                                              targetType: 'esbirro',
                                              cardUid: minion.uid,
                                              slotIndex: sIdx
                                            },
                                            -1
                                          );
                                        }}
                                        className="px-1 text-[10px] rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-40 cursor-pointer"
                                      >
                                        -1
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* PHASE ACTION / CONTROL TRAY */}
          <div className="rounded-2xl border border-amber-500/30 bg-[#121622] p-4">
            {gameState.phase === 'threat' && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-white">Fase 1: Amenaza del Villano</h4>
                  <p className="text-xs text-zinc-300">
                    {gameState.boss.summonBlockedNextRound
                      ? 'Contención completada en la ronda anterior: Malakor no robará cartas.'
                      : gameState.villainDeck.length === 0
                        ? 'El Mazo del Villano está agotado. ¡No saldrán más cartas!'
                        : `Malakor robará 1 carta de Legión de Ceniza por cada héroe (${gameState.heroes.length}).`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGameState((prev) => resolveThreatPhase(prev))}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm cursor-pointer shrink-0"
                >
                  Revelar Amenazas
                </button>
              </div>
            )}

            {gameState.phase === 'hero_select' && (
              <div className="text-center py-2">
                <p className="text-sm font-bold text-amber-300">
                  Fase 2: Elige qué héroe actuará a continuación
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Pulsa «Elegir turno» en la tarjeta de cualquier héroe disponible arriba.
                </p>
              </div>
            )}

            {gameState.phase === 'hero_loan' && activeHero && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-white">
                      Paso de Préstamo — Turno de {activeHero.name}
                    </h4>
                    <p className="text-xs text-zinc-400">
                      {lendingBlocked
                        ? 'Calor Sofocante está activo: no se pueden prestar dados.'
                        : `Préstamos recibidos: ${gameState.loanedDiceFrom.length} (máx. ${
                            (gameState.heroes.length === 2 ? 2 : gameState.heroes.length - 1) +
                            (gameState.elixirUsedForLoan ? 2 : 0)
                          })`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDieId(null);
                      setRerollIds([]);
                      setGameState((prev) => rollActiveHeroPool(prev));
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm cursor-pointer"
                  >
                    <Dices className="w-4 h-4" />
                    Lanzar {getHeroAvailableDiceForTurn(activeHero) + gameState.loanedDiceFrom.length} dado(s)
                  </button>
                </div>

                {!lendingBlocked && (
                  <div className="flex flex-wrap gap-2">
                    {gameState.heroes
                      .filter((h) => h.id !== activeHero.id && !h.actedThisRound)
                      .map((teammate) => {
                        const lentByThis = gameState.loanedDiceFrom.filter(
                          (id) => id === teammate.id
                        ).length;
                        const canLend = getHeroAvailableDiceForTurn(teammate) > 0;
                        return (
                          <div
                            key={teammate.id}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/35 border border-white/10 text-xs"
                          >
                            <span className="text-zinc-200 font-medium">
                              {teammate.name} ({getHeroAvailableDiceForTurn(teammate)} disp.)
                            </span>
                            <button
                              type="button"
                              disabled={!canLend}
                              onClick={() =>
                                setGameState((prev) => lendDieToActiveHero(prev, teammate.id))
                              }
                              className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200 hover:bg-sky-500/35 disabled:opacity-40 cursor-pointer"
                            >
                              + Prestar 1
                            </button>
                            {lentByThis > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setGameState((prev) => unlendDieFromActiveHero(prev, teammate.id))
                                }
                                className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-rose-200 cursor-pointer"
                              >
                                -1
                              </button>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}

            {gameState.phase === 'hero_action' && activeHero && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-white flex items-center gap-2">
                      Reserva de {activeHero.name}
                      {firstDieCancelled && !activeHero.firstCardDieCancelledThisTurn && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40">
                          ⚠️ Cadena de Hierro: tu 1er dado a carta/Boss se anula
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-zinc-400">
                      {yunqueMode
                        ? 'Modo Yunque Rúnico: haz clic en una carta con dados bloqueados.'
                        : arcaneMode
                          ? 'Modo Manipulación Arcana: pulsa +1 o -1 junto a otro dado.'
                          : rerollMode
                            ? `Modo Relanzar: haz clic en todos los dados que quieras volver a tirar (${rerollIds.length} seleccionados).`
                            : selectedDie
                              ? `Dado ${selectedDie.value} seleccionado: haz clic en una casilla válida para asignarlo.`
                              : 'Haz clic en un dado para asignarlo, o pulsa «Relanzar dados» para elegir varios.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDieId(null);
                        setRerollIds([]);
                        setRerollMode(false);
                        setArcaneMode(false);
                        setYunqueMode(null);
                        setGameState((prev) => endActiveHeroTurn(prev));
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
                    >
                      Finalizar Turno
                    </button>
                  </div>
                </div>

                {/* Rolled Dice */}
                <div className="flex flex-wrap items-center gap-3">
                  {gameState.rolledPool.length === 0 ? (
                    <span className="text-xs text-zinc-500 italic">No quedan dados en reserva.</span>
                  ) : (
                    gameState.rolledPool.map((die) => {
                      const isSel = !rerollMode && die.id === selectedDieId;
                      const isReroll = rerollIds.includes(die.id);
                      return (
                        <div key={die.id} className="flex flex-col items-center gap-1">
                          <DieFace
                            value={die.value}
                            selected={isSel}
                            rerollMarked={isReroll}
                            onClick={() => {
                              if (rerollMode) {
                                setRerollIds((prev) =>
                                  prev.includes(die.id)
                                    ? prev.filter((id) => id !== die.id)
                                    : [...prev, die.id]
                                );
                              } else {
                                setSelectedDieId(isSel ? null : die.id);
                                setArcaneMode(false);
                              }
                            }}
                          />
                          {gameState.rerollsLeft > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setRerollIds((prev) =>
                                  prev.includes(die.id)
                                    ? prev.filter((id) => id !== die.id)
                                    : [...prev, die.id]
                                )
                              }
                              className={`text-[10px] font-mono px-1.5 py-0.5 rounded cursor-pointer ${
                                isReroll
                                  ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/50'
                                  : 'bg-white/5 text-zinc-400 hover:text-white'
                              }`}
                            >
                              {isReroll ? '✓ Relanzar' : 'Relanzar'}
                            </button>
                          )}
                          {arcaneMode && selectedDie && die.id !== selectedDie.id && (
                            <div className="flex gap-1">
                              <button
                                type="button"
                                disabled={die.value >= 6}
                                onClick={() => handleArcaneAdjust({ kind: 'pool', dieId: die.id }, 1)}
                                className="px-1.5 text-[10px] rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-40 cursor-pointer"
                              >
                                +1
                              </button>
                              <button
                                type="button"
                                disabled={die.value <= 1}
                                onClick={() => handleArcaneAdjust({ kind: 'pool', dieId: die.id }, -1)}
                                className="px-1.5 text-[10px] rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-40 cursor-pointer"
                              >
                                -1
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Action buttons for rerolls, skills & equipment */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {gameState.rerollsLeft > 0 && gameState.rolledPool.length > 0 && !rerollMode && (
                    <button
                      type="button"
                      onClick={() => {
                        if (rerollIds.length > 0) {
                          setGameState((prev) => rerollSelectedDice(prev, rerollIds));
                          setRerollIds([]);
                          setSelectedDieId(null);
                        } else {
                          setRerollMode(true);
                          setArcaneMode(false);
                          if (selectedDieId) {
                            setRerollIds([selectedDieId]);
                            setSelectedDieId(null);
                          }
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/35 text-xs font-mono cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {rerollIds.length > 0
                        ? `Relanzar ${rerollIds.length} dado(s) (${gameState.rerollsLeft} rest.)`
                        : `Relanzar dados (${gameState.rerollsLeft} rest.)`}
                    </button>
                  )}

                  {gameState.rerollsLeft > 0 && rerollMode && (
                    <>
                      <button
                        type="button"
                        disabled={rerollIds.length === 0}
                        onClick={() => {
                          setGameState((prev) => rerollSelectedDice(prev, rerollIds));
                          setRerollIds([]);
                          setRerollMode(false);
                          setSelectedDieId(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-zinc-950 font-bold hover:bg-cyan-400 disabled:opacity-40 text-xs font-mono cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Confirmar ({rerollIds.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setGameState((prev) =>
                            rerollSelectedDice(
                              prev,
                              prev.rolledPool.map((d) => d.id)
                            )
                          );
                          setRerollIds([]);
                          setRerollMode(false);
                          setSelectedDieId(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/35 text-xs font-mono cursor-pointer"
                      >
                        Relanzar todos ({gameState.rolledPool.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRerollMode(false);
                          setRerollIds([]);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white text-xs font-mono cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </>
                  )}

                  {activeHero.id === 'vanguardia' && (
                    <button
                      type="button"
                      disabled={!selectedDie}
                      onClick={() => {
                        setGameState((prev) => useVanguardiaShield(prev, selectedDie.id));
                        setSelectedDieId(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200 hover:bg-sky-500/35 disabled:opacity-40 text-xs font-mono cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      Muro de Acero (+{selectedDie && selectedDie.value >= 5 ? 2 : 1} Escudo)
                    </button>
                  )}

                  {activeHero.id === 'tejedora' && (
                    <button
                      type="button"
                      disabled={!selectedDie}
                      onClick={() => setArcaneMode((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono cursor-pointer disabled:opacity-40 ${
                        arcaneMode
                          ? 'bg-purple-500 text-white border-purple-300'
                          : 'bg-purple-500/20 border-purple-400/50 text-purple-200 hover:bg-purple-500/35'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {arcaneMode ? 'Cancelar Manipulación' : 'Manipulación Arcana (±1)'}
                    </button>
                  )}

                  {!activeHero.guanteletesUsedThisTurn &&
                    activeHero.equipment.some((e) => e.cardId === 'guanteletes_precision') &&
                    selectedDie?.value === 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setGameState((prev) => useGuanteletesPrecision(prev, selectedDie.id));
                          setSelectedDieId(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/25 border border-amber-400 text-amber-200 text-xs font-mono cursor-pointer"
                      >
                        ⚒️ Guanteletes: 1 → 6
                      </button>
                    )}

                  {yunqueMode && (
                    <button
                      type="button"
                      onClick={() => setYunqueMode(null)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-mono cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Cancelar Yunque
                    </button>
                  )}
                </div>
              </div>
            )}

            {gameState.phase === 'boss_resolution' && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-rose-300">Fase 3: Resolución de Malakor</h4>
                  <p className="text-xs text-zinc-300">
                    {gameState.boss.uniqueEffectBlockedThisRound
                      ? 'Combustión fue bloqueada. Atacan los esbirros vivos y Malakor.'
                      : '¡Combustión activa (1 PV directo + descarta equipo)! Luego atacan esbirros y Malakor.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGameState((prev) => resolveBossPhase(prev))}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm cursor-pointer shrink-0"
                >
                  Resolver Ataque del Boss
                </button>
              </div>
            )}

            {(gameState.phase === 'victory' || gameState.phase === 'defeat') && (
              <div className="text-center py-4 space-y-3">
                <div className="inline-flex items-center gap-2 text-xl font-black">
                  {gameState.phase === 'victory' ? (
                    <span className="text-emerald-400 flex items-center gap-2">
                      <CheckCircle2 className="w-6 h-6" /> ¡VICTORIA! Malakor ha caído en la Ronda {gameState.round}
                    </span>
                  ) : (
                    <span className="text-rose-400 flex items-center gap-2">
                      <Skull className="w-6 h-6" /> DERROTA en la Ronda {gameState.round}
                    </span>
                  )}
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => setGameState(null)}
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm cursor-pointer"
                  >
                    Jugar otra partida
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT SIDEBAR: COMBAT LOG */}
        <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0D1017] p-4 flex flex-col max-h-[680px]">
          <h4 className="text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2">
            Registro de Combate
          </h4>
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-xs font-mono">
            {gameState.logs.map((entry, idx) => (
              <div
                key={idx}
                className={`p-2 rounded-lg border ${
                  idx === 0
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-100'
                    : 'bg-black/25 border-white/5 text-zinc-400'
                }`}
              >
                {entry}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* DRAFT MODAL */}
      {gameState.phase === 'draft' && gameState.draftState && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-xl w-full rounded-2xl border border-amber-500/40 bg-[#12151E] p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-amber-300">
              Preparación — {gameState.heroes[gameState.draftState.heroIndex].name}
            </h3>
            <p className="text-xs text-zinc-300">
              Elige 1 carta de <strong>La Forja Volcánica</strong> para quedártela. La otra volverá al mazo.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {gameState.draftState.options.map((card) => (
                <button
                  key={card.uid}
                  type="button"
                  onClick={() => setGameState((prev) => resolveDraftChoice(prev, card.uid))}
                  className="text-left rounded-xl border border-amber-500/35 bg-black/40 hover:bg-amber-500/15 p-4 transition cursor-pointer space-y-1.5"
                >
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                    {card.category}
                  </span>
                  <p className="font-bold text-white">{card.name}</p>
                  <p className="text-xs text-zinc-300">{card.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PENDING LOOT MODAL */}
      {gameState.pendingLoot && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-xl w-full rounded-2xl border border-amber-500/40 bg-[#12151E] p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-amber-300">Botín de Escenario</h3>
            <p className="text-xs text-zinc-300">
              Elige 1 carta para quedarte. La otra se baraja en el Mazo de Escenario.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {gameState.pendingLoot.options.map((card) => (
                <button
                  key={card.uid}
                  type="button"
                  onClick={() => setGameState((prev) => resolvePendingLoot(prev, card.uid))}
                  className="text-left rounded-xl border border-amber-500/35 bg-black/40 hover:bg-amber-500/15 p-4 transition cursor-pointer space-y-1.5"
                >
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                    {card.category}
                  </span>
                  <p className="font-bold text-white">{card.name}</p>
                  <p className="text-xs text-zinc-300">{card.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* EQUIPMENT OVERFLOW MODAL */}
      {gameState.pendingEquipOverflow && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-2xl border border-amber-500/40 bg-[#12151E] p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-amber-300">
              Límite de Equipo (Máx. 2)
            </h3>
            <p className="text-xs text-zinc-300">
              Has obtenido <strong>{gameState.pendingEquipOverflow.newCard.name}</strong>, pero ya llevas 2 equipos.
            </p>
            <div className="space-y-2">
              {gameState.heroes
                .find((h) => h.id === gameState.pendingEquipOverflow.heroId)
                ?.equipment.map((eq) => (
                  <button
                    key={eq.uid}
                    type="button"
                    onClick={() =>
                      setGameState((prev) =>
                        resolveEquipOverflow(prev, { type: 'replace', replaceUid: eq.uid })
                      )
                    }
                    className="w-full text-left px-3 py-2 rounded-lg border border-white/15 bg-black/40 hover:bg-amber-500/15 text-xs cursor-pointer"
                  >
                    Sustituir <strong>{eq.name}</strong>
                  </button>
                ))}
              {gameState.heroes
                .filter(
                  (h) =>
                    h.id !== gameState.pendingEquipOverflow.heroId && h.equipment.length < 2
                )
                .map((teammate) => (
                  <button
                    key={teammate.id}
                    type="button"
                    onClick={() =>
                      setGameState((prev) =>
                        resolveEquipOverflow(prev, { type: 'give', targetHeroId: teammate.id })
                      )
                    }
                    className="w-full text-left px-3 py-2 rounded-lg border border-sky-500/35 bg-sky-950/25 hover:bg-sky-500/20 text-xs text-sky-200 cursor-pointer"
                  >
                    Entregar a <strong>{teammate.name}</strong>
                  </button>
                ))}
              <button
                type="button"
                onClick={() =>
                  setGameState((prev) => resolveEquipOverflow(prev, { type: 'discard' }))
                }
                className="w-full text-left px-3 py-2 rounded-lg border border-rose-500/35 bg-rose-950/20 hover:bg-rose-500/20 text-xs text-rose-200 cursor-pointer"
              >
                Descartar {gameState.pendingEquipOverflow.newCard.name}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POTION TARGET MODAL */}
      {potionTargetModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl border border-emerald-500/40 bg-[#12151E] p-5 space-y-3 shadow-2xl">
            <h3 className="text-base font-bold text-emerald-300">Poción de Vitalidad (+4 PV)</h3>
            <p className="text-xs text-zinc-300">¿A qué héroe quieres curar?</p>
            <div className="space-y-2">
              {gameState.heroes.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    setGameState((prev) =>
                      useConsumableCard(
                        prev,
                        potionTargetModal.ownerHeroId,
                        potionTargetModal.cardUid,
                        { targetHeroId: h.id }
                      )
                    );
                    setPotionTargetModal(null);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-white/15 bg-black/40 hover:bg-emerald-500/20 text-xs cursor-pointer"
                >
                  <span className="font-bold text-white">{h.name}</span>
                  <span className="font-mono text-rose-300">
                    {h.hp}/{h.maxHp} PV
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPotionTargetModal(null)}
              className="w-full py-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
