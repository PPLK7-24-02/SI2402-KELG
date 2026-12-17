// Run only after checking the database's target. No real user account is reused.
import "dotenv/config";
import {randomBytes} from "node:crypto";
import bcrypt from "bcryptjs";
import prisma from "../lib/prisma";

const actorId="ai-system-pelapor";
const categoryId="kat-ai-indikasi";
const categoryName="Indikasi AI — Belum Terverifikasi";
async function main(){
  const host=process.env.DATABASE_HOST, database=process.env.DATABASE_NAME;
  const args=process.argv.slice(2);
  const apply=args.includes("--apply");
  const expected=args[args.indexOf("--confirm-db")+1];
  if(!host||!["localhost","127.0.0.1","::1"].includes(host)||!database)
    throw new Error("Provisioning hanya untuk database lokal. Gunakan proses administrasi tersendiri untuk produksi.");
  if(apply&&(!args.includes("--confirm-db")||expected!==database))
    throw new Error("Gunakan --apply --confirm-db NAMA_DATABASE_UJI; pastikan backup dahulu.");
  console.log(`Target lokal: ${database}; mode: ${apply?"APPLY":"DRY-RUN"}`);
  const inspect=async()=>{
    const [a,c]=await Promise.all([
      prisma.pelapor.findUnique({where:{idPelapor:actorId},select:{email:true,nimNip:true}}),
      prisma.kategoriKasus.findUnique({where:{idKategori:categoryId},select:{nama:true}}),
    ]);
    if(a&&(a.email!=="ai-system@invalid.invalid"||a.nimNip!=="SYSTEM-AI"))throw new Error("ID akun sistem bentrok; tidak diubah.");
    if(c&&c.nama!==categoryName)throw new Error("ID kategori bentrok; tidak diubah.");
    return {actorExists:!!a,categoryExists:!!c};
  };
  const present=await inspect();
  console.log(present);
  if(!apply)return;
  // Random inaccessible credential, not printed/stored as plaintext.
  const passwordHash=await bcrypt.hash(randomBytes(48).toString("hex"),12);
  await prisma.$transaction(async tx=>{
    if(!present.actorExists)await tx.pelapor.create({data:{
      idPelapor:actorId,nama:"Sistem AI SAFE SPACE",email:"ai-system@invalid.invalid",
      passwordHash,jenisPengguna:"STAFF",nimNip:"SYSTEM-AI",noHp:"SYSTEM",
    }});
    if(!present.categoryExists)await tx.kategoriKasus.create({data:{
      idKategori:categoryId,nama:categoryName,deskripsi:"Indikasi isyarat bantuan dari AI yang belum menetapkan kategori kejadian atau identitas subjek.",
    }});
  });
  console.log("AI_SYSTEM_PELAPOR_ID=ai-system-pelapor\nAI_NEUTRAL_KATEGORI_ID=kat-ai-indikasi");
}
main().catch(e=>{console.error(e instanceof Error?e.message:"Provisioning gagal.");process.exitCode=1;}).finally(()=>prisma.$disconnect());
