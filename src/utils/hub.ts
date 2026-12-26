const HUB_BASE_URL = 'https://buddybud.hallojanu.me';
const REQUEST_TIMEOUT_MS = 6000;

export function sanitizeDisplayName(name: string): string {
  return name
    .replace(/[<>&"'`]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 24);
}

function createTimedSignal(timeoutMs = REQUEST_TIMEOUT_MS): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  return {
    signal: controller.signal,
    cleanup: () => window.clearTimeout(timer),
  };
}

export function trackPlay(): void {
  try {
    const { signal, cleanup } = createTimedSignal();
    fetch(`${HUB_BASE_URL}/api/plays`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game: 'terdampar' }),
      keepalive: true,
      signal,
    })
      .catch(() => {
        // Gagal diam-diam bila hub belum aktif atau offline
      })
      .finally(cleanup);
  } catch {
    // Gagal diam-diam
  }
}

export async function submitScore(name: string, score: number): Promise<boolean> {
  const safeScore = Math.max(0, Math.floor(Number.isFinite(score) ? score : 0));
  const cleanName = sanitizeDisplayName(name) || 'Mahasiswa Misterius';
  const { signal, cleanup } = createTimedSignal();

  try {
    const res = await fetch(`${HUB_BASE_URL}/api/scores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        game: 'terdampar',
        name: cleanName,
        score: safeScore,
      }),
      signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    cleanup();
  }
}
