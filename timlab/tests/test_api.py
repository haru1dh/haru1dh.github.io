"""HTTP contract checks for the optional FastAPI/shared-engine deployment.

Run from the project root:
    python -m unittest discover -s tests -p 'test_*.py' -v
Requires Node.js plus the Python dependencies and the optional httpx test client.
"""
from __future__ import annotations

import copy
import json
from pathlib import Path
import shutil
import subprocess
import sys
import unittest

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend.main import app  # noqa: E402


@unittest.skipUnless(shutil.which("node"), "Node.js is required for the shared solver")
class ScreeningAPITests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.node = shutil.which("node")
        code = "import {defaultDesign} from './dist/engine.js'; console.log(JSON.stringify(defaultDesign()));"
        cls.design = json.loads(subprocess.check_output(
            [cls.node, "--input-type=module", "-e", code], cwd=ROOT, text=True, timeout=15
        ))
        cls.client_context = TestClient(app)
        cls.client = cls.client_context.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client_context.__exit__(None, None, None)

    def payload(self, **options):
        return {"design": copy.deepcopy(self.design), "options": options}

    def test_health_reports_available_shared_engine(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "ok")
        self.assertEqual(response.json()["engine"], "shared-js-screening")
        self.assertFalse(response.json()["experimentallyValidated"])

    def test_static_application_and_modules_are_served(self):
        for path in ("/", "/studio", "/studio.html"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertIn("text/html", response.headers["content-type"])
                self.assertIn("TIMLab", response.text)
        for path in ("/app.js", "/engine.js", "/worker.js"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertIn("javascript", response.headers["content-type"])
                self.assertGreater(len(response.content), 100)

    def test_simulate_preserves_dose_and_matches_direct_engine_exactly(self):
        payload = self.payload(pattern="cross", dose=500)
        response = self.client.post("/api/simulate", json=payload)
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()
        self.assertEqual(result["dose"], 500)
        self.assertAlmostEqual(sum(result["initial"]), 500, places=7)
        metrics = result["metrics"]
        self.assertAlmostEqual(metrics["retained"] + metrics["overflow"], 500, places=7)
        self.assertLess(abs(metrics["massError"]), 1e-7)
        cell_area = result["grid"]["dx"] * result["grid"]["dy"]
        retained_from_field = sum(a * h * cell_area for a, h in zip(result["fill"], result["gaps"]))
        self.assertAlmostEqual(retained_from_field, metrics["retained"], places=7)
        self.assertTrue(all(0 <= a <= 1 + 1e-9 for a in result["fill"]))
        self.assertTrue(all(t >= self.design["coverT"] - 1e-8 for t in result["temperature"]))
        # A single parity case catches API schema/option forwarding differences.
        # Timing and generated identifiers are intentionally not compared.
        direct = json.loads(subprocess.check_output(
            [self.node, str(ROOT / "backend" / "runner.mjs")],
            input=json.dumps({**payload, "operation": "simulate"}),
            cwd=ROOT, text=True, timeout=15,
        ))
        self.assertTrue(direct["ok"])
        expected = direct["result"]
        self.assertEqual(metrics, expected["metrics"])
        self.assertEqual(result["temperature"], expected["temperature"])
        self.assertEqual(result["fill"], expected["fill"])

    def test_overlapping_chips_are_rejected(self):
        payload = self.payload()
        first, second = payload["design"]["chips"][:2]
        second["x"], second["y"] = first["x"], first["y"]
        response = self.client.post("/api/simulate", json=payload)
        self.assertEqual(response.status_code, 422)

    def test_malformed_doses_are_rejected(self):
        for dose in (-1, "750", True):
            with self.subTest(dose=dose):
                response = self.client.post("/api/simulate", json=self.payload(dose=dose))
                self.assertEqual(response.status_code, 422)

    def test_missing_and_malformed_json_are_rejected(self):
        self.assertIn(self.client.post("/api/simulate", json={}).status_code, (400, 422))
        self.assertIn(self.client.post("/api/simulate", content="not-json").status_code, (400, 422))

    def test_excessive_candidate_count_is_rejected(self):
        response = self.client.post("/api/candidates", json={"design": self.design, "count": 13})
        self.assertEqual(response.status_code, 422)

    def test_zero_dose_is_valid_and_has_no_tim_mass(self):
        response = self.client.post("/api/simulate", json=self.payload(dose=0, pattern="chip-lines"))
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()
        self.assertEqual(result["dose"], 0)
        self.assertEqual(sum(result["initial"]), 0)
        self.assertEqual(sum(result["fill"]), 0)
        self.assertEqual(result["metrics"]["retained"], 0)
        self.assertEqual(result["metrics"]["overflow"], 0)
        self.assertEqual(result["metrics"]["minCoverage"], 0)


if __name__ == "__main__":
    unittest.main()
