#!/usr/bin/env python3
"""Refresh the bundled undergraduate catalog from the public standard dataset."""
import hashlib
import json
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
BASE = "https://www.data.go.kr"
PK = "15107737"
PAGE_SIZE = 10000


def get_json(url):
    with urlopen(url, timeout=120) as response:
        return json.load(response)


def main():
    header = get_json(f"{BASE}/download/columList.json?pk={PK}&ext=JSON")
    total = int(header["totalCount"])
    table = header["tableVO"]["svcTableNm"]
    columns = header["tableVO"]["colNmList"]
    if not 0 < total <= 50000 or not table or not columns:
        raise ValueError("Unexpected source metadata; existing catalog was not changed.")

    raw = []
    seen_pages = set()
    for page in range(1, (total + PAGE_SIZE - 1) // PAGE_SIZE + 1):
        params = {
            "publicDataPk": PK, "svcTableNm": table, "colNmList": columns,
            "totalCount": total, "perPage": PAGE_SIZE, "page": page,
        }
        rows = get_json(f"{BASE}/download/standard.json?{urlencode(params, doseq=True)}")
        expected = min(PAGE_SIZE, total - len(raw))
        if not isinstance(rows, list) or len(rows) != expected:
            raise ValueError(f"Incomplete source page {page}; existing catalog was not changed.")
        fingerprint = hashlib.sha256(json.dumps(rows, sort_keys=True, ensure_ascii=False).encode("utf-8")).digest()
        if fingerprint in seen_pages:
            raise ValueError(f"Duplicate source page {page}; existing catalog was not changed.")
        seen_pages.add(fingerprint)
        raw.extend(rows)

    years = [str(row.get("YR", "")) for row in raw if str(row.get("YR", "")).isdigit()]
    if not years:
        raise ValueError("Missing source years; existing catalog was not changed.")
    year = max(years)
    records = set()
    for row in raw:
        if (str(row.get("YR", "")) != year
                or row.get("SCHL_SE_NM") not in {"대학교", "산업대학", "교육대학"}
                or row.get("DEG_CRSE_CRS_NM") != "학사"
                or row.get("SCSBJT_STTS_NM") not in {"기존", "신설"}):
            continue
        school = str(row.get("SCHL_NM") or "").strip()
        major = str(row.get("SCSBJT_NM") or "").strip()
        if not school or not major or "소속학과없음" in major:
            continue
        records.add((school, major, str(row.get("CTPV_NM") or "").strip(),
                     str(row.get("SGG_NM") or "").strip(), str(row.get("CRTR_YMD") or "").strip()))
    if len(records) < 1000 or len({r[0] for r in records}) < 50:
        raise ValueError("Too few valid undergraduate records; existing catalog was not changed.")
    dates = sorted({r[4] for r in records if r[4]})
    data = {
        "year": year,
        "retrievedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sourceDates": [dates[0], dates[-1]] if dates else [],
        "rawRows": total,
        "possiblyTruncated": total >= 50000,
        "schoolCount": len({r[0] for r in records}),
        "rows": sorted(records),
    }
    content = ("(function (root) {\n  'use strict';\n"
               "  var PFS = root.PFS = root.PFS || {};\n"
               "  PFS.universityCatalog = " + json.dumps(data, ensure_ascii=False, separators=(",", ":"))
               + ";\n})(typeof window !== 'undefined' ? window : globalThis);\n")
    destination = ROOT / "university-data.js"
    temp_name = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", newline="\n",
                                         dir=ROOT, delete=False, suffix=".tmp") as tmp:
            temp_name = tmp.name
            tmp.write(content)
        os.replace(temp_name, destination)
    finally:
        if temp_name and os.path.exists(temp_name):
            os.unlink(temp_name)
    print(f"{year}: {len(records)} records, {data['schoolCount']} schools; "
          f"source rows {total}, possibly truncated: {data['possiblyTruncated']}")


if __name__ == "__main__":
    main()
