import { NextResponse } from "next/server";

import { buildFlashUrl } from "@/lib/flash";
import { getDictionary } from "@/lib/i18n";
import { endActiveQuiz } from "@/lib/quiz";

export async function GET(request: Request) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site" || fetchSite === "same-site") {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const dictionary = await getDictionary();
  const hadActive = await endActiveQuiz();
  const message = hadActive ? dictionary.feedback.quizEnded : dictionary.feedback.quizNoActive;
  return NextResponse.redirect(new URL(buildFlashUrl("/quiz", "info", message), request.url));
}
