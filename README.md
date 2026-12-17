# CyberRoute: The Network Architect

Game edukasi interaktif berbasis web (HTML5, CSS3, dan Vanilla JavaScript) untuk mata kuliah **Pengembangan Alat Permainan Edukatif (PAPE)** — Pendidikan Teknik Informatika dan Komputer (PTIK), FPMIPA Universitas Pendidikan Indonesia.

Memadukan eksplorasi **2D Top-Down RPG** (berjalan keliling peta, berinteraksi dengan NPC, dan cerita) dengan **Kanvas Simulasi Blueprint Jaringan** untuk mempelajari 4 topologi dasar: **Star, Bus, Mesh, dan Hybrid**.

---

## Fitur Utama

1. **Mode Eksplorasi & Story 2D RPG (`WASD` + `E`)**
   * Berjalan mengelilingi **Markas Pusat Dr. Byte** dan 4 gedung misi (*Kantor Kelurahan, Pabrik Otomasi, Kantor Bank, Rumah Sakit Terpadu*) bersama drone pendamping **Data-Bot**.
   * Interaksi dialog dengan NPC tiap instansi, Papan Peringkat Kelas, Lemari Lencana, dan Meja Terminal Jaringan.
2. **Simulasi Blueprint Jaringan Berjenjang (Level 1–4 + Sandbox)**
   * **Level 1 — Kantor Kelurahan (Topologi Star | 35m):** Memahami *Fault Isolation* dan menguji bahaya *Single Point of Failure (SPOF)* pada Switch Pusat.
   * **Level 2 — Pabrik Otomasi (Topologi Bus | 25m):** Memasang jalur *backbone*, Terminator $50\Omega$, dan melacak kabel putus menggunakan **Alat Tester Binary Search** interaktif.
   * **Level 3 — Kantor Bank (Topologi Partial Mesh | 50m):** Memahami efisiensi anggaran dibanding *Full Mesh* dan melihat **Dynamic Failover** otomatis saat jalur utama terputus.
   * **Level 4 — Rumah Sakit Terpadu (Topologi Hybrid | 120m | 60 Detik):** Menggabungkan sektor Loket (Star), Rawat Inap (Bus), dan Server ICU (Mesh) dalam skenario darurat 60 detik menghadapi gangguan ganda.
   * **Mode Bebas (Sandbox):** Terbuka setelah menamatkan Level 4 untuk bereksperimen menambah perangkat dan memutus kabel sesuka hati.
3. **Evaluasi & Pedagogi Lengkap**
   * Penilaian 1–3 Bintang (Fungsionalitas, Efisiensi Anggaran $\ge 15\%$, Ketahanan *Zero Packet Drop*).
   * Sistem Kenaikan Pangkat (*Teknisi Magang $\to$ Master Arsitek Jaringan*), 6 Lencana Prestasi, dan Papan Peringkat Digital (`localStorage`).
   * Kartu Refleksi **LKPD** di setiap akhir level (serta 4 pertanyaan refleksi lengkap di akhir Level 4).
   * **Sertifikat Kelulusan Digital** bertuliskan nama siswa yang dapat diunduh sebagai gambar PNG atau dicetak.

---

## Kontrol Permainan

### Mode Eksplorasi RPG
* **`W` `A` `S` `D` / Tombol Panah:** Berjalan ke 4 arah.
* **`E` / `Spasi`:** Berbicara dengan NPC, membuka pintu portal, memeriksa papan skor/lencana, dan mengakses Meja Terminal Jaringan.
* **`Esc`:** Menutup dialog atau kembali ke Menu Utama.

### Mode Kanvas Blueprint
* **Klik Kiri & Seret** *(atau Klik Node A lalu Klik Node B)*: Menarik kabel antar-perangkat (*snap-to-port* otomatis).
* **Klik Kanan pada Kabel** *(atau gunakan tombol `✂️ Hapus`)*: Menghapus segmen kabel.
* **Alat Tester (Level 2):** Klik tombol `🔍 Alat Tester`, lalu klik titik `T-Tap` (`T1–T6`) dari tengah untuk melacak lokasi putus secara *Binary Search*.

---

## Cara Menjalankan di Komputer Lokal

Karena seluruh aset visual (`sprites.js`) dan audio (`audio.js`) dibuat secara prosedural tanpa dependensi eksternal, game ini bisa dijalankan dengan sangat mudah:

1. Buka folder `cyberroute/`.
2. Klik dua kali file `index.html` untuk membukanya langsung di Google Chrome, Microsoft Edge, atau Mozilla Firefox — **atau** jalankan melalui server lokal (seperti ekstensi *Live Server* di VS Code).

---

## Panduan Deploy ke Vercel

Proyek ini sudah dilengkapi berkas `vercel.json` sehingga siap di-online-kan gratis ke Vercel:

1. Pastikan folder `cyberroute/` sudah di-push ke repositori GitHub (atau gunakan Vercel CLI).
2. Jika menggunakan **Vercel CLI**, jalankan perintah di dalam folder `cyberroute/`:
   ```bash
   npx vercel --prod
   ```
3. Jika melalui **Dashboard Vercel (GitHub)**: pilih *Import Project*, arahkan *Root Directory* ke `cyberroute`, kosongkan *Build Command*, biarkan *Output Directory* default (`.`), lalu klik **Deploy**.

### Mengaktifkan Database Papan Peringkat Permanen (Opsional & Gratis)
Secara bawaan, progres & lencana tiap siswa tersimpan di `localStorage` masing-masing browser dan disinkronkan ke `/api/leaderboard`. Agar skor **Papan Peringkat** permanen di seluruh perangkat siswa:
1. Di Dashboard Vercel proyekmu, buka tab **Storage** (atau **Marketplace**) → tambahkan **Upstash Redis** / **Vercel KV** (paket gratis).
2. Sambungkan ke proyek Vercel sehingga environment variable `KV_REST_API_URL` & `KV_REST_API_TOKEN` (atau `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`) otomatis terpasang, lalu **Redeploy**.
