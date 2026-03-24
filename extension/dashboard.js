const focusTimeEl = document.getElementById("focusTime");
const breakTimeEl = document.getElementById("breakTime");
const lapsEl = document.getElementById("laps");
const languageEl = document.getElementById("language");
const allowedUrlsEl = document.getElementById("allowedUrls");

const scoreEl = document.getElementById("score");
const timerEl = document.getElementById("timer");
const lapEl = document.getElementById("lap");
const distractionsEl = document.getElementById("distractions");
const modeEl = document.getElementById("mode");
const statusEl = document.getElementById("status");

const finalScoreEl = document.getElementById("finalScore");
const finalDistractionsEl = document.getElementById("finalDistractions");
const finalSitesEl = document.getElementById("finalSites");

const saveBtn = document.getElementById("saveBtn");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const resetBtn = document.getElementById("resetBtn");

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function cleanSiteName(site) {
  try {
    const hostname = new URL(site).hostname.replace("www.", "").toLowerCase();

    if (hostname.includes("youtube")) return "YouTube";
    if (hostname.includes("instagram")) return "Instagram";
    if (hostname.includes("wikipedia")) return "Wikipedia";
    if (hostname.includes("scholar.google")) return "Google Scholar";
    if (hostname.includes("openai")) return "OpenAI";
    if (hostname.includes("github")) return "GitHub";
    if (hostname.includes("facebook")) return "Facebook";
    if (hostname.includes("twitter") || hostname.includes("x.com")) return "X";
    if (hostname.includes("linkedin")) return "LinkedIn";

    const name = hostname.split(".")[0];
    return name.charAt(0).toUpperCase() + name.slice(1);
  } catch {
    return site;
  }
}

async function loadFormState() {
  const data = await chrome.storage.local.get([
    "focusTime",
    "breakTime",
    "laps",
    "language",
    "allowedList"
  ]);

  focusTimeEl.value = data.focusTime || "";
  breakTimeEl.value = data.breakTime || "";
  lapsEl.value = data.laps || "";
  languageEl.value = data.language || "en";
  allowedUrlsEl.value = (data.allowedList || []).join("\n");
}

async function loadLiveState() {
  const data = await chrome.storage.local.get([
    "score",
    "timeLeft",
    "currentLap",
    "distractions",
    "mode",
    "focusMode",
    "distractedSites"
  ]);

  scoreEl.textContent = data.score ?? 100;
  timerEl.textContent = formatTime(data.timeLeft ?? 0);
  lapEl.textContent = data.currentLap ?? 1;
  distractionsEl.textContent = data.distractions ?? 0;
  modeEl.textContent = data.mode || "Waiting to start";
  statusEl.textContent = data.focusMode ? "Focus mode is ON" : "Focus mode is OFF";

  finalScoreEl.textContent = `Final Score: ${data.score ?? 100}`;
  finalDistractionsEl.textContent = `Total Distractions: ${data.distractions ?? 0}`;

  const sites = data.distractedSites || [];
  const cleanSites = [...new Set(sites.map(cleanSiteName))];

  finalSitesEl.textContent =
    "Distracted Websites: " + (cleanSites.length ? cleanSites.join(", ") : "None");
}

async function loadAll() {
  await loadFormState();
  await loadLiveState();
}

saveBtn.addEventListener("click", async () => {
  const allowedList = allowedUrlsEl.value
    .split("\n")
    .map(x => x.trim().toLowerCase())
    .filter(Boolean);

  await chrome.storage.local.set({
    focusTime: Number(focusTimeEl.value),
    breakTime: Number(breakTimeEl.value),
    laps: Number(lapsEl.value),
    language: languageEl.value,
    allowedList
  });

  statusEl.textContent = "Settings saved";
});

startBtn.addEventListener("click", async () => {
  const focusTime = Number(focusTimeEl.value);
  const breakTime = Number(breakTimeEl.value);
  const laps = Number(lapsEl.value);

  if (!focusTime || !breakTime || !laps) {
    statusEl.textContent = "Enter focus time, break time and laps";
    return;
  }

  const allowedList = allowedUrlsEl.value
    .split("\n")
    .map(x => x.trim().toLowerCase())
    .filter(Boolean);

  await chrome.storage.local.set({
    focusTime,
    breakTime,
    laps,
    language: languageEl.value,
    allowedList,
    focusMode: true,
    score: 100,
    timeLeft: focusTime * 60,
    currentLap: 1,
    distractions: 0,
    distractedSites: [],
    mode: "Focus Mode",
    phase: "focus"
  });

  statusEl.textContent = "Focus mode is ON";
  await loadLiveState();
});

stopBtn.addEventListener("click", async () => {
  await chrome.storage.local.set({
    focusMode: false,
    mode: "Stopped"
  });

  statusEl.textContent = "Focus mode is OFF";
  await loadLiveState();
});

resetBtn.addEventListener("click", async () => {
  await chrome.storage.local.set({
    focusMode: false,
    score: 100,
    timeLeft: 0,
    currentLap: 1,
    distractions: 0,
    distractedSites: [],
    mode: "Waiting to start",
    phase: "focus",
    focusTime: 0,
    breakTime: 0,
    laps: 0,
    allowedList: [],
    language: "en"
  });

  await loadAll();
});

loadAll();

setInterval(async () => {
  await loadLiveState();
}, 1000);