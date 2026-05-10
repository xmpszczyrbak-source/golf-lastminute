# 📈 Stock Watchlist Generator

Tägliche Analyse von Aktien, die mit hoher statistischer Wahrscheinlichkeit an einem Tag +2% oder mehr steigen könnten.

---

## 🗂 Projektstruktur

```
stock_predictor/
├── requirements.txt          # Python-Abhängigkeiten
├── config.py                 # ⚙️  Zentrale Konfiguration (HIER ANFANGEN)
├── data_fetcher.py           # Datenabzug von Yahoo Finance
├── momentum_analyzer.py      # Momentum, ATR, Volumen, RSI
├── sentiment_analyzer.py     # News-Sentiment-Analyse
├── bubble_detector.py        # Bubble-Erkennung (KI, P/E, etc.)
├── sector_analyzer.py        # Sektorrotation & Markttrend
├── scorer.py                 # Gesamtbewertung & Ranking
├── main.py                   # Hauptprogramm & Ausgabe
├── run_daily.py              # Täglich-Scheduler
└── README.md                 # Diese Datei
```

---

## ⚡ Schritt-für-Schritt Setup

### 1. Python installieren (wenn noch nicht vorhanden)

Lade Python 3.11+ von [python.org](https://www.python.org/downloads/) herunter und installiere es.

### 2. Projektordner öffnen

```bash
cd stock_predictor
```

### 3. Abhängigkeiten installieren

```bash
pip install -r requirements.txt
```

### 4. Konfiguration anpassen

Öffne `config.py` und passe folgende Dinge an:

- **STOCK_UNIVERSE**: Füge/entferne Aktien die du überwachen willst
- **DAILY_RUN_TIME**: Wann morgens die Analyse laufen soll (Standard: 06:30)
- **WEIGHTS**: Gewichtung der einzelnen Analysefaktoren
- **TOP_N**: Wie viele Aktien in der Watchlist sein sollen

### 5. Testlauf ausführen

```bash
python run_daily.py --once
```

### 6. Dauerlauf starten (täglich morgens)

```bash
python run_daily.py
```

Das Programm läuft jetzt im Hintergrund und führt jeden Morgen die Analyse aus.

---

## 🏗 Wie funktioniert es?

### Phase 1: Daten laden
- **Historische Kursdaten** (90 Handelstage OHLCV) werden von Yahoo Finance abgerufen
- **News-Headlines** für jede Aktie werden geholt
- **Fundamentaldaten** (P/E, Sektor, Markt-Cap) werden geladen
- **Sektor-ETFs** (XLK, XLF, etc.) werden für Sektorrotation geladen

### Phase 2: Analyse (5 Module)

| Modul | Was es tut | Gewicht |
|-------|-----------|---------|
| **Momentum** | Berechnet Kursänderung über 1/5/10/20 Tage + EMA Crossover | 30% |
| **Volatilität** | ATR-basiert: Kann die Aktie überhaupt 2%+ bewegen? | 20% |
| **Sentiment** | Analysiert News-Headlines auf positive/negative Signale | 25% |
| **Sektor** | Nutzt Sektor-ETFs um "heiße" Sektore zu erkennen | 15% |
| **Bubble** | Erkennt Überbewerntung (P/E, KI-Bubble, 52W-Hoch) | 10% |

### Phase 3: Filtern

Aktien werden herausgefiltert wenn:
- **ATR < 1.5%** → Aktie bewegt sich zu wenig um 2%+ zu erreichen
- **Volumen-Ratio < 1.2** → Zu wenig Handelsnachfrage heute
- **Bubble-Score > 0.75** → Zu hohes Überbewerntungs-Risiko

### Phase 4: Ranking
Die verbleibenden Aktien werden nach Gesamtscore sortiert und die Top-10 ausgegeben.

---

## 📊 Was bedeuten die Scores?

| Score | Bedeutung |
|-------|-----------|
| **Momentum-Score** | Wie stark hat die Aktie zuletzt performt? Positives Momentum setzt sich oft fort |
| **Volatilität-Score** | Wie groß sind typische Tagesschwankungen? Nur Aktien die physikalisch 2%+ bewegen können |
| **Sentiment-Score** | Sind die aktuellen News positiv? Positives News korreliert kurzfristig mit Kursanstiegen |
| **Sektor-Score** | Läuft der Sektor dieser Aktie aktuell gut? Sektorrotation ist ein bekanntes Phänomen |
| **Bubble-Score** | Wie hoch ist das Blasenrisiko? Wird vom Gesamtscore abgezogen |

---

## ⏰ Automatisierung (Alternative zu run_daily.py)

### Windows – Task Scheduler
1. Windows-Taste → "Aufgabenplaner" suchen
2. Neue Aufgabe erstellen
3. Aktion: `python C:\Pfad\zum\stock_predictor\main.py`
4. Zeitplan: Täglich um 06:30

### Mac/Linux – Cron Job
```bash
# Crontab öffnen
crontab -e

# Täglich um 06:30 ausführen (Pfade anpassen!)
30 6 * * * /usr/bin/python3 /home/user/stock_predictor/main.py >> /home/user/stock_predictor/log.txt 2>&1
```

---

## ⚠️ Wichtige Hinweise

1. **Kein Anlagebetrug** – Diese Analyse erhöht statistische Wahrscheinlichkeiten, kann aber KEINE Kursvorhersagen garantieren
2. **Historische Daten** – Vergangenheit sagt nichts über die Zukunft aus
3. **Marktlücken** (Gaps) – Manche Kursbewegungen passieren vor der Börsenöffnung und können nicht durch Analyse vorhersagt werden
4. **Yahoo Finance** – Kostenlos aber manchmal unstabil. Bei Fehlern einfach nochmal ausführen
5. **Sentiment** – Die keyword-basierte Analyse ist vereinfacht. Für bessere Ergebnisse könnte ein BERT-basiertes Modell verwendet werden (erfordert GPU)

---

## 🔧 Anpassungsmöglichkeiten

### Eigene Aktien hinzufügen
In `config.py` → `STOCK_UNIVERSE` die gewünschten Ticker einfügen:
- US-Aktien: `"AAPL"`, `"TSLA"`
- Deutsche Aktien: `"SAP.DE"`, `"SIEMENS.DE"`
- Englische Aktien: `"BATS.L"` (London)

### Gewichtungen ändern
In `config.py` → `WEIGHTS` die Prozentsätze anpassen (müssen auf 1.0 ergeben)

### Mehr/Weniger Aktien ausgeben
In `config.py` → `TOP_N` ändern
