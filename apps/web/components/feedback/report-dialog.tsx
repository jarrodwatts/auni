"use client";

import { feedbackBlankUrl, type Feedback } from "@auni/shared";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  SheetClose,
  focusDialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { readReport, type ReportAbout } from "@/lib/data/feedback";

import { FeedbackActions, FeedbackPosted, useFeedbackDraft } from "./feedback-body";

/**
 * A problem the owner reports themselves, from a move that failed or from an app's sheet, drawn
 * as Settings is, so the two read as Auni's one panel: on a computer 440px wide with its top edge
 * 48px from the window's top; on a phone up from the bottom edge. Settings' bar (its title in the
 * middle, a plain ink cross at its end), then what the issue is about as a hero (its logo over
 * its name), and Draft issue on GitHub the whole width of its foot, with Copy report as quiet
 * words under it. Core says what it would post from its own records; what happened is theirs to
 * say on GitHub's form, which opens with the rest filled in. Health's Report a problem, about
 * Auni itself, is the same body as a pane of Settings (`ReportPane`).
 *
 *   +-------------------------------------+
 *   |          Report a problem         x |
 *   |               (logo)                |
 *   |               The app               |
 *   |  [ (gh)  Draft issue on GitHub    ] |
 *   |             Copy report             |
 *   +-------------------------------------+
 */
export function ReportDialog({
  about,
  onOpenChange,
}: {
  /** What it is about; null while the dialog is closed. */
  readonly about: ReportAbout | null;
  readonly onOpenChange: (open: boolean) => void;
}) {
  // It opens from its link, not from a trigger, so it keeps what had focus (the button that
  // opened it) and hands focus back there as it closes: else a keyboard user loses their place.
  const [opener, setOpener] = useState<Element | null>(null);
  const [wasOpen, setWasOpen] = useState(false);
  if ((about !== null) !== wasOpen) {
    setWasOpen(about !== null);
    if (about !== null) setOpener(document.activeElement);
  }
  return (
    <Dialog open={about !== null} onOpenChange={onOpenChange}>
      <DialogContent
        sheetOnPhone
        showCloseButton={false}
        className="flex w-[calc(100vw-32px)] flex-col gap-0 p-0 sm:top-12 sm:max-w-[440px] sm:translate-y-0 sm:p-0 max-sm:p-0"
        // Its title first, so no ring shows on a control the owner hasn't reached yet.
        onOpenAutoFocus={focusDialogTitle}
        onCloseAutoFocus={(event) => {
          if (!(opener instanceof HTMLElement) || !opener.isConnected) return;
          event.preventDefault();
          opener.focus();
        }}
        aria-describedby={undefined}
      >
        {/* Core's heading names what it is about ("Report a problem with" an app); the hero
            under it says so already, so the sheet's says only what it is. */}
        <header className="grid h-14 flex-none grid-cols-[48px_minmax(0,1fr)_48px] items-center px-2 sm:h-16 sm:px-3">
          <span />
          <DialogTitle className="truncate text-center text-heading">Report a problem</DialogTitle>
          <DialogClose asChild>
            <SheetClose
              variant="ghost"
              size="icon"
              className="justify-self-end text-ink [&_svg]:size-5"
            />
          </DialogClose>
        </header>
        <div className="min-h-0 overflow-y-auto px-5 pt-1 pb-5 sm:px-6 sm:pb-6">
          {about !== null ? <ReportBody about={about} /> : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Report a problem with Auni itself, as Health opens it: Settings' pane, back to Health. */
export function ReportPane() {
  return <ReportBody about="auni" />;
}

/**
 * What the report is about and the ways to post it, once core has put it together: its hero and
 * the two actions; while it does, their shapes; and if it can't, a blank issue to write instead.
 */
function ReportBody({ about }: { readonly about: ReportAbout }) {
  const report = useQuery({
    queryKey: ["report", about],
    queryFn: ({ signal }) => readReport(about, signal),
    // What a move recorded can change while the dialog is closed (a retry), so it is read each time.
    gcTime: 0,
  });
  if (report.data) return <Report feedback={report.data} />;
  if (report.isError)
    return (
      <div className="flex flex-col gap-6" data-testid="report-dialog">
        <p role="alert" className="pt-2 text-center text-body text-ink-2 sm:text-ui">
          Couldn&apos;t put it together. Nothing was sent.
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="secondary" size="lg" asChild>
            <a href={feedbackBlankUrl("bug")} target="_blank" rel="noreferrer">
              Write it
              <ArrowUpRight aria-hidden />
            </a>
          </Button>
          <Button size="lg" disabled={report.isFetching} onClick={() => void report.refetch()}>
            {report.isFetching ? "Trying again" : "Try again"}
          </Button>
        </div>
      </div>
    );
  return (
    <div className="flex flex-col gap-6" data-testid="report-dialog">
      <div
        role="status"
        aria-label="Putting the report together"
        className="flex flex-col items-center gap-3 pt-2"
      >
        <Skeleton className="size-12 rounded-field" />
        <Skeleton className="h-7 w-24" />
      </div>
      <Button size="lg" disabled className="w-full">
        Draft issue on GitHub
      </Button>
    </div>
  );
}

function Report({ feedback }: { readonly feedback: Feedback }) {
  const draft = useFeedbackDraft(feedback);
  return (
    <div className="flex flex-col gap-6" data-testid="report-dialog">
      <FeedbackPosted draft={draft} centred />
      <FeedbackActions draft={draft} size="lg" stacked />
    </div>
  );
}
