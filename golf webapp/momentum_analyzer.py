# ============================================================
# momentum_analyzer.py – Momentum & Volatilitätsanalyse
# ============================================================
# Berechnet:
#   - Momentum über verschiedene Zeitfenster
#   - ATR (Average True Range) → Zeigt ob 2%+ überhaupt möglich
#   - Volumen-Analyse (unusual volume = Insider-Interesse?)
#   - RSI (Relative Strength Index)

import pandas as pd
import numpy as np
import config


def calc_momentum(df: pd.DataFrame, windows: list[int] = config.MOMENTUM_WINDOWS) -> dict:
    """
    Berechnet die prozentuale Änderung über verschiedene Zeitfenster.
    Positives Momentum = Aktie war in den letzten X Tagen gestiegen.
    """
    close = df["Close"].squeeze()
    momentum = {}

    for w in windows:
        if len(close) > w:
            # Prozentuale Änderung vor w Handelstagen bis heute
            momentum[f"mom_{w}d"] = float((close.iloc[-1] - close.iloc[-1 - w]) / close.iloc[-1 - w] * 100)
        else:
            momentum[f"mom_{w}d"] = 0.0

    return momentum


def calc_atr(df: pd.DataFrame, period: int = 14) -> float:
    """
    Average True Range – Durchschnittliche Tagesbewegung in Prozent.
    Wenn ATR < 1.5% → diese Aktie bewegt sich selten um 2%+ → wird herausgefiltert.
    """
    high = df["High"].squeeze()
    low  = df["Low"].squeeze()
    close = df["Close"].squeeze()

    # True Range berechnen
    tr1 = high - low
    tr2 = (high - close.shift(1)).abs()
    tr3 = (low  - close.shift(1)).abs()

    true_range = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)

    # ATR als Prozentsatz des Kurses
    atr_values = true_range / close * 100
    atr = float(atr_values.tail(period).mean())

    return atr


def calc_volume_ratio(df: pd.DataFrame, window: int = 20) -> float:
    """
    Verhältnis: Heutiges Volumen / Durchschnitt der letzten 20 Tage.
    > 1.5 = ungewöhnlich hohes Volumen → Interesse steigt.
    """
    volume = df["Volume"].squeeze()

    if len(volume) < window + 1:
        return 1.0

    avg_volume = float(volume.iloc[-1 - window:-1].mean())
    if avg_volume == 0:
        return 1.0

    return float(volume.iloc[-1] / avg_volume)


def calc_rsi(df: pd.DataFrame, period: int = 14) -> float:
    """
    Relative Strength Index (0-100).
    > 70 = Überkauft (Vorsicht)
    < 30 = Überverkauft (mögliche Umkehr nach oben)
    30-70 = Normal
    """
    close = df["Close"].squeeze()
    delta = close.diff()

    gain = delta.clip(lower=0)
    loss = (-delta).clip(lower=0)

    avg_gain = gain.tail(period).mean()
    avg_loss = loss.tail(period).mean()

    if avg_loss == 0:
        return 100.0

    rs = avg_gain / avg_loss
    rsi = 100 - (100 / (1 + rs))

    return float(rsi)


def calc_ema_crossover(df: pd.DataFrame) -> float:
    """
    EMA 9 vs EMA 21 Crossover Signal.
    Wenn EMA9 > EMA21 und der Abstand zunimmt → bullishes Signal.
    Gibt einen Score von -1 (bearish) bis +1 (bullish) zurück.
    """
    close = df["Close"].squeeze()

    if len(close) < 25:
        return 0.0

    ema9  = close.ewm(span=9, adjust=False).mean()
    ema21 = close.ewm(span=21, adjust=False).mean()

    # Aktueller Abstand
    gap_today     = float(ema9.iloc[-1] - ema21.iloc[-1])
    gap_yesterday = float(ema9.iloc[-2] - ema21.iloc[-2])

    # Normalisieren auf -1 bis +1
    if gap_today > 0 and gap_today > gap_yesterday:
        return min(gap_today / float(close.iloc[-1]) * 10, 1.0)   # Bullish
    elif gap_today < 0 and gap_today < gap_yesterday:
        return max(gap_today / float(close.iloc[-1]) * 10, -1.0)  # Bearish
    else:
        return 0.0


def analyze_momentum(df: pd.DataFrame) -> dict:
    """
    Hauptfunktion: Führt alle Momentum/Volatilität-Analysen aus.
    Gibt ein Dict mit allen Ergebnissen zurück.
    """
    momentum = calc_momentum(df)
    atr            = calc_atr(df)
    volume_ratio   = calc_volume_ratio(df)
    rsi            = calc_rsi(df)
    ema_cross      = calc_ema_crossover(df)

    # ── Momentum-Score berechnen (0 bis 1) ──
    # Gewichtete Kombination aus verschiedenen Zeitfenstern
    windows = config.MOMENTUM_WINDOWS
    mom_values = [momentum.get(f"mom_{w}d", 0) for w in windows]

    # Kurzfristig (1d, 5d) wird stärker gewichtet als langfristig
    weights = [0.40, 0.30, 0.20, 0.10]
    weighted_mom = sum(m * w for m, w in zip(mom_values, weights))

    # Auf 0-1 skalieren: -10% → 0, +10% → 1, 0% → 0.5
    momentum_score = max(0.0, min(1.0, (weighted_mom + 10) / 20))

    # EMA-Crossover einfließen lassen
    momentum_score = momentum_score * 0.8 + (ema_cross + 1) / 2 * 0.2

    # RSI-Bonus: Überverkaufte Aktien bekommen einen kleinen Bonus
    rsi_bonus = 0.0
    if rsi < 30:
        rsi_bonus = 0.10   # Überverkauft → mögliche Umkehr
    elif rsi > 70:
        rsi_bonus = -0.05  # Überkauft → etwas vorsichtiger

    momentum_score = max(0.0, min(1.0, momentum_score + rsi_bonus))

    # ── Volatilität-Score (0 bis 1) ──
    # Höhere ATR = höhere Chance auf 2%+ Bewegung
    # ATR von 2% → Score 0.5, ATR von 4% → Score 1.0
    volatility_score = min(1.0, atr / 4.0)

    return {
        # Rohdaten
        "momentum":      momentum,
        "atr_percent":   round(atr, 3),
        "volume_ratio":  round(volume_ratio, 2),
        "rsi":           round(rsi, 1),
        "ema_crossover": round(ema_cross, 3),
        # Scores (0 bis 1)
        "momentum_score":   round(momentum_score, 3),
        "volatility_score": round(volatility_score, 3),
    }
