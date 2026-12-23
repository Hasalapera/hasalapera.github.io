# Hasala Perera — Portfolio

Phase 2, step 1. This is a local starter for GitHub Pages.

## Run on your Mac

Use Node.js 24 and npm. Open Terminal in this folder.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Stop the server with Control + C.
Run `npm test` to check TypeScript and `npm run build` to create the static site in out/.

## What works

- Use the side or bottom menu to visit Home, About me and My Journey.
- Drag the divider or use the arrow keys. HP is a temporary mark.
- The site uses the device theme until you choose a theme. It remembers the choice on this browser.
- Edit content/portfolio.json for now. Put matching portraits in public/media and enter just the filenames in portrait.photo and portrait.sketch. Use the same crop. The optional darkSketch is for dark mode. Only use public files.
- Leave email and cv empty to hide them. Set cv to a file name in public/media.

## Publishing later

The ZIP includes source files and a GitHub Actions workflow, without Git history.
Use a GitHub repository with main as the default branch. Choose GitHub Actions under Settings → Pages. Push the code with .github/workflows/pages.yml included. The workflow reads the site path and publishes out/.
Check your text and photos before making the repository public. Never add private keys or tokens.

## Still to build

The admin editor, Worker login, publishing API, full section layouts, projects, skills and certificates are planned. The project list is empty by design. No database or account is needed for this local preview.
