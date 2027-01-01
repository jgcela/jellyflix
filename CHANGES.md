# Blanco implementation

Real: existing Jellyfin authentication, library, playback and metadata remain intact. Blanco/Noche themes, rounded hero, pill navigation, horizontal rows and directional keyboard focus are implemented.

Demo: sample films, external sample videos, local favorites and search; no Jellyfin credentials required.

Pending: exact artboard verification (PNG not supplied), original vector logo, full TV back behavior and row focus memory, family memories layout, profile switching, kids filtering, complete token migration, physical TV testing and full accessibility audit.

# UI pass (design/ui-pass)

Themes: Noche is now the default; a saved choice still wins. Noche uses full-bleed artwork that fades into the first row. Blanco keeps the rounded hero. Tokens live in `src/styles/tokens.css`: `--bg`, `--text` and similar follow the theme; `--media-*` is for text and controls over artwork or video and is always dark. The logo gradient is used only for watch progress.

Fixed: invisible search icon, poster titles and detail text in Blanco; dark filter bar on white; doubled space under the nav; card actions clipped by the row; back button over the album art; play button nested inside the episode button; horizontal overflow when searching on a phone; login blaming the password when the server is down.

Added: poster rows, library icons and bottom tab bar, cast and director on the detail page, self-hosted Inter.

Pending: the player's audio and subtitle menu cannot be reached with the TV arrows, because up/down change volume and left/right seek. Not tested on a physical TV.
