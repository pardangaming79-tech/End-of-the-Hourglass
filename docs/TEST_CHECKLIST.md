# Checklist Uji — End of the Hourglass

Daftar pemeriksaan untuk build produksi Web (Vite) dan Desktop Windows (Electron).

## 1. Browser Desktop (Chrome / Edge)
- [ ] Buka build web (`dist/index.html` lewat static server atau `npm run preview`).
- [ ] Resolusi `1920×1080` dan `1280×720`: kanvas terpusat (`Phaser.Scale.FIT`), tidak ada teks terpotong atau tombol tumpang tindih.
- [ ] Semua navigasi antar scene (`Lobby`, `Hero`, `Campaign`, `City`, `Gacha`, `Shop`, `Battle`) berfungsi dengan klik mouse.
- [ ] `BattleScene`: HP Bar dan Mana Bar tampil untuk semua 10 unit, Auto-Ult / Speed (`x1/x2/x3`) / Pause / Skip berfungsi, potret berkedip saat Ultimate siap dan dapat diklik.

## 2. Layar Kecil & Mobile Browser (Android Chrome / iOS Safari)
- [ ] Uji viewport kecil `800×360` (landscape mobile): HUD Lobby, bar bawah 5 menu, kartu Hero, dan panel potret Battle tetap terbaca dan tidak terpotong.
- [ ] Uji di Android Chrome dan iOS Safari melalui jaringan lokal (`vite --host` atau hosting HTTPS).
- [ ] Pastikan tidak ada scroll halaman yang mengganggu (`overflow: hidden`) dan `user-select` tidak memicu blok teks saat tap cepat.

## 3. Touch & Interaksi Sentuh
- [ ] Semua tombol utama (menu bawah, `← Lobby`, kartu stage, tombol Pull Gacha, tombol Beli/Klaim Shop, potret Ultimate) merespons tap satu kali dengan nyaman.
- [ ] Tidak ada fitur penting yang hanya bergantung pada hover mouse.

## 4. Rotasi Layar (Portrait ↔ Landscape)
- [ ] Buka game di HP dalam posisi **portrait**: overlay peringatan **"Putar Layar ke Landscape"** muncul menutupi layar.
- [ ] Putar perangkat ke **landscape**: overlay otomatis menghilang dan game dapat langsung dimainkan.

## 5. Save System & Export/Import Save Code
- [ ] Upgrade level hero / ubah formasi / selesaikan stage / klaim AFK Chest & Shop Harian → refresh halaman (`F5`) → semua progres, mata uang, status klaim gratis Shop, dan cooldown AFK Chest tetap tersimpan.
- [ ] Buka **Pengaturan → Export Save Code** → klik **Salin** → kode `EOTH1...` tersalin ke clipboard.
- [ ] Ubah 1 karakter pada Save Code lalu klik **Import** → muncul pesan error validasi checksum dan progres lama tidak tertimpa.
- [ ] Tempel Save Code yang valid (mis. dari perangkat lain) → klik **Import** → data berhasil dipulihkan.
- [ ] Klik **Reset Data** → konfirmasi dua langkah muncul → klik **Ya, Reset** → data kembali ke kondisi awal.

## 6. Build Desktop Windows (Electron)
- [ ] Jalankan `npm run electron:build` dan pastikan installer `.exe` (NSIS) terbentuk di folder `release/`.
- [ ] Instal di Windows dan jalankan aplikasi dalam kondisi offline (tanpa server Vite): seluruh aset, JSON, save `localStorage`, dan scene berjalan normal.
