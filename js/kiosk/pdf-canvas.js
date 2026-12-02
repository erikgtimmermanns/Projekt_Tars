// Derselbe kompatible PDF.js-Stand wie die bestehende Präsentationsanzeige.
// Die PDF wird auf ein Canvas gezeichnet; Chromiums PDF-Viewer wird nie geöffnet.
const PDFJS_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs";
const PDFJS_WORKER_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";

let pdfjsPromise = null;

async function loadPdfjs() {
    if (!pdfjsPromise) {
        pdfjsPromise = import(PDFJS_URL).then((pdfjs) => {
            pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
            return pdfjs;
        });
    }
    return pdfjsPromise;
}

export async function renderPdfFirstPage(canvas, url, maxWidth, maxHeight) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas-Kontext ist nicht verfügbar.");

    const pdfjs = await loadPdfjs();
    const documentHandle = await pdfjs.getDocument(url).promise;
    try {
        if (documentHandle.numPages < 1) throw new Error("Die PDF enthält keine Seiten.");
        const page = await documentHandle.getPage(1);
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.min(maxWidth / baseViewport.width, maxHeight / baseViewport.height);
        const viewport = page.getViewport({ scale: Math.max(scale, 0.01) });
        const pixelRatio = window.devicePixelRatio || 1;

        canvas.width = Math.ceil(viewport.width * pixelRatio);
        canvas.height = Math.ceil(viewport.height * pixelRatio);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        await page.render({
            canvasContext: context,
            viewport,
            transform: pixelRatio === 1 ? null : [pixelRatio, 0, 0, pixelRatio, 0, 0]
        }).promise;
        return { pageCount: documentHandle.numPages };
    } finally {
        documentHandle.destroy();
    }
}
