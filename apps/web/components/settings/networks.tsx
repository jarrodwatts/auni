"use client";

import { NETWORKS, type NetworkKey } from "@auni/shared";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useState, type ReactNode } from "react";

import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { NetworkMark } from "@/components/money/portal/network-mark";
import { Fold, FoldChevron } from "@/components/page/page";
import { SecretInput, secretRefusal } from "@/components/private-input/secret-input";
import { Button } from "@/components/ui/button";
import { acceptPrivate, clearPrivate } from "@/lib/data/private";
import { RPCS_KEY, useRpcs } from "@/lib/data/system";

import { Refusal, RowButton, SettingsGroup } from "./settings-layout";

/** Where a network reads through, said in its open field until a URL is typed. */
const SOURCE = { own: "your URL", alchemy: "Alchemy", public: "a public URL" } as const;

/** An address a network is read and sent through. */
const URL_SHAPE = /^https?:\/\/[^\s/]+\.[^\s]+$/u;
/** An Alchemy API key: 32 letters, figures, dashes and underscores. */
const ALCHEMY_SHAPE = /^[\w-]{32}$/u;

/**
 * The networks Auni reads and sends on: one Alchemy key for all of them, or a URL of the owner's
 * own for any one. Each is a row, its mark and name; a tap opens its private field (which says
 * where it reads through now), which takes the key or URL once and never shows it again. Which
 * comes first and the file it's saved in are one hover away.
 */
export function Networks() {
  const rpcs = useRpcs(true);
  if (!rpcs.data) return null;
  const data = rpcs.data;
  return (
    <>
      <SettingsGroup
        id="setting-networks"
        title="Networks"
        tip={`Each network uses your own URL, else Alchemy, else a public one. Saved in ${data.settingsFile}.`}
      >
        {data.chains.map((chain) => (
          <Secret
            key={chain.key}
            mark={<NetworkMark network={NETWORKS[chain.key]} size={24} />}
            label={chain.name}
            now={chain.envLocked ? `From ${chain.envVar}` : ""}
            was={chain.customHost ?? SOURCE[chain.source]}
            field={chain.field}
            name="url"
            set={Boolean(chain.customHost)}
            chain={chain.key}
          />
        ))}
      </SettingsGroup>
      <SettingsGroup label="Alchemy">
        <Secret
          mark={
            <span className="grid size-6 place-items-center text-ink-2">
              <KeyRound aria-hidden className="size-5" strokeWidth={1.75} />
            </span>
          }
          label="Alchemy key"
          tip="One key for every network without a URL of your own"
          now={
            data.alchemy.source === "environment"
              ? "From your environment"
              : data.alchemy.set
                ? "Saved"
                : "Add"
          }
          field={data.alchemy.field}
          name="apiKey"
          set={data.alchemy.set}
        />
      </SettingsGroup>
    </>
  );
}

/**
 * One network setting as a row: a tap opens its private field (with the network's mark, and a
 * tick once what's pasted has the shape), Save, and Reset or Remove for one that's set.
 */
function Secret({
  mark,
  label,
  tip,
  now,
  was,
  field,
  name,
  set,
  chain,
}: {
  readonly mark: ReactNode;
  readonly label: string;
  /** What it is, one hover away. */
  readonly tip?: string;
  /** Where it reads from now, at the row's end. */
  readonly now: string;
  /** Where it reads through now, said in the open field: a URL's host, never the whole URL. */
  readonly was?: string;
  readonly field: string | null;
  readonly name: "apiKey" | "url";
  readonly set: boolean;
  readonly chain?: NetworkKey;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pairAgain, setPairAgain] = useState(false);

  const save = async (value: string | null) => {
    if (!field) return;
    setSaving(true);
    setError(null);
    setPairAgain(false);
    try {
      if (value === null) await clearPrivate(field, name);
      else await acceptPrivate(field, { [name]: value });
      await queryClient.invalidateQueries({ queryKey: RPCS_KEY });
      setOpen(false);
      setTyped("");
    } catch (caught) {
      if (mustPairAgain(caught)) setPairAgain(true);
      else setError(secretRefusal(caught));
    } finally {
      setSaving(false);
    }
  };

  const row = (
    <>
      <span className="flex flex-none">{mark}</span>
      <span className="min-w-0 flex-1 truncate text-body font-medium text-ink sm:text-ui">
        {label}
        {tip ? <span className="sr-only">. {tip}</span> : null}
      </span>
      <span className="min-w-0 truncate text-body text-ink-2 sm:text-ui">{now}</span>
    </>
  );

  if (!field)
    return <div className="flex min-h-12 items-center gap-3 px-4 py-2.5">{row}</div>;
  return (
    <div data-chain={chain}>
      <button
        type="button"
        aria-expanded={open}
        aria-label={now ? `${label}: ${now}` : label}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover"
      >
        {row}
        <FoldChevron open={open} />
      </button>
      <Fold open={open} className="flex flex-col gap-3 px-4 pt-3.5 pb-4">
        <SecretInput
          label={name === "url" ? `${label} URL` : label}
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
      </Fold>
    </div>
  );
}
