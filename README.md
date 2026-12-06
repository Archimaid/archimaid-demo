# Archimaid demo

A small, runnable architecture repository for fictional company **Northstar**. Its 16 elements connect a customer-onboarding goal to strategy, business processes, applications and hosting. Canonical definitions live in `model/`; four views reuse them without copying elements. The views use the default automatic layout.

This is an architecture repository you can adapt, separate from the [Archimaid engine](https://github.com/Archimaid/archimaid) and its regression fixtures.

## Run it

Use Node.js 22.12 or later and npm. From this repository's root:

```sh
npm ci
npm run check
```

The check validates the whole repository, runs the demo scenarios and compiles every view to self-contained `output/*.mmd` diagrams. To render SVGs as well:

```sh
npx --no-install playwright install chromium
npm run render
```

Open the resulting `output/*.svg` files in a browser. Each build replaces the generated `output/` directory, which is ignored by Git; edit model and view sources, then rebuild.

This demo installs the published `archimaid@0.3.1` package from npm. Its exact version and committed lockfile keep installations reproducible.

## Explore the model

| View                                                                      | What it shows                                                                                                       |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| [Motivation and strategy](views/01-strategy.mmd)                          | The sales director's concern, onboarding goal, requirement, consolidation course of action, capability and resource |
| [Onboarding traceability](views/02-onboarding.mmd)                        | The goal and requirement connected to business, application and technology concepts                                 |
| [Active customer applications](views/03-active-customer-applications.mmd) | Dynamic application selection by domain and lifecycle, with curated process and service context                     |
| [Technology](views/04-technology.mmd)                                     | Shared hosting, three applications and declared integrations                                                        |

[archimaid.json](archimaid.json) selects the sources and defines typed metadata. Applications have owner, domain, lifecycle, criticality and annual-cost properties; the schema requires owners for applications, capabilities and business processes.

Try the [walkthrough](docs/walkthrough.md): rename CRM once, change dynamic membership, query metadata, trace dependencies and trigger a useful validation error. Use `npm run validate` and `npm run build` while experimenting. Some tests assert the starting narrative, so restore the exercises before running `npm run check`, or update the assertions when adopting an intentional architecture change.

## Checks and maintenance

The [CI workflow](.github/workflows/architecture.yml) checks Node.js 22 and 24. It validates with GitHub annotations, runs the demo scenarios and compiles all views. The Node.js 22 job also renders SVGs and uploads the generated diagrams as an artifact.

Relationships describe declared architecture. Traversal reports reachable concepts and affected views; it does not establish causal business impact. Associations labelled “Pursues”, “Develops” and “Addresses” express traceability rather than formal realization. Validation does not establish full ArchiMate Appendix B type-pair conformance.

See [maintenance](docs/maintenance.md) for dependency updates and source identity conventions. The demo is [MIT licensed](LICENSE).
