# Static Edition on Windows: Installation and Startup

The static edition runs without the Phase Navigator server and without an API key
for the people who view it. The Materials Project data is downloaded once ahead of
time, and the phase diagram calculation runs inside the viewer's web browser
(through [Pyodide](https://pyodide.org/)).

This guide gives two complete, independent walkthroughs. Use the one that matches
the shell you prefer:

- [Part A: Command Prompt (`cmd.exe`)](#part-a-command-prompt)
- [Part B: PowerShell](#part-b-powershell)

Both parts produce the same result. Read the overview first.

## Overview

| Step | Task | Needs an API key | Frequency |
|------|------|------------------|-----------|
| 1 | Prepare Python and the project virtual environment | No | Once |
| 2 | Obtain a Materials Project API key | - | Once |
| 3 | Download the data (`scripts.build_static_data`) | Yes | Once, and when you want newer data |
| 4 | Build the site (`scripts.build_static_site`) | No | Once, and after updating the code |
| 5 | Start the web server (`scripts.serve_static`) | No | Every time |
| 6 | Open the address in a browser | No | Every time |

Points to know before you begin:

- **Only the person who downloads the data needs an API key.** Viewers never do.
- **Install the project first.** Steps 3 to 5 use the Python inside `venv`. If you
  have not created it yet, follow Step 1 below, which links to the main guide.
- **Do not open `index.html` by double-clicking it.** The page must be served
  through a web server (Step 5), or the calculation cannot start.
- **Viewers need internet access once.** The first calculation downloads about
  30 MB (Pyodide, NumPy, SciPy) from the jsDelivr CDN. Later visits use the
  browser cache.
- **Keep the API key private.** The Materials Project terms forbid sharing it. Never
  put it in the repository, a commit, an issue, or a screenshot. The scripts never
  print or store it.
- **Data scope.** Only materials licensed CC BY 4.0 are kept. Non-commercial
  (GNoME, CC BY-NC) data and materials with an unknown license are excluded
  automatically.

### Choosing how much data to download

| Option | Meaning | Use it when |
|--------|---------|-------------|
| `--elements Al,C,Fe,H,O` | Downloads these elements and all their subsystems (at most 9 elements). Diagrams can then use only these elements | You need a few chemical systems. Fast and small |
| `--all` | Downloads every material | You want every element available. Measured at about 55 minutes for the largest data set on the 2026-09-28 database |

A full download is small on disk, because only the values needed for phase diagrams
are kept (no crystal structures). Measured on the 2026-09-28 database:

| Data set | Entries | File size (gzip) | Uncompressed |
|----------|---------|------------------|--------------|
| GGA/GGA+U | 152,427 | 4.2 MB | 14.7 MB |
| R2SCAN | 33,540 | 0.9 MB | 3.0 MB |
| Total | 185,967 | 5.1 MB | 17.7 MB |

The network traffic during the download is larger than these file sizes, because the
structures are received and then discarded.

The commands below use `--elements Al,C,Fe,H,O` as an example. Replace the list
with the elements you need, separated by commas without spaces.

### Where the API key goes

`build_static_data` looks for the key in this order and never echoes it:

1. A key file given with `--key-file <path>`: a text file that contains only the key.
   Keep it outside the project folder and delete it when finished.
2. The environment variable `MP_API_KEY`.
3. A **hidden prompt**: nothing is displayed while you type or paste, and you press
   Enter to confirm.

The walkthroughs use the hidden prompt, which is the simplest option. There is
deliberately no option that takes the key itself on the command line, because
command-line arguments can be read by other programs and users.

---

## Part A: Command Prompt

### A-1. Open the Command Prompt

Press the Windows key, type `cmd`, and press Enter. Type each command below without
the prompt (`C:\...>`) and press Enter.

### A-2. Prepare Python and the virtual environment (once)

If you have not installed the project yet, complete Steps 2 to 5 of
[INSTALL_WINDOWS.md](INSTALL_WINDOWS.md) (install Python 3.11 or newer, get the
source code, and run the setup script). You do not need to start the server edition.

Move to the project folder and confirm the virtual environment exists. Replace the
path if you placed the project elsewhere.

```bat
cd /d %USERPROFILE%\python\PhaseNavigator
dir venv\Scripts\python.exe
```

If `venv\Scripts\python.exe` is listed, continue. Otherwise run the setup script:

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1
```

All later commands must be run from this project folder.

### A-3. Obtain a Materials Project API key (once)

1. Open <https://next-gen.materialsproject.org/api> in a browser.
2. Sign up or sign in (free).
3. Copy your API key. Keep it ready for the next step.

### A-4. Download the data

Run the command and paste the key when asked. The pasted key is not displayed, and
that is expected.

```bat
venv\Scripts\python.exe -m scripts.build_static_data --elements Al,C,Fe,H,O
```

How to paste into the Command Prompt: right-click inside the window, or press
`Ctrl+V` (recent Windows versions), then press Enter.

When the command finishes, the data folder contains one compressed file for each
thermo type and a `manifest.json` file:

```bat
dir static_site\data
```

The expected files are `entries_gga_ggau.json.gz`, `entries_r2scan.json.gz`, and
`manifest.json`.

#### Alternative: use a key file

Use this for repeated or unattended runs. Create a file outside the project folder
that contains only the key, run the command, and delete the file afterwards.

```bat
notepad %USERPROFILE%\mp_key.txt
venv\Scripts\python.exe -m scripts.build_static_data --key-file %USERPROFILE%\mp_key.txt --elements Al,C,Fe,H,O
del %USERPROFILE%\mp_key.txt
```

In Notepad, paste the key, save, and close the window before running the second
command.

#### Optional: limit the download

| Option | Meaning |
|--------|---------|
| `--functionals GGA_GGA_U` | Download only some thermo types. Choose from `GGA_GGA_U`, `R2SCAN` (comma-separated). The default is both |
| `--limit 100` | Stop after 100 materials per thermo type. For a quick trial only |
| `--out <folder>` | Write the data to another folder (default `static_site\data`) |

If a thermo type is interrupted, it starts over when you run the command again.
Finished thermo types are kept as long as the scope and database version are
unchanged.

### A-5. Build the site

```bat
venv\Scripts\python.exe -m scripts.build_static_site
```

The command prints `static edition written to static_site`. It writes the page, the
scripts, the plotting library, and the calculation code into `static_site`, and it
leaves the `data` folder untouched.

### A-6. Start the web server

```bat
venv\Scripts\python.exe -m scripts.serve_static
```

The window prints the address to open and then waits:

```text
Serving C:\Users\yourname\python\PhaseNavigator\static_site
  This computer:  http://127.0.0.1:8080/
Press Ctrl+C to stop.
```

Leave this window open while the site is in use. Closing it stops the server.

### A-7. Open the site

Open <http://127.0.0.1:8080/> in Chrome, Edge, Firefox, or Safari. The first
calculation needs internet access and takes longer, because the calculation
engine is downloaded. A four-element system takes about 4 seconds on the first
run, and tens of milliseconds afterwards.

### A-8. Stop the server

Click the server window and press `Ctrl+C`. The window prints `Stopped.` and the
prompt returns.

### A-9. Start again later

The data and the build are kept, so only the server needs to be started:

```bat
cd /d %USERPROFILE%\python\PhaseNavigator
venv\Scripts\python.exe -m scripts.serve_static
```

After downloading new data, reload the page; no rebuild is needed. After updating
the code with `git pull`, run A-5 again.

### A-10. Optional: change the port, or share with the local network

```bat
venv\Scripts\python.exe -m scripts.serve_static --port 9000
venv\Scripts\python.exe -m scripts.serve_static --lan
venv\Scripts\python.exe -m scripts.serve_static --lan --port 9000
```

| Option | Meaning |
|--------|---------|
| `--port 9000` | Use another port (default 8080) |
| `--lan` | Also accept connections from other computers on the local network (default: this computer only) |
| `--dir <folder>` | Serve another folder (default `static_site`) |

The options can be combined, as in the last command.

`--lan` also accepts connections from other computers on the same network, and the
window prints this computer's network address (for example
`http://192.168.0.5:8080/`). See [Sharing inside a local network](#sharing-inside-a-local-network)
for the firewall step.

---

## Part B: PowerShell

### B-1. Open PowerShell

Press the Windows key, type `powershell`, and press Enter. Type each command below
without the prompt (`PS C:\...>`) and press Enter. Windows PowerShell 5.1 (included
with Windows) and PowerShell 7 both work.

### B-2. Prepare Python and the virtual environment (once)

If you have not installed the project yet, complete the setup described in
[INSTALL_WINDOWS.md](INSTALL_WINDOWS.md) (install Python 3.11 or newer and get the
source code). You do not need to start the server edition.

Move to the project folder and check for the virtual environment. Replace the path
if you placed the project elsewhere.

```powershell
Set-Location $env:USERPROFILE\python\PhaseNavigator
Test-Path .\venv\Scripts\python.exe
```

`True` means the environment exists. If the result is `False`, run the setup script:

```powershell
.\setup.ps1
```

If PowerShell reports `running scripts is disabled on this system`, allow scripts
for the current PowerShell window only, then run the script again. This does not
change any system setting.

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\setup.ps1
```

All later commands must be run from this project folder.

### B-3. Obtain a Materials Project API key (once)

1. Open <https://next-gen.materialsproject.org/api> in a browser.
2. Sign up or sign in (free).
3. Copy your API key. Keep it ready for the next step.

### B-4. Download the data

Run the command and paste the key when asked. The pasted key is not displayed, and
that is expected.

```powershell
.\venv\Scripts\python.exe -m scripts.build_static_data --elements Al,C,Fe,H,O
```

To paste into PowerShell, right-click inside the window or press `Ctrl+V`, then
press Enter.

When the command finishes, check the data folder:

```powershell
Get-ChildItem .\static_site\data
```

The expected files are `entries_gga_ggau.json.gz`, `entries_r2scan.json.gz`, and
`manifest.json`.

#### Alternative: use a key file

Use this for repeated or unattended runs. Create a file outside the project folder
that contains only the key, run the command, and delete the file afterwards.

```powershell
notepad $env:USERPROFILE\mp_key.txt
.\venv\Scripts\python.exe -m scripts.build_static_data --key-file $env:USERPROFILE\mp_key.txt --elements Al,C,Fe,H,O
Remove-Item $env:USERPROFILE\mp_key.txt
```

In Notepad, paste the key, save, and close the window before running the second
command.

#### Alternative: use an environment variable for this window only

The variable exists only in the current PowerShell window. Use it when the key must
be passed to several commands in a row. The key is read as a secure string, so it is
not displayed while you type.

```powershell
$secure = Read-Host "Materials Project API key" -AsSecureString
$env:MP_API_KEY = [System.Net.NetworkCredential]::new('', $secure).Password
.\venv\Scripts\python.exe -m scripts.build_static_data --elements Al,C,Fe,H,O
Remove-Item Env:MP_API_KEY
```

Always run the final `Remove-Item` line so that the key does not remain in the
session.

#### Optional: limit the download

| Option | Meaning |
|--------|---------|
| `--functionals GGA_GGA_U` | Download only some thermo types. Choose from `GGA_GGA_U`, `R2SCAN` (comma-separated). The default is both |
| `--limit 100` | Stop after 100 materials per thermo type. For a quick trial only |
| `--out <folder>` | Write the data to another folder (default `static_site\data`) |

If a thermo type is interrupted, it starts over when you run the command again.
Finished thermo types are kept as long as the scope and database version are
unchanged.

### B-5. Build the site

```powershell
.\venv\Scripts\python.exe -m scripts.build_static_site
```

The command prints `static edition written to static_site`. It writes the page, the
scripts, the plotting library, and the calculation code into `static_site`, and it
leaves the `data` folder untouched.

### B-6. Start the web server

```powershell
.\venv\Scripts\python.exe -m scripts.serve_static
```

The window prints the address to open and then waits:

```text
Serving C:\Users\yourname\python\PhaseNavigator\static_site
  This computer:  http://127.0.0.1:8080/
Press Ctrl+C to stop.
```

Leave this window open while the site is in use. Closing it stops the server.

To open the page in your default browser from a second PowerShell window:

```powershell
Start-Process http://127.0.0.1:8080/
```

### B-7. Open the site

Open <http://127.0.0.1:8080/> in Chrome, Edge, Firefox, or Safari. The first
calculation needs internet access and takes longer, because the calculation
engine is downloaded. A four-element system takes about 4 seconds on the first
run, and tens of milliseconds afterwards.

### B-8. Stop the server

Click the server window and press `Ctrl+C`.

### B-9. Start again later

The data and the build are kept, so only the server needs to be started:

```powershell
Set-Location $env:USERPROFILE\python\PhaseNavigator
.\venv\Scripts\python.exe -m scripts.serve_static
```

After downloading new data, reload the page; no rebuild is needed. After updating
the code with `git pull`, run B-5 again.

### B-10. Optional: change the port, or share with the local network

```powershell
.\venv\Scripts\python.exe -m scripts.serve_static --port 9000
.\venv\Scripts\python.exe -m scripts.serve_static --lan
.\venv\Scripts\python.exe -m scripts.serve_static --lan --port 9000
```

| Option | Meaning |
|--------|---------|
| `--port 9000` | Use another port (default 8080) |
| `--lan` | Also accept connections from other computers on the local network (default: this computer only) |
| `--dir <folder>` | Serve another folder (default `static_site`) |

The options can be combined, as in the last command.

`--lan` also accepts connections from other computers on the same network, and the
window prints this computer's network address (for example
`http://192.168.0.5:8080/`). See the next section for the firewall step.

---

## Sharing inside a local network

1. Start the server with `--lan` (A-10 or B-10).
2. Give the printed network address, not `127.0.0.1`, to the people who need it.
3. When Windows asks about the firewall, allow **private networks** only.

To open the port yourself, run PowerShell **as administrator** and use these
commands. The same commands work from an administrator Command Prompt if you start
`powershell` first. The second command removes the rule later.

```powershell
New-NetFirewallRule -DisplayName "Phase Navigator" -Direction Inbound -Protocol TCP -LocalPort 8080 -Profile Private -RemoteAddress LocalSubnet -Action Allow
Remove-NetFirewallRule -DisplayName "Phase Navigator"
```

`-LocalPort` must match the port of the server. If you start it with `--port 9000`,
use `-LocalPort 9000` instead of `8080`.

Use `ipconfig` to look up this computer's address.

Viewers on the network need only a browser and internet access for the first
calculation. Plain `http://` addresses work; HTTPS is not required.

## Serving from a computer without the project

`build_static_site` copies `serve_static.py` into `static_site`. Copy the whole
`static_site` folder to any computer that has Python 3.8 or newer, open a terminal
inside the copied folder, and run:

```bat
py serve_static.py --lan
```

No virtual environment, project code, or API key is needed on that computer.

## Troubleshooting

| Symptom | Cause and remedy |
|---------|------------------|
| `No module named scripts` | The command was run from the wrong folder. Change to the project folder (the one containing `setup.ps1`) and run it again |
| `The system cannot find the path specified` for `venv\Scripts\python.exe` | The virtual environment has not been created. Complete A-2 or B-2 |
| The key prompt shows no characters | This is expected. The input is hidden. Paste the key and press Enter |
| An authentication or `401` error during the download | The key is incomplete or invalid. Copy it again from the Materials Project page |
| The download stops with a network error | Check the connection and run the same command again. Finished thermo types are kept |
| Page text: "The data files are missing" | `static_site\data\manifest.json` does not exist. Run the data download (A-4 or B-4) |
| Page text: "If you opened the page as a local file ..." | The page was opened by double-clicking `index.html`. Start the server and use the `http://` address |
| Page text: "The calculation could not be started" | The browser could not load the worker script. Use `scripts.serve_static`, not another server that sends `.js` as `text/plain`, and reload with `Ctrl+F5` |
| Page text: "The calculation engine could not be loaded" | The computer cannot reach `cdn.jsdelivr.net`. Check the connection or proxy |
| `cannot listen on ...` when starting the server | The port is in use. Choose another with `--port 9000` |
| Other computers cannot connect | Start with `--lan`, allow the port in the firewall, and use the printed network address |
| An old version of the page appears | Reload with `Ctrl+F5` |

## Notes

- The downloaded data and `static_site\` are excluded from Git. Do not commit them.
- Materials Project data is licensed CC BY 4.0, and the page footer carries the
  required credit. The Materials Project terms ask you to contact them about
  acknowledgements before **publicly** redistributing the data, so do that before
  putting such a site on the public internet. See [DEPENDENCIES.md](../DEPENDENCIES.md).
- Known differences from the server edition: the figures are drawn by `phasecore`
  rather than pymatgen's plotting code (same style, not identical), and when several
  polymorphs have the same energy the static edition picks the lowest entry ID.

## Related documents

- [INSTALL_WINDOWS.md](INSTALL_WINDOWS.md): installing and starting the server edition
- [README](../README.md): features, usage, and the full reference for the static edition
