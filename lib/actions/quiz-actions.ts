"use server";

import { revalidatePath } from "next/cache";

import { redirectWithFlash } from "@/lib/flash";
import { getDictionary } from "@/lib/i18n";
import {
  endActiveQuiz,
  getActiveQuizSession,
  skipQuizAnswer,
  startQuizSession,
  submitQuizAnswer,
} from "@/lib/quiz";
import type { QuizSkipOutcome, QuizSubmitOutcome } from "@/lib/quiz";
import { quizAnswerSchema, quizConfigSchema, quizSkipSchema } from "@/lib/validators";

function isErrorCode(error: unknown, code: string): boolean {
  return error instanceof Error && error.message === code;
}

export async function startQuizAction(formData: FormData) {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  const parsed = quizConfigSchema.safeParse({
    languageId: formData.get("languageId"),
    tagId: formData.get("tagId"),
    quizType: formData.get("quizType"),
    onlyDifficult: formData.get("onlyDifficult"),
  });

  if (!parsed.success) {
    redirectWithFlash("/quiz", "error", t.quizReviewConfig);
  }

  const result = await startQuizSession(parsed.data);
  if (!result) {
    redirectWithFlash("/quiz", "warning", t.quizNoWords);
  }

  redirectWithFlash("/quiz_question", "info", t.quizStarted(result.poolSize));
}

export async function submitQuizAnswerAction(formData: FormData) {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  const parsed = quizAnswerSchema.safeParse({
    answer: formData.get("answer"),
    wordId: formData.get("wordId"),
    sessionId: formData.get("sessionId"),
  });

  if (!parsed.success) {
    redirectWithFlash("/quiz_question", "error", t.quizNeedAnswer);
  }

  let result: QuizSubmitOutcome;
  try {
    result = await submitQuizAnswer(parsed.data);
  } catch (error) {
    await redirectToQuizOnError(error);
    return;
  }

  revalidatePath("/");
  revalidatePath("/verpalabras");

  if (result.status === "finished") {
    redirectWithFlash(
      "/quiz",
      "success",
      t.quizFinished(result.correct, result.total, result.accuracy),
    );
  }

  const message = result.isCorrect ? t.quizCorrect : t.quizIncorrect(result.correctAnswer);
  redirectWithFlash("/quiz_question", result.isCorrect ? "success" : "error", message);
}

export async function skipQuizAnswerAction(formData: FormData) {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  const parsed = quizSkipSchema.safeParse({
    wordId: formData.get("wordId"),
    sessionId: formData.get("sessionId"),
  });

  if (!parsed.success) {
    redirectWithFlash("/quiz_question", "error", t.quizSkipFailed);
  }

  let result: QuizSkipOutcome;
  try {
    result = await skipQuizAnswer(parsed.data);
  } catch (error) {
    await redirectToQuizOnError(error);
    return;
  }

  revalidatePath("/");
  revalidatePath("/verpalabras");

  if (result.status === "finished") {
    redirectWithFlash(
      "/quiz",
      "success",
      t.quizFinished(result.correct, result.total, result.accuracy),
    );
  }

  redirectWithFlash("/quiz_question", "info", t.quizSkipped);
}

async function redirectToQuizOnError(error: unknown): Promise<void> {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  if (isErrorCode(error, "quiz_question_invalid")) {
    const active = await getActiveQuizSession();
    if (active && !active.isCompleted) {
      redirectWithFlash("/quiz_question", "info", t.quizAlreadyAnswered);
    }
    redirectWithFlash("/quiz", "warning", t.quizSessionEnded);
  }

  if (isErrorCode(error, "quiz_session_invalid")) {
    redirectWithFlash("/quiz", "warning", t.quizSessionExpired);
  }

  console.error("quiz action failed", { error });
  redirectWithFlash("/quiz", "error", t.quizAnswerFailed);
}

export async function endQuizAction() {
  const dictionary = await getDictionary();
  const t = dictionary.feedback;

  const hadActive = await endActiveQuiz();
  redirectWithFlash("/quiz", "info", hadActive ? t.quizEnded : t.quizNoActive);
}
