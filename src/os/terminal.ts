import { me, places, projects, skills } from "../content";
import { cases, runCase } from "./evals";
import { entries, find, list } from "./files";
import { esc } from "./render";
import { callTool, tools } from "./tools";

export interface Host { open: (path: string) => boolean; drive: (id: string) => boolean; close: () => void }
type Print = (html: string, cls?: string) => HTMLElement;
interface Command { help: string; args?: () => string[]; run: (args: string[], print: Print, host: Host) => void | Promise<void> }

const pad = (s: string, n: number) => esc(s.padEnd(n));
const a = (url: string, text = url) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
let cwd = "";
const resolve = (p = "") => {
  if (!p) return cwd;
  if (/^[~/]/.test(p)) return p.replace(/^[~/]+/, "");
  const parts = cwd ? cwd.split("/") : [];
  for (const s of p.split("/")) { if (s === "..") parts.pop(); else if (s && s !== ".") parts.push(s); }
  return parts.join("/");
};
const paths = () => entries.filter((e) => !cwd || e.path.startsWith(cwd)).map((e) => (cwd ? e.path.slice(cwd.length + 1) : e.path)).filter(Boolean);

const commands: Record<string, Command> = {
  help: { help: "this list", run: (_, print) => { print(Object.entries(commands).filter(([, c]) => c.help).map(([n, c]) => `<b>${pad(n, 12)}</b>${esc(c.help)}`).join("\n")); print("Tab completes. Up and down go through history.", "dim"); } },
  whoami: { help: "who built this", run: (_, print) => { print(`<b>${me.name}</b>\n${esc(me.headline)} ${esc(me.line)}\n${esc(me.now)}\n${esc(me.looking)}`); print(`Next: <i>ls projects</i>, or <i>eval --run</i>`, "dim"); } },
  ls: { help: "list files", args: paths, run: ([p], print) => {
    const at = resolve(p), items = list(at);
    if (!items.length) { const f = find(at); print(f ? esc(f.path) : `ls: ${esc(p)}: no such folder`, f ? "" : "bad"); return; }
    print(items.map((e) => `<b>${pad(e.name + (e.type === "folder" ? "/" : ""), 20)}</b><span class="dim">${esc(e.note)}</span>`).join("\n"));
  } },
  cd: { help: "change folder", args: () => paths().filter((p) => find(resolve(p))?.type === "folder"), run: ([p], print) => {
    const at = p ? resolve(p) : "";
    if (at && find(at)?.type !== "folder") { print(`cd: ${esc(p)}: not a folder`, "bad"); return; }
    cwd = at;
  } },
  cat: { help: "read a file here", args: paths, run: ([p], print) => {
    const f = p ? find(resolve(p)) : undefined;
    if (!f) print(p ? `cat: ${esc(p)}: no such file` : "cat: which file? Try cat projects/kinshift", "bad");
    else if (f.type === "doc") print(esc(f.text()).replace(/https?:\/\/[^\s]+|mailto:[^\s]+/g, (u) => a(u)));
    else print(`cat: ${esc(p)}: ${f.type === "folder" ? "is a folder, try ls" : "is an app, try open"}`, "bad");
  } },
  open: { help: "open a file in a window", args: paths, run: ([p], print, host) => { if (!p || !host.open(resolve(p))) print(`open: ${esc(p ?? "")}: no such file`, "bad"); } },
  eval: { help: "check this site's claims, live: eval --run", args: () => ["--run"], run: async (args, print) => {
    if (!args.includes("--run")) { print(`usage: eval --run\n<span class="dim">Runs ${cases.length} checks from your browser: public code, passing tests, live demos.</span>`); return; }
    print(`Running ${cases.length} checks from your browser`, "dim");
    const tally = { pass: 0, fail: 0, skip: 0 };
    await cases.reduce(async (before, c) => {
      const row = print(`<span class="dim">....</span>  ${esc(c.name)}`), result = runCase(c);
      await before;
      const o = await result;
      tally[o.state]++;
      row.innerHTML = `<span class="${o.state}">${o.state.toUpperCase()}</span>  ${esc(o.name)}  <span class="dim">${esc(o.note)}</span>`;
    }, Promise.resolve());
    print(`${tally.pass} passed, ${tally.fail} failed, ${tally.skip} skipped`);
    if (!tally.fail) print(`Verdict: worth a conversation. <span class="dim">(That line is hard-coded. The checks are not.)</span>`);
  } },
  mcp: { help: "mcp list, or mcp call <tool> key=value", args: () => ["list", "call", ...tools.map((t) => t.name)], run: ([sub, name, ...rest], print) => {
    if (sub === "call" && name) {
      const args = Object.fromEntries(rest.join(" ").split(/\s+(?=\w+=)/).filter(Boolean).map((kv) => { const i = kv.indexOf("="); return [kv.slice(0, i), kv.slice(i + 1).replace(/^["']|["']$/g, "")]; }));
      print(esc(JSON.stringify(callTool(name, args), null, 2)));
    } else { print(tools.map((t) => `<b>${pad(t.name, 18)}</b><span class="dim">${esc(t.description)}</span>`).join("\n")); print("Try: <i>mcp call get_project id=kinshift</i>", "dim"); }
  } },
  drive: { help: "take the auto somewhere: drive arena", args: () => Object.keys(places), run: ([p], print, host) => {
    const id = p === "arena" ? "stadium" : p;
    if (!id || !places[id]) print(`Where to? ${Object.keys(places).join(", ")}`);
    else if (!host.drive(id)) print("The city is not running on this device.", "bad");
  } },
  skills: { help: "what I work with", run: (_, print) => { print(skills.map((s) => `<b>${pad(s.group, 20)}</b>${esc(s.items.join(", "))}`).join("\n")); } },
  contact: { help: "how to reach me", run: (_, print) => { print(`email     ${a(`mailto:${me.email}`, me.email)}\ngithub    ${a(me.github)}\nlinkedin  ${a(me.linkedin)}${me.resume && `\nresume    ${a(`./${me.resume}`, me.resume)}`}`); } },
  ...(me.resume && { resume: { help: "download my resume (PDF)", run: (_, print) => {
    const l = document.createElement("a"); l.href = `./${me.resume}`; l.download = ""; l.click();
    print(`Downloading. Or ${a(`./${me.resume}`, "open it in a new tab")}.`);
  } } }),
  clear: { help: "clear the screen", run: () => {} },
  exit: { help: "back to the city", run: (_, __, host) => host.close() },
  sudo: { help: "", run: (args, print) => { print(args.join(" ") === "hire anushka" ? `Permission granted. ${a(`mailto:${me.email}?subject=Let%27s%20talk`, "Write the offer")}` : "Only one sudo command is allowed here: sudo hire anushka"); } },
  pwd: { help: "", run: (_, print) => { print(`/${esc(cwd)}`); } },
  neofetch: { help: "", run: (_, print) => { print(`<b>anushka@bengaluru</b>\nOS        AnushkaOS, runs in a browser tab\nHost      Auto-rickshaw, KA 01 AI 2026\nShell     TypeScript\nProjects  ${projects.length}\nUptime    ${Math.round(performance.now() / 1000)} seconds`); } },
};

export function terminal(host: Host) {
  const root = document.createElement("div");
  root.className = "term";
  root.innerHTML = `<div class="out" role="log" aria-live="polite"></div><form><label><span class="ps"></span><input aria-label="Command" autocomplete="off" autocapitalize="off" spellcheck="false"></label></form>`;
  const out = root.querySelector<HTMLElement>(".out")!, form = root.querySelector("form")!, input = root.querySelector("input")!, ps = root.querySelector<HTMLElement>(".ps")!;
  const history: string[] = [];
  let at = 0, busy = false;
  const prompt = () => `~${cwd ? `/${cwd}` : ""} $`;
  const print: Print = (html, cls = "") => {
    const row = document.createElement("div");
    row.className = cls;
    row.innerHTML = html;
    out.append(row);
    root.scrollTop = root.scrollHeight;
    return row;
  };
  const run = async (line: string) => {
    print(`<span class="ps">${esc(prompt())}</span> ${esc(line)}`);
    const [name, ...args] = line.trim().split(/\s+/);
    if (!name) return;
    history.push(line); at = history.length;
    if (name === "clear") { out.textContent = ""; return; }
    const c = Object.hasOwn(commands, name) ? commands[name] : undefined;
    if (!c) { print(`${esc(name)}: not a command here. Try <i>help</i>.`, "bad"); return; }
    busy = true;
    try { await c.run(args, print, host); } finally { busy = false; ps.textContent = prompt(); root.scrollTop = root.scrollHeight; }
  };
  form.addEventListener("submit", (e) => { e.preventDefault(); if (busy) return; const v = input.value; input.value = ""; void run(v); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); at = Math.max(0, Math.min(history.length, at + (e.key === "ArrowUp" ? -1 : 1))); input.value = history[at] ?? ""; }
    if (e.key === "Tab" && input.value) {
      e.preventDefault();
      const parts = input.value.split(" "), word = parts.pop()!, pool = parts.length ? commands[parts[0]]?.args?.() ?? [] : Object.keys(commands).filter((k) => commands[k].help);
      const hits = pool.filter((x) => x.startsWith(word));
      if (!hits.length) return;
      let same = hits[0];
      for (const h of hits) while (!h.startsWith(same)) same = same.slice(0, -1);
      if (hits.length > 1 && same === word) print(esc(hits.join("  ")), "dim");
      input.value = [...parts, same].join(" ") + (hits.length === 1 ? " " : "");
    }
  });
  root.addEventListener("click", () => { if (!getSelection()?.toString()) input.focus({ preventScroll: true }); });
  ps.textContent = prompt();
  print(`AnushkaOS. Type <b>help</b>, <b>whoami</b> or <b>eval --run</b>.`);
  return { root, focus: () => input.focus({ preventScroll: true }), run };
}
