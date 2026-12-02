"use client";

import { Archive, ArchiveRestore, PenLine, Pin, PinOff, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { useChangeThread, useDeleteThread } from "@/components/app/use-threads";
import { auniDialogTitleClass, ConfirmDialog, NoticeDialog } from "@/components/ui/auni-dialog";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ManageDialogContent, ManageFooter, manageFieldClass } from "@/components/ui/manage-dialog";
import { LEAVING_A_CHAT } from "@/components/ui/sonner";
import { chatHref } from "@/lib/app-links";
import { CoreApiError } from "@/lib/core";
import type { Thread } from "@/lib/data/views";

import { moneyProgress } from "./attention";
import { backPlace } from "./back-place";
import { usePlaceRoute } from "./use-places";

/** Core keeps a title to this many characters. */
export const MAX_TITLE_CHARS = 160;

/** The most of a chat's name a question about it quotes: two lines of a confirm's title. */
const QUOTED_CHARS = 44;

/**
 * A chat's name as a question about it says it, so what it asks about is plain inside the sheet
 * whatever is behind it: in quotes, and a long one cut at its last whole word with an ellipsis
 * inside them, so the question keeps its closing quote and its question mark.
 *
 *   Delete “Solana”?        Delete “Tell me each Friday how my takes did and…”?
 */
export function quotedTitle(title: string): string {
  const name = title.trim().replace(/\s+/gu, " ");
  if (name.length <= QUOTED_CHARS) return `“${name}”`;
  const cut = name.slice(0, QUOTED_CHARS + 1);
  const words = cut.slice(0, Math.max(cut.lastIndexOf(" "), 0)) || name.slice(0, QUOTED_CHARS);
  return `“${words.replace(/[\s,.;:!?…-]+$/u, "")}…”`;
}

/** What keeps a chat from being archived or deleted just now, and why; null when nothing does. */
export function heldBy(thread: Thread): { archive: boolean; delete: boolean; why: string } | null {
  if (thread.waiting)
    return {
      archive: true,
      delete: true,
      why: "A card here still needs you. Handle it first to archive or delete this chat.",
    };
  if (thread.state === "running")
    return {
      archive: false,
      delete: true,
      why: "Auni is still replying here. Wait for it to finish before deleting.",
    };
  if (moneyProgress(thread.moving)?.status === "now")
    return {
      archive: false,
      delete: true,
      why: "A move here is still landing. Wait for it to finish before deleting.",
    };
  return null;
}

type Asking = "rename" | "delete" | { readonly refused: string; readonly why: string } | null;

/**
 * A thread's menu, in T3's glass: pin, rename, archive (or bring back), or delete for good. It
 * opens from `trigger`: the header's title, or a row's corner (where a right click or a long
 * press opens it).
 */
export function ChatMenu({
  thread,
  trigger,
  open,
  onOpenChange,
  onRename,
}: {
  readonly thread: Thread;
  readonly trigger: ReactNode;
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly onRename?: () => void;
}) {
  const tidy = useTidyChat(thread);
  const [asking, setAsking] = useState<Asking>(null);
  const held = heldBy(thread);
  const close = () => setAsking(null);
  const refuse = (refused: string) => (why: string) => setAsking({ refused, why });

  return (
    <>
      <DropdownMenu modal={false} open={open} onOpenChange={onOpenChange}>
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={6}
          collisionPadding={12}
          onCloseAutoFocus={(event) => event.preventDefault()}
          className="w-[220px]"
        >
          {!thread.archived ? (
            <DropdownMenuItem onSelect={() => tidy.pin(!thread.pinned)}>
              {thread.pinned ? (
                <>
                  <PinOff aria-hidden className="size-4" />
                  Unpin
                </>
              ) : (
                <>
                  <Pin aria-hidden className="size-4" />
                  Pin
                </>
              )}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={onRename ?? (() => setAsking("rename"))}>
            <PenLine aria-hidden className="size-4" />
            Rename
          </DropdownMenuItem>
          {thread.archived ? (
            <DropdownMenuItem onSelect={() => tidy.restore()}>
              <ArchiveRestore aria-hidden className="size-4" />
              Restore
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              disabled={held?.archive}
              onSelect={() => tidy.archive(refuse("Couldn’t archive chat"))}
            >
              <Archive aria-hidden className="size-4" />
              Archive
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabled={held?.delete}
            onSelect={() => setAsking("delete")}
          >
            <Trash2 aria-hidden className="size-4" />
            Delete
          </DropdownMenuItem>
          {held ? <p className="px-2 pt-1.5 pb-1 text-caption text-ink-2">{held.why}</p> : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <RenameChatDialog
        thread={thread}
        open={asking === "rename"}
        onOpenChange={(next) => (next ? setAsking("rename") : close())}
      />
      <ConfirmDialog
        title={`Delete ${quotedTitle(thread.title)}?`}
        body="Money and past moves stay."
        verb="Delete"
        open={asking === "delete"}
        onOpenChange={(next) => (next ? setAsking("delete") : close())}
        onConfirm={() => tidy.remove(refuse("Couldn’t delete chat"))}
      />
      <NoticeDialog
        title={typeof asking === "object" && asking ? asking.refused : ""}
        body={typeof asking === "object" && asking ? asking.why : ""}
        open={typeof asking === "object" && asking !== null}
        onOpenChange={(next) => (next ? undefined : close())}
      />
    </>
  );
}

/**
 * A chat's tidying: pin, rename, archive, restore, delete. A failure says what didn't happen,
 * with Try again as the toast's action; a refusal core explains opens its reason (`refused`).
 * Archived or deleted while it's on screen, the chat is left: a phone goes back to the list it
 * came from, a wider screen to a new take, and the toast saying so shows there (LEAVING_A_CHAT).
 * Archive's Undo brings it back, and back on screen.
 */
export function useTidyChat(thread: Thread) {
  const changeThread = useChangeThread();
  const deleteThread = useDeleteThread();
  const route = usePlaceRoute();
  const router = useRouter();
  const onScreen = route.kind === "chat" && route.id === thread.id;
  const failed = (words: string, again: () => void): void =>
    void toast.error(words, { action: { label: "Try again", onClick: again } });
  const said =
    (refused: (why: string) => void, words: string, again: () => void) => (error: unknown) =>
      error instanceof CoreApiError && error.detail ? refused(error.detail) : failed(words, again);
  const leave = () => {
    if (onScreen) router.replace(window.matchMedia(WIDE).matches ? "/app/new" : backPlace().href);
  };

  const restore = (): void =>
    void changeThread(thread.id, { archived: false }).then(
      () => toast.success("Chat restored"),
      () => failed("Couldn’t restore this chat", restore),
    );
  const undoArchive = (reopen: boolean): void =>
    void changeThread(thread.id, { archived: false }).then(
      () => (reopen ? router.push(chatHref(thread.id)) : undefined),
      () => failed("Couldn’t restore this chat", () => undoArchive(reopen)),
    );
  const pin = (pinned: boolean): void =>
    void changeThread(thread.id, { pinned }).catch(() =>
      failed(pinned ? "Couldn’t pin this chat" : "Couldn’t unpin this chat", () => pin(pinned)),
    );
  const rename = (
    title: string,
    refused: (why: string) => void = (why) => toast.error(why),
  ): Promise<void> =>
    changeThread(thread.id, { title }).catch(
      said(refused, "Couldn’t rename this chat", () => void rename(title, refused)),
    );
  const archive = (refused: (why: string) => void): void =>
    void changeThread(thread.id, { archived: true }).then(
      () => {
        leave();
        toast.success("Chat archived", {
          ...(onScreen ? LEAVING_A_CHAT : {}),
          action: { label: "Undo", onClick: () => undoArchive(onScreen) },
        });
      },
      said(refused, "Couldn’t archive this chat", () => archive(refused)),
    );
  const remove = (refused: (why: string) => void): void =>
    void deleteThread(thread.id).then(
      () => {
        leave();
        toast.success("Chat deleted", onScreen ? LEAVING_A_CHAT : undefined);
      },
      said(refused, "Couldn’t delete this chat", () => remove(refused)),
    );

  return { onScreen, pin, rename, restore, archive, remove };
}

/** Wide enough for the sidebar: the chats sit beside the page, so a chat left goes to a new take. */
const WIDE = "(min-width: 768px)";

function RenameChatDialog({
  thread,
  open,
  onOpenChange,
}: {
  readonly thread: Thread;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ManageDialogContent className="sm:max-w-[420px]">
        <RenameForm thread={thread} onDone={() => onOpenChange(false)} />
      </ManageDialogContent>
    </Dialog>
  );
}

function RenameForm({ thread, onDone }: { readonly thread: Thread; readonly onDone: () => void }) {
  const [title, setTitle] = useState(thread.title);
  const { rename } = useTidyChat(thread);
  const name = title.trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name !== thread.title) void rename(name);
    onDone();
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="px-6 pt-6 pb-5">
        <DialogTitle className={auniDialogTitleClass}>Rename chat</DialogTitle>
        <DialogDescription className="mt-1.5 text-ui text-ink-2">
          Shown in your sidebar and search.
        </DialogDescription>
      </div>
      <div className="px-6 pb-1">
        <input
          aria-label="Chat name"
          value={title}
          maxLength={MAX_TITLE_CHARS}
          spellCheck={false}
          autoFocus
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setTitle(event.target.value)}
          className={manageFieldClass}
        />
      </div>
      <ManageFooter
        failed={false}
        pending={false}
        canSave={name.length > 0}
        onCancel={onDone}
        className="pt-6"
      />
    </form>
  );
}
