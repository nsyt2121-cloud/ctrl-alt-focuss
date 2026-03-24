let overlay = null;

function createOverlay() {
  if (overlay) return;

  overlay = document.createElement("div");
  overlay.id = "caf-overlay";
  overlay.innerHTML = `
    <div id="caf-box">
      <h1 id="caf-title">🚨 DISTRACTION DETECTED</h1>
      <p id="caf-message">Get back to work!</p>
    </div>
  `;

  document.documentElement.appendChild(overlay);
}

function showOverlay(title, message) {
  createOverlay();

  document.getElementById("caf-title").textContent = title;
  document.getElementById("caf-message").textContent = message;

  overlay.style.display = "flex";
  document.body.classList.add("caf-shake");

  setTimeout(() => {
    document.body.classList.remove("caf-shake");
  }, 500);
}

function hideOverlay() {
  if (overlay) {
    overlay.style.display = "none";
  }
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "SHOW_LOCKED_WARNING") {
    showOverlay(
      message.title || "🚨 DISTRACTION DETECTED",
      message.message || "Get back to work!"
    );
  }

  if (message.type === "HIDE_WARNING") {
    hideOverlay();
  }
});