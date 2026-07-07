"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { redirectWithFlash } from "@/lib/flash";
import { getDictionary } from "@/lib/i18n";
import type { Dictionary } from "@/lib/i18n";
import { processImport } from "@/lib/import-export";
import type { ImportResult } from "@/lib/types";
import { createWord, updateWord, deleteWord, bulkDeleteWords } from "@/lib/words";
import { wordSchema } from "@/lib/validators";

// Hard cap on the bytes we read into memory for import. The browser-reported
// file.size is untrusted; file.slice() reads at most this many bytes from the
// actual blob, so JSON.parse can never receive unbounded input.
const IMPORT_MAX_BYTES = 10 * 1024 * 1024;

export async function createWordAction(formData: FormData) {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  const parsed = wordSchema.safeParse({
    englishWord: formData.get("englishWord"),
    translation: formData.get("translation"),
    explanation: formData.get("explanation"),
    languageId: formData.get("languageId"),
    tagId: formData.get("tagId"),
  });

  if (!parsed.success) {
    redirectWithFlash("/maspalabras", "error", t.reviewFields);
  }

  try {
    await createWord(parsed.data);
  } catch (error) {
    redirectWithFlash("/maspalabras", "error", mapWordError(t, error));
  }

  revalidatePath("/");
  revalidatePath("/verpalabras");
  revalidatePath("/maspalabras");
  redirectWithFlash("/verpalabras", "success", t.wordAdded);
}

export async function updateWordAction(formData: FormData) {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  const wordId = Number(formData.get("wordId"));
  const parsed = wordSchema.safeParse({
    englishWord: formData.get("englishWord"),
    translation: formData.get("translation"),
    explanation: formData.get("explanation"),
    languageId: formData.get("languageId"),
    tagId: formData.get("tagId"),
  });

  if (!Number.isInteger(wordId) || !parsed.success) {
    redirectWithFlash("/verpalabras", "error", t.wordNotUpdated);
  }

  try {
    await updateWord(wordId, parsed.data);
  } catch (error) {
    redirectWithFlash(`/edit/${wordId}`, "error", mapWordError(t, error));
  }

  revalidatePath("/");
  revalidatePath("/verpalabras");
  revalidatePath(`/edit/${wordId}`);
  redirectWithFlash("/verpalabras", "success", t.wordUpdated);
}

export async function deleteWordAction(wordId: number) {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  try {
    await deleteWord(wordId);
  } catch {
    redirectWithFlash("/verpalabras", "error", t.wordNotDeleted);
  }

  revalidatePath("/");
  revalidatePath("/verpalabras");
  redirectWithFlash("/verpalabras", "success", t.wordDeleted);
}

const bulkDeleteSchema = z.array(z.number().int().positive());

export async function bulkDeleteWordsAction(wordIds: number[]) {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  const parsed = bulkDeleteSchema.safeParse(wordIds);
  if (!parsed.success) {
    redirectWithFlash("/verpalabras", "error", t.selectionInvalid);
  }

  const validIds = parsed.data;
  if (validIds.length === 0) {
    redirectWithFlash("/verpalabras", "warning", t.noneSelected);
  }

  const deleted = await bulkDeleteWords(validIds);
  revalidatePath("/");
  revalidatePath("/verpalabras");
  redirectWithFlash("/verpalabras", "success", t.bulkDeleted(deleted));
}

export async function importWordsAction(formData: FormData) {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  const file = formData.get("file");
  const overwriteDuplicates = formData.get("overwriteDuplicates");
  const createMissing = formData.get("createMissing");

  if (!(file instanceof File) || file.size === 0) {
    redirectWithFlash("/import_words", "error", t.importSelectFile);
  }

  // file.slice reads at most IMPORT_MAX_BYTES + 1 from the actual blob. If the
  // file is larger, the decoded text length exceeds IMPORT_MAX_BYTES and we
  // reject before JSON.parse. This bounds memory regardless of file.size.
  const text = await file.slice(0, IMPORT_MAX_BYTES + 1).text();
  if (text.length > IMPORT_MAX_BYTES) {
    redirectWithFlash("/import_words", "error", t.importFileTooLarge);
  }

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    redirectWithFlash("/import_words", "error", t.importInvalidJson);
  }

  let result: ImportResult;
  try {
    result = await processImport(
      data,
      overwriteDuplicates === "update" ? "update" : "skip",
      createMissing === "skip" ? "skip" : "create",
    );
  } catch {
    redirectWithFlash("/import_words", "error", t.importNotProcessed);
  }

  revalidatePath("/");
  revalidatePath("/verpalabras");
  revalidatePath("/settings");
  redirectWithFlash(
    "/verpalabras",
    "success",
    t.importCompleted(result.success, result.skipped, result.errors),
  );
}

function mapWordError(t: Dictionary["feedback"], error: unknown): string {
  if (!(error instanceof Error)) {
    return t.errUnexpected;
  }

  switch (error.message) {
    case "duplicate_word":
      return t.errDuplicate;
    case "language_not_found":
      return t.errLanguageMissing;
    case "tag_not_found":
      return t.errTagMissing;
    case "word_not_found":
      return t.errWordMissing;
    default:
      return t.errUnexpected;
  }
}
