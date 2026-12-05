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

test("the demo has four views spanning motivation, strategy and implementation", () => {
  const repo = repository();
  assert.equal(repo.views.size, 4);
  const types = new Set(repo.model.elements.map(({ type }) => type));
  for (const type of [
    "stakeholder",
    "driver",
    "goal",
    "requirement",
    "capability",
    "courseOfAction",
    "resource",
    "businessProcess",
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

test("hosting serves three applications and CRM has a declared path to the capability", () => {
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
  const file = join(directory, "model/application.mmd");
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
  const file = join(directory, "model/application.mmd");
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
  const file = join(directory, "model/application.mmd");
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
        file === "model/application.mmd" &&
        line === 2 &&
        message.includes("owner"),
    ),
  );
});
