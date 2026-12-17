/**
 * Sprites — Renderer 2D Top-Down RPG Prosedural bergaya Chibi-Pixel (Citampi Stories Style)
 * Menggambar seluruh karakter berproporsi chibi ekspresif (2.5-head-tall, outline gelap, cel-shading),
 * Data-Bot, tile ruangan, dan objek interaktif di HTML5 Canvas tanpa gambar eksternal.
 */
window.Sprites = {
  TILE_SIZE: 64,

  drawTile(ctx, ch, gx, gy, theme, isFixed, time, portalInfo = null) {
    const ts = this.TILE_SIZE;
    const x = gx * ts;
    const y = gy * ts;

    this._drawFloor(ctx, x, y, ts, theme, gx, gy, ch);

    switch (ch) {
      case '#':
        this._drawWall(ctx, x, y, ts, theme);
        break;
      case 'W':
        this._drawBuildingWall(ctx, x, y, ts, gx, gy);
        break;
      case 'G':
        this._drawParkTile(ctx, x, y, ts, gx, gy);
        break;
      case 'N':
        this._drawStreetLamp(ctx, x, y, ts, time);
        break;
      case 'Q':
        this._drawWaitingBench(ctx, x, y, ts);
        break;
      case 'D':
        this._drawCounterDesk(ctx, x, y, ts, theme);
        break;
      case 'K':
        this._drawPottedPlant(ctx, x, y, ts);
        break;
      case 'V':
        this._drawConveyorBelt(ctx, x, y, ts, isFixed, time);
        break;
      case 'H':
        this._drawHospitalBed(ctx, x, y, ts);
        break;
      case 'C':
        this._drawComputerDesk(ctx, x, y, ts, isFixed, time);
        break;
      case 'S':
        this._drawServerRack(ctx, x, y, ts, isFixed, time, gx + gy);
        break;
      case 'T':
        this._drawBlueprintTerminal(ctx, x, y, ts, time);
        break;
      case 'B':
        this._drawWallBoard(ctx, x, y, ts, 'PERINGKAT', '#38bdf8');
        break;
      case 'L':
        this._drawWallBoard(ctx, x, y, ts, 'LENCANA', '#facc15');
        break;
      case 'P':
        this._drawPortal(ctx, x, y, ts, portalInfo, time);
        break;
      case 'X':
        this._drawExitDoor(ctx, x, y, ts, time);
        break;
      default:
        break;
    }
  },

  _drawFloor(ctx, x, y, ts, theme, gx, gy, ch = '.') {
    const checker = (gx + gy) % 2 === 0;
    if (ch === 'R') {
      // Jalan aspal CyberCity
      ctx.fillStyle = '#141a29';
      ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.fillRect(x, y, ts, 3);
      ctx.fillRect(x, y + ts - 3, ts, 3);
      if (gx % 2 === 0 && gy === 6) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
        ctx.fillRect(x + 12, y + ts - 4, ts - 24, 4);
      }
      return;
    }
    if (ch === '=') {
      // Zebra cross / jalur penyeberangan neon
      ctx.fillStyle = '#141a29';
      ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      for (let i = 6; i < ts - 6; i += 14) {
        ctx.fillRect(x + i, y + 6, 8, ts - 12);
      }
      return;
    }

    if (ch === 'Y') {
      // Lantai beton pabrik dengan garis kuning keselamatan (walkable)
      ctx.fillStyle = checker ? '#1b1f27' : '#212630';
      ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
      for (let i = 0; i < ts; i += 16) {
        ctx.fillRect(x + i, y + ts - 6, 10, 4);
      }
      return;
    }

    if (theme === 'hub') {
      ctx.fillStyle = checker ? '#18243a' : '#1d2b44';
      ctx.fillRect(x, y, ts, ts);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);
    } else if (theme === 'kelurahan') {
      ctx.fillStyle = checker ? '#1e293b' : '#253349';
      ctx.fillRect(x, y, ts, ts);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);
    } else if (theme === 'pabrik') {
      ctx.fillStyle = checker ? '#1b1f27' : '#212630';
      ctx.fillRect(x, y, ts, ts);
      if (gy === 2 || gy === 8) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
        ctx.fillRect(x, y + ts - 6, ts, 4);
      }
    } else if (theme === 'bank') {
      ctx.fillStyle = checker ? '#0d192b' : '#13243b';
      ctx.fillRect(x, y, ts, ts);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.09)';
      ctx.strokeRect(x + 2, y + 2, ts - 4, ts - 4);
    } else if (theme === 'rs') {
      ctx.fillStyle = checker ? '#172739' : '#1d3047';
      ctx.fillRect(x, y, ts, ts);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
      ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);
    }
  },

  _drawBuildingWall(ctx, x, y, ts, gx, gy) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, y, ts, ts);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x + 1, y + 1, ts - 2, ts - 12);
    ctx.fillStyle = '#090f1d';
    ctx.fillRect(x, y + ts - 12, ts, 12);
    // Jendela kaca menyala
    ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(250, 204, 21, 0.45)';
    ctx.fillRect(x + 10, y + 12, 16, 16);
    ctx.fillRect(x + 36, y + 12, 16, 16);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.fillRect(x, y + ts - 12, ts, 2);
  },

  _drawParkTile(ctx, x, y, ts, gx, gy) {
    ctx.fillStyle = '#14532d';
    ctx.fillRect(x, y, ts, ts);
    ctx.fillStyle = '#166534';
    ctx.fillRect(x + 4, y + 4, ts - 8, ts - 8);
    // Semak & bunga kecil
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(x + 22, y + 26, 12, 0, Math.PI * 2);
    ctx.arc(x + 42, y + 34, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = (gx + gy) % 2 === 0 ? '#facc15' : '#38bdf8';
    ctx.fillRect(x + 18, y + 22, 4, 4);
    ctx.fillRect(x + 40, y + 30, 4, 4);
  },

  _drawStreetLamp(ctx, x, y, ts, time) {
    const pulse = 0.65 + 0.35 * Math.sin(time * 0.004);
    ctx.fillStyle = `rgba(56, 189, 248, ${0.18 * pulse})`;
    ctx.beginPath();
    ctx.arc(x + ts / 2, y + 24, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 26, y + 44, 12, 14);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x + 30, y + 16, 4, 32);
    ctx.fillStyle = '#38bdf8';
    this._roundRect(ctx, x + 22, y + 10, 20, 10, 4);
  },

  _drawWaitingBench(ctx, x, y, ts) {
    ctx.fillStyle = '#090d16';
    this._roundRect(ctx, x + 6, y + 18, ts - 12, 32, 6);
    ctx.fillStyle = '#334155';
    this._roundRect(ctx, x + 8, y + 20, ts - 16, 12, 4);
    ctx.fillStyle = '#0284c7';
    this._roundRect(ctx, x + 10, y + 32, ts - 20, 14, 4);
  },

  _drawCounterDesk(ctx, x, y, ts, theme) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(x + 2, y + 14, ts - 4, ts - 22);
    ctx.fillStyle = theme === 'kelurahan' ? '#78350f' : '#334155';
    ctx.fillRect(x + 4, y + 16, ts - 8, ts - 26);
    ctx.fillStyle = theme === 'kelurahan' ? '#b45309' : '#475569';
    ctx.fillRect(x + 4, y + 16, ts - 8, 8);
  },

  _drawPottedPlant(ctx, x, y, ts) {
    ctx.fillStyle = '#7c2d12';
    this._roundRect(ctx, x + 20, y + 36, 24, 18, 4);
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(x + 32, y + 26, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(x + 27, y + 22, 8, 0, Math.PI * 2);
    ctx.arc(x + 37, y + 24, 8, 0, Math.PI * 2);
    ctx.fill();
  },

  _drawConveyorBelt(ctx, x, y, ts, isFixed, time) {
    // Rangka logam ban berjalan
    ctx.fillStyle = '#334155';
    ctx.fillRect(x, y + 10, ts, ts - 20);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, y + 14, ts, ts - 28);
    // Garis rol ban berjalan (bergerak jika misi pabrik selesai)
    const offset = isFixed ? Math.floor((time * 0.04) % 16) : 0;
    ctx.fillStyle = isFixed ? '#38bdf8' : '#64748b';
    for (let i = -16 + offset; i < ts; i += 16) {
      if (i >= 0 && i < ts - 4) {
        ctx.fillRect(x + i, y + 17, 4, ts - 34);
      }
    }
    // Paket di atas conveyor jika aktif
    if (isFixed && Math.floor(x / ts) % 3 === 0) {
      ctx.fillStyle = '#facc15';
      this._roundRect(ctx, x + 20, y + 22, 22, 20, 4);
    }
  },

  _drawHospitalBed(ctx, x, y, ts) {
    // Rangka ranjang medis
    ctx.fillStyle = '#090d16';
    this._roundRect(ctx, x + 8, y + 6, ts - 16, ts - 12, 6);
    ctx.fillStyle = '#cbd5e1';
    this._roundRect(ctx, x + 10, y + 8, ts - 20, ts - 16, 4);
    // Bantal putih
    ctx.fillStyle = '#f8fafc';
    this._roundRect(ctx, x + 16, y + 11, ts - 32, 12, 3);
    // Selimut biru-teal rumah sakit
    ctx.fillStyle = '#0ea5e9';
    this._roundRect(ctx, x + 12, y + 26, ts - 24, ts - 36, 3);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + 12, y + 26, ts - 24, 5);
  },

  _drawWall(ctx, x, y, ts, theme) {
    const styles = {
      kelurahan: { top: '#475569', front: '#64748b', seam: '#334155', trim: '#cbd5e1', base: '#1e293b' },
      pabrik:    { top: '#334155', front: '#475569', seam: '#1e293b', trim: '#eab308', base: '#0f172a' },
      bank:      { top: '#1e293b', front: '#273549', seam: '#0f172a', trim: '#facc15', base: '#090f1d' },
      rs:        { top: '#64748b', front: '#94a3b8', seam: '#475569', trim: '#38bdf8', base: '#334155' },
      hub:       { top: '#1e293b', front: '#334155', seam: '#0f172a', trim: '#38bdf8', base: '#090f1d' }
    };
    const s = styles[theme] || styles.hub;

    // Bagian atas tembok (ketebalan 2.5D)
    ctx.fillStyle = s.top;
    ctx.fillRect(x, y, ts, 22);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(x, y, ts, 3);

    // Garis pemisah atas & sisi depan tembok
    ctx.fillStyle = s.seam;
    ctx.fillRect(x, y + 22, ts, 2);
    ctx.fillStyle = s.front;
    ctx.fillRect(x, y + 24, ts, ts - 34);

    // Sambungan panel bata / dinding agar jelas terlihat tembok
    ctx.fillStyle = s.seam;
    ctx.fillRect(x + 31, y + 24, 2, ts - 34);
    ctx.fillRect(x, y + 40, ts, 2);

    // List/plint bawah tembok
    ctx.fillStyle = s.trim;
    ctx.fillRect(x, y + ts - 10, ts, 3);
    ctx.fillStyle = s.base;
    ctx.fillRect(x, y + ts - 7, ts, 7);
  },

  _drawComputerDesk(ctx, x, y, ts, isFixed, time) {
    ctx.fillStyle = '#090d16';
    this._roundRect(ctx, x + 5, y + 13, ts - 10, ts - 20, 6);
    ctx.fillStyle = '#475569';
    this._roundRect(ctx, x + 7, y + 15, ts - 14, ts - 24, 4);
    ctx.fillStyle = '#1e293b';
    this._roundRect(ctx, x + 9, y + 17, ts - 18, ts - 28, 3);

    ctx.fillStyle = '#090d16';
    ctx.fillRect(x + 15, y + 9, 34, 24);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 17, y + 11, 30, 20);

    const pulse = 0.72 + 0.28 * Math.sin(time * 0.006);
    if (isFixed) {
      ctx.fillStyle = `rgba(16, 185, 129, ${pulse})`;
      ctx.fillRect(x + 19, y + 13, 26, 16);
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(x + 22, y + 16, 14, 3);
      ctx.fillRect(x + 22, y + 21, 20, 2);
    } else {
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.fillRect(x + 19, y + 13, 26, 16);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 28, y + 17);
      ctx.lineTo(x + 36, y + 25);
      ctx.moveTo(x + 36, y + 17);
      ctx.lineTo(x + 28, y + 25);
      ctx.stroke();
    }

    ctx.fillStyle = '#64748b';
    ctx.fillRect(x + 20, y + 36, 24, 6);
  },

  _drawServerRack(ctx, x, y, ts, isFixed, time, seed) {
    ctx.fillStyle = '#090d16';
    this._roundRect(ctx, x + 10, y + 5, ts - 20, ts - 10, 5);
    ctx.fillStyle = '#1e293b';
    this._roundRect(ctx, x + 12, y + 7, ts - 24, ts - 14, 4);
    ctx.strokeStyle = isFixed ? '#38bdf8' : '#475569';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const sy = y + 12 + i * 15;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 16, sy, ts - 32, 11);

      const blink = Math.sin(time * 0.008 + seed + i * 1.7) > 0;
      ctx.fillStyle = isFixed
        ? (blink ? '#10b981' : '#38bdf8')
        : (blink ? '#ef4444' : '#7f1d1d');
      ctx.fillRect(x + 20, sy + 3, 5, 5);

      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 28, sy + 4, 16, 3);
    }
  },

  _drawBlueprintTerminal(ctx, x, y, ts, time) {
    const glow = 0.55 + 0.45 * Math.sin(time * 0.005);
    ctx.fillStyle = `rgba(56, 189, 248, ${0.16 * glow})`;
    ctx.beginPath();
    ctx.arc(x + ts / 2, y + ts / 2, ts * 0.56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090d16';
    this._roundRect(ctx, x + 5, y + 9, ts - 10, ts - 16, 6);
    ctx.fillStyle = '#0f172a';
    this._roundRect(ctx, x + 7, y + 11, ts - 14, ts - 20, 5);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = `rgba(14, 165, 233, ${0.28 + 0.22 * glow})`;
    ctx.fillRect(x + 12, y + 16, ts - 24, ts - 30);

    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 20, y + 26);
    ctx.lineTo(x + 32, y + 34);
    ctx.lineTo(x + 44, y + 24);
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.fillRect(x + 30, y + 32, 5, 5);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TERMINAL', x + ts / 2, y + ts - 4);
    ctx.textAlign = 'left';
  },

  _drawWallBoard(ctx, x, y, ts, label, color) {
    ctx.fillStyle = '#090d16';
    this._roundRect(ctx, x + 3, y + 6, ts - 6, ts - 12, 5);
    ctx.fillStyle = '#1e293b';
    this._roundRect(ctx, x + 5, y + 8, ts - 10, ts - 16, 4);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#091020';
    ctx.fillRect(x + 9, y + 12, ts - 18, ts - 24);

    ctx.textAlign = 'center';
    ctx.font = '14px "Segoe UI Emoji", "Segoe UI", sans-serif';
    ctx.fillText(label === 'PERINGKAT' ? '🏆' : '🎖️', x + ts / 2, y + 30);

    ctx.fillStyle = color;
    ctx.font = 'bold 9.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText(label === 'PERINGKAT' ? 'NILAI' : 'LENCANA', x + ts / 2, y + 46);
    ctx.textAlign = 'left';
  },

  _drawPortal(ctx, x, y, ts, portalInfo, time) {
    const label = portalInfo ? portalInfo.shortLabel : 'L?';
    const isExit = label === 'HUB';
    const unlocked = isExit || (portalInfo ? portalInfo.unlocked : false);
    const completed = !isExit && (portalInfo ? portalInfo.completed : false);
    const pulse = 0.65 + 0.35 * Math.sin(time * 0.006);

    ctx.fillStyle = '#090d16';
    this._roundRect(ctx, x + 6, y + 3, ts - 12, ts - 6, 6);
    ctx.fillStyle = '#0f172a';
    this._roundRect(ctx, x + 8, y + 5, ts - 16, ts - 10, 5);
    ctx.strokeStyle = unlocked ? (completed ? '#10b981' : '#38bdf8') : '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = unlocked
      ? (completed ? `rgba(16, 185, 129, ${0.35 * pulse})` : `rgba(56, 189, 248, ${0.38 * pulse})`)
      : 'rgba(127, 29, 29, 0.55)';
    ctx.fillRect(x + 11, y + 9, ts - 22, ts - 18);

    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    if (isExit) {
      ctx.font = 'bold 10px "Segoe UI", Arial, sans-serif';
      ctx.fillText('KELUAR', x + ts / 2, y + 30);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 9.5px "Segoe UI", Arial, sans-serif';
      ctx.fillText('PLAZA', x + ts / 2, y + 46);
    } else {
      ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
      ctx.fillText(label, x + ts / 2, y + 30);
      ctx.font = 'bold 9.5px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = unlocked ? (completed ? '#a7f3d0' : '#bae6fd') : '#fecaca';
      ctx.fillText(unlocked ? (completed ? '★ SELESAI' : 'MASUK') : '🔒 KUNCI', x + ts / 2, y + 48);
    }
    ctx.textAlign = 'left';
  },

  _drawExitDoor(ctx, x, y, ts, time) {
    const pulse = 0.7 + 0.3 * Math.sin(time * 0.005);
    ctx.fillStyle = '#064e3b';
    this._roundRect(ctx, x + 10, y + 8, ts - 20, ts - 14, 5);
    ctx.strokeStyle = `rgba(52, 211, 153, ${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#ecfdf5';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KELUAR', x + ts / 2, y + 36);
    ctx.textAlign = 'left';
  },

  // =========================================================================
  // CITAMPI STORIES-INSPIRED CHIBI PIXEL CHARACTER SPRITES (2.5-HEAD-TALL)
  // =========================================================================
  drawCharacter(ctx, id, cx, cy, dir, animFrame, isMoving, time) {
    const walkBob = isMoving ? Math.abs(Math.sin(animFrame * 0.38)) * 3 : Math.sin(time * 0.004) * 0.8;
    const legSwing = isMoving ? Math.sin(animFrame * 0.48) * 4 : 0;

    // Bayangan oval halus di lantai
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 22, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const styles = {
      player: {
        skin: '#f6c89f', skinShade: '#e0a97a',
        hair: '#1e293b', hairHi: '#334155',
        shirt: '#f8fafc', vest: '#0284c7', vestShade: '#0369a1',
        pants: '#1e293b', shoes: '#0f172a',
        headgear: 'cap_cyan', accessory: 'badge'
      },
      drbyte: {
        skin: '#f7cfb0', skinShade: '#dfb08a',
        hair: '#cbd5e1', hairHi: '#f1f5f9',
        shirt: '#0ea5e9', vest: '#f8fafc', vestShade: '#cbd5e1',
        pants: '#334155', shoes: '#1e293b',
        headgear: 'glasses', accessory: 'beard'
      },
      lurah: {
        skin: '#f3c39b', skinShade: '#d9a175',
        hair: '#7c2d12', hairHi: '#9a3412',
        shirt: '#fef3c7', vest: '#92400e', vestShade: '#78350f',
        pants: '#451a03', shoes: '#1c1917',
        headgear: 'hijab', accessory: 'goldpin'
      },
      staf_loket: {
        skin: '#f6c89f', skinShade: '#dda77b',
        hair: '#1e293b', hairHi: '#334155',
        shirt: '#e0f2fe', vest: '#0369a1', vestShade: '#075985',
        pants: '#1e293b', shoes: '#0f172a',
        headgear: 'none', accessory: 'badge'
      },
      mandor: {
        skin: '#e8b489', skinShade: '#c99368',
        hair: '#1e293b', hairHi: '#334155',
        shirt: '#334155', vest: '#ea580c', vestShade: '#c2410c',
        pants: '#1e293b', shoes: '#0f172a',
        headgear: 'hardhat', accessory: 'mustache'
      },
      operator_pabrik: {
        skin: '#f3c39b', skinShade: '#d9a175',
        hair: '#0f172a', hairHi: '#334155',
        shirt: '#cbd5e1', vest: '#1d4ed8', vestShade: '#1e40af',
        pants: '#1e293b', shoes: '#0f172a',
        headgear: 'none', accessory: 'badge'
      },
      bank: {
        skin: '#f6c89f', skinShade: '#dda77b',
        hair: '#0f172a', hairHi: '#334155',
        shirt: '#ffffff', vest: '#1e293b', vestShade: '#0f172a',
        pants: '#0f172a', shoes: '#090d16',
        headgear: 'glasses', accessory: 'tie'
      },
      sekuriti_bank: {
        skin: '#e8b489', skinShade: '#c99368',
        hair: '#1e293b', hairHi: '#334155',
        shirt: '#e2e8f0', vest: '#0f172a', vestShade: '#090d16',
        pants: '#0f172a', shoes: '#090d16',
        headgear: 'cap_cyan', accessory: 'goldpin'
      },
      dokter: {
        skin: '#f7cfb0', skinShade: '#dfb08a',
        hair: '#334155', hairHi: '#475569',
        shirt: '#0d9488', vest: '#f8fafc', vestShade: '#e2e8f0',
        pants: '#1e293b', shoes: '#0f172a',
        headgear: 'none', accessory: 'stethoscope'
      },
      perawat_icu: {
        skin: '#f6c89f', skinShade: '#dda77b',
        hair: '#1e293b', hairHi: '#334155',
        shirt: '#f8fafc', vest: '#14b8a6', vestShade: '#0d9488',
        pants: '#0f766e', shoes: '#0f172a',
        headgear: 'none', accessory: 'goldpin'
      }
    };
    const s = styles[id] || styles.player;
    const outline = '#090d16';

    ctx.save();
    ctx.translate(cx, cy - walkBob);

    // 1. Kaki & Sepatu (compact chibi legs)
    ctx.fillStyle = outline;
    ctx.fillRect(-10, 10 + legSwing * 0.4, 9, 12);
    ctx.fillRect(1, 10 - legSwing * 0.4, 9, 12);
    ctx.fillStyle = s.pants;
    ctx.fillRect(-8, 10 + legSwing * 0.4, 5, 7);
    ctx.fillRect(3, 10 - legSwing * 0.4, 5, 7);
    ctx.fillStyle = s.shoes;
    ctx.fillRect(-9, 17 + legSwing * 0.4, 7, 4);
    ctx.fillRect(2, 17 - legSwing * 0.4, 7, 4);

    // 2. Tangan (di sisi badan, berayun saat jalan)
    const armSwing = isMoving ? Math.sin(animFrame * 0.48) * 3 : 0;
    ctx.fillStyle = outline;
    ctx.fillRect(-16, -2 - armSwing * 0.4, 5, 13);
    ctx.fillRect(11, -2 + armSwing * 0.4, 5, 13);
    ctx.fillStyle = s.vest;
    ctx.fillRect(-15, -1 - armSwing * 0.4, 3, 8);
    ctx.fillRect(12, -1 + armSwing * 0.4, 3, 8);
    ctx.fillStyle = s.skin;
    ctx.fillRect(-15, 7 - armSwing * 0.4, 3, 3);
    ctx.fillRect(12, 7 + armSwing * 0.4, 3, 3);

    // 3. Badan & Pakaian (compact torso with outline & cel shading)
    ctx.fillStyle = outline;
    this._roundRect(ctx, -13, -6, 26, 19, 5);
    ctx.fillStyle = s.vest;
    this._roundRect(ctx, -11, -4, 22, 15, 3);
    // Shading sisi bawah baju
    ctx.fillStyle = s.vestShade;
    ctx.fillRect(-11, 7, 22, 4);
    // Kerah baju dalam
    ctx.fillStyle = s.shirt;
    ctx.fillRect(-5, -4, 10, 8);

    // Aksesori Pakaian
    if (s.accessory === 'tie') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-2, -3, 4, 10);
    } else if (s.accessory === 'badge') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(4, -1, 5, 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(5, 0, 3, 2);
    } else if (s.accessory === 'goldpin') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(4, -1, 4, 4);
    } else if (s.accessory === 'stethoscope') {
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -1, 7, 0, Math.PI);
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-2, 5, 4, 4);
    } else if (id === 'mandor') {
      // Rompi strip reflektif
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-10, 2, 20, 3);
    }

    // 4. Kepala Chibi Besar (Citampi 2.5-head-tall ratio!)
    ctx.fillStyle = outline;
    this._roundRect(ctx, -16, -32, 32, 28, 12);
    ctx.fillStyle = s.skin;
    this._roundRect(ctx, -14, -30, 28, 24, 10);
    // Shading dagu lembut
    ctx.fillStyle = s.skinShade;
    ctx.fillRect(-10, -9, 20, 3);

    // 5. Rambut / Hijab / Topi
    if (s.headgear === 'hijab') {
      ctx.fillStyle = outline;
      this._roundRect(ctx, -17, -34, 34, 29, 13);
      ctx.fillStyle = s.hair;
      this._roundRect(ctx, -15, -32, 30, 25, 11);
      ctx.fillStyle = s.hairHi;
      ctx.fillRect(-10, -30, 20, 4);
      // Muka di dalam hijab
      if (dir !== 'up') {
        ctx.fillStyle = s.skin;
        this._roundRect(ctx, -11, -24, 22, 16, 7);
      }
    } else {
      // Rambut dasar
      ctx.fillStyle = outline;
      this._roundRect(ctx, -16, -34, 32, 15, 8);
      ctx.fillStyle = s.hair;
      this._roundRect(ctx, -14, -32, 28, 12, 6);
      ctx.fillStyle = s.hairHi;
      ctx.fillRect(-9, -30, 18, 3);

      // Poni rambut (saat menghadap depan/samping)
      if (dir !== 'up') {
        ctx.fillStyle = s.hair;
        ctx.fillRect(-13, -24, 5, 5);
        ctx.fillRect(-4, -25, 6, 4);
        ctx.fillRect(8, -24, 5, 5);
      } else {
        // Rambut belakang penuh saat menghadap atas
        ctx.fillStyle = s.hair;
        this._roundRect(ctx, -14, -26, 28, 19, 6);
      }

      if (s.headgear === 'cap_cyan') {
        ctx.fillStyle = outline;
        this._roundRect(ctx, -16, -36, 32, 14, 7);
        ctx.fillStyle = '#0284c7';
        this._roundRect(ctx, -14, -34, 28, 11, 5);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-10, -32, 20, 4);
        // Visor topi
        const capX = dir === 'left' ? -18 : dir === 'right' ? -10 : -14;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(capX, -25, 28, 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(capX + 2, -24, 24, 2);
      } else if (s.headgear === 'hardhat') {
        ctx.fillStyle = outline;
        this._roundRect(ctx, -17, -37, 34, 15, 8);
        ctx.fillStyle = '#facc15';
        this._roundRect(ctx, -15, -35, 30, 12, 6);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-8, -33, 16, 4);
        ctx.fillStyle = '#ca8a04';
        ctx.fillRect(-17, -25, 34, 4);
      }
    }

    // 6. Wajah Ekspresif Citampi-Style (Mata Besar + Highlight + Pipi Merona)
    if (dir !== 'up') {
      const ex = dir === 'left' ? -3 : dir === 'right' ? 3 : 0;

      // Rona pipi hangat
      ctx.fillStyle = 'rgba(244, 114, 182, 0.32)';
      ctx.fillRect(-11 + ex, -14, 4, 3);
      ctx.fillRect(7 + ex, -14, 4, 3);

      // Mata Chibi (4x5px dengan kilau putih)
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-8 + ex, -20, 4, 6);
      ctx.fillRect(4 + ex, -20, 4, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-8 + ex, -20, 2, 2);
      ctx.fillRect(4 + ex, -20, 2, 2);

      // Kacamata
      if (s.headgear === 'glasses') {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-10 + ex, -21, 8, 7);
        ctx.strokeRect(2 + ex, -21, 8, 7);
        ctx.beginPath();
        ctx.moveTo(-2 + ex, -18);
        ctx.lineTo(2 + ex, -18);
        ctx.stroke();
      }

      // Kumis / Jenggot / Senyum
      if (s.accessory === 'mustache') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-5 + ex, -12, 10, 3);
      } else if (s.accessory === 'beard') {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-6 + ex, -11, 12, 4);
      } else {
        ctx.fillStyle = '#9f1239';
        ctx.fillRect(-2 + ex, -11, 4, 2);
      }
    }

    ctx.restore();
  },

  drawDataBot(ctx, x, y, time) {
    const hover = Math.sin(time * 0.008) * 4;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y + hover);

    // Antena
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(0, -20);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(0, -20);
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -21, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Badan Drone dengan outline piksel gelap
    ctx.fillStyle = '#090d16';
    this._roundRect(ctx, -16, -14, 32, 23, 7);
    ctx.fillStyle = '#1e293b';
    this._roundRect(ctx, -14, -12, 28, 19, 5);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Visor Layar
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-10, -8, 20, 10);

    // Mata LED + Kilau
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-7, -6, 4, 5);
    ctx.fillRect(3, -6, 4, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-7, -6, 2, 2);
    ctx.fillRect(3, -6, 2, 2);

    // Paket Data Kuning di Bawah
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-7, 6, 14, 8);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-6, 7, 12, 6);

    ctx.restore();
  },

  drawAvatar(canvas, id) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Latar potret ala Citampi
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#172554');
    bg.addColorStop(1, '#091020');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2 + 24);
    ctx.scale(1.85, 1.85);
    if (id === 'databot') {
      this.drawDataBot(ctx, 0, -14, Date.now());
    } else {
      this.drawCharacter(ctx, id, 0, 0, 'down', 0, false, Date.now());
    }
    ctx.restore();
  },

  drawVehicle(ctx, type, x, y, dir, color, isStopped, time) {
    ctx.save();
    ctx.translate(x, y);
    if (dir < 0) ctx.scale(-1, 1);

    const w = type === 'van' ? 84 : 68;
    const h = type === 'van' ? 38 : 34;

    // Bayangan
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    this._roundRect(ctx, -w / 2 + 2, -h / 2 + 6, w, h, 8);

    // Roda
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-w / 2 + 10, -h / 2 - 3, 14, 5);
    ctx.fillRect(w / 2 - 24, -h / 2 - 3, 14, 5);
    ctx.fillRect(-w / 2 + 10, h / 2 - 2, 14, 5);
    ctx.fillRect(w / 2 - 24, h / 2 - 2, 14, 5);

    // Outline & Bodi kendaraan
    ctx.fillStyle = '#0f172a';
    this._roundRect(ctx, -w / 2 - 2, -h / 2 - 2, w + 4, h + 4, 10);
    ctx.fillStyle = color;
    this._roundRect(ctx, -w / 2, -h / 2, w, h, 8);

    // Atap & kaca depan
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    this._roundRect(ctx, -w / 2 + 12, -h / 2 + 5, w - 30, h - 10, 5);
    ctx.fillStyle = '#1e293b';
    this._roundRect(ctx, w / 2 - 22, -h / 2 + 5, 12, h - 10, 3);

    // Sirine / aksen atap untuk van/ambulans/patroli
    if (type === 'van') {
      const blink = Math.sin(time * 0.012) > 0;
      ctx.fillStyle = blink ? '#ef4444' : '#38bdf8';
      this._roundRect(ctx, -6, -6, 10, 12, 3);
    }

    // Lampu depan (kuning/cyan)
    ctx.fillStyle = 'rgba(254, 240, 138, 0.92)';
    ctx.fillRect(w / 2 - 3, -h / 2 + 5, 4, 7);
    ctx.fillRect(w / 2 - 3, h / 2 - 12, 4, 7);

    // Sorot lampu depan tipis
    ctx.fillStyle = 'rgba(254, 240, 138, 0.14)';
    ctx.beginPath();
    ctx.moveTo(w / 2, -h / 2 + 6);
    ctx.lineTo(w / 2 + 34, -h / 2 - 2);
    ctx.lineTo(w / 2 + 34, h / 2 + 2);
    ctx.lineTo(w / 2, h / 2 - 6);
    ctx.closePath();
    ctx.fill();

    // Lampu rem belakang (menyala terang jika berhenti!)
    ctx.fillStyle = isStopped ? '#ff2d2d' : '#991b1b';
    ctx.fillRect(-w / 2 - 1, -h / 2 + 5, 4, 7);
    ctx.fillRect(-w / 2 - 1, h / 2 - 12, 4, 7);
    if (isStopped) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.beginPath();
      ctx.arc(-w / 2 - 2, -h / 2 + 8, 8, 0, Math.PI * 2);
      ctx.arc(-w / 2 - 2, h / 2 - 8, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  },

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  }
};
