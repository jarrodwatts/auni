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
  DialogFooter,
  DialogTitle,
  SheetClose,
  focusDialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { readReport, type ReportAbout } from "@/lib/data/feedback";

import { FeedbackActions, FeedbackPosted, useFeedbackDraft } from "./feedback-body";

/**
 * A problem the owner reports themselves, from a move that failed or from an app's sheet, as one
 * Halo sheet drawn as Settings is: on a computer its top edge 48px from the window's top, not
 * floating in the middle; on a phone up from the bottom edge. Settings' bar (its title in the
 * middle, the round close at its end, as every Halo sheet's), then the issue
 * as GitHub will show it, in a small wash preview led by the app's logo, and Review on GitHub
 * the whole width of its foot, with Copy report as quiet words under it. Core says what it would
 * post from its own records; what happened is theirs to say on GitHub's form, which opens with
 * the rest filled in.
 *
 *   +-------------------------------------+
 *   |          Report a problem       (x) |
 *   |  [ (logo) The app           0.3.0 ] |
 *   |  [ (gh)  Review on GitHub         ] |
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
  const report = useQuery({
    queryKey: ["report", about],
    queryFn: ({ signal }) => readReport(about!, signal),
    enabled: about !== null,
    // What a move recorded can change while the dialog is closed (a retry), so it is read each time.
    gcTime: 0,
  });
  return (
    <Dialog open={about !== null} onOpenChange={onOpenChange}>
      <DialogContent
        sheetOnPhone
        showCloseButton={false}
        className="flex flex-col gap-0 p-0 sm:top-12 sm:max-w-[440px] sm:translate-y-0 sm:p-0 max-sm:p-0"
        // Its title first, so no ring shows on a control the owner hasn't reached yet.
        onOpenAutoFocus={focusDialogTitle}
        onCloseAutoFocus={(event) => {
          if (!(opener instanceof HTMLElement) || !opener.isConnected) return;
          event.preventDefault();
          opener.focus();
        }}
        aria-describedby={undefined}
      >
        {/* Core's heading names what it is about ("Report a problem with" an app); the preview
            under it says so already, so the sheet's says only what it is. */}
        <header className="grid h-14 flex-none grid-cols-[48px_minmax(0,1fr)_48px] items-center px-2 sm:h-16 sm:px-3">
          <span />
          <DialogTitle className="truncate text-center text-heading">Report a problem</DialogTitle>
          <DialogClose asChild>
            <SheetClose className="justify-self-end" />
          </DialogClose>
        </header>
        {/* The foot pads itself to the sheet's edge (DialogFooter); what's over it, here. */}
        <div className="flex min-h-0 flex-col gap-5">
          {report.data ? (
            <Report feedback={report.data} />
          ) : report.isError ? (
            <>
              <p
                role="alert"
                className="px-5 pt-1 text-body text-ink-2 sm:px-6 sm:text-ui"
                data-testid="report-dialog"
              >
                Couldn&apos;t put it together. Nothing was sent.
              </p>
              <DialogFooter>
                <Button variant="secondary" size="lg" asChild>
                  <a href={feedbackBlankUrl("bug")} target="_blank" rel="noreferrer">
                    Write it
                    <ArrowUpRight aria-hidden />
                  </a>
                </Button>
                <Button
                  size="lg"
                  disabled={report.isFetching}
                  onClick={() => void report.refetch()}
                >
                  {report.isFetching ? "Trying again" : "Try again"}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <div
                role="status"
                aria-label="Putting the report together"
                className="flex flex-col gap-2 px-5 py-1 sm:px-6"
                data-testid="report-dialog"
              >
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3.5 w-56" />
              </div>
              <DialogFooter>
                <Button size="lg" disabled>
                  Review on GitHub
                </Button>
              </DialogFooter>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Report({ feedback }: { readonly feedback: Feedback }) {
  const draft = useFeedbackDraft(feedback);
  return (
    <>
      <div
        className="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 pt-1 sm:px-6"
        data-testid="report-dialog"
      >
        <FeedbackPosted draft={draft} />
      </div>
      <DialogFooter>
        <FeedbackActions draft={draft} size="lg" stacked />
      </DialogFooter>
    </>
  );
}
