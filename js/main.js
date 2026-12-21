/**
 * Main — Inisialisasi aplikasi, pengikatan tombol UI, dan event keyboard (WASD, Panah, E, Spasi, Esc).
 */
document.addEventListener('DOMContentLoaded', () => {
  const ui = window.uiManager;
  const audio = window.audioManager;
  const rpg = window.rpgEngine;

  ui.refreshHomeUI();

  // =========================================================================
  // 0. BOOT ASSET PRELOADER (0% - 100% SEBELUM MASUK MAIN MENU)
  // =========================================================================
  const runBootPreloader = async () => {
    const bootScreen = document.getElementById('boot-screen');
    const bar = document.getElementById('boot-bar-fill');
    const pctEl = document.getElementById('boot-percent');
    const txtEl = document.getElementById('boot-status-text');

    const setProgress = (pct, msg) => {
      if (bar) bar.style.width = `${pct}%`;
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (txtEl && msg) txtEl.textContent = msg;
    };

    if (!bootScreen) {
      ui.showScreen('home');
      return;
    }

    setProgress(15, 'Memuat modul permainan...');
    await new Promise((r) => setTimeout(r, 120));

    // 1. Preload gambar lokal yang dipakai di UI
    setProgress(35, 'Mengunduh aset gambar...');
    await new Promise((resolve) => {
      const img = new Image();
      img.onload = resolve;
      img.onerror = resolve;
      img.src = 'assets/logo-upi-fpmipa.png';
      setTimeout(resolve, 1800);
    });

    // 2. Tunggu font permainan siap (maks 2.5 detik agar tidak macet di koneksi lambat)
    setProgress(65, 'Memuat font permainan...');
    if (document.fonts && document.fonts.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 2500))
      ]);
    }

    // 3. Daftarkan Service Worker untuk cache offline & hemat kuota
    setProgress(85, 'Menyiapkan cache hemat kuota...');
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      try {
        await Promise.race([
          navigator.serviceWorker.register('./sw.js'),
          new Promise((r) => setTimeout(r, 1200))
        ]);
      } catch (_) {
        // Abaikan jika browser tidak mendukung SW
      }
    }

    setProgress(100, 'Semua aset siap! Membuka Main Menu...');
    await new Promise((r) => setTimeout(r, 320));
    bootScreen.classList.add('hidden');
    ui.showScreen('home');
  };
  runBootPreloader();

  // Sinkronkan kontrol audio di modal pengaturan
  const musicSlider = document.getElementById('setting-music-volume');
  const sfxSlider = document.getElementById('setting-sfx-volume');

  const syncAudioButtons = () => {
    const icon = audio.muted ? '🔇' : '🔊';
    const b2 = document.getElementById('btn-rpg-mute');
    if (b2) b2.textContent = icon;
    if (musicSlider) musicSlider.value = Math.round(audio.musicVolume * 100);
    if (sfxSlider) sfxSlider.value = Math.round(audio.sfxVolume * 100);
  };
  syncAudioButtons();

  let pendingTargetMap = 'hub';

  // Layar Loading beberapa detik sebelum masuk ke peta atau Blueprint
  const runLoadingTransition = (onDone) => {
    const loader = document.getElementById('loading-screen');
    const bar = document.getElementById('loading-bar-fill');
    const pctEl = document.getElementById('loading-percent');
    const txtEl = document.getElementById('loading-status-text');

    if (!loader || !bar || !pctEl) {
      onDone();
      return;
    }

    const messages = [
      'Memuat peta CyberCity...',
      'Memeriksa jalur kabel...',
      'Menghubungi Dr. Byte...',
      'Menyiapkan Data-Bot...'
    ];

    let pct = 0;
    bar.style.width = '0%';
    pctEl.textContent = '0%';
    if (txtEl) txtEl.textContent = messages[0];
    loader.classList.remove('hidden');

    const timer = setInterval(() => {
      pct = Math.min(100, pct + 10);
      bar.style.width = `${pct}%`;
      pctEl.textContent = `${pct}%`;
      if (txtEl) {
        const msgIdx = Math.min(messages.length - 1, Math.floor((pct / 100) * messages.length));
        txtEl.textContent = messages[msgIdx];
      }
      if (pct >= 100) {
        clearInterval(timer);
        setTimeout(() => {
          loader.classList.add('hidden');
          onDone();
        }, 180);
      }
    }, 170);
  };

  // Masuk langsung ke layar RPG
  const enterRpgWorld = (targetMap = 'hub', showGuide = true, useLoader = false) => {
    const launch = () => {
      audio.startBgm();
      ui.showScreen('rpg');
      rpg.start(targetMap);

      if (showGuide) {
        ui.openModal('modal-ingame-guide');
      }
    };
    if (useLoader) {
      runLoadingTransition(launch);
    } else {
      launch();
    }
  };

  // =========================================================================
  // FULLSCREEN STORY CUTSCENE ENGINE (KETIKAN + SPASI SKIP / NEXT)
  // =========================================================================
  let storyState = null;

  const stopStoryCutscene = () => {
    if (!storyState) return;
    if (storyState.typeTimer) clearInterval(storyState.typeTimer);
    if (storyState.fadeTimer) clearTimeout(storyState.fadeTimer);
    if (storyState.rafId) cancelAnimationFrame(storyState.rafId);
    storyState = null;
  };

  const renderStoryStep = () => {
    if (!storyState) return;
    const step = storyState.steps[storyState.index];
    const cinemaBox = document.getElementById('story-cinema-box');
    const cinemaTextEl = document.getElementById('story-cinema-text');
    const cinemaBtnEl = document.getElementById('btn-story-cinema-next');
    const dialogBox = document.getElementById('story-dialog-box');
    const speakerEl = document.getElementById('story-speaker');
    const roleEl = document.getElementById('story-role');
    const textEl = document.getElementById('story-text');
    const avatarCanvas = document.getElementById('story-avatar');

    const isNarration = step.mode === 'narration';
    if (cinemaBox) cinemaBox.classList.toggle('hidden', !isNarration);
    if (dialogBox) dialogBox.classList.toggle('hidden', isNarration);

    if (storyState.typeTimer) clearInterval(storyState.typeTimer);
    if (storyState.fadeTimer) clearTimeout(storyState.fadeTimer);
    storyState.typeTimer = null;
    storyState.fadeTimer = null;
    storyState.isFadingOut = false;

    if (isNarration) {
      storyState.isTyping = false;
      if (cinemaTextEl) {
        cinemaTextEl.classList.remove('fade-in', 'fade-out');
        cinemaTextEl.textContent = step.text;
        void cinemaTextEl.offsetWidth;
        cinemaTextEl.classList.add('fade-in');
      }
      if (cinemaBtnEl) {
        cinemaBtnEl.classList.remove('fade-in', 'fade-out');
        void cinemaBtnEl.offsetWidth;
        cinemaBtnEl.classList.add('fade-in');
      }
      return;
    }

    if (speakerEl) speakerEl.textContent = step.speaker;
    if (roleEl) roleEl.textContent = step.role;
    if (window.Sprites && avatarCanvas) {
      window.Sprites.drawAvatar(avatarCanvas, step.avatar);
    }

    storyState.isTyping = true;
    let idx = 0;
    if (textEl) textEl.textContent = '';

    storyState.typeTimer = setInterval(() => {
      if (!storyState) return;
      idx++;
      if (textEl) textEl.textContent = step.text.slice(0, idx);
      if (idx % 3 === 0) audio.playBlip();
      if (idx >= step.text.length) {
        clearInterval(storyState.typeTimer);
        storyState.typeTimer = null;
        storyState.isTyping = false;
      }
    }, 24);
  };

  const advanceStoryCutscene = () => {
    if (!storyState || storyState.isFadingOut) return;
    const step = storyState.steps[storyState.index];
    const cinemaTextEl = document.getElementById('story-cinema-text');
    const cinemaBtnEl = document.getElementById('btn-story-cinema-next');

    const proceedNext = () => {
      if (!storyState) return;
      storyState.isFadingOut = false;
      storyState.index++;
      if (storyState.index < storyState.steps.length) {
        renderStoryStep();
      } else {
        const cb = storyState.onComplete;
        const targetMap = storyState.targetMap;
        stopStoryCutscene();
        if (typeof cb === 'function') {
          cb();
        } else {
          enterRpgWorld(targetMap, true);
        }
      }
    };

    // Narasi Pembuka & Penutup: gunakan animasi Fade Out halus sebelum teks berikutnya Fade In
    if (step.mode === 'narration') {
      audio.playInteract();
      storyState.isFadingOut = true;
      if (cinemaTextEl) {
        cinemaTextEl.classList.remove('fade-in');
        void cinemaTextEl.offsetWidth;
        cinemaTextEl.classList.add('fade-out');
      }
      if (cinemaBtnEl) {
        cinemaBtnEl.classList.remove('fade-in');
        void cinemaBtnEl.offsetWidth;
        cinemaBtnEl.classList.add('fade-out');
      }
      storyState.fadeTimer = setTimeout(proceedNext, 400);
      return;
    }

    const textEl = document.getElementById('story-text');

    // Spasi ke-1: jika masih mengetik -> langsung tampilkan semua kalimat (skip ketikan)
    if (storyState.isTyping) {
      clearInterval(storyState.typeTimer);
      storyState.typeTimer = null;
      storyState.isTyping = false;
      if (textEl) textEl.textContent = step.text;
      return;
    }

    // Spasi ke-2: lanjut ke kalimat dialog berikutnya
    audio.playInteract();
    proceedNext();
  };

  const launchStoryPlayer = (steps, targetMap = 'hub', onComplete = null) => {
    stopStoryCutscene();
    ui.showScreen('story');
    audio.startBgm();

    const sCanvas = document.getElementById('story-bg-canvas');
    const sCtx = sCanvas ? sCanvas.getContext('2d') : null;

    storyState = {
      steps,
      index: 0,
      isTyping: false,
      typeTimer: null,
      rafId: null,
      targetMap,
      onComplete
    };

    // Animasi latar CyberCity yang kaya detail saat Story berlangsung
    const storyStars = Array.from({ length: 70 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.55,
      r: Math.random() > 0.72 ? 2.5 : 1.5,
      phase: Math.random() * Math.PI * 2
    }));

    let storyStaticCanvas = null;
    let storyStaticKey = '';

    const drawStoryBg = (now) => {
      if (!storyState || !sCanvas || !sCtx) return;
      const w = sCanvas.clientWidth || window.innerWidth;
      const h = sCanvas.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.floor(w * dpr));
      const targetH = Math.max(1, Math.floor(h * dpr));
      if (sCanvas.width !== targetW || sCanvas.height !== targetH) {
        sCanvas.width = targetW;
        sCanvas.height = targetH;
      }
      sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const currStep = storyState.steps[storyState.index];
      const isHazard = currStep?.hazard;
      const isBright = currStep?.bright;

      const dialogReserve = h < 520 ? 116 : 220;
      const groundY = Math.max(Math.round(h * 0.56), Math.min(h - dialogReserve, Math.round(h * 0.69)));
      const sceneScale = Math.max(0.45, Math.min(1, (groundY - 38) / 260));
      const towers = [
        { x: 0.06, w: 0.14, h: 195 * sceneScale, type: 'office', label: 'KELURAHAN' },
        { x: 0.26, w: 0.15, h: 160 * sceneScale, type: 'factory', label: 'PABRIK' },
        { x: 0.56, w: 0.14, h: 225 * sceneScale, type: 'bank', label: 'BANK' },
        { x: 0.76, w: 0.16, h: 185 * sceneScale, type: 'rs', label: 'RSUD' }
      ];

      // Cache langit, bulan, siluet, & 4 gedung statis ke offscreen canvas
      const sKey = `${targetW}x${targetH}:${isHazard ? 1 : 0}:${isBright ? 1 : 0}`;
      if (!storyStaticCanvas || storyStaticKey !== sKey) {
        if (!storyStaticCanvas && typeof document.createElement === 'function') {
          storyStaticCanvas = document.createElement('canvas');
        }
        if (storyStaticCanvas) {
          storyStaticCanvas.width = targetW;
          storyStaticCanvas.height = targetH;
          const sc = storyStaticCanvas.getContext('2d');
          sc.setTransform(dpr, 0, 0, dpr, 0, 0);

          const sky = sc.createLinearGradient(0, 0, 0, h);
          sky.addColorStop(0, isHazard ? '#1d0914' : isBright ? '#0b1e3f' : '#060d1f');
          sky.addColorStop(0.55, isHazard ? '#331120' : isBright ? '#17386b' : '#122547');
          sky.addColorStop(1, isHazard ? '#1e0e18' : isBright ? '#25508a' : '#1b355c');
          sc.fillStyle = sky;
          sc.fillRect(0, 0, w, h);

          const moonR = h < 500 ? 18 : 26;
          sc.fillStyle = isHazard ? '#fda4af' : '#fef08a';
          sc.beginPath();
          sc.arc(w * 0.85, h * 0.14, moonR, 0, Math.PI * 2);
          sc.fill();
          sc.fillStyle = isHazard ? '#220b16' : isBright ? '#0e2449' : '#09142b';
          sc.beginPath();
          sc.arc(w * 0.85 + moonR * 0.35, h * 0.14 - moonR * 0.2, moonR * 0.85, 0, Math.PI * 2);
          sc.fill();

          sc.fillStyle = isHazard ? '#190a14' : '#091429';
          for (let i = 0; i < 14; i++) {
            const fh = (75 + ((i * 47) % 105)) * sceneScale;
            sc.fillRect((i / 14) * w, groundY - fh, w / 13, fh);
          }

          towers.forEach((b, idx) => {
            const bx = b.x * w;
            const bw = b.w * w;
            const by = groundY - b.h;
            const antH = 26 * sceneScale;

            sc.fillStyle = '#475569';
            if (b.type === 'factory') {
              sc.fillRect(bx + bw * 0.2, by - antH, 10 * sceneScale + 2, antH);
              sc.fillRect(bx + bw * 0.65, by - antH * 0.78, 10 * sceneScale + 2, antH * 0.78);
            } else {
              sc.fillRect(bx + bw / 2 - 2, by - antH, 4, antH);
              sc.fillStyle = isHazard ? '#ef4444' : isBright ? '#10b981' : '#38bdf8';
              sc.fillRect(bx + bw / 2 - 4, by - antH - 4, 8, 5);
            }

            sc.fillStyle = '#0d1930';
            sc.fillRect(bx, by, bw, b.h);
            sc.fillStyle = '#182b4d';
            sc.fillRect(bx, by, bw, Math.max(4, 8 * sceneScale));
            sc.strokeStyle = isHazard && idx >= 2 ? '#ef4444' : isBright ? '#34d399' : '#38bdf8';
            sc.lineWidth = 2;
            sc.strokeRect(bx, by, bw, b.h);

            const signPad = Math.max(5, 10 * sceneScale);
            const signH = Math.max(14, 20 * sceneScale);
            sc.fillStyle = '#091020';
            sc.fillRect(bx + signPad, by + 8 * sceneScale, Math.max(20, bw - signPad * 2), signH);
            sc.fillStyle = isHazard && idx >= 2 ? '#fca5a5' : '#7dd3fc';
            sc.font = `bold ${Math.max(9, Math.round(11 * sceneScale))}px "Chakra Petch", sans-serif`;
            sc.textAlign = 'center';
            sc.fillText(b.label, bx + bw / 2, by + 8 * sceneScale + signH * 0.72);

            const stepY = Math.max(14, Math.round(22 * sceneScale));
            const stepX = Math.max(14, Math.round(22 * sceneScale));
            const winW = Math.max(6, Math.round(10 * sceneScale));
            const winH = Math.max(7, Math.round(12 * sceneScale));
            for (let wy = by + signH + 14 * sceneScale; wy < groundY - 12 * sceneScale; wy += stepY) {
              for (let wx = bx + Math.max(8, 14 * sceneScale); wx < bx + bw - Math.max(10, 18 * sceneScale); wx += stepX) {
                sc.fillStyle = isBright ? 'rgba(253,224,71,0.85)' : (isHazard && idx >= 2 ? 'rgba(239,68,68,0.45)' : 'rgba(250,204,21,0.58)');
                sc.fillRect(wx, wy, winW, winH);
              }
            }
          });

          sc.fillStyle = '#070d1a';
          sc.fillRect(0, groundY, w, h - groundY);
          sc.fillStyle = '#1e293b';
          sc.fillRect(0, groundY, w, 5);

          const lampH = Math.round(68 * sceneScale);
          [0.24, 0.74].forEach((lx) => {
            const px = w * lx;
            sc.fillStyle = '#475569';
            sc.fillRect(px - 2, groundY - lampH, 4, lampH);
            sc.fillStyle = '#facc15';
            sc.fillRect(px - 5, groundY - lampH - 4, 10, 5);
            sc.fillStyle = 'rgba(250, 204, 21, 0.1)';
            sc.beginPath();
            sc.moveTo(px - 4, groundY - lampH + 2);
            sc.lineTo(px + 4, groundY - lampH + 2);
            sc.lineTo(px + 24 * sceneScale, groundY);
            sc.lineTo(px - 24 * sceneScale, groundY);
            sc.closePath();
            sc.fill();
          });

          storyStaticKey = sKey;
        }
      }

      if (storyStaticCanvas && storyStaticCanvas.width > 0) {
        sCtx.drawImage(storyStaticCanvas, 0, 0, w, h);
      }

      // Bintang berkelip (setengah bintang di HP agar ekstra ringan)
      const isTouch = isMobileTouchDevice();
      storyStars.forEach((st, idx) => {
        if (isTouch && (idx & 1)) return;
        const a = 0.3 + 0.7 * Math.abs(Math.sin(now * 0.002 + st.phase));
        sCtx.fillStyle = `rgba(224, 242, 254, ${a})`;
        sCtx.fillRect(st.x * w, st.y * h, st.r, st.r);
      });

      // Kabel antar-gedung + paket data bergerak
      for (let i = 0; i < towers.length - 1; i++) {
        const x1 = (towers[i].x + towers[i].w / 2) * w;
        const y1 = groundY - towers[i].h + 16 * sceneScale;
        const x2 = (towers[i + 1].x + towers[i + 1].w / 2) * w;
        const y2 = groundY - towers[i + 1].h + 16 * sceneScale;

        sCtx.save();
        if (isHazard && i === 1) {
          sCtx.strokeStyle = '#ef4444';
          sCtx.setLineDash([8, 8]);
        } else {
          sCtx.strokeStyle = isHazard ? '#f59e0b' : isBright ? '#34d399' : '#38bdf8';
        }
        sCtx.lineWidth = isBright ? 4 : 3;
        sCtx.beginPath();
        sCtx.moveTo(x1, y1);
        sCtx.lineTo(x2, y2);
        sCtx.stroke();
        sCtx.restore();

        if (!(isHazard && i === 1)) {
          const t = (now * 0.0006 + i * 0.3) % 1;
          sCtx.fillStyle = '#facc15';
          sCtx.beginPath();
          sCtx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 4, 0, Math.PI * 2);
          sCtx.fill();
        }
      }

      if (window.Sprites && currStep?.mode === 'dialog') {
        sCtx.save();
        const charScale = Math.max(0.95, 1.45 * sceneScale);
        const charBaseY = groundY - 12;
        sCtx.translate(w * 0.5, charBaseY);
        sCtx.scale(charScale, charScale);
        window.Sprites.drawCharacter(sCtx, 'drbyte', -68, 0, 'right', 0, false, now);
        window.Sprites.drawCharacter(sCtx, 'player', 68, 0, 'left', 0, false, now);
        window.Sprites.drawDataBot(sCtx, 0, -28, now);
        sCtx.restore();
      }

      storyState.rafId = requestAnimationFrame(drawStoryBg);
    };

    renderStoryStep();
    storyState.rafId = requestAnimationFrame(drawStoryBg);
  };

  const startStoryCutscene = (targetMap = 'hub') => {
    const playerName = ui.state.playerName || 'Teknisi Muda';
    const steps = [
      {
        mode: 'narration',
        hazard: false,
        text: 'Tahun 2045. Kota CyberCity tumbuh menjadi kota modern yang seluruh aktivitasnya digerakkan oleh jaringan komputer.'
      },
      {
        mode: 'narration',
        hazard: false,
        text: 'Pelayanan warga, mesin pabrik, transaksi perbankan, hingga ruang operasi rumah sakit bergantung pada aliran data yang stabil.'
      },
      {
        mode: 'narration',
        hazard: true,
        text: 'Namun dalam beberapa bulan terakhir, kota ini dilanda krisis jaringan. Pemasangan kabel yang asal-asalan membuat biaya membengkak dan koneksi sering lumpuh total.'
      },
      {
        mode: 'narration',
        hazard: false,
        text: 'Untuk menyelamatkan infrastruktur kota, Kepala Arsitek Jaringan memanggil seorang teknisi muda baru...'
      },
      {
        mode: 'dialog',
        speaker: 'Dr. Byte',
        role: 'Kepala Arsitek Jaringan',
        avatar: 'drbyte',
        hazard: false,
        text: `Selamat datang di CyberCity, ${playerName}. Aku Dr. Byte, Kepala Arsitek Jaringan kota ini.`
      },
      {
        mode: 'dialog',
        speaker: 'Data-Bot',
        role: 'Kurir Paket Data',
        avatar: 'databot',
        hazard: false,
        text: 'Bip-bip! Aku Data-Bot, kurir paket data. Aku akan ikut ke mana pun kamu pergi!'
      },
      {
        mode: 'dialog',
        speaker: playerName,
        role: 'Teknisi Jaringan Baru',
        avatar: 'player',
        hazard: false,
        text: 'Terima kasih, Dr. Byte. Apa tugas pertamaku hari ini?'
      },
      {
        mode: 'dialog',
        speaker: 'Dr. Byte',
        role: 'Kepala Arsitek Jaringan',
        avatar: 'drbyte',
        hazard: false,
        text: 'Ayo masuk ke Markas Pusat dulu. Di sana ada empat laporan darurat dari gedung-gedung utama kota yang harus kita bereskan satu per satu.'
      }
    ];
    launchStoryPlayer(steps, targetMap);
  };

  // BABAK 6: Ending Cutscene Epilog ala Film + Penghargaan Akhir
  window.startEndingCutscene = () => {
    const playerName = ui.state.playerName || 'Teknisi Muda';
    const steps = [
      {
        mode: 'narration',
        bright: true,
        text: 'Berkat kerja keras seorang teknisi muda, seluruh jaringan komputer di Kota CyberCity kini pulih dan terang benderang.'
      },
      {
        mode: 'narration',
        bright: true,
        text: 'Kantor Kelurahan, Pabrik Otomasi, Kantor Bank, hingga RSUD Terpadu terhubung dengan kabel hemat biaya dan jalur cadangan yang tangguh.'
      },
      {
        mode: 'dialog',
        speaker: 'Dr. Byte',
        role: 'Kepala Arsitek Jaringan',
        avatar: 'drbyte',
        bright: true,
        text: `Luar biasa, ${playerName}! Kamu membuktikan dirimu bukan sekadar teknisi, melainkan arsitek jaringan sejati.`
      },
      {
        mode: 'dialog',
        speaker: 'Data-Bot',
        role: 'Kurir Paket Data',
        avatar: 'databot',
        bright: true,
        text: 'Bip-bip! Zero Packet Drop! Semua paket data di seluruh kota kini mengalir lancar!'
      },
      {
        mode: 'dialog',
        speaker: playerName,
        role: 'Master Arsitek Jaringan',
        avatar: 'player',
        bright: true,
        text: 'Terima kasih atas bimbingannya, Dr. Byte! Ini semua berkat latihan di setiap gedung kota.'
      },
      {
        mode: 'dialog',
        speaker: 'Dr. Byte',
        role: 'Kepala Arsitek Jaringan',
        avatar: 'drbyte',
        bright: true,
        text: 'Mulai hari ini, kamu resmi menyandang gelar Master Arsitek Jaringan! Mode Lab Sandbox di Markas Pusat juga kini terbuka untukmu.'
      }
    ];

    launchStoryPlayer(steps, 'hub', () => {
      ui.completeEpilogue();
      audio.playVictory();
      ui.showScreen('rpg');
      rpg.start('hub');

      // Tampilkan Penghargaan Akhir: 4 Soal Refleksi LKPD + Tombol Sertifikat Kelulusan Digital
      document.getElementById('vic-title').textContent = 'SELAMAT! KOTA CYBERCITY PULIH!';
      document.getElementById('vic-stars').textContent = `Total: ${ui.getTotalStars()} / 12 ★`;
      document.getElementById('vic-rank').textContent = `Pangkat Resmi: ${ui.getRankName()}`;
      document.getElementById('vic-score').textContent = 'Mode Lab Sandbox kini resmi terbuka di Markas Pusat!';
      const lkpdEl = document.getElementById('vic-lkpd-questions');
      if (lkpdEl) {
        lkpdEl.innerHTML = window.GAME_DATA.LKPD_FINAL_QUESTIONS.map((q) => `<p>${q}</p>`).join('');
      }
      document.getElementById('btn-vic-cert')?.classList.remove('hidden');
      ui.openModal('modal-victory');
    });
  };

  // Mulai alur: cek nama (wajib diisi) -> Loading Screen -> Story Cutscene -> Masuk Game + Panduan
  let pendingIsNewGame = false;
  let namePromptAllowCancel = true;
  let skipPostNameLoading = false;

  const beginEntryFlow = (targetMap = 'hub', isNewGame = false, allowCancel = true, skipLoadingAfterName = false) => {
    pendingTargetMap = targetMap;
    pendingIsNewGame = isNewGame;
    namePromptAllowCancel = allowCancel;
    skipPostNameLoading = skipLoadingAfterName;
    const nameInput = document.getElementById('student-name-input');
    const errEl = document.getElementById('name-error-msg');
    const cancelBtn = document.getElementById('btn-cancel-name');
    if (cancelBtn) cancelBtn.classList.toggle('hidden', !allowCancel);
    if (errEl) errEl.classList.add('hidden');
    if (nameInput) {
      nameInput.classList.remove('input-invalid');
      nameInput.value = isNewGame ? '' : (ui.state.playerName || '');
    }
    audio.playInteract();
    ui.openModal('modal-name-prompt');
    setTimeout(() => nameInput?.focus(), 60);
  };

  const submitStudentName = () => {
    const nameInput = document.getElementById('student-name-input');
    const errEl = document.getElementById('name-error-msg');
    const rawName = nameInput ? nameInput.value.trim() : '';

    if (!rawName) {
      audio.playError();
      if (errEl) errEl.classList.remove('hidden');
      if (nameInput) {
        nameInput.classList.add('input-invalid');
        nameInput.focus();
      }
      return;
    }

    if (errEl) errEl.classList.add('hidden');
    nameInput?.classList.remove('input-invalid');
    if (pendingIsNewGame) {
      ui.startNewGame(rawName);
      pendingIsNewGame = false;
    } else {
      ui.state.playerName = rawName;
      ui.saveState();
    }
    const shouldSkipLoader = skipPostNameLoading;
    skipPostNameLoading = false;
    namePromptAllowCancel = true;
    document.getElementById('btn-cancel-name')?.classList.remove('hidden');
    ui.closeModal('modal-name-prompt');

    audio.playInteract();
    const launchTarget = () => {
      if (pendingTargetMap === 'sandbox') {
        ui.showScreen('blueprint');
        window.blueprintEngine.loadLevel('sandbox');
      } else {
        startStoryCutscene(pendingTargetMap);
      }
    };
    if (shouldSkipLoader) {
      launchTarget();
    } else {
      runLoadingTransition(launchTarget);
    }
    requestMobileFullscreen();
  };

  // Home Screen & Story Buttons
  document.getElementById('btn-start-game')?.addEventListener('click', () => beginEntryFlow('hub', true, true, false));
  document.getElementById('btn-confirm-name')?.addEventListener('click', submitStudentName);
  document.getElementById('student-name-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitStudentName();
  });
  document.getElementById('btn-story-cinema-next')?.addEventListener('click', advanceStoryCutscene);
  document.getElementById('btn-story-next')?.addEventListener('click', advanceStoryCutscene);
  document.getElementById('btn-story-skip')?.addEventListener('click', () => {
    if (!storyState) return;
    const targetMap = storyState.targetMap;
    audio.playInteract();
    stopStoryCutscene();
    enterRpgWorld(targetMap, true);
  });
  document.getElementById('btn-close-ingame-guide')?.addEventListener('click', () => {
    audio.playInteract();
    ui.closeModal('modal-ingame-guide');
    requestMobileFullscreen();
  });

  // Kartu preview level di Modal Pilih Misi
  for (let lvl = 1; lvl <= 4; lvl++) {
    document.getElementById(`card-level-${lvl}`)?.addEventListener('click', () => {
      if (!ui.isLevelUnlocked(lvl)) {
        audio.playError();
        return;
      }
      ui.closeModal('modal-levels');
      requestMobileFullscreen();
      if (!ui.state.playerName) {
        beginEntryFlow(`map${lvl}`);
      } else {
        enterRpgWorld(`map${lvl}`, false, true);
      }
    });
  }
  document.getElementById('card-sandbox')?.addEventListener('click', () => {
    if (!ui.isLevelUnlocked('sandbox')) {
      audio.playError();
      return;
    }
    ui.closeModal('modal-levels');
    requestMobileFullscreen();
    if (!ui.state.playerName) {
      beginEntryFlow('sandbox');
      return;
    }
    audio.playInteract();
    runLoadingTransition(() => {
      ui.showScreen('blueprint');
      window.blueprintEngine.loadLevel('sandbox');
    });
  });

  // Tombol Modal Home
  document.getElementById('btn-open-levels')?.addEventListener('click', () => {
    audio.playInteract();
    ui.refreshHomeUI();
    ui.openModal('modal-levels');
  });
  document.getElementById('btn-open-leaderboard')?.addEventListener('click', () => {
    audio.playInteract();
    ui.openModal('modal-leaderboard');
  });
  document.getElementById('btn-open-badges')?.addEventListener('click', () => {
    audio.playInteract();
    ui.openModal('modal-badges');
  });
  document.getElementById('btn-open-howto')?.addEventListener('click', () => {
    audio.playInteract();
    ui.openModal('modal-howto');
  });
  document.getElementById('btn-open-settings')?.addEventListener('click', () => {
    audio.playInteract();
    ui.openModal('modal-settings');
  });

  document.querySelectorAll('.btn-close-modal').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playInteract();
      ui.closeModal(btn.dataset.modal);
    });
  });

  // Audio & Fullscreen Controls
  const isMobileTouchDevice = () => {
    const coarse = window.matchMedia?.('(pointer: coarse)')?.matches;
    const smallTouch = (navigator.maxTouchPoints > 0) && Math.min(window.screen?.width || 9999, window.screen?.height || 9999) <= 950;
    return Boolean(coarse || smallTouch);
  };

  const requestMobileFullscreen = () => {
    if (!isMobileTouchDevice()) return;
    const el = document.documentElement;
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (!fsEl) {
      const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (typeof req === 'function') {
        try {
          Promise.resolve(req.call(el))
            .then(() => {
              window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {});
            })
            .catch(() => {});
        } catch (_) {}
      }
    } else {
      window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {});
    }
  };

  const toggleMute = () => {
    audio.toggleMute();
    syncAudioButtons();
  };
  const toggleFullscreen = () => {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (!fsEl) {
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (typeof req === 'function') {
        try {
          Promise.resolve(req.call(el))
            .then(() => {
              if (isMobileTouchDevice()) {
                window.screen?.orientation?.lock?.('landscape')?.catch?.(() => {});
              }
            })
            .catch(() => {});
        } catch (_) {}
      }
    } else {
      const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (typeof exit === 'function') {
        try { Promise.resolve(exit.call(document)).catch(() => {}); } catch (_) {}
      }
    }
  };

  document.getElementById('setting-fullscreen')?.addEventListener('click', toggleFullscreen);
  document.getElementById('btn-rpg-fullscreen')?.addEventListener('click', () => {
    audio.playInteract();
    toggleFullscreen();
  });
  document.getElementById('btn-bp-fullscreen')?.addEventListener('click', () => {
    audio.playInteract();
    toggleFullscreen();
  });

  musicSlider?.addEventListener('input', (e) => {
    audio.setMusicVolume(Number(e.target.value) / 100);
  });
  sfxSlider?.addEventListener('input', (e) => {
    audio.setSfxVolume(Number(e.target.value) / 100);
  });
  document.getElementById('setting-reset-progress')?.addEventListener('click', () => {
    if (confirm('Yakin ingin menghapus seluruh progres bintang dan lencana?')) {
      ui.resetProgress();
      ui.closeModal('modal-settings');
    }
  });

  // Pause Menu (Stardew × CyberRoute) & RPG Dialog Buttons
  let openedSettingsFromPause = false;
  const openPauseMenu = () => {
    rpg.keys = {};
    rpg.player.isMoving = false;
    const info = document.getElementById('pause-player-info');
    const rankInfo = document.getElementById('pause-rank-info');
    const starsInfo = document.getElementById('pause-stars-info');
    const pauseAvatar = document.getElementById('pause-avatar');
    if (info) info.textContent = ui.state.playerName || 'Teknisi Muda';
    if (rankInfo) rankInfo.textContent = ui.getRankName();
    if (starsInfo) starsInfo.textContent = `★ ${ui.getTotalStars()} / 12 Bintang`;
    if (pauseAvatar && typeof window.Sprites?.drawAvatar === 'function') {
      window.Sprites.drawAvatar(pauseAvatar, 'player');
    }
    audio.playInteract();
    ui.openModal('modal-pause');
  };
  const closePauseMenu = () => {
    audio.playInteract();
    ui.closeModal('modal-pause');
  };

  document.getElementById('btn-rpg-pause')?.addEventListener('click', openPauseMenu);
  document.getElementById('rpg-mission-trigger')?.addEventListener('click', () => {
    if (document.querySelector('.modal-backdrop:not(.hidden)')) return;
    rpg.keys = {};
    rpg.player.isMoving = false;
    audio.playInteract();
    ui.openModal('modal-rpg-mission');
  });
  document.getElementById('modal-rpg-mission')?.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'modal-rpg-mission') {
      audio.playInteract();
      ui.closeModal('modal-rpg-mission');
    }
  });
  document.getElementById('btn-pause-resume')?.addEventListener('click', closePauseMenu);
  document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
    audio.playInteract();
    ui.closeModal('modal-pause');
    ui.openModal('modal-confirm-restart');
  });
  document.getElementById('btn-cancel-restart')?.addEventListener('click', () => {
    audio.playInteract();
    ui.closeModal('modal-confirm-restart');
    openPauseMenu();
  });
  document.getElementById('btn-confirm-restart')?.addEventListener('click', () => {
    audio.playInteract();
    ui.closeModal('modal-confirm-restart');
    rpg.stop();
    window.blueprintEngine?.stop();
    ui.closeDialog();
    ui.resetProgress(true);
    ui.showScreen('home');
    runLoadingTransition(() => {
      beginEntryFlow('hub', true, false, true);
    });
  });
  document.getElementById('btn-pause-settings')?.addEventListener('click', () => {
    audio.playInteract();
    openedSettingsFromPause = true;
    ui.closeModal('modal-pause');
    ui.openModal('modal-settings');
  });
  document.getElementById('btn-pause-mainmenu')?.addEventListener('click', () => {
    audio.playInteract();
    ui.closeModal('modal-pause');
    rpg.stop();
    ui.closeDialog();
    ui.showScreen('home');
  });

  document.querySelector('#modal-settings .btn-close-modal')?.addEventListener('click', () => {
    if (openedSettingsFromPause) {
      openedSettingsFromPause = false;
      openPauseMenu();
    }
  });

  document.getElementById('btn-dialog-next')?.addEventListener('click', () => {
    ui.advanceDialog();
  });

  // Tombol Kembali & Info Misi di Blueprint
  const openBpInfoModal = () => {
    if (window.blueprintEngine?.mentorPopupOpen) return;
    audio.playInteract();
    ui.openModal('modal-bp-info');
  };
  document.getElementById('btn-bp-info')?.addEventListener('click', openBpInfoModal);
  document.getElementById('bp-level-group')?.addEventListener('click', openBpInfoModal);
  document.getElementById('btn-bp-back')?.addEventListener('click', () => {
    audio.playInteract();
    window.blueprintEngine.stop();
    ui.showScreen('rpg');
    rpg.start(rpg.currentMapId, true);
  });

  // Tombol Modal Victory (Ulangi / Lanjut ke Peta)
  document.getElementById('btn-vic-retry')?.addEventListener('click', () => {
    audio.playInteract();
    ui.closeModal('modal-victory');
    window.blueprintEngine.loadLevel(window.blueprintEngine.levelId);
  });
  document.getElementById('btn-vic-cert')?.addEventListener('click', () => {
    audio.playInteract();
    ui.closeModal('modal-victory');
    ui.openCertificateModal();
  });
  document.getElementById('btn-cert-download')?.addEventListener('click', () => {
    audio.playInteract();
    ui.downloadCertificatePng();
  });
  document.getElementById('btn-cert-print')?.addEventListener('click', () => {
    audio.playInteract();
    window.print();
  });

  document.getElementById('btn-vic-next')?.addEventListener('click', () => {
    audio.playInteract();
    const wonLevel = window.blueprintEngine.levelId;
    const wasWon = window.blueprintEngine.simState === 'won';
    ui.closeModal('modal-victory');
    window.blueprintEngine.stop();
    ui.showScreen('rpg');
    rpg.start(rpg.currentMapId, true);

    // Setelah menang dan kembali ke peta gedung, NPC langsung memberi dialog apresiasi
    if (wasWon && typeof wonLevel === 'number') {
      const mapData = window.GAME_DATA.RPG_MAPS[rpg.currentMapId];
      const npc = mapData?.npcs?.[0];
      if (npc && npc.dialogAfter) {
        ui.openDialog(npc.name, npc.role, npc.id, npc.dialogAfter);
      }
    }
  });

  // Global Keyboard Controls (Story Spasi + RPG WASD, Arrow, E, Spasi, Esc)
  window.addEventListener('keydown', (e) => {
    const storyVisible = !document.getElementById('story-screen').classList.contains('hidden');
    if (storyVisible) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (!e.repeat) advanceStoryCutscene();
      }
      return;
    }

    const blueprintVisible = !document.getElementById('blueprint-screen')?.classList.contains('hidden');
    if (blueprintVisible) {
      if (window.blueprintEngine?.mentorPopupOpen && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) {
        e.preventDefault();
        if (!e.repeat) {
          audio.playInteract();
          window.blueprintEngine.advanceMentorPopup();
        }
      }
      return;
    }

    const rpgVisible = !document.getElementById('rpg-screen').classList.contains('hidden');
    if (!rpgVisible) return;

    if (e.code === 'Escape') {
      if (ui.activeDialog) {
        ui.closeDialog();
      } else if (!document.getElementById('modal-confirm-restart')?.classList.contains('hidden')) {
        ui.closeModal('modal-confirm-restart');
        openPauseMenu();
      } else if (!document.getElementById('modal-settings')?.classList.contains('hidden')) {
        ui.closeModal('modal-settings');
        if (openedSettingsFromPause) {
          openedSettingsFromPause = false;
          openPauseMenu();
        }
      } else if (!document.getElementById('modal-rpg-mission')?.classList.contains('hidden')) {
        ui.closeModal('modal-rpg-mission');
      } else if (!document.getElementById('modal-pause')?.classList.contains('hidden')) {
        closePauseMenu();
      } else if (!document.querySelector('.modal-backdrop:not(.hidden)')) {
        openPauseMenu();
      }
      return;
    }

    // Jika sedang Pause atau ada modal terbuka, blokir seluruh input game (WASD, E, Spasi)
    const hasOpenModal = document.querySelector('.modal-backdrop:not(.hidden)') !== null;
    if (hasOpenModal) return;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    if (e.code === 'KeyE' || e.code === 'Space') {
      if (!e.repeat) rpg.interact();
      return;
    }

    rpg.setKey(e.code, true);
  });

  window.addEventListener('keyup', (e) => {
    rpg.setKey(e.code, false);
  });

  // =========================================================================
  // ANIMATED CYBERCITY SCENIC BACKDROP (STARDEW-INSPIRED MAIN MENU)
  // =========================================================================
  const bgCanvas = document.getElementById('home-bg-canvas');
  if (bgCanvas) {
    const bgCtx = bgCanvas.getContext('2d');
    const stars = Array.from({ length: 65 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.62,
      r: Math.random() > 0.7 ? 2.5 : 1.5,
      phase: Math.random() * Math.PI * 2
    }));
    const clouds = [
      { x: 0.12, y: 0.16, w: 120, speed: 0.008 },
      { x: 0.55, y: 0.12, w: 150, speed: 0.006 },
      { x: 0.82, y: 0.24, w: 100, speed: 0.01 }
    ];
    const flyers = [
      { x: -0.05, y: 0.34, speed: 0.035 },
      { x: 0.45, y: 0.22, speed: 0.025 }
    ];

    let lastBg = performance.now();
    let homeBgRunning = false;
    let homeStaticCanvas = null;
    let homeStaticKey = '';
    const homeScreenEl = document.getElementById('home-screen');

    const renderHomeBg = (now) => {
      const homeVisible = homeScreenEl && !homeScreenEl.classList.contains('hidden');
      if (!homeVisible) {
        homeBgRunning = false;
        return;
      }
      const dt = Math.min(0.05, (now - lastBg) / 1000);
      lastBg = now;

      {
        const w = bgCanvas.clientWidth || window.innerWidth;
        const h = bgCanvas.clientHeight || window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const tw = Math.max(1, Math.floor(w * dpr));
        const th = Math.max(1, Math.floor(h * dpr));
        if (bgCanvas.width !== tw || bgCanvas.height !== th) {
          bgCanvas.width = tw;
          bgCanvas.height = th;
        }
        bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const baseLine = h - 42;
        const hKey = `${tw}x${th}`;
        if (!homeStaticCanvas || homeStaticKey !== hKey) {
          if (!homeStaticCanvas && typeof document.createElement === 'function') {
            homeStaticCanvas = document.createElement('canvas');
          }
          if (homeStaticCanvas) {
            homeStaticCanvas.width = tw;
            homeStaticCanvas.height = th;
            const hc = homeStaticCanvas.getContext('2d');
            hc.setTransform(dpr, 0, 0, dpr, 0, 0);

            const sky = hc.createLinearGradient(0, 0, 0, h);
            sky.addColorStop(0, '#070e22');
            sky.addColorStop(0.5, '#13264a');
            sky.addColorStop(0.85, '#23426d');
            sky.addColorStop(1, '#365880');
            hc.fillStyle = sky;
            hc.fillRect(0, 0, w, h);

            hc.fillStyle = '#fef08a';
            hc.beginPath();
            hc.arc(w * 0.87, h * 0.17, 24, 0, Math.PI * 2);
            hc.fill();
            hc.fillStyle = '#0c1833';
            hc.beginPath();
            hc.arc(w * 0.87 + 8, h * 0.17 - 4, 20, 0, Math.PI * 2);
            hc.fill();

            hc.fillStyle = '#0a1428';
            for (let i = 0; i < 16; i++) {
              const fh = 70 + ((i * 53) % 95);
              hc.fillRect((i / 16) * w, baseLine - fh, w / 15, fh);
            }

            const buildings = [
              { x: 0.02, w: 0.09, h: 145, type: 'office' },
              { x: 0.12, w: 0.08, h: 195, type: 'bank' },
              { x: 0.21, w: 0.11, h: 125, type: 'factory' },
              { x: 0.34, w: 0.08, h: 160, type: 'office' },
              { x: 0.59, w: 0.09, h: 175, type: 'rs' },
              { x: 0.69, w: 0.10, h: 215, type: 'bank' },
              { x: 0.80, w: 0.09, h: 140, type: 'factory' },
              { x: 0.90, w: 0.08, h: 180, type: 'office' }
            ];
            buildings.forEach((b, idx) => {
              const bx = b.x * w;
              const bw = b.w * w;
              const by = baseLine - b.h;
              hc.fillStyle = '#334155';
              if (b.type === 'factory') {
                hc.fillRect(bx + bw * 0.22, by - 22, 10, 22);
                hc.fillRect(bx + bw * 0.62, by - 16, 10, 16);
              } else {
                hc.fillRect(bx + bw / 2 - 2, by - 22, 3, 22);
                hc.fillStyle = idx % 2 === 0 ? '#38bdf8' : '#facc15';
                hc.fillRect(bx + bw / 2 - 3, by - 25, 6, 4);
              }
              hc.fillStyle = '#0d1930';
              hc.fillRect(bx, by, bw, b.h);
              hc.fillStyle = '#1e355d';
              hc.fillRect(bx, by, bw, 6);
              for (let wy = by + 18; wy < baseLine - 18; wy += 20) {
                for (let wx = bx + 10; wx < bx + bw - 14; wx += 18) {
                  const lit = ((wx + wy + idx * 7) % 5) !== 0;
                  hc.fillStyle = lit ? 'rgba(250, 204, 21, 0.58)' : 'rgba(56, 189, 248, 0.25)';
                  hc.fillRect(wx, wy, 8, 10);
                }
              }
              if (b.type === 'rs') {
                hc.fillStyle = '#ef4444';
                hc.fillRect(bx + bw / 2 - 3, by + 12, 6, 16);
                hc.fillRect(bx + bw / 2 - 8, by + 17, 16, 6);
              }
            });

            hc.fillStyle = '#070d1a';
            hc.fillRect(0, baseLine, w, 42);
            hc.fillStyle = '#1e293b';
            hc.fillRect(0, baseLine, w, 5);
            [0.09, 0.31, 0.68, 0.89].forEach((lx) => {
              const px = w * lx;
              hc.fillStyle = '#475569';
              hc.fillRect(px - 1, baseLine - 28, 3, 28);
              hc.fillStyle = '#facc15';
              hc.fillRect(px - 3, baseLine - 31, 7, 4);
            });
            homeStaticKey = hKey;
          }
        }

        if (homeStaticCanvas && homeStaticCanvas.width > 0) {
          bgCtx.drawImage(homeStaticCanvas, 0, 0, w, h);
        }

        const isTouch = isMobileTouchDevice();
        stars.forEach((s, idx) => {
          if (isTouch && (idx & 1)) return;
          const alpha = 0.35 + 0.65 * Math.abs(Math.sin(now * 0.002 + s.phase));
          bgCtx.fillStyle = `rgba(224, 242, 254, ${alpha})`;
          bgCtx.fillRect(s.x * w, s.y * h, s.r, s.r);
        });

        clouds.forEach((c) => {
          c.x += c.speed * dt;
          if (c.x > 1.15) c.x = -0.15;
          const cx = c.x * w;
          const cy = c.y * h;
          bgCtx.fillStyle = 'rgba(186, 230, 253, 0.2)';
          bgCtx.fillRect(cx, cy, c.w, 18);
          bgCtx.fillRect(cx + 18, cy - 12, c.w - 36, 12);
          bgCtx.fillRect(cx + 32, cy - 20, c.w - 68, 8);
          bgCtx.fillStyle = 'rgba(125, 211, 252, 0.12)';
          bgCtx.fillRect(cx + 6, cy + 14, c.w - 12, 4);
        });

        const links = [
          [0.06, baseLine - 145, 0.16, baseLine - 195],
          [0.16, baseLine - 195, 0.26, baseLine - 125],
          [0.63, baseLine - 175, 0.74, baseLine - 215],
          [0.74, baseLine - 215, 0.84, baseLine - 140]
        ];
        links.forEach(([x1, y1, x2, y2], i) => {
          bgCtx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
          bgCtx.lineWidth = 2;
          bgCtx.beginPath();
          bgCtx.moveTo(x1 * w, y1);
          bgCtx.lineTo(x2 * w, y2);
          bgCtx.stroke();

          const pt = (now * 0.00045 + i * 0.27) % 1;
          bgCtx.fillStyle = '#facc15';
          bgCtx.beginPath();
          bgCtx.arc((x1 + (x2 - x1) * pt) * w, y1 + (y2 - y1) * pt, 3, 0, Math.PI * 2);
          bgCtx.fill();
        });

        flyers.forEach((f) => {
          f.x += f.speed * dt;
          if (f.x > 1.08) f.x = -0.08;
          if (window.Sprites) {
            window.Sprites.drawDataBot(bgCtx, f.x * w, f.y * h, now);
          }
        });
      }
      requestAnimationFrame(renderHomeBg);
    };

    const ensureHomeBg = () => {
      if (!homeBgRunning && homeScreenEl && !homeScreenEl.classList.contains('hidden')) {
        homeBgRunning = true;
        lastBg = performance.now();
        requestAnimationFrame(renderHomeBg);
      }
    };
    if (homeScreenEl) {
      new MutationObserver(ensureHomeBg).observe(homeScreenEl, { attributes: true, attributeFilter: ['class'] });
    }
    ensureHomeBg();
  }

  // =========================================================================
  // KONTROL SENTUH STORY/DIALOG & WAJIB LANDSCAPE MOBILE (AUTO-PAUSE)
  // =========================================================================
  document.getElementById('story-screen')?.addEventListener('click', (e) => {
    if (e.target.closest('#btn-story-skip') || e.target.closest('#btn-story-cinema-next') || e.target.closest('#btn-story-next')) {
      return;
    }
    advanceStoryCutscene();
  });

  document.getElementById('rpg-dialog')?.addEventListener('click', (e) => {
    if (e.target.closest('#btn-dialog-next')) return;
    if (ui.activeDialog) {
      audio.playInteract();
      ui.advanceDialog();
    }
  });

  document.getElementById('bp-dialog-card')?.addEventListener('click', (e) => {
    if (e.target.closest('#btn-bp-dialog-next')) return;
    if (window.blueprintEngine?.mentorPopupOpen) {
      audio.playInteract();
      window.blueprintEngine.advanceMentorPopup();
    }
  });

  const rotateOverlay = document.getElementById('rotate-overlay');
  const syncOrientationGuard = () => {
    const isPortrait = window.innerHeight > window.innerWidth;
    const shouldLock = isMobileTouchDevice() && isPortrait;
    if (rotateOverlay) {
      rotateOverlay.classList.toggle('hidden', !shouldLock);
    }
    rpg.setOrientationPaused?.(shouldLock);
    window.blueprintEngine?.setOrientationPaused?.(shouldLock);
  };

  window.addEventListener('resize', syncOrientationGuard);
  window.addEventListener('orientationchange', syncOrientationGuard);
  try {
    window.matchMedia?.('(orientation: portrait)')?.addEventListener?.('change', syncOrientationGuard);
  } catch (_) {}
  syncOrientationGuard();
});
