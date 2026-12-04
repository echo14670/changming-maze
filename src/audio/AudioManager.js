export class AudioManager {
  constructor() {
    this.ctx = null;
    this.unlocked = false;
    this.isMuted = false;
    this.masterVolume = 0.5;
    this.ambientNode = null;
    this.ambientGain = null;
    this.rainNode = null;
    this.rainGain = null;
    this.emberNode = null;
    this.emberGain = null;
    this.rainEnabled = false;
    this.emberLevel = 0;
  }

  init() {
    if (this.unlocked) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContext();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.unlocked = true;
    console.log('🔊 纯代码合成音频已解锁');
    this.startAmbient();
    this.startRain();
    this.startEmber();
    this.applyMix();
  }

  /** 统一的混音目标：静音优先，masterVolume 控制所有环境声。 */
  applyMix() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const muted = this.isMuted;
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(
        muted ? 0 : 0.04 * this.masterVolume,
        now,
        0.12,
      );
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(
        muted || !this.rainEnabled ? 0 : 0.14 * this.masterVolume,
        now,
        0.2,
      );
    }
    if (this.emberGain) {
      this.emberGain.gain.setTargetAtTime(
        muted ? 0 : this.emberLevel * 0.12 * this.masterVolume,
        now,
        0.18,
      );
    }
  }

    setMute(muted) {
    this.isMuted = Boolean(muted);
    this.applyMix();
  }

  setVolume(vol) {
    this.masterVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    this.applyMix();
  }
  // 1. 逼真的海浪与风声（纯代码动态合成）
  startAmbient() {
    if (!this.unlocked || this.ambientNode) return;
    const ctx = this.ctx;
    const bufferSize = ctx.sampleRate * 4; // 4秒缓冲
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    // 带通滤波器，只留海浪的隆隆声，滤掉风扇一样的高频刺耳声
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 400;

    // 用低频振荡器制造"涨潮退潮"的起伏感
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.1; // 10秒一个周期
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02; // 起伏幅度

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0.04; // 基础音量

    lfo.connect(lfoGain);
    lfoGain.connect(this.ambientGain.gain);

    noise.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(ctx.destination);

    noise.start();
    lfo.start();
    this.ambientNode = noise;
  }

  makeNoiseBuffer(seconds) {
    const ctx = this.ctx;
    const bufferSize = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      // 略作低频加权的噪声，雨声 / 火盆都据此加工。
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = white * 0.7 + last * 3.5;
    }
    return buffer;
  }

  /** E2：雨声循环，绑定 rain 特性（默认关闭）。 */
  startRain() {
    if (!this.unlocked || this.rainNode) return;
    const ctx = this.ctx;
    const noise = ctx.createBufferSource();
    noise.buffer = this.makeNoiseBuffer(3);
    noise.loop = true;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 700;
    highpass.Q.value = 0.4;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 5200;

    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;

    noise.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(this.rainGain);
    this.rainGain.connect(ctx.destination);
    noise.start();
    this.rainNode = noise;
  }

  setRainEnabled(enabled) {
    this.rainEnabled = Boolean(enabled);
    this.applyMix();
  }

  /** E2：火盆近距声，按到最近火盆的距离控制音量。 */
  startEmber() {
    if (!this.unlocked || this.emberNode) return;
    const ctx = this.ctx;
    const noise = ctx.createBufferSource();
    noise.buffer = this.makeNoiseBuffer(2);
    noise.loop = true;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 320;
    band.Q.value = 1.1;

    const wobble = ctx.createOscillator();
    wobble.type = 'sine';
    wobble.frequency.value = 2.3;
    const wobbleGain = ctx.createGain();
    wobbleGain.gain.value = 0.02;
    wobble.connect(wobbleGain);

    this.emberGain = ctx.createGain();
    this.emberGain.gain.value = 0;

    noise.connect(band);
    band.connect(this.emberGain);
    this.emberGain.connect(ctx.destination);
    wobbleGain.connect(this.emberGain.gain);
    noise.start();
    wobble.start();
    this.emberNode = noise;
  }

  setEmberProximity(distance) {
    const safe = Number.isFinite(distance) ? distance : Infinity;
    const level = Math.max(0, Math.min(1, 1 - safe / 9));
    this.emberLevel = level * level;
    this.applyMix();
  }

  // 2. 石板路面上的脚步声：低频闷响 + 短促的钝噪声，去掉原先 1.5kHz 的刺耳“啪”。
  playStep() {
    if (!this.unlocked || this.isMuted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const volume = Math.max(0.05, this.masterVolume);
    const pitch = 0.94 + Math.random() * 0.12;

    // 鞋底落石的闷响：短促下滑的低频，衰减快。
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(48 * pitch, t + 0.09);

    const thump = ctx.createGain();
    thump.gain.setValueAtTime(0.42 * volume, t);
    thump.gain.exponentialRampToValueAtTime(0.01, t + 0.14);
    osc.connect(thump).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);

    // 石面摩擦：带通噪声压到 500Hz 附近，只留“沙”的一声，不带高频尖啸。
    const bufferSize = Math.floor(ctx.sampleRate * 0.06);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) data[i] = Math.random() * 2 - 1;

    const grain = ctx.createBufferSource();
    grain.buffer = buffer;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 520 * pitch;
    band.Q.value = 0.7;

    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 1400;

    const grainGain = ctx.createGain();
    grainGain.gain.setValueAtTime(0.16 * volume, t);
    grainGain.gain.exponentialRampToValueAtTime(0.01, t + 0.075);

    grain.connect(band);
    band.connect(soft);
    soft.connect(grainGain);
    grainGain.connect(ctx.destination);
    grain.start(t);
    grain.stop(t + 0.08);
  }

  playPickup() {
    if (!this.unlocked || this.isMuted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1760, this.ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(this.masterVolume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.4);
  }

  playDoor() {
    if (!this.unlocked || this.isMuted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, this.ctx.currentTime);
    gain.gain.setValueAtTime(this.masterVolume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.8);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.8);
  }
}