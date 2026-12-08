#!/bin/sh
# Raz na dobę zapisuje kopię całej bazy do /backups i usuwa kopie starsze niż 14 dni.
set -eu
umask 077
dir=/backups
trap 'exit 0' TERM INT
while true; do
 # Sprawdzamy co 10 minut, więc kopia powstaje także po dłuższym wyłączeniu komputera.
 if [ -z "$(find "$dir" -name 'dboidle-*.dump' -mmin -1440)" ]; then
  file="$dir/dboidle-$(date -u +%Y%m%d-%H%M%SZ).dump"
  # Nazwę .dump dostaje tylko pełne, czytelne archiwum; stare kasujemy dopiero po nowej udanej.
  if pg_dump -Fc -f "$file.part" && pg_restore --list "$file.part" >/dev/null; then
   mv "$file.part" "$file"
   find "$dir" -name 'dboidle-*.dump' -mtime +14 -delete
   echo "Kopia zapisana: ${file##*/}"
  else
   rm -f "$file.part"
   echo 'Kopia nieudana, ponowię za 10 minut' >&2
  fi
 fi
 sleep 600 & wait $!
done
