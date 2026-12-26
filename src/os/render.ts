import { achievements, jobs, me, projects, skills, type Job, type Link, type Project } from "../content";

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const link = (l: Link) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`;
const paras = (d: string[]) => d.map((p) => `<p>${esc(p)}</p>`).join("");
const results = (p: Project) => (p.results.length ? `<dl class="results">${p.results.map((r) => `<div><dt>${esc(r.value)}</dt><dd>${esc(r.label)}</dd></div>`).join("")}</dl>` : "");

export const projectDoc = (p: Project, level = 1) => `
  <article class="doc">
    <header><h${level}>${esc(p.name)}</h${level}><p class="meta">${esc(p.kind)}. ${esc(p.when)}</p></header>
    <p class="lead">${esc(p.line)}</p>
    ${results(p)}${paras(p.detail)}
    <p class="stack">${p.stack.map(esc).join(", ")}</p>
    ${p.links.length ? `<p class="links">${p.links.map(link).join("")}</p>` : ""}
  </article>`;

export const jobDoc = (j: Job, level = 1) => `
  <article class="doc">
    <header><h${level}>${esc(j.org)}</h${level}><p class="meta">${esc(j.role)}. ${esc(j.when)}, ${esc(j.where)}</p></header>
    ${paras(j.detail)}
  </article>`;

export const achievementList = () => `<dl class="results wide">${achievements.map((a) => `<div><dt>${esc(a.value)}</dt><dd>${esc(a.label)}</dd></div>`).join("")}</dl>`;
export const skillList = () => `<dl class="skills">${skills.map((s) => `<div><dt>${esc(s.group)}</dt><dd>${s.items.map(esc).join(", ")}</dd></div>`).join("")}</dl>`;
/** `root` is the way back to the site root from the page this lands on. */
export const contactLinks = (root = "./") => `<p class="links">${me.resume ? `<a href="${root}${me.resume}" download>Download resume</a>` : ""}<a href="mailto:${me.email}">${me.email}</a><a href="${me.github}" target="_blank" rel="noopener">GitHub</a><a href="${me.linkedin}" target="_blank" rel="noopener">LinkedIn</a></p>`;

export const achievementsDoc = () => `<article class="doc"><header><h1>Achievements</h1></header>${achievementList()}</article>`;
export const skillsDoc = () => `<article class="doc"><header><h1>Skills</h1></header>${skillList()}</article>`;
export const resumeDoc = () => `<article class="doc"><header><h1>Resume</h1><p class="meta">One page, PDF</p></header><p class="links"><a class="primary" href="./${me.resume}" download>Download resume</a><a href="./${me.resume}" target="_blank" rel="noopener">Open it in a new tab</a></p></article>`;
export const contactDoc = () => `<article class="doc"><header><h1>Say hello</h1></header><p class="lead">${esc(me.looking)}</p><p>Email is quickest.</p>${contactLinks()}</article>`;

/** The plain page: everything, no 3D, prints to a clean résumé. */
export const plainPage = () => `
  <header class="top"><h1>${me.name}</h1><p class="lead">${esc(me.line)}</p><p>${esc(me.now)} ${esc(me.looking)}</p>${contactLinks("../")}</header>
  <section><h2>Projects</h2>${projects.map((p) => projectDoc(p, 3)).join("")}</section>
  <section><h2>Experience and education</h2>${jobs.map((j) => jobDoc(j, 3)).join("")}</section>
  <section><h2>Achievements</h2>${achievementList()}</section>
  <section><h2>Skills</h2>${skillList()}</section>`;
