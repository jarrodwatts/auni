"use client";

import { feedbackBlankUrl, type Feedback } from "@auni/shared";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  focusDialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { readReport, type ReportAbout } from "@/lib/data/feedback";

import { FeedbackActions, FeedbackPosted, useFeedbackDraft } from "./feedback-body";

/**
 * A problem the owner reports themselves, from a move that failed or from an app's sheet, as a
 * T3 Code dialog: what it is and what goes in, then Copy and Open on GitHub on the footer band.
 * Core says what it would post from its own records; what happened is theirs to say on GitHub's
 * form, which opens with the rest filled in.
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
        className="flex flex-col gap-0 overflow-hidden p-0"
        // Its title first, so no ring shows on a control the owner hasn't reached yet.
        onOpenAutoFocus={focusDialogTitle}
        onCloseAutoFocus={(event) => {
          if (!(opener instanceof HTMLElement) || !opener.isConnected) return;
          event.preventDefault();
          opener.focus();
        }}
      >
        <DialogHeader className="p-6 pb-3 text-left group-data-[close-button=true]/dialog-content:pr-14 max-sm:px-4 max-sm:pt-5 max-sm:pb-2">
          <DialogTitle>{report.data?.heading ?? "Report a problem"}</DialogTitle>
          <DialogDescription>A GitHub issue, with only this added:</DialogDescription>
        </DialogHeader>
        {report.data ? (
          <Report feedback={report.data} />
        ) : report.isError ? (
          <>
            <div className="px-6 pt-1 pb-6 max-sm:px-4" data-testid="report-dialog">
              <p role="alert" className="text-ui text-muted-foreground">
                Couldn&apos;t put it together. Nothing was sent.
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" asChild>
                <a href={feedbackBlankUrl("bug")} target="_blank" rel="noreferrer">
                  Write it on GitHub
                  <ArrowUpRight aria-hidden />
                </a>
              </Button>
              <Button disabled={report.isFetching} onClick={() => void report.refetch()}>
                {report.isFetching ? "Trying again" : "Try again"}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div
              role="status"
              aria-label="Putting the report together"
              className="px-6 pt-1 pb-6 max-sm:px-4"
              data-testid="report-dialog"
            >
              <div className="rounded-control border border-border/70 p-3">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="mt-3 h-3 w-full" />
                <Skeleton className="mt-2 h-3 w-3/4" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" disabled>
                <Copy aria-hidden />
                Copy
              </Button>
              <Button disabled>
                Open on GitHub
                <ArrowUpRight aria-hidden />
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Report({ feedback }: { readonly feedback: Feedback }) {
  const draft = useFeedbackDraft(feedback);
  return (
    <>
      <div
        className="flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pt-1 pb-6 max-sm:px-4"
        data-testid="report-dialog"
      >
        <FeedbackPosted draft={draft} />
      </div>
      <DialogFooter>
        <FeedbackActions draft={draft} />
      </DialogFooter>
    </>
  );
}
