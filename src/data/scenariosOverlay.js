export const OVERLAY_SCENARIOS = [
  // ======================== DMVPN & IPsec (2) ========================
  {
    id: 'dmvpn-01',
    code: 'TT-DMVPN-01',
    domain: 'DMVPN',
    difficulty: 'Core',
    title: 'DMVPN Phase 3 通係通，但 Spoke-to-Spoke 永遠繞經 Hub 唔建直連隧道！',
    tags: ['DMVPN Phase 3', 'NHRP Redirect', 'NHRP Shortcut', 'mGRE'],
    symptom:
      '公司升級去 DMVPN Phase 3（Hub 已經對 Tunnel0 做咗 `ip summary-address eigrp 100 10.0.0.0/8`）。Spoke1 ping Spoke2 完全通，但 `traceroute` 每次都依然經 Hub (172.16.0.1)，`show dmvpn` 亦見唔到任何 Dynamic Spoke-to-Spoke Tunnel 建立！',
    topology: {
      nodes: [
        { id: 'Hub', label: 'R1 (Hub)', sub: '172.16.0.1', x: 290, y: 38, kind: 'router', alert: true },
        { id: 'S1', label: 'Spoke1', sub: '10.1.0.0/24', x: 115, y: 122, kind: 'router', alert: true },
        { id: 'S2', label: 'Spoke2', sub: '10.2.0.0/24', x: 465, y: 122, kind: 'router' },
      ],
      links: [
        { from: 'Hub', to: 'S1', label: 'Traffic hairpins Hub!' },
        { from: 'Hub', to: 'S2', label: 'Traffic hairpins Hub!' },
        { from: 'S1', to: 'S2', label: 'No Dynamic Shortcut!', fault: true },
      ],
    },
    terminals: [
      {
        device: 'R1 (Hub)',
        command: 'show running-config interface Tunnel0',
        clueLines: [5, 6, 7],
        output: `R1#show running-config interface Tunnel0
interface Tunnel0
 ip address 172.16.0.1 255.255.255.0
 no ip redirects
 ip mtu 1400
 ip nhrp authentication DMVPNKEY
 ip nhrp map multicast dynamic
 ip nhrp network-id 100
 ip summary-address eigrp 100 10.0.0.0 255.0.0.0
 tunnel source GigabitEthernet0/0
 tunnel mode gre multipoint`,
      },
      {
        device: 'Spoke1',
        command: 'show running-config interface Tunnel0 & show ip nhrp shortcut',
        clueLines: [7, 13],
        output: `Spoke1#show running-config interface Tunnel0
interface Tunnel0
 ip address 172.16.0.11 255.255.255.0
 no ip redirects
 ip nhrp authentication DMVPNKEY
 ip nhrp map 172.16.0.1 203.0.113.1
 ip nhrp map multicast 203.0.113.1
 ip nhrp network-id 100
 ip nhrp nhs 172.16.0.1
 tunnel source GigabitEthernet0/0
 tunnel mode gre multipoint

Spoke1#show ip nhrp shortcut
! (Empty)`,
      },
    ],
    hints: [
      '喺 DMVPN Phase 3，Hub 做咗 Summary Route，Spoke 嘅路由表 Next-Hop 永遠指向 Hub。咁 Spoke 點樣知道可以直連對端 Spoke？',
      '需要 Hub 發出 NHRP Traffic Indication 訊息，以及 Spoke 願意接收該訊息去改寫本地 CEF 表。檢查下兩邊 Tunnel0 少咗邊兩條核心指令？',
    ],
    options: [
      {
        id: 'a',
        text: 'Hub 做咗 EIGRP Summary 係唔合法嘅，DMVPN Phase 3 唔准喺 Hub 做路由彙總',
        whyWrong: '剛好相反！允許 Hub 做 Summary（甚至只派一條預設路由 `0.0.0.0/0`）正正係 DMVPN Phase 3 相比 Phase 2 最大嘅擴展性優勢！',
      },
      {
        id: 'b',
        text: 'Hub 欠缺 `ip nhrp redirect`，Spoke 欠缺 `ip nhrp shortcut`！冇呢對指令，Hub 唔會發 NHRP Traffic Indication，Spoke 亦唔會動態覆寫 CEF (NHO) 建立直連隧道',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'Spoke1 同 Hub 都設咗 `no ip redirects`，所以阻斷咗 NHRP Redirect 訊息',
        whyWrong: '`no ip redirects` 關嘅係 ICMP Redirect（而且係 DMVPN 官方最佳實踐！），同 `ip nhrp redirect` 完全係兩回事。',
      },
      {
        id: 'd',
        text: 'Spoke1 需要改成 `tunnel mode gre ip` (P2P GRE) 先可以啟動 Phase 3 Shortcut',
        whyWrong: 'P2P GRE 只可以對單一目的地，Phase 2 同 Phase 3 Spoke 都必須係 `tunnel mode gre multipoint` (mGRE) 先可以動態直連其他 Spoke！',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! Hub 端開啟 NHRP Redirect：
R1(config)# interface Tunnel0
R1(config-if)# ip nhrp redirect

! 所有 Spoke 端開啟 NHRP Shortcut：
Spoke1(config)# interface Tunnel0
Spoke1(config-if)# ip nhrp shortcut`,
    verificationCmd: 'Spoke1# show ip nhrp shortcut  &  show ip cef 10.2.0.0/24  ! 應見到 H (NHRP) entry 及 Next-Hop 變為 172.16.0.12',
    explanation:
      'DMVPN Phase 3 運作流程：\n1. 第一個封包由 Spoke1 照常去 Hub。\n2. Hub 見到封包從 Tu0 入又從 Tu0 出，因為有 **`ip nhrp redirect`**，會回傳一個 **NHRP Traffic Indication** 通知 Spoke1「其實你可以直接問 Spoke2」。\n3. Spoke1 因為有 **`ip nhrp shortcut`**，收到 Indication 後會發起 NHRP Resolution Request 取得 Spoke2 嘅公網 NBMA IP，並喺 RIB/CEF 寫入動態 Shortcut 覆寫原本指向 Hub 嘅 Summary Route，之後所有封包直接 Spoke-to-Spoke！',
    gotcha:
      '順手記住口訣：**Hub 負責 Redirect，Spoke 負責 Shortcut**。另外千萬唔好將 `no ip redirects` (ICMP) 同 `ip nhrp redirect` (NHRP) 撈亂！',
  },

  {
    id: 'dmvpn-02',
    code: 'TT-DMVPN-02',
    domain: 'DMVPN',
    difficulty: 'Trap',
    title: 'GRE / DMVPN 隧道每隔幾秒就斷：%TUN-5-RECURDOWN！',
    tags: ['DMVPN', 'GRE', 'Recursive Routing', 'FVRF'],
    symptom:
      '新接駁嘅 Branch Router (R2) 起好 GRE / DMVPN Tunnel0 並啟動 OSPF 後，Tunnel0 瘋狂 Up/Down 抖動，Console 不停彈出 `%TUN-5-RECURDOWN`！',
    topology: {
      nodes: [
        { id: 'R2', label: 'R2 (Branch)', sub: 'Underlay Gi0/0', x: 135, y: 78, kind: 'router', alert: true },
        { id: 'ISP', label: 'Internet / WAN', sub: 'Underlay', x: 295, y: 78, kind: 'cloud' },
        { id: 'R1', label: 'R1 (Hub)', sub: 'NBMA 198.51.100.1', x: 465, y: 78, kind: 'router' },
      ],
      links: [
        { from: 'R2', to: 'ISP', label: 'Static 0/0 -> ISP' },
        { from: 'ISP', to: 'R1', label: '198.51.100.0/24' },
        { from: 'R2', to: 'R1', label: 'Tunnel0 learns 198.51.100.1 via Tu0!', fault: true },
      ],
    },
    terminals: [
      {
        device: 'R2 (Branch)',
        command: 'show logging & show ip route 198.51.100.1',
        clueLines: [2, 3, 7, 8],
        output: `R2#show logging | include RECURDOWN|Tunnel0
*Dec  8 04:31:02.110: %LINEPROTO-5-UPDOWN: Line protocol on Interface Tunnel0, changed state to up
*Dec  8 04:31:05.412: %TUN-5-RECURDOWN: Tunnel0 temporarily disabled due to recursive routing
*Dec  8 04:31:05.412: %LINEPROTO-5-UPDOWN: Line protocol on Interface Tunnel0, changed state to down

R2#show ip route 198.51.100.1
Routing entry for 198.51.100.0/24
  Known via "ospf 1", distance 110, metric 1001, type intra area
  * 172.16.0.1, from 10.1.1.1, via Tunnel0`,
      },
      {
        device: 'R1 (Hub)',
        command: 'show running-config | section router ospf',
        clueLines: [3],
        output: `R1#show running-config | section router ospf
router ospf 1
 network 0.0.0.0 255.255.255.255 area 0`,
      },
    ],
    hints: [
      '睇 R2 嘅 `show ip route 198.51.100.1`：要去 Tunnel Destination `198.51.100.1`，R2 竟然指咗去 **`via Tunnel0`**！',
      '點解 R2 會經 Tunnel0 學到 `198.51.100.0/24`？望下 R1 條極危險嘅 OSPF 指令 `network 0.0.0.0 255.255.255.255 area 0`！',
    ],
    options: [
      {
        id: 'a',
        text: 'Tunnel0 嘅 Keepalive 超時時間太短，導致被系統誤判為 Recursive Routing',
        whyWrong: 'Keepalive 超時唔會觸發 `RECURDOWN`；呢個 log 100% 代表 Tunnel Destination 嘅路由出口指返入 Tunnel 自己。',
      },
      {
        id: 'b',
        text: 'Hub 嘅 `network 0.0.0.0 255.255.255.255 area 0` 將 Underlay 公網介面 `198.51.100.0/24` 宣告咗入 Overlay OSPF！R2 透過 Tunnel0 學到比預設路由更精確嘅 `/24`，令 Tunnel 目的地指向 Tunnel0 自己而造成遞歸迴圈',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'R2 應該將 `tunnel source` 由介面改為 IP 地址，就可以徹底防止 Recursive Routing',
        whyWrong: '改 `tunnel source` 做 IP 只係語法形式，改變唔到 R2 查詢 `tunnel destination 198.51.100.1` 時命中 Overlay OSPF `/24` 路由嘅事實。',
      },
      {
        id: 'd',
        text: 'OSPF 預設 Metric 1000 對於 Tunnel 介面太細，調大 `ip ospf cost` 即可解決',
        whyWrong: '無論 OSPF Cost 幾大，`/24` 嘅 Longest Prefix Match 永遠打贏 Underlay 嘅 `0.0.0.0/0`！',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 方法一：精準宣告 Overlay 網段，絕唔將 Underlay 公網介面宣告入 Overlay IGP
R1(config)# router ospf 1
R1(config-router)# no network 0.0.0.0 255.255.255.255 area 0
R1(config-router)# network 172.16.0.0 0.0.0.255 area 0
R1(config-router)# network 10.0.0.0 0.255.255.255 area 0

! 方法二（CCIE 企業最佳架構）：使用 Front-Door VRF (FVRF) 徹底隔離 Underlay 同 Overlay 路由表！
! R2(config-if)# tunnel vrf INTERNET_UNDERLAY`,
    verificationCmd: 'R2# show ip route 198.51.100.1  ! 確認出口係 Underlay Gi0/0 而非 Tunnel0',
    explanation:
      'Tunnel 剛 Up 時，R2 靠 Underlay `0.0.0.0/0` (via Gi0/0) 到達 Hub `198.51.100.1`。Tunnel Up 之後，Overlay OSPF 建立鄰居，R1 因為貪方便打咗 `network 0.0.0.0 255.255.255.255`，將自己 Underlay `198.51.100.0/24` 都送咗入 Tunnel！由於 `/24` 比 `0.0.0.0/0` 更精確，R2 即時改行 `via Tunnel0` 去搵 Tunnel0 嘅終點 → 死循環 → IOS 即時 Shut 咗 Tunnel0 (`RECURDOWN`) → OSPF 斷線 → `/24` 消失 → Tunnel0 又 Up 返 → 無限 Flap！最徹底架構設計係用 **Front-Door VRF (FVRF)** 將 Underlay 介面獨立隔離。',
    gotcha:
      '見到 `%TUN-5-RECURDOWN`，即刻查 `show ip route <tunnel-destination>`！生產環境建 DMVPN 強烈建議用 FVRF (`tunnel vrf`)，從根本上杜絕 Underlay/Overlay 路由洩漏。',
  },

  // ======================== SD-WAN (2) ========================
  {
    id: 'sdwan-01',
    code: 'TT-SDWAN-01',
    domain: 'SD-WAN',
    difficulty: 'Deep',
    title: 'Catalyst SD-WAN 新上架 cEdge Control Connections 永遠起唔到（CRTREJ）',
    tags: ['SD-WAN', 'DTLS', 'vBond', 'CRTREJ', 'NTP Clock'],
    symptom:
      '新部署一部 Catalyst 8000V (cEdge) 喺新分店，Underlay 已經可以 ping 通 vBond 同 vSmart，但 `show sdwan control connections` 一直係空嘅！查一下 `connections-history` 搵出真兇。',
    topology: {
      nodes: [
        { id: 'cEdge', label: 'cEdge-HK04', sub: 'Sys-IP 10.10.0.4', x: 95, y: 78, kind: 'router', alert: true },
        { id: 'vBond', label: 'vBond', sub: '198.51.100.10', x: 300, y: 40, kind: 'server', alert: true },
        { id: 'vManage', label: 'vManage / vSmart', sub: 'Controllers', x: 495, y: 78, kind: 'server' },
      ],
      links: [
        { from: 'cEdge', to: 'vBond', label: 'DTLS 12346 -> CRTREJ!', fault: true },
        { from: 'vBond', to: 'vManage', label: 'Control Plane' },
      ],
    },
    terminals: [
      {
        device: 'cEdge-HK04',
        command: 'show sdwan control connections-history',
        clueLines: [4, 5],
        output: `cEdge-HK04#show sdwan control connections-history
PEER    PEER            CONTROLLER  PUBLIC          LOCAL           REMOTE
TYPE    SYSTEM IP       GROUP ID    IP              ERROR           ERROR
---------------------------------------------------------------------------
vbond   0.0.0.0         0           198.51.100.10   NOERR           CRTREJ
vbond   0.0.0.0         0           198.51.100.10   NOERR           CRTREJ`,
      },
      {
        device: 'cEdge-HK04',
        command: 'show clock & show sdwan certificate installed',
        clueLines: [2, 6, 7, 8],
        output: `cEdge-HK04#show clock
*04:15:22.104 UTC Mon Jan 1 2018

cEdge-HK04#show sdwan certificate installed
Certificate:
    Data:
        Validity
            Not Before: Mar 10 00:00:00 2025 GMT
            Not After : Mar 10 00:00:00 2030 GMT
        Subject: O=Corp-HK-SDWAN, OU=Corp-HK-SDWAN, CN=C8K-AB123456`,
      },
    ],
    hints: [
      '留意 `show sdwan control connections-history` 嘅 `REMOTE ERROR`: **`CRTREJ`** (Certificate Rejected)！',
      '對比一下部機嘅 `show clock` 時間（2018 年！）同證書有效期 `Not Before: Mar 10 2025`！',
    ],
    options: [
      {
        id: 'a',
        text: '防火牆封鎖咗 UDP 12346，導致 DTLS 握手超時',
        whyWrong: '如果防火牆封包，Remote Error 會係 `DCONFAIL` 或 `RXTRTOUT`，唔會收到對端 vBond 回傳嘅 `CRTREJ`（收到 `CRTREJ` 證明 UDP 12346 雙向已通！）。',
      },
      {
        id: 'b',
        text: 'cEdge 系統時鐘係 2018 年，早過證書生效日期 (2025 年)，導致 DTLS 互相校驗憑證時失敗並被 vBond 回絕 (`CRTREJ`)！須先校正系統時間 / 設定 NTP',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'vBond 嘅 System-IP 顯示做 `0.0.0.0`，代表未設定 vBond System-IP',
        whyWrong: '喺 DTLS 連線尚未成功建立前，cEdge 未知 vBond 嘅 System-IP，顯示 `0.0.0.0` 係完全正常嘅！',
      },
      {
        id: 'd',
        text: 'Organization Name (`Corp-HK-SDWAN`) 同時出現喺 O 同 OU 欄位屬於格式錯誤',
        whyWrong: 'Cisco SD-WAN 憑證正正要求 `O` 同 `OU` 都匹配 Organization Name。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 即時校準時間（或於 VPN 0 設定可達嘅 NTP Server）：
cEdge-HK04# clock set 04:20:00 8 Dec 2026
cEdge-HK04# config-transaction
cEdge-HK04(config)# ntp server 198.51.100.50 version 4`,
    verificationCmd: 'cEdge-HK04# show sdwan control connections  ! 確認同 vManage / vSmart 出現 state: up',
    explanation:
      'Cisco SD-WAN Control Plane 依賴雙向憑證認證 (mTLS / DTLS)。當你見到 `show sdwan control connections-history` 出現 **`CRTREJ` / `CERTEXPIRED`**，常見四大元兇係：\n1. **設備時間偏差（最常見！新機或無電池虛擬機 reset 回出廠年份，跌出憑證 `Not Before / Not After` 範圍）**\n2. Root CA 鏈未安裝或不匹配\n3. Organization Name 唔一致\n4. Chassis Number / Serial 未喺 vManage 授權 (`Send to Controllers`)。\n呢題 `show clock` 明顯係 2018 年，校返時間 / 同步 NTP 即刻起機！',
    gotcha:
      'SD-WAN T-Shoot 黃金指令：`show sdwan control connections-history`！記熟幾個常見 Error Code：`CRTREJ` (憑證/時間/Org問題)、`BIDIRWND`/`RXTRTOUT` (防火牆/NAT/Underlay 唔通)、`BOARDID` (未授權 Serial)。',
  },

  {
    id: 'sdwan-02',
    code: 'TT-SDWAN-02',
    domain: 'SD-WAN',
    difficulty: 'Deep',
    title: 'SD-WAN OMP 學到路由但全部係 Invalid (`I` / 無 `C,I,R`)，Overlay 唔通！',
    tags: ['SD-WAN', 'OMP', 'TLOC', 'BFD', 'restrict'],
    symptom:
      'Branch-1 (cEdge-1，用 `biz-internet` color) 同 Hub (cEdge-Hub，用 `public-internet` color) 嘅 Control Connections 同 OMP 全部 `up`。Branch-1 嘅 `show sdwan omp routes` 見到 Hub 嘅 `10.50.0.0/16`，但路由唔係 `C,I,R`（冇被裝入 Service VPN 10 路由表）！',
    topology: {
      nodes: [
        { id: 'BR1', label: 'cEdge-1', sub: 'color: biz-internet', x: 105, y: 78, kind: 'router', alert: true },
        { id: 'INET', label: 'Internet', sub: 'Underlay', x: 295, y: 78, kind: 'cloud' },
        { id: 'HUB', label: 'cEdge-Hub', sub: 'public-internet (restrict!)', x: 485, y: 78, kind: 'router', alert: true },
      ],
      links: [
        { from: 'BR1', to: 'INET', label: 'biz-internet' },
        { from: 'INET', to: 'HUB', label: 'BFD Down across colors!', fault: true },
      ],
    },
    terminals: [
      {
        device: 'cEdge-1',
        command: 'show sdwan omp routes vpn 10 & show sdwan bfd sessions',
        clueLines: [5, 6, 10],
        output: `cEdge-1#show sdwan omp routes vpn 10
Code: C -> chosen, I -> installed, Red -> redistributed, R -> resolved, Inv -> invalid

VPN    PREFIX            FROM PEER     STATUS   TLOC IP      COLOR            ENCAP
-------------------------------------------------------------------------------------
10     10.50.0.0/16      10.255.0.100  Inv,U    10.10.0.1    public-internet  ipsec

cEdge-1#show sdwan bfd sessions
! (No active BFD sessions to 10.10.0.1)`,
      },
      {
        device: 'cEdge-Hub',
        command: 'show running-config sdwan | section tunnel-interface',
        clueLines: [4, 5],
        output: `cEdge-Hub#show running-config sdwan | section tunnel-interface
 interface GigabitEthernet1
  tunnel-interface
   encapsulation ipsec
   color public-internet restrict
   allow-service all`,
      },
    ],
    hints: [
      '留意 OMP Route Status 寫住 **`Inv,U`** (Invalid, Unresolved) —— 喺 SD-WAN，OMP 路由只有當對應嘅 **TLOC 處於 Resolved（即 BFD Session UP）** 時先會變成 `C,I,R`！',
      '點解 `biz-internet` 同 `public-internet`（兩者都屬公網 color，原本應該可以互通建 IPsec/BFD）起唔到 BFD？睇下 Hub 嘅 `color public-internet` 後面多咗個咩字！',
    ],
    options: [
      {
        id: 'a',
        text: '唔同 Color（`biz-internet` 同 `public-internet`）喺 SD-WAN 預設絕對唔可以互建 BFD/IPsec Tunnel',
        whyWrong: '錯！SD-WAN 預設係 Full-Mesh 嘗試跨 Color 建立隧道（例如 `biz-internet` 可以連 `public-internet`），正因為咁先會有 `restrict` 關鍵字去限制佢！',
      },
      {
        id: 'b',
        text: 'Hub 嘅 TLOC 加咗 `restrict` 關鍵字，強制只准同「完全相同 Color (`public-internet`)」建立 IPsec/BFD！導致 Branch-1 (`biz-internet`) BFD 唔通，OMP TLOC 無法解析而標記為 `Inv,U`',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'Hub 嘅 `allow-service all` 唔包含 BFD，必須額外加上 `allow-service bfd`',
        whyWrong: '`allow-service all` 已經開啟全部服務，而且 BFD 係走 IPsec Data Tunnel 內，預設係啟用嘅。',
      },
      {
        id: 'd',
        text: 'vSmart 冇啟動 OMP Graceful Restart，所以路由狀態停喺 `Inv,U`',
        whyWrong: 'OMP Graceful Restart 係控制器斷線時保留 Data Plane 用嘅，同 TLOC BFD 唔通造成 Unresolved 無關。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 喺 Hub 移除 restrict（或將兩邊公網 Color 統一為同一個 Color）：
cEdge-Hub(config)# sdwan
cEdge-Hub(config-sdwan)# interface GigabitEthernet1
cEdge-Hub(config-interface-GigabitEthernet1)# tunnel-interface
cEdge-Hub(config-tunnel-interface)# color public-internet
! (移除 restrict 後，Hub 即可接受來自 biz-internet 嘅跨色 IPsec/BFD 連線)`,
    verificationCmd: 'cEdge-1# show sdwan bfd sessions  &  show sdwan omp routes vpn 10  ! 確認 BFD up 及路由變 C,I,R',
    explanation:
      '喺 Cisco Catalyst SD-WAN，OMP 路由嘅有效性 (`C,I,R` — Chosen, Installed, Resolved) 高度依賴 **TLOC 可達性（即該 TLOC 嘅 BFD Session 必須 UP）**。如果 BFD 唔通，就算 vSmart 傳咗路由過黎，都會係 `Inv,U` 唔會裝入 RIB！呢度 Hub 設咗 `color public-internet restrict`，而 `restrict` 嘅語意就係「**嚴格只跟相同 Color 建 IPsec/BFD**」，直接封殺咗用 `biz-internet` 嘅 Branch-1！（通常只有 Private MPLS 專線唔想同 Internet 互相探測先會用 `restrict`。）',
    gotcha:
      '見 OMP Route 有條目但唔係 `C,I,R`：第一時間查 `show sdwan bfd sessions` 同 `show sdwan omp tlocs`！記住 `restrict` 係用來「只跟同色建 Tunnel」，唔好亂加喺公網 Hub TLOC 上！',
  },

  // ======================== INFRA & AUTOMATION (2) ========================
  {
    id: 'infra-01',
    code: 'TT-INFRA-01',
    domain: 'Infra & Auto',
    difficulty: 'Core',
    title: '雙線非對稱路由下隨機斷線丟包（uRPF Strict Mode 靜默攔截）',
    tags: ['uRPF', 'Strict Mode', 'Asymmetric Routing', 'Security'],
    symptom:
      '公司雙線上網（Gi0/0 連 ISP-A，Gi0/1 連 ISP-B）。去往某啲公網 Server 嘅流量去程經 ISP-A，回程經 ISP-B（正常嘅公網非對稱路由）。但自從安全合規加固之後，凡係非對稱回程嘅封包全部靜默消失！',
    topology: {
      nodes: [
        { id: 'LAN', label: 'Corp LAN', sub: '10.1.0.0/16', x: 75, y: 78, kind: 'server' },
        { id: 'R1', label: 'R1 (Edge)', sub: 'uRPF Enabled', x: 255, y: 78, kind: 'router', alert: true },
        { id: 'ISPA', label: 'ISP-A', sub: 'Gi0/0 (Tx)', x: 475, y: 38, kind: 'cloud' },
        { id: 'ISPB', label: 'ISP-B', sub: 'Gi0/1 (Rx Drops!)', x: 475, y: 120, kind: 'cloud', alert: true },
      ],
      links: [
        { from: 'LAN', to: 'R1', label: '' },
        { from: 'R1', to: 'ISPA', label: 'Outbound Best Path' },
        { from: 'R1', to: 'ISPB', label: 'Return Traffic Dropped!', fault: true },
      ],
    },
    terminals: [
      {
        device: 'R1',
        command: 'show ip interface Gi0/1 | include verify|drop',
        clueLines: [2, 3, 4],
        output: `R1#show ip interface GigabitEthernet0/1 | include verify|drop
  IP verify source reachable-via RX
   18492 verification drops
   0 suppressed verification drops`,
      },
      {
        device: 'R1',
        command: 'show ip cef 198.51.100.55 & show running-config interface Gi0/1',
        clueLines: [3, 8],
        output: `R1#show ip cef 198.51.100.55
198.51.100.0/24
  nexthop 203.0.113.1 GigabitEthernet0/0

R1#show running-config interface GigabitEthernet0/1
interface GigabitEthernet0/1
 ip address 203.0.113.6 255.255.255.252
 ip verify unicast source reachable-via rx`,
      },
    ],
    hints: [
      '睇 `show ip interface Gi0/1`：`IP verify source reachable-via RX` 以及 `18492 verification drops`！',
      'uRPF 嘅 `rx` (Strict Mode) 同 `any` (Loose Mode) 喺雙宿主非對稱路由環境有咩關鍵分別？',
    ],
    options: [
      {
        id: 'a',
        text: 'CEF 未啟用，導致 `ip verify unicast` 無法查詢轉發表而全部丟棄',
        whyWrong: '`show ip cef` 正常輸出，證明 CEF 正常啟用；而且如果 CEF 關閉，連 uRPF 介面指令都唔會正常運作。',
      },
      {
        id: 'b',
        text: 'Gi0/1 開啟咗 uRPF Strict Mode (`reachable-via rx`)，強制要求封包來源 IP 嘅 CEF 回程出口必須係同一個收包介面 Gi0/1！因為去 198.51.100.55 嘅最佳路由係 Gi0/0，非對稱回包喺 Gi0/1 被即刻丟棄。雙線環境應改為 Loose Mode (`reachable-via any`)',
        whyWrong: '',
      },
      {
        id: 'c',
        text: '應該將 Gi0/1 改為 `ip verify unicast source reachable-via rx allow-default` 就可以放行全部非對稱流量',
        whyWrong: '`allow-default` 喺 Strict Mode 下都仍然要求該預設路由係指向 Gi0/1，如果 CEF 已經有更精確嘅 `/24` 指向 Gi0/0，Strict Mode 依然會照殺唔誤！',
      },
      {
        id: 'd',
        text: '問題係 TCP 狀態防火牆 ZBFW 攔截非對稱封包，同 uRPF 無關',
        whyWrong: '雖然 ZBFW 亦怕非對稱，但題目 CLI 已經清清楚楚見到 `18492 verification drops` 係直接由 uRPF 產生。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 雙線非對稱環境將 uRPF 由 Strict Mode (rx) 改為 Loose Mode (any)：
R1(config)# interface GigabitEthernet0/1
R1(config-if)# ip verify unicast source reachable-via any
! （同時建議檢查 Gi0/0 亦改為 reachable-via any，防止相反方向非對稱丟包）`,
    verificationCmd: 'R1# show ip interface Gi0/1 | include verify|drop  ! 確認 drops 停止增長且變為 reachable-via ANY',
    explanation:
      'Unicast Reverse Path Forwarding (uRPF) 防 IP Spoofing 分兩種核心模式：\n- **Strict Mode (`reachable-via rx`)**：來源 IP 必須存在於 CEF 表，**而且最佳回程介面必須完全等於收包介面**！單一出口或完全對稱鏈路先適用。\n- **Loose Mode (`reachable-via any`)**：只要來源 IP 喺 CEF 表入面存在（且非 Null0），經任何介面出都放行——呢個先係雙 ISP 非對稱路由邊界嘅正確用法！',
    gotcha:
      '做 Security Hardening 或 CCIE Lab 見到無聲無息單向/隨機丟包，記得查 `show ip interface <if> | i verify|drop`！`rx` = Strict，`any` = Loose，千祈唔好喺 Multi-homed Edge 亂開 `rx`。',
  },

  {
    id: 'infra-02',
    code: 'TT-AUTO-01',
    domain: 'Infra & Auto',
    difficulty: 'Core',
    title: 'Python RESTCONF 腳本推送 IOS-XE 設定失敗：HTTP 415 / 406 錯誤',
    tags: ['RESTCONF', 'YANG', 'Python', 'IOS-XE', 'API'],
    symptom:
      '工程師寫咗一段 Python `requests` 腳本，打算經 RESTCONF 喺 IOS-XE Router 開一個 Loopback99。HTTPS 連線成功、帳號權限係 Privilege 15、`restconf` 亦已啟用，但每次執行都彈 `HTTP 415 Unsupported Media Type`！',
    topology: {
      nodes: [
        { id: 'PY', label: 'Automation Host', sub: 'Python requests', x: 135, y: 78, kind: 'server', alert: true },
        { id: 'CSR', label: 'IOS-XE Router', sub: 'HTTPS 443 / RESTCONF', x: 445, y: 78, kind: 'router' },
      ],
      links: [
        { from: 'PY', to: 'CSR', label: 'POST /restconf/data/... -> HTTP 415', fault: true },
      ],
    },
    terminals: [
      {
        device: 'Python Script',
        command: 'cat create_loopback.py & python3 create_loopback.py',
        clueLines: [4, 5, 19, 20],
        output: `import requests

url = "https://10.1.1.1/restconf/data/ietf-interfaces:interfaces"
headers = {
    "Accept": "application/json",
    "Content-Type": "application/json"
}
payload = {
    "ietf-interfaces:interface": {
        "name": "Loopback99",
        "type": "iana-if-type:softwareLoopback",
        "enabled": True
    }
}
r = requests.post(url, auth=("admin", "cisco"), headers=headers, json=payload, verify=False)
print(r.status_code, r.text)

--- Execution Output ---
415 {
  "errors": { "error": [{ "error-type": "protocol", "error-tag": "invalid-value" }] }
}`,
      },
      {
        device: 'IOS-XE',
        command: 'show running-config | include restconf|http',
        clueLines: [2, 3, 4],
        output: `R1#show running-config | include restconf|http
ip http secure-server
ip http authentication local
restconf`,
      },
    ],
    hints: [
      'HTTP 415 嘅意思係 `Unsupported Media Type` —— 即係 Server 唔接受你送出嘅 `Content-Type` Header！',
      '根據 RFC 8040 (RESTCONF)，標準 Media Type 唔係普通嘅 `application/json`，而係帶咗邊幾個關鍵字？',
    ],
    options: [
      {
        id: 'a',
        text: 'IOS-XE 必須同時開啟 `netconf-yang` 先可以用 RESTCONF',
        whyWrong: '雖然實戰常一齊開，但 IOS-XE 上開啟 `restconf` + `ip http secure-server` 本身已經足夠提供 RESTCONF 服務，且若服務未開會係 404/Connection Refused 而非 415。',
      },
      {
        id: 'b',
        text: 'RESTCONF (RFC 8040) 強制要求 `Content-Type` 同 `Accept` Header 使用 `application/yang-data+json`（或 `+xml`），而唔係一般 REST API 嘅 `application/json`',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'RESTCONF 建立介面只准用 `PUT`，絕對唔可以用 `POST`',
        whyWrong: '`POST` 送到父資源 `/ietf-interfaces:interfaces` 係合法嘅新增操作（`PUT` 則指向具體資源 `.../interface=Loopback99`）；而且方法不允許會報 405 Method Not Allowed，唔係 415！',
      },
      {
        id: 'd',
        text: '`verify=False` 會令 IOS-XE RESTCONF 伺服器拒絕連線',
        whyWrong: '`verify=False` 只係叫 Python Client 唔好驗證 Self-Signed TLS 憑證，Server 端完全唔會知道或因此回傳 415。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `# 修正 Python RESTCONF Headers（符合 RFC 8040）：
headers = {
    "Accept": "application/yang-data+json",
    "Content-Type": "application/yang-data+json"
}
r = requests.post(url, auth=("admin", "cisco"), headers=headers, json=payload, verify=False)
# 預期回傳：201 Created`,
    verificationCmd: 'R1# show ip interface brief | include Loopback99  ! 確認介面成功建立且狀態 up',
    explanation:
      'CCIE Enterprise Infrastructure 必考 Automation 細節！雖然 RESTCONF 睇落好似普通 REST API，但 **RFC 8040 明確規定 Media Type 必須係 `application/yang-data+json` 或 `application/yang-data+xml`**。如果你照搬一般 Web API 寫 `application/json`，IOS-XE 會即刻回彈 `HTTP 415 Unsupported Media Type`（Content-Type 錯）或 `HTTP 406 Not Acceptable`（Accept 錯）。同時留意：`requests` 嘅 `json=payload` 會自動覆寫 Content-Type（若 headers 冇明確設），有寫明確 `headers` 時則以 `application/yang-data+json` 為準！',
    gotcha:
      'RESTCONF 兩大常見踩坑：\n1. Header 漏咗 `yang-data+`（一定要係 `application/yang-data+json`）\n2. IOS-XE 淨係打咗 `restconf` 漏咗 `ip http secure-server`（會連唔到 443）！',
  },
];
