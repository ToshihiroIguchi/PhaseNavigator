# Rules

- **Communication**: All chat conversations with the user must be in Japanese.
- **Development & Source Code**: Everything else must be in English. All source code, including comments, docstrings, variable names, and documentation, must be written entirely in English.

## 1. Coding Standards & Code Quality
- **Python**: Follow PEP 8 standards. Use static type hints actively for better readability and maintainability.
- **JavaScript**: Write in modern ES6+ standards, avoid global variables, and practice modular, clean function separation.
- **Comments and Docstrings**: Every function and class must include English docstrings detailing parameters, return types, and exceptions.

## 2. Testing & Quality Assurance
- **Automated Tests**: Run the test suite (`./test.sh` or `.\test.ps1`) after any code modification to ensure no regressions.
- **New Feature Tests**: Always write corresponding unit tests under the `tests/` directory when adding new features.

## 3. Git Commit Rules
- **Language**: Commit messages must be written in English.
- **Format**: Follow `Conventional Commits` format (e.g., `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`).

## 4. Technical Constraints & Architecture
- **Architecture**: PhaseNavigator is a static site. `scripts/build_static_site.py` renders `templates/` and `static/` into `static_site/`, and the phase diagram is calculated in the browser by `phasecore/` through Pyodide. There is no backend server and no API key for the people who use the site.
- **Frontend**: Do not introduce external CSS frameworks (such as TailwindCSS) unless requested. Stick to the existing Vanilla CSS and Single-Page Application (SPA) architecture.
- **Materials Project API Key**: Only `scripts/build_static_data.py` uses a key, to download the data once. Read it only from an environment variable or a file outside the repository (or a hidden interactive prompt), never from a command-line argument, and never hardcode, print, log, or store it.
- **Data**: Keep the downloaded data (`static_site/`) out of Git, and include only CC BY 4.0 materials (never GNoME / CC BY-NC).
- **phasecore**: Keep it free of pymatgen (standard library, numpy, and scipy only) so it runs in Pyodide.
- **Dependency Management**: Update `requirements.txt` immediately when adding new libraries.
- **Python Environment**: Always use the Python virtual environment (`venv`) located in the root directory (Python 3.11+ required). Installing dependencies, running tests, and running the scripts must be executed within this `venv` environment - use the wrapper scripts (`setup`, `test` in `.sh` and `.ps1` variants) or the interpreter inside `venv` (for example `venv/bin/python -m scripts.build_static_site`). See [CLAUDE.md](CLAUDE.md) for the full rule set.

## 5. AI Assistant Operational Constraints
- **Validation**: Verify changes by building the site (`python -m scripts.build_static_site` with the venv interpreter), serving it with `scripts.serve_static`, and checking the page in a browser if applicable.
