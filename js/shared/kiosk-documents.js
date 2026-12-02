// Diese Liste ist die einzige Stelle, an der die vier lokalen Unterlagen
// benannt werden. Die Dateien selbst liegen nur auf dem Raspberry Pi und
// werden wegen assets/ nicht in Git eingecheckt.
//
// Unterstützt werden PDF sowie PNG, JPG/JPEG und WebP. Dateinamen bitte
// ohne Leerzeichen, Umlaute oder Sonderzeichen wählen.
export const KIOSK_DOCUMENTS = Object.freeze([
    { title: "Unterlage 1", path: "/assets/kiosk-docs/01-unterlage.pdf" },
    { title: "Unterlage 2", path: "/assets/kiosk-docs/02-unterlage.pdf" },
    { title: "Unterlage 3", path: "/assets/kiosk-docs/03-unterlage.pdf" },
    { title: "Unterlage 4", path: "/assets/kiosk-docs/04-unterlage.pdf" }
]);

export function isKioskDocumentImage(path) {
    return /\.(?:avif|jpe?g|png|webp)(?:$|[?#])/i.test(path);
}
