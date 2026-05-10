# ============================================================
# config.py – Zentrale Konfiguration
# ============================================================
# Hier passt du alles an: Watchlist, Gewichtungen, Schwellwerte

# ─── AKTIEN-UNIVERSUM ────────────────────────────────────────
# Füge hier die Tickers ein, die du überwachen willst.
# US-Aktien haben keinen Suffix, Deutsche Aktien .DE, etc.
STOCK_UNIVERSE = [
    # ── US Large Cap / Tech ──
    "AAPL", "MSFT", "GOOGL", "AMZN", "NVDA", "META", "TSLA",
    "AMD", "AVGO", "ORCL", "SALESF", "IBM", "INTC", "SHOP",
    # ── US Finance ──
    "JPM", "GS", "MS", "BAC", "V", "MA",
    # ── US Healthcare ──
    "JNJ", "UNH", "AMGN", "MRNA", "ABBV",
    # ── US Energy ──
    "XOM", "CVX", "NEE",
    # ── US Consumer ──
    "AMZN", "WMT", "COST", "NKE",
    # ── US Industrial ──
    "CAT", "DE", "BA", "GE",
    # ── Deutsche Aktien (Frankfurt) ──
    "SAP.DE", "SIE.DE", "AIXY.DE", "ALV.DE", "BAYN.DE",
    "BASF.DE", "BMW.DE", "DBK.DE", "DTE.DE", "MBG.DE",
    # ── ETFs für Sektoranalyse ──
    "SPY", "QQQ", "IWM", "XLK", "XLF", "XLE", "XLV", "XLI",
]

# ─── ZEITRAUM FÜR HISTORISCHE DATEN ─────────────────────────
HISTORY_DAYS = 90       # Wie viele Handelstage zurückschauen

# ─── MOMENTUM-FENSTER (in Handelstagen) ──────────────────────
MOMENTUM_WINDOWS = [1, 5, 10, 20]   # Kurz-, Mittel-, Langfrist

# ─── GEWICHTUNG DER EINZELNEN SCORES (müssen auf 1.0 ergeben) ─
WEIGHTS = {
    "momentum":   0.30,   # Historisches Momentum
    "volatility": 0.20,   # Hohe Volatilität = kann 2%+ machen
    "sentiment":  0.25,   # News-Sentiment heute
    "sector":     0.15,   # Sektortrend
    "bubble":     0.10,   # Bubble-Risiko (negativ wenn zu hoch)
}

# ─── FILTER-SCHWELLWERTE ─────────────────────────────────────
MIN_VOLUME_RATIO = 1.2    # Volumen heute muss > 120% des 20T-Durchschnitts sein
MIN_ATR_PERCENT  = 1.5    # ATR(14) muss mindestens 1.5% betragen (kann 2%+ bewegen)
MAX_BUBBLE_SCORE = 0.75   # Wenn Bubble-Score > 0.75 → wird herausgefiltert

# ─── OUTPUT ──────────────────────────────────────────────────
TOP_N = 10                # Wie viele Aktien in der Watchlist ausgeben
OUTPUT_FILE = "watchlist_output.txt"  # Auch in Datei speichern

# ─── SCHEDULER ───────────────────────────────────────────────
DAILY_RUN_TIME = "06:30"  # Uhrzeit morgens (24h Format, deine Zeitzone)
