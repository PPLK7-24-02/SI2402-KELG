import type { StatusLaporanValue, TingkatUrgensiValue } from "./types";
import { STATUS_CONFIG, URGENSI_CONFIG } from "../constants";
import { CheckCircle, ClipboardCheck, Clock, XCircle } from "./icons";

function statusIcon(status: StatusLaporanValue) {
  switch (status) {
    case "DITERIMA":
      return <Clock size={13} />;
    case "DIVERIFIKASI":
      return <CheckCircle size={13} />;
    case "DITANGANI":
      return <ClipboardCheck size={13} />;
    case "SELESAI":
      return <CheckCircle size={13} />;
    case "TIDAK_VALID":
      return <XCircle size={13} />;
  }
}

export function StatusBadge({ status }: { status: StatusLaporanValue | string }) {
  const cfg =
    status in STATUS_CONFIG
      ? STATUS_CONFIG[status as StatusLaporanValue]
      : {
          label: status,
          color: "text-gray-600",
          bg: "bg-gray-100 border-gray-200",
          dot: "bg-gray-500",
        };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${cfg.color} ${cfg.bg}`}
    >
      {status in STATUS_CONFIG ? statusIcon(status as StatusLaporanValue) : null}
      {cfg.label}
    </span>
  );
}

export function UrgensiDot({ urgensi }: { urgensi: TingkatUrgensiValue | string }) {
  const cfg =
    urgensi in URGENSI_CONFIG
      ? URGENSI_CONFIG[urgensi as TingkatUrgensiValue]
      : {
          label: urgensi,
          color: "text-gray-500",
          dot: "bg-gray-400",
        };

  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${cfg.color}`}>
      <span className={`h-2 w-2 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}
