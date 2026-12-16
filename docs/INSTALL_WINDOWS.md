# Windows Installation and Startup Guide (Command Prompt)

This guide walks through installing and starting PhaseNavigator on Windows using
only the **Command Prompt** (`cmd.exe`). No prior knowledge of Python or PowerShell
is assumed. Follow the steps in order and run each command exactly as shown.

## Overview

| Step | Task | Needed |
|------|------|--------|
| 1 | Open the Command Prompt | Every time |
| 2 | Install Python 3.11 or newer | Once |
| 3 | Install Git (or download a ZIP file) | Once |
| 4 | Get the source code | Once |
| 5 | Create the virtual environment and install dependencies | Once |
| 6 | Start the application | Every time |
| 7 | Use the application in a browser | Every time |
| 8 | Stop the application | Every time |

In the code blocks below, type only the command itself. Do not type the prompt
(for example `C:\Users\yourname>`).

## Step 1. Open the Command Prompt

1. Press the Windows key.
2. Type `cmd`.
3. Select **Command Prompt** and press Enter.

A black window opens with a prompt such as `C:\Users\yourname>`. All commands in this
guide are typed into this window and confirmed with the Enter key.

## Step 2. Install Python 3.11 or newer

PhaseNavigator requires **Python 3.11 or newer**. Python 3.10 and older are not
supported by the required libraries (`pymatgen`, `mp-api`, `emmet-core`).

### 2-1. Check whether Python is already installed

```bat
python --version
```

- If the output is `Python 3.11.x` or higher (for example `Python 3.12.10`), skip to Step 3.
- If the version is lower than 3.11, or the command is not recognized, or the
  Microsoft Store opens, continue with 2-2.

### 2-2. Install Python

Option A: install with `winget` (included with Windows 11 and recent Windows 10):

```bat
winget install Python.Python.3.13
```

Option B: download the installer from <https://www.python.org/downloads/>. On the
first installer screen, **enable "Add python.exe to PATH"** before you click
"Install Now".

### 2-3. Reopen the Command Prompt and verify

The PATH setting is only applied to newly opened windows. Close the Command Prompt,
open a new one (Step 1), and run:

```bat
python --version
```

The output must show 3.11 or higher.

## Step 3. Install Git

Skip this step if you prefer to download a ZIP file in Step 4.

```bat
git --version
```

If a version is printed, Git is already installed. Otherwise install it:

```bat
winget install Git.Git
```

Close and reopen the Command Prompt afterwards, then run `git --version` again to
confirm.

## Step 4. Get the source code

Choose a folder to hold the project. The examples use `C:\Users\yourname\python`;
replace `yourname` with your Windows user name, or use any other folder.

### Option A: Git

```bat
mkdir %USERPROFILE%\python
cd /d %USERPROFILE%\python
git clone https://github.com/ToshihiroIguchi/PhaseNavigator.git
cd PhaseNavigator
```

### Option B: ZIP file

1. Open <https://github.com/ToshihiroIguchi/PhaseNavigator> in a browser.
2. Select **Code**, then **Download ZIP**.
3. Extract the ZIP file into a folder of your choice.
4. Move into the extracted folder (adjust the path to match your folder):

```bat
cd /d C:\Users\yourname\python\PhaseNavigator-main
```

### Verify the location

```bat
dir setup.ps1
```

If `setup.ps1` is listed, you are in the correct folder. All remaining commands
must be run from this folder. If you open a new Command Prompt later, run `cd`
to this folder again first.

## Step 5. Create the virtual environment and install dependencies

A virtual environment is a private Python installation stored in the project's
`venv` folder. It keeps the libraries for this project separate from the rest of
your system. This step is required, and it needs to be done only once.

The project's setup script is written for PowerShell. You can start it from the
Command Prompt with the following command:

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1
```

What the command does:

- `powershell` starts Windows PowerShell, which is installed with Windows.
- `-ExecutionPolicy Bypass` allows this one script to run without changing any
  system setting.
- `-File .\setup.ps1` is the script that creates `venv` and installs the libraries
  listed in `requirements.txt`.

Expect the installation to take several minutes, because large scientific
libraries such as `numpy`, `scipy`, and `pymatgen` are downloaded. The window may
appear idle for a while. Wait until the following message appears and the prompt
returns:

```text
Done. Use the wrapper scripts, or activate the environment with:
```

### Verify the installation

```bat
venv\Scripts\python.exe -c "import fastapi, pymatgen; print('OK')"
```

`OK` should be printed. Optionally, run the test suite:

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File .\test.ps1
```

### Alternative: manual setup without PowerShell

If you prefer not to use PowerShell, the same result is achieved with these
commands (run them one at a time):

```bat
python -m venv venv
venv\Scripts\python.exe -m pip install --upgrade pip
venv\Scripts\python.exe -m pip install -r requirements.txt
```

## Step 6. Start the application

Run this from the project folder:

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File .\run.ps1
```

When the application is ready, the window shows lines similar to:

```text
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
```

The first start after setup can take 15 seconds or more, so wait for that line
before opening the browser. Leave this window open while you use the application.
Closing it stops the server.

Equivalent command without PowerShell:

```bat
venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### Windows Defender Firewall prompt

The first time you start the application, Windows may show a "Windows Defender
Firewall has blocked some features" dialog. The run script listens on all network
interfaces (`0.0.0.0`) by default.

- To use the application only on your own computer, select **Cancel** (or allow
  **private networks** only). The application still works at `http://localhost:8000`.
- Do not allow **public networks**.
- To avoid the prompt entirely, listen on the local computer only:

```bat
set HOST=127.0.0.1
powershell -NoProfile -ExecutionPolicy Bypass -File .\run.ps1
```

### Optional: change the port

If port 8000 is already in use, choose another one:

```bat
set PORT=8001
powershell -NoProfile -ExecutionPolicy Bypass -File .\run.ps1
```

`set` applies only to the current Command Prompt window. Use the matching address
(for example `http://localhost:8001`) in the browser.

## Step 7. Use the application

1. Open a web browser (Chrome, Edge, or Firefox).
2. Go to <http://localhost:8000>.
3. Obtain a free Materials Project API key at
   <https://next-gen.materialsproject.org/api>. The key is personal; do not share it.
4. Enter 2 to 4 chemical formulas separated by commas, for example `BaO, MgO, SiO2`.
5. Enter the API key. It is encrypted and stored only in your browser; the server
   never stores it.
6. Select the temperature and energy cutoff, then select **Generate Phase Diagram**.
   Four-component systems can take about one minute.

See the "Usage" section of the [README](../README.md) for details on each option.

## Step 8. Stop the application

1. Click the Command Prompt window that is running the server.
2. Press `Ctrl+C`.
3. If asked "Terminate batch job (Y/N)?", type `Y` and press Enter.

## Starting again later

Python and the virtual environment are already set up, so only these commands are
needed:

```bat
cd /d %USERPROFILE%\python\PhaseNavigator
powershell -NoProfile -ExecutionPolicy Bypass -File .\run.ps1
```

Then open <http://localhost:8000> in the browser.

## Updating to a newer version

If you installed with Git:

```bat
cd /d %USERPROFILE%\python\PhaseNavigator
git pull
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1
```

Running `setup.ps1` again refreshes the installed libraries. If you used the ZIP
file, download the new ZIP file, extract it, and repeat Step 5.

## Troubleshooting

| Symptom | Cause and remedy |
|---------|------------------|
| `'python' is not recognized as an internal or external command` | Python is not installed or not on PATH. Reinstall it with "Add python.exe to PATH" enabled, then reopen the Command Prompt |
| `python --version` opens the Microsoft Store | The Store placeholder is being used. Install Python (Step 2), or disable the "python.exe" entry under Settings, Apps, Advanced app settings, App execution aliases |
| `Python 3.11+ is required, found 3.x` | The installed Python is too old. Install a newer version (Step 2). If `venv` already exists, delete it with `rmdir /s /q venv` and run Step 5 again |
| `running scripts is disabled on this system` | Use the full command shown in this guide, including `-ExecutionPolicy Bypass`, instead of running `.\setup.ps1` directly |
| `Virtual environment not found. Run .\setup.ps1 first.` | Step 5 has not been completed, or the command was run from the wrong folder. Run `cd` to the project folder and repeat Step 5 |
| `ModuleNotFoundError: No module named 'mp_api'` | A command ran with the system Python instead of the project's. Use the commands in this guide, which call `venv\Scripts\python.exe` |
| Installation fails with a network or SSL error | Check the internet connection, proxy, or security software, then run Step 5 again. It is safe to repeat |
| Installation fails while building a package | Make sure Python is 3.11 or newer and 64-bit, then run Step 5 again |
| `error while attempting to bind on address ... only one usage of each socket address` | Port 8000 is in use. Stop the other program or choose another port (see "Optional: change the port") |
| The browser shows "This site can't be reached" | The server is not running or the address is wrong. Check that the Command Prompt window is still open and shows `Uvicorn running`, then reload `http://localhost:8000` |
| The page works but diagram generation fails with an API error | Check that the API key was copied completely and is valid, and that the computer can reach the Materials Project |

## Optional: pymatgen add-ons

`enumlib` and `bader` are not required to generate phase diagrams and often fail
to build on Windows. Skip them unless you specifically need them. If you do:

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1 -WithPmgAddons
```

## Related documents

- [README](../README.md): features and usage
- [STATIC_EDITION.md](STATIC_EDITION.md): the serverless static edition
- [DEPENDENCIES.md](../DEPENDENCIES.md): libraries and data licenses
