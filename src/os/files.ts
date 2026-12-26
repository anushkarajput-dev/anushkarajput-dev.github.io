import { jobs, me, projects } from "../content";
import { achievementsDoc, contactDoc, jobDoc, projectDoc, resumeDoc, skillsDoc } from "./render";
import { tools } from "./tools";

export type Entry =
  | { type: "folder"; name: string; path: string; note: string }
  | { type: "doc"; name: string; path: string; note: string; html: () => string; text: () => string }
  | { type: "app"; name: string; path: string; note: string; app: "terminal" | "tools" | "next-token"; arg?: string };

const plain = (html: string) => {
  const d = document.createElement("div");
  d.innerHTML = html.replace(/<\/(p|h\d|dt|dd|header)>/g, "$&\n");
  d.querySelectorAll("a").forEach((a) => { a.textContent = `${a.textContent}  ${a.getAttribute("href")}\n`; });
  return (d.textContent ?? "").split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
};
const doc = (path: string, note: string, html: () => string): Entry => ({ type: "doc", name: path.split("/").pop()!, path, note, html, text: () => plain(html()) });
const folder = (path: string, note: string): Entry => ({ type: "folder", name: path, path, note });

export const entries: Entry[] = [
  folder("projects", "Things I built"),
  folder("experience", "Work and college"),
  folder("tools", "MCP-style tools you can run"),
  doc("achievements", "Contests and finals", achievementsDoc),
  doc("skills", "What I work with", skillsDoc),
  ...(me.resume ? [doc("resume", "One page, PDF", resumeDoc)] : []),
  doc("contact", "Say hello", contactDoc),
  { type: "app", name: "terminal", path: "terminal", note: "Try whoami", app: "terminal" },
  { type: "app", name: "next-token", path: "next-token", note: "A small game", app: "next-token" },
  ...projects.map((p) => doc(`projects/${p.id}`, p.kind, () => projectDoc(p))),
  ...jobs.map((j) => doc(`experience/${j.id}`, j.role.split(".")[0], () => jobDoc(j))),
  ...tools.map((t): Entry => ({ type: "app", name: t.name, path: `tools/${t.name}`, note: t.description, app: "tools", arg: t.name })),
];

const clean = (p: string) => p.replace(/^[~/.]+/, "").replace(/\/+$/, "").replace(/\.(md|json|app)$/, "");
export const find = (path: string) => entries.find((e) => e.path === clean(path));
export const list = (path: string) => { const c = clean(path); return entries.filter((e) => (c ? e.path.startsWith(`${c}/`) : !e.path.includes("/"))); };
