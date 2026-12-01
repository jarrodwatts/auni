"use client";

import { appListing, type AppSettingWire, type AppWire } from "@auni/shared";
import { ArrowUpRight, Check, KeyRound, LoaderCircle, LockKeyhole } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";

import { Auni } from "@/components/brand/auni";
import { AutoHeight } from "@/components/motion/auto-height";
import { Group, Tip } from "@/components/page/page";
import { SecretInput, secretRefusal } from "@/components/private-input/secret-input";
import { Button, buttonVariants } from "@/components/ui/button";
import { clearAppSecret, saveAppSecrets, useRefreshApps } from "@/lib/data/apps";
import { cn } from "@/lib/utils";

import { AppMark } from "./app-mark";
import { keysNeeded } from "./app-standing";
import { Section } from "./sheet-section";

/** How big a key form's main button is: `lg` where the form is the sheet, `md` inside a part of it. */
type FormSize = "md" | "lg";

/**
 * The keys an app still needs, each pasted into a private field: saved to Auni's settings file on
 * this computer, in use from Auni's next step with no restart, and never shown again. Each field
 * is named over it for what it is, without the app's name its sheet says already, a name that
 * stays once something is pasted; a lock marks it private until what's pasted has a key's shape,
 * when the app's logo and a tick take its place. At the end of the first name, the way to the
 * site the keys come from, as a quiet link (where to find them there one hover away). Under the
 * fields, Save, the one main action: a quiet wash pill until something is pasted, then ink.
 *
 *   API key                       Get a key ↗
 *   | (🔒)                                👁 |
 *   [               Save key               ]
 */
export function AppKeysNeeded({
  app,
  focusRef,
  onSaved,
  cancel,
  size = "lg",
}: {
  readonly app: AppWire;
  /** The first field, for a sheet that opens with the cursor in it. */
  readonly focusRef?: Ref<HTMLInputElement>;
  /** Told once every key it asked for is saved. */
  readonly onSaved?: () => void;
  /** The way back, beside Save, for a form opened from a button. */
  readonly cancel?: ReactNode;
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
        className={cn(buttonVariants({ variant: "link" }), "gap-1 text-caption sm:text-caption")}
      >
        {needed.length > 1 ? "Get keys" : "Get a key"}
        <ArrowUpRight aria-hidden className="size-3.5" />
      </a>
    </Tip>
  ) : null;
  return (
    <section aria-label={`${needed.length > 1 ? "Keys" : "Key"} to use ${app.name}`}>
      <KeyForm
        settings={needed}
        app={app}
        focusRef={focusRef}
        onSaved={onSaved}
        help={link ? [] : help}
        where={where}
        cancel={cancel}
        size={size}
      />
    </section>
  );
}

/**
 * The keys an app holding the owner's money still needs before it can trade, as its sheet's main
 * action under the money: one ink pill, which opens their fields in its place. The money there
 * comes first, and the owner may not want to give them.
 *
 *   [            🔑 Add keys to trade            ]
 */
export function AddKeys({
  app,
  onSaved,
}: {
  readonly app: AppWire;
  readonly onSaved?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const count = keysNeeded(app).length;
  if (count === 0) return null;
  return (
    <AutoHeight>
      {open ? (
        <div className="pt-1">
          <AppKeysNeeded
            app={app}
            size="md"
            onSaved={onSaved}
            cancel={
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            }
          />
        </div>
      ) : (
        <Button className="w-full" onClick={() => setOpen(true)} data-testid="app-add-keys">
          <KeyRound aria-hidden />
          {count > 1 ? "Add keys to trade" : "Add a key to trade"}
        </Button>
      )}
    </AutoHeight>
  );
}

/**
 * The moment an app's last key went in, as it now stands: connected only when it's on, since a
 * key saved never turns on an app the owner turned off (whose sheet's action is "Turn on").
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
            <KeyRow key={setting.key} setting={setting} app={app} />
          ) : (
            <FileRow key={setting.key} setting={setting} settingsFile={settingsFile} />
          ),
        )}
      </Group>
    </Section>
  );
}

/** Save before anything is pasted: Halo's wash pill with its words at 45% ink. */
const NOT_YET = "disabled:bg-wash disabled:text-ink-3 disabled:opacity-100";

/** What was typed for each key, by the key's name. */
type TypedKeys = Readonly<Record<string, string>>;

/**
 * What a pasted key looks like: one unbroken run of a key's characters, long enough to be one.
 * An app says no shape of its own for its keys, so this is the shape every key has; a sentence,
 * a half-copied key or a stray word doesn't take the tick.
 */
const KEY_SHAPE = /^[\w.:+/=-]{16,}$/u;

/** A key's name as its field says it, without the app's name the sheet says already: "API key". */
function fieldName(label: string, app: Pick<AppWire, "name"> | undefined): string {
  const named = app ? `${app.name} ` : null;
  if (!named || !label.startsWith(named) || label.length === named.length) return label;
  const rest = label.slice(named.length);
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/**
 * One field for each key, stacked, each under its name (the whole name read aloud), and one Save
 * for all of them. What is typed lives in this component alone and goes only to core's
 * `/private/:id`, all of it in one request, which saves none of it if the service refuses one;
 * core's refusal is said in its own fixed words, which never repeat what was typed. `where` is
 * the way to the site the keys come from, at the end of the first field's name; `cancel` the way
 * back, beside Save.
 */
function KeyForm({
  settings,
  app,
  focusRef,
  help = [],
  where,
  cancel,
  size = "md",
  onSaved,
  onDone,
}: {
  readonly settings: readonly AppSettingWire[];
  /** Whose keys these are: its logo shows in a field once what's pasted there looks right. */
  readonly app?: Pick<AppWire, "id" | "name">;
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
    <div className="flex flex-col gap-3" data-testid="app-key-form">
      <div className="flex flex-col gap-3">
        {settings.map((setting, index) => {
          const value = typed[setting.key] ?? "";
          const looksRight = KEY_SHAPE.test(value.trim());
          return (
            <div key={setting.key} className="flex flex-col gap-2">
              {/* Its name over it, which stays once something is pasted (the field reads its
                  whole name aloud); the way to the site the keys come from at the first's end. */}
              <span className="flex min-h-5 items-center justify-between gap-3 ps-1">
                <span aria-hidden className="text-caption font-medium text-ink-2">
                  {fieldName(setting.label, app)}
                </span>
                {index === 0 ? where : null}
              </span>
              <SecretInput
                label={setting.label}
                value={value}
                disabled={saving}
                labelHidden
                format={KEY_SHAPE}
                mark={
                  looksRight && app ? (
                    <AppMark id={app.id} name={app.name} size={24} />
                  ) : (
                    <span className="grid size-6 place-items-center text-ink-3">
                      <LockKeyhole className="size-4" />
                    </span>
                  )
                }
                {...(index === 0 && focusRef ? { inputRef: focusRef } : {})}
                onChange={(next) => setTyped((before) => ({ ...before, [setting.key]: next }))}
                onEnter={() => void save()}
              />
            </div>
          );
        })}
      </div>
      {/* Where what is typed goes, which the lock in each field shows. */}
      <p className="sr-only">Saved only on this computer. Your AI never sees it.</p>
      {refused ? (
        <p role="alert" className="text-center text-caption text-danger">
          {refused}
        </p>
      ) : null}
      {help.map((line) => (
        <p key={line} className="text-center text-caption text-ink-2">
          <Linked text={line} />
        </p>
      ))}
      <div className={cn("mt-1 grid gap-2.5", cancel ? "grid-cols-2" : "grid-cols-1")}>
        {cancel}
        <Button
          size={size}
          disabled={filled.length === 0 || saving}
          onClick={() => void save()}
          // Nothing pasted yet: a quiet wash pill, so the field holds the eye, never a grey slab.
          className={cn(filled.length === 0 && NOT_YET)}
        >
          {saving ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
          {saving ? "Saving" : settings.length > 1 ? "Save keys" : "Save key"}
        </Button>
      </div>
    </div>
  );
}

/**
 * A key the app has, or could take: that it is saved (never its value), and a way to replace it
 * or clear it.
 */
function KeyRow({
  setting,
  app,
}: {
  readonly setting: AppSettingWire;
  readonly app: Pick<AppWire, "id" | "name">;
}) {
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
            app={app}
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
