import importlib.util
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


spec = importlib.util.spec_from_file_location("university_updater", Path(__file__).with_name("update-university-data.py"))
updater = importlib.util.module_from_spec(spec)
spec.loader.exec_module(updater)


class UniversityUpdateTests(unittest.TestCase):
    def test_incomplete_or_duplicate_pages_preserve_existing_catalog(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "university-data.js"
            target.write_text("existing", encoding="utf-8")
            for total, rows in [(10000, [{}] * 9999), (20000, [{"YR": "2025"}] * 10000)]:
                header = {"totalCount": total, "tableVO": {"svcTableNm": "table", "colNmList": ["YR"]}}
                with self.subTest(total=total), patch.object(updater, "ROOT", Path(directory)), \
                        patch.object(updater, "get_json", side_effect=lambda url: header if "columList" in url else rows):
                    with self.assertRaises(ValueError):
                        updater.main()
                self.assertEqual(target.read_text(encoding="utf-8"), "existing")

    def test_filters_and_records_source_metadata(self):
        rows = [{
            "YR": "2025", "SCHL_SE_NM": "대학교", "DEG_CRSE_CRS_NM": "학사",
            "SCSBJT_STTS_NM": "기존", "SCHL_NM": f"학교{i // 20}",
            "SCSBJT_NM": f"학과{i % 20}", "CTPV_NM": "서울",
            "SGG_NM": "관악구", "CRTR_YMD": "2026-03-18"
        } for i in range(1000)]
        rows.extend([dict(rows[0], SCSBJT_STTS_NM="폐과"), dict(rows[0], DEG_CRSE_CRS_NM="석사")])
        header = {"totalCount": len(rows), "tableVO": {"svcTableNm": "table", "colNmList": ["YR"]}}
        with tempfile.TemporaryDirectory() as directory, patch.object(updater, "ROOT", Path(directory)), \
                patch.object(updater, "get_json", side_effect=lambda url: header if "columList" in url else rows):
            updater.main()
            content = (Path(directory) / "university-data.js").read_text(encoding="utf-8")
            catalog = json.loads(content.split("PFS.universityCatalog = ", 1)[1].split(";\n", 1)[0])
        self.assertEqual(len(catalog["rows"]), 1000)
        self.assertEqual(catalog["schoolCount"], 50)
        self.assertEqual(catalog["year"], "2025")
        self.assertEqual(catalog["sourceDates"], ["2026-03-18", "2026-03-18"])
        self.assertFalse(catalog["possiblyTruncated"])


if __name__ == "__main__":
    unittest.main()
