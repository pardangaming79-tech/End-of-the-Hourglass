# Simple GDD - End of the Hourglass

Versi 0.2 · diperbarui 15 Desember 2026 · daftar lengkap perubahan ada di bagian "Riwayat Perubahan" di akhir dokumen. Semua angka bertanda [nilai awal] akan di-tuning saat balancing.

| 💡  Kumpulkan hero berelemen, susun tim, dan biarkan pertarungan otomatis berjalan sambil menguak cerita dilema waktu — RPG idle ala Mobile Legends: Adventure yang santai tapi strategis, bisa dimainkan lewat browser (desktop dan HP) maupun Windows. |
| --- |

# Overview

| Theme<br>Fantasi petualangan dengan dilema waktu (masa lalu vs masa depan). [DRAFT] | Setting<br>Dunia fantasi yang waktunya mulai retak, dihuni para hero 7 elemen. [DRAFT] | Genre<br>2D RPG / Auto-Battler / Idle, dengan gacha. |
| --- | --- | --- |

## Design Pillars

Tiga hal yang ingin dirasakan pemain.

| Pillar #1<br>**Santai & sederhana** — battle otomatis, fokus menyusun tim. | Pillar #2<br>**Strategi elemen & timing** — counter, kombo, dan Manual Ultimate menentukan kemenangan. | Pillar #3<br>**Progres terasa** — Power naik jelas tiap upgrade; cerita bernuansa waktu. |
| --- | --- | --- |

## Influences

- **Mobile Legends: Adventure (MLA)** — struktur menu (Campaign, City), battle otomatis, gacha, idle AFK.
- **Guardian Tales** — nuansa cerita dan ending dilema/twist waktu (kembali ke masa lalu atau melangkah ke masa depan).
- Influence #3 — [akan diisi menyusul]

## Project Description

Game 2D berbasis website (HTML5/WebGL) dan Windows di mana pemain membentuk tim 5 karakter dari 7 elemen (Cahaya, Dark, Api, Air, Listrik, Tanah, Daun) dengan 5 role dan 5 tingkat rarity. Pertarungan berjalan otomatis: attack biasa mengisi Mana Bar, dan saat penuh Ultimate tersimpan lalu dipicu manual oleh pemain (opsi Auto-Ult tersedia). Pemain menaklukkan stage dan boss di mode Campaign, menguatkan karakter lewat upgrade (Power bisa mencapai ratusan ribu), mengumpulkan karakter lewat gacha dengan tiga pool (Pool Legenda memakai Tiket Legenda yang didapat dari event), memanfaatkan counter dan kombo elemen, mengejar event terbatas waktu seperti Menara 250 lantai, serta mendapat reward saat offline lewat Idle AFK. Cerita berpuncak pada ending bertema waktu.

## Gameplay Mechanics Brief

- Battle tim otomatis dengan HP Bar dan Mana Bar; Mana penuh → Ultimate tersimpan, dipicu manual (opsi Auto-Ult).
- Soft-cap Power: peringatan "Tidak Disarankan" bila Power tim kurang, tetapi pemain tetap bebas masuk battle.
- Counter antar 7 elemen + Buku Kombo Elemen (bonus tim, aturan diatur developer).
- 5 role (Warden, Vanguard, Reaper, Deadeye, Support) dan 5 rarity (Common–Legend).
- Upgrade karakter yang langsung memperbarui nilai Power, dengan Daftar Hero berbentuk grid kartu yang rarity-nya terbaca jelas lalu layar detail hero (statistik, skill, upgrade, formasi).
- Gacha dengan tiga pool yang semuanya terbuka (Pool Legenda memakai Tiket Legenda dari event), Shop Harian, dropan item, dan Idle AFK.
- Event terbatas waktu (Menara 250 lantai, Toko Event, Misi Event, Login Harian) dan Misi Mingguan sebagai sumber Tiket Legenda.
- Layar responsif: mouse di desktop dan tap di mobile browser, UI/bar terbaca jelas di PC maupun HP, peringatan rotasi landscape, serta Export/Import Save Code.

# Project Scope

| Targeted Platforms<br>Website (HTML5/WebGL) — browser desktop dan mobile browser Android/iOS<br>Windows (PC/Laptop)<br>Desain responsif: mouse di desktop, sentuh/tap di mobile browser<br>Peringatan rotasi landscape di HP; Export/Import Save Code sebagai cadangan progres | Targeted Audience<br>Pemain kasual–menengah di PC dan HP<br>Suka RPG, gacha, dan game idle/auto-battler<br>Sesi singkat 5–15 menit + idle |
| --- | --- |

## Monetization Model

| 💵  Monetization Type: [BELUM DITENTUKAN] — arah awal: Free-to-Play dengan gacha (mata uang Gem / Ticket) |
| --- |

Penjelasan rinci model monetisasi **[DRAFT / BELUM FINAL - AKAN DIISI MENYUSUL]**. Yang sudah ada di desain: mata uang gacha (Gem/Ticket) terpisah dari mata uang upgrade (Gold/EXP material), sehingga progres tidak terkunci di balik gacha.

## Technologies

Stack proyek (sudah ditentukan):

- **Bahasa & build:** TypeScript + Vite.
- **Engine game:** Phaser 3 (render 2D; skala FIT, landscape, resolusi dasar 1280×720).
- **Pengujian:** Vitest (unit test untuk battle, Power, gacha, save, dan event).
- **Windows:** Electron, dibangun menjadi installer (.exe) lewat electron-builder dari basis kode yang sama dengan versi web.
- **Data:** semua angka balancing dan konten (hero, elemen, kombo, rarity, pool gacha, stage, event) disimpan di file JSON di src/data, bukan di-hardcode. Logika game (battle, Power, gacha, AFK, event) dipisah dari tampilan agar bisa diuji.
- **Penyimpanan:** localStorage dengan versi skema dan migrasi (save lama tetap bisa dimuat), plus Export/Import Save Code (base64 + checksum).
- **Waktu:** belum ada server, jadi reset harian/mingguan dan jadwal event memakai jam perangkat (bisa diubah pemain; dapat diganti waktu server bila kelak ada backend).
- **Alat development:** tombol DEV yang hanya muncul di mode development (lihat mekanik 19).
- **Kolaborasi:** repo GitHub private; satu branch per fitur dan Pull Request ke main.
- Lisensi dan perangkat lain: [akan diisi menyusul].

# Story

**[DRAFT / BELUM FINAL - AKAN DIISI MENYUSUL]**

## Player POV

Pemain mengendalikan tim hero dan memilih formasi, upgrade, serta gacha; pertarungan berjalan otomatis. Pemain berinteraksi (mouse di desktop, tap di mobile browser) lewat peta Campaign, kota (City), dan dialog cerita. [akan diisi menyusul]

## Summary

Ringkasan cerita (tujuan utama, tantangan, hadiah): dunia yang waktunya mulai retak; hero dari berbagai elemen mengejar sumber kerusakan waktu. [DRAFT / BELUM FINAL - AKAN DIISI MENYUSUL]

## In-Depth

Kerangka struktur cerita agar naskah bisa diisi nanti tanpa mengubah susunan GDD:

- **Alur:** Prolog → Chapter 1–N (tiap chapter berakhir di Boss) → Klimaks → Epilog → Ending. [akan diisi menyusul]
- **Dialog Boss Stage:** dialog pra-battle dan pasca-battle tiap boss.
  - Boss Chapter 1 — [akan diisi menyusul]
  - Boss Chapter 2 — [akan diisi menyusul]
  - Boss Chapter 3 — [akan diisi menyusul]
  - Boss Akhir — [akan diisi menyusul]
- **Epilog:** dampak kemenangan terhadap dunia dan para karakter. [akan diisi menyusul]
- **Ending (dilema/twist waktu):**
  - Ending A — Kembali ke Masa Lalu: memperbaiki kejadian lampau dengan harga yang harus dibayar. [akan diisi menyusul]
  - Ending B — Melangkah ke Masa Depan: menerima kehilangan dan melanjutkan hidup. [akan diisi menyusul]
  - Ending C — Twist / True Ending (opsional): terbuka bila syarat tertentu terpenuhi. [akan diisi menyusul]
**[DRAFT / BELUM FINAL - AKAN DIISI MENYUSUL]**

# Gameplay

## Core Gameplay Loops

- **Loop utama:** buka Lobby → klaim AFK Chest → cek Power rekomendasi → main stage Campaign → dapat drop/reward → upgrade karakter (Power naik) → gacha karakter baru → tembus stage/boss yang lebih sulit.
- **Loop harian:** login → klaim AFK Chest dan item gratis Shop Harian → login harian dan misi event → selesaikan misi → naik Menara event → pakai Gold/EXP untuk upgrade.
- **Loop kegagalan:** kalah → layar Defeat dengan saran kontekstual → upgrade Power / ubah formasi & elemen / atur ulang timing Ultimate → coba lagi.
- **Loop mingguan:** selesaikan Misi Mingguan (reset Senin 00:00) → klaim hadiah Gold, Gem, tiket, dan bonus 1 Tiket Legenda.
- **Loop event:** kumpulkan Token Gerhana dari Menara, misi, dan login → tukar di Toko Event → Tiket Legenda → tarik di Pool Legenda → dapatkan Aurelia dan Nyx.

## Gameplay Mechanics Detailed

### 1. Lobby Utama

- **Tengah:** latar kota fantasi (kastil, desa, sungai, jembatan) bergaya 2D tanpa karakter/Leader di tengah layar, dibiarkan lega agar UI di sekelilingnya terbaca jelas.
- **HUD kiri atas:** portrait pemain, level (mis. Lv.12), bar progres level, dan **Power Tim** (mis. 5328).
- **HUD kanan atas:** jumlah **Gem**, **Gold**, dan **Gacha Ticket**, masing-masing dengan tombol "+". **Tiket Legenda** dan **Token Gerhana** ditampilkan di layar Summon dan Event.
- **Sisi kiri:** tombol **Event** (membuka layar Event) dan **AFK Chest** dengan teks bonus "+120%" (arti/nilai bonus: [akan diisi menyusul]); keduanya memakai titik merah bila ada yang bisa diklaim. Titik merah Event menyala bila ada event aktif yang belum dibuka, misi event yang bisa diklaim, atau hadiah login yang belum diambil hari ini.
- **Sisi kanan (panel vertikal):** **Misi** (Misi Mingguan; titik merah bila ada misi atau hadiah chapter yang bisa diklaim), **Toko Harian**, dan **Tas** (inventori item/material/gear), masing-masing dengan titik merah bila ada hal baru (item gratis di Toko Harian, item baru di Tas).
- **Bar bawah:** Hero · Campaign · City · Shop · Pengaturan, tampil konsisten di layar-layar utama; menu aktif ter-highlight. Battle hanya dimasuki lewat Campaign atau Menara Event, bukan lewat bar bawah.
- Tata letak landscape, responsif untuk PC dan HP (lihat mekanik 15).

### 2. Submenu Bawah (ala MLA)

| **Menu** | **Fungsi** |
| --- | --- |
| **Campaign** | Peta stage berurutan per chapter, Boss di akhir chapter, info Power rekomendasi, info reward stage (tanpa rating bintang), dan klaim hadiah selesai chapter. |
| **City** | Summon (gacha tiga pool), Upgrade Karakter, Buku Kombo Elemen, Koleksi Karakter, Gear. |
| **Hero** | Daftar Hero berbentuk grid kartu (tab List/Gallery, filter elemen/role/rarity, urutan), lalu layar detail hero: statistik, skill, upgrade, dan formasi tim (lihat mekanik 16). |
| **Shop** | Toko reguler (Gold/Gem) dan Shop Harian. |
| **Event** | Dibuka dari tombol Event di Lobby: Menara, Toko Event, Misi Event, Login Harian (lihat mekanik 17). |
| **Misi** | Dibuka dari tombol Misi di Lobby: Misi Mingguan dan hadiah chapter (lihat mekanik 18). |

### 3. Elemen & Counter

- **7 elemen:** Cahaya, Dark, Api, Air, Listrik, Tanah, Daun. Filter elemen tersedia di daftar Hero dan Gacha.
- **Siklus counter:** Api → Daun → Tanah → Listrik → Air → Api (A mengalahkan B). Cahaya ⇄ Dark saling counter.
- **Efek:** meng-counter = +25% damage diberikan; di-counter = −25% damage diberikan (nilai awal, di-tuning nanti); tanpa hubungan = normal.
- **Indikator battle:** panah hijau ▲ (unggul) / merah ▼ (lemah) di atas musuh.

### 4. Buku Kombo Elemen

- Menu di City berisi daftar kombo; kombo aktif otomatis bila kombinasi elemen ada di tim.
- Aturan, syarat, bonus, dan batas stack **dikonfigurasi developer** lewat tabel: ID | Nama | Syarat elemen | Bonus | Batas stack.
- Aturan default: +10% damage per kombo aktif, maksimal 3 kombo bersamaan.

| **Nama Kombo** | **Syarat** | **Bonus** |
| --- | --- | --- |
| Scald | Api + Air | +10% damage |
| Thunderstorm | Air + Listrik | +10% damage |
| Kathula | Api + Daun | +10% damage |
| Deepwood | Daun + Tanah | +10% HP |
| Eclipse | Cahaya + Dark | +15% damage |
| Elemental Nexus | 5 elemen berbeda di tim | +10% semua stat |

### 5. Role Karakter

| **Role Klasik** | **Nama di Game** | **Fungsi** |
| --- | --- | --- |
| Tank | **Warden** | HP & DEF tinggi, menahan serangan di barisan depan. |
| Fighter | **Vanguard** | Seimbang antara serangan dan daya tahan, lini depan–tengah. |
| Assassin | **Reaper** | Damage burst tinggi, menyasar musuh berHP rendah/belakang. |
| Marksman | **Deadeye** | Damage jarak jauh stabil di barisan belakang. |
| Support | **Support** | Heal, buff tim, atau debuff musuh. |

Komposisi tim: 5 slot (depan 2, belakang 3). Disarankan minimal 1 Warden dan 1 Support.

### 6. Rarity (5 Tier)

| **Tier** | **Warna** | **Rate Pool Standar (awal)** | **Catatan** |
| --- | --- | --- | --- |
| Common | Abu-abu | 40% | Karakter dasar, mudah didapat. |
| Uncommon | Hijau | 30% | Stat sedikit di atas Common. |
| Rare | Biru | 20% | Skill lebih kuat. |
| Epic | Ungu | 10% | Ultimate unik. |
| Legend | Emas | 0% (hanya Pool Legenda) | Stat & skill tertinggi; hanya dari Pool Legenda (Tiket Legenda). |

Rarity lebih tinggi → batas level, stat dasar, dan slot perlengkapan lebih besar. Tampilan rarity: jumlah bintang 1–5 (Common–Legend), warna bingkai sesuai tier, dan label teks rarity (bukan hanya warna, agar terbaca pemain buta warna). Warna dan nilai rarity disimpan di rarity.json.

### 7. Layar Battle & Mekanisme Ultimate

- Tim pemain vs tim musuh; **semua unit** menampilkan HP Bar dan Mana Bar. Panel potret karakter tim pemain berada di bawah layar.
- **Kontrol:** Manual Ult (default) dengan tombol toggle Auto-Ult, Speed x1/x2/x3, Pause, dan Skip (untuk stage yang pernah dimenangkan).
- **Attack biasa** berjalan otomatis dan mengisi Mana (awal: +10 per attack, +5 saat terkena hit).
- **Mana penuh (100) — Simpan & Manual Ultimate:** Energi Ultimate tim pemain tidak langsung terbuang, melainkan tersimpan (ikon potret menyala/berkedip). Pemain menekan/mengklik ikon karakter untuk memicu Ultimate di timing terbaik, mis. menahan heal Support sampai HP tim berkurang, atau menumpuk Ultimate di momen krusial. Setelah Ultimate keluar, Mana kembali ke 0.
- **Mode Auto-Ult:** bila toggle aktif, Ultimate keluar otomatis saat Mana penuh.
- **Tim musuh:** langsung mengeluarkan Ultimate otomatis saat Mana penuh.
- Target: musuh terdepan; Reaper memprioritaskan belakang/HP terendah; Support memprioritaskan sekutu berHP rendah.
- Damage dihitung dari ATK, DEF target, counter elemen, dan bonus kombo.

### 8. Persiapan Fight, Menang, Kalah & Boss

- **Persiapan fight (soft-cap Power):** sebelum battle tampil perbandingan **Power Tim Pemain vs Power Rekomendasi Stage**.
- Bila Power tim kurang: muncul peringatan merah **"Tidak Disarankan"** (peluang menang kecil), tetapi pemain **tetap bebas masuk** dan tidak dikunci. Stage bisa ditembus lewat strategi formasi, counter/kombo elemen, dan timing Manual Ultimate.
- **Menang:** layar Victory langsung menampilkan **dropan item/reward** dan membuka **stage berikutnya** (tanpa rating bintang); tombol Lanjut / Ulangi / Kembali ke Lobby.
- **Kalah:** layar Defeat dengan **saran peningkatan kontekstual** — Upgrade Power, ubah formasi/elemen, atau atur ulang timing Ultimate.
- **Boss Stage:** di akhir tiap chapter; HP besar, mekanisme khusus (mis. perisai elemen), serta dialog pra-battle dan pasca-battle.

### 9. Upgrade Karakter & Power

- Jalur upgrade: Level (Gold + EXP material), Skill level, Gear, Ascend (opsional). Batas level naik sesuai rarity (contoh tampilan: Lv. 5 / 80) [nilai awal].
- **Power** langsung diperbarui setiap upgrade. Rumus awal: Power = (HP × 0.2) + (ATK × 4) + (DEF × 3) + (Speed × 2) + Bonus Skill + Bonus Gear.
- Skala: Power dimulai di kisaran ratusan dan tim bisa mencapai **ratusan ribu** di progres lanjut (konstanta di-tuning saat balancing).
- Tiap stage menampilkan Power rekomendasi.

### 10. Mata Uang

| **Kelompok** | **Mata Uang** | **Dipakai untuk** | **Didapat dari** |
| --- | --- | --- | --- |
| Upgrade | **Gold** | Naik level, gear | Battle, AFK, misi |
| Upgrade | **EXP Material** | Menambah EXP karakter | Battle, AFK, Shop Harian |
| Gacha | **Gem** | Pull gacha, item premium | Misi, chapter baru, event, hadiah selesai chapter, misi mingguan |
| Gacha | **Gacha Ticket** | Pull di Pool Standar dan Pool Elemen (1 ticket = 1 pull) | Event, login, misi, reward stage tertentu |
| Gacha | **Tiket Legenda** | Pull Pool Legenda saja (1 tiket = 1 pull) | Toko Event, milestone Menara, login hari ke-7, hadiah selesai chapter, bonus misi mingguan, misi event Pool Legenda |
| Event | **Token Gerhana** | Ditukar di Toko Event (khusus event yang sedang berjalan) | Menara, Misi Event, Login Harian Event |

### 11. Sistem Gacha

- Lokasi: City → Summon (gacha). Pool Standar dan Pool Elemen: 1 Ticket atau 300 Gem per pull; 10x pull menjamin minimal 1 Rare+. Pool Legenda: hanya Tiket Legenda (1 tiket = 1 pull, 10 tiket = 10x pull), tanpa jaminan tambahan di 10x.
- Pity (nilai awal): Pool Standar dan Pool Elemen — Epic dalam 10 pull (tidak ada pity Legend karena tidak ada Legend di dua pool ini). Pool Legenda — hero Legend dijamin pada pull ke-30 tanpa Legend; pity kembali ke 0 setelah Legend keluar.
- Karakter ganda menjadi fragmen untuk meningkatkan Ascend karakter. Di Pool Legenda, hero Legend yang keluar dijamin yang belum dimiliki lebih dulu (Aurelia dan Nyx); setelah keduanya dimiliki, duplikat menjadi fragmen.
- **Semua pool terbuka sejak awal game** (tidak ada kunci berdasarkan stage). Pool Legenda terlihat dari awal tetapi tiap tarikan butuh Tiket Legenda:

| **Pool** | **Mata Uang** | **Isi** |
| --- | --- | --- |
| Pool Standar | Ticket atau Gem | Karakter Common–Epic semua elemen (Common 40%, Uncommon 30%, Rare 20%, Epic 10%) |
| Pool Elemen | Ticket atau Gem | Karakter fokus per elemen, tanpa Legend |
| Pool Legenda | Tiket Legenda | Aurelia (Cahaya) dan Nyx (Dark) ditambah hadiah selingan |
| Pool Spesial | Sesuai cerita/event [DRAFT] | Karakter tema cerita [DRAFT] |

Hasil tiap tarikan di Pool Legenda berupa hero Legend atau hadiah selingan (angka dan jumlah hadiah di JSON):

| **Hasil tarikan Pool Legenda (nilai awal)** | **Peluang** |
| --- | --- |
| Hero Legend (Aurelia atau Nyx) | 4% |
| Fragmen hero Legend | 12% |
| EXP material besar | 24% |
| Gold | 24% |
| Material gear | 16% |
| Tiket biasa | 12% |
| Gem | 8% |

- Tampilan Summon: sidebar daftar pool, kartu pity, tombol 1 kali dan 10 kali, Drop List (isi pool dan persentasenya), animasi reveal hasil, serta pill Tiket, Gem, dan Tiket Legenda di header.

### 12. Shop Harian

- 6–8 item (EXP material, Gold, tiket, fragmen) dengan harga Gold/Gem; 1 item gratis tiap hari.
- **Reset setiap hari pukul 00:00** (memakai jam perangkat, belum ada server); item yang tidak dibeli diganti baru.
- Refresh manual maksimal 3x/hari dengan biaya Gem (50 Gem per refresh) [nilai awal]. Refresh hanya mengganti item berbayar; item gratis yang sudah diklaim tetap berstatus "Sudah Diklaim" sampai reset 00:00.

### 13. Dropan Item

- Dari musuh/stage: Gold, EXP material, perlengkapan, fragmen karakter.
- Boss: peluang gear langka dan Gem saat pertama kali menang.
- Peluang drop ditampilkan di info stage.

### 14. Idle AFK

- Saat pemain offline/keluar game, reward tetap terakumulasi berdasarkan stage tertinggi yang sudah dimenangkan.
- Reward: Gold, EXP material, item acak — terkumpul di **AFK Chest**.
- Akumulasi maksimal 12 jam (bisa dinaikkan lewat progres); rate naik seiring stage yang diselesaikan.
- Klaim saat masuk kembali dengan ringkasan durasi dan hasil. Opsional: Quick Battle untuk klaim reward 2 jam (dibatasi harian). Klaim AFK Chest dihitung sebagai progres Misi Mingguan.

### 15. Kontrol, Platform & Layar Responsif

- **Platform:** Website (HTML5/WebGL) di browser desktop dan mobile browser Android/iOS, plus build Windows (PC/Laptop).
- **Desktop:** kontrol dengan klik mouse; shortcut keyboard bersifat opsional.
- **Mobile browser:** kontrol tap dan geser (swipe) untuk peta dan daftar.
- **Layout responsif:** skala UI mengikuti ukuran layar; UI, HP Bar, dan Mana Bar terbaca jelas di PC maupun HP; tombol cukup besar untuk disentuh.
- **Orientasi:** landscape sebagai tampilan utama; bila dibuka dalam posisi portrait di HP, tampil peringatan agar layar diputar ke landscape.
- **Export/Import Save Code:** cadangan penyimpanan browser — kode save bisa diekspor dan diimpor kembali (mis. saat pindah perangkat atau data browser terhapus).

### 16. Layar Hero: Daftar & Detail

- **Alur:** Hero (bar bawah) → Daftar Hero (grid) → klik kartu → Detail Hero. Tombol "← Daftar Hero" kembali ke grid; tombol « » di detail berpindah hero sesuai filter dan urutan yang aktif. Filter, urutan, dan posisi scroll tetap saat kembali ke grid.
- **Daftar Hero:** header (← Lobby, judul, penghitung dimiliki/total, resource pills); dua tab **List** (hero yang dimiliki) dan **Gallery** (semua hero; yang belum dimiliki tampil siluet gelap berlabel "Belum dimiliki" dan tidak bisa dibuka); rail filter elemen di kiri (Semua + 7 elemen); filter Role dan Rarity; urutan (Rarity sebagai default, Power, Level, Elemen).
- **Kartu hero:** bingkai dan latar sesuai rarity (Epic berpendar ungu, Legend berpendar emas dengan kilau halus), ikon elemen dan role, potret (placeholder siluet + lambang elemen; disiapkan sebagai wadah drop-in lewat hero.artworkUrl agar art asli tinggal dipasang), baris bintang 1–5, nama dan level, serta lencana TIM dengan posisi formasi bila hero ada di tim.
- **Detail Hero:** panggung hero dengan alas elemen berpendar dan siluet placeholder; header nama, role, elemen, dan level; bar Power dengan status formasi; empat lencana stat (HP, ATK, DEF, SPD); dock empat skill (Ultimate, skill, pasif) dengan tooltip; tombol Pasang/Atur Formasi dan Upgrade; tab Heroes dan Formasi (Formasi Tim: Depan 2 · Belakang 3 beserta daftar hero berfilter). Warna aksen layar ini mengikuti warna rarity hero yang dipilih.
- **Hero awal (14):**

| **Hero** | **Elemen** | **Role** | **Rarity** |
| --- | --- | --- | --- |
| Aurelia | Cahaya | Vanguard | Legend |
| Nyx | Dark | Reaper | Legend |
| Pyra | Api | Deadeye | Epic |
| Terra | Tanah | Vanguard | Epic |
| Zeph | Listrik | Reaper | Epic |
| Nereia | Air | Support | Epic |
| Kaelen | Api | Warden | Rare |
| Liora | Daun | Support | Rare |
| Seraph | Cahaya | Support | Rare |
| Vexis | Daun | Reaper | Uncommon |
| Corin | Air | Vanguard | Uncommon |
| Malakor | Dark | Deadeye | Uncommon |
| Bram | Tanah | Warden | Common |
| Voltia | Listrik | Deadeye | Common |

### 17. Event: Gerhana di Ujung Waktu

- **Kerangka:** event terbatas waktu yang datanya ada di events.json (id, nama, deskripsi, tema, tanggal mulai dan selesai, tab konten). Status belum mulai / aktif / selesai dengan hitung mundur. Event baru cukup menambah data, tanpa mengubah kode. Event pertama: "Gerhana di Ujung Waktu" (eclipse-01), 15 Des 2026 – 31 Jan 2027, bertema Cahaya dan Dark (selaras dengan kombo Eclipse).
- **Layar Event:** ← Lobby; resource pills (Gold, Gem, Tiket, Tiket Legenda, Token Gerhana); sidebar daftar event (aktif di atas, selesai diredupkan berlabel "Selesai"); banner (placeholder, siap diganti lewat bannerUrl); hitung mundur; tombol "Summon Legenda"; empat tab: Menara, Toko, Misi, Login.
- **Menara:**
  - 250 lantai yang dimainkan berurutan. Lantai dibangkitkan dari rumus (parameter di eventTower.json), Power musuh naik tiap lantai dengan kurva yang makin curam; lantai 250 jauh di atas Power tim maksimal yang realistis, jadi lantai tinggi sengaja menjadi tembok.
  - Boss tiap kelipatan 10 lantai; lantai 250 adalah boss final. Musuh bertema Cahaya dan Dark, sesekali elemen lain agar counter terpakai; susunan musuh sama untuk lantai yang sama.
  - Reward hanya pada clear pertama: Token Gerhana (10 per lantai, 30 per lantai boss). Milestone tiap kelipatan 25 lantai: 2 Tiket Legenda + Gem. Mengulang lantai tidak memberi reward; kalah tidak menghilangkan progres dan boleh dicoba lagi tanpa biaya [nilai awal].
  - Tampilan: lantai berikutnya dengan pratinjau 5 musuh, Power musuh vs Power Tim (peringatan "Tidak Disarankan" bila kurang), daftar lantai di sekitar posisi sekarang, lompat 10 lantai, "Lantai tertinggi N / 250", dan status "Menara Selesai". Menara hanya bisa dimainkan saat event aktif.
- **Toko Event:** Token Gerhana ditukar dengan hadiah (tabel di bawah). Toko tetap bisa dipakai 3 hari setelah event berakhir (masa grace) lalu terkunci; token yang tersisa tetap tersimpan.

| **Item Toko Event (nilai awal)** | **Harga (Token Gerhana)** | **Batas beli** |
| --- | --- | --- |
| Tiket Legenda x1 | 100 | 10 |
| Fragmen Aurelia x10 | 60 | 10 |
| Fragmen Nyx x10 | 60 | 10 |
| EXP material besar x5 | 30 | 20 |
| Material gear x5 | 30 | 20 |
| Gem x100 | 50 | 10 |
| Gold x5000 | 20 | 20 |
| Tiket biasa x1 | 25 | 10 |

- **Misi Event:** progres hanya tercatat saat event aktif; klaim manual atau "Klaim Semua"; misi yang sudah selesai tetap bisa diklaim selama masa grace.
  - Harian (reset 00:00, 15 Token Gerhana per misi): menang 3 battle di Menara, Summon 5x di pool mana pun, upgrade hero 3x, menang 3 battle di Campaign.
  - Sepanjang event: menang 30 battle di Menara (60 token); menang 100 battle di Menara (150 token + 100 Gem); Summon 30x (100 token + 2 Tiket biasa); Summon 10x di Pool Legenda (50 token + 1 Tiket Legenda); upgrade hero 20x (60 token); menang 30 battle di Campaign (60 token).
- **Login Harian 7 hari:** satu klaim per hari kalender; urutan hadiah lanjut dari klaim terakhir (melewatkan hari tidak mengulang dari hari 1); hari ke-7 berhadiah Tiket Legenda.

| **Hari** | **Hadiah login (nilai awal)** |
| --- | --- |
| 1 | 20 Token Gerhana + 2000 Gold |
| 2 | 5 EXP material besar |
| 3 | 100 Gem |
| 4 | 30 Token Gerhana + 5 Material gear |
| 5 | 2 Tiket biasa |
| 6 | 10 Fragmen Aurelia + 10 Fragmen Nyx |
| 7 | 1 Tiket Legenda + 50 Token Gerhana |

### 18. Misi Mingguan & Hadiah Chapter

- **Misi Mingguan** (tidak bergantung event; reset Senin 00:00): menang 20 battle di Campaign (5000 Gold); Summon 10x di pool mana pun (1 Tiket biasa); upgrade hero 10x (5 EXP material besar); klaim AFK Chest 5x (50 Gem); bonus menyelesaikan semua misi: 1 Tiket Legenda + 100 Gem [nilai awal].
- **Hadiah selesai chapter** (sekali seumur game, diklaim manual di layar Campaign setelah boss stage 10 chapter itu dikalahkan): Chapter 1 = 1 Tiket Legenda + 100 Gem; Chapter 2 = 1 Tiket Legenda + 150 Gem; Chapter 3 = 2 Tiket Legenda + 300 Gem [nilai awal].
- Sumber Tiket Legenda di luar event sengaja kecil agar event tetap menjadi sumber utama, tetapi pemain tidak macet total di antara event.

### 19. Alat Development

- Tombol DEV hanya muncul di mode development dan tidak ada di build produksi: tambah Tiket Legenda, geser waktu event (+1 hari, reset waktu), loncat ke lantai Menara, tambah Token Gerhana, selesaikan semua misi (event dan mingguan), dan reset klaim login. [perlu dicocokkan dengan kode]

# Art

| 🖌️  Artstyle: 2D — gaya spesifik (PixelArt / Cartoon / dll.) [BELUM DITENTUKAN] |
| --- |

## Aesthetic

Penjelasan rinci estetika (lingkungan, karakter, animasi): **[DRAFT / BELUM FINAL - AKAN DIISI MENYUSUL]**. Kebutuhan dari desain: ikon elemen yang jelas, warna rarity (abu-abu, hijau, biru, ungu, emas), animasi Ultimate yang berbeda, ikon potret yang menyala/berkedip saat Ultimate siap, dan HP/Mana Bar yang terbaca jelas, termasuk di layar HP. Latar lobby: kota fantasi dan sungai bergaya flat-shaded 2D yang sederhana.

Gaya UI saat ini: dark-fantasy dengan palet midnight-navy dan slate-blue, aksen emas/amber, border logam 1px, dan pencahayaan radial lembut. Seluruh art hero dan banner event masih placeholder (siluet + lambang elemen dan gradien), disiapkan sebagai wadah drop-in (hero.artworkUrl, bannerUrl) agar art asli bisa dipasang tanpa mengubah layout.

Bahasa antarmuka saat ini campuran Indonesia dan Inggris (mis. layar Summon berlabel Inggris). Keputusan bahasa UI: [BELUM DITENTUKAN].

## Sound Design

Efek suara dan musik (BGM lobby, battle, boss, ending): **[DRAFT / BELUM FINAL - AKAN DIISI MENYUSUL]**.

## Moodboard

Papan gambar yang menggambarkan estetika dan perasaan yang ingin dihadirkan. **[AKAN DIISI MENYUSUL]**

| Tambahkan gambar | Tambahkan gambar | Tambahkan gambar |
| --- | --- | --- |
| Tambahkan gambar | Tambahkan gambar | Tambahkan gambar |

# Milestones

| **Milestone** | **Estimated Time** |
| --- | --- |
| Milestone #1 — Prototipe battle otomatis (HP/Mana, Manual Ultimate, elemen) | [usulan awal] 2 Weeks — Status: selesai |
| Milestone #2 — Lobby, Campaign, upgrade karakter & Power | [usulan awal] 4 Weeks — Status: selesai |
| Milestone #3 — Gacha, Shop Harian, Idle AFK | [usulan awal] 3 Weeks — Status: selesai |
| Milestone #3b — Pool Legenda, Tiket Legenda, Event Gerhana (Menara, Toko, Misi, Login), Misi Mingguan, dan Daftar Hero grid | [tambahan] — Status: selesai di branch event-system, menunggu merge ke main |
| Milestone #4 — Build & uji Website (desktop + mobile browser) dan Windows | [usulan awal] 2 Weeks — Status: sebagian (build web dan installer Windows jadi; uji di mobile browser belum) [perlu dicek] |
| Milestone #5 — Cerita, dialog boss, epilog & ending | [akan diisi menyusul] — Status: belum dimulai |

# Riwayat Perubahan

Catat tiap pembaruan GDD dengan tiga daftar: Ditambah, Diubah, Dihapus. Entri terbaru di paling atas.

## v0.2 — 15 Desember 2026 (semua perubahan sejak prompt pertama)

- **Ditambah**
  - Bagian Technologies diisi: TypeScript, Vite, Phaser 3, Vitest, Electron + electron-builder, data JSON, localStorage + Save Code, dan jam perangkat sebagai sumber waktu.
  - Mekanik 16 (Layar Hero: Daftar grid dan Detail, termasuk tabel 14 hero awal), 17 (Event Gerhana di Ujung Waktu: Menara 250 lantai, Toko, Misi, Login), 18 (Misi Mingguan dan Hadiah Chapter), 19 (Alat Development).
  - Mata uang baru: Tiket Legenda dan Token Gerhana. Pool Legenda: tabel hasil tarikan, pity 30, hero belum dimiliki dijamin lebih dulu.
  - Loop mingguan dan loop event; baris Event dan Misi di Submenu Bawah; catatan gaya UI dan bahasa UI di Art; status di Milestones; Milestone #3b.
- **Diubah**
  - Gacha: semua pool terbuka; Pool Standar Epic 8% → 10% dan Legend 2% → 0%; pity per pool; Pool Legenda memakai Tiket Legenda; lokasi gacha menjadi City → Summon.
  - Shop Harian: reset memakai jam perangkat (sebelumnya "waktu server"); refresh 50 Gem hanya mengganti item berbayar; item gratis tetap "Sudah Diklaim" sampai reset 00:00.
  - Lobby: tombol Event dan Misi aktif beserta titik merahnya; Tiket Legenda dan Token Gerhana tampil di Summon dan Event; bar bawah tampil konsisten dan Battle hanya lewat Campaign/Menara.
  - Submenu Bawah (Campaign, City, Hero), tabel Rarity, tabel Mata Uang, Project Description, dan Gameplay Mechanics Brief disesuaikan.
- **Dihapus**
  - Syarat buka bertahap pool gacha (Pool Elemen setelah Chapter 1, Pool Legenda setelah boss Chapter 3).
  - Hero Legend di Pool Standar (2%) dan pity Legend 80 di Pool Standar/Elemen.
  - Teks "[BELUM DITENTUKAN]" untuk engine dan bahasa di Technologies.
- **Perlu dicek (perubahan dari anggota tim yang belum terdokumentasi)**
  - AFK Chest 4 fase, label antarmuka berbahasa Inggris, ikon HD, profil pemain, animasi reveal gacha, upgrade Max hero, dan navbar persisten: rincian belum ditulis di GDD.

## v0.1 — GDD awal

Versi pertama: konsep, mekanik inti (elemen, kombo, role, rarity, battle, gacha bertahap, Shop Harian, AFK), dan kerangka cerita [DRAFT].

