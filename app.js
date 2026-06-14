/* ===================== Workout Data ===================== */
const DEFAULT_PLAN = [
  {
    id: "chest-tri",
    name: "Chest & Triceps",
    short: "Chest & Tri",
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
    id: "back-bi",
    name: "Back & Biceps",
    short: "Back & Bi",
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
    id: "shoulders-abs",
    name: "Shoulders & Abs",
    short: "Shoulders & Abs",
    exercises: [
      { name: "Shoulder Press Machine", sets: 4, reps: "8–12", rest: 90 },
      { name: "Lateral Raise (Machine/Cable)", sets: 4, reps: "12–15", rest: 60 },
      { name: "Reverse Pec Deck (Rear Delt)", sets: 3, reps: "12–15", rest: 60 },
      { name: "Cable Face Pull", sets: 3, reps: "12–15", rest: 60 },
      { name: "Ab Crunch Machine", sets: 4, reps: "15–20", rest: 45 },
      { name: "Hanging / Captain's Chair Leg Raise", sets: 3, reps: "12–15", rest: 45 },
      { name: "Cable Woodchopper", sets: 3, reps: "12–15 / side", rest: 45 },
    ],
  },
];

/* ===================== State ===================== */
const STORE_KEY = "gymflow.v1";
let state = loadState();

function loadState() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) {}
  // Reset per-day progress if it's a new calendar day
  const today = new Date().toDateString();
  if (saved.progressDate !== today) {
    saved.progress = {};
    saved.progressDate = today;
  }
  return {
    activeDay: saved.activeDay || DEFAULT_PLAN[0].id,
    progress: saved.progress || {},          // { "dayId|exerciseIdx": completedSets }
    restOverrides: saved.restOverrides || {}, // { "dayId|exerciseIdx": seconds }
    progressDate: saved.progressDate,
  };
}

function saveState() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

const keyOf = (dayId, idx) => `${dayId}|${idx}`;
const getRest = (dayId, idx, def) => state.restOverrides[keyOf(dayId, idx)] ?? def;
const getDone = (dayId, idx) => state.progress[keyOf(dayId, idx)] || 0;

/* ===================== Rendering ===================== */
const tabsEl = document.getElementById("dayTabs");
const listEl = document.getElementById("exerciseList");

function renderTabs() {
  tabsEl.innerHTML = "";
  DEFAULT_PLAN.forEach((day) => {
    const btn = document.createElement("button");
    btn.className = "day-tab" + (day.id === state.activeDay ? " active" : "");
    btn.textContent = day.short;
    btn.onclick = () => { state.activeDay = day.id; saveState(); render(); };
    tabsEl.appendChild(btn);
  });
}

function renderList() {
  const day = DEFAULT_PLAN.find((d) => d.id === state.activeDay);
  listEl.innerHTML = "";

  const title = document.createElement("div");
  title.className = "day-title";
  title.textContent = day.name + " Day";
  listEl.appendChild(title);

  day.exercises.forEach((ex, idx) => {
    const done = getDone(day.id, idx);
    const rest = getRest(day.id, idx, ex.rest);
    const complete = done >= ex.sets;

    const card = document.createElement("div");
    card.className = "card" + (complete ? " done" : "");

    const dots = Array.from({ length: ex.sets }, (_, i) =>
      `<div class="dot ${i < done ? "filled" : ""}">${i + 1}</div>`
    ).join("");

    card.innerHTML = `
      <div class="card-top">
        <div>
          <p class="ex-name">${ex.name}</p>
          <div class="ex-meta">
            <span>${ex.sets} sets · ${ex.reps} reps</span>
            <button class="rest-edit" data-edit="${idx}">⏱ ${rest}s rest</button>
          </div>
        </div>
      </div>
      <div class="set-dots">${dots}</div>
      <div class="card-actions">
        <button class="log-btn ${complete ? "complete" : ""}" data-log="${idx}">
          ${complete ? "✓ All sets done" : `Log set ${done + 1} & rest`}
        </button>
        ${done > 0 ? `<button class="undo-btn" data-undo="${idx}">Undo</button>` : ""}
      </div>
    `;
    listEl.appendChild(card);
  });

  // Wire up buttons
  listEl.querySelectorAll("[data-log]").forEach((b) =>
    b.onclick = () => logSet(day.id, +b.dataset.log));
  listEl.querySelectorAll("[data-undo]").forEach((b) =>
    b.onclick = () => undoSet(day.id, +b.dataset.undo));
  listEl.querySelectorAll("[data-edit]").forEach((b) =>
    b.onclick = () => editRest(day.id, +b.dataset.edit));
}

function render() {
  renderTabs();
  renderList();
}

/* ===================== Set logging ===================== */
function logSet(dayId, idx) {
  const day = DEFAULT_PLAN.find((d) => d.id === dayId);
  const ex = day.exercises[idx];
  const done = getDone(dayId, idx);
  if (done >= ex.sets) { toast("Exercise already complete 💪"); return; }

  state.progress[keyOf(dayId, idx)] = done + 1;
  saveState();
  renderList();

  // Auto-start rest timer unless that was the final set
  if (done + 1 < ex.sets) {
    startRest(getRest(dayId, idx, ex.rest), ex.name);
  } else {
    toast(`${ex.name} complete! 🔥`);
    if (navigator.vibrate) navigator.vibrate(60);
  }
}

function undoSet(dayId, idx) {
  const cur = getDone(dayId, idx);
  if (cur > 0) {
    state.progress[keyOf(dayId, idx)] = cur - 1;
    saveState();
    renderList();
  }
}

function editRest(dayId, idx) {
  const day = DEFAULT_PLAN.find((d) => d.id === dayId);
  const ex = day.exercises[idx];
  const cur = getRest(dayId, idx, ex.rest);
  const val = prompt(`Rest time for ${ex.name} (seconds):`, cur);
  if (val === null) return;
  const n = parseInt(val, 10);
  if (!isNaN(n) && n > 0) {
    state.restOverrides[keyOf(dayId, idx)] = n;
    saveState();
    renderList();
  }
}

function resetDay() {
  if (!confirm("Reset all completed sets for the current view?")) return;
  const day = DEFAULT_PLAN.find((d) => d.id === state.activeDay);
  day.exercises.forEach((_, idx) => delete state.progress[keyOf(day.id, idx)]);
  saveState();
  renderList();
  toast("Progress reset");
}
document.getElementById("resetDayBtn").onclick = resetDay;

/* ===================== Rest Timer ===================== */
const restBar = document.getElementById("restBar");
const restTimeEl = document.getElementById("restTime");
const restLabelEl = document.getElementById("restLabel");
const restToggleBtn = document.getElementById("restToggle");

let timer = { remaining: 0, total: 0, running: false, endAt: 0, raf: null };

function fmt(s) {
  s = Math.max(0, Math.ceil(s));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

function paintTimer() {
  restTimeEl.textContent = fmt(timer.remaining);
}

function startRest(seconds, label) {
  timer.total = seconds;
  timer.remaining = seconds;
  timer.endAt = Date.now() + seconds * 1000;
  timer.running = true;
  restBar.classList.add("running");
  restBar.classList.remove("finished");
  restLabelEl.textContent = label ? `Rest · ${label}` : "Rest Timer";
  restToggleBtn.textContent = "Pause";
  tick();
}

function tick() {
  cancelAnimationFrame(timer.raf);
  const loop = () => {
    if (!timer.running) return;
    timer.remaining = (timer.endAt - Date.now()) / 1000;
    if (timer.remaining <= 0) {
      timer.remaining = 0;
      paintTimer();
      finishRest();
      return;
    }
    paintTimer();
    timer.raf = requestAnimationFrame(loop);
  };
  loop();
}

function finishRest() {
  timer.running = false;
  restBar.classList.remove("running");
  restBar.classList.add("finished");
  restToggleBtn.textContent = "Start";
  restLabelEl.textContent = "Rest done — go!";
  beep();
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  notify("Rest complete 💪", "Time for your next set!");
}

function toggleRest() {
  if (timer.running) {
    // pause
    timer.running = false;
    cancelAnimationFrame(timer.raf);
    restBar.classList.remove("running");
    restToggleBtn.textContent = "Resume";
  } else {
    // start/resume
    const secs = timer.remaining > 0 ? timer.remaining : timer.total || 60;
    timer.endAt = Date.now() + secs * 1000;
    timer.running = true;
    restBar.classList.add("running");
    restBar.classList.remove("finished");
    restToggleBtn.textContent = "Pause";
    tick();
  }
}

function adjustRest(delta) {
  const base = timer.remaining > 0 ? timer.remaining : timer.total;
  let next = Math.max(0, base + delta);
  timer.remaining = next;
  timer.total = Math.max(timer.total, next);
  if (timer.running) timer.endAt = Date.now() + next * 1000;
  paintTimer();
}

function stopRest() {
  timer.running = false;
  cancelAnimationFrame(timer.raf);
  timer.remaining = 0;
  timer.total = 0;
  restBar.classList.remove("running", "finished");
  restToggleBtn.textContent = "Start";
  restLabelEl.textContent = "Rest Timer";
  paintTimer();
}

document.getElementById("restToggle").onclick = toggleRest;
document.getElementById("restPlus").onclick = () => adjustRest(15);
document.getElementById("restMinus").onclick = () => adjustRest(-15);
document.getElementById("restStop").onclick = stopRest;

// Recompute on tab refocus so background time counts correctly
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && timer.running) {
    timer.remaining = (timer.endAt - Date.now()) / 1000;
    if (timer.remaining <= 0) { timer.remaining = 0; paintTimer(); finishRest(); }
    else paintTimer();
  }
});

/* ===================== Sound & Notifications ===================== */
let audioCtx;
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    [0, 0.18, 0.36].forEach((t) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.frequency.value = 880;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.0001, now + t);
      gain.gain.exponentialRampToValueAtTime(0.4, now + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.15);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(now + t);
      osc.stop(now + t + 0.16);
    });
  } catch (e) {}
}

function notify(title, body) {
  if (!("Notification" in window)) return;
  if (Notification.permission === "granted") {
    new Notification(title, { body, icon: "icons/icon-192.png", badge: "icons/icon-192.png" });
  }
}

/* Unlock audio + request notification permission on first interaction */
document.body.addEventListener("click", function once() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch (e) {}
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }
  document.body.removeEventListener("click", once);
}, { once: true });

/* ===================== Toast ===================== */
let toastTimer;
function toast(msg) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 1800);
}

/* ===================== Init ===================== */
render();
paintTimer();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("service-worker.js").catch(() => {}));
}
