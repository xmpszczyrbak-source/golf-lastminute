# ============================================================
# bubble_detector.py – Bubble-Erkennung & Bewertungsanalyse
# ============================================================
# Erkennt ob eine Aktie in einer Bubble läuft basierend auf:
#   - P/E Ratio vs. historische Sektordurchschnitte
#   - Nähe zum 52-Wochen-Hoch
#   - Kurs vs. EMA200 (langfristiger Trend)
#   - Sektorspezifische Bubble-Indikatoren (z.B. KI-Bubble)
#
# Ein hoher Bubble-Score bedeutet MEHR Risiko → wird abgezogen.

import pandas as pd
import numpy as np


# ─── SEKTORSPEZIFISCHE P/E BENCHMARKS ─────────────────────────
# Durchschnittliche P/E Ratios pro Sektor (2024 Referenz)
# Wenn eine Aktie signifikant darüber liegt → Bubble-Verdacht
SECTOR_PE_BENCHMARKS = {
    "Technology":          30.0,
    "Healthcare":          25.0,
    "Financial Services":  15.0,
    "Consumer Cyclical":   22.0,
    "Consumer Defensive":  20.0,
    "Industrials":         22.0,
    "Energy":              12.0,
    "Basic Materials":     18.0,
    "Real Estate":         35.0,   # REITs haben naturgemäß hohes P/E
    "Utilities":           18.0,
    "Communication Services": 25.0,
    "Unknown":             25.0,   # Default
}

# ─── KI-BUBBLE KEYWORDS (Aktien die in der KI-Bubble mitreißen) ──
AI_BUBBLE_KEYWORDS = [
    "artificial intelligence", "ai ", " ai", "machine learning",
    "deep learning", "neural network", "generative ai", "llm",
    "chatgpt", "gpu", "data center", "cloud computing",
    "künstliche intelligenz", "ki ", " ki",
]

# ─── HISTORISCHE BUBBLE-THEMEN ────────────────────────────────
# Aktien die direkt in bekannten Bubble-Sektoren sind
BUBBLE_SECTOR_TICKERS = {
    "ai_bubble":   ["NVDA", "AMD", "MSFT", "GOOGL", "META", "AMZN", "ORCL", "AVGO"],
    "ev_bubble":   ["TSLA", "NIO", "RIVN", "LCID", "FISV"],
    "crypto_adj":  ["COINB", "MicroStrategy"],
}


def calc_pe_bubble_score(info: dict) -> float:
    """
    Vergleicht das P/E der Aktie mit dem Sektordurchschnitt.
    Gibt einen Score von 0 (keine Bubble) bis 1 (extreme Bubble) zurück.
    """
    pe = info.get("pe_ratio")
    sector = info.get("sector", "Unknown")

    if pe is None or pe <= 0:
        return 0.3  # Neutral wenn keine Daten

    benchmark = SECTOR_PE_BENCHMARKS.get(sector, 25.0)

    # Verhältnis: Wie viel mal höher als der Benchmark?
    ratio = pe / benchmark

    if ratio <= 1.0:
        return 0.0       # Unter dem Sektordurchschnitt → keine Bubble
    elif ratio <= 1.5:
        return 0.2       # Leicht über Durchschnitt
    elif ratio <= 2.0:
        return 0.4       # Deutlich über Durchschnitt
    elif ratio <= 3.0:
        return 0.65      # Stark überbewertet
    else:
        return 0.9       # Extreme Überbewerntung → Bubble


def calc_52week_proximity(info: dict) -> float:
    """
    Wie nahe ist die Aktie am 52-Wochen-Hoch?
    Nahe am Hoch + starkes Momentum = höheres Bubble-Risiko.
    """
    current = info.get("current_price")
    high_52 = info.get("52_week_high")

    if current is None or high_52 is None or high_52 == 0:
        return 0.3

    proximity = current / high_52  # 1.0 = am Hoch, 0.5 = Hälfte

    if proximity >= 0.98:
        return 0.7    # Am 52-Wochen-Hoch → erhöhtes Risiko
    elif proximity >= 0.90:
        return 0.4
    elif proximity >= 0.80:
        return 0.2
    else:
        return 0.0


def calc_ema200_deviation(df: pd.DataFrame) -> float:
    """
    Wie weit liegt der Kurs über der EMA200 (langfristiger Trend)?
    Extreme Abweichung nach oben = Bubble-Signal.
    """
    close = df["Close"].squeeze()

    if len(close) < 60:  # Zu wenig Daten für EMA200, verwende was da ist
        ema_period = max(20, len(close) // 2)
    else:
        ema_period = min(200, len(close))

    ema = close.ewm(span=ema_period, adjust=False).mean()

    current_price = float(close.iloc[-1])
    current_ema   = float(ema.iloc[-1])

    if current_ema == 0:
        return 0.3

    # Prozentuale Abweichung
    deviation = (current_price - current_ema) / current_ema * 100

    if deviation > 40:
        return 0.9    # 40%+ über EMA → extreme Bubble
    elif deviation > 25:
        return 0.7
    elif deviation > 15:
        return 0.5
    elif deviation > 8:
        return 0.3
    elif deviation > 0:
        return 0.1
    else:
        return 0.0    # Unter der EMA → keine Bubble


def calc_ai_bubble_score(info: dict) -> float:
    """
    Spezielle Analyse für die aktuelle KI-Bubble.
    Aktien die direkt vom KI-Hype profitieren bekommen einen Bubble-Bonus.
    """
    ticker   = info.get("ticker", "")
    industry = info.get("industry", "").lower()
    name     = info.get("name", "").lower()

    score = 0.0

    # Direkter Ticker-Match
    for bubble_type, tickers in BUBBLE_SECTOR_TICKERS.items():
        if ticker in tickers:
            if bubble_type == "ai_bubble":
                score += 0.3   # KI-Bubble Bonus
            else:
                score += 0.15  # Andere Bubbles

    # Industry-Keywords
    ai_industries = ["semiconductor", "software", "cloud", "it services",
                     "data processing", "electronic components"]
    if any(kw in industry for kw in ai_industries):
        score += 0.1

    return min(score, 0.5)  # Max 0.5 Bonus


def analyze_bubble(df: pd.DataFrame, info: dict) -> dict:
    """
    Hauptfunktion: Führt die komplette Bubble-Analyse durch.
    Gibt einen Gesamtscore von 0 (sicher) bis 1 (extreme Bubble) zurück.
    """
    pe_score       = calc_pe_bubble_score(info)
    proximity_score = calc_52week_proximity(info)
    ema_score      = calc_ema200_deviation(df)
    ai_score       = calc_ai_bubble_score(info)

    # Gewichtete Kombination
    bubble_score = (
        pe_score        * 0.35 +
        proximity_score * 0.25 +
        ema_score       * 0.25 +
        ai_score        * 0.15
    )

    bubble_score = max(0.0, min(1.0, bubble_score))

    # Risiko-Label
    if bubble_score > 0.7:
        risk_label = "🔴 HOCHES BUBBLE-RISIKO"
    elif bubble_score > 0.5:
        risk_label = "🟡 MITTLERES BUBBLE-RISIKO"
    elif bubble_score > 0.3:
        risk_label = "🟠 LEICHTES BUBBLE-RISIKO"
    else:
        risk_label = "🟢 NIEDRIG"

    return {
        "bubble_score":     round(bubble_score, 3),
        "pe_score":         round(pe_score, 2),
        "proximity_score":  round(proximity_score, 2),
        "ema_deviation":    round(ema_score, 2),
        "ai_bubble_score":  round(ai_score, 2),
        "risk_label":       risk_label,
    }
