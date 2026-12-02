// PDF.js läuft in einem eigenen Worker. Dieser kleine Starter ergänzt dieselbe
// Kompatibilität für ältere Chromium-Versionen wie documents-overlay.js.
if (typeof Promise.withResolvers !== "function") {
    Promise.withResolvers = () => {
        let resolve;
        let reject;
        const promise = new Promise((nextResolve, nextReject) => {
            resolve = nextResolve;
            reject = nextReject;
        });
        return { promise, resolve, reject };
    };
}

await import("/vendor/pdfjs/pdf.worker.mjs");
