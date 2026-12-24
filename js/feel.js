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
    win: [[523, 0, .14], [523, .15, .14], [523, .3, .14], [698, .45, .4], [880, .45, .4], [784, .9, .14], [880, 1.05, .6], [1047, 1.05, .6]],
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

/* Confetti over the whole screen for a few seconds, for the big wins. */
function celebrate(colours = ['#ff7a2f', '#f4f1ea', '#ffd166', '#7cc4ff', '#7fe0b0']) {
  vibrate([60, 60, 60, 60, 200]);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelector('.confetti')?.remove();
  const canvas = element('canvas', 'confetti');
  canvas.setAttribute('aria-hidden', 'true');
  const scale = Math.min(devicePixelRatio, 2);
  const width = innerWidth, height = innerHeight;
  canvas.width = width * scale;
  canvas.height = height * scale;
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  // Two bursts from the bottom corners; speeds are in screen heights per second.
  const pieces = Array.from({ length: 140 }, (_, i) => {
    const left = i % 2 === 0;
    return {
      x: left ? 0 : width, y: height * .8,
      vx: (left ? 1 : -1) * width * (.15 + Math.random() * .95), vy: -height * (.7 + Math.random() * .75),
      size: 7 + Math.random() * 6, spin: Math.random() * 6, turn: 3 + Math.random() * 7,
      colour: colours[Math.floor(Math.random() * colours.length)], delay: i % 4 < 2 ? 0 : .35,
    };
  });
  const LASTS = 3.8;
  let start;
  const draw = now => {
    start ??= now;
    const time = (now - start) / 1000;
    if (time > LASTS || !canvas.isConnected) { canvas.remove(); return; }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = Math.min(1, LASTS - time);
    for (const p of pieces) {
      const t = time - p.delay;
      if (t < 0) continue;
      const drag = (1 - Math.exp(-1.6 * t)) / 1.6; // paper slows down quickly in the air
      ctx.save();
      ctx.translate(p.x + p.vx * drag, p.y + p.vy * drag + height * .22 * t * t);
      ctx.rotate(p.spin + p.turn * t);
      ctx.scale(1, Math.cos(p.turn * t * 1.5)); // flutters
      ctx.fillStyle = p.colour;
      ctx.fillRect(-p.size / 2, -p.size * .35, p.size, p.size * .7);
      ctx.restore();
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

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
