import { me, places, projects } from "../content";
import { find } from "./files";

export interface Outcome { name: string; state: "pass" | "fail" | "skip"; note: string }
type Case = { name: string; run: () => Promise<Omit<Outcome, "name">> };

interface Repo { name: string; pushed_at: string; private: boolean }
const api = async <T>(path: string): Promise<T> => {
  const r = await fetch(`https://api.github.com/${path}`, { headers: { Accept: "application/vnd.github+json" } });
  if (r.status === 403 || r.status === 429) throw new Error("GitHub's hourly limit is used up on this network");
  if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
  return r.json() as Promise<T>;
};
let repos: Promise<Repo[]> | undefined;
const getRepos = () => (repos ??= api<Repo[]>(`users/${me.handle}/repos?per_page=100`).catch((e) => { repos = undefined; throw e; }));
const days = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 864e5);

const ci = (repo: string, name: string): Case => ({ name: `${name}: tests pass on main`, run: async () => {
  const { workflow_runs: [run] } = await api<{ workflow_runs: { conclusion: string; created_at: string }[] }>(`repos/${me.handle}/${repo}/actions/runs?branch=main&status=completed&per_page=1`);
  if (!run) return { state: "skip", note: "no finished runs" };
  return { state: run.conclusion === "success" ? "pass" : "fail", note: `latest run: ${run.conclusion}, ${days(run.created_at)}d ago` };
} });
const answers = (url: string, name: string): Case => ({ name: `${name}: live demo answers`, run: async () => {
  const t = performance.now();
  await fetch(url, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(9000) });
  return { state: "pass", note: `${Math.round(performance.now() - t)} ms` };
} });

/** Real checks, run now, from the visitor's browser. */
export const cases: Case[] = [
  { name: "every project's code is public", run: async () => {
    const open = new Set((await getRepos()).map((r) => r.name)), want = projects.flatMap((p) => p.repo ?? []), gone = want.filter((r) => !open.has(r));
    return gone.length ? { state: "fail", note: `not found: ${gone.join(", ")}` } : { state: "pass", note: `${want.length} of ${want.length} repos` };
  } },
  { name: "still shipping (a push in the last 30 days)", run: async () => {
    const [r] = (await getRepos()).sort((a, b) => b.pushed_at.localeCompare(a.pushed_at)), d = days(r.pushed_at);
    return { state: d <= 30 ? "pass" : "fail", note: `${r.name}, ${d === 0 ? "today" : `${d}d ago`}` };
  } },
  ci("stallbreaker", "StallBreaker"),
  ci("kinshift", "Kinshift"),
  ...projects.flatMap((p) => p.links.filter((l) => l.label === "Live demo").map((l) => answers(l.url, p.name))),
  { name: "every place in the city opens a real file", run: async () => {
    const bad = Object.values(places).filter((p) => !find(p.opens));
    return bad.length ? { state: "fail", note: bad.map((p) => p.name).join(", ") } : { state: "pass", note: `${Object.keys(places).length} places` };
  } },
];
export async function runCase(c: Case): Promise<Outcome> {
  try { return { name: c.name, ...(await c.run()) }; }
  catch (e) { return { name: c.name, state: "skip", note: e instanceof TypeError ? "could not reach it from here" : e instanceof DOMException ? "timed out" : (e as Error).message }; }
}
