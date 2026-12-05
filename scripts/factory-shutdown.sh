#!/usr/bin/env bash
# Factory sicher herunterfahren: laufende Phasen zu Ende bringen, dann Runner stoppen und Rechner ausschalten.
# Als root ausführen (setup.sh installiert es als factory-shutdown):
#   factory-shutdown                 auslaufen lassen, dann ausschalten
#   factory-shutdown --no-poweroff   auslaufen lassen und Runner stoppen, Rechner bleibt an (Wartung)
#   factory-shutdown --status        zeigen, worauf gewartet wird
#   factory-shutdown --cancel        Auslaufen abbrechen, Factory arbeitet normal weiter
#   factory-shutdown --now           ohne Warten stoppen und ausschalten (Akku-Schutz); laufende Phasen brechen ab
#   factory-shutdown --foreground    wie ohne Option, wartet aber im eigenen Prozess (für systemd-run aus dem Dashboard)
#
# Ablauf: Die Datei <dataDir>/drain sagt dem Runner, keine neuen Phasen mehr zu starten. Laufende Phasen
# wertet er weiter aus (Labels, Kommentare, Zeitlimit) und entfernt danach ihren Container. Sobald kein
# Job-Container mehr da ist, wird der Runner gestoppt und der Rechner ausgeschaltet. Nach dem Hochfahren
# startet der Runner von selbst, löscht nichts nach und macht bei den Issues dort weiter, wo sie stehen.
# Das Warten läuft vom Terminal gelöst weiter; ein SSH-Abbruch stört es nicht.
set -uo pipefail

CONF=${FACTORY_CONFIG:-/etc/software-factory/config.json}
LOG=/var/log/factory-shutdown.log
PIDFILE=/run/factory-shutdown.pid
SERVICE=software-factory

DATA_DIR=$(jq -r '.dataDir // "/var/lib/software-factory"' "$CONF" 2>/dev/null || echo /var/lib/software-factory)
TIMEOUT_MIN=$(jq -r '.jobTimeoutMinutes // 90' "$CONF" 2>/dev/null || echo 90)
DRAIN="$DATA_DIR/drain"

say() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }

# Job-Container: laufende und beendete, die der Runner noch nicht ausgewertet hat. Vorschauen zählen nicht.
# Ist Docker nicht erreichbar, gilt das als "noch beschäftigt", damit nichts vorzeitig abgeschaltet wird.
jobs_left() {
  docker ps -a --filter label=software-factory=1 \
    --format '{{.Label "sf.repo"}}#{{.Label "sf.issue"}}/{{.Label "sf.phase"}} ({{.State}})' 2>/dev/null \
    || echo "(Docker nicht erreichbar)"
  docker ps --filter label=sf.improve=1 --format 'Verbesserungs-Lauf ({{.State}})' 2>/dev/null \
    || echo "(Docker nicht erreichbar)"
}

waiter_running() { [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; }

status() {
  if [ -f "$DRAIN" ]; then echo "Auslaufen aktiv seit $(date -r "$DRAIN" '+%H:%M:%S')."; else echo "Auslaufen nicht aktiv."; fi
  waiter_running && echo "Wartender Prozess läuft (PID $(cat "$PIDFILE")), Log: $LOG"
  echo "Runner: $(systemctl is-active "$SERVICE")"
  [ -f "$DATA_DIR/update-pending" ] && echo "Selbst-Update ausstehend: $(cut -c1-7 "$DATA_DIR/update-pending") (Log: /var/log/factory-update.log)"
  local left; left=$(jobs_left)
  if [ -n "$left" ]; then echo "Offene Jobs:"; echo "$left" | sed 's/^/  /'; else echo "Offene Jobs: keine"; fi
}

wait_and_stop() {  # läuft gelöst vom Terminal
  local poweroff=$1
  echo $$ > "$PIDFILE"
  local deadline=$(( $(date +%s) + (TIMEOUT_MIN + 15) * 60 ))
  local last=""
  say "Auslaufen gestartet. Neue Phasen werden nicht mehr gestartet. Zeitgrenze: $(( TIMEOUT_MIN + 15 )) Minuten."
  while :; do
    if [ ! -f "$DRAIN" ]; then say "Auslaufen abgebrochen (drain-Datei entfernt)."; rm -f "$PIDFILE"; exit 0; fi
    local left; left=$(jobs_left | tr '\n' ' ')
    [ "$left" != "$last" ] && say "Warte auf: ${left:-nichts mehr}" && last="$left"
    [ -z "${left// /}" ] && break
    if [ "$(date +%s)" -ge "$deadline" ]; then
      say "Zeitgrenze erreicht. Offene Jobs werden nach dem Neustart vom Runner ausgewertet."
      break
    fi
    # Ohne Runner wertet niemand beendete Jobs aus: dann nur noch auf laufende warten
    if ! systemctl is-active --quiet "$SERVICE" && running=$(docker ps -q --filter label=software-factory=1) && [ -z "$running" ]; then
      say "Runner läuft nicht. Beendete Jobs wertet er nach dem Neustart aus."
      break
    fi
    sleep 15
  done
  sleep 10  # dem Runner Zeit für die letzten Log-Einträge lassen
  say "Stoppe den Runner."
  systemctl stop "$SERVICE"
  rm -f "$DRAIN" "$PIDFILE"
  if [ "$poweroff" = 1 ]; then
    say "Schalte den Rechner aus."
    systemctl poweroff
  else
    say "Fertig. Runner gestoppt, Rechner bleibt an. Wieder starten: systemctl start $SERVICE"
  fi
}

[ "$(id -u)" -eq 0 ] || { echo "Bitte als root ausführen (sudo factory-shutdown)." >&2; exit 1; }

case "${1:-}" in
  --status) status; exit 0 ;;
  --cancel)
    rm -f "$DRAIN"
    waiter_running && kill "$(cat "$PIDFILE")" 2>/dev/null
    rm -f "$PIDFILE"
    systemctl is-active --quiet "$SERVICE" || systemctl start "$SERVICE"
    echo "Auslaufen abgebrochen. Die Factory arbeitet normal weiter."; exit 0 ;;
  --now)
    {
      say "Sofort ausschalten, ohne auf laufende Phasen zu warten."
      waiter_running && kill "$(cat "$PIDFILE")" 2>/dev/null
      systemctl stop "$SERVICE"
      rm -f "$DRAIN" "$PIDFILE"
      say "Schalte den Rechner aus."
      systemctl poweroff
    } >> "$LOG" 2>&1
    exit 0 ;;
  --wait) wait_and_stop "${2:-1}" >> "$LOG" 2>&1; exit 0 ;;   # intern
  ""|--no-poweroff|--foreground) ;;
  *) sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac

POWEROFF=1; [ "${1:-}" = "--no-poweroff" ] && POWEROFF=0
if waiter_running; then echo "Läuft bereits (PID $(cat "$PIDFILE")). Stand: factory-shutdown --status"; exit 0; fi

mkdir -p "$DATA_DIR" && touch "$DRAIN"
# Aus dem Dashboard startet der Runner das Skript per systemd-run als eigene Einheit. Dort darf der Wartende
# nicht in den Hintergrund gehen: systemd beendet die Einheit samt Kindprozessen, sobald der Hauptprozess endet.
if [ "${1:-}" = "--foreground" ]; then wait_and_stop 1 >> "$LOG" 2>&1; exit 0; fi
setsid nohup "$0" --wait "$POWEROFF" >/dev/null 2>&1 < /dev/null &
echo "Auslaufen gestartet: Die Factory startet keine neuen Phasen mehr."
echo "Laufende Phasen werden fertig ausgewertet (höchstens etwa $(( TIMEOUT_MIN + 15 )) Minuten),"
if [ "$POWEROFF" = 1 ]; then echo "danach wird der Runner gestoppt und der Rechner ausgeschaltet."; else echo "danach wird der Runner gestoppt. Der Rechner bleibt an."; fi
echo
status
echo
echo "Verlauf: tail -f $LOG   Abbrechen: factory-shutdown --cancel"
