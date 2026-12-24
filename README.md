<p align="center">
  <img src="static/logo.png" alt="PhaseNavigator logo" width="500">
</p>

# PhaseNavigator

*Interactive phase diagrams for up to 4 components (solid phases), calculated in
the browser from Materials Project data.*

[![Python](https://img.shields.io/badge/Python-3.11%2B-green?logo=python)](https://python.org)
[![Pyodide](https://img.shields.io/badge/Pyodide-in--browser-blue)](https://pyodide.org)
[![Materials Project](https://img.shields.io/badge/Materials_Project-CC_BY_4.0-orange)](https://materialsproject.org)

PhaseNavigator is a static website. The Materials Project data is downloaded once
by the person who sets up the site, and every phase diagram is calculated inside
the viewer's web browser through [Pyodide](https://pyodide.org/). There is no
application server.

## Key Features

- **No API key for users**: only the person who downloads the data needs a
  Materials Project API key, once
- **Calculation in the browser**: `phasecore` (NumPy and SciPy only) builds the
  convex hull in a web worker, so the page stays responsive
- **Up to 4 components**: enter 2 to 4 formulas, for example `BaO, MgO, SiO2`
- **Temperature**: 0 K, or 300-2000 K with Gibbs free energies from the descriptor
  of Bartel et al. (2018)
- **Energy cutoff**: also plots unstable phases up to a chosen energy above the hull
- **Functional choice**: GGA/GGA+U or R2SCAN data
- **Interactive plots**: Plotly diagrams with zoom, pan, rotation, and hover details;
  click phases to pin their details (with Materials Project links) and compare them
- **PDF report**: one button opens the print dialog with a report (conditions, diagram
  with the current view and pins, stable phases, citations) to save as a PDF
- **Simple hosting**: any static web server works; a standard-library server for
  local and LAN use is included

## Quick Start

Requirements: Python 3.11 or newer, and a free Materials Project API key from
<https://next-gen.materialsproject.org/api> (needed only for the data download).

```powershell
# Windows (PowerShell), from the project folder
.\setup.ps1                                                                        # create .\venv (once)
.\venv\Scripts\python.exe -m scripts.build_static_data --elements Al,C,Fe,H,O    # download data once; asks for the key (hidden)
.\venv\Scripts\python.exe -m scripts.build_static_site                           # write static_site/
.\venv\Scripts\python.exe -m scripts.serve_static                                # then open http://127.0.0.1:8080/
```

```bash
# Linux / macOS, from the project folder
./setup.sh
venv/bin/python -m scripts.build_static_data --elements Al,C,Fe,H,O
venv/bin/python -m scripts.build_static_site
venv/bin/python -m scripts.serve_static
```

The complete guide, covering Python installation, the Command Prompt, the ways to
pass the API key, download options (including `--all`), data size, sharing inside a
LAN, and troubleshooting, is in [docs/STATIC_EDITION.md](docs/STATIC_EDITION.md).

## Usage

1. **Enter chemical formulas**: 2 to 4 formulas separated by commas (for example
   `BaO, MgO, SiO2`). Full-width commas (`，`), ideographic commas (`、`), and
   semicolons (`;`, `；`) are also accepted. Spaces are **not** separators, because
   `Fe2O3 Al2O3` would otherwise be read as one compound. All elements must be
   included in the downloaded data.
2. **Set parameters**: temperature (0 K for the ground state, or 300-2000 K), energy
   cutoff for unstable phases (default 0.2 eV/atom), and functional.
3. **Generate the diagram** and explore it interactively. The first calculation
   loads Pyodide (about 30 MB, cached by the browser afterwards).
4. **Save a report**: choose **Print / save report as PDF** above the diagram, then
   "Save as PDF" as the printer in the browser's print dialog. The diagram is redrawn
   at a fixed size, with the current zoom, rotation, legend selection, and pins.

Example inputs: `Li2O, CoO2, MnO2` (battery materials), `BaO, TiO2, SiO2`
(ceramics), `CdTe, CdS, ZnS` (photovoltaics).

<img src="sample.png" alt="PhaseNavigator interface" width="800">

## How It Works

- **Data**: `scripts/build_static_data.py` downloads only the values needed for phase
  diagrams (no crystal structures) for the GGA/GGA+U and R2SCAN thermo types. Only
  CC BY 4.0 materials are kept; non-commercial (GNoME, CC BY-NC) data is always
  excluded.
- **Site**: `scripts/build_static_site.py` renders `templates/` and `static/` into
  `static_site/`, including the plotly.js bundle shipped with the `plotly` package.
- **Calculation**: `phasecore/` runs in Pyodide. It builds the convex hull with
  SciPy (qhull) and, for finite temperatures, applies the Bartel et al. descriptor
  (as in pymatgen's `GibbsComputedStructureEntry`), with NIST-JANAF data for gases.
  `tests/test_phasecore.py` checks it against an independent pymatgen reference.

**Limitations**: the energies are DFT values at 0 K and 0 atm, finite-temperature
effects are approximated by a descriptor meant for solid phases, configurational
entropy of solid solutions is not included, and kinetic effects are not considered.
Liquids are not modeled. R2SCAN data covers far fewer phases than GGA/GGA+U (most of
its materials are excluded by license), especially for four elements, so competing
phases may be missing and an unstable phase can look stable; compare with GGA/GGA+U.

## Development

Development conventions (language policy, virtual environment rules, coding and
commit standards) are in [CLAUDE.md](CLAUDE.md). Always use the interpreter inside
`venv`, and run the test suite before opening a pull request:

```bash
./test.sh        # Linux / macOS
.\test.ps1       # Windows (PowerShell)
```

The tests of the browser code need [Node.js](https://nodejs.org/) on PATH and are
skipped without it.

## License

This project is licensed under the MIT License; see the [LICENSE](LICENSE) file.
Third-party libraries and data licenses are listed in
[DEPENDENCIES.md](DEPENDENCIES.md).

## Data Source and Citation

The data comes from the [Materials Project](https://materialsproject.org) and is
licensed under CC BY 4.0. Please cite:

- Horton et al., "Accelerated data-driven materials science with the Materials
  Project", Nature Materials (2025).
- Jain, A., Ong, S. P., Hautier, G., et al. (2013). Commentary: The Materials
  Project: A materials genome approach to accelerating materials innovation.
  APL Materials, 1(1), 011002.
- For finite-temperature diagrams: Bartel, C. J., et al. (2018). Physical
  descriptor for the Gibbs energy of inorganic crystalline solids and temperature-
  dependent materials chemistry. Nature Communications, 9, 4168.

Keep your Materials Project API key private, follow the Materials Project terms of
use, and contact the Materials Project about acknowledgements before publishing a
site with its data on the public internet (see [DEPENDENCIES.md](DEPENDENCIES.md)).

## Disclaimer

This software is provided "as is" without warranty of any kind. The authors are not
responsible for the accuracy or completeness of the Materials Project data, for any
damages or losses resulting from the use of this software, or for research
conclusions or decisions made based on generated phase diagrams. Validate the
results with appropriate scientific methods.

## Acknowledgments

- [Materials Project](https://materialsproject.org) for the materials database
- [pymatgen](https://pymatgen.org) for the data tooling and the reference
  implementation
- [Pyodide](https://pyodide.org) for Python in the browser
- [Plotly.js](https://plotly.com/javascript/) for interactive plotting

---

<p align="center">
  <strong>PhaseNavigator</strong> - Making phase diagram generation accessible and interactive
</p>
