/**
 * RpgEngine — Mesin Eksplorasi 2D Top-Down RPG (WASD, Collision, Data-Bot Follower, [E] Interaction)
 * Berjalan pada <canvas id="rpg-canvas"> (1280x720).
 */
class RpgEngine {
  constructor() {
    this.canvas = document.getElementById('rpg-canvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.running = false;
    this.rafId = null;

    this.currentMapId = 'hub';
    this.keys = {};
    this.player = {
      x: 640,
      y: 500,
      dir: 'down',
      speed: 240,
      animFrame: 0,
      isMoving: false,
      stepTimer: 0
    };
    this.dataBot = {
      x: 600,
      y: 520
    };
    this.nearbyTarget = null;
    this.camera = { x: 0, y: 0 };
    this.vehicles = [];
    this._staticMapCanvas = null;
    this._staticMapKey = '';
    this.lastTime = 0;
    this.orientationPaused = false;
    this.tapPath = [];
    this.tapMarker = null;
    this.pendingInteractTarget = null;
    this.tapStuckTimer = 0;
    this._bindTouchEvents();
  }

  setOrientationPaused(paused) {
    this.orientationPaused = !!paused;
    if (this.orientationPaused) {
      this.keys = {};
      this.player.isMoving = false;
    }
  }

  _bindTouchEvents() {
    if (this.canvas) {
      this.canvas.addEventListener('pointerdown', (e) => {
        if (e.button === 2 || this.orientationPaused) return;
        const isDialogOpen = window.uiManager && window.uiManager.activeDialog !== null;
        const hasOpenModal = document.querySelector('.modal-backdrop:not(.hidden)') !== null;
        if (isDialogOpen || hasOpenModal || !this.running) return;
        if (e.pointerType === 'touch' || e.pointerType === 'pen') {
          this._handleRpgTap(e.clientX, e.clientY);
        } else if (window.matchMedia?.('(pointer: coarse)')?.matches) {
          this._handleRpgTap(e.clientX, e.clientY);
        }
      });
    }
    const promptEl = document.getElementById('floating-prompt');
    if (promptEl) {
      promptEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.orientationPaused) return;
        this.interact();
      });
    }
  }

  _getRpgWorldTap(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const vx = ((clientX - rect.left) / (rect.width || 1)) * 1280;
    const vy = ((clientY - rect.top) / (rect.height || 1)) * 720;
    return {
      x: vx + this.camera.x,
      y: vy + this.camera.y
    };
  }

  _isWalkableTile(gx, gy) {
    const mapData = window.GAME_DATA.RPG_MAPS[this.currentMapId];
    if (!mapData || gy < 0 || gy >= mapData.grid.length || gx < 0 || gx >= mapData.grid[0].length) return false;
    const ch = mapData.grid[gy][gx];
    if (ch !== '.' && ch !== 'R' && ch !== '=' && ch !== 'Y' && ch !== 'N') return false;
    return !mapData.npcs.some((npc) => npc.gx === gx && npc.gy === gy);
  }

  _findTapPath(targetX, targetY, interactTarget = null) {
    const mapData = window.GAME_DATA.RPG_MAPS[this.currentMapId];
    const ts = window.Sprites.TILE_SIZE;
    if (!mapData) return [];

    const rows = mapData.grid.length;
    const cols = mapData.grid[0].length;
    const sx = Math.max(0, Math.min(cols - 1, Math.floor(this.player.x / ts)));
    const sy = Math.max(0, Math.min(rows - 1, Math.floor((this.player.y - 8) / ts)));
    const tx = Math.max(0, Math.min(cols - 1, Math.floor(targetX / ts)));
    const ty = Math.max(0, Math.min(rows - 1, Math.floor((targetY - 8) / ts)));

    const key = (x, y) => `${x},${y}`;
    const queue = [[sx, sy]];
    const visited = new Set([key(sx, sy)]);
    const parent = new Map();
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    let goalKey = null;
    while (queue.length > 0) {
      const [cx, cy] = queue.shift();
      const k = key(cx, cy);
      if (interactTarget) {
        const px = cx * ts + ts / 2;
        const py = cy * ts + ts / 2 + 6;
        if (Math.hypot(px - interactTarget.x, py - interactTarget.y) < 74) {
          goalKey = k;
          break;
        }
      } else if (cx === tx && cy === ty && this._isWalkableTile(cx, cy)) {
        goalKey = k;
        break;
      }

      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        const nk = key(nx, ny);
        if (visited.has(nk)) continue;
        if (!this._isWalkableTile(nx, ny)) continue;
        visited.add(nk);
        parent.set(nk, k);
        queue.push([nx, ny]);
      }
    }

    // Jika mengetuk tile tembok/meja (bukan objek interaksi), cari tile walkable terdekat ke titik tap
    if (!goalKey && !interactTarget) {
      let bestDist = Infinity;
      for (const vk of visited) {
        const [vx, vy] = vk.split(',').map(Number);
        const px = vx * ts + ts / 2;
        const py = vy * ts + ts / 2 + 6;
        const d = Math.hypot(px - targetX, py - targetY);
        if (d < bestDist && d <= ts * 2.2) {
          bestDist = d;
          goalKey = vk;
        }
      }
    }

    if (!goalKey) return [];

    const tilePath = [];
    let cur = goalKey;
    while (cur && cur !== key(sx, sy)) {
      const [px, py] = cur.split(',').map(Number);
      tilePath.unshift({ x: px * ts + ts / 2, y: py * ts + ts / 2 + 6 });
      cur = parent.get(cur);
    }

    if (!interactTarget && tilePath.length > 0 && !this._isBlocked(targetX, targetY)) {
      tilePath[tilePath.length - 1] = { x: targetX, y: targetY };
    }
    return tilePath;
  }

  _handleRpgTap(clientX, clientY) {
    const mapData = window.GAME_DATA.RPG_MAPS[this.currentMapId];
    if (!mapData) return;
    const ts = window.Sprites.TILE_SIZE;
    const wPos = this._getRpgWorldTap(clientX, clientY);

    // Cek apakah jari menyentuh NPC, Pintu Portal, atau Meja Interaktif
    const objs = [];
    mapData.npcs.forEach((npc) => objs.push({ kind: 'npc', data: npc, x: npc.gx * ts + ts / 2, y: npc.gy * ts + ts / 2 + 8 }));
    mapData.portals.forEach((p) => objs.push({ kind: 'portal', data: p, x: p.gx * ts + ts / 2, y: p.gy * ts + ts / 2 + 8 }));
    mapData.interactables.forEach((item) => objs.push({ kind: 'interactable', data: item, x: item.gx * ts + ts / 2, y: item.gy * ts + ts / 2 + 8 }));

    let tappedObj = null;
    let bestD = 48;
    for (const o of objs) {
      const d = Math.hypot(wPos.x - o.x, wPos.y - o.y);
      if (d < bestD) {
        bestD = d;
        tappedObj = o;
      }
    }

    if (tappedObj) {
      const playerDist = Math.hypot(this.player.x - tappedObj.x, this.player.y - tappedObj.y);
      if (playerDist < 78) {
        this.tapPath = [];
        this.tapMarker = null;
        this.pendingInteractTarget = null;
        this._detectNearby();
        this.interact();
        return;
      }
      const path = this._findTapPath(tappedObj.x, tappedObj.y, tappedObj);
      if (path.length) {
        this.tapPath = path;
        this.pendingInteractTarget = tappedObj;
        this.tapMarker = { x: tappedObj.x, y: tappedObj.y, createdAt: performance.now() };
        this.tapStuckTimer = 0;
      }
      return;
    }

    this.pendingInteractTarget = null;
    const path = this._findTapPath(wPos.x, wPos.y, null);
    if (path.length) {
      const last = path[path.length - 1];
      this.tapPath = path;
      this.tapMarker = { x: last.x, y: last.y, createdAt: performance.now() };
      this.tapStuckTimer = 0;
    }
  }

  start(mapId = 'hub', preservePosition = false) {
    if (!preservePosition) {
      this.loadMap(mapId);
    } else {
      const mapData = window.GAME_DATA.RPG_MAPS[this.currentMapId];
      if (mapData && window.uiManager) {
        window.uiManager.refreshRpgHud(mapData.name, this.currentMapId);
      }
    }
    if (!this.running) {
      this.running = true;
      this.lastTime = performance.now();
      const loop = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (now - this.lastTime) / 1000);
        this.lastTime = now;
        this.update(dt, now);
        this.render(now);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.keys = {};
    this.tapPath = [];
    this.tapMarker = null;
    this.pendingInteractTarget = null;
    this._hidePrompt();
  }

  loadMap(mapId, customSpawn = null) {
    const mapData = window.GAME_DATA.RPG_MAPS[mapId];
    if (!mapData) return;
    this.currentMapId = mapId;
    this.tapPath = [];
    this.tapMarker = null;
    this.pendingInteractTarget = null;
    this.tapStuckTimer = 0;
    const ts = window.Sprites.TILE_SIZE;
    const spawn = customSpawn || mapData.spawn;
    this.player.x = spawn.x * ts;
    this.player.y = spawn.y * ts;
    this.player.dir = 'down';
    this.dataBot.x = this.player.x - 40;
    this.dataBot.y = this.player.y + 12;

    const mapCols = mapData.grid[0].length;
    const mapRows = mapData.grid.length;
    const maxCamX = Math.max(0, mapCols * ts - 1280);
    const maxCamY = Math.max(0, mapRows * ts - 720);
    this.camera.x = Math.max(0, Math.min(maxCamX, this.player.x - 640));
    this.camera.y = Math.max(0, Math.min(maxCamY, this.player.y - 360));

    // Kendaraan lalu-lalang di jalan aspal Plaza CyberCity (row 6 -> kanan, row 7 -> kiri)
    if (mapId === 'hub') {
      this.vehicles = [
        { type: 'car', x: 180, y: 6.5 * ts, dir: 1, speed: 155, color: '#0ea5e9', stopped: false },
        { type: 'van', x: 860, y: 6.5 * ts, dir: 1, speed: 135, color: '#f59e0b', stopped: false },
        { type: 'car', x: 1540, y: 6.5 * ts, dir: 1, speed: 165, color: '#10b981', stopped: false },
        { type: 'van', x: 460, y: 7.5 * ts, dir: -1, speed: 140, color: '#e2e8f0', stopped: false },
        { type: 'car', x: 1140, y: 7.5 * ts, dir: -1, speed: 160, color: '#ec4899', stopped: false },
        { type: 'car', x: 1820, y: 7.5 * ts, dir: -1, speed: 145, color: '#8b5cf6', stopped: false }
      ];
    } else {
      this.vehicles = [];
    }

    if (window.uiManager) {
      window.uiManager.refreshRpgHud(mapData.name, mapId);
    }
  }

  transitionToMap(mapId, customSpawn = null) {
    const fader = document.getElementById('screen-fader');
    if (fader) fader.classList.add('active');
    setTimeout(() => {
      this.loadMap(mapId, customSpawn);
      setTimeout(() => {
        if (fader) fader.classList.remove('active');
      }, 120);
    }, 220);
  }

  setKey(code, isDown) {
    this.keys[code] = isDown;
  }

  update(dt, now) {
    // Jangan gerakkan karakter jika layar wajib landscape, dialog, atau modal terbuka
    const isDialogOpen = window.uiManager && window.uiManager.activeDialog !== null;
    const hasOpenModal = document.querySelector('.modal-backdrop:not(.hidden)') !== null;
    if (this.orientationPaused || isDialogOpen || hasOpenModal) {
      this.player.isMoving = false;
      if (this.orientationPaused || hasOpenModal) this._hidePrompt();
      return;
    }

    let dx = 0;
    let dy = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) dy -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) dy += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;

    if (dx !== 0 || dy !== 0) {
      this.tapPath = [];
      this.tapMarker = null;
      this.pendingInteractTarget = null;
      this.tapStuckTimer = 0;
    } else if (this.tapPath.length > 0) {
      const wp = this.tapPath[0];
      const vx = wp.x - this.player.x;
      const vy = wp.y - this.player.y;
      const dist = Math.hypot(vx, vy);
      if (dist <= Math.max(8, this.player.speed * dt)) {
        if (!this._isBlocked(wp.x, wp.y)) {
          this.player.x = wp.x;
          this.player.y = wp.y;
        }
        this.tapPath.shift();
        if (this.tapPath.length === 0) {
          this.tapMarker = null;
          if (this.pendingInteractTarget) {
            this.pendingInteractTarget = null;
            this._detectNearby(now);
            this.interact();
          }
        }
      } else {
        dx = vx / dist;
        dy = vy / dist;
      }
    }

    this.player.isMoving = dx !== 0 || dy !== 0;

    if (this.player.isMoving) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;

      if (Math.abs(dx) > Math.abs(dy)) {
        this.player.dir = dx < 0 ? 'left' : 'right';
      } else {
        this.player.dir = dy < 0 ? 'up' : 'down';
      }

      const prevX = this.player.x;
      const prevY = this.player.y;
      const nextX = this.player.x + dx * this.player.speed * dt;
      const nextY = this.player.y + dy * this.player.speed * dt;

      if (!this._isBlocked(nextX, this.player.y)) {
        this.player.x = nextX;
      }
      if (!this._isBlocked(this.player.x, nextY)) {
        this.player.y = nextY;
      }

      if (this.tapPath.length > 0) {
        if (Math.hypot(this.player.x - prevX, this.player.y - prevY) < 0.2) {
          this.tapStuckTimer += dt;
          if (this.tapStuckTimer > 0.45) {
            this.tapPath = [];
            this.tapMarker = null;
            this.pendingInteractTarget = null;
            this.tapStuckTimer = 0;
          }
        } else {
          this.tapStuckTimer = 0;
        }
      }

      this.player.animFrame += dt * 24;
      this.player.stepTimer += dt;
      if (this.player.stepTimer >= 0.28) {
        this.player.stepTimer = 0;
        if (window.audioManager) window.audioManager.playStep();
      }
    }

    // Smooth lerp Data-Bot mengikuti di belakang player
    const offsetMap = {
      down: { ox: -34, oy: -28 },
      up: { ox: 34, oy: 28 },
      left: { ox: 38, oy: -12 },
      right: { ox: -38, oy: -12 }
    };
    const off = offsetMap[this.player.dir] || offsetMap.down;
    const targetBotX = this.player.x + off.ox;
    const targetBotY = this.player.y + off.oy;
    this.dataBot.x += (targetBotX - this.dataBot.x) * Math.min(1, dt * 5.5);
    this.dataBot.y += (targetBotY - this.dataBot.y) * Math.min(1, dt * 5.5);

    // Update kendaraan di Plaza: berhenti jika mengenai/terhalang pemain, jalan lagi jika aman
    const mapData = window.GAME_DATA.RPG_MAPS[this.currentMapId];
    if (this.currentMapId === 'hub' && mapData && this.vehicles.length) {
      const ts = window.Sprites.TILE_SIZE;
      const mapWidth = mapData.grid[0].length * ts;
      for (const v of this.vehicles) {
        const hitPlayer = Math.abs(this.player.y - v.y) < 36 && (
          (Math.abs(this.player.x - v.x) < 48) ||
          ((this.player.x - v.x) * v.dir > 0 && (this.player.x - v.x) * v.dir < 64)
        );
        const blockedByAhead = this.vehicles.some((other) => {
          if (other === v || other.dir !== v.dir || Math.abs(other.y - v.y) > 10) return false;
          const distAhead = (other.x - v.x) * v.dir;
          return distAhead > 0 && distAhead < 105;
        });

        if (hitPlayer || blockedByAhead) {
          v.stopped = true;
        } else {
          v.stopped = false;
          v.x += v.dir * v.speed * dt;
          if (v.dir > 0 && v.x > mapWidth + 80) v.x = -80;
          if (v.dir < 0 && v.x < -80) v.x = mapWidth + 80;
        }
      }
    }

    // Smooth camera follow clamped to map bounds
    if (mapData) {
      const ts = window.Sprites.TILE_SIZE;
      const maxCamX = Math.max(0, mapData.grid[0].length * ts - 1280);
      const maxCamY = Math.max(0, mapData.grid.length * ts - 720);
      const targetCamX = Math.max(0, Math.min(maxCamX, this.player.x - 640));
      const targetCamY = Math.max(0, Math.min(maxCamY, this.player.y - 360));
      this.camera.x += (targetCamX - this.camera.x) * Math.min(1, dt * 8);
      this.camera.y += (targetCamY - this.camera.y) * Math.min(1, dt * 8);
    }

    this._detectNearby(now);
  }

  _isBlocked(px, py) {
    const mapData = window.GAME_DATA.RPG_MAPS[this.currentMapId];
    const ts = window.Sprites.TILE_SIZE;
    const r = 16; // radius hitbox kaki pemain
    const points = [
      [px - r, py - 4],
      [px + r, py - 4],
      [px - r, py + 18],
      [px + r, py + 18]
    ];

    const mapCols = mapData.grid[0].length;
    for (const [cx, cy] of points) {
      const gx = Math.floor(cx / ts);
      const gy = Math.floor((cy - 8) / ts);
      if (gy < 0 || gy >= mapData.grid.length || gx < 0 || gx >= mapCols) return true;
      const tile = mapData.grid[gy][gx];
      if (tile !== '.' && tile !== 'R' && tile !== '=' && tile !== 'Y' && tile !== 'N') return true;

      // Tabrakan dengan NPC
      for (const npc of mapData.npcs) {
        const nx = npc.gx * ts + ts / 2;
        const ny = npc.gy * ts + ts / 2 + 8;
        if (Math.hypot(px - nx, py - ny) < 34) return true;
      }

      // Tabrakan dengan kendaraan di jalan Plaza CyberCity
      for (const v of this.vehicles) {
        const vw = v.type === 'van' ? 42 : 34;
        const vh = 18;
        if (Math.abs(px - v.x) < vw + 14 && Math.abs(py - v.y) < vh + 10) return true;
      }
    }
    return false;
  }

  _detectNearby() {
    const mapData = window.GAME_DATA.RPG_MAPS[this.currentMapId];
    const ts = window.Sprites.TILE_SIZE;
    const candidates = [];

    mapData.npcs.forEach((npc) => {
      candidates.push({
        kind: 'npc',
        data: npc,
        x: npc.gx * ts + ts / 2,
        y: npc.gy * ts + ts / 2 + 8,
        prompt: `Bicara (${npc.name})`
      });
    });

    mapData.portals.forEach((p) => {
      let portalPrompt = `Masuk: ${p.name}`;
      if (p.targetMap === 'hub') {
        portalPrompt = 'Keluar ke Plaza CyberCity';
      } else if (window.uiManager) {
        const isOpen = p.levelId === 1
          ? (window.uiManager.state.quest.hubBriefed || window.uiManager.isLevelCompleted(1))
          : window.uiManager.isLevelUnlocked(p.levelId);
        if (!isOpen) {
          portalPrompt = `Terkunci: ${p.name}`;
        }
      }
      candidates.push({
        kind: 'portal',
        data: p,
        x: p.gx * ts + ts / 2,
        y: p.gy * ts + ts / 2 + 8,
        prompt: portalPrompt
      });
    });

    mapData.interactables.forEach((item) => {
      let promptLabel = item.prompt;
      if (item.type === 'terminal' && window.uiManager && !window.uiManager.isTerminalUnlocked(item.levelId)) {
        promptLabel = 'Terkunci: Bicara dengan Pemimpin Gedung Dulu';
      }
      candidates.push({
        kind: 'interactable',
        data: item,
        x: item.gx * ts + ts / 2,
        y: item.gy * ts + ts / 2 + 8,
        prompt: promptLabel
      });
    });

    let closest = null;
    let bestDist = 78;
    for (const c of candidates) {
      const d = Math.hypot(this.player.x - c.x, this.player.y - c.y);
      if (d < bestDist) {
        bestDist = d;
        closest = c;
      }
    }

    this.nearbyTarget = closest;
    if (closest) {
      this._showPrompt(closest.prompt, closest.x - this.camera.x, closest.y - 38 - this.camera.y);
    } else {
      this._hidePrompt();
    }
  }

  _showPrompt(text, canvasX, canvasY) {
    const el = document.getElementById('floating-prompt');
    const txt = document.getElementById('prompt-text');
    if (!el || !txt) return;
    txt.textContent = text;
    el.style.left = `${(canvasX / 1280) * 100}%`;
    el.style.top = `${(canvasY / 720) * 100}%`;
    el.classList.remove('hidden');
  }

  _hidePrompt() {
    const el = document.getElementById('floating-prompt');
    if (el) el.classList.add('hidden');
  }

  interact() {
    const ui = window.uiManager;
    if (!ui) return;
    if (document.querySelector('.modal-backdrop:not(.hidden)')) return;

    // Jika dialog sedang terbuka, lanjutkan/selesaikan dialog
    if (ui.activeDialog) {
      ui.advanceDialog();
      return;
    }

    if (!this.nearbyTarget) return;
    if (window.audioManager) window.audioManager.playInteract();

    const target = this.nearbyTarget;
    if (target.kind === 'npc') {
      const npc = target.data;
      const mapData = window.GAME_DATA.RPG_MAPS[this.currentMapId];
      let lines = npc.dialog;
      let onDone = null;

      if (this.currentMapId === 'hub' && npc.id === 'drbyte') {
        if (ui.isLevelCompleted(4)) {
          if (!ui.state.quest.epilogueSeen && typeof window.startEndingCutscene === 'function') {
            this.stop();
            window.startEndingCutscene();
            return;
          }
          lines = [
            'Selamat sekali lagi, Master {NAME}! Seluruh fasilitas CyberCity kini berjalan stabil dan tahan gangguan.',
            'Pintu Mode Lab Sandbox (SB) di bagian bawah markas sekarang terbuka bebas untukmu bereksperimen!'
          ];
        } else {
          onDone = () => ui.completeHubBriefing();
        }
      } else if (mapData.levelId) {
        const done = ui.isLevelCompleted(mapData.levelId);
        lines = done ? npc.dialogAfter : npc.dialogBefore;
        if (!done && npc.isMainQuestNpc) {
          onDone = () => ui.completeNpcTalk(mapData.levelId);
        }
      }
      ui.openDialog(npc.name, npc.role, npc.id, lines, onDone);
    } else if (target.kind === 'portal') {
      const p = target.data;
      if (p.targetMap === 'hub') {
        const hubData = window.GAME_DATA.RPG_MAPS.hub;
        const returnDoor = hubData?.portals?.find((pt) => pt.targetMap === this.currentMapId);
        const returnSpawn = returnDoor ? { x: returnDoor.gx + 0.5, y: returnDoor.gy + 1.5 } : null;
        this.transitionToMap('hub', returnSpawn);
        return;
      }
      if (p.targetMap === 'sandbox') {
        if (!ui.isLevelUnlocked('sandbox')) {
          if (window.audioManager) window.audioManager.playError();
          ui.openDialog('Dr. Byte', 'Kepala Arsitek', 'drbyte', [
            'Mode Lab Sandbox belum terbuka, {NAME}! Selesaikan dulu Misi 1 sampai Misi 4 untuk membuka akses bebas.'
          ]);
          return;
        }
        this.openBlueprint('sandbox');
        return;
      }

      if (p.levelId === 1 && !ui.state.quest.hubBriefed && !ui.isLevelCompleted(1)) {
        if (window.audioManager) window.audioManager.playError();
        ui.openDialog('Dr. Byte', 'Kepala Arsitek', 'drbyte', [
          'Tunggu sebentar, {NAME}! Temui aku dulu di tengah markas untuk mendengar laporan darurat dari Kantor Kelurahan.'
        ]);
        return;
      }

      if (!ui.isLevelUnlocked(p.levelId)) {
        if (window.audioManager) window.audioManager.playError();
        ui.openDialog('Dr. Byte', 'Kepala Arsitek', 'drbyte', [
          `Pintu ${p.name} masih terkunci! Selesaikan dulu Misi ${p.levelId - 1} minimal dengan Bintang 1.`
        ]);
        return;
      }
      this.transitionToMap(p.targetMap);
    } else if (target.kind === 'interactable') {
      const item = target.data;
      if (item.type === 'leaderboard') ui.openModal('modal-leaderboard');
      else if (item.type === 'badges') ui.openModal('modal-badges');
      else if (item.type === 'howto') ui.openModal('modal-howto');
      else if (item.type === 'terminal') {
        if (!ui.isTerminalUnlocked(item.levelId)) {
          if (window.audioManager) window.audioManager.playError();
          const npcNames = { 1: 'Bu Lurah', 2: 'Pak Mandor', 3: 'Kepala IT Bank', 4: 'Dokter Kepala' };
          const leader = npcNames[item.levelId] || 'petugas gedung';
          ui.openDialog('Data-Bot', 'Asisten Jaringan', 'databot', [
            `Bip-bip! Meja Terminal masih terkunci. Temui dulu ${leader} untuk mendengar rincian tugasnya!`
          ]);
          return;
        }
        this.openBlueprint(item.levelId);
      }
    }
  }

  openBlueprint(levelId) {
    this.stop();
    window.uiManager.showScreen('blueprint');
    if (window.blueprintEngine) {
      window.blueprintEngine.loadLevel(levelId);
    }
  }

  _buildStaticMapCache(mapData, isFixed) {
    const ts = window.Sprites.TILE_SIZE;
    const cols = mapData.grid[0].length;
    const rows = mapData.grid.length;
    const key = `${mapData.id}:${isFixed ? 1 : 0}`;
    if (this._staticMapCanvas && this._staticMapKey === key) return;

    if (!this._staticMapCanvas) {
      this._staticMapCanvas = document.createElement('canvas');
    }
    this._staticMapCanvas.width = cols * ts;
    this._staticMapCanvas.height = rows * ts;
    const sctx = this._staticMapCanvas.getContext('2d');
    const animatedSet = new Set(['P', 'T', 'C', 'S', 'N', 'V']);

    for (let gy = 0; gy < rows; gy++) {
      const row = mapData.grid[gy];
      for (let gx = 0; gx < cols; gx++) {
        const ch = row[gx];
        // Gambar lantai & semua tile statis ke cache; tile animasi tetap digambar lantainya di cache
        const drawCh = animatedSet.has(ch) ? '.' : ch;
        window.Sprites.drawTile(sctx, drawCh, gx, gy, mapData.theme, isFixed, 0, null);
      }
    }
    this._staticMapKey = key;
  }

  render(now) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const mapData = window.GAME_DATA.RPG_MAPS[this.currentMapId];
    const ts = window.Sprites.TILE_SIZE;
    const isFixed = mapData.levelId ? window.uiManager.isLevelCompleted(mapData.levelId) : true;

    this._buildStaticMapCache(mapData, isFixed);

    const camX = Math.round(this.camera.x);
    const camY = Math.round(this.camera.y);
    ctx.clearRect(0, 0, 1280, 720);
    ctx.fillStyle = '#070d1a';
    ctx.fillRect(0, 0, 1280, 720);

    // 1. Blit lapisan statis peta dari cache (1x drawImage)
    const srcW = Math.min(1280, this._staticMapCanvas.width - camX);
    const srcH = Math.min(720, this._staticMapCanvas.height - camY);
    if (srcW > 0 && srcH > 0) {
      ctx.drawImage(this._staticMapCanvas, camX, camY, srcW, srcH, 0, 8, srcW, srcH);
    }

    ctx.save();
    ctx.translate(-camX, -camY + 8);

    // 1b. Gambar hanya tile animasi yang berada di dalam viewport (viewport culling)
    const cols = mapData.grid[0].length;
    const rows = mapData.grid.length;
    const startCol = Math.max(0, Math.floor(camX / ts) - 1);
    const endCol = Math.min(cols - 1, Math.ceil((camX + 1280) / ts) + 1);
    const startRow = Math.max(0, Math.floor(camY / ts) - 1);
    const endRow = Math.min(rows - 1, Math.ceil((camY + 720) / ts) + 1);

    for (let gy = startRow; gy <= endRow; gy++) {
      const row = mapData.grid[gy];
      for (let gx = startCol; gx <= endCol; gx++) {
        const ch = row[gx];
        if (ch !== 'P' && ch !== 'T' && ch !== 'C' && ch !== 'S' && ch !== 'N' && ch !== 'V') continue;
        let portalInfo = null;
        if (ch === 'P') {
          const p = mapData.portals.find((pt) => pt.gx === gx && pt.gy === gy);
          if (p) {
            const isDoorOpen = p.levelId === 1
              ? (window.uiManager.state.quest.hubBriefed || window.uiManager.isLevelCompleted(1))
              : window.uiManager.isLevelUnlocked(p.levelId);
            portalInfo = {
              shortLabel: p.shortLabel,
              unlocked: isDoorOpen,
              completed: window.uiManager.isLevelCompleted(p.levelId)
            };
          }
        }
        window.Sprites.drawTile(ctx, ch, gx, gy, mapData.theme, isFixed, now, portalInfo);
      }
    }

    // 1b. Gambar penanda titik tap tujuan di lantai (kontrol sentuh Mobile)
    if (this.tapMarker) {
      const pulse = 10 + 5 * Math.sin(now * 0.012);
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.tapMarker.x, this.tapMarker.y + 10, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.beginPath();
      ctx.arc(this.tapMarker.x, this.tapMarker.y + 10, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Gambar NPC, Player, & Data-Bot diurutkan berdasarkan posisi Y (depth sorting + culling)
    const entities = [];
    mapData.npcs.forEach((npc) => {
      const nx = npc.gx * ts + ts / 2;
      const ny = npc.gy * ts + ts / 2;
      if (nx < camX - 96 || nx > camX + 1376 || ny < camY - 96 || ny > camY + 816) return;
      entities.push({
        type: 'npc',
        y: ny,
        draw: () => window.Sprites.drawCharacter(ctx, npc.id, nx, ny, npc.dir, 0, false, now)
      });
    });

    entities.push({
      type: 'player',
      y: this.player.y - 8,
      draw: () => window.Sprites.drawCharacter(ctx, 'player', this.player.x, this.player.y - 8, this.player.dir, this.player.animFrame, this.player.isMoving, now)
    });

    entities.push({
      type: 'databot',
      y: this.dataBot.y - 8,
      draw: () => window.Sprites.drawDataBot(ctx, this.dataBot.x, this.dataBot.y - 8, now)
    });

    this.vehicles.forEach((v) => {
      if (v.x < camX - 120 || v.x > camX + 1400 || v.y < camY - 96 || v.y > camY + 816) return;
      entities.push({
        type: 'vehicle',
        y: v.y,
        draw: () => window.Sprites.drawVehicle(ctx, v.type, v.x, v.y, v.dir, v.color, v.stopped, now)
      });
    });

    entities.sort((a, b) => a.y - b.y);
    entities.forEach((e) => e.draw());

    // 3. Gambar papan nama gedung / zona jika tersedia (width di-cache agar tidak measureText tiap frame)
    if (Array.isArray(mapData.signs)) {
      ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      mapData.signs.forEach((s) => {
        const sx = s.gx * ts + ts / 2;
        const sy = s.gy * ts + 18;
        if (sx < camX - 180 || sx > camX + 1460) return;
        if (!s._w) s._w = Math.max(120, ctx.measureText(s.text).width + 22);
        const w = s._w;
        ctx.fillStyle = 'rgba(7, 13, 26, 0.9)';
        ctx.strokeStyle = s.color || '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sx - w / 2, sy - 14, w, 26, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = s.color || '#e2e8f0';
        ctx.fillText(s.text, sx, sy);
      });
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }

    ctx.restore();
  }
}

/**
 * BlueprintEngine — Mesin Kanvas Simulasi Topologi Jaringan
 * Mendukung drag-and-drop / klik-ke-klik kabel, snap-to-port 35px, budget meter,
 * animasi Data-Bot, Level 1 (Star + SPOF), dan Level 2 (Bus + Binary Search Tester).
 */
class BlueprintEngine {
  constructor() {
    this.canvas = document.getElementById('blueprint-canvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.VW = 1000;
    this.VH = 560;
    this.SNAP_RADIUS = 35;

    this.levelId = 1;
    this.nodes = [];
    this.links = [];
    this.tool = 'wire'; // 'wire' | 'delete' | 'tester'
    this.hintIndex = 0;

    // Interaksi mouse / drag
    this.dragStartNode = null;
    this.selectedNode = null;
    this.mousePos = { x: 0, y: 0 };
    this.hoverNode = null;
    this.hoverLink = null;
    this.isDragging = false;

    // State simulasi
    this.simState = 'idle'; // 'idle' | 'running' | 'spof_ready' | 'troubleshooting' | 'repaired' | 'won' | 'timeout'
    this.bot = { active: false, x: 0, y: 0, path: [], segIdx: 0, t: 0, onComplete: null };
    this.l2TestedTaps = {};
    this.l2TesterProbesLeft = 4;
    this.l2FaultIdx = 2;
    this.l2LastFaultIdx = null;
    this.l2FaultFound = false;
    this.l2Repaired = false;
    this.l3Phase = 1;
    this.l3LastCutId = null;
    this.l3Phase = 1;
    this.l3LastCutId = null;
    this.timerLeft = 0;
    this.timerActive = false;
    this.orientationPaused = false;
    this.sandboxSourceId = null;
    this.sandboxTargetId = null;
    this.movingNode = null;
    this.moveOffset = { x: 0, y: 0 };
    this.sandboxCounter = 3;
    this.sparks = [];
    this.hintGuides = [];
    this.rejectedLinks = [];
    this.canvasToasts = [];
    this.botBubble = '';
    this.mentorPopupOpen = false;
    this.mentorOnClose = null;
    this.mentorFullText = '';
    this.mentorIsTyping = false;
    this.mentorTypeTimer = null;
    this.lastMentor = { title: 'DR. BYTE:', text: 'Klik titik A lalu titik B (atau seret) untuk memasang kabel.', mode: 'normal', onClose: null, btnLabel: '[Spasi] Mengerti ▶' };

    this.rafId = null;
    this.running = false;
    this._bpBgCache = null;
    this._bpBgCacheKey = '';
    this.isTouchDevice = Boolean(
      window.matchMedia?.('(pointer: coarse)')?.matches ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && Math.min(window.screen?.width || 9999, window.screen?.height || 9999) <= 950)
    );
    this._bindEvents();
  }

  setOrientationPaused(paused) {
    this.orientationPaused = !!paused;
  }

  _bindEvents() {
    if (!this.canvas) return;

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2 || this.orientationPaused) return; // Klik kanan ditangani contextmenu
      const isTouch = e.pointerType === 'touch';
      const nodeSnap = isTouch ? 44 : this.SNAP_RADIUS;
      const linkHit = isTouch ? 20 : 12;
      const pos = this._getVirtualPos(e);
      this.mousePos = pos;

      if (this.simState === 'running' || this.mentorPopupOpen) return;

      // Misi 1: Klik langsung Switch Pusat di kanvas untuk Uji Mati (SPOF)
      if (this.levelId === 1 && this.simState === 'spof_ready') {
        const node = this._findNodeAt(pos.x, pos.y, nodeSnap);
        if (node && node.id === 'sw') {
          this.triggerLevel1Spof();
        }
        return;
      }

      // Mode Alat Tester (Level 2 Binary Search)
      if (this.tool === 'tester' && this.simState === 'troubleshooting') {
        const node = this._findNodeAt(pos.x, pos.y, nodeSnap);
        if (node && node.type === 'ttap') {
          this._handleTesterClick(node);
        }
        return;
      }

      // Mode Geser Perangkat di Sandbox
      if (this.levelId === 'sandbox' && this.tool === 'move') {
        const node = this._findNodeAt(pos.x, pos.y, nodeSnap);
        if (node) {
          this.movingNode = node;
          this.moveOffset = { x: pos.x - node.x, y: pos.y - node.y };
          try { this.canvas.setPointerCapture?.(e.pointerId); } catch (_) {}
        }
        return;
      }

      // Mode Simulasi Putus / Sambung Kabel di Sandbox
      if (this.levelId === 'sandbox' && this.tool === 'break') {
        const link = this._findLinkAt(pos.x, pos.y, linkHit);
        if (link) {
          this.links.forEach((l) => { l.isBackup = false; });
          link.isBroken = !link.isBroken;
          const na = this._getNode(link.a);
          const nb = this._getNode(link.b);
          if (na && nb) {
            this._showCanvasToast(
              (na.x + nb.x) / 2,
              (na.y + nb.y) / 2 - 14,
              link.isBroken ? '⚡ Kabel Diputus!' : '🔧 Kabel Disambung!'
            );
          }
          if (window.audioManager) {
            link.isBroken ? window.audioManager.playError() : window.audioManager.playSnap();
          }
          this._updateBudgetAndDiagnosis();
        }
        return;
      }

      // Klik segmen kabel putus yang sudah ditemukan untuk memperbaikinya
      if (this.simState === 'troubleshooting' && this.l2FaultFound) {
        const link = this._findLinkAt(pos.x, pos.y, linkHit);
        if (link && link.isBroken) {
          this._repairBrokenLink(link);
          return;
        }
      }

      // Mode Hapus (Kabel, atau Perangkat khusus di Sandbox)
      if (this.tool === 'delete') {
        const link = this._findLinkAt(pos.x, pos.y, linkHit);
        if (link) {
          this._removeLink(link);
          return;
        }
        if (this.levelId === 'sandbox') {
          const node = this._findNodeAt(pos.x, pos.y, nodeSnap);
          if (node) {
            if (this.nodes.length <= 2) {
              if (window.audioManager) window.audioManager.playError();
              this._showCanvasToast(node.x, node.y - 34, 'Minimal sisakan 2 perangkat!');
              return;
            }
            this.nodes = this.nodes.filter((n) => n.id !== node.id);
            this.links = this.links.filter((l) => l.a !== node.id && l.b !== node.id);
            this._syncSandboxEndpoints();
            if (window.audioManager) window.audioManager.playDelete();
            this._updateBudgetAndDiagnosis();
          }
        }
        return;
      }

      // Mode Tarik Kabel (Drag-and-Drop atau Klik-ke-Klik)
      if (this.tool === 'wire') {
        const node = this._findNodeAt(pos.x, pos.y, nodeSnap);
        if (node) {
          this.dragStartNode = node;
          this.isDragging = true;
          try { this.canvas.setPointerCapture?.(e.pointerId); } catch (_) {}
        } else {
          this.selectedNode = null;
        }
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const isTouch = e.pointerType === 'touch';
      const nodeSnap = isTouch ? 44 : this.SNAP_RADIUS;
      const linkHit = isTouch ? 20 : 12;
      const pos = this._getVirtualPos(e);
      this.mousePos = pos;
      if (this.levelId === 'sandbox' && this.movingNode) {
        this.movingNode.x = Math.max(60, Math.min(this.VW - 60, pos.x - this.moveOffset.x));
        this.movingNode.y = Math.max(70, Math.min(this.VH - 50, pos.y - this.moveOffset.y));
        const bpData = window.GAME_DATA.BLUEPRINT_LEVELS[this.levelId] || { pxPerMeter: 45 };
        this.links.forEach((l) => {
          if (l.a === this.movingNode.id || l.b === this.movingNode.id) {
            const na = this._getNode(l.a);
            const nb = this._getNode(l.b);
            if (na && nb) {
              l.meters = Math.max(1, Math.round(Math.hypot(na.x - nb.x, na.y - nb.y) / bpData.pxPerMeter));
            }
          }
        });
        return;
      }
      this.hoverNode = this._findNodeAt(pos.x, pos.y, nodeSnap);
      this.hoverLink = this.hoverNode ? null : this._findLinkAt(pos.x, pos.y, linkHit);
    });

    const handlePointerEnd = (e) => {
      try {
        if (this.canvas.hasPointerCapture?.(e.pointerId)) {
          this.canvas.releasePointerCapture(e.pointerId);
        }
      } catch (_) {}
      if (this.mentorPopupOpen || this.orientationPaused) {
        this.movingNode = null;
        this.dragStartNode = null;
        this.isDragging = false;
        return;
      }
      if (this.levelId === 'sandbox' && this.movingNode) {
        this.movingNode = null;
        this._updateBudgetAndDiagnosis();
        return;
      }
      if (e.button === 2 || this.tool !== 'wire' || this.simState === 'running') return;
      const nodeSnap = e.pointerType === 'touch' ? 44 : this.SNAP_RADIUS;
      const pos = this._getVirtualPos(e);
      const endNode = this._findNodeAt(pos.x, pos.y, nodeSnap);

      if (this.dragStartNode && endNode && endNode.id !== this.dragStartNode.id) {
        this._addLink(this.dragStartNode, endNode);
        this.selectedNode = null;
      } else if (this.dragStartNode && endNode && endNode.id === this.dragStartNode.id) {
        // Klik-ke-klik / ketuk-ke-ketuk fallback
        if (!this.selectedNode) {
          this.selectedNode = endNode;
        } else if (this.selectedNode.id === endNode.id) {
          this.selectedNode = null;
        } else {
          this._addLink(this.selectedNode, endNode);
          this.selectedNode = null;
        }
      } else if (!endNode) {
        this.selectedNode = null;
      }

      this.dragStartNode = null;
      this.isDragging = false;
    };
    this.canvas.addEventListener('pointerup', handlePointerEnd);
    this.canvas.addEventListener('pointercancel', handlePointerEnd);

    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.simState === 'running' || this.mentorPopupOpen) return;
      const pos = this._getVirtualPos(e);
      const link = this._findLinkAt(pos.x, pos.y);
      if (link) this._removeLink(link);
    });

    // Tombol Toolbar & Aksi (terkunci otomatis saat pop-up percakapan Dr. Byte terbuka)
    document.getElementById('tool-wire')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this.setTool('wire');
    });
    document.getElementById('tool-delete')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this.setTool('delete');
    });
    document.getElementById('tool-move')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this.setTool('move');
    });
    document.getElementById('tool-break')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this.setTool('break');
    });
    document.getElementById('tool-tester')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this.setTool('tester');
    });
    document.getElementById('btn-bp-reset')?.addEventListener('click', () => {
      if (window.audioManager) window.audioManager.playInteract();
      if (this.levelId === 3 && this.l3Phase === 2) {
        this._startLevel3Phase2();
      } else {
        this.loadLevel(this.levelId);
      }
    });
    document.getElementById('btn-bp-hint')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this.showNextHint();
    });
    document.getElementById('btn-bp-test')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this.runTransmissionTest();
    });
    document.getElementById('btn-spof-test')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this.triggerLevel1Spof();
    });
    document.getElementById('btn-spof-done')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      document.getElementById('btn-spof-done')?.classList.add('hidden');
      this._completeLevel(1, ['first_star']);
    });
    document.getElementById('btn-bp-dialog-next')?.addEventListener('click', () => {
      if (window.audioManager) window.audioManager.playInteract();
      this.advanceMentorPopup();
    });
    document.getElementById('btn-bp-mentor-recall')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      if (window.audioManager) window.audioManager.playInteract();
      const lm = this.lastMentor;
      this._openMentorPopup(lm.title, lm.text, lm.mode, lm.onClose, lm.btnLabel, lm.speaker);
    });

    // Tombol Mode Sandbox (Perangkat & Template Topologi)
    document.getElementById('sb-add-pc')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this._addSandboxNode('pc');
    });
    document.getElementById('sb-add-switch')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this._addSandboxNode('switch');
    });
    document.getElementById('sb-add-server')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this._addSandboxNode('server');
    });
    document.getElementById('sb-tpl-star')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this._loadSandboxTemplate('star');
    });
    document.getElementById('sb-tpl-bus')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this._loadSandboxTemplate('bus');
    });
    document.getElementById('sb-tpl-mesh')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this._loadSandboxTemplate('mesh');
    });
    document.getElementById('sb-tpl-hybrid')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this._loadSandboxTemplate('hybrid');
    });
    document.getElementById('sb-tpl-clear')?.addEventListener('click', () => {
      if (this.mentorPopupOpen) return;
      this._loadSandboxTemplate('clear');
    });
  }

  _getViewportTransform() {
    const cw = this.canvas ? (this.canvas.clientWidth || this.VW) : this.VW;
    const ch = this.canvas ? (this.canvas.clientHeight || this.VH) : this.VH;
    const scale = Math.min(cw / this.VW, ch / this.VH);
    const ox = (cw - this.VW * scale) / 2;
    const oy = (ch - this.VH * scale) / 2;
    return { cw, ch, scale, ox, oy };
  }

  _getVirtualPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    const { scale, ox, oy } = this._getViewportTransform();
    return {
      x: (e.clientX - rect.left - ox) / scale,
      y: (e.clientY - rect.top - oy) / scale
    };
  }

  _findNodeAt(x, y, radius = this.SNAP_RADIUS) {
    for (const n of this.nodes) {
      if (Math.hypot(x - n.x, y - n.y) <= radius) return n;
    }
    return null;
  }

  _findLinkAt(x, y, hitRadius = 12) {
    for (const l of this.links) {
      const a = this._getNode(l.a);
      const b = this._getNode(l.b);
      if (!a || !b) continue;
      if (this._distToSegment(x, y, a.x, a.y, b.x, b.y) <= hitRadius) return l;
    }
    return null;
  }

  _distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  _getNode(id) {
    return this.nodes.find((n) => n.id === id);
  }

  loadLevel(levelId) {
    this.levelId = levelId;
    const meta = window.GAME_DATA.LEVEL_META[levelId] || window.GAME_DATA.LEVEL_META[1];
    const bpData = window.GAME_DATA.BLUEPRINT_LEVELS[levelId];

    this.nodes = bpData
      ? bpData.nodes.map((n) => ({ ...n, online: true }))
      : [];
    this.links = [];
    this.hintIndex = 0;
    this.simState = 'idle';
    this.selectedNode = null;
    this.dragStartNode = null;
    this.bot.active = false;
    this.l2TestedTaps = {};
    this.l2TesterProbesLeft = 4;
    this.l2FaultIdx = levelId === 2 ? this._pickL2FaultIdx() : 2;
    this.l2FaultFound = false;
    this.l2Repaired = false;
    this.l3Phase = 1;
    this.l3LastCutId = null;
    this.timerLeft = meta.timer || 0;
    this.timerActive = meta.timer > 0;
    this.movingNode = null;
    this.sandboxCounter = 3;
    this.sandboxSourceId = null;
    this.sandboxTargetId = null;
    if (levelId === 'sandbox') this._syncSandboxEndpoints();
    this.sparks = [];
    this.hintGuides = [];
    this.rejectedLinks = [];
    this.canvasToasts = [];
    this.botBubble = '';
    this.closeMentorPopup(true);

    this.setTool('wire');
    document.getElementById('bp-level-badge').textContent = meta.badge;
    document.getElementById('bp-level-title').textContent = meta.title;
    document.getElementById('bp-level-mission').textContent = meta.mission;
    document.getElementById('diag-topology-type').textContent = meta.topologyName;
    document.getElementById('diag-principle-text').textContent = meta.principle;
    document.getElementById('diag-warning-text').textContent = meta.warning;
    document.getElementById('bp-hint-count').textContent = `0/${meta.hints.length}`;

    const prevStars = window.uiManager?.state?.stars?.[levelId] || 0;
    const starsEl = document.getElementById('bp-stars-preview');
    if (starsEl) {
      starsEl.textContent = levelId === 'sandbox' ? 'SANDBOX' : ('★'.repeat(prevStars) + '☆'.repeat(3 - prevStars));
    }

    const timerBox = document.getElementById('bp-timer-box');
    if (timerBox) {
      timerBox.classList.toggle('hidden', meta.timer <= 0);
      timerBox.classList.remove('critical');
    }
    const timerText = document.getElementById('bp-timer-text');
    if (timerText && meta.timer > 0) {
      timerText.textContent = `${this.timerLeft.toFixed(1)}s`;
    }

    document.getElementById('tool-tester')?.classList.toggle('hidden', !meta.hasTester);
    document.getElementById('tool-move')?.classList.toggle('hidden', levelId !== 'sandbox');
    document.getElementById('tool-break')?.classList.toggle('hidden', levelId !== 'sandbox');
    document.getElementById('sandbox-palette')?.classList.toggle('hidden', levelId !== 'sandbox');
    document.getElementById('bp-quick-tip')?.classList.toggle('hidden', levelId === 'sandbox');
    document.getElementById('btn-spof-test')?.classList.add('hidden');
    document.getElementById('btn-spof-done')?.classList.add('hidden');

    const initialHint = levelId === 3
      ? 'Fase 1 (Full Mesh): Hubungkan setiap Server Bank ke semua server lainnya (10 kabel), lalu klik [🚀 JALANKAN TES]!'
      : (meta.hints[0] || 'Tarik kabel antar-perangkat untuk memulai.');
    this._setMentorMessage('DR. BYTE (PANDUAN ARSITEK):', initialHint, 'normal');
    this._updateBudgetAndDiagnosis();
    this._startLoop();
  }

  stop() {
    this.running = false;
    this.timerActive = false;
    this.closeMentorPopup(true);
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  _startLoop() {
    if (this.running) return;
    this.running = true;
    let last = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this._updateTimer(dt);
      this._updateBot(dt);
      this._render(now);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _updateTimer(dt) {
    if (!this.timerActive || this.simState === 'running' || this.simState === 'won' || this.simState === 'timeout' || this.mentorPopupOpen || this.orientationPaused) return;
    this.timerLeft = Math.max(0, this.timerLeft - dt);
    const timerBox = document.getElementById('bp-timer-box');
    const timerText = document.getElementById('bp-timer-text');
    if (timerText) timerText.textContent = `${this.timerLeft.toFixed(1)}s`;
    if (timerBox) timerBox.classList.toggle('critical', this.timerLeft <= 10);

    if (this.timerLeft <= 0) {
      this.timerActive = false;
      this.simState = 'timeout';
      this.bot.active = false;
      if (window.audioManager) window.audioManager.playError();
      document.getElementById('diag-delivery-status').textContent = 'WAKTU HABIS (ULANGI)';
      this._setMentorMessage(
        'WAKTU DARURAT 45 DETIK HABIS!',
        'Pasien ICU belum menerima data rekam medis sebelum batas waktu 45 detik berakhir! Kamu wajib mengulang Misi 4 dari awal agar jaringan selesai tepat waktu.',
        'error',
        true,
        () => this.loadLevel(this.levelId),
        '🔄 Ulangi Misi 4 ▶'
      );
      const testBtn = document.getElementById('btn-bp-test');
      if (testBtn) testBtn.disabled = true;
    }
  }

  setTool(toolName) {
    this.tool = toolName;
    ['wire', 'delete', 'move', 'break', 'tester'].forEach((t) => {
      document.getElementById(`tool-${t}`)?.classList.toggle('active', t === toolName);
    });
    if (this.canvas) {
      const cursorMap = {
        delete: 'not-allowed',
        move: 'grab',
        break: 'pointer',
        tester: 'help'
      };
      this.canvas.style.cursor = cursorMap[toolName] || 'crosshair';
    }
  }

  _spawnSparks(x, y, color = '#34d399') {
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const spd = 45 + Math.random() * 65;
      this.sparks.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.42,
        maxLife: 0.42,
        color
      });
    }
  }

  _showCanvasToast(x, y, text) {
    this.canvasToasts.push({
      x: Math.max(150, Math.min(this.VW - 150, x)),
      y: Math.max(40, Math.min(this.VH - 40, y)),
      text,
      expiresAt: performance.now() + 2200
    });
  }

  _validateImmediateLink(nodeA, nodeB) {
    if (this.levelId === 1) {
      if (nodeA.id !== 'sw' && nodeB.id !== 'sw') {
        return 'Topologi Star harus lewat Switch Pusat!';
      }
    } else if (this.levelId === 2) {
      const validBusPairs = new Set([
        'termL-t1', 't1-termL', 't6-termR', 'termR-t6',
        't1-t2', 't2-t1', 't2-t3', 't3-t2', 't3-t4', 't4-t3', 't4-t5', 't5-t4', 't5-t6', 't6-t5',
        'm1-t1', 't1-m1', 'm2-t2', 't2-m2', 'm3-t3', 't3-m3', 'm4-t4', 't4-m4', 'm5-t5', 't5-m5', 'm6-t6', 't6-m6'
      ]);
      if (!validBusPairs.has(`${nodeA.id}-${nodeB.id}`)) {
        return 'Topologi Bus: sambung ke T-Tap berurutan!';
      }
    } else if (this.levelId === 4) {
      const isLoketA = nodeA.id === 'loket1' || nodeA.id === 'loket2';
      const isLoketB = nodeB.id === 'loket1' || nodeB.id === 'loket2';
      if ((isLoketA || isLoketB) && nodeA.id !== 'swLoket' && nodeB.id !== 'swLoket') {
        return 'Loket wajib Star lewat Switch Loket!';
      }
    }
    return null;
  }

  _addLink(nodeA, nodeB) {
    const existing = this.links.find((l) => (l.a === nodeA.id && l.b === nodeB.id) || (l.a === nodeB.id && l.b === nodeA.id));
    if (existing) {
      if (this.levelId === 2 && this.simState === 'troubleshooting' && this.l2FaultFound && existing.isBroken) {
        this._repairBrokenLink(existing);
      }
      return;
    }

    const errMsg = this._validateImmediateLink(nodeA, nodeB);
    if (errMsg) {
      if (window.audioManager) window.audioManager.playError();
      this.rejectedLinks.push({
        ax: nodeA.x, ay: nodeA.y,
        bx: nodeB.x, by: nodeB.y,
        expiresAt: performance.now() + 700
      });
      this._showCanvasToast((nodeA.x + nodeB.x) / 2, (nodeA.y + nodeB.y) / 2 - 14, errMsg);
      return;
    }

    const bpData = window.GAME_DATA.BLUEPRINT_LEVELS[this.levelId] || { pxPerMeter: 45 };
    const dist = Math.hypot(nodeA.x - nodeB.x, nodeA.y - nodeB.y);
    const meters = Math.max(1, Math.round(dist / bpData.pxPerMeter));

    this.links.push({
      id: `${nodeA.id}-${nodeB.id}`,
      a: nodeA.id,
      b: nodeB.id,
      meters,
      isBroken: false,
      isBackup: false
    });
    this._spawnSparks(nodeA.x, nodeA.y, '#34d399');
    this._spawnSparks(nodeB.x, nodeB.y, '#38bdf8');
    if (window.audioManager) window.audioManager.playSnap();
    this._updateBudgetAndDiagnosis();
  }

  _removeLink(link) {
    this.links = this.links.filter((l) => l.id !== link.id);
    if (window.audioManager) window.audioManager.playDelete();
    this._updateBudgetAndDiagnosis();
  }

  _getActiveBudget() {
    if (this.levelId === 3 && this.l3Phase === 1) return 100;
    return window.GAME_DATA.LEVEL_META[this.levelId]?.budget || 999;
  }

  _getUsedMeters() {
    return this.links.reduce((sum, l) => sum + l.meters, 0);
  }

  _updateBudgetAndDiagnosis() {
    const meta = window.GAME_DATA.LEVEL_META[this.levelId];
    const used = this._getUsedMeters();
    const max = this._getActiveBudget();
    const isSandbox = this.levelId === 'sandbox';
    const pct = isSandbox ? Math.min(100, Math.round((used / 120) * 100)) : Math.min(100, Math.round((used / max) * 100));
    const over = !isSandbox && used > max;

    document.getElementById('bp-budget-text').textContent = isSandbox ? `${used}m (Bebas)` : `${used}m / ${max}m`;
    const bar = document.getElementById('bp-budget-bar');
    if (bar) {
      bar.style.width = `${pct}%`;
      bar.classList.toggle('danger', over);
    }

    if (this.levelId === 3) {
      const topoEl = document.getElementById('diag-topology-type');
      if (topoEl) {
        topoEl.textContent = this.l3Phase === 1 ? 'Full Mesh (Fase 1/2)' : 'Partial Mesh (Fase 2/2)';
      }
    }

    const testBtn = document.getElementById('btn-bp-test');
    if (testBtn) testBtn.disabled = over || this.simState === 'running' || this.simState === 'spof_ready' || this.simState === 'spof_shown';

    const cableStatus = document.getElementById('diag-cable-status');
    if (cableStatus) {
      cableStatus.textContent = over ? `Melebihi Kuota (+${used - max}m)` : `${this.links.length} Kabel (${used}m)`;
      cableStatus.style.color = over ? '#f87171' : '#34d399';
    }

    if (over) {
      if (window.audioManager) window.audioManager.playError();
      this._setMentorMessage('PERINGATAN ANGGARAN:', `Panjang kabel (${used}m) melebihi anggaran ${max}m! Klik kanan pada kabel untuk menghapus yang tidak perlu.`, 'error');
    }
    this._updateStepChecklist();
  }

  _hasActiveLink(a, b) {
    return this.links.some((l) => !l.isBroken && ((l.a === a && l.b === b) || (l.a === b && l.b === a)));
  }

  _isWiringReadyForTest() {
    if (this._getUsedMeters() > this._getActiveBudget()) return false;
    if (this.levelId === 1) {
      return ['c1', 'c2', 'c3', 'c4', 'c5'].every((c) => this._hasActiveLink(c, 'sw'));
    }
    if (this.levelId === 2) {
      const dropsOk = [1, 2, 3, 4, 5, 6].every((i) => this._hasActiveLink(`m${i}`, `t${i}`));
      const backboneOk = ['t1', 't2', 't3', 't4', 't5'].every((t, i) => this._hasActiveLink(t, `t${i + 2}`));
      return dropsOk && backboneOk && this._hasActiveLink('termL', 't1') && this._hasActiveLink('t6', 'termR');
    }
    if (this.levelId === 3) {
      if (this.l3Phase === 1) {
        return this.nodes.every((n) => this.links.filter((l) => !l.isBroken && (l.a === n.id || l.b === n.id)).length >= 4);
      }
      return this.nodes.every((n) => this._findPath('n1', n.id) !== null)
        && this.nodes.every((n) => this.links.filter((l) => !l.isBroken && (l.a === n.id || l.b === n.id)).length >= 2);
    }
    if (this.levelId === 4) {
      return ['loket1', 'loket2', 'swLoket', 'inap1', 'inap2', 'inap3', 'gwIcu', 'icuCore', 'icuBackup']
        .every((id) => this._findPath('loket1', id) !== null);
    }
    return this.links.length > 0;
  }

  _getWiringProgress() {
    if (this.levelId === 1) {
      const done = ['c1', 'c2', 'c3', 'c4', 'c5'].filter((c) => this._hasActiveLink(c, 'sw')).length;
      return { done, total: 5, text: `Hubungkan 5 PC ke Switch Pusat (${done}/5)`, short: `${done}/5` };
    }
    if (this.levelId === 2) {
      const drops = [1, 2, 3, 4, 5, 6].filter((i) => this._hasActiveLink(`m${i}`, `t${i}`)).length;
      const bb = ['t1', 't2', 't3', 't4', 't5'].filter((t, i) => this._hasActiveLink(t, `t${i + 2}`)).length;
      const terms = (this._hasActiveLink('termL', 't1') ? 1 : 0) + (this._hasActiveLink('t6', 'termR') ? 1 : 0);
      const done = drops + bb + terms;
      return { done, total: 13, text: `Sambungkan Jalur Bus, 6 Mesin & 2 Terminator (${done}/13)`, short: `${done}/13` };
    }
    if (this.levelId === 3) {
      if (this.l3Phase === 1) {
        const linkCount = this.links.filter((l) => !l.isBroken).length;
        return { done: linkCount, total: 10, text: `Fase 1/2 (Full Mesh): Hubungkan semua 5 Server satu sama lain (${linkCount}/10 kabel)`, short: `${linkCount}/10` };
      }
      const done = this.nodes.filter((n) => this.links.filter((l) => !l.isBroken && (l.a === n.id || l.b === n.id)).length >= 2).length;
      return { done, total: 5, text: `Fase 2/2 (Partial Mesh): Hemat ≤ 50m & min. 2 kabel/server (${done}/5)`, short: `${done}/5` };
    }
    if (this.levelId === 4) {
      const connected = ['loket1', 'loket2', 'swLoket', 'inap1', 'inap2', 'inap3', 'gwIcu', 'icuCore', 'icuBackup']
        .filter((id) => this._findPath('loket1', id) !== null).length;
      return { done: connected, total: 9, text: `Hubungkan 3 Sektor RSUD & Jalur Cadangan (${connected}/9)`, short: `${connected}/9` };
    }
    return { done: this.links.length, total: 0, text: 'Tambahkan perangkat, pasang kabel, & uji rute!', short: `${this.links.length}` };
  }

  _updateStepChecklist() {
    const prog = this._getWiringProgress();
    const missionEl = document.getElementById('bp-level-mission');
    if (missionEl) missionEl.textContent = prog.text;

    const listEl = document.getElementById('diag-checklist');
    const ready = this._isWiringReadyForTest();
    const over = this._getUsedMeters() > this._getActiveBudget();

    if (listEl) {
      let steps = [];
      if (this.levelId === 1) {
        const spofDone = this.simState === 'won';
        const spofShown = this.simState === 'spof_shown';
        const spofReady = this.simState === 'spof_ready';
        steps = [
          { text: `1. Sambung 5 PC ke Switch Pusat (${prog.short})`, done: ready || spofReady || spofShown || spofDone },
          { text: '2. Klik tombol [🚀 JALANKAN TES] di bawah', done: spofReady || spofShown || spofDone },
          { text: '3. Klik tombol merah [⚡ MATIKAN SWITCH PUSAT]', done: spofShown || spofDone },
          { text: '4. Amati semua PC mati, lalu selesaikan Misi 1', done: spofDone }
        ];
      } else if (this.levelId === 2) {
        const inTrouble = this.simState === 'troubleshooting';
        const repaired = this.l2Repaired || this.simState === 'repaired' || this.simState === 'won';
        const k = this.l2FaultIdx || 2;
        const step4Text = (this.l2FaultFound || repaired)
          ? `4. Klik kabel putus T${k}–T${k + 1}, lalu Jalankan Tes lagi`
          : '4. Klik kabel yang putus setelah ditemukan, lalu Jalankan Tes lagi';
        steps = [
          { text: `1. Sambung T1..T6, 6 Mesin, & 2 Terminator (${prog.short})`, done: ready || inTrouble || repaired },
          { text: '2. Klik [🚀 JALANKAN TES]', done: inTrouble || repaired },
          { text: `3. Pakai [🔍 Alat Tester] (Sisa cek: ${this.l2TesterProbesLeft}/4)`, done: this.l2FaultFound || repaired },
          { text: step4Text, done: this.simState === 'won' }
        ];
      } else if (this.levelId === 3) {
        if (this.l3Phase === 1) {
          const fullOk = this.nodes.every((n) => this.links.filter((l) => !l.isBroken && (l.a === n.id || l.b === n.id)).length >= 4);
          steps = [
            { text: `1. [Fase 1] Hubungkan semua 5 Server (Full Mesh: ${prog.short})`, done: fullOk },
            { text: '2. [Fase 1] Klik [🚀 JALANKAN TES] untuk uji ketahanan Full Mesh', done: this.simState === 'won' },
            { text: '3. [Fase 2] Pangkas jadi Partial Mesh hemat <= 50m', done: false }
          ];
        } else {
          const degOk = this.nodes.every((n) => this.links.filter((l) => !l.isBroken && (l.a === n.id || l.b === n.id)).length >= 2);
          steps = [
            { text: '1. [Fase 1] Uji ketangguhan Full Mesh selesai', done: true },
            { text: `2. [Fase 2] Sambung Partial Mesh min. 2 kabel/server (${prog.short}) <= 50m`, done: ready && degOk },
            { text: '3. [Fase 2] Klik [🚀 JALANKAN TES] untuk uji Failover hemat', done: this.simState === 'won' }
          ];
        }
      } else if (this.levelId === 4) {
        steps = [
          { text: '1. Rancang Star (Loket), Bus (Inap), Mesh (ICU)', done: ready },
          { text: '2. Siapkan jalur cadangan bawah lewat Rawat Inap', done: ready },
          { text: '3. Klik [🚀 JALANKAN TES] sebelum 45s habis (sisa ≥ 8s utk ★3)', done: this.simState === 'won' }
        ];
      } else {
        steps = [
          { text: '1. Pilih Template (Star/Bus/Mesh/Hybrid) atau tambah perangkat', done: this.nodes.length >= 2 },
          { text: '2. Rancang kabel atau uji gangguan pakai [⚡ Putus Kabel]', done: this.links.length > 0 },
          { text: '3. Klik [🚀 UJI KIRIM PAKET] untuk meluncurkan Data-Bot', done: this.simState === 'running' }
        ];
      }

      let firstPendingFound = false;
      listEl.innerHTML = steps.map((s) => {
        let cls = 'diag-step';
        let icon = '⬜';
        if (s.done) {
          cls += ' done';
          icon = '✅';
        } else if (!firstPendingFound) {
          cls += ' active';
          icon = '👉';
          firstPendingFound = true;
        }
        return `<li class="${cls}">${icon} ${s.text}</li>`;
      }).join('');
    }

    const testBtn = document.getElementById('btn-bp-test');
    const testerBtn = document.getElementById('tool-tester');
    const wireBtn = document.getElementById('tool-wire');
    if (testBtn) {
      let label = this.levelId === 'sandbox' ? '🚀 UJI KIRIM PAKET' : '🚀 JALANKAN TES';
      let disabled = false;

      if (over) {
        label = '⚠️ Anggaran Melebihi Batas';
        disabled = true;
      } else if (this.simState === 'running') {
        label = '⏳ Menguji Jaringan...';
        disabled = true;
      } else if (this.simState === 'spof_ready' || this.simState === 'spof_shown') {
        label = '⚡ Selesaikan Uji Switch';
        disabled = true;
      } else if (this.simState === 'troubleshooting') {
        label = '🔍 Gunakan Alat Tester';
        disabled = true;
      } else if (this.simState === 'repaired') {
        label = '🚀 JALANKAN TES ULANG';
        disabled = false;
      } else if (this.levelId === 'sandbox' && (this.links.length === 0 || this.nodes.length < 2)) {
        label = 'Pasang Kabel / Pilih Template';
        disabled = true;
      } else if (this.levelId !== 'sandbox' && !ready) {
        label = `Lengkapi Kabel (${prog.short})`;
        disabled = true;
      }

      testBtn.textContent = label;
      testBtn.disabled = disabled;
      testBtn.classList.toggle('pulse-cta', !disabled);
    }
    if (testerBtn) {
      testerBtn.classList.toggle('pulse-cta', this.levelId === 2 && this.simState === 'troubleshooting' && !this.l2FaultFound);
    }
    if (wireBtn) {
      const highlightWire = this.levelId === 2 && this.simState === 'troubleshooting' && this.l2FaultFound;
      wireBtn.classList.toggle('tool-highlight-bold', highlightWire);
      wireBtn.classList.toggle('pulse-cta', highlightWire);
    }
  }

  _setMentorMessage(title, text, mode = 'normal', popup = false, onClose = null, btnLabel = '[Spasi] Mengerti ▶', speaker = 'drbyte') {
    this.lastMentor = {
      title,
      text,
      mode,
      onClose: typeof onClose === 'function' ? onClose : null,
      btnLabel,
      speaker
    };
    const box = document.getElementById('btn-bp-mentor-recall');
    const tEl = document.getElementById('bp-drbyte-title');
    const pEl = document.getElementById('bp-drbyte-text');
    if (box) {
      box.classList.remove('error', 'success');
      if (mode === 'error') box.classList.add('error');
      if (mode === 'success') box.classList.add('success');
    }
    if (tEl) tEl.textContent = title;
    if (pEl) pEl.textContent = text;
    if (popup) {
      this._openMentorPopup(title, text, mode, onClose, btnLabel, speaker);
    }
  }

  _openMentorPopup(title, text, mode = 'normal', onClose = null, btnLabel = '[Spasi] Mengerti ▶', speaker = 'drbyte') {
    const overlay = document.getElementById('bp-dialog-overlay');
    const card = document.getElementById('bp-dialog-card');
    const speakerEl = document.getElementById('bp-dialog-speaker');
    const tag = document.getElementById('bp-dialog-tag');
    const headline = document.getElementById('bp-dialog-title');
    const body = document.getElementById('bp-dialog-text');
    const btn = document.getElementById('btn-bp-dialog-next');
    const avatarCanvas = document.getElementById('bp-dialog-avatar');

    if (!overlay || !card) return;
    this.dragStartNode = null;
    this.selectedNode = null;
    this.isDragging = false;
    this.movingNode = null;
    if (this.mentorTypeTimer) clearInterval(this.mentorTypeTimer);
    this.mentorTypeTimer = null;

    card.classList.remove('error', 'success');
    if (mode === 'error') card.classList.add('error');
    if (mode === 'success') card.classList.add('success');

    if (speakerEl) {
      speakerEl.textContent = speaker === 'bank' ? 'Kepala IT Bank' : 'Dr. Byte';
    }
    if (tag) {
      if (speaker === 'bank') {
        tag.textContent = 'KEPALA IT BANK — EVALUASI ANGGARAN';
      } else {
        tag.textContent = mode === 'error' ? 'PERINGATAN JARINGAN' : mode === 'success' ? 'HASIL PEMBUKTIAN' : 'PENJELASAN DR. BYTE';
      }
    }
    if (headline) headline.textContent = title;
    if (btn) btn.textContent = btnLabel;
    if (avatarCanvas && typeof window.Sprites?.drawAvatar === 'function') {
      window.Sprites.drawAvatar(avatarCanvas, speaker || 'drbyte');
    }

    this.mentorOnClose = typeof onClose === 'function' ? onClose : null;
    this.mentorPopupOpen = true;
    this.mentorFullText = String(text || '');
    document.getElementById('blueprint-screen')?.classList.add('bp-popup-locked');
    overlay.classList.remove('hidden');
    btn?.focus();

    if (body) {
      body.textContent = '';
      this.mentorIsTyping = true;
      let idx = 0;
      this.mentorTypeTimer = setInterval(() => {
        if (!this.mentorPopupOpen) {
          clearInterval(this.mentorTypeTimer);
          this.mentorTypeTimer = null;
          this.mentorIsTyping = false;
          return;
        }
        idx++;
        body.textContent = this.mentorFullText.slice(0, idx);
        if (idx % 3 === 0 && window.audioManager?.playBlip) {
          window.audioManager.playBlip();
        }
        if (idx >= this.mentorFullText.length) {
          clearInterval(this.mentorTypeTimer);
          this.mentorTypeTimer = null;
          this.mentorIsTyping = false;
        }
      }, 20);
    } else {
      this.mentorIsTyping = false;
    }
  }

  advanceMentorPopup() {
    if (!this.mentorPopupOpen) return;
    const body = document.getElementById('bp-dialog-text');
    if (this.mentorIsTyping) {
      if (this.mentorTypeTimer) clearInterval(this.mentorTypeTimer);
      this.mentorTypeTimer = null;
      this.mentorIsTyping = false;
      if (body) body.textContent = this.mentorFullText;
      return;
    }
    this.closeMentorPopup();
  }

  closeMentorPopup(silent = false) {
    if (this.mentorTypeTimer) clearInterval(this.mentorTypeTimer);
    this.mentorTypeTimer = null;
    this.mentorIsTyping = false;
    const overlay = document.getElementById('bp-dialog-overlay');
    if (overlay) overlay.classList.add('hidden');
    this.mentorPopupOpen = false;
    document.getElementById('blueprint-screen')?.classList.remove('bp-popup-locked');
    const cb = this.mentorOnClose;
    this.mentorOnClose = null;
    if (this.lastMentor) this.lastMentor.onClose = null;
    if (!silent && typeof cb === 'function') {
      cb();
    }
  }

  showNextHint() {
    const meta = window.GAME_DATA.LEVEL_META[this.levelId];
    if (!meta || !meta.hints.length) return;
    if (window.audioManager) window.audioManager.playInteract();

    let text = meta.hints[this.hintIndex % meta.hints.length];
    this.hintIndex = Math.min(meta.hints.length, this.hintIndex + 1);
    document.getElementById('bp-hint-count').textContent = `${this.hintIndex}/${meta.hints.length}`;

    // Munculkan garis petunjuk emas di kanvas untuk kabel yang belum terpasang
    const l3FullPairs = [
      ['n1', 'n2'], ['n1', 'n3'], ['n1', 'n4'], ['n1', 'n5'],
      ['n2', 'n3'], ['n2', 'n4'], ['n2', 'n5'],
      ['n3', 'n4'], ['n3', 'n5'], ['n4', 'n5']
    ];
    const suggestedMap = {
      1: [['c1', 'sw'], ['c2', 'sw'], ['c3', 'sw'], ['c4', 'sw'], ['c5', 'sw']],
      2: [
        ['termL', 't1'], ['t1', 't2'], ['t2', 't3'], ['t3', 't4'], ['t4', 't5'], ['t5', 't6'], ['t6', 'termR'],
        ['m1', 't1'], ['m2', 't2'], ['m3', 't3'], ['m4', 't4'], ['m5', 't5'], ['m6', 't6']
      ],
      3: this.l3Phase === 1 ? l3FullPairs : [['n1', 'n2'], ['n2', 'n3'], ['n3', 'n5'], ['n1', 'n4'], ['n4', 'n5']],
      4: [
        ['loket1', 'swLoket'], ['loket2', 'swLoket'],
        ['swLoket', 'dataMedis'], ['dataMedis', 'icuCore'],
        ['swLoket', 'inap1'], ['inap1', 'inap2'], ['inap2', 'inap3'], ['inap3', 'gwIcu'],
        ['gwIcu', 'icuCore'], ['gwIcu', 'icuBackup'], ['icuBackup', 'icuCore']
      ]
    };
    if (this.levelId === 3 && this.l3Phase === 1) {
      text = 'Fase 1 (Full Mesh): Hubungkan setiap Server (Node 1 s.d. 5) langsung ke keempat server lainnya hingga total 10 kabel (setiap node ✓4/4), lalu klik [🚀 JALANKAN TES].';
    }
    const pairs = (suggestedMap[this.levelId] || []).filter(([a, b]) => !this._hasActiveLink(a, b));
    if (pairs.length) {
      this.hintGuides = pairs.slice(0, 6).map(([a, b]) => ({
        a, b, expiresAt: performance.now() + 7000
      }));
    }

    this._setMentorMessage(`BANTUAN (${this.hintIndex}/${meta.hints.length}):`, text, 'normal', true);
  }

  // =========================================================================
  // SIMULASI PENGIRIMAN DATA-BOT (BFS & DIJKSTRA ROUTING)
  // =========================================================================
  _findPath(startId, endId) {
    // Dijkstra: mencari jalur terpendek berdasarkan total meter kabel
    const dist = {};
    const prev = {};
    const unvisited = new Set();

    for (const n of this.nodes) {
      dist[n.id] = Infinity;
      prev[n.id] = null;
      if (n.online) unvisited.add(n.id);
    }
    dist[startId] = 0;

    while (unvisited.size > 0) {
      let u = null;
      let minDist = Infinity;
      for (const id of unvisited) {
        if (dist[id] < minDist) {
          minDist = dist[id];
          u = id;
        }
      }
      if (u === null || minDist === Infinity) break;
      if (u === endId) break;
      unvisited.delete(u);

      for (const l of this.links) {
        if (l.isBroken) continue;
        let v = null;
        if (l.a === u) v = l.b;
        else if (l.b === u) v = l.a;
        if (!v || !unvisited.has(v)) continue;

        const alt = dist[u] + l.meters;
        if (alt < dist[v]) {
          dist[v] = alt;
          prev[v] = u;
        }
      }
    }

    if (dist[endId] === Infinity) return null;
    const path = [];
    let curr = endId;
    while (curr) {
      path.unshift(curr);
      curr = prev[curr];
    }
    return path[0] === startId ? path : null;
  }

  _launchBot(pathIds, onComplete) {
    const points = pathIds.map((id) => (typeof id === 'string' ? this._getNode(id) : id));
    this.simState = 'running';
    this.bot = { active: true, x: points[0].x, y: points[0].y, path: points, segIdx: 0, t: 0, onComplete };
    if (window.audioManager) window.audioManager.playDataMove();
    this._updateStepChecklist();
  }

  _updateBot(dt) {
    if (!this.bot.active) return;
    const pA = this.bot.path[this.bot.segIdx];
    const pB = this.bot.path[this.bot.segIdx + 1];
    if (!pA || !pB) {
      this.bot.active = false;
      const cb = this.bot.onComplete;
      if (typeof cb === 'function') cb();
      return;
    }

    const dist = Math.hypot(pB.x - pA.x, pB.y - pA.y) || 1;
    const speed = 260;
    this.bot.t += (speed * dt) / dist;

    if (this.bot.t >= 1) {
      this.bot.segIdx++;
      this.bot.t = 0;
      if (window.audioManager) window.audioManager.playDataMove();
      if (this.bot.segIdx >= this.bot.path.length - 1) {
        this.bot.x = pB.x;
        this.bot.y = pB.y;
        this.bot.active = false;
        const cb = this.bot.onComplete;
        if (typeof cb === 'function') cb();
        return;
      }
    } else {
      this.bot.x = pA.x + (pB.x - pA.x) * this.bot.t;
      this.bot.y = pA.y + (pB.y - pA.y) * this.bot.t;
    }
  }

  runTransmissionTest() {
    if (this.levelId === 1) return this._runLevel1();
    if (this.levelId === 2) return this._runLevel2();
    if (this.levelId === 3) return this._runLevel3();
    if (this.levelId === 4) return this._runLevel4();
    if (this.levelId === 'sandbox') return this._runSandbox();
  }

  // --- LEVEL 1: STAR & SPOF ---
  _runLevel1() {
    const hasLink = (a, b) => this.links.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
    const allConnectedToSwitch = ['c1', 'c2', 'c3', 'c4', 'c5'].every((cid) => hasLink(cid, 'sw'));
    const hasDirectPcLink = this.links.some((l) => l.a !== 'sw' && l.b !== 'sw');

    if (hasDirectPcLink) {
      if (window.audioManager) window.audioManager.playError();
      this._setMentorMessage('BUKAN TOPOLOGI STAR!', 'Ada kabel langsung antar-komputer! Topologi Star mewajibkan semua kabel mengarah ke Switch Pusat. Klik kanan kabel yang salah untuk menghapus.', 'error', true);
      return;
    }

    if (!allConnectedToSwitch) {
      if (window.audioManager) window.audioManager.playError();
      this._setMentorMessage('RANCANGAN BELUM LENGKAP:', 'Pastikan kelima komputer klien (Klien 1 s.d. 5) semuanya terhubung langsung ke Switch Pusat!', 'error', true);
      return;
    }

    document.getElementById('diag-hop-status').textContent = 'Klien 1 -> Switch -> Klien 5';
    document.getElementById('diag-delivery-status').textContent = 'Mengirim Paket...';
    this._setMentorMessage('SIMULASI TRANSMISI:', 'Data-Bot meluncur dari Klien 1 menuju Switch Pusat...');

    this._launchBot(['c1', 'sw'], () => {
      // Putuskan kabel Klien 2 di tengah transmisi untuk membuktikan Fault Isolation
      const linkC2 = this.links.find((l) => (l.a === 'c2' && l.b === 'sw') || (l.a === 'sw' && l.b === 'c2'));
      if (linkC2) linkC2.isBroken = true;
      const nodeC2 = this._getNode('c2');
      const nodeSw = this._getNode('sw');
      if (nodeC2) {
        nodeC2.online = false;
        this._spawnSparks(nodeC2.x, nodeC2.y, '#ef4444');
        if (nodeSw) this._spawnSparks((nodeC2.x + nodeSw.x) / 2, (nodeC2.y + nodeSw.y) / 2, '#ef4444');
      }

      if (window.audioManager) window.audioManager.playError();
      this.botBubble = 'Aman! Klien lain tetap jalan!';
      this._setMentorMessage('GANGGUAN CABANG (KLIEN 2 PUTUS):', 'Kabel Klien 2 terputus! Amati Data-Bot tetap meluncur lancar ke Klien 5...');

      this._launchBot(['sw', 'c5'], () => {
        this.botBubble = '';
        this.simState = 'spof_ready';
        document.getElementById('diag-delivery-status').textContent = 'Sukses (Fault Isolation)';
        this._updateStepChecklist();
        this._setMentorMessage(
          'KELEBIHAN STAR TERBUKTI!',
          'Kabel Klien 2 memang terputus, tetapi Klien 1, 3, 4, dan 5 tetap bisa menerima data! Sekarang coba klik langsung Switch Pusat di tengah kanvas yang berkedip merah untuk melihat kelemahan Topologi Star.',
          'success',
          true
        );
      });
    });
  }

  triggerLevel1Spof() {
    document.getElementById('btn-spof-test')?.classList.add('hidden');
    if (window.audioManager) window.audioManager.playError();
    this.nodes.forEach((n) => { n.online = false; });
    this.simState = 'spof_shown';

    document.getElementById('diag-delivery-status').textContent = 'Semua PC Mati (SPOF)!';
    this._updateStepChecklist();

    setTimeout(() => {
      if (this.levelId === 1 && this.simState === 'spof_shown') {
        this._setMentorMessage(
          'KELEMAHAN STAR (SINGLE POINT OF FAILURE)!',
          'Lihat akibatnya: begitu Switch Pusat mati, SEMUA 5 komputer langsung ikut mati serentak! Inilah yang disebut Single Point of Failure (SPOF) pada Topologi Star.',
          'error',
          true,
          () => this._completeLevel(1, ['first_star']),
          '✅ Paham & Selesaikan Misi 1 ▶'
        );
      }
    }, 950);
  }

  _pickL2FaultIdx() {
    const pool = [1, 2, 3, 4, 5].filter((idx) => idx !== this.l2LastFaultIdx);
    const picked = pool[Math.floor(Math.random() * pool.length)];
    this.l2LastFaultIdx = picked;
    return picked;
  }

  // --- LEVEL 2: BUS & ALAT TESTER BINARY SEARCH (TITIK PUTUS ACAK) ---
  _runLevel2() {
    const hasLink = (a, b) => this.links.some((l) => !l.isBroken && ((l.a === a && l.b === b) || (l.a === b && l.b === a)));

    // Cek struktur Bus murni: tidak boleh ada kabel pintas antar-mesin atau lompat T-Tap
    const validBusPairs = new Set([
      'termL-t1', 't1-termL', 't6-termR', 'termR-t6',
      't1-t2', 't2-t1', 't2-t3', 't3-t2', 't3-t4', 't4-t3', 't4-t5', 't5-t4', 't5-t6', 't6-t5',
      'm1-t1', 't1-m1', 'm2-t2', 't2-m2', 'm3-t3', 't3-m3', 'm4-t4', 't4-m4', 'm5-t5', 't5-m5', 'm6-t6', 't6-m6'
    ]);
    const hasInvalidBusLink = this.links.some((l) => !validBusPairs.has(`${l.a}-${l.b}`));
    if (hasInvalidBusLink) {
      if (window.audioManager) window.audioManager.playError();
      this._setMentorMessage('BUKAN TOPOLOGI BUS!', 'Ditemukan kabel pintas yang melanggar jalur Bus! Sambungkan hanya T1-T2-T3-T4-T5-T6, masing-masing Mesin ke T-Tapnya, dan 2 Terminator.', 'error', true);
      return;
    }

    // Cek 6 mesin terhubung ke T1..T6
    const dropsOk = [1, 2, 3, 4, 5, 6].every((i) => hasLink(`m${i}`, `t${i}`));
    const backboneOk = ['t1', 't2', 't3', 't4', 't5'].every((t, i) => hasLink(t, `t${i + 2}`));
    if (!dropsOk || !backboneOk) {
      if (window.audioManager) window.audioManager.playError();
      this._setMentorMessage('JALUR BUS BELUM LENGKAP:', 'Sambungkan kabel lurus berurutan T1-T2-T3-T4-T5-T6 dan hubungkan setiap Mesin (1-6) ke titik T-Tapnya!', 'error', true);
      return;
    }

    // Wajib Terminator 50Ω di kedua ujung
    if (!hasLink('termL', 't1') || !hasLink('t6', 'termR')) {
      if (window.audioManager) window.audioManager.playError();
      document.getElementById('diag-delivery-status').textContent = 'Sinyal Memantul!';
      this._setMentorMessage('TERMINATOR BELUM TERPASANG:', 'Sinyal memantul di ujung kabel! Pasang kabel ke kedua Terminator 50Ω di ujung kiri (T1) dan kanan (T6).', 'error', true);
      return;
    }

    // Jika sudah diperbaiki -> Uji Sukses penuh sampai Mesin 6!
    if (this.l2Repaired) {
      document.getElementById('diag-hop-status').textContent = 'Mesin 1 -> T1..T6 -> Mesin 6';
      document.getElementById('diag-delivery-status').textContent = 'Mengirim Paket...';
      this._launchBot(['m1', 't1', 't2', 't3', 't4', 't5', 't6', 'm6'], () => {
        document.getElementById('diag-delivery-status').textContent = '100% Sukses';
        this._completeLevel(2, ['signal_hunter']);
      });
      return;
    }

    // Fase 1: Gangguan putus di segmen acak T(k)-T(k+1)
    const k = this.l2FaultIdx || 2;
    const leftTap = `t${k}`;
    const rightTap = `t${k + 1}`;
    const pathBeforeFault = ['m1'];
    for (let i = 1; i <= k; i++) pathBeforeFault.push(`t${i}`);

    document.getElementById('diag-hop-status').textContent = `${pathBeforeFault.join(' -> ')} -> [PUTUS]`;
    document.getElementById('diag-delivery-status').textContent = 'Mengirim Paket...';
    this._launchBot(pathBeforeFault, () => {
      const seg = this.links.find((l) => (l.a === leftTap && l.b === rightTap) || (l.a === rightTap && l.b === leftTap));
      if (seg) seg.isBroken = true;

      const nodeL = this._getNode(leftTap);
      const nodeR = this._getNode(rightTap);
      if (nodeL && nodeR) {
        this._spawnSparks((nodeL.x + nodeR.x) / 2, (nodeL.y + nodeR.y) / 2, '#ef4444');
      }

      for (let i = k + 1; i <= 6; i++) {
        const tn = this._getNode(`t${i}`);
        const mn = this._getNode(`m${i}`);
        if (tn) tn.online = false;
        if (mn) mn.online = false;
      }
      const termR = this._getNode('termR');
      if (termR) termR.online = false;

      this.simState = 'troubleshooting';
      this.setTool('tester');
      if (window.audioManager) window.audioManager.playError();
      document.getElementById('diag-delivery-status').textContent = 'PACKET DROPPED!';
      this._updateStepChecklist();
      this._setMentorMessage(
        'KABEL BACKBONE PUTUS!',
        `Data-Bot terhenti dan Mesin ${k + 1}–6 ikut mati! Inilah kelemahan Topologi Bus. Gunakan [Alat Tester] (maks 4x cek) pada titik T1–T6 untuk melacak segmen yang putus dengan cepat!`,
        'error',
        true
      );
    });
  }

  _handleTesterClick(node) {
    if (this.l2FaultFound) return;
    if (!this.l2TestedTaps[node.id]) {
      this.l2TesterProbesLeft = Math.max(0, this.l2TesterProbesLeft - 1);
    }

    const k = this.l2FaultIdx || 2;
    const tapNum = parseInt(node.id.slice(1), 10);
    const hasSignal = tapNum <= k;
    this.l2TestedTaps[node.id] = hasSignal ? 'ON' : 'OFF';
    if (window.audioManager) window.audioManager.playTester(hasSignal);

    const narrowed = this.l2TestedTaps[`t${k}`] === 'ON' && this.l2TestedTaps[`t${k + 1}`] === 'OFF';

    if (narrowed) {
      this.l2FaultFound = true;
      this.setTool('wire');
      this._setMentorMessage(
        `TITIK KERUSAKAN DITEMUKAN (T${k}–T${k + 1})!`,
        `T${k} berstatus HIJAU (ada sinyal) dan T${k + 1} berstatus MERAH (mati)! Gunakan tombol [🔌 Pasang Kabel] untuk menyambung ulang T${k}–T${k + 1}, atau klik langsung kabel yang putus.`,
        'success',
        true
      );
    } else if (this.l2TesterProbesLeft <= 0) {
      this.l2TestedTaps = {};
      this.l2TesterProbesLeft = 4;
      if (window.audioManager) window.audioManager.playError();
      this._setMentorMessage(
        'KESEMPATAN CEK (4x) HABIS!',
        'Coba strategi pelacakan yang lebih hemat langkah: hindari mengecek satu per satu dari ujung, persempit area dengan membagi jalur menjadi dua hingga ketemu titik Hijau-Merah bersebelahan!',
        'error',
        true
      );
    } else if (hasSignal) {
      this._setMentorMessage(
        `TESTER ${node.label}: HIJAU (Sisa cek: ${this.l2TesterProbesLeft}x)`,
        `Sinyal masih ada di ${node.label}. Kerusakan berada di sebelah kanannya! Coba cek titik di sebelah kanan.`,
        'normal'
      );
    } else {
      this._setMentorMessage(
        `TESTER ${node.label}: MERAH (Sisa cek: ${this.l2TesterProbesLeft}x)`,
        `Sinyal mati di ${node.label}. Kerusakan berada di sebelah kirinya! Coba cek titik di sebelah kiri.`,
        'error'
      );
    }
    this._updateStepChecklist();
  }

  _repairBrokenLink(link) {
    link.isBroken = false;
    this.l2Repaired = true;
    this.simState = 'repaired';
    this.nodes.forEach((n) => { n.online = true; });
    Object.keys(this.l2TestedTaps).forEach((id) => {
      this.l2TestedTaps[id] = 'ON';
    });
    this.setTool('wire');
    if (window.audioManager) window.audioManager.playSnap();

    document.getElementById('diag-delivery-status').textContent = 'Kabel Diperbaiki!';
    this._updateStepChecklist();
    this._setMentorMessage(
      'SAMBUNGAN DIPERBAIKI!',
      'Bagus! Seluruh mesin pabrik kembali menyala. Sekarang klik tombol hijau [🚀 JALANKAN TES ULANG] di kanan bawah untuk mengirim paket hingga Mesin 6!',
      'success',
      true
    );
  }

  // --- LEVEL 3: MESH (FASE 1 FULL MESH -> PANGKAS ANGGARAN -> FASE 2 PARTIAL MESH) ---
  _startLevel3Phase2() {
    this.l3Phase = 2;
    this.l3LastCutId = null;
    this.links = [];
    this.hintIndex = 0;
    this.hintGuides = [];
    this.selectedNode = null;
    this.dragStartNode = null;
    this.bot.active = false;
    this.simState = 'idle';
    this.nodes.forEach((n) => { n.online = true; });
    this.setTool('wire');
    if (window.audioManager) window.audioManager.playDelete();

    const hintCount = document.getElementById('bp-hint-count');
    if (hintCount) hintCount.textContent = `0/${window.GAME_DATA.LEVEL_META[3].hints.length}`;
    document.getElementById('diag-hop-status').textContent = '-';
    document.getElementById('diag-delivery-status').textContent = 'Fase 2: Partial Mesh';
    this._updateBudgetAndDiagnosis();
    this._setMentorMessage(
      'FASE 2 — PARTIAL MESH (MAKS. 50m):',
      'Kabel Full Mesh telah dilepas semua! Rancang Partial Mesh (minimal 2 kabel per server) dengan total <= 50m agar hemat biaya sekaligus tetap tahan putus, lalu klik [🚀 JALANKAN TES].',
      'normal'
    );
  }

  _runLevel3() {
    // Reset status kabel sementara jika menguji ulang
    this.links.forEach((l) => { l.isBroken = false; l.isBackup = false; });

    const reqDeg = this.l3Phase === 1 ? 4 : 2;
    const allReachable = this.nodes.every((n) => this._findPath('n1', n.id) !== null);
    if (!allReachable) {
      if (window.audioManager) window.audioManager.playError();
      this._setMentorMessage(
        'SERVER BELUM TERHUBUNG SEMUA:',
        this.l3Phase === 1
          ? 'Pastikan semua 5 Server Bank saling terhubung langsung dalam Topologi Full Mesh (10 kabel)!'
          : 'Pastikan seluruh 5 Server Bank (Node 1 s.d. 5) saling terhubung dalam jaringan Partial Mesh!',
        'error',
        true
      );
      return;
    }

    const lowDegreeNode = this.nodes.find((n) => this.links.filter((l) => !l.isBroken && (l.a === n.id || l.b === n.id)).length < reqDeg);
    if (lowDegreeNode) {
      if (window.audioManager) window.audioManager.playError();
      const degNow = this.links.filter((l) => !l.isBroken && (l.a === lowDegreeNode.id || l.b === lowDegreeNode.id)).length;
      this._setMentorMessage(
        this.l3Phase === 1 ? 'FULL MESH BELUM LENGKAP!' : 'REDUNDANSI MESH KURANG!',
        this.l3Phase === 1
          ? `${lowDegreeNode.label} baru terhubung ke ${degNow}/4 server! Pada Fase 1 (Full Mesh), setiap server wajib terhubung ke semua 4 server lainnya.`
          : `${lowDegreeNode.label} baru terhubung ke ${degNow} kabel! Pada Partial Mesh Bank, setiap server wajib punya minimal 2 kabel agar tidak ada titik rawan putus.`,
        'error',
        true
      );
      return;
    }

    const primaryPath = this._findPath('n1', 'n5');
    if (!primaryPath || primaryPath.length < 2) {
      if (window.audioManager) window.audioManager.playError();
      this._setMentorMessage('JALUR TIDAK DITEMUKAN:', 'Hubungkan jalur dari Node 1 menuju Node 5.', 'error', true);
      return;
    }

    // Pilih acak segmen di jalur utama yang putus (berbeda dari percobaan sebelumnya jika >1 segmen)
    const segments = [];
    for (let i = 0; i < primaryPath.length - 1; i++) {
      const a = primaryPath[i];
      const b = primaryPath[i + 1];
      segments.push({ idx: i, cutA: a, cutB: b, pairKey: [a, b].sort().join('-') });
    }
    const pool = segments.length > 1
      ? segments.filter((s) => s.pairKey !== this.l3LastCutId)
      : segments;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.l3LastCutId = chosen.pairKey;
    const usedMetersNow = this._getUsedMeters();

    document.getElementById('diag-hop-status').textContent = primaryPath.join(' -> ');
    document.getElementById('diag-delivery-status').textContent = 'Menguji Jalur Utama...';
    this._setMentorMessage(
      this.l3Phase === 1 ? 'UJI FULL MESH (JALUR UTAMA):' : 'UJI PARTIAL MESH (JALUR UTAMA):',
      `Data-Bot mencoba melewati jalur terpendek: ${primaryPath.join(' -> ')}...`
    );

    const nCutA = this._getNode(chosen.cutA);
    const nCutB = this._getNode(chosen.cutB);
    const approachPath = chosen.idx > 0
      ? primaryPath.slice(0, chosen.idx + 1)
      : [nCutA, { x: (nCutA.x + nCutB.x) * 0.45, y: (nCutA.y + nCutB.y) * 0.45 }];

    this._launchBot(approachPath, () => {
      const brokenLink = this.links.find((l) => (l.a === chosen.cutA && l.b === chosen.cutB) || (l.a === chosen.cutB && l.b === chosen.cutA));
      if (brokenLink) brokenLink.isBroken = true;

      if (nCutA && nCutB) this._spawnSparks((nCutA.x + nCutB.x) / 2, (nCutA.y + nCutB.y) / 2, '#ef4444');

      if (window.audioManager) window.audioManager.playError();
      const rerouteStart = chosen.idx > 0 ? chosen.cutA : 'n1';
      const backupPath = this._findPath(rerouteStart, 'n5');

      if (!backupPath) {
        this.simState = 'idle';
        document.getElementById('diag-delivery-status').textContent = 'PACKET DROPPED!';
        this._setMentorMessage('TIDAK ADA JALUR CADANGAN!', `Jalur (${chosen.cutA.toUpperCase()} -> ${chosen.cutB.toUpperCase()}) putus dan tidak ada rute alternatif! Tambahkan kabel cadangan lalu uji lagi.`, 'error', true);
        return;
      }

      // Tandai kabel jalur cadangan berwarna emas
      for (let i = 0; i < backupPath.length - 1; i++) {
        const u = backupPath[i];
        const v = backupPath[i + 1];
        const l = this.links.find((lk) => !lk.isBroken && ((lk.a === u && lk.b === v) || (lk.a === v && lk.b === u)));
        if (l) l.isBackup = true;
      }

      document.getElementById('diag-hop-status').textContent = `FAILOVER: ${backupPath.join(' -> ')}`;
      document.getElementById('diag-delivery-status').textContent = 'Dynamic Failover Aktif!';
      this._setMentorMessage(
        'DYNAMIC FAILOVER AKTIF!',
        `Segmen ${chosen.cutA.toUpperCase()} -> ${chosen.cutB.toUpperCase()} putus! Router mengalihkan Data-Bot ke rute emas...`
      );

      this._launchBot(backupPath, () => {
        document.getElementById('diag-delivery-status').textContent = 'ZERO PACKET DROP!';
        if (this.l3Phase === 1) {
          this.simState = 'idle';
          this._setMentorMessage(
            'FULL MESH KUAT, TAPI BIAYA KABEL MEMBENGKAK!',
            `Data-Bot memang lolos lewat jalur cadangan! Namun lihat total kabel Full Mesh ini: ${usedMetersNow} meter (10 kabel) hanya untuk 5 server! Manajemen Bank menolak biaya sebesar itu dan memangkas anggaran menjadi maksimal 50 meter. Lepas semua kabel dan rancang Partial Mesh yang hemat sekaligus tetap tahan putus!`,
            'error',
            true,
            () => this._startLevel3Phase2(),
            '🧹 Lepas Kabel & Lanjut Fase 2 ▶',
            'bank'
          );
        } else {
          this._setMentorMessage(
            'PARTIAL MESH & FAILOVER BERHASIL!',
            `Segmen ${chosen.cutA.toUpperCase()} -> ${chosen.cutB.toUpperCase()} terputus, tetapi Partial Mesh hemat biaya (${usedMetersNow}m / 50m) tetap sukses mengalihkan Data-Bot lewat rute cadangan (${backupPath.join(' -> ')}) tanpa data hilang (Zero Packet Drop)!`,
            'success',
            true,
            () => this._completeLevel(3, ['zero_drop']),
            '✅ Selesaikan Misi 3 ▶'
          );
        }
      });
    });
  }

  // --- LEVEL 4: HYBRID RUMAH SAKIT (45 DETIK & DUAL HAZARD) ---
  _runLevel4() {
    const loketStarOk = this._hasActiveLink('loket1', 'swLoket') && this._hasActiveLink('loket2', 'swLoket');
    const loketBypass = this.links.some((l) => !l.isBroken && (
      ((l.a === 'loket1' || l.a === 'loket2') && l.b !== 'swLoket' && l.b !== 'loket1' && l.b !== 'loket2') ||
      ((l.b === 'loket1' || l.b === 'loket2') && l.a !== 'swLoket' && l.a !== 'loket1' && l.a !== 'loket2')
    ));
    const inapBusOk = this._hasActiveLink('inap1', 'inap2') && this._hasActiveLink('inap2', 'inap3');
    const icuMeshOk = this._hasActiveLink('gwIcu', 'icuCore') && this._hasActiveLink('gwIcu', 'icuBackup') && this._hasActiveLink('icuBackup', 'icuCore');

    if (!loketStarOk || loketBypass) {
      if (window.audioManager) window.audioManager.playError();
      this._setMentorMessage('SEKTOR LOKET WAJIB STAR!', 'Hubungkan Loket 1 dan Loket 2 ke Switch Loket terlebih dahulu (jangan langsung tembak ke gedung lain)!', 'error', true);
      return;
    }
    if (!inapBusOk) {
      if (window.audioManager) window.audioManager.playError();
      this._setMentorMessage('SEKTOR RAWAT INAP WAJIB BUS!', 'Sambungkan Rawat Inap 1 -> Rawat Inap 2 -> Rawat Inap 3 secara berantai lurus.', 'error', true);
      return;
    }
    if (!icuMeshOk) {
      if (window.audioManager) window.audioManager.playError();
      this._setMentorMessage('SEKTOR ICU WAJIB MESH!', 'Hubungkan segitiga redundansi antara Gateway ICU, Server ICU, dan Backup ICU!', 'error', true);
      return;
    }

    const requiredConnected = ['loket1', 'loket2', 'swLoket', 'inap1', 'inap2', 'inap3', 'gwIcu', 'icuCore', 'icuBackup']
      .every((id) => this._findPath('loket1', id) !== null);

    if (!requiredConnected) {
      if (window.audioManager) window.audioManager.playError();
      this._setMentorMessage('SEKTOR RS BELUM TERHUBUNG:', 'Pastikan seluruh 3 sektor (Loket Star, Rawat Inap Bus, dan Server ICU Mesh) saling terhubung!', 'error', true);
      return;
    }

    document.getElementById('diag-hop-status').textContent = 'Loket 1 -> Switch -> ... -> ICU';
    document.getElementById('diag-delivery-status').textContent = 'Mengirim Data Darurat...';

    // Data-Bot bergerak dari Loket 1 ke Switch Loket terlebih dahulu
    this._launchBot(['loket1', 'swLoket'], () => {
      // Simulasi Gangguan Ganda pada jalur atas (Server Data Medis)
      const dataMedis = this._getNode('dataMedis');
      if (dataMedis) dataMedis.online = false;
      this.links.forEach((l) => {
        if (l.a === 'dataMedis' || l.b === 'dataMedis' || ((l.a === 'swLoket' && l.b === 'icuCore') || (l.b === 'swLoket' && l.a === 'icuCore'))) {
          l.isBroken = true;
        }
      });

      if (window.audioManager) window.audioManager.playError();
      const detourPath = this._findPath('swLoket', 'icuCore');

      if (!detourPath) {
        this.simState = 'idle';
        document.getElementById('diag-delivery-status').textContent = 'JALUR UTARA LUMPUH!';
        this._setMentorMessage('GANGGUAN GANDA MEMUTUS JALUR ATAS!', 'Server Data Medis padam & jalur atas putus! Hubungkan jalur cadangan bawah lewat Sektor Rawat Inap -> Gateway ICU sebelum waktu habis!', 'error', true);
        return;
      }

      for (let i = 0; i < detourPath.length - 1; i++) {
        const u = detourPath[i];
        const v = detourPath[i + 1];
        const l = this.links.find((lk) => !lk.isBroken && ((lk.a === u && lk.b === v) || (lk.a === v && lk.b === u)));
        if (l) l.isBackup = true;
      }

      document.getElementById('diag-hop-status').textContent = `DETOUR: ${detourPath.join(' -> ')}`;
      document.getElementById('diag-delivery-status').textContent = 'Detour Emas Menuju ICU!';
      this._setMentorMessage('GOLDEN DETOUR AKTIF!', 'Jalur atas lumpuh oleh gangguan ganda! Data-Bot otomatis melesat melewati rute cadangan bawah menuju Server ICU...');

      this._launchBot(detourPath, () => {
        this.timerActive = false;
        document.getElementById('diag-delivery-status').textContent = 'PASIEN SELAMAT!';
        this._setMentorMessage(
          'PASIEN SELAMAT! (TOPOLOGI HYBRID BERHASIL)',
          'Meskipun Server Data Medis di jalur atas lumpuh total oleh gangguan ganda, data rekam medis tetap meluncur mulus melalui jalur cadangan bawah menuju Server ICU sebelum waktu habis!',
          'success',
          true,
          () => this._completeLevel(4, ['emergency_hero', 'master_architect']),
          '✅ Selesaikan Misi 4 ▶'
        );
      });
    });
  }

  // --- MODE BEBAS (SANDBOX) ---
  _syncSandboxEndpoints() {
    if (!this.nodes.length) {
      this.sandboxSourceId = null;
      this.sandboxTargetId = null;
      return;
    }
    const endpoints = this.nodes.filter((n) => n.type === 'pc' || n.type === 'server');
    const pool = endpoints.length >= 2 ? endpoints : this.nodes;
    if (!this._getNode(this.sandboxSourceId)) {
      this.sandboxSourceId = pool[0].id;
    }
    if (!this._getNode(this.sandboxTargetId) || this.sandboxTargetId === this.sandboxSourceId) {
      const other = [...pool].reverse().find((n) => n.id !== this.sandboxSourceId);
      this.sandboxTargetId = other ? other.id : null;
    }
  }

  _addSandboxNode(type) {
    if (window.audioManager) window.audioManager.playInteract();
    this.sandboxCounter++;
    const labelMap = { pc: 'PC', switch: 'Switch', server: 'Server' };
    const x = 140 + ((this.sandboxCounter * 137) % 720);
    const y = 135 + ((this.sandboxCounter * 97) % 320);
    const newNode = {
      id: `sb_${this.sandboxCounter}`,
      label: `${labelMap[type] || 'Node'} ${this.sandboxCounter}`,
      type,
      x,
      y,
      online: true
    };
    this.nodes.push(newNode);
    if (type !== 'switch') {
      this.sandboxTargetId = newNode.id;
    }
    this._syncSandboxEndpoints();
    this._updateBudgetAndDiagnosis();
  }

  _loadSandboxTemplate(tplName) {
    if (window.audioManager) window.audioManager.playInteract();
    this.bot.active = false;
    this.simState = 'idle';
    this.selectedNode = null;
    this.dragStartNode = null;
    this.links = [];
    this.nodes = [];

    const makeLink = (aId, bId, pxPerMeter = 42) => {
      const a = this._getNode(aId);
      const b = this._getNode(bId);
      if (!a || !b) return;
      const meters = Math.max(1, Math.round(Math.hypot(a.x - b.x, a.y - b.y) / pxPerMeter));
      this.links.push({ id: `${aId}-${bId}`, a: aId, b: bId, meters, isBroken: false, isBackup: false });
    };

    const topoEl = document.getElementById('diag-topology-type');
    if (tplName === 'star') {
      this.nodes = [
        { id: 'sb_sw', label: 'Switch Pusat', type: 'switch', x: 500, y: 300, online: true },
        { id: 'sb_c1', label: 'Klien 1', type: 'pc', x: 230, y: 205, online: true },
        { id: 'sb_c2', label: 'Klien 2', type: 'pc', x: 230, y: 405, online: true },
        { id: 'sb_c3', label: 'Klien 3', type: 'pc', x: 500, y: 125, online: true },
        { id: 'sb_c4', label: 'Klien 4', type: 'pc', x: 770, y: 205, online: true },
        { id: 'sb_c5', label: 'Klien 5', type: 'pc', x: 770, y: 405, online: true }
      ];
      ['sb_c1', 'sb_c2', 'sb_c3', 'sb_c4', 'sb_c5'].forEach((id) => makeLink(id, 'sb_sw', 45));
      this.sandboxSourceId = 'sb_c1';
      this.sandboxTargetId = 'sb_c5';
      if (topoEl) topoEl.textContent = 'Template: Star (Bintang)';
      this._setMentorMessage('TEMPLATE STAR DIMUAT:', 'Coba klik [⚡ Putus Kabel] pada Klien 2 lalu [🚀 UJI KIRIM PAKET] — paket tetap sampai ke Klien 5! Kalau Switch putus, semua lumpuh.');
    } else if (tplName === 'bus') {
      this.nodes = [
        { id: 'sb_tl', label: 'Terminator 50Ω', type: 'terminator', x: 105, y: 300, online: true },
        { id: 'sb_t1', label: 'T1', type: 'ttap', x: 225, y: 300, online: true },
        { id: 'sb_t2', label: 'T2', type: 'ttap', x: 405, y: 300, online: true },
        { id: 'sb_t3', label: 'T3', type: 'ttap', x: 595, y: 300, online: true },
        { id: 'sb_t4', label: 'T4', type: 'ttap', x: 775, y: 300, online: true },
        { id: 'sb_tr', label: 'Terminator 50Ω', type: 'terminator', x: 895, y: 300, online: true },
        { id: 'sb_m1', label: 'Mesin 1', type: 'pc', x: 225, y: 155, online: true },
        { id: 'sb_m2', label: 'Mesin 2', type: 'pc', x: 405, y: 445, online: true },
        { id: 'sb_m3', label: 'Mesin 3', type: 'pc', x: 595, y: 155, online: true },
        { id: 'sb_m4', label: 'Mesin 4', type: 'pc', x: 775, y: 445, online: true }
      ];
      [['sb_tl', 'sb_t1'], ['sb_t1', 'sb_t2'], ['sb_t2', 'sb_t3'], ['sb_t3', 'sb_t4'], ['sb_t4', 'sb_tr'],
       ['sb_m1', 'sb_t1'], ['sb_m2', 'sb_t2'], ['sb_m3', 'sb_t3'], ['sb_m4', 'sb_t4']].forEach(([a, b]) => makeLink(a, b, 92));
      this.sandboxSourceId = 'sb_m1';
      this.sandboxTargetId = 'sb_m4';
      if (topoEl) topoEl.textContent = 'Template: Bus (Linier)';
      this._setMentorMessage('TEMPLATE BUS DIMUAT:', 'Hemat kabel dengan jalur lurus! Coba klik [⚡ Putus Kabel] pada segmen T2–T3 untuk membuktikan jalur ke Mesin 4 langsung terhenti.');
    } else if (tplName === 'mesh') {
      this.nodes = [
        { id: 'sb_n1', label: 'Server 1', type: 'server', x: 210, y: 300, online: true },
        { id: 'sb_n2', label: 'Server 2', type: 'server', x: 400, y: 145, online: true },
        { id: 'sb_n3', label: 'Server 3', type: 'server', x: 640, y: 145, online: true },
        { id: 'sb_n4', label: 'Server 4', type: 'server', x: 500, y: 455, online: true },
        { id: 'sb_n5', label: 'Server 5', type: 'server', x: 790, y: 300, online: true }
      ];
      [['sb_n1', 'sb_n2'], ['sb_n2', 'sb_n3'], ['sb_n3', 'sb_n5'], ['sb_n1', 'sb_n4'], ['sb_n4', 'sb_n5'], ['sb_n2', 'sb_n4']]
        .forEach(([a, b]) => makeLink(a, b, 42));
      this.sandboxSourceId = 'sb_n1';
      this.sandboxTargetId = 'sb_n5';
      if (topoEl) topoEl.textContent = 'Template: Partial Mesh';
      this._setMentorMessage('TEMPLATE MESH DIMUAT:', 'Coba putus salah satu kabel utama pakai [⚡ Putus Kabel] lalu klik [🚀 UJI KIRIM PAKET] untuk melihat Data-Bot berbelok ke rute cadangan!');
    } else if (tplName === 'hybrid') {
      this.nodes = [
        { id: 'sb_l1', label: 'Loket 1', type: 'pc', x: 115, y: 155, online: true },
        { id: 'sb_l2', label: 'Loket 2', type: 'pc', x: 115, y: 295, online: true },
        { id: 'sb_sw', label: 'Switch Loket', type: 'switch', x: 255, y: 225, online: true },
        { id: 'sb_dm', label: 'Server Atas', type: 'server', x: 515, y: 135, online: true },
        { id: 'sb_i1', label: 'Rawat Inap 1', type: 'pc', x: 280, y: 430, online: true },
        { id: 'sb_i2', label: 'Rawat Inap 2', type: 'pc', x: 475, y: 430, online: true },
        { id: 'sb_i3', label: 'Rawat Inap 3', type: 'pc', x: 655, y: 430, online: true },
        { id: 'sb_gw', label: 'Gateway ICU', type: 'switch', x: 765, y: 295, online: true },
        { id: 'sb_ic', label: 'Server ICU', type: 'server', x: 895, y: 200, online: true },
        { id: 'sb_ib', label: 'Backup ICU', type: 'server', x: 895, y: 390, online: true }
      ];
      [['sb_l1', 'sb_sw'], ['sb_l2', 'sb_sw'], ['sb_sw', 'sb_dm'], ['sb_dm', 'sb_ic'],
       ['sb_sw', 'sb_i1'], ['sb_i1', 'sb_i2'], ['sb_i2', 'sb_i3'], ['sb_i3', 'sb_gw'],
       ['sb_gw', 'sb_ic'], ['sb_gw', 'sb_ib'], ['sb_ic', 'sb_ib']].forEach(([a, b]) => makeLink(a, b, 24));
      this.sandboxSourceId = 'sb_l1';
      this.sandboxTargetId = 'sb_ic';
      if (topoEl) topoEl.textContent = 'Template: Hybrid (Gabungan)';
      this._setMentorMessage('TEMPLATE HYBRID DIMUAT:', 'Menggabungkan Star (kiri), Bus (bawah), dan Mesh (kanan). Coba putus kabel Server Atas pakai [⚡ Putus Kabel] lalu uji jalur cadangannya!');
    } else {
      this.nodes = [
        { id: 'sb_pc1', label: 'PC 1', type: 'pc', x: 240, y: 295, online: true },
        { id: 'sb_pc2', label: 'PC 2', type: 'pc', x: 760, y: 295, online: true }
      ];
      this.sandboxSourceId = 'sb_pc1';
      this.sandboxTargetId = 'sb_pc2';
      if (topoEl) topoEl.textContent = 'Kanvas Kosong (Bebas)';
      this._setMentorMessage('KANVAS DIKOSONGKAN:', 'Tambah Switch/Server/PC di bar atas, tarik kabel bebas, dan klik [🚀 UJI KIRIM PAKET] kapan saja!');
    }

    this.sandboxCounter = this.nodes.length + 1;
    this.setTool('wire');
    document.getElementById('diag-hop-status').textContent = '-';
    document.getElementById('diag-delivery-status').textContent = 'Siap Diuji';
    this._updateBudgetAndDiagnosis();
  }

  _runSandbox() {
    this._syncSandboxEndpoints();
    this.links.forEach((l) => { l.isBackup = false; });
    const start = this._getNode(this.sandboxSourceId);
    const end = this._getNode(this.sandboxTargetId);
    if (!start || !end) return;

    const path = this._findPath(start.id, end.id);
    const hasBroken = this.links.some((l) => l.isBroken);

    if (!path) {
      if (window.audioManager) window.audioManager.playError();
      document.getElementById('diag-delivery-status').textContent = 'Jalur Terputus!';
      this._setMentorMessage(
        'SANDBOX (JALUR PUTUS):',
        `Tidak ada jalur aktif dari ${start.label} ke ${end.label}. Periksa kabel yang belum tersambung atau sambungkan kembali kabel yang terputus!`,
        'error',
        true
      );
      return;
    }

    if (hasBroken) {
      for (let i = 0; i < path.length - 1; i++) {
        const u = path[i];
        const v = path[i + 1];
        const lk = this.links.find((l) => !l.isBroken && ((l.a === u && l.b === v) || (l.a === v && l.b === u)));
        if (lk) lk.isBackup = true;
      }
    }

    const used = this._getUsedMeters();
    document.getElementById('diag-hop-status').textContent = path.join(' -> ');
    document.getElementById('diag-delivery-status').textContent = hasBroken ? 'Failover Emas!' : 'Mengirim Paket...';
    this._launchBot(path, () => {
      this.simState = 'idle';
      if (window.audioManager) window.audioManager.playVictory();
      document.getElementById('diag-delivery-status').textContent = hasBroken ? 'Failover Sukses!' : 'Paket Tiba!';
      this._setMentorMessage(
        hasBroken ? 'SANDBOX (FAILOVER BERHASIL!):' : 'SANDBOX (TRANSMISI SUKSES):',
        hasBroken
          ? `Walau ada kabel yang diputus, Data-Bot tetap berhasil berbelok melewati jalur cadangan dari ${start.label} ke ${end.label} (${path.length - 1} hop, total ${used}m kabel)!`
          : `Data-Bot berhasil meluncur dari ${start.label} ke ${end.label} melewati ${path.length - 1} hop (total panjang kabel: ${used}m)!`,
        'success',
        true
      );
    });
  }

  _completeLevel(levelId, extraBadges = []) {
    this.simState = 'won';
    if (window.audioManager) window.audioManager.playVictory();
    const meta = window.GAME_DATA.LEVEL_META[levelId];
    const used = this._getUsedMeters();
    const remainRatio = (meta.budget - used) / meta.budget;

    // Kalkulasi Bintang 1-3:
    // Bintang 1: Paket tiba di tujuan sebelum waktu habis
    // Bintang 2: Sisa anggaran >= 15%
    // Bintang 3: Tahan gangguan Zero Packet Loss (Misi 1-3) / Tanggap Darurat Cepat sisa waktu >= 8s (Misi 4)
    let stars = 1;
    const budgetOk = remainRatio >= 0.15;
    const isLevel4 = levelId === 4;
    const thirdStarOk = isLevel4 ? this.timerLeft >= 8 : true;
    if (budgetOk) stars++;
    if (thirdStarOk) stars++;

    const badges = [...extraBadges];
    if (budgetOk) badges.push('budget_saver');

    window.uiManager.recordLevelWin(levelId, stars, badges);
    const starsPreview = document.getElementById('bp-stars-preview');
    if (starsPreview) starsPreview.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);

    document.getElementById('vic-title').textContent = `${meta.title}: TUNTAS!`;
    document.getElementById('vic-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    document.getElementById('vic-rank').textContent = `Pangkat Saat Ini: ${window.uiManager.getRankName()}`;
    const remainPct = Math.max(0, Math.round(remainRatio * 100));
    const scoreExtra = isLevel4
      ? ` • Sisa Waktu: ${this.timerLeft.toFixed(1)}s / ${meta.timer}s${thirdStarOk ? ' (Tanggap Cepat ★3)' : ' (Sisa ≥8s utk ★3)'}`
      : ' • Zero Packet Drop';
    document.getElementById('vic-score').textContent = `Penggunaan Kabel: ${used}m / ${meta.budget}m (${remainPct}% sisa)${scoreExtra}`;

    const lkpdEl = document.getElementById('vic-lkpd-questions');
    if (lkpdEl) {
      const questions = levelId === 4 ? window.GAME_DATA.LKPD_FINAL_QUESTIONS : meta.lkpd;
      lkpdEl.innerHTML = questions.map((q) => `<p>${q}</p>`).join('');
    }
    const badgesEl = document.getElementById('vic-badges');
    if (badgesEl) {
      badgesEl.innerHTML = badges.map((bid) => {
        const b = window.GAME_DATA.BADGES.find((x) => x.id === bid);
        if (!b) return '';
        const emblem = window.uiManager?.getBadgeEmblemSvg ? window.uiManager.getBadgeEmblemSvg(b.id, false, 22) : b.icon;
        return `<span class="badge-chip">${emblem}<span>${b.name}</span></span>`;
      }).join('');
    }

    const certBtn = document.getElementById('btn-vic-cert');
    if (certBtn) certBtn.classList.toggle('hidden', levelId !== 4);

    window.uiManager.openModal('modal-victory');
  }

  // =========================================================================
  // RENDERING KANVAS BLUEPRINT
  // =========================================================================
  _render(now) {
    if (!this.canvas || !this.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { cw, ch, scale, ox, oy } = this._getViewportTransform();
    if (cw < 2 || ch < 2) return;
    const tw = Math.floor(cw * dpr);
    const th = Math.floor(ch * dpr);
    if (this.canvas.width !== tw || this.canvas.height !== th) {
      this.canvas.width = tw;
      this.canvas.height = th;
    }

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    // Skala seragam (anti-gepeng) dan posisikan tepat di tengah kanvas
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 1. Latar Denah Ruangan & Zona Misi
    this._drawFloorplanBackground(ctx);

    // 1b. Garis Petunjuk Emas (Hint Visual)
    const activeHints = this.hintGuides.filter((g) => g.expiresAt > now);
    this.hintGuides = activeHints;
    for (const g of activeHints) {
      const na = this._getNode(g.a);
      const nb = this._getNode(g.b);
      if (!na || !nb) continue;
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -(now * 0.03);
      ctx.beginPath();
      ctx.moveTo(na.x, na.y);
      ctx.lineTo(nb.x, nb.y);
      ctx.stroke();
      ctx.restore();
    }

    // 1c. Tutorial Bayangan (Ghost Cable) di awal Misi 1
    if (this.levelId === 1 && this.links.length === 0 && this.simState === 'idle') {
      const c1 = this._getNode('c1');
      const sw = this._getNode('sw');
      if (c1 && sw) {
        const pulse = 0.55 + 0.45 * Math.sin(now * 0.006);
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -(now * 0.025);
        ctx.beginPath();
        ctx.moveTo(c1.x, c1.y);
        ctx.lineTo(sw.x, sw.y);
        ctx.stroke();

        const mx = (c1.x + sw.x) / 2;
        const my = (c1.y + sw.y) / 2 - 14;
        ctx.fillStyle = 'rgba(7, 13, 26, 0.92)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(mx - 92, my - 13, 184, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#bae6fd';
        ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Klik Klien 1 → lalu klik Switch', mx, my + 3);
        ctx.restore();
      }
    }

    // 2. Gambar Kabel Terpasang
    for (const l of this.links) {
      const a = this._getNode(l.a);
      const b = this._getNode(l.b);
      if (!a || !b) continue;

      const isHovered = this.hoverLink && this.hoverLink.id === l.id;
      ctx.save();
      if (l.isBroken) {
        const flash = this.l2FaultFound && Math.sin(now * 0.015) > 0;
        ctx.strokeStyle = flash ? '#facc15' : '#ef4444';
        ctx.lineWidth = flash ? 6 : 4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else {
        const mainColor = l.isBackup ? '#facc15' : (isHovered && this.tool === 'delete' ? '#f87171' : '#38bdf8');
        const mainWidth = l.isBackup ? 5 : (isHovered ? 6 : 4);
        if (!this.isTouchDevice) {
          // Double-stroke glow ringan di desktop (dilewati di HP agar ekstra ringan)
          ctx.globalAlpha = 0.24;
          ctx.strokeStyle = mainColor;
          ctx.lineWidth = mainWidth + 6;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }

        ctx.globalAlpha = 1;
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = mainWidth;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();

      // Efek partikel pulsa cahaya mengalir pada kabel aktif
      if (!l.isBroken) {
        const pulseT = ((now * 0.00055) + (a.x + b.y) * 0.001) % 1;
        const px = a.x + (b.x - a.x) * pulseT;
        const py = a.y + (b.y - a.y) * pulseT;
        if (!this.isTouchDevice) {
          ctx.fillStyle = l.isBackup ? 'rgba(250, 204, 21, 0.35)' : 'rgba(56, 189, 248, 0.35)';
          ctx.beginPath();
          ctx.arc(px, py, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = l.isBackup ? '#fef08a' : '#bae6fd';
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Label Meteran / Status Putus di tengah segmen (selalu muat di celah antar-node)
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      const badgeW = l.isBroken ? 52 : 36;
      ctx.fillRect(mx - badgeW / 2, my - 10, badgeW, 18);
      ctx.fillStyle = l.isBroken ? '#f87171' : '#7dd3fc';
      ctx.font = 'bold 10px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(l.isBroken ? 'PUTUS' : `${l.meters}m`, mx, my + 3);
    }

    // 3. Kabel Rubberband saat sedang ditarik
    const activeStart = this.dragStartNode || this.selectedNode;
    if (activeStart && this.tool === 'wire') {
      const targetX = this.hoverNode ? this.hoverNode.x : this.mousePos.x;
      const targetY = this.hoverNode ? this.hoverNode.y : this.mousePos.y;
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(activeStart.x, activeStart.y);
      ctx.lineTo(targetX, targetY);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Gambar Node Perangkat
    for (const n of this.nodes) {
      this._drawBlueprintNode(ctx, n, now);
    }

    // 5. Gambar Data-Bot & gelembung teks di Kanvas Blueprint
    if (this.bot.active) {
      window.Sprites.drawDataBot(ctx, this.bot.x, this.bot.y - 16, now);
      if (this.botBubble) {
        ctx.save();
        ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
        const bw = Math.max(160, ctx.measureText(this.botBubble).width + 20);
        const bx = Math.max(bw / 2 + 12, Math.min(this.VW - bw / 2 - 12, this.bot.x));
        const by = this.bot.y - 54;
        ctx.fillStyle = 'rgba(6, 78, 59, 0.96)';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx - bw / 2, by - 13, bw, 24, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ecfdf5';
        ctx.textAlign = 'center';
        ctx.fillText(this.botBubble, bx, by + 3);
        ctx.restore();
      }
    }

    // 5b. Banner Binary Search Tester di atas kanvas Misi 2
    if (this.levelId === 2 && this.simState === 'troubleshooting') {
      const k = this.l2FaultIdx || 2;
      const msg = this.l2FaultFound
        ? `Titik Putus T${k}–T${k + 1} Ditemukan! Sambung ulang dengan Pasang Kabel!`
        : `Sisa Cek Tester: ${this.l2TesterProbesLeft}x • Klik T1–T6 untuk melacak titik putus`;
      ctx.save();
      ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
      const mw = Math.max(320, ctx.measureText(msg).width + 28);
      ctx.fillStyle = this.l2FaultFound ? 'rgba(120, 53, 15, 0.94)' : 'rgba(15, 23, 42, 0.94)';
      ctx.strokeStyle = this.l2FaultFound ? '#facc15' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(this.VW / 2 - mw / 2, 42, mw, 28, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = this.l2FaultFound ? '#fef08a' : '#bae6fd';
      ctx.textAlign = 'center';
      ctx.fillText(msg, this.VW / 2, 60);
      ctx.restore();
    }

    // 5c. Label Petunjuk Perbaikan Kabel Putus Misi 2 (digambar SETELAH node agar tidak pernah tertimpa)
    if (this.levelId === 2 && this.simState === 'troubleshooting' && this.l2FaultFound) {
      const brokenLink = this.links.find((l) => l.isBroken);
      const a = brokenLink ? this._getNode(brokenLink.a) : null;
      const b = brokenLink ? this._getNode(brokenLink.b) : null;
      if (a && b) {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const label = '🔧 Klik kabel putus ini untuk perbaiki!';
        ctx.save();
        ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
        const bw = Math.max(220, ctx.measureText(label).width + 26);
        const cx = Math.max(bw / 2 + 12, Math.min(this.VW - bw / 2 - 12, mx));
        const cy = my + 48;

        // Panah penunjuk ke atas menuju kabel yang putus
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(mx, my + 14);
        ctx.lineTo(mx - 7, cy - 13);
        ctx.lineTo(mx + 7, cy - 13);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(120, 53, 15, 0.96)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(cx - bw / 2, cy - 14, bw, 28, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText(label, cx, cy + 4);
        ctx.restore();
      }
    }

    // 6. Kabel Ditolak (Pantul Merah), Percikan Koneksi, & Floating Canvas Toast
    this.rejectedLinks = this.rejectedLinks.filter((r) => r.expiresAt > now);
    for (const r of this.rejectedLinks) {
      ctx.save();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(r.ax, r.ay);
      ctx.lineTo(r.bx, r.by);
      ctx.stroke();
      ctx.restore();
    }

    const dtSpark = 0.016;
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const s of this.sparks) {
      s.x += s.vx * dtSpark;
      s.y += s.vy * dtSpark;
      s.life -= dtSpark;
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    this.canvasToasts = this.canvasToasts.filter((t) => t.expiresAt > now);
    for (const t of this.canvasToasts) {
      ctx.save();
      ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
      const tw = Math.max(180, ctx.measureText(t.text).width + 26);
      ctx.fillStyle = 'rgba(127, 29, 29, 0.95)';
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(t.x - tw / 2, t.y - 16, tw, 30, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(t.text, t.x, t.y + 3);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawFloorplanBackground(ctx) {
    const loketOk = this.levelId === 4 && this._hasActiveLink('loket1', 'swLoket') && this._hasActiveLink('loket2', 'swLoket');
    const inapOk = this.levelId === 4 && this._hasActiveLink('inap1', 'inap2') && this._hasActiveLink('inap2', 'inap3');
    const icuOk = this.levelId === 4 && this._hasActiveLink('gwIcu', 'icuCore') && this._hasActiveLink('gwIcu', 'icuBackup') && this._hasActiveLink('icuBackup', 'icuCore');
    const cacheKey = this.levelId === 3
      ? `3:${this.l3Phase}`
      : this.levelId === 4
        ? `4:${loketOk ? 1 : 0}${inapOk ? 1 : 0}${icuOk ? 1 : 0}`
        : `${this.levelId}:${this.isTouchDevice ? 'm' : 'd'}`;

    if (!this._bpBgCache || this._bpBgCacheKey !== cacheKey) {
      if (!this._bpBgCache && typeof document.createElement === 'function') {
        this._bpBgCache = document.createElement('canvas');
      }
      if (this._bpBgCache) {
        const bgScale = this.isTouchDevice ? 1.5 : 2;
        this._bpBgCache.width = Math.round(this.VW * bgScale);
        this._bpBgCache.height = Math.round(this.VH * bgScale);
        const bctx = this._bpBgCache.getContext('2d');
        bctx.setTransform(bgScale, 0, 0, bgScale, 0, 0);
        this._paintFloorplanStatic(bctx, loketOk, inapOk, icuOk);
        this._bpBgCacheKey = cacheKey;
      }
    }

    if (this._bpBgCache && this._bpBgCache.width > 0) {
      ctx.drawImage(this._bpBgCache, 0, 0, this.VW, this.VH);
    } else {
      this._paintFloorplanStatic(ctx, loketOk, inapOk, icuOk);
    }
  }

  _paintFloorplanStatic(ctx, loketOk, inapOk, icuOk) {
    // Grid arsitektur halus (sedikit lebih renggang di mobile agar ekstra ringan)
    const gridStep = this.isTouchDevice ? 80 : 40;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.055)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.VW; x += gridStep) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.VH); ctx.stroke();
    }
    for (let y = 0; y <= this.VH; y += gridStep) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.VW, y); ctx.stroke();
    }

    const drawZone = (x, y, w, h, border, fill, title, titleBottom = false) => {
      ctx.save();
      ctx.fillStyle = fill;
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = border;
      ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(title, x + 14, titleBottom ? (y + h - 12) : (y + 20));
      ctx.restore();
    };

    if (this.levelId === 1) {
      drawZone(60, 48, 880, 474, 'rgba(56, 189, 248, 0.24)', 'rgba(15, 23, 42, 0.34)', 'KANTOR KELURAHAN — TOPOLOGI STAR', true);
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
      ctx.beginPath();
      ctx.arc(500, 280, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (this.levelId === 2) {
      drawZone(42, 65, 916, 430, 'rgba(250, 204, 21, 0.24)', 'rgba(28, 25, 23, 0.36)', 'PABRIK OTOMASI — TOPOLOGI BUS', true);
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.06)';
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
      ctx.beginPath();
      ctx.roundRect(64, 252, 872, 56, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (this.levelId === 3) {
      const l3ZoneTitle = this.l3Phase === 1
        ? 'KANTOR BANK — FASE 1: FULL MESH (10 KABEL)'
        : 'KANTOR BANK — FASE 2: PARTIAL MESH (MAKS. 50m)';
      drawZone(110, 48, 780, 465, 'rgba(250, 204, 21, 0.28)', 'rgba(13, 25, 43, 0.4)', l3ZoneTitle, true);
    } else if (this.levelId === 4) {
      drawZone(
        42, 58, 285, 275,
        loketOk ? '#10b981' : 'rgba(56, 189, 248, 0.45)',
        loketOk ? 'rgba(16, 185, 129, 0.1)' : 'rgba(14, 165, 233, 0.06)',
        loketOk ? 'ZONA LOKET (STAR) ✓' : 'ZONA LOKET (STAR)'
      );
      drawZone(
        195, 355, 520, 145,
        inapOk ? '#10b981' : 'rgba(250, 204, 21, 0.45)',
        inapOk ? 'rgba(16, 185, 129, 0.1)' : 'rgba(234, 179, 8, 0.06)',
        inapOk ? 'RAWAT INAP (BUS) ✓' : 'RAWAT INAP (BUS)',
        true
      );
      drawZone(
        695, 110, 265, 330,
        icuOk ? '#10b981' : 'rgba(16, 185, 129, 0.45)',
        icuOk ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.06)',
        icuOk ? 'RUANG ICU (MESH) ✓' : 'RUANG ICU (MESH)'
      );
      drawZone(418, 48, 195, 110, 'rgba(248, 113, 113, 0.35)', 'rgba(239, 68, 68, 0.05)', 'JALUR ATAS');
    } else {
      drawZone(40, 74, 920, 446, 'rgba(56, 189, 248, 0.22)', 'rgba(15, 23, 42, 0.28)', 'LAB BEBAS (SANDBOX)', true);
    }
  }

  _drawBlueprintNode(ctx, n, now) {
    const isHover = this.hoverNode && this.hoverNode.id === n.id;
    const isSelected = (this.dragStartNode && this.dragStartNode.id === n.id) || (this.selectedNode && this.selectedNode.id === n.id);

    ctx.save();
    ctx.translate(n.x, n.y);

    // Lingkaran Snap-to-port saat hover
    if (isHover || isSelected) {
      ctx.strokeStyle = isSelected ? '#facc15' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.SNAP_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (n.type === 'ttap') {
      const testRes = this.l2TestedTaps[n.id];
      const askProbe = this.simState === 'troubleshooting' && !testRes && !this.l2FaultFound;
      const rad = askProbe ? 18 : 14;
      ctx.fillStyle = testRes === 'ON' ? '#10b981' : testRes === 'OFF' ? '#ef4444' : (n.online ? '#0284c7' : '#475569');
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = askProbe ? '#facc15' : '#fff';
      ctx.lineWidth = askProbe ? 3 : 2;
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(n.label, 0, 4);
      if (testRes) {
        ctx.fillStyle = testRes === 'ON' ? '#34d399' : '#f87171';
        ctx.font = 'bold 9.5px "Segoe UI", Arial, sans-serif';
        ctx.fillText(testRes === 'ON' ? 'SINYAL OK' : 'MATI', 0, -22);
      } else if (askProbe) {
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
        ctx.fillText('?', 0, -23);
      }
      ctx.restore();
      return;
    }

    const w = n.type === 'terminator' ? 54 : 68;
    const h = n.type === 'terminator' ? 36 : 46;
    const hasCable = this.links.some((l) => !l.isBroken && (l.a === n.id || l.b === n.id));

    // Cincin indikator status perangkat (merah/oranye berkedip jika belum terhubung, hijau jika terhubung)
    if (!n.online) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 11);
      ctx.stroke();
    } else if (!hasCable) {
      const pulse = 0.35 + 0.55 * Math.abs(Math.sin(now * 0.005));
      ctx.strokeStyle = `rgba(245, 158, 11, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 11);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 10);
      ctx.stroke();
    }

    ctx.fillStyle = n.online ? '#13233d' : '#281319';
    ctx.strokeStyle = n.online ? (n.type === 'terminator' ? '#f59e0b' : (hasCable ? '#10b981' : '#38bdf8')) : '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // Desain perangkat keras prosedural (tanpa emoji)
    ctx.textAlign = 'center';
    if (n.type === 'switch') {
      // Bodi Switch Jaringan (chassis + port RJ45 + lampu LED)
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = n.online ? '#38bdf8' : '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-24, -11, 48, 22, 4);
      ctx.fill();
      ctx.stroke();

      // 5 Port RJ45 & LED status
      for (let i = 0; i < 5; i++) {
        const px = -18 + i * 8;
        ctx.fillStyle = '#020617';
        ctx.fillRect(px, 1, 5, 6);
        const ledBlink = Math.sin(now * 0.01 + i * 1.3) > 0;
        ctx.fillStyle = !n.online ? '#ef4444' : (hasCable ? (ledBlink ? '#10b981' : '#38bdf8') : '#f59e0b');
        ctx.fillRect(px + 1, -6, 3, 3);
      }
    } else if (n.type === 'server') {
      // Rak Server vertikal (3 blade unit + ventilasi + LED berkedip)
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = n.online ? '#facc15' : '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-16, -17, 32, 34, 4);
      ctx.fill();
      ctx.stroke();

      for (let i = 0; i < 3; i++) {
        const sy = -13 + i * 10;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-12, sy, 24, 7);
        const ledOn = Math.sin(now * 0.009 + i * 2) > 0;
        ctx.fillStyle = !n.online ? '#ef4444' : (hasCable ? (ledOn ? '#10b981' : '#38bdf8') : '#f59e0b');
        ctx.fillRect(-10, sy + 2, 3, 3);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-4, sy + 2.5, 13, 2);
      }
    } else if (n.type === 'terminator') {
      // Konektor Terminator Koaksial 50 Ohm
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-19, -9, 38, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-22, -5, 4, 10);
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 10px "Segoe UI", Arial, sans-serif';
      ctx.fillText('50Ω', 1, 3.5);
    } else {
      // Komputer Klien / Mesin (Monitor + Layar Aktif + Penyangga)
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = n.online ? '#64748b' : '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-17, -15, 34, 23, 3);
      ctx.fill();
      ctx.stroke();

      // Layar monitor
      ctx.fillStyle = !n.online ? '#7f1d1d' : (hasCable ? '#0ea5e9' : '#1e293b');
      ctx.fillRect(-14, -12, 28, 17);
      if (!n.online) {
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-5, -8); ctx.lineTo(5, 1);
        ctx.moveTo(5, -8); ctx.lineTo(-5, 1);
        ctx.stroke();
      } else if (hasCable) {
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(-10, -8, 12, 2.5);
        ctx.fillRect(-10, -3, 18, 2);
      }

      // Kaki penyangga & alas monitor
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-3, 8, 6, 4);
      ctx.fillRect(-10, 12, 20, 3);
    }

    // Label Nama (ringkas, tanpa teks status bertumpuk) + titik status kecil
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText(n.label, 0, h / 2 + 16);

    ctx.fillStyle = !n.online ? '#ef4444' : (hasCable ? '#10b981' : '#f59e0b');
    ctx.beginPath();
    ctx.arc(w / 2 - 7, -h / 2 + 7, 4, 0, Math.PI * 2);
    ctx.fill();

    // Misi 1: Sorot Switch Pusat langsung di kanvas saat fase Uji Mati (SPOF)
    if (this.levelId === 1 && this.simState === 'spof_ready' && n.id === 'sw') {
      const spofPulse = 0.55 + 0.45 * Math.sin(now * 0.012);
      ctx.strokeStyle = `rgba(239, 68, 68, ${spofPulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 9, -h / 2 - 9, w + 18, h + 18, 13);
      ctx.stroke();

      ctx.fillStyle = 'rgba(127, 29, 29, 0.96)';
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-96, h / 2 + 24, 192, 26, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef2f2';
      ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
      ctx.fillText('⚡ Klik Switch untuk Uji Mati!', 0, h / 2 + 41);
    }

    // Sandbox: Penanda node ASAL dan TUJUAN
    if (this.levelId === 'sandbox' && (n.id === this.sandboxSourceId || n.id === this.sandboxTargetId)) {
      const isSrc = n.id === this.sandboxSourceId;
      ctx.fillStyle = isSrc ? 'rgba(14, 116, 144, 0.94)' : 'rgba(6, 95, 70, 0.94)';
      ctx.strokeStyle = isSrc ? '#38bdf8' : '#34d399';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-34, -h / 2 - 22, 68, 17, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px "Segoe UI", Arial, sans-serif';
      ctx.fillText(isSrc ? '📤 ASAL' : '📥 TUJUAN', 0, -h / 2 - 10);
    }

    // Misi 3: Penghitung kabel ringkas di pojok kanan atas node
    if (this.levelId === 3) {
      const reqDeg = this.l3Phase === 1 ? 4 : 2;
      const deg = this.links.filter((l) => !l.isBroken && (l.a === n.id || l.b === n.id)).length;
      const ok = deg >= reqDeg;
      ctx.fillStyle = ok ? '#059669' : '#b45309';
      ctx.strokeStyle = ok ? '#34d399' : '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(w / 2 - 22, -h / 2 - 11, 32, 17, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px "Segoe UI", Arial, sans-serif';
      ctx.fillText(ok ? `✓${deg}/${reqDeg}` : `${deg}/${reqDeg}`, w / 2 - 6, -h / 2 + 1);
    }

    ctx.restore();
  }
}

window.rpgEngine = new RpgEngine();
window.blueprintEngine = new BlueprintEngine();

