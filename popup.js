// popup.js
document.addEventListener("DOMContentLoaded", () => {
  const areaBtn = document.getElementById("capture-area");
  const screenBtn = document.getElementById("capture-screen-area");
  const fullBtn = document.getElementById("capture-full");
  const closeBtn = document.getElementById("close-button");

  // Capture selected area
  areaBtn.addEventListener("click", () => {
    sendToActiveTab({ action: "startAreaSelection" });
  });

  // Capture only visible screen
  screenBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ action: "captureVisibleTab" });
    window.close();
  });

  // Capture full page
  fullBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ action: "captureFullPage" });
    window.close();
  });

  // Close popup
  closeBtn.addEventListener("click", () => window.close());
});

// Utility: safe message sending ONLY for actions that need the content script UI
function sendToActiveTab(message) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs || tabs.length === 0) {
      console.warn("No active tab to send message to.");
      return;
    }
    chrome.tabs.sendMessage(tabs[0].id, message, { frameId: 0 }, (response) => {
      if (chrome.runtime.lastError) {
        console.warn("Could not establish connection. Receiving end does not exist.", chrome.runtime.lastError.message);
      }
    });
    window.close();
  });
}
