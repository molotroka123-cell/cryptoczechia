r"""CEEJ revision, step 1: data and calculations (CZ, SK, PL, RO, BG).
Run:  python -X utf8 calc.py        (inputs: raw\ ; outputs: tables\*.csv)
Raw inputs are fetched by fetch.py / fetch_osm.py / fetch_market.py (see raw\FETCH_LOG.tsv). No number here is typed in
from memory except the ones in PARAMS / MANUAL below, each with a source URL and a local file name; PARAMS are
re-checked against the saved raw files in tables\C_parameter_checks.csv.
"""
import os, csv, json, re, html, math, itertools, statistics, subprocess, pathlib, collections, datetime
import xml.etree.ElementTree as ET

HERE = pathlib.Path(__file__).parent
RAW, OUT, WORK = HERE.parent / "raw", HERE.parent / os.environ.get("OUTDIR", "tables"), HERE.parent / "work"
OUT.mkdir(exist_ok=True); WORK.mkdir(exist_ok=True)
CC = ["CZ", "SK", "PL", "RO", "BG"]
NAME = {"CZ": "Czechia", "SK": "Slovakia", "PL": "Poland", "RO": "Romania", "BG": "Bulgaria"}
ESMA_FILE = RAW / os.environ.get("ESMA", "esma_CASPS_2026-12-22.csv")   # default: file downloaded 2026-12-22; ESMA=esma_CASPS_2026-12-10.csv reproduces the published snapshot
FETCH_DATE = "2026-12-22"


def write(name, rows, cols=None):
    cols = cols or list(dict.fromkeys(k for r in rows for k in r))
    with (OUT / name).open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore"); w.writeheader()
        for r in rows: w.writerow(r)
    print("wrote", name, len(rows))


def text_of(path):
    p = pathlib.Path(path)
    if p.suffix == ".pdf":
        o = WORK / (p.stem + ".txt")
        if not o.exists():
            subprocess.run(["pdftotext", "-enc", "UTF-8", "-layout", str(p), str(o)], check=True)
        return re.sub(r"\s+", " ", o.read_text(encoding="utf-8", errors="ignore"))
    raw = p.read_bytes()
    try: b = raw.decode("utf-8")
    except UnicodeDecodeError: b = raw.decode("cp1251", errors="ignore")   # lex.bg is windows-1251
    b = re.sub(r"<script.*?</script>|<style.*?</style>", "", b, flags=re.S)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", b)))


# ----------------------------------------------------------------------------- inputs: Eurostat, ECB
def eurostat(fname):
    d = json.loads((RAW / fname).read_text(encoding="utf-8"))
    geo = d["dimension"]["geo"]["category"]["index"]; tim = d["dimension"]["time"]["category"]["index"]
    out = {}
    sizes = d["size"]; ids = d["id"]
    for g, gi in geo.items():
        for t, ti in tim.items():
            idx = 0; mult = 1
            pos = {"geo": gi, "time": ti}
            for dim, size in reversed(list(zip(ids, sizes))):
                idx += pos.get(dim, 0) * mult; mult *= size
            v = d["value"].get(str(idx))
            if v is not None: out[(g, t)] = v
    return out


POP = eurostat("eurostat_tps00001.json"); GDP = eurostat("eurostat_nama_10_pc.json")
POP26 = {c: POP[(c, "2026")] for c in CC}
GDP25 = {c: GDP.get((c, "2025")) for c in CC}
ecb = ET.parse(RAW / "ecb_eurofxref_daily.xml").getroot()
FX = {}
for el in ecb.iter():
    if el.tag.endswith("Cube") and "currency" in el.attrib: FX[el.attrib["currency"]] = float(el.attrib["rate"])
FX_DATE = [el.attrib["time"] for el in ecb.iter() if el.tag.endswith("Cube") and "time" in el.attrib][0]
FX["EUR"] = 1.0
LOCAL = {"CZ": "CZK", "SK": "EUR", "PL": "PLN", "RO": "RON", "BG": "EUR"}   # BG: euro since 2026-01-01 (ESMA/ECB rate list has no BGN)

# ----------------------------------------------------------------------------- A. ESMA register
import pandas as pd
reg = pd.read_csv(ESMA_FILE, dtype=str, encoding="utf-8-sig")
reg["row"] = range(len(reg))
reg["home"] = reg.ae_homeMemberState.str.strip().str.upper()
FIX = {"EL": "GR"}
def hosts(s):
    if not isinstance(s, str): return []
    # one row (Validvent Technology GmbH) uses " I " instead of "|" as separator: split on both
    return sorted({FIX.get(t.strip().upper(), t.strip().upper()) for t in re.split(r"\||\s+I\s+", s) if t.strip()})
reg["hostlist"] = reg.ac_serviceCode_cou.apply(hosts)
reg["key"] = reg.ae_lei.fillna(reg.ae_lei_name).str.strip()
reg["ended"] = reg.ac_authorisationEndDate.notna()          # any non-blank end-date field counts as ended
reg["date"] = pd.to_datetime(reg.ac_authorisationNotificationDate, format="%d/%m/%Y", errors="coerce")
def basis(s):
    s = str(s)
    if s.startswith("Both"): return "Art60+63"
    if "63" in s and "60" not in s: return "Art63"
    if "60" in s: return "Art60"
    return "blank"
reg["basis"] = reg.ac_legal_basis.apply(basis)
SERV = {"custody": "custody and administration", "trading_platform": "operation of a trading platform",
        "exch_funds": "exchange of crypto-assets for funds", "exch_crypto": "exchange of crypto-assets for other crypto",
        "execution": "execution of orders", "placing": "placing of crypto", "rto": "reception and transmission",
        "advice": "providing advice", "portfolio": "portfolio management", "transfer": "transfer services"}
def serv(s):
    s = re.sub(r"\s+", " ", str(s).lower().replace("crypto assets", "crypto-assets"))
    return {k: (v in s) for k, v in SERV.items()}
for k in SERV: reg["s_" + k] = reg.ac_serviceCode.apply(lambda s, k=k: serv(s)[k])
reg["s_any_exchange"] = reg.s_exch_funds | reg.s_exch_crypto

active = reg[~reg.ended]
PAYHOUND_ROW = reg[reg.ae_lei_name.str.contains("Payhound", na=False)].iloc[0]   # end-date field holds a name, not a date

def serving(c, include_ambiguous=False):
    """rows (active, no end date) of entities that are home in c or list c as host."""
    base = reg if include_ambiguous else active
    if include_ambiguous: base = reg[(~reg.ended) | (reg.ae_lei_name.str.contains("Payhound", na=False))]
    return base[(base.home == c) | base.hostlist.apply(lambda h: c in h)]

def hhi(counts):
    n = sum(counts); return sum((x / n) ** 2 for x in counts) if n else float("nan")

rowsA, rowsM, rowsS = [], [], []
home_matrix = {}
for c in CC:
    sv = serving(c)
    home = sv[sv.home == c]; inb = sv[sv.home != c]
    home_all = reg[reg.home == c]                                    # includes ended, for the audit trail
    inb_ent = inb.drop_duplicates("key"); home_ent = home.drop_duplicates("key")
    by_state = inb_ent.groupby("home").size().sort_values(ascending=False)   # entities, not rows (EUWAX AG has two rows)
    allstate = sv.drop_duplicates("key").groupby("home").size()
    home_matrix[c] = allstate.to_dict()
    out_links = home.hostlist.apply(lambda h: len([x for x in h if x != c]))
    to_sample = home.hostlist.apply(lambda h: len([x for x in h if x in CC and x != c]))
    inb_amb = serving(c, True); inb_amb = inb_amb[inb_amb.home != c]
    A = dict(country=c, name=NAME[c], population_2026=POP26[c],
             home_records_all=len(home_all), home_records_active=len(home), home_entities_active=len(home_ent),
             home_art63=int((home.basis == "Art63").sum()), home_art60=int((home.basis == "Art60").sum()),
             home_per_million=round(len(home_ent) / POP26[c] * 1e6, 3),
             inbound_records=len(inb), inbound_entities=len(inb_ent),
             inbound_records_if_Payhound_counted=len(inb_amb),
             total_serving_entities=len(home_ent) + len(inb_ent),
             inbound_share_pct=round(100 * len(inb_ent) / (len(home_ent) + len(inb_ent)), 2),
             home_share_pct=round(100 * len(home_ent) / (len(home_ent) + len(inb_ent)), 2),
             n_home_states_serving=int(allstate.size), n_inbound_home_states=int(by_state.size),
             top1_state=allstate.idxmax(), top1_state_share_pct=round(100 * allstate.max() / allstate.sum(), 2),
             top3_share_pct=round(100 * allstate.sort_values(ascending=False).head(3).sum() / allstate.sum(), 2),
             HHI_home_states_all=round(hhi(list(allstate.values)), 4),
             effective_number_of_home_states=round(1 / hhi(list(allstate.values)), 2),
             HHI_home_states_inbound_only=round(hhi(list(by_state.values)), 4),
             outbound_passport_links=int(out_links.sum()),
             outbound_mean_states_per_home_casp=round(out_links.mean(), 2) if len(home) else None,
             outbound_median=float(out_links.median()) if len(home) else None,
             outbound_min=int(out_links.min()) if len(home) else None, outbound_max=int(out_links.max()) if len(home) else None,
             home_casps_with_zero_outbound=int((out_links == 0).sum()),
             outbound_links_to_other_4_sample_countries=int(to_sample.sum()),
             outbound_to_inbound_ratio=round(out_links.sum() / len(inb), 3))
    rowsA.append(A)
    for grp, df in (("home", home), ("inbound", inb)):
        if len(df) == 0:
            continue
        r = dict(country=c, group=grp, n_records=len(df))
        for k in SERV: r["pct_" + k] = round(100 * df["s_" + k].mean(), 1)
        r["pct_any_exchange"] = round(100 * df.s_any_exchange.mean(), 1)
        r["pct_custody_and_exchange_and_transfer"] = round(100 * (df.s_custody & df.s_any_exchange & df.s_transfer).mean(), 1)
        r["pct_exchange_only_no_custody"] = round(100 * (df.s_any_exchange & ~df.s_custody).mean(), 1)
        r["mean_services_per_record"] = round(df[["s_" + k for k in SERV]].sum(axis=1).mean(), 2)
        rowsS.append(r)
write("A_market_structure.csv", rowsA)
write("A_services_mix.csv", rowsS)
allstates = sorted({s for m in home_matrix.values() for s in m})
write("A_home_state_matrix.csv", [dict(home_state=s, **{c: home_matrix[c].get(s, 0) for c in CC}) for s in allstates])

# fiat on-ramp supply: active entities serving the country that offer exchange of crypto for funds
ONRAMP = {}
for c in CC:
    sv = serving(c).drop_duplicates("key")
    ONRAMP[c] = dict(onramp_total=int(sv.s_exch_funds.sum()), onramp_home=int(sv[sv.home == c].s_exch_funds.sum()),
                     custody_total=int(sv.s_custody.sum()), transfer_total=int(sv.s_transfer.sum()))

# ----------------------------------------------------------------------------- B. timing and stringency
b_rows = []
MICA_APPLY = pd.Timestamp("2024-12-30")
TRANS = {  # months from ESMA list (esma_grandfathering.pdf, fetched today); end date and legal source
    "CZ": (18, "2026-07-01", "ESMA list 18 months***; applicants had to apply by 2025-07-31 (ESMA footnote). End date = Art. 143(3) MiCA ceiling (inferred, not found in a Czech act text in this pass)",
           "esma_grandfathering.pdf"),
    "SK": (12, "2025-12-30", "Act 248/2024 Z. z., s. 12 (read in raw\\sk_248_2024_20260301.html): activity allowed 'do 30. decembra 2025'",
           "sk_248_2024_20260301.html"),
    "PL": (6, "2026-07-01", "ESMA lists 6 months, but no Polish act was adopted (3 presidential vetoes, Chainalysis 2026-11-17; KNF notice 2026-06-23): KNF states period 'kończy się 1 lipca 2026'",
           "pl_knf_komunikat_98874.html"),
    "RO": (18, "2026-07-01", "ESMA lists 18 months; no competent authority designated (ESMA list asterisk; Chainalysis 'as of October 2026'); end date inferred = Art. 143(3) ceiling",
           "esma_grandfathering.pdf"),
    "BG": (18, "2026-07-01", "ESMA lists 18 months**; VASP-register firms had to apply before 2025-10-08 (ESMA footnote); end date inferred = Art. 143(3) ceiling",
           "esma_grandfathering.pdf"),
}
for c in CC:
    h = reg[(reg.home == c) & (~reg.ended)]
    d63 = h[h.basis.isin(["Art63", "Art60+63"])].date.dropna().sort_values()
    dall = h.date.dropna().sort_values()
    m, end, src, f = TRANS[c]
    first = dall.iloc[0] if len(dall) else None
    rowd = dict(country=c, grandfathering_months_ESMA=m, grandfathering_end_date=end,
                effective_months_from_2024_12_30=round((pd.Timestamp(end) - MICA_APPLY).days / 30.4375, 1),
                legal_source_and_status=src, source_file=f,
                home_entities=len(h), art63_dates_n=len(d63), art60_dates_n=len(h) - len(d63),
                first_authorisation_any=str(first.date()) if first is not None else "GAP: no home CASP in register",
                first_art63=str(d63.iloc[0].date()) if len(d63) else "GAP",
                median_authorisation_any=str(dall.iloc[len(dall) // 2].date()) if len(dall) and len(dall) % 2 else (str((dall.iloc[len(dall)//2-1] + (dall.iloc[len(dall)//2] - dall.iloc[len(dall)//2-1]) / 2).date()) if len(dall) else "GAP"),
                last_authorisation_any=str(dall.iloc[-1].date()) if len(dall) else "GAP",
                days_first_auth_after_2024_12_30=(first - MICA_APPLY).days if first is not None else None,
                median_days_after_2024_12_30=float((dall - MICA_APPLY).dt.days.median()) if len(dall) else None,
                authorisations_per_million=round(len(h) / POP26[c] * 1e6, 3),
                art63_per_million=round(len(d63) / POP26[c] * 1e6, 3),
                competent_authority_designated=("no (ESMA list asterisk)" if c in ("PL", "RO") else "yes"))
    b_rows.append(rowd)
write("B_regulatory_timing.csv", b_rows)

# supervisory fees: manual transcription from fetched sources (EUR via ECB rate of FETCH_DATE where CZK)
cz_fee_czk = 20000
fee_rows = [
    dict(country="CZ", fee="administrative fee for acceptance of application for authorisation as crypto-asset service provider", amount_local=cz_fee_czk, currency="CZK",
         amount_eur=round(cz_fee_czk / FX["CZK"], 0), regime="flat, any service scope",
         source="Act 634/2004 Sb., annex (Sazebnik), item 4 g) 'k cinnosti poskytovatele sluzeb souvisejicich s kryptoaktivy Kc 20000'; zakonyprolidi.cz, version 167 valid 2026-12-03..31",
         file="cz_634_2004.html", note="Fee is for acceptance of the application, not refunded on refusal (administrative fee). Annual CNB supervisory levy on CASPs: GAP (not found)."),
    dict(country="SK", fee="licence fee, services class b) execution/placing/transfer/RTO/advice/portfolio", amount_local=1700, currency="EUR", amount_eur=1700, regime="tiered by scope",
         source="Vestnik NBS 45/2024 (opatrenie NBS 8/2024), part 9 item 1 b)", file="sk_nbs_vestnik_45_2024.pdf", note="Fee schedule as published Dec 2024; later amendments not checked."),
    dict(country="SK", fee="licence fee, custody + exchange (+ b) services) c) or custody + exchange only d)", amount_local=2500, currency="EUR", amount_eur=2500, regime="tiered by scope",
         source="Vestnik NBS 45/2024, part 9 item 1 c), d)", file="sk_nbs_vestnik_45_2024.pdf", note="Same note."),
    dict(country="SK", fee="licence fee, trading platform (e or f)", amount_local=3400, currency="EUR", amount_eur=3400, regime="tiered by scope",
         source="Vestnik NBS 45/2024, part 9 item 1 e), f)", file="sk_nbs_vestnik_45_2024.pdf", note="Same note."),
    dict(country="SK", fee="change of authorisation", amount_local=350, currency="EUR", amount_eur=350, regime="flat", source="Vestnik NBS 45/2024, part 9 item 2 a)", file="sk_nbs_vestnik_45_2024.pdf", note="Annual NBS supervision levy for CASPs: GAP (not found)."),
    dict(country="BG", fee="licence fee class 1 (FSC fee ordinance, art. 16 p.1)", amount_local=6650, currency="EUR", amount_eur=6650, regime="by MiCA capital class",
         source="Naredba za taksite, sabirani ot KFN, consolidated text on ciela.net (last update shown 2026-12-18), art. 16", file="bg_fsc_taksi_ciela.html",
         note="Text carries amendments in force from 2026-01-01 (DV 109/2025) AND 2027-01-01 (DV 114/2026); page does not say which value applies in 2026. Secondary publisher (ciela), not the State Gazette."),
    dict(country="BG", fee="licence fee class 2 (art. 16 p.2)", amount_local=13300, currency="EUR", amount_eur=13300, regime="by MiCA capital class", source="same", file="bg_fsc_taksi_ciela.html", note="same caveat"),
    dict(country="BG", fee="licence fee class 3 (art. 16 p.3)", amount_local=40000, currency="EUR", amount_eur=40000, regime="by MiCA capital class", source="same", file="bg_fsc_taksi_ciela.html", note="same caveat"),
    dict(country="BG", fee="annual general-supervision fee, fixed part, custody (art. 43(1) p.1)", amount_local=540, currency="EUR", amount_eur=540, regime="sum over licensed services", source="same, art. 43", file="bg_fsc_taksi_ciela.html", note="same caveat"),
    dict(country="BG", fee="annual fixed part, exchange crypto-funds/crypto-crypto (p.3)", amount_local=2130, currency="EUR", amount_eur=2130, regime="sum over licensed services", source="same, art. 43", file="bg_fsc_taksi_ciela.html", note="same caveat"),
    dict(country="BG", fee="annual fixed part, trading platform (p.2)", amount_local=8000, currency="EUR", amount_eur=8000, regime="sum over licensed services", source="same, art. 43", file="bg_fsc_taksi_ciela.html", note="same caveat"),
    dict(country="BG", fee="annual fixed part, transfer services (p.9)", amount_local=6650, currency="EUR", amount_eur=6650, regime="sum over licensed services", source="same, art. 43", file="bg_fsc_taksi_ciela.html", note="same caveat"),
    dict(country="BG", fee="annual variable part, % of annual CASP revenue (art. 43(6),(7))", amount_local=0.039, currency="% of revenue", amount_eur=None, regime="variable", source="same, art. 43(6)", file="bg_fsc_taksi_ciela.html", note="Wording amended with effect 2027-01-01; 2026 rate not separable."),
    dict(country="PL", fee="CASP supervisory fees", amount_local=None, currency="", amount_eur=None, regime="GAP", source="no competent authority designated; no national act (ESMA list asterisk)", file="esma_competent_authorities.pdf", note="GAP: nothing to charge."),
    dict(country="RO", fee="CASP supervisory fees", amount_local=None, currency="", amount_eur=None, regime="GAP", source="no competent authority designated (ESMA list asterisk; gov.ro 2026-04-02 draft OUG, see prior VERIFY-MICA)", file="esma_competent_authorities.pdf", note="GAP"),
]
write("B_supervisory_fees.csv", fee_rows)
# stylised licence fee for an exchange + custody CASP (comparable scope = SK 2 500 EUR tier, BG class 2)
FEE_STYL = {"CZ": cz_fee_czk / FX["CZK"], "SK": 2500.0, "BG": 13300.0, "PL": None, "RO": None}

# ----------------------------------------------------------------------------- C. tax
PARAMS = [  # key, value, unit, source url, raw file, string that must occur in the raw file
    ("CZ_rate_low", 0.15, "share", "https://www.zakonyprolidi.cz/cs/1992-586", "cz_586_1992.html", "15 % pro část základu daně do 36násobku průměrné mzdy"),
    ("CZ_rate_high", 0.23, "share", "https://www.zakonyprolidi.cz/cs/1992-586", "cz_586_1992.html", "23 % pro část základu daně přesahující 36násobek průměrné mzdy"),
    ("CZ_avg_wage_2026_x36", 36 * 48967, "CZK", "recomputed from NV 365/2025 Sb. (VVZ 2024 = 46 278, coefficient 1,0581, rounded up to 48 967, x36) under Act 589/1992 s.23b(4)", "cz_365_2025.html", "činí 1,0581"),
    ("CZ_small_exemption_proceeds", 100000, "CZK proceeds/yr", "https://www.zakonyprolidi.cz/cs/1992-586", "cz_586_1992.html", "úhrn u poplatníka nepřesáhne ve zdaňovacím období částku 100000 Kč"),
    ("CZ_time_test_years", 3, "years", "https://www.zakonyprolidi.cz/cs/1992-586", "cz_586_1992.html", "přesáhne-li doba mezi nabytím a úplatným převodem tohoto kryptoaktiva při jeho úplatném převodu dobu 3 let"),
    ("CZ_cap_time_test", 40000000, "CZK/yr", "https://www.zakonyprolidi.cz/cs/1992-586", "cz_586_1992.html", "40000000 Kč"),
    ("CZ_taxpayer_credit", 30840, "CZK/yr", "https://www.zakonyprolidi.cz/cs/1992-586", "cz_586_1992.html", "základní slevu ve výši 30 840 Kč na poplatníka"),
    ("SK_band1_limit", 43983.32, "EUR", "https://podpora.financnasprava.sk/081400-Sadzba-dane-z-pr%C3%ADjmov-fyzickej-osoby-za-rok-2026", "sk_fs_sadzba_2026.html", "43 983,32 eura"),
    ("SK_band2_limit", 60349.21, "EUR", "same", "sk_fs_sadzba_2026.html", "60 349,21 eura"),
    ("SK_band3_limit", 75010.32, "EUR", "same", "sk_fs_sadzba_2026.html", "75 010,32 eura"),
    ("SK_rates", "19/25/30/35", "%", "same", "sk_fs_sadzba_2026.html", "35 % z tej časti základu dane, ktorá presiahne sumu 75 010,32 eura"),
    ("SK_crypto_sale_other_income", "s.8(1)(t)", "text", "https://static.slov-lex.sk/static/SK/ZZ/2003/595/20260101.html", "sk_595_2003_20260101.html", "príjmy z predaja kryptoaktíva"),
    ("SK_swap_is_sale", "s.2(ai)", "text", "same", "sk_595_2003_20260101.html", "výmena kryptoaktíva za iné kryptoaktívum"),
    ("SK_health_rate_2026_27", 0.16, "share", "https://static.slov-lex.sk/static/SK/ZZ/2004/580/20260701.html", "sk_580_2004_20260701.html", "16 % z vymeriavacieho základu podľa § 13 ods. 7"),
    ("PL_rate", 0.19, "share", "https://api.sejm.gov.pl/eli/acts/DU/1991/350/text/U/D19910350Lj.pdf", "pl_pit_tekst_jednolity.pdf", "podatek dochodowy wynosi 19 % uzyskanego dochodu"),
    ("PL_swap_not_disposal", "art.17(1f)", "text", "same", "pl_pit_tekst_jednolity.pdf", "wymianę waluty wirtualnej na prawny środek płatniczy, towar, usługę lub prawo majątkowe inne niż waluta wirtualna"),
    ("RO_rate", 0.16, "share", "https://static.anaf.ro/static/10/Anaf/legislatie/Cod_fiscal_norme_2023.htm", "ro_cod_fiscal_anaf.htm", "prin aplicarea cotei de 16% asupra câștigului din transferul de monedă virtuală"),
    ("RO_small_gain_per_tx", 200, "RON", "same", "ro_cod_fiscal_anaf.htm", "Câștigul sub nivelul a 200 lei/tranzacție nu se impozitează cu condiția ca totalul câștigurilor într-un an fiscal să nu depășească nivelul de 600 lei"),
    ("RO_small_gain_year", 600, "RON", "same", "ro_cod_fiscal_anaf.htm", "600 lei"),
    ("RO_CASS_rate", 0.10, "share", "same", "ro_cod_fiscal_anaf.htm", "Cota de contribuție de asigurări sociale de sănătate este de 10%"),
    ("RO_CASS_tiers", "6/12/24 min wages", "text", "same", "ro_cod_fiscal_anaf.htm", "nivelul de 24 de salarii minime brute pe țară, în cazul veniturilor realizate cel puțin egale cu 24 de salarii minime brute pe țară"),
    ("RO_min_wage_from_2026-07-01", 4325, "RON/month", "HG 146/2026 art.1 (Monitorul Oficial 196 of 13.03.2026), ANAF static copy", "ro_HG_146_2026.txt", "suma de 4.325 lei lunar"),
    ("RO_min_wage_2026-01-01", 4050, "RON/month", "HG 1506/2024 (in force from 1 Jan 2025 until 30 Jun 2026)", "ro_HG_1506_2024.txt", "suma de 4.050 lei lunar"),
    ("BG_rate", 0.10, "share", "https://lex.bg/bg/laws/ldoc/2135538631", "bg_zddfl_lex.html", "данъчна ставка 10 на сто"),
    ("BG_deemed_expenses", 0.10, "share of net gain", "same", "bg_zddfl_lex.html", "намалява с 10 на сто разходи"),
    ("BG_art33_covers_crypto_swap", "art.33(3)", "text", "same", "bg_zddfl_lex.html", "включително криптоактиви"),
]
P = {k: v for k, v, *_ in PARAMS}
checks = []
for k, v, unit, url, f, s in PARAMS:
    if not f:
        checks.append(dict(param=k, value=v, unit=unit, source_url=url, raw_file="", found_in_raw="NOT CHECKED (no saved primary file)", needle=s)); continue
    t = text_of(RAW / f)
    ok = (re.sub(r"\s+", " ", s) in t) or (s.replace(" ", " ") in t)
    if not ok:  # tolerate nbsp/spacing differences
        norm = lambda x: re.sub(r"[\s ]+", "", x)
        ok = norm(s) in norm(t)
    checks.append(dict(param=k, value=v, unit=unit, source_url=url, raw_file=f, found_in_raw="YES" if ok else "NO", needle=s))
write("C_parameter_checks.csv", checks)


def floor100(x): return math.floor(x / 100) * 100

def tax_CZ(G_eur, P_eur, hold_months, credit=False, swap=False):
    r = FX["CZK"]; base = G_eur * r; proceeds = P_eur * r
    lines = [f"gain_CZK = {G_eur} * {r} = {base:.0f}", f"proceeds_CZK = {P_eur} * {r} = {proceeds:.0f}"]
    if proceeds <= P["CZ_small_exemption_proceeds"]:
        return 0.0, 0.0, lines + ["proceeds <= 100000 CZK -> exempt (s.4(1)(zj))"]
    if hold_months > 36 and proceeds <= P["CZ_cap_time_test"]:
        return 0.0, 0.0, lines + ["holding > 3 years and income < 40M CZK -> exempt (s.4(1)(zk))"]
    b = floor100(base); lim = P["CZ_avg_wage_2026_x36"]
    tax = P["CZ_rate_low"] * min(b, lim) + P["CZ_rate_high"] * max(0, b - lim)
    lines.append(f"tax_CZK = 0.15*min({b},{lim}) + 0.23*max(0,{b}-{lim}) = {tax:.0f}")
    if credit:
        tax = max(0, tax - P["CZ_taxpayer_credit"]); lines.append(f"minus taxpayer credit 30840 -> {tax:.0f}")
    return tax / r, 0.0, lines

def tax_SK(G_eur, *_a, **_k):
    b1, b2, b3 = P["SK_band1_limit"], P["SK_band2_limit"], P["SK_band3_limit"]
    t = 0.19 * min(G_eur, b1) + 0.25 * max(0, min(G_eur, b2) - b1) + 0.30 * max(0, min(G_eur, b3) - b2) + 0.35 * max(0, G_eur - b3)
    lev = P["SK_health_rate_2026_27"] * G_eur
    return t, lev, [f"tax = 0.19*min(G,{b1}) + 0.25*(min(G,{b2})-{b1})+ + 0.30*(min(G,{b3})-{b2})+ + 0.35*(G-{b3})+ = {t:.2f} (G={G_eur}; sole taxable income; no allowance applies to s.8 income)",
                    f"health levy = 0.16*G = {lev:.2f} (Act 580/2004 s.38ezk, base s.13(7))"]

def tax_PL(G_eur, *_a, swap=False, **_k):
    if swap: return 0.0, 0.0, ["crypto-to-crypto exchange is not a disposal (art.17(1f)) -> no tax at swap (deferred, not forgiven)"]
    return P["PL_rate"] * G_eur, 0.0, [f"tax = 0.19*{G_eur} = {0.19*G_eur:.2f}"]

def tax_RO(G_eur, P_eur, hold, minwage=4050, swap=None, **_k):   # Fiscal Code art.135^1(3): minimum wage in force on 1 January of the income year (4,050 RON in 2026, HG 1506/2024)
    r = FX["RON"]; g = G_eur * r
    lines = [f"gain_RON = {G_eur}*{r} = {g:.0f}"]
    tax = 0.0 if (g < 200 and g <= 600) else P["RO_rate"] * g
    lines.append(f"tax_RON = 0.16*{g:.0f} = {tax:.0f}")
    if g >= 24 * minwage: base = 24 * minwage
    elif g >= 12 * minwage: base = 12 * minwage
    elif g >= 6 * minwage: base = 6 * minwage
    else: base = 0
    cass = P["RO_CASS_rate"] * base
    lines.append(f"CASS base = tier of (6/12/24)*{minwage} reached by gain -> {base}; CASS_RON = 0.10*{base} = {cass:.0f}")
    return tax / r, cass / r, lines

def tax_BG(G_eur, *_a, **_k):
    base = G_eur * (1 - P["BG_deemed_expenses"]); t = P["BG_rate"] * max(0, base)
    return t, 0.0, [f"tax = 0.10 * ({G_eur} * (1-0.10)) = {t:.2f}"]

FN = {"CZ": tax_CZ, "SK": tax_SK, "PL": tax_PL, "RO": tax_RO, "BG": tax_BG}
CASES = [  # id, label, gain EUR, proceeds EUR, holding months, swap
    ("C1", "resident individual, gain 10 000 EUR, held 8 months, sold for fiat", 10000, 20000, 8, False),
    ("C2", "same, held 4 years", 10000, 20000, 48, False),
    ("C3", "crypto-to-crypto swap, no fiat, unrealised gain 10 000 EUR (FMV 20 000), held 8 months", 10000, 20000, 8, True),
    ("C4", "small professional trader, net gain 60 000 EUR in the year (held < 3 years), treated as private disposal not business", 60000, 150000, 6, False),
    ("C5", "supplementary: small investor, gain 1 000 EUR, proceeds 3 000 EUR, held 8 months", 1000, 3000, 8, False),
]
long_rows, wide = [], collections.defaultdict(dict)
for cid, label, G, Pr, hold, swap in CASES:
    for c in CC:
        gap = False
        if c == "RO" and swap:
            t0, l0, ln = 0.0, 0.0, ["GAP: Romanian law does not define 'transfer' of virtual currency; swap treatment not verified (VERIFY-TAX 2e)"]
            t1, l1, _ = tax_RO(G, Pr, hold)
            t, lev = None, None; lo = 0.0; hi = t1 + l1; gap = True
        elif c == "CZ" and swap and hold > 36:
            t, lev, ln = tax_CZ(G, Pr, hold)
        else:
            f = FN[c]
            t, lev, ln = f(G, Pr, hold, swap=swap) if c in ("PL",) else f(G, Pr, hold)
        if c == "SK" and False: pass
        tot = None if gap else t + lev
        lo, hi = (0.0, hi) if gap else (tot, tot)
        extra = {}
        if c == "CZ" and not gap:
            tcr, _, lncr = tax_CZ(G, Pr, hold, credit=True)
            extra = dict(total_eur_if_taxpayer_credit_applies=round(tcr, 2))
        if c == "RO" and not gap:
            t_a, l_a, _ = tax_RO(G, Pr, hold, minwage=4325)
            extra = dict(total_eur_if_min_wage_4325=round(t_a + l_a, 2))
        r = dict(case=cid, description=label, country=c, gain_eur=G, proceeds_eur=Pr, holding_months=hold,
                 income_tax_eur=None if gap else round(t, 2), social_or_health_levy_eur=None if gap else round(lev, 2),
                 total_burden_eur=None if gap else round(tot, 2), total_lower_bound_eur=round(lo, 2), total_upper_bound_eur=round(hi, 2),
                 effective_rate_pct_of_gain=None if gap else round(100 * tot / G, 2),
                 formula_trace=" | ".join(ln), **extra)
        long_rows.append(r); wide[c][cid] = r
write("C_tax_cases.csv", long_rows)
srows = []
for c in CC:
    d = dict(country=c, fx_eur_per_local=FX.get(LOCAL[c], 1.0))
    for cid, *_ in CASES:
        r = wide[c][cid]
        d[f"{cid}_total_eur"] = r["total_burden_eur"] if r["total_burden_eur"] is not None else f"GAP ({r['total_lower_bound_eur']}..{r['total_upper_bound_eur']})"
        d[f"{cid}_eff_pct"] = r["effective_rate_pct_of_gain"]
    srows.append(d)
write("C_tax_summary.csv", srows)
write("C_tax_parameters.csv", [dict(param=k, value=v, unit=u, source_url=url, raw_file=f) for k, v, u, url, f, s in PARAMS] +
      [dict(param="ECB_EURCZK", value=FX["CZK"], unit="CZK per EUR", source_url="https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", raw_file="ecb_eurofxref_daily.xml"),
       dict(param="ECB_EURPLN", value=FX["PLN"], unit="PLN per EUR", source_url="same", raw_file="ecb_eurofxref_daily.xml"),
       dict(param="ECB_EURRON", value=FX["RON"], unit="RON per EUR", source_url="same", raw_file="ecb_eurofxref_daily.xml"),
       dict(param="ECB_rate_date", value=FX_DATE, unit="date", source_url="same", raw_file="ecb_eurofxref_daily.xml")])

# ----------------------------------------------------------------------------- D. outcomes
osm_rows, osm_val = [], {}
PRIOR = {"CZ": 79, "SK": 95, "PL": 217}   # data\cee_indicators_v2.csv, 2026-12-15, amenity atm|bureau_de_change
prior_csv = RAW / "cee_indicators_v2_prior_1215.csv"
prior = {}
for r in csv.DictReader(prior_csv.open(encoding="utf-8-sig")):
    if r["indicator"] == "atm_count_osm" and r["value"]: prior[r["country"]] = int(r["value"])
for c in CC:
    _f = RAW / f"osm_xbt_{c}_2026-12-22.json"; _fb = ""
    if not _f.exists():   # public Overpass servers were at capacity; fall back to the 21.12 pull and say so in the table
        _f = RAW / f"osm_xbt_{c}_2026-12-21.json"; _fb = "FALLBACK: 2026-12-21 pull (Overpass at capacity on 2026-12-22)"
    d = json.loads(_f.read_text(encoding="utf-8"))
    els = d["elements"]
    am = collections.Counter(e["tags"].get("amenity", "(other)") for e in els)
    atm = am["atm"]; bdc = am["bureau_de_change"]; allx = len(els)
    osm_val[c] = dict(atm=atm, atm_bdc=atm + bdc, allx=allx)
    osm_rows.append(dict(country=c, osm_base=d["osm3s"]["timestamp_osm_base"], amenity_atm=atm, amenity_bureau_de_change=bdc,
                         atm_plus_bdc_primary=atm + bdc, all_objects_currency_XBT_yes=allx, other_amenity_or_shop=allx - atm - bdc,
                         prior_count_2026_12_15_atm_plus_bdc=prior.get(c), population_2026=POP26[c],
                         atm_per_million=round(atm / POP26[c] * 1e6, 2), atm_bdc_per_million=round((atm + bdc) / POP26[c] * 1e6, 2),
                         all_per_million=round(allx / POP26[c] * 1e6, 2),
                         note="OSM volunteer data; " + (_fb or "Overpass query run 2026-12-22") + "; server and base timestamp in raw/FETCH_LOG.tsv"))
write("D_osm_breakdown.csv", osm_rows)

# Chainalysis figures: chart labels, read on 2026-12-15 from the images of the post (see data\cee_indicators_v2.csv); post re-fetched today (raw\chainalysis_ee_2026.html)
CH = {}
for r in csv.DictReader(prior_csv.open(encoding="utf-8-sig")):
    if r["indicator"] in ("chainalysis_all_in_crypto_economy_usd_bn", "chainalysis_all_in_yoy_pct", "chainalysis_atm_value_share_chart_pct",
                          "chainalysis_index_2026_grassroots_rank", "crypto_owners_share_pct_ecb_space", "crypto_holders_share_pct_oecd_infe") and r["value"]:
        if r["indicator"] == "crypto_owners_share_pct_ecb_space" and r["year"] != "2026": continue
        CH.setdefault(r["country"], {})[r["indicator"]] = float(r["value"])

# spread proxy (one-moment snapshot)
def js(name): return json.loads((RAW / f"mkt_{name}.txt").read_text(encoding="utf-8"))
cm_czk, cm_eur, kr = js("coinmate_BTC_CZK")["data"], js("coinmate_BTC_EUR")["data"], js("kraken_XBTEUR")["result"]["XXBTZEUR"]
bn_eur = js("binance_BTCEUR"); bn_pln = js("binance_BTCPLN"); bn_ron = js("binance_BTCRON")
mid = lambda b, a: (b + a) / 2
cz_mid = mid(cm_czk["bid"], cm_czk["ask"]); eur_ref = mid(float(kr["b"][0]), float(kr["a"][0]))
spread_rows = [
    dict(country="CZ", venue="Coinmate BTC/CZK", bid_ask_spread_pct=round(100 * (cm_czk["ask"] - cm_czk["bid"]) / cz_mid, 4),
         premium_vs_EUR_cross_pct=round(100 * (cz_mid / (eur_ref * FX["CZK"]) - 1), 3),
         note="premium = Coinmate CZK mid vs Kraken BTC/EUR mid x ECB EUR/CZK; two venues, same minute; includes microstructure noise"),
    dict(country="CZ", venue="Coinmate BTC/EUR", bid_ask_spread_pct=round(100 * (cm_eur["ask"] - cm_eur["bid"]) / mid(cm_eur["bid"], cm_eur["ask"]), 4), premium_vs_EUR_cross_pct=None, note="EUR book on the same Czech venue"),
    dict(country="EEA", venue="Kraken XBT/EUR", bid_ask_spread_pct=round(100 * (float(kr["a"][0]) - float(kr["b"][0])) / eur_ref, 4), premium_vs_EUR_cross_pct=None, note="reference book"),
    dict(country="SK", venue="euro area", bid_ask_spread_pct=None, premium_vs_EUR_cross_pct=0.0, note="no currency conversion layer (euro); no Slovak local venue snapshot taken: GAP"),
    dict(country="BG", venue="euro area from 2026-01-01", bid_ask_spread_pct=None, premium_vs_EUR_cross_pct=0.0, note="no currency conversion layer since euro adoption; no Bulgarian local venue snapshot: GAP"),
    dict(country="PL", venue="Binance BTC/PLN", bid_ask_spread_pct=None, premium_vs_EUR_cross_pct=None,
         note=f"GAP: Binance BTCPLN book empty (bid {bn_pln['bidPrice']} / ask {bn_pln['askPrice']}) at snapshot; local venue (Zonda) API not reachable by script"),
    dict(country="RO", venue="Binance BTC/RON", bid_ask_spread_pct=None, premium_vs_EUR_cross_pct=None,
         note=f"GAP: Binance BTCRON book empty (bid {bn_ron['bidPrice']} / ask {bn_ron['askPrice']}) at snapshot; no local venue snapshot"),
]
write("D_spread_proxy.csv", spread_rows)

drows = []
for c in CC:
    ch = CH.get(c, {})
    drows.append(dict(country=c, population_2026=POP26[c], gdp_pc_eur_2025=GDP25[c],
                      atm_osm_per_million=round(osm_val[c]["atm"] / POP26[c] * 1e6, 2),
                      atm_bdc_osm_per_million=round(osm_val[c]["atm_bdc"] / POP26[c] * 1e6, 2),
                      all_xbt_osm_per_million=round(osm_val[c]["allx"] / POP26[c] * 1e6, 2),
                      chainalysis_all_in_usd_bn_2025_07_to_2026_06=ch.get("chainalysis_all_in_crypto_economy_usd_bn"),
                      chainalysis_all_in_usd_per_capita=round(ch["chainalysis_all_in_crypto_economy_usd_bn"] * 1e9 / POP26[c], 0) if "chainalysis_all_in_crypto_economy_usd_bn" in ch else None,
                      chainalysis_grassroots_rank_2026_of_117=ch.get("chainalysis_index_2026_grassroots_rank"),
                      chainalysis_atm_value_share_of_EE_pct=ch.get("chainalysis_atm_value_share_chart_pct"),
                      chainalysis_atm_share_per_million_pop=round(ch["chainalysis_atm_value_share_chart_pct"] / POP26[c] * 1e6, 3) if "chainalysis_atm_value_share_chart_pct" in ch else None,
                      fiat_onramp_casps_serving=ONRAMP[c]["onramp_total"], fiat_onramp_casps_home=ONRAMP[c]["onramp_home"],
                      survey_ownership_pct_ecb_space_2026=ch.get("crypto_owners_share_pct_ecb_space"),
                      survey_holders_pct_oecd_infe_2023=ch.get("crypto_holders_share_pct_oecd_infe"),
                      note="Chainalysis values are chart labels read 2026-12-15 (data\\cee_indicators_v2.csv); survey figures not comparable across countries (different surveys, SK/BG vs PL/RO): not used in correlations"))
write("D_outcomes.csv", drows)

# ----------------------------------------------------------------------------- E. Spearman, n = 5
def ranks(v):
    s = sorted((x, i) for i, x in enumerate(v)); r = [0.0] * len(v); i = 0
    while i < len(s):
        j = i
        while j + 1 < len(s) and s[j + 1][0] == s[i][0]: j += 1
        for k in range(i, j + 1): r[s[k][1]] = (i + j) / 2 + 1
        i = j + 1
    return r
def pearson(a, b):
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    num = sum((x - ma) * (y - mb) for x, y in zip(a, b)); da = math.sqrt(sum((x - ma) ** 2 for x in a)); db = math.sqrt(sum((y - mb) ** 2 for y in b))
    return num / (da * db) if da and db else float("nan")
def spearman(x, y): return pearson(ranks(x), ranks(y))
def exact_p(x, y):
    obs = abs(spearman(x, y)); n = 0; tot = 0
    for perm in itertools.permutations(y):
        tot += 1; n += abs(spearman(x, list(perm))) >= obs - 1e-12
    return n / tot

A = {r["country"]: r for r in rowsA}; B = {r["country"]: r for r in b_rows}; D = {r["country"]: r for r in drows}
C1 = {c: wide[c]["C1"] for c in CC}
def eff(c, cid):
    r = wide[c][cid]; return r["effective_rate_pct_of_gain"] if r["effective_rate_pct_of_gain"] is not None else r["total_upper_bound_eur"] / r["gain_eur"] * 100
X = {  # A/B/C indicators
    "A_home_casps_per_million": {c: A[c]["home_per_million"] for c in CC},
    "A_inbound_share_pct": {c: A[c]["inbound_share_pct"] for c in CC},
    "A_HHI_home_states": {c: A[c]["HHI_home_states_all"] for c in CC},
    "B_grandfathering_months_ESMA": {c: B[c]["grandfathering_months_ESMA"] for c in CC},
    "C_burden_pct_C1_8m_fiat": {c: eff(c, "C1") for c in CC},
    "C_burden_pct_C2_4y": {c: eff(c, "C2") for c in CC},
    "C_burden_pct_C3_swap_upper_bound": {c: eff(c, "C3") for c in CC},
    "C_burden_pct_C4_trader": {c: eff(c, "C4") for c in CC},
}
Y = {
    "D_atm_per_million": {c: D[c]["atm_osm_per_million"] for c in CC},
    "D_atm_bdc_per_million": {c: D[c]["atm_bdc_osm_per_million"] for c in CC},
    "D_chainalysis_allin_usd_per_capita": {c: D[c]["chainalysis_all_in_usd_per_capita"] for c in CC},
    "D_chainalysis_grassroots_rank_neg": {c: -D[c]["chainalysis_grassroots_rank_2026_of_117"] for c in CC},
}
write("E_data_matrix.csv", [dict(country=c, **{k: v[c] for k, v in X.items()}, **{k: v[c] for k, v in Y.items()}) for c in CC])
rows = []
for xn, xv in X.items():
    for yn, yv in Y.items():
        x = [xv[c] for c in CC]; y = [yv[c] for c in CC]
        rho = spearman(x, y); p = exact_p(x, y) if not math.isnan(rho) else float("nan")
        rows.append(dict(x=xn, y=yn, n=5, spearman_rho=round(rho, 3), exact_permutation_p_two_sided=round(p, 4),
                         ties_in_x=len(set(x)) < 5, ties_in_y=len(set(y)) < 5,
                         reading="descriptive only; cannot be called significant" if p > 0.0167 + 1e-9 else "|rho|=1, smallest attainable p (2/120) - still one of the tests run"))
rows.sort(key=lambda r: -abs(r["spearman_rho"]) if not math.isnan(r["spearman_rho"]) else 0)
write("E_spearman.csv", rows)
write("E_critical_values.csv", [
    dict(item="n", value=5), dict(item="number of permutations", value=120),
    dict(item="smallest attainable two-sided exact p (|rho|=1)", value=round(2 / 120, 4)),
    dict(item="exact two-sided critical |rho|, alpha=0.10 (p=10/120=0.0833 at |rho|=0.9)", value=0.9), dict(item="exact two-sided critical |rho|, alpha=0.05 (only |rho|=1, p=0.0167)", value=1.0),
    dict(item="textbook one-sided critical rho, alpha=0.05", value=0.9),
    dict(item="tests in E_spearman.csv", value=len(rows)), 
    dict(item="note", value="indicators are not independent (same five countries, shared drivers: GDP, size, language, MiCA timing); 5 observations cannot establish causality")])


# validity check of the two ATM measures (they should rank countries alike if both were good proxies)
_x = [D[c]["atm_bdc_osm_per_million"] for c in CC]; _y = [D[c]["chainalysis_atm_share_per_million_pop"] for c in CC]
write("D_atm_measure_validity.csv", [dict(measure_1="OSM atm+bdc per million (count of mapped objects)", measure_2="Chainalysis ATM value share of Eastern Europe, per million inhabitants (value, chart labels)",
      n=5, spearman_rho=round(spearman(_x, _y), 3), exact_permutation_p_two_sided=round(exact_p(_x, _y), 4),
      reading="negative/low rank agreement = OSM count and Chainalysis ATM value do not measure the same thing (OSM is volunteer-mapped; value is not terminal count)")])

# context table with GDP for the findings
write("context_population_gdp.csv", [dict(country=c, population_2026_01_01=POP26[c], gdp_per_capita_eur_2025=GDP25[c], currency=LOCAL[c], eur_per_1_local=round(1 / FX[LOCAL[c]], 6) if LOCAL[c] != "EUR" else 1) for c in CC])
print("done; ECB rate date", FX_DATE)
