import { achievements, jobs, me, projects, skills } from "../content";

/** Tools in the shape the Model Context Protocol uses. They run in the page,
 *  on the same data the page shows. */
export interface Tool {
  name: string;
  description: string;
  inputSchema: { type: "object"; properties: Record<string, { type: "string"; description: string; enum?: string[] }>; required?: string[] };
  run: (args: Record<string, string>) => unknown;
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9+#]+/).filter((w) => w.length > 1);

export const tools: Tool[] = [
  { name: "get_profile", description: "Who Anushka is and what kind of work is wanted.", inputSchema: { type: "object", properties: {} },
    run: () => ({ name: me.name, summary: me.line, now: me.now, looking_for: me.looking }) },
  { name: "list_projects", description: "Every project, one line each.", inputSchema: { type: "object", properties: {} },
    run: () => projects.map((p) => ({ id: p.id, name: p.name, what: p.line })) },
  { name: "get_project", description: "One project in full: what it does, results, stack and links.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "Project id", enum: projects.map((p) => p.id) } }, required: ["id"] },
    run: ({ id }) => projects.find((p) => p.id === id) ?? { error: `No project called "${id}". Call list_projects for the ids.` } },
  { name: "search_work", description: "Finds projects, jobs and skills that mention your words.",
    inputSchema: { type: "object", properties: { query: { type: "string", description: "For example: redis, scheduling, hindi" } }, required: ["query"] },
    run: ({ query }) => {
      const q = words(query ?? "");
      if (!q.length) return { error: "Give at least one word to search for." };
      const docs = [
        ...projects.map((p) => ({ kind: "project", id: p.id, name: p.name, text: JSON.stringify(p) })),
        ...jobs.map((j) => ({ kind: "experience", id: j.id, name: j.org, text: JSON.stringify(j) })),
        ...skills.map((s) => ({ kind: "skill", id: s.group, name: s.items.filter((i) => q.some((w) => i.toLowerCase().includes(w))).join(", ") || s.group, text: s.items.join(" ") })),
      ];
      const hits = docs.map((d) => ({ d, n: q.filter((w) => d.text.toLowerCase().includes(w)).length })).filter((h) => h.n).sort((a, b) => b.n - a.n);
      return hits.length ? hits.map(({ d }) => ({ kind: d.kind, id: d.id, name: d.name })) : { matches: 0 };
    } },
  { name: "get_achievements", description: "Contest ranks and hackathon finals.", inputSchema: { type: "object", properties: {} }, run: () => achievements },
  { name: "get_contact", description: "How to get in touch.", inputSchema: { type: "object", properties: {} },
    run: () => ({ email: me.email, github: me.github, linkedin: me.linkedin, ...(me.resume && { resume: new URL(me.resume, document.baseURI).href }) }) },
];
export const callTool = (name: string, args: Record<string, string>) => {
  const t = tools.find((x) => x.name === name);
  if (!t) return { error: `No tool called "${name}".` };
  const missing = (t.inputSchema.required ?? []).filter((k) => !args[k]);
  return missing.length ? { error: `Missing argument: ${missing.join(", ")}` } : t.run(args);
};
