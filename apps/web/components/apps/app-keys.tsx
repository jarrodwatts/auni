"use client";

import { appListing, type AppSettingWire, type AppWire } from "@auni/shared";
import { ArrowUpRight, Check, KeyRound, LoaderCircle } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";

import { Auni } from "@/components/brand/auni";
import { AutoHeight } from "@/components/motion/auto-height";
import { Fold, FoldChevron, Group, Tip } from "@/components/page/page";
import { SecretInput, SecretNote, secretRefusal } from "@/components/private-input/secret-input";
import { Button, buttonVariants } from "@/components/ui/button";
import { clearAppSecret, saveAppSecrets, useRefreshApps } from "@/lib/data/apps";
import { cn } from "@/lib/utils";

import { AppMark } from "./app-mark";
import { keysNeeded } from "./app-standing";
import { Section } from "./sheet-section";

/** How big a key form's two buttons are: `lg` where the form is the sheet, `md` inside a row. */
type FormSize = "md" | "lg";

/**
 * The keys an app still needs, each pasted into a private field with the app's logo at its start:
 * saved to Auni's settings file on this computer, in use from Auni's next step with no restart,
 * and never shown again. Under the fields, where they go (one tap away on the lock), then one
 * button: the way to the site the keys come from (where to find them there one hover away) until
 * something is pasted, and Save once it is.
 *
 *   | (logo) Its API key               👁 |
 *        🔒 Stays on this computer
 *   [            Get a key ↗           ]     then     [               Save               ]
 */
export function AppKeysNeeded({
  app,
  focusRef,
  onSaved,
  size = "lg",
}: {
  readonly app: AppWire;
  /** The first field, for a sheet that opens with the cursor in it. */
  readonly focusRef?: Ref<HTMLInputElement>;
  /** Told once every key it asked for is saved. */
  readonly onSaved?: () => void;
  readonly size?: FormSize;
}) {
  const needed = keysNeeded(app);
  if (needed.length === 0) return null;
  const listing = appListing(app.id)?.settings ?? {};
  const help = [...new Set(needed.flatMap(({ help }) => help ?? []))];
  // Where to get them: the page an app names, else the site its help names.
  const link =
    needed.flatMap(({ key }) => listing[key]?.link ?? [])[0] ??
    help.flatMap((line) => siteIn(line) ?? [])[0];
  const where = link ? (
    <Tip tip={help.join(" ") || undefined}>
      <a
        href={link}
        target="_blank"
        rel="noreferrer"
        className={buttonVariants({ variant: "primary", size, className: "w-full" })}
      >
        {needed.length > 1 ? "Get keys" : "Get a key"}
        <ArrowUpRight aria-hidden />
      </a>
    </Tip>
  ) : null;
  return (
    <section aria-label={`${needed.length > 1 ? "Keys" : "Key"} to use ${app.name}`}>
      <KeyForm
        settings={needed}
        mark={<AppMark id={app.id} name={app.name} size={24} />}
        focusRef={focusRef}
        onSaved={onSaved}
        help={link ? [] : help}
        where={where}
        size={size}
      />
    </section>
  );
}

/**
 * The keys an app holding the owner's money could still take, behind one row of its sheet's last
 * stage: the owner may not want to give them, so the money there comes first and the fields are
 * one tap away.
 *
 *   | (🔑) Add your keys                › |
 */
export function KeysToAdd({
  app,
  onSaved,
}: {
  readonly app: AppWire;
  readonly onSaved?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const count = keysNeeded(app).length;
  if (count === 0) return null;
  const panel = `app-keys-${app.id}`;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((shown) => !shown)}
        className="flex min-h-12 w-full min-w-0 cursor-pointer items-center gap-3 px-4 py-2 text-left transition-colors sm:min-h-11 duration-150 ease-standard focus-ring-inset hover:bg-hover"
      >
        <KeyRound aria-hidden className="size-4 flex-none text-ink-3" />
        <span className="min-w-0 flex-1 truncate text-body font-medium text-ink sm:text-ui">
          {count > 1 ? "Add your keys" : "Add your key"}
        </span>
        <FoldChevron open={open} />
      </button>
      <Fold open={open} id={panel} className="px-4 pt-4 pb-4">
        <AppKeysNeeded app={app} size="md" onSaved={onSaved} />
      </Fold>
    </div>
  );
}

/**
 * The moment an app's last key went in, as it now stands: connected only when it's on, since a
 * key saved never turns on an app the owner turned off.
 */
export function KeysSaved({ app }: { readonly app: AppWire }) {
  const many =
    app.settings.filter(({ kind, required }) => kind === "secret" && required).length > 1;
  return (
    <div className="flex flex-col items-center gap-2 text-center" data-testid="app-keys-saved">
      {app.on ? <Auni size={48} state="done" /> : null}
      <p className="text-heading text-ink">
        {app.on ? `${app.name} is connected` : many ? "Keys saved" : "Key saved"}
      </p>
      {app.on ? null : <p className="text-ui text-ink-2">Turn {app.name} on below to use it.</p>}
    </div>
  );
}

/**
 * Every other setting an app reads: a key it has (replaceable, never shown), one it could take,
 * and the ones only the owner's settings file changes, since they change whom Auni trusts. One
 * of those that is unset and not needed is nothing the owner came for, so it isn't listed.
 */
export function AppSettings({
  app,
  settingsFile,
}: {
  readonly app: AppWire;
  readonly settingsFile: string;
}) {
  const needed = new Set(keysNeeded(app).map(({ key }) => key));
  const rest = app.settings.filter(
    ({ key, kind, set, required }) => !needed.has(key) && (kind === "secret" || set || required),
  );
  if (rest.length === 0) return null;
  return (
    <Section title={rest.every(({ kind }) => kind === "secret") ? "Keys" : "Settings"}>
      <Group>
        {rest.map((setting) =>
          setting.field ? (
            <KeyRow key={setting.key} setting={setting} />
          ) : (
            <FileRow key={setting.key} setting={setting} settingsFile={settingsFile} />
          ),
        )}
      </Group>
    </Section>
  );
}

/** What was typed for each key, by the key's name. */
type TypedKeys = Readonly<Record<string, string>>;

/**
 * One field for each key, stacked, each named by what it is until something is typed (its name
 * read aloud always), and one Save for all of them. What is typed lives in this component alone
 * and goes only to core's `/private/:id`, all of it in one request, which saves none of it if the
 * service refuses one; core's refusal is said in its own fixed words, which never repeat what was
 * typed. `where` is the way to the site the keys come from, in Save's place until something is
 * typed; `cancel` the way back, beside Save.
 */
function KeyForm({
  settings,
  mark,
  focusRef,
  help = [],
  where,
  cancel,
  size = "md",
  onSaved,
  onDone,
}: {
  readonly settings: readonly AppSettingWire[];
  /** Whose keys these are, at each field's start. */
  readonly mark?: ReactNode;
  readonly focusRef?: Ref<HTMLInputElement> | undefined;
  /** Where to get them, said under the fields where no link to the site does. */
  readonly help?: readonly string[];
  readonly where?: ReactNode;
  readonly cancel?: ReactNode;
  readonly size?: FormSize;
  readonly onSaved?: (() => void) | undefined;
  readonly onDone?: () => void;
}) {
  const refreshApps = useRefreshApps();
  const [typed, setTyped] = useState<TypedKeys>({});
  const [saving, setSaving] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const filled = settings.filter(({ key }) => (typed[key] ?? "").trim() !== "");
  // Every secret of an app is typed into the app's one field.
  const field = settings.find((setting) => setting.field)?.field;

  const save = async () => {
    if (filled.length === 0 || saving || !field) return;
    setSaving(true);
    setRefused(null);
    let saved = false;
    try {
      await saveAppSecrets(field, Object.fromEntries(filled.map(({ key }) => [key, typed[key]!])));
      setTyped({});
      saved = true;
    } catch (error) {
      setRefused(secretRefusal(error));
    }
    // Whatever was saved shows as saved, here and on the app's tile, without a reload.
    await refreshApps().catch(() => undefined);
    setSaving(false);
    if (saved && filled.length === settings.length) onSaved?.();
    if (saved) onDone?.();
  };

  return (
    <div className="flex flex-col gap-4" data-testid="app-key-form">
      <div className="flex flex-col gap-2">
        {settings.map((setting, index) => (
          <SecretInput
            key={setting.key}
            label={setting.label}
            value={typed[setting.key] ?? ""}
            placeholder={setting.label}
            disabled={saving}
            labelHidden
            mark={mark}
            {...(index === 0 && focusRef ? { inputRef: focusRef } : {})}
            onChange={(value) => setTyped((before) => ({ ...before, [setting.key]: value }))}
            onEnter={() => void save()}
          />
        ))}
      </div>
      {refused ? (
        <p role="alert" className="text-center text-caption text-danger">
          {refused}
        </p>
      ) : (
        <SecretNote />
      )}
      {help.map((line) => (
        <p key={line} className="text-center text-caption text-ink-2">
          <Linked text={line} />
        </p>
      ))}
      <div className={cn("grid gap-2.5", cancel ? "grid-cols-2" : "grid-cols-1")}>
        {cancel}
        {where && filled.length === 0 && !saving ? (
          where
        ) : (
          <Button size={size} disabled={filled.length === 0 || saving} onClick={() => void save()}>
            {saving ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
            {saving ? "Saving" : "Save"}
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * A key the app has, or could take: that it is saved (never its value), and a way to replace it
 * or clear it.
 */
function KeyRow({ setting }: { readonly setting: AppSettingWire }) {
  const refreshApps = useRefreshApps();
  const [typing, setTyping] = useState(false);
  const [clearing, setClearing] = useState(false);
  const clear = async () => {
    if (!setting.field) return;
    setClearing(true);
    await clearAppSecret(setting.field, setting.key).catch(() => undefined);
    await refreshApps().catch(() => undefined);
    setClearing(false);
  };
  return (
    <AutoHeight>
      {typing ? (
        <div className="px-4 py-4">
          <KeyForm
            settings={[setting]}
            onDone={() => setTyping(false)}
            cancel={
              <Button variant="secondary" onClick={() => setTyping(false)}>
                Cancel
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body font-medium text-ink sm:text-ui">
              {setting.label}
            </span>
            <span className="flex items-center gap-1.5 text-caption text-ink-2">
              {setting.set && !setting.untried ? (
                <Check aria-hidden className="size-3.5 flex-none text-ink" />
              ) : null}
              {setting.set === "environment"
                ? "Set on this computer"
                : setting.set && setting.untried
                  ? "Saved, not checked yet"
                  : setting.set
                    ? "Saved"
                    : "Not set"}
            </span>
          </span>
          {/* What this computer's own environment sets can't be changed from the app. */}
          {setting.set === "file" ? (
            <Button variant="secondary" size="xs" disabled={clearing} onClick={() => void clear()}>
              Clear
            </Button>
          ) : null}
          {setting.set === "environment" ? null : (
            <Button variant="secondary" size="xs" onClick={() => setTyping(true)}>
              {setting.set ? "Replace" : "Add"}
            </Button>
          )}
        </div>
      )}
    </AutoHeight>
  );
}

/**
 * A setting that changes whom Auni trusts (a wallet's own, a URL an app talks to): shown as set
 * or not, and changed only in the owner's settings file, which a browser session can't write.
 * Where that is sits behind "Where?", open already for one the app can't work without.
 */
function FileRow({
  setting,
  settingsFile,
}: {
  readonly setting: AppSettingWire;
  readonly settingsFile: string;
}) {
  const [where, setWhere] = useState(!setting.set);
  return (
    <AutoHeight>
      <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-medium text-ink sm:text-ui">
            {setting.label}
          </span>
          <span className="flex items-center gap-1.5 text-caption text-ink-2">
            {setting.set ? <Check aria-hidden className="size-3.5 flex-none text-ink" /> : null}
            {setting.set === "environment"
              ? "Set on this computer"
              : setting.set
                ? "Set in your settings file"
                : "Not set yet"}
          </span>
        </span>
        {setting.set ? (
          <Button
            variant="secondary"
            size="xs"
            aria-expanded={where}
            onClick={() => setWhere((shown) => !shown)}
          >
            Where?
          </Button>
        ) : null}
      </div>
      {where ? (
        <p className="px-4 pb-3 text-caption text-ink-2">
          Set it in your settings file:{" "}
          <code className="font-mono text-caption wrap-anywhere text-ink">{setting.env}</code> in{" "}
          <code className="font-mono text-caption wrap-anywhere text-ink">{settingsFile}</code>
        </p>
      ) : null}
    </AutoHeight>
  );
}

/** A site an app's help names ("example.com"), anywhere in its words. */
const SITE = /\b((?:[a-z0-9-]+\.)+(?:com|io|ai|xyz|org|net|app|dev|fi|trade|exchange))\b/giu;

/** The page of the first site `text` names, as a link: "on polymarket.com" is its home page. */
function siteIn(text: string): string | null {
  const site = new RegExp(SITE.source, "iu").exec(text)?.[1];
  return site ? `https://${site}` : null;
}

/**
 * An app's help line with the site it names as a link there: "From your profile on
 * example.com" takes the owner to example.com.
 */
export function Linked({ text }: { readonly text: string }) {
  const parts = text.split(SITE);
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <a
        key={index}
        href={`https://${part}`}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-ink underline decoration-ink/25 underline-offset-2 hover:decoration-ink/60"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}
