/**
 * UIManager — Mengelola State Progres Siswa (localStorage), Home Screen,
 * HUD RPG, Kotak Dialog Typewriter, Modal, Lencana, dan Papan Peringkat.
 */
class UIManager {
  constructor() {
    this.STORAGE_KEY = 'cyberroute_progress_v1';
    this.LB_KEY = 'cyberroute_leaderboard_v1';
    this.state = this._loadState();
    this.activeDialog = null;
    this.typeTimer = null;
    this.isTyping = false;
  }

  _defaultState() {
    return {
      playerName: '',
      unlockedLevel: 1, // 1..4, 5 berarti Sandbox terbuka
      stars: { 1: 0, 2: 0, 3: 0, 4: 0 },
      badges: [],
      rankIndex: 0,
      quest: {
        hubBriefed: false,
        talkedTo: { 1: false, 2: false, 3: false, 4: false },
        epilogueSeen: false
      }
    };
  }

  _loadState() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return this._defaultState();
      const parsed = JSON.parse(raw);
      const def = this._defaultState();
      return {
        ...def,
        ...parsed,
        quest: {
          ...def.quest,
          ...(parsed.quest || {}),
          talkedTo: { ...def.quest.talkedTo, ...((parsed.quest && parsed.quest.talkedTo) || {}) }
        }
      };
    } catch (_) {
      return this._defaultState();
    }
  }

  saveState() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.state));
    } catch (_) {
      // Abaikan error storage
    }
  }

  resetProgress(clearName = true) {
    const keepName = clearName ? '' : this.state.playerName;
    this.state = this._defaultState();
    this.state.playerName = keepName;
    this.saveState();
    this.refreshHomeUI();
    this.refreshRpgHud();
  }

  startNewGame(playerName) {
    this.state = this._defaultState();
    this.state.playerName = (playerName || '').trim();
    this.saveState();
    this.refreshHomeUI();
    this.refreshRpgHud();
  }

  hasActiveSave() {
    return Boolean(this.state.playerName && this.state.playerName.trim());
  }

  getRankName() {
    const ranks = window.GAME_DATA.RANKS;
    return ranks[Math.min(this.state.rankIndex, ranks.length - 1)];
  }

  getTotalStars() {
    const s = this.state.stars;
    return (s[1] || 0) + (s[2] || 0) + (s[3] || 0) + (s[4] || 0);
  }

  isLevelUnlocked(levelId) {
    if (!this.hasActiveSave()) return false;
    if (levelId === 'sandbox') return this.state.unlockedLevel >= 5;
    return levelId <= this.state.unlockedLevel;
  }

  isLevelCompleted(levelId) {
    if (levelId === 'sandbox') return false;
    return (this.state.stars[levelId] || 0) > 0;
  }

  completeHubBriefing() {
    this.state.quest.hubBriefed = true;
    this.saveState();
    this.refreshRpgHud(null, 'hub');
  }

  completeNpcTalk(levelId) {
    this.state.quest.talkedTo[levelId] = true;
    this.saveState();
    this.refreshRpgHud(null, `map${levelId}`);
  }

  completeEpilogue() {
    this.state.quest.epilogueSeen = true;
    this.state.rankIndex = 4;
    this.saveState();
    this._saveToLeaderboard();
    this.refreshHomeUI();
    this.refreshRpgHud(null, 'hub');
  }

  isTerminalUnlocked(levelId) {
    if (levelId === 'sandbox') return true;
    return Boolean(this.state.quest.talkedTo[levelId]) || this.isLevelCompleted(levelId);
  }

  recordLevelWin(levelId, starsEarned, newBadges = []) {
    if (levelId === 'sandbox') return;
    const prevStars = this.state.stars[levelId] || 0;
    if (starsEarned > prevStars) {
      this.state.stars[levelId] = starsEarned;
    }
    if (levelId >= this.state.unlockedLevel && levelId < 5) {
      this.state.unlockedLevel = levelId + 1;
    }
    if (levelId === 4 && this.state.unlockedLevel < 5) {
      this.state.unlockedLevel = 5;
    }
    this.state.rankIndex = Math.max(this.state.rankIndex, levelId);

    const newlyUnlocked = [];
    newBadges.forEach((b) => {
      if (!this.state.badges.includes(b)) {
        this.state.badges.push(b);
        newlyUnlocked.push(b);
      }
    });

    this.saveState();
    this._saveToLeaderboard();
    this.refreshHomeUI();
    this.refreshRpgHud();
    if (newlyUnlocked.length) {
      this.queueBadgeToasts(newlyUnlocked);
    }
  }

  getBadgeEmblemSvg(badgeId, locked = false, size = 48) {
    if (locked) {
      return `
        <svg class="badge-svg locked" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
          <polygon points="32,4 56,16 56,42 32,60 8,42 8,16" fill="#0f172a" stroke="#334155" stroke-width="3"/>
          <rect x="22" y="29" width="20" height="15" rx="3" fill="#334155"/>
          <path d="M25 29v-5a7 7 0 0 1 14 0v5" fill="none" stroke="#475569" stroke-width="3" stroke-linecap="round"/>
          <circle cx="32" cy="36" r="2.2" fill="#0f172a"/>
        </svg>
      `;
    }

    const themes = {
      first_star: {
        fill: '#172554', rim: '#facc15', accent: '#38bdf8',
        glyph: '<circle cx="32" cy="32" r="14" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="3 3"/><polygon points="32,16 36.2,25.5 46.5,26.8 39,34 40.9,44.2 32,39.2 23.1,44.2 25,34 17.5,26.8 27.8,25.5" fill="#facc15" stroke="#fef08a" stroke-width="1.5"/>'
      },
      signal_hunter: {
        fill: '#083344', rim: '#38bdf8', accent: '#34d399',
        glyph: '<circle cx="29" cy="29" r="11" fill="#0f172a" stroke="#38bdf8" stroke-width="3"/><line x1="37" y1="37" x2="46" y2="46" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/><polyline points="21,29 25,29 27,23 31,35 33,29 37,29" fill="none" stroke="#34d399" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
      },
      budget_saver: {
        fill: '#422006', rim: '#facc15', accent: '#34d399',
        glyph: '<circle cx="32" cy="32" r="14" fill="#ca8a04" stroke="#fef08a" stroke-width="2.2"/><circle cx="32" cy="32" r="9.5" fill="none" stroke="#fef08a" stroke-width="1.4" stroke-dasharray="3 2"/><path d="M27 33l3.5 3.5L38 28" fill="none" stroke="#ecfdf5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
      },
      zero_drop: {
        fill: '#064e3b', rim: '#34d399', accent: '#38bdf8',
        glyph: '<path d="M32 16l13 5v10c0 9-5.5 15.5-13 18-7.5-2.5-13-9-13-18V21l13-5z" fill="#0f766e" stroke="#6ee7b7" stroke-width="2.2"/><path d="M26 32l4.2 4.2L39 27" fill="none" stroke="#ecfdf5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
      },
      emergency_hero: {
        fill: '#450a0a', rim: '#f87171', accent: '#facc15',
        glyph: '<rect x="28" y="18" width="8" height="28" rx="2" fill="#ef4444"/><rect x="18" y="28" width="28" height="8" rx="2" fill="#ef4444"/><polygon points="34,17 25,33 32,33 29,47 40,30 33,30" fill="#facc15" stroke="#fef08a" stroke-width="1"/>'
      },
      master_architect: {
        fill: '#1e1b4b', rim: '#facc15', accent: '#38bdf8',
        glyph: '<path d="M18 41l3-15 11 8 11-8 3 15H18z" fill="#eab308" stroke="#fef08a" stroke-width="2" stroke-linejoin="round"/><rect x="18" y="42" width="28" height="5" rx="2" fill="#38bdf8"/><circle cx="21" cy="24" r="2.4" fill="#38bdf8"/><circle cx="32" cy="19" r="2.8" fill="#fef08a"/><circle cx="43" cy="24" r="2.4" fill="#38bdf8"/>'
      }
    };
    const t = themes[badgeId] || themes.first_star;
    return `
      <svg class="badge-svg" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="bg-${badgeId}-${size}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${t.fill}"/>
            <stop offset="100%" stop-color="#060b16"/>
          </linearGradient>
        </defs>
        <polygon points="32,4 56,16 56,42 32,60 8,42 8,16" fill="url(#bg-${badgeId}-${size})" stroke="${t.rim}" stroke-width="3.2"/>
        <polygon points="32,9 51,18.5 51,40 32,54.5 13,40 13,18.5" fill="none" stroke="${t.accent}" stroke-opacity="0.45" stroke-width="1.3"/>
        ${t.glyph}
      </svg>
    `;
  }

  queueBadgeToasts(badgeIds) {
    if (!this._toastQueue) this._toastQueue = [];
    badgeIds.forEach((id) => {
      if (!this._toastQueue.includes(id)) this._toastQueue.push(id);
    });
    if (!this._toastShowing) {
      this._drainBadgeQueue();
    }
  }

  _drainBadgeQueue() {
    if (!this._toastQueue || !this._toastQueue.length) {
      this._toastShowing = false;
      return;
    }
    this._toastShowing = true;
    const nextId = this._toastQueue.shift();
    this.showBadgeToast(nextId, () => {
      this._drainBadgeQueue();
    });
  }

  showBadgeToast(badgeId, onDone = null) {
    const toast = document.getElementById('badge-toast');
    const badge = window.GAME_DATA?.BADGES?.find((b) => b.id === badgeId);
    if (!toast || !badge) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    toast.classList.remove('hidden', 'closing');
    toast.innerHTML = `
      <div class="roblox-badge-emblem">
        ${this.getBadgeEmblemSvg(badge.id, false, 48)}
      </div>
      <div class="roblox-badge-copy">
        <span class="roblox-badge-eyebrow">LENCANA DIRAIH</span>
        <strong>${this._escapeHtml(badge.name)}</strong>
        <p>${this._escapeHtml(badge.desc)}</p>
      </div>
    `;
    // Restart slide-in animation setiap kali toast baru muncul
    void toast.offsetWidth;
    clearTimeout(this._toastTimer);
    clearTimeout(this._toastHideTimer);
    this._toastTimer = setTimeout(() => {
      toast.classList.add('closing');
      this._toastHideTimer = setTimeout(() => {
        toast.classList.add('hidden');
        toast.classList.remove('closing');
        if (typeof onDone === 'function') onDone();
      }, 260);
    }, 3800);
  }

  _buildMyLeaderboardEntry() {
    const name = (this.state.playerName || '').trim();
    if (!name) return null;
    const totalStars = this.getTotalStars();
    const badgesCount = this.state.badges.length;
    const score = totalStars * 250 + badgesCount * 100;
    return {
      name,
      rank: this.getRankName(),
      stars: totalStars,
      badges: badgesCount,
      score
    };
  }

  _mergeLeaderboardEntries(localList, remoteList) {
    const byName = new Map();
    const put = (row) => {
      if (!row || !row.name) return;
      const key = String(row.name).trim().toLowerCase();
      const prev = byName.get(key);
      const item = {
        name: String(row.name).trim(),
        rank: row.rank || 'Teknisi Magang',
        stars: Number(row.stars) || 0,
        badges: Number(row.badges) || 0,
        score: Number(row.score) || 0
      };
      if (!prev) {
        byName.set(key, item);
      } else {
        prev.stars = Math.max(prev.stars, item.stars);
        prev.badges = Math.max(prev.badges, item.badges);
        if (item.score >= prev.score) {
          prev.score = item.score;
          prev.rank = item.rank;
          prev.name = item.name;
        }
      }
    };
    (localList || []).forEach(put);
    (remoteList || []).forEach(put);
    return Array.from(byName.values())
      .sort((a, b) => (b.score - a.score) || (b.stars - a.stars))
      .slice(0, 30);
  }

  _saveToLeaderboard() {
    const entry = this._buildMyLeaderboardEntry();
    if (!entry) return Promise.resolve(null);
    try {
      const list = JSON.parse(localStorage.getItem(this.LB_KEY) || '[]');
      const merged = this._mergeLeaderboardEntries(list, [entry]);
      localStorage.setItem(this.LB_KEY, JSON.stringify(merged));
    } catch (_) {
      // Abaikan
    }

    if (typeof fetch === 'function' && (location.protocol === 'http:' || location.protocol === 'https:')) {
      this._lastSyncError = null;
      const req = fetch('/api/leaderboard', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry)
      })
        .then(async (res) => {
          if (!res.ok) throw new Error(`POST HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => {
          if (data && Array.isArray(data.entries)) {
            this._lastCloudMode = data.mode;
            try {
              localStorage.setItem(this.LB_KEY, JSON.stringify(data.entries));
            } catch (_) {
              // Abaikan
            }
          }
          return data;
        })
        .catch((err) => {
          this._lastSyncError = err && err.message ? err.message : 'Gagal kirim';
          return null;
        });
      this._pendingSavePromise = req;
      return req;
    }
    return Promise.resolve(null);
  }

  showScreen(screenName) {
    ['home-screen', 'story-screen', 'rpg-screen', 'blueprint-screen'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
    const target = document.getElementById(`${screenName}-screen`);
    if (target) target.classList.remove('hidden');

    if (screenName === 'home') {
      this.refreshHomeUI();
    } else if (screenName === 'rpg') {
      this.refreshRpgHud();
    }
  }

  refreshHomeUI() {
    const nameInput = document.getElementById('student-name-input');
    if (nameInput && this.state.playerName && !nameInput.value) {
      nameInput.value = this.state.playerName;
    }
    const rankBadge = document.getElementById('home-rank-badge');
    if (rankBadge) rankBadge.textContent = `Pangkat: ${this.getRankName()}`;

    const hasSave = this.hasActiveSave();
    for (let lvl = 1; lvl <= 4; lvl++) {
      const card = document.getElementById(`card-level-${lvl}`);
      const status = document.getElementById(`card-status-${lvl}`);
      const unlocked = this.isLevelUnlocked(lvl);
      const stars = this.state.stars[lvl] || 0;
      if (card) card.classList.toggle('locked', !unlocked);
      if (status) {
        if (!hasSave) {
          status.textContent = '🔒 MULAI BARU DULU';
        } else if (!unlocked) {
          status.textContent = '🔒 TERKUNCI';
        } else if (stars > 0) {
          status.textContent = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} (SELESAI)`;
        } else {
          status.textContent = '☆☆☆ (SIAP)';
        }
      }
    }

    const sbCard = document.getElementById('card-sandbox');
    const sbStatus = document.getElementById('card-status-sandbox');
    const sbUnlocked = this.isLevelUnlocked('sandbox');
    if (sbCard) sbCard.classList.toggle('locked', !sbUnlocked);
    if (sbStatus) {
      sbStatus.textContent = sbUnlocked ? '🔓 TERBUKA (SIAP DICOBA)' : '🔒 SELESAIKAN MISI 4';
    }
  }

  getActiveMissionDetails(mapId = null) {
    const activeMap = mapId || (window.rpgEngine ? window.rpgEngine.currentMapId : 'hub');
    const mapData = window.GAME_DATA?.RPG_MAPS?.[activeMap];
    const locationTitle = mapData?.name || 'PLAZA CYBERCITY';
    const LEVEL_META = window.GAME_DATA?.LEVEL_META || {};

    if (activeMap === 'hub') {
      if (!this.state.quest.hubBriefed && !this.isLevelCompleted(1)) {
        return {
          locationTitle,
          headline: 'Temui Dr. Byte di Markas Pusat.',
          steps: [
            'Berjalan masuk ke Markas Dr. Byte di bagian tengah-bawah Plaza CyberCity.',
            'Sentuh Dr. Byte di dalam markas (atau tekan E / Spasi) untuk mendengar laporan darurat pertama.',
            'Ikuti petunjuk Dr. Byte menuju gedung misi pertama di sebelah kiri atas Plaza.'
          ],
          spec: LEVEL_META[1] || null
        };
      }
      if (!this.isLevelCompleted(1)) {
        return {
          locationTitle,
          headline: 'Masuk Gedung Kantor Kelurahan (Misi 1).',
          steps: [
            'Keluar dari Markas Dr. Byte dan berjalan menyusuri jalan Plaza menuju area atas (perhatikan kendaraan melintas).',
            'Sentuh pintu Gedung Kantor Kelurahan (Misi 1) di sebelah kiri atas Plaza untuk masuk.',
            'Di dalam gedung, temui Bu Lurah untuk menerima tugas merakit jaringan Star.'
          ],
          spec: LEVEL_META[1] || null
        };
      }
      if (this.state.unlockedLevel <= 4) {
        const nextLvl = this.state.unlockedLevel;
        const names = { 2: 'Pabrik Otomasi', 3: 'Kantor Bank', 4: 'RSUD Terpadu' };
        const npcs = { 2: 'Pak Mandor', 3: 'Kepala IT Bank', 4: 'Dokter Kepala' };
        const gedung = names[nextLvl] || 'Tujuan';
        return {
          locationTitle,
          headline: `Masuk Gedung ${gedung} (Misi ${nextLvl}).`,
          steps: [
            'Berjalan ke area atas Plaza CyberCity (tunggu kendaraan lewat atau berhenti di tepi jalan).',
            `Sentuh pintu Gedung ${gedung} (Misi ${nextLvl}) yang lampunya sudah menyala aktif.`,
            `Temui ${npcs[nextLvl] || 'petugas'} di dalam ruangan untuk memulai misi berikutnya.`
          ],
          spec: LEVEL_META[nextLvl] || null
        };
      }
      if (!this.state.quest.epilogueSeen) {
        return {
          locationTitle,
          headline: 'Semua fasilitas kota pulih! Temui Dr. Byte di Markas Pusat.',
          steps: [
            'Berjalan menuju Markas Dr. Byte di tengah-bawah Plaza CyberCity.',
            'Sentuh Dr. Byte (atau tekan E / Spasi) untuk menyaksikan epilog penutup dan membuka Lab Bebas.'
          ],
          spec: null
        };
      }
      return {
        locationTitle,
        headline: 'Master Arsitek! Pintu Lab Bebas (Sandbox) kini terbuka.',
        steps: [
          'Masuk ke Markas Dr. Byte di tengah-bawah Plaza CyberCity.',
          'Sentuh pintu Lab Bebas (Sandbox) di dinding bawah Markas untuk bereksperimen bebas, atau masuk ulang ke gedung misi untuk mengincar Bintang 3.'
        ],
        spec: LEVEL_META.sandbox || null
      };
    }

    const roomConfigs = {
      map1: { lvl: 1, npc: 'Bu Lurah', topo: 'Star', next: 'Gedung Pabrik Otomasi (Misi 2)', extra: '' },
      map2: { lvl: 2, npc: 'Pak Mandor', topo: 'Bus', next: 'Gedung Kantor Bank (Misi 3)', extra: '' },
      map3: { lvl: 3, npc: 'Kepala IT Bank', topo: 'Mesh', next: 'Gedung RSUD Terpadu (Misi 4)', extra: 'DARURAT! ' },
      map4: { lvl: 4, npc: 'Dokter Kepala', topo: 'Hybrid (45 Detik!)', next: '', extra: '' }
    };

    const cfg = roomConfigs[activeMap];
    if (cfg) {
      const meta = LEVEL_META[cfg.lvl] || null;
      if (this.isLevelCompleted(cfg.lvl)) {
        const headline = cfg.lvl === 4
          ? 'Semua fasilitas kota pulih! Kembali ke Markas Dr. Byte di Plaza.'
          : `${cfg.extra}Kembali ke Plaza dan lanjut ke ${cfg.next}.`;
        return {
          locationTitle,
          headline,
          steps: [
            'Sentuh pintu keluar di bagian bawah ruangan ini untuk kembali ke Plaza CyberCity.',
            cfg.lvl === 4
              ? 'Masuk ke Markas Dr. Byte di tengah-bawah Plaza untuk melaporkan keberhasilan misi kota.'
              : `Berjalan ke ${cfg.next} di Plaza atas dan masuk ke dalamnya.`
          ],
          spec: meta
        };
      }
      if (!this.state.quest.talkedTo[cfg.lvl]) {
        return {
          locationTitle,
          headline: `Berkeliling dan temui ${cfg.npc} untuk menerima tugas.`,
          steps: [
            `Berjalan di dalam ruangan dan sentuh ${cfg.npc} (atau tekan E / Spasi) untuk berbicara.`,
            'Baca rincian kendala jaringan yang dijelaskan hingga percakapan selesai.',
            'Setelah berbicara, datangi Meja Terminal biru untuk masuk ke simulasi pemasangan kabel.'
          ],
          spec: meta
        };
      }
      return {
        locationTitle,
        headline: `Akses Meja Terminal untuk merancang Topologi ${cfg.topo}.`,
        steps: [
          'Berjalan menuju Meja Terminal berwarna biru menyala di ruangan ini lalu sentuh (atau tekan E / Spasi).',
          meta ? `Rancang ${meta.topologyName} sesuai target (batas kabel ${meta.budget}m${meta.timer > 0 ? `, waktu ${meta.timer} detik` : ''}).` : `Rancang Topologi ${cfg.topo} sesuai target.`,
          'Setelah kabel lengkap, tekan tombol Jalankan Tes dan ikuti panduan Dr. Byte sampai misi selesai.'
        ],
        spec: meta
      };
    }

    const nextLvl = Math.min(this.state.unlockedLevel, 4);
    if (this.state.unlockedLevel >= 5) {
      return {
        locationTitle,
        headline: 'Semua misi utama selesai! Coba Lab Bebas (Sandbox) atau ulangi misi.',
        steps: [
          'Masuk ke Lab Bebas (Sandbox) di Markas Dr. Byte untuk mencoba berbagai template topologi.',
          'Atau kunjungi kembali gedung Misi 1–4 untuk meningkatkan skor bintang.'
        ],
        spec: LEVEL_META.sandbox || null
      };
    }
    const meta = LEVEL_META[nextLvl];
    return {
      locationTitle,
      headline: `Selesaikan ${meta.badge}: ${meta.title.split(':')[1] || meta.title}`,
      steps: [
        'Ikuti penanda lokasi misi di Plaza CyberCity.',
        meta.mission || 'Rancang topologi jaringan pada Meja Terminal hingga berhasil.'
      ],
      spec: meta || null
    };
  }

  refreshRpgHud(mapName = null, mapId = null) {
    const nameEl = document.getElementById('rpg-player-name');
    const rankEl = document.getElementById('rpg-player-rank');
    const mapBadge = document.getElementById('rpg-map-badge');
    const missionEl = document.getElementById('rpg-mission-label');
    const missionTrigger = document.getElementById('rpg-mission-trigger');

    if (nameEl) nameEl.textContent = this.state.playerName || 'Teknisi Muda';
    if (rankEl) rankEl.textContent = this.getRankName();
    if (mapBadge && mapName) mapBadge.textContent = mapName;

    const activeMap = mapId || (window.rpgEngine ? window.rpgEngine.currentMapId : 'hub');
    const details = this.getActiveMissionDetails(activeMap);

    if (missionEl) {
      missionEl.textContent = details.headline;
    }
    if (missionTrigger) {
      missionTrigger.title = `${details.headline} (Ketuk untuk detail langkah)`;
    }
  }

  // =========================================================================
  // RPG DIALOGUE SYSTEM (Typewriter + Blip)
  // =========================================================================
  openDialog(speaker, role, avatarId, lines, onComplete = null) {
    const box = document.getElementById('rpg-dialog');
    const speakerEl = document.getElementById('dialog-speaker');
    const roleEl = document.getElementById('dialog-role');
    const avatarCanvas = document.getElementById('dialog-avatar');

    const formattedLines = lines.map((line) =>
      line
        .replace(/\{NAME\}/g, this.state.playerName || 'Arsitek')
        .replace(/\{RANK\}/g, this.getRankName())
    );

    this.activeDialog = {
      lines: formattedLines,
      index: 0,
      onComplete
    };

    if (speakerEl) speakerEl.textContent = speaker;
    if (roleEl) roleEl.textContent = role;
    if (window.Sprites) window.Sprites.drawAvatar(avatarCanvas, avatarId);
    if (box) box.classList.remove('hidden');

    this._renderCurrentLine();
  }

  _renderCurrentLine() {
    if (!this.activeDialog) return;
    const textEl = document.getElementById('dialog-text');
    const fullText = this.activeDialog.lines[this.activeDialog.index];

    if (this.typeTimer) clearInterval(this.typeTimer);
    this.isTyping = true;
    let charIdx = 0;
    textEl.textContent = '';

    this.typeTimer = setInterval(() => {
      charIdx++;
      textEl.textContent = fullText.slice(0, charIdx);
      if (charIdx % 3 === 0 && window.audioManager) {
        window.audioManager.playBlip();
      }
      if (charIdx >= fullText.length) {
        clearInterval(this.typeTimer);
        this.typeTimer = null;
        this.isTyping = false;
      }
    }, 20);
  }

  advanceDialog() {
    if (!this.activeDialog) return false;
    const textEl = document.getElementById('dialog-text');
    const fullText = this.activeDialog.lines[this.activeDialog.index];

    if (this.isTyping) {
      clearInterval(this.typeTimer);
      this.typeTimer = null;
      this.isTyping = false;
      textEl.textContent = fullText;
      return true;
    }

    this.activeDialog.index++;
    if (this.activeDialog.index < this.activeDialog.lines.length) {
      if (window.audioManager) window.audioManager.playInteract();
      this._renderCurrentLine();
      return true;
    }

    // Selesai dialog
    const cb = this.activeDialog.onComplete;
    this.closeDialog();
    if (typeof cb === 'function') cb();
    return true;
  }

  closeDialog() {
    if (this.typeTimer) clearInterval(this.typeTimer);
    this.typeTimer = null;
    this.isTyping = false;
    this.activeDialog = null;
    const box = document.getElementById('rpg-dialog');
    if (box) box.classList.add('hidden');
  }

  // =========================================================================
  // MODALS
  // =========================================================================
  openModal(modalId) {
    if (modalId === 'modal-badges') this.renderBadgesModal();
    if (modalId === 'modal-leaderboard') this.renderLeaderboardModal();
    if (modalId === 'modal-rpg-mission') this.renderRpgMissionModal();
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('hidden');
  }

  renderRpgMissionModal() {
    const details = this.getActiveMissionDetails();
    const locEl = document.getElementById('rpg-mission-modal-loc');
    const titleEl = document.getElementById('rpg-mission-modal-title');
    const fullEl = document.getElementById('rpg-mission-full-text');
    const stepsEl = document.getElementById('rpg-mission-steps-list');
    const specsBox = document.getElementById('rpg-mission-specs-box');
    const topoEl = document.getElementById('rpg-mission-spec-topo');
    const budgetEl = document.getElementById('rpg-mission-spec-budget');
    const timerRow = document.getElementById('rpg-mission-spec-timer-row');
    const timerEl = document.getElementById('rpg-mission-spec-timer');

    if (locEl) locEl.textContent = details.locationTitle;
    if (titleEl) titleEl.textContent = details.spec?.badge ? `${details.spec.badge} — Detail Tugas` : 'Panduan Misi Aktif';
    if (fullEl) fullEl.textContent = details.headline;

    if (stepsEl) {
      stepsEl.innerHTML = details.steps
        .map((step) => `<li>${this._escapeHtml(step)}</li>`)
        .join('');
    }

    if (specsBox) {
      if (details.spec) {
        specsBox.classList.remove('hidden');
        if (topoEl) topoEl.textContent = details.spec.topologyName || '-';
        if (budgetEl) {
          budgetEl.textContent = details.spec.budget >= 999 ? 'Tak Terbatas' : `Maks. ${details.spec.budget}m`;
        }
        if (timerRow && timerEl) {
          if (details.spec.timer > 0) {
            timerRow.classList.remove('hidden');
            timerEl.textContent = `${details.spec.timer} Detik`;
          } else {
            timerRow.classList.add('hidden');
          }
        }
      } else {
        specsBox.classList.add('hidden');
      }
    }
  }

  closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('hidden');
  }

  renderBadgesModal() {
    const grid = document.getElementById('badges-grid');
    if (!grid) return;
    grid.innerHTML = '';
    window.GAME_DATA.BADGES.forEach((b) => {
      const unlocked = this.state.badges.includes(b.id);
      const card = document.createElement('div');
      card.className = `badge-card ${unlocked ? 'unlocked' : 'locked'}`;
      card.innerHTML = `
        <div class="badge-icon-wrap">${this.getBadgeEmblemSvg(b.id, !unlocked, 46)}</div>
        <div>
          <strong>${this._escapeHtml(b.name)}</strong>
          <p>${this._escapeHtml(b.desc)}</p>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  renderLeaderboardModal() {
    const tbody = document.getElementById('leaderboard-body');
    const statusEl = document.getElementById('leaderboard-sync-status');
    if (!tbody) return;

    const paintRows = (rows) => {
      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#94a3b8;">Belum ada skor tersimpan. Selesaikan minimal Misi 1!</td></tr>';
        return;
      }
      tbody.innerHTML = rows.map((row, idx) => `
        <tr>
          <td><strong>#${idx + 1}</strong></td>
          <td>${this._escapeHtml(row.name)}</td>
          <td>${this._escapeHtml(row.rank)}</td>
          <td style="color:#facc15;">${row.stars} ★</td>
          <td style="color:#38bdf8;">${row.badges || 0}/6</td>
          <td><strong>${row.score}</strong></td>
        </tr>
      `).join('');
    };

    let localList = [];
    try {
      localList = JSON.parse(localStorage.getItem(this.LB_KEY) || '[]');
    } catch (_) {
      localList = [];
    }
    paintRows(localList);

    if (typeof fetch === 'function' && (location.protocol === 'http:' || location.protocol === 'https:')) {
      if (statusEl) statusEl.textContent = 'Menyinkronkan skor ke database Cloud...';
      const waitPending = this._pendingSavePromise ? this._pendingSavePromise.catch(() => null) : Promise.resolve(null);
      waitPending
        .then(() => fetch('/api/leaderboard', { cache: 'no-store' }))
        .then(async (res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then(async (data) => {
          if (!data || !Array.isArray(data.entries)) {
            if (statusEl) statusEl.textContent = '💻 Mode Lokal (Skor tersimpan di perangkat ini)';
            return;
          }
          let cloudEntries = data.entries;
          const myEntry = this._buildMyLeaderboardEntry();
          if (myEntry && myEntry.score > 0) {
            const found = cloudEntries.find((r) => String(r.name || '').trim().toLowerCase() === myEntry.name.toLowerCase());
            if (!found || myEntry.score > (Number(found.score) || 0)) {
              const postData = await this._saveToLeaderboard();
              if (postData && Array.isArray(postData.entries)) {
                cloudEntries = postData.entries;
                data.mode = postData.mode || data.mode;
              }
            }
          }
          const finalRows = data.mode === 'cloud'
            ? cloudEntries
            : this._mergeLeaderboardEntries(localList, cloudEntries);
          try {
            localStorage.setItem(this.LB_KEY, JSON.stringify(finalRows));
          } catch (_) {
            // Abaikan
          }
          paintRows(finalRows);
          if (statusEl) {
            if (data.mode === 'cloud') {
              statusEl.textContent = this._lastSyncError
                ? `🌐 Cloud aktif, namun unggah terakhir gagal (${this._lastSyncError})`
                : '🌐 Terhubung ke Papan Peringkat Global (Cloud)';
            } else {
              statusEl.textContent = data.warning
                ? `⚠️ Koneksi Database Gagal (${data.warning}) — cek env KV/Upstash lalu Redeploy`
                : '🌐 Server Sementara (Env KV/Upstash belum terbaca — klik Redeploy di Vercel)';
            }
          }
        })
        .catch((err) => {
          if (statusEl) {
            statusEl.textContent = `💻 Mode Lokal (${err && err.message ? err.message : 'Offline'} — cek /api/leaderboard di Vercel)`;
          }
        });
    } else if (statusEl) {
      statusEl.textContent = '💻 Mode Lokal (Skor tersimpan di perangkat ini)';
    }
  }

  _escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // =========================================================================
  // SERTIFIKAT KELULUSAN DIGITAL (PREVIEW, CETAK, & DOWNLOAD PNG)
  // =========================================================================
  openCertificateModal() {
    const nameEl = document.getElementById('cert-student-name');
    const starsEl = document.getElementById('cert-stars');
    const dateEl = document.getElementById('cert-date');

    const dateStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    if (nameEl) nameEl.textContent = this.state.playerName || 'Teknisi Muda';
    if (starsEl) starsEl.textContent = `${this.getTotalStars()} / 12 ★`;
    if (dateEl) dateEl.textContent = dateStr;

    this.openModal('modal-certificate');
  }

  downloadCertificatePng() {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const ctx = canvas.getContext('2d');

    // Latar gradien biru gelap
    const grad = ctx.createRadialGradient(600, 120, 60, 600, 400, 720);
    grad.addColorStop(0, '#172554');
    grad.addColorStop(1, '#091022');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1200, 800);

    // Bingkai emas ganda
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 8;
    ctx.strokeRect(32, 32, 1136, 736);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, 1104, 704);

    // Teks Sertifikat
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('CYBERCITY INFRASTRUCTURE BUREAU  •  PTIK FPMIPA UPI', 600, 120);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText('SERTIFIKAT KELULUSAN', 600, 200);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '22px sans-serif';
    ctx.fillText('Dengan bangga diberikan kepada:', 600, 265);

    const studentName = this.state.playerName || 'Teknisi Muda';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(studentName, 600, 340);

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(320, 360);
    ctx.lineTo(880, 360);
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '21px sans-serif';
    ctx.fillText('Telah berhasil menuntaskan seluruh misi perancangan dan pengujian topologi', 600, 420);
    ctx.fillText('jaringan komputer (Star, Bus, Mesh, dan Hybrid) dengan predikat resmi:', 600, 452);

    // Lencana Gelar
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(350, 495, 500, 62, 31);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('MASTER ARSITEK JARINGAN', 600, 535);

    const dateStr = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(`Total Bintang: ${this.getTotalStars()} / 12 ★`, 280, 675);
    ctx.fillText(`Tanggal: ${dateStr}`, 600, 675);
    ctx.fillText('Mentor: Dr. Byte', 920, 675);

    const link = document.createElement('a');
    const safeName = studentName.replace(/[^a-z0-9]/gi, '_');
    link.download = `Sertifikat_CyberRoute_${safeName}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }
}

window.uiManager = new UIManager();
