// content.js
let selectionBox = null;
let startX, startY, isDragging = false;

function createSelectionBox() {
  if (selectionBox) {
    document.body.removeChild(selectionBox);
  }
  selectionBox = document.createElement("div");
  selectionBox.style.position = "absolute";
  selectionBox.style.border = "2px dashed #007bff";
  selectionBox.style.backgroundColor = "rgba(0, 123, 255, 0.15)";
  selectionBox.style.pointerEvents = "none";
  selectionBox.style.zIndex = "2147483647";
  document.body.appendChild(selectionBox);
}

function updateSelectionBox(x, y, width, height) {
  selectionBox.style.left = `${x}px`;
  selectionBox.style.top = `${y}px`;
  selectionBox.style.width = `${width}px`;
  selectionBox.style.height = `${height}px`;
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.ping) {
    // Respond to ping so background knows we're alive
    sendResponse({ pong: true });
    return;
  }

  if (request.action === "startAreaSelection") {
    document.body.style.cursor = "crosshair";
    createSelectionBox();

    const onMouseDown = (e) => {
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      updateSelectionBox(startX, startY, 0, 0);
      e.preventDefault();
    };

    const onMouseMove = (e) => {
      if (!isDragging) return;
      const width = e.clientX - startX;
      const height = e.clientY - startY;
      updateSelectionBox(
        Math.min(startX, e.clientX),
        Math.min(startY, e.clientY),
        Math.abs(width),
        Math.abs(height)
      );
    };

    const onMouseUp = () => {
      isDragging = false;
      document.body.style.cursor = "default";
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);

      if (selectionBox) {
        const rect = selectionBox.getBoundingClientRect();
        chrome.runtime.sendMessage({ action: "captureVisibleTabForArea" }, (response) => {
          if (!response || response.error) return console.error(response.error);

          const img = new Image();
          img.onload = () => {
            const dpr = window.devicePixelRatio || 1;
            const sx = Math.round(rect.left * dpr);
            const sy = Math.round(rect.top * dpr);
            const sw = Math.round(rect.width * dpr);
            const sh = Math.round(rect.height * dpr);

            const canvas = document.createElement("canvas");
            canvas.width = sw;
            canvas.height = sh;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

            const croppedDataUrl = canvas.toDataURL("image/png");
            chrome.runtime.sendMessage({ action: "fullPageCaptured", dataUrl: croppedDataUrl });
          };
          img.src = response.imageDataUrl;
        });
        document.body.removeChild(selectionBox);
        selectionBox = null;
      }
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    return true;
  }

  else if (request.action === "captureFullPage") {
    captureFullPage();
    return true;
  }

  return false;
});

async function captureFullPage() {
  const scrollStep = window.innerHeight;
  const originalScrollTop = window.scrollY;
  const totalHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
  const totalWidth = Math.max(document.documentElement.clientWidth, document.body.clientWidth);

  const originalOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";
  window.scrollTo(0, 0);
  await new Promise(r => setTimeout(r, 450));

  const shots = [];
  let scrolled = 0;
  while (scrolled < totalHeight) {
    const dataUrl = await new Promise((resolve) => {
      chrome.runtime.sendMessage({ action: "captureVisibleTabForArea" }, (resp) => {
        resolve(resp?.imageDataUrl || null);
      });
    });
    if (!dataUrl) break;
    shots.push({ dataUrl, y: scrolled });

    scrolled += scrollStep;
    window.scrollTo(0, scrolled);
    await new Promise(r => setTimeout(r, 600));
  }

  document.documentElement.style.overflow = originalOverflow;
  window.scrollTo(0, originalScrollTop);

  if (shots.length === 0) return;

  const dpr = window.devicePixelRatio || 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(totalWidth * dpr);
  canvas.height = Math.round(totalHeight * dpr);
  const ctx = canvas.getContext("2d");

  let yOffset = 0;
  for (let i = 0; i < shots.length; i++) {
    const img = new Image();
    img.src = shots[i].dataUrl;
    await new Promise(res => (img.onload = res));
    ctx.drawImage(img, 0, 0, img.width, img.height, 0, yOffset, img.width, img.height);
    yOffset += img.height;
  }

  const stitchedDataUrl = canvas.toDataURL("image/png");
  chrome.runtime.sendMessage({ action: "fullPageCaptured", dataUrl: stitchedDataUrl });
}
