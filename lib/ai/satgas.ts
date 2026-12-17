import prisma from "@/lib/prisma";
import { requireSatgas, CctvError } from "@/app/satgas-ppks/us-06/server";
import { ApiError } from "./contract";

export async function withAiSatgas(fn:(id:string)=>Promise<unknown>) {
  const headers={"Cache-Control":"private, no-store"};
  try {
    const actor=await requireSatgas();
    return Response.json({success:true,data:await fn(actor.idSatgasPPKS)},{headers});
  } catch(error) {
    const status=error instanceof ApiError||error instanceof CctvError?error.status:500;
    const message=error instanceof ApiError?error.code:
      error instanceof CctvError?error.message:"Data Incident Alert belum dapat diproses.";
    if(status===500) console.error("[AI_SATGAS] operation failed",error instanceof Error?error.name:"unknown");
    return Response.json({success:false,message},{status,headers});
  }
}

export async function readSatgasMutation(req: Request): Promise<unknown> {
  // Only same-origin cookie-authenticated UI mutations; no API key accepted here.
  const origin=req.headers.get("origin");
  const allowed=[new URL(req.url).origin];
  if(process.env.NEXTAUTH_URL) {
    try {allowed.push(new URL(process.env.NEXTAUTH_URL).origin);} catch {/* invalid config */}
  }
  if(!origin||!allowed.includes(origin)) throw new ApiError(403,"ORIGIN_NOT_ALLOWED");
  if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw new ApiError(415,"JSON_REQUIRED");
  const limit=4096;
  if(Number(req.headers.get("content-length")??0)>limit) throw new ApiError(413,"BODY_TOO_LARGE");
  if(!req.body) throw new ApiError(400,"INVALID_JSON");
  const reader=req.body.getReader(); const chunks:Uint8Array[]=[]; let total=0;
  while(true){
    const {done,value}=await reader.read();if(done)break;
    total+=value.byteLength;if(total>limit){await reader.cancel();throw new ApiError(413,"BODY_TOO_LARGE");}
    chunks.push(value);
  }
  try{return JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{throw new ApiError(400,"INVALID_JSON");}
}

export const alertSelect={
  idIncident:true,statusVerifikasi:true,statusPengiriman:true,catatanVerifikasi:true,createdAt:true,laporanId:true,
  laporan:{select:{nomorKasus:true}},
  deteksiAI:{select:{idAI:true,waktuDeteksi:true,jenisIsyarat:true,confidenceScore:true,
    cctv:{select:{kodeKamera:true,posisi:true,lokasi:{select:{namaGedung:true,area:true}}}}}},
} as const;

type RawAlert={
  idIncident:string; statusVerifikasi:string;statusPengiriman:string;catatanVerifikasi:string|null;
  createdAt:Date;laporanId:string|null;laporan:{nomorKasus:string}|null;
  deteksiAI:{idAI:string;waktuDeteksi:Date;jenisIsyarat:string;confidenceScore:unknown;
    cctv:{kodeKamera:string;posisi:string;lokasi:{namaGedung:string;area:string}}};
};
export function shapeAlert(a:RawAlert,observasiCount=1) {
  const d=a.deteksiAI;
  return {idIncident:a.idIncident,statusVerifikasi:a.statusVerifikasi,statusPengiriman:a.statusPengiriman,
    catatanVerifikasi:a.catatanVerifikasi,createdAt:a.createdAt.toISOString(),laporanId:a.laporanId,
    nomorKasus:a.laporan?.nomorKasus??null,jenisIsyarat:d.jenisIsyarat,waktuDeteksi:d.waktuDeteksi.toISOString(),
    confidence:Number(String(d.confidenceScore)),kodeKamera:d.cctv.kodeKamera,
    lokasi:`${d.cctv.lokasi.namaGedung} · ${d.cctv.posisi}`,observasiCount};
}

export async function listAlerts(page:number,limit:number,status?: "PENDING"|"TERVERIFIKASI"|"DITOLAK"){
  const where=status?{statusVerifikasi:status}:{};
  const [rows,total]=await Promise.all([
    prisma.incidentAlert.findMany({where,orderBy:[{createdAt:"desc"},{idIncident:"desc"}],
      skip:(page-1)*limit,take:limit,select:alertSelect}),
    prisma.incidentAlert.count({where}),
  ]);
  const groups=rows.length?await prisma.aiIngestReceipt.groupBy({
    by:["incidentId"],where:{incidentId:{in:rows.map(r=>r.idIncident)}},_count:{_all:true},
  }):[];
  const counts=new Map(groups.map(g=>[g.incidentId,g._count._all]));
  return {alerts:rows.map(r=>shapeAlert(r,counts.get(r.idIncident)??1)),total,page,limit};
}


export async function loadAlertDetail(idIncident: string) {
  const row = await prisma.incidentAlert.findUnique({
    where: { idIncident },
    select: alertSelect,
  });

  if (!row) throw new ApiError(404, "ALERT_NOT_FOUND");

  const [receipts, total, review] = await Promise.all([
    prisma.aiIngestReceipt.findMany({
      where: { incidentId: idIncident },
      orderBy: [{ receivedAt: "asc" }, { eventId: "asc" }],
      take: 100,
      select: {
        eventId: true,
        deteksiAIId: true,
        payload: true,
        receivedAt: true,
        disposition: true,
      },
    }),

    prisma.aiIngestReceipt.count({
      where: { incidentId: idIncident },
    }),

    prisma.aiIncidentReview.findUnique({
      where: { incidentId: idIncident },
      select: {
        statusVerifikasi: true,
        reviewedAt: true,
      },
    }),
  ]);

  const observations = receipts.map((r) => {
    const p =
      r.payload &&
      typeof r.payload === "object" &&
      !Array.isArray(r.payload)
        ? (r.payload as Record<string, unknown>)
        : {};

    return {
      eventId: r.eventId,
      detectedAt:
        typeof p.detectedAt === "string"
          ? p.detectedAt
          : r.receivedAt.toISOString(),
      confidence:
        typeof p.confidenceScore === "number"
          ? p.confidenceScore
          : null,
      hand:
        p.hand === "L" || p.hand === "R"
          ? p.hand
          : null,
      personId:
        typeof p.personId === "number"
          ? p.personId
          : null,
      session:
        typeof p.sessionId === "string"
          ? p.sessionId.slice(0, 8)
          : null,
      disposition: r.disposition,
    };
  });

  if (!observations.length) {
    observations.push({
      eventId: row.deteksiAI.idAI,
      detectedAt: row.deteksiAI.waktuDeteksi.toISOString(),
      confidence: Number(String(row.deteksiAI.confidenceScore)),
      hand: null,
      personId: null,
      session: null,
      disposition: "CREATED",
    });
  }

  return {
    alert: shapeAlert(row, total || 1),
    observations,
    observationTotal: total || 1,
    reviewedAt: review?.reviewedAt.toISOString() ?? null,
  };
}