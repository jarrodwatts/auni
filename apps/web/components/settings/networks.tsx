"use client";

import { NETWORKS, type NetworkKey, type RpcChainWire, type RpcsWire } from "@auni/shared";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useState, type ReactNode } from "react";

import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { NetworkMark } from "@/components/money/portal/network-mark";
import { Fold, FoldChevron, Group, SettingsSection, Tip } from "@/components/page/page";
import { SecretInput, secretRefusal } from "@/components/private-input/secret-input";
import { Button } from "@/components/ui/button";
import { acceptPrivate, clearPrivate } from "@/lib/data/private";
import { RPCS_KEY, useRpcs } from "@/lib/data/system";
import { cn } from "@/lib/utils";

import { Refusal, RowButton, useJumpTarget } from "./settings-layout";

/** Where a network reads through, said in its open field until a URL is typed. */
const SOURCE = { own: "your URL", alchemy: "Alchemy", public: "a public URL" } as const;

/** An address a network is read and sent through. */
const URL_SHAPE = /^https?:\/\/[^\s/]+\.[^\s]+$/u;
/** An Alchemy API key: 32 letters, figures, dashes and underscores. */
const ALCHEMY_SHAPE = /^[\w-]{32}$/u;

/** A network's name as its tile has room for: "Robinhood Chain" is "Robinhood". */
const tileName = (name: string) => name.replace(/ Chain$/u, "");

/**
 * The networks Auni reads and sends on, and the link each reads through: one Alchemy key for all
 * of them, or a link of the owner's own for any one. The networks are one wash group of two
 * columns, each its coin (every network on one white disc, as the wallet's is) and its name, the
 * group theirs alone. Pressing one picks
 * it (ringed in Auni's colour) and opens its private field under the tiles, which says what it
 * reads through now (the link's host, Alchemy or a public one), takes a link once and never shows
 * it again. The Alchemy key, one for all of them, is a row of its own under them. Which comes
 * first and the file they're saved in are one hover away. A link or a search that lands here
 * rings the tiles alone, never the key.
 *
 *   Network links
 *   [ (M) Monad             (B) Base        ]
 *   [ (A) Arbitrum          (P) Polygon     ]
 *   [ ...                   (S) Solana      ]
 *
 *   [ (key) Alchemy key                  > ]
 */
export function Networks() {
  const rpcs = useRpcs(true);
  const [picked, setPicked] = useState<NetworkKey | null>(null);
  const { ref, lit } = useJumpTarget<HTMLElement>("setting-networks");
  if (!rpcs.data) return null;
  const data = rpcs.data;
  const chain = data.chains.find(({ key }) => key === picked);
  return (
    <SettingsSection
      ref={ref}
      id="setting-networks"
      tabIndex={-1}
      title="Network links"
      tip={`Each network uses your own link, else Alchemy, else a public one. Saved in ${data.settingsFile}.`}
      className="outline-none"
    >
      {/* The networks alone in their group, so where a link landed rings just them. */}
      <Group lit={lit}>
        <div>
          <ul className="grid grid-cols-2 gap-x-1 p-1.5 sm:p-2">
            {data.chains.map((each) => (
              <li key={each.key} className="min-w-0">
                <Tile
                  chain={each}
                  picked={each.key === picked}
                  onPick={() => setPicked(each.key === picked ? null : each.key)}
                />
              </li>
            ))}
          </ul>
          <Fold open={chain !== undefined} id="setting-network-link">
            {chain?.field ? (
              <LinkField
                key={chain.key}
                mark={<NetworkMark network={NETWORKS[chain.key]} size={24} coin />}
                label={`${chain.name} link`}
                was={chain.customHost ?? SOURCE[chain.source]}
                field={chain.field}
                name="url"
                set={Boolean(chain.customHost)}
                onDone={() => setPicked(null)}
              />
            ) : null}
          </Fold>
        </div>
      </Group>
      {/* One key for every network: a credential of its own, its own row under them. */}
      <Group className="mt-1.5">
        <Alchemy alchemy={data.alchemy} />
      </Group>
    </SettingsSection>
  );
}

/**
 * One network as a tile: its coin and its name. Whether it reads through the owner's own link is
 * said in its field once pressed (and to a screen reader here); in Auni as it ships most read
 * through Alchemy or a public link, and a ring that every tile wore would say nothing. One set
 * from the environment is shown, not pressed: only the environment changes it.
 */
function Tile({
  chain,
  picked,
  onPick,
}: {
  readonly chain: RpcChainWire;
  readonly picked: boolean;
  readonly onPick: () => void;
}) {
  const own = chain.customHost !== null || chain.source === "own";
  const said = `${chain.name}${own ? ", your own link" : ""}`;
  const body = (
    <>
      <NetworkMark network={NETWORKS[chain.key]} size={24} coin />
      <span className="min-w-0 truncate text-body text-ink sm:text-ui">{tileName(chain.name)}</span>
    </>
  );
  const shape = "flex h-11 w-full min-w-0 items-center gap-2.5 rounded-field px-2.5 text-left";
  if (!chain.field)
    return (
      <Tip tip={`From ${chain.envVar}, in your environment`}>
        <span tabIndex={0} aria-label={`${said}, from ${chain.envVar}`} className={shape}>
          {body}
        </span>
      </Tip>
    );
  return (
    <button
      type="button"
      aria-label={said}
      aria-expanded={picked}
      aria-controls="setting-network-link"
      onClick={onPick}
      className={cn(
        shape,
        "transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover",
        picked && "ring-2 ring-auni ring-inset hover:bg-transparent",
      )}
    >
      {body}
    </button>
  );
}

/** The Alchemy key, one for every network without a link of the owner's own, as a row that opens its field. */
function Alchemy({ alchemy }: { readonly alchemy: RpcsWire["alchemy"] }) {
  const [open, setOpen] = useState(false);
  // How it stands, only once it's set: an empty row's chevron says it opens to one.
  const now =
    alchemy.source === "environment" ? "From your environment" : alchemy.set ? "Saved" : null;
  const mark = (
    <span className="grid size-6 place-items-center text-ink-2">
      <KeyRound aria-hidden className="size-5" strokeWidth={1.75} />
    </span>
  );
  const row = (
    <>
      <span className="flex flex-none">{mark}</span>
      <span className="min-w-0 flex-1 truncate text-body font-medium text-ink sm:text-ui">
        Alchemy key
        <span className="sr-only">. One key for every network without a link of your own</span>
      </span>
      {now ? <span className="min-w-0 truncate text-body text-ink-2 sm:text-ui">{now}</span> : null}
    </>
  );
  if (!alchemy.field)
    return <div className="flex min-h-13 items-center gap-3 px-4 py-2.5">{row}</div>;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-label={now ? `Alchemy key: ${now}` : "Alchemy key"}
        onClick={() => setOpen(!open)}
        className="flex min-h-13 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover"
      >
        {row}
        <FoldChevron open={open} />
      </button>
      <Fold open={open}>
        <LinkField
          mark={mark}
          label="Alchemy key"
          field={alchemy.field}
          name="apiKey"
          set={alchemy.set}
          onDone={() => setOpen(false)}
        />
      </Fold>
    </div>
  );
}

/**
 * A network's link or the Alchemy key, as its private field (with its mark, and a tick once what's
 * pasted has the shape), Save, and for one that's set, the way back to the default.
 */
function LinkField({
  mark,
  label,
  was,
  field,
  name,
  set,
  onDone,
}: {
  readonly mark: ReactNode;
  readonly label: string;
  /** Where it reads through now, said in the empty field: a URL's host, never the whole URL. */
  readonly was?: string;
  readonly field: string;
  readonly name: "apiKey" | "url";
  readonly set: boolean;
  readonly onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [typed, setTyped] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pairAgain, setPairAgain] = useState(false);

  const save = async (value: string | null) => {
    setSaving(true);
    setError(null);
    setPairAgain(false);
    try {
      if (value === null) await clearPrivate(field, name);
      else await acceptPrivate(field, { [name]: value });
      await queryClient.invalidateQueries({ queryKey: RPCS_KEY });
      setTyped("");
      onDone();
    } catch (caught) {
      if (mustPairAgain(caught)) setPairAgain(true);
      else setError(secretRefusal(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 px-4 pt-3.5 pb-4">
      <SecretInput
        label={label}
        labelHidden
        value={typed}
        mark={mark}
        format={name === "url" ? URL_SHAPE : ALCHEMY_SHAPE}
        placeholder={name === "url" ? (was ? `Now ${was}` : "https://") : "Paste your key"}
        disabled={saving}
        onChange={(value) => {
          setTyped(value);
          setError(null);
        }}
        onEnter={() => void (typed.trim() ? save(typed.trim()) : undefined)}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={!typed.trim() || saving}
          onClick={() => void save(typed.trim())}
        >
          Save
        </Button>
        {set ? (
          <RowButton disabled={saving} onClick={() => void save(null)}>
            {name === "url" ? "Use Alchemy or public" : "Remove"}
          </RowButton>
        ) : null}
      </div>
      {error ? <Refusal>{error}</Refusal> : null}
      {pairAgain ? <PairAgain then="Then save it again." /> : null}
    </div>
  );
}
