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
from phasecore.tables import MAX_GIBBS_TEMPERATURE, MIN_GIBBS_TEMPERATURE

UTILS_JS = Path(__file__).resolve().parent.parent / "static" / "js" / "utils.js"
PINS_JS = Path(__file__).resolve().parent.parent / "static" / "js" / "pins.js"
REPORT_JS = Path(__file__).resolve().parent.parent / "static" / "js" / "report.js"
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
    Evaluate a JavaScript expression with the functions of utils.js, pins.js and report.js in scope.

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
        "for (const file of process.argv.slice(1, 4)) vm.runInContext(fs.readFileSync(file, 'utf8'), ctx);"
        "process.stdout.write(JSON.stringify(vm.runInContext(process.argv[4], ctx)));"
    )
    result = subprocess.run(
        [node, "-e", script, str(UTILS_JS), str(PINS_JS), str(REPORT_JS), expression],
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


def test_temperature_limits_match_the_calculation_core(node):
    """The form allows exactly the range of the Gibbs model, in kelvin and in degrees Celsius."""
    limits = run_utils(node, "TEMPERATURE_LIMITS")

    assert (limits["K"]["min"], limits["K"]["max"]) == (MIN_GIBBS_TEMPERATURE, MAX_GIBBS_TEMPERATURE)
    for bound in ("min", "max"):
        assert round(limits["C"][bound] + 273.15) == limits["K"][bound]


@pytest.mark.parametrize(
    "value,unit,expected",
    [(1000, "K", 1000), (1, "K", 300), (9999, "K", 2000), (0, "C", 27), (1800, "C", 1727)],
)
def test_temperature_is_limited_to_the_range_of_its_unit(node, value, unit, expected):
    """Values outside the range become the nearest limit."""
    assert run_utils(node, f"clampTemperature({value}, {json.dumps(unit)})") == expected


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


@pytest.mark.parametrize(
    "formulas,temperature,expected",
    [
        (["Fe2O3", "Al2O3"], 0, "PhaseNavigator_Fe2O3-Al2O3_0K_GGA_GGA_U"),
        (["Ca(OH)2", "Li0.5CoO2"], 1000, "PhaseNavigator_Ca(OH)2-Li0.5CoO2_1000K_GGA_GGA_U"),
        (["a/b", 'c:"d'], 300, "PhaseNavigator_a-b-c-d_300K_GGA_GGA_U"),
    ],
)
def test_report_file_name(node, formulas, temperature, expected):
    """The suggested name describes the result and has no characters that file systems reject."""
    metadata = json.dumps({"temperature": temperature, "functional": "GGA_GGA_U"})
    assert run_utils(node, f"reportFileName({json.dumps(formulas)}, {metadata})") == expected


@pytest.mark.parametrize("layout", ["{}", "{ ternary: {} }", "{ scene: {} }"])
def test_report_figure_fits_an_a4_page(node, layout):
    """The figure is as wide as the text and leaves room for the header on an A4 page."""
    size = run_utils(node, f"reportFigureSize({layout})")
    assert size["width"] == 700 and 400 <= size["height"] <= 700


def test_pins_are_placed_for_the_size_of_the_report(node):
    """A pin drawn on a copy uses the size of the copy, not that of the diagram on the screen."""
    expression = """
    (() => {
      const drawn = [];
      globalThis.Plotly = { relayout: (div, update) => drawn.push(update) };
      const plot = (w, h) => ({
        layout: { ternary: {} },
        data: [{ type: 'scatterternary', a: [0], b: [0], c: [1], hovertext: ['A'], customdata: ['x'] }],
        _fullLayout: {
          _size: { w, h, l: 0, r: 0 },
          ternary: { aaxis: { min: 0 }, baxis: { min: 0 }, caxis: { min: 0 } }
        }
      });
      const board = Object.create(PinBoard.prototype);
      board.plotDiv = plot(200, 100);
      board.drawOn(plot(100, 200), [{ curveNumber: 0, pointNumber: 0 }]);
      return drawn[0].annotations[0].x;
    })()
    """
    assert run_utils(node, expression) == pytest.approx(1.0)


def test_report_uses_the_displayed_result_not_the_form():
    """The form may have been edited since the diagram was drawn."""
    source = UI_JS.read_text(encoding="utf-8")

    assert "this.displayedResult = { formulas, metadata };" in source
    assert "print(this.displayedResult.formulas, this.displayedResult.metadata)" in source


# A ReportPrinter whose figure and text are stubbed, on a page that records its listeners.
REPORT_PRINTER = """
(() => {
  const listeners = {};
  const classes = new Set();
  globalThis.window = {
    addEventListener: (type, handler) => { listeners[type] = handler; },
    removeEventListener: (type, handler) => { if (listeners[type] === handler) delete listeners[type]; },
    print: () => { %s }
  };
  globalThis.document = {
    title: 'Page',
    body: { classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) } }
  };
  const printer = new ReportPrinter({}, {}, {});
  // Run print() synchronously: await is dropped, and the drawing steps are replaced.
  printer.copyFigure = () => ({});
  printer.fillText = () => {};
  printer.slot = () => ({ decode() {} });
  printer.drawFigure = () => '';
  const print = eval('(function ' + printer.print.toString().replace('async ', '').replace(/await /g, '') + ')');
  const state = () => [document.title, classes.has('printing-report'), Object.keys(listeners).length];
  const states = [];
  try { print.call(printer, ['FeO', 'MgO'], { temperature: 0, functional: 'R2SCAN' }); } catch (e) { states.push(e.message); }
  states.push(state());
  if (listeners.afterprint) listeners.afterprint();
  states.push(state());
  if (listeners.pointermove) listeners.pointermove();
  states.push(state());
  return states;
})()
"""


def test_report_stays_until_the_user_returns_to_the_page(node):
    """An early afterprint event (mobile browsers) must not swap the report for the normal page."""
    printing = ["PhaseNavigator_FeO-MgO_0K_R2SCAN", True, 3]
    assert run_utils(node, REPORT_PRINTER % "") == [printing, printing, ["Page", False, 0]]


def test_report_is_closed_when_the_browser_refuses_to_print(node):
    """A failing window.print() leaves neither the report nor its title behind."""
    normal = ["Page", False, 0]
    assert run_utils(node, REPORT_PRINTER % "throw new Error('blocked');") == ["blocked", normal, normal, normal]


def test_failed_drawing_leaves_no_result_to_report():
    """The old result is forgotten before the plot is replaced, and the button needs a result."""
    source = UI_JS.read_text(encoding="utf-8")

    forgotten = source.index("this.displayedResult = null;\n      Plotly.purge(")
    assert forgotten < source.index("this.displayedResult = { formulas, metadata };")
    assert source.count("|| !this.displayedResult;") == 2
