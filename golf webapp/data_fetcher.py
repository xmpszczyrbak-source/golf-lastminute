# ============================================================
# data_fetcher.py – Daten von Yahoo Finance holen
# ============================================================
# Verantwortlich für:
#   - Historische Kursdaten (OHLCV)
#   - Aktuelle News-Headlines
#   - Fundamentaldaten (P/E, Sektor, etc.)

import yfinance as yf
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import config


def get_stock_data(ticker: str, period_days: int = config.HISTORY_DAYS) -> pd.DataFrame | None:
    """
    Lädt historische Kursdaten für einen Ticker.
    Gibt DataFrame mit OHLCV zurück oder None bei Fehler.
    """
    try:
        end_date = datetime.today()
        # Mehr Tage anfragen als nötig, damit Handelsfrei-Tage kompensiert werden
        start_date = end_date - timedelta(days=int(period_days * 1.5))

        df = yf.download(
            ticker,
            start=start_date.strftime("%Y-%m-%d"),
            end=end_date.strftime("%Y-%m-%d"),
            progress=False,
            auto_adjust=True
        )

        if df.empty or len(df) < 10:
            return None

        # Spalten flach machen (yfinance gibt manchmal MultiIndex zurück)
        if isinstance(df.columns, pd.MultiIndex):
            df.columns = df.columns.get_level_values(0)

        # Nur die letzten N Handelstage behalten
        df = df.tail(period_days).copy()
        df.index = pd.to_datetime(df.index)

        return df

    except Exception as e:
        print(f"  ⚠ Fehler beim Laden von {ticker}: {e}")
        return None


def get_stock_info(ticker: str) -> dict:
    """
    Lädt Fundamentaldaten: P/E Ratio, Sektor, Marktkapitalisierung, etc.
    """
    try:
        stock = yf.Ticker(ticker)
        info = stock.info

        return {
            "ticker":          ticker,
            "name":            info.get("longName", info.get("shortName", ticker)),
            "sector":          info.get("sector", "Unknown"),
            "industry":        info.get("industry", "Unknown"),
            "pe_ratio":        info.get("trailingPE", None),
            "forward_pe":      info.get("forwardPE", None),
            "market_cap":      info.get("marketCap", None),
            "52_week_high":    info.get("fiftyTwoWeekHigh", None),
            "52_week_low":     info.get("fiftyTwoWeekLow", None),
            "current_price":   info.get("regularMarketPrice",
                               info.get("previousClose", None)),
            "beta":            info.get("beta", None),
            "dividend_yield":  info.get("dividendYield", None),
        }

    except Exception as e:
        print(f"  ⚠ Fehler bei Info-Abruf für {ticker}: {e}")
        return {"ticker": ticker, "name": ticker, "sector": "Unknown",
                "industry": "Unknown", "pe_ratio": None, "forward_pe": None,
                "market_cap": None, "52_week_high": None, "52_week_low": None,
                "current_price": None, "beta": None, "dividend_yield": None}


def get_news(ticker: str, max_articles: int = 5) -> list[dict]:
    """
    Lädt die neuesten News-Headlines für einen Ticker.
    Gibt Liste von Dicts mit 'title' und 'summary' zurück.
    """
    try:
        stock = yf.Ticker(ticker)
        news_list = stock.news

        articles = []
        for article in news_list[:max_articles]:
            articles.append({
                "title":   article.get("title", ""),
                "summary": article.get("summary", ""),
                "source":  article.get("publisher", ""),
                "time":    article.get("timestamp", 0),
            })

        return articles

    except Exception as e:
        print(f"  ⚠ Fehler bei News-Abruf für {ticker}: {e}")
        return []


def load_all_data(universe: list[str] = config.STOCK_UNIVERSE) -> dict:
    """
    Hauptfunktion: Lädt alle Daten für das gesamte Universum.
    Gibt ein Dict zurück:
        {
            ticker: {
                "price_data": DataFrame,
                "info":       dict,
                "news":       list
            }
        }
    """
    all_data = {}
    total = len(universe)

    print(f"\n📥 Lade Daten für {total} Aktien...\n")

    for i, ticker in enumerate(universe):
        print(f"  [{i+1}/{total}] {ticker}...", end=" ", flush=True)

        price_data = get_stock_data(ticker)
        if price_data is None:
            print("⛔ übersprungen")
            continue

        info = get_stock_info(ticker)
        news = get_news(ticker)

        all_data[ticker] = {
            "price_data": price_data,
            "info":       info,
            "news":       news,
        }
        print("✅")

    print(f"\n✔ {len(all_data)} von {total} Aktien erfolgreich geladen.\n")
    return all_data
