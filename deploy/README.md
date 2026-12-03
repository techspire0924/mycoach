# Run MyCoach on your home network

MyCoach has one owner and one database. This computer runs one web server. Other devices on the same home network open it in a browser. The host must stay awake and signed in. Do not configure router port forwarding.

## Install and import

Install Node.js **24 LTS** (including npm). The app runs on Node 24 only. Work from the project directory:

```powershell
npm ci
npm run build
```

Close the old MyCoach desktop app. Import **before** running setup; import refuses to overwrite an existing web database. On this PC the desktop file is usually under AppData:

```powershell
npm run db:import -- "$env:APPDATA\com.a.mycoach\mycoach.db"
npm run setup
npm start
```

If that database still lives on the Mac, copy `~/Library/Application Support/com.a.mycoach/mycoach.db` to this PC and pass that copy’s full path. For a fresh dataset, omit import.

Import saves a pre-upgrade backup, validates migration checksums/schema/relationships, copies the database, applies only missing migrations, and verifies existing data. The original database is never used by the web server. If validation fails, keep the original intact and investigate the reported problem; do not delete history or skip validation. Existing migrations 0–5 are supported. Already-applied migration SQL must never be edited.

The setup command asks for a password without echoing it. Alternatively, `npm run setup -- --generate` creates a strong password and saves it to `.data/owner-password.txt`; copy it into your password manager and remove that plaintext file when no longer needed. It stores a salted scrypt hash and revokes existing sessions. To change the password later, stop the server, rerun setup, and restart. There is no default password or public registration.

By default data is stored in `.data/`, separate from source and build outputs. Set `MYCOACH_DATA_DIR` consistently for every command to use another directory. Keep this directory on the host's local disk, not a network share or synced folder. It contains the database, backups, and logs. Do not copy it into `public/` or `dist/`.

## Open it from another device

`npm start` listens on port 3001 and prints an address for each home-network adapter, such as `http://192.168.2.115:3001`. Open that address on this PC and on the other devices. Sign in with the owner password. The page and the sign-in travel as ordinary HTTP on the home network.

Reserve that address in the router if you want the URL to stay put. Wi-Fi client isolation must be off. If Windows Firewall asks, allow Node.js on private and public networks for TCP port 3001. To add the rule yourself, in an elevated PowerShell, use the path of the Node executable that is running the server:

```powershell
New-NetFirewallRule -DisplayName "MyCoach" -Direction Inbound -Program "C:\Program Files\nodejs\node.exe" -Action Allow -Profile Any -Protocol TCP -LocalPort 3001
```

Check this PC first:

```powershell
curl.exe --fail http://127.0.0.1:3001/api/health
```

The health endpoint returns only database availability. All application data requires authentication. An active visible tab refreshes within five seconds. Background browsers may throttle timers; returning to the tab refreshes immediately.

## Back up, update, and restore

The server makes a consistent SQLite backup at startup if today's backup is missing, and checks hourly while running. It retains seven daily backups. Manual and pre-upgrade backups are retained until you remove them. Backups include the password hash and session records; store them privately. A backup on the same disk protects against editing mistakes, not disk failure; copy backups to a separate disk periodically.

```powershell
npm run db:backup
```

Stop the `npm start` process before an update or restore. Back up, update the checkout, run `npm ci`, `npm test`, and `npm run build`, then `npm start` again. Do not remove `.data\`. Startup validates migrations; pending SQL migrations create an additional pre-upgrade backup before applying changes.

To restore while the server is stopped:

```powershell
npm run db:restore -- D:\absolute\path\to\backup.db
```

Restore validates a separate candidate, backs up the current web database, replaces it, and revokes restored sessions. Start the server and sign in. A desktop-era backup without an owner password needs `npm run setup` before restart.

The old desktop installation remains a rollback option using its original database. It does not receive changes made in the web app. Do not use both datasets as if they were synchronized.

## Development and tests

For a separate development dataset, use a dedicated directory and the loopback origin:

```powershell
$env:MYCOACH_DATA_DIR = '.data/dev'; $env:MYCOACH_ORIGIN = 'http://localhost:1420'; npm run setup
$env:MYCOACH_DATA_DIR = '.data/dev'; $env:MYCOACH_ORIGIN = 'http://localhost:1420'; npm run dev
```

Visit `http://localhost:1420`. Use `npm start` when other devices should open the app. The Vite development server stays on this PC.

```powershell
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

Browser tests create temporary databases and a test-only password; they never load the owner database.
