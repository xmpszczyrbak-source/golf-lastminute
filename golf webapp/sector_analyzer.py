# ============================================================
# sector_analyzer.py – Sektorrotation & Makrotrend-Analyse
# ============================================================
# Nutzt Sektor-ETFs um zu erkennen, welche Sektoren aktuell
# "hot" sind. Aktien in starken Sektoren haben statistische
# Vorteile (Sektorrotation-Effekt).
#
# Sektorzuordnung von Aktien zu ETFs:
#   XLK = Technology     XLF = Financials
#   XLE = Energy         XLV = Healthcare
#   XLI = Industrials    XLB = Materials
#   XLY = Consumer Disc.  XLP = Consumer Staples

import pandas as pd
import numpy as np
import data_fetcher


# ─── SEKTOR-ETF MAPPING ──────────────────────────────────────
SECTOR_ETFS = {
    "Technology":            "XLK",
    "Financial Services":    "XLF",
    "Energy":                "XLE",
    "Healthcare":            "XLV",
    "Industrials":           "XLI",
    "Basic Materials":       "XLB",
    "Consumer Cyclical":     "XLY",
    "Consumer Defensive":    "XLP",
    "Communication Services":"XLC",
    "Real Estate":           "XLRE",
    "Utilities":             "XLU",
}

# Gesamtmarkt-ETFs für Markt-Trend-Analyse
MARKET_ETFS = {
    "SP500":      "SPY",    # S&P 500
    "Nasdaq":     "QQQ",    # Nasdaq 100
    "SmallCap":   "IWM",    # Russell 2000
    "VIX_proxy":  "VIX",    # Volatility Index (nicht immer verfügbar)
}


def calc_etf_momentum(df: pd.DataFrame) -> dict:
    """
    Berechnet Momentum für ein ETF über verschiedene Zeitfenster.
    """
    close = df["Close"].squeeze()

    mom_1d  = float((close.iloc[-1] - close.iloc[-2]) / close.iloc[-2] * 100) if len(close) > 1 else 0
    mom_5d  = float((close.iloc[-1] - close.iloc[-6]) / close.iloc[-6] * 100) if len(close) > 5 else 0
    mom_20d = float((close.iloc[-1] - close.iloc[-21]) / close.iloc[-21] * 100) if len(close) > 20 else 0

    return {"1d": mom_1d, "5d": mom_5d, "20d": mom_20d}


def load_sector_data() -> dict:
    """
    Lädt Kursdaten für alle Sektor-ETFs.
    """
    sector_data = {}

    print("  📊 Lade Sektor-ETF-Daten...")
    for sector, etf in SECTOR_ETFS.items():
        df = data_fetcher.get_stock_data(etf, period_days=60)
        if df is not None:
            sector_data[sector] = {
                "etf":      etf,
                "data":     df,
                "momentum": calc_etf_momentum(df),
            }

    return sector_data


def load_market_data() -> dict:
    """
    Lädt Gesamtmarkt-ETF-Daten (SPY, QQQ, IWM).
    """
    market_data = {}

    print("  📊 Lade Markt-ETF-Daten...")
    for name, etf in MARKET_ETFS.items():
        df = data_fetcher.get_stock_data(etf, period_days=60)
        if df is not None:
            market_data[name] = {
                "etf":      etf,
                "data":     df,
                "momentum": calc_etf_momentum(df),
            }

    return market_data


def get_sector_score(sector: str, sector_data: dict) -> float:
    """
    Gibt einen Score (0-1) für einen Sektor zurück.
    Basiert auf kurzfristigem und mittelfristigem Momentum des Sektor-ETFs.
    """
    if sector not in sector_data:
        return 0.5  # Neutral wenn keine Daten

    mom = sector_data[sector]["momentum"]

    # Gewichtete Kombination: Kurz stärker gewichtet
    combined = mom["1d"] * 0.4 + mom["5d"] * 0.35 + mom["20d"] * 0.25

    # Von ca. [-5%, +5%] auf [0, 1] skalieren
    score = (combined + 5) / 10
    return max(0.0, min(1.0, score))


def get_market_trend(market_data: dict) -> dict:
    """
    Analysiert den Overall-Markttrend.
    Wenn der Gesamtmarkt positiv läuft → höhere Wahrscheinlichkeit
    dass einzelne Aktien auch steigen.
    """
    if not market_data:
        return {"trend": "neutral", "score": 0.5, "details": {}}

    details = {}
    scores = []

    for name, data in market_data.items():
        if name == "VIX_proxy":
            continue  # VIX-Daten oft nicht verfügbar
        mom = data["momentum"]
        details[name] = mom
        # Score für diesen Index
        combined = mom["1d"] * 0.5 + mom["5d"] * 0.3 + mom["20d"] * 0.2
        scores.append(combined)

    if scores:
        avg_score = sum(scores) / len(scores)
    else:
        avg_score = 0.0

    # Trend-Label
    if avg_score > 0.5:
        trend = "bullish"
    elif avg_score < -0.5:
        trend = "bearish"
    else:
        trend = "neutral"

    # Auf 0-1 skalieren
    market_score = (avg_score + 3) / 6  # Range: [-3, +3] → [0, 1]
    market_score = max(0.0, min(1.0, market_score))

    return {
        "trend":   trend,
        "score":   round(market_score, 3),
        "details": details,
    }


def analyze_sector(ticker_sector: str, sector_data: dict, market_data: dict) -> dict:
    """
    Hauptfunktion: Gibt den Sektor-Score für eine einzelne Aktie zurück.
    Kombiniert Sektor-Momentum + Overall-Markttrend.
    """
    sector_score  = get_sector_score(ticker_sector, sector_data)
    market_trend  = get_market_trend(market_data)
    market_score  = market_trend["score"]

    # Kombination: 60% Sektor, 40% Gesamtmarkt
    combined_score = sector_score * 0.6 + market_score * 0.4

    return {
        "sector_score":   round(combined_score, 3),
        "sector_raw":     round(sector_score, 3),
        "market_trend":   market_trend["trend"],
        "market_score":   round(market_score, 3),
    }
