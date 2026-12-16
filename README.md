<p align="center">
  <img src="static/logo.png" alt="PhaseNavigator logo" height="120">
</p>

# PhaseNavigator

*Interactive phase diagram generator for up to 4 components (solid phases) using the Materials Project API and **pymatgen**.*

[![Python](https://img.shields.io/badge/Python-3.11%2B-green?logo=python)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-Framework-green?logo=fastapi)](https://fastapi.tiangolo.com)
[![Materials Project](https://img.shields.io/badge/Materials_Project-API-orange)](https://materialsproject.org)

## Key Features

- **Fast Performance**: Direct query to Materials Project with on-the-fly Plotly rendering
- **Secure API Storage**: Cryptographically secure API key storage in browser using AES-GCM (256-bit) and IndexedDB
- **Temperature Control**: Support for 0 K or finite temperature (300–2000 K) calculations
- **Energy Cutoff**: Customizable energy cutoff for unstable phases visualization
- **Responsive Design**: Mobile-friendly interface with optimized layouts
- **Interactive Plots**: Fully interactive phase diagrams with zoom, pan, and hover
- **Progress Tracking**: Real-time progress indicators during diagram generation
- **Smart Defaults**: Automatic form filling and parameter memory
- **No Page Navigation**: Seamless single-page application with AJAX-based diagram generation
- **Robust Error Handling**: Comprehensive validation and user-friendly error messages

## Quick Start

### Local Installation (virtual environment)

The project is developed and tested exclusively inside a Python virtual environment
located at `./venv`. Do **not** install the dependencies into your system Python:
a system-wide install almost always carries different (older) versions of
`fastapi` / `pymatgen` and leads to import errors such as
`ModuleNotFoundError: No module named 'mp_api'`.

#### Installation at a glance

| Step | Task | Frequency |
|------|------|-----------|
| 1 | Install Python 3.11 or newer (and Git, or use a ZIP download) | Once |
| 2 | Get the source code | Once |
| 3 | Run the setup script: creates `./venv` and installs all dependencies | Once (re-run after updates) |
| 4 | Run the start script | Every time |
| 5 | Open <http://localhost:8000> in a browser | Every time |

Notes before you begin:

- An internet connection is needed during setup. Large scientific libraries
  (`numpy`, `scipy`, `pymatgen`, and others) are downloaded, so setup takes several
  minutes and may look idle for a while.
- The first start after setup can take 15 seconds or more, because Python compiles
  the libraries on first use. Later starts are faster.
- A Materials Project API key is needed to generate diagrams (see [Usage](#usage));
  it is not needed to install or start the application.
- The setup script can be run again safely: it reuses `./venv` and updates the
  installed libraries.

#### Prerequisites

**Python 3.11 or newer is required** (`pymatgen`, `mp-api`, and `emmet-core` no
longer support Python 3.10). Check your version with `python --version`
(`python3 --version` on Linux and macOS).

```bash
# Ubuntu/Debian
sudo apt update
sudo apt install -y python3 python3-venv python3-pip build-essential gfortran git libblas-dev liblapack-dev

# macOS (using Homebrew)
brew install python@3.13 gcc gfortran openblas lapack
```

```powershell
# Windows: install Python 3.11+ from https://www.python.org/downloads/ or:
winget install Python.Python.3.13
```

#### Installation Steps

```bash
# Clone the repository
git clone https://github.com/ToshihiroIguchi/PhaseNavigator.git
cd PhaseNavigator
```

**Linux / macOS**

```bash
# Create ./venv and install all dependencies into it
./setup.sh

# Run the application (uses ./venv automatically)
./run.sh

# Run the test suite (uses ./venv automatically)
./test.sh
```

**Windows (PowerShell)**

```powershell
# Create .\venv and install all dependencies into it
.\setup.ps1

# Run the application (uses .\venv automatically)
.\run.ps1

# Run the test suite (uses .\venv automatically)
.\test.ps1
```

The application is then available at <http://localhost:8000>.
Set `HOST` or `PORT` before calling the run script to change the bind address.

If PowerShell refuses to run the scripts with `running scripts is disabled on this
system`, allow them for a single invocation instead of changing any system setting:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1
```

#### Linux / macOS: step-by-step

**1. Check Python and Git.** Install them with the commands under
[Prerequisites](#prerequisites) if needed.

```bash
python3 --version     # must be 3.11 or newer
git --version
```

**2. Get the source code.**

```bash
git clone https://github.com/ToshihiroIguchi/PhaseNavigator.git
cd PhaseNavigator
```

**3. Create the virtual environment and install dependencies** (once; several
minutes). To use a specific interpreter, set `PYTHON_BIN`, for example
`PYTHON_BIN=python3.13 ./setup.sh`.

```bash
./setup.sh
```

If the script is not executable, run `bash setup.sh` instead. Wait for the `Done.`
message. To verify the installation:

```bash
venv/bin/python -c "import fastapi, pymatgen; print('OK')"
```

**4. Start the application.** Keep the terminal open while using it.

```bash
./run.sh
```

Startup is complete when `Uvicorn running on http://0.0.0.0:8000` appears.

**5. Open the application.** Go to <http://localhost:8000> in a browser and follow
[Usage](#usage). Stop the server with `Ctrl+C`.

To start again later, run `cd PhaseNavigator && ./run.sh`. To update, run
`git pull && ./setup.sh`.

#### Windows Command Prompt: step-by-step

This walkthrough uses only the Command Prompt (`cmd.exe`) and assumes no prior
Python or PowerShell experience. Type each command without the prompt
(`C:\...>`) and press Enter. The complete guide, including troubleshooting for
every step, is in [docs/INSTALL_WINDOWS.md](docs/INSTALL_WINDOWS.md).

**1. Open the Command Prompt.** Press the Windows key, type `cmd`, and press Enter.

**2. Check Python.** Python 3.11 or newer is required.

```bat
python --version
```

If the version is lower than 3.11, the command is not recognized, or the
Microsoft Store opens, install Python with either of the following. With the
python.org installer, enable **Add python.exe to PATH** on the first screen.

```bat
winget install Python.Python.3.13
```

Then close the Command Prompt, open a new one (PATH changes apply only to new
windows), and run `python --version` again.

**3. Get the source code.** With Git (`winget install Git.Git` if
`git --version` fails), or download the ZIP from the GitHub page (**Code**,
then **Download ZIP**), extract it, and `cd` into the extracted folder.

```bat
mkdir %USERPROFILE%\python
cd /d %USERPROFILE%\python
git clone https://github.com/ToshihiroIguchi/PhaseNavigator.git
cd PhaseNavigator
```

**4. Create the virtual environment and install dependencies** (once; takes
several minutes because `numpy`, `scipy`, and `pymatgen` are downloaded). The
setup script is written for PowerShell; this command starts it from the Command
Prompt and allows only this one script to run, without changing any system setting.

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1
```

Wait for `Done.` and the returning prompt. To verify the installation:

```bat
venv\Scripts\python.exe -c "import fastapi, pymatgen; print('OK')"
```

Without PowerShell, the equivalent manual commands are:

```bat
python -m venv venv
venv\Scripts\python.exe -m pip install --upgrade pip
venv\Scripts\python.exe -m pip install -r requirements.txt
```

**5. Start the application** from the project folder. Keep the window open;
closing it stops the server.

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File .\run.ps1
```

Startup is complete when `Uvicorn running on http://0.0.0.0:8000` appears. The
first start can take 15 seconds or more; wait for that line before opening the
browser. Without PowerShell:

```bat
venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**6. Open the application.** Go to <http://localhost:8000> in a browser and follow
[Usage](#usage).

**7. Stop the application.** Click the Command Prompt window, press `Ctrl+C`, and
answer `Y` if asked `Terminate batch job (Y/N)?`.

**Starting again later.** Only steps 5 to 7 are needed. If you opened a new
window, change to the project folder first:

```bat
cd /d %USERPROFILE%\python\PhaseNavigator
powershell -NoProfile -ExecutionPolicy Bypass -File .\run.ps1
```

**Firewall prompt.** On first start, Windows may ask whether to allow network
access because the run script listens on all interfaces (`0.0.0.0`). For use on
this computer only, select Cancel (or allow private networks only; never public
networks), or listen on the local computer only:

```bat
set HOST=127.0.0.1
powershell -NoProfile -ExecutionPolicy Bypass -File .\run.ps1
```

**Changing the port.** If port 8000 is in use, run `set PORT=8001` before the run
command and open `http://localhost:8001` instead. `set` applies only to the
current window.

**Common errors.**

| Message | Remedy |
|---------|--------|
| `'python' is not recognized ...` | Install Python with "Add python.exe to PATH" enabled and reopen the Command Prompt |
| `running scripts is disabled on this system` | Use the full `powershell -NoProfile -ExecutionPolicy Bypass -File ...` command shown above |
| `Python 3.11+ is required, found 3.x` | Install a newer Python, run `rmdir /s /q venv`, and repeat step 4 |
| `Virtual environment not found` | Step 4 was not completed, or the command ran in the wrong folder. `cd` to the project folder and repeat step 4 |
| `only one usage of each socket address` | The port is in use. Choose another with `set PORT=...` |
| Browser shows "This site can't be reached" | The server window was closed or has stopped. Start it again (step 5) |

#### Working in the environment manually

If you prefer to run commands yourself, activate the environment first so that
`python`, `pip`, `pytest`, and `uvicorn` all resolve to the virtual environment:

```bash
# Linux / macOS
source venv/bin/activate
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
deactivate
```

```powershell
# Windows (PowerShell)
.\venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
deactivate
```

Without activation, always call the interpreter inside the environment explicitly
(`venv/bin/python -m ...` or `venv\Scripts\python.exe -m ...`).

#### Optional pymatgen add-ons

`enumlib` and `bader` are **not** required for phase diagram generation. They need
a Fortran toolchain and frequently fail to build on Windows, so they are opt-in:

```bash
./setup.sh --with-pmg-addons      # Linux / macOS
```

```powershell
.\setup.ps1 -WithPmgAddons        # Windows
```

## Usage

1. **Get Materials Project API Key**: Sign up and get your free API key at [next-gen.materialsproject.org/api](https://next-gen.materialsproject.org/api)
2. **Enter Chemical Formulas**: Input 2-4 chemical formulas separated by commas (e.g., `BaO, MgO, SiO2`). Full-width commas (`，`), ideographic commas (`、`) and semicolons (`;`, `；`) are also accepted. Spaces are **not** separators and are rejected inside a formula, because `Fe2O3 Al2O3` would otherwise be read as one compound.
3. **Save API Key**: Enter your API key once - it will be encrypted using AES-GCM and stored securely in your browser with non-extractable keys in IndexedDB
4. **Set Parameters**: 
   - Choose temperature (0 K for ground state, or 300-2000 K for finite temperature)
   - Adjust energy cutoff for unstable phases (default: 0.2 eV/atom)
   - Optionally enable **Include non-commercial data**. This option is only shown when the server was started with `.\run.ps1 -AllowNonCommercial` (`./run.sh --allow-non-commercial`); otherwise GNoME data is unavailable and the API rejects such requests. Even when available, entries under non-commercial terms (CC BY-NC 4.0, such as GNoME-derived materials that appear with R2SCAN) are excluded so results use CC BY 4.0 data only; the result summary shows how many entries were excluded. Enabling the option can change the convex hull, and the output may then be used for non-commercial purposes only.
5. **Generate Diagram**: Click "Generate Phase Diagram" and wait for the elapsed-time indicator to finish (quaternary systems can take up to about a minute)
6. **Explore Results**: Interactive phase diagram with temperature and energy cutoff displayed

### Example Input Combinations

- **Battery Materials**: `Li2O, CoO2, MnO2`
- **Ceramics**: `BaO, TiO2, SiO2` 
- **Superconductors**: `Y2O3, BaCO3, CuO`
- **Photovoltaics**: `CdTe, CdS, ZnS`

## Static Edition (no server, no API key)

The same page can run without a server. The data is downloaded once with a script and the calculation runs in the browser through [Pyodide](https://pyodide.org/). Visitors do not need an API key; only the person who downloads the data does.

The quickest path, from the repository root (Linux / macOS: use `venv/bin/python` instead of `.\venv\Scripts\python.exe`):

```powershell
.\venv\Scripts\python.exe -m scripts.build_static_data --elements Al,C,Fe,H,O   # asks for the key (hidden input)
.\venv\Scripts\python.exe -m scripts.build_static_site                          # writes static_site/
.\venv\Scripts\python.exe -m scripts.serve_static                               # then open http://127.0.0.1:8080/
```

The full guide, including how to pass the API key, download options, data size, sharing inside a LAN, the Command Prompt, and troubleshooting, is in [docs/STATIC_EDITION.md](docs/STATIC_EDITION.md).

## Technical Details

### Architecture
- **Backend**: FastAPI with async support
- **Frontend**: Vanilla JavaScript with Plotly.js (the bundle shipped with the installed `plotly` Python package is served locally from `/vendor/plotly.min.js`, so the browser and server always use matching versions)
- **Data Source**: Materials Project API
- **Computation**: pymatgen for phase diagram calculations

### Computational Methodology

#### Materials Project DFT Calculations
PhaseNavigator utilizes thermodynamic data from the Materials Project, which employs density functional theory (DFT) calculations using VASP (Vienna Ab Initio Simulation Package) v5.4.4:

**Key DFT Parameters:**
- **Exchange-Correlation Functional**: PBE GGA (Perdew-Burke-Ernzerhof Generalized Gradient Approximation)
- **Pseudopotentials**: PAW PBE pseudopotentials
- **Energy Cutoff**: 520 eV (1.3× highest recommended cutoff)
- **K-point Sampling**: 1000/(atoms per cell) using Pymatgen
- **Convergence Criteria**: Forces < 0.03 eV/Å
- **Smearing**: Gaussian smearing with 0.01 eV width
- **Magnetic Initialization**: High-spin (5 µB for d-block, 7 µB for f-block elements)
- **Conditions**: 0 K and 0 atm for ground state calculations

**Accuracy Considerations:**
- Band gaps typically underestimated by ~40% (common GGA limitation)
- GGA+U corrections applied for transition metal systems
- Formation energy accuracy: R² = 0.987, RMSE = 0.175 eV/atom vs. experimental data

#### Gibbs Free Energy Calculations
When finite temperature (300-2000 K) is selected, the application uses Materials Project's Gibbs free energy corrections:

**Thermodynamic Framework:**
- **Gibbs Free Energy**: G(T,P,N) = H(T,P,N) - TS(T,P,N) = E(T,P,N) + PV(T,P,N) - TS(T,P,N)
- **Formation Energy**: ΔGf(compound) = G(compound) - Σ μᵢNᵢ (where μᵢ is chemical potential)
- **Energy Corrections**: Applied to 14 anion species including oxides, peroxides, and superoxides
- **Mixing Schemes**: GGA/GGA+U energy corrections for improved accuracy across chemical systems

**Temperature-Dependent Corrections:**
- Vibrational contributions to entropy and enthalpy
- Thermal expansion effects on volume
- Electronic excitation contributions at high temperatures
- Correction terms calibrated against experimental phase boundary data

#### Phase Diagram Construction
The phase diagram generation follows these computational steps:

1. **Chemical System Query**: Retrieve all stable and metastable phases from Materials Project database
2. **Energy Filtering**: Apply user-defined energy cutoff to include/exclude unstable phases
3. **Convex Hull Construction**: Calculate thermodynamic stability using pymatgen's PhaseDiagram class
4. **Temperature Correction**: Apply Gibbs free energy corrections if T > 0 K
5. **Visualization**: Generate interactive Plotly.js phase diagrams with stability regions

**Limitations:**
- DFT calculations at 0 K/0 atm; finite temperature effects approximated
- Accuracy depends on chemical system similarity
- Configurational entropy of solid solutions not explicitly included
- Dynamic effects and kinetic barriers not considered

### API Endpoints
- `GET /` - Main application interface
- `POST /diagram` - Form submission handler (for browser compatibility)
- `POST /api/diagrams/` - JSON API for generating phase diagram data (requires `X-API-KEY` header)
- `GET /api/health/` - Application health check

### Security Features
- Client-side API key encryption using **AES-GCM (256-bit)** via native browser Web Crypto API
- Cryptographic key stored securely in **IndexedDB** as non-extractable (`extractable: false`)
- Automatic API key persistence with format validation
- Rate limiting (10 requests per 30 seconds)
- Input validation and sanitization
- Strictly no server-side API key storage or environment variable fallbacks
- Secure storage management with corruption detection

## Screenshots

<img src="sample.png" alt="PhaseNavigator Interface" width="800">

*Interactive phase diagram generation with real-time progress tracking and parameter display*

## Configuration

### Environment Variables
- `PORT`: Application port (default: 8000)
- `HOST`: Application host (default: 0.0.0.0)
- `ALLOW_NON_COMMERCIAL`: Set to `1` to offer non-commercial (CC BY-NC, e.g. GNoME) data as an opt-in option (default: off; the run scripts set it with `-AllowNonCommercial` / `--allow-non-commercial`)

The Materials Project API key is **never** read from the environment or stored on the
server. It is supplied by the browser through the `X-API-KEY` header on every request.

## Requirements

- **Python 3.11+** with `venv` (3.10 and older are not supported by the current
  `pymatgen` / `mp-api` / `emmet-core` releases)
- **Materials Project API Key** (free registration required)
- **Modern web browser** with JavaScript enabled
- **System dependencies** (for local installation): build-essential, gfortran, git, libblas-dev, liblapack-dev

## Contributing

Development conventions (language policy, virtual environment rules, coding and commit
standards) are documented in [CLAUDE.md](CLAUDE.md). Please run `./test.sh` (or
`.\test.ps1`) inside the virtual environment before opening a pull request.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Legal & Disclaimers

### License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

### Disclaimer
This software is provided "as is" without warranty of any kind. The authors are not responsible for:
- Data accuracy or completeness from the Materials Project API
- Any damages or losses resulting from the use of this software
- The availability or reliability of external APIs and services
- Any research conclusions or decisions made based on generated phase diagrams

### Data Source Attribution
This application uses data from the **Materials Project**, which should be properly cited in any research or publication:
> Jain, A., Ong, S. P., Hautier, G., Chen, W., Richards, W. D., Dacek, S., ... & Persson, K. A. (2013). Commentary: The Materials Project: A materials genome approach to accelerating materials innovation. APL materials, 1(1), 011002.

### Usage Responsibility
Users are responsible for:
- Obtaining and maintaining valid Materials Project API keys
- Complying with Materials Project's terms of service
- Proper attribution of data sources in research and publications
- Validating computational results through appropriate scientific methods
- Ensuring compliance with their institution's data usage policies

## Acknowledgments

- [Materials Project](https://materialsproject.org) for providing the comprehensive materials database
- [pymatgen](https://pymatgen.org) for materials analysis tools
- [Plotly.js](https://plotly.com/javascript/) for interactive plotting capabilities
- [FastAPI](https://fastapi.tiangolo.com) for the modern web framework

## Troubleshooting

### Common Installation Issues

**`ModuleNotFoundError: No module named 'mp_api'` (or `httpx` / `pymatgen` import errors):**

The command ran against the system Python instead of the project virtual environment.
Use the wrapper scripts (`./run.sh`, `./test.sh`, `.\run.ps1`, `.\test.ps1`), activate the
environment, or call the interpreter inside it explicitly:

```bash
# Linux / macOS
venv/bin/python -m pytest
```

```powershell
# Windows
venv\Scripts\python.exe -m pytest
```

**Dependency resolution installs very old package versions:**

Your interpreter is older than Python 3.11. Check with `python --version` and recreate the
environment with a supported interpreter:

```bash
rm -rf venv && PYTHON_BIN=python3.13 ./setup.sh
```

```powershell
Remove-Item -Recurse -Force venv; .\setup.ps1 -PythonBin python3.13
```

**`pmg config --install enumlib` fails:**

These add-ons are optional and unnecessary for phase diagram generation. Skip them, or
install them explicitly with `./setup.sh --with-pmg-addons` on a machine with a Fortran
toolchain.

**pip not found:**
```bash
# Ubuntu/Debian
sudo apt install python3-pip

# macOS
python3 -m ensurepip --upgrade
```

**Build dependencies missing:**
```bash
# Ubuntu/Debian
sudo apt install build-essential gfortran git libblas-dev liblapack-dev

# CentOS/RHEL
sudo yum groupinstall "Development Tools"
sudo yum install gcc-gfortran git blas-devel lapack-devel
```

## Support

If you encounter any issues or have questions:
1. Check the [Issues](../../issues) page for known problems
2. Create a new issue with detailed information about your problem
3. Include your browser, operating system, and any error messages

---

<p align="center">
  <strong>PhaseNavigator</strong> - Making phase diagram generation accessible and interactive
</p>