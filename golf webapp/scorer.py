# ============================================================
# scorer.py – Gesamtbewertung & Ranking
# ============================================================
# Kombiniert alle Einzelanalysen zu einem finalen Score.
# Wendet Filter an und erstellt die priorisierte Watchlist.

import config
import momentum_analyzer
import sentiment_analyzer
import bubble_detector
import sector_analyzer


def score_single_stock(ticker: str, stock_data: dict,
                       sector_data: dict, market_data: dict) -> dict | None:
    """
    Bewertet eine einzelne Aktie vollständig.
    Gibt None zurück wenn die Aktie durch einen Filter herausfällt.
    """
    df   = stock_data["price_data"]
    info = stock_data["info"]
    news = stock_data["news"]

    # ── SCHRITT 1: Einzelanalysen ausführen ──
    mom_result  = momentum_analyzer.analyze_momentum(df)
    sent_result = sentiment_analyzer.analyze_sentiment(news)
    bub_result  = bubble_detector.analyze_bubble(df, info)
    sec_result  = sector_analyzer.analyze_sector(
                      info.get("sector", "Unknown"), sector_data, market_data)

    # ── SCHRITT 2: Filter anwenden ──

    # Filter 1: ATR zu niedrig → kann keine 2%+ Bewegung machen
    if mom_result["atr_percent"] < config.MIN_ATR_PERCENT:
        return None  # Herausgefiltert

    # Filter 2: Volumen zu niedrig → zu wenig Interesse
    if mom_result["volume_ratio"] < config.MIN_VOLUME_RATIO:
        return None  # Herausgefiltert

    # Filter 3: Bubble-Score zu hoch → zu riskant
    if bub_result["bubble_score"] > config.MAX_BUBBLE_SCORE:
        return None  # Herausgefiltert

    # ── SCHRITT 3: Gesamtscore berechnen ──
    weights = config.WEIGHTS

    # Einzelne Scores (alle zwischen 0 und 1)
    momentum_score   = mom_result["momentum_score"]
    volatility_score = mom_result["volatility_score"]
    sentiment_score  = sent_result["sentiment_score"]
    sector_score     = sec_result["sector_score"]

    # Bubble-Score wird ABGEZOGEN (höheres Risiko = niedrigerer Score)
    # bubble_score von 0-1 wird auf einen Strafe-Faktor umgerechnet:
    # bubble 0.0 → Faktor 1.0 (kein Abzug)
    # bubble 0.5 → Faktor 0.75
    # bubble 0.75 → Faktor 0.5
    bubble_penalty = 1.0 - (bub_result["bubble_score"] * 0.5)

    # Gewichteter Score (ohne Bubble-Strafe)
    raw_score = (
        momentum_score   * weights["momentum"]   +
        volatility_score * weights["volatility"] +
        sentiment_score  * weights["sentiment"]  +
        sector_score     * weights["sector"]
    )

    # Bubble-Strafe anwenden
    # Der Bubble-Anteil (10%) wird durch die Strafe modifiziert
    bubble_component = (1.0 - bub_result["bubble_score"]) * weights["bubble"]
    final_score = raw_score + bubble_component

    final_score = max(0.0, min(1.0, final_score))

    # ── SCHRITT 4: Ergebnis zusammenbauen ──
    return {
        # Grunddaten
        "ticker":          ticker,
        "name":            info.get("name", ticker),
        "sector":          info.get("sector", "Unknown"),
        "current_price":   info.get("current_price"),
        "market_cap":      info.get("market_cap"),

        # Einzelscores
        "momentum_score":   round(momentum_score, 3),
        "volatility_score": round(volatility_score, 3),
        "sentiment_score":  round(sentiment_score, 3),
        "sector_score":     round(sector_score, 3),
        "bubble_score":     round(bub_result["bubble_score"], 3),

        # Detaildaten
        "atr_percent":     mom_result["atr_percent"],
        "volume_ratio":    mom_result["volume_ratio"],
        "rsi":             mom_result["rsi"],
        "momentum_1d":     mom_result["momentum"]["mom_1d"],
        "momentum_5d":     mom_result["momentum"]["mom_5d"],
        "sentiment_summary": sent_result["summary"],
        "bubble_risk":     bub_result["risk_label"],
        "market_trend":    sec_result["market_trend"],

        # Finalscore
        "final_score": round(final_score, 3),
    }


def generate_watchlist(all_data: dict, sector_data: dict, market_data: dict) -> list[dict]:
    """
    Hauptfunktion: Bewertet alle Aktien und erstellt die Watchlist.
    """
    print("📊 Bewerte Aktien und erstelle Watchlist...\n")

    results = []
    filtered_count = 0

    for ticker, stock_data in all_data.items():
        result = score_single_stock(ticker, stock_data, sector_data, market_data)

        if result is None:
            filtered_count += 1
        else:
            results.append(result)

    print(f"  ├── {len(results)} Aktien bestanden die Filter")
    print(f"  └── {filtered_count} Aktien wurden herausgefiltert\n")

    # Nach Final-Score sortieren (absteigend)
    results.sort(key=lambda x: x["final_score"], reverse=True)

    # Nur die Top-N zurückgeben
    return results[:config.TOP_N]
