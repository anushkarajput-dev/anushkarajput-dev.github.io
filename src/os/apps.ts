import prompts from "./prompts.json";
import { list, type Entry } from "./files";
import { esc } from "./render";
import { callTool, tools } from "./tools";

const GLYPH: Record<string, string> = { folder: "▤", doc: "≡", terminal: "$_", tools: "{}", "next-token": "▁?" };
export const glyph = (e: Entry) => GLYPH[e.type === "app" ? e.app : e.type];

export function folderView(path: string, open: (p: string) => void) {
  const root = document.createElement("div");
  root.className = "folder";
  for (const e of list(path)) {
    const b = document.createElement("button");
    b.innerHTML = `<span class="glyph" aria-hidden="true">${esc(glyph(e))}</span><span><b>${esc(e.name)}</b><small>${esc(e.note)}</small></span>`;
    b.addEventListener("click", () => open(e.path));
    root.append(b);
  }
  return root;
}

export function toolsView(first?: string) {
  const root = document.createElement("div");
  root.className = "tools";
  root.innerHTML = `<nav aria-label="Tools"></nav><section></section>`;
  const nav = root.querySelector("nav")!, pane = root.querySelector("section")!;
  const show = (name: string) => {
    const t = tools.find((x) => x.name === name) ?? tools[0];
    nav.querySelectorAll("button").forEach((b) => b.setAttribute("aria-current", String(b.dataset.name === t.name)));
    const fields = Object.entries(t.inputSchema.properties);
    pane.innerHTML = `<h1>${t.name}</h1><p>${esc(t.description)}</p><form>${fields.map(([k, f]) => `<label>${k}${f.enum ? `<select name="${k}">${f.enum.map((v) => `<option>${esc(v)}</option>`).join("")}</select>` : `<input name="${k}" placeholder="${esc(f.description)}" autocomplete="off">`}</label>`).join("")}<button class="primary">Run ${t.name}</button></form><pre class="result" aria-live="polite" hidden></pre><details><summary>Input schema</summary><pre>${esc(JSON.stringify(t.inputSchema, null, 2))}</pre></details><p class="dim">In the shape MCP uses. It runs in your browser, on the same data as the rest of this site.</p>`;
    pane.querySelector("form")!.addEventListener("submit", (e) => {
      e.preventDefault();
      const args = Object.fromEntries([...new FormData(e.target as HTMLFormElement)].map(([k, v]) => [k, String(v)]));
      const r = pane.querySelector<HTMLElement>(".result")!;
      r.hidden = false;
      r.textContent = JSON.stringify(callTool(t.name, args), null, 2);
    });
  };
  for (const t of tools) { const b = document.createElement("button"); b.dataset.name = t.name; b.textContent = t.name; b.addEventListener("click", () => show(t.name)); nav.append(b); }
  show(first ?? tools[0].name);
  return root;
}

/** Be the language model: pick the word that really comes next. */
export function nextToken() {
  const root = document.createElement("div");
  root.className = "game";
  let order = [...prompts].sort(() => Math.random() - 0.5), i = 0, right = 0;
  const ask = () => {
    if (i === order.length) {
      root.innerHTML = `<p class="score">${right} of ${order.length} right</p><p>${right > order.length * 0.8 ? "You would make a decent language model." : "You are more creative than a language model."}</p><button class="primary">Play again</button>`;
      root.querySelector("button")!.addEventListener("click", () => { order = [...prompts].sort(() => Math.random() - 0.5); i = right = 0; ask(); });
      return;
    }
    const p = order[i];
    root.innerHTML = `<p class="dim">Prompt ${i + 1} of ${order.length}. Predicting the next token is a language model's whole job. Your turn.</p><blockquote>${esc(p.prefix)} <span class="blank">▁</span></blockquote><div class="choices"></div><p class="said" aria-live="polite"></p>`;
    const box = root.querySelector(".choices")!, said = root.querySelector(".said")!;
    for (const o of p.options) {
      const b = document.createElement("button");
      b.textContent = o;
      b.addEventListener("click", () => {
        const ok = o === p.answer;
        if (ok) right++;
        box.querySelectorAll("button").forEach((x) => { x.disabled = true; if (x.textContent === p.answer) x.className = "yes"; else if (x === b) x.className = "no"; });
        root.querySelector(".blank")!.textContent = p.answer;
        said.innerHTML = `${ok ? "Right." : `It was “${esc(p.answer)}”.`} <span class="dim">${esc(p.source)}</span> <button class="primary">Next</button>`;
        const n = said.querySelector("button")!;
        n.addEventListener("click", () => { i++; ask(); });
        n.focus();
      });
      box.append(b);
    }
  };
  ask();
  return root;
}
