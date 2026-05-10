# ============================================================
# run_daily.py – Täglich-Scheduler
# ============================================================
# Führt main.py jeden Morgen zur konfigurierten Uhrzeit aus.
# Zwei Modi:
#   1. python run_daily.py          → Läuft als Daemon im Hintergrund
#   2. python run_daily.py --once   → Führt einmal aus (zum Testen)
#
# Auf Windows: Kann auch als Windows Task geplant werden (siehe README)
# Auf Mac/Linux: Kann als cronjob eingerichtet werden (siehe README)

import sys
import schedule
import time
from datetime import datetime
from colorama import init, Fore, Style

import config

init(autoreset=True)


def run_analysis():
    """Hauptanalyse starten."""
    print(f"\n{Fore.CYAN}⏰ [{datetime.now().strftime('%H:%M:%S')}] "
          f"Tägliche Analyse wird gestartet...{Style.RESET_ALL}\n")

    try:
        # main.py importieren und ausführen
        import main
        main.run()

    except Exception as e:
        print(f"{Fore.RED}❌ Fehler während der Analyse: {e}{Style.RESET_ALL}")
        import traceback
        traceback.print_exc()


def setup_scheduler():
    """Scheduler konfigurieren."""
    run_time = config.DAILY_RUN_TIME

    print(f"\n{'=' * 50}")
    print(f"{Style.BRIGHT}{Fore.CYAN}  📅 STOCK WATCHLIST – DAILY SCHEDULER{Style.RESET_ALL}")
    print(f"{'=' * 50}")
    print(f"  Läuft täglich um: {run_time} Uhr")
    print(f"  Zum Beenden: Ctrl+C drücken\n")

    # Täglich zur konfigurierten Uhrzeit ausführen
    schedule.every().day.at(run_time).do(run_analysis)

    # Auch sofort einmal anzeigen wann der nächste Lauf ist
    next_run = schedule.next_run
    print(f"  ⏳ Nächster Lauf: {next_run.strftime('%A, %d.%m.%Y um %H:%M')}\n")

    # Hauptschleife
    while True:
        schedule.run_pending()
        time.sleep(60)  # Jede Minute prüfen


def main():
    """Entry Point."""
    if len(sys.argv) > 1 and sys.argv[1] == "--once":
        # Einmaliger Testlauf
        print(f"\n{Fore.YELLOW}🔄 Einmaliger Testlauf...{Style.RESET_ALL}")
        run_analysis()

    else:
        # Dauerlaufmodus
        try:
            setup_scheduler()
        except KeyboardInterrupt:
            print(f"\n{Fore.YELLOW}⏹ Scheduler beendet.{Style.RESET_ALL}\n")


if __name__ == "__main__":
    main()
