import prisma from "@/lib/prisma";

export type EducationMaterial = {
  id: string;
  number: string;
  category: string;
  title: string;
  description: string;
  content: string;
  mediaUrl: string | null;
  icon: "search" | "shield" | "user" | "alert" | "document";
  accent: "blue" | "violet" | "cyan" | "orange" | "green";
};

function plainText(value: string): string {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function categoryPresentation(category: string) {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes("pemahaman")) {
    return { icon: "search" as const, accent: "blue" as const };
  }
  if (normalized.includes("pencegah")) {
    return { icon: "shield" as const, accent: "violet" as const };
  }
  if (normalized.includes("hak")) {
    return { icon: "user" as const, accent: "cyan" as const };
  }
  if (normalized.includes("tindakan")) {
    return { icon: "alert" as const, accent: "orange" as const };
  }
  return { icon: "document" as const, accent: "green" as const };
}

export async function getPublishedEducationMaterials(): Promise<EducationMaterial[]> {
  const contents = await prisma.kontenEdukasi.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { updatedAt: "desc" },
    select: {
      idEdukasi: true,
      judul: true,
      kategori: true,
      isi: true,
      mediaUrl: true,
    },
  });

  return contents.map((content, index) => {
    const presentation = categoryPresentation(content.kategori);
    const description = plainText(content.isi);

    return {
      id: content.idEdukasi,
      number: String(index + 1).padStart(2, "0"),
      category: content.kategori.toUpperCase(),
      title: content.judul,
      description:
        description.length > 170
          ? `${description.slice(0, 167).trimEnd()}...`
          : description,
      content: content.isi,
      mediaUrl: content.mediaUrl,
      ...presentation,
    };
  });
}

export async function getPublishedEducationMaterial(
  id: string
): Promise<EducationMaterial | null> {
  const content = await prisma.kontenEdukasi.findFirst({
    where: { idEdukasi: id, status: "PUBLISHED" },
    select: {
      idEdukasi: true,
      judul: true,
      kategori: true,
      isi: true,
      mediaUrl: true,
    },
  });

  if (!content) return null;

  const presentation = categoryPresentation(content.kategori);
  const description = plainText(content.isi);
  return {
    id: content.idEdukasi,
    number: "01",
    category: content.kategori.toUpperCase(),
    title: content.judul,
    description:
      description.length > 170
        ? `${description.slice(0, 167).trimEnd()}...`
        : description,
    content: content.isi,
    mediaUrl: content.mediaUrl,
    ...presentation,
  };
}