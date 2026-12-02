import { supabase } from "../shared/supabase.js";
import { KIOSK_DOCUMENTS } from "../shared/kiosk-documents.js";
import { subscribeKioskSettings } from "../shared/kiosk-settings.js";
import {
    KIOSK_VIEW_ALLIANCE_COMPARISON,
    KIOSK_VIEW_NASA_APOD,
    KIOSK_VIEW_COUD_CHART,
    KIOSK_VIEW_DOCUMENTS,
    getLastKioskControlError,
    getKioskViewAutoCloseDelay,
    setKioskChartRange,
    setKioskDocumentIndex,
    setKioskViewSelection,
    subscribeKioskSelection
} from "../shared/tablet-settings.js";

let selectionStatusTimeout = null;

function showSelectionStatus(message, isError = false) {
    const status = document.getElementById("selection-status");
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("error", isError);
    status.hidden = false;
    window.clearTimeout(selectionStatusTimeout);
    selectionStatusTimeout = window.setTimeout(() => {
        status.hidden = true;
    }, isError ? 8000 : 2500);
}

function labelForView(view) {
    if (view === KIOSK_VIEW_NASA_APOD) return "NASA Picture of the Day";
    if (view === KIOSK_VIEW_COUD_CHART) return "COUD Aktienchart";
    if (view === KIOSK_VIEW_DOCUMENTS) return "Unterlagen";
    return "Allianzstatistik";
}

export function initWidgetTabletButtons() {
    const tools = document.querySelector(".tablet-tools");
    const triggers = [...document.querySelectorAll("[data-kiosk-view]")];
    const chartControls = document.getElementById("coud-chart-controls");
    const chartRangeTriggers = [...document.querySelectorAll("[data-coud-chart-range]")];
    const documentControls = document.getElementById("document-controls");
    const documentIndexList = document.getElementById("document-index-buttons");
    let documentIndexTriggers = [];
    const documentStepTriggers = [...document.querySelectorAll("[data-kiosk-document-step]")];
    const documentIndicator = document.getElementById("document-page-indicator");
    if (!tools || !triggers.length) return () => {};

    if (documentIndexList) {
        const buttons = KIOSK_DOCUMENTS.map((documentEntry, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.dataset.kioskDocumentIndex = String(index);
            button.textContent = String(index + 1);
            button.title = documentEntry.title;
            button.setAttribute("aria-label", documentEntry.title);
            return button;
        });
        documentIndexList.replaceChildren(...buttons);
        documentIndexTriggers = buttons;
    }

    let activeView = null;
    let activeChartRange = "1D";
    let latestSelection = { kioskView: null, chartRange: "1D", documentIndex: 0, kioskViewAt: null };
    let isPending = false;
    let chartRangePending = false;
    let documentPending = false;
    let settings = { seekampfEnabled: false, nasaApodEnabled: false, coudChartEnabled: false, documentsEnabled: false };
    let autoCloseTimer = null;

    const clearAutoCloseTimer = () => {
        if (autoCloseTimer !== null) window.clearTimeout(autoCloseTimer);
        autoCloseTimer = null;
    };

    const scheduleAutoClose = (selection) => {
        clearAutoCloseTimer();
        if (!activeView) return;
        autoCloseTimer = window.setTimeout(() => {
            autoCloseTimer = null;
            if (activeView) void setKioskViewSelection(supabase, null);
        }, getKioskViewAutoCloseDelay(selection.kioskViewAt));
    };

    const setButtons = () => {
        triggers.forEach((trigger) => {
            const view = trigger.dataset.kioskView;
            const enabled = view === KIOSK_VIEW_ALLIANCE_COMPARISON
                ? settings.seekampfEnabled
                : view === KIOSK_VIEW_NASA_APOD
                    ? settings.nasaApodEnabled
                    : view === KIOSK_VIEW_COUD_CHART
                        ? settings.coudChartEnabled
                        : settings.documentsEnabled;
            trigger.hidden = !enabled;
            trigger.setAttribute("aria-pressed", String(activeView === view));
        });
        tools.hidden = triggers.every((trigger) => trigger.hidden);
        if (chartControls) {
            const coudIsOpen = activeView === KIOSK_VIEW_COUD_CHART && settings.coudChartEnabled;
            chartControls.hidden = !coudIsOpen;
            chartControls.classList.toggle("is-open", coudIsOpen);
        }
        chartRangeTriggers.forEach((trigger) => {
            trigger.setAttribute("aria-pressed", String(trigger.dataset.coudChartRange === activeChartRange));
            trigger.disabled = chartRangePending || activeView !== KIOSK_VIEW_COUD_CHART;
        });
        if (documentControls) {
            const documentsAreOpen = activeView === KIOSK_VIEW_DOCUMENTS && settings.documentsEnabled;
            documentControls.hidden = !documentsAreOpen;
            if (documentIndicator) documentIndicator.textContent = KIOSK_DOCUMENTS.length
                ? `${latestSelection.documentIndex + 1} von ${KIOSK_DOCUMENTS.length}`
                : "Keine Unterlagen";
            documentIndexTriggers.forEach((trigger) => {
                const index = Number(trigger.dataset.kioskDocumentIndex);
                trigger.setAttribute("aria-pressed", String(index === latestSelection.documentIndex));
                trigger.disabled = documentPending || !documentsAreOpen;
            });
            documentStepTriggers.forEach((trigger) => {
                const nextIndex = latestSelection.documentIndex + Number(trigger.dataset.kioskDocumentStep);
                trigger.disabled = documentPending || !documentsAreOpen || nextIndex < 0 || nextIndex >= KIOSK_DOCUMENTS.length;
            });
        }
    };

    const unsubscribe = subscribeKioskSelection(supabase, (selection) => {
        latestSelection = selection;
        const wasActiveView = activeView;
        activeView = selection.kioskView;
        activeChartRange = selection.chartRange;
        setButtons();
        scheduleAutoClose(selection);
        if (wasActiveView !== activeView) {
            showSelectionStatus(activeView
                ? `${labelForView(activeView)} am Empfangsbildschirm geöffnet.`
                : "Zusatzansicht geschlossen.");
        }
    });
    const unsubscribeSettings = subscribeKioskSettings(supabase, (nextSettings) => {
        settings = nextSettings;
        setButtons();
    });

    triggers.forEach((trigger) => trigger.addEventListener("click", async () => {
        if (isPending) return;
        isPending = true;
        triggers.forEach((button) => { button.disabled = true; });

        const selectedView = trigger.dataset.kioskView;
        const nextView = activeView === selectedView ? null : selectedView;
        // Ansichtsbezogene Steuerungen verschwinden beim Schließen oder Wechseln
        // unverzüglich, nicht erst nach dem Realtime-Update.
        if ((activeView === KIOSK_VIEW_COUD_CHART && nextView !== KIOSK_VIEW_COUD_CHART)
            || (activeView === KIOSK_VIEW_DOCUMENTS && nextView !== KIOSK_VIEW_DOCUMENTS)) {
            activeView = nextView;
            clearAutoCloseTimer();
            setButtons();
        }
        showSelectionStatus(
            nextView ? `${labelForView(nextView)} wird am Empfangsbildschirm geöffnet ...` : "Zusatzansicht wird geschlossen ..."
        );

        const saved = await setKioskViewSelection(supabase, nextView);
        isPending = false;
        triggers.forEach((button) => { button.disabled = false; });

        if (saved) {
            showSelectionStatus(nextView
                ? `${labelForView(nextView)} wird am Empfangsbildschirm angezeigt.`
                : "Zusatzansicht geschlossen.");
        } else {
            activeView = latestSelection.kioskView;
            activeChartRange = latestSelection.chartRange;
            setButtons();
            scheduleAutoClose(latestSelection);
            showSelectionStatus(getLastKioskControlError() || "Übertragung fehlgeschlagen. Supabase-Migration und Verbindung prüfen.", true);
        }
    }));

    chartRangeTriggers.forEach((trigger) => trigger.addEventListener("click", async () => {
        const range = trigger.dataset.coudChartRange;
        if (chartRangePending || activeView !== KIOSK_VIEW_COUD_CHART || range === activeChartRange) return;
        chartRangePending = true;
        setButtons();
        showSelectionStatus(`Zeitraum ${trigger.textContent} wird am Empfangsbildschirm angezeigt ...`);
        const saved = await setKioskChartRange(supabase, range);
        chartRangePending = false;
        setButtons();
        if (!saved) {
            showSelectionStatus(getLastKioskControlError() || "Zeitraum konnte nicht übertragen werden.", true);
        }
    }));

    const selectDocument = async (index) => {
        if (documentPending
            || activeView !== KIOSK_VIEW_DOCUMENTS
            || index < 0
            || index >= KIOSK_DOCUMENTS.length
            || index === latestSelection.documentIndex) return;
        documentPending = true;
        setButtons();
        showSelectionStatus(`Unterlage ${index + 1} wird am Empfangsbildschirm angezeigt ...`);
        const saved = await setKioskDocumentIndex(supabase, index);
        documentPending = false;
        setButtons();
        if (!saved) {
            showSelectionStatus(getLastKioskControlError() || "Unterlage konnte nicht übertragen werden.", true);
        }
    };

    documentIndexTriggers.forEach((trigger) => trigger.addEventListener("click", () => {
        void selectDocument(Number(trigger.dataset.kioskDocumentIndex));
    }));
    documentStepTriggers.forEach((trigger) => trigger.addEventListener("click", () => {
        void selectDocument(latestSelection.documentIndex + Number(trigger.dataset.kioskDocumentStep));
    }));

    return () => {
        unsubscribe();
        unsubscribeSettings();
        clearAutoCloseTimer();
    };
}

export const initSeekampfTabletButton = initWidgetTabletButtons;
