/**
 * Levels & Maps — Data 5 Peta Dunia 2D RPG (Hub + 4 Gedung Misi) + Metadata Kurikulum & Lencana
 * Mengikuti 100% Teks GDD Final CyberRoute: The Network Architect.
 */
window.GAME_DATA = {
  RANKS: [
    'Teknisi Magang',
    'Teknisi Junior',
    'Teknisi Senior',
    'Arsitek Jaringan',
    'Master Arsitek Jaringan'
  ],

  BADGES: [
    {
      id: 'first_star',
      icon: '⭐',
      name: 'Langkah Awal Arsitek',
      desc: 'Berhasil menyelesaikan misi pertama di Kantor Kelurahan (Topologi Star).'
    },
    {
      id: 'signal_hunter',
      icon: '🔍',
      name: 'Pelacak Sinyal Handal',
      desc: 'Menemukan titik kabel putus menggunakan Alat Tester Binary Search di Pabrik.'
    },
    {
      id: 'budget_saver',
      icon: '💰',
      name: 'Lencana Hemat Kabel',
      desc: 'Menyelesaikan misi dengan sisa anggaran kabel minimal 15% dari batas kuota.'
    },
    {
      id: 'zero_drop',
      icon: '🛡️',
      name: 'Anti Putus Data',
      desc: 'Berhasil mengalihkan jalur data otomatis (Failover) di Kantor Bank tanpa data hilang.'
    },
    {
      id: 'emergency_hero',
      icon: '⚡',
      name: 'Lencana Tanggap Darurat',
      desc: 'Menyelamatkan jaringan Rumah Sakit Terpadu sebelum batas waktu 45 detik habis.'
    },
    {
      id: 'master_architect',
      icon: '🏆',
      name: 'Master Arsitek Jaringan',
      desc: 'Menuntaskan seluruh misi utama (Misi 1–4) dan membuka Lab Bebas (Sandbox).'
    }
  ],

  LKPD_FINAL_QUESTIONS: [
    '1. Mengapa Topologi Star aman saat satu kabel komputer putus, tetapi sangat rentan terhadap Single Point of Failure (SPOF)?',
    '2. Mengapa Topologi Bus paling hemat kabel, namun satu titik kabel putus dapat melumpuhkan banyak stasiun di belakangnya?',
    '3. Mengapa Partial Mesh lebih masuk akal dibandingkan Full Mesh untuk anggaran kabel yang terbatas?',
    '4. Jika kamu merancang jaringan rumah sakit sungguhan, kombinasi topologi apa yang paling tepat dan mengapa?'
  ],

  LEVEL_META: {
    1: {
      id: 1,
      badge: 'MISI 1',
      title: 'MISI 1: TOPOLOGI STAR (KANTOR KELURAHAN)',
      mission: 'Hubungkan 5 komputer loket ke 1 Switch Pusat (Batas: 35m)',
      topologyName: 'Star (Bintang)',
      budget: 35,
      timer: 0,
      hasTester: false,
      principle: 'Setiap klien terhubung ke Switch pusat. Putusnya 1 kabel cabang tidak mengganggu klien lainnya (Fault Isolation).',
      warning: 'Waspadai Single Point of Failure (SPOF): jika Switch pusat mati, seluruh klien ikut terputus!',
      hints: [
        'Tarik kabel dari masing-masing PC Klien (1 sampai 5) menuju Switch Pusat di tengah.',
        'Jangan menghubungkan antar-PC secara langsung. Fokuskan semua kabel ke Switch Pusat agar berbentuk bintang.',
        'Setelah berhasil kirim paket dan Klien 2 putus, klik tombol "Simulasi Switch Mati" untuk membuktikan SPOF.'
      ],
      lkpd: [
        '1. Apa yang terjadi pada Klien 1, 3, 4, dan 5 ketika kabel Klien 2 terputus?',
        '2. Mengapa seluruh komputer langsung mati ketika Switch Pusat dimatikan?'
      ]
    },
    2: {
      id: 2,
      badge: 'MISI 2',
      title: 'MISI 2: TOPOLOGI BUS (PABRIK OTOMASI)',
      mission: 'Hubungkan 6 mesin berderet ke jalur Backbone + Terminator 50Ω (Batas: 25m)',
      topologyName: 'Bus (Linier)',
      budget: 25,
      timer: 0,
      hasTester: true,
      principle: 'Menggunakan 1 kabel lurus utama (backbone) yang hemat biaya, dilengkapi Terminator 50Ω di kedua ujung agar sinyal tidak memantul.',
      warning: 'Jika kabel utama putus di tengah, seluruh stasiun setelah titik putus tidak menerima sinyal!',
      hints: [
        'Pasang kabel lurus menyambungkan titik T1 -> T2 -> T3 -> T4 -> T5 -> T6, lalu pasang juga kabel ke kedua Terminator 50Ω di ujung kiri & kanan.',
        'Saat kabel putus di tengah, aktifkan mode "Alat Tester" dan uji titik tengah (T3 atau T4) terlebih dahulu (Binary Search) untuk mempersempit pencarian.',
        'Setelah menemukan dua titik bersebelahan (Hijau dan Merah), klik segmen kabel putus yang berkedip kuning-merah untuk menggantinya dengan kabel baru!'
      ],
      lkpd: [
        '1. Mengapa kabel pada Topologi Bus jauh lebih hemat dibanding Topologi Star?',
        '2. Bagaimana cara kerja pencarian biner (uji dari titik tengah) membantumu menemukan kabel putus lebih cepat?'
      ]
    },
    3: {
      id: 3,
      badge: 'MISI 3',
      title: 'MISI 3: TOPOLOGI MESH (KANTOR BANK)',
      mission: 'Fase 1: Hubungkan Full Mesh (10 kabel), lalu pangkas jadi Partial Mesh (Maks: 50m)',
      topologyName: 'Full Mesh -> Partial Mesh',
      budget: 50,
      timer: 0,
      hasTester: false,
      principle: 'Full Mesh menghubungkan setiap server langsung ke semua server lain (paling kebal putus, tapi boros kabel). Partial Mesh memilih jalur cadangan terpenting agar tetap tahan putus dengan biaya jauh lebih hemat.',
      warning: 'Full Mesh membutuhkan 10 kabel (~85m) untuk 5 server. Saat anggaran dipangkas ke 50m, rancang Partial Mesh yang efisien!',
      hints: [
        'Jangan sambungkan semua server ke semua server lagi karena anggaran kini dibatasi 50m.',
        'Cukup beri minimal 2 kabel di tiap server (misalnya membentuk jalur melingkar Node 1 -> 2 -> 3 -> 5 -> 4 -> 1) agar hemat dan tetap punya rute cadangan!',
        'Saat jalur utama putus di tengah transmisi, router akan otomatis membelokkan Data-Bot lewat jalur cadangan!'
      ],
      lkpd: [
        '1. Mengapa Full Mesh tidak dipilih pada proyek dengan anggaran 50 meter ini?',
        '2. Bagaimana mekanisme Dynamic Failover menjaga transaksi perbankan agar tetap Zero Packet Drop?'
      ]
    },
    4: {
      id: 4,
      badge: 'MISI 4',
      title: 'MISI 4: TOPOLOGI HYBRID (RSUD TERPADU)',
      mission: 'Gabungkan Loket (Star), Rawat Inap (Bus), & Operasi/ICU (Mesh) sebelum 45 detik!',
      topologyName: 'Hybrid (Gabungan)',
      budget: 120,
      timer: 45,
      hasTester: false,
      principle: 'Menggabungkan kekuatan Star, Bus, dan Mesh sesuai kebutuhan tiap departemen rumah sakit dengan jalur cadangan antargedung.',
      warning: 'Waspada gangguan ganda pada jalur utama antargedung! Pastikan ada jalur cadangan dari Loket menuju Server ICU.',
      hints: [
        'Selesaikan koneksi internal: Loket (Star ke Switch Loket), Rawat Inap (Bus lurus), dan Server ICU (Mesh).',
        'Hubungkan jalur utama atas (Loket -> Server ICU) DAN jalur cadangan bawah (Loket -> Rawat Inap -> Server ICU) sebelum 45 detik habis.',
        'Saat gangguan ganda memutus jalur utama atas, Data-Bot otomatis melesat melewati jalur cadangan bawah menuju ICU!'
      ],
      lkpd: [
        '1. Mengapa rumah sakit membutuhkan topologi Hybrid alih-alih hanya satu jenis topologi saja?',
        '2. Jelaskan bagaimana jalur cadangan menyelamatkan pengiriman data rekam medis saat terjadi gangguan ganda!'
      ]
    },
    sandbox: {
      id: 'sandbox',
      badge: 'LAB',
      title: 'LAB BEBAS: EKSPERIMEN TOPOLOGI JARINGAN',
      mission: 'Pilih Template (Star/Bus/Mesh/Hybrid) atau rancang sendiri, simulasi putus kabel, & uji kirim paket!',
      topologyName: 'Eksperimen Bebas',
      budget: 999,
      timer: 0,
      hasTester: false,
      principle: 'Area eksperimen mandiri untuk mencoba, memodifikasi, dan menguji langsung perilaku Star, Bus, Mesh, maupun Hybrid tanpa batas anggaran.',
      warning: 'Gunakan alat [⚡ Putus Kabel] di bar bawah untuk mensimulasikan gangguan kabel dan lihat apakah Data-Bot tetap menemukan rute!',
      hints: [
        'Klik tombol Template (⭐ Star, 📏 Bus, 🕸️ Mesh, 🏥 Hybrid) di atas kanvas untuk memuat contoh topologi siap uji!',
        'Gunakan alat di bar bawah: [🔌 Pasang Kabel], [✂️ Hapus], [✋ Geser] untuk merapikan perangkat, dan [⚡ Putus Kabel] untuk uji gangguan.',
        'Klik [🚀 UJI KIRIM PAKET] untuk melihat Data-Bot meluncur dari node ASAL menuju node TUJUAN lewat rute terpendek!'
      ],
      lkpd: []
    }
  },

  // 5 Peta 20x11 Grid (Tile = 64px => 1280x704)
  RPG_MAPS: {
    hub: {
      id: 'hub',
      name: 'PLAZA CYBERCITY & MARKAS DR. BYTE',
      theme: 'hub',
      spawn: { x: 15.5, y: 14.5 },
      grid: [
        '################################',
        '#..............................#',
        '#.WWWWWW.WWWWWW..WWWWWW.WWWWWW.#',
        '#.WWWWWW.WWWWWW..WWWWWW.WWWWWW.#',
        '#.WWWPWW.WWWPWW..WWWPWW.WWWPWW.#',
        '#N......N......N.......N......N#',
        '#RRRR=RRRRRR=RR==RRR=RRRRRR=RRR#',
        '#RRRR=RRRRRR=RR==RRR=RRRRRR=RRR#',
        '#.N.....G..............G.....N.#',
        '#..GG......................GG..#',
        '#..GG....#####....#####....GG..#',
        '#........#..B......L..#........#',
        '#.G......#............#......G.#',
        '#.G......#......T.....#......G.#',
        '#........#............#........#',
        '#..N.....#S..........S#.....N..#',
        '#..GG....#.....P......#....GG..#',
        '#..GG....##############....GG..#',
        '#..............................#',
        '################################'
      ],
      signs: [
        { gx: 4.5, gy: 1.5, text: 'KANTOR KELURAHAN (MISI 1)', color: '#38bdf8' },
        { gx: 11.5, gy: 1.5, text: 'PABRIK OTOMASI (MISI 2)', color: '#facc15' },
        { gx: 19.5, gy: 1.5, text: 'KANTOR BANK (MISI 3)', color: '#34d399' },
        { gx: 26.5, gy: 1.5, text: 'RSUD TERPADU (MISI 4)', color: '#f87171' },
        { gx: 15.5, gy: 10.2, text: 'MARKAS DR. BYTE', color: '#38bdf8' }
      ],
      portals: [
        { gx: 5, gy: 4, targetMap: 'map1', levelId: 1, shortLabel: 'M1', name: 'Gedung Kantor Kelurahan (Misi 1)' },
        { gx: 12, gy: 4, targetMap: 'map2', levelId: 2, shortLabel: 'M2', name: 'Gedung Pabrik Otomasi (Misi 2)' },
        { gx: 20, gy: 4, targetMap: 'map3', levelId: 3, shortLabel: 'M3', name: 'Gedung Kantor Bank (Misi 3)' },
        { gx: 27, gy: 4, targetMap: 'map4', levelId: 4, shortLabel: 'M4', name: 'Gedung RSUD Terpadu (Misi 4)' },
        { gx: 15, gy: 16, targetMap: 'sandbox', levelId: 'sandbox', shortLabel: 'LAB', name: 'Lab Bebas (Sandbox)' }
      ],
      interactables: [
        { gx: 12, gy: 11, type: 'leaderboard', prompt: 'Buka Papan Peringkat' },
        { gx: 19, gy: 11, type: 'badges', prompt: 'Buka Ruang Lencana' },
        { gx: 16, gy: 13, type: 'howto', prompt: 'Buka Panduan Bermain' }
      ],
      npcs: [
        {
          id: 'drbyte',
          name: 'Dr. Byte',
          role: 'Kepala Arsitek CyberCity',
          gx: 14,
          gy: 13,
          dir: 'right',
          dialog: [
            'Selamat datang di Markas Pusat, {NAME}! Saat ini pangkatmu adalah {RANK}.',
            'Kantor Kelurahan di utara plaza baru saja menelepon! Lima komputer loket mereka belum bisa dipakai sama sekali karena kabelnya belum terpasang.',
            'Aku sudah membuka pintu Gedung Kantor Kelurahan (Misi 1) di sebelah kiri atas plaza. Jalan ke sana dan temui Bu Lurah!'
          ]
        }
      ]
    },

    map1: {
      id: 'map1',
      name: 'KANTOR KELURAHAN (MISI 1)',
      theme: 'kelurahan',
      levelId: 1,
      spawn: { x: 12.5, y: 12 },
      grid: [
        '########################',
        '#K.DD..#...............#',
        '#......#......C........#',
        '#......#..C.......C....#',
        '#...####...............#',
        '#.............T........#',
        '#......................#',
        '#.........C.......C....#',
        '#......................#',
        '#.DDDDDD........DDDDDD.#',
        '#......................#',
        '#..QQQ............QQQ..#',
        '#.K..................K.#',
        '#...........P..........#',
        '########################'
      ],
      signs: [
        { gx: 3.5, gy: 0.4, text: 'RUANG BU LURAH', color: '#facc15' },
        { gx: 14.5, gy: 0.4, text: 'AREA LOKET (STAR)', color: '#38bdf8' },
        { gx: 12, gy: 10.2, text: 'RUANG TUNGGU WARGA', color: '#94a3b8' }
      ],
      portals: [
        { gx: 12, gy: 13, targetMap: 'hub', levelId: 0, shortLabel: 'HUB', name: 'Kembali ke Plaza' }
      ],
      interactables: [
        { gx: 14, gy: 5, type: 'terminal', levelId: 1, prompt: 'Buka Meja Terminal (Topologi Star)' }
      ],
      npcs: [
        {
          id: 'lurah',
          name: 'Bu Lurah',
          role: 'Kepala Kantor Kelurahan',
          isMainQuestNpc: true,
          gx: 4,
          gy: 2,
          dir: 'down',
          dialogBefore: [
            'Halo Teknisi {NAME}! Syukurlah kamu datang. Lima komputer loket kami belum terhubung satu sama lain.',
            'Anggaran kabel kantor hanya 35 meter. Hubungkan kelima PC ke Switch Pusat agar berbentuk Topologi Star!',
            'Sekarang kamu sudah boleh mengakses Meja Terminal Jaringan di tengah ruang loket. Silakan rancang jaringannya!'
          ],
          dialogAfter: [
            'Wah, kelima komputer loket sekarang menyala hijau dan warga bisa langsung dilayani! Terbukti satu kabel putus tidak mematikan komputer lainnya.',
            'Oh iya, Pak Mandor dari Pabrik Otomasi baru saja mengirim pesan darurat! Katanya jalur kabel pabrik terlalu boros dan butuh bantuanmu.',
            'Kembalilah ke Plaza CyberCity dan masuk ke Gedung Pabrik Otomasi (Misi 2)!'
          ]
        },
        {
          id: 'staf_loket',
          name: 'Staf Loket',
          role: 'Petugas Pelayanan Warga',
          isMainQuestNpc: false,
          gx: 16,
          gy: 5,
          dir: 'left',
          dialogBefore: [
            'Warga sudah antre panjang di ruang tunggu sejak pagi, tapi kelima komputer loket kami belum saling terhubung...',
            'Coba temui Bu Lurah di ruang kerja kiri atas dulu ya, Teknisi!'
          ],
          dialogAfter: [
            'Sekarang antrean warga di ruang tunggu jadi cepat sekali karena semua komputer sudah online! Terima kasih banyak, {NAME}!'
          ]
        }
      ]
    },

    map2: {
      id: 'map2',
      name: 'LORONG PABRIK OTOMASI (MISI 2)',
      theme: 'pabrik',
      levelId: 2,
      spawn: { x: 3.5, y: 11 },
      grid: [
        '############################',
        '#D..#..................#...#',
        '#...#..C....C....C.....#...#',
        '#YYYYYYYYYYYYYYYYYYYYYYYYYY#',
        '#..........................#',
        '#..........................#',
        '#.....VVVVVVVVVVVVVVVV.....#',
        '#........................T.#',
        '#..........................#',
        '#YYYYYYYYYYYYYYYYYYYYYYYYYY#',
        '#......C....C....C.........#',
        '#..........................#',
        '#..P.......................#',
        '############################'
      ],
      signs: [
        { gx: 2.5, gy: 0.4, text: 'POS MANDOR', color: '#facc15' },
        { gx: 14, gy: 0.4, text: 'LORONG PRODUKSI (BUS)', color: '#38bdf8' },
        { gx: 25, gy: 5.8, text: 'TERMINAL BUS', color: '#facc15' }
      ],
      portals: [
        { gx: 3, gy: 12, targetMap: 'hub', levelId: 0, shortLabel: 'HUB', name: 'Kembali ke Plaza' }
      ],
      interactables: [
        { gx: 25, gy: 7, type: 'terminal', levelId: 2, prompt: 'Buka Meja Terminal (Topologi Bus)' }
      ],
      npcs: [
        {
          id: 'mandor',
          name: 'Pak Mandor',
          role: 'Kepala Produksi Pabrik',
          isMainQuestNpc: true,
          gx: 3,
          gy: 5,
          dir: 'right',
          dialogBefore: [
            'Aduh {NAME}, anggaran kabel pabrik lagi mepet sekali, cuma 25 meter untuk 6 mesin yang berderet panjang!',
            'Pasang jaringan hemat memakai jalur lurus (Topologi Bus) dan jangan lupa Terminator 50Ω di kedua ujungnya. Siapkan juga Alat Tester kalau nanti kabel putus!',
            'Meja Terminal sudah dibuka. Silakan langsung rancang jalurnya!'
          ],
          dialogAfter: [
            'Mantap betul! Mesin-mesin pabrik kembali menyala dan kamu sigap melacak kabel putus pakai Alat Tester.',
            'Barusan ada kabar mendadak: Kepala IT Bank CyberCity sedang panik karena kabel utama bank sering putus dan transaksi nasabah terhenti!',
            'Cepat kembali ke Plaza CyberCity dan masuk ke Gedung Kantor Bank (Misi 3)!'
          ]
        },
        {
          id: 'operator_pabrik',
          name: 'Operator Mesin',
          role: 'Teknisi Lini Produksi',
          isMainQuestNpc: false,
          gx: 20,
          gy: 8,
          dir: 'left',
          dialogBefore: [
            'Seluruh lini produksi berhenti total karena 6 mesin di lorong ini belum tersambung, padahal anggaran kabel sangat tipis.',
            'Coba temui Pak Mandor di sebelah kiri dulu untuk menerima instruksi pemasangan!'
          ],
          dialogAfter: [
            'Mesin-mesin kembali berputar normal! Pekerjaan yang rapi, {NAME}!'
          ]
        }
      ]
    },

    map3: {
      id: 'map3',
      name: 'RUANG SERVER BANK (MISI 3)',
      theme: 'bank',
      levelId: 3,
      spawn: { x: 11.5, y: 13 },
      grid: [
        '########################',
        '#K....................K#',
        '#...S..............S...#',
        '#......................#',
        '#..........T...........#',
        '#.....S..........S.....#',
        '#..........S...........#',
        '#......................#',
        '##########....##########',
        '#K....................K#',
        '#..QQQ............QQQ..#',
        '#......................#',
        '#...DDDD........DDDD...#',
        '#......................#',
        '#..........P...........#',
        '########################'
      ],
      signs: [
        { gx: 11.5, gy: 0.4, text: 'RUANG SERVER UTAMA (MESH)', color: '#facc15' },
        { gx: 11.5, gy: 8.4, text: 'LOBI KEAMANAN BANK', color: '#38bdf8' }
      ],
      portals: [
        { gx: 11, gy: 14, targetMap: 'hub', levelId: 0, shortLabel: 'HUB', name: 'Kembali ke Plaza' }
      ],
      interactables: [
        { gx: 11, gy: 4, type: 'terminal', levelId: 3, prompt: 'Buka Meja Terminal (Topologi Mesh)' }
      ],
      npcs: [
        {
          id: 'bank',
          name: 'Kepala IT Bank',
          role: 'Manajer Infrastruktur Bank',
          isMainQuestNpc: true,
          gx: 8,
          gy: 4,
          dir: 'right',
          dialogBefore: [
            'Selamat datang di Ruang Server Utama, {NAME}. Kelima server transaksi kami TIDAK BOLEH mati walaupun satu jalur kabel putus (Zero Packet Drop).',
            'Untuk uji ketahanan awal, rancanglah Topologi Full Mesh terlebih dahulu di Meja Terminal di tengah ruangan—hubungkan semua 5 server satu sama lain!'
          ],
          dialogAfter: [
            'Luar biasa, {NAME}! Semua rak server kini berkedip normal dan sistem Dynamic Failover bekerja sempurna!',
            '[SIRINE DARURAT BERBUNYI] Tunggu... baru saja masuk panggilan darurat dari Dokter Kepala di RSUD Terpadu! Jaringan rumah sakit kritis!',
            'Cepat kembali ke Plaza CyberCity dan masuk ke Gedung RSUD Terpadu (Misi 4)!'
          ]
        },
        {
          id: 'sekuriti_bank',
          name: 'Petugas Keamanan',
          role: 'Keamanan Data Bank',
          isMainQuestNpc: false,
          gx: 14,
          gy: 11,
          dir: 'left',
          dialogBefore: [
            'Setiap 1 detik jaringan bank ini mati, ratusan transaksi nasabah langsung gagal!',
            'Masuklah lewat lorong tengah ke Ruang Server Utama di belakang dan temui Kepala IT Bank.'
          ],
          dialogAfter: [
            'Sistem transaksi dan keamanan data bank kini aman 100%, {NAME}!'
          ]
        }
      ]
    },

    map4: {
      id: 'map4',
      name: 'RSUD TERPADU (MISI 4)',
      theme: 'rs',
      levelId: 4,
      spawn: { x: 14, y: 15 },
      grid: [
        '############################',
        '#K..C..C.#K......K#..S...S.#',
        '#........#........#........#',
        '#.DDDDDD.#........#....T...#',
        '#..........................#',
        '#...................S......#',
        '#..QQQ...#........#........#',
        '#........#........#........#',
        '#........#........#........#',
        '####..#######..#######..####',
        '#..........................#',
        '#..H..C...H..C...H..C......#',
        '#..........................#',
        '#K........................K#',
        '#..........................#',
        '#..........................#',
        '#.............P............#',
        '############################'
      ],
      signs: [
        { gx: 4.5, gy: 0.4, text: 'LOKET PENDAFTARAN (STAR)', color: '#38bdf8' },
        { gx: 14, gy: 9.4, text: 'BANGSAL RAWAT INAP (BUS)', color: '#facc15' },
        { gx: 23, gy: 0.4, text: 'RUANG ICU / OPERASI (MESH)', color: '#f87171' }
      ],
      portals: [
        { gx: 14, gy: 16, targetMap: 'hub', levelId: 0, shortLabel: 'HUB', name: 'Kembali ke Plaza' }
      ],
      interactables: [
        { gx: 23, gy: 3, type: 'terminal', levelId: 4, prompt: 'Buka Meja Terminal (Topologi Hybrid)' }
      ],
      npcs: [
        {
          id: 'dokter',
          name: 'Dokter Kepala',
          role: 'Direktur Medis RSUD',
          isMainQuestNpc: true,
          gx: 22,
          gy: 6,
          dir: 'left',
          dialogBefore: [
            'Darurat, {NAME}! Pasien kritis di Ruang ICU membutuhkan data rekam medis dari Loket Pendaftaran dalam waktu 45 detik!',
            'Gabungkan sektor Loket (Star), Bangsal Rawat Inap (Bus), dan Server ICU (Mesh) dengan jalur cadangan antargedung di Meja Terminal!',
            'Akses Meja Terminal di Ruang ICU sekarang juga, waktunya sangat kritis!'
          ],
          dialogAfter: [
            'Data rekam medis tiba tepat waktu dan pasien berhasil diselamatkan! Seluruh layar serta server RSUD kini menyala normal.',
            'Terima kasih banyak, {NAME}! Semua fasilitas Kota CyberCity telah pulih berkat rancanganmu. Kembalilah ke Markas Dr. Byte di Plaza untuk laporan akhir!'
          ]
        },
        {
          id: 'perawat_icu',
          name: 'Perawat ICU',
          role: 'Perawat Ruang Operasi',
          isMainQuestNpc: false,
          gx: 25,
          gy: 3,
          dir: 'left',
          dialogBefore: [
            'Pasien kritis di ruang operasi sangat membutuhkan data rekam medis dari Loket Pendaftaran secepatnya!',
            'Temui Dokter Kepala di Ruang ICU ini dulu untuk menerima instruksi darurat!'
          ],
          dialogAfter: [
            'Data rekam medis masuk tepat waktu! Pasien tertangani dengan aman, terima kasih {NAME}!'
          ]
        }
      ]
    }
  },

  BLUEPRINT_LEVELS: {
    1: {
      id: 1,
      budget: 35,
      pxPerMeter: 45,
      timer: 0,
      sourceId: 'c1',
      targetId: 'c5',
      nodes: [
        { id: 'sw', label: 'Switch Pusat', type: 'switch', x: 500, y: 280 },
        { id: 'c1', label: 'Klien 1 (Asal)', type: 'pc', x: 240, y: 185 },
        { id: 'c2', label: 'Klien 2', type: 'pc', x: 240, y: 385 },
        { id: 'c3', label: 'Klien 3', type: 'pc', x: 500, y: 95 },
        { id: 'c4', label: 'Klien 4', type: 'pc', x: 760, y: 185 },
        { id: 'c5', label: 'Klien 5 (Tujuan)', type: 'pc', x: 760, y: 385 }
      ]
    },

    2: {
      id: 2,
      budget: 25,
      pxPerMeter: 92,
      timer: 0,
      sourceId: 'm1',
      targetId: 'm6',
      nodes: [
        { id: 'termL', label: 'Terminator 50Ω', type: 'terminator', x: 90, y: 280 },
        { id: 't1', label: 'T1', type: 'ttap', x: 180, y: 280 },
        { id: 't2', label: 'T2', type: 'ttap', x: 308, y: 280 },
        { id: 't3', label: 'T3', type: 'ttap', x: 436, y: 280 },
        { id: 't4', label: 'T4', type: 'ttap', x: 564, y: 280 },
        { id: 't5', label: 'T5', type: 'ttap', x: 692, y: 280 },
        { id: 't6', label: 'T6', type: 'ttap', x: 820, y: 280 },
        { id: 'termR', label: 'Terminator 50Ω', type: 'terminator', x: 910, y: 280 },
        { id: 'm1', label: 'Mesin 1 (Asal)', type: 'pc', x: 180, y: 135 },
        { id: 'm2', label: 'Mesin 2', type: 'pc', x: 308, y: 425 },
        { id: 'm3', label: 'Mesin 3', type: 'pc', x: 436, y: 135 },
        { id: 'm4', label: 'Mesin 4', type: 'pc', x: 564, y: 425 },
        { id: 'm5', label: 'Mesin 5', type: 'pc', x: 692, y: 135 },
        { id: 'm6', label: 'Mesin 6 (Tujuan)', type: 'pc', x: 820, y: 425 }
      ]
    },

    3: {
      id: 3,
      budget: 50,
      pxPerMeter: 42,
      timer: 0,
      sourceId: 'n1',
      targetId: 'n5',
      nodes: [
        { id: 'n1', label: 'Node 1 (Asal)', type: 'server', x: 210, y: 280 },
        { id: 'n2', label: 'Node 2', type: 'server', x: 400, y: 110 },
        { id: 'n3', label: 'Node 3', type: 'server', x: 640, y: 110 },
        { id: 'n4', label: 'Node 4 (Cadangan)', type: 'server', x: 500, y: 445 },
        { id: 'n5', label: 'Node 5 (Tujuan)', type: 'server', x: 790, y: 280 }
      ]
    },

    4: {
      id: 4,
      budget: 120,
      pxPerMeter: 24,
      timer: 45,
      sourceId: 'loket1',
      targetId: 'icuCore',
      nodes: [
        // Sektor Loket (Star)
        { id: 'loket1', label: 'Loket 1 (Asal)', type: 'pc', x: 105, y: 125 },
        { id: 'loket2', label: 'Loket 2', type: 'pc', x: 105, y: 275 },
        { id: 'swLoket', label: 'Switch Loket', type: 'switch', x: 245, y: 200 },
        // Jalur Utama Atas
        { id: 'dataMedis', label: 'Server Data Medis', type: 'server', x: 515, y: 110 },
        // Sektor Rawat Inap (Bus Bawah)
        { id: 'inap1', label: 'Rawat Inap 1', type: 'pc', x: 265, y: 420 },
        { id: 'inap2', label: 'Rawat Inap 2', type: 'pc', x: 455, y: 420 },
        { id: 'inap3', label: 'Rawat Inap 3', type: 'pc', x: 645, y: 420 },
        // Sektor ICU / Ruang Operasi (Mesh Kanan)
        { id: 'gwIcu', label: 'Gateway ICU', type: 'switch', x: 760, y: 265 },
        { id: 'icuCore', label: 'Server ICU (Tujuan)', type: 'server', x: 895, y: 175 },
        { id: 'icuBackup', label: 'Backup ICU', type: 'server', x: 895, y: 365 }
      ]
    },

    sandbox: {
      id: 'sandbox',
      budget: 999,
      pxPerMeter: 45,
      timer: 0,
      sourceId: null,
      targetId: null,
      nodes: [
        { id: 'sb_pc1', label: 'PC 1', type: 'pc', x: 220, y: 280 },
        { id: 'sb_sw1', label: 'Switch 1', type: 'switch', x: 500, y: 280 },
        { id: 'sb_pc2', label: 'PC 2', type: 'pc', x: 780, y: 280 }
      ]
    }
  }
};
