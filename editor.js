document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('editorCanvas');
    const ctx = canvas.getContext('2d');
    const drawButton = document.getElementById('draw-button');
    const saveButton = document.getElementById('save-button');
    const loadingMessage = document.querySelector('.loading-message');

    let isDrawing = false;

    chrome.runtime.sendMessage({ action: 'getCapturedImage' }, (response) => {
        if (response && response.imageDataUrl) {
            const img = new Image();
            img.onload = () => {
                canvas.width = img.width;
                canvas.height = img.height;
                ctx.drawImage(img, 0, 0);
            };
            img.src = response.imageDataUrl;
        }
    });

    drawButton.addEventListener('click', () => {
        drawButton.classList.add('active');
        saveButton.classList.remove('active');
        canvas.style.cursor = 'crosshair';
        isDrawing = true;
    });

    saveButton.addEventListener('click', () => {
        const link = document.createElement('a');
        link.download = 'screenshot.png';
        link.href = canvas.toDataURL('image/png');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    canvas.addEventListener('mousedown', (e) => {
        if (!isDrawing) return;
        ctx.beginPath();
        ctx.moveTo(e.offsetX, e.offsetY);
    });

    canvas.addEventListener('mousemove', (e) => {
        if (!isDrawing) return;
        ctx.lineTo(e.offsetX, e.offsetY);
        ctx.stroke();
    });

    canvas.addEventListener('mouseup', () => {
        if (!isDrawing) return;
        ctx.closePath();
    });
});
