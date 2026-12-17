import prisma from "@/lib/prisma";
import { ApiError } from "@/lib/ai/contract";
import { parseReview, validateId } from "@/lib/ai/review-policy";
import { withAiSatgas,loadAlertDetail,readSatgasMutation } from "@/lib/ai/satgas";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{idIncident:string}>};
export function GET(_req:Request,ctx:Context){
  return withAiSatgas(async()=>loadAlertDetail(validateId((await ctx.params).idIncident)));
}

export function PATCH(req:Request,ctx:Context){
  return withAiSatgas(async satgasId=>{
    const idIncident=validateId((await ctx.params).idIncident);
    const review=parseReview(await readSatgasMutation(req));
    await prisma.$transaction(async tx=>{
      // A conditional update serializes two simultaneous review submissions.
      // Once final, review cannot silently be changed by another user.
      const updated=await tx.incidentAlert.updateMany({
        where:{idIncident,statusVerifikasi:"PENDING"},
        data:{statusVerifikasi:review.statusVerifikasi,catatanVerifikasi:review.catatan},
      });
      if(updated.count!==1){
        const current=await tx.incidentAlert.findUnique({where:{idIncident},select:{idIncident:true}});
        throw new ApiError(current?409:404,current?"ALREADY_REVIEWED":"ALERT_NOT_FOUND");
      }
      await tx.aiIncidentReview.create({data:{
        incidentId:idIncident,satgasId,statusVerifikasi:review.statusVerifikasi,
        catatan:review.catatan,reviewedAt:new Date(),
      }});
      // Incident verification does not automatically update a formal case's
      // status or establish a crime. Existing case workflow continues separately.
    });
    return loadAlertDetail(idIncident);
  });
}
