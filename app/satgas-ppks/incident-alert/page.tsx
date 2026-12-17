import {getServerSession} from "next-auth";
import {redirect} from "next/navigation";
import {authOptions} from "@/lib/auth";
import {verifySatgasActor} from "../daftar-laporan/[id]/service";
import SatgasFrame from "../components/SatgasFrame";
import IncidentAlertClient from "./incident-alert-client";

export const dynamic="force-dynamic";
export const metadata={title:"Incident Alert AI | SAFE SPACE Satgas PPKS"};

export default async function IncidentAlertPage({searchParams}:{searchParams:Promise<{id?:string|string[]}>}){
  const check=await verifySatgasActor(await getServerSession(authOptions));
  if(!check.ok)redirect("/login?callbackUrl=/satgas-ppks/incident-alert");
  const {id}=await searchParams;
  return <SatgasFrame satgas={{name:check.actor.name,initials:check.actor.initials}}
    jejak={[{label:"Incident Alert AI"}]} judul="Incident Alert AI">
    <IncidentAlertClient initialId={typeof id==="string"&&/^[a-zA-Z0-9_-]{1,30}$/.test(id)?id:null}/>
  </SatgasFrame>;
}
