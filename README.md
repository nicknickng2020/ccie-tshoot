# CCIE T-Shoot Lab (Enterprise Infrastructure PWA)

專為 CCIE Enterprise Infrastructure 網絡工程師設計嘅 **Troubleshooting 實戰溫故知新 PWA**，支援 **Supabase 帳號登入 + 多裝置自動雲端同步**。

## 核心功能

- **18 條 CCIE EI 真實 CLI 排錯實戰題**：涵蓋 **BGP、OSPF、EIGRP、MPLS/L3VPN、DMVPN、Catalyst SD-WAN、uRPF & RESTCONF Automation**。
- **互動式 Cisco 終端機 + 拓撲圖**：多設備分頁切換、關鍵異常行標示、漸進式 Hint、修復指令複製。
- **SM-2 遺忘曲線排程 + 每日 5 題快測**：優先複習弱項與到期題目。
- **Supabase 帳號雲端同步**：Email + 密碼登入，電腦、手機、平板自動雙向合併進度、個人備忘與自訂踩坑題（由 Postgres Row-Level Security 保護）。
- **完整 PWA 離線支援**：支援 iPhone Safari / Android Chrome「加入主畫面」離線使用。

## 啟用 Supabase 多裝置雲端同步（一次性 2 分鐘設定）

1. 到 [Supabase Dashboard](https://supabase.com/dashboard) 建立一個免費 Project。
2. 在 **SQL Editor** 貼上並執行 [`supabase/schema.sql`](./supabase/schema.sql)。
3. （選填）到 **Authentication → Providers → Email** 關掉 *Confirm email*，註冊後即可免收信即時登入。
4. 到 **Project Settings → Data API / API Keys** 複製 `Project URL` 同 `anon / publishable key`。
5. 在你的 GitHub Repo 的 **Settings → Secrets and variables → Actions** 新增兩個 Repository Secrets：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. 重新執行一次 GitHub Actions 部署後，所有手機與電腦只需直接輸入 Email + 密碼登入即自動同步！
