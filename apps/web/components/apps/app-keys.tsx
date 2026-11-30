"use client";

import { appListing, type AppSettingWire, type AppWire } from "@auni/shared";
import { ArrowUpRight, Check, KeyRound, LoaderCircle } from "lucide-react";
import { useState, type Ref } from "react";

import { Mascot } from "@/components/brand/mascot";
import { AutoHeight } from "@/components/motion/auto-height";
import { Group, Tip } from "@/components/page/page";
import { SecretInput, SecretNote, secretRefusal } from "@/components/private-input/secret-input";
import { Button, buttonVariants } from "@/components/ui/button";
import { clearAppSecret, saveAppSecrets, useRefreshApps } from "@/lib/data/apps";

import { keysNeeded } from "./app-standing";
import { Section } from "./sheet-section";

/**
 * The keys an app still needs, each pasted into a private field: saved to Auni's settings file
 * on this computer, in use from Auni's next step with no restart, and never shown again. The
 * site the keys come from sits at the label's end, where to find them there one hover away.
 */
export function AppKeysNeeded({
  app,
  focusRef,
  onSaved,
}: {
  readonly app: AppWire;
  /** The first field, for a sheet that opens with the cursor in it. */
  readonly focusRef?: Ref<HTMLInputElement>;
  /** Told once every key it asked for is saved. */
  readonly onSaved?: () => void;
}) {
  const needed = keysNeeded(app);
  if (needed.length === 0) return null;
  const listing = appListing(app.id)?.settings ?? {};
  const link = needed.flatMap(({ key }) => listing[key]?.link ?? [])[0];
  const help = [...new Set(needed.flatMap(({ help }) => help ?? []))];
  const site = link ? new URL(link).hostname.replace(/^www\./u, "") : null;
  return (
    <Section
      title={
        <>
          <KeyRound aria-hidden />
          {needed.length > 1 ? "Keys" : "Key"}
          <span className="sr-only"> to use {app.name}</span>
        </>
      }
      end={
        link && site ? (
          <Tip tip={help.join(" ") || undefined}>
            <a
              href={link}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "ghost-ink", size: "xs" })}
            >
              {site}
              <ArrowUpRight aria-hidden />
            </a>
          </Tip>
        ) : null
      }
    >
      <KeyForm settings={needed} focusRef={focusRef} onSaved={onSaved} help={link ? [] : help} />
    </Section>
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
    <div className="flex items-center gap-3" data-testid="app-keys-saved">
      {app.on ? (
        <Mascot className="auni-onb-mascot flex-none" size={32} state="celebrating" />
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-ui font-medium text-ink">
          {app.on ? `${app.name} is connected` : many ? "Keys saved" : "Key saved"}
        </span>
        <span className="block text-caption text-muted-foreground">
          {app.on
            ? "Auni can use it right away."
            : `${app.name} is off, so Auni won't use it until you turn it on below.`}
        </span>
      </span>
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
 * A private field for each key an app asks for, a row each in one group: several keys under
 * their names, one key the whole row. Whoever holds what is typed keeps it in its own state.
 */
function KeyFields({
  settings,
  typed,
  onType,
  onEnter,
  disabled,
  focusRef,
}: {
  readonly settings: readonly AppSettingWire[];
  readonly typed: TypedKeys;
  readonly onType: (key: string, value: string) => void;
  readonly onEnter: () => void;
  readonly disabled: boolean;
  readonly focusRef?: Ref<HTMLInputElement> | undefined;
}) {
  return (
    <Group>
      {settings.map((setting, index) => (
        <SecretInput
          key={setting.key}
          label={setting.label}
          value={typed[setting.key] ?? ""}
          placeholder="Paste"
          disabled={disabled}
          inline
          labelHidden={settings.length === 1}
          {...(index === 0 && focusRef ? { inputRef: focusRef } : {})}
          onChange={(value) => onType(setting.key, value)}
          onEnter={onEnter}
        />
      ))}
    </Group>
  );
}

/**
 * One field for each key, and one Save for all of them. What is typed lives in this component
 * alone and goes only to core's `/private/:id`, all of it in one request, which saves none of it
 * if the service refuses one; core's refusal is said in its own fixed words, which never repeat
 * what was typed.
 */
function KeyForm({
  settings,
  focusRef,
  help = [],
  onSaved,
  onDone,
  onCancel,
}: {
  readonly settings: readonly AppSettingWire[];
  readonly focusRef?: Ref<HTMLInputElement> | undefined;
  /** Where to get them, said under the fields where no link to the site does. */
  readonly help?: readonly string[];
  readonly onSaved?: (() => void) | undefined;
  readonly onDone?: () => void;
  readonly onCancel?: () => void;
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
    <div className="flex flex-col gap-2.5" data-testid="app-key-form">
      <KeyFields
        settings={settings}
        typed={typed}
        onType={(key, value) => setTyped((before) => ({ ...before, [key]: value }))}
        onEnter={() => void save()}
        disabled={saving}
        focusRef={focusRef}
      />
      {refused ? (
        <p role="alert" className="text-caption leading-[18px] text-negative">
          {refused}
        </p>
      ) : (
        help.map((line) => (
          <p key={line} className="text-caption leading-[18px] text-muted-foreground">
            <Linked text={line} />
          </p>
        ))
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SecretNote says="Kept here, hidden from your AI" />
        <div className="flex gap-2">
          {onCancel ? (
            <Button variant="outline" size="sm" disabled={saving} onClick={onCancel}>
              Cancel
            </Button>
          ) : null}
          <Button size="sm" disabled={filled.length === 0 || saving} onClick={() => void save()}>
            {saving ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
            {saving ? "Saving" : "Save"}
          </Button>
        </div>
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
        <div className="px-3.5 py-3 sm:px-4">
          <KeyForm
            settings={[setting]}
            onDone={() => setTyping(false)}
            onCancel={() => setTyping(false)}
          />
        </div>
      ) : (
        <div className="flex min-h-10 items-center gap-3 px-3.5 py-2.5 sm:px-4">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-ui font-medium text-ink">{setting.label}</span>
            <span className="flex items-center gap-1.5 text-caption text-muted-foreground">
              {setting.set && !setting.untried ? (
                <Check aria-hidden className="size-3.5 flex-none text-ink" />
              ) : null}
              {setting.set === "environment"
                ? "Set on this computer"
                : setting.set && setting.untried
                  ? "Saved, not verified yet (couldn't reach the service)"
                  : setting.set
                    ? "Saved"
                    : (setting.help ?? "Not set")}
            </span>
          </span>
          {/* What this computer's own environment sets can't be changed from the app. */}
          {setting.set === "file" ? (
            <Button variant="outline" size="xs" disabled={clearing} onClick={() => void clear()}>
              Clear
            </Button>
          ) : null}
          {setting.set === "environment" ? null : (
            <Button variant="outline" size="xs" onClick={() => setTyping(true)}>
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
      <div className="flex min-h-10 items-center gap-3 px-3.5 py-2.5 sm:px-4">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-ui font-medium text-ink">{setting.label}</span>
          <span className="flex items-center gap-1.5 text-caption text-muted-foreground">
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
            variant="outline"
            size="xs"
            aria-expanded={where}
            onClick={() => setWhere((shown) => !shown)}
          >
            Where?
          </Button>
        ) : null}
      </div>
      {where ? (
        <p className="px-3.5 pb-3 text-caption leading-[1.55] text-muted-foreground sm:px-4">
          This controls what Auni trusts, so set it directly in your settings file:{" "}
          <code className="font-mono text-caption wrap-anywhere text-ink">{setting.env}</code> in{" "}
          <code className="font-mono text-caption wrap-anywhere text-ink">{settingsFile}</code>.
        </p>
      ) : null}
    </AutoHeight>
  );
}

/** A site an app's help names ("example.com"), anywhere in its words. */
const SITE = /\b((?:[a-z0-9-]+\.)+(?:com|io|ai|xyz|org|net|app|dev|fi|trade|exchange))\b/giu;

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
        className="font-medium text-ink underline decoration-foreground/25 underline-offset-2 hover:decoration-foreground/60"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}
