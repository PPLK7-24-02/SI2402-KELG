import "dotenv/config";
import { hostname } from "node:os";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import mariadb from "mariadb";
import { validateTarget } from "../us-06/provision-demo.mjs";

export const demoRecordings = JSON.parse(await readFile(new URL("./demo-recordings.json", import.meta.url), "utf8"));
export function mp4Seconds(bytes) {
  function scan(start, end) {
    for (let offset = start; offset + 8 <= end;) {
      const size = bytes.readUInt32BE(offset), type = bytes.toString("ascii", offset + 4, offset + 8);
      if (size < 8 || offset + size > end) throw new Error("Invalid MP4");
      const payload = offset + 8;
      if (type === "moov") return scan(payload, offset + size);
      if (type === "mvhd") {
        const version = bytes[payload];
        const scale = bytes.readUInt32BE(payload + (version === 1 ? 20 : 12));
        const duration = version === 1 ? Number(bytes.readBigUInt64BE(payload + 24)) : bytes.readUInt32BE(payload + 16);
        if (!scale) throw new Error("Invalid timescale");
        return duration / scale;
      }
      offset += size;
    }
    throw new Error("MP4 duration missing");
  }
  return scan(0, bytes.length);
}
export async function main(args = process.argv.slice(2), env = process.env) {
  if (args.length > 1 || (args.length && !["--dry-run", "--apply"].includes(args[0]))) throw new Error("Use --dry-run or --apply");
  const config = validateTarget(env);
  const root = await realpath(path.join(path.resolve(env.REPORT_UPLOAD_DIR ?? ".private-uploads"), "cctv"));
  // Verify all files and their real duration BEFORE any DB write.
  for (const entry of demoRecordings) {
    const filename = await realpath(path.join(root, entry.filename));
    if (path.dirname(filename) !== root || Math.abs(mp4Seconds(await readFile(filename)) - entry.durationSeconds) > 0.05) throw new Error("Video path/duration mismatch");
  }
  const c = await mariadb.createConnection(config);
  try {
    const [identity] = await c.query("SELECT DATABASE() AS db, @@hostname AS host, @@port AS port");
    if (identity.db !== "safe_space" || Number(identity.port) !== 3306 || identity.host.trim().toLowerCase() !== hostname().trim().toLowerCase()) throw new Error("Target mismatch");
    await c.query("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE"); await c.beginTransaction();
    try {
      const [engine] = await c.query("SELECT ENGINE AS engine FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='RekamanCCTV'");
      if (engine?.engine !== "InnoDB") throw new Error("Catalog must use InnoDB");
      const missing = [];
      for (const entry of demoRecordings) {
        const [camera] = await c.query("SELECT kodeKamera, isAktif FROM CCTV WHERE idCCTV=?", [entry.cctvId]);
        if (!camera || camera.kodeKamera !== entry.kodeKamera || !camera.isAktif) throw new Error("US06 demo camera mismatch");
        const start = new Date(entry.waktuMulai), end = new Date(start.getTime() + entry.durationSeconds * 1000);
        const expected = { idRekaman: entry.idRekaman, cctvId: entry.cctvId, fileUrl: `private://cctv/${entry.filename}`, waktuMulai: start.toISOString(), waktuAkhir: end.toISOString(), isSimulasi: 1 };
        const rows = await c.query("SELECT idRekaman,cctvId,fileUrl,DATE_FORMAT(waktuMulai,'%Y-%m-%dT%H:%i:%s.000Z') AS waktuMulai,DATE_FORMAT(waktuAkhir,'%Y-%m-%dT%H:%i:%s.000Z') AS waktuAkhir,isSimulasi FROM RekamanCCTV WHERE idRekaman=? OR fileUrl=? FOR UPDATE", [entry.idRekaman, expected.fileUrl]);
        if (!rows.length) missing.push(expected);
        else if (rows.length !== 1 || Object.entries(expected).some(([k, v]) => String(rows[0][k]) !== String(v))) throw new Error("Recording conflict; no overwrite");
      }
      if (args[0] === "--apply") {
        for (const row of missing) await c.query("INSERT INTO RekamanCCTV (idRekaman,cctvId,fileUrl,waktuMulai,waktuAkhir,isSimulasi) VALUES (?,?,?,?,?,?)", [row.idRekaman, row.cctvId, row.fileUrl, row.waktuMulai.slice(0, 23).replace("T", " "), row.waktuAkhir.slice(0, 23).replace("T", " "), 1]);
        await c.commit();
      } else await c.rollback();
      return { mode: args[0] === "--apply" ? "APPLY" : "DRY_RUN", missing: missing.length, inserted: args[0] === "--apply" ? missing.length : 0, existing: demoRecordings.length - missing.length };
    } catch (error) { await c.rollback(); throw error; }
  } finally { await c.end(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((r) => console.log(JSON.stringify(r))).catch(() => { console.error("Provisioning rekaman gagal; periksa file, target lokal dan konflik. Tidak ada data existing yang ditimpa."); process.exitCode = 1; });
}
