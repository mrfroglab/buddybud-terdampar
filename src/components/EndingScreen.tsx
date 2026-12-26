import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Download,
  ExternalLink,
  Heart,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Skull,
  Trophy,
  Users,
} from 'lucide-react';
import { DiscoveredEndingRecord, Ending, Major, Stats } from '../types/game';
import { ENDINGS } from '../data/endings';
import { CharacterIllustration } from './CharacterIllustration';
import { ConfettiOverlay } from './ConfettiOverlay';
import { sanitizeDisplayName, submitScore } from '../utils/hub';
import { canShareEndingCard, shareOrDownloadEndingCard } from '../utils/shareCard';
import { loadPlayerName, savePlayerName } from '../utils/storage';

interface EndingScreenProps {
  ending: Ending;
  isNewEnding: boolean;
  isNewBest: boolean;
  bestDay: number;
  daysSurvived: number;
  major: Major;
  finalStats: Stats;
  discoveredEndings: Record<string, DiscoveredEndingRecord>;
  onPlayAgain: () => void;
  onChangeMajor: () => void;
  onOpenEncyclopedia: () => void;
}

export const EndingScreen: React.FC<EndingScreenProps> = ({
  ending,
  isNewEnding,
  isNewBest,
  bestDay,
  daysSurvived,
  major,
  finalStats,
  discoveredEndings,
  onPlayAgain,
  onChangeMajor,
  onOpenEncyclopedia,
}) => {
  const isWin = ending.category === 'win';
  const unlockedCount = Object.keys(discoveredEndings).length;
  const [playerName, setPlayerName] = useState<string>(() => loadPlayerName());
  const [scoreStatus, setScoreStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [supportsShare, setSupportsShare] = useState<boolean>(false);

  useEffect(() => {
    setSupportsShare(canShareEndingCard());
  }, []);

  const showTempShareStatus = (msg: string) => {
    setShareStatus(msg);
    window.setTimeout(() => setShareStatus(null), 2500);
  };

  const handleSubmitScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (scoreStatus === 'sending' || scoreStatus === 'sent') return;
    const clean = sanitizeDisplayName(playerName);
    if (clean) {
      savePlayerName(clean);
    }
    setScoreStatus('sending');
    const ok = await submitScore(clean, daysSurvived);
    if (ok) {
      try {
        navigator.vibrate?.(12);
      } catch {
        // Abaikan
      }
      setScoreStatus('sent');
    } else {
      setScoreStatus('error');
    }
  };

  const handleShareCard = async (forceDownload = false) => {
    try {
      const result = await shareOrDownloadEndingCard({
        ending,
        daysSurvived,
        major,
        finalStats,
        isNewEnding,
        isNewBest,
        forceDownload,
      });
      if (result === 'shared') {
        showTempShareStatus('Kartu dibagikan!');
      } else if (result === 'downloaded') {
        showTempShareStatus('Kartu PNG diunduh!');
      }
    } catch {
      showTempShareStatus('Gagal membuat kartu');
    }
  };

  return (
    <div className="flex flex-col gap-4 pb-6 animate-card-pop-in">
      {isWin && <ConfettiOverlay />}

      {/* Ending Comic Card */}
      <div className="bg-white border-4 border-slate-900 rounded-2xl shadow-[6px_6px_0px_0px_rgba(15,23,42,1)] overflow-hidden">
        {/* Top Status Ribbon */}
        <div
          className={`px-4 py-2.5 border-b-4 border-slate-900 flex items-center justify-between gap-2 ${
            isWin ? 'bg-emerald-400 text-slate-900' : 'bg-rose-500 text-white'
          }`}
        >
          <div className="flex items-center gap-2 font-display text-sm font-extrabold tracking-wide min-w-0">
            {isWin ? (
              <Trophy className="w-4 h-4 stroke-[2.5] shrink-0" />
            ) : (
              <Skull className="w-4 h-4 stroke-[2.5] shrink-0" />
            )}
            <span className="truncate">{isWin ? 'SELAMAT! TIM SAR TIBA' : 'GAME OVER'}</span>
          </div>
          {isNewEnding ? (
            <span className="inline-flex items-center gap-1 bg-amber-300 text-slate-900 border-2 border-slate-900 rounded-md px-2 py-0.5 font-mono text-[10px] font-extrabold shrink-0">
              <Sparkles className="w-3 h-3" />
              BARU!
            </span>
          ) : isNewBest ? (
            <span className="inline-flex items-center gap-1 bg-amber-300 text-slate-900 border-2 border-slate-900 rounded-md px-2 py-0.5 font-mono text-[10px] font-extrabold shrink-0">
              <Trophy className="w-3 h-3" />
              REKOR!
            </span>
          ) : null}
        </div>

        {/* Artwork */}
        <div
          className={`${ending.accentBg} comic-card-dots h-44 border-b-4 border-slate-900 flex items-center justify-center p-3`}
        >
          <CharacterIllustration id={ending.illustration} className="w-full h-full max-w-[230px]" />
        </div>

        {/* Ending Narrative */}
        <div className="p-4 text-center space-y-2">
          <p className="font-mono text-xs font-bold text-slate-600">
            {ending.subtitle}
          </p>
          <h2 className="font-display text-2xl font-extrabold text-slate-900 leading-tight text-balance">
            {ending.title}
          </h2>
          <p className="text-sm font-semibold text-slate-800 leading-relaxed pt-1">
            {ending.description}
          </p>
        </div>

        {/* Run Summary */}
        <div className="bg-slate-50 border-t-4 border-slate-900 px-4 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-700 flex-wrap">
            <span>{major.name}</span>
            <span className="font-mono tabular-nums text-slate-900">
              Hari {daysSurvived}/15
              {bestDay > 0 ? ` · Rekor ${bestDay}` : ''}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5 font-mono text-xs font-extrabold tabular-nums">
            <div className="bg-white border-2 border-slate-900 rounded-lg py-1.5 px-1 text-center">
              <span className="block font-sans text-[10px] font-bold text-slate-500">Nyawa</span>
              <span className={finalStats.nyawa <= 0 || finalStats.nyawa >= 100 ? 'text-rose-600' : 'text-slate-900'}>
                {finalStats.nyawa}%
              </span>
            </div>
            <div className="bg-white border-2 border-slate-900 rounded-lg py-1.5 px-1 text-center">
              <span className="block font-sans text-[10px] font-bold text-slate-500">Waras</span>
              <span className={finalStats.kewarasan <= 0 || finalStats.kewarasan >= 100 ? 'text-rose-600' : 'text-slate-900'}>
                {finalStats.kewarasan}%
              </span>
            </div>
            <div className="bg-white border-2 border-slate-900 rounded-lg py-1.5 px-1 text-center">
              <span className="block font-sans text-[10px] font-bold text-slate-500">Baterai</span>
              <span className={finalStats.baterai <= 0 || finalStats.baterai >= 100 ? 'text-rose-600' : 'text-slate-900'}>
                {finalStats.baterai}%
              </span>
            </div>
            <div className="bg-white border-2 border-slate-900 rounded-lg py-1.5 px-1 text-center">
              <span className="block font-sans text-[10px] font-bold text-slate-500">Gengsi</span>
              <span className={finalStats.gengsi <= 0 || finalStats.gengsi >= 100 ? 'text-rose-600' : 'text-slate-900'}>
                {finalStats.gengsi}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Share Ending Card & Submit Score to Hub */}
      <div className="bg-white border-4 border-slate-900 rounded-2xl p-3.5 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] space-y-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleShareCard(false)}
            className="flex-1 flex items-center justify-center gap-2 bg-violet-300 hover:bg-violet-200 text-slate-900 font-display text-sm font-extrabold py-2.5 px-3 border-3 border-slate-900 rounded-xl shadow-[3px_3px_0px_0px_rgba(15,23,42,1)] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer min-w-0"
          >
            {supportsShare ? (
              <Share2 className="w-4 h-4 stroke-[2.5] shrink-0" />
            ) : (
              <Download className="w-4 h-4 stroke-[2.5] shrink-0" />
            )}
            <span className="truncate">
              {shareStatus || (supportsShare ? 'Bagikan Kartu Ending' : 'Unduh Kartu Ending (PNG)')}
            </span>
          </button>
          {supportsShare && (
            <button
              type="button"
              onClick={() => handleShareCard(true)}
              aria-label="Unduh kartu ending PNG"
              title="Unduh PNG"
              className="w-11 h-11 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-900 border-3 border-slate-900 rounded-xl shadow-[3px_3px_0px_0px_rgba(15,23,42,1)] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4 stroke-[2.5]" />
            </button>
          )}
        </div>

        <div className="pt-1 border-t-2 border-slate-900/10 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 px-0.5">
            <span>Kirim ke Papan Skor Buddybud</span>
            <span className="font-mono text-slate-900 tabular-nums">Skor: {daysSurvived} hari</span>
          </div>
          <form onSubmit={handleSubmitScore} className="flex items-center gap-2">
            <input
              type="text"
              maxLength={24}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Namamu (opsional)..."
              aria-label="Nama pemain untuk papan skor"
              disabled={scoreStatus === 'sent'}
              className="flex-1 min-w-0 bg-slate-50 border-3 border-slate-900 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
            <button
              type="submit"
              disabled={scoreStatus === 'sending' || scoreStatus === 'sent'}
              className={`inline-flex items-center gap-1.5 font-display text-xs font-extrabold px-3 py-2 border-3 border-slate-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] transition-all cursor-pointer shrink-0 ${
                scoreStatus === 'sent'
                  ? 'bg-emerald-300 text-slate-900'
                  : 'bg-amber-300 hover:bg-amber-200 text-slate-900'
              }`}
            >
              {scoreStatus === 'sent' ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Terkirim</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{scoreStatus === 'sending' ? '...' : 'Kirim Skor'}</span>
                </>
              )}
            </button>
          </form>
          {scoreStatus === 'error' && (
            <p className="text-[11px] font-semibold text-slate-500 text-center">
              Papan skor hub belum terjangkau, rekor tetap tersimpan di perangkatmu.
            </p>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onPlayAgain}
          className="w-full flex items-center justify-center gap-2 bg-amber-300 hover:bg-amber-200 text-slate-900 font-display text-base font-extrabold py-3.5 px-4 border-4 border-slate-900 rounded-2xl shadow-[5px_5px_0px_0px_rgba(15,23,42,1)] active:translate-x-1 active:translate-y-1 active:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] transition-all duration-100 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
        >
          <RotateCcw className="w-5 h-5 stroke-[2.5] shrink-0" />
          <span className="truncate">Main Lagi ({major.name})</span>
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onChangeMajor}
            className="flex items-center justify-center gap-1.5 bg-white hover:bg-slate-100 text-slate-900 font-display text-xs sm:text-sm font-extrabold py-2.5 px-3 border-4 border-slate-900 rounded-xl shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] active:translate-x-1 active:translate-y-1 active:shadow-[1px_1px_0px_0px_rgba(15,23,42,1)] transition-all duration-100 cursor-pointer min-w-0"
          >
            <Users className="w-4 h-4 stroke-[2.5] shrink-0" />
            <span className="truncate">Ganti Jurusan</span>
          </button>

          <button
            type="button"
            onClick={onOpenEncyclopedia}
            className="flex items-center justify-center gap-1.5 bg-sky-200 hover:bg-sky-100 text-slate-900 font-display text-xs sm:text-sm font-extrabold py-2.5 px-3 border-4 border-slate-900 rounded-xl shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] active:translate-x-1 active:translate-y-1 active:shadow-[1px_1px_0px_0px_rgba(15,23,42,1)] transition-all duration-100 cursor-pointer min-w-0"
          >
            <BookOpen className="w-4 h-4 stroke-[2.5] shrink-0" />
            <span className="truncate">Nasib ({unlockedCount}/{ENDINGS.length})</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <a
            href="https://buddybud.hallojanu.me"
            className="flex items-center justify-center gap-1.5 bg-white hover:bg-slate-100 text-slate-900 font-display text-xs sm:text-sm font-extrabold py-2.5 px-3 border-4 border-slate-900 rounded-xl shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] active:translate-x-1 active:translate-y-1 active:shadow-[1px_1px_0px_0px_rgba(15,23,42,1)] transition-all duration-100 min-w-0"
          >
            <ExternalLink className="w-4 h-4 stroke-[2.5] shrink-0" />
            <span className="truncate">Kembali ke Hub</span>
          </a>

          <a
            href="https://buddybud.hallojanu.me/?vote=terdampar"
            className="flex items-center justify-center gap-1.5 bg-rose-300 hover:bg-rose-200 text-slate-900 font-display text-xs sm:text-sm font-extrabold py-2.5 px-3 border-4 border-slate-900 rounded-xl shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] active:translate-x-1 active:translate-y-1 active:shadow-[1px_1px_0px_0px_rgba(15,23,42,1)] transition-all duration-100 min-w-0"
          >
            <Heart className="w-4 h-4 stroke-[2.5] shrink-0" />
            <span className="truncate">Vote Game Ini</span>
          </a>
        </div>
      </div>
    </div>
  );
};
