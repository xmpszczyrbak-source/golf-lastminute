# ============================================================
# main.py – Hauptprogramm
# ============================================================
# Orchestriert den gesamten Ablauf:
#   1. Daten laden
#   2. Sektordaten laden
#   3. Aktien bewerten & filtern
#   4. Watchlist ausgeben
#   5. In Datei speichern

import sys
import os
from datetime import datetime
from colorama import init, Fore, Style
from tabulate import tabulate

import config
import data_fetcher
import sector_analyzer
import scorer

# Colorama initialisieren (Windows-Kompatibilität)
init(autoreset=True)


def format_market_cap(cap) -> str:
    """Marktkapitalisierung formatieren."""
    if cap is None:
        return "N/A"
    if cap >= 1e12:
        return f"${cap/1e12:.1f}T"
    elif cap >= 1e9:
        return f"${cap/1e9:.1f}B"
    elif cap >= 1e6:
        return f"${cap/1e6:.0f}M"
    else:
        return f"${cap:,.0f}"


def score_to_bar(score: float, width: int = 20) -> str:
    """Score als Fortschrittsbalken darstellen."""
    filled = int(score * width)
    bar = "█" * filled + "░" * (width - filled)

    if score > 0.7:
        color = Fore.GREEN
    elif score > 0.4:
        color = Fore.YELLOW
    else:
        color = Fore.RED

    return f"{color}{bar}{Style.RESET_ALL}"


def print_header():
    """Programmkopf ausgeben."""
    now = datetime.now().strftime("%A, %d.%m.%Y %H:%M")

    print("\n" + "=" * 75)
    print(Fore.CYAN + Style.BRIGHT)
    print("  📈  STOCK WATCHLIST GENERATOR")
    print(f"      Tägliche Analyse – {now}")
    print(Style.RESET_ALL + "=" * 75)


def print_market_overview(market_data: dict):
    """Marktübersicht ausgeben."""
    trend = sector_analyzer.get_market_trend(market_data)

    trend_color = Fore.GREEN if trend["trend"] == "bullish" else (
                  Fore.RED if trend["trend"] == "bearish" else Fore.YELLOW)

    print(f"\n{Style.BRIGHT}📊 MARKTÜBERSICHT{Style.RESET_ALL}")
    print(f"   Gesamttrend: {trend_color}{trend['trend'].upper()}{Style.RESET_ALL}")

    if trend["details"]:
        print(f"   {'Index':<12} {'Heute':>8} {'5 Tage':>8} {'20 Tage':>8}")
        print(f"   {'─'*12} {'─'*8} {'─'*8} {'─'*8}")
        for name, mom in trend["details"].items():
            color_1d = Fore.GREEN if mom["1d"] > 0 else Fore.RED
            print(f"   {name:<12} {color_1d}{mom['1d']:>+7.2f}%{Style.RESET_ALL} "
                  f"{mom['5d']:>+7.2f}% {mom['20d']:>+7.2f}%")


def print_watchlist(watchlist: list[dict]):
    """Die Watchlist formatiert ausgeben."""
    if not watchlist:
        print(f"\n{Fore.RED}❌ Keine Aktien haben alle Filter bestanden.{Style.RESET_ALL}")
        print("   Tipp: Senke MIN_VOLUME_RATIO oder MIN_ATR_PERCENT in config.py")
        return

    print(f"\n{'=' * 75}")
    print(f"{Style.BRIGHT}{Fore.GREEN}  🏆  TOP {len(watchlist)} WATCHLIST – HEUTE{Style.RESET_ALL}")
    print(f"{'=' * 75}")
    print(f"  Aktien mit höchster Wahrscheinlichkeit für +2% heute\n")

    for i, stock in enumerate(watchlist, 1):
        rank_color = Fore.GOLD if i <= 3 else Fore.WHITE
        score_pct = stock["final_score"] * 100

        # Rang-Header
        print(f"{Fore.CYAN}  {'─'*73}")
        print(f"  #{i} {Style.BRIGHT}{stock['ticker']}{Style.RESET_ALL}  "
              f"{stock['name']}")
        print(f"{Style.RESET_ALL}", end="")

        # Hauptzeile: Score + Kurs
        price_str = f"${stock['current_price']:.2f}" if stock['current_price'] else "N/A"
        print(f"      {Fore.WHITE}Score: {Style.BRIGHT}{score_pct:.1f}%{Style.RESET_ALL}  "
              f"{score_to_bar(stock['final_score'])}  "
              f"Kurs: {price_str}  Mkt-Cap: {format_market_cap(stock['market_cap'])}")

        # Detailzeile: Einzelscores
        print(f"      Momentum: {stock['momentum_score']*100:>5.1f}%  "
              f"Volatilität: {stock['volatility_score']*100:>5.1f}%  "
              f"Sentiment: {stock['sentiment_score']*100:>5.1f}%  "
              f"Sektor: {stock['sector_score']*100:>5.1f}%")

        # Detailzeile: Technische Daten
        mom_1d_color = Fore.GREEN if stock["momentum_1d"] > 0 else Fore.RED
        print(f"      {mom_1d_color}Mom 1T: {stock['momentum_1d']:>+.2f}%{Style.RESET_ALL}  "
              f"Mom 5T: {stock['momentum_5d']:>+.2f}%  "
              f"ATR: {stock['atr_percent']:.2f}%  "
              f"Vol-Ratio: {stock['volume_ratio']:.2f}x  "
              f"RSI: {stock['rsi']}")

        # Sentiment + Bubble Info
        print(f"      📰 {stock['sentiment_summary']}  |  {stock['bubble_risk']}")

    print(f"\n{Fore.CYAN}  {'─'*73}{Style.RESET_ALL}\n")


def print_legend():
    """Legende/Erklärung ausgeben."""
    print(f"\n{Style.BRIGHT}📖 LEGENDE:{Style.RESET_ALL}")
    print(f"   Score        → Gesamtbewertung (höher = bessere Chancen auf +2%)")
    print(f"   Momentum     → Historische Kursentwicklung (kurz- & mittelfristig)")
    print(f"   Volatilität  → ATR-basiert: Kann die Aktie überhaupt 2%+ bewegen?")
    print(f"   Sentiment    → News-Analyse: Positive oder negative Nachrichten?")
    print(f"   Sektor       → Sektorrotation: Läuft der Sektor aktuell gut?")
    print(f"   Vol-Ratio    → Heutiges Volumen vs. 20T-Durchschnitt (>1.5 = Interesse)")
    print(f"   RSI          → Relative Strength (< 30 = überverkauft, > 70 = überkauft)")
    print(f"\n   ⚠️  Diese Analyse ist KEIN Anlagebetrug. Immer eigene Recherche machen!\n")


def save_to_file(watchlist: list[dict]):
    """Watchlist in eine Textdatei speichern."""
    now = datetime.now().strftime("%Y%m%d_%H%M")
    filename = f"watchlist_{now}.txt"

    with open(filename, "w", encoding="utf-8") as f:
        f.write(f"STOCK WATCHLIST – {datetime.now().strftime('%A, %d.%m.%Y %H:%M')}\n")
        f.write("=" * 60 + "\n\n")

        for i, stock in enumerate(watchlist, 1):
            price_str = f"${stock['current_price']:.2f}" if stock['current_price'] else "N/A"
            f.write(f"#{i} {stock['ticker']} – {stock['name']}\n")
            f.write(f"   Score: {stock['final_score']*100:.1f}% | "
                    f"Kurs: {price_str} | Sektor: {stock['sector']}\n")
            f.write(f"   Momentum: {stock['momentum_score']*100:.1f}% | "
                    f"Volatilität: {stock['volatility_score']*100:.1f}% | "
                    f"Sentiment: {stock['sentiment_score']*100:.1f}%\n")
            f.write(f"   ATR: {stock['atr_percent']:.2f}% | "
                    f"Vol-Ratio: {stock['volume_ratio']:.2f}x | "
                    f"RSI: {stock['rsi']}\n")
            f.write(f"   {stock['sentiment_summary']} | {stock['bubble_risk']}\n\n")

    print(f"  💾 Watchlist gespeichert: {filename}")


def run():
    """Hauptablauf."""
    print_header()

    # ── 1. Sektordaten laden ──
    print(f"\n{Style.BRIGHT}📥 PHASE 1: Sektordaten laden{Style.RESET_ALL}")
    sector_data = sector_analyzer.load_sector_data()
    market_data = sector_analyzer.load_market_data()

    # ── 2. Marktübersicht anzeigen ──
    print_market_overview(market_data)

    # ── 3. Aktien-Daten laden ──
    print(f"\n{Style.BRIGHT}📥 PHASE 2: Aktien-Daten laden{Style.RESET_ALL}")
    all_data = data_fetcher.load_all_data(config.STOCK_UNIVERSE)

    if not all_data:
        print(f"{Fore.RED}❌ Keine Daten geladen. Prüfe deine Internetverbindung.{Style.RESET_ALL}")
        sys.exit(1)

    # ── 4. Bewertung & Ranking ──
    print(f"\n{Style.BRIGHT}📊 PHASE 3: Aktien bewerten & ranken{Style.RESET_ALL}")
    watchlist = scorer.generate_watchlist(all_data, sector_data, market_data)

    # ── 5. Ausgabe ──
    print_watchlist(watchlist)
    print_legend()

    # ── 6. In Datei speichern ──
    if watchlist:
        save_to_file(watchlist)

    print(f"{Fore.GREEN}✅ Analyse abgeschlossen.{Style.RESET_ALL}\n")


if __name__ == "__main__":
    run()
