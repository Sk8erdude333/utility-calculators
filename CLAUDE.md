# Utility Calculators

Live site: https://sk8erdude333.github.io/utility-calculators/
GitHub Pages serves the `docs/` folder of `main`. A push to `main` is live within a few minutes.

## Rules
- The owner asked for finished calculator changes to publish without a manual step: commit and push straight to `main`, no pull request.
- This repository and site are public. Never add personal information. Commit with the default Claude git identity, never the owner's real name or email.
- Never edit `docs/` by hand. `npm run build` recreates it.

## Change a calculator
1. Edit `calculators/<id>/calculator.jsx`.
2. Run `npm ci && npm run build`, then check it at phone width with `npm run preview` (http://localhost:8080).
3. Commit the source and `docs/` together, and push to `main`.
4. Confirm the live site shows the change.

## Add a calculator
1. Create `calculators/<id>/` (lowercase letters, numbers, dashes; this becomes the web address).
2. Add `calculator.jsx`: a React component as the default export. Import only from `react`.
3. Add `info.json` with every field used by the existing ones. `order` sets the position on the home page, `symbol` is one to three characters.
4. Build, check, commit and push as above. The home page button, offline support and app shortcut are generated.

## Annualized returns: practice grading
Accept the range covering the shortcut, the sharper version and the exact answer. Add 1 point of room when compounding adds 2 or more points, otherwise 0.05. Keep this rule when changing the calculator.
