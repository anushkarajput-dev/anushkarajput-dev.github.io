// Every fact on the site lives here. The city, AnushkaOS, the tools and the
// plain page all read from this file, so a change here shows up everywhere.

export interface Link { label: string; url: string }
export interface Result { value: string; label: string }
export interface Project {
  id: string;
  name: string;
  kind: string;
  when: string;
  line: string;
  detail: string[];
  results: Result[];
  stack: string[];
  links: Link[];
  repo?: string;
}
export interface Job {
  id: string;
  org: string;
  role: string;
  when: string;
  where: string;
  detail: string[];
}

const GITHUB = "https://github.com/anushkarajput-dev";

export const me = {
  name: "Anushka Rajput",
  line: "I build agents that run real operations.",
  /** The landing page opens on these. */
  headline: "The human in the loop.",
  story: ["AI does the talking.", "Code makes the decisions.", "I build the loop."],
  now: "Final-year computer science student and software engineering intern at Sanas, in Bengaluru.",
  looking: "Looking for a full-time team to ship with.",
  email: "anushkar247@gmail.com",
  github: GITHUB,
  handle: "anushkarajput-dev",
  /** A PDF in public/, such as "resume.pdf". While this is empty, the site has no resume links at all. */
  resume: "" as string,
  linkedin: "https://www.linkedin.com/in/anushkarajput-dev/",
};

export const projects: Project[] = [
  {
    id: "stallbreaker",
    name: "StallBreaker",
    kind: "Operations agent for a car workshop",
    when: "Dec 2026",
    line: "When a part goes missing, it picks where to get one and re-plans the whole day.",
    detail: [
      "A workshop plans its day around promises. When one part is not on the shelf, the job stops, the car blocks a bay and everything behind it slips.",
      "StallBreaker chooses the part's source and the new schedule together, in one OR-Tools CP-SAT model. It acts alone when nothing is traded off, asks a person when something is, and tells the customer what changed.",
      "A language model turns a mechanic's voice or text note into a structured report, with a prompt-injection filter in front of it.",
    ],
    results: [
      { value: "35%", label: "lower part cost in simulation, with no extra late cars" },
      { value: "90%", label: "of 40 held-out mechanic notes read correctly" },
    ],
    stack: ["Python", "OR-Tools CP-SAT", "FastAPI", "React", "TypeScript"],
    links: [
      { label: "Live demo", url: "https://stallbreaker-eight.vercel.app" },
      { label: "Code", url: `${GITHUB}/stallbreaker` },
    ],
    repo: "stallbreaker",
  },
  {
    id: "kinshift",
    name: "Kinshift",
    kind: "Operations desk for home-care agencies",
    when: "Dec 2026, in progress",
    line: "Agents that cover cancelled shifts, answer families and screen caregivers.",
    detail: [
      "When a caregiver cancels, Kinshift ranks replacements, asks them in waves, confirms exactly one and tells the family. It works over chat in Hindi, Hinglish and English.",
      "The AI reads and writes messages. Code makes every decision, and each decision is saved with its reason in the same transaction.",
      "It is tested by running whole simulated agencies and checking rules that must never break.",
    ],
    results: [
      { value: "20", label: "rules checked across every simulated agency" },
      { value: "3 of 4", label: "agents built so far" },
    ],
    stack: ["Python", "FastAPI", "PostgreSQL", "Next.js", "Azure"],
    links: [
      { label: "Live demo", url: "https://kinshift.indiasouthcentral.cloudapp.azure.com" },
      { label: "Code", url: `${GITHUB}/kinshift` },
    ],
    repo: "kinshift",
  },
  {
    id: "llm-gateway",
    name: "LLM Gateway",
    kind: "Proxy that sits in front of language models",
    when: "Jun 2026",
    line: "Repeat questions take the fast lane. New ones go to the cheapest model that is up.",
    detail: [
      "Two caches: an exact match in Redis, then a semantic match in FAISS. If a provider returns an error or a rate limit, traffic moves to the next one.",
      "A classifier keeps personal and time-sensitive prompts out of the cache, and a Redis Lua token bucket limits each caller.",
    ],
    results: [
      { value: "10–40×", label: "lower latency on repeat queries" },
      { value: "<750 ms", label: "p99 with 100 concurrent users on one t2.micro" },
    ],
    stack: ["Python", "FastAPI", "Redis", "FAISS", "Prometheus", "AWS"],
    links: [{ label: "Code", url: `${GITHUB}/llmgateway` }],
    repo: "llmgateway",
  },
  {
    id: "ndr-rescue",
    name: "NDR Rescue",
    kind: "Chat assistant for failed deliveries",
    when: "Dec 2026",
    line: "Messages the customer, books a new delivery and lets the desk take over any chat.",
    detail: [
      "It reads and answers in English, Hinglish, Hindi and Tamil. Nothing is written to the courier's system until the customer says yes.",
      "Names, addresses and phone numbers are masked before any message reaches a model.",
    ],
    results: [{ value: "4", label: "languages and scripts handled end to end" }],
    stack: ["Python", "FastAPI", "Claude", "Docker"],
    links: [{ label: "Code", url: `${GITHUB}/ndr-rescue-agent` }],
    repo: "ndr-rescue-agent",
  },
  {
    id: "l1-triage",
    name: "L1 Triage",
    kind: "IT and HR support desk in Slack",
    when: "Apr to May 2026",
    line: "Takes a support ticket in Slack, drafts a fix from the company's own documents and files it in Jira.",
    detail: [
      "Slack gets an instant reply, and a RabbitMQ worker does the slow part, so nobody waits on a model.",
      "A LangGraph pipeline reads the ticket's mood, severity and category, checks for exaggeration, then finds matching documents and drafts the fix. Plain code sets the priority and decides what happens next: critical or low-confidence tickets go to a person, the rest are auto-resolved.",
      "The model is Mistral, running locally through Ollama. Every ticket is saved in PostgreSQL with its scores.",
    ],
    results: [{ value: "8", label: "steps between the Slack message and the decision" }],
    stack: ["Python", "LangGraph", "FastAPI", "RabbitMQ", "ChromaDB", "PostgreSQL"],
    links: [{ label: "Code", url: `${GITHUB}/L1-Triage-engine` }],
    repo: "L1-Triage-engine",
  },
];

// Sanas is described in general terms on purpose. Numbers from work, and
// anything about security, stay out until Sanas has approved them.
export const jobs: Job[] = [
  {
    id: "sanas",
    org: "Sanas",
    role: "Software engineering intern",
    when: "Sep 2026 to now",
    where: "Bengaluru",
    detail: [
      "I work on the pipeline that turns live contact-centre calls into transcripts, summaries and alerts. I find what breaks under load, fix it, and check that the AI gets its answers right.",
      "When call traffic spiked, production started falling behind: one failing Kafka worker kept taking down the others. I traced it to how the code handled errors and fixed it. The load that used to crash every worker now crashes none, and the fix is live.",
      "Led the load tests on Kubernetes, using a stand-in language model I built, and traced the main failures to their causes. I turned the results into an infrastructure ramp-up proposal for leadership: fix the code first, then scale each service, because more servers alone would not have helped.",
      "Built the tests that check the AI itself. One compares every claim in a call summary with the transcript, and I used it to choose a cheaper model and a prompt that misses fewer follow-up tasks. Another measures how well scam calls are caught.",
      "Also built the log of what every language-model call costs, and brought speaker labels from the desktop app through to the transcript, so it shows who said what.",
    ],
  },
  {
    id: "the-algorithm",
    org: "The Algorithm",
    role: "Software development intern",
    when: "Jul to Aug 2026",
    where: "Remote",
    detail: [
      "Rebuilt the retrieval layer of a RAG system on raw Qdrant queries, with eval checks to catch made-up answers before release.",
      "Added a step where two engineers confirm an anomaly before the detection model retrains.",
    ],
  },
  {
    id: "iet-lucknow",
    org: "Institute of Engineering and Technology, Lucknow",
    role: "B.Tech, Computer Science and Engineering. CPI 8.5/10",
    when: "2023 to 2027",
    where: "Lucknow",
    detail: [
      "Founded the Women Entrepreneurship Cell and ran a six-session mentorship programme for 125+ students.",
      "Taught 15+ workshops on data structures and OOP to 200+ first-year students.",
    ],
  },
];

export const achievements: Result[] = [
  { value: "Rank 39", label: "worldwide in CodeChef Starters 234" },
  { value: "Top 4", label: "of 62,000+ teams, TVS Credit E.P.I.C 7.0 national final" },
  { value: "Top 2.3%", label: "of 130,000+ applicants, Amazon ML Summer School 2026" },
  { value: "Finalist", label: "ChurnZero hackathon, IIT Kharagpur, 1,300+ teams" },
  { value: "Semi-finalist", label: "Tek-Qubit hackathon by Tekion, 1,700+ teams" },
  { value: "4-star", label: "on CodeChef (1833). LeetCode 1837, Codeforces Pupil 1253" },
];

export const skills: { group: string; items: string[] }[] = [
  { group: "Languages", items: ["C/C++", "Python", "TypeScript", "JavaScript", "Go", "SQL"] },
  { group: "AI", items: ["PyTorch", "scikit-learn", "LangChain", "RAG", "Vector databases", "LiveKit", "Claude Code"] },
  { group: "Backend and cloud", items: ["FastAPI", "Kafka", "Redis", "Docker", "asyncio", "AWS"] },
  { group: "Data", items: ["PostgreSQL", "ClickHouse", "Metabase", "Grafana", "Prometheus"] },
];

/** A place in the city, and the AnushkaOS file it opens. */
export interface Place { id: string; name: string; line: string; opens: string; color: number }

export const places: Record<string, Place> = {
  workshop: { id: "workshop", name: "StallBreaker garage", line: "A part goes missing. Watch the day re-plan.", opens: "projects/stallbreaker", color: 0xff5a1f },
  care: { id: "care", name: "Kinshift house", line: "A shift is cancelled. Watch the desk find cover.", opens: "projects/kinshift", color: 0x2ee6a6 },
  toll: { id: "toll", name: "LLM Gateway toll", line: "Cached questions take the fast lane.", opens: "projects/llm-gateway", color: 0xffc400 },
  tower: { id: "tower", name: "Sanas signal tower", line: "Calls stream in. I find what breaks, and fix it.", opens: "experience/sanas", color: 0x38c6ff },
  stadium: { id: "stadium", name: "The arena", line: "Trophies. Yes, you can knock them over.", opens: "achievements", color: 0xffd76a },
  post: { id: "post", name: "Post office", line: "Say hello.", opens: "contact", color: 0xff3d6e },
  market: { id: "market", name: "Night market", line: "Smaller stalls, more projects.", opens: "projects", color: 0xff8a3d },
  metro: { id: "metro", name: "Metro station", line: "Lucknow to Bengaluru, stop by stop.", opens: "experience", color: 0xb18cff },
};
