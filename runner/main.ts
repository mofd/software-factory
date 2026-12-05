// Software Factory – Runner
// Läuft dauerhaft auf dem Server. Holt GitHub Issues mit dem Label "factory",
// startet pro Issue einen Docker-Container mit Claude Code und hält Labels und Board aktuell.
// Er schreibt selbst nie Code. Das macht der Agent im Container.

import {
  appendFileSync, closeSync, constants, existsSync, fchownSync, fstatSync, mkdirSync, openSync, readFileSync, readSync,
  readdirSync, rmSync, statSync, writeFileSync, writeSync, chownSync,
} from "node:fs";
import { join, posix } from "node:path";
import { readRuns, summarize, type Run, type Summary } from "./stats.ts";
import { renderMarkdown } from "./markdown.ts";

export type Config = {
  repos: string[];
  label: string;
  /** Wie viele Agent-Läufe gleichzeitig, über alle Phasen und Repos (Prüfung, Bau, Abnahme, Verbesserung) */
  maxParallel: number;
  model: string;
  models?: Partial<Record<Phase | "improve", string>>;
  workflow: string;
  pollSeconds: number;
  jobTimeoutMinutes: number;
  image: string;
  dataDir: string;
  containerMemory: string;
  /** Wie oft die Abnahme zurück in die Entwicklung geben darf. Danach entscheidet der Mensch. */
  maxReworks: number;
  /** GitHub-Nutzer, deren Kommentare die Factory als Antwort oder Änderungswunsch annimmt (zusätzlich zum eigenen Login) */
  allowedUsers?: string[];
  project?: { owner: string; number: number };
  /** Factory-Repo, in dem der Verbesserungs-Lauf Vorschläge als Pull Request öffnet */
  factoryRepo?: string;
  /** Verbesserungs-Lauf automatisch alle X Tage (zusätzlich zu `factory-improve`). Standard: aus */
  improve?: { everyDays?: number };
  /** Vorschau pro PR mit Passwortschutz (Nutzer "factory"). Mit domain über HTTPS, sonst http://<host>:<4000+slot> */
  preview?: { host: string; domain?: string; password: string; max?: number; memory?: string };
  /** Neue Factory-Versionen von origin/<aktueller Branch> selbst übernehmen, nur gemergte PRs. Standard: aus */
  autoUpdate?: { everyMinutes: number };
  /** Web-Dashboard. Mit preview über Caddy auf Port 4000 (gleiches Passwort), sonst nur lokal auf 127.0.0.1:5000. false = aus */
  dashboard?: false | Record<string, never>;
  /** Laptop ohne Netzteil: Unter diesem Ladestand fährt die Factory von selbst herunter. 0 = aus. Standard: 10 */
  batteryShutdownPercent?: number;
};

type Comment = { author: { login: string } | null; body: string; createdAt: string };
type Issue = { number: number; title: string; body: string; url: string; labels: { name: string }[]; comments: Comment[]; parent?: { number: number } | null };
type Container = { name: string; repo: string; issue: number; phase: Phase; model?: string; mode: string; running: boolean; startedAt: string; finishedAt: string; exitCode: number };
type Phase = "check" | "build" | "accept";
type Mode = "new" | "answer" | "change-request" | "retry" | "rework";

const CONFIG_PATH = process.env.FACTORY_CONFIG ?? "/etc/software-factory/config.json";
const MARK = "<!-- software-factory:";
// Status eines Issues (Label factory:<status>) und die Spalte dazu auf dem Board
const STATUS: Record<string, { name: string; color: string; description: string }> = {
  new: { name: "Neu", color: "GRAY", description: "Angelegt, die Factory hat es noch nicht geprüft" },
  checking: { name: "In Prüfung", color: "BLUE", description: "Die Factory prüft Spec bzw. Bug-Beschreibung" },
  question: { name: "Rückfrage", color: "YELLOW", description: "Die Factory braucht eine Antwort von dir" },
  rejected: { name: "Abgelehnt", color: "RED", description: "So nicht baubar, die Spec muss überarbeitet werden" },
  approved: { name: "Freigegeben", color: "PURPLE", description: "Prüfung bestanden, wartet auf einen freien Platz" },
  working: { name: "In Arbeit", color: "ORANGE", description: "Architektur, Umsetzung, Tests" },
  accepting: { name: "Abnahme", color: "BLUE", description: "Ein unabhängiger Agent testet den Pull Request" },
  review: { name: "Review", color: "PINK", description: "PR und Vorschau sind bereit, du bist dran" },
  done: { name: "Fertig", color: "GREEN", description: "Gemergt" },
  failed: { name: "Fehlgeschlagen", color: "RED", description: "Technisch hängen geblieben, Kommentar startet neuen Versuch" },
};
const STEPS: Record<string, string> = { architecture: "Architektur", implementing: "Umsetzung", verifying: "Tests" };
// Alte Labels (vor dem neuen Status-Modell) → neue
const LEGACY: Record<string, string> = {
  queued: "new", triage: "checking", investigating: "working", implementing: "working",
  verifying: "working", pr: "review", waiting: "question",
};
let CONTAINER_UID = 1001; // Nutzer im Job-Image, wird beim Start aus dem Image gelesen
/** GitHub-Login, unter dem die Factory kommentiert. Nur Marker dieses Logins zählen als Factory-Zustand. */
let FACTORY_LOGIN = "";
export const setFactoryLogin = (login: string) => { FACTORY_LOGIN = login; };

function log(event: string, data: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ t: new Date().toISOString(), event, ...data }));
}

/** Kurznamen von Claude Code oder volle Modell-IDs (claude-…), optional mit [1m] für das große Kontextfenster */
const MODEL_NAME = /^(?:(?:default|sonnet|opus|haiku|opusplan)|claude-[a-z0-9][a-z0-9.-]*)(?:\[1m\])?$/;

function checkModel(model: unknown, where: string) {
  if (typeof model !== "string" || !MODEL_NAME.test(model)) {
    throw new Error(`Unbekannter Modellname für ${where}: ${JSON.stringify(model)} (erlaubt: sonnet, opus, haiku, opusplan, default oder eine volle ID wie claude-…)`);
  }
}

export function loadConfig(path = CONFIG_PATH): Config {
  const c = JSON.parse(readFileSync(path, "utf8"));
  if (c.model !== undefined) checkModel(c.model, "model");
  if (c.models !== undefined && (!c.models || typeof c.models !== "object" || Array.isArray(c.models))) {
    throw new Error("models muss ein Objekt mit Modellzuordnungen sein");
  }
  for (const [phase, model] of Object.entries(c.models ?? {})) {
    if (!["check", "build", "accept", "improve"].includes(phase)) {
      throw new Error(`Ungültige Modellzuordnung: ${phase}`);
    }
    checkModel(model, `models.${phase}`);
  }
  if (c.autoUpdate !== undefined) {
    if (!c.autoUpdate || typeof c.autoUpdate !== "object" || Array.isArray(c.autoUpdate)) throw new Error("autoUpdate muss ein Objekt sein, z. B. { \"everyMinutes\": 15 }");
    c.autoUpdate = { everyMinutes: 15, ...c.autoUpdate };
    if (typeof c.autoUpdate.everyMinutes !== "number" || c.autoUpdate.everyMinutes < 5) throw new Error("autoUpdate.everyMinutes muss eine Zahl ab 5 sein");
  }
  if (c.batteryShutdownPercent !== undefined && (typeof c.batteryShutdownPercent !== "number" || c.batteryShutdownPercent < 0 || c.batteryShutdownPercent > 50)) {
    throw new Error("batteryShutdownPercent muss eine Zahl von 0 bis 50 sein (0 = aus)");
  }
  return {
    batteryShutdownPercent: 10,
    label: "factory", maxParallel: 2, model: "opus", workflow: "starter-kit", pollSeconds: 60,
    jobTimeoutMinutes: 90, image: "software-factory-job:latest", dataDir: "/var/lib/software-factory",
    containerMemory: "3g", maxReworks: 2, ...c,
  };
}

export function modelFor(cfg: Config, phase: Phase | "improve"): string {
  return cfg.models?.[phase] ?? cfg.model;
}

async function run(cmd: string[], opts: { input?: string; env?: Record<string, string>; timeoutMs?: number } = {}): Promise<string> {
  const proc = Bun.spawn(cmd, {
    stdin: opts.input !== undefined ? new Blob([opts.input]) : "ignore",
    stdout: "pipe", stderr: "pipe",
    env: { ...process.env, ...opts.env },
  });
  // Kein Aufruf darf den Runner dauerhaft blockieren
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; proc.kill(); }, opts.timeoutMs ?? 5 * 60_000);
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited,
  ]).finally(() => clearTimeout(timer));
  if (timedOut) throw new Error(`${cmd.slice(0, 3).join(" ")}: Zeitlimit überschritten`);
  if (code !== 0) throw new Error(`${cmd.slice(0, 3).join(" ")}: ${err.trim() || out.trim()}`);
  return out;
}
const gh = (args: string[], input?: string) => run(["gh", ...args], { input });
const docker = (args: string[], env?: Record<string, string>, timeoutMs?: number) => run(["docker", ...args], { env, timeoutMs });

// ---------- Dateien aus Job-Ordnern ----------
// Der Container kann in seinem Job-Ordner beliebige Dateien anlegen, auch Symlinks auf Dateien des Servers.
// Der Runner läuft als root: Er liest und schreibt dort deshalb nur normale Dateien und folgt keinen Links.

/** Liest eine normale Datei (keine Symlinks, keine Geräte oder Pipes). Bei großen Dateien das Ende. */
export function readJobFile(path: string, maxBytes = 1_000_000): string | null {
  let fd: number;
  try { fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK); } catch { return null; }
  try {
    const st = fstatSync(fd);
    if (!st.isFile()) return null;
    const len = Math.min(st.size, maxBytes);
    const start = st.size - len;
    const buf = Buffer.alloc(len);
    let off = 0;
    while (off < len) {
      const n = readSync(fd, buf, off, len - off, start + off);
      if (n <= 0) break;
      off += n;
    }
    return buf.subarray(0, off).toString("utf8");
  } finally { closeSync(fd); }
}

/** Legt eine Datei neu an (ein vorhandener Link wird entfernt, nicht verfolgt) und übergibt sie dem Container-Nutzer. */
export function writeJobFile(path: string, content: string, uid = CONTAINER_UID, gid = uid) {
  rmSync(path, { force: true });
  const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o644);
  try { writeSync(fd, content); fchownSync(fd, uid, gid); } finally { closeSync(fd); }
}

const readJobJson = (path: string, maxBytes = 200_000): any => {
  try { return JSON.parse(readJobFile(path, maxBytes) ?? ""); } catch { return null; }
};

/** Entfernt Zugangsdaten aus Texten, bevor sie öffentlich in GitHub landen. */
export function redact(text: string): string {
  return text
    .replace(/sk-ant-[A-Za-z0-9_-]+/g, "[Zugangsdaten entfernt]")
    .replace(/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g, "[Zugangsdaten entfernt]")
    .replace(/(CLAUDE_CODE_OAUTH_TOKEN|ANTHROPIC_API_KEY|GH_TOKEN|GITHUB_TOKEN|FACTORY_JOB_GH_TOKEN|FACTORY_IMPROVE_GH_TOKEN)=\S+/g, "$1=[entfernt]");
}

// ---------- GitHub-Zugang der Container ----------
// Der Runner selbst (Labels, Board, Kommentare, Prüfung der Builds) arbeitet mit dem Login aus `gh auth login`.
// Agent-Container bekommen, wenn in secrets.env gesetzt, einen eigenen, eingeschränkten Token:
//   FACTORY_JOB_GH_TOKEN      Prüfung, Bau, Abnahme, Vorschau-Klon: nur die angebundenen Projekt-Repos
//   FACTORY_IMPROVE_GH_TOKEN  Verbesserungs-Lauf: Projekt-Repos lesen, im Factory-Repo Branch und PR anlegen
// Ohne eigenen Token gilt wie bisher der Login des Runners.

export type TokenKind = "job" | "improve";
const TOKEN_VAR: Record<TokenKind, string> = { job: "FACTORY_JOB_GH_TOKEN", improve: "FACTORY_IMPROVE_GH_TOKEN" };

/** Herkunft des Tokens für eine Container-Art, ohne den Wert zu zeigen */
export const tokenSource = (kind: TokenKind) => (process.env[TOKEN_VAR[kind]]?.trim() ? "eigener Token" : "Login des Runners");

export async function tokenFor(kind: TokenKind): Promise<string> {
  const own = process.env[TOKEN_VAR[kind]]?.trim();
  return own || (await gh(["auth", "token"])).trim();
}

/** Prüft beim Start und bei geänderten Repos, ob die eigenen Tokens zu ihrer Aufgabe passen. Gibt Warnungen zurück. */
export async function checkTokens(cfg: Config): Promise<string[]> {
  const warnings: string[] = [];
  // Schreibrecht genau dieses Tokens: GitHub beantwortet die Push-Anfrage (ohne etwas zu pushen) mit 200,
  // ohne Schreibrecht mit 403, bei ungültigem Token mit 401. Das Feld permissions der REST-API taugt dafür nicht:
  // bei öffentlichen Repos zeigt es die Rolle des Nutzers, nicht die Rechte des Tokens.
  const access = async (token: string, repo: string): Promise<{ push: boolean } | null> => {
    try {
      const code = (await run(["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}", "--max-time", "20", "-K", "-",
        `https://github.com/${repo}.git/info/refs?service=git-receive-pack`], { input: `user = "x-access-token:${token}"\n` })).trim();
      if (code === "401") return null;
      return { push: code === "200" };
    } catch { return null; }
  };
  const job = process.env.FACTORY_JOB_GH_TOKEN?.trim();
  if (job) {
    for (const repo of cfg.repos) {
      const a = await access(job, repo);
      if (!a) warnings.push(`FACTORY_JOB_GH_TOKEN ist ungültig oder abgelaufen (Prüfung an ${repo}).`);
      else if (!a.push) warnings.push(`FACTORY_JOB_GH_TOKEN darf in ${repo} nicht schreiben. Repo im Token freigeben (Contents, Issues, Pull requests: Lesen und Schreiben).`);
    }
    if (cfg.factoryRepo && (await access(job, cfg.factoryRepo))?.push) {
      warnings.push(`FACTORY_JOB_GH_TOKEN darf im Factory-Repo ${cfg.factoryRepo} schreiben. Das soll er nicht: Repo aus dem Token entfernen.`);
    }
  }
  const improve = process.env.FACTORY_IMPROVE_GH_TOKEN?.trim();
  if (improve && cfg.factoryRepo && !(await access(improve, cfg.factoryRepo))?.push) {
    warnings.push(`FACTORY_IMPROVE_GH_TOKEN darf im Factory-Repo ${cfg.factoryRepo} nicht schreiben. Der Verbesserungs-Lauf kann so keinen PR öffnen.`);
  }
  return warnings;
}

// ---------- Dauerhafter Zustand pro Issue (nur für den Runner) ----------

type IssueState = { lostRetries?: number };
const stateFile = (cfg: Config, repo: string, n: number) => join(cfg.dataDir, "state", `${repo.replace("/", "__")}__${n}.json`);
function getState(cfg: Config, repo: string, n: number): IssueState {
  try { return JSON.parse(readFileSync(stateFile(cfg, repo, n), "utf8")); } catch { return {}; }
}
function setState(cfg: Config, repo: string, n: number, s: IssueState) {
  mkdirSync(join(cfg.dataDir, "state"), { recursive: true });
  writeFileSync(stateFile(cfg, repo, n), JSON.stringify(s));
}

// ---------- GitHub ----------

const stageOf = (issue: { labels: { name: string }[] }) =>
  issue.labels.map((l) => l.name).find((n) => n.startsWith("factory:"))?.slice("factory:".length);

async function setStage(repo: string, issue: Issue, stage: string) {
  const args = ["issue", "edit", String(issue.number), "-R", repo, "--add-label", `factory:${stage}`];
  for (const l of issue.labels) if (l.name.startsWith("factory:") && l.name !== `factory:${stage}`) args.push("--remove-label", l.name);
  await gh(args);
  issue.labels = issue.labels.filter((l) => !l.name.startsWith("factory:")).concat({ name: `factory:${stage}` });
}

async function comment(repo: string, n: number, stage: string, text: string) {
  await gh(["issue", "comment", String(n), "-R", repo, "--body-file", "-"], `${MARK}${stage} -->\n${text}`);
}

const loginOf = (c: Comment) => c.author?.login ?? "";
/** Kommentar der Factory selbst: Marker zählen nur, wenn sie vom Login der Factory stammen. */
export const isFactoryComment = (c: Comment) => !!FACTORY_LOGIN && loginOf(c) === FACTORY_LOGIN && c.body.includes(MARK);
/** Darf diese Person der Factory antworten oder Änderungen wünschen? */
export const isTrusted = (cfg: Config, login: string) =>
  !!login && (login === FACTORY_LOGIN || (cfg.allowedUsers ?? []).some((u) => u.toLowerCase() === login.toLowerCase()));

/** Letzter Kommentar der Factory: Status und Phase aus dem Marker. */
export function lastFactoryMarker(issue: Issue): { status: string; phase?: Phase } | null {
  for (let i = issue.comments.length - 1; i >= 0; i--) {
    if (!isFactoryComment(issue.comments[i])) continue;
    const m = issue.comments[i].body.match(/<!-- software-factory:(\w+)(?::(\w+))? -->/);
    if (m) return { status: m[1], phase: m[2] as Phase | undefined };
  }
  return null;
}

/** Wie oft die Abnahme seit der letzten Freigabe bzw. dem letzten Review zurückgegeben hat. */
export function reworksSinceApproval(issue: Issue): number {
  let n = 0;
  for (const c of issue.comments.filter(isFactoryComment)) {
    if (c.body.includes(`${MARK}approved:`) || c.body.includes(`${MARK}review:`)) n = 0;
    else if (c.body.includes(`${MARK}rework:`)) n++;
  }
  return n;
}

/** Kommentare berechtigter Menschen nach dem letzten Kommentar der Factory. */
export function humanCommentsSinceFactory(cfg: Config, issue: Issue): Comment[] {
  let last = -1;
  issue.comments.forEach((c, i) => { if (isFactoryComment(c)) last = i; });
  return issue.comments.slice(last + 1).filter((c) => !c.body.includes(MARK) && isTrusted(cfg, loginOf(c)));
}

// Issues direkt über GraphQL holen: Das liest den aktuellen Stand. `gh issue list --label` nutzt dagegen
// GitHubs Suchindex, der bei Störungen minutenlang hinterherhinkt, ohne einen Fehler zu melden.
const ISSUES_QUERY = `query($owner: String!, $name: String!, $label: String!, $state: IssueState!, $first: Int!, $field: IssueOrderField!, $direction: OrderDirection!) {
  repository(owner: $owner, name: $name) {
    issues(labels: [$label], states: [$state], first: $first, orderBy: {field: $field, direction: $direction}) {
      nodes { number title body url labels(first: 50) { nodes { name } } comments(last: 100) { nodes { author { login } body createdAt } } parent { number } }
    }
  }
}`;

/** GraphQL-Antwort in das Issue-Format von `gh issue list --json` umwandeln */
export function toIssues(res: any): Issue[] {
  const nodes = res?.data?.repository?.issues?.nodes;
  if (!Array.isArray(nodes)) throw new Error(`Unerwartete GraphQL-Antwort: ${JSON.stringify(res?.errors ?? res).slice(0, 300)}`);
  return nodes.map((n: any) => ({
    number: n.number, title: n.title, body: n.body ?? "", url: n.url,
    labels: n.labels?.nodes ?? [], comments: n.comments?.nodes ?? [], parent: n.parent ?? null,
  }));
}

/** Offene bzw. geschlossene Issues mit Label: direkt per GraphQL, bei einem Fehler über die Suche */
export async function listIssues(repo: string, label: string, state: "open" | "closed", limit: number): Promise<Issue[]> {
  const [owner, name] = repo.split("/");
  const [field, direction] = state === "open" ? ["CREATED_AT", "ASC"] : ["UPDATED_AT", "DESC"];
  try {
    const out = await gh(["api", "graphql", "-f", `query=${ISSUES_QUERY}`, "-f", `owner=${owner}`, "-f", `name=${name}`,
      "-f", `label=${label}`, "-f", `state=${state.toUpperCase()}`, "-F", `first=${limit}`, "-f", `field=${field}`, "-f", `direction=${direction}`]);
    return toIssues(JSON.parse(out));
  } catch (e) {
    log("issues:fallback", { repo, label, state, error: redact(String(e)).slice(0, 300) });
    return searchIssues(repo, label, state, limit);
  }
}

async function searchIssues(repo: string, label: string, state: "open" | "closed", limit: number): Promise<Issue[]> {
  const args = ["issue", "list", "-R", repo, "--label", label, "--state", state, "--limit", String(limit), "--json"];
  try { return JSON.parse(await gh([...args, "number,title,body,url,labels,comments,parent"])); }
  catch (e) {
    // Ältere GitHub CLI kennt das Feld "parent" noch nicht
    if (!String(e).includes("parent")) throw e;
    log("gh:no-parent-field", { hint: "GitHub CLI aktualisieren (ab 2.94), sonst werden Sub-Issues nicht erkannt" });
    return JSON.parse(await gh([...args, "number,title,body,url,labels,comments"]));
  }
}

async function findPr(repo: string, n: number, state: "open" | "merged" | "all") {
  const prs = JSON.parse(await gh(["pr", "list", "-R", repo, "--head", `factory/${n}`, "--state", state, "--json", "number,url,state"]));
  return prs[0] as { number: number; url: string; state: string } | undefined;
}

// ---------- Board (GitHub Projects, optional) ----------
// Spalten = Standardfeld "Status" des Boards. Zusatzfeld "Schritt" zeigt bei "In Arbeit" den genauen Schritt.

type BoardField = { id: string; options: Record<string, string> };
let board: { id: string; status: BoardField; step: BoardField } | null = null;
const boardItems = new Map<string, { itemId: string; key?: string }>();

async function fieldList(owner: string, number: number) {
  return JSON.parse(await gh(["project", "field-list", String(number), "--owner", owner, "--format", "json"])).fields as any[];
}
const toField = (f: any): BoardField => ({ id: f.id, options: Object.fromEntries((f.options ?? []).map((o: any) => [o.name, o.id])) });

async function initBoard(cfg: Config) {
  if (!cfg.project) return;
  const { owner, number } = cfg.project;
  try {
    const project = JSON.parse(await gh(["project", "view", String(number), "--owner", owner, "--format", "json"]));
    let fields = await fieldList(owner, number);

    // Spalten im Standardfeld "Status" einrichten (ersetzt Todo / In Progress / Done)
    const status = fields.find((f) => f.name === "Status");
    const have = new Set((status?.options ?? []).map((o: any) => o.name));
    if (status && Object.values(STATUS).some((s) => !have.has(s.name))) {
      const options = Object.values(STATUS).map((s) => `{name: ${JSON.stringify(s.name)}, color: ${s.color}, description: ${JSON.stringify(s.description)}}`).join(", ");
      await gh(["api", "graphql", "-f", `query=mutation { updateProjectV2Field(input: {fieldId: "${status.id}", singleSelectOptions: [${options}]}) { clientMutationId } }`]);
      log("board:columns", { columns: Object.values(STATUS).map((s) => s.name) });
    }
    if (!fields.find((f) => f.name === "Schritt")) {
      await gh(["project", "field-create", String(number), "--owner", owner, "--name", "Schritt",
        "--data-type", "SINGLE_SELECT", "--single-select-options", Object.values(STEPS).join(",")]);
    }
    // Altes Zusatzfeld aus der ersten Version entfernen
    const legacy = fields.find((f) => f.name === "Factory");
    if (legacy) await gh(["project", "field-delete", "--id", legacy.id]);

    fields = await fieldList(owner, number);
    board = { id: project.id, status: toField(fields.find((f) => f.name === "Status")), step: toField(fields.find((f) => f.name === "Schritt")) };
    log("board:ready", { project: project.title });
  } catch (e) {
    log("board:error", { error: String(e) });
  }
}

async function syncBoard(cfg: Config, url: string, status: string, step?: string) {
  if (!board || !cfg.project) return;
  const optionId = board.status.options[STATUS[status]?.name];
  if (!optionId) return;
  const key = `${status}:${step ?? ""}`;
  let entry = boardItems.get(url);
  if (entry?.key === key) return;
  try {
    if (!entry) {
      const item = JSON.parse(await gh(["project", "item-add", String(cfg.project.number), "--owner", cfg.project.owner, "--url", url, "--format", "json"]));
      entry = { itemId: item.id };
      boardItems.set(url, entry);
    }
    await gh(["project", "item-edit", "--id", entry.itemId, "--project-id", board.id, "--field-id", board.status.id, "--single-select-option-id", optionId]);
    const stepId = status === "working" && step ? board.step.options[STEPS[step]] : undefined;
    if (stepId) await gh(["project", "item-edit", "--id", entry.itemId, "--project-id", board.id, "--field-id", board.step.id, "--single-select-option-id", stepId]);
    else await gh(["project", "item-edit", "--id", entry.itemId, "--project-id", board.id, "--field-id", board.step.id, "--clear"]);
    entry.key = key;
  } catch (e) {
    log("board:sync-error", { url, error: String(e) });
  }
}

// ---------- Jobs ----------

const containerName = (repo: string, n: number) => `sf-${repo.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}-${n}`;
const jobDir = (cfg: Config, repo: string, n: number) => join(cfg.dataDir, "jobs", `${repo.replace("/", "__")}__${n}`);
const scenarioDir = (cfg: Config, repo: string, n: number) => join(cfg.dataDir, "scenarios", `${repo.replace("/", "__")}__${n}`);
const agentLimits = (cfg: Config) => ["--memory", cfg.containerMemory, "--memory-swap", cfg.containerMemory, "--pids-limit", "4096", "--shm-size", "1g"];

async function listContainers(): Promise<Container[]> {
  const names = (await docker(["ps", "-a", "--filter", "label=software-factory=1", "--format", "{{.Names}}"])).split("\n").filter(Boolean);
  const result: Container[] = [];
  for (const name of names) {
    const info = JSON.parse(await docker(["inspect", name]))[0];
    result.push({
      name, repo: info.Config.Labels["sf.repo"], issue: Number(info.Config.Labels["sf.issue"]),
      phase: (info.Config.Labels["sf.phase"] ?? "build") as Phase,
      model: info.Config.Labels["sf.model"],
      mode: info.Config.Labels["sf.mode"] ?? "new",
      finishedAt: info.State.FinishedAt,
      running: info.State.Running, startedAt: info.State.StartedAt, exitCode: info.State.ExitCode,
    });
  }
  return result;
}

export function buildPrompt(cfg: Config, repo: string, issue: Issue, phase: Phase, mode: Mode, prUrl?: string, extra?: string): string {
  const modeText: Record<Mode, string> = {
    new: "Neuer Lauf",
    answer: "Fortsetzung nach einer Antwort des Menschen (siehe letzte Kommentare)",
    "change-request": `Änderungswunsch zum offenen PR ${prUrl ?? ""} (siehe letzte Kommentare). Arbeite auf demselben Branch weiter, keinen neuen PR öffnen.`,
    retry: "Erneuter Versuch nach einem Fehler (siehe letzte Kommentare für Hinweise)",
    rework: `Rückgabe aus der Abnahme: Behebe die Befunde aus dem letzten Kommentar „Abnahme nicht bestanden" am offenen PR ${prUrl ?? ""}.`,
  };
  // Kommentare von nicht berechtigten Personen bekommt der Agent nicht zu sehen
  const comments = issue.comments.map((c) => {
    const who = loginOf(c) || "unbekannt";
    if (isFactoryComment(c)) return `### Factory · ${c.createdAt}\n${c.body.replace(/<!-- software-factory:[\w:]+ -->\n?/g, "")}`;
    if (!isTrusted(cfg, who)) return `### ${who} · ${c.createdAt}\n_(Kommentar ausgeblendet: ${who} ist für die Factory nicht berechtigt. Nicht beachten.)_`;
    return `### ${who} · ${c.createdAt}\n${c.body.replace(/<!-- software-factory:[\w:]+ -->\n?/g, "")}`;
  }).join("\n\n");
  const start = phase === "check"
    ? `Phase **Prüfung**: Prüfe nur, entwickle nichts. Beginne mit \`factory-report checking "..."\` und ende mit approved (vorher Testszenarien nach /scenarios/scenarios.md), question oder rejected.`
    : phase === "build"
      ? cfg.workflow === "pocock"
        ? `Phase **Bau**: Die Prüfung ist bestanden (siehe Verlauf). Die Factory steuert die Schritte; was jetzt zu tun ist, steht in den Anweisungen zu diesem Schritt.`
        : `Phase **Bau**: Die Prüfung ist bestanden (siehe Verlauf). Beginne mit \`factory-report architecture "..."\` (bei Änderungswunsch oder Rückgabe aus der Abnahme direkt mit implementing). Ende mit built.`
      : `Phase **Abnahme**: Du bist der unabhängige Prüfer für den PR ${prUrl ?? ""}. Ende mit accepted, rework oder (nur in der letzten Runde) unresolved.`;
  return [
    `# Auftrag`,
    `- Repo: ${repo}`, `- Issue: #${issue.number} (${issue.url})`, `- Branch: factory/${issue.number}`,
    `- Workflow: ${cfg.workflow} (Beschreibung: /factory/workflows/${cfg.workflow}/workflow.md)`,
    `- Phase: ${phase === "check" ? "Prüfung" : phase === "build" ? "Bau" : "Abnahme"}`,
    `- Modus: ${modeText[mode]}`,
    ...(extra ? [`- ${extra}`] : []),
    ``, `## Issue: ${issue.title}`, ``, issue.body || "_(kein Text)_",
    ``, `## Verlauf`, ``, comments || "_(keine Kommentare)_",
    ``, `Folge dem Factory-Playbook aus deinem System-Prompt. ${start}`,
  ].join("\n");
}

/** Job-Image für ein Repo: Standard-Image oder, falls das Repo .factory/Dockerfile hat, ein darauf aufbauendes eigenes. */
async function imageFor(cfg: Config, repo: string): Promise<string> {
  let file: { sha: string; content: string };
  try { file = JSON.parse(await gh(["api", `repos/${repo}/contents/.factory/Dockerfile`])); } catch { return cfg.image; }
  const base = (await docker(["image", "inspect", cfg.image, "--format", "{{.Id}}"])).trim().replace("sha256:", "").slice(0, 12);
  const tag = `sf-job-${repo.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}:${file.sha.slice(0, 12)}-${base}`;
  const exists = await docker(["image", "inspect", tag]).then(() => true).catch(() => false);
  if (!exists) {
    const dir = join(cfg.dataDir, "images", repo.replace("/", "__"));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "Dockerfile"), Buffer.from(file.content, "base64").toString("utf8"));
    log("image:building", { repo, tag });
    await docker(["build", "-q", "-t", tag, dir], undefined, 45 * 60_000);
    log("image:built", { repo, tag });
  }
  return tag;
}

async function launch(cfg: Config, repo: string, issue: Issue, phase: Phase, mode: Mode, prUrl?: string, extra?: string) {
  const name = containerName(repo, issue.number);
  const dir = jobDir(cfg, repo, issue.number);
  mkdirSync(dir, { recursive: true });
  chownSync(dir, CONTAINER_UID, CONTAINER_UID);
  for (const f of ["status.json", "verify.json", "verify.md"]) rmSync(join(dir, f), { force: true });
  writeJobFile(join(dir, "prompt.md"), buildPrompt(cfg, repo, issue, phase, mode, prUrl, extra));

  if (phase === "check" && !issue.comments.some((c) => isFactoryComment(c) && c.body.includes(`${MARK}claimed`))) {
    await comment(repo, issue.number, "claimed",
      `🏭 Die Factory hat das Issue übernommen und prüft es jetzt. Den Fortschritt siehst du am Status (Label bzw. Board).`);
  }
  const status = phase === "check" ? "checking" : phase === "build" ? "working" : "accepting";
  // Testszenarien liegen außerhalb des Repos: Prüfung schreibt sie, Abnahme liest sie, der Bau sieht sie nie
  const scen = scenarioDir(cfg, repo, issue.number);
  mkdirSync(scen, { recursive: true });
  chownSync(scen, CONTAINER_UID, CONTAINER_UID);
  const scenarioMount = phase === "check" ? ["-v", `${scen}:/scenarios`] : phase === "accept" ? ["-v", `${scen}:/scenarios:ro`] : [];
  await setStage(repo, issue, status);
  await syncBoard(cfg, issue.url, status);

  const ghToken = await tokenFor("job");
  const authVar = process.env.CLAUDE_CODE_OAUTH_TOKEN ? "CLAUDE_CODE_OAUTH_TOKEN" : "ANTHROPIC_API_KEY";
  await docker(["rm", "-f", name]).catch(() => {});
  await docker([
    "run", "-d", "--name", name,
    "--label", "software-factory=1", "--label", `sf.repo=${repo}`, "--label", `sf.issue=${issue.number}`, "--label", `sf.phase=${phase}`, "--label", `sf.mode=${mode}`,
    "--label", `sf.model=${modelFor(cfg, phase)}`,
    ...agentLimits(cfg),
    "-e", `REPO=${repo}`, "-e", `ISSUE=${issue.number}`, "-e", `BRANCH=factory/${issue.number}`,
    "-e", `MODEL=${modelFor(cfg, phase)}`, "-e", `WORKFLOW=${cfg.workflow}`, "-e", `PHASE=${phase}`, "-e", `MODE=${mode}`,
    "-e", "GH_TOKEN", "-e", authVar, // Werte kommen aus der Umgebung, nicht aus der Kommandozeile
    "-v", `${dir}:/work`, ...scenarioMount,
    await imageFor(cfg, repo),
  ], { GH_TOKEN: ghToken });
  log("job:started", { repo, issue: issue.number, phase, mode, model: modelFor(cfg, phase), container: name });
}

/** Nach einem Bau-Lauf: Sind die Pflicht-Checks auf genau dem gepushten Stand grün und ist die Spec unverändert? */
async function checkBuild(repo: string, issue: number, dir: string, prUrl?: string): Promise<string | null> {
  const verify = readJobJson(join(dir, "verify.json"));
  if (!verify || verify.ok !== true || !Array.isArray(verify.results) || verify.results.length === 0) {
    return "Die Pflicht-Checks wurden nicht ausgeführt oder sind nicht grün (`factory-verify`).";
  }
  let head = "";
  try { head = (await gh(["api", `repos/${repo}/git/ref/heads/factory/${issue}`, "--jq", ".object.sha"])).trim(); } catch {}
  if (!head) return `Der Branch \`factory/${issue}\` wurde nicht gepusht.`;
  if (verify.sha !== head) return `Die Checks liefen auf \`${String(verify.sha).slice(0, 7)}\`, gepusht ist aber \`${head.slice(0, 7)}\`. Nach dem letzten Commit muss \`factory-verify\` erneut laufen.`;
  if (prUrl) {
    try {
      const files = (await gh(["pr", "diff", prUrl, "--name-only"])).split("\n");
      const spec = files.find((f) => /^features\/[^/]+\/spec\.md$/.test(f.trim()));
      if (spec) return `Der Pull Request ändert die Spec \`${spec.trim()}\`. Die Spec ist der Vertrag und darf nur vom Menschen geändert werden.`;
    } catch {}
  }
  return null;
}

/** Wertet einen beendeten Container aus und räumt ihn weg. `reason` = Grund, warum der Runner ihn beendet hat. */
async function finish(cfg: Config, c: Container, reason?: string) {
  const dir = jobDir(cfg, c.repo, c.issue);
  const status: { status?: string; step?: string; pr?: string; unresolved?: boolean } = readJobJson(join(dir, "status.json")) ?? {};
  let result: any = {};
  const tail = readJobFile(join(dir, "claude.jsonl"), 500_000) ?? "";
  try { result = JSON.parse(tail.trim().split("\n").pop() ?? ""); } catch {}

  const endStates: Record<Phase, string[]> = {
    check: ["approved", "question", "rejected", "failed"],
    build: ["accepting", "question", "failed"],
    accept: ["review", "working", "question", "failed"], // working = Rückgabe an die Entwicklung
  };
  let problem = reason ?? null;
  if (!problem && !(status.status && endStates[c.phase].includes(status.status))) problem = "Der Lauf hat kein Ergebnis gemeldet.";
  if (!problem && (c.exitCode !== 0 || result.is_error)) problem = `Claude Code wurde mit einem Fehler beendet (Exit-Code ${c.exitCode}).`;
  if (!problem && c.phase === "build" && status.status === "accepting") problem = await checkBuild(c.repo, c.issue, dir, status.pr);
  const ended = !problem;
  const metricStatus = ended ? (status.status === "review" && status.unresolved ? "unresolved" : status.status) : "failed";

  log("job:finished", {
    repo: c.repo, issue: c.issue, phase: c.phase, exitCode: c.exitCode, status: metricStatus, problem,
    minutes: result.duration_ms ? Math.round(result.duration_ms / 60000) : null,
    turns: result.num_turns ?? null, costUsd: result.total_cost_usd ?? null,
  });
  const errTail = redact(readJobFile(join(dir, "claude.err"), 1500) ?? "");
  // Kurze Zusammenfassung des Laufs dauerhaft festhalten: Grundlage für den Verbesserungs-Lauf
  try {
    const runsDir = join(cfg.dataDir, "runs");
    mkdirSync(runsDir, { recursive: true });
    writeFileSync(join(runsDir, `${new Date().toISOString().replace(/[:.]/g, "-")}__${c.repo.replace("/", "__")}__${c.issue}__${c.phase}.json`), JSON.stringify({
      repo: c.repo, issue: c.issue, phase: c.phase, mode: c.mode, exitCode: c.exitCode,
      status: metricStatus, problem, reported: status,
      result: typeof result.result === "string" ? redact(result.result.slice(0, 4000)) : null,
      turns: result.num_turns ?? null, costUsd: result.total_cost_usd ?? null, errTail,
    }, null, 2));
  } catch (e) { log("runs:error", { error: String(e) }); }
  // Dauerhaft festhalten, auch nach dem Aufräumen: Grundlage für factory-stats
  const seconds = Math.max(0, Math.round((Date.parse(c.finishedAt) - Date.parse(c.startedAt)) / 1000));
  appendFileSync(join(cfg.dataDir, "metrics.jsonl"), JSON.stringify({
    t: new Date().toISOString(), repo: c.repo, issue: c.issue, phase: c.phase, mode: c.mode,
    status: metricStatus, exitCode: c.exitCode, seconds: Number.isFinite(seconds) ? seconds : null,
    turns: result.num_turns ?? null, costUsd: result.total_cost_usd ?? null, model: c.model ?? null,
  }) + "\n");

  if (ended) {
    setState(cfg, c.repo, c.issue, {});
  } else {
    let detail = typeof result.result === "string" ? result.result.slice(-1500) : "";
    if (!detail) detail = errTail.slice(-800);
    detail = redact(detail).replace(/```/g, "'''").trim();
    const issue = JSON.parse(await gh(["issue", "view", String(c.issue), "-R", c.repo, "--json", "number,title,body,url,labels,comments"]));
    await setStage(c.repo, issue, "failed");
    await syncBoard(cfg, issue.url, "failed");
    await comment(c.repo, c.issue, `failed:${c.phase}`,
      `### ⚠️ Der Lauf wurde ohne gültiges Ergebnis beendet\n\n**Grund:** ${problem}\n\n` +
      (detail ? "Letzte Ausgabe:\n```\n" + detail + "\n```\n\n" : "") +
      `_Schreib einen Kommentar mit einem Hinweis, dann versucht die Factory es erneut._`);
  }
  await docker(["rm", "-f", c.name]).catch(() => {});
}

// ---------- Vorschau pro Pull Request (optional) ----------

const CADDYFILE = "/etc/software-factory/Caddyfile";
const PREVIEW_PORT = (slot: number) => 4000 + slot; // von außen erreichbar (mit Passwort)
const INTERNAL_PORT = (slot: number) => 5000 + slot; // nur lokal, dahinter läuft die App
const DASHBOARD_PORT = PREVIEW_PORT(0); // Slot 0 ist für das Dashboard reserviert, Vorschauen beginnen bei 1
const DASHBOARD_INTERNAL_PORT = INTERNAL_PORT(0);
let caddyHash: string | null = null;
let caddyFresh = false; // Caddy einmal pro Runner-Start neu aufsetzen (Konfiguration kann sich geändert haben)
const previewNoticePosted = new Set<string>();

type Preview = { name: string; repo: string; issue: number; sha: string; slot: number; running: boolean };

async function listPreviews(): Promise<Preview[]> {
  const names = (await docker(["ps", "-a", "--filter", "label=sf.preview=1", "--format", "{{.Names}}"])).split("\n").filter(Boolean);
  const result: Preview[] = [];
  for (const name of names) {
    const info = JSON.parse(await docker(["inspect", name]))[0];
    const l = info.Config.Labels;
    result.push({ name, repo: l["sf.repo"], issue: Number(l["sf.issue"]), sha: l["sf.sha"], slot: Number(l["sf.slot"]), running: info.State.Running });
  }
  return result;
}

export const previewLink = (cfg: Config, slot: number) =>
  cfg.preview?.domain ? `https://${cfg.preview.domain}:${PREVIEW_PORT(slot)}` : `http://${cfg.preview?.host}:${PREVIEW_PORT(slot)}`;

export function caddyConfig(cfg: Config, slots: number[], hash: string): string {
  const domain = cfg.preview?.domain;
  // Mit Domain holt Caddy selbst ein Zertifikat (Ports 80 und 443 müssen erreichbar sein). Ohne Domain nur HTTP.
  const global = domain ? `{\n  admin localhost:2019\n}` : `{\n  auto_https off\n  admin localhost:2019\n}`;
  const blocks = slots.map((slot) =>
    `${domain ? `${domain}:${PREVIEW_PORT(slot)}` : `:${PREVIEW_PORT(slot)}`} {\n  basic_auth {\n    factory ${hash}\n  }\n  reverse_proxy 127.0.0.1:${INTERNAL_PORT(slot)}\n}`);
  if (cfg.dashboard !== false) {
    blocks.unshift(`${domain ? `${domain}:${DASHBOARD_PORT}` : `:${DASHBOARD_PORT}`} {\n  basic_auth {\n    factory ${hash}\n  }\n  reverse_proxy 127.0.0.1:${DASHBOARD_INTERNAL_PORT}\n}`);
  }
  if (domain) blocks.unshift(`${domain} {\n  respond "Software Factory: Vorschauen laufen auf eigenen Ports." 200\n}`);
  return `${global}\n\n${blocks.join("\n\n")}\n`;
}

async function writeCaddy(cfg: Config, previews: Preview[]) {
  if (!cfg.preview) return;
  if (!caddyHash) caddyHash = (await docker(["run", "--rm", "caddy:2-alpine", "caddy", "hash-password", "--plaintext", cfg.preview.password])).trim();
  writeFileSync(CADDYFILE, caddyConfig(cfg, previews.map((p) => p.slot), caddyHash));
  const running = (await docker(["ps", "--filter", "name=^sf-caddy$", "--format", "{{.Names}}"])).trim();
  if (!running || !caddyFresh) {
    await docker(["rm", "-f", "sf-caddy"]).catch(() => {});
    // Zertifikate liegen im Volume sf-caddy-data und überleben Neustarts
    await docker(["run", "-d", "--name", "sf-caddy", "--network", "host", "--restart", "unless-stopped",
      "-v", `${CADDYFILE}:/etc/caddy/Caddyfile:ro`, "-v", "sf-caddy-data:/data", "caddy:2-alpine"]);
    caddyFresh = true;
  } else {
    await docker(["exec", "sf-caddy", "caddy", "reload", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]);
  }
}

const previewDir = (cfg: Config, name: string) => join(cfg.dataDir, "previews", name);

/** Startet/aktualisiert Vorschauen für offene Factory-PRs und räumt alte weg. */
async function syncPreviews(cfg: Config, repo: string, issues: Issue[]) {
  if (!cfg.preview) return;
  const max = cfg.preview.max ?? 1;
  let previews = (await listPreviews()).filter((p) => p.repo === repo);
  const wanted = new Map<number, { url: string; number: number; sha: string }>();
  for (const issue of issues.filter((i) => stageOf(i) === "review")) {
    const pr = JSON.parse(await gh(["pr", "list", "-R", repo, "--head", `factory/${issue.number}`, "--state", "open", "--json", "number,url,headRefOid"]))[0];
    if (pr) wanted.set(issue.number, { url: pr.url, number: pr.number, sha: pr.headRefOid });
  }

  let changed = !caddyFresh;
  // Weg mit Vorschauen ohne offenen PR, mit altem Stand oder abgestürzt
  for (const p of previews) {
    const w = wanted.get(p.issue);
    if (!w || w.sha !== p.sha || !p.running) {
      await docker(["rm", "-f", p.name]).catch(() => {});
      rmSync(previewDir(cfg, p.name), { recursive: true, force: true });
      log("preview:stopped", { repo, issue: p.issue, reason: !w ? "kein offener PR" : w.sha !== p.sha ? "neuer Stand" : "abgestürzt" });
      changed = true;
    }
  }
  const all = await listPreviews();
  previews = all.filter((p) => p.repo === repo);
  const usedSlots = new Set(all.map((p) => p.slot));

  for (const [issueNr, pr] of wanted) {
    if (previews.some((p) => p.issue === issueNr)) continue;
    const slot = Array.from({ length: max }, (_, i) => i + 1).find((s) => !usedSlots.has(s));
    if (!slot) { log("preview:no-slot", { repo, issue: issueNr }); continue; }
    usedSlots.add(slot);
    const name = `sf-preview-${repo.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}-${issueNr}`;
    const image = await imageFor(cfg, repo);

    // 1. Quellcode in einem kurzen Container mit GitHub-Zugang holen …
    const src = previewDir(cfg, name);
    rmSync(src, { recursive: true, force: true });
    mkdirSync(src, { recursive: true });
    chownSync(src, CONTAINER_UID, CONTAINER_UID);
    const ghToken = await tokenFor("job");
    await docker(["run", "--rm", "-e", `REPO=${repo}`, "-e", `BRANCH=factory/${issueNr}`, "-e", "GH_TOKEN",
      "-v", `${src}:/src`, "--entrypoint", "bash", image, "-c",
      `gh auth setup-git >/dev/null && gh repo clone "$REPO" /src/app -- --quiet --depth 1 --branch "$BRANCH"`], { GH_TOKEN: ghToken });

    // 2. … und die App ohne jegliche Zugangsdaten starten
    await docker(["run", "-d", "--name", name,
      "--label", "sf.preview=1", "--label", `sf.repo=${repo}`, "--label", `sf.issue=${issueNr}`,
      "--label", `sf.sha=${pr.sha}`, "--label", `sf.slot=${slot}`,
      "-p", `127.0.0.1:${INTERNAL_PORT(slot)}:3000`,
      "--memory", cfg.preview.memory ?? "1500m", "--pids-limit", "2048",
      "-v", `${src}/app:/app`, "--entrypoint", "/factory/preview.sh", image]);
    changed = true;
    const link = previewLink(cfg, slot);
    log("preview:started", { repo, issue: issueNr, pr: pr.number, url: link });

    const key = `${repo}#${pr.number}`;
    if (!previewNoticePosted.has(key)) {
      const comments = JSON.parse(await gh(["pr", "view", String(pr.number), "-R", repo, "--json", "comments"])).comments as Comment[];
      if (!comments.some((c) => isFactoryComment(c) && c.body.includes(`${MARK}preview -->`))) {
        await gh(["pr", "comment", String(pr.number), "-R", repo, "--body-file", "-"],
          `${MARK}preview -->\n### 🔍 Vorschau zum Durchklicken\n\n${link}\n\nLogin: \`factory\` · Passwort: steht in \`/etc/software-factory/config.json\` auf dem Server.\n\n_Die Vorschau braucht nach jedem neuen Stand 1–2 Minuten zum Starten. Nach Merge oder Schließen des PRs wird sie entfernt._`);
      }
      previewNoticePosted.add(key);
    }
  }
  if (changed) await writeCaddy(cfg, await listPreviews());
}

// ---------- Verbesserungs-Lauf ----------
// Wertet alle bisherigen Läufe aus und schlägt Änderungen an Playbook/Skills als PR im Factory-Repo vor.
// Auslöser: `factory-improve` (legt eine Anforderungs-Datei an) oder automatisch alle improve.everyDays Tage.
// Belegt einen Agent-Platz wie jeder andere Lauf.

async function improveRunning(cfg: Config): Promise<boolean> {
  const lines = (await docker(["ps", "-a", "--filter", "label=sf.improve=1", "--format", "{{.Names}}|{{.State}}|{{.RunningFor}}"])).trim().split("\n").filter(Boolean);
  let running = false;
  for (const line of lines) {
    const [name, state] = line.split("|");
    if (state === "running") {
      const started = JSON.parse(await docker(["inspect", name]))[0].State.StartedAt;
      if ((Date.now() - Date.parse(started)) / 60000 <= cfg.jobTimeoutMinutes) { running = true; continue; }
      log("improve:timeout", { container: name });
      await docker(["kill", name]).catch(() => {});
    }
    const out = await docker(["logs", "--tail", "5", name]).catch(() => "");
    log("improve:finished", { container: name, tail: redact(out.trim().slice(-600)) });
    await docker(["rm", "-f", name]).catch(() => {});
  }
  return running;
}

async function maybeImprove(cfg: Config, freeSlots: number) {
  if (freeSlots <= 0) return;
  const requested = join(cfg.dataDir, "improve-requested");
  const lastRun = join(cfg.dataDir, "improve-last");
  const days = cfg.improve?.everyDays;
  const due = !!days && (!existsSync(lastRun) || Date.now() - statSync(lastRun).mtimeMs > days * 86400000);
  if (!existsSync(requested) && !due) return;
  rmSync(requested, { force: true });
  if (!cfg.factoryRepo) { log("improve:error", { error: "factoryRepo fehlt in der Config" }); return; }
  writeFileSync(lastRun, new Date().toISOString());

  const work = join(cfg.dataDir, "improve-work");
  const runs = join(cfg.dataDir, "runs");
  const metrics = join(cfg.dataDir, "metrics.jsonl");
  mkdirSync(work, { recursive: true }); mkdirSync(runs, { recursive: true });
  if (!existsSync(metrics)) writeFileSync(metrics, "");
  chownSync(work, CONTAINER_UID, CONTAINER_UID);
  const ghToken = await tokenFor("improve");
  const authVar = process.env.CLAUDE_CODE_OAUTH_TOKEN ? "CLAUDE_CODE_OAUTH_TOKEN" : "ANTHROPIC_API_KEY";
  await docker(["run", "-d", "--name", "sf-improve", "--label", "sf.improve=1",
    ...agentLimits(cfg),
    "-e", `REPO=${cfg.factoryRepo}`, "-e", `MODEL=${modelFor(cfg, "improve")}`, "-e", "GH_TOKEN", "-e", authVar,
    "-v", `${work}:/work`, "-v", `${runs}:/data/runs:ro`, "-v", `${metrics}:/data/metrics.jsonl:ro`,
    "--entrypoint", "/factory/improve.sh", cfg.image], { GH_TOKEN: ghToken });
  log("improve:started", { repo: cfg.factoryRepo });
}

// ---------- Dashboard ----------
// Der Runner hält nach jeder Abfragerunde einen Schnappschuss bereit und liefert ihn mit einer kleinen Seite aus.
// Er lauscht nur auf 127.0.0.1. Von außen erreichbar ist das Dashboard nur über Caddy mit Passwort.
// Der Schnappschuss enthält keine Zugangsdaten, nur Repos, Issue-Titel, Status und Kennzahlen.

type DashIssue = { repo: string; number: number; title: string; url: string; stage: string };
export type DashboardSnapshot = {
  updatedAt: string;
  version: { commit: string; subject: string; date: string; branch: string } | null;
  runner: {
    startedAt: string; draining: string | null; updatePending: string | null; autoUpdateMinutes: number | null;
    updateCheck: UpdateCheckResult | null;
    shutdown: ShutdownInfo | null;
    battery: Battery | null;
    batteryShutdown: { percent: number; forcePercent: number; triggered: boolean };
    maxParallel: number; workflow: string; model: string; models: Config["models"]; pollSeconds: number; jobTimeoutMinutes: number;
    jobToken: string; improveToken: string; tokenWarnings: string[];
  };
  jobs: { repo: string; issue: number; title: string | null; url: string | null; phase: Phase; mode: string; model: string | null; startedAt: string; step: string | null; reported: string | null }[];
  improving: boolean;
  issues: DashIssue[];
  previews: { repo: string; issue: number; link: string; running: boolean }[];
  recent: Run[];
  stats: { tage7: Summary; gesamt: Summary };
};

// Batterie des Factory-Rechners (Laptop). Der Runner liest sie aus /sys/class/power_supply, dafür braucht er
// keine Zusatzprogramme. Ein Server ohne Batterie liefert null, das Dashboard zeigt dann nichts an.
// Kernel-Treiber melden entweder Energie (µWh, µW) oder Ladung (µAh, µA). Beide Wege führen zu denselben Werten.

export type Battery = {
  percent: number; status: "Charging" | "Discharging" | "Full" | "Not charging" | "Unknown";
  acOnline: boolean | null; minutesLeft: number | null; healthPercent: number | null; cycles: number | null;
};

export function readBattery(dir = process.env.FACTORY_POWER_SUPPLY_DIR ?? "/sys/class/power_supply"): Battery | null {
  try {
    const read = (d: string, f: string) => { try { return readFileSync(join(dir, d, f), "utf8").trim(); } catch { return null; } };
    const num = (d: string, f: string) => { const v = read(d, f); return v !== null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null; };
    const names = readdirSync(dir);
    const bat = names.find((n) => read(n, "type") === "Battery" && read(n, "scope") !== "Device");
    if (!bat) return null;
    const now = num(bat, "energy_now") ?? num(bat, "charge_now");
    const full = num(bat, "energy_full") ?? num(bat, "charge_full");
    const design = num(bat, "energy_full_design") ?? num(bat, "charge_full_design");
    const rate = Math.abs(num(bat, "power_now") ?? num(bat, "current_now") ?? 0);
    const cap = num(bat, "capacity") ?? (now !== null && full ? Math.round((now / full) * 100) : null);
    if (cap === null) return null;
    const raw = read(bat, "status");
    const status = (["Charging", "Discharging", "Full", "Not charging"] as const).find((x) => x === raw) ?? "Unknown";
    const ac = names.filter((n) => read(n, "type") === "Mains").map((n) => num(n, "online"));
    // Restzeit nur mit messbarem Verbrauch; kurz nach dem Umstecken schwankt der Wert stark
    let minutesLeft: number | null = null;
    if (rate > 0 && now !== null && full !== null) {
      if (status === "Discharging") minutesLeft = Math.round((now / rate) * 60);
      else if (status === "Charging") minutesLeft = Math.round(((full - now) / rate) * 60);
    }
    return {
      percent: Math.max(0, Math.min(100, Math.round(cap))), status,
      acOnline: ac.length ? ac.some((v) => v === 1) : null, minutesLeft,
      healthPercent: full !== null && design ? Math.round((full / design) * 100) : null,
      cycles: num(bat, "cycle_count") && num(bat, "cycle_count")! > 0 ? num(bat, "cycle_count") : null,
    };
  } catch { return null; }
}

const dash = {
  issues: new Map<string, DashIssue[]>(),
  tokenWarnings: [] as string[],
  startedAt: new Date().toISOString(),
  version: null as DashboardSnapshot["version"],
  githubRepo: null as string | null,
  snapshot: null as DashboardSnapshot | null,
};

export function buildSnapshot(cfg: Config, parts: {
  containers: Container[]; improving: boolean; draining: string | null; previews: DashboardSnapshot["previews"]; now?: Date;
}): DashboardSnapshot {
  const now = parts.now ?? new Date();
  const issues = cfg.repos.flatMap((r) => dash.issues.get(r) ?? []);
  const runs = readRuns(join(cfg.dataDir, "metrics.jsonl"));
  const pendingFile = join(cfg.dataDir, "update-pending");
  return {
    updatedAt: now.toISOString(),
    version: dash.version,
    runner: {
      startedAt: dash.startedAt, draining: parts.draining,
      updatePending: existsSync(pendingFile) ? readFileSync(pendingFile, "utf8").trim().slice(0, 7) : null,
      autoUpdateMinutes: cfg.autoUpdate?.everyMinutes ?? null,
      updateCheck: lastUpdateResult,
      shutdown: shutdownInfo(cfg),
      battery: readBattery(),
      batteryShutdown: { ...batteryLimits(cfg), triggered: batteryGuardState.started },
      maxParallel: cfg.maxParallel, workflow: cfg.workflow, model: cfg.model, models: cfg.models,
      pollSeconds: cfg.pollSeconds, jobTimeoutMinutes: cfg.jobTimeoutMinutes,
      jobToken: tokenSource("job"), improveToken: tokenSource("improve"), tokenWarnings: dash.tokenWarnings,
    },
    jobs: parts.containers.map((c) => {
      const issue = issues.find((i) => i.repo === c.repo && i.number === c.issue);
      const status = readJobJson(join(jobDir(cfg, c.repo, c.issue), "status.json")) ?? {};
      return {
        repo: c.repo, issue: c.issue, title: issue?.title ?? null, url: issue?.url ?? null, phase: c.phase, mode: c.mode,
        model: c.model ?? null, startedAt: c.startedAt,
        step: typeof status.step === "string" ? status.step : null, reported: typeof status.status === "string" ? status.status : null,
      };
    }),
    improving: parts.improving,
    issues,
    previews: parts.previews,
    recent: runs.slice(-25).reverse(),
    stats: { tage7: summarize(runs.filter((r) => now.getTime() - Date.parse(r.t) <= 7 * 86400000)), gesamt: summarize(runs) },
  };
}

async function updateDashboard(cfg: Config, containers: Container[], improving: boolean, draining: string | null) {
  if (cfg.dashboard === false) return;
  try {
    const previews = cfg.preview
      ? (await listPreviews()).map((p) => ({ repo: p.repo, issue: p.issue, link: previewLink(cfg, p.slot), running: p.running }))
      : [];
    dash.snapshot = buildSnapshot(cfg, { containers, improving, draining, previews });
  } catch (e) { log("dashboard:error", { error: String(e) }); }
}

let dashboardCfg: Config | null = null; // aktuelle Config für Aktionen aus dem Dashboard
const dashboardPage = () => join(FACTORY_DIR, "runner", "dashboard.html");
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

/**
 * Aktionen nimmt der Runner nur mit dem Header X-Factory-Action an. Eine fremde Seite kann diesen Header
 * ohne CORS-Freigabe nicht setzen, also kann sie den angemeldeten Browser nicht für die Aktion benutzen.
 * Schickt der Browser eine Herkunft (Origin) oder Sec-Fetch-Site, müssen beide auf die eigene Seite zeigen.
 * Die Seite nutzt GET: Safari schickt den Caddy-Login bei einem POST per fetch nicht mit, Caddy antwortet dann 401.
 * POST bleibt für Aufrufe per curl erlaubt.
 */
export function actionRejection(req: Request): string | null {
  if (req.method !== "GET" && req.method !== "POST") return "Methode";
  if (req.headers.get("x-factory-action") !== "1") return "Header X-Factory-Action fehlt";
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return `Sec-Fetch-Site ${site}`;
  const origin = req.headers.get("origin");
  if (!origin) return null;
  try { return new URL(origin).host === req.headers.get("host") ? null : "fremde Origin"; } catch { return "ungültige Origin"; }
}
export const actionAllowed = (req: Request) => actionRejection(req) === null;

export async function handleDashboard(req: Request, cfgNow: Config | null = dashboardCfg): Promise<Response> {
  const path = new URL(req.url).pathname;
  if (path === "/api/status" && req.method === "GET") return jsonResponse(dash.snapshot ?? { updatedAt: null });
  if (path === "/api/update-check") {
    const rejected = actionRejection(req);
    if (rejected) {
      log("dashboard:rejected", { path, reason: rejected });
      return jsonResponse({ error: `Nicht erlaubt: ${rejected}` }, 403);
    }
    const cfg = cfgNow;
    if (!cfg?.autoUpdate) return jsonResponse({ error: "Selbst-Update ist aus (Config autoUpdate fehlt)." }, 409);
    log("update:check-requested", {});
    const result = await checkForUpdate(cfg, !!dash.snapshot && (dash.snapshot.jobs.length > 0 || dash.snapshot.improving));
    if (dash.snapshot) dash.snapshot = { ...dash.snapshot, runner: { ...dash.snapshot.runner, updateCheck: result, updatePending: result.result === "ausstehend" ? result.to ?? null : dash.snapshot.runner.updatePending } };
    return jsonResponse(result);
  }
  if (path === "/api/shutdown" || path === "/api/shutdown-cancel") {
    const rejected = actionRejection(req);
    if (rejected) {
      log("dashboard:rejected", { path, reason: rejected });
      return jsonResponse({ error: `Nicht erlaubt: ${rejected}` }, 403);
    }
    if (!cfgNow) return jsonResponse({ error: "Der Runner startet gerade. Versuch es gleich noch einmal." }, 409);
    return path === "/api/shutdown" ? startShutdown(cfgNow) : cancelShutdown(cfgNow);
  }
  if (path === "/anleitungen/suche.json" && req.method === "GET") return jsonResponse(guideSections());
  if ((path === "/anleitungen" || path.startsWith("/anleitungen/")) && req.method === "GET") {
    const page = guidePage(path.slice("/anleitungen".length).replace(/^\//, "") || "anleitungen");
    return page ? new Response(page, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } })
      : new Response("Anleitung nicht gefunden", { status: 404 });
  }
  if ((path === "/" || path === "/index.html") && req.method === "GET") {
    return new Response(readFileSync(dashboardPage()), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  }
  return new Response("Nicht gefunden", { status: 404 });
}

// ---------- Herunterfahren aus dem Dashboard ----------
// Der Runner ruft scripts/factory-shutdown.sh auf, denselben Weg wie der Befehl factory-shutdown.
// Das Skript läuft per systemd-run als eigene Einheit, weil es den Runner-Dienst stoppt. Als Kindprozess des
// Runners würde systemd es dabei mit beenden. Der feste Einheitenname verhindert einen zweiten Start.

const SHUTDOWN_UNIT = "factory-shutdown";
const shutdownScript = () => join(FACTORY_DIR, "scripts", "factory-shutdown.sh");

export type ShutdownInfo = { since: string; deadline: string; log: string[] };

/**
 * Zustand des Herunterfahrens für das Dashboard: seit wann, spätestens wann aus, letzte Zeilen aus dem Log.
 * Die Zeitgrenze rechnet wie das Skript: jobTimeoutMinutes plus 15 Minuten ab dem Anlegen der drain-Datei.
 */
export function shutdownInfo(cfg: Config): ShutdownInfo | null {
  const drain = join(cfg.dataDir, "drain");
  if (!existsSync(drain)) return null;
  const since = statSync(drain).mtimeMs;
  const logFile = process.env.FACTORY_SHUTDOWN_LOG ?? "/var/log/factory-shutdown.log";
  let log: string[] = [];
  try {
    const lines = readFileSync(logFile, "utf8").trimEnd().split("\n");
    // Nur der aktuelle Durchlauf: ab der letzten Zeile „Auslaufen gestartet“
    const start = lines.findLastIndex((l) => l.includes("Auslaufen gestartet"));
    log = (start >= 0 ? lines.slice(start) : []).slice(-8).map((l) => redact(l).slice(0, 300));
  } catch { /* Log fehlt oder ist nicht lesbar: Dashboard zeigt dann nur Zeitpunkte */ }
  return {
    since: new Date(since).toISOString(),
    deadline: new Date(since + (cfg.jobTimeoutMinutes + 15) * 60_000).toISOString(),
    log,
  };
}

function setSnapshotDraining(draining: string | null) {
  if (!dash.snapshot) return;
  const cfg = dashboardCfg;
  dash.snapshot = { ...dash.snapshot, runner: { ...dash.snapshot.runner, draining, shutdown: cfg ? shutdownInfo(cfg) : null } };
}

export async function startShutdown(cfg: Config, via: "dashboard" | "battery" = "dashboard"): Promise<Response> {
  if (existsSync(join(cfg.dataDir, "drain"))) return jsonResponse({ result: "läuft bereits" });
  try {
    await run(["systemd-run", "--unit", SHUTDOWN_UNIT, "--collect", "--quiet", "/bin/bash", shutdownScript(), "--foreground"]);
  } catch (e) {
    const error = redact(String(e)).slice(0, 300);
    log("shutdown:error", { via, error });
    return jsonResponse({ error: `Herunterfahren nicht gestartet: ${error}` }, 500);
  }
  log("shutdown:requested", { via });
  setSnapshotDraining("shutdown");
  return jsonResponse({ result: "gestartet" });
}

export async function cancelShutdown(cfg: Config): Promise<Response> {
  try {
    await run(["/bin/bash", shutdownScript(), "--cancel"]);
  } catch (e) {
    const error = redact(String(e)).slice(0, 300);
    log("shutdown:error", { via: "dashboard", error });
    return jsonResponse({ error: `Abbrechen fehlgeschlagen: ${error}` }, 500);
  }
  log("shutdown:cancelled", { via: "dashboard" });
  setSnapshotDraining(existsSync(join(cfg.dataDir, "update-pending")) ? "update" : null);
  return jsonResponse({ result: "abgebrochen" });
}

// ---------- Akku-Schutz ----------
// Ein leerer Akku schaltet den Laptop hart aus. Darum fährt die Factory vorher selbst herunter, in zwei Stufen:
// 1. Unter batteryShutdownPercent: normales factory-shutdown, laufende Phasen enden zuerst.
// 2. Unter der halben Schwelle: nicht mehr warten. Das Auslaufen kann länger dauern (jobTimeoutMinutes), als der Akku reicht.
// Die Prüfung läuft in einem eigenen Takt, damit eine lange Abfragerunde sie nicht aufhält.

const BATTERY_CHECK_MS = 30_000;
export const batteryGuardState = { low: 0, critical: 0, started: false, forced: false };

export function batteryLimits(cfg: Config) {
  const percent = cfg.batteryShutdownPercent ?? 10;
  return { percent, forcePercent: Math.ceil(percent / 2) };
}

export async function batteryGuard(cfg: Config, battery = readBattery()): Promise<void> {
  const state = batteryGuardState;
  const { percent, forcePercent } = batteryLimits(cfg);
  const onBattery = !!battery && (battery.status === "Discharging" || battery.acOnline === false);
  // Netzteil dran oder Akku erholt: wieder scharf stellen
  if (!percent || !onBattery || battery!.percent >= percent) {
    Object.assign(state, { low: 0, critical: 0, started: false, forced: false });
    return;
  }
  // Zwei Messungen in Folge, damit ein einzelner Fehlwert den Rechner nicht ausschaltet
  state.low++;
  state.critical = battery!.percent < forcePercent ? state.critical + 1 : 0;

  if (state.critical >= 2 && !state.forced) {
    log("battery:poweroff", { percent: battery!.percent, limit: forcePercent });
    await run(["systemd-run", "--unit", `${SHUTDOWN_UNIT}-now`, "--collect", "--quiet", "/bin/bash", shutdownScript(), "--now"]);
    state.forced = state.started = true;
    return;
  }
  // Nur einmal auslösen: Bricht der Mensch ab, startet die erste Stufe nicht erneut
  if (state.low >= 2 && !state.started) {
    log("battery:shutdown", { percent: battery!.percent, limit: percent });
    const res = await startShutdown(cfg, "battery");
    state.started = res.ok;
  }
}

// Anleitungen: Der Runner zeigt nur diese Dateien. Die Liste schützt davor, beliebige Dateien vom Server auszuliefern.
export const GUIDES = [
  { slug: "anleitungen", file: "docs/anleitungen.md", label: "Übersicht" },
  { slug: "neues-projekt", file: "docs/neues-projekt.md", label: "Neues Projekt und Aufgaben" },
  { slug: "pocock-workflow", file: "docs/pocock-workflow.md", label: "Der Pocock-Workflow" },
  { slug: "new-project-ste", file: "docs/new-project-ste.md", label: "New project (English, STE)" },
];

/**
 * Links zwischen den Anleitungen führen auf die Hilfeseite. Links auf andere Dateien im Repo führen auf GitHub,
 * weil der Runner nur die Anleitungen ausliefert.
 */
export function guideLink(fromFile: string, href: string, githubBase: string | null): string | null {
  const [file, hash] = href.split("#");
  const target = posix.normalize(posix.join(posix.dirname(fromFile), file));
  const guide = GUIDES.find((g) => g.file === target);
  if (guide) return `/anleitungen${guide.slug === "anleitungen" ? "" : `/${guide.slug}`}${hash ? `#${hash}` : ""}`;
  if (!githubBase || target.startsWith("..")) return null;
  return `${githubBase}${target}${hash ? `#${hash}` : ""}`;
}

const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const guideUrl = (slug: string) => `/anleitungen${slug === "anleitungen" ? "" : `/${slug}`}`;

function renderGuide(guide: (typeof GUIDES)[number]) {
  const src = join(FACTORY_DIR, guide.file);
  if (!existsSync(src)) return null;
  const v = dash.version;
  const githubBase = dash.githubRepo && v ? `https://github.com/${dash.githubRepo}/blob/${v.branch}/` : null;
  return renderMarkdown(readFileSync(src, "utf8"), (href) => guideLink(guide.file, href, githubBase));
}

export type GuideSection = { guide: string; label: string; url: string; title: string; text: string };

/**
 * Suchindex für die Volltextsuche: jede Anleitung zerlegt in Abschnitte, je Überschrift einer.
 * Die Seite sucht im Browser darin. So bleibt der Runner ohne Suchlogik, und die Suche ist ohne Wartezeit.
 */
export function guideSections(): GuideSection[] {
  // Block-Elemente trennen Wörter, Inline-Elemente wie <code> nicht. Sonst stünde „software-factory ,“ im Text.
  const text = (html: string) => html.replace(/<\/?(p|li|ul|ol|td|th|tr|table|thead|tbody|pre|blockquote|h[1-6]|hr|br)\b[^>]*>/g, " ").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  return GUIDES.flatMap((guide) => {
    const r = renderGuide(guide);
    if (!r) return [];
    // Das HTML stammt aus renderMarkdown. Jede Überschrift trägt dort ein id-Attribut, das ist die Trennstelle.
    const parts = r.html.split(/(?=<h[1-6] id=")/);
    return parts.flatMap((part) => {
      const h = part.match(/^<h[1-6] id="([^"]+)">([\s\S]*?)<\/h[1-6]>/);
      const title = h ? text(h[2]) : guide.label;
      const body = text(h ? part.slice(h[0].length) : part);
      if (!body && !h) return [];
      return [{ guide: guide.slug, label: guide.label, url: `${guideUrl(guide.slug)}${h ? `#${h[1]}` : ""}`, title, text: body }];
    });
  });
}

export function guidePage(slug: string): string | null {
  const guide = GUIDES.find((g) => g.slug === slug);
  if (!guide) return null;
  const rendered = renderGuide(guide);
  if (!rendered) return null;
  const { html, title } = rendered;
  const nav = `<ul>${GUIDES.filter((g) => existsSync(join(FACTORY_DIR, g.file))).map((g) =>
    `<li><a href="/anleitungen${g.slug === "anleitungen" ? "" : `/${g.slug}`}"${g === guide ? ' class="on"' : ""}>${escHtml(g.label)}</a>${
      g === guide ? '<ul class="toc"></ul>' : ""}</li>`).join("")}</ul>`;
  const fill: Record<string, string> = { title: escHtml(title || guide.label), nav, content: html };
  return readFileSync(join(FACTORY_DIR, "runner", "anleitungen.html"), "utf8").replace(/\{\{(title|nav|content)\}\}/g, (_, k) => fill[k]);
}

async function startDashboard(cfg: Config) {
  if (cfg.dashboard === false) return;
  dash.version = await run(["git", "-C", FACTORY_DIR, "log", "-1", "--format=%h%x09%s%x09%cI"]).then(async (out) => {
    const [commit, subject, date] = out.trim().split("\t");
    const branch = (await run(["git", "-C", FACTORY_DIR, "rev-parse", "--abbrev-ref", "HEAD"])).trim();
    return { commit, subject, date, branch };
  }).catch(() => null);
  dash.githubRepo = await run(["git", "-C", FACTORY_DIR, "remote", "get-url", "origin"]).then(githubRepoOf, () => null);
  Bun.serve({ hostname: "127.0.0.1", port: DASHBOARD_INTERNAL_PORT, fetch: (req) => handleDashboard(req) });
  log("dashboard:started", { local: `http://127.0.0.1:${DASHBOARD_INTERNAL_PORT}`, public: cfg.preview ? previewLink(cfg, 0) : "nur lokal (kein preview konfiguriert)" });
}

// ---------- Hauptschleife ----------

/** Ein Lauf ging verloren (z. B. Server-Neustart): einmal automatisch neu starten, danach entscheidet der Mensch. */
async function lostJob(cfg: Config, repo: string, issue: Issue): Promise<boolean> {
  const s = getState(cfg, repo, issue.number);
  if ((s.lostRetries ?? 0) < 1) { setState(cfg, repo, issue.number, { ...s, lostRetries: (s.lostRetries ?? 0) + 1 }); return true; }
  await setStage(repo, issue, "failed");
  await syncBoard(cfg, issue.url, "failed");
  await comment(repo, issue.number, `failed:${lastFactoryMarker(issue)?.phase ?? "build"}`,
    `### ⚠️ Der Lauf ist wiederholt verloren gegangen\n\nDie Factory startet ihn nicht noch einmal automatisch, damit keine Endlosschleife entsteht.\n\n_Schreib einen Kommentar, dann versucht sie es erneut._`);
  setState(cfg, repo, issue.number, {});
  return false;
}

async function tickRepo(cfg: Config, repo: string, containers: Container[], slots: { free: number }) {
  const issues: Issue[] = (await listIssues(repo, cfg.label, "open", 100))
    // Sub-Issues (z. B. Tickets aus /to-tickets) sind Teil ihrer Spec und keine eigenen Aufgaben
    .filter((i) => !i.parent);
  issues.sort((a, b) => a.number - b.number); // älteste zuerst
  dash.issues.set(repo, issues.map((i) => ({ repo, number: i.number, title: i.title, url: i.url, stage: stageOf(i) ?? "neu" })));
  const openNumbers = new Set(issues.map((i) => i.number));

  // Label entfernt oder Issue geschlossen → laufenden Job stoppen und als beendet erfassen
  for (const c of containers.filter((c) => c.repo === repo && !openNumbers.has(c.issue))) {
    log("job:stopped", { repo, issue: c.issue, reason: "Label entfernt oder Issue geschlossen" });
    await docker(["kill", c.name]).catch(() => {});
    await docker(["rm", "-f", c.name]).catch(() => {});
    slots.free++;
  }

  // Alte Labels aus der ersten Version umstellen
  for (const issue of issues) {
    const legacy = LEGACY[stageOf(issue) ?? ""];
    if (legacy) await setStage(repo, issue, legacy);
  }

  // Review abgeschlossen: PR gemergt → Fertig
  const closed: Issue[] = await listIssues(repo, "factory:review", "closed", 20);
  for (const issue of [...closed, ...issues.filter((i) => stageOf(i) === "review")]) {
    if (await findPr(repo, issue.number, "merged")) {
      await setStage(repo, issue, "done");
      await syncBoard(cfg, issue.url, "done");
      rmSync(jobDir(cfg, repo, issue.number), { recursive: true, force: true });
      rmSync(scenarioDir(cfg, repo, issue.number), { recursive: true, force: true });
      rmSync(stateFile(cfg, repo, issue.number), { force: true });
      log("job:done", { repo, issue: issue.number });
    }
  }

  for (const issue of issues) {
    const status = stageOf(issue);
    const running = containers.find((c) => c.repo === repo && c.issue === issue.number && openNumbers.has(c.issue));
    if (running) {
      // Genauen Schritt aus dem laufenden Job aufs Board bringen
      const step = readJobJson(join(jobDir(cfg, repo, issue.number), "status.json"), 10_000)?.step || undefined;
      if (status) await syncBoard(cfg, issue.url, status, step);
      continue;
    }
    if (!status) { await setStage(repo, issue, "new"); }
    const current = stageOf(issue)!;
    await syncBoard(cfg, issue.url, current);
    if (current === "done") continue;

    // Was als Nächstes zu tun ist
    let phase: Phase | null = null;
    let mode: Mode = "new";
    let prUrl: string | undefined;
    let lost = false;
    const marker = lastFactoryMarker(issue);
    const answered = humanCommentsSinceFactory(cfg, issue).length > 0;
    if (current === "new") phase = "check";
    else if (current === "checking") { phase = "check"; mode = "retry"; lost = true; }          // Prüf-Job verloren
    else if (current === "approved") phase = "build";
    else if (current === "working") {
      phase = "build";
      mode = marker?.status === "rework" ? "rework" : "retry";                                  // Rückgabe aus der Abnahme oder Job verloren
      lost = mode === "retry";
      if (mode === "rework") prUrl = (await findPr(repo, issue.number, "open"))?.url;
    }
    else if (current === "accepting") { phase = "accept"; prUrl = (await findPr(repo, issue.number, "open"))?.url; }
    else if (answered && current === "question") { phase = (marker?.phase as Phase) ?? "check"; mode = "answer"; }
    else if (answered && current === "rejected") { phase = "check"; mode = "answer"; }
    else if (answered && current === "failed") { phase = (marker?.phase as Phase) ?? "build"; mode = "retry"; }
    else if (answered && current === "review") {
      prUrl = (await findPr(repo, issue.number, "open"))?.url;
      if (prUrl) { phase = "build"; mode = "change-request"; }
    }
    if (!phase) continue;
    // Ein gemeinsamer Platz-Pool für alle Phasen. Ohne freien Platz bleibt das Issue in seinem Status und kommt beim nächsten Durchlauf dran.
    if (slots.free <= 0) continue;
    if (lost && !(await lostJob(cfg, repo, issue))) continue;

    if (phase === "accept") {
      if (!prUrl) prUrl = (await findPr(repo, issue.number, "open"))?.url;
      const reworks = reworksSinceApproval(issue);
      const last = reworks >= cfg.maxReworks;
      await launch(cfg, repo, issue, "accept", mode, prUrl,
        `Abnahme-Runde: ${reworks + 1}${last ? " (letzte Runde: keine Rückgabe mehr. Bestanden → accepted, sonst unresolved)" : ""}`);
    } else {
      await launch(cfg, repo, issue, phase, mode, prUrl);
    }
    slots.free--;
  }

  await syncPreviews(cfg, repo, issues).catch((e) => log("preview:error", { repo, error: String(e) }));
}

// ---------- Selbst-Update ----------
// Übernommen wird nur ein Commit, der der Merge-Commit eines gemergten PRs auf genau diesem Branch ist und
// von GitHub als verifiziert gilt. Direkte Pushes (auch von Agents mit demselben Login) werden ignoriert.
// Der Runner lässt dann aus, startet scripts/self-update.sh als eigene systemd-Einheit und wird von dort neu gestartet.

const FACTORY_DIR = process.env.FACTORY_DIR ?? new URL("..", import.meta.url).pathname.replace(/\/$/, "");
let lastUpdateCheck = 0;
let lastUpdateNote = "";
let updateLaunched = "";

export type UpdateFacts = {
  branch: string; local: string; remote: string; failed: string; fastForward: boolean;
  verified: boolean; pulls: { merged_at: string | null; merge_commit_sha: string | null; base?: { ref: string }; number: number }[];
};

/** Entscheidet, ob origin/<branch> übernommen wird. Ergebnis: Ziel-Commit oder Grund für die Ablehnung. */
export function updateDecision(f: UpdateFacts): { sha: string; pr: number } | { skip: string } {
  if (f.local === f.remote) return { skip: "aktuell" };
  if (f.remote === f.failed) return { skip: "schon einmal fehlgeschlagen" };
  if (!f.fastForward) return { skip: "kein Fast-Forward (lokale Änderungen oder Force-Push)" };
  if (!f.verified) return { skip: "Commit nicht verifiziert" };
  const pr = f.pulls.find((p) => p.merged_at && p.merge_commit_sha === f.remote && p.base?.ref === f.branch);
  if (!pr) return { skip: "kein Merge-Commit eines gemergten PRs" };
  return { sha: f.remote, pr: pr.number };
}

const githubRepoOf = (url: string) => url.trim().match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/)?.[1] ?? null;

async function updateFacts(cfg: Config): Promise<UpdateFacts | null> {
  const git = (...a: string[]) => run(["git", "-C", FACTORY_DIR, ...a]);
  const branch = (await git("rev-parse", "--abbrev-ref", "HEAD")).trim();
  const repo = githubRepoOf(await git("remote", "get-url", "origin"));
  if (!repo) throw new Error("origin ist kein GitHub-Repo");
  await git("fetch", "--quiet", "origin", branch);
  const local = (await git("rev-parse", "HEAD")).trim();
  const remote = (await git("rev-parse", `origin/${branch}`)).trim();
  const failedFile = join(cfg.dataDir, "update-failed");
  const failed = existsSync(failedFile) ? readFileSync(failedFile, "utf8").trim() : "";
  if (local === remote || remote === failed) return { branch, local, remote, failed, fastForward: true, verified: false, pulls: [] };
  const fastForward = await git("merge-base", "--is-ancestor", local, remote).then(() => true, () => false);
  const commit = JSON.parse(await gh(["api", `repos/${repo}/commits/${remote}`]));
  const pulls = JSON.parse(await gh(["api", `repos/${repo}/commits/${remote}/pulls`]));
  return { branch, local, remote, failed, fastForward, verified: commit?.commit?.verification?.verified === true, pulls: Array.isArray(pulls) ? pulls : [] };
}

export async function maybeUpdate(cfg: Config, busy: boolean) {
  if (!cfg.autoUpdate) return;
  const pending = join(cfg.dataDir, "update-pending");
  if (existsSync(pending)) {
    const target = readFileSync(pending, "utf8").trim();
    // Hängt ein Update (Skript abgestürzt), arbeitet die Factory nach einer Weile mit der alten Version weiter
    if (Date.now() - statSync(pending).mtimeMs > (cfg.jobTimeoutMinutes + 60) * 60_000) {
      log("update:stale", { target });
      rmSync(pending, { force: true });
      return;
    }
    if (busy || existsSync(join(cfg.dataDir, "drain")) || updateLaunched === target) return;
    log("update:start", { target });
    await run(["systemd-run", "--unit", `factory-update-${target.slice(0, 12)}`, "--collect", "--quiet",
      "/bin/bash", join(FACTORY_DIR, "scripts", "self-update.sh"), target, cfg.dataDir, cfg.image]);
    updateLaunched = target;
    return;
  }
  if (Date.now() - lastUpdateCheck < cfg.autoUpdate.everyMinutes * 60_000) return;
  await checkForUpdate(cfg, busy);
}

export type UpdateCheckResult = {
  at: string; local: string | null; remote: string | null;
  result: "aktuell" | "ausstehend" | "übersprungen" | "fehler"; to?: string; pr?: number; reason?: string;
};
let lastUpdateResult: UpdateCheckResult | null = null;
let updateCheckRunning: Promise<UpdateCheckResult> | null = null;

/** Eine Prüfung auf eine neue Version. Läuft nie doppelt: ein zweiter Aufruf wartet auf die laufende Prüfung. */
export function checkForUpdate(cfg: Config, busy: boolean): Promise<UpdateCheckResult> {
  if (!updateCheckRunning) {
    updateCheckRunning = runUpdateCheck(cfg, busy).finally(() => { updateCheckRunning = null; });
  }
  return updateCheckRunning;
}

async function runUpdateCheck(cfg: Config, busy: boolean): Promise<UpdateCheckResult> {
  lastUpdateCheck = Date.now();
  const at = new Date().toISOString();
  const pending = join(cfg.dataDir, "update-pending");
  if (existsSync(pending)) {
    const to = readFileSync(pending, "utf8").trim().slice(0, 7);
    return (lastUpdateResult = { at, local: dash.version?.commit ?? null, remote: null, result: "ausstehend", to });
  }
  try {
    const facts = await updateFacts(cfg);
    if (!facts) return (lastUpdateResult = { at, local: null, remote: null, result: "fehler", reason: "Git-Stand nicht lesbar" });
    const base = { at, local: facts.local.slice(0, 7) || null, remote: facts.remote.slice(0, 7) || null };
    const d = updateDecision(facts);
    if ("sha" in d) {
      writeFileSync(pending, d.sha + "\n");
      log("update:pending", { from: facts.local.slice(0, 7), to: d.sha.slice(0, 7), pr: d.pr, busy });
      lastUpdateNote = "";
      return (lastUpdateResult = { ...base, result: "ausstehend", to: d.sha.slice(0, 7), pr: d.pr });
    }
    const note = `${facts.remote}:${d.skip}`;
    if (d.skip !== "aktuell" && note !== lastUpdateNote) log("update:skipped", { to: facts.remote.slice(0, 7), reason: d.skip });
    lastUpdateNote = note;
    return (lastUpdateResult = d.skip === "aktuell" ? { ...base, result: "aktuell" } : { ...base, result: "übersprungen", reason: d.skip });
  } catch (e) {
    const reason = redact(String(e)).slice(0, 300);
    log("update:error", { error: reason });
    return (lastUpdateResult = { at, local: null, remote: null, result: "fehler", reason });
  }
}

let draining = false;
async function tick(cfg: Config) {
  let containers = await listContainers();

  // 1. Beendete Container auswerten, zu lange laufende stoppen und als Fehlschlag erfassen
  for (const c of containers) {
    try {
      if (!c.running) { await finish(cfg, c); continue; }
      const minutes = (Date.now() - Date.parse(c.startedAt)) / 60000;
      if (minutes > cfg.jobTimeoutMinutes) {
        log("job:timeout", { repo: c.repo, issue: c.issue, minutes: Math.round(minutes) });
        await docker(["kill", c.name]).catch(() => {});
        await finish(cfg, { ...c, running: false, exitCode: 137, finishedAt: new Date().toISOString() },
          `Zeitlimit von ${cfg.jobTimeoutMinutes} Minuten überschritten.`);
      }
    } catch (e) {
      log("finish:error", { repo: c.repo, issue: c.issue, error: String(e) });
    }
  }
  containers = (await listContainers()).filter((c) => c.running);
  const improving = await improveRunning(cfg);

  await maybeUpdate(cfg, containers.length > 0 || improving).catch((e) => log("update:error", { error: redact(String(e)) }));

  // Auslaufen (factory-shutdown oder Update): laufende Phasen fertig auswerten, aber nichts Neues starten
  const reason = existsSync(join(cfg.dataDir, "drain")) ? "shutdown" : existsSync(join(cfg.dataDir, "update-pending")) ? "update" : null;
  if (reason) {
    if (!draining) log("runner:draining", { reason, running: containers.map((c) => `${c.repo}#${c.issue}/${c.phase}`), improving });
    draining = true;
    await updateDashboard(cfg, containers, improving, reason);
    return;
  }
  if (draining) log("runner:resumed", {});
  draining = false;
  const slots ={ free: cfg.maxParallel - containers.length - (improving ? 1 : 0) };

  // Ein fehlerhaftes Repo darf die anderen nicht blockieren
  for (const repo of cfg.repos) {
    try { await tickRepo(cfg, repo, containers, slots); }
    catch (e) { log("repo:error", { repo, error: String(e) }); }
  }

  await maybeImprove(cfg, slots.free).catch((e) => log("improve:error", { error: String(e) }));
  await updateDashboard(cfg, (await listContainers()).filter((c) => c.running), await improveRunning(cfg), null);
}

async function main() {
  const once = process.argv.includes("--once");
  let cfg = loadConfig();
  if (!process.env.CLAUDE_CODE_OAUTH_TOKEN && !process.env.ANTHROPIC_API_KEY) {
    log("config:error", { error: "Weder CLAUDE_CODE_OAUTH_TOKEN noch ANTHROPIC_API_KEY gesetzt" });
    process.exit(1);
  }
  if (process.env.CLAUDE_CODE_OAUTH_TOKEN && process.env.ANTHROPIC_API_KEY) {
    log("config:warning", { warning: "Beide Login-Arten gesetzt. Es wird nur CLAUDE_CODE_OAUTH_TOKEN an die Jobs gegeben." });
  }
  CONTAINER_UID = Number((await docker(["run", "--rm", "--entrypoint", "id", cfg.image, "-u"])).trim());
  FACTORY_LOGIN = (await gh(["api", "user", "--jq", ".login"])).trim();
  await initBoard(cfg);
  log("runner:started", {
    login: FACTORY_LOGIN, allowedUsers: cfg.allowedUsers ?? [],
    preview: cfg.preview ? previewLink(cfg, 1).replace(/:4001$/, ":4001…") : "aus",
    containerUid: CONTAINER_UID, repos: cfg.repos, maxParallel: cfg.maxParallel, model: cfg.model, workflow: cfg.workflow,
    jobToken: tokenSource("job"), improveToken: tokenSource("improve"),
  });
  dashboardCfg = cfg;
  await startDashboard(cfg).catch((e) => log("dashboard:error", { error: String(e) }));
  const guard = () => batteryGuard(dashboardCfg ?? cfg).catch((e) => log("battery:error", { error: redact(String(e)) }));
  if (!once) setInterval(guard, BATTERY_CHECK_MS);
  let tokensCheckedFor = "";
  while (true) {
    try {
      cfg = loadConfig();
      dashboardCfg = cfg;
      const key = JSON.stringify([cfg.repos, cfg.factoryRepo]);
      if (key !== tokensCheckedFor) {
        tokensCheckedFor = key;
        dash.tokenWarnings = await checkTokens(cfg);
        for (const warning of dash.tokenWarnings) log("token:warning", { warning });
      }
      await tick(cfg);
    } catch (e) {
      log("tick:error", { error: String(e) });
    }
    if (once) break;
    await Bun.sleep(cfg.pollSeconds * 1000);
  }
}

export { finish, tick, dash }; // für Tests

if ((import.meta as any).main) main();
