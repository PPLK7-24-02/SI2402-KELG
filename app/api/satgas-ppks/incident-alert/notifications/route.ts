import prisma from "@/lib/prisma";
import { ApiError } from "@/lib/ai/contract";
import { AI_NOTIFICATION_TYPE } from "@/lib/ai/ingest";
import { validateId } from "@/lib/ai/review-policy";
import { withAiSatgas,readSatgasMutation } from "@/lib/ai/satgas";
export const runtime="nodejs";
export const dynamic="force-dynamic";

export function GET(req:Request){
  return withAiSatgas(async satgasId=>{
    const limit=Number(new URL(req.url).searchParams.get("limit")??50);
    if(!Number.isSafeInteger(limit)||limit<1||limit>50)throw new ApiError(400,"INVALID_LIMIT");
    const where={satgasId,tipe:AI_NOTIFICATION_TYPE};
    const [notifications,unreadCount]=await Promise.all([
      prisma.notifikasi.findMany({where,orderBy:[{createdAt:"desc"},{idNotif:"desc"}],take:limit,
        select:{idNotif:true,judul:true,pesan:true,isRead:true,createdAt:true,incidentAlertId:true,laporanId:true}}),
      prisma.notifikasi.count({where:{...where,isRead:false}}),
    ]);
    return {notifications:notifications.map(n=>({...n,createdAt:n.createdAt.toISOString()})),unreadCount};
  });
}
export function PATCH(req:Request){
  return withAiSatgas(async satgasId=>{
    const p=await readSatgasMutation(req);
    if(!p||typeof p!=="object"||!("idNotif" in p)||typeof p.idNotif!=="string")throw new ApiError(400,"INVALID_ID");
    const result=await prisma.notifikasi.updateMany({
      where:{idNotif:validateId(p.idNotif),satgasId,tipe:AI_NOTIFICATION_TYPE},data:{isRead:true},
    });
    if(result.count!==1)throw new ApiError(404,"NOTIFICATION_NOT_FOUND");
    return {isRead:true};
  });
}
