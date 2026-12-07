"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import SatgasFrame from "../../../components/SatgasFrame";
import type { AuditActivityItem } from "../audit-constants";
import { getStatusLabel } from "../constants";
import type {
  DetailKasusDTO,
  RiwayatStatusDTO,
  SatgasActorInfo,
  StatusLaporanValue,
} from "./types";
import AuditTrailTimeline from "./AuditTrailTimeline";
import DetailHeaderRingkasan from "./DetailHeaderRingkasan";
import InformasiLaporanCard from "./InformasiLaporanCard";
import BuktiPendukungCard from "./BuktiPendukungCard";
import StatusUpdateForm from "./StatusUpdateForm";
import StatusHistoryPanel from "./StatusHistoryPanel";

interface DetailLaporanClientProps {
  kasus: DetailKasusDTO;
  satgas: SatgasActorInfo;
  auditActivities?: AuditActivityItem[];
  auditLoadError?: boolean;
}

interface UpdateStatusApiResponse {
  success: boolean;
  message?: string;
  data?: {
    status: StatusLaporanValue;
    updatedAt: string;
    riwayatEntry: RiwayatStatusDTO;
  };
}

export default function DetailLaporanClient({
  kasus,
  satgas,
  auditActivities = [],
  auditLoadError = false,
}: DetailLaporanClientProps) {
  const router = useRouter();
  const [currentStatus, setCurrentStatus] = useState<StatusLaporanValue>(kasus.status);
  const [currentUpdatedAt, setCurrentUpdatedAt] = useState<string>(kasus.updatedAt);
  const [riwayatStatus, setRiwayatStatus] = useState<RiwayatStatusDTO[]>(
    kasus.riwayatStatus
  );
  const [auditList, setAuditList] = useState<AuditActivityItem[]>(auditActivities);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleStatusUpdate(
    statusBaru: StatusLaporanValue,
    catatan: string
  ) {
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = await fetch(
        `/satgas-ppks/daftar-laporan/${encodeURIComponent(kasus.idLaporan)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            statusBaru,
            catatan: catatan || null,
          }),
        }
      );

      const payload = (await response.json()) as UpdateStatusApiResponse;

      if (!response.ok || !payload.success || !payload.data) {
        setErrorMessage(
          payload.message ?? "Gagal memperbarui status laporan. Silakan coba lagi."
        );
        return;
      }

      setCurrentStatus(payload.data.status);
      setCurrentUpdatedAt(payload.data.updatedAt);
      setRiwayatStatus((prev) => [payload.data!.riwayatEntry, ...prev]);

      const entry = payload.data.riwayatEntry;
      const newAuditItem: AuditActivityItem = {
        idAktivitas: `riwayat-${entry.idRiwayat}`,
        kategori: "PERUBAHAN_STATUS",
        jenisAktivitas: entry.jenisAktivitas,
        ringkasan:
          entry.statusLama && entry.statusBaru
            ? `Status kasus berubah dari ${getStatusLabel(entry.statusLama)} menjadi ${getStatusLabel(entry.statusBaru)}.`
            : `Status kasus ditetapkan menjadi ${getStatusLabel(payload.data.status)}.`,
        catatan: entry.catatan,
        timestamp: entry.createdAt,
        pelaku: {
          id: entry.satgasId,
          nama: entry.satgasNama,
          role: "SATGAS",
        },
        sumber: "RIWAYAT_PENANGANAN",
        immutable: true,
      };
      setAuditList((prev) => [newAuditItem, ...prev]);

      setSuccessMessage(
        payload.message ?? "Status laporan dan riwayat perubahan berhasil disimpan."
      );
      router.refresh();
    } catch {
      setErrorMessage(
        "Tidak dapat terhubung ke server untuk menyimpan pembaruan status."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SatgasFrame
      satgas={{ name: satgas.name, initials: satgas.initials }}
      jejak={[
        { label: "Manajemen Laporan", href: "/satgas-ppks/daftar-laporan" },
        { label: "Detail Kasus" },
      ]}
      judul="Detail Kasus"
    >
      <div className="space-y-6">
        <DetailHeaderRingkasan kasus={kasus} currentStatus={currentStatus} />

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6">
            <InformasiLaporanCard kasus={kasus} />

            <BuktiPendukungCard
              buktiLaporan={kasus.buktiLaporan}
              buktiCCTV={kasus.buktiCCTV}
            />

            <StatusUpdateForm
              currentStatus={currentStatus}
              isSubmitting={isSubmitting}
              errorMessage={errorMessage}
              successMessage={successMessage}
              onSubmit={handleStatusUpdate}
            />
          </div>

          <StatusHistoryPanel
            currentStatus={currentStatus}
            updatedAt={currentUpdatedAt}
            createdAt={kasus.createdAt}
            riwayatStatus={riwayatStatus}
          />
        </div>

        <AuditTrailTimeline activities={auditList} loadError={auditLoadError} />
      </div>
    </SatgasFrame>
  );
}
