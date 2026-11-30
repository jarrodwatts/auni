"use client";

import type { ThreadFailure } from "@/components/app/thread-failure";
import { BoxFailureNotice } from "@/components/app/thread-failure-notice";
import { QuestionPicker } from "@/components/conversation/question-picker";
import type { AuniQuestion } from "@/lib/conversation";

/**
 * What the reply box leads with: words the owner just sent that didn't, or may not have, reached
 * Auni, over Auni's open question. Both at once: an answer to the question that never reached
 * Auni takes its bubble back, so the question is open again. The box says why the answer is back
 * in it, and the question stays to be answered again, otherwise, or closed.
 */
export function BoxLead({
  failure,
  question,
  onRetry,
  onCloseQuestion,
}: {
  readonly failure: ThreadFailure | null;
  readonly question: AuniQuestion | null;
  readonly onRetry: () => void;
  readonly onCloseQuestion: (question: AuniQuestion) => void;
}) {
  return (
    <>
      {failure ? <BoxFailureNotice failure={failure} onRetry={onRetry} /> : null}
      {question ? (
        <QuestionPicker
          key={question.id}
          question={question}
          onClose={() => onCloseQuestion(question)}
        />
      ) : null}
    </>
  );
}
