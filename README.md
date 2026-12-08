# CCIE T-Shoot Lab (Enterprise Infrastructure PWA)

專為 CCIE Enterprise Infrastructure 網絡工程師設計嘅 **Troubleshooting 實戰溫故知新 PWA**。

## 核心功能

- **18 條 CCIE EI 真實 CLI 排錯實戰題**：涵蓋 **BGP、OSPF、EIGRP、MPLS/L3VPN、DMVPN、Catalyst SD-WAN、uRPF & RESTCONF Automation**。
- **互動式 Cisco 終端機 + 拓撲圖**：支援多設備分頁切換、關鍵異常行標示（Clue Highlighting）、漸進式 Hint、修復指令複製。
- **SM-2 遺忘曲線複習排程**：每答完一題按熟悉程度自動排定下次重溫日子，搭配「每日 5 題快測」優先複習弱項同到期題目。
- **個人踩坑題庫 & 備忘錄**：隨時新增自己生產環境遇過嘅故障（CLI + Root Cause + Fix），並支援 JSON 匯出/匯入跨裝置同步。
- **完整 PWA 離線支援**：內建 `manifest.webmanifest` 同 Service Worker (`public/sw.js`)，部署後可於 iPhone Safari / Android Chrome「加入主畫面」離線使用。

## 本地啟動

```bash
npm install
npm run dev
```

## 建置正式版（部署到 Vercel / Netlify / Cloudflare Pages）

```bash
npm run build
```

將生成的 `dist/` 目錄部署到任何靜態託管平台（建議開啟 HTTPS，PWA Service Worker 即可生效）。
