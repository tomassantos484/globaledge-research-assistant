# Local GlobalEdge fonts

No font package or runtime third-party font request is used. All families are
licensed under the **SIL Open Font License 1.1**; full unmodified notices ship
in `public/fonts/licenses/` and are copied to the built site's
`fonts/licenses/` directory by Vite.

| Asset | Official distribution | License |
|---|---|---|
| `inter-variable.woff2` (Inter 4.1, roman variable, 100–900) | `web/InterVariable.woff2` from https://github.com/rsms/inter/releases/download/v4.1/Inter-4.1.zip, unchanged. SHA-256 `693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3` | `inter-OFL.txt` (LICENSE.txt from the same release archive) |
| IBM Plex Mono 400 | https://fonts.gstatic.com/s/ibmplexmono/v23/-F63fjptAgt5VM-kVkqdyU8n1i8q1w.woff2 | https://github.com/google/fonts/blob/main/ofl/ibmplexmono/OFL.txt |
| IBM Plex Mono 500 | https://fonts.gstatic.com/s/ibmplexmono/v23/-F6qfjptAgt5VM-kVkqdyU8n3twJwlBFgg.woff2 | same |

`src/fonts.css` uses relative URLs so Vite fingerprints the files under the
configured base path. All faces use `font-display: swap`.
