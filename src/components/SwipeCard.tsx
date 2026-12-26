import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Info } from 'lucide-react';
import { EventCard } from '../types/game';
import { CharacterIllustration } from './CharacterIllustration';

interface SwipeCardProps {
  card: EventCard;
  isFirstTurn: boolean;
  isLocked: boolean;
  externalExitDir: 'left' | 'right' | null;
  onPreviewDirection: (dir: 'left' | 'right' | null) => void;
  onCommitChoice: (dir: 'left' | 'right') => void;
}

const SWIPE_COMMIT_THRESHOLD = 72;
const FLICK_DISTANCE_THRESHOLD = 44;
const FLICK_VELOCITY_THRESHOLD = 0.45; // px per ms
const PREVIEW_THRESHOLD = 14;

function triggerHaptic(ms = 12): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Abaikan jika browser tidak mendukung getaran
  }
}

export const SwipeCard: React.FC<SwipeCardProps> = ({
  card,
  isFirstTurn,
  isLocked,
  externalExitDir,
  onPreviewDirection,
  onCommitChoice,
}) => {
  const [dragX, setDragX] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredDir, setHoveredDir] = useState<'left' | 'right' | null>(null);
  const [localExitDir, setLocalExitDir] = useState<'left' | 'right' | null>(null);

  const pointerStartRef = useRef<{ x: number; y: number; id: number; time: number } | null>(null);
  const dragXRef = useRef(0);
  const committedRef = useRef(false);

  // Reset drag state when a new card mounts
  useEffect(() => {
    setDragX(0);
    setDragY(0);
    setIsDragging(false);
    setHoveredDir(null);
    setLocalExitDir(null);
    pointerStartRef.current = null;
    dragXRef.current = 0;
    committedRef.current = false;
  }, [card.id]);

  const activeExitDir = externalExitDir || localExitDir;

  // Determine active preview direction from drag or button hover
  const dragPreviewDir: 'left' | 'right' | null =
    dragX <= -PREVIEW_THRESHOLD
      ? 'left'
      : dragX >= PREVIEW_THRESHOLD
      ? 'right'
      : null;

  const effectivePreviewDir = isDragging ? dragPreviewDir : hoveredDir;

  useEffect(() => {
    if (activeExitDir || isLocked) {
      onPreviewDirection(null);
      return;
    }
    onPreviewDirection(effectivePreviewDir);
  }, [effectivePreviewDir, activeExitDir, isLocked, onPreviewDirection]);

  const resetDrag = () => {
    pointerStartRef.current = null;
    dragXRef.current = 0;
    setIsDragging(false);
    setDragX(0);
    setDragY(0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isLocked || activeExitDir || committedRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Abaikan jika pointer capture gagal
    }
    pointerStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
      time: performance.now(),
    };
    dragXRef.current = 0;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (!start || start.id !== e.pointerId || committedRef.current) {
      return;
    }
    const dx = e.clientX - start.x;
    const rawDy = e.clientY - start.y;
    const dy = Math.max(-28, Math.min(28, rawDy * 0.2));
    dragXRef.current = dx;
    setDragX(dx);
    setDragY(dy);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const start = pointerStartRef.current;
    if (!start || start.id !== e.pointerId) {
      return;
    }

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Abaikan jika pointer sudah terlepas
    }

    if (cancelled || committedRef.current) {
      resetDrag();
      return;
    }

    const finalDx = dragXRef.current;
    const elapsed = Math.max(16, performance.now() - start.time);
    const velocityX = finalDx / elapsed;

    pointerStartRef.current = null;
    dragXRef.current = 0;
    setIsDragging(false);

    const passedDistance = Math.abs(finalDx) >= SWIPE_COMMIT_THRESHOLD;
    const passedFlick =
      Math.abs(finalDx) >= FLICK_DISTANCE_THRESHOLD &&
      Math.abs(velocityX) >= FLICK_VELOCITY_THRESHOLD;

    if (passedDistance || passedFlick) {
      const dir: 'left' | 'right' = finalDx < 0 ? 'left' : 'right';
      committedRef.current = true;
      triggerHaptic(12);
      setLocalExitDir(dir);
      onCommitChoice(dir);
    } else {
      setDragX(0);
      setDragY(0);
    }
  };

  const triggerButtonChoice = (dir: 'left' | 'right') => {
    if (isLocked || activeExitDir || committedRef.current) return;
    committedRef.current = true;
    triggerHaptic(10);
    setLocalExitDir(dir);
    onCommitChoice(dir);
  };

  // Compute card transform & stamp opacity
  let translateX = dragX;
  let translateY = dragY;
  let rotation = Math.max(-18, Math.min(18, dragX * 0.065));
  let cardOpacity = 1;

  if (activeExitDir === 'left') {
    translateX = -440;
    translateY = 26;
    rotation = -24;
    cardOpacity = 0;
  } else if (activeExitDir === 'right') {
    translateX = 440;
    translateY = 26;
    rotation = 24;
    cardOpacity = 0;
  } else if (!isDragging && hoveredDir === 'left') {
    translateX = -10;
    rotation = -2.2;
  } else if (!isDragging && hoveredDir === 'right') {
    translateX = 10;
    rotation = 2.2;
  }

  const dragStrength = Math.min(1, Math.abs(dragX) / SWIPE_COMMIT_THRESHOLD);
  const stampOpacity =
    activeExitDir !== null
      ? 1
      : isDragging
      ? dragStrength
      : hoveredDir !== null
      ? 0.95
      : 0;

  const activeStampDir = activeExitDir ?? effectivePreviewDir;
  const activeChoice =
    activeStampDir === 'left'
      ? card.left
      : activeStampDir === 'right'
      ? card.right
      : null;

  // Kartu tumpukan belakang bereaksi lembut saat kartu depan digeser
  const stackLift = activeExitDir ? 1 : dragStrength;
  const stackScale = 0.96 + stackLift * 0.04;
  const stackRotate = -1.5 + stackLift * 1.5;

  return (
    <div className="flex flex-col gap-2.5 sm:gap-3 w-full">
      {/* Turn 1 One-Bar Tutorial */}
      {isFirstTurn && (
        <div className="flex items-center gap-2 bg-amber-100 border-3 border-slate-900 rounded-xl px-3 py-2 text-[11px] sm:text-xs font-semibold text-slate-900 shadow-[3px_3px_0px_0px_rgba(15,23,42,1)]">
          <Info className="w-4 h-4 shrink-0 text-slate-900" />
          <span className="leading-snug">
            Geser kartu kiri/kanan, tekan tombol, atau panah keyboard. <strong>Titik di atas ikon</strong> = stat yang berubah (titik besar = efek kuat!).
          </span>
        </div>
      )}

      {/* Card Stack Visual Wrapper */}
      <div className="relative pt-1 pb-2 overflow-visible">
        {/* Stacked shadow deck card underneath for tactile depth */}
        <div
          aria-hidden="true"
          style={{
            transform: `scale(${stackScale}) rotate(${stackRotate}deg)`,
            transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className="absolute inset-x-3 top-3 bottom-0 bg-amber-100 border-4 border-slate-900 rounded-2xl shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] pointer-events-none"
        />

        {/* Draggable Main Event Card */}
        <div
          key={card.id}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishDrag(e, false)}
          onPointerCancel={(e) => finishDrag(e, true)}
          onLostPointerCapture={() => {
            if (!committedRef.current && pointerStartRef.current) {
              resetDrag();
            }
          }}
          onDragStart={(e) => e.preventDefault()}
          style={{
            transform: `translate3d(${translateX}px, ${translateY}px, 0) rotate(${rotation}deg)`,
            opacity: cardOpacity,
            willChange: isDragging || activeExitDir ? 'transform, opacity' : 'auto',
            transition: isDragging
              ? 'none'
              : 'transform 240ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms ease-out',
          }}
          className={`relative z-10 swipe-surface bg-white border-4 border-slate-900 rounded-2xl shadow-[6px_6px_0px_0px_rgba(15,23,42,1)] overflow-hidden animate-card-pop-in ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Card Artwork Frame */}
          <div
            className={`relative h-40 sm:h-48 ${card.accentBg} comic-card-dots border-b-4 border-slate-900 flex items-center justify-center p-2 overflow-hidden`}
          >
            <CharacterIllustration id={card.illustration} className="w-full h-full max-w-[230px]" />

            {/* Character Nameplate */}
            <div className="absolute bottom-2 left-2.5 bg-white border-2 border-slate-900 rounded-lg px-2.5 py-0.5 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]">
              <span className="font-display text-xs font-extrabold text-slate-900 tracking-tight">
                {card.characterName}
              </span>
            </div>

            {/* Milestone Tag if Special Event */}
            {card.milestoneTurn && (
              <div className="absolute top-2 right-2.5 bg-amber-300 border-2 border-slate-900 rounded-lg px-2 py-0.5 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]">
                <span className="font-mono text-[10px] font-extrabold text-slate-900">
                  EVENT PENTING
                </span>
              </div>
            )}

            {/* Dynamic Comic Stamp Overlay on Drag/Hover */}
            {activeChoice && activeStampDir && (
              <div
                style={{ opacity: stampOpacity }}
                className={`pointer-events-none absolute inset-x-3 top-3 z-20 border-3 border-slate-900 rounded-xl px-3 py-2 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] transition-opacity duration-100 ${
                  activeStampDir === 'left'
                    ? 'bg-rose-400 text-white -rotate-2'
                    : 'bg-emerald-400 text-slate-900 rotate-2'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-extrabold tracking-wide">
                    {activeStampDir === 'left' ? '◀ KIRI · ' : 'KANAN ▶ · '}
                    {activeChoice.shortStamp}
                  </span>
                </div>
                <p
                  className={`mt-0.5 text-xs font-bold leading-snug ${
                    activeStampDir === 'left' ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {activeChoice.label}
                </p>
              </div>
            )}
          </div>

          {/* Narrative Text Area */}
          <div className="px-3.5 py-3 sm:p-4 bg-white min-h-[96px] sm:min-h-[108px] flex items-center justify-center">
            <p className="text-[14px] sm:text-base font-bold text-slate-900 leading-snug text-center text-balance">
              {card.text}
            </p>
          </div>
        </div>
      </div>

      {/* Explicit Choice Buttons (Accessible Click + Hover Preview + Mobile Tap) */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={isLocked || activeExitDir !== null}
          onMouseEnter={() => setHoveredDir('left')}
          onMouseLeave={() => setHoveredDir((prev) => (prev === 'left' ? null : prev))}
          onFocus={() => setHoveredDir('left')}
          onBlur={() => setHoveredDir((prev) => (prev === 'left' ? null : prev))}
          onClick={() => triggerButtonChoice('left')}
          className="group flex flex-col justify-between text-left bg-rose-100 hover:bg-rose-200 disabled:opacity-60 border-4 border-slate-900 rounded-xl p-2.5 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] active:translate-x-1 active:translate-y-1 active:shadow-[1px_1px_0px_0px_rgba(15,23,42,1)] transition-all duration-100 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 min-h-[72px] sm:min-h-[78px]"
        >
          <span className="flex items-center gap-1 font-display text-[11px] font-extrabold text-rose-900">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0 stroke-[3]" />
            <span>GESER KIRI</span>
          </span>
          <span className="mt-1 text-xs sm:text-[13px] font-bold text-slate-900 leading-snug">
            {card.left.label}
          </span>
        </button>

        <button
          type="button"
          disabled={isLocked || activeExitDir !== null}
          onMouseEnter={() => setHoveredDir('right')}
          onMouseLeave={() => setHoveredDir((prev) => (prev === 'right' ? null : prev))}
          onFocus={() => setHoveredDir('right')}
          onBlur={() => setHoveredDir((prev) => (prev === 'right' ? null : prev))}
          onClick={() => triggerButtonChoice('right')}
          className="group flex flex-col justify-between text-right bg-emerald-100 hover:bg-emerald-200 disabled:opacity-60 border-4 border-slate-900 rounded-xl p-2.5 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] active:translate-x-1 active:translate-y-1 active:shadow-[1px_1px_0px_0px_rgba(15,23,42,1)] transition-all duration-100 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 min-h-[72px] sm:min-h-[78px]"
        >
          <span className="flex items-center justify-end gap-1 font-display text-[11px] font-extrabold text-emerald-950">
            <span>GESER KANAN</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0 stroke-[3]" />
          </span>
          <span className="mt-1 text-xs sm:text-[13px] font-bold text-slate-900 leading-snug">
            {card.right.label}
          </span>
        </button>
      </div>
    </div>
  );
};
