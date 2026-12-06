# Maintaining the demo

Keep this repository small enough to understand in one sitting. Its purpose is to demonstrate a complete architecture-authoring workflow with a meaningful model. Parser edge cases and large workloads belong in the engine's tests.

## Model changes

Keep canonical declarations in `model/` and presentation in `views/`. Reuse stable IDs and explicit relationship IDs; a label change does not require an ID change. Before renaming an ID or deleting a concept, inspect relationships, metadata and view references. Consider whether lifecycle metadata better describes retirement than deletion.

After changes, validate the entire repository and rebuild all views:

```sh
npm run validate
npm run build
```

Inspect changed view membership, especially dynamic selectors. For an intentional change to the starting narrative, update the corresponding assertions in [test/demo.test.mjs](../test/demo.test.mjs), then run `npm run check`. Exercise edits should be restored before expecting those baseline assertions to pass.

Render and inspect every affected SVG before merging:

```sh
npx --no-install playwright install chromium
npm run render
```

Generated `output/` files are derivatives and stay out of Git. The CI workflow produces an artifact containing compiled sources and SVGs.

## Dependencies

Pin direct dependency versions and commit `package-lock.json`. Review relevant Archimaid releases, then update the demo deliberately. Run a fresh `npm ci`, `npm run check` and `npm run render` before accepting a dependency change. Keep the supported Node.js matrix and installation instructions aligned.

The demo pins its published Archimaid version in `package.json` and `package-lock.json`. For an upgrade, choose a published version and use `npm install --save-dev --save-exact archimaid@<version>`, replacing `<version>` with that exact version number. Keep the regenerated lockfile and review dependency and model-output changes together.

Maintain the demo alongside releases that affect its commands, syntax or results. Keep the walkthrough's expected selections and paths accurate, and keep the default branch valid.
