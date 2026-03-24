let timerStarted = false;
let warnedTabs = new Map();

chrome.runtime.onInstalled.addListener(async () => {
  const data = await chrome.storage.local.get(["score"]);
  if (data.score === undefined) {
    await chrome.storage.local.set({
      focusMode: false,
      focusTime: 0,
      breakTime: 0,
      laps: 0,
      language: "en",
      allowedList: [],
      distractedSites: [],
      score: 100,
      timeLeft: 0,
      currentLap: 1,
      distractions: 0,
      mode: "Waiting to start",
      phase: "focus"
    });
  }
});

chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({
    url: chrome.runtime.getURL("dashboard.html")
  });
});

function getTexts(language) {
  if (language === "ml") {
    return {
      warning: "എന്താ മോനേ, ജോലി എടുക്കാൻ ഉദ്ദേശം ഒന്നും ഇല്ലേ?",
      gameOver: "നിന്നെ കൊണ്ട് നടക്കൂലാ മോനേ."
    };
  }

  return {
    warning: "Distraction detected! Get back to work!",
    gameOver: "You lost all your points. Try again!"
  };
}

function isAllowed(url, allowedList) {
  if (!url) return true;

  const lowerUrl = url.toLowerCase();

  if (
    lowerUrl.startsWith("brave://") ||
    lowerUrl.startsWith("chrome://") ||
    lowerUrl.startsWith("edge://") ||
    lowerUrl.startsWith("about:")
  ) {
    return true;
  }

  return allowedList.some(item => lowerUrl.includes(item));
}

async function sendToTab(tabId, message) {
  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch {}
}

async function hideWarningsEverywhere() {
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.id) {
        await sendToTab(tab.id, { type: "HIDE_WARNING" });
      }
    }
  } catch {}
}

async function checkCurrentActiveTab() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs.length > 0) {
      const tab = tabs[0];
      await evaluateTab(tab.id, tab.url);
    }
  } catch {}
}

async function handleDistraction(tabId, url) {
  const data = await chrome.storage.local.get([
    "focusMode",
    "score",
    "distractions",
    "language",
    "distractedSites"
  ]);

  if (!data.focusMode) return;

  const lastUrl = warnedTabs.get(tabId);
  if (lastUrl === url) {
    const texts = getTexts(data.language || "en");
    await sendToTab(tabId, {
      type: "SHOW_LOCKED_WARNING",
      title: "🚨 DISTRACTION DETECTED",
      message: texts.warning
    });
    return;
  }

  warnedTabs.set(tabId, url);

  let score = data.score ?? 100;
  let distractions = data.distractions ?? 0;
  let distractedSites = data.distractedSites || [];

  distractions += 1;
  score -= 5;
  if (score < 0) score = 0;

  if (url && !distractedSites.includes(url)) {
    distractedSites.push(url);
  }

  const texts = getTexts(data.language || "en");

  if (score <= 0) {
    await chrome.storage.local.set({
      score,
      distractions,
      distractedSites,
      focusMode: false,
      mode: "Game Over"
    });

    await sendToTab(tabId, {
      type: "SHOW_LOCKED_WARNING",
      title: "💀 GAME OVER",
      message: texts.gameOver
    });

    return;
  }

  await chrome.storage.local.set({
    score,
    distractions,
    distractedSites
  });

  await sendToTab(tabId, {
    type: "SHOW_LOCKED_WARNING",
    title: "🚨 DISTRACTION DETECTED",
    message: texts.warning
  });
}

async function evaluateTab(tabId, url) {
  const data = await chrome.storage.local.get([
    "focusMode",
    "allowedList",
    "phase"
  ]);

  if (!data.focusMode || data.phase !== "focus") {
    warnedTabs.delete(tabId);
    await sendToTab(tabId, { type: "HIDE_WARNING" });
    return;
  }

  const allowedList = data.allowedList || [];

  if (isAllowed(url, allowedList)) {
    warnedTabs.delete(tabId);
    await sendToTab(tabId, { type: "HIDE_WARNING" });
  } else {
    await handleDistraction(tabId, url);
  }
}

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    await evaluateTab(activeInfo.tabId, tab.url);
  } catch {}
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete") {
    await evaluateTab(tabId, tab.url);
  }
});

function startTimerLoop() {
  if (timerStarted) return;
  timerStarted = true;

  setInterval(async () => {
    const data = await chrome.storage.local.get([
      "focusMode",
      "timeLeft",
      "phase",
      "focusTime",
      "breakTime",
      "currentLap",
      "laps",
      "score"
    ]);

    if (!data.focusMode) return;

    let timeLeft = data.timeLeft ?? 0;
    let phase = data.phase || "focus";
    let currentLap = data.currentLap ?? 1;
    const totalLaps = data.laps ?? 1;
    const focusTime = data.focusTime ?? 1;
    const breakTime = data.breakTime ?? 1;
    let score = data.score ?? 100;
    let mode = phase === "focus" ? "Focus Mode" : "Break Time";

    timeLeft--;

    if (timeLeft <= 0) {
      if (phase === "focus") {
        score = Math.min(score + 5, 100);
        phase = "break";
        mode = "Break Time";
        timeLeft = breakTime * 60;

        await chrome.storage.local.set({
          timeLeft,
          phase,
          currentLap,
          score,
          mode
        });

        warnedTabs.clear();
        await hideWarningsEverywhere();
        return;
      } else {
        currentLap++;

        if (currentLap > totalLaps) {
          await chrome.storage.local.set({
            focusMode: false,
            timeLeft: 0,
            currentLap,
            score,
            mode: "Session Completed",
            phase: "focus"
          });

          warnedTabs.clear();
          await hideWarningsEverywhere();
          return;
        }

        phase = "focus";
        mode = "Focus Mode";
        timeLeft = focusTime * 60;

        await chrome.storage.local.set({
          timeLeft,
          phase,
          currentLap,
          score,
          mode
        });

        await checkCurrentActiveTab();
        return;
      }
    }

    await chrome.storage.local.set({
      timeLeft,
      phase,
      currentLap,
      score,
      mode
    });
  }, 1000);
}

startTimerLoop();