# Malstube

Malen, Ausmalen und Schreiben mit dem Finger, gemacht für Senioren und Senioreneinrichtungen. Für Android-Tablets und große Touch-Bildschirme, quer und hochkant.

- **Malen:** zwölf Farben, drei Stiftstärken, Radieren, Rückgängig. Jeder Finger zeichnet für sich, so können zwei Personen zugleich malen.
- **Ausmalen:** acht Motive. Farbe wählen, Feld antippen, fertig. Der Weihnachtsbaum steht im Dezember an erster Stelle.
- **Schreiben:** mit dem Finger auf Linien, mit großen Tasten oder Wörter nachspuren
- **Unsere Bilder:** Alles wird von selbst gespeichert und lässt sich später weitermalen. Löschen geht nur, wenn man den Knopf drei Sekunden hält.
- Bilder lassen sich in die Fotos-App legen (ab Android 10) und drucken.
- Nach fünf Minuten ohne Berührung sichert sich das Blatt und die App schließt sich, der Startbildschirm erscheint wieder.
- Keine Werbung, kein Konto, kein Internet: Die App verlangt keine einzige Berechtigung.

Passt zum [Kaminuhr Launcher](https://github.com/mu198/kaminuhr-launcher), läuft aber auf jedem Gerät ab Android 8.

## Bauen

`./build.sh` erzeugt `out/malstube-<version>.apk`, ohne Gradle (Voraussetzungen stehen im Skript).

Die Oberfläche liegt in `assets/` und läuft zum Testen auch im Browser (`python3 -m http.server` in `assets/`).

Lizenz: MIT
