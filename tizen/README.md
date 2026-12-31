# Famitenly Cinema — Samsung Tizen TV Package

## Prerequisites

Install **Tizen Studio** (free): https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html

You need:
- Tizen Studio ≥ 5.0
- TV Extension installed (Samsung Certificate Extension + TV Extension)
- A Samsung developer certificate (see Certificate Manager in Tizen Studio)

---

## Build Steps

### 1. Build the web app

```bash
cd /path/to/famitenly-cinema
npm run build          # outputs to dist/
```

### 2. Assemble the Tizen project

Copy the built files into the tizen package folder:

```bash
cp -r dist/* tizen/
```

Add a 512×512 PNG icon as `tizen/icon.png` (use the Famitenly logo).

### 3. Package with Tizen Studio CLI

```bash
# Sign the .wgt package (replace YOUR_PROFILE with your cert profile name)
tizen package -t wgt -s YOUR_PROFILE -- tizen/

# Output: FamitelyCinema.wgt
```

Alternatively import the `tizen/` folder as a **Web Project** in Tizen Studio IDE and use **Project → Build Signed Package**.

### 4. Install on the TV

#### Method A — Developer Mode (no cert required for sideloading)

1. On the Samsung TV: **Settings → Support → About Smart TV → IP Remote**  
   Enable Developer Mode, enter your Mac's IP address.
2. On your Mac:
   ```bash
   sdb connect <TV_IP>
   sdb devices          # confirm connection
   tizen install -n FamitelyCinema.wgt -t <TV_DEVICE_ID>
   ```

#### Method B — USB

1. Copy `FamitelyCinema.wgt` to a USB drive root.
2. Plug into TV → Apps → open the top-left settings gear → find the `.wgt` file.

---

## Remote Key Mapping

The app handles these Samsung remote keycodes natively:

| Button | keyCode | Action |
|--------|---------|--------|
| D-Pad ↑↓←→ | 38 / 40 / 37 / 39 | Spatial navigation |
| OK / Enter | 13 | Activate focused element |
| Return | 10009 | Go back / close player |
| Play | 415 | Play/pause |
| Pause | 19 | Play/pause |
| Rewind | 412 | Seek −10 s |
| FastForward | 417 | Seek +10 s |
| Exit | 10182 | Exit player |

---

## Notes

- The app connects to Jellyfin at `/jf` (proxied by Nginx).  
  On the TV the full URL must be your NAS IP, e.g. `http://10.0.0.23/`.  
  Update `src/hooks/useApi.tsx → SERVER_URL` before packaging if your TV cannot use the hostname.
- `playsInline` is set on the `<video>` element, which Tizen requires for in-page video.
- The app uses a `HashRouter` (`#/`), which is compatible with Tizen's local file serving.
