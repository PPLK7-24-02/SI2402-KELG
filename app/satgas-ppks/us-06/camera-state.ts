import type { CameraResult } from "./contracts";

export type CameraState = {
  caseId: string;
  generation: number;
  phase: "idle" | "loading" | "ready" | "error";
  data: CameraResult | null;
  selectedId: string | null;
};
export type CameraAction =
  | { type: "case"; id: string }
  | { type: "retry" }
  | { type: "loaded"; caseId: string; generation: number; data: CameraResult }
  | { type: "failed"; caseId: string; generation: number }
  | { type: "choose"; id: string };

export const initialCameraState: CameraState = {
  caseId: "", generation: 0, phase: "idle", data: null, selectedId: null,
};

export function cameraReducer(state: CameraState, action: CameraAction): CameraState {
  if (action.type === "case") {
    return {
      caseId: action.id, generation: state.generation + 1,
      phase: action.id ? "loading" : "idle", data: null, selectedId: null,
    };
  }
  if (action.type === "retry") {
    if (!state.caseId) return state;
    return { ...state, generation: state.generation + 1, phase: "loading", data: null, selectedId: null };
  }
  if (action.type === "choose") {
    if (state.phase !== "ready" || state.data?.mapping !== "MAPPED" ||
      !state.data.cameras.some((camera) => camera.idCCTV === action.id)) return state;
    return { ...state, selectedId: action.id };
  }
  // Both the case and generation must match, including A -> B -> A and retries.
  if (action.caseId !== state.caseId || action.generation !== state.generation || state.phase !== "loading") return state;
  if (action.type === "failed") return { ...state, phase: "error" };
  if (action.data.laporan.idLaporan !== state.caseId) return { ...state, phase: "error" };
  return { ...state, phase: "ready", data: action.data };
}
