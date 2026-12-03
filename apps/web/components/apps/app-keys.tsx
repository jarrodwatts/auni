"use client";

import { appListing, type AppSettingWire, type AppWire } from "@auni/shared";
import { Check, LoaderCircle } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";

import { AutoHeight } from "@/components/motion/auto-height";
import { Group } from "@/components/page/page";
import {
  GetKey,
  KEY_SHAPE,
  SecretInput,
  secretRefusal,
} from "@/components/private-input/secret-input";
import { Button } from "@/components/ui/button";
import { clearAppSecret, saveAppSecrets, useRefreshApps } from "@/lib/data/apps";

import { AppMark } from "./app-mark";
import { keysNeeded } from "./app-standing";
import { Section } from "./sheet-section";

/**
 * Where an app's keys come from: the page the app names, else the site its help names, and that
 * help, said where there is no link. The sheet's head carries the link (GetKey), as a chat's key
 * card's head does.
 */
export function keysFrom(app: AppWire): {
  readonly link: string | undefined;
  readonly help: readonly string[];
  readonly many: boolean;
} {
  const needed = keysNeeded(app);
  const listing = appListing(app.id)?.settings ?? {};
  const help = [...new Set(needed.flatMap(({ help }) => help ?? []))];
  const link =
    needed.flatMap(({ key }) => listing[key]?.link ?? [])[0] ??
    help.flatMap((line) => siteIn(line) ?? [])[0];
  return { link, help, many: needed.length > 1 };
}

/**
 * The keys an app still needs, each pasted into a private field: saved to Auni's settings file on
 * this computer, in use from Auni's next step with no restart, and never shown again. One field
 * for each, drawn as a chat's key card draws its own (the one key field, SecretInput): its name
 * inside it, without the app's name its sheet says already, Paste at its end, and once what's
 * pasted has a key's shape, the app's logo and a tick. Where to get them is the sheet's head's
 * (GetKey) while the key is the whole sheet; with the app's money in the head (`getKey`), it is
 * the fields' own, at the end of their line, so nothing parts the name from its worth. Its close
 * is the way back. Save, the one main action, the ink pill, comes in once something is pasted.
 *
 *   [ API key                         (Paste) ]
 *   [                 Save                    ]      once pasted
 *
 *   Builder                         Get keys ↗       keys sharing a name, the money over them
 *   [ API key                         (Paste) ]
 *   [ Secret                          (Paste) ]
 *   [ Passphrase                      (Paste) ]
 */
export function AppKeysNeeded({
  app,
  focusRef,
  getKey = false,
  onSaved,
}: {
  readonly app: AppWire;
  /** The first field, for a sheet that puts the cursor in it. */
  readonly focusRef?: Ref<HTMLInputElement>;
  /** Where to get them, by the fields: the sheet's head holds its money, not the link. */
  readonly getKey?: boolean;
  /** Told once every key it asked for is saved. */
  readonly onSaved?: () => void;
}) {
  const needed = keysNeeded(app);
  if (needed.length === 0) return null;
  const { link, help, many } = keysFrom(app);
  return (
    <section aria-label={`${needed.length > 1 ? "Keys" : "Key"} to use ${app.name}`}>
      <KeyForm
        settings={needed}
        app={app}
        focusRef={focusRef}
        onSaved={onSaved}
        help={link ? [] : help}
        getKey={getKey && link ? <GetKey href={link} many={many} /> : null}
        size="lg"
      />
    </section>
  );
}

/**
 * The keys an app holding the owner's money still needs before it can trade, as its sheet's main
 * action at its foot, under the money: one ink pill, named for what the keys unlock, which opens
 * their fields in its place (`onOpen`; the sheet then is its keys). The money there comes first,
 * and the owner may not want to give them. Its words say it, as every other main pill's do, with
 * no key drawn in it.
 *
 *   [              Add trading keys              ]
 */
export function AddKeys({ app, onOpen }: { readonly app: AppWire; readonly onOpen: () => void }) {
  const count = keysNeeded(app).length;
  if (count === 0) return null;
  return (
    <Button size="lg" className="w-full" onClick={onOpen} data-testid="app-add-keys">
      {count > 1 ? "Add trading keys" : "Add trading key"}
    </Button>
  );
}

/**
 * The moment an app came on while its sheet is open, said under its name: its last key went in
 * (`keys`, "Connected"), or the owner turned it on (`switch`, "Turned on"); the sheet's logo has
 * Auni glad beside it then. Keys saved for an app that is off say only that: a key never turns on
 * an app the owner turned off (whose sheet's action is "Turn on"), so nothing came on and Auni
 * isn't there. Its name, the title just over it, is read aloud with it.
 *
 *          [logo](auni)
 *            Its name
 *            Turned on
 */
export function CameOn({
  app,
  by = "keys",
}: {
  readonly app: AppWire;
  readonly by?: "keys" | "switch";
}) {
  const many =
    app.settings.filter(({ kind, required }) => kind === "secret" && required).length > 1;
  const said = !app.on
    ? many
      ? "Keys saved"
      : "Key saved"
    : by === "keys"
      ? "Connected"
      : "Turned on";
  return (
    <p role="status" data-testid="app-came-on" className="mt-1 text-body text-ink-2 sm:text-ui">
      <span className="sr-only">{app.name}: </span>
      {said}
    </p>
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

/** What was typed for each key, by the key's name. */
type TypedKeys = Readonly<Record<string, string>>;

/** `words` with its first letter up: "secret" is "Secret". */
function capital(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A key's name as its field says it, without the app's name the sheet says already: "API key". */
function fieldName(label: string, app: Pick<AppWire, "name"> | undefined): string {
  const named = app ? `${app.name} ` : null;
  if (!named || !label.startsWith(named) || label.length === named.length) return label;
  return capital(label.slice(named.length));
}

/**
 * The fields' names, with the word all of several share said once over them, as their group:
 * "Builder API key", "Builder secret" and "Builder passphrase" are "Builder" over "API key",
 * "Secret" and "Passphrase" (2026-12-02, Halo council, apps-2 round 2: the word three times down
 * the fields). One key, or keys sharing no word, have no group.
 */
export function keyNames(
  labels: readonly string[],
  app?: Pick<AppWire, "name">,
): { readonly group: string | null; readonly names: readonly string[] } {
  const names = labels.map((label) => fieldName(label, app));
  const first = names[0]?.split(" ")[0] ?? "";
  const shared =
    names.length > 1 &&
    first !== "" &&
    names.every((name) => name.startsWith(`${first} `) && name.length > first.length + 1);
  return shared
    ? { group: first, names: names.map((name) => capital(name.slice(first.length + 1))) }
    : { group: null, names };
}

/**
 * One field for each key, stacked, each under its name (the whole name read aloud), and one Save
 * for all of them, which comes in once something is typed: a main action that would only wait
 * isn't drawn (2026-12-02, Halo council, apps-2 round 1: a faint grey slab was the loudest thing
 * on a sheet while it did nothing). What is typed lives in this component alone and goes only to
 * core's `/private/:id`, all of it in one request, which saves none of it if the service refuses
 * one; core's refusal is said in its own fixed words, which never repeat what was typed.
 * `cancel` is the way back, beside Save, for a form opened in a row.
 */
function KeyForm({
  settings,
  app,
  focusRef,
  help = [],
  getKey = null,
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
  /** The link to where they come from, at the end of the fields' line. */
  readonly getKey?: ReactNode;
  readonly cancel?: ReactNode;
  /** How big Save is: `lg` where the form is the sheet's foot, `md` inside a row. */
  readonly size?: "md" | "lg";
  readonly onSaved?: (() => void) | undefined;
  readonly onDone?: () => void;
}) {
  const refreshApps = useRefreshApps();
  const [typed, setTyped] = useState<TypedKeys>({});
  const [saving, setSaving] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const filled = settings.filter(({ key }) => (typed[key] ?? "").trim() !== "");
  const ready = filled.length > 0 || saving;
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

  const { group, names } = keyNames(
    settings.map(({ label }) => label),
    app,
  );
  return (
    <div className="flex flex-col gap-3" data-testid="app-key-form">
      {group || getKey ? (
        // Their line: the name they share, at the fields' edge, and where to get them at its end.
        <div className="-mb-1 flex min-h-6 items-center justify-between gap-3 ps-4 pe-1">
          <span aria-hidden className="text-caption font-medium text-ink-2">
            {group}
          </span>
          {getKey}
        </div>
      ) : null}
      <div className="flex flex-col gap-3">
        {settings.map((setting, index) => {
          const value = typed[setting.key] ?? "";
          const looksRight = KEY_SHAPE.test(value.trim());
          return (
            <SecretInput
              key={setting.key}
              label={setting.label}
              value={value}
              disabled={saving}
              labelHidden
              paste
              placeholder={names[index]!}
              format={KEY_SHAPE}
              mark={looksRight && app ? <AppMark id={app.id} name={app.name} size={24} /> : null}
              {...(index === 0 && focusRef ? { inputRef: focusRef } : {})}
              onChange={(next) => setTyped((before) => ({ ...before, [setting.key]: next }))}
              onEnter={() => void save()}
            />
          );
        })}
      </div>
      {/* Where what is typed goes. */}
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
      {cancel || ready ? (
        <div className="mt-1 grid auto-cols-fr grid-flow-col gap-2.5">
          {cancel}
          {ready ? (
            <Button
              size={size}
              disabled={saving}
              onClick={() => void save()}
              className="auni-stagger-in"
            >
              {saving ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
              {saving ? "Saving" : "Save"}
            </Button>
          ) : null}
        </div>
      ) : null}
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
