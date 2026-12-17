export type AlertSummary = {
  idIncident:string; statusVerifikasi:string;statusPengiriman:string;catatanVerifikasi:string|null;
  createdAt:string;laporanId:string|null;nomorKasus:string|null;jenisIsyarat:string;
  waktuDeteksi:string;confidence:number;kodeKamera:string;lokasi:string;observasiCount:number;
};
export type AlertListData={alerts:AlertSummary[];total:number;page:number;limit:number};
export type AlertDetailData={alert:AlertSummary;observations:{
  eventId:string;detectedAt:string;confidence:number|null;hand:"L"|"R"|null;
  personId:number|null;session:string|null;disposition:"CREATED"|"GROUPED";
}[];observationTotal:number;reviewedAt:string|null};
export type AiNotificationData={notifications:{
  idNotif:string;judul:string;pesan:string;isRead:boolean;createdAt:string;
  incidentAlertId:string|null;laporanId:string|null;
}[];unreadCount:number};
