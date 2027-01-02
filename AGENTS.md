# Agent rules

This repository follows the RiceCall Blueprint (`RiceCallBlueprint/`, next to this repository).

## Before you start

1. Read `RiceCallBlueprint/README.md` and the documents in its reading order; it starts with `RiceCallBlueprint/AGENTS.md`.
2. Read `RiceCallBlueprint/docs/services/app.md`: what this repository owns and the contracts it keeps with other repositories.
3. Rules this repository deliberately does not follow are the rows for it in the `### 例外` tables of `RiceCallBlueprint/docs/`; every other rule applies here.

## Before you finish

1. Go through every item of the checklist in `RiceCallBlueprint/AGENTS.md`.
2. Run `yarn verify` here and `node scripts/check-adoption.mjs` in `RiceCallBlueprint/`. Report failures as they are; do not claim the work is done.
3. If the change alters what this repository owns or a contract with another repository, update `RiceCallBlueprint/docs/services/app.md` in the same round.

Before a change that departs from the Blueprint or changes one of its rules, stop and ask the user, as rule 10 of `RiceCallBlueprint/AGENTS.md` describes.

## Notes for this repository

The Blueprint has no module specification for the App; its shared rules apply (code style, environment variables, script order, `yarn verify`). Follow the existing layout under `src/` and do not introduce the Node service or Vue web module layout.

- Screens send every HTTP request (Main Service, StaticJson) through `ipc.*`, implemented in `src/main/` by an `electron.ts` for the Electron main process and a `web.ts` for the web version. Only `src/api/` calls `fetch` and only `src/main/` imports `@/api`; ESLint checks both, because the Electron renderer has no login token and its own calls would get 401.
- Requests never throw: a failure comes back in the `ApiResult`, and a screen that wants to show it calls `showFailure(result.error)` from `@/utils/show-failure`. Session, account and version failures are handled once in `src/main/api/failures.ts`, and `showFailure` skips them.
- Read environment variables only through `src/utils/env.ts` and the `env` block of `next.config.ts`; the renderer gets them from the main process. Add new keys to `.env.example`, `RiceCallBlueprint/docs/readmes/app.md` and both release workflows.
- Use `Logger` from `@/utils/logger`.
- Account, password, username, and channel text limits come from `src/shared/limits.ts` (synced from `RiceCallBlueprint/shared/limits.ts`). Register validation and `MessageInputBox` use them for instant UI hints; Main Service enforces the authoritative rules.

Component layout (`src/components/` & `src/providers/`):

- `src/components/layout/`: Shell frames shared across pages and popups (`auth-header`, `header`, `popup-header`, `window-frame`).
- `src/components/ui/`: Domain-agnostic reusable UI components (`color-picker`, `context-menu`, `emoji-picker`, `image-viewer`, `loading-spinner`, `number-field`, `send-button`, `setting-list`, `tooltip`). Must not import from `features/` or domain-specific `ipc`/`store`.
- `src/components/features/`: Business-coupled components (`action-link`, `announcement-*`, `badge-*`, `favorite-tip`, `level-icon`, `loading-overlay`, `markdown-content`, `maximized-popup`, `message-attachments`, `message-content`, `mic-context-menu`, `notification-*`, `pending-attachment-list`, `request-list`, `status-dropdown`, `unread-message-alert`, `user-info-card`).
- `src/components/views/pages/`: Page view components (`change-environment`, `friend`, `home`, `login`, `register`, `server`).
- `src/components/views/popups/`: Electron/in-app popup view components and `popup-registry.tsx`.
- `src/providers/`: Renderless lifecycle/context providers and runtime managers (`ActionScanner`, `ContextMenu`, `I18n`, `ImageViewer`, `InAppPopup`, `Loading`, `LocateMe`, `SocketManager`, `SoundPlayer`, `StoreSyncer`, `WebRTC`).

File names (`yarn check-names`):

- Directories and ordinary files in `src/`, `scripts/`, `build-deb/` and `build-nsis/` use `kebab-case`; exported classes and types may still use PascalCase identifiers.
- React components under `components/` (`layout/`, `ui/`, `features/`, `views/pages/`, `views/popups/`) and `providers/` use `PascalCase.tsx`; existing `index.tsx` entry points keep their name. `views/popups/popup-registry.tsx` keeps its registry file name.
- Hooks use `usePascalCase.ts` or `usePascalCase.tsx`; other hook support files use `kebab-case`.
- Next.js route files (`page.tsx`, `layout.tsx`, `[parameterName]`) keep their framework names. Files in `public/` and Electron resources are not renamed, since their paths can be referenced from outside.

Styling (Tailwind CSS v4):

- `src/globals.css` is the only stylesheet; components use Tailwind utilities in `className` and add no CSS files or CSS Modules. Conditional classes use template strings; there is no class-merging helper.
- Classes shared by many components (`row`, `col`, `popup-*`, `dialog-*`, `setting-*`, `button`, `tool-button`, `input-box`, `field`, `select-box`, `menu-box`, `floating`, …) live in `@layer components` of `globals.css`, element defaults in `@layer base`, animations as `--animate-*` in `@theme`. Only the highlight.js overrides stay outside the layers.
- Theme colours come from runtime CSS variables: use their tokens (`bg-background`, `text-text-color`, `border-border`, `bg-hover`, `bg-selected`, `text-text-link`, `font-app`) and never hard-code a theme colour.
  Exception: `views/pages/home/index.tsx`, `home/HomePageContent.tsx` and `views/pages/server/MicButton.tsx` set the fixed display font `font-[Arial]` without fallbacks, for the home tagline and the mic button; every other component uses `font-app`.
- Buttons, fields, combo boxes, menus, tabs, tooltips, sliders, scrollbars and the shadow of layers are drawn with the pictures in `public/ctrl`, and the tabs, bars, boxes and buttons of the title bar and the pages (home, friend, server) with theirs in `public/`, all through the shared classes; do not draw one of these controls in a component. The pictures do not follow the theme, except the ones listed in `src/utils/theme-tint.ts`: they are recoloured when the theme changes, so use them through their `--tinted-*` variable of `globals.css` and add a new one to both.
  A picture with several states is cut into `public/ctrl/cells` by `node scripts/cut-control-images.cjs`: add a state to its list, run it, and use the new file in `globals.css`, also in the rule of `body::after` that loads the states in advance (`tests/control-images.test.mjs` checks all of it).
- Every picture in `public/` is used: `yarn check-pictures`, which `yarn test` also runs, fails for one that nothing names, for a path that is not there and for one put together at run time. A picture that waits for a feature stays only with its reason in `scripts/unused-pictures.json`; take the row out when the feature uses it.
- The root font size is 12px and `--spacing` is 4px; write font sizes in px (`text-[13px]`), since `text-sm` and friends are rem-based. Keyword easings are `ease-[ease]`; `grid-cols-[repeat(n,1fr)]` keeps `1fr`.
- `globals.css` scales every picture with `image-rendering: pixelated`, so the pixel-drawn icons and frames stay sharp on a scaled screen; photos, avatars and drawings scale smoothly and are listed in one rule there. Add a new one to that rule, not to its component.
- `row`, `col`, `disabled` and a few markdown classes use `!important`; a utility overrides them only with the important suffix (`flex-row!`).
