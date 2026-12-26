# Hasala Perera — Portfolio

The static portfolio reads validated version 1 content.

## Run on your Mac

Use Node.js 24 and npm. Open Terminal in this folder.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Stop the server with Control + C.

## Verify a local change

Run these checks from the project root. The last build leaves the root preview in `out/`.

```sh
npm test
node --test tests/*.test.mts
npm run audit:media
NEXT_PUBLIC_BASE_PATH=/hasala-portfolio npm run build
npm run build
```

`npm test` checks project types. The Node command runs the behavioral suites. Each npm build checks media before export and generates any configured search discovery files afterward. Check the exported homepage and 404 page under the matching mount.

## What works

- Use the side or bottom menu to visit Home, About me and My Journey.
- Drag the divider or use the arrow keys. HP is a temporary mark.
- The site uses the device theme until you choose a theme. It remembers the choice on this browser.
- Edit content/portfolio.json. Keep schemaVersion at 1 and preserve existing IDs. Use only approved public files under public/media.
- Omit portrait until matching images are available. Set portrait.photo, portrait.sketch.light and optionally portrait.sketch.dark to image objects with relative src, alt, width and height. Use the same crop.
- Omit email and cv when unavailable. Set cv to a relative PDF path under public/media.

## Publishing later

Local previews default to `noindex, nofollow`. Leave `SITE_ORIGIN` unset until the production HTTPS origin is confirmed. Use `NEXT_PUBLIC_BASE_PATH` for a repository mount. Enable `SEO_INDEXABLE=true` only for an approved release. Review the generated URLs and sitemap before publishing.

Hidden content and unlinked public files may still be accessible. Keep private drafts, backups, keys and tokens outside public assets and version control.

## Still to build

The admin editor, Worker login, publishing API, full section layouts, projects, skills and certificates are planned. The project list is empty by design. No database or account is needed for this local preview.
