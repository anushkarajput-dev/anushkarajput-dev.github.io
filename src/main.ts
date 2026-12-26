import "@fontsource/rajdhani/600.css";
import "@fontsource/rajdhani/700.css";
import "@fontsource/baloo-tamma-2/kannada-700.css";
import "@fontsource/hind/400.css";
import "@fontsource/departure-mono/400.css";
import "./styles/base.css";
import "./styles/doc.css";
import "./styles/os.css";
import { me, places } from "./content";
import { buildLoop } from "./loop";
import { AnushkaOS } from "./os/os";
import type { City } from "./world/city";

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const title = $("#title"), hud = $("#hud"), go = $<HTMLButtonElement>("#go"), card = $("#card"), map = $("#map"), keys = $("#keys");

let city: City | undefined;
let setDriving: (on: boolean) => void = () => {};
let sound: { toggle: () => boolean } | undefined;
const seen = new Set<string>();

const os = new AnushkaOS($("#os"), {
  drive: (id) => { if (!city) return false; begin(); return city.go(id); },
  onClose: () => { if (city) { city.mode = document.body.classList.contains("title") ? "title" : "drive"; setDriving(city.mode === "drive"); } },
  canClose: () => true,
});
const openOS = (path?: string) => {
  if (path) os.open(path); else os.show();
  setDriving(false);
  if (city && !document.body.classList.contains("title")) city.mode = "os";
};

function begin() {
  if (!city || !document.body.classList.contains("title")) return;
  document.body.classList.remove("title");
  title.hidden = true;
  hud.hidden = false;
  city.mode = "drive";
  setDriving(true);
  (document.activeElement as HTMLElement | null)?.blur();
}

function drawMap(c: City) {
  const area = map.querySelector<HTMLElement>(".area")!, at = (v: number) => `${50 + (v / 100) * 50}%`;
  area.innerHTML = `<svg viewBox="-100 -100 200 200" aria-hidden="true"><path d="M-60-67V67M0-67V67M60-67V67M-67-60H67M-67 0H67M-67 60H67" stroke="#3a4670" stroke-width="9"/><path class="me" d="M0-9 6 7 0 3-6 7Z" fill="#fff" stroke="#0b0e18" stroke-width="1.5"/></svg>`;
  for (const s of c.stops) {
    const b = document.createElement("button"), p = places[s.id];
    b.dataset.id = s.id; b.title = p.name; b.setAttribute("aria-label", `Go to ${p.name}`);
    b.style.cssText = `left:${at(s.site.x)};top:${at(s.site.z)};--c:#${p.color.toString(16).padStart(6, "0")}`;
    b.addEventListener("click", () => { c.go(s.id); b.blur(); });
    area.append(b);
  }
  const arrow = area.querySelector<SVGPathElement>(".me")!, count = map.querySelector("p")!;
  const tick = () => {
    const { position: p, forward: f } = c.auto;
    arrow.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.z.toFixed(1)}) rotate(${((Math.atan2(f.x, -f.z) * 180) / Math.PI).toFixed(0)}) scale(1.35)`);
    requestAnimationFrame(tick);
  };
  tick();
  const tell = () => { count.textContent = seen.size === c.stops.length ? "All 8 places found" : `${seen.size} of ${c.stops.length} places found`; };
  tell();
  return (id: string) => { seen.add(id); area.querySelector(`[data-id="${id}"]`)?.classList.add("seen"); tell(); };
}

async function load() {
  await buildLoop($("#loop"), me.story);
  try {
    const [{ City }, { Controls }, { Sound }] = await Promise.all([import("./world/city"), import("./world/controls"), import("./world/sound")]);
    const s = new Sound(), controls = new Controls($(".pad"), $(".pad i"), $(".brake"), $(".boost"));
    city = await City.create($<HTMLCanvasElement>("#city"), controls, s);
    sound = s;
    setDriving = (on) => { controls.enabled = on; };
    const mark = drawMap(city);
    city.onPlace = (id) => {
      card.hidden = !id;
      if (!id) return;
      const p = places[id];
      card.style.setProperty("--c", `#${p.color.toString(16).padStart(6, "0")}`);
      card.querySelector("h2")!.textContent = p.name;
      card.querySelector("p")!.textContent = p.line;
      mark(id);
      keys.classList.add("gone");
    };
    city.start();
    document.body.classList.add("ready", "opening");
    go.textContent = "Drive the city";
    if (import.meta.env.DEV) Object.assign(window, { city, os, controls });
  } catch (e) {
    console.error(e);
    go.textContent = "Open AnushkaOS";
    document.body.classList.add("opening");
    $(".tip").textContent = "This browser could not draw the city. AnushkaOS has everything in it.";
  }
  go.disabled = false;
}

// Easter egg: the auto says FOR HIRE. Take it up on that and it hands over a resume.
const canvas = $<HTMLCanvasElement>("#city"), tip = $(".tip"), hint = [...tip.childNodes];
canvas.addEventListener("pointermove", (e) => { canvas.style.cursor = me.resume && city?.onSign(e.clientX, e.clientY) ? "pointer" : ""; });
canvas.addEventListener("click", (e) => {
  if (!me.resume || !city?.onSign(e.clientX, e.clientY)) return;
  city.auto.hire();
  const l = document.createElement("a");
  l.href = `./${me.resume}`; l.download = ""; l.click();
  tip.textContent = "You're in the loop now. One resume, coming up.";
  setTimeout(() => tip.replaceChildren(...hint), 6000);
});

go.addEventListener("click", () => { if (city) begin(); else openOS(); });
$("#tip-os").addEventListener("click", () => openOS());
$("#to-os").addEventListener("click", (e) => { (e.currentTarget as HTMLElement).blur(); openOS(); });
$("#sound").addEventListener("click", (e) => {
  const b = e.currentTarget as HTMLElement, on = sound?.toggle() ?? false;
  b.textContent = `Sound is ${on ? "on" : "off"}`;
  b.setAttribute("aria-pressed", String(on));
  b.blur();
});
const enter = () => { if (city?.here) openOS(places[city.here].opens); };
card.querySelector("button")!.addEventListener("click", enter);

addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "`" || e.key === "~" || e.code === "Backquote") { e.preventDefault(); if (os.isOpen) os.close(); else openOS(); return; }
  if (os.isOpen) { if (e.key === "Escape") os.escape(); return; }
  const typing = (e.target as HTMLElement).closest?.("button, a, input");
  if (document.body.classList.contains("title")) { if (e.key === "Enter" && !typing && city) begin(); return; }
  if (e.code === "KeyE" || (e.key === "Enter" && !typing)) enter();
  if (e.code === "KeyR") city?.reset();
});

void load();
