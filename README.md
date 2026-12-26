# TERDAMPAR: Edisi Semester Akhir

Game survival komedi card-swipe ala Reigns untuk Prompt Battle tim GSA **Buddybud**.

- **Target URL:** https://terdampar.hallojanu.me
- **Hub Buddybud:** https://buddybud.hallojanu.me
- **Vote Game:** https://buddybud.hallojanu.me/?vote=terdampar
- **Pembuat Asli:** Meyca ([meycanabilavd-svg/meyccarcade](https://github.com/meycanabilavd-svg/meyccarcade))

## Fitur
- Card-swipe survival 15 hari (30 giliran Siang & Malam) di pulau kosong.
- Swipe mobile-first yang mulus (deteksi jarak + flick cepat, anti pull-to-refresh mengganggu, haptic ringan, fallback tombol & panah keyboard).
- PWA siap pasang di HP lengkap dengan ikon PNG (`192`, `512`, `maskable`, `apple-touch-icon`), service worker cache shell statis, dan Open Graph image (`1200x630`).
- Koleksi ending (12 ending) dan rekor hari bertahan tersimpan lokal di `localStorage` tanpa database, multiplayer, atau Gemini API runtime.
- Kartu ending bisa dibagikan (Web Share API) atau diunduh sebagai gambar PNG.
- Integrasi opsional ke Buddybud Hub (`POST /api/plays` dan `POST /api/scores`), gagal diam-diam jika hub belum aktif atau offline.

## Pengembangan Lokal
Wajib menggunakan `pnpm`:
```bash
pnpm install
pnpm run dev
```

## Build & Verifikasi
```bash
pnpm run lint
pnpm run build
```

## Deployment (Docker & Stack)
- Multi-stage build (`node:22-alpine` -> `nginx:1.27-alpine`, port internal `80`, tanpa publish port publik).
- Container: `buddybud-terdampar` pada external network `gateway-net`, `restart: unless-stopped`, `mem_limit: 128m`, healthcheck `/health`.
- Snippet reverse proxy untuk `BB-HUB` tersedia di [`stack/caddy.conf`](stack/caddy.conf).

```bash
docker compose up -d --build
```

## CI/CD
- **CI (`.github/workflows/ci.yml`)**: berjalan pada setiap `push` dan `pull_request` (`pnpm install --frozen-lockfile`, lint, build, dan validasi `docker build`).
- **CD (`.github/workflows/cd.yml`)**: berjalan hanya pada `push` ke `main` dan `workflow_dispatch`. Build & push image ke GHCR (`ghcr.io/mrfroglab/buddybud-terdampar`), lalu deploy di runner `[self-hosted, popos, buddybud]` dengan `docker compose pull`, `up -d`, dan verifikasi healthcheck.

## Kredit
Karya game asli dibuat oleh **Meyca** pada repository [meycanabilavd-svg/meyccarcade](https://github.com/meycanabilavd-svg/meyccarcade). Fork ini disesuaikan untuk integrasi Buddybud Hub, mobile-first PWA, dan deployment Docker/CI/CD oleh tim GSA Buddybud.
