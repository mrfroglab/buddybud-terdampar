import React, { useEffect, useState } from 'react';
import { BookOpen, Lock, Skull, Trash2, Trophy, X } from 'lucide-react';
import { ENDINGS } from '../data/endings';
import { DiscoveredEndingRecord } from '../types/game';
import { CharacterIllustration } from './CharacterIllustration';

interface EncyclopediaModalProps {
  isOpen: boolean;
  onClose: () => void;
  discoveredEndings: Record<string, DiscoveredEndingRecord>;
  bestDay: number;
  onResetCollection: () => void;
}

type FilterTab = 'all' | 'win' | 'gameover';

export const EncyclopediaModal: React.FC<EncyclopediaModalProps> = ({
  isOpen,
  onClose,
  discoveredEndings,
  bestDay,
  onResetCollection,
}) => {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const unlockedCount = Object.keys(discoveredEndings).length;
  const totalCount = ENDINGS.length;
  const progressPct = Math.round((unlockedCount / totalCount) * 100);

  const filteredEndings = ENDINGS.filter((e) => {
    if (filter === 'all') return true;
    return e.category === filter;
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ensiklopedia-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[88dvh] flex flex-col bg-amber-50 border-4 border-slate-900 rounded-2xl shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] overflow-hidden animate-card-pop-in">
        {/* Modal Header */}
        <div className="bg-amber-300 border-b-4 border-slate-900 px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 stroke-[2.5] text-slate-900" />
            <h2 id="ensiklopedia-title" className="font-display text-lg font-extrabold text-slate-900">
              Ensiklopedia Nasib
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Ensiklopedia Nasib"
            className="w-9 h-9 rounded-xl bg-white hover:bg-rose-100 border-3 border-slate-900 flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] active:translate-x-0.5 active:translate-y-0.5 cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[3] text-slate-900" />
          </button>
        </div>

        {/* Collection Progress + Interactive Filter Tabs */}
        <div className="px-4 py-3 bg-white border-b-3 border-slate-900 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between text-xs font-extrabold text-slate-900">
            <span>Koleksi Ending Terbuka</span>
            <span className="font-mono tabular-nums">
              {unlockedCount} / {totalCount} ({progressPct}%)
            </span>
          </div>
          {bestDay > 0 && (
            <div className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
              <span>Rekor bertahan terbaik</span>
              <span className="font-mono text-slate-900 tabular-nums">Hari {bestDay}/15</span>
            </div>
          )}
          <div className="w-full h-3 bg-slate-100 border-2 border-slate-900 rounded-md overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            {(
              [
                { id: 'all', label: `Semua (${ENDINGS.length})` },
                { id: 'win', label: 'Menang (4)' },
                { id: 'gameover', label: 'Game Over (8)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`py-1.5 px-2 rounded-lg border-2 border-slate-900 font-display text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                  filter === tab.id
                    ? 'bg-slate-900 text-amber-300'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Endings List */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {filteredEndings.map((ending) => {
            const record = discoveredEndings[ending.id];
            const isUnlocked = Boolean(record);
            const isWin = ending.category === 'win';

            return (
              <article
                key={ending.id}
                className={`border-3 border-slate-900 rounded-xl overflow-hidden shadow-[3px_3px_0px_0px_rgba(15,23,42,1)] ${
                  isUnlocked ? 'bg-white' : 'bg-slate-100'
                }`}
              >
                <div className="flex items-stretch">
                  {/* Thumbnail */}
                  <div
                    className={`w-24 shrink-0 border-r-3 border-slate-900 flex items-center justify-center p-1.5 ${
                      isUnlocked ? ending.accentBg : 'bg-slate-200'
                    }`}
                  >
                    {isUnlocked ? (
                      <CharacterIllustration id={ending.illustration} className="w-full h-20" />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-slate-500">
                        <Lock className="w-6 h-6 stroke-[2.5]" />
                        <span className="font-mono text-[10px] font-extrabold">???</span>
                      </div>
                    )}
                  </div>

                  {/* Details */}
                  <div className="p-2.5 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                      <span
                        className={`inline-flex items-center gap-1 ${
                          isWin ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {isWin ? (
                          <Trophy className="w-3 h-3 shrink-0" />
                        ) : (
                          <Skull className="w-3 h-3 shrink-0" />
                        )}
                        <span>{isWin ? 'Ending Menang' : 'Game Over'}</span>
                      </span>
                      {isUnlocked && record && (
                        <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                          {record.count}x
                        </span>
                      )}
                    </div>

                    <h3 className="mt-0.5 font-display text-sm font-extrabold text-slate-900 leading-tight">
                      {isUnlocked ? ending.title : 'Nasib Misterius'}
                    </h3>

                    {isUnlocked ? (
                      <p className="mt-1 text-xs font-medium text-slate-700 leading-snug">
                        {ending.description}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs font-semibold text-slate-600 leading-snug">
                        Petunjuk: {ending.triggerHint}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Footer with Inline Reset Confirmation */}
        <div className="px-4 py-2.5 bg-white border-t-3 border-slate-900 flex items-center justify-between gap-2 shrink-0">
          {unlockedCount > 0 ? (
            confirmReset ? (
              <div className="flex items-center gap-2 w-full justify-between">
                <span className="text-xs font-bold text-rose-700">Hapus semua koleksi?</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetCollection();
                      setConfirmReset(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-500 text-white border-2 border-slate-900 font-display text-xs font-extrabold cursor-pointer"
                  >
                    Ya, Hapus
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-900 border-2 border-slate-900 font-display text-xs font-extrabold cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset Koleksi</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-1.5 rounded-xl bg-amber-300 hover:bg-amber-200 border-2 border-slate-900 font-display text-xs font-extrabold text-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                >
                  Tutup
                </button>
              </>
            )
          ) : (
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Mainkan game untuk membuka semua nasib!
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-xl bg-amber-300 hover:bg-amber-200 border-2 border-slate-900 font-display text-xs font-extrabold text-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
