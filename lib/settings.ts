import { prisma } from "@/lib/prisma";

export type CreateSettingsOutcome = {
  outcome: "created" | "reactivated" | "already_exists";
};

export type DeleteSettingsOutcome = {
  outcome: "deactivated" | "deleted";
  name: string;
  wordCount?: number;
};

export async function getActiveLanguages() {
  return prisma.language.findMany({
    where: { active: true },
    orderBy: { language: "asc" },
  });
}

export async function getActiveTags() {
  return prisma.tag.findMany({
    where: { active: true },
    orderBy: { tag: "asc" },
  });
}

export async function createOrReactivateLanguage(name: string): Promise<CreateSettingsOutcome> {
  const existing = await prisma.language.findUnique({
    where: { language: name },
  });

  if (existing) {
    if (!existing.active) {
      await prisma.language.update({
        where: { id: existing.id },
        data: { active: true },
      });
      return { outcome: "reactivated" };
    }
    return { outcome: "already_exists" };
  }

  await prisma.language.create({
    data: { language: name, active: true },
  });
  return { outcome: "created" };
}

export async function createOrReactivateTag(name: string): Promise<CreateSettingsOutcome> {
  const existing = await prisma.tag.findUnique({
    where: { tag: name },
  });

  if (existing) {
    if (!existing.active) {
      await prisma.tag.update({
        where: { id: existing.id },
        data: { active: true },
      });
      return { outcome: "reactivated" };
    }
    return { outcome: "already_exists" };
  }

  await prisma.tag.create({
    data: { tag: name, active: true },
  });
  return { outcome: "created" };
}

export async function deleteLanguage(languageId: number): Promise<DeleteSettingsOutcome> {
  const language = await prisma.language.findUnique({
    where: { id: languageId },
  });

  if (!language) {
    throw new Error("language_not_found");
  }

  const wordCount = await prisma.word.count({
    where: { languageId },
  });

  if (wordCount > 0) {
    await prisma.language.update({
      where: { id: languageId },
      data: { active: false },
    });
    return { outcome: "deactivated", name: language.language, wordCount };
  }

  await prisma.language.delete({
    where: { id: languageId },
  });
  return { outcome: "deleted", name: language.language };
}

export async function deleteTag(tagId: number): Promise<DeleteSettingsOutcome> {
  const tag = await prisma.tag.findUnique({
    where: { id: tagId },
  });

  if (!tag) {
    throw new Error("tag_not_found");
  }

  const wordCount = await prisma.word.count({
    where: { tagId },
  });

  if (wordCount > 0) {
    await prisma.tag.update({
      where: { id: tagId },
      data: { active: false },
    });
    return { outcome: "deactivated", name: tag.tag, wordCount };
  }

  await prisma.tag.delete({
    where: { id: tagId },
  });
  return { outcome: "deleted", name: tag.tag };
}
