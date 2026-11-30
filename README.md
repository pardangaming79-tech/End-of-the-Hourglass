# End of the Hourglass

**End of the Hourglass** adalah game 2D RPG Auto-Battler / Idle bertema fantasi petualangan dengan dilema waktu. Pemain membentuk tim berisi 5 hero dari 7 elemen, 5 role, dan 5 tingkat rarity untuk menaklukkan stage serta boss di mode Campaign, memperkuat karakter melalui upgrade, mengumpulkan hero lewat gacha, memanfaatkan counter serta kombo elemen, dan memperoleh reward offline melalui sistem Idle AFK. Game ini dirancang untuk berjalan di browser (desktop maupun mobile) serta aplikasi desktop Windows.

## Acuan Utama

- [`docs/GDD.md`](docs/GDD.md) — Game Design Document (desain gameplay, sistem elemen, progresi, UI/UX, dan fitur).
- [`AGENTS.md`](AGENTS.md) — Panduan teknis, konvensi kode, dan aturan kerja repositori.

## Tech Stack

- **TypeScript** — Bahasa pemrograman utama.
- **Vite** — Build tool dan dev server untuk target web.
- **Phaser 3** — Game engine 2D (HTML5/WebGL).
- **Electron** — Pembungkus aplikasi desktop Windows (`.exe` / installer NSIS).

## Prasyarat

- **Node.js** (disarankan versi LTS) beserta `npm`
- **Git**

## Instalasi

```bash
npm install
```

## Menjalankan Aplikasi

- **Mode Web (Vite dev server):**
  ```bash
  npm run dev
  ```
- **Mode Desktop (Electron + Vite):**
  ```bash
  npm run electron:dev
  ```

## Build

- **Build Web** (kompilasi TypeScript dan bundle Vite ke `dist/`):
  ```bash
  npm run build
  ```
- **Build Desktop Windows** (build web lalu paketkan installer Windows ke `release/`):
  ```bash
  npm run electron:build
  ```

## Struktur Folder

```text
.
├── src/
│   ├── core/      # Logika inti game (battle, elemen, kalkulasi stats/power, sistem inti)
│   ├── scenes/    # Scene Phaser 3 (boot, menu, campaign, battle, city, dll.)
│   ├── data/      # Data statis dan konfigurasi balancing berbasis JSON
│   ├── save/      # Sistem penyimpanan progres dan Export/Import Save Code
│   └── ui/        # Komponen antarmuka pengguna
├── electron/      # Main process, preload, dan konfigurasi Electron
└── docs/          # Dokumentasi proyek termasuk GDD
```

## Aturan Kontribusi

1. **Selalu `git pull` sebelum mulai kerja** untuk memastikan branch lokal mutakhir.
2. **Satu branch per fitur** (atau perbaikan bug) — jangan bekerja langsung di `main`.
3. **Ajukan Pull Request ke `main`** setelah pekerjaan selesai dan siap direview.
4. **Jangan commit folder build/dependensi**: `node_modules/`, `dist/`, dan `release/` (sudah tercantum di `.gitignore`).
5. **Ubah angka balancing lewat JSON di `src/data/`** — hindari hardcode angka stat, drop rate, atau formula balancing di dalam kode logika.
6. Jadikan **`docs/GDD.md`** dan **`AGENTS.md`** sebagai acuan utama sebelum menambah atau mengubah fitur.
