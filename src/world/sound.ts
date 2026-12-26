/** The auto's two-stroke putter and the rain, made from oscillators and noise.
 *  Off until someone turns it on. */
export class Sound {
  on = false;
  private ctx?: AudioContext;
  private master?: GainNode;
  private engine?: { osc: OscillatorNode; sub: OscillatorNode; gain: GainNode; putter: OscillatorNode };

  toggle() {
    if (!this.ctx) this.build();
    this.on = !this.on;
    void this.ctx!.resume();
    this.master!.gain.setTargetAtTime(this.on ? 0.5 : 0, this.ctx!.currentTime, 0.15);
    return this.on;
  }

  private build() {
    const ctx = (this.ctx = new AudioContext()), master = (this.master = ctx.createGain());
    master.gain.value = 0;
    master.connect(ctx.destination);
    const noise = ctx.createBufferSource(), buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noise.buffer = buf; noise.loop = true;
    const band = ctx.createBiquadFilter(), rain = ctx.createGain();
    band.type = "bandpass"; band.frequency.value = 2600; band.Q.value = 0.4; rain.gain.value = 0.07;
    noise.connect(band).connect(rain).connect(master);
    noise.start();
    const osc = ctx.createOscillator(), sub = ctx.createOscillator(), putter = ctx.createOscillator(), am = ctx.createGain(), low = ctx.createBiquadFilter(), gain = ctx.createGain(), depth = ctx.createGain();
    osc.type = "sawtooth"; sub.type = "square"; putter.type = "square";
    low.type = "lowpass"; low.frequency.value = 520; gain.gain.value = 0.05; am.gain.value = 0.6; depth.gain.value = 0.4;
    putter.connect(depth).connect(am.gain);
    osc.connect(low); sub.connect(low); low.connect(am).connect(gain).connect(master);
    for (const o of [osc, sub, putter]) o.start();
    this.engine = { osc, sub, gain, putter };
  }

  update(speed: number, gas: number) {
    if (!this.on || !this.engine || !this.ctx) return;
    const now = this.ctx.currentTime, rev = 44 + Math.abs(speed) * 4.2 + Math.abs(gas) * 14;
    this.engine.osc.frequency.setTargetAtTime(rev, now, 0.08);
    this.engine.sub.frequency.setTargetAtTime(rev / 2, now, 0.08);
    this.engine.putter.frequency.setTargetAtTime(rev / 4, now, 0.08);
    this.engine.gain.gain.setTargetAtTime(0.05 + Math.abs(gas) * 0.06, now, 0.1);
  }
}
