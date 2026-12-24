/* Sound and keeping the phone awake. Everything here is optional: failures are silent. */

const sound = {
  ctx: null,
  on: store.get('sound', true),

  /* Notes are [frequency in Hz, start, length] with times in seconds. */
  notes: {
    ok: [[660, 0, .08], [880, .07, .12]],
    big: [[523, 0, .1], [659, .09, .1], [784, .18, .1], [1047, .27, .25]],
    err: [[180, 0, .16]],
    rival: [[392, 0, .1], [330, .1, .14]],
    tick: [[1000, 0, .03]],
    lose: [[392, 0, .16], [330, .16, .16], [262, .32, .3]],
  },

  play(name) {
    if (!this.on) return;
    try {
      this.ctx ??= new AudioContext();
      this.ctx.resume().catch(() => {});
      for (const [freq, start, length] of this.notes[name]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const t = this.ctx.currentTime + start;
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(.18, t);
        gain.gain.exponentialRampToValueAtTime(.001, t + length);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + length);
      }
    } catch { /* no audio */ }
  },

  toggle() {
    this.on = !this.on;
    store.set('sound', this.on);
    this.play('ok');
  },
};

/* Without this, phones dim and lock while the player is thinking. */
const wakeLock = {
  lock: null,
  wanted: false,
  async hold() {
    this.wanted = true;
    if (this.lock) return;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (!this.wanted || this.lock) { lock.release(); return; }
      this.lock = lock;
      lock.addEventListener('release', () => { if (this.lock === lock) this.lock = null; });
    } catch { /* unsupported or battery saver */ }
  },
  release() {
    this.wanted = false;
    this.lock?.release().catch(() => {});
    this.lock = null;
  },
};
