import { supabase } from "../shared/supabase.js";
import { KIOSK_DOCUMENTS, isKioskDocumentImage } from "../shared/kiosk-documents.js";
import { renderPdfFirstPage } from "./pdf-canvas.js";
import { subscribeKioskSettings } from "../shared/kiosk-settings.js";
import {
    KIOSK_VIEW_DOCUMENTS,
    getKioskViewAutoCloseDelay,
    setKioskViewSelection,
    subscribeKioskSelection
} from "../shared/tablet-settings.js";

export function initDocumentsOverlay() {
    const dialog = document.getElementById("documents-dialog");
    const status = document.getElementById("documents-dialog-status");
    const viewer = document.getElementById("documents-dialog-viewer");
    if (!dialog || !status || !viewer) return () => {};

    let enabled = false;
    let active = false;
    let renderedIndex = null;
    let renderVersion = 0;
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

    const showLoadError = (error) => {
        status.hidden = false;
        status.classList.add("error");
        status.textContent = "Die Unterlage konnte nicht dargestellt werden.";
        console.warn("Kiosk-Unterlage konnte nicht dargestellt werden:", error);
    };

    const renderDocument = async () => {
        const index = latestSelection.documentIndex;
        const documentEntry = KIOSK_DOCUMENTS[index];
        const version = ++renderVersion;
        if (!documentEntry) {
            showLoadError(new Error("Unbekannter Dokumentindex."));
            return;
        }

        renderedIndex = index;
        viewer.replaceChildren();
        status.hidden = false;
        status.classList.remove("error");
        status.textContent = "Unterlage wird geladen ...";

        try {
            if (isKioskDocumentImage(documentEntry.path)) {
                const image = document.createElement("img");
                image.className = "documents-dialog-image";
                image.alt = documentEntry.title;
                image.src = documentEntry.path;
                await image.decode();
                if (version !== renderVersion) return;
                viewer.replaceChildren(image);
            } else {
                const canvas = document.createElement("canvas");
                canvas.className = "documents-dialog-canvas";
                viewer.append(canvas);
                await renderPdfFirstPage(
                    canvas,
                    documentEntry.path,
                    Math.max(1, viewer.clientWidth),
                    Math.max(1, viewer.clientHeight)
                );
                if (version !== renderVersion) return;
            }
            status.hidden = true;
        } catch (error) {
            if (version !== renderVersion) return;
            renderedIndex = null;
            showLoadError(error);
        }
    };

    const applySelection = () => {
        const shouldShow = enabled && latestSelection.kioskView === KIOSK_VIEW_DOCUMENTS;
        const wasActive = active;
        active = shouldShow;
        if (active) {
            if (!dialog.open) dialog.showModal();
            if (!wasActive || renderedIndex !== latestSelection.documentIndex) void renderDocument();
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
    const resizeObserver = typeof ResizeObserver === "function"
        ? new ResizeObserver(() => {
            if (active) void renderDocument();
        })
        : null;
    resizeObserver?.observe(viewer);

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
        resizeObserver?.disconnect();
        clearAutoCloseTimer();
        if (dialog.open) dialog.close();
    };
}
