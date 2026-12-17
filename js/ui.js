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
      this.showBadgeToast(newlyUnlocked[0]);
    }
  }

  showBadgeToast(badgeId) {
    const toast = document.getElementById('badge-toast');
    const badge = window.GAME_DATA?.BADGES?.find((b) => b.id === badgeId);
    if (!toast || !badge) return;
    toast.innerHTML = `
      <span style="font-size:22px;">${badge.icon}</span>
      <div>
        <strong>LENCANA TERBUKA: ${badge.name}</strong>
        <span>${badge.desc}</span>
      </div>
    `;
    toast.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => toast.classList.add('hidden'), 4200);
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
    if (!entry) return;
    try {
      const list = JSON.parse(localStorage.getItem(this.LB_KEY) || '[]');
      const merged = this._mergeLeaderboardEntries(list, [entry]);
      localStorage.setItem(this.LB_KEY, JSON.stringify(merged));
    } catch (_) {
      // Abaikan
    }

    if (typeof fetch === 'function' && (location.protocol === 'http:' || location.protocol === 'https:')) {
      fetch('/api/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry)
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.entries)) {
            try {
              const localList = JSON.parse(localStorage.getItem(this.LB_KEY) || '[]');
              const merged = this._mergeLeaderboardEntries(localList, data.entries);
              localStorage.setItem(this.LB_KEY, JSON.stringify(merged));
            } catch (_) {
              // Abaikan
            }
          }
        })
        .catch(() => {
          // Tetap aman secara lokal jika offline
        });
    }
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

  refreshRpgHud(mapName = null, mapId = null) {
    const nameEl = document.getElementById('rpg-player-name');
    const rankEl = document.getElementById('rpg-player-rank');
    const mapBadge = document.getElementById('rpg-map-badge');
    const missionEl = document.getElementById('rpg-mission-label');

    if (nameEl) nameEl.textContent = this.state.playerName || 'Teknisi Muda';
    if (rankEl) rankEl.textContent = this.getRankName();
    if (mapBadge && mapName) mapBadge.textContent = mapName;

    const activeMap = mapId || (window.rpgEngine ? window.rpgEngine.currentMapId : 'hub');

    if (missionEl) {
      if (activeMap === 'hub') {
        if (!this.state.quest.hubBriefed && !this.isLevelCompleted(1)) {
          missionEl.textContent = 'Temui Dr. Byte di Markas Pusat.';
        } else if (!this.isLevelCompleted(1)) {
          missionEl.textContent = 'Masuk Gedung Kantor Kelurahan (Misi 1).';
        } else if (this.state.unlockedLevel <= 4) {
          const nextLvl = this.state.unlockedLevel;
          const names = { 2: 'Pabrik Otomasi', 3: 'Kantor Bank', 4: 'RSUD Terpadu' };
          missionEl.textContent = `Masuk Gedung ${names[nextLvl] || 'Tujuan'} (Misi ${nextLvl}).`;
        } else if (!this.state.quest.epilogueSeen) {
          missionEl.textContent = 'Semua fasilitas kota pulih! Temui Dr. Byte di Markas Pusat.';
        } else {
          missionEl.textContent = 'Master Arsitek! Pintu Lab Bebas (Sandbox) kini terbuka.';
        }
      } else if (activeMap === 'map1') {
        if (this.isLevelCompleted(1)) {
          missionEl.textContent = 'Kembali ke Plaza dan lanjut ke Gedung Pabrik Otomasi (Misi 2).';
        } else if (!this.state.quest.talkedTo[1]) {
          missionEl.textContent = 'Berkeliling dan temui Bu Lurah untuk menerima tugas.';
        } else {
          missionEl.textContent = 'Akses Meja Terminal untuk merancang Topologi Star.';
        }
      } else if (activeMap === 'map2') {
        if (this.isLevelCompleted(2)) {
          missionEl.textContent = 'Kembali ke Plaza dan lanjut ke Gedung Kantor Bank (Misi 3).';
        } else if (!this.state.quest.talkedTo[2]) {
          missionEl.textContent = 'Berkeliling dan temui Pak Mandor untuk menerima tugas.';
        } else {
          missionEl.textContent = 'Akses Meja Terminal untuk merancang Topologi Bus.';
        }
      } else if (activeMap === 'map3') {
        if (this.isLevelCompleted(3)) {
          missionEl.textContent = 'DARURAT! Kembali ke Plaza dan masuk Gedung RSUD Terpadu (Misi 4).';
        } else if (!this.state.quest.talkedTo[3]) {
          missionEl.textContent = 'Berkeliling dan temui Kepala IT Bank untuk menerima tugas.';
        } else {
          missionEl.textContent = 'Akses Meja Terminal untuk merancang Topologi Mesh.';
        }
      } else if (activeMap === 'map4') {
        if (this.isLevelCompleted(4)) {
          missionEl.textContent = 'Semua fasilitas kota pulih! Kembali ke Markas Dr. Byte di Plaza.';
        } else if (!this.state.quest.talkedTo[4]) {
          missionEl.textContent = 'Berkeliling dan temui Dokter Kepala untuk menerima tugas darurat.';
        } else {
          missionEl.textContent = 'Akses Meja Terminal untuk merancang Topologi Hybrid (60 Detik!).';
        }
      } else {
        const nextLvl = Math.min(this.state.unlockedLevel, 4);
        if (this.state.unlockedLevel >= 5) {
          missionEl.textContent = 'Semua misi utama selesai! Coba Mode Sandbox atau ulangi level.';
        } else {
          const meta = window.GAME_DATA.LEVEL_META[nextLvl];
          missionEl.textContent = `Selesaikan ${meta.badge}: ${meta.title.split(':')[1] || meta.title}`;
        }
      }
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
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('hidden');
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
      card.className = `badge-card ${unlocked ? '' : 'locked'}`;
      card.innerHTML = `
        <div class="badge-icon">${unlocked ? b.icon : '🔒'}</div>
        <div>
          <strong>${b.name}</strong>
          <p>${b.desc}</p>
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
      if (statusEl) statusEl.textContent = 'Menyinkronkan skor kelas...';
      fetch('/api/leaderboard')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data || !Array.isArray(data.entries)) {
            if (statusEl) statusEl.textContent = '💻 Mode Lokal (Skor tersimpan di perangkat ini)';
            return;
          }
          const merged = this._mergeLeaderboardEntries(localList, data.entries);
          try {
            localStorage.setItem(this.LB_KEY, JSON.stringify(merged));
          } catch (_) {
            // Abaikan
          }
          paintRows(merged);
          if (statusEl) {
            statusEl.textContent = data.mode === 'cloud'
              ? '🌐 Terhubung ke Papan Peringkat Global (Cloud)'
              : '🌐 Terhubung ke Server Kelas (Tambahkan Vercel KV/Upstash agar permanen)';
          }
        })
        .catch(() => {
          if (statusEl) statusEl.textContent = '💻 Mode Lokal (Offline / Skor di perangkat ini)';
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
