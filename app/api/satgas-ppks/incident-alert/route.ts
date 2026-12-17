import { ApiError } from "@/lib/ai/contract";
import { listAlerts, withAiSatgas } from "@/lib/ai/satgas";
export const runtime="nodejs";
export const dynamic="force-dynamic";

export function GET(req:Request){
  return withAiSatgas(async()=>{
    const q=new URL(req.url).searchParams;
    const page=Number(q.get("page")??1),limit=Number(q.get("limit")??20),status=q.get("status");
    if(!Number.isSafeInteger(page)||page<1||page>10_000||!Number.isSafeInteger(limit)||limit<1||limit>50)
      throw new ApiError(400,"INVALID_PAGINATION");
    if(status!==null&&status!=="PENDING"&&status!=="TERVERIFIKASI"&&status!=="DITOLAK")
      throw new ApiError(400,"INVALID_STATUS");
    return listAlerts(page,limit,status??undefined);
  });
}
