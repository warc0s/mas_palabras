"use server";

import { revalidatePath } from "next/cache";

import { redirectWithFlash } from "@/lib/flash";
import { getDictionary } from "@/lib/i18n";
import {
  createOrReactivateTag,
  createOrReactivateLanguage,
  deleteTag,
  deleteLanguage,
} from "@/lib/settings";
import type { DeleteSettingsOutcome } from "@/lib/settings";
import { settingsItemSchema } from "@/lib/validators";

export async function createLanguageAction(formData: FormData) {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  const parsed = settingsItemSchema.safeParse({
    name: formData.get("name"),
  });

  if (!parsed.success) {
    redirectWithFlash("/settings", "error", t.settingsEnterLanguage);
  }

  const result = await createOrReactivateLanguage(parsed.data.name);
  const message =
    result.outcome === "created"
      ? t.languageCreated(parsed.data.name)
      : result.outcome === "reactivated"
        ? t.languageReactivated(parsed.data.name)
        : t.languageExists(parsed.data.name);
  const type = result.outcome === "already_exists" ? "warning" : "success";

  revalidatePath("/settings");
  revalidatePath("/maspalabras");
  revalidatePath("/edit/[id]");
  redirectWithFlash("/settings", type, message);
}

export async function createTagAction(formData: FormData) {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  const parsed = settingsItemSchema.safeParse({
    name: formData.get("name"),
  });

  if (!parsed.success) {
    redirectWithFlash("/settings", "error", t.settingsEnterTag);
  }

  const result = await createOrReactivateTag(parsed.data.name);
  const message =
    result.outcome === "created"
      ? t.tagCreated(parsed.data.name)
      : result.outcome === "reactivated"
        ? t.tagReactivated(parsed.data.name)
        : t.tagExists(parsed.data.name);
  const type = result.outcome === "already_exists" ? "warning" : "success";

  revalidatePath("/settings");
  revalidatePath("/maspalabras");
  revalidatePath("/edit/[id]");
  redirectWithFlash("/settings", type, message);
}

export async function deleteLanguageAction(languageId: number) {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  let result: DeleteSettingsOutcome;
  try {
    result = await deleteLanguage(languageId);
  } catch {
    redirectWithFlash("/settings", "error", t.settingsLanguageNotDeleted);
  }

  const message =
    result.outcome === "deactivated"
      ? t.languageDeactivated(result.name, result.wordCount ?? 0)
      : t.languageDeleted(result.name);
  const type = result.outcome === "deactivated" ? "info" : "success";

  revalidatePath("/settings");
  redirectWithFlash("/settings", type, message);
}

export async function deleteTagAction(tagId: number) {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  let result: DeleteSettingsOutcome;
  try {
    result = await deleteTag(tagId);
  } catch {
    redirectWithFlash("/settings", "error", t.settingsTagNotDeleted);
  }

  const message =
    result.outcome === "deactivated"
      ? t.tagDeactivated(result.name, result.wordCount ?? 0)
      : t.tagDeleted(result.name);
  const type = result.outcome === "deactivated" ? "info" : "success";

  revalidatePath("/settings");
  redirectWithFlash("/settings", type, message);
}
