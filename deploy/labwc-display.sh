#!/usr/bin/env bash
# Läuft innerhalb der Labwc-/Wayland-Sitzung und hält die Display-Ausrichtung korrekt.
set -u

OUTPUT_NAME="${DISPLAY_OUTPUT:-HDMI-A-1}"
DESIRED_TRANSFORM="${DISPLAY_TRANSFORM:-90}"
CHECK_INTERVAL_SECONDS="${DISPLAY_CHECK_INTERVAL_SECONDS:-5}"

while true; do
  output_state="$(wlr-randr --output "$OUTPUT_NAME" 2>/dev/null || true)"
  if ! grep -Eiq "^[[:space:]]*transform:[[:space:]]*${DESIRED_TRANSFORM}[[:space:]]*$" <<< "$output_state"; then
    wlr-randr --output "$OUTPUT_NAME" --transform "$DESIRED_TRANSFORM" \
      || echo "Display $OUTPUT_NAME konnte nicht auf Transform $DESIRED_TRANSFORM gesetzt werden." >&2
  fi
  sleep "$CHECK_INTERVAL_SECONDS"
done
