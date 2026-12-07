import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, realpath, link, unlink } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const fixtureManifest = JSON.parse(await readFile(new URL("./fixtures/manifest.json", import.meta.url), "utf8"));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");

// Filesystem only; no database connection and never overwrites existing media.
export async function installFixtures(directory, apply = false) {
  const targetRoot = path.resolve(directory);
  const pending = [];
  for (const entry of fixtureManifest) {
    if (!/^us07-demo-[ab][12]-[12]\.mp4$/.test(entry.filename) || !/^[a-f0-9]{64}$/.test(entry.sha256)) throw new Error("Invalid fixture manifest");
    const bytes = await readFile(new URL(`./fixtures/${entry.filename}`, import.meta.url));
    if (bytes.length !== entry.bytes || hash(bytes) !== entry.sha256) throw new Error("Synthetic fixture integrity mismatch");
    const target = path.join(targetRoot, entry.filename);
    try {
      const resolvedRoot = await realpath(targetRoot);
      const resolvedTarget = await realpath(target);
      if (path.dirname(resolvedTarget) !== resolvedRoot || hash(await readFile(resolvedTarget)) !== entry.sha256) throw new Error("Existing media conflict; no overwrite");
    } catch (error) {
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== "ENOENT") throw error;
      pending.push({ entry, bytes });
    }
  }
  if (apply && pending.length) {
    await mkdir(targetRoot, { recursive: true });
    const root = await realpath(targetRoot);
    for (const { entry, bytes } of pending) {
      const temporary = path.join(root, `.fixture-${randomUUID()}.part`);
      let staged = false;
      try {
        await writeFile(temporary, bytes, { flag: "wx", mode: 0o600 }); staged = true;
        try { await link(temporary, path.join(root, entry.filename)); }
        catch (error) {
          if (!error || typeof error !== "object" || !("code" in error) || error.code !== "EEXIST") throw error;
          const target = await realpath(path.join(root, entry.filename));
          if (path.dirname(target) !== root || hash(await readFile(target)) !== entry.sha256) throw new Error("Concurrent media conflict; no overwrite");
        }
      } finally { if (staged) await unlink(temporary).catch(() => undefined); }
    }
  }
  return { mode: apply ? "APPLY" : "DRY_RUN", pending: pending.length, existing: fixtureManifest.length - pending.length, copied: apply ? pending.length : 0 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !["--dry-run", "--apply"].includes(args[0])) {
    console.error("Gunakan --dry-run atau --apply. Tidak ada file yang ditimpa."); process.exitCode = 1;
  } else {
    const directory = path.join(path.resolve(process.env.REPORT_UPLOAD_DIR ?? ".private-uploads"), "cctv");
    installFixtures(directory, args[0] === "--apply").then((result) => console.log(JSON.stringify(result))).catch(() => {
      console.error("Instalasi fixture dihentikan: periksa integritas, izin folder, atau konflik media existing. Tidak ada overwrite."); process.exitCode = 1;
    });
  }
}
