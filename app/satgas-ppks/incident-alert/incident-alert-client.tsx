"use client";

import Link from "next/link";
import {useState} from "react";
import type {AlertDetailData,AlertListData,AlertSummary} from "@/lib/ai/dto";
import {formatDateTimeWIB} from "../daftar-laporan/[id]/constants";
import {useAiPolling} from "../components/useAiPolling";

const API="/api/satgas-ppks/incident-alert";
const badge:Record<string,{label:string;style:string}>={
  PENDING:{label:"Menunggu verifikasi",style:"bg-amber-50 text-amber-700 border-amber-200"},
  TERVERIFIKASI:{label:"Indikasi terverifikasi",style:"bg-emerald-50 text-emerald-700 border-emerald-200"},
  DITOLAK:{label:"Indikasi ditolak",style:"bg-red-50 text-red-700 border-red-200"},
};
function Status({status}:{status:string}){
  const value=badge[status]??{label:status,style:"bg-slate-50 text-slate-600 border-slate-200"};
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${value.style}`}>{value.label}</span>;
}
const btn="rounded-xl border border-[#dce7ed] bg-white px-3 py-2 text-xs font-semibold text-[#193652] hover:border-[#107b73] disabled:opacity-50";
export default function IncidentAlertClient({initialId}:{initialId:string|null}){
  const [status,setStatus]=useState("");
  const [page,setPage]=useState(1);
  const [selected,setSelected]=useState<string|null>(initialId);
  const [note,setNote]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const list=useAiPolling<AlertListData>(`${API}?page=${page}&limit=20${status?`&status=${status}`:""}`);
  const detail=useAiPolling<AlertDetailData>(selected?`${API}/${encodeURIComponent(selected)}`:null);
  const current=detail.data?.alert.idIncident===selected?detail.data:null;
  function open(row:AlertSummary){setSelected(row.idIncident);setNote("");setMessage("");}
  async function review(decision:"TERVERIFIKASI"|"DITOLAK"){
    if(!selected||!note.trim()||busy)return;
    setBusy(true);setMessage("");
    try{
      const r=await fetch(`${API}/${encodeURIComponent(selected)}`,{
        method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({statusVerifikasi:decision,catatan:note.trim()}),
      });
      const json=await r.json();
      if(!r.ok||!json.success)throw new Error(r.status===409?"Alert sudah ditinjau petugas lain.":"Verifikasi gagal. Coba lagi.");
      setNote("");setMessage("Hasil verifikasi disimpan. Status kasus formal tetap ditangani terpisah.");
    }catch(e){setMessage(e instanceof Error?e.message:"Verifikasi gagal.");}
    finally{setBusy(false);detail.refresh();list.refresh();}
  }
  return <div className="space-y-5 text-[#193652]">
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e5edf2] bg-white p-6 shadow-sm">
      <div>
        <h1 className="text-2xl font-extrabold">Incident Alert AI</h1>
        <p className="mt-2 text-sm text-slate-500">Pantau indikasi isyarat bantuan dari CCTV dan lakukan pemeriksaan awal.</p>
      </div>
      <button type="button" className={btn} onClick={()=>{list.refresh();detail.refresh();}}>Segarkan</button>
      <p className="w-full rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-3 text-xs leading-relaxed text-[#1e40af]">
        Skor AI menunjukkan kemiripan gesture, bukan bukti kekerasan. Verifikasi petugas diperlukan. Pembaruan otomatis setiap sekitar 10 detik saat halaman aktif.
      </p>
    </section>
    <section className="rounded-2xl border border-[#e5edf2] bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-bold">Daftar peringatan</h2><p className="mt-1 text-xs text-slate-500">{list.data?.total??"—"} incident alert</p></div>
        <label className="flex items-center gap-2 text-xs font-semibold">Status
          <select className={btn} value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}>
            <option value="">Semua status</option><option value="PENDING">Menunggu verifikasi</option>
            <option value="TERVERIFIKASI">Terverifikasi</option><option value="DITOLAK">Ditolak</option>
          </select>
        </label>
      </div>
      {list.error&&<p role="alert" className="mb-3 text-xs text-red-700">{list.error}</p>}
      {list.loading&&<p className="py-10 text-center text-sm text-slate-500">Memuat peringatan…</p>}
      {list.data?.alerts.length===0&&<p className="py-10 text-center text-sm text-slate-500">Belum ada incident alert untuk filter ini.</p>}
      {!!list.data?.alerts.length&&<div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#e5edf2] bg-[#f4f7fa] text-xs text-slate-600"><tr>
            {["Kamera / lokasi","Waktu deteksi","Skor gesture","Observasi","Status","Aksi"].map(h=><th key={h} className="whitespace-nowrap p-3">{h}</th>)}
          </tr></thead>
          <tbody>{list.data.alerts.map(row=><tr key={row.idIncident} className={`border-b border-[#eef3f7] ${row.idIncident===selected?"bg-[#edf9f7]":""}`}>
            <td className="min-w-48 p-3"><p className="font-bold">{row.kodeKamera}</p><p className="text-xs text-slate-500">{row.lokasi}</p></td>
            <td className="min-w-36 p-3 text-xs">{formatDateTimeWIB(row.waktuDeteksi)}</td>
            <td className="p-3 font-bold tabular-nums">{(row.confidence*100).toFixed(1)}%</td>
            <td className="p-3 tabular-nums">{row.observasiCount}</td>
            <td className="p-3"><Status status={row.statusVerifikasi}/></td>
            <td className="p-3"><button className={btn} type="button" disabled={busy} onClick={()=>open(row)}>Lihat detail</button></td>
          </tr>)}</tbody>
        </table>
      </div>}
      <div className="mt-4 flex items-center justify-end gap-2 text-xs">
        <button className={btn} type="button" disabled={page===1} onClick={()=>setPage(x=>x-1)}>Sebelumnya</button>
        <span>Halaman {page}</span>
        <button className={btn} type="button" disabled={!list.data||page*20>=list.data.total} onClick={()=>setPage(x=>x+1)}>Selanjutnya</button>
      </div>
    </section>
    {selected&&<section className="rounded-2xl border border-[#e5edf2] bg-white p-6 shadow-sm">
      <div className="flex justify-between gap-2">
        <h2 className="text-lg font-bold">Detail indikasi</h2>
        <button type="button" className={btn} disabled={busy} onClick={()=>{setSelected(null);setMessage("");setNote("");}}>Tutup</button>
      </div>
      {detail.error&&<p role="alert" className="my-3 text-sm text-red-700">{detail.error}</p>}
      {!current&&detail.loading&&<p className="py-4 text-sm text-slate-500">Memuat detail…</p>}
      {current&&<>
        <div className="mt-4 grid gap-3 rounded-xl bg-[#f4f7fa] p-4 sm:grid-cols-2">
          <div><p className="text-xs text-slate-500">Kamera dan lokasi</p><p className="font-bold">{current.alert.kodeKamera}</p><p className="text-sm">{current.alert.lokasi}</p></div>
          <div><p className="text-xs text-slate-500">Status</p><Status status={current.alert.statusVerifikasi}/><p className="mt-1 text-xs">Pengiriman: {current.alert.statusPengiriman}</p></div>
          <div><p className="text-xs text-slate-500">Jenis isyarat</p><p className="font-semibold">{current.alert.jenisIsyarat}</p></div>
          <div><p className="text-xs text-slate-500">Waktu deteksi awal</p><p className="text-sm">{formatDateTimeWIB(current.alert.waktuDeteksi)}</p></div>
          <div><p className="text-xs text-slate-500">Laporan formal</p>{current.alert.laporanId?
            <Link className="font-bold text-[#107b73] hover:underline" href={`/satgas-ppks/daftar-laporan/${encodeURIComponent(current.alert.laporanId)}`}>{current.alert.nomorKasus??"Lihat laporan"}</Link>:
            <p className="text-sm">Belum dikaitkan</p>}</div>
        </div>
        <p className="mt-3 text-xs text-slate-500">Snapshot tidak dikirim pada integrasi awal. Rekaman perlu diperiksa melalui alur Monitoring CCTV yang berwenang.</p>
        <h3 className="mb-2 mt-5 font-bold">Observasi deteksi ({current.observationTotal})</h3>
        <div className="max-h-80 overflow-auto rounded-xl border border-[#e5edf2]">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[#f4f7fa]"><tr>{["Waktu","Skor","Tracking sementara","Tangan","Jenis event"].map(h=><th className="p-3" key={h}>{h}</th>)}</tr></thead>
            <tbody>{current.observations.map(o=><tr key={o.eventId} className="border-t border-[#eef3f7]">
              <td className="p-3">{formatDateTimeWIB(o.detectedAt)}</td><td className="p-3">{o.confidence===null?"—":`${(o.confidence*100).toFixed(1)}%`}</td>
              <td className="p-3">{o.personId===null?"—":`#${o.personId} · ${o.session??"sesi"}`}</td><td className="p-3">{o.hand==="L"?"Kiri":o.hand==="R"?"Kanan":"—"}</td>
              <td className="p-3">{o.disposition==="CREATED"?"Alert pertama":"Dikelompokkan"}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {current.observationTotal>100&&<p className="my-2 text-xs text-slate-500">Menampilkan 100 observasi awal dari total {current.observationTotal}.</p>}
        {current.alert.statusVerifikasi==="PENDING"?<div className="mt-5 space-y-3">
          <label className="block text-sm font-semibold" htmlFor="ai-review-note">Catatan verifikasi (wajib)</label>
          <textarea id="ai-review-note" rows={3} maxLength={500} value={note} onChange={e=>setNote(e.target.value)}
            placeholder="Tuliskan hasil pemeriksaan indikasi berdasarkan sumber yang tersedia…"
            disabled={busy} className="w-full resize-y rounded-xl border border-[#dce7ed] p-3 text-sm"/>
          <p className="text-xs text-slate-500">Verifikasi indikasi tidak menetapkan terjadinya tindak kekerasan.</p>
          <div className="flex flex-wrap gap-2">
            <button className="rounded-xl bg-[#107b73] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" type="button" disabled={busy||!note.trim()} onClick={()=>void review("TERVERIFIKASI")}>Verifikasi indikasi</button>
            <button className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50" type="button" disabled={busy||!note.trim()} onClick={()=>void review("DITOLAK")}>Tolak indikasi</button>
          </div>
        </div>:<div className="mt-5 rounded-xl border border-[#e5edf2] p-4"><p className="font-semibold">Catatan hasil verifikasi</p><p className="mt-2 whitespace-pre-wrap text-sm">{current.alert.catatanVerifikasi??"Tidak ada catatan"}</p>
          {current.reviewedAt&&<p className="mt-2 text-xs text-slate-500">{formatDateTimeWIB(current.reviewedAt)}</p>}</div>}
      </>}
      {message&&<p role="status" className="mt-3 text-sm text-[#193652]">{message}</p>}
    </section>}
  </div>;
}
