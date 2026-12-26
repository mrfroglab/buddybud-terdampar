import { Ending, Major, Stats } from '../types/game';

interface ShareCardOptions {
  ending: Ending;
  daysSurvived: number;
  major: Major;
  finalStats: Stats;
  isNewEnding?: boolean;
  isNewBest?: boolean;
  forceDownload?: boolean;
}

export type ShareCardResult = 'shared' | 'downloaded' | 'cancelled';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 6
): number {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = words[i];
      if (lines.length === maxLines - 1) {
        break;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    lines.push(line);
  }

  let currentY = y;
  for (const l of lines) {
    ctx.fillText(l, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function canShareEndingCard(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  );
}

async function generateEndingCardBlob({
  ending,
  daysSurvived,
  major,
  finalStats,
  isNewEnding = false,
  isNewBest = false,
}: ShareCardOptions): Promise<{ blob: Blob; fileName: string }> {
  const width = 900;
  const height = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas not supported');
  }

  const isWin = ending.category === 'win';

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (isWin) {
    bgGrad.addColorStop(0, '#34d399');
    bgGrad.addColorStop(0.55, '#6ee7b7');
    bgGrad.addColorStop(1, '#fde68a');
  } else {
    bgGrad.addColorStop(0, '#38bdf8');
    bgGrad.addColorStop(0.55, '#7dd3fc');
    bgGrad.addColorStop(1, '#fde68a');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle halftone dots
  ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
  for (let gx = 20; gx < width; gx += 28) {
    for (let gy = 20; gy < height; gy += 28) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Card shadow
  ctx.fillStyle = '#0f172a';
  drawRoundedRect(ctx, 72, 74, width - 128, height - 132, 28);
  ctx.fill();

  // Main card
  ctx.save();
  drawRoundedRect(ctx, 56, 56, width - 128, height - 132, 28);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.clip();

  // Header ribbon
  ctx.fillStyle = isWin ? '#34d399' : '#f43f5e';
  ctx.fillRect(56, 56, width - 128, 102);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(56, 158);
  ctx.lineTo(width - 72, 158);
  ctx.stroke();

  ctx.fillStyle = isWin ? '#0f172a' : '#ffffff';
  ctx.font = '800 32px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(isWin ? 'SELAMAT! TIM SAR TIBA' : 'GAME OVER: TERDAMPAR', 94, 118);

  // Top-right badge
  const badgeText = isNewEnding ? 'ENDING BARU' : isNewBest ? 'REKOR BARU' : '15 HARI';
  ctx.fillStyle = '#fde047';
  drawRoundedRect(ctx, width - 294, 82, 186, 48, 12);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, width - 201, 114);

  // Accent hero strip
  ctx.fillStyle = isWin ? '#ecfdf5' : '#fff1f2';
  ctx.fillRect(56, 158, width - 128, 412);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.05)';
  for (let gx = 72; gx < width - 72; gx += 22) {
    for (let gy = 176; gy < 560; gy += 22) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtitle pill
  ctx.font = '700 20px monospace';
  const subText = ending.subtitle.toUpperCase();
  const subW = Math.min(width - 200, Math.max(260, ctx.measureText(subText).width + 48));
  ctx.fillStyle = '#0f172a';
  drawRoundedRect(ctx, (width - subW) / 2, 196, subW, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.textAlign = 'center';
  ctx.fillText(subText, width / 2, 225);

  // Title
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 50px system-ui, sans-serif';
  let nextY = wrapText(ctx, ending.title, width / 2, 310, width - 210, 58, 3);

  // Description
  ctx.fillStyle = '#1e293b';
  ctx.font = '600 27px system-ui, sans-serif';
  wrapText(ctx, ending.description, width / 2, nextY + 26, width - 220, 40, 5);

  // Divider
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(56, 570);
  ctx.lineTo(width - 72, 570);
  ctx.stroke();

  // Summary box
  const boxY = 612;
  ctx.fillStyle = '#f8fafc';
  drawRoundedRect(ctx, 96, boxY, width - 208, 286, 20);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Jurusan: ${major.name}`, 128, boxY + 52);

  ctx.textAlign = 'right';
  ctx.font = '800 24px monospace';
  ctx.fillText(`Hari ${daysSurvived}/15`, width - 144, boxY + 52);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, boxY + 74);
  ctx.lineTo(width - 144, boxY + 74);
  ctx.stroke();

  // 4 Stats with mini bars
  const statItems = [
    { label: 'Nyawa', val: finalStats.nyawa, color: '#f43f5e' },
    { label: 'Waras', val: finalStats.kewarasan, color: '#8b5cf6' },
    { label: 'Baterai', val: finalStats.baterai, color: '#06b6d4' },
    { label: 'Gengsi', val: finalStats.gengsi, color: '#f59e0b' },
  ];
  const innerW = width - 272;
  const gap = 16;
  const colW = (innerW - gap * 3) / 4;

  statItems.forEach((item, idx) => {
    const sx = 128 + idx * (colW + gap);
    const sy = boxY + 98;
    const isDanger = item.val <= 0 || item.val >= 100;

    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, sx, sy, colW, 152, 14);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.label, sx + colW / 2, sy + 36);

    ctx.fillStyle = isDanger ? '#e11d48' : '#0f172a';
    ctx.font = '800 32px monospace';
    ctx.fillText(`${item.val}%`, sx + colW / 2, sy + 86);

    // Bar track
    const barX = sx + 16;
    const barY = sy + 108;
    const barW = colW - 32;
    const barH = 18;
    ctx.fillStyle = '#e2e8f0';
    drawRoundedRect(ctx, barX, barY, barW, barH, 6);
    ctx.fill();

    const fillW = Math.max(0, Math.min(1, item.val / 100)) * barW;
    if (fillW > 0) {
      ctx.fillStyle = isDanger ? '#e11d48' : item.color;
      drawRoundedRect(ctx, barX, barY, fillW, barH, 6);
      ctx.fill();
    }
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#0f172a';
    drawRoundedRect(ctx, barX, barY, barW, barH, 6);
    ctx.stroke();
  });

  // Footer credits
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('terdampar.hallojanu.me', width / 2, 956);

  ctx.fillStyle = '#475569';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('Karya asli: Meyca (meyccarcade) · Tim GSA Buddybud', width / 2, 992);

  ctx.restore();

  // Outer card crisp border
  drawRoundedRect(ctx, 56, 56, width - 128, height - 132, 28);
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) {
    throw new Error('Failed to generate image');
  }

  return { blob, fileName: `terdampar-ending-${ending.id}.png` };
}

export async function shareOrDownloadEndingCard(
  options: ShareCardOptions
): Promise<ShareCardResult> {
  const { blob, fileName } = await generateEndingCardBlob(options);
  const file = new File([blob], fileName, { type: 'image/png' });

  if (
    !options.forceDownload &&
    canShareEndingCard() &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `TERDAMPAR: ${options.ending.title}`,
        text: `Aku bertahan ${options.daysSurvived}/15 hari di TERDAMPAR (${options.ending.title})! Coba di https://terdampar.hallojanu.me`,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fallback ke download jika share sheet gagal
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
