"use client";

import { AUNI_REPO_URL } from "@auni/shared";
import { Archive, Code, FolderOpen, ListChecks, LoaderCircle, Network } from "lucide-react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { Badge } from "@/components/ui/badge";
import { CopyLine } from "@/components/ui/copy-line";
import { useAbout, useDiagnostics, useLogs, useRpcs } from "@/lib/data/system";
import { clockTime } from "@/lib/dates";

import { partName } from "./health";
import { AiMark } from "./marks";
import {
  Disclosure,
  OutLink,
  Refusal,
  RowButton,
  SettingLink,
  SettingsGroup,
} from "./settings-layout";

/**
 * For developers, opened from Health: what a developer reaches for, a row each, in one group under
 * no heading (their names say what they are). The networks Auni reads and sends on, how many at
 * the row's end, open a pane of their own (`NetworksPane`), where the link each reads through is
 * set; then every check as the terminal says it (how many is the list's to count, not the row's),
 * the commands that have the owner's AI look into a problem or back Auni up, where Auni keeps its
 * files with its recent logs, each folded, and its code, with the version running at its end. Most
 * owners never come here.
 *
 *   [ (net)  Networks                    10 > ]
 *   [ (=)    Checks                         > ]
 *   [ [o]    Ask your AI what's wrong       > ]
 *   [ ...                                     ]
 *   [ </>    Auni's code             0.3.0  ^ ]
 */
export function DevelopersPane() {
  const { openSettings } = useAppDialogs();
  const diagnostics = useDiagnostics(true);
  const about = useAbout(true);
  const rpcs = useRpcs(true);
  const findings = diagnostics.data?.findings ?? [];
  const checkedAt = diagnostics.data ? clockTime(diagnostics.data.ranAt) : null;
  const version = about.data?.version.replace(/^v/u, "");
  return (
    <SettingsGroup label="For developers">
      <SettingLink
        icon={<Network strokeWidth={1.75} />}
        label="Networks"
        tip="The link each network reads through: your own, Alchemy's, or a public one"
        value={rpcs.data ? rpcs.data.chains.length : null}
        onClick={() => openSettings("networks")}
      />
      {findings.length > 0 ? (
        <Disclosure id="setting-every-check" row icon={<ListChecks />} title="Checks">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="text-caption text-ink-2">
              {checkedAt ? `Checked at ${checkedAt}` : null}
            </span>
            <RowButton disabled={diagnostics.isFetching} onClick={() => void diagnostics.refetch()}>
              {diagnostics.isFetching ? (
                <LoaderCircle aria-hidden className="animate-spin" />
              ) : null}
              Check again
            </RowButton>
          </div>
          <ul className="-my-1 flex flex-col">
            {findings.map((finding, index) => (
              <li
                key={`${finding.check}-${index}`}
                className="flex items-start gap-3 py-2 not-first:border-t not-first:border-hairline"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-ui font-medium text-ink">
                    {partName(finding.check)}
                  </span>
                  <span className="block text-caption break-words text-ink-2">{finding.says}</span>
                </span>
                {finding.status === "fix" ? <Badge tone="waiting">To fix</Badge> : null}
              </li>
            ))}
          </ul>
        </Disclosure>
      ) : null}
      <Disclosure id="setting-triage" row icon={<AiMark />} title="Ask your AI what's wrong">
        <CopyLine value="auni triage" command />
      </Disclosure>
      <Disclosure id="setting-backup" row icon={<Archive />} title="Back up and restore">
        <div className="flex flex-col gap-2">
          <CopyLine value="auni export" command />
          <CopyLine value="auni import <backup-file>" command />
        </div>
      </Disclosure>
      <Disclosure id="setting-files" row icon={<FolderOpen />} title="Logs and files">
        <div className="flex flex-col gap-4">
          {about.data ? (
            <div className="flex flex-col gap-2">
              <CopyLine label="Data folder" value={about.data.dataDir} />
              <CopyLine label="Settings file" value={about.data.settingsFile} />
            </div>
          ) : null}
          <Logs />
        </div>
      </Disclosure>
      {/* The version running, beside the code it is a version of, its build one hover away. */}
      <OutLink
        icon={<Code />}
        label="Auni's code"
        value={
          version ? (
            <>
              <span className="sr-only">Version </span>
              {version}
            </>
          ) : undefined
        }
        tip={
          about.data
            ? `Auni ${version}, on Node ${about.data.nodeVersion}, ${about.data.platform} ${about.data.arch}`
            : undefined
        }
        href={AUNI_REPO_URL}
      />
    </SettingsGroup>
  );
}

/** The last 200 lines of Auni's log, read once the row opens, keys and tokens taken out. */
function Logs() {
  const logs = useLogs(true);
  if (logs.isError) return <Refusal>Couldn&apos;t read the logs just now.</Refusal>;
  if (logs.isPending)
    return <LoaderCircle aria-hidden className="size-4 animate-spin text-ink-3" />;
  if (logs.data.lines.length === 0)
    return <p className="text-caption text-ink-2">Nothing logged yet</p>;
  return (
    <div className="flex flex-col gap-2">
      <pre className="max-h-[280px] overflow-auto rounded-field bg-well p-3 font-mono text-caption leading-[1.55] break-all whitespace-pre-wrap text-ink">
        {logs.data.lines.join("\n")}
      </pre>
      <div className="flex items-center gap-3">
        <RowButton onClick={() => void navigator.clipboard.writeText(logs.data.lines.join("\n"))}>
          Copy logs
        </RowButton>
        {logs.data.path ? (
          <span className="min-w-0 truncate text-caption text-ink-2">{logs.data.path}</span>
        ) : null}
      </div>
    </div>
  );
}
