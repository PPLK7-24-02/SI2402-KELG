// New-laptop prerequisite for the existing US06 provisioner. No global seed.
import "dotenv/config";
import { hostname } from "node:os";
import mariadb from "mariadb";
import { validateTarget } from "./provision-demo.mjs";

const args = process.argv.slice(2);
async function main() {
  if (args.length !== 1 || !["--dry-run", "--apply"].includes(args[0])) throw new Error("Use --dry-run or --apply");
  const c = await mariadb.createConnection(validateTarget(process.env));
  try {
    const [identity] = await c.query("SELECT DATABASE() AS db,@@hostname AS host,@@port AS port");
    if (identity.db !== "safe_space" || Number(identity.port) !== 3306 || identity.host.trim().toLowerCase() !== hostname().trim().toLowerCase()) throw new Error("Target mismatch");
    await c.query("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE"); await c.beginTransaction();
    try {
      const rows = await c.query("SELECT idLokasi,namaGedung,area FROM Lokasi WHERE idLokasi=? OR namaGedung=? FOR UPDATE", ["lok-emergency-unknown", "Lokasi Belum Diketahui"]);
      if (rows.length && (rows.length !== 1 || rows[0].idLokasi !== "lok-emergency-unknown" || rows[0].namaGedung !== "Lokasi Belum Diketahui" || rows[0].area !== "Belum tersedia saat SOS dibuat.")) throw new Error("Location conflict");
      if (!rows.length && args[0] === "--apply") await c.query("INSERT INTO Lokasi (idLokasi,namaGedung,area) VALUES (?,?,?)", ["lok-emergency-unknown", "Lokasi Belum Diketahui", "Belum tersedia saat SOS dibuat."]);
      if (args[0] === "--apply") await c.commit(); else await c.rollback();
      console.log(JSON.stringify({ mode: args[0], existing: rows.length === 1, inserted: !rows.length && args[0] === "--apply" ? 1 : 0 }));
    } catch (error) { await c.rollback(); throw error; }
  } finally { await c.end(); }
}
main().catch(() => { console.error("Persiapan referensi gagal. Periksa target lokal/konflik; tidak ada data existing yang ditimpa."); process.exitCode = 1; });
