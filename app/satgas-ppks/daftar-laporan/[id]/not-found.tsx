import Link from "next/link";
import SatgasFrame from "../../components/SatgasFrame";
import { ChevronLeft, FileText } from "./components/icons";

export default function DetailLaporanNotFound() {
  return (
    <SatgasFrame
      satgas={null}
      jejak={[
        { label: "Manajemen Laporan", href: "/satgas-ppks/daftar-laporan" },
        { label: "Tidak Ditemukan" },
      ]}
      judul="Kasus Tidak Ditemukan"
    >
      <div className="mx-auto max-w-lg rounded-2xl border border-[#e5edf2] bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f5f9] text-[#64748b]">
          <FileText className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-[#193652]">
          Laporan kasus tidak ditemukan
        </h1>
        <p className="mt-1.5 text-sm text-[#71839c]">
          ID laporan tidak tersedia atau telah dihapus dari sistem SAFE SPACE.
        </p>
        <Link
          href="/satgas-ppks/daftar-laporan"
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#107b73] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0d655e]"
        >
          <ChevronLeft className="h-4 w-4" />
          Kembali ke Manajemen Laporan
        </Link>
      </div>
    </SatgasFrame>
  );
}
