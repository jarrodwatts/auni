"use client";

import { NETWORKS, type NetworkKey, type RpcChainWire, type RpcsWire } from "@auni/shared";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useState, type ReactNode } from "react";

import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { NetworkMark } from "@/components/money/portal/network-mark";
import { Fold, FoldChevron, Group, ROW_MARKED, SettingsSection, Tip } from "@/components/page/page";
import { SecretInput, secretRefusal } from "@/components/private-input/secret-input";
import { Button } from "@/components/ui/button";
import { acceptPrivate, clearPrivate } from "@/lib/data/private";
import { RPCS_KEY, useRpcs } from "@/lib/data/system";
import { cn } from "@/lib/utils";

import { Refusal, RowButton, useJumpTarget } from "./settings-layout";

/** Where a network reads through, said in its open field until a URL is typed, and aloud. */
const SOURCE = { own: "your URL", alchemy: "Alchemy", public: "a public URL" } as const;

/** An address a network is read and sent through. */
const URL_SHAPE = /^https?:\/\/[^\s/]+\.[^\s]+$/u;
/** An Alchemy API key: 32 letters, figures, dashes and underscores. */
const ALCHEMY_SHAPE = /^[\w-]{32}$/u;

/** A network's name as its cell has room for: "Robinhood Chain" is "Robinhood". */
const cellName = (name: string) => name.replace(/ Chain$/u, "");

/**
 * Networks, opened from For developers (and where an old network link lands): the networks Auni
 * reads and sends on, and the link each reads through: one Alchemy key for all of them, or a link
 * of the owner's own for any one. One wash group: the networks as two columns of plain cells on
 * the group's own wash (each its coin, every network on one white disc as the wallet's is, and its
 * name), then the Alchemy key, the same links set another way, as the group's last row. Where each
 * reads through is said in its own field and to a screen reader, never as a mark on every cell
 * (worn by all or none, it says nothing). Pressing a network picks it (raised out of the wash, as
 * a chosen segment is) and opens its private field under the cells, which says what it reads
 * through now (the link's host, Alchemy or a public one), takes a link once and never shows it
 * again. Which comes first and the file they're saved in are one hover away, on the key. A search
 * that lands here lights the group until the owner does anything; an old network link opens the
 * pane, which is all it named.
 *
 *   [ (M) Monad          (B) Base       ]
 *   [ (A) Arbitrum       (P) Polygon    ]
 *   [ ...                (S) Solana     ]
 *   [ (key) Alchemy key               > ]
 */
export function NetworksPane() {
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
      aria-label="Networks"
      className="outline-none"
    >
      <Group inset lit={lit}>
        <div>
          <ul className="grid grid-cols-2 gap-1 p-2">
            {data.chains.map((each) => (
              <li key={each.key} className="min-w-0">
                <Cell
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
        {/* One key for every network without a link of its own: the same links, set at once. */}
        <Alchemy
          alchemy={data.alchemy}
          tip={`Each network uses your own link, else Alchemy, else a public one. Saved in ${data.settingsFile}.`}
        />
      </Group>
    </SettingsSection>
  );
}

/**
 * One network as a cell on the group's wash: its coin and name, its mark 16px in from the group's
 * edge as every row's is. A press, its fill only when pointed at or picked (raised, as a chosen
 * segment is). One set from the environment is shown and not pressed: only the environment
 * changes it.
 */
function Cell({
  chain,
  picked,
  onPick,
}: {
  readonly chain: RpcChainWire;
  readonly picked: boolean;
  readonly onPick: () => void;
}) {
  const own = chain.customHost !== null || chain.source === "own";
  const said = `${chain.name}, ${own ? "your own link" : `through ${SOURCE[chain.source]}`}`;
  const body = (
    <>
      <NetworkMark network={NETWORKS[chain.key]} size={24} coin />
      <span className="min-w-0 flex-1 truncate text-body text-ink sm:text-ui">
        {cellName(chain.name)}
      </span>
    </>
  );
  const shape = "flex h-12 w-full min-w-0 items-center gap-3 rounded-field px-2 text-left";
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
        "transition-[background-color,box-shadow] duration-150 ease-standard focus-ring-inset",
        picked ? "bg-raised shadow-knob" : "hover:bg-hover",
      )}
    >
      {body}
    </button>
  );
}

/**
 * The Alchemy key, one for every network without a link of the owner's own, as the networks'
 * last row, which opens its field; which link wins, and where they're saved, one hover away.
 */
function Alchemy({
  alchemy,
  tip,
}: {
  readonly alchemy: RpcsWire["alchemy"];
  readonly tip: string;
}) {
  const [open, setOpen] = useState(false);
  // How it stands, only once it's set: an empty row's chevron says it opens to one.
  const now =
    alchemy.source === "environment" ? "From your environment" : alchemy.set ? "Saved" : null;
  const mark = (
    <span className="grid size-6 place-items-center text-ink-2">
      <KeyRound aria-hidden className="size-5" strokeWidth={1.75} />
    </span>
  );
  const row = (end: ReactNode) => (
    <>
      <span className="flex flex-none">{mark}</span>
      <span className="min-w-0 flex-1 truncate text-body font-medium text-ink sm:text-ui">
        Alchemy key
        <span className="sr-only">. {tip}</span>
      </span>
      {/* Its value and chevron as every row's, so values end on one line. */}
      <span className="flex min-w-0 flex-none items-center gap-2 text-body text-ink-2 sm:text-ui">
        {now ? <span className="min-w-0 truncate">{now}</span> : null}
        {end}
      </span>
    </>
  );
  if (!alchemy.field)
    return (
      <div className={cn("flex min-h-13 items-center gap-3 px-4 py-2.5", ROW_MARKED)}>
        {row(<span aria-hidden className="size-4" />)}
      </div>
    );
  return (
    <div className={ROW_MARKED}>
      <Tip tip={tip}>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-13 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover"
        >
          {row(<FoldChevron open={open} />)}
        </button>
      </Tip>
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
