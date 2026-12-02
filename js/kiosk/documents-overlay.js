import { supabase } from "../shared/supabase.js";
import { KIOSK_DOCUMENTS, isKioskDocumentImage } from "../shared/kiosk-documents.js";
import { subscribeKioskSettings } from "../shared/kiosk-settings.js";
import {
    KIOSK_VIEW_DOCUMENTS,
    getKioskViewAutoCloseDelay,
    setKioskViewSelection,
    subscribeKioskSelection
} from "../shared/tablet-settings.js";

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
        status.textContent = "Die Unterlage konnte nicht geladen werden. Dateiname und Ablage im assets-Ordner prüfen.";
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

        if (isKioskDocumentImage(documentEntry.path)) {
            const image = document.createElement("img");
            image.className = "documents-dialog-image";
            image.alt = documentEntry.title;
            image.addEventListener("load", () => { status.hidden = true; }, { once: true });
            image.addEventListener("error", showLoadError, { once: true });
            image.src = documentEntry.path;
            viewer.append(image);
        } else {
            const frame = document.createElement("iframe");
            frame.className = "documents-dialog-frame";
            frame.title = documentEntry.title;
            frame.setAttribute("loading", "eager");
            frame.addEventListener("load", () => { status.hidden = true; }, { once: true });
            frame.addEventListener("error", showLoadError, { once: true });
            frame.src = documentEntry.path;
            viewer.append(frame);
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
