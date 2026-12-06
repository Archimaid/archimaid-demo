# Customer onboarding walkthrough

Northstar wants to onboard customers within one day. Slow onboarding motivates this goal; one authoritative customer record is a requirement. The consolidation course of action develops a customer-management capability, supported by trusted customer information. The onboarding process realizes that capability and consumes a customer-record service provided by CRM.

Start with `npm ci` and `npm run check`. Run commands below from the repository root. Make one exercise edit at a time and restore the original lines afterwards to return to the tested starting model.

## 1. Find concepts and metadata

Search the shared model rather than searching a single diagram:

```sh
npx --no-install archimaid repository search . --text customer --kind element --format json
npx --no-install archimaid repository query . "type = applicationComponent and property.critical = true" --format json
```

The critical-application query returns `crm`, `erp` and `webshop`. Property comparisons preserve their types: `true` is a boolean, while owner and lifecycle values are strings.

## 2. Rename once, reuse everywhere

In [model/customer-management/crm.mmd](../model/customer-management/crm.mmd), change only CRM's display name:

```text
element applicationComponent crm "Customer Hub"
```

Keep its ID `crm`. Then run:

```sh
npm run validate
npm run build
```

The new label appears in the compiled onboarding, active-customer-applications and hosting views. Relationships, properties and selections still refer to the same canonical ID. Restore the original label, `Customer Relationship Management`, before continuing.

## 3. Change dynamic membership

The [active customer applications view](../views/03-active-customer-applications.mmd) selects:

```text
include query "type = applicationComponent and property.domain = 'Customer Management' and property.lifecycle = 'active'"
```

Initially only CRM matches. `legacy_crm` belongs to the same domain but is retiring; ERP is active but belongs to Finance.

Change this line in [model/customer-management/legacy-crm.mmd](../model/customer-management/legacy-crm.mmd):

```text
property legacy_crm lifecycle "active"
```

Run `npm run build` again. The legacy register now joins CRM in the compiled dynamic view. No include list was edited. Restore its lifecycle to `retiring` afterwards.

Lifecycle is a property convention constrained by the manifest, not an automatic retirement mechanism. A retiring application remains visible in curated views. Reloading the model rebuilds dynamic membership; compare membership before and after a property change rather than assuming a previous impact result predicts every new selection.

## 4. Trace hosting and capability dependencies

Limit the first traversal to outgoing serving relationships, one hop from hosting:

```sh
npx --no-install archimaid repository dependencies . app_hosting --direction outgoing --depth 1 --relationship-type serving --format json
```

The result contains the root `app_hosting` and four applications: `crm`, `erp`, `legacy_crm` and `webshop`. These serving relationships are declared by the platform team in [model/platform/hosting.mmd](../model/platform/hosting.mmd), next to the hosting service they start from.

Allow all declared relationship types to trace CRM to the capability:

```sh
npx --no-install archimaid repository dependencies . crm --direction outgoing --depth 4 --format json
```

One returned path is:

```text
crm
  -> manage_customer_data   (assignment)
  -> customer_records      (realization)
  -> onboard_customer      (serving)
  -> customer_management   (realization)
```

This is a declared traceability path across different relationship meanings, not a proof that a CRM failure necessarily causes a particular business outcome.

## 5. Find affected views

Follow the onboarding driver's outgoing influence relationship:

```sh
npx --no-install archimaid repository impact . onboarding_delay --direction outgoing --depth 1 --relationship-type influence --format json
```

The affected-view IDs are `views/01-strategy.mmd` and `views/02-onboarding.mmd`: the first contains the driver and goal; the second contains the goal. The selected direction, depth and relationship types define the scope of this result.

## 6. See an actionable validation failure

Temporarily remove this line from [model/customer-management/crm.mmd](../model/customer-management/crm.mmd):

```text
property crm owner "Commercial IT"
```

Run `npm run validate`. It exits unsuccessfully and points to CRM's original declaration because the manifest requires an application owner. The same condition fails the CI validation step.

Restore the owner line, then run `npm run check`. The default model should remain valid. The scenario tests also exercise renaming, membership changes and missing-owner diagnostics in temporary copies, leaving your sources untouched.

## Read the relationships deliberately

The strategy's “Pursues” and “Develops” links, and CRM's “Addresses” link, are associations explaining traceability. They do not assert formal realization relationships. Read their descriptions and labels alongside traversal results; structural validation does not establish full ArchiMate Appendix B conformance or causal business effects.
