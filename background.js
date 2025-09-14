// background.js
let capturedImage = null;

// Utility: ensure content script is present in a tab before messaging
function ensureContentScript(tabId, callback) {
  chrome.tabs.sendMessage(tabId, { ping: true }, { frameId: 0 }, () => {
    if (chrome.runtime.lastError) {
      console.warn("Content script not found, injecting:", chrome.runtime.lastError.message);
      chrome.scripting.executeScript(
        { target: { tabId }, files: ["content.js"] },
        () => {
          if (chrome.runtime.lastError) {
            console.error("Failed to inject content.js:", chrome.runtime.lastError.message);
          } else {
            callback();
          }
        }
      );
    } else {
      callback();
    }
  });
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  try {
    if (request.action === "captureVisibleTab") {
      chrome.tabs.captureVisibleTab(null, { format: "png" }, (dataUrl) => {
        if (chrome.runtime.lastError) {
          console.error("captureVisibleTab error:", chrome.runtime.lastError.message);
          return;
        }
        capturedImage = dataUrl;
        openEditor();
      });
      return;
    }

    if (request.action === "captureVisibleTabForArea") {
      chrome.tabs.captureVisibleTab(null, { format: "png" }, (dataUrl) => {
        if (chrome.runtime.lastError) {
          console.error("captureVisibleTabForArea error:", chrome.runtime.lastError.message);
          sendResponse({ error: chrome.runtime.lastError.message });
          return;
        }
        sendResponse({ imageDataUrl: dataUrl });
      });
      return true;
    }

    if (request.action === "captureFullPage") {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs && tabs[0]) {
          const tabId = tabs[0].id;
          ensureContentScript(tabId, () => {
            chrome.tabs.sendMessage(tabId, { action: "captureFullPage" }, { frameId: 0 });
          });
        } else {
          console.error("No active tab for full page capture.");
        }
      });
      return;
    }

    if (request.action === "startAreaSelection") {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs && tabs[0]) {
          const tabId = tabs[0].id;
          ensureContentScript(tabId, () => {
            chrome.tabs.sendMessage(tabId, { action: "startAreaSelection" }, { frameId: 0 });
          });
        }
      });
      return;
    }

    if (request.action === "fullPageCaptured") {
      if (request.dataUrl) {
        capturedImage = request.dataUrl;
        openEditor();
      } else {
        console.error("fullPageCaptured received without dataUrl");
      }
      return;
    }

    if (request.action === "getCapturedImage") {
      sendResponse({ imageDataUrl: capturedImage });
      return;
    }
  } catch (err) {
    console.error("background onMessage handler error:", err);
  }
});

function openEditor() {
  chrome.tabs.create({ url: chrome.runtime.getURL("editor.html") }, () => {
    if (chrome.runtime.lastError) {
      console.error("openEditor error:", chrome.runtime.lastError.message);
    }
  });
}
