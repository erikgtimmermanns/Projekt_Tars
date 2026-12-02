import { supabase } from "../shared/supabase.js";
import { KIOSK_DOCUMENTS, isKioskDocumentImage } from "../shared/kiosk-documents.js";
import { subscribeKioskSettings } from "../shared/kiosk-settings.js";
import {
    KIOSK_VIEW_DOCUMENTS,
    getKioskViewAutoCloseDelay,
    setKioskViewSelection,
    subscribeKioskSelection
} from "../shared/tablet-settings.js";

let pdfjsModulePromise = null;

function ensurePdfCompatibility() {
    // Chromium-Versionen auf älteren Raspberry-Pi-Installationen unterstützen
    // Promise.withResolvers noch nicht, PDF.js setzt es aber voraus.
    if (typeof Promise.withResolvers === "function") return;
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

function loadPdfjs() {
    ensurePdfCompatibility();
    if (!pdfjsModulePromise) {
        pdfjsModulePromise = import("/vendor/pdfjs/pdf.mjs").then((pdfjs) => {
            pdfjs.GlobalWorkerOptions.workerSrc = "/js/kiosk/pdfjs-worker.js";
            return pdfjs;
        });
    }
    return pdfjsModulePromise;
}

export function initDocumentsOverlay() {
    const dialog = document.getElementById("documents-dialog");
    const title = document.getElementById("documents-dialog-title");
    const position = document.getElementById("documents-dialog-position");
    const status = document.getElementById("documents-dialog-status");
    const viewer = document.getElementById("documents-dialog-viewer");
    if (!dialog || !title || !position || !status || !viewer) return () => {};

    let enabled = false;
    let active = false;
    let renderedIndex = null;
    let renderSequence = 0;
    let latestSelection = { kioskView: null, kioskViewAt: null, documentIndex: 0 };
    let autoCloseTimer = null;

    const clearAutoCloseTimer = () => {
        if (autoCloseTimer !== null) window.clearTimeout(autoCloseTimer);
        autoCloseTimer = null;
    };

    const scheduleAutoClose = () => {
        clearAutoCloseTimer();
        if (!active) return;
        autoCloseTimer = window.setTimeout(() => {
            autoCloseTimer = null;
            if (latestSelection.kioskView === KIOSK_VIEW_DOCUMENTS) {
                void setKioskViewSelection(supabase, null);
            }
        }, getKioskViewAutoCloseDelay(latestSelection.kioskViewAt));
    };

    const showLoadError = () => {
        status.hidden = false;
        status.classList.add("error");
        status.textContent = "Die Unterlage konnte nicht dargestellt werden. PDF-Datei oder Kiosk-Browser prüfen.";
    };

    const renderPdf = async (documentEntry, sequence) => {
        const pdfjs = await loadPdfjs();
        const loadingTask = pdfjs.getDocument(documentEntry.path);
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(1);
        if (sequence !== renderSequence) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const availableWidth = Math.max(1, viewer.clientWidth - 8);
        const availableHeight = Math.max(1, viewer.clientHeight - 8);
        const displayScale = Math.min(availableWidth / baseViewport.width, availableHeight / baseViewport.height);
        const pixelScale = displayScale * (window.devicePixelRatio || 1);
        const renderViewport = page.getViewport({ scale: pixelScale });
        const canvas = document.createElement("canvas");
        canvas.className = "documents-dialog-canvas";
        canvas.width = Math.floor(renderViewport.width);
        canvas.height = Math.floor(renderViewport.height);
        canvas.style.width = `${Math.floor(baseViewport.width * displayScale)}px`;
        canvas.style.height = `${Math.floor(baseViewport.height * displayScale)}px`;
        viewer.replaceChildren(canvas);
        await page.render({ canvasContext: canvas.getContext("2d"), viewport: renderViewport }).promise;
        if (sequence === renderSequence) status.hidden = true;
    };

    const renderDocument = () => {
        const index = latestSelection.documentIndex;
        const documentEntry = KIOSK_DOCUMENTS[index];
        if (!documentEntry) {
            showLoadError();
            return;
        }
        title.textContent = documentEntry.title;
        position.textContent = `${index + 1} von ${KIOSK_DOCUMENTS.length} · Steuerung am Tablet`;
        status.hidden = false;
        status.classList.remove("error");
        status.textContent = "Unterlage wird geladen ...";
        viewer.replaceChildren();
        const sequence = ++renderSequence;

        if (isKioskDocumentImage(documentEntry.path)) {
            const image = document.createElement("img");
            image.className = "documents-dialog-image";
            image.alt = documentEntry.title;
            image.addEventListener("load", () => { status.hidden = true; }, { once: true });
            image.addEventListener("error", showLoadError, { once: true });
            image.src = documentEntry.path;
            viewer.append(image);
        } else {
            void renderPdf(documentEntry, sequence).catch((error) => {
                if (sequence !== renderSequence) return;
                console.warn("Kiosk-Unterlage konnte nicht gerendert werden:", error);
                showLoadError();
            });
        }
        renderedIndex = index;
    };

    const applySelection = () => {
        const shouldShow = enabled && latestSelection.kioskView === KIOSK_VIEW_DOCUMENTS;
        const wasActive = active;
        active = shouldShow;
        if (active) {
            if (!dialog.open) dialog.showModal();
            if (!wasActive || renderedIndex !== latestSelection.documentIndex) renderDocument();
            scheduleAutoClose();
        } else if (dialog.open) {
            clearAutoCloseTimer();
            dialog.close();
        } else {
            clearAutoCloseTimer();
        }
    };

    const unsubscribeSelection = subscribeKioskSelection(supabase, (selection) => {
        latestSelection = selection;
        applySelection();
    });
    const unsubscribeSettings = subscribeKioskSettings(supabase, (settings) => {
        enabled = settings.documentsEnabled;
        if (!enabled && latestSelection.kioskView === KIOSK_VIEW_DOCUMENTS) {
            void setKioskViewSelection(supabase, null);
        }
        applySelection();
    });

    dialog.addEventListener("cancel", (event) => event.preventDefault());
    dialog.addEventListener("close", () => {
        if (!active) return;
        active = false;
        clearAutoCloseTimer();
        void setKioskViewSelection(supabase, null);
    });

    return () => {
        unsubscribeSelection();
        unsubscribeSettings();
        clearAutoCloseTimer();
        if (dialog.open) dialog.close();
    };
}
