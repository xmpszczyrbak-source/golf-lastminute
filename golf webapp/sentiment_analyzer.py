# ============================================================
# sentiment_analyzer.py – News-Sentiment-Analyse
# ============================================================
# Analysiert die News-Headlines einer Aktie ohne externe API.
# Nutzt Keyword-basierte Sentiment-Erkennung + Gewichtung.
#
# Warum keine Transformer/BERT?
#   → Zu langsam für 50+ Aktien täglich ohne GPU.
#   → Keyword-Ansatz ist für Finanznachrichten überraschend gut.

import re
from datetime import datetime, timezone


# ─── KEYWORD-LISTEN (positiv / negativ / neutral modifizierend) ───

POSITIVE_KEYWORDS = {
    # Starke positive Signale (Gewicht 2)
    "strong": ["beat", "exceeded", "surpass", "record revenue", "record earnings",
               "all-time high", "breakthrough", "fda approval", "approved",
               "massive growth", "huge demand", "blowout", "spectacular",
               "rally", "surge", "soar", "jump", "spike", "boom",
               "upgrade", "upgraded", "outperform", "overweight",
               "contract won", "awarded contract", "partnership announced",
               "acquisition target", "takeover bid", "buyout offer",
               "raised guidance", "increased dividend", "share buyback",
               "stock split", "ipo", "listing"],

    # Normale positive Signale (Gewicht 1)
    "normal": ["growth", "increase", "profit", "gain", "positive", "strong",
               "expand", "expansion", "new product", "launch", "innovation",
               "market share", "leadership", "outgrew", "ahead",
               "bullish", "optimistic", "confident", "promising",
               "revenue growth", "earnings growth", "margin improvement",
               "good results", "better than expected", "top line",
               "momentum", "accelerating", "rebound", "recovery",
               "analyst raises", "price target raised", "buy rating",
               "best performer", "winner", "leading", "dominates",
               # Deutsche Schlagwörter
               "anstieg", "gewinn", "wachstum", "rekord", "positiv",
               "einigung", "vertrag", "genehmigung"],
}

NEGATIVE_KEYWORDS = {
    # Starke negative Signale (Gewicht 2)
    "strong": ["crash", "plunge", "collapse", "bankruptcy", "fraud",
               "sec investigation", "lawsuit", "class action",
               "missed earnings", "missed revenue", "warning",
               "profit warning", "revenue miss", "downgrade", "downgraded",
               "underperform", "sell rating", "avoid",
               "recall", "ban", "suspended", "halted trading",
               "layoffs", "restructuring charges", "write-down",
               "ceo fired", "ceo resigned", "scandal",
               "debt crisis", "default", "sanctions"],

    # Normale negative Signale (Gewicht 1)
    "normal": ["decline", "drop", "fall", "loss", "negative", "weak",
               "slow", "slowdown", "concern", "risk", "threat",
               "struggle", "challenge", "difficult", "disappointing",
               "below expectations", "underwhelming", "bearish",
               "pessimistic", "volatile", "uncertainty", "headwind",
               "sell-off", "selloff", "retreat", "slump",
               "price target cut", "reduced guidance", "lowered outlook",
               # Deutsche Schlagwörter
               "rückgang", "verlust", "krise", "probleme", "negativ",
               "abfall", "schwach", "warnung"],
}

# Wörter die den Sentiment verstärken
AMPLIFIERS = ["very", "extremely", "significantly", "massive", "huge",
              "major", "enormous", "critical", "devastating", "unprecedented",
              "stark", "sehr", "erheblich", "massiv"]

# Wörter die den Sentiment abschwächen
DAMPENERS = ["slightly", "somewhat", "marginally", "modest", "mild",
             "leicht", "etwas", "gering"]


def _normalize_text(text: str) -> str:
    """Text für Analyse normalisieren."""
    text = text.lower().strip()
    text = re.sub(r'[^\w\s]', ' ', text)  # Sonderzeichen entfernen
    text = re.sub(r'\s+', ' ', text)       # Mehrfache Leerzeichen
    return text


def _score_text(text: str) -> float:
    """
    Gibt einen Sentiment-Score für einen einzelnen Text zurück.
    Range: -2.0 (sehr negativ) bis +2.0 (sehr positiv)
    """
    normalized = _normalize_text(text)
    words = normalized.split()
    score = 0.0

    # Verstärker/Abschwächer erkennen
    has_amplifier = any(amp in normalized for amp in AMPLIFIERS)
    has_dampener  = any(dmp in normalized for dmp in DAMPENERS)
    multiplier = 1.5 if has_amplifier else (0.6 if has_dampener else 1.0)

    # Positive Keywords prüfen
    for keyword in POSITIVE_KEYWORDS["strong"]:
        if keyword in normalized:
            score += 2.0 * multiplier

    for keyword in POSITIVE_KEYWORDS["normal"]:
        if keyword in normalized:
            score += 1.0 * multiplier

    # Negative Keywords prüfen
    for keyword in NEGATIVE_KEYWORDS["strong"]:
        if keyword in normalized:
            score -= 2.0 * multiplier

    for keyword in NEGATIVE_KEYWORDS["normal"]:
        if keyword in normalized:
            score -= 1.0 * multiplier

    # Normalisieren auf -2 bis +2
    score = max(-2.0, min(2.0, score))

    return score


def _recency_weight(timestamp: int) -> float:
    """
    Neuere Nachrichten bekommen höheres Gewicht.
    Heute: 1.0, Gestern: 0.6, 2 Tage alt: 0.3, älter: 0.1
    """
    if timestamp == 0:
        return 0.3

    now = datetime.now(timezone.utc).timestamp()
    hours_ago = (now - timestamp) / 3600

    if hours_ago < 24:
        return 1.0
    elif hours_ago < 48:
        return 0.6
    elif hours_ago < 72:
        return 0.3
    else:
        return 0.1


def analyze_sentiment(news_list: list[dict]) -> dict:
    """
    Hauptfunktion: Analysiert alle News für eine Aktie.
    Gibt Sentiment-Score und Details zurück.
    """
    if not news_list:
        return {
            "sentiment_score": 0.5,   # Neutral wenn keine News
            "raw_scores": [],
            "summary": "Keine News verfügbar",
            "article_count": 0,
        }

    scored_articles = []
    weighted_sum = 0.0
    weight_total = 0.0

    for article in news_list:
        title   = article.get("title", "")
        summary = article.get("summary", "")
        time_ts = article.get("time", 0)

        # Titel wird doppelt so gewichtet wie Summary
        title_score   = _score_text(title)
        summary_score = _score_text(summary) if summary else 0.0
        combined_score = title_score * 0.6 + summary_score * 0.4

        # Zeitgewicht
        recency = _recency_weight(time_ts)

        scored_articles.append({
            "title":    title,
            "score":    round(combined_score, 2),
            "recency":  recency,
        })

        weighted_sum  += combined_score * recency
        weight_total  += recency

    # Gewichteter Durchschnitt
    if weight_total > 0:
        avg_score = weighted_sum / weight_total
    else:
        avg_score = 0.0

    # Von [-2, +2] auf [0, 1] skalieren
    sentiment_score = (avg_score + 2.0) / 4.0
    sentiment_score = max(0.0, min(1.0, sentiment_score))

    # Summary-Text
    if sentiment_score > 0.65:
        summary_text = "Positives Sentiment in aktuellen News"
    elif sentiment_score < 0.35:
        summary_text = "Negatives Sentiment in aktuellen News"
    else:
        summary_text = "Gemischtes/Neutrales Sentiment"

    return {
        "sentiment_score": round(sentiment_score, 3),
        "raw_scores":      scored_articles,
        "summary":         summary_text,
        "article_count":   len(news_list),
    }
