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
- **Berechnung**: ohne Menge gilt der Einzelpreis als Gesamtpreis, sonst Menge × Einzelpreis
- **Gesamtkosten**: Summe aller Gesamtpreise der Liste (unten angezeigt)
- **Kategorien**: Kategorie pro Artikel wählbar (Milchprodukte, Brot, Cerealien, Kühlregal,
  Fleischtheke, SB-Fleisch, Fisch, Hygiene, Getränke, Tee und Kaffee, Tierbedarf) – jederzeit
  um eigene Kategorien erweiterbar, Auswahlliste alphabetisch sortiert
- **Sortierung**: umschaltbar zwischen Kategorie (A–Z), Alphabet (A–Z) und Eingabe-Reihenfolge;
  durchgestrichene (gekaufter) Artikel sinken in jeder Sortierung ans Listenende
- **Export (📤)**: Produktdatenbank (Name, Preis, Kategorie) als CSV exportieren – lokal mit
  Ordner-/Dateiauswahl, nach Google Drive oder nach pCloud
- **Cloud-Anbindung**: im Export-Dialog unter „⚙️ Cloud einrichten“ die eigenen Client-IDs
  hinterlegen (nur lokal auf dem Gerät gespeichert):
  - Google Drive: OAuth-Client (Typ „Web“) in der Google Cloud Console, JavaScript-Origin
    `https://embeoel.github.io`, Bereich `drive.file`
  - pCloud: App in der pCloud-Entwicklerkonsole, Redirect-URI
    `https://embeoel.github.io/Einkaufsliste/index.html`; beim Export öffnet sich die
    pCloud-Login-Seite, das Token wird lokal gespeichert
- **Produkt-Datenbank**: gekaufte Produkte werden lokal gespeichert; ab den **ersten 3
  Buchstaben** erscheinen Vorschläge mit gespeichertem Preis – ein Klick übernimmt Name und
  Einzelpreis, das Mengenfeld bleibt leer

## Installation

Die Dateien per HTTPS ausliefern (z. B. GitHub Pages). Die App zeigt dann einen
**„App installieren“-Button** im Kopf an (Chrome/Edge/Android; auf iOS erscheint stattdessen
ein Hinweis, den Eintrag „Zum Home-Bildschirm“ im Safari-Menü zu nutzen). Alternativ bietet
auch der Browser selbst die Installation an.

Lokal testen:

```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

> Hinweis: Der Service Worker und IndexedDB funktionieren nur über `http://localhost`
> oder HTTPS – nicht über `file://`.

## Struktur

```
index.html      – UI
css/style.css   – Styles
js/db.js        – IndexedDB-Zugriff (Listen, Artikel, Produktkatalog)
js/app.js       – App-Logik
manifest.json   – PWA-Manifest
sw.js           – Service Worker (Offline-Cache)
icons/          – App-Icons (erzeugt mit tools/make_icons.py)
```

## Datenmodell (IndexedDB `einkaufsliste`)

- `lists`: `{ id, name, createdAt }`
- `items`: `{ id, listId, name, unitPrice, quantity, done, createdAt }` – `quantity = null` ⇒ Gesamtpreis = Einzelpreis
- `products`: `{ nameLower, name, unitPrice }` – Produktkatalog für die Vorschläge
