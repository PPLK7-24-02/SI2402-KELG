import type { Filters, Recording } from "./contracts";
export type RecordingState = {
  filters: Filters; request: number; phase: "idle" | "loading" | "ready" | "error" | "invalid";
  items: Recording[]; selectedId: string | null;
};
export const initialRecordingState: RecordingState = { filters: { tanggal: "", mulai: "", akhir: "" }, request: 0, phase: "idle", items: [], selectedId: null };
export type RecordingAction =
  | { type: "filter"; field: keyof Filters; value: string }
  | { type: "search"; request: number }
  | { type: "invalid"; request: number }
  | { type: "loaded"; request: number; items: Recording[] }
  | { type: "failed"; request: number }
  | { type: "select"; id: string };
export function recordingReducer(state: RecordingState, action: RecordingAction): RecordingState {
  if (action.type === "filter") return { ...state, filters: { ...state.filters, [action.field]: action.value }, request: state.request + 1, phase: "idle", items: [], selectedId: null };
  if (action.type === "search" || action.type === "invalid") return { ...state, request: action.request, phase: action.type === "search" ? "loading" : "invalid", items: [], selectedId: null };
  if (action.type === "select") return state.phase === "ready" && state.items.some((item) => item.idRekaman === action.id) ? { ...state, selectedId: action.id } : state;
  if (action.request !== state.request || state.phase !== "loading") return state;
  if (action.type === "failed") return { ...state, phase: "error" };
  return { ...state, phase: "ready", items: action.items };
}
