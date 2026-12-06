import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  impactArchiMate,
  queryArchiMate,
  traverseArchiMate,
} from "archimaid/language";
import { loadArchiMateRepository } from "archimaid/repository";

const root = fileURLToPath(new URL("../", import.meta.url));
const dynamicView = "views/03-active-customer-applications.mmd";
const crmFile = "model/customer-management/crm.mmd";
const legacyCrmFile = "model/customer-management/legacy-crm.mmd";
const loaded = await loadArchiMateRepository(root);

function repository(result = loaded) {
  assert.deepEqual(result.diagnostics, []);
  assert.ok(result.repository, "the complete repository must be valid");
  return result.repository;
}

/** @param {import('node:test').TestContext} t */
async function editableCopy(t) {
  const directory = await mkdtemp(join(tmpdir(), "archimaid-demo-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  for (const entry of ["archimaid.json", "model", "views"]) {
    await cp(join(root, entry), join(directory, entry), { recursive: true });
  }
  return directory;
}

test("the demo has five views spanning motivation, strategy and implementation", () => {
  const repo = repository();
  assert.equal(repo.views.size, 5);
  const types = new Set(repo.model.elements.map(({ type }) => type));
  for (const type of [
    "stakeholder",
    "driver",
    "goal",
    "requirement",
    "principle",
    "constraint",
    "capability",
    "courseOfAction",
    "resource",
    "businessProcess",
    "businessObject",
    "applicationComponent",
    "technologyService",
  ]) {
    assert.ok(types.has(type), `demo must demonstrate ${type}`);
  }
});

test("the active customer query selects CRM and excludes the retiring and Finance applications", () => {
  const repo = repository();
  const hits = queryArchiMate(
    repo.index,
    "type = applicationComponent and property.domain = 'Customer Management' and property.lifecycle = 'active'",
  );
  assert.deepEqual(
    hits.map(({ entity }) => entity.id),
    ["crm"],
  );
  const view = repo.views.get(dynamicView);
  assert.ok(view, "the dynamic application view must exist");
  const ids = view.model.elements.map(({ id }) => id);
  assert.ok(ids.includes("crm"));
  assert.ok(!ids.includes("legacy_crm"));
  assert.ok(!ids.includes("erp"));
});

test("hosting serves four applications and CRM has a declared path to the capability", () => {
  const repo = repository();
  const hosting = traverseArchiMate(repo.index, "app_hosting", {
    direction: "outgoing",
    depth: 1,
    relationshipTypes: ["serving"],
  });
  assert.deepEqual(hosting.elementIds, [
    "app_hosting",
    "crm",
    "erp",
    "legacy_crm",
    "webshop",
  ]);
  const trace = traverseArchiMate(repo.index, "crm", {
    direction: "outgoing",
    depth: 4,
  });
  const capabilityPath = trace.paths.find(
    ({ elementId }) => elementId === "customer_management",
  );
  assert.ok(capabilityPath, "CRM must have a declared path to the capability");
  assert.deepEqual(capabilityPath.relationshipIds, [
    "crm_performs_function",
    "function_realizes_records",
    "records_support_onboarding",
    "onboarding_realizes_capability",
  ]);
  const impact = impactArchiMate(repo.index, "onboarding_delay", {
    direction: "outgoing",
    depth: 1,
    relationshipTypes: ["influence"],
  });
  assert.deepEqual(impact.viewIds, [
    "views/01-strategy.mmd",
    "views/02-onboarding.mmd",
  ]);
});

test("a canonical label change updates every CRM view without changing its ID", async (t) => {
  const directory = await editableCopy(t);
  const file = join(directory, crmFile);
  await writeFile(
    file,
    (await readFile(file, "utf8")).replace(
      '"Customer Relationship Management"',
      '"Customer Hub"',
    ),
  );
  const changed = repository(await loadArchiMateRepository(directory));
  const crmViews = [...changed.views.values()].filter(({ model }) =>
    model.elements.some(({ id }) => id === "crm"),
  );
  assert.equal(crmViews.length, 3);
  for (const { model } of crmViews) {
    const crm = model.elements.find(({ id }) => id === "crm");
    assert.ok(crm);
    assert.equal(crm.name, "Customer Hub");
  }
});

test("changing lifecycle updates the dynamic view on reload", async (t) => {
  const directory = await editableCopy(t);
  const file = join(directory, legacyCrmFile);
  await writeFile(
    file,
    (await readFile(file, "utf8")).replace(
      'property legacy_crm lifecycle "retiring"',
      'property legacy_crm lifecycle "active"',
    ),
  );
  const changed = repository(await loadArchiMateRepository(directory));
  const view = changed.views.get(dynamicView);
  assert.ok(view, "the dynamic application view must exist after reload");
  assert.ok(view.model.elements.some(({ id }) => id === "legacy_crm"));
});

test("removing the required CRM owner produces an original-source diagnostic", async (t) => {
  const directory = await editableCopy(t);
  const file = join(directory, crmFile);
  await writeFile(
    file,
    (await readFile(file, "utf8")).replace(
      '  property crm owner "Commercial IT"\n',
      "",
    ),
  );
  const invalid = await loadArchiMateRepository(directory);
  assert.equal(invalid.repository, undefined);
  assert.ok(
    invalid.diagnostics.some(
      ({ severity, file, message, line }) =>
        severity === "error" &&
        file === crmFile &&
        line === 2 &&
        message.includes("owner"),
    ),
  );
});

test("each relationship is declared in the file that declares its source element", () => {
  const repo = repository();
  for (const { id, source } of repo.model.relationships) {
    const sourceFile = repo.sources.elements.get(source)?.file;
    assert.ok(sourceFile, `${source} must have a declaration`);
    assert.equal(
      repo.sources.relationships.get(id)?.file,
      sourceFile,
      `${id} belongs with its source element ${source}`,
    );
  }
});

test("the order-to-cash view combines elements owned by three domains and the platform", () => {
  const repo = repository();
  const view = repo.views.get("views/05-order-to-cash.mmd");
  assert.ok(view, "the order-to-cash view must exist");
  const folders = new Set(
    view.model.elements.map(({ id }) =>
      repo.sources.elements.get(id)?.file.split("/")[1],
    ),
  );
  assert.deepEqual(
    [...folders].sort(),
    ["customer-management", "enterprise", "finance", "order-management", "platform"],
  );
});
