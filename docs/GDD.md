# Simple GDD - End of the Hourglass

| 💡  Kumpulkan hero berelemen, susun tim, dan biarkan pertarungan otomatis berjalan sambil menguak cerita dilema waktu — RPG idle ala Mobile Legends: Adventure yang santai tapi strategis, bisa dimainkan lewat browser (desktop dan HP) maupun Windows. |
| --- |

## Overview

| Theme<br>Fantasi petualangan dengan dilema waktu (masa lalu vs masa depan). [DRAFT] | Setting<br>Dunia fantasi yang waktunya mulai retak, dihuni para hero 7 elemen. [DRAFT] | Genre<br>2D RPG / Auto-Battler / Idle, dengan gacha. |
| --- | --- | --- |

### Design Pillars

Tiga hal yang ingin dirasakan pemain.

| Pillar #1<br>**Santai & sederhana** — battle otomatis, fokus menyusun tim. | Pillar #2<br>**Strategi elemen & timing** — counter, kombo, dan Manual Ultimate menentukan kemenangan. | Pillar #3<br>**Progres terasa** — Power naik jelas tiap upgrade; cerita bernuansa waktu. |
| --- | --- | --- |

### Influences

- **Mobile Legends: Adventure (MLA)** — struktur menu (Campaign, City), battle otomatis, gacha, idle AFK.
- **Guardian Tales** — nuansa cerita dan ending dilema/twist waktu (kembali ke masa lalu atau melangkah ke masa depan).
- Influence #3 — [akan diisi menyusul]

### Project Description

Game 2D berbasis website (HTML5/WebGL) dan Windows di mana pemain membentuk tim 5 karakter dari 7 elemen (Cahaya, Dark, Api, Air, Listrik, Tanah, Daun) dengan 5 role dan 5 tingkat rarity. Pertarungan berjalan otomatis: attack biasa mengisi Mana Bar, dan saat penuh Ultimate tersimpan lalu dipicu manual oleh pemain (opsi Auto-Ult tersedia). Pemain menaklukkan stage dan boss di mode Campaign, menguatkan karakter lewat upgrade (Power bisa mencapai ratusan ribu), mengumpulkan karakter lewat gacha, memanfaatkan counter dan kombo elemen, serta mendapat reward saat offline lewat Idle AFK. Cerita berpuncak pada ending bertema waktu.

### Gameplay Mechanics Brief

- Battle tim otomatis dengan HP Bar dan Mana Bar; Mana penuh → Ultimate tersimpan, dipicu manual (opsi Auto-Ult).
- Soft-cap Power: peringatan "Tidak Disarankan" bila Power tim kurang, tetapi pemain tetap bebas masuk battle.
- Counter antar 7 elemen + Buku Kombo Elemen (bonus tim, aturan diatur developer).
- 5 role (Warden, Vanguard, Reaper, Deadeye, Support) dan 5 rarity (Common–Legend).
- Upgrade karakter yang langsung memperbarui nilai Power.
- Gacha dengan pool yang terbuka bertahap, Shop Harian, dropan item, dan Idle AFK.
- Layar responsif: mouse di desktop dan tap di mobile browser, UI/bar terbaca jelas di PC maupun HP, peringatan rotasi landscape, serta Export/Import Save Code.

## Project Scope

| Targeted Platforms<br>Website (HTML5/WebGL) — browser desktop dan mobile browser Android/iOS<br>Windows (PC/Laptop)<br>Desain responsif: mouse di desktop, sentuh/tap di mobile browser<br>Peringatan rotasi landscape di HP; Export/Import Save Code sebagai cadangan progres | Targeted Audience<br>Pemain kasual–menengah di PC dan HP<br>Suka RPG, gacha, dan game idle/auto-battler<br>Sesi singkat 5–15 menit + idle |
| --- | --- |

### Monetization Model

| 💵  Monetization Type: [BELUM DITENTUKAN] — arah awal: Free-to-Play dengan gacha (mata uang Gem / Ticket) |
| --- |

Penjelasan rinci model monetisasi **[DRAFT / BELUM FINAL - AKAN DIISI MENYUSUL]**. Yang sudah ada di desain: mata uang gacha (Gem/Ticket) terpisah dari mata uang upgrade (Gold/EXP material), sehingga progres tidak terkunci di balik gacha.

### Technologies

Game engine, bahasa pemrograman, library, serta lisensi/perangkat yang dibutuhkan: **[BELUM DITENTUKAN - AKAN DIISI MENYUSUL]**. Kebutuhan dari desain: output **HTML5/WebGL** (jalan di browser desktop dan mobile browser Android/iOS) serta build **Windows** dari basis proyek yang sama, UI responsif, battle otomatis, penyimpanan progres di browser (dengan Export/Import Save Code sebagai cadangan), dan perhitungan reward offline (AFK) yang dikonfigurasi lewat tabel data.

## Story

**[DRAFT / BELUM FINAL - AKAN DIISI MENYUSUL]**

### Player POV

Pemain mengendalikan tim hero dan memilih formasi, upgrade, serta gacha; pertarungan berjalan otomatis. Pemain berinteraksi (mouse di desktop, tap di mobile browser) lewat peta Campaign, kota (City), dan dialog cerita. [akan diisi menyusul]

### Summary

Ringkasan cerita (tujuan utama, tantangan, hadiah): dunia yang waktunya mulai retak; hero dari berbagai elemen mengejar sumber kerusakan waktu. [DRAFT / BELUM FINAL - AKAN DIISI MENYUSUL]

### In-Depth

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

## Gameplay

### Core Gameplay Loops

- **Loop utama:** buka Lobby → klaim AFK Chest → cek Power rekomendasi → main stage Campaign → dapat drop/reward → upgrade karakter (Power naik) → gacha karakter baru → tembus stage/boss yang lebih sulit.
- **Loop harian:** login → klaim AFK Chest dan item gratis Shop Harian → selesaikan misi → pakai Gold/EXP untuk upgrade.
- **Loop kegagalan:** kalah → layar Defeat dengan saran kontekstual → upgrade Power / ubah formasi & elemen / atur ulang timing Ultimate → coba lagi.

### Gameplay Mechanics Detailed

#### 1. Lobby Utama

- **Tengah:** latar kota fantasi (kastil, desa, sungai, jembatan) bergaya 2D tanpa karakter/Leader di tengah layar, dibiarkan lega agar UI di sekelilingnya terbaca jelas.
- **HUD kiri atas:** portrait pemain, level (mis. Lv.12), bar progres level, dan **Power Tim** (mis. 5328).
- **HUD kanan atas:** jumlah **Gem**, **Gold**, dan **Gacha Ticket**, masing-masing dengan tombol "+".
- **Sisi kiri:** tombol **Event** dan **AFK Chest** dengan teks bonus "+120%" (arti/nilai bonus: [akan diisi menyusul]); keduanya memakai titik merah bila ada yang bisa diklaim.
- **Sisi kanan (panel vertikal):** **Misi**, **Toko Harian**, dan **Tas** (inventori item/material/gear), masing-masing dengan titik merah bila ada hal baru (misi bisa diklaim, item gratis di Toko Harian, item baru di Tas).
- **Bar bawah:** Hero · Campaign · City · Shop · Pengaturan; menu **City** ter-highlight sebagai tab aktif saat berada di lobby.
- Tata letak landscape, responsif untuk PC dan HP (lihat mekanik 15).

#### 2. Submenu Bawah (ala MLA)

| **Menu** | **Fungsi** |
| --- | --- |
| **Campaign** | Peta stage berurutan per chapter, Boss di akhir chapter, info Power rekomendasi, dan info reward stage (tanpa rating bintang). |
| **City** | Gacha, Upgrade Karakter, Buku Kombo Elemen, Koleksi Karakter, Gear. |
| **Hero** | Daftar karakter, filter elemen/role/rarity, atur formasi tim. |
| **Shop** | Toko reguler (Gold/Gem) dan Shop Harian. |

#### 3. Elemen & Counter

- **7 elemen:** Cahaya, Dark, Api, Air, Listrik, Tanah, Daun. Filter elemen tersedia di daftar Hero dan Gacha.
- **Siklus counter:** Api → Daun → Tanah → Listrik → Air → Api (A mengalahkan B). Cahaya ⇄ Dark saling counter.
- **Efek:** meng-counter = +25% damage diberikan; di-counter = −25% damage diberikan (nilai awal, di-tuning nanti); tanpa hubungan = normal.
- **Indikator battle:** panah hijau ▲ (unggul) / merah ▼ (lemah) di atas musuh.

#### 4. Buku Kombo Elemen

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

#### 5. Role Karakter

| **Role Klasik** | **Nama di Game** | **Fungsi** |
| --- | --- | --- |
| Tank | **Warden** | HP & DEF tinggi, menahan serangan di barisan depan. |
| Fighter | **Vanguard** | Seimbang antara serangan dan daya tahan, lini depan–tengah. |
| Assassin | **Reaper** | Damage burst tinggi, menyasar musuh berHP rendah/belakang. |
| Marksman | **Deadeye** | Damage jarak jauh stabil di barisan belakang. |
| Support | **Support** | Heal, buff tim, atau debuff musuh. |

Komposisi tim: 5 slot (depan 2, belakang 3). Disarankan minimal 1 Warden dan 1 Support.

#### 6. Rarity (5 Tier)

| **Tier** | **Warna** | **Rate Gacha (awal)** | **Catatan** |
| --- | --- | --- | --- |
| Common | Abu-abu | 40% | Karakter dasar, mudah didapat. |
| Uncommon | Hijau | 30% | Stat sedikit di atas Common. |
| Rare | Biru | 20% | Skill lebih kuat. |
| Epic | Ungu | 8% | Ultimate unik. |
| Legend | Emas | 2% | Stat & skill tertinggi. |

Rarity lebih tinggi → batas level, stat dasar, dan slot perlengkapan lebih besar.

#### 7. Layar Battle & Mekanisme Ultimate

- Tim pemain vs tim musuh; **semua unit** menampilkan HP Bar dan Mana Bar. Panel potret karakter tim pemain berada di bawah layar.
- **Kontrol:** Manual Ult (default) dengan tombol toggle Auto-Ult, Speed x1/x2/x3, Pause, dan Skip (untuk stage yang pernah dimenangkan).
- **Attack biasa** berjalan otomatis dan mengisi Mana (awal: +10 per attack, +5 saat terkena hit).
- **Mana penuh (100) — Simpan & Manual Ultimate:** Energi Ultimate tim pemain tidak langsung terbuang, melainkan tersimpan (ikon potret menyala/berkedip). Pemain menekan/mengklik ikon karakter untuk memicu Ultimate di timing terbaik, mis. menahan heal Support sampai HP tim berkurang, atau menumpuk Ultimate di momen krusial. Setelah Ultimate keluar, Mana kembali ke 0.
- **Mode Auto-Ult:** bila toggle aktif, Ultimate keluar otomatis saat Mana penuh.
- **Tim musuh:** langsung mengeluarkan Ultimate otomatis saat Mana penuh.
- Target: musuh terdepan; Reaper memprioritaskan belakang/HP terendah; Support memprioritaskan sekutu berHP rendah.
- Damage dihitung dari ATK, DEF target, counter elemen, dan bonus kombo.

#### 8. Persiapan Fight, Menang, Kalah & Boss

- **Persiapan fight (soft-cap Power):** sebelum battle tampil perbandingan **Power Tim Pemain vs Power Rekomendasi Stage**.
- Bila Power tim kurang: muncul peringatan merah **"Tidak Disarankan"** (peluang menang kecil), tetapi pemain **tetap bebas masuk** dan tidak dikunci. Stage bisa ditembus lewat strategi formasi, counter/kombo elemen, dan timing Manual Ultimate.
- **Menang:** layar Victory langsung menampilkan **dropan item/reward** dan membuka **stage berikutnya** (tanpa rating bintang); tombol Lanjut / Ulangi / Kembali ke Lobby.
- **Kalah:** layar Defeat dengan **saran peningkatan kontekstual** — Upgrade Power, ubah formasi/elemen, atau atur ulang timing Ultimate.
- **Boss Stage:** di akhir tiap chapter; HP besar, mekanisme khusus (mis. perisai elemen), serta dialog pra-battle dan pasca-battle.

#### 9. Upgrade Karakter & Power

- Jalur upgrade: Level (Gold + EXP material), Skill level, Gear, Ascend (opsional).
- **Power** langsung diperbarui setiap upgrade. Rumus awal: Power = (HP × 0.2) + (ATK × 4) + (DEF × 3) + (Speed × 2) + Bonus Skill + Bonus Gear.
- Skala: Power dimulai di kisaran ratusan dan tim bisa mencapai **ratusan ribu** di progres lanjut (konstanta di-tuning saat balancing).
- Tiap stage menampilkan Power rekomendasi.

#### 10. Mata Uang

| **Kelompok** | **Mata Uang** | **Dipakai untuk** | **Didapat dari** |
| --- | --- | --- | --- |
| Upgrade | **Gold** | Naik level, gear | Battle, AFK, misi |
| Upgrade | **EXP Material** | Menambah EXP karakter | Battle, AFK, Shop Harian |
| Gacha | **Gem** | Pull gacha, item premium | Misi, chapter baru, event |
| Gacha | **Gacha Ticket** | Pull gacha (1 ticket = 1 pull) | Event, login, reward stage tertentu |

#### 11. Sistem Gacha

- Lokasi: City → Gacha. Biaya: 1 Ticket atau 300 Gem per pull; 10x pull menjamin minimal 1 Rare+.
- Pity (nilai awal): Epic dalam 10 pull, Legend dalam 80 pull.
- Karakter ganda menjadi fragmen untuk meningkatkan Ascend karakter.
- **Pool terbuka bertahap** setelah melewati stage tertentu:

| **Pool** | **Syarat Terbuka** | **Isi** |
| --- | --- | --- |
| Pool Standar | Awal game | Karakter dasar semua elemen |
| Pool Elemen | Selesaikan Chapter 1 | Karakter fokus per elemen |
| Pool Legenda | Kalahkan boss Chapter 3 | Peluang Legend lebih tinggi |
| Pool Spesial | Sesuai cerita/event | Karakter tema cerita [DRAFT] |

#### 12. Shop Harian

- 6–8 item (EXP material, Gold, tiket, fragmen) dengan harga Gold/Gem; 1 item gratis tiap hari.
- **Reset setiap hari pukul 00:00** (waktu server); item yang tidak dibeli diganti baru.
- Refresh manual maksimal 3x/hari dengan biaya Gem.

#### 13. Dropan Item

- Dari musuh/stage: Gold, EXP material, perlengkapan, fragmen karakter.
- Boss: peluang gear langka dan Gem saat pertama kali menang.
- Peluang drop ditampilkan di info stage.

#### 14. Idle AFK

- Saat pemain offline/keluar game, reward tetap terakumulasi berdasarkan stage tertinggi yang sudah dimenangkan.
- Reward: Gold, EXP material, item acak — terkumpul di **AFK Chest**.
- Akumulasi maksimal 12 jam (bisa dinaikkan lewat progres); rate naik seiring stage yang diselesaikan.
- Klaim saat masuk kembali dengan ringkasan durasi dan hasil. Opsional: Quick Battle untuk klaim reward 2 jam (dibatasi harian).

#### 15. Kontrol, Platform & Layar Responsif

- **Platform:** Website (HTML5/WebGL) di browser desktop dan mobile browser Android/iOS, plus build Windows (PC/Laptop).
- **Desktop:** kontrol dengan klik mouse; shortcut keyboard bersifat opsional.
- **Mobile browser:** kontrol tap dan geser (swipe) untuk peta dan daftar.
- **Layout responsif:** skala UI mengikuti ukuran layar; UI, HP Bar, dan Mana Bar terbaca jelas di PC maupun HP; tombol cukup besar untuk disentuh.
- **Orientasi:** landscape sebagai tampilan utama; bila dibuka dalam posisi portrait di HP, tampil peringatan agar layar diputar ke landscape.
- **Export/Import Save Code:** cadangan penyimpanan browser — kode save bisa diekspor dan diimpor kembali (mis. saat pindah perangkat atau data browser terhapus).

## Art

| 🖌️  Artstyle: 2D — gaya spesifik (PixelArt / Cartoon / dll.) [BELUM DITENTUKAN] |
| --- |

### Aesthetic

Penjelasan rinci estetika (lingkungan, karakter, animasi): **[DRAFT / BELUM FINAL - AKAN DIISI MENYUSUL]**. Kebutuhan dari desain: ikon elemen yang jelas, warna rarity (abu-abu, hijau, biru, ungu, emas), animasi Ultimate yang berbeda, ikon potret yang menyala/berkedip saat Ultimate siap, dan HP/Mana Bar yang terbaca jelas, termasuk di layar HP. Latar lobby: kota fantasi dan sungai bergaya flat-shaded 2D yang sederhana.

### Sound Design

Efek suara dan musik (BGM lobby, battle, boss, ending): **[DRAFT / BELUM FINAL - AKAN DIISI MENYUSUL]**.

### Moodboard

Papan gambar yang menggambarkan estetika dan perasaan yang ingin dihadirkan. **[AKAN DIISI MENYUSUL]**

| Tambahkan gambar | Tambahkan gambar | Tambahkan gambar |
| --- | --- | --- |
| Tambahkan gambar | Tambahkan gambar | Tambahkan gambar |

## Milestones

| **Milestone** | **Estimated Time** |
| --- | --- |
| Milestone #1 — Prototipe battle otomatis (HP/Mana, Manual Ultimate, elemen) | [usulan awal] 2 Weeks |
| Milestone #2 — Lobby, Campaign, upgrade karakter & Power | [usulan awal] 4 Weeks |
| Milestone #3 — Gacha, Shop Harian, Idle AFK | [usulan awal] 3 Weeks |
| Milestone #4 — Build & uji Website (desktop + mobile browser) dan Windows | [usulan awal] 2 Weeks |
| Milestone #5 — Cerita, dialog boss, epilog & ending | [akan diisi menyusul] |

