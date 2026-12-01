<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# The web app

`next dev` writes the block above; leave it as it is. Below, paths are under `apps/web/`. The app
reads and writes only through core: the browser calls `/core` on this origin, which `proxy.ts`
passes on to core, so the owner's session cookie stays the web app's own
(`lib/core.ts`). `pnpm --filter @auni/web dev -H 0.0.0.0` opens `pnpm dev`'s web app to the
network on purpose, as a later `-H` wins.

- Pages: `app/`. Whose browser this is: `components/auth/owner-provider.tsx`, which spends the
  pairing link's code (`/app#pair=<code>`) as the app loads, and `owner-gate.tsx` (the honest
  states: not paired, link used, Tailscale only, starting, no database, moved), each read again
  by itself until the app can open: Auni, a title and one way on, centred (`gate-screen.tsx`).
- First run is the owner's first take (`components/first-run/first-take.tsx`, at `/app/new`):
  the question, a one-line box (the words and Send), the starting points as one centred block,
  and Bring your wallet in the page's corner while core offers it. Only an AI that can't think
  stops it (`pick-your-ai.tsx`; one AI's screen is its sign-in). Each step is a stage
  (`stage.tsx`): centred on a computer, the way on at a phone's foot; the take's (`TakeStage`)
  keeps Auni, the question and the box where `TakeHero` does. The take's chat finishes it (core's
  `POST /places/chat`, which makes the wallet, else the first move; `finish.ts` mirrors it); one
  the owner already has comes in before that (`bring-wallet.tsx`). Chat fallbacks: `brain-needed.tsx`, `spare-key.tsx`.
- Settings (`components/settings/`): one Halo sheet as tall as what it holds, its top fixed (`settings-dialog.tsx`),
  one thing at a time: its list (`settings-nav.tsx`: each pane with how it stands; search from the
  keyboard) or a pane pushed over it, back to the list or closed from its bar. Five panes over `/me`,
  `/brains`, `/apps` and `/system/*` (`lib/data/system.ts`): You, AI, Wallet, Devices (this
  computer, its service and handover; then browsers, Telegram and adding a device) and Health (checks, updates, help;
  network links and tools under For developers); `?settings=<pane>` or `open`. Rows: `settings-layout.tsx`.
- The owner's AI, made ready from any device: `components/brains/brain-row.tsx`, one row a brain
  on core's `GET /brains` (`lib/data/brains.ts`): installing its CLI, or its own sign-in
  (`brain-sign-in.tsx`: a code and its page, or the page and a code pasted back to its prompt).
  First run's ask for a brain and a brain's sheet both show it.
- A new take (`/app/new`): `components/app/conversation-welcome.tsx`, the hero (`TakeHero`: the
  box's top 5rem above the middle, Auni and the question over it, nothing moving it), the chat's
  own box with Spending in it (sent with the first message as `actMode` and `budgetUsd`), and the
  starting points core wrote (`starting-points.tsx`, a centred block of rows, stepping aside
  while a sheet the box opened is up).
- A chat's timeline (`components/conversation/`): each answer is Auni at 20px in its margin, its
  state saying where the answer is (`turn-body.tsx`), and its words; while it runs, one line of
  the step under way. Once it ends, its steps fold behind the marks of where it went and how
  many (`turn-line.tsx`), opening to what each found (`turn-work.tsx`, `step-row.tsx`,
  `work-log.tsx`; `turn-model.ts`); words and cards never fold. An answer that only read the
  owner's money opens with its split by take. Words render as they stream
  (`components/ai-elements/message.tsx`). The owner's words are the only bubble; copy and time
  sit under each on hover (`components/app/conversation-message.tsx`). Failures are told where
  they happened (`thread-failure-notice.tsx`): a stopped answer ends on one line, words that may
  not have arrived say so, words that didn't stay on the box.
- A secret the owner types goes only in a `PrivateInput` (`components/private-input/`), to core's
  `/private/:id` (`lib/data/private.ts`): never a form, a query cache, storage or a thread.
- Live updates: `lib/data/live.ts`, one stream from core's `GET /live` for the whole tab; after a
  drop the browser comes back by itself and reads again in whole whatever it may have missed.
- Reading and writing core's data: `lib/data/` (one file per area: threads, actions, portfolio...).
- Cards: `components/cards/`. A money move, a plan or an ask that waits on the owner is never in
  the thread: it docks above the composer (`components/cards/dock/`, the design's money moment).
  `money-dock.tsx` holds the waiting cards (the newest in front, the rest as edges over it) and
  `dock-stage.ts` moves them; `move-sheet.tsx` is one sheet, 520px wide at most, drawn only from
  the sealed card (`sheet-model.ts`: caption, one big number, details on a tap, the hold, Decline
  as quiet words under it; once sent the pill goes back to ink with its tick). Allowing is a hold
  (`hold.ts`, every no-accidental-allow rule, tested); a tap asks only for an ask that can't
  move money. Once answered it folds into its receipt, a wash stub: logos, past tense, money
  moved (never a price or a sum asked), a second line only when it didn't simply go; one not
  made says so first ("Didn't buy Coinbase", why under it) (`receipt-row.tsx`, `settle.ts`); its Try
  again is the same hold (`hold-pill.tsx`), which the thread draws (`agent-card.tsx`);
  `dock-board.tsx` keeps a card in exactly one of the two.
  Its sound and taps: `feedback.ts`, switched off in Settings. A secret it asks for docks too,
  as its private field (`secret-sheet.tsx`). What only reports (money in, a venue's own act) is
  a receipt too (`QuietRow`, `receipt-row.tsx`); an offer to post feedback is quiet words, or,
  asking for an app a move went without, in that move's receipt (`app-wishes.ts`). What
  the owner can post to Auni's GitHub: `components/feedback/` (`feedback-body.tsx`, shared by
  `feedback-card.tsx` and the report a failed card or an app's sheet opens).
- Tool names the web knows: `packages/shared/src/tools.ts` (an app's from `apps.generated.ts`).
- The shell (`components/places/`): from 768px the sidebar (`sidebar.tsx`), hidden by the glyph
  by its wordmark (Mod+B) and dragged to resize: New take with search at its end, then each chat
  in one place (`place-list.tsx`, `use-places.ts`): pinned, Needs you (its label leads to its
  page), Takes while core's `GET /takes` lists it (`use-takes.ts`), Chats, Archived; at its foot
  Apps, Settings and Money's total. A row (`chat-row.tsx`) is one line: marks (`place-marks.tsx`),
  title, and only Auni working or Failed at its end (`attention.ts`). Under 768px the floating
  tab bar (`tab-bar.tsx`: Chats, Money, Needs you as its count, More's sheet, an ink New take,
  one pill); a chat is pushed over it, with a way back. Needs you (`needs-you-place.tsx`): a row
  per card in a centred column. The shell sets `--sidebar-width`, `--header-start` and
  `--tab-bar-room`: a page keeps clear of the bar, or scrolls under it (`data-under-tabs`).
  Every place wears `PlaceHeader`; a chat's title waits while the first words it repeats show
  (`title-echo.ts`). A chat (`chat-place.tsx`) has details (`details-card.tsx`, a float column at
  its right, `thread-inspector-pane.tsx`): its worth, Auto, watches, notes, moves, AI.
  Mod+K (a phone: Chats' head) opens the palette (`search-palette.tsx`, `search-panel.tsx`).
- The composer (`components/app/composer.tsx`, frame in `composer-shell.tsx`): one wash card at
  every width, `controls` along its foot, then Send (an ink circle), `below` it first run's chips,
  and a `dock` slot on its top edge, behind it, where a chat's money sheet rises from (`resetKey`
  starts the box afresh, never the dock: a sheet mid-move carries on). A chat's box is a one-line
  `pill` (`composer-controls.tsx`): the words, Auto's chip while on
  (`autonomy-picker.tsx`; Auto is granted only by the hold), Send; only words and Send while a
  card is docked. The AI is picked in place in the chat's details (`model-picker.tsx`: models,
  Effort five stops), and in a new take's box by Send. Sheets hang off the box
  (`composer-popover.tsx`); a chat's thread makes room for one.
- Pages (Money, Apps, Settings) speak Halo's page language, `components/page/page.tsx`:
  `PageScroll`, `PageSection`/`SettingsSection`, `Group`, `SettingRow`, `Fold`, `DefLine`, and
  `Tip`, an explanation one hover or tap away (and read aloud) in place of a line of words.
- Money (`/app`, `components/portfolio/money-screen.tsx`): one centred column under a bar that
  only names it. The total, its change, Withdraw and Add money, the value's calm line
  (`value-chart.tsx`, `calmLine`) and its periods (`money-overview.tsx`); one list on the paper
  of where the money is, each take (a take of one thing named by it when that's shorter,
  `takeNames`), Cash and Other a row that opens where it stands into a wash card, its chevron
  turned, what it holds under its name (`money-rows.tsx`); Recent; a receipt is Halo's dialog,
  a sheet on a phone (`components/activity/activity-receipt.tsx`).
- Apps (`/app/apps`): `components/apps/`, on core's `GET /apps` (`lib/data/apps.ts`): the list
  (`apps-screen.tsx`) and each app's sheet (`app-sheet.tsx`): what is held there, its keys
  (`app-keys.tsx`, each a `SecretInput` to its private field), its switch, and for one Auni
  itself runs on, its jobs as three stops (`app-jobs.tsx`).
- The look is Halo, Auni's own, as tokens (`app/tokens.css`), each colour
  `light-dark(light, dark)`: `paper`, `sheet` (what floats), `wash` (fields, the composer,
  groups), `raised`, `ink` with `ink-2` (secondary) and `ink-3` (icons), `hairline`, `hover`;
  Auni's cobalt (`auni`) only for the mascot, the hold's light, focus, selection and links;
  `danger` only for a failure or a destructive confirm. Gains and losses are ink with a sign:
  no green, amber, tints or gradients. Type is Geist, Geist Mono for addresses and keys only
  (`app/fonts.ts`), on Halo's scale (`text-caption` 12 to `text-money-hero` 64; a control
  `text-body sm:text-ui`), 300 to 600, never bold. Corners `rounded-inner`, `-field`, `-stage`,
  `-sheet`, `-full`; one `shadow-float` (and `shadow-knob`), never a border round a surface;
  `focus-ring`, `-inset`, `focus-field`; `wash-surface` raises the fields on a wash. Every list
  on a page is a wash stage (`Group`) of rows, each row's mark 16px in. `app/tokens.test.ts` fails a
  colour, size, radius, shadow or weight written in, a retired name, and a pair under AA.
  Motion (`lib/motion.ts`): what the owner can grab rides `springTo` (`settle`, `quick`).
- Primitives (`components/ui/`), every button a pill: `Button` (`primary` ink, `secondary`
  wash, `ghost`, `destructive` red words, `danger` a red pill (a confirm's verb), `link` cobalt; `xs` to `lg` 52px, a 44px hit area on touch),
  `Input`/`inputClass`, `Badge`, `Card`, `Row`/`Rows`, `Section`, `Tooltip`, `DropdownMenu`,
  `Dialog` (a paper sheet; `DialogFooter` is equal halves or one full width; a confirm opens
  focused on its question, no answer ringed), `AuniSheet`, `ConfirmDialog`, `Switch`, `ChoicePills`, `Skeleton`, `Empty`, `CopyLine`, `Address` (groups
  of four, none standing out; `shortAddress` in lists only), `Money` (half-size cents) and the
  toaster (`sonner.tsx`: one pill, no icon, under the bar, or on a phone over the tab bar or box and its card; a failure's Try again is its action). Auni is `<Auni state size />` (`components/brand/auni.tsx`,
  its art only in `auni-art.tsx`), never on money; then `Wordmark`, the owner's `OwnerInitial`,
  and `NoMark`/`AppMark` for a logo with no mark, never initials.
- The look: light, unless the owner picks another in Settings (Dark, or
  one an app brings, its theme, copied by `pnpm gen` into `app/app-themes.generated.css`).
  `lib/look.tsx` keeps the choice on the device and wears it as `data-theme`;
  `lib/look-first.ts` is the script `app/layout.tsx` runs before the first paint.
- Money in and out: Add money (`components/money/portal/`), Withdraw (`components/withdraw/`)
  and the wallet's keys, each a `MoneySheet` (`components/money/money-sheet.tsx`): Halo's sheet,
  `MoneySheetHead`, `MoneySheetBody`, then a `DialogFooter`. Withdraw sends by the cards' own
  hold (`HoldPill`, `hold-pill.tsx`: an ink pill Auni's light fills), so all money out is one act.
