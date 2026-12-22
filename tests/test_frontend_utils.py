"""Tests for the browser helpers in static/js/utils.js (run with Node.js).

Without Node.js the behavioural tests are skipped on a developer machine but fail
in CI (when the ``CI`` environment variable is set), so the regression tests
cannot silently stop running there.
"""
import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest

from phasecore.plotting import htmlify

UTILS_JS = Path(__file__).resolve().parent.parent / "static" / "js" / "utils.js"
PINS_JS = Path(__file__).resolve().parent.parent / "static" / "js" / "pins.js"
UI_JS = Path(__file__).resolve().parent.parent / "static" / "js" / "ui.js"

NODE = shutil.which("node")


@pytest.fixture
def node() -> str:
    """
    Path of the Node.js executable.

    Returns:
        The executable path.

    Raises:
        pytest.fail.Exception: In CI, when Node.js is not installed.
        pytest.skip.Exception: Elsewhere, when Node.js is not installed.
    """
    if NODE is None:
        if os.environ.get("CI"):
            pytest.fail("Node.js is required in CI to run the frontend tests.")
        pytest.skip("Node.js is not installed")
    return NODE


def run_utils(node: str, expression: str):
    """
    Evaluate a JavaScript expression with the functions of utils.js and pins.js in scope.

    Args:
        node: Path of the Node.js executable.
        expression: JavaScript expression whose value is JSON-serializable.

    Returns:
        The decoded JSON value of the expression.

    Raises:
        subprocess.CalledProcessError: If Node.js fails to evaluate it.
    """
    script = (
        "const fs = require('fs'); const vm = require('vm');"
        "const ctx = vm.createContext({});"
        "for (const file of process.argv.slice(1, 3)) vm.runInContext(fs.readFileSync(file, 'utf8'), ctx);"
        "process.stdout.write(JSON.stringify(vm.runInContext(process.argv[3], ctx)));"
    )
    result = subprocess.run(
        [node, "-e", script, str(UTILS_JS), str(PINS_JS), expression],
        capture_output=True, text=True, check=True, timeout=30,
    )
    return json.loads(result.stdout)


@pytest.mark.parametrize(
    "text,expected",
    [("0", 0.0), ("0.0", 0.0), ("0.35", 0.35), (" 2 ", 2.0), ("", 0.2)],
)
def test_energy_cutoff_is_read_as_typed(node, text, expected):
    """An energy cutoff of 0 is kept; only an empty field falls back to the default."""
    assert run_utils(node, f"parseEnergyCutoff({json.dumps(text)})") == pytest.approx(expected)


@pytest.mark.parametrize(
    "call",
    [
        'parseEnergyCutoff("abc")',
        'parseEnergyCutoff("0.05.")',
        'parseEnergyCutoff("1e999")',
        'parseEnergyCutoff("", {badInput: true})',
    ],
)
def test_invalid_energy_cutoff_is_reported(node, call):
    """Malformed input raises an error instead of silently becoming the default."""
    expression = f"(() => {{ try {{ {call}; return 'no error'; }} catch (e) {{ return e.message; }} }})()"
    assert "Energy cutoff must be a number" in run_utils(node, expression)


def test_form_reads_the_energy_cutoff_through_the_helper():
    """The submit handler uses parseEnergyCutoff and passes the browser's badInput flag."""
    source = UI_JS.read_text(encoding="utf-8")

    assert "parseEnergyCutoff(this.elements.eCutInput.value, {" in source
    assert "validity.badInput" in source
    assert "parseFloat(this.elements.eCutInput.value) ||" not in source


def test_form_calculates_in_the_browser_without_an_api_key():
    """The submit handler calls the in-browser engine; no API key or server path is left."""
    ui_source = UI_JS.read_text(encoding="utf-8")
    utils_source = UTILS_JS.read_text(encoding="utf-8")

    assert "StaticEngine.generate(requestData," in ui_source
    assert not (UTILS_JS.parent / "api.js").exists()
    for removed in ("generatePhaseDiagram", "isStatic", "apiInput", "include_non_commercial"):
        assert removed not in ui_source
    for removed in ("saveApiKey", "restoreApiKey", "clearApiKey", "isValidApiKey", "localStorage"):
        assert removed not in utils_source


@pytest.mark.parametrize(
    "entry_id,expected",
    [
        ("mp-1234-GGA+U", "https://next-gen.materialsproject.org/materials/mp-1234"),
        ("mvc-5-r2SCAN", "https://next-gen.materialsproject.org/materials/mvc-5"),
        ("Unknown", None),
        ('mp-1"><script>', None),
    ],
)
def test_material_url_only_accepts_known_ids(node, entry_id, expected):
    """Only well-formed entry IDs become links."""
    assert run_utils(node, f"materialUrl({json.dumps(entry_id)})") == expected


def test_pinned_text_links_the_entry_id(node):
    """The ID line becomes a link that opens a new tab; other IDs stay plain text."""
    text = run_utils(node, "linkEntryId('MgO<br>mp-1265-GGA<br>rest', 'mp-1265-GGA')")
    assert text == (
        'MgO<br><a href="https://next-gen.materialsproject.org/materials/mp-1265" target="_blank">'
        "mp-1265-GGA</a><br>rest"
    )
    assert run_utils(node, "linkEntryId('X<br>custom<br>rest', 'custom')") == "X<br>custom<br>rest"


@pytest.mark.parametrize(
    "fractions,minimums,size,expected",
    [
        # Height is the limit: the triangle is 100 high and centred in the width.
        ([1, 0, 0], [0, 0, 0], (200, 100), (0.5, 1.0)),
        ([0, 1, 0], [0, 0, 0], (200, 100), (0.5 - 1 / (2 * 3 ** 0.5), 0.0)),
        ([0, 0, 1], [0, 0, 0], (200, 100), (0.5 + 1 / (2 * 3 ** 0.5), 0.0)),
        # Width is the limit: the triangle is centred in the height.
        ([0, 0, 1], [0, 0, 0], (100, 200), (1.0, 0.5 - 3 ** 0.5 / 8)),
        # Zoomed in on the upper half: the edge midpoint becomes a corner.
        ([0.5, 0.5, 0], [0.5, 0, 0], (200, 100), (0.5 - 1 / (2 * 3 ** 0.5), 0.0)),
    ],
)
def test_ternary_pin_position(node, fractions, minimums, size, expected):
    """Ternary fractions map to the corners of the centred triangle, also when zoomed."""
    result = run_utils(node, f"ternaryToPaper({fractions}, {minimums}, {size[0]}, {size[1]})")
    assert (result["x"], result["y"]) == pytest.approx(expected)


def test_ternary_pin_outside_the_zoomed_area_is_hidden(node):
    """A phase outside the visible triangle has no position."""
    assert run_utils(node, "ternaryToPaper([0.2, 0.8, 0], [0.5, 0, 0], 200, 100)") is None


IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]


def test_scene_point_is_projected_to_pixels(node):
    """Matrices are column-major, the y axis points up and the result is divided by w."""
    translate = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.5, 0, 0, 1]
    halve = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2]
    camera = json.dumps({"model": translate, "view": IDENTITY, "projection": halve})
    result = run_utils(node, f"projectToScreen({camera}, [0.5, 1, 0.4], 200, 100)")
    assert result == pytest.approx({"x": 150, "y": 25, "depth": 0.2})


@pytest.mark.parametrize(
    "x,expected",
    [
        (100, "front"),  # both cover the pointer: the nearer one wins
        (89, "back"),  # only the back one covers it
        (117, "front"),  # beside the marker, within the tolerance
        (300, None),
    ],
)
def test_marker_under_the_pointer_is_picked(node, x, expected):
    """The marker the user sees under the pointer is chosen."""
    markers = json.dumps([
        {"id": "back", "x": 95, "y": 50, "depth": 0.9, "radius": 10},
        {"id": "front", "x": 102, "y": 50, "depth": 0.1, "radius": 10},
    ])
    assert run_utils(node, f"(pickMarker({markers}, {x}, 50, 8) || {{id: null}}).id") == expected


# A PinBoard on a 3D diagram with two phases, at (50, 50) and (150, 50) of a 200 x 100 px scene.
PIN_BOARD = """
(() => {
  const listeners = {};
  const listen = (type, handler) => { listeners[type] = handler; };
  globalThis.window = { addEventListener: listen };
  globalThis.document = { addEventListener: listen };
  globalThis.setTimeout = (callback) => callback();
  globalThis.Plotly = { relayout() {} };
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const plotDiv = {
    addEventListener: listen,
    on() {},
    layout: { scene: {} },
    data: [{
      type: 'scatter3d', marker: { size: 6 }, x: [-0.5, 0.5], y: [0, 0], z: [0, 0],
      customdata: ['mp-1', 'mp-2'], hovertext: ['A<br>mp-1<br>', 'B<br>mp-2<br>']
    }],
    _fullLayout: { scene: { _scene: {
      dataScale: [1, 1, 1],
      container: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 100 }) },
      glplot: { cameraParams: { model: identity, view: identity, projection: identity } }
    } } }
  };
  const board = new PinBoard(plotDiv, {}, { addEventListener() {} });
  board.attach();
  const on = (selector) => ({ closest: (query) => (query.includes(selector) ? {} : null) });
  const click = (x, pointerType = 'mouse', endX = x) => {
    listeners.pointerdown({ isPrimary: true, button: 0, clientX: x, clientY: 50, target: on('.gl-container') });
    listeners.pointerup({ clientX: endX, clientY: 50, pointerType });
  };
  const key = (options) => listeners.keydown({ key: 'Escape', target: on('body'), ...options });
  %s
  return [...board.pins.keys()];
})()
"""


@pytest.mark.parametrize(
    "actions,expected",
    [
        ("click(50); click(150);", ["0:0", "0:1"]),
        ("click(50); click(150); click(50);", ["0:1"]),
        ("click(50, 'touch'); click(150, 'touch');", ["0:0", "0:1"]),
        ("click(50, 'touch'); click(100, 'touch');", ["0:0"]),  # a tap on empty space changes nothing
        ("click(50, 'mouse', 90);", []),  # a rotation that starts on a phase
        ("plotDiv.data[0].visible = 'legendonly'; click(50);", []),
        ("click(50); key({});", []),
        ("click(50); key({ isComposing: true });", ["0:0"]),
        ("click(50); key({ target: on('select') });", ["0:0"]),
        ("click(50); key({ key: 'a' });", ["0:0"]),
    ],
)
def test_pins_of_a_3d_diagram(node, actions, expected):
    """Each click acts on the phase at its own position, and Esc spares the pins while editing."""
    assert run_utils(node, PIN_BOARD % actions) == expected


@pytest.mark.parametrize(
    "corrections, temperature, expected",
    [
        ("[0, -0.4]", 0, "Some entries include"),
        ("[0, 0]", 0, "No empirical energy corrections"),
        ("[0, 0]", 1000, "Any Materials Project corrections are already part"),
    ],
)
def test_correction_note_does_not_deny_corrections_at_finite_temperature(node, corrections, temperature, expected):
    """Finite-temperature rows always have correction 0, which must not read as "none applied"."""
    rows = f"{corrections}.map((correction) => ({{ correction }}))"

    assert run_utils(node, f"describeCorrections({rows}, {temperature})").startswith(expected)


def test_data_source_shows_the_date_of_the_data_set_used(node):
    """The result names the version and download date, and copes with missing metadata."""
    data = "{ retrieved_at: '2026-11-22T12:16:35Z', database_version: '2026.09.28' }"

    assert run_utils(node, f"describeDataSource({data})") == (
        "Materials Project, database version 2026.09.28, downloaded 2026-11-22."
    )
    assert run_utils(node, "describeDataSource(undefined)") == "Materials Project."


@pytest.mark.parametrize("formula", ["Fe2O3", "Ca(OH)2", "Li0.5CoO2", "Al", "Al13Fe4"])
def test_table_subscripts_match_the_diagram_labels(node, formula):
    """The table splits a formula into the same subscripts as the diagram labels."""
    parts = run_utils(node, f"splitFormula({json.dumps(formula)})")

    assert "".join(f"<sub>{p['text']}</sub>" if p["subscript"] else p["text"] for p in parts) == htmlify(formula)
