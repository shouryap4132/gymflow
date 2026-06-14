/* ===================== Workout Plan ===================== */
const PLAN = [
  {
    id: "chest-tri", name: "Chest & Triceps", short: "Chest & Tri",
    exercises: [
      { name: "Chest Press Machine", sets: 4, reps: "8–12", rest: 90 },
      { name: "Incline Chest Press", sets: 3, reps: "8–12", rest: 90 },
      { name: "Pec Deck (Chest Fly)", sets: 3, reps: "10–15", rest: 75 },
      { name: "Cable Crossover", sets: 3, reps: "12–15", rest: 75 },
      { name: "Tricep Pushdown (Cable)", sets: 4, reps: "10–15", rest: 60 },
      { name: "Overhead Tricep Extension", sets: 3, reps: "10–12", rest: 60 },
      { name: "Assisted Dip Machine", sets: 3, reps: "8–12", rest: 90 },
    ],
  },
  {
    id: "back-bi", name: "Back & Biceps", short: "Back & Bi",
    exercises: [
      { name: "Lat Pulldown", sets: 4, reps: "8–12", rest: 90 },
      { name: "Seated Cable Row", sets: 4, reps: "8–12", rest: 90 },
      { name: "Assisted Pull-Up Machine", sets: 3, reps: "8–12", rest: 90 },
      { name: "Back Extension", sets: 3, reps: "12–15", rest: 60 },
      { name: "Bicep Curl Machine", sets: 4, reps: "10–12", rest: 60 },
      { name: "Cable Bicep Curl", sets: 3, reps: "10–15", rest: 60 },
      { name: "Preacher Curl Machine", sets: 3, reps: "10–12", rest: 60 },
    ],
  },
  {
    id: "shoulders-abs", name: "Shoulders & Abs", short: "Shldrs & Abs",
    exercises: [
      { name: "Shoulder Press Machine", sets: 4, reps: "8–12", rest: 90 },
      { name: "Lateral Raise (Machine/Cable)", sets: 4, reps: "12–15", rest: 60 },
      { name: "Reverse Pec Deck (Rear Delt)", sets: 3, reps: "12–15", rest: 60 },
      { name: "Cable Face Pull", sets: 3, reps: "12–15", rest: 60 },
      { name: "Ab Crunch Machine", sets: 4, reps: "15–20", rest: 45 },
      { name: "Captain's Chair Leg Raise", sets: 3, reps: "12–15", rest: 45 },
      { name: "Cable Woodchopper", sets: 3, reps: "12–15 / side", rest: 45 },
    ],
  },
];

const CFG = window.GYMFLOW_CONFIG || {};
const UNIT = CFG.UNIT || "kg";

/* ===================== Supabase ===================== */
let sb = null;
const syncPill = document.getElementById("syncPill");
function setSync(state) {
  syncPill.classList.remove("ok", "err");
  if (state === "ok") syncPill.classList.add("ok");
  if (state === "err") syncPill.classList.add("err");
}
if (CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase) {
  try { sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY); setSync("ok"); }
  catch (e) { setSync("err"); }
}

/* ===================== Local State ===================== */
const STORE_KEY = "gymflow.v2";
let state = loadState();

function loadState() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) {}
  const today = new Date().toDateString();
  if (s.progressDate !== today) { s.progress = {}; s.progressDate = today; }
  return {
    activeDay: s.activeDay || PLAN[0].id,
    progress: s.progress || {},
    restOverrides: s.restOverrides || {},
    lastWeights: s.lastWeights || {},   // "dayId|exercise" -> number
    progressDate: s.progressDate,
  };
}
function saveState() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }

const key = (d, i) => `${d}|${i}`;
const wkey = (d, name) => `${d}|${name}`;
const getRest = (d, i, def) => state.restOverrides[key(d, i)] ?? def;
const getDone = (d, i) => state.progress[key(d, i)] || 0;
const getLastWeight = (d, name) => state.lastWeights[wkey(d, name)];

/* ===================== Elements ===================== */
const tabsEl = document.getElementById("dayTabs");
const listEl = document.getElementById("exerciseList");
const ringFg = document.getElementById("ringFg");
const RING_LEN = 2 * Math.PI * 52;
ringFg.style.strokeDasharray = RING_LEN;

document.getElementById("todayLabel").textContent =
  new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

/* ===================== Render: Train ===================== */
function renderTabs() {
  tabsEl.innerHTML = "";
  PLAN.forEach((day) => {
    const b = document.createElement("button");
    b.className = "day-tab" + (day.id === state.activeDay ? " active" : "");
    b.textContent = day.short;
    b.onclick = () => { state.activeDay = day.id; saveState(); renderTrain(); };
    tabsEl.appendChild(b);
  });
}

function renderSummary(day) {
  const total = day.exercises.reduce((a, e) => a + e.sets, 0);
  const done = day.exercises.reduce((a, e, i) => a + Math.min(getDone(day.id, i), e.sets), 0);
  const pct = total ? Math.round((done / total) * 100) : 0;
  document.getElementById("summaryDay").textContent = day.name;
  document.getElementById("summarySub").textContent = `${done} of ${total} sets done`;
  document.getElementById("ringPct").textContent = pct + "%";
  ringFg.style.strokeDashoffset = RING_LEN * (1 - pct / 100);
}

function renderList(day) {
  listEl.innerHTML = "";
  day.exercises.forEach((ex, idx) => {
    const done = getDone(day.id, idx);
    const rest = getRest(day.id, idx, ex.rest);
    const complete = done >= ex.sets;
    const last = getLastWeight(day.id, ex.name);
    const startW = last != null ? last : 20;

    const dots = Array.from({ length: ex.sets }, (_, i) =>
      `<div class="dot ${i < done ? "filled" : ""}">${i + 1}</div>`).join("");

    const card = document.createElement("div");
    card.className = "card" + (complete ? " done" : "");
    card.innerHTML = `
      <div class="card-top">
        <div>
          <p class="ex-name">${ex.name}</p>
          <div class="ex-sub">
            <span>${ex.sets} × ${ex.reps}</span>
            <span class="sep">·</span>
            <button class="rest-edit" data-edit="${idx}">⏱ ${rest}s</button>
          </div>
        </div>
      </div>
      <div class="set-dots">${dots}</div>
      ${last != null ? `<p class="last-weight">Last: <b>${last} ${UNIT}</b></p>` : ""}
      <div class="log-row">
        <div class="weight-stepper">
          <button class="step-btn" data-dw="-2.5" data-i="${idx}">−</button>
          <input class="weight-input" id="w-${idx}" type="number" inputmode="decimal" step="2.5" value="${startW}" />
          <button class="step-btn" data-dw="2.5" data-i="${idx}">+</button>
          <span class="weight-unit">${UNIT}</span>
        </div>
        <button class="log-btn ${complete ? "complete" : ""}" data-log="${idx}">
          ${complete ? "✓ Done" : `Log set ${done + 1}`}
        </button>
        ${done > 0 ? `<button class="undo-btn" data-undo="${idx}">↩</button>` : ""}
      </div>`;
    listEl.appendChild(card);
  });

  listEl.querySelectorAll("[data-log]").forEach((b) => b.onclick = () => logSet(day.id, +b.dataset.log));
  listEl.querySelectorAll("[data-undo]").forEach((b) => b.onclick = () => undoSet(day.id, +b.dataset.undo));
  listEl.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => editRest(day.id, +b.dataset.edit));
  listEl.querySelectorAll("[data-dw]").forEach((b) => b.onclick = () => {
    const inp = document.getElementById("w-" + b.dataset.i);
    const v = Math.max(0, (parseFloat(inp.value) || 0) + parseFloat(b.dataset.dw));
    inp.value = Number.isInteger(v) ? v : v.toFixed(1);
  });
}

function renderTrain() {
  const day = PLAN.find((d) => d.id === state.activeDay);
  renderTabs();
  renderSummary(day);
  renderList(day);
}

/* ===================== Actions ===================== */
function logSet(dayId, idx) {
  const day = PLAN.find((d) => d.id === dayId);
  const ex = day.exercises[idx];
  const done = getDone(dayId, idx);
  if (done >= ex.sets) { toast("Already complete 💪"); return; }

  const weight = parseFloat(document.getElementById("w-" + idx).value) || 0;
  const setNo = done + 1;

  state.progress[key(dayId, idx)] = setNo;
  state.lastWeights[wkey(dayId, ex.name)] = weight;
  saveState();

  saveLog({ day_id: dayId, exercise: ex.name, set_number: setNo, weight, reps_target: ex.reps });

  renderSummary(day);
  renderList(day);

  if (setNo < ex.sets) startRest(getRest(dayId, idx, ex.rest), ex.name);
  else { toast(`${ex.name} done! 🔥`); if (navigator.vibrate) navigator.vibrate(60); }
}

function undoSet(dayId, idx) {
  const cur = getDone(dayId, idx);
  if (cur > 0) { state.progress[key(dayId, idx)] = cur - 1; saveState(); renderTrain(); }
}

function editRest(dayId, idx) {
  const ex = PLAN.find((d) => d.id === dayId).exercises[idx];
  const v = prompt(`Rest for ${ex.name} (seconds):`, getRest(dayId, idx, ex.rest));
  if (v === null) return;
  const n = parseInt(v, 10);
  if (!isNaN(n) && n > 0) { state.restOverrides[key(dayId, idx)] = n; saveState(); renderTrain(); }
}

document.getElementById("resetDayBtn").onclick = () => {
  const day = PLAN.find((d) => d.id === state.activeDay);
  if (!confirm("Reset today's completed sets?")) return;
  day.exercises.forEach((_, i) => delete state.progress[key(day.id, i)]);
  saveState(); renderTrain(); toast("Progress reset");
};

/* ===================== Supabase logging ===================== */
async function saveLog(row) {
  if (!sb) return;
  try {
    const { error } = await sb.from("workout_logs").insert({
      day_id: row.day_id, exercise: row.exercise,
      set_number: row.set_number, weight: row.weight,
      reps_target: row.reps_target,
      performed_on: new Date().toISOString().slice(0, 10),
    });
    if (error) throw error;
    setSync("ok");
  } catch (e) { setSync("err"); queueLog(row); }
}

function queueLog(row) {
  const q = JSON.parse(localStorage.getItem("gymflow.queue") || "[]");
  q.push({ ...row, performed_on: new Date().toISOString().slice(0, 10) });
  localStorage.setItem("gymflow.queue", JSON.stringify(q));
}
async function flushQueue() {
  if (!sb) return;
  let q = JSON.parse(localStorage.getItem("gymflow.queue") || "[]");
  if (!q.length) return;
  try {
    const { error } = await sb.from("workout_logs").insert(q);
    if (error) throw error;
    localStorage.removeItem("gymflow.queue");
    setSync("ok");
  } catch (e) { setSync("err"); }
}

/* ===================== Stats ===================== */
async function renderStats() {
  const el = document.getElementById("statsContent");
  if (!sb) {
    el.innerHTML = `<p class="muted empty-note">Connect Supabase to track weight history across sessions.</p>`;
    return;
  }
  el.innerHTML = `<p class="muted empty-note">Loading…</p>`;
  try {
    const { data, error } = await sb
      .from("workout_logs")
      .select("exercise, weight, set_number, performed_on")
      .order("performed_on", { ascending: false })
      .limit(500);
    if (error) throw error;
    if (!data || !data.length) {
      el.innerHTML = `<p class="muted empty-note">Log some sets to see your history here.</p>`;
      return;
    }
    // group by exercise -> by date (max weight that day)
    const byEx = {};
    data.forEach((r) => {
      (byEx[r.exercise] = byEx[r.exercise] || {});
      const d = byEx[r.exercise][r.performed_on] || { top: 0, sets: 0 };
      d.top = Math.max(d.top, r.weight || 0);
      d.sets += 1;
      byEx[r.exercise][r.performed_on] = d;
    });
    el.innerHTML = "";
    Object.keys(byEx).sort().forEach((ex) => {
      const days = byEx[ex];
      const pr = Math.max(...Object.values(days).map((d) => d.top));
      const rows = Object.keys(days).sort().reverse().slice(0, 6).map((date) => {
        const d = days[date];
        const dl = new Date(date + "T00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
        return `<div class="stat-row"><span class="date">${dl}</span><span class="sets">${d.top} ${UNIT} · ${d.sets} sets</span></div>`;
      }).join("");
      const g = document.createElement("div");
      g.className = "stat-group";
      g.innerHTML = `<h3>${ex}</h3><p class="pr">PR ${pr} ${UNIT}</p><div class="stat-rows">${rows}</div>`;
      el.appendChild(g);
    });
  } catch (e) {
    el.innerHTML = `<p class="muted empty-note">Couldn't load history. Check your connection.</p>`;
  }
}

/* ===================== Navigation ===================== */
document.querySelectorAll(".nav-item").forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
    b.classList.add("active");
    const v = b.dataset.view;
    document.getElementById("view-train").classList.toggle("hidden", v !== "train");
    document.getElementById("view-stats").classList.toggle("hidden", v !== "stats");
    if (v === "stats") renderStats();
  };
});

/* ===================== Rest Timer ===================== */
const restBar = document.getElementById("restBar");
const restTimeEl = document.getElementById("restTime");
const restLabelEl = document.getElementById("restLabel");
const restToggleBtn = document.getElementById("restToggle");
let timer = { remaining: 0, total: 0, running: false, endAt: 0, raf: null };

function fmt(s) {
  s = Math.max(0, Math.ceil(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
function paint() { restTimeEl.textContent = fmt(timer.remaining); }

function startRest(seconds, label) {
  restBar.classList.remove("hidden");
  timer.total = seconds; timer.remaining = seconds;
  timer.endAt = Date.now() + seconds * 1000; timer.running = true;
  restBar.classList.add("running"); restBar.classList.remove("finished");
  restLabelEl.textContent = label ? label : "Rest";
  restToggleBtn.textContent = "Pause";
  tick();
}
function tick() {
  cancelAnimationFrame(timer.raf);
  const loop = () => {
    if (!timer.running) return;
    timer.remaining = (timer.endAt - Date.now()) / 1000;
    if (timer.remaining <= 0) { timer.remaining = 0; paint(); finishRest(); return; }
    paint(); timer.raf = requestAnimationFrame(loop);
  };
  loop();
}
function finishRest() {
  timer.running = false;
  restBar.classList.remove("running"); restBar.classList.add("finished");
  restToggleBtn.textContent = "Start"; restLabelEl.textContent = "Go!";
  beep(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  notify("Rest complete 💪", "Time for your next set!");
}
function toggleRest() {
  if (timer.running) {
    timer.running = false; cancelAnimationFrame(timer.raf);
    restBar.classList.remove("running"); restToggleBtn.textContent = "Resume";
  } else {
    const s = timer.remaining > 0 ? timer.remaining : timer.total || 60;
    timer.endAt = Date.now() + s * 1000; timer.running = true;
    restBar.classList.add("running"); restBar.classList.remove("finished");
    restToggleBtn.textContent = "Pause"; tick();
  }
}
function adjust(delta) {
  const base = timer.remaining > 0 ? timer.remaining : timer.total;
  const next = Math.max(0, base + delta);
  timer.remaining = next; timer.total = Math.max(timer.total, next);
  if (timer.running) timer.endAt = Date.now() + next * 1000;
  paint();
}
function stopRest() {
  timer.running = false; cancelAnimationFrame(timer.raf);
  timer.remaining = 0; timer.total = 0;
  restBar.classList.add("hidden"); restBar.classList.remove("running", "finished");
}
document.getElementById("restToggle").onclick = toggleRest;
document.getElementById("restPlus").onclick = () => adjust(15);
document.getElementById("restMinus").onclick = () => adjust(-15);
document.getElementById("restStop").onclick = stopRest;
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && timer.running) {
    timer.remaining = (timer.endAt - Date.now()) / 1000;
    if (timer.remaining <= 0) { timer.remaining = 0; paint(); finishRest(); } else paint();
  }
});

/* ===================== Sound / Notify ===================== */
let actx;
function beep() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const now = actx.currentTime;
    [0, 0.18, 0.36].forEach((t) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = "sine"; o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, now + t);
      g.gain.exponentialRampToValueAtTime(0.4, now + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.15);
      o.connect(g).connect(actx.destination); o.start(now + t); o.stop(now + t + 0.16);
    });
  } catch (e) {}
}
function notify(title, body) {
  if ("Notification" in window && Notification.permission === "granted")
    new Notification(title, { body, icon: "icons/icon-192.png" });
}
document.body.addEventListener("click", function once() {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); } catch (e) {}
  if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
  document.body.removeEventListener("click", once);
}, { once: true });

/* ===================== Toast ===================== */
let toastT;
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg; el.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 1800);
}

/* ===================== Init ===================== */
renderTrain();
paint();
flushQueue();
window.addEventListener("online", flushQueue);
if ("serviceWorker" in navigator)
  window.addEventListener("load", () => navigator.serviceWorker.register("service-worker.js").catch(() => {}));
