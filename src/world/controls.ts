import type { Drive } from "./auto";

/** Keyboard, plus a thumb stick and two buttons on touch screens. */
export class Controls implements Drive {
  gas = 0; turn = 0; brake = false; boost = false;
  enabled = false;
  private readonly down = new Set<string>();
  private readonly stick = { id: -1, x: 0, y: 0 };
  private touchBrake = false;
  private touchBoost = false;

  constructor(pad: HTMLElement, knob: HTMLElement, brake: HTMLElement, boost: HTMLElement) {
    addEventListener("keydown", (e) => { if (this.enabled && !e.metaKey && !e.ctrlKey && !e.altKey) { this.down.add(e.code); if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); } });
    addEventListener("keyup", (e) => this.down.delete(e.code));
    addEventListener("blur", () => this.down.clear());
    const move = (e: PointerEvent) => {
      const r = pad.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      this.stick.x = x; this.stick.y = y;
      knob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
    };
    pad.addEventListener("pointerdown", (e) => { this.stick.id = e.pointerId; pad.setPointerCapture(e.pointerId); move(e); });
    pad.addEventListener("pointermove", (e) => { if (e.pointerId === this.stick.id) move(e); });
    const end = () => { this.stick.id = -1; this.stick.x = this.stick.y = 0; knob.style.transform = ""; };
    pad.addEventListener("pointerup", end);
    pad.addEventListener("pointercancel", end);
    const hold = (el: HTMLElement, set: (on: boolean) => void) => {
      el.addEventListener("pointerdown", (e) => { el.setPointerCapture(e.pointerId); set(true); });
      for (const t of ["pointerup", "pointercancel"]) el.addEventListener(t, () => set(false));
      el.addEventListener("contextmenu", (e) => e.preventDefault());
    };
    hold(brake, (on) => { this.touchBrake = on; });
    hold(boost, (on) => { this.touchBoost = on; });
  }

  read() {
    if (!this.enabled) { this.down.clear(); this.gas = this.turn = 0; this.brake = true; this.boost = false; return; }
    const on = (...codes: string[]) => (codes.some((c) => this.down.has(c)) ? 1 : 0);
    const { x, y } = this.stick;
    const dead = (v: number) => (Math.abs(v) < 0.18 ? 0 : v);
    this.gas = on("KeyW", "ArrowUp") - on("KeyS", "ArrowDown") || -dead(y);
    this.turn = on("KeyA", "ArrowLeft") - on("KeyD", "ArrowRight") || -dead(x);
    this.brake = !!on("Space") || this.touchBrake;
    this.boost = !!on("ShiftLeft", "ShiftRight") || this.touchBoost;
  }
  get moving() { return this.gas !== 0 || this.turn !== 0; }
}
