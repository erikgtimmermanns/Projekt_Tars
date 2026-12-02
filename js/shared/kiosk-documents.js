// Diese Liste benennt ausschließlich die lokalen Dateien auf dem Raspberry Pi.
// Die PDFs selbst liegen unter assets/ und werden nicht in Git eingecheckt.
export const KIOSK_DOCUMENTS = Object.freeze([
    { title: "Unterlage 1", path: "/assets/01-unterlage.pdf" },
    { title: "Unterlage 2", path: "/assets/02-unterlage.pdf" },
    { title: "Unterlage 3", path: "/assets/03-unterlage.pdf" },
    { title: "Unterlage 4", path: "/assets/04-unterlage.pdf" }
]);

export function isKioskDocumentImage(path) {
    return /\.(?:avif|jpe?g|png|webp)(?:$|[?#])/i.test(path);
}
