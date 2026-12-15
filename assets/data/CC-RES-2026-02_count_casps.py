"""Robust host-state count for CASPS.csv. Usage: python -I -X utf8 count_casps_robust.py raw/CASPS.csv
Host tokens = every two-letter upper-case token in ac_serviceCode_cou (covers '|', ' | ' and the one row that uses ' I ').
Variants: naive = split('|') without trimming (the logic of build_data_002.py); trimmed = split('|') + strip; regex = two-letter tokens.
'live' = rows whose ac_authorisationEndDate is not a dd/mm/yyyy date."""
import csv, sys, re, datetime as dt
FIVE = ["CZ", "SK", "PL", "RO", "BG"]
rows = list(csv.DictReader(open(sys.argv[1], encoding="utf-8-sig", newline="")))
isdate = lambda s: bool(re.fullmatch(r"\d{2}/\d{2}/\d{4}", s.strip()))
tok = {
 "naive":   lambda s: s.split("|"),
 "trimmed": lambda s: [x.strip() for x in s.split("|")],
 "regex":   lambda s: re.findall(r"(?<![A-Za-z])[A-Z]{2}(?![A-Za-z])", s),
}
for name, f in tok.items():
    print(name)
    for c in FIVE:
        inn = [r for r in rows if r["ae_homeMemberState"].strip() != c and c in f(r["ac_serviceCode_cou"])]
        live = [r for r in inn if not isdate(r["ac_authorisationEndDate"])]
        blank_end = [r for r in inn if not r["ac_authorisationEndDate"].strip()]
        print(f"  {c}: all rows {len(inn)} | distinct LEI {len({r['ae_lei'].strip() for r in inn})} | without a dated end {len(live)} | end cell blank (original filter) {len(blank_end)}")
print("home rows, end cell blank / all:")
for c in FIVE:
    h = [r for r in rows if r["ae_homeMemberState"].strip() == c]
    print(" ", c, sum(1 for r in h if not r["ac_authorisationEndDate"].strip()), len(h))
print("single-country or empty lists (regex):", sum(1 for r in rows if len(set(tok['regex'](r['ac_serviceCode_cou']))) <= 1))
# how the CZ inbound count grew, by authorisation/notification date (regex tokens, all rows)
c = "CZ"
inn = [r for r in rows if r["ae_homeMemberState"].strip() != c and c in tok["regex"](r["ac_serviceCode_cou"])]
def d(s):
    try: return dt.datetime.strptime(s.strip(), "%d/%m/%Y").date()
    except ValueError: return None
for label, key in (("authorisation/notification date", "ac_authorisationNotificationDate"), ("ac_lastupdate", "ac_lastupdate")):
    ds = sorted(x for x in (d(r[key]) for r in inn) if x)
    print(label, "| undated:", len(inn) - len(ds), "| rows 188..193 reached on:", [(i + 1, str(ds[i])) for i in range(187, len(ds))])
