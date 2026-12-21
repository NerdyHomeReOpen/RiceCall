<!-- Generated from RiceCallBlueprint/docs/readmes/app.md by scripts/sync-readmes.mjs. Do not edit; change the source and run the script. -->
# RiceCall

[官方網站](https://ricecall.com) · [版本下載](https://github.com/NerdyHomeReOpen/RiceCall/releases/tag/latest)

RiceCall 是由社群獨立開發的語音聊天桌面程式。這個 repository 包含 Electron 主程序與 Next.js 畫面；帳號、語音群、頻道等資料由 RiceCall Main Service 提供。職責與契約見 RiceCallBlueprint 的 [`docs/services/app.md`](https://github.com/NerdyHomeReOpen/RiceCallBlueprint/blob/main/docs/services/app.md)。

## 使用聲明

RiceCall（RC 語音）由 NerdyHomeReOpen 獨立開發，與原 RaidCall 開發團隊、伺服器或官方組織無關。所有版本目前皆為測試版本，請自行評估使用風險。帳號、等級、VIP、語音群等資料可能重置、遺失或刪除。

RiceCall 不是 RaidCall 的延續、重製或官方授權版本，也不提供 RaidCall 服務還原、技術支援或帳號資料恢復。本專案由社群以非商業目的開發，內容供學術研究與技術交流。如有版權、商標等疑慮，請聯繫團隊協商。

問題可透過應用程式右上角「意見反饋」、[GitHub Issues](https://github.com/NerdyHomeReOpen/RiceCall/issues) 或 [Discord](https://discord.gg/s86Yra4dUb) 回報。團隊保留對測試資料與服務的最終決定權。

## 下載與參與

一般使用者可從[官方網站](https://ricecall.com)或 [GitHub 最新版本](https://github.com/NerdyHomeReOpen/RiceCall/releases/tag/latest)下載適用平台的安裝檔；下載前請閱讀上方使用聲明。開發者可填寫[參與表單](https://forms.gle/ZowwAS22dGpKkGcZ8)或提交 [Pull Request](https://github.com/NerdyHomeReOpen/RiceCall/pulls)。

## 設定

需要 Node.js 26.13.1（`.node-version`）、Yarn 1.22.22（`corepack enable`），以及目標平台的 Electron 打包工具鏈。

```bash
cp .env.example .env
```

| Key | 用途 | 必填 |
| --- | --- | --- |
| `MAIN_SERVICE_URL` | Main Service 的 HTTP 網址 | 是 |
| `MAIN_SERVICE_WS_URL` | Main Service 的 WebSocket 網址 | 是 |
| `DOCS_BASE_URL` | StaticJson 網址（語系、國家、工作人員清單） | 是 |
| `WEBSITE_PUBLIC_URL` | 網站網址，結尾不加 `/` | 是 |
| `SHOW_PUBLIC_URL` | Show 網址，結尾不加 `/` | 是 |
| `ERROR_SUBMISSION_URL` | 錯誤回報網址 | 否 |

要連測試伺服器時，另建 `.env.dev`，只寫要覆蓋的 key。在登入頁選「切換伺服器」→ 測試伺服器，Main Service、StaticJson、Website、Show 的網址就改用 `.env.dev` 的值（StaticJson 的 Dev 站是 `https://docs-dev.ricecall.com`）；選擇會保存。web 版讀不到 `.env.dev`，測試伺服器的網址在建置時從 `MAIN_SERVICE_DEV_URL`、`MAIN_SERVICE_WS_DEV_URL`、`DOCS_BASE_DEV_URL`、`WEBSITE_PUBLIC_DEV_URL`、`SHOW_PUBLIC_DEV_URL` 寫入。

## 開發

```bash
yarn install --frozen-lockfile
yarn dev            # 同時開 Next.js 與 Electron
yarn dev:web        # 只開 web 版，http://localhost:3000
yarn dev:electron   # 只開 Electron，要先有 web 在跑
yarn verify         # lint、check-names、typecheck、build:ci、test；CI 跑的就是這條
```

`yarn build:ci` 只產生 Next.js 與 Electron 的編譯產物；`yarn build` 另外呼叫 electron-builder 產生目前平台的安裝檔，Linux `.deb` 用 `yarn build:deb`，macOS `.dmg` 用 `yarn build:dmg`。`yarn start` 用已建置的產物啟動 web 與 Electron。

## 部署

功能分支 PR 到 `dev`；發版時開 PR `dev` → `main`，用 merge commit 合併，不要勾刪除分支，否則 `dev` 會被刪掉。

- 正式版：在 `main` 的 commit 打 `X.Y.Z` tag 並推送，`release-main.yml` 建出五個平台並建立 draft release，驗收後以 `gh release edit X.Y.Z --draft=false` 公開。測試版：推 `X.Y.Z-dev.*` tag，`release-dev.yml` 直接建出公開的 prerelease。完整步驟與發版前檢查見 RiceCallBlueprint 的 [`docs/operations/app-release.md`](https://github.com/NerdyHomeReOpen/RiceCallBlueprint/blob/main/docs/operations/app-release.md)。
- 打包用的網址來自 GitHub Environment `dev` 與 `prod` 的 secrets，兩邊都要設；執行的是 tag 指向的 commit 上的 workflow 與設定。
- 某個平台建置失敗時用 `gh run rerun <run-id> --failed` 重跑，不用移動或重推 tag。
- web 版由 Cloudflare Pages 建置：`main` 部署到 `https://app.ricecall.com`，`dev` 部署到 `https://app-dev.ricecall.com`；正式網址與上面五個 `*_DEV_URL` 都設在 Cloudflare Pages 專案的環境變數，少了 `*_DEV_URL` 時 web 版切到測試伺服器會連不上。`.node-version` 是給 Cloudflare Pages 用的，刪掉或降版會讓建置失敗。
- 兩個 release workflow 的建置設定（寫環境檔用 `shell: bash`、`windows-2022`、`macos-15`、`npm install -g --force corepack`、不打 rpm、`fail-fast: false`）都是修過的問題，原因見上面的 Blueprint 文件，不要改回去。
