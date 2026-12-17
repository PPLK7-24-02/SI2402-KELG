"use client";

import Link from "next/link";
import {useState} from "react";
import type {AiNotificationData} from "@/lib/ai/dto";
import {useAiPolling} from "../components/useAiPolling";
import {formatDateTimeWIB} from "../daftar-laporan/[id]/constants";

const API="/api/satgas-ppks/incident-alert/notifications";
export default function AiNotifications(){
  const feed=useAiPolling<AiNotificationData>(API);
  const [busy,setBusy]=useState<string|null>(null);
  const [error,setError]=useState("");
  async function markRead(idNotif:string){
    if(busy)return;
    setBusy(idNotif);setError("");
    try{
      const r=await fetch(API,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({idNotif})});
      const json=await r.json();
      if(!r.ok||!json.success)throw new Error("Notifikasi belum berhasil ditandai.");
      feed.refresh();
    }catch(e){setError(e instanceof Error?e.message:"Notifikasi belum berhasil ditandai.");}
    finally{setBusy(null);}
  }
  return <section className="mb-6 space-y-3" aria-label="Notifikasi Incident Alert AI">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-base font-extrabold text-[#193652]">Notifikasi Incident Alert AI</h2>
      <span className="rounded-full bg-[#edf9f7] px-3 py-1.5 text-xs font-bold text-[#287c74]">{feed.data?.unreadCount??"—"} belum dibaca</span>
    </div>
    {(feed.error||error)&&<p role="alert" className="text-xs text-red-700">{error||feed.error}</p>}
    {feed.loading&&<p className="text-sm text-slate-500">Memuat notifikasi AI…</p>}
    {feed.data?.notifications.length===0&&<p className="rounded-2xl border border-[#e5edf2] bg-white p-5 text-sm text-slate-500">Belum ada notifikasi AI untuk akun ini.</p>}
    {feed.data?.notifications.map(n=><article key={n.idNotif} className={`rounded-2xl border bg-white p-5 shadow-sm ${n.isRead?"border-[#e5edf2]":"border-[#a7ddd8] border-l-4 border-l-[#107b73]"}`}>
      <div className="flex flex-wrap justify-between gap-2"><h3 className="text-sm font-bold text-[#193652]">{n.judul}</h3><time className="text-xs text-slate-500" dateTime={n.createdAt}>{formatDateTimeWIB(n.createdAt)}</time></div>
      <p className="mt-2 text-sm text-slate-600">{n.pesan}</p>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-semibold">
        {n.incidentAlertId&&<Link className="text-[#107b73] hover:underline" href={`/satgas-ppks/incident-alert?id=${encodeURIComponent(n.incidentAlertId)}`}>Lihat indikasi</Link>}
        {n.laporanId&&<Link className="text-[#107b73] hover:underline" href={`/satgas-ppks/daftar-laporan/${encodeURIComponent(n.laporanId)}`}>Lihat laporan</Link>}
        {!n.isRead?<button type="button" className="rounded-lg border border-[#dce7ed] px-3 py-1.5 text-[#193652] disabled:opacity-50" disabled={busy!==null} onClick={()=>void markRead(n.idNotif)}>Tandai dibaca</button>:<span className="text-slate-500">Dibaca</span>}
      </div>
    </article>)}
  </section>;
}
