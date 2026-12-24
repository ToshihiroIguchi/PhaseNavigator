"""Tests for the static site: generated page and browser bundle."""
import json
import re
import subprocess
import sys
import zipfile

import pytest

from phasecore import __version__
from scripts import build_static_site as site
from tests.phasecore_data import make_dataset, make_entries


@pytest.fixture(scope="module")
def built(tmp_path_factory):
    """Build the static edition once into a temporary folder."""
    out = tmp_path_factory.mktemp("site")
    warnings = site.build(out)
    return out, warnings


def test_page_has_no_api_key_or_non_commercial_controls(built):
    """The static page needs no key and offers no non-commercial switch."""
    html = (built[0] / "index.html").read_text(encoding="utf-8")

    assert 'data-edition="static"' in html
    assert 'id="api-key"' not in html
    assert 'id="include-non-commercial"' not in html
    assert "GNoME" not in html  # unavailable here, so it is not mentioned at all
    assert "API key" not in html and "API Key" not in html
    assert "Bartel et al." in html
    assert f"v{__version__}" in html


def test_temperature_unit_is_a_button_group(built):
    """The K / °C switch is a pair of buttons, not a checkbox."""
    html = (built[0] / "index.html").read_text(encoding="utf-8")

    assert 'data-unit="K"' in html and 'data-unit="C"' in html
    assert 'id="temp-unit-toggle"' not in html


def test_page_uses_relative_assets_and_a_pinned_pyodide(built):
    """Assets are relative; Pyodide is pinned and loaded (with its hash) by the worker, not the page."""
    html = (built[0] / "index.html").read_text(encoding="utf-8")

    assert 'src="/' not in html and 'href="/static' not in html
    assert 'src="static/js/static_engine.js' in html
    assert 'src="vendor/plotly.min.js' in html
    assert f'data-pyodide-url="{site.PYODIDE_URL}"' in html
    assert f'data-pyodide-sri="{site.PYODIDE_SRI}"' in html
    assert 'data-worker-url="static/js/calc_worker.js' in html
    assert "pyodide.js" not in html  # the page itself does not load the loader
    for name in ("utils.js", "static_engine.js", "calc_worker.js", "pins.js", "report.js", "ui.js"):
        assert (built[0] / "static" / "js" / name).is_file()
    assert not (built[0] / "static" / "js" / "api.js").exists()  # no server to call
    assert (built[0] / "vendor" / "plotly.min.js").stat().st_size > 1_000_000


def test_worker_checks_the_loader_hash_and_the_site_ships_its_own_server(built):
    """The worker verifies pyodide.mjs against the pinned hash; the folder carries a stdlib-only server."""
    worker = (built[0] / "static" / "js" / "calc_worker.js").read_text(encoding="utf-8")

    assert "integrity: sri" in worker and "pyodide.mjs" in worker
    assert (built[0] / "serve_static.py").read_text(encoding="utf-8") == (
        site.ROOT / "scripts" / "serve_static.py"
    ).read_text(encoding="utf-8")


def test_missing_data_is_reported_as_a_warning(built):
    """Building without downloaded data still works but tells the user what to do."""
    assert any("scripts.build_static_data" in warning for warning in built[1])


def test_zip_is_reproducible_and_complete(tmp_path):
    """The browser bundle contains the code and tables and is byte-for-byte reproducible."""
    first, second = tmp_path / "a.zip", tmp_path / "b.zip"
    site.write_phasecore_zip(first)
    site.write_phasecore_zip(second)

    assert first.read_bytes() == second.read_bytes()
    names = set(zipfile.ZipFile(first).namelist())
    assert {"phasecore/runtime.py", "phasecore/data/g_els.json", "phasecore/hull.py"} <= names
    assert not any("__pycache__" in name for name in names)


def test_zip_bundle_runs_without_the_repository_or_pymatgen(tmp_path):
    """
    Import the unpacked bundle in a clean interpreter that cannot see pymatgen or the
    repository: that is what the browser has (numpy and scipy only).
    """
    bundle = tmp_path / "bundle"
    with zipfile.ZipFile(_make_zip(tmp_path)) as archive:
        archive.extractall(bundle)
    data_file = tmp_path / "data.json"
    dataset = make_dataset(make_entries())
    data_file.write_text(
        json.dumps({"schema": 1, "fields": list(dataset.meta["fields"]), "entries": dataset.records}),
        encoding="utf-8",
    )
    script = (
        "import sys, json\n"
        f"sys.path.insert(0, {str(bundle)!r})\n"
        "blocked = [m for m in ('pymatgen', 'mp_api') if m in sys.modules]\n"
        "assert not blocked, blocked\n"
        "import phasecore.runtime as rt\n"
        f"rt.load_dataset('GGA_GGA_U', open({str(data_file)!r}, encoding='utf-8').read())\n"
        "out = json.loads(rt.run(json.dumps({'formulas': ['Fe', 'Al', 'O'], 'temperature': 1000, "
        "'e_cut': 0.2, 'functional': 'GGA_GGA_U'})))\n"
        "assert out['ok'], out\n"
        "assert 'pymatgen' not in sys.modules\n"
        "print(out['result']['metadata']['num_phases'])\n"
    )
    # -I keeps the repository (current directory) and user site-packages off the path.
    result = subprocess.run([sys.executable, "-I", "-c", script], capture_output=True, text=True, cwd=tmp_path)

    assert result.returncode == 0, result.stderr
    assert int(result.stdout.strip()) >= 5


def _make_zip(tmp_path):
    """Write the bundle zip into a temporary folder and return its path."""
    target = tmp_path / "phasecore.zip"
    site.write_phasecore_zip(target)
    return target


def test_runtime_returns_errors_as_data():
    """User-facing problems come back as {"ok": false} so the page can show them."""
    from phasecore import runtime

    runtime._DATASETS["GGA_GGA_U"] = make_dataset(make_entries())
    try:
        bad = json.loads(runtime.run(json.dumps(
            {"formulas": ["Fe", "Ac"], "temperature": 1000, "e_cut": 0.2, "functional": "GGA_GGA_U"})))
        missing = json.loads(runtime.run(json.dumps(
            {"formulas": ["Fe", "O"], "temperature": 0, "e_cut": 0.2, "functional": "R2SCAN"})))
    finally:
        runtime._DATASETS.clear()

    assert bad == {"ok": False, "error": "Finite-temperature data is not available for Ac. Use 0 K or remove these elements."}
    assert missing["ok"] is False and "No data is loaded" in missing["error"]


def test_data_scope_limits_the_elements():
    """A build that covers only some elements says so instead of returning nothing."""
    from phasecore import generate_diagram

    dataset = make_dataset(make_entries())
    dataset.meta["scope"] = ["Al", "Fe", "O"]

    with pytest.raises(ValueError, match="covers only Al, Fe, O. Remove C"):
        generate_diagram(dataset, ["Fe", "C"], 0, 0.2, "GGA_GGA_U")


def test_plot_and_formula_input_are_not_translated(built):
    """Browser translation would make the Plotly SVG text vanish, so the page opts out."""
    html = (built[0] / "index.html").read_text(encoding="utf-8")

    assert 'id="plot" class="notranslate" translate="no"' in html
    assert 'placeholder="Fe2O3, Al2O3, SiO2"\n      translate="no"' in html


def test_notes_are_accurate_and_not_repeated(built):
    """Each note appears once, and the R2SCAN coverage note starts hidden."""
    html = (built[0] / "index.html").read_text(encoding="utf-8")

    assert html.count("CC BY 4.0") == 1  # only the credit in the footer
    assert "liquids and gases are not included" not in html  # some gases are included
    assert "Liquids and solid solutions are not modeled." in html
    assert 'id="temp-hint"' in html and "treated as gases" in html
    assert "CO<sub>2</sub>, H<sub>2</sub>O" in html
    assert 'id="r2scan-note" hidden' in html
    assert 'id="first-run-note"' in html
    for hint in ("formulas-hint", "e-cut-hint", "functional-hint"):
        assert f'aria-describedby="{hint}"' in html and f'id="{hint}"' in html


def test_site_name_is_one_word_and_not_translated(built):
    """The name has no space, and browser translation leaves every occurrence of it alone."""
    html = (built[0] / "index.html").read_text(encoding="utf-8")

    assert re.search(r"phase(\s|-|&nbsp;)+navigator", html, re.IGNORECASE) is None
    assert '<title class="notranslate" translate="no">PhaseNavigator' in html
    assert '<h1 class="notranslate" translate="no">PhaseNavigator</h1>' in html
    # The icon is decorative: alternative text would be translated and repeat the heading.
    assert re.search(r'<img src="static/icon\.png[^"]*" alt=""', html)


def test_report_template_has_every_slot_that_the_script_fills(built):
    """The printable report and its button are on the page, and script and template agree."""
    html = (built[0] / "index.html").read_text(encoding="utf-8")
    script = (built[0] / "static" / "js" / "report.js").read_text(encoding="utf-8")

    slots = set(re.findall(r"this\.slot\('(\w+)'\)", script))
    assert slots == set(re.findall(r'data-report="(\w+)"', html)) and slots
    for element_id in ("report", "print-report", "model-limits", "temp-hint", "r2scan-note", "phase-summary"):
        assert html.count(f'id="{element_id}"') == 1
    assert 'href="static/css/report.css' in html
    assert 'id="report" class="report">' in html  # aria-hidden would remove the PDF structure tags
    # The section must be a direct child of <body>: the print style hides all of its siblings.
    assert re.search(r"</footer>\s*<!--[^>]*-->\s*<section id=\"report\"", html)
