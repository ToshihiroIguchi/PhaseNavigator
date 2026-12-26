# CLAUDE.md

Guidance for Claude Code (and any AI assistant) working in this repository.

## 0. Language Policy (highest priority)

- **Conversation with the user and plans**: always Japanese, with no exceptions.
  Every chat reply, question, explanation, progress note, and status report
  addressed to the user must be written in Japanese. Plans must also be written
  entirely in Japanese: this covers the plan file itself (for example the files
  under `~/.claude/plans/`), its headings, and the text shown for approval in
  plan mode. Do not draft a plan in English and translate it afterwards.
- **Everything else**: always English. Source code, identifiers, comments,
  docstrings, log messages, UI strings, test names, documentation (`README.md`,
  `DEPENDENCIES.md`, this file), commit messages, branch names, and pull request
  descriptions must be written entirely in English.

## 1. Python Environment (venv is mandatory)

- The project virtual environment lives in `./venv` at the repository root and is
  **not** tracked by Git.
- Never install packages into, or run this project with, the system Python.
  The system interpreter carries different (older) versions of `mp-api`,
  `pymatgen`, and friends, which produces import errors and hard-to-reproduce bugs.
- Requires **Python 3.11 or newer** (`pymatgen`, `mp-api`, and `emmet-core`
  dropped support for 3.10).
- Bootstrap and use the environment through the wrapper scripts:

  | Task  | Windows (PowerShell) | Linux / macOS |
  |-------|----------------------|---------------|
  | Setup | `.\setup.ps1`        | `./setup.sh`  |
  | Test  | `.\test.ps1`         | `./test.sh`   |

- Run the project scripts as modules with the venv interpreter from the repository
  root, for example `venv\Scripts\python.exe -m scripts.build_static_site` (Windows)
  or `venv/bin/python -m scripts.serve_static` (Linux/macOS). The available scripts
  are `scripts.build_static_data`, `scripts.build_static_site`,
  `scripts.serve_static`, and `scripts.export_reference_tables`.

- When invoking Python directly, always use the interpreter inside the venv:
  `venv\Scripts\python.exe -m pytest` (Windows) or `venv/bin/python -m pytest`
  (Linux/macOS). A bare `python`, `pip`, or `pytest` command is a bug.
- The optional pymatgen add-ons (`enumlib`, `bader`) are **not** required by the
  phase diagram pipeline. Install them only on request via
  `./setup.sh --with-pmg-addons` or `.\setup.ps1 -WithPmgAddons`.

## 2. Coding Standards & Code Quality

- **Python**: follow PEP 8. Use type hints actively for readability and maintainability.
- **JavaScript**: modern ES6+ with clean function separation. The page files are
  classic scripts loaded in order by `templates/base.html`; they share top-level
  functions and classes, so do not add `import`/`export` to them. Avoid new mutable
  global state.
- **Comments and docstrings**: every function and class needs an English docstring.
  Describe parameters, return values, and raised exceptions where they apply; a
  one-line summary is enough for tests and simple properties.

## 3. Testing & Quality Assurance

- Run the test suite (`./test.sh` or `.\test.ps1`) after any code modification to
  catch regressions.
- The tests of the browser code need Node.js on PATH; without it they are skipped, so
  report that when it happens.
- Add unit tests under `tests/` for every new feature.

## 4. Dependency Management

- Update `requirements.txt` immediately when adding a library, and keep the lower
  version bounds in sync with the versions the project is verified against.

## 5. Git Rules

- Commit messages: English, `Conventional Commits` format
  (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`).
- Work on a branch named `<type>/<short-description>` (for example
  `fix/energy-cutoff`) and merge it into `main` through a pull request.
- Never commit `venv/`, `.env`, `static_site/`, log files, or other build artifacts.

## 6. Technical Constraints & Architecture

- **Architecture**: PhaseNavigator is a static site. `scripts/build_static_site.py`
  renders `templates/` and `static/` into `static_site/`, and the phase diagram is
  calculated in the browser by `phasecore/` through Pyodide. There is no backend
  server and no API key for the people who use the site.
- **Frontend**: do not introduce external CSS frameworks (e.g. TailwindCSS) unless
  requested. Keep the existing Vanilla CSS single-page application architecture.
- **Cache busting**: when you change a file in `static/css/` or `static/js/`, bump its
  `?v=` number in `templates/base.html` (including `calc_worker.js` in `data-worker-url`).
- **Pyodide**: update `PYODIDE_VERSION` and `PYODIDE_SRI` in
  `scripts/build_static_site.py` together, then run a calculation in a browser.
- **Materials Project API key**: only `scripts/build_static_data.py` uses a key, to
  download the data once. Read it only from an environment variable or a file
  outside the repository (or a hidden interactive prompt), never from a
  command-line argument, and never hardcode, print, log, or store it.
- **Data**: keep the downloaded data (`static_site/`) out of Git, and include only
  CC BY 4.0 materials (never GNoME / CC BY-NC or materials with an unknown license).
- **phasecore**: keep it free of pymatgen (standard library, numpy, and scipy only)
  so it runs in Pyodide. `tests/pmg_reference.py` is the independent pymatgen
  reference that `tests/test_phasecore.py` compares it against.

## 7. AI Assistant Operational Constraints

- Verify changes when applicable by building the site
  (`venv\Scripts\python.exe -m scripts.build_static_site`), serving it with
  `venv\Scripts\python.exe -m scripts.serve_static`, and checking the page in a
  browser at <http://127.0.0.1:8080/> (use `venv/bin/python` on Linux/macOS).
- Report honestly: if a step was skipped or could not be verified, say so.
