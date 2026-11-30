"use client";

import { useCallback, useRef } from "react";

import { TakeHero } from "@/components/app/conversation-welcome";
import { StartingPoints } from "@/components/app/starting-points";
import { WelcomeComposer } from "@/components/app/welcome-composer";
import {
  InteractiveMascot,
  type InteractiveMascotHandle,
  type MascotReadingTarget,
} from "@/components/brand/interactive-mascot";
import { useMe } from "@/components/personalization/use-me";
import { useBrains } from "@/lib/data/brains";

import { nothingThinks } from "./first-run";
import { PickYourAi } from "./pick-your-ai";
import { whereAuniRuns } from "./where";

/**
 * First run: the owner's first take, asked straight away, as a new take is, with Auni over the
 * question reading along as they type. Only an AI that can't think yet stops it, and then only
 * until one can (PickYourAi). Under the box, where Auni runs and the wallet the take comes with
 * (or one the owner brings first); the AI that will answer is the box's own chip. Core makes the
 * wallet with the take's chat. Remote access, signals and the rest are Settings', for later.
 */
export function FirstTake() {
  const brains = useBrains();
  const { reach } = useMe();
  // Nothing until the brains are read, so the question never shows and then gives way to
  // Pick your AI. Brains that can't be read leave the question: the take's chat says why.
  if (brains.isPending) return <section className="h-full bg-background" />;
  if (brains.data && (nothingThinks(brains.data) || brains.data.blocked))
    return <PickYourAi brains={brains.data} machine={whereAuniRuns(reach)} />;
  return <Question />;
}

function Question() {
  const mascot = useRef<InteractiveMascotHandle>(null);
  const trackCaret = useCallback((target: MascotReadingTarget) => {
    mascot.current?.trackCaret(target);
  }, []);
  return (
    <TakeHero
      title="What's a take you have?"
      above={<InteractiveMascot ref={mascot} size={48} className="mb-3 size-12" />}
      below={<StartingPoints />}
    >
      <WelcomeComposer firstRun onCaretActivity={trackCaret} />
    </TakeHero>
  );
}
