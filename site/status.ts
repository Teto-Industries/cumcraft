import { metrics, periods, statusCopy, worlds } from "./status-copy";

type Metric = typeof metrics[number];
type Period = typeof periods[number];
type World = typeof worlds[number];
type Reading = number | null;
type Field = Exclude<Metric, "chunks"> | World | "up";
type Series = Record<Field, Reading[]> & { start: number; step: number };
type Snapshot = {
  generated: number;
  daily: { start: number; hours: Reading[] };
  sampled: Reading;
  live: Record<Field, Reading> & { dimensions: Record<World, Reading> };
  ranges: Record<Period, Series>;
  mobs: Record<string, number>;
  groups: Partial<Record<keyof typeof t.groups, number>>;
};

const locale = document.documentElement.lang === "ru" ? "ru" : "en";
const t = statusCopy[locale];
const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
let snapshot: Snapshot;
let metric: Metric = "players";
let period: Period = "24h";
let annual = true;

function el(id: string) {
  return document.getElementById(id)!;
}

function label(value: Reading) {
  return value === null ? "—" : decimal.format(value);
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function chunks(values: Reading[]) {
  return values.every((value) => value !== null) ? sum(values) : null;
}

function span(text: string) {
  const node = document.createElement("span");
  node.textContent = text;
  return node;
}

function renderLive({ live, sampled, generated, mobs, groups }: Snapshot) {
  const now = Date.now() / 1000;
  const stale = !sampled || now - sampled > 180 || now - generated > 180;
  const slow = (live.tps ?? 20) < 19 || (live.mspt ?? 0) > 50;
  const state = stale || live.up === null ? "unknown" : !live.up ? "offline" : slow ? "degraded" : "online";
  el("health").dataset.state = state;
  el("health").textContent = t[state];
  const last = (sampled ?? generated) * 1000;
  el("checked").textContent = stale ? `${t.stale} · ${date.format(last)} ${clock.format(last)}` : `${t.updated} ${clock.format(last)}`;
  for (const key of metrics) {
    el(key).textContent = label(key === "chunks" ? chunks(worlds.map((w) => live[w])) : live[key]);
  }
  for (const world of worlds) el(world).textContent = label(live.dimensions[world]);
  const percent = live.mspt === null ? null : Math.round(100 * live.mspt / 50);
  el("cost").textContent = `${label(live.mspt)} / 50 ${t.ms}`;
  el("percent").textContent = percent === null ? "—" : `${percent}%`;
  el("used").style.width = `${Math.min(100, percent ?? 0)}%`;
  el("used").classList.toggle("over", (percent ?? 0) > 100);
  const categories = Object.entries(groups).map(([key, count]) => {
    const names: Record<string, string> = t.groups;
    return span(`${names[key]} ${label(count)}`);
  });
  el("groups").replaceChildren(...categories);
  renderCensus(mobs);
}

function renderCensus(mobs: Snapshot["mobs"]) {
  const entries = Object.entries(mobs).sort((a, b) => b[1] - a[1]);
  const list = el("mobs");
  list.textContent = entries.length ? "" : t.missing;
  for (const [type, count] of entries) {
    const row = document.createElement("div");
    const bar = document.createElement("i");
    bar.style.width = `${100 * count / entries[0][1]}%`;
    const face = document.createElement("i");
    face.className = "face";
    face.dataset.mob = type;
    const names: Record<string, string> = t.mobs;
    row.append(face, span(names[type] ?? type), bar, span(label(count)));
    list.append(row);
  }
}

// A single tab stop per visualization. Arrows inspect samples, up/down move between weekdays.
function inspect(node: HTMLElement, size: number, columns: number, describe: (i: number) => string, clear: () => void, firstWeekday?: number) {
  let index = size - 1;
  node.setAttribute("aria-valuemax", String(index));
  node.setAttribute("aria-valuemin", "0");
  function show(next: number) {
    index = Math.max(0, Math.min(size - 1, next));
    node.setAttribute("aria-valuenow", String(index));
    node.setAttribute("aria-valuetext", describe(index));
  }
  function point(event: PointerEvent) {
    const box = node.getBoundingClientRect();
    const column = Math.min(columns - 1, Math.floor((event.clientX - box.left) / box.width * columns));
    const rows = firstWeekday === undefined ? size / columns : 7;
    const row = Math.floor((event.clientY - box.top) / box.height * rows);
    show(firstWeekday === undefined ? row * columns + column : column * 7 + row - firstWeekday);
  }
  node.onpointermove = node.onpointerdown = point;
  node.onpointerleave = node.onblur = clear;
  node.onfocus = () => show(index);
  node.onkeydown = (event) => {
    const jump = firstWeekday !== undefined ? 1 : columns === size ? -1 : columns;
    const stride = firstWeekday === undefined ? 1 : 7;
    switch (event.key) {
      case "ArrowLeft": show(index - stride); break;
      case "ArrowRight": show(index + stride); break;
      case "ArrowDown": show(index + jump); break;
      case "ArrowUp": show(index - jump); break;
      case "Home": show(0); break;
      case "End": show(size - 1); break;
      default: return;
    }
    event.preventDefault();
  };
  show(index);
  if (document.activeElement !== node) clear();
}

function renderHistory() {
  const series = snapshot.ranges[period];
  const values = metric === "chunks" ? series.up.map((_, i) => chunks(worlds.map((w) => series[w][i]))) : series[metric];
  const known = values.filter((value) => value !== null);
  const peak = Math.max(0, ...known);
  const target = metric === "tps" ? 20 : metric === "mspt" ? 50 : 0;
  const average = label(sum(known) / known.length);
  const summary = metric === "players" ? `${t.peak} ${peak} · ≈${label(sum(values.slice(0, -1).filter((value) => value !== null)) * series.step / 3600)} ${t.hours}`
    : metric === "chunks" || metric === "entities" ? `${t.peak} ${label(peak)} · ${t.average} ${average}`
    : t.targets[metric];
  el("summary").textContent = known.length ? summary : t.missing;
  el("legend").hidden = metric !== "chunks";
  el("groups").hidden = metric !== "entities" || !el("groups").childElementCount;

  const graph = el("graph");
  graph.setAttribute("aria-label", t[metric]);
  const svg = graph.querySelector("svg")!;
  svg.replaceChildren();
  const interval = peak >= 1000 ? 1000 : peak >= 100 ? 100 : 4;
  const max = Math.max(4, Math.ceil(Math.max(peak, target) / interval) * interval);
  const floor = metric === "tps" && known.length && Math.min(...known) >= 16 ? 16 : 0;
  function x(i: number) { return Math.round(i / values.length * 7200) / 10; }
  function y(v: number) { return Math.round(1800 * (max - v) / (max - floor)) / 10; }
  function time(i: number) { return (series.start + i * series.step) * 1000; }

  const ticks = [0, 1, 2, 3, 4];
  const stamp = series.step >= 900 ? date : clock;
  el("scale").replaceChildren(...ticks.map((n) => span(label(max - n * (max - floor) / 4))));
  el("axis").replaceChildren(...ticks.map((n) => span(stamp.format(time(n * (values.length - 1) / 4)))));
  function path(d: string, style: string) {
    const line = document.createElementNS(svg.namespaceURI, "path");
    line.setAttribute("d", d);
    line.setAttribute("class", style);
    svg.append(line);
  }
  path(ticks.map((n) => `M0 ${n * 45}H720`).join(""), "grid");
  // Draw cumulative layers largest first. Close each run separately so missing data stays blank.
  const layers = metric === "chunks" ? [...worlds].reverse() : [null];
  for (const world of layers) {
    let line = "";
    let area = "";
    for (const [i, value] of values.entries()) {
      if (value === null) continue;
      const height = y(value);
      if (values[i - 1] == null) {
        line += `M${x(i)} ${height}`;
        area += `M${x(i)} 180`;
      }
      const step = `V${height}H${x(i + 1)}`;
      line += step;
      area += step;
      if (values[i + 1] == null) area += "V180Z";
      if (world) values[i] = value - series[world][i]!;
    }
    path(area, `area ${world ?? metric}`);
    path(line, `line ${world ?? metric}`);
  }
  if (target) path(`M0 ${y(target)}H720`, "target");
  const tip = graph.querySelector<HTMLElement>(".tip")!;
  const cursor = graph.querySelector<HTMLElement>(".cursor")!;
  inspect(graph, values.length, values.length, (i) => {
    const reading = metric === "chunks" ? worlds.map((key) => `${t[key]} ${label(series[key][i])}`).join(" · ") : `${t[metric]} ${label(values[i])}`;
    tip.textContent = `${date.format(time(i))} ${clock.format(time(i))} · ${reading}`;
    tip.hidden = cursor.hidden = false;
    const pos = (i + 0.5) / values.length;
    cursor.style.left = `${100 * pos}%`;
    tip.style.left = `${100 * pos}%`;
    tip.style.translate = `${-100 * pos}% 0`;
    return tip.textContent;
  }, () => { tip.hidden = cursor.hidden = true; });
}

function hourly(series: Series) {
  const hours = Array.from({ length: 168 }, (): number[] => []);
  series.players.forEach((value, i) => {
    if (value === null) return;
    const at = new Date((series.start + series.step * i) * 1000);
    hours[(at.getDay() + 6) % 7 * 24 + at.getHours()].push(value);
  });
  const means = hours.map((samples) => samples.length ? sum(samples) / samples.length : null);
  function when(i: number) {
    return `${t.weekdays[Math.floor(i / 24)]} ${String(i % 24).padStart(2, "0")}:00`;
  }
  return { values: means, when, offset: undefined, columns: 24 };
}

function renderActivity() {
  const heat = el("heat");
  const months = el("months");
  const unit = annual ? t.hours : t.meanPlayers;
  el("activity-grid").classList.toggle("calendar", annual);
  el("window").textContent = annual ? t.year : [t.month, t.local].join(" · ");
  heat.setAttribute("aria-label", unit);
  months.hidden = !annual;

  const { values, when, offset, columns } = annual ? calendar(snapshot.daily) : hourly(snapshot.ranges["30d"]);
  const peak = Math.max(0, ...values.filter((value) => value !== null));
  heat.replaceChildren(...values.map((value, i) => {
    const block = document.createElement("i");
    if (i === 0 && offset !== undefined) block.style.gridRowStart = String(offset + 1);
    if (value !== null) block.dataset.level = String(value ? Math.ceil(4 * value / peak) : 0);
    return block;
  }));
  inspect(heat, values.length, columns, (i) => {
    heat.querySelector(".active")?.classList.remove("active");
    heat.children[i].classList.add("active");
    const reading = values[i] === null ? t.missing : unit + ": " + label(values[i]);
    return el("busy").textContent = when(i) + " · " + reading;
  }, () => {
    heat.querySelector(".active")?.classList.remove("active");
    el("busy").textContent = peak ? t.busiest + ": " + when(values.indexOf(peak)) : unit;
  }, offset);
}

function calendar({ start, hours }: Snapshot["daily"]) {
  const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  function at(i: number) { return new Date((start + i * 86400) * 1000); }
  function when(i: number) { return day.format(at(i)); }
  const offset = at(0).getUTCDay();
  const months = el("months");
  months.replaceChildren();
  for (let i = 0; i < hours.length; i++) {
    const stamp = at(i);
    if (stamp.getUTCDate() !== 1) continue;
    const week = Math.floor((i + offset) / 7);
    if (week > 50) continue;
    const name = span(month.format(stamp).replace(/\.$/, ""));
    name.style.gridColumnStart = String(week + 1);
    months.append(name);
  }
  return { values: hours, when, offset, columns: 53 };
}

function renderAvailability(series: Series) {
  const checks = series.up.slice(-30 * 24);
  const known = checks.filter((v) => v !== null);
  el("success").textContent = known.length ? `${label(100 * sum(known) / known.length)}% ${t.checks}` : t.missing;
  const days = Array.from({ length: 30 }, (_, i) => checks.slice(i * 24, (i + 1) * 24));
  const bar = el("uptime");
  bar.replaceChildren(...days.map((day) => {
    const block = document.createElement("i");
    block.classList.toggle("down", day.includes(0));
    block.classList.toggle("gap", day.includes(null));
    if (day.every((v) => v === null)) block.classList.add("empty");
    return block;
  }));
  inspect(bar, days.length, days.length, (i) => {
    bar.querySelector(".active")?.classList.remove("active");
    bar.children[i].classList.add("active");
    const end = series.start + series.step * (series.up.length - 1 - (29 - i) * 24);
    const recorded = days[i].filter((v) => v !== null);
    return el("day").textContent = `${date.format(end * 1000)} · ${recorded.length ? `${sum(recorded)}/${recorded.length}` : t.missing}`;
  }, () => {
    bar.querySelector(".active")?.classList.remove("active");
    el("day").textContent = checks.includes(null) ? t.gaps : "";
  });
}

function select<T extends string>(group: string, options: readonly T[], apply: (key: T) => void) {
  const buttons = document.querySelectorAll<HTMLButtonElement>(`${group} button`);
  for (const [index, button] of buttons.entries()) {
    button.onclick = () => {
      for (const option of buttons) option.setAttribute("aria-pressed", String(option === button));
      apply(options[index]);
    };
  }
}

async function refresh() {
  try {
    const response = await fetch(el("main").dataset.source!, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(String(response.status));
    const data: Snapshot = await response.json();
    if (data.daily?.hours.length !== 365 || !data.live?.dimensions || !data.mobs || !data.groups || !Number.isFinite(data.generated)
      || !periods.every((key) => data.ranges?.[key]?.up.length)) {
      throw new Error("Invalid snapshot");
    }
    snapshot = data;
    renderLive(snapshot);
    renderHistory();
    renderActivity();
    renderAvailability(snapshot.ranges["30d"]);
    el("snapshot").hidden = false;
  } catch (error) {
    console.warn(error);
    el("health").dataset.state = "unknown";
    el("health").textContent = el("snapshot").hidden ? t.failed : t.stale;
  }
}

select(".metrics", metrics, (key) => { metric = key; renderHistory(); });
select(".periods", periods, (key) => { period = key; renderHistory(); });
select(".activity-switch", ["hours", "days"], (key) => { annual = key === "days"; renderActivity(); });
refresh();
setInterval(refresh, 60_000);
