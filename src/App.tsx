import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  BookOpen,
  CupSoda,
  Home,
  Moon,
  Shirt,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { buildShuffledDeck, getMilestoneCard } from './data/cards';
import { checkGameOverEnding, resolveVictoryEnding } from './data/endings';
import { trackPlay } from './utils/hub';
import { EMERGENCY_ITEMS, MAJORS } from './data/majorsAndItems';
import {
  DiscoveredEndingRecord,
  EmergencyItem,
  Ending,
  EventCard,
  GameScreen,
  Major,
  StatEffects,
  StatKey,
  Stats,
} from './types/game';
import { soundEngine } from './utils/sound';
import {
  clearDiscoveredEndings,
  loadBestDay,
  loadDiscoveredEndings,
  loadMutedPreference,
  recordDiscoveredEnding,
  saveBestDay,
  saveMutedPreference,
} from './utils/storage';
import { EncyclopediaModal } from './components/EncyclopediaModal';
import { EndingScreen } from './components/EndingScreen';
import { StartScreen } from './components/StartScreen';
import { StatsHud } from './components/StatsHud';
import { SwipeCard } from './components/SwipeCard';

const TOTAL_TURNS = 30; // 15 Hari x 2 Fase (Siang & Malam)

function clampStat(val: number): number {
  return Math.max(0, Math.min(100, val));
}

function applyEffects(current: Stats, effects: StatEffects): Stats {
  return {
    nyawa: clampStat(current.nyawa + (effects.nyawa ?? 0)),
    kewarasan: clampStat(current.kewarasan + (effects.kewarasan ?? 0)),
    baterai: clampStat(current.baterai + (effects.baterai ?? 0)),
    gengsi: clampStat(current.gengsi + (effects.gengsi ?? 0)),
  };
}

function hasDangerStat(stats: Stats): boolean {
  const keys: StatKey[] = ['nyawa', 'kewarasan', 'baterai', 'gengsi'];
  return keys.some((k) => stats[k] <= 15 || stats[k] >= 85);
}

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('START');
  const [selectedMajor, setSelectedMajor] = useState<Major>(MAJORS[0]);

  // Active gameplay state
  const [turn, setTurn] = useState<number>(1);
  const [stats, setStats] = useState<Stats>({ ...MAJORS[0].stats });
  const [deck, setDeck] = useState<EventCard[]>([]);
  const [deckPointer, setDeckPointer] = useState<number>(0);
  const [currentCard, setCurrentCard] = useState<EventCard | null>(null);

  // Emergency items used in current run
  const [usedItems, setUsedItems] = useState<Record<string, boolean>>({});

  // UI feedback & micro-interactions
  const [previewDir, setPreviewDir] = useState<'left' | 'right' | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [externalExitDir, setExternalExitDir] = useState<'left' | 'right' | null>(null);
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const [reactionBanner, setReactionBanner] = useState<{ key: number; text: string } | null>(null);
  const [lastDeltas, setLastDeltas] = useState<{ key: number; effects: StatEffects } | null>(null);
  const [dangerPulseKey, setDangerPulseKey] = useState<number>(0);

  // Ending & collection persistence
  const [activeEnding, setActiveEnding] = useState<Ending | null>(null);
  const [isNewEnding, setIsNewEnding] = useState<boolean>(false);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [discoveredEndings, setDiscoveredEndings] = useState<Record<string, DiscoveredEndingRecord>>(() =>
    loadDiscoveredEndings()
  );
  const [bestDay, setBestDay] = useState<number>(() => loadBestDay());
  const [isEncyclopediaOpen, setIsEncyclopediaOpen] = useState<boolean>(false);

  // Audio mute preference
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    const initial = loadMutedPreference();
    soundEngine.setMuted(initial);
    return initial;
  });

  const transitionTimerRef = useRef<number | null>(null);

  const clearPendingTimer = useCallback(() => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearPendingTimer();
  }, [clearPendingTimer]);

  const currentDay = Math.ceil(turn / 2);
  const isNight = screen === 'PLAYING' && turn % 2 === 0;

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    soundEngine.setMuted(next);
    saveMutedPreference(next);
    if (!next) {
      soundEngine.playPop();
    }
  };

  // Pick the card for a given turn, safely reshuffling if pool runs dry
  const resolveCardForTurn = useCallback(
    (targetTurn: number, currentDeck: EventCard[], pointer: number, excludeId?: string) => {
      const milestone = getMilestoneCard(targetTurn);
      if (milestone) {
        return { card: milestone, nextDeck: currentDeck, nextPointer: pointer };
      }

      let activeDeck = currentDeck;
      let activePointer = pointer;

      if (activePointer >= activeDeck.length) {
        activeDeck = buildShuffledDeck();
        activePointer = 0;
      }

      let chosen = activeDeck[activePointer];
      activePointer += 1;

      if (excludeId && chosen.id === excludeId && activePointer < activeDeck.length) {
        const swap = activeDeck[activePointer];
        activeDeck = [...activeDeck];
        activeDeck[activePointer] = chosen;
        chosen = swap;
      }

      return { card: chosen, nextDeck: activeDeck, nextPointer: activePointer };
    },
    []
  );

  const startNewRun = useCallback(
    (majorToUse: Major) => {
      clearPendingTimer();
      soundEngine.playPop();
      trackPlay();

      const freshDeck = buildShuffledDeck();
      const first = resolveCardForTurn(1, freshDeck, 0);

      setSelectedMajor(majorToUse);
      setStats({ ...majorToUse.stats });
      setTurn(1);
      setDeck(first.nextDeck);
      setDeckPointer(first.nextPointer);
      setCurrentCard(first.card);
      setUsedItems({});
      setPreviewDir(null);
      setHoveredItemId(null);
      setExternalExitDir(null);
      setIsTransitioning(false);
      setReactionBanner(null);
      setLastDeltas(null);
      setActiveEnding(null);
      setIsNewEnding(false);
      setIsNewBest(false);
      setScreen('PLAYING');
    },
    [clearPendingTimer, resolveCardForTurn]
  );

  const triggerEnding = useCallback((ending: Ending, survivedDays: number) => {
    const { records, isNew } = recordDiscoveredEnding(ending.id);
    const { bestDay: updatedBest, isNewBest: gotNewBest } = saveBestDay(survivedDays);
    setDiscoveredEndings(records);
    setIsNewEnding(isNew);
    setIsNewBest(gotNewBest);
    setActiveEnding(ending);
    setBestDay(updatedBest);
    setIsTransitioning(false);
    setExternalExitDir(null);
    setPreviewDir(null);
    setScreen('ENDING');

    try {
      navigator.vibrate?.(ending.category === 'win' ? 20 : 40);
    } catch {
      // Abaikan jika browser tidak mendukung getaran
    }

    if (ending.category === 'win') {
      soundEngine.playVictory();
    } else {
      soundEngine.playGameOver();
    }
  }, []);

  const handleCommitChoice = useCallback(
    (dir: 'left' | 'right') => {
      if (isTransitioning || !currentCard || screen !== 'PLAYING') return;

      const choice = dir === 'left' ? currentCard.left : currentCard.right;
      const nextStats = applyEffects(stats, choice.effects);
      const nowKey = Date.now();

      soundEngine.playSwipe(dir);
      setIsTransitioning(true);
      setPreviewDir(null);
      setHoveredItemId(null);
      setStats(nextStats);
      setLastDeltas({ key: nowKey, effects: choice.effects });
      setReactionBanner({ key: nowKey, text: choice.reaction });

      const gameOverEnding = checkGameOverEnding(nextStats);

      if (!gameOverEnding && hasDangerStat(nextStats)) {
        setDangerPulseKey(nowKey);
        soundEngine.playWarning();
      }

      clearPendingTimer();
      transitionTimerRef.current = window.setTimeout(() => {
        if (gameOverEnding) {
          triggerEnding(gameOverEnding, currentDay);
          return;
        }

        if (turn >= TOTAL_TURNS) {
          const victoryEnding = resolveVictoryEnding(nextStats);
          triggerEnding(victoryEnding, 15);
          return;
        }

        const nextTurn = turn + 1;
        const resolved = resolveCardForTurn(nextTurn, deck, deckPointer, currentCard.id);
        setTurn(nextTurn);
        setDeck(resolved.nextDeck);
        setDeckPointer(resolved.nextPointer);
        setCurrentCard(resolved.card);
        setExternalExitDir(null);
        setIsTransitioning(false);
      }, 280);
    },
    [
      isTransitioning,
      currentCard,
      screen,
      stats,
      clearPendingTimer,
      triggerEnding,
      currentDay,
      turn,
      resolveCardForTurn,
      deck,
      deckPointer,
    ]
  );

  // Keyboard ArrowLeft / ArrowRight support during gameplay
  useEffect(() => {
    if (screen !== 'PLAYING' || isEncyclopediaOpen || isTransitioning) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setExternalExitDir('left');
        handleCommitChoice('left');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setExternalExitDir('right');
        handleCommitChoice('right');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [screen, isEncyclopediaOpen, isTransitioning, handleCommitChoice]);

  const handleUseEmergencyItem = (item: EmergencyItem) => {
    if (screen !== 'PLAYING' || isTransitioning || usedItems[item.id]) return;

    const nextStats = applyEffects(stats, item.effects);
    const nowKey = Date.now();

    soundEngine.playItemUse();
    setUsedItems((prev) => ({ ...prev, [item.id]: true }));
    setStats(nextStats);
    setHoveredItemId(null);
    setLastDeltas({ key: nowKey, effects: item.effects });
    setReactionBanner({ key: nowKey, text: item.reaction });

    const gameOverEnding = checkGameOverEnding(nextStats);
    if (gameOverEnding) {
      setIsTransitioning(true);
      clearPendingTimer();
      transitionTimerRef.current = window.setTimeout(() => {
        triggerEnding(gameOverEnding, currentDay);
      }, 450);
    } else if (hasDangerStat(nextStats)) {
      setDangerPulseKey(nowKey);
      soundEngine.playWarning();
    }
  };

  // Compute active HUD preview dots (either from card drag/hover OR hovering an emergency item)
  const previewEffects: StatEffects | null = useMemo(() => {
    if (screen !== 'PLAYING' || isTransitioning) return null;
    if (previewDir && currentCard) {
      return previewDir === 'left' ? currentCard.left.effects : currentCard.right.effects;
    }
    if (hoveredItemId) {
      const item = EMERGENCY_ITEMS.find((i) => i.id === hoveredItemId);
      if (item && !usedItems[item.id]) {
        return item.effects;
      }
    }
    return null;
  }, [screen, isTransitioning, previewDir, currentCard, hoveredItemId, usedItems]);

  const getEmergencyIcon = (id: EmergencyItem['id']) => {
    switch (id) {
      case 'boba':
        return CupSoda;
      case 'almamater':
        return Shirt;
      case 'powerbank':
        return BatteryCharging;
    }
  };

  return (
    <div
      className={`min-h-dvh w-full transition-colors duration-500 relative overflow-x-hidden ${
        isNight ? 'comic-halftone-night' : 'comic-halftone-day'
      }`}
    >
      {/* Danger Red Vignette Flash */}
      {dangerPulseKey > 0 && screen === 'PLAYING' && (
        <div
          key={dangerPulseKey}
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-40 bg-red-600 animate-danger-flash"
        />
      )}

      {/* Subtle Decorative Tropical Horizon Waves (Non-intrusive background ornament) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className="fixed bottom-0 left-0 w-full h-24 opacity-25 pointer-events-none"
      >
        <path
          d="M0,48 C240,104 480,0 720,56 C960,112 1200,16 1440,64 L1440,120 L0,120 Z"
          fill={isNight ? '#0F172A' : '#0284C7'}
        />
      </svg>

      {/* Main Centered Mobile/Desktop Container */}
      <div
        key={dangerPulseKey > 0 && screen === 'PLAYING' ? `shake-${dangerPulseKey}` : 'steady'}
        className={`relative z-10 max-w-md mx-auto min-h-dvh flex flex-col px-3.5 py-3 ${
          dangerPulseKey > 0 && screen === 'PLAYING' ? 'animate-screen-shake' : ''
        }`}
      >
        {/* Top Utility Bar */}
        <header className="flex items-center justify-between gap-2 mb-3">
          {screen === 'PLAYING' ? (
            <div className="flex items-center gap-2 bg-white border-4 border-slate-900 rounded-xl px-3 py-1.5 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
              {isNight ? (
                <Moon className="w-4 h-4 fill-indigo-500 text-slate-900 shrink-0" />
              ) : (
                <Sun className="w-4 h-4 fill-amber-400 text-slate-900 shrink-0" />
              )}
              <span className="font-display text-sm font-extrabold text-slate-900 whitespace-nowrap tabular-nums">
                Hari {currentDay}/15 · {isNight ? 'Malam' : 'Siang'}
              </span>
            </div>
          ) : (
            <div className="bg-white border-4 border-slate-900 rounded-xl px-3 py-1.5 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
              <span className="font-display text-sm font-extrabold text-slate-900 whitespace-nowrap">
                TERDAMPAR
              </span>
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {screen === 'PLAYING' && (
              <button
                type="button"
                onClick={() => {
                  clearPendingTimer();
                  soundEngine.playPop();
                  setScreen('START');
                }}
                aria-label="Kembali ke Menu Utama"
                title="Menu Utama"
                className="w-10 h-10 bg-white hover:bg-amber-100 border-4 border-slate-900 rounded-xl flex items-center justify-center shadow-[3px_3px_0px_0px_rgba(15,23,42,1)] active:translate-x-0.5 active:translate-y-0.5 cursor-pointer"
              >
                <Home className="w-4 h-4 stroke-[2.5] text-slate-900" />
              </button>
            )}

            {screen !== 'START' && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  setIsEncyclopediaOpen(true);
                }}
                aria-label="Buka Ensiklopedia Nasib"
                title="Ensiklopedia Nasib"
                className="w-10 h-10 bg-amber-300 hover:bg-amber-200 border-4 border-slate-900 rounded-xl flex items-center justify-center shadow-[3px_3px_0px_0px_rgba(15,23,42,1)] active:translate-x-0.5 active:translate-y-0.5 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 stroke-[2.5] text-slate-900" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Nyalakan Suara' : 'Matikan Suara'}
              title={isMuted ? 'Nyalakan Suara' : 'Matikan Suara'}
              className={`w-10 h-10 border-4 border-slate-900 rounded-xl flex items-center justify-center shadow-[3px_3px_0px_0px_rgba(15,23,42,1)] active:translate-x-0.5 active:translate-y-0.5 cursor-pointer ${
                isMuted ? 'bg-slate-200 text-slate-600' : 'bg-white hover:bg-sky-100 text-slate-900'
              }`}
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 stroke-[2.5]" />
              ) : (
                <Volume2 className="w-4 h-4 stroke-[2.5]" />
              )}
            </button>
          </div>
        </header>

        {/* MAIN VIEWPORT CONTENT */}
        <main className="flex-1 flex flex-col">
          {screen === 'START' && (
            <StartScreen
              selectedMajor={selectedMajor}
              onSelectMajor={(m) => {
                soundEngine.playPop();
                setSelectedMajor(m);
              }}
              onStartGame={() => startNewRun(selectedMajor)}
              onOpenEncyclopedia={() => {
                soundEngine.playPop();
                setIsEncyclopediaOpen(true);
              }}
              discoveredEndings={discoveredEndings}
              bestDay={bestDay}
            />
          )}

          {screen === 'PLAYING' && currentCard && (
            <div className="flex-1 flex flex-col justify-between gap-3">
              {/* Top Stats HUD */}
              <div className="space-y-2">
                <StatsHud
                  stats={stats}
                  previewEffects={previewEffects}
                  lastDeltas={lastDeltas}
                />

                {/* 1-Sentence Witty Reaction Bubble */}
                <div className="min-h-[44px] flex items-center">
                  {reactionBanner ? (
                    <div
                      key={reactionBanner.key}
                      className="w-full bg-amber-100 border-3 border-slate-900 rounded-xl px-3 py-1.5 shadow-[3px_3px_0px_0px_rgba(15,23,42,1)] animate-reaction-slide"
                    >
                      <p className="text-xs font-bold text-slate-900 leading-snug text-center">
                        “{reactionBanner.text}”
                      </p>
                    </div>
                  ) : (
                    <div className="w-full flex items-center justify-between px-1 text-xs font-bold">
                      <span className={isNight ? 'text-sky-200' : 'text-slate-900'}>
                        {selectedMajor.name}
                      </span>
                      <span className={`font-mono tabular-nums ${isNight ? 'text-amber-300' : 'text-slate-900'}`}>
                        Giliran {turn}/{TOTAL_TURNS}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Center Swipeable Card Stage */}
              <div className="my-auto">
                <SwipeCard
                  card={currentCard}
                  isFirstTurn={turn === 1}
                  isLocked={isTransitioning}
                  externalExitDir={externalExitDir}
                  onPreviewDirection={setPreviewDir}
                  onCommitChoice={handleCommitChoice}
                />
              </div>

              {/* Bottom 3 Emergency Items Bar (1x Use Per Game) */}
              <section
                aria-label="Barang Darurat 1x Pakai"
                className="bg-white border-4 border-slate-900 rounded-2xl p-2.5 shadow-[5px_5px_0px_0px_rgba(15,23,42,1)]"
              >
                <div className="flex items-center justify-between px-1 mb-1.5">
                  <span className="font-display text-xs font-extrabold text-slate-900">
                    Barang Darurat (1x Pakai)
                  </span>
                  <span className="font-mono text-[10px] font-bold text-slate-600 tabular-nums">
                    Sisa {EMERGENCY_ITEMS.filter((i) => !usedItems[i.id]).length}/3
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {EMERGENCY_ITEMS.map((item) => {
                    const isUsed = Boolean(usedItems[item.id]);
                    const Icon = getEmergencyIcon(item.id);

                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isUsed || isTransitioning}
                        onMouseEnter={() => !isUsed && setHoveredItemId(item.id)}
                        onMouseLeave={() => setHoveredItemId((prev) => (prev === item.id ? null : prev))}
                        onFocus={() => !isUsed && setHoveredItemId(item.id)}
                        onBlur={() => setHoveredItemId((prev) => (prev === item.id ? null : prev))}
                        onClick={() => handleUseEmergencyItem(item)}
                        title={`${item.name}: ${item.description}`}
                        className={`relative flex flex-col items-center text-center border-3 border-slate-900 rounded-xl px-1.5 py-2 transition-all duration-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 ${
                          isUsed
                            ? 'bg-slate-200 text-slate-500 opacity-65 cursor-not-allowed'
                            : `${item.bgColor} hover:brightness-95 text-slate-900 shadow-[3px_3px_0px_0px_rgba(15,23,42,1)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0px_0px_rgba(15,23,42,1)] cursor-pointer`
                        }`}
                      >
                        <Icon className="w-4 h-4 stroke-[2.5] mb-0.5 shrink-0" />
                        <span className="font-display text-[11px] font-extrabold leading-tight whitespace-nowrap">
                          {item.shortName}
                        </span>
                        <span className="mt-0.5 text-[9px] font-bold leading-tight text-slate-700">
                          {isUsed ? 'HABIS' : item.description.split(',')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {screen === 'ENDING' && activeEnding && (
            <EndingScreen
              ending={activeEnding}
              isNewEnding={isNewEnding}
              isNewBest={isNewBest}
              bestDay={bestDay}
              daysSurvived={activeEnding.category === 'win' ? 15 : currentDay}
              major={selectedMajor}
              finalStats={stats}
              discoveredEndings={discoveredEndings}
              onPlayAgain={() => startNewRun(selectedMajor)}
              onChangeMajor={() => {
                soundEngine.playPop();
                setScreen('START');
              }}
              onOpenEncyclopedia={() => {
                soundEngine.playPop();
                setIsEncyclopediaOpen(true);
              }}
            />
          )}
        </main>

        <footer
          className={`mt-2 pt-3 pb-4 border-t-2 text-center space-y-2 transition-colors ${
            isNight ? 'border-white/20' : 'border-slate-900/15'
          }`}
        >
          {screen !== 'ENDING' && (
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <a
                href="https://buddybud.hallojanu.me"
                className="inline-flex items-center gap-1 bg-white/95 hover:bg-white text-slate-900 font-display text-[11px] font-extrabold px-2.5 py-1 border-2 border-slate-900 rounded-lg shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] transition-all"
              >
                Kembali ke Buddybud
              </a>
              <a
                href="https://buddybud.hallojanu.me/?vote=terdampar"
                className="inline-flex items-center gap-1 bg-rose-300 hover:bg-rose-200 text-slate-900 font-display text-[11px] font-extrabold px-2.5 py-1 border-2 border-slate-900 rounded-lg shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] transition-all"
              >
                Vote game ini
              </a>
            </div>
          )}
          <p className={`text-[11px] font-bold ${isNight ? 'text-slate-100/90' : 'text-slate-800/85'}`}>
            Karya asli{' '}
            <a
              href="https://github.com/meycanabilavd-svg/meyccarcade"
              target="_blank"
              rel="noopener noreferrer"
              className={`underline decoration-2 ${isNight ? 'hover:text-amber-300' : 'hover:text-slate-950'}`}
            >
              Meyca (meyccarcade)
            </a>
            {' · '}Tim GSA Buddybud
          </p>
        </footer>
      </div>

      {/* Ensiklopedia Nasib Gallery Modal */}
      <EncyclopediaModal
        isOpen={isEncyclopediaOpen}
        onClose={() => {
          soundEngine.playPop();
          setIsEncyclopediaOpen(false);
        }}
        discoveredEndings={discoveredEndings}
        bestDay={bestDay}
        onResetCollection={() => {
          soundEngine.playPop();
          setDiscoveredEndings(clearDiscoveredEndings());
          setBestDay(0);
        }}
      />
    </div>
  );
}
