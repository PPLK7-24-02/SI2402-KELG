import "dotenv/config";
import { hostname } from "node:os";
import { randomBytes } from "node:crypto";
import mariadb from "mariadb";
import bcrypt from "bcryptjs";

const databaseName = "safe_space";
const loopbacks = new Set(["localhost", "127.0.0.1", "::1"]);
export const demoPlan = [
  { table: "KategoriKasus", id: "idKategori", match: ["nama"], values: {
    idKategori: "kat-us06-demo", nama: "Simulasi US06", deskripsi: "Kategori sintetis untuk demo pemilihan CCTV US06. Bukan kasus nyata.",
  } },
  ...["a", "b", "c"].map((letter) => ({ table: "Lokasi", id: "idLokasi", match: ["namaGedung"], values: {
    idLokasi: `lok-us06-demo-${letter}`, namaGedung: `Gedung Simulasi US06 ${letter.toUpperCase()}`, area: "Area demo sintetis US06",
  } })),
  { table: "SatgasPPKS", id: "idSatgasPPKS", match: ["email", "nama"], account: true, values: {
    idSatgasPPKS: "us06-demo-satgas", nama: "Satgas Demo US06", email: "satgas.us06.demo@localhost", noHp: "0000000000",
  } },
  { table: "Pelapor", id: "idPelapor", match: ["email", "nimNip", "nama"], account: true, values: {
    idPelapor: "us06-demo-pelapor", nama: "Pelapor Demo US06", email: "pelapor.us06.demo@example.test", noHp: "0000000000", jenisPengguna: "STAFF", nimNip: "SYNTHETIC-US06",
  } },
  ...[["a1", "A-01", "a", "Pintu masuk simulasi A"], ["a2", "A-02", "a", "Selasar simulasi A"], ["b1", "B-01", "b", "Lobi simulasi B"]].map(([suffix, code, location, position]) => ({
    table: "CCTV", id: "idCCTV", match: ["kodeKamera"], values: {
      idCCTV: `us06-demo-cam-${suffix}`, kodeKamera: `SIM-US06-${code}`, posisi: position, streamUrl: "", isAktif: 1, lokasiId: `lok-us06-demo-${location}`,
    },
  })),
  ...["a", "b", "c", "unknown"].map((letter) => ({ table: "Laporan", id: "idLaporan", match: ["nomorKasus"], values: {
    idLaporan: `us06-demo-laporan-${letter}`, nomorKasus: `SS-US06-DEMO-${letter.toUpperCase()}`, jenis: "REGULER",
    kronologi: "Kasus fiktif untuk demo US06. Tidak berisi kejadian atau identitas nyata.",
    detailLokasi: letter === "unknown" ? "Detail sintetis: lokasi kejadian belum diketahui." : `Detail sintetis: titik contoh di gedung ${letter.toUpperCase()}; bukan koordinat atau cakupan kamera.`,
    isAnonim: 0, tingkatUrgensi: "RENDAH", status: "DITERIMA", pelaporId: "us06-demo-pelapor", kategoriId: "kat-us06-demo",
    lokasiId: letter === "unknown" ? "lok-emergency-unknown" : `lok-us06-demo-${letter}`,
  } })),
];

export function validateTarget(env) {
  const required = ["DATABASE_HOST", "DATABASE_PORT", "DATABASE_USER", "DATABASE_PASSWORD", "DATABASE_NAME", "DATABASE_URL"];
  if (required.some((name) => typeof env[name] !== "string" || (name !== "DATABASE_PASSWORD" && !env[name].trim()))) {
    throw new Error("Konfigurasi koneksi lokal belum lengkap.");
  }
  let url;
  try { url = new URL(env.DATABASE_URL); } catch { throw new Error("Target Prisma tidak valid."); }
  const runtimeHost = env.DATABASE_HOST.toLowerCase();
  const cliHost = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!loopbacks.has(runtimeHost) || !loopbacks.has(cliHost) || runtimeHost !== cliHost ||
      env.DATABASE_PORT !== "3306" || (url.port || "3306") !== "3306" ||
      env.DATABASE_NAME !== databaseName || url.pathname !== `/${databaseName}` || url.protocol !== "mysql:") {
    throw new Error("Provisioning hanya diizinkan untuk target runtime/Prisma lokal safe_space:3306 yang sama.");
  }
  return { host: env.DATABASE_HOST, port: 3306, user: env.DATABASE_USER, password: env.DATABASE_PASSWORD, database: databaseName };
}

export async function provision(connection, apply) {
  const [identity] = await connection.query("SELECT DATABASE() AS db, @@hostname AS serverHost, @@port AS port");
  if (identity.db !== databaseName || Number(identity.port) !== 3306 || String(identity.serverHost).trim().toLowerCase() !== hostname().trim().toLowerCase()) {
    throw new Error("Identitas server lokal tidak sesuai; provisioning dihentikan.");
  }
  await connection.query("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE");
  await connection.beginTransaction();
  try {
    const engines = await connection.query("SELECT TABLE_NAME AS tableName, ENGINE AS engine FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('KategoriKasus','Lokasi','SatgasPPKS','Pelapor','CCTV','Laporan')");
    if (engines.length !== 6 || engines.some((row) => row.engine !== "InnoDB")) throw new Error("Tabel demo harus lengkap dan memakai InnoDB.");
    const unknown = await connection.query("SELECT idLokasi, namaGedung, area FROM Lokasi WHERE idLokasi = ?", ["lok-emergency-unknown"]);
    if (unknown.length !== 1 || unknown[0].namaGedung !== "Lokasi Belum Diketahui" || unknown[0].area !== "Belum tersedia saat SOS dibuat.") throw new Error("Referensi lokasi belum diketahui tidak sesuai.");
    const missing = [];
    // Validate EVERY conflict before the first INSERT. Names without unique indexes
    // are protected by the serializable transaction as well as exact attribute checks.
    for (const entry of demoPlan) {
      const fields = [entry.id, ...entry.match];
      const rows = await connection.query(`SELECT * FROM \`${entry.table}\` WHERE ${fields.map((field) => `\`${field}\` = ?`).join(" OR ")} FOR UPDATE`, fields.map((field) => entry.values[field]));
      if (!rows.length) { missing.push(entry); continue; }
      if (rows.length !== 1 || Object.entries(entry.values).some(([key, value]) => String(rows[0][key]) !== String(value))) {
        throw new Error(`Konflik data demo pada ${entry.table}; tidak ada data yang ditimpa.`);
      }
      if (entry.account && !/^\$2[aby]\$12\$/.test(rows[0].passwordHash)) throw new Error("Akun demo existing tidak sesuai mekanisme hash yang disetujui.");
    }
    // Avoid ambiguous name/email login across the two account tables.
    for (const entry of demoPlan.filter((item) => item.account)) {
      const other = entry.table === "Pelapor" ? "SatgasPPKS" : "Pelapor";
      const conflicts = await connection.query(`SELECT 1 FROM \`${other}\` WHERE email = ? OR nama = ? FOR UPDATE`, [entry.values.email, entry.values.nama]);
      if (conflicts.length) throw new Error("Konflik identitas akun demo antarperan.");
    }
    const credentials = [];
    if (apply) {
      for (const entry of missing) {
        const values = { ...entry.values };
        if (entry.account) {
          const password = randomBytes(24).toString("base64url");
          values.passwordHash = await bcrypt.hash(password, 12);
          credentials.push({ role: entry.table === "Pelapor" ? "PELAPOR" : "SATGAS", email: values.email, password });
        }
        const columns = Object.keys(values);
        const expressions = columns.map(() => "?");
        if (entry.account) { columns.push("createdAt"); expressions.push("CURRENT_TIMESTAMP(3)"); }
        if (entry.table === "Laporan") {
          columns.push("waktuKejadian", "createdAt", "updatedAt");
          expressions.push("'2026-12-05 09:00:00.000'", "CURRENT_TIMESTAMP(3)", "CURRENT_TIMESTAMP(3)");
        }
        await connection.query(`INSERT INTO \`${entry.table}\` (${columns.map((column) => `\`${column}\``).join(",")}) VALUES (${expressions.join(",")})`, Object.values(values));
      }
      await connection.commit();
    } else await connection.rollback();
    return { mode: apply ? "APPLY" : "DRY_RUN", planned: missing.length, inserted: apply ? missing.length : 0, existing: demoPlan.length - missing.length, credentials };
  } catch (error) {
    await connection.rollback();
    throw error;
  }
}

export async function main(args = process.argv.slice(2), env = process.env) {
  if (args.length > 1 || (args.length && !["--dry-run", "--apply"].includes(args[0]))) throw new Error("Gunakan --dry-run atau opt-in --apply.");
  const config = validateTarget(env);
  const connection = await mariadb.createConnection({ ...config, connectTimeout: 5000 });
  try { return await provision(connection, args[0] === "--apply"); }
  finally { await connection.end(); }
}

export function runCli() {
  return main().then((result) => console.log(JSON.stringify(result))).catch(() => {
    console.error("Provisioning demo gagal; transaksi dibatalkan. Periksa target/konflik tanpa membagikan credential database.");
    process.exitCode = 1;
  });
}
