import { folderView, glyph, nextToken, toolsView } from "./apps";
import { find, list } from "./files";
import { esc } from "./render";
import { terminal } from "./terminal";

export interface OSOptions { drive: (id: string) => boolean; onClose: () => void; canClose: () => boolean }
interface Win { el: HTMLElement; tab: HTMLButtonElement; focus?: () => void }

export class AnushkaOS {
  isOpen = false;
  private readonly wins = new Map<string, Win>();
  private readonly desk: HTMLElement;
  private readonly tabs: HTMLElement;
  private z = 10;
  private placed = 0;
  private before: Element | null = null;

  constructor(private readonly root: HTMLElement, private readonly o: OSOptions) {
    root.innerHTML = `<div class="desk"><nav class="icons" aria-label="Desktop"></nav></div><footer><b>AnushkaOS</b><div class="tabs"></div><time></time><button class="leave">Back to the city <kbd>\`</kbd></button></footer>`;
    this.desk = root.querySelector(".desk")!;
    this.tabs = root.querySelector(".tabs")!;
    const icons = root.querySelector(".icons")!;
    for (const e of list("")) {
      const b = document.createElement("button");
      b.innerHTML = `<span class="glyph" aria-hidden="true">${esc(glyph(e))}</span>${esc(e.name)}`;
      b.addEventListener("click", () => this.open(e.path));
      icons.append(b);
    }
    root.querySelector(".leave")!.addEventListener("click", () => this.close());
    const time = root.querySelector("time")!, tick = () => { time.textContent = `${new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })} Bengaluru`; };
    tick();
    setInterval(tick, 10_000);
  }

  toggle() { if (this.isOpen) this.close(); else this.show(); }

  show() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.before = document.activeElement;
    this.root.hidden = false;
    document.body.classList.add("os-open");
    if (!this.wins.size) this.open("terminal");
    else [...this.wins.values()].sort((a, b) => +b.el.style.zIndex - +a.el.style.zIndex)[0].focus?.();
  }

  close() {
    if (!this.isOpen || !this.o.canClose()) return;
    this.isOpen = false;
    this.root.hidden = true;
    document.body.classList.remove("os-open");
    (this.before as HTMLElement | null)?.blur?.();
    this.o.onClose();
  }

  /** Opens a file, folder or app by path. False when there is no such path. */
  open(path: string): boolean {
    const e = path ? find(path) : undefined;
    if (!e) return false;
    if (!this.isOpen) { this.isOpen = true; this.before = document.activeElement; this.root.hidden = false; document.body.classList.add("os-open"); }
    if (e.type === "doc") { const d = document.createElement("div"); d.innerHTML = e.html(); this.window(e.path, e.path, d, 620, 560); }
    else if (e.type === "folder" && e.path !== "tools") this.window(e.path, `${e.path}/`, folderView(e.path, (p) => this.open(p)), 540, 480);
    else if (e.type === "folder" || e.app === "tools") { this.shut("tools"); this.window("tools", "tools/", toolsView(e.type === "app" ? e.arg : undefined), 760, 540); }
    else if (e.app === "next-token") this.window(e.path, e.path, nextToken(), 560, 420);
    else if (this.wins.has("terminal")) this.front("terminal");
    else { const t = terminal({ open: (p) => this.open(p), drive: (id) => { if (!this.o.drive(id)) return false; this.close(); return true; }, close: () => this.close() }); this.window("terminal", "terminal", t.root, 720, 460, t.focus); }
    return true;
  }

  private window(id: string, title: string, body: HTMLElement, w: number, h: number, focus?: () => void) {
    if (this.wins.has(id)) { this.front(id); return; }
    const el = document.createElement("section");
    el.className = "win";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", title);
    el.tabIndex = -1;
    const W = this.desk.clientWidth, H = this.desk.clientHeight, small = W < 760, n = this.placed++ % 5;
    if (!small) {
      w = Math.min(w, W - 180); h = Math.min(h, H - 40);
      Object.assign(el.style, { width: `${w}px`, height: `${h}px`, left: `${Math.min(W - w - 16, 150 + (W - w - 170) * 0.36 + n * 34)}px`, top: `${Math.min(H - h - 12, (H - h) * 0.28 + n * 30)}px` });
    }
    el.innerHTML = `<header><h2>${esc(title)}</h2><button aria-label="Close ${esc(title)}">×</button></header><div class="body"></div>`;
    el.querySelector(".body")!.append(body);
    const tab = document.createElement("button");
    tab.textContent = title;
    tab.addEventListener("click", () => this.front(id));
    this.tabs.append(tab);
    this.desk.append(el);
    this.wins.set(id, { el, tab, focus });
    el.querySelector("header button")!.addEventListener("click", () => this.shut(id));
    el.addEventListener("pointerdown", () => this.front(id, false));
    this.drag(el, el.querySelector("header")!);
    this.front(id);
  }

  private shut(id: string) {
    const w = this.wins.get(id);
    if (!w) return;
    w.el.remove(); w.tab.remove();
    this.wins.delete(id);
    const next = [...this.wins].sort(([, a], [, b]) => +b.el.style.zIndex - +a.el.style.zIndex)[0];
    if (next) this.front(next[0]);
  }

  /** Escape closes the front window, then the desktop. */
  escape() {
    const top = [...this.wins].sort(([, a], [, b]) => +b.el.style.zIndex - +a.el.style.zIndex)[0];
    if (top) this.shut(top[0]);
    if (!this.wins.size) this.close();
  }

  private front(id: string, focus = true) {
    for (const [k, w] of this.wins) { w.el.classList.toggle("front", k === id); w.tab.setAttribute("aria-current", String(k === id)); }
    const w = this.wins.get(id)!;
    w.el.style.zIndex = String(++this.z);
    if (focus) (w.focus ?? (() => w.el.focus({ preventScroll: true })))();
  }

  private drag(el: HTMLElement, bar: HTMLElement) {
    let from: { x: number; y: number } | null = null;
    bar.addEventListener("pointerdown", (e) => {
      if ((e.target as HTMLElement).closest("button") || this.desk.clientWidth < 760) return;
      from = { x: e.clientX - el.offsetLeft, y: e.clientY - el.offsetTop };
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener("pointermove", (e) => {
      if (!from) return;
      el.style.left = `${Math.max(80 - el.offsetWidth, Math.min(this.desk.clientWidth - 80, e.clientX - from.x))}px`;
      el.style.top = `${Math.max(0, Math.min(this.desk.clientHeight - 40, e.clientY - from.y))}px`;
    });
    for (const t of ["pointerup", "pointercancel"]) bar.addEventListener(t, () => { from = null; });
  }
}
