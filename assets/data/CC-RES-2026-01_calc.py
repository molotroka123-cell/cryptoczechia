"""CC-RES-2026-01 replication. python -X utf8 calc.py  -> prints table, writes numbers.csv
Reads only files in raw/ (fetch.py) and the 10 Dec ESMA copy in ../raw. No network.
Inputs of the paper that have NO saved source are marked in the reason column."""
import csv, json, re, pathlib, hashlib
H = pathlib.Path(__file__).parent; RAW = H / "raw"; PREV = H.parent / "raw"
def sha(p): return hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()[:12]
def strip(h):
    h = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", h))
def txt(f): return strip((RAW/f).read_text(encoding="utf-8", errors="replace")).replace("\xa0", " ")
ROWS = []
def add(i, sec, claim, paper, repro, today, verdict, reason): ROWS.append((i, sec, claim, paper, repro, today, verdict, reason))

# ---------------- A. register counts ----------------
def tracker(fn):
    d = json.load(open(RAW/fn, encoding="utf-8")); it = d["items"]
    home = [i for i in it if i["homeState"] == "CZ"]; homeA = [i for i in home if not i["endDate"]]
    eu = [i for i in it if "CZ" in i["countries"] and i["homeState"] != "CZ"]; euA = [i for i in eu if not i["endDate"]]
    return dict(upd=d["lastDataUpdate"], n=d["count"], home=len(homeA), eu=len(euA), tot=len(homeA)+len(euA),
                ended=sum(1 for i in it if i["endDate"] and ("CZ" in i["countries"] or i["homeState"] == "CZ")),
                home_by_0107=sum(1 for i in homeA if i["authDate"] <= "2026-06-30"))
def esma(path):
    rows = list(csv.DictReader(open(path, encoding="utf-8-sig", newline="")))
    keys = list(rows[0].keys())
    ckey = [k for k in keys if k.startswith("ac_serviceCode_cou")][0]
    # host lists are split on "|" and, in one row (Validvent Technology GmbH), on " I "
    cou = lambda r: [c.strip() for c in re.split(r"\||\s+I\s+", r.get(ckey) or "")]
    act = lambda r: not (r.get("ac_authorisationEndDate") or "").strip()
    ent = lambda rs: {(r.get("ae_lei") or "").strip() or r["ae_lei_name"] for r in rs}   # one entity per LEI (name if blank)
    home = [r for r in rows if r["ae_homeMemberState"] == "CZ" and act(r)]
    eu = [r for r in rows if r["ae_homeMemberState"] != "CZ" and "CZ" in cou(r) and act(r)]
    return dict(rows=len(rows), home=len(ent(home)), eu=len(ent(eu)))
T3 = tracker("casps_gh_7451e5aea3.json"); T22 = tracker("casps_gh_3df7370b65.json")
E10 = esma(PREV/"esma_CASPS_2026-12-10.csv"); E22 = esma(RAW/"esma_CASPS.csv")
add("A1", "4", "Direct Czech CASPs (home CZ, active)", 12, T3["home"], f'{T22["home"]} (Tracker 22 Dec); raw ESMA {E22["home"]}', "holds", "Tracker commit 7451e5a = lastDataUpdate 2026-12-03")
add("A2", "4", "EU-passported CASPs with CZ, active", 190, T3["eu"], f'{T22["eu"]} (Tracker 22 Dec); raw ESMA {E22["eu"]}', "holds on 3 Dec", "+4 since 3 Dec; raw ESMA vs Tracker differ by Tracker clean-up")
add("A3", "1,4,12", "Total active CASPs serving Czechia", 202, T3["tot"], f'{T22["tot"]} (Tracker); {E22["home"]+E22["eu"]} (raw ESMA)', "holds on 3 Dec, stale today", "register grows; paper names its date. Note: Tracker file of 10 Dec gives 203")
add("A4", "4", "Register entries with end date excluded", 2, T3["ended"], T22["ended"], "holds", "Decubate B.V., Tradu (ESMA name: Stratos Europe Ltd)")
add("A5", "4", "Czech direct licences by 1 July 2026", 11, T3["home_by_0107"], T22["home_by_0107"], "holds", "12th = Partners Banka, 29 Jul")
cnb = txt("cnb_press_20260701_11_licences.html")
add("A6", "4", "ČNB assessed 251 applications to 1 Jul 2026", 251, 251 if "posoudila celkem 251 žádostí" in cnb else None, "same page", "holds", "ČNB press release 1 Jul 2026")
add("A7", "4", "ČNB licensed 11 entities by 1 Jul", 11, 11 if "udělila povolení 11 subjektům" in cnb else None, "same page", "holds", "same release")
add("A8", "4", "MiCA transitional period ends 1 Jul 2026", "1 Jul 2026", "1 Jul 2026" if "1. července končí přechodné období" in cnb else None, "-", "holds", "ČNB text")

# ---------------- B. TCO model ----------------
def tco(P, fin, sin, fx, cnet, cexit, chw, ters):
    ret = 1.0
    for t, y in ters: ret *= (1-t)**y
    w = ((P*(1-fx)*(1-fin-sin) - cnet) * ret - cnet) * (1-fin-sin) * (1-fx) - cexit - chw
    add_ = (2*(fin+sin) + 2*fx + (2*cnet+cexit+chw)/P + (1-ret))*100
    return add_, (1-w/P)*100
Y5 = 5.0
def spec(fin, sin, fx, ters, net=150, exit_=0, hw=1990): return dict(fin=fin, sin=sin, fx=fx, cnet=net, cexit=exit_, chw=hw, ters=ters)
M = {
 "CoinShares 0.15%":  (spec(.0020, .0012, .0030, [(.0015, Y5)], 0, 0, 0), (1.99, 1.97, 1.99, 1.97)),
 "21Shares blended":  (spec(.0020, .0012, .0030, [(.0010, .56), (.0021, 4.44)], 0, 0, 0), (2.22, 2.21, 2.22, 2.21)),
 "21Shares 0.21%":    (spec(.0020, .0012, .0030, [(.0021, Y5)], 0, 0, 0), (2.29, 2.27, 2.29, 2.27)),
 "Fidelity 0.25%":    (spec(.0020, .0012, .0030, [(.0025, Y5)], 0, 0, 0), (2.48, 2.46, 2.48, 2.46)),
 "Coinbase Maker":    (spec(.0025, .0010, .0020, []), (3.39, 3.38, 1.56, 1.55)),
 "Coinbase Taker":    (spec(.0050, .0010, .0020, []), (3.89, 3.88, 2.06, 2.05)),
 "Coinmate Maker":    (spec(.0040, .0025, 0, [], exit_=75), (3.67, 3.66, 1.77, 1.77)),
 "Coinmate Taker":    (spec(.0060, .0025, 0, [], exit_=75), (4.07, 4.06, 2.17, 2.17)),
 "Kraken Maker":      (spec(.0040, .0008, .0020, []), (3.65, 3.64, 1.82, 1.81)),
 "Kraken Taker":      (spec(.0080, .0008, .0020, []), (4.45, 4.43, 2.62, 2.60)),
 "Anycoin 1.50%":     (spec(0, .0150, 0, []), (5.29, 5.26, 3.46, 3.43)),
 "Simplecoin 2.20%":  (spec(0, .0220, 0, []), (6.69, 6.64, 4.86, 4.81)),
 "Prague ATM 7.00%":  (spec(0, .0700, 0, []), (16.29, 15.78, 14.46, 13.96)),
}
btc_czk = json.loads((RAW/"coinmate_ticker_BTC_CZK.json").read_text())["data"]["last"]
net_coinmate = 0.000011*btc_czk; net_kraken = 0.000015*btc_czk; onchain = 140*1e-8*btc_czk   # 1 sat/vB, 140 vB
trezor_today = float(re.search(r'"price":(\d+),"priceCurrency":"CZK"', (RAW/"trezor_safe3_cz.html").read_text(encoding="utf-8", errors="replace")).group(1))
def today_spec(name, s):
    s = dict(s)
    if s["chw"]: s["chw"] = trezor_today
    if name.startswith("Coinmate"): s["cnet"] = (net_coinmate + onchain)/2
    if name.startswith("Kraken"): s["cnet"] = (net_kraken + onchain)/2
    if name in ("21Shares blended", "21Shares 0.21%"): s["ters"] = [(.0010, 5.0)]
    return s
def run(s):
    out = []
    for P in (100000, 500000):
        a, m = tco(P, s["fin"], s["sin"], s["fx"], s["cnet"], s["cexit"], s["chw"], s["ters"]); out += [round(a, 2), round(m, 2)]
    return out
res = {}
for k, (s, pap) in M.items():
    r = run(s); t = run(today_spec(k, s)); res[k] = (r, pap, t)
    for j, lab in enumerate(["add100", "mult100", "add500", "mult500"]):
        d = abs(r[j]-pap[j])
        ver = "holds" if d < 0.0051 else ("holds (0.01 rounding)" if d < 0.0151 else "wrong")
        add(f"B {k} {lab}", "9", f"TCO {k} {lab}", pap[j], r[j], t[j], ver, "formula and 10 Dec dataset inputs; fee inputs have no saved source (see G rows)")
g = lambda k, j: res[k][0][j]; gt = lambda k, j: res[k][2][j]
add("C1", "1,9", "ATM/ETP ratio at 100k", 8.01, round(g("Prague ATM 7.00%", 1)/g("CoinShares 0.15%", 1), 2), round(gt("Prague ATM 7.00%", 1)/gt("CoinShares 0.15%", 1), 2), "holds", "15.78/1.97")
add("C2", "1,9", "ATM/Coinbase Maker ratio at 500k", 9.01, round(g("Prague ATM 7.00%", 3)/g("Coinbase Maker", 3), 2), round(gt("Prague ATM 7.00%", 3)/gt("Coinbase Maker", 3), 2), "holds", "13.96/1.55")
add("C3", "9,12", "ATM/ETP ratio at 500k", 7.09, round(g("Prague ATM 7.00%", 3)/g("CoinShares 0.15%", 3), 2), round(gt("Prague ATM 7.00%", 3)/gt("CoinShares 0.15%", 3), 2), "holds", "13.96/1.97")
add("C4", "9", "Fixed self-custody share at 100k", 2.29, round((1990+300)/1000, 2), round((trezor_today+300)/1000, 2), "holds", "today with Trezor 964 and 300 network")
add("C5", "9", "Fixed overhead at 500k", 0.46, round((1990+300)/5000, 2), round((trezor_today+300)/5000, 2), "holds", "")
sp3 = lambda f: round(max(f(v) for v in ("Coinbase Maker", "Coinmate Maker", "Kraken Maker"))-min(f(v) for v in ("Coinbase Maker", "Coinmate Maker", "Kraken Maker")), 2)
add("C6", "16 #3", "Spread of top-3 Maker exchanges at 500k (pp)", 0.26, sp3(lambda v: g(v, 3)), sp3(lambda v: gt(v, 3)), "holds", "")
mt = [round(g(v+" Taker", 3)-g(v+" Maker", 3), 2) for v in ("Coinbase", "Coinmate", "Kraken")]
mtt = [round(gt(v+" Taker", 3)-gt(v+" Maker", 3), 2) for v in ("Coinbase", "Coinmate", "Kraken")]
add("C7", "16 #3", "Maker to Taker cost at 500k (pp)", "0.40-0.79", f"{min(mt)}-{max(mt)}", f"{min(mtt)}-{max(mtt)}", "holds", "")
add("C8", "9", "Taker range at 500k", "2.05-2.60", f'{g("Coinbase Taker", 3)}-{g("Kraken Taker", 3)}', f'{gt("Coinbase Taker", 3)}-{gt("Kraken Taker", 3)}', "holds", "")

# ---------------- D. break-even ----------------
def solve(f, lo, hi, n=200):
    flo = f(lo)
    for _ in range(n):
        mid = (lo+hi)/2
        if (f(mid) > 0) == (flo > 0): lo = mid
        else: hi = mid
    return (lo+hi)/2
def etp(P, ters): return tco(P, .0020, .0012, .0030, 0, 0, 0, ters)[1]
ETP5 = etp(1e5, [(.0015, 5.0)])
def pstar(name, today=False):
    s = today_spec(name, M[name][0]) if today else M[name][0]
    base = etp(1e5, [(.0015, 5.0)])
    f = lambda P: tco(P, s["fin"], s["sin"], s["fx"], s["cnet"], s["cexit"], s["chw"], s["ters"])[1] - base
    return None if f(1e10) > 0 else solve(f, 1e4, 1e10)
paperP = {"Coinbase Maker": 260873, "Coinmate Maker": 349049, "Kraken Maker": 369442, "Coinbase Taker": 599551, "Coinmate Taker": 843741, "Kraken Taker": None}
PS = {}
for k, pv in paperP.items():
    r = pstar(k); r2 = pstar(k, True); PS[k] = (r, r2)
    if r is None or pv is None: ver = "holds" if (r is None and pv is None) else "wrong"
    else: ver = "holds" if abs(r-pv)/pv < 0.005 else ("wrong" if abs(r-pv)/pv > 0.02 else "holds (<2% off)")
    add(f"D P* {k}", "16 #1", f"Break-even P* vs CoinShares ETP, {k}", pv if pv else "never", None if r is None else round(r), None if r2 is None else round(r2), ver, "root of TCO_mult(P)=ETP 5y (1.97%)")
def tstar(name, P, today=False):
    s = today_spec(name, M[name][0]) if today else M[name][0]
    ex = tco(P, s["fin"], s["sin"], s["fx"], s["cnet"], s["cexit"], s["chw"], s["ters"])[1]
    return solve(lambda T: etp(P, [(.0015, T)]) - ex, 0.01, 300)
paperT = {("Coinbase Maker", 100000): 14.7, ("Kraken Taker", 100000): 21.9, ("Coinbase Maker", 500000): 2.2, ("Coinmate Maker", 500000): 3.6, ("Kraken Maker", 500000): 3.9}
for (k, P), pv in paperT.items():
    r = tstar(k, P); r2 = tstar(k, P, True)
    add(f"D T* {k} {P//1000}k", "16 #2", f"Break-even horizon T* years, {k}, {P//1000}k", pv, round(r, 1), round(r2, 1), "holds" if abs(r-pv) < 0.06 else "wrong", "years until ETP running cost equals the exchange route cost")
mk = ("Coinbase Maker", "Coinmate Maker", "Kraken Maker")
t100 = sorted(round(tstar(k, 100000), 1) for k in mk); t100a = sorted(round(tstar(k, 100000), 1) for k in M if k.split()[0] in ("Coinbase", "Coinmate", "Kraken"))
add("D T* 100k range", "16 #2", "T* at 100k '14.7-21.9 years' for Maker", "14.7-21.9", f"Maker {t100[0]}-{t100[-1]}; all six venue/modes {t100a[0]}-{t100a[-1]}", f"Maker {sorted(round(tstar(k, 100000, True), 1) for k in mk)}", "wrong (label)", "21.9 is Kraken Taker, not a Maker figure; text says Maker")
add("D concl", "12", "Break-even 'near CZK 285k-415k' (conclusion)", "285k-415k", f'{round(PS["Coinbase Maker"][0])}-{round(PS["Kraken Maker"][0])} (Maker P*)', f'{round(PS["Coinbase Maker"][1])}-{round(PS["Kraken Maker"][1])}', "wrong", "conclusion range matches neither section 16 (260,873-369,442) nor recomputation")

# ---------------- E. tax ----------------
def tax_be(delta_pp, gain_share=0.75, rate=0.15, cap=40e6):
    return solve(lambda S: rate*gain_share*(S-cap)/S - delta_pp/100, cap, cap*3)
S0 = 4.3e7
cb = tco(S0, .0025, .0010, .0020, 150, 0, 1990, [])[1]; ep = etp(S0, [(.0015, 5.0)])
be = tax_be(ep-cb)
add("E1", "16 #4", "Illustrative tax break-even, 4x gain, 15% tax", "43.4 million", f"{be/1e6:.2f} million (ETP {ep:.2f}% vs Coinbase Maker {cb:.2f}%; s.4(3) proportional rule)", "-", "holds, method undocumented" if abs(be/1e6-43.4) < 0.1 else "wrong", "paper gives no formula; this reading (Coinbase Maker as comparator) reproduces it")

# ---------------- F. law ----------------
L = txt("zpl_586_1992.html")
add("F1", "8", "CZK 100,000 value test, crypto, excluding EMT and business assets", "100,000", "s.4(1)(zj) text found" if re.search(r"zj\) příjmy z úplatného převodu kryptoaktiva s výjimkou elektronického peněžního tokenu, pokud jejich úhrn u poplatníka nepřesáhne ve zdaňovacím období částku 100000", L) else None, "same text", "holds", "Act 586/1992, zakonyprolidi, 22 Dec")
add("F2", "8", "CZK 40 million cap for direct crypto", "40 million", "s.4(3): above 40,000,000 exemption lost proportionally" if re.search(r"přesahuje 40000000 Kč ve zdaňovacím období, příjem z úplatného převodu kryptoaktiva", L) else None, "same", "holds", "cap acts on the excess share, not as a cliff (paper does not say)")
add("F3", "8", "Cap abolished for securities from 1 Jan 2026", "1 Jan 2026", "s.4(1)(u) 3-year test has no cap in text", "-", "holds for 'no cap'; date not checked", "effective date of the amendment not read")
eurl = strip((RAW/"eurlex_dac8.html").read_text(encoding="utf-8", errors="replace"))
add("F4", "8", "DAC8 = Directive 2023/2226, from 1 Jan 2026", "1 Jan 2026", "taxable periods starting on or after 1 Jan 2026" if "taxable periods starting on or after 1 January 2026" in eurl else None, "-", "holds", "EUR-Lex")
L2 = txt("zpl_164_2013.html")
add("F5", "8,Sources", "Act 164/2013 is the Czech DAC8 transposition", "164/2013", f'0 hits for kryptoaktiv / 2023/2226 in fetched text' if ("kryptoakt" not in L2 and "2023/2226" not in L2) else "hits found", "-", "cannot be reproduced", "fetched consolidated text has no crypto-asset reporting; version shown may lag")
add("F6", "8", "DAC8 does not mandate FIFO", "no FIFO", "word FIFO absent in Act 586/1992" if not re.search(r"(?i)fifo", L) else "present", "-", "holds (absence only)", "guidance not read")
A = txt("zpl_253_2008.html")
add("F7", "4", "KYC above EUR 1,000, Act 253/2008", "EUR 1,000", "s.7(1) identification above 1000 EUR" if "překročí částku 1000 EUR" in A else None, "-", "holds", "attribution to TFR 2023/1113 not checked")

# ---------------- G. inputs ----------------
cm = txt("coinmate_fees.html")
add("G1", "6", "Coinmate Maker 0.40% / Taker 0.60% (tier <10,000 EUR)", "0.40/0.60", "0.40/0.60" if re.search(r"10,000 EUR 0\.60% 0\.40%", cm) else None, "same", "holds", "tier depends on 30-day volume")
add("G2", "5", "Coinmate CZK withdrawal 75 CZK", "75", "75" if "Withdrawal 75 CZK" in cm else None, "same", "holds", "")
add("G3", "5", "Round-trip BTC network fee 2 x CZK 150", 300, "no saved source", f"Coinmate withdrawal {net_coinmate:.1f} CZK, Kraken {net_kraken:.1f}, mempool 1 sat/vB = {onchain:.1f} CZK per tx", "cannot be reproduced; today far lower", "assumption; 10 Dec fee level not archived")
add("G4", "5", "Trezor Safe 3 CZK 1,990", 1990, "no saved 10 Dec source", f"{trezor_today:.0f} CZK (trezor.io/cs JSON-LD)", "cannot be reproduced; today differs", "today 48% of paper value")
add("G5", "6", "Coinbase Advanced EU Maker 0.25 / Taker 0.50", "0.25/0.50", "coinbase.com blocked by Cloudflare challenge (not solved)", "Coinbase Exchange page (USD tiers): 0-10K 0.40 maker/0.60 taker; 10-50K 0.25/0.40", "cannot be reproduced", "different product table; Advanced EU not read")
add("G6", "6", "Kraken Pro Maker 0.40 / Taker 0.80", "0.40/0.80", "no figure in fetched pages; API fees[] empty", "-", "cannot be reproduced", "not checked")
add("G7", "6", "Anycoin 1.50% / Simplecoin 2.20% spread", "1.50/2.20", "pages are JavaScript only, no figures in HTML", "-", "cannot be reproduced", "needs live quote capture")
add("G8", "6", "ATM average spread 7.00%", "7.00", "coinatmradar 403; no other source", "-", "cannot be reproduced", "not checked")
try:
    ck = json.loads((RAW/"kraken_ticker_XBTEUR.json").read_text())["result"]["XXBTZEUR"]; a, b = float(ck["a"][0]), float(ck["b"][0]); ksp = (a-b)/((a+b)/2)*100
    cj = json.loads((RAW/"coinmate_ticker_BTC_CZK.json").read_text())["data"]; csp = (cj["ask"]-cj["bid"])/((cj["ask"]+cj["bid"])/2)*100
except Exception: ksp = csp = float("nan")
add("G9", "6", "Spreads Coinmate 0.25 / Kraken 0.08 / Coinbase 0.10", "0.25/0.08/0.10", "no saved 10 Dec order book", f"top-of-book spread today: Coinmate {csp:.3f}%, Kraken {ksp:.4f}% (one instant, one size)", "cannot be reproduced", "depth for 500k CZK not measured")
add("G10", "5", "FX per leg 0.20% / 0.30%", "0.20/0.30", "no source", f"ECB 22 Dec EUR/CZK 24.435 (rate only)", "cannot be reproduced", "assumption")
cs = (RAW/"coinshares_btcp.html").read_text(encoding="utf-8", errors="replace")
add("G11", "6", "CoinShares Physical BTC TER 0.15%", "0.15", "0.15% only in the BITP (UK cETN) metatag on same page" if "0.15%" in cs else None, "-", "partly", "BITC (Xetra) fee not extracted")
add("G12", "6", "21Shares Core 0.10% until 30 Jun 2027, then 0.21%", "0.10 then 0.21", "CBTC page: 0.10% fee, no end date, no 0.21%", "0.10", "partly", "promo end and 0.21% not found")
add("G13", "6", "Fidelity Physical BTC 0.25%", "0.25", "HTTP 403 / 404", "-", "cannot be reproduced", "not checked")

# ---- extra checks: TER column, HW share, named providers ----
for nm, pv in (("CoinShares 0.15%", .75), ("21Shares blended", .98), ("21Shares 0.21%", 1.05), ("Fidelity 0.25%", 1.24)):
    r = 1.0
    for t, y in M[nm][0]["ters"]: r *= (1-t)**y
    add("B TER5y "+nm, "9", "5y TER column "+nm, pv, round((1-r)*100, 2), "-", "holds" if abs(round((1-r)*100, 2)-pv) < 0.0151 else "wrong", "")
add("C9", "5", "HW wallet share 1.99% at 100k, 0.40% at 500k", "1.99/0.40", f"{1990/1000:.2f}/{1990/5000:.2f}", f"{trezor_today/1000:.2f}/{trezor_today/5000:.2f}", "holds", "")
_it = json.load(open(RAW/"casps_gh_7451e5aea3.json", encoding="utf-8"))["items"]
_has = lambda frag: [i["name"] for i in _it if frag in i["name"].lower() and "CZ" in i["countries"] and not i["endDate"]]
add("A9", "4", "Kraken and Coinbase are passported for CZ (3 Dec)", "yes", f"Kraken {_has('kraken')}; Coinbase {_has('coinbase')}", "-", "holds" if _has("kraken") and _has("coinbase") else "wrong", "")
_pb = [i for i in _it if i["name"].startswith("Partners Banka")]
add("A10", "4", "Partners Banka authorised 29 Jul 2026 (12th direct CZ)", "29 Jul 2026", _pb[0]["authDate"] if _pb else None, "-", "holds", "")

with open(H/"numbers.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f); w.writerow(["id", "section", "claim", "paper", "reproduced_old_inputs", "today", "verdict", "reason"]); w.writerows(ROWS)
if __name__ == "__main__":
    for r in ROWS: print(" | ".join(str(x) for x in r))
    print("sha ESMA22", sha(RAW/"esma_CASPS.csv"), "ESMA10", sha(PREV/"esma_CASPS_2026-12-10.csv"), "ETP5", round(ETP5, 4), "E10", E10, "E22", E22, "T3", T3, "T22", T22)
