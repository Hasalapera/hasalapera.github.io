# Hasala Perera — Portfolio

The static portfolio reads validated version 1 content.

## Run on your Mac

Use Node.js 24 and npm. Open Terminal in this folder.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Stop the server with Control + C.

## Open the owner dashboard

Run `npm run admin` from the project root using Node 24. Open http://127.0.0.1:4317/ and copy the one-time code from the private file named in Terminal. On macOS use Finder's Go to Folder command to open that path. Reopen the file for a fresh code after each successful login. Keep the file private. Anyone with access to your local account can read it. Stop the server with Control + C.

The local server binds to IPv4 loopback. Use it only on your own trusted computer. Never forward this port, share the code, serve the repository as a website or publish `admin/out/`. The editor uses a 30-minute session. Signing in again replaces the previous session. If the editor locks, keep the original tab open and sign in from a second tab. Return to the original tab to resume.

Use the sidebar to edit content. Enable a section and add visible records for it to appear in the preview. Switch between desktop and phone, select a theme, and expand the preview to inspect it. Drafts stay in memory. Closing the tab loses unsaved edits. Download draft JSON before reloading after a conflict. The download excludes staged files. Compare changes with the latest local version and reapply them before saving.

Upload a trusted PDF for the CV or a still JPEG, PNG or WebP image up to 8 MB and 25 megapixels. Images are converted to WebP. PDF checks cover the file signature and ending only. Preview the document yourself. Save locally writes approved content to `content/portfolio.json` and referenced uploads to `public/media/`. Removing a reference leaves existing public files on disk. Review unused files and hidden records before any release. Rebuild the public export after saving. Local saves do not publish to GitHub.

## GitHub owner access

The separate Cloudflare editor uses GitHub App authorization. Its configuration is in `worker/wrangler.jsonc`. Only the authorized owner can publish. Each push to main triggers the Pages workflow. A successful build deploys the public out/ directory. The /admin/ page links to the separate Worker. Changes to the hosted editor require a separate Worker deployment. Set ALLOW_WRITES to "false" and redeploy the Worker to disable publishing. The local editor saves only to disk.

## Verify a local change

Run these checks from the project root. The last build leaves the root preview in `out/`.

```sh
npm test
node --test tests/*.test.mts
npm run worker:check
npm run admin:build
NEXT_PUBLIC_BASE_PATH=/hasala-portfolio npm run build
NEXT_PUBLIC_BASE_PATH=/hasala-portfolio npm run check:export
npm run build
npm run check:export
```

`npm test` checks project types. The Node command runs the behavioral suites. Each npm build checks media before export and generates any configured search discovery files afterward. Check the exported homepage and 404 page under the matching mount.

Run the export check with the same environment as the build. It compares visible sections, project pages, local links, responsive images, search files and the optional admin entry against the content and settings. It also checks for known private markers. Review the diff separately for anything that should stay private.

## Drafts and recovery

Each skill needs a name and a usage example. Check the highlighted fields if saving is disabled. The preview keeps the last valid version. An empty group stays hidden.

Before restoring, download your draft, keep the original uploads and check the latest commit on main. If a publish result is unclear, confirm the commit and its Pages run before retrying. A failed deployment can leave an earlier version online.

To recover content, inspect an earlier version with `git show <commit>:content/portfolio.json`. Compare it with current content and reapply only the intended changes in a working copy. Recover any missing referenced files from the same revision. Run the checks above and review the preview before approving a new commit. Keep the history intact.

## What works

- Use the side or bottom menu to visit Home, About me and My Journey.
- Move the mouse across Home to reveal color on the left or grayscale on the right. Touch and reduced motion keep the portrait evenly split. Project comparisons still support dragging and arrow keys. HP is the fallback if the portrait cannot load.
- The site uses the device theme until you choose a theme. It remembers the choice on this browser.
- Edit content/portfolio.json. Keep schemaVersion at 1 and preserve existing IDs. Use only approved public files under public/media.
- Omit portrait until matching images are available. Set portrait.photo, portrait.sketch.light and optionally portrait.sketch.dark to image objects with relative src, alt, width and height. Use the same crop. If the photo and light sketch share a source and no dark variant exists, the left layer uses a monochrome filter.
- Omit email and cv when unavailable. Set cv to a relative PDF path under public/media.

## Motion

Use `animations` in `content/portfolio.json` to set `durationMs` and switch `heroTransition`, `scrollReveal` and `hoverEffects` independently. Set `enabled` to false or duration to zero to skip all animated effects. Device reduced motion takes priority. The project slider, keyboard focus and project image previews still work.

## Publishing later

Local previews default to `noindex, nofollow`. Set `SITE_ORIGIN` to the confirmed HTTPS origin for canonical and social URLs. On GitHub Actions, an owner.github.io repository supplies that origin by default. Use `NEXT_PUBLIC_BASE_PATH` for a repository mount. Enable `SEO_INDEXABLE=true` only for an approved release. Review the generated URLs and sitemap before publishing.

Hidden content and unlinked public files may still be accessible. Keep private drafts, backups, keys and tokens outside public assets and version control.

## Public sections and next steps

The homepage shows enabled sections with visible content. Each visible project gets a static page at `/projects/<slug>/`. Rebuild after changing content. The project list is empty by design. No database or account is needed for this local preview.
