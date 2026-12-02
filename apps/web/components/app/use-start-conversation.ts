"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useState, useTransition, type MouseEvent } from "react";
import { toast } from "sonner";

import { requestComposerFocus } from "@/components/app/composer";
import { useConversationLaunch } from "@/components/app/conversation-launch-context";
import { useCloseMobileThreadMenu } from "@/components/app/mobile-thread-menu";
import { useThreads } from "@/components/app/use-threads";
import { startFailure } from "@/components/app/thread-failure";
import { forgetStartIds, startIdsFor } from "@/components/app/start-ids";
import { startInOrder } from "@/components/app/start-in-order";
import { useWelcome } from "@/components/first-run/finish";
import { isModifiedClick } from "@/components/places/open-place";
import {
  startChat,
  StartUnconfirmed,
  threadHref,
  type StartChatOptions,
} from "@/lib/data/places";
import { threadSession } from "@/lib/data/thread-session";
import type { CarriedTake } from "@/lib/first-message";

/**
 * A start that failed, as the box its words went back to tells it: core's reason, and whether the
 * chat may have started all the same (its answers were lost, so only the same words sent again can
 * say) or it surely didn't (core refused it).
 */
export interface StartLost {
  readonly reason: string;
  readonly unconfirmed: boolean;
}

/**
 * Something new, typed in a new thread or carried in from first run's landing: the thread starts
 * with the message in it and any picked model and autonomy budget, and the answer streams
 * there. The launch stage holds the words on screen throughout, and a carried take's thread waits
 * for the landing's dive to land in it.
 */
export function useStartConversation() {
  const router = useRouter();
  const pathname = usePathname();
  const { rememberThread } = useThreads();
  const { begin, cancel, continueToThread, launch } = useConversationLaunch();
  const [error, setError] = useState<StartLost | null>(null);
  const [, startNavigation] = useTransition();
  const welcome = useWelcome();
  const start = useCallback(
    async (prompt: string, carried?: CarriedTake, options?: StartChatOptions): Promise<void> => {
      const content = prompt.trim();
      if (!content || launch) return;

      setError(null);
      const here = pathname === "/app/new" && !carried;
      const composerFromTop = here
        ? (document.querySelector('[data-slot="welcome-composer"] form')?.getBoundingClientRect()
            .top ?? null)
        : null;
      // The take's Auni flies from where it stood into the chat's turn mark (HeroFlight).
      const hero = here ? document.querySelector("[data-hero-mascot] svg") : null;
      const heroFrom = hero ? rectOf(hero.getBoundingClientRect()) : null;
      // Chosen here, so this tab hears the chat's first turn from before core makes it; the same
      // words sent again after an answer that never came keep them, so core gives that chat back.
      const ids = startIdsFor(content, options?.spending);
      const started = begin(content, ids.messageId, carried, composerFromTop, heroFrom);
      if (!started) return;

      await startInOrder({
        createChat: async () => {
          const made = await threadSession(ids.threadId, { isNew: true }).start(
            content,
            { id: ids.messageId, sentAt: started.startedAt },
            () => startChat({ id: ids.threadId, messageId: ids.messageId, text: content }, options),
          );
          forgetStartIds(ids);
          return made.thread;
        },
        welcome,
        open: async (thread) => {
          rememberThread(thread);
          continueToThread(started.id, thread);
          const href = threadHref(thread);
          router.prefetch(href);
          await carried?.landed;
          // The blank thread this started from becomes the conversation, so Back skips it;
          // started from anywhere else, Back returns there.
          startNavigation(() =>
            pathname === "/app/new" ? router.replace(href) : router.push(href),
          );
        },
        giveBack: async (failure) => {
          await carried?.landed;
          cancel(started.id);
          // Asked in a new chat's own box, the reason shows under it; asked from elsewhere
          // (search), it goes to a new chat's box, and the reason with it.
          const reason = startFailure(failure);
          if (pathname === "/app/new")
            setError({ reason, unconfirmed: failure instanceof StartUnconfirmed });
          else {
            toast.error(reason);
            router.push("/app/new");
          }
          // Either way the words are back in that box, never lost to a failed start.
          requestComposerFocus("new", content);
        },
      });
    },
    [begin, cancel, continueToThread, launch, pathname, rememberThread, router, welcome],
  );

  return { busy: launch !== null, error, start } as const;
}

/** A box as plain numbers, kept past the element it was read from. */
const rectOf = ({ left, top, width, height }: DOMRect) => ({ left, top, width, height });

/** The click behind a link to /app/new: a blank thread, its box ready for the next thing. */
export function useStartNew() {
  const closeMobileMenu = useCloseMobileThreadMenu();
  return useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      closeMobileMenu();
      if (!isModifiedClick(event)) requestComposerFocus("new");
    },
    [closeMobileMenu],
  );
}
