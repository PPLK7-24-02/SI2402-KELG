import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import type {Prisma} from "../app/generated/prisma/client";
import {ingest,readConfig,type IngestConfig} from "../lib/ai/ingest";
import {parseDetection,POLICY} from "../lib/ai/contract";

const cfg:IngestConfig={satgasIds:["s1","s2"],formalReport:null};
function payload(cctvId="cctv-001"){
  return parseDetection({eventId:randomUUID(),sessionId:randomUUID(),cctvId,jenisIsyarat:"SIBI_B",
    eventType:"POTENTIAL_SIBI_B_REVIEW",confidenceScore:.93,detectedAt:new Date().toISOString(),
    timeSeconds:1,personId:1,hand:"L",sourceType:"live",verified:false,
    method:"v4_async_pose_wrist_geometry_temporal",evidence:{samples:3,positiveSamples:3,spanSeconds:.85},snapshotUrl:null});
}
type Row=Record<string,any>; // In-memory fake only; not a Prisma database/concurrency test.
function mock(){
  const receipts:Row[]=[],alerts:Row[]=[],detections:Row[]=[],notifications:Row[]=[],reports:Row[]=[];
  const state={inactive:false,missing:false,countOverride:undefined as number|undefined,invalidRecipient:false,neutralCategory:true,systemActor:true};
  const create=(rows:Row[],key:string,data:Row)=>{const r={...data,[key]:randomUUID().slice(0,30)};rows.push(r);return r};
  const tx={
    $queryRaw:async (parts:TemplateStringsArray,id:string)=>parts.join("").includes("CCTV")?
      state.missing?[]:[{idCCTV:id}]:alerts.filter(a=>a.idIncident===id),
    cCTV:{findUnique:async({where}:Row)=>state.missing?null:{idCCTV:where.idCCTV,lokasiId:"lok1",posisi:"Selasar",isAktif:!state.inactive}},
    aiIngestReceipt:{
      findUnique:async({where}:Row)=>receipts.find(r=>r.eventId===where.eventId)??null,
      count:async({where}:Row)=>state.countOverride??receipts.filter(r=>r.cctvId===where.cctvId&&r.receivedAt>=where.receivedAt.gte).length,
      findFirst:async({where}:Row)=>[...receipts].reverse().find(r=>r.cctvId===where.cctvId&&r.jenisIsyarat===where.jenisIsyarat&&r.disposition===where.disposition&&r.receivedAt>=where.receivedAt.gte)??null,
      create:async({data}:Row)=>{receipts.push(data);return data;},
    },
    incidentAlert:{
      create:async({data}:Row)=>create(alerts,"idIncident",data),
      findUnique:async({where}:Row)=>alerts.find(a=>a.idIncident===where.idIncident)??null,
      update:async({where,data}:Row)=>Object.assign(alerts.find(a=>a.idIncident===where.idIncident)!,data),
    },
    deteksiAI:{create:async({data}:Row)=>create(detections,"idAI",data)},
    satgasPPKS:{findMany:async()=>state.invalidRecipient?[{idSatgasPPKS:"s1"}]:[{idSatgasPPKS:"s1"},{idSatgasPPKS:"s2"}]},
    notifikasi:{createMany:async({data}:Row)=>{notifications.push(...data);return {count:data.length};}},
    pelapor:{findUnique:async()=>({idPelapor:"ai-system-pelapor",email:state.systemActor?"ai-system@invalid.invalid":"someone@example.invalid",nimNip:"SYSTEM-AI"})},
    kategoriKasus:{findUnique:async()=>({idKategori:"kat-ai-indikasi",nama:state.neutralCategory?"Indikasi AI — Belum Terverifikasi":"Kategori lain"})},
    laporan:{create:async({data}:Row)=>create(reports,"idLaporan",data)},
  };
  return {tx:tx as unknown as Prisma.TransactionClient,receipts,alerts,detections,notifications,reports,state};
}
test("creates only one incident and one notification per configured Satgas",async()=>{
  const m=mock(),p=payload(),r=await ingest(m.tx,p,cfg);
  assert.equal(r.httpStatus,201);assert.equal(r.body.notificationCount,2);assert.equal(m.detections.length,1);
  assert.equal(m.alerts[0].statusVerifikasi,"PENDING");assert.equal(m.alerts[0].statusPengiriman,"TERKIRIM");
  assert.equal(m.notifications.length,2);assert.equal(m.reports.length,0);
  assert.ok(m.notifications.every(n=>n.pelaporId===null&&n.incidentAlertId===r.body.incidentAlertId));
});
test("same event retry is idempotent; altered payload conflicts",async()=>{
  const m=mock(),p=payload();const a=await ingest(m.tx,p,cfg),b=await ingest(m.tx,p,cfg);
  assert.equal(b.body.disposition,"DUPLICATE");assert.equal(a.body.incidentAlertId,b.body.incidentAlertId);
  assert.equal(m.receipts.length,1);assert.equal(m.notifications.length,2);
  await assert.rejects(ingest(m.tx,{...p,confidenceScore:.92},cfg),/EVENT_ID_CONFLICT/);
});
test("cooldown groups observations but keeps their own detections",async()=>{
  const m=mock();const a=await ingest(m.tx,payload(),cfg),b=await ingest(m.tx,payload(),cfg);
  assert.equal(b.body.disposition,"GROUPED");assert.equal(a.body.incidentAlertId,b.body.incidentAlertId);
  assert.notEqual(a.body.deteksiAIId,b.body.deteksiAIId);assert.equal(m.receipts.length,2);
  assert.equal(m.detections.length,2);assert.equal(m.alerts.length,1);assert.equal(m.notifications.length,2);
});
test("cooldown is per camera, not global",async()=>{
  const m=mock();await ingest(m.tx,payload("cctv-001"),cfg);const b=await ingest(m.tx,payload("cctv-002"),cfg);
  assert.equal(b.httpStatus,201);assert.equal(m.alerts.length,2);
});
test("new alert after fixed cooldown or manual review",async()=>{
  const m=mock();await ingest(m.tx,payload(),cfg);
  m.receipts[0].receivedAt=new Date(Date.now()-(POLICY.cooldownSeconds+1)*1000);
  assert.equal((await ingest(m.tx,payload(),cfg)).httpStatus,201);
  m.alerts[1].statusVerifikasi="DITOLAK";
  assert.equal((await ingest(m.tx,payload(),cfg)).httpStatus,201);
});
test("inactive/unknown camera, policy failure, and rate limit before writes",async()=>{
  const m=mock();m.state.inactive=true;await assert.rejects(ingest(m.tx,payload(),cfg),/CAMERA_INACTIVE/);
  m.state.inactive=false;m.state.missing=true;await assert.rejects(ingest(m.tx,payload(),cfg),/CAMERA_NOT_FOUND/);
  m.state.missing=false;await assert.rejects(ingest(m.tx,{...payload(),confidenceScore:.2},cfg),/BELOW_DETECTION_POLICY/);
  m.state.countOverride=120;await assert.rejects(ingest(m.tx,payload(),cfg),/CAMERA_RATE_LIMIT/);
  assert.equal(m.detections.length,0);
});
test("formal report links new alert, no new formal report during cooldown",async()=>{
  const m=mock(),formal={...cfg,formalReport:{pelaporId:"ai-system-pelapor",kategoriId:"kat-ai-indikasi"}};
  const r=await ingest(m.tx,payload(),formal),b=await ingest(m.tx,payload(),formal);
  assert.ok(r.body.laporanId);assert.equal(b.body.laporanId,r.body.laporanId);
  assert.equal(m.reports.length,1);assert.equal(m.reports[0].isAnonim,true);assert.equal(m.reports[0].status,"DITERIMA");
  assert.equal(m.notifications[0].laporanId,r.body.laporanId);
});
test("reject real reporter/non-neutral category and unknown recipient",async()=>{
  const formal={...cfg,formalReport:{pelaporId:"ai-system-pelapor",kategoriId:"kat-ai-indikasi"}};
  const a=mock();a.state.neutralCategory=false;await assert.rejects(ingest(a.tx,payload(),formal),/FORMAL_REPORT_MAPPING_INVALID/);
  const b=mock();b.state.systemActor=false;await assert.rejects(ingest(b.tx,payload(),formal),/FORMAL_REPORT_MAPPING_INVALID/);
  const c=mock();c.state.invalidRecipient=true;await assert.rejects(ingest(c.tx,payload(),cfg),/RECIPIENT_MAPPING_INVALID/);
  // Real Prisma transaction, not this fake, must roll back writes on these exceptions.
});
test("duplicate recipients deduplicated in configuration",()=>{
  assert.deepEqual(readConfig({AI_SATGAS_IDS:"s1, s1, s2"}).satgasIds,["s1","s2"]);
  assert.throws(()=>readConfig({}),/RECIPIENTS_NOT_CONFIGURED/);
});
