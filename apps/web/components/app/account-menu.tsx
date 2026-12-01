"use client";

import { ArrowDownToLine, ArrowUpFromLine, Settings } from "lucide-react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { OwnerInitial } from "@/components/brand/owner-initial";
import { useMe } from "@/components/personalization/use-me";
import { useArriving } from "@/components/places/arriving";
import { useSearch } from "@/components/places/search-palette";
import { Hint, ICON_BUTTON_CLASS_NAME } from "@/components/places/sidebar-rows";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UNNAMED_OWNER } from "@/lib/account-display";
import { cn } from "@/lib/utils";

/**
 * The owner, at the end of the sidebar's foot where T3 keeps its update control: their vault,
 * which opens a short menu of money in and out and Settings, headed by whose Auni this is and
 * the computer it runs on. Just after first run its dial turns shut once (`useArriving`).
 */
export function AccountMenu({ className }: { readonly className?: string }) {
  const me = useMe();
  const name = me.name ?? UNNAMED_OWNER;
  const { openAddMoney, openSettings } = useAppDialogs();
  const { withdraw } = useSearch();
  const arriving = useArriving();

  return (
    <DropdownMenu modal={false}>
      <Hint label={name} side="top">
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`${name}, on ${me.reach.machine}`}
            data-arriving={arriving || undefined}
            className={cn(ICON_BUTTON_CLASS_NAME, "size-8", className)}
          >
            <OwnerInitial name={me.name} size="sm" />
          </button>
        </DropdownMenuTrigger>
      </Hint>
      <DropdownMenuContent align="end" side="top" sideOffset={6} className="w-[220px]">
        <DropdownMenuLabel className="truncate">
          <span className="text-ink">{name}</span> on {me.reach.machine}
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => openAddMoney()}>
          <ArrowDownToLine aria-hidden />
          Add money
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={withdraw}>
          <ArrowUpFromLine aria-hidden />
          Withdraw
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => openSettings()}>
          <Settings aria-hidden />
          Settings
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
