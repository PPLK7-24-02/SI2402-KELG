import test from "node:test";
import assert from "node:assert/strict";
import { parseDetection, validatePolicy, authenticate, hashPayload } from "../lib/ai/contract";
import { parseReview,validateId } from "../lib/ai/review-policy";
const now = new Date().toISOString();
const base = {eventId:"d58d118e-c30d-4eb2-81e5-cfd5c9b26511",sessionId:"f58d118e-c30d-4eb2-81e5-cfd5c9b26511",
 cctvId:"cctv-001",jenisIsyarat:"SIBI_B",eventType:"POTENTIAL_SIBI_B_REVIEW",
 confidenceScore:.93,detectedAt:now,timeSeconds:4,personId:1,hand:"R",sourceType:"live",verified:false,
 method:"v4_async_pose_wrist_geometry_temporal",snapshotUrl:null,evidence:{samples:3,positiveSamples:3,spanSeconds:.85}};
test("valid payload, deterministic hash",()=>{const p=parseDetection(base);validatePolicy(p);assert.equal(hashPayload(p),hashPayload(parseDetection({...base})));});
test("reject invalid payload and source",()=>{for(const input of [{...base,sourceType:"video"},{...base,confidenceScore:1.1},{...base,verified:true},{...base,snapshotUrl:"https://bad.invalid"}])assert.throws(()=>parseDetection(input),/INVALID_PAYLOAD/);});
test("below threshold / weak evidence",()=>{for(const input of [{...base,confidenceScore:.76},{...base,evidence:{samples:3,positiveSamples:2,spanSeconds:.85}},{...base,evidence:{samples:3,positiveSamples:3,spanSeconds:.4}}])assert.throws(()=>validatePolicy(parseDetection(input)),/BELOW_DETECTION_POLICY/);});
test("stale rejected",()=>assert.throws(()=>validatePolicy(parseDetection({...base,detectedAt:"2020-01-01T00:00:00.000Z"})),/STALE_OR_FUTURE_EVENT/));
test("camera-bound authentication",()=>{const keys=JSON.stringify({"cctv-001":"a".repeat(64)});authenticate("Bearer "+"a".repeat(64),"cctv-001",keys);assert.throws(()=>authenticate("Bearer "+"a".repeat(64),"cctv-002",keys),/UNAUTHORIZED/);assert.throws(()=>authenticate("Bearer "+"b".repeat(64),"cctv-001",keys),/UNAUTHORIZED/);});
test("manual review requires valid decision and nonempty note",()=>{assert.deepEqual(parseReview({statusVerifikasi:"DITOLAK",catatan:"  Gesture tidak cocok  "}),{statusVerifikasi:"DITOLAK",catatan:"Gesture tidak cocok"});assert.throws(()=>parseReview({statusVerifikasi:"PENDING",catatan:"x"}),/INVALID_REVIEW/);assert.throws(()=>parseReview({statusVerifikasi:"TERVERIFIKASI",catatan:"  "}),/INVALID_REVIEW/);assert.throws(()=>validateId("../x"),/INVALID_ID/);});
