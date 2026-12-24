# PhaseNavigator: Installation, Data Download, and Startup

PhaseNavigator is a static website. The Materials Project data is downloaded once
ahead of time, and the phase diagram calculation runs inside the viewer's web
browser through [Pyodide](https://pyodide.org/) (`phasecore/` uses only NumPy and
SciPy). The people who view the site need no API key and no installation.

This is the complete guide. Commands are given for Windows PowerShell and for
Linux / macOS; for the Windows Command Prompt, see
[Using the Command Prompt](#using-the-command-prompt-cmdexe).

## Overview

| Step | Task | Needs an API key | Frequency |
|------|------|------------------|-----------|
| 1 | Install Python, get the source code, and create the virtual environment | No | Once |
| 2 | Obtain a Materials Project API key | - | Once |
| 3 | Download the data (`scripts.build_static_data`) | Yes | Once, and when you want newer data |
| 4 | Build the site (`scripts.build_static_site`) | No | Once, and after updating the code |
| 5 | Start the web server (`scripts.serve_static`) and open the page | No | Every time |

Points to know before you begin:

- **Only the person who downloads the data needs an API key.** Viewers never do.
- **Run every command from the project folder** (the one containing `setup.ps1`)
  with the Python inside `venv`: `.\venv\Scripts\python.exe` on Windows,
  `venv/bin/python` on Linux / macOS. Never install the dependencies into the
  system Python.
- **Do not open `index.html` by double-clicking it.** The page must be served
  through a web server (Step 5), or the calculation cannot start.
- **Viewers need internet access once.** The first calculation downloads about
  30 MB (Pyodide, NumPy, SciPy) from the jsDelivr CDN. Later visits use the
  browser cache.
- **Keep the API key private.** The Materials Project terms forbid sharing it among
  several users or in public places. Never put it in the repository, a commit, an
  issue, or a screenshot. The scripts never print or store it.
- **Data scope.** Only materials licensed CC BY 4.0 are kept. Non-commercial
  (GNoME, CC BY-NC) data and materials with an unknown license are excluded
  automatically.

## Step 1: Install Python and create the virtual environment (once)

### 1-1. Install Python 3.11 or newer

Python 3.11 or newer is required (`pymatgen`, `mp-api`, and `emmet-core` no longer
support 3.10). Check the version with `python --version` (Windows) or
`python3 --version` (Linux / macOS).

**Windows.** If the version is lower than 3.11, the command is not recognized, or
the Microsoft Store opens, install Python with `winget install Python.Python.3.13`,
or download the installer from <https://www.python.org/downloads/> and enable
**Add python.exe to PATH** on its first screen. Then close the terminal, open a new
one (PATH changes apply only to new windows), and check the version again.

**Linux / macOS.**

```bash
# Ubuntu / Debian
sudo apt update
sudo apt install -y python3 python3-venv python3-pip git

# macOS (Homebrew)
brew install python@3.13 git
```

### 1-2. Get the source code

With Git (on Windows, `winget install Git.Git` if `git --version` fails, then open
a new terminal):

```powershell
# Windows (PowerShell)
New-Item -ItemType Directory -Force $env:USERPROFILE\python | Out-Null
Set-Location $env:USERPROFILE\python
git clone https://github.com/ToshihiroIguchi/PhaseNavigator.git
Set-Location PhaseNavigator
```

```bash
# Linux / macOS
git clone https://github.com/ToshihiroIguchi/PhaseNavigator.git
cd PhaseNavigator
```

Without Git, open <https://github.com/ToshihiroIguchi/PhaseNavigator>, select
**Code**, then **Download ZIP**, extract it, and move into the extracted folder.
The folder is correct when it contains `setup.ps1`. All later commands must be run
from this project folder.

### 1-3. Create the virtual environment and install dependencies

```powershell
.\setup.ps1      # Windows (PowerShell)
```

```bash
./setup.sh       # Linux / macOS (or: bash setup.sh)
```

The script creates `venv` and installs the libraries listed in `requirements.txt`.
It takes several minutes, because large scientific libraries such as `numpy`,
`scipy`, and `pymatgen` are downloaded, and the window may look idle for a while.
Wait for the `Done.` message. It is safe to run the script again: it reuses `venv`
and updates the libraries.

If PowerShell reports `running scripts is disabled on this system`, allow scripts
for the current window only (no system setting changes) and run it again:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\setup.ps1
```

To use a specific interpreter, run `.\setup.ps1 -PythonBin python3.13` (Windows) or
`PYTHON_BIN=python3.13 ./setup.sh` (Linux / macOS).

To check the installation, run the test suite with `.\test.ps1` (Windows) or
`./test.sh` (Linux / macOS). The tests of the browser code also need
[Node.js](https://nodejs.org/) on PATH and are skipped without it; nothing else in the
project uses Node.js.

Without the setup script, the equivalent manual commands are:

```powershell
python -m venv venv
.\venv\Scripts\python.exe -m pip install --upgrade pip
.\venv\Scripts\python.exe -m pip install -r requirements.txt
```

The optional pymatgen add-ons `enumlib` and `bader` are **not** needed. They require
a Fortran toolchain and often fail to build on Windows; install them only if you
need them for other work (`.\setup.ps1 -WithPmgAddons` or
`./setup.sh --with-pmg-addons`).

## Step 2: Obtain a Materials Project API key (once)

1. Open <https://next-gen.materialsproject.org/api> in a browser.
2. Sign up or sign in (free).
3. Copy your API key and keep it ready for the next step.

## Step 3: Download the data

### Where the API key goes

`scripts/build_static_data.py` looks for the key in this order and never prints or
logs it:

| Order | How | When to use it |
|-------|-----|----------------|
| 1 | `--key-file <path>`: a text file that contains only the key | Unattended or repeated runs. Keep the file **outside** the repository and delete it when you are done |
| 2 | Environment variable `MP_API_KEY` | Scripts and CI. It lives only in the current terminal session |
| 3 | A hidden prompt (nothing is shown while you type or paste; press Enter to confirm) | The simplest way when you run the script by hand |

There is deliberately **no** option that takes the key itself (such as
`--api-key KEY`): command-line arguments are stored in the shell history and are
visible to other users in the process list.

### Commands

The examples use `--elements Al,C,Fe,H,O`. Replace the list with the elements you
need, separated by commas without spaces.

**Windows (PowerShell):**

```powershell
# (a) Hidden prompt: run it and paste the key when asked (right-click or Ctrl+V)
.\venv\Scripts\python.exe -m scripts.build_static_data --elements Al,C,Fe,H,O

# (b) Key file outside the repository: paste the key in Notepad, save, close
notepad $env:USERPROFILE\mp_key.txt
.\venv\Scripts\python.exe -m scripts.build_static_data --key-file $env:USERPROFILE\mp_key.txt --elements Al,C,Fe,H,O
Remove-Item $env:USERPROFILE\mp_key.txt

# (c) Environment variable for this window only (input is hidden)
$secure = Read-Host "Materials Project API key" -AsSecureString
$env:MP_API_KEY = [System.Net.NetworkCredential]::new('', $secure).Password
.\venv\Scripts\python.exe -m scripts.build_static_data --elements Al,C,Fe,H,O
Remove-Item Env:MP_API_KEY
```

**Linux / macOS:**

```bash
# (a) Hidden prompt
venv/bin/python -m scripts.build_static_data --elements Al,C,Fe,H,O

# (b) Key file outside the repository
venv/bin/python -m scripts.build_static_data --key-file ~/mp_key.txt --elements Al,C,Fe,H,O

# (c) Environment variable for this session only (read -s hides the input)
read -rs MP_API_KEY && export MP_API_KEY
venv/bin/python -m scripts.build_static_data --elements Al,C,Fe,H,O
unset MP_API_KEY
```

With (c), always remove the variable afterwards so that the key does not remain in
the session.

When the command finishes, the data folder `static_site/data` contains
`entries_gga_ggau.json.gz`, `entries_r2scan.json.gz`, and `manifest.json`
(retrieval date, database version, counts, SHA-256).

### Options

| Option | Meaning |
|--------|---------|
| `--elements Al,Fe,O` | Download these elements and all their subsystems (at most 9). Diagrams can then use only these elements |
| `--all` | Download every material (see [Data size](#data-size)) |
| `--functionals ...` | Download only some thermo types: `GGA_GGA_U`, `R2SCAN` (comma-separated; default both) |
| `--out <dir>` | Output folder (default `static_site/data`) |
| `--limit N` | Stop after N materials per thermo type. For a quick trial only |

### Data size

A full download is small on disk, because only the values needed for phase diagrams
are kept (no crystal structures). Measured on the 2026-09-28 database:

| Data set | Entries | File size (gzip) | Uncompressed |
|----------|---------|------------------|--------------|
| GGA/GGA+U | 152,427 | 4.2 MB | 14.7 MB |
| R2SCAN | 33,540 | 0.9 MB | 3.0 MB |
| Total | 185,967 | 5.1 MB | 17.7 MB |

The GGA/GGA+U download took about 55 minutes. The network traffic is larger than
these file sizes, because the structures are received and then discarded. R2SCAN is
smaller because most of its materials are GNoME, which is excluded. The browser
loads the full data in a few seconds, and a four-element system (Li-Fe-P-O)
calculates in about 4 seconds on the first run (tens of milliseconds afterwards).

### Interruptions and updates

- The script downloads every thermo type it is asked for, even one that is already
  complete. After an interruption, name only the missing one, for example
  `--functionals R2SCAN`. An interrupted thermo type starts from the beginning.
- The manifest is written after each thermo type. A finished thermo type that you do
  not download again is kept when the scope and the database version are the same;
  otherwise it is dropped, so snapshots are never mixed.
- For `--all`, separate runs (`--functionals GGA_GGA_U`, then
  `--functionals R2SCAN`) are safer.
- To refresh the data later, run the script again; a new database version replaces
  the old files. No rebuild is needed: reload the page.

## Step 4: Build the site

```powershell
.\venv\Scripts\python.exe -m scripts.build_static_site   # Windows
```

```bash
venv/bin/python -m scripts.build_static_site             # Linux / macOS
```

The command reports that the site was written to `static_site`. It writes the page,
the scripts, the plotting library, the calculation code, and a copy of
`serve_static.py` into `static_site`, and it leaves the `data` folder untouched.
Run it again after updating the code (for example with `git pull`).

## Step 5: Start the web server

```powershell
.\venv\Scripts\python.exe -m scripts.serve_static        # Windows
```

```bash
venv/bin/python -m scripts.serve_static                  # Linux / macOS
```

The window prints the address to open and then waits:

```text
Serving C:\Users\yourname\python\PhaseNavigator\static_site
  This computer:  http://127.0.0.1:8080/
Press Ctrl+C to stop.
```

Open <http://127.0.0.1:8080/> in Chrome, Edge, Firefox, or Safari. Leave the server
window open while the site is in use; press `Ctrl+C` in it to stop. To start again
later, only this step is needed: the data and the build are kept.

`scripts/serve_static.py` needs nothing but Python (standard library only). Use it
instead of `python -m http.server`: it sends the right MIME types on every system (a
web worker is refused when `.js` files are served as `text/plain`, which some
Windows setups do), it makes browsers re-check the page after every rebuild, and it
serves several browsers at once.

| Option | Meaning |
|--------|---------|
| `--port 9000` | Use another port (default 8080) |
| `--lan` | Also accept connections from other computers on the local network (default: this computer only) |
| `--dir <folder>` | Serve another folder (default `static_site`) |

The options can be combined, for example `--lan --port 9000`. With `--lan` the
server also prints this computer's network address (for example
`http://192.168.0.5:8080/`).

## Sharing inside a local network

1. Start the server with `--lan`.
2. Give the printed network address, not `127.0.0.1`, to the people who need it.
3. When Windows asks about the firewall, allow **private networks** only.

To open the port yourself, run PowerShell **as administrator**. The second command
removes the rule later. `-LocalPort` must match the port of the server.

```powershell
New-NetFirewallRule -DisplayName "PhaseNavigator" -Direction Inbound -Protocol TCP -LocalPort 8080 -Profile Private -RemoteAddress LocalSubnet -Action Allow
Remove-NetFirewallRule -DisplayName "PhaseNavigator"
```

To look up this computer's address, use `ipconfig` (Windows) or `ip addr` (Linux).
Viewers need only a current browser and internet access for the first calculation.
Plain `http://` addresses work; HTTPS is not required. The calculation runs in a
background thread (a web worker), so the page stays usable while it works, and
every viewer's own computer does the calculation.

Every browser that opens the page downloads the data files themselves. CC BY 4.0
allows this with attribution (the page footer provides it), but keep the site to
the group you intend.

## Serving from a computer without the project

Copy the whole `static_site` folder to any computer that has Python 3.8 or newer,
open a terminal inside the copied folder, and run:

```bash
python serve_static.py --lan     # `py serve_static.py --lan` on Windows
```

No virtual environment, project code, or API key is needed on that computer.

## Updating to a newer version

```powershell
git pull
.\setup.ps1                                              # refresh the libraries
.\venv\Scripts\python.exe -m scripts.build_static_site   # rebuild; the data is kept
```

On Linux / macOS, use `./setup.sh` and `venv/bin/python`. If you used a ZIP file,
download and extract the new one, copy `static_site\data` from the old folder into
the new one (or download the data again), then run Step 1-3 in the new folder,
followed by Steps 4 and 5.

## Using the Command Prompt (cmd.exe)

The `.\venv\Scripts\python.exe -m scripts...` commands above work unchanged in the
Command Prompt. Only the shell commands around them differ:

| Task | PowerShell | Command Prompt |
|------|------------|----------------|
| Go to the project folder | `Set-Location $env:USERPROFILE\python\PhaseNavigator` | `cd /d %USERPROFILE%\python\PhaseNavigator` |
| Check the virtual environment | `Test-Path .\venv\Scripts\python.exe` | `dir venv\Scripts\python.exe` |
| Run the setup script | `.\setup.ps1` | `powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1` |
| Run the tests | `.\test.ps1` | `powershell -NoProfile -ExecutionPolicy Bypass -File .\test.ps1` |
| Key file path | `$env:USERPROFILE\mp_key.txt` | `%USERPROFILE%\mp_key.txt` |
| Delete the key file | `Remove-Item $env:USERPROFILE\mp_key.txt` | `del %USERPROFILE%\mp_key.txt` |
| Delete the virtual environment | `Remove-Item -Recurse -Force venv` | `rmdir /s /q venv` |

The `-ExecutionPolicy Bypass` form allows only that one script to run, without
changing any system setting. For the environment variable method (c), use
PowerShell; the Command Prompt cannot read a value without displaying it. The
hidden prompt (a) is the simplest choice in the Command Prompt.

## Troubleshooting

| Symptom | Cause and remedy |
|---------|------------------|
| `'python' is not recognized ...` | Python is not installed or not on PATH. Install it with "Add python.exe to PATH" enabled, then open a new terminal |
| `python --version` opens the Microsoft Store | The Store placeholder is being used. Install Python (Step 1-1), or turn off the "python.exe" entry under Settings, Apps, Advanced app settings, App execution aliases |
| `Python 3.11+ is required, found 3.x` | Install a newer Python, delete `venv`, and run the setup script again |
| `running scripts is disabled on this system` | Run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` first, or use the Command Prompt form `powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1` |
| Installation fails with a network or SSL error | Check the connection, proxy, or security software, then run the setup script again. It is safe to repeat |
| Dependency resolution installs very old package versions | The interpreter is older than 3.11. Delete `venv` and run the setup script with a supported interpreter (`-PythonBin` / `PYTHON_BIN`) |
| `ModuleNotFoundError: No module named 'mp_api'` (or `pymatgen`) | A command ran with the system Python. Use `.\venv\Scripts\python.exe` / `venv/bin/python` as shown in this guide |
| `No module named scripts` | The command was run from the wrong folder. Change to the project folder and run it again |
| `venv\Scripts\python.exe` is not found, or `Virtual environment not found` | The virtual environment has not been created, or the command ran in the wrong folder. Complete Step 1-3 in the project folder |
| The key prompt shows no characters | This is expected. The input is hidden. Paste the key and press Enter |
| An authentication or `401` error during the download | The key is incomplete or invalid. Copy it again from the Materials Project page |
| The download stops with a network error | Check the connection and run the command again. If one thermo type was already finished, add `--functionals` with only the missing one; otherwise both are downloaded again |
| Page text: "The data files are missing" | `static_site/data/manifest.json` does not exist. Run Step 3 |
| Page text: "If you opened the page as a local file ..." | The page was opened by double-clicking `index.html`. Start the server and use the `http://` address |
| Page text: "The calculation could not be started" | The browser could not load the worker script. Use `scripts.serve_static`, not another server that sends `.js` as `text/plain`, and reload with `Ctrl+F5` |
| Page text: "The calculation engine could not be loaded" | The computer cannot reach `cdn.jsdelivr.net`. Check the connection or proxy |
| `cannot listen on ...` when starting the server | The port is in use. Choose another with `--port` |
| Other computers cannot connect | Start with `--lan`, allow the port in the firewall, and use the printed network address, not `127.0.0.1` |
| An old version of the page appears | Reload with `Ctrl+F5` |

## Notes

- The downloaded data and `static_site/` are excluded from Git. Do not commit them.
- Materials Project data is licensed CC BY 4.0: the page footer gives the credit, the
  license link, and the statement of changes. The terms ask you to contact the
  Materials Project about acknowledgements before **publicly** redistributing the
  data, so do that before putting such a site on the public internet. See
  [DEPENDENCIES.md](../DEPENDENCIES.md).
- `tests/test_phasecore.py` compares `phasecore` with an independent pymatgen
  reference implementation in `tests/pmg_reference.py` (stable phases, energies,
  finite temperature including gases, up to four terminals).
- The figures are drawn by `phasecore` in the style of pymatgen's `PDPlotter`, but
  they are not pixel-identical. When several polymorphs have the same energy (for
  example experimental gas data), the lowest entry ID is chosen deterministically.

## Related documents

- [README](../README.md): overview and features
- [DEPENDENCIES.md](../DEPENDENCIES.md): libraries and data licenses
