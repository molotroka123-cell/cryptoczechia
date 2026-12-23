"""Fetch today's raw answers for CC-RES-2026-01 inputs. python -X utf8 fetch.py
Saves raw/<name> + raw/MANIFEST.tsv (utc time, http code, bytes, sha256, url)."""
import sys, time, hashlib, pathlib, datetime, urllib.request
RAW = pathlib.Path(__file__).parent / "raw"; RAW.mkdir(exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (CC-RES-2026-01 replication; info@cryptoczechia.com)", "Accept-Language": "en"}
URLS = {
 "esma_CASPS.csv": "https://www.esma.europa.eu/sites/default/files/2024-12/CASPS.csv",
 "casptracker_home.html": "https://casptracker.eu",
 "casptracker_data.json": "https://casptracker.eu/data.json",
 "cnb_kryptoaktiva.html": "https://www.cnb.cz/cs/dohled-financni-trh/vykon-dohledu/kryptoaktiva/",
 "cnb_jerrs.html": "https://www.cnb.cz/cnb/jerrs",
 "ecb_eurofxref.xml": "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml",
 "coinmate_ticker_BTC_CZK.json": "https://coinmate.io/api/ticker?currencyPair=BTC_CZK",
 "coinmate_fees.html": "https://coinmate.io/fees",
 "coinmate_fees_help.html": "https://coinmate.io/en/fees",
 "coinbase_fees.html": "https://help.coinbase.com/en/exchange/trading-and-funding/exchange-fees",
 "coinbase_fees2.html": "https://www.coinbase.com/advanced-fees",
 "kraken_fee_schedule.html": "https://www.kraken.com/features/fee-schedule",
 "kraken_ticker_XBTEUR.json": "https://api.kraken.com/0/public/Ticker?pair=XBTEUR",
 "anycoin_fees.html": "https://www.anycoin.cz/poplatky",
 "simplecoin_fees.html": "https://www.simplecoin.eu/cs/poplatky",
 "coinshares_btcp.html": "https://coinshares.com/etps/physical-bitcoin/",
 "coinshares_btcp_eu.html": "https://coinshares.com/eu/etps/physical-bitcoin/",
 "21shares_abtc.html": "https://www.21shares.com/en-eu/product/abtc",
 "fidelity_fbtc.html": "https://www.fidelity.ch/en/etp/fidelity-physical-bitcoin",
 "fidelity_fbtc2.html": "https://www.institutional.fidelity.com/app/literature/item/9899803.html",
 "trezor_safe3_cz.html": "https://trezor.io/cs/trezor-safe-3",
 "trezor_safe3_shop.html": "https://trezor.io/trezor-safe-3",
 "mempool_fees.json": "https://mempool.space/api/v1/fees/recommended",
 "mempool_price.json": "https://mempool.space/api/v1/prices",
 "eurlex_mica.html": "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32023R1114",
 "eurlex_tfr.html": "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32023R1113",
 "eurlex_dac8.html": "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32023L2226",
 "zpl_586_1992.html": "https://www.zakonyprolidi.cz/cs/1992-586",
 "zpl_164_2013.html": "https://www.zakonyprolidi.cz/cs/2013-164",
 "fs_ostatni.html": "https://financnisprava.gov.cz/cs/dane/dane/dan-z-prijmu/fyzicke-osoby/ostatni",
 "coinatmradar_prague.html": "https://coinatmradar.com/city/1130/bitcoin-atm-prague/",
 "coinatmradar_czech.html": "https://coinatmradar.com/country/57/bitcoin-atm-czech-republic/",
}
only = sys.argv[1:]
man = RAW / "MANIFEST.tsv"
for n, u in URLS.items():
    if only and n not in only: continue
    code, b, err = "FAIL", b"", ""
    for k in range(2):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=45) as r:
                b = r.read(); code = r.status
            break
        except urllib.error.HTTPError as e:
            code = e.code; b = e.read() or b""; err = str(e)[:80]; break
        except Exception as e:
            err = str(e)[:80]; time.sleep(2)
    (RAW / n).write_bytes(b)
    line = f"{datetime.datetime.now(datetime.timezone.utc).isoformat()}\t{code}\t{len(b)}\t{hashlib.sha256(b).hexdigest()}\t{n}\t{u}\t{err}\n"
    with man.open("a", encoding="utf-8") as f: f.write(line)
    print(code, len(b), n, err)
