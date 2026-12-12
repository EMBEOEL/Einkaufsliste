# Einkaufsliste (PWA)

Installierbare Einkaufslisten-App mit Preisen. Läuft komplett offline, alle Daten werden lokal
im Browser (IndexedDB) gespeichert – kein Server, keine Übertragung von Daten.

## Funktionen

- **Mehrere Einkaufslisten** für verschiedene Läden (anlegen, umbenennen, löschen, wechseln)
- **Spalten**: Produktname · Einzelpreis · Menge · Gesamtpreis
- **Abhaken**: Artikel (Häkchen oder Produktname) anklicken → wird durchgestrichen
- **Update-Button (🔄)**: sucht die neueste Version, installiert sie automatisch und lädt neu
- **Beenden-Button (⏻)**: beendet die App nach Rückfrage (Bestätigungsbutton „Beenden“);
  die aktuelle Eingabe wird automatisch als Entwurf gespeichert und beim nächsten Start
  der Liste wiederhergestellt
- **Preise editieren**: Einzelpreis oder Menge in der Liste anklicken und direkt ändern
- **Artikel bearbeiten**: ✎-Button am Artikel öffnet ein Dialogfeld für Produktname,
  Einzelpreis und Menge (nachträgliche Korrektur falscher Eingaben)
- **Pflichtfelder**: Produktname und Einzelpreis müssen angegeben werden
- **Berechnung**: ohne Menge gilt der Einzelpreis als Gesamtpreis, sonst Menge × Einzelpreis;
  über die Auswahl **Stück / Gewicht (kg)** werden Gewichtsartikel über **Gramm × Kilopreis ÷ 1000**
  berechnet (kein Stück-Einzelpreis nötig)
- **Gesamtkosten**: unten aufgeteilt in Gesamt, ✓ Gekauft (abgehakte Artikel) und Verbleibend
- **Produktbilder**: im Bearbeiten-Dialog (✎) oder in der Artikelverwaltung (🗂) Foto per
  Kamera oder Galerie hinzufügen (klein komprimiert, lokal gespeichert), Vorschau in der Liste
- **Artikelverwaltung (🗂)**: eigene Ansicht mit allen gespeicherten Produkten – bearbeiten
  (Name, Stück/Gewicht, Preis, Kategorie, Bild), löschen, suchen
- **Standardliste**: wird automatisch angelegt, wenn sie fehlt
- **Import (📥 in der Artikelverwaltung)**: Produktdatenbank aus CSV-Datei
  (gleiche Spalten wie der Export) zurücklesen und zusammenführen
- **Kategorienverwaltung (🏷)**: Kategorien anlegen und löschen
- **Liste aufräumen**: unter der Summen alle erledigten Artikel entfernen
  oder die gesamte Liste leeren
- **Einzelpreis und Menge sind optional** – nur der Produktname ist Pflicht;
  leeres Menge-Feld zählt den Einzelpreis, leere Preise zählen 0 €
- **Kategorien**: Kategorie pro Artikel wählbar (Milchprodukte, Brot, Cerealien, Kühlregal,
  Fleischtheke, SB-Fleisch, Fisch, Hygiene, Getränke, Tee und Kaffee, Tierbedarf) – jederzeit
  um eigene Kategorien erweiterbar, Auswahlliste alphabetisch sortiert
- **Sortierung**: umschaltbar zwischen Kategorie (A–Z), Alphabet (A–Z) und Eingabe-Reihenfolge;
  durchgestrichene (gekaufter) Artikel sinken in jeder Sortierung ans Listenende
- **Export (📤)**: Produktdatenbank (Name, Preis, Kategorie) als CSV exportieren – auf dem
  Handy öffnet sich das Teilen-Menü, über das die Datei direkt an Google Drive, pCloud oder
  eine andere App geht (keine Einrichtung nötig); sonst lokale Speicherung mit
  Ordner-/Dateiauswahl bzw. Download
- **Produkt-Datenbank**: gekaufte Produkte werden lokal gespeichert; ab den **ersten 3
  Buchstaben** erscheinen Vorschläge mit gespeichertem Preis – ein Klick übernimmt Name und
  Einzelpreis, das Mengenfeld bleibt leer
- **Vorrat & Haltbarkeit (🧺)**: Beim Hinzufügen eines Artikels das Häkchen
  „🥫 Lebensmittel“ setzen; **erst wenn der Artikel später als gekauft abgehakt wird**,
  fragt die App, ob ein **MHD** erfasst werden soll – dann **Anzahl** und
  **Lagerort** wählen (**Gefriertruhe, Kühlschrank, Speisekammer**).
  Die **Vorratsübersicht** (Menü → 🧺 Vorrat) gruppiert nach Lagerort (mit Stückzahl
  je Lagerort) und sortiert nach Dringlichkeit (rot zuerst): **grün** = mehr als
  7 Tage bis zum MHD, **orange** = 3–7 Tage, **rot** = 2 Tage oder weniger
  (bzw. abgelaufen)
- **Eingabe-Hilfen**: MHD-Feld mit **automatischer Punktsetzung** (nur Ziffern
  tippen, z. B. 241226 → 24.12.26) und **Kurz-Jahreszahl** („26“ wird zu 2026);
  das **Anzahl-Feld bleibt leer** (leer = 1, Antippen markiert bestehenden Inhalt);
  der **Lagerort wird gemerkt** (pro Artikel, sonst der zuletzt benutzte) und beim
  nächsten Mal automatisch vorgeschlagen; **gleicher Artikel + gleiches MHD** wird
  automatisch **zusammengeführt** (Anzahl erhöht sich statt doppelter Eintrag);
  bei Datum in der Vergangenheit kommt eine Rückfrage
- **Vorrat verwalten**: mehrfach gekaufte Lebensmittel zeigen **× Anzahl** –
  **−/＋** ändern die Menge schnell einzeln, **✕** entfernt den Eintrag ganz,
  **✎** bearbeitet MHD, Anzahl und Lagerort. Mit **„＋ Vorrat hinzufügen“** lassen
  sich auch Vorräte erfassen, die gar nicht über die Einkaufsliste gekauft wurden.
  Lebensmittel, die mit MHD im Vorrat sind, **bleiben auf der Einkaufsliste** –
  „🗑 Erledigte entfernen“ räumt sie nicht weg (einzeln per ✕ löschbar)
- **Mehrere Haushalte (🏠)**: In der Vorratsübersicht Haushalte anlegen, wechseln
  und löschen (mit ihrem Vorrat) – jede Vorratskammer ist getrennt; bestehende
  Einträge gehören zum „Standardhaushalt“

## Installation

Die Dateien per HTTPS ausliefern (z. B. GitHub Pages). Die App zeigt dann einen
**„App installieren“-Button** im Kopf an (Chrome/Edge/Android; auf iOS erscheint stattdessen
ein Hinweis, den Eintrag „Zum Home-Bildschirm“ im Safari-Menü zu nutzen). Alternativ bietet
auch der Browser selbst die Installation an.

## Offline-Fähigkeit

Die App arbeitet **offline-first**: Sie startet sofort aus dem lokalen Cache, auch ohne
Internet – Netzabrufe passieren nur im Hintergrund (mit Timeout, damit bei instabiler
Verbindung nichts hängt). Updates prüft die App automatisch (nur bei bestehender
Verbindung, zusätzlich beim Wiederkommen des Netzes) oder über den 🔄-Button;
Installationsfehler einzelner Dateien brechen das Caching nicht mehr ab.

Lokal testen:

```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

> Hinweis: Der Service Worker und IndexedDB funktionieren nur über `http://localhost`
> oder HTTPS – nicht über `file://`.

## Struktur

```
index.html      – komplette App (UI, Styles, Datenzugriff, Logik in einer Datei)
manifest.json   – PWA-Manifest
sw.js           – Service Worker (Offline-Cache)
icons/          – App-Icons (erzeugt mit tools/make_icons.py)
```

> Die gesamte App steckt bewusst in einer einzigen Datei (index.html). Damit kann der
> Browser keine gemischten alten/neuen Versionen laden – ein häufiges Problem bei Updates
> installierter PWAs.

## Datenmodell (IndexedDB `einkaufsliste`)

- `lists`: `{ id, name, createdAt }`
- `items`: `{ id, listId, name, unitPrice, quantity, done, createdAt }` – `quantity = null` ⇒ Gesamtpreis = Einzelpreis
- `products`: `{ nameLower, name, unitPrice }` – Produktkatalog für die Vorschläge

## Urheberrecht / Copyright

**Copyright © by eMBeOeL 2026 – unterstützt von Vibe. Alle Rechte vorbehalten.**
(Im Info-Dialog und in der Fußzeile der App wird die Jahreszahl automatisch
aktuell gehalten.)

Diese Anwendung und ihr Quellcode sind urheberrechtlich geschützt. Kopieren,
Verändern, Weiterverbreiten oder öffentliche Zugänglichmachung – ganz oder
auszugsweise – ist ohne ausdrückliche schriftliche Zustimmung des Urhebers
nicht gestattet.

Hinweis: Die App speichert alle Daten ausschließlich lokal auf dem Gerät
(IndexedDB). Es findet keine Übertragung von Daten an Dritte statt.
