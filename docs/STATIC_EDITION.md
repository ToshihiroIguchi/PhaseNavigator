# Static Edition: Installation and Startup

The static edition runs without the PhaseNavigator server and without an API key
for the people who view it. The Materials Project data is downloaded once ahead of
time, and the phase diagram calculation runs inside the viewer's web browser
through [Pyodide](https://pyodide.org/) (`phasecore/` uses only NumPy and SciPy).

This is the single reference for the static edition. Commands are given for
Windows PowerShell and for Linux / macOS; for the Windows Command Prompt, see
[Using the Command Prompt](#using-the-command-prompt-cmdexe).

## Overview

| Step | Task | Needs an API key | Frequency |
|------|------|------------------|-----------|
| 1 | Prepare Python and the project virtual environment | No | Once |
| 2 | Obtain a Materials Project API key | - | Once |
| 3 | Download the data (`scripts.build_static_data`) | Yes | Once, and when you want newer data |
| 4 | Build the site (`scripts.build_static_site`) | No | Once, and after updating the code |
| 5 | Start the web server (`scripts.serve_static`) and open the page | No | Every time |

Points to know before you begin:

- **Only the person who downloads the data needs an API key.** Viewers never do.
- **Run every command from the project folder** (the one containing `setup.ps1`)
  with the Python inside `venv`: `.\venv\Scripts\python.exe` on Windows,
  `venv/bin/python` on Linux / macOS.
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

## Step 1: Prepare Python and the virtual environment (once)

If you have not installed the project yet, follow the installation steps in the
[README](../README.md#local-installation-virtual-environment) (Windows:
[INSTALL_WINDOWS.md](INSTALL_WINDOWS.md)). You do not need to start the server
edition. Then move to the project folder (replace the path if you placed the
project elsewhere) and check that the environment exists:

```powershell
# Windows (PowerShell): True means the environment exists
Set-Location $env:USERPROFILE\python\PhaseNavigator
Test-Path .\venv\Scripts\python.exe
```

```bash
# Linux / macOS
cd ~/PhaseNavigator
ls venv/bin/python
```

All later commands must be run from this project folder.

If it is missing, run `.\setup.ps1` (Windows) or `./setup.sh` (Linux / macOS). If
PowerShell reports `running scripts is disabled on this system`, allow scripts for
the current window only (no system setting changes) and run it again:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\setup.ps1
```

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

- The manifest is written after each thermo type. Finished thermo types are kept
  when you run the script again with the same scope and database version;
  otherwise they are dropped, so snapshots are never mixed.
- An interrupted thermo type starts over, so downloading them in separate runs
  (`--functionals GGA_GGA_U`, then `--functionals R2SCAN`) is safer for `--all`.
- To refresh the data later, run the script again; a new database version replaces
  the old files. No rebuild is needed: reload the page.

## Step 4: Build the site

```powershell
.\venv\Scripts\python.exe -m scripts.build_static_site   # Windows
```

```bash
venv/bin/python -m scripts.build_static_site             # Linux / macOS
```

The command prints `static edition written to static_site`. It writes the page, the
scripts, the plotting library, the calculation code, and a copy of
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
background thread (a web worker), so the page stays usable while it works.

### Which edition to share?

Both editions let a limited group use the app without sending the Materials Project
data to the public internet.

| Option | What users receive | API key |
|--------|--------------------|---------|
| Server edition (`.\run.ps1` / `./run.sh`, listens on `0.0.0.0:8000`) | Only the calculated diagram; data is fetched with the user's own key and never stored | Each user needs their own free key (keys must not be shared) |
| Static edition (`scripts.serve_static --lan`) | The data files are downloaded by every browser that opens the page | Not needed |

- Over plain HTTP inside a LAN the API key of the server edition travels
  unencrypted. Use a trusted network or put an HTTPS reverse proxy in front.
- The static edition hands the data itself to the users. CC BY 4.0 allows this with
  attribution, but keep it to the group you intend and never include non-commercial
  (GNoME) data.
- The server edition runs every calculation on the server; a quaternary system can
  take about a minute, so many simultaneous users will be slow. In the static
  edition every user's own computer calculates.

## Serving from a computer without the project

Copy the whole `static_site` folder to any computer that has Python 3.8 or newer,
open a terminal inside the copied folder, and run:

```bash
python serve_static.py --lan     # `py serve_static.py --lan` on Windows
```

No virtual environment, project code, or API key is needed on that computer.

## Using the Command Prompt (cmd.exe)

The `.\venv\Scripts\python.exe -m scripts...` commands above work unchanged in the
Command Prompt. Only the shell commands around them differ:

| Task | PowerShell | Command Prompt |
|------|------------|----------------|
| Go to the project folder | `Set-Location $env:USERPROFILE\python\PhaseNavigator` | `cd /d %USERPROFILE%\python\PhaseNavigator` |
| Check the virtual environment | `Test-Path .\venv\Scripts\python.exe` | `dir venv\Scripts\python.exe` |
| Run the setup script | `.\setup.ps1` | `powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1` |
| Key file path | `$env:USERPROFILE\mp_key.txt` | `%USERPROFILE%\mp_key.txt` |
| Delete the key file | `Remove-Item $env:USERPROFILE\mp_key.txt` | `del %USERPROFILE%\mp_key.txt` |

For the environment variable method (c), use PowerShell; the Command Prompt cannot
read a value without displaying it. The hidden prompt (a) is the simplest choice in
the Command Prompt.

## Troubleshooting

| Symptom | Cause and remedy |
|---------|------------------|
| `No module named scripts` | The command was run from the wrong folder. Change to the project folder and run it again |
| `venv\Scripts\python.exe` is not found | The virtual environment has not been created. Complete Step 1 |
| The key prompt shows no characters | This is expected. The input is hidden. Paste the key and press Enter |
| An authentication or `401` error during the download | The key is incomplete or invalid. Copy it again from the Materials Project page |
| The download stops with a network error | Check the connection and run the same command again. Finished thermo types are kept |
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
- `tests/test_phasecore.py` compares `phasecore` with the pymatgen server code path
  (stable phases, energies, finite temperature including gases, up to four
  terminals).
- Known differences from the server edition: the figures are drawn by `phasecore`
  rather than pymatgen's `PDPlotter` (same style, not identical); when several
  polymorphs have the same energy (for example experimental gas data), the static
  edition picks the lowest entry ID deterministically.

## Related documents

- [README](../README.md): features and usage of the server edition
- [INSTALL_WINDOWS.md](INSTALL_WINDOWS.md): installing and starting the server edition on Windows
