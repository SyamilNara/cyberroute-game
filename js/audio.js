/**
 * AudioManager — Web Audio API Synthesizer untuk CyberRoute: The Network Architect
 * Menghasilkan seluruh SFX & BGM ringan tanpa membutuhkan file audio eksternal.
 */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.musicVolume = 0.6;
    this.sfxVolume = 0.75;
    this.muted = false;
    this.bgmInterval = null;
    this.bgmStep = 0;

    this._loadPreferences();
  }

  _loadPreferences() {
    try {
      const saved = JSON.parse(localStorage.getItem('cyberroute_audio') || '{}');
      if (typeof saved.musicVolume === 'number') this.musicVolume = saved.musicVolume;
      if (typeof saved.sfxVolume === 'number') this.sfxVolume = saved.sfxVolume;
      if (typeof saved.muted === 'boolean') this.muted = saved.muted;
    } catch (_) {
      // Abaikan error storage
    }
  }

  _savePreferences() {
    try {
      localStorage.setItem('cyberroute_audio', JSON.stringify({
        musicVolume: this.musicVolume,
        sfxVolume: this.sfxVolume,
        muted: this.muted
      }));
    } catch (_) {
      // Abaikan error storage
    }
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  _tone(freq, duration, type = 'sine', gainScale = 0.25, delay = 0, isMusic = false) {
    const vol = isMusic ? this.musicVolume : this.sfxVolume;
    if (this.muted || vol <= 0) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    const peak = Math.max(0.001, vol * gainScale);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  setMusicVolume(val) {
    this.musicVolume = Math.min(1, Math.max(0, val));
    if (this.musicVolume <= 0) {
      this.stopBgm();
    } else if (!this.muted) {
      this.startBgm();
    }
    this._savePreferences();
  }

  setSfxVolume(val) {
    this.sfxVolume = Math.min(1, Math.max(0, val));
    this._savePreferences();
  }

  setMuted(isMuted) {
    this.muted = Boolean(isMuted);
    if (this.muted) {
      this.stopBgm();
    } else if (this.musicVolume > 0) {
      this.startBgm();
    }
    this._savePreferences();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // Suara langkah kaki lembut saat bergerak dengan WASD
  playStep() {
    this._tone(130 + Math.random() * 25, 0.045, 'triangle', 0.09);
  }

  // Suara blip teks dialog RPG
  playBlip() {
    this._tone(540 + Math.random() * 90, 0.035, 'square', 0.06);
  }

  // Suara tombol interaksi [E] / klik tombol menu
  playInteract() {
    this._tone(660, 0.07, 'sine', 0.2);
    this._tone(880, 0.09, 'sine', 0.16, 0.05);
  }

  // Suara kabel menempel ke port (snap)
  playSnap() {
    this._tone(480, 0.05, 'triangle', 0.24);
    this._tone(760, 0.08, 'sine', 0.22, 0.035);
  }

  // Suara kabel dihapus
  playDelete() {
    this._tone(360, 0.06, 'sawtooth', 0.12);
    this._tone(240, 0.08, 'sawtooth', 0.1, 0.04);
  }

  // Suara Data-Bot meluncur di kabel
  playDataMove() {
    this._tone(520, 0.08, 'sine', 0.14);
    this._tone(680, 0.1, 'triangle', 0.14, 0.06);
  }

  // Suara gangguan / kabel putus / error anggaran
  playError() {
    this._tone(210, 0.14, 'sawtooth', 0.22);
    this._tone(165, 0.2, 'sawtooth', 0.22, 0.12);
  }

  // Suara Alat Tester mengecek sinyal T-Tap (hijau = hidup, merah = mati)
  playTester(hasSignal) {
    if (hasSignal) {
      this._tone(880, 0.09, 'sine', 0.22);
      this._tone(1174, 0.12, 'sine', 0.18, 0.07);
    } else {
      this._tone(220, 0.12, 'square', 0.18);
    }
  }

  // Fanfare kemenangan level
  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._tone(freq, 0.22, 'triangle', 0.26, idx * 0.1);
    });
  }

  // Musik latar ambient cyber ringan
  startBgm() {
    if (this.muted || this.musicVolume <= 0 || this.bgmInterval) return;
    const scale = [220, 261.63, 293.66, 329.63, 392.0, 329.63, 293.66, 261.63];
    this.bgmInterval = setInterval(() => {
      if (this.muted || this.musicVolume <= 0) return;
      const freq = scale[this.bgmStep % scale.length];
      this._tone(freq, 0.35, 'sine', 0.06, 0, true);
      this.bgmStep++;
    }, 480);
  }

  stopBgm() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }
}

window.audioManager = new AudioManager();
