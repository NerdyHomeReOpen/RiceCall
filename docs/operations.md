# 維運文件

給開發者的本機開發、PR 檢查、發版與建置說明。程式架構看 [README](../README.md)。

## 本機開發

1. Node.js 26.13.1（`.node-version`；`package.json` 的 `engines.node` 要求 >=26）、Yarn 1.22.22（`corepack enable`）。
2. `cp .env.example .env`，填 `MAIN_SERVICE_URL`、`MAIN_SERVICE_WS_URL`、`DOCS_BASE_URL`。
3. `yarn install --frozen-lockfile`，然後：

| 指令 | 用途 |
| --- | --- |
| `yarn dev` | 同時開 Next.js（web）和 Electron |
| `yarn dev:web` | 只開 web 版，瀏覽器看 `http://localhost:3000` |
| `yarn dev:electron` | 只開 Electron（要先有 web 在跑） |
| `yarn verify` | lint、命名檢查、型別、`build:ci`、測試；PR 的 CI 跑的就是這條 |
| `yarn build` | `build:ci` 加 electron-builder，產生目前平台的安裝檔 |

### 連 dev 伺服器

1. 建 `.env.dev`，key 跟 `.env` 一樣，寫 dev 伺服器的網址。
2. 開 App，登入頁選「切換伺服器」，選測試伺服器。選擇會存起來，之後啟動沿用。

`.env.dev` 會疊在 `.env` 上，所以只需要寫要覆蓋的 key。

## 環境變數

只有這四個 key，都由 `src/utils/env.ts` 讀取；Next.js 端另由 `next.config.ts` 的 `env` 區塊帶入。新增 key 時兩處和 `.env.example` 一起改。

| Key | 用途 | 必填 |
| --- | --- | --- |
| `MAIN_SERVICE_URL` | Main Service 的 HTTP 網址 | 是 |
| `MAIN_SERVICE_WS_URL` | Main Service 的 WebSocket 網址 | 是 |
| `DOCS_BASE_URL` | 靜態 JSON 的網址（語系、國家、工作人員清單） | 是 |
| `ERROR_SUBMISSION_URL` | 錯誤回報網址 | 否 |

打包時 workflow 會從 GitHub secrets 寫成 `.env` 和 `.env.dev`，electron-builder 再放進安裝檔，變成 `app.env` 和 `app.env.dev`。`.env.dev` 在打包時只有 `MAIN_SERVICE_URL`、`MAIN_SERVICE_WS_URL`，來源是 secrets `MAIN_SERVICE_DEV_URL`、`MAIN_SERVICE_WS_DEV_URL`。環境變數的值不要貼進 issue、PR 或 log。

## 分支與 PR 檢查

- `dev` 是開發線，`main` 是正式線。功能分支開 PR 到 `dev`。
- PR 會跑：
  - `Lint and Build` 的 `verify`（`yarn verify`，`yarn install` 在 CI 上可能要好幾分鐘）。
  - Cloudflare Pages 兩個專案：`ricecall` 是預覽，`ricecall-webapp-main` 從 `main` 部署正式 web 版。
- 發版時開 PR `dev` -> `main`，用 merge commit 合併，**不要勾刪除分支**，否則 `dev` 會被刪掉。

## 發版

### 正式版

1. 確認 main 上的版本號：`package.json` 的 `version` 要是這次要發的 `X.Y.Z`。
2. **確認伺服器允許這個版本**。Main Service 用環境變數 `SERVER_ALLOWED_VERSION`（semver range，例如只放行 0.4.x 的 `^0.4.0`）限制可連線的 App 版本；不在範圍內的舊版 App 會收到 `Version too low`。要升 minor 或 major（例如 0.4 到 0.5），先請維運改伺服器的範圍，再發版。
3. 在 main 的目標 commit 上打 tag 並推送：

   ```bash
   git tag 0.4.1 <commit>
   git push origin 0.4.1
   ```

   tag 格式必須是 `X.Y.Z`（`release-main.yml` 的觸發條件）。workflow 用的是 tag 那個 commit 上的版本。
4. `release-main.yml`（environment `prod`）建出 win-x64、win-ia32、mac-x64、mac-arm64、linux-x64，最後建立 **draft** release。draft 只有 repo 成員看得到。
5. 到 draft 下載安裝檔驗收（至少裝一次 Windows、確認能登入）。
6. 公開：

   ```bash
   gh release edit 0.4.1 --draft=false --repo NerdyHomeReOpen/RiceCall
   ```

公開之後，`releases/latest` 就指向這個版本，已安裝的 App 會自動更新。

某個平台失敗時，用 `gh run rerun <run-id> --failed` 重跑失敗的 job，不用移動或重推 tag。mac 偶爾排不到 runner，也是這樣處理。

### 測試版

推 `X.Y.Z-dev.*` tag（例如 `0.4.1-dev.3`）會觸發 `release-dev.yml`，**直接建立公開的 prerelease**，沒有 draft 這一關。要先在自己的分支驗證再推 tag。測試版用 `electron-builder-dev.json` 打包。

### 自動更新

`electron-updater` 用 `provider: github`，看這個 repo 的 `releases/latest`，所以只有公開的正式版會推給一般使用者。在系統設定把更新頻道選成 dev 的使用者會另外看 prerelease。

## Web 版

web 版由 Cloudflare Pages 部署（`ricecall-webapp-main` 從 `main` 建置）。repo 根目錄的 `.node-version`（26.13.1）是給 Cloudflare Pages 用的，因為 `engines.node >=26`，刪掉或降版會讓建置失敗。

## 建置設定的原因（不要改回去）

這些是 #275～#279 修掉的問題，`release-main.yml` 和 `release-dev.yml` 都已套用。

- **寫環境檔的步驟要 `shell: bash`**：Windows runner 預設是 pwsh，不會展開 `"$VAR"`，環境檔會寫出空值，打包出來的 App 連不上伺服器。
- **Windows 固定 `windows-2022`**：`windows-latest` 已經是 VS 2026，舊版 node-gyp 找不到它。
- **mac 用 `macos-15`**：`macos-14` 已停用，job 會一直排不到。
- **`npm install -g --force corepack`**：Windows image 已經裝了 yarn，不加 `--force` 會因檔案已存在而失敗。
- **Linux 不打 rpm**：只出 AppImage 和 zip（deb 用 `yarn build:deb` 自己建）。
- **matrix `fail-fast: false`**：一個平台失敗不要取消其他平台，才能只重跑失敗的那個。
