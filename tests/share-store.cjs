const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { spawnSync } = require("node:child_process");
function load(file, overrides = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  }).outputText;
  const module = { exports: {} };
  new Function("require", "module", "exports", code)(name => overrides[name] || require(name), module, module.exports);
  return module.exports;
}
const profile = load("lib/profile.ts");
const sharing = load("lib/sharing.ts", { "./profile": profile });
const store = load("lib/share-store.ts", { "./sharing": sharing });
(async () => {
  if (process.argv[2] === "read") {
    const value = await store.readShare(process.argv[3]);
    assert.equal(value.name, "Kiểm thử hồ sơ 🌱");
    process.stdout.write("persisted");
    return;
  }
  const root = path.resolve(".data");
  fs.mkdirSync(root, { recursive: true });
  const dir = fs.mkdtempSync(path.join(root, "share-store-test-"));
  process.env.SHARE_STORAGE_DIR = dir;
  const p = { ...structuredClone(profile.initial), name: "Kiểm thử hồ sơ 🌱" };
  try {
    const id = await store.saveShare(p);
    assert.match(id, /^[A-Za-z0-9_-]{22}$/);
    assert.deepEqual(await store.readShare(id), p);
    assert.equal(await store.saveShare(p), id);
    const changed = await store.saveShare({ ...p, role: "Vai trò mới" });
    assert.notEqual(changed, id);
    assert.deepEqual(await store.readShare(id), p);
    assert.equal(await store.readShare("../secret"), null);
    assert.equal(await store.readShare("a".repeat(22)), null);
    await assert.rejects(store.saveShare({ ...p, email: "bad" }));
    const fresh = { ...p, intro: "Concurrent save" };
    const concurrent = await Promise.all(Array.from({ length: 4 }, () => store.saveShare(fresh)));
    assert.equal(new Set(concurrent).size, 1);
    assert.deepEqual(await store.readShare(concurrent[0]), fresh);
    const restarted = spawnSync(process.execPath, [__filename, "read", id], { env: process.env, encoding: "utf8" });
    assert.equal(restarted.status, 0, restarted.stderr);
    assert.equal(restarted.stdout, "persisted");
    const biography = {...profile.emptyBiography(), health:"Synthetic health note", family:[{name:"Sample member",relationship:"Sibling",birthYear:"1990",occupation:"Engineer",notes:""}]};
    const biographyProfile = {...p,biography};
    const biographyId = await store.saveShare(biographyProfile);
    assert.deepEqual(await store.readShare(biographyId),biographyProfile);
    biography.health="Updated health note";
    assert.notEqual(await store.saveShare({...p,biography}),biographyId);
    assert.equal((await store.readShare(biographyId)).biography.health,"Synthetic health note");
    const logosProfile={...p,projectLogos:[{name:"Logo test",image:"data:image/png;base64,dGVzdA==",url:"https://example.com"}]};
    const logosId=await store.saveShare(logosProfile);
    assert.deepEqual(await store.readShare(logosId),logosProfile);
    assert.equal(await store.saveShare(logosProfile),logosId);
    assert.notEqual(await store.saveShare({...logosProfile,projectLogos:[]}),logosId);
    assert.equal((await store.readShare(logosId)).projectLogos.length,1);
    const hiddenProfile={...biographyProfile,biographyVisible:false};
    const hiddenId=await store.saveShare(hiddenProfile);
    const hiddenSnapshot=await store.readShare(hiddenId);
    assert.equal(hiddenSnapshot.biographyVisible,false);
    assert.equal(Object.hasOwn(hiddenSnapshot,"biography"),false);
    assert.ok(hiddenProfile.biography);
    const oldEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    delete process.env.SHARE_STORAGE_DIR;
    await assert.rejects(store.saveShare(p), store.ShareStorageUnavailable);
    if (oldEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = oldEnv;
    console.log("Share storage checks passed: Unicode, stable IDs, immutable snapshots, missing IDs, validation, concurrent writes, process restart, production configuration.");
  } finally {
    assert.equal(path.dirname(path.resolve(dir)), root);
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
