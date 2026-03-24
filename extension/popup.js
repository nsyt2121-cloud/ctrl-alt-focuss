document.getElementById("openBtn").addEventListener("click", () => {
  chrome.tabs.create({
    url: chrome.runtime.getURL("dashboard.html")
  });
});

document.getElementById("startBtn").addEventListener("click", async () => {
  await chrome.storage.local.set({ focusMode: true });
});

document.getElementById("stopBtn").addEventListener("click", async () => {
  await chrome.storage.local.set({ focusMode: false });
});