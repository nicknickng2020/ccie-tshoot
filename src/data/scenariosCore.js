export const CORE_SCENARIOS = [
  // ======================== BGP (4) ========================
  {
    id: 'bgp-01',
    code: 'TT-BGP-01',
    domain: 'BGP',
    difficulty: 'Trap',
    title: 'iBGP 路由存在但永遠冇 > Best Path（RR Next-Hop-Self 伏位）',
    tags: ['iBGP', 'Route Reflector', 'next-hop-self all', 'RIB'],
    symptom:
      'AS 65001 內 R3 經 Route Reflector (R2) 學到 ISP 嘅 203.0.113.0/24，但 R3 嘅 Routing Table 始終見唔到條路。工程師已經特登喺 RR (R2) 加咗 next-hop-self，點解依然唔 work？',
    topology: {
      nodes: [
        { id: 'ISP', label: 'ISP', sub: 'AS 65200', x: 65, y: 78, kind: 'cloud' },
        { id: 'R1', label: 'R1 (Edge)', sub: 'Lo0 .1', x: 200, y: 78, kind: 'router' },
        { id: 'R2', label: 'R2 (RR)', sub: 'Lo0 .2', x: 350, y: 78, kind: 'router', alert: true },
        { id: 'R3', label: 'R3 (Client)', sub: 'Lo0 .3', x: 500, y: 78, kind: 'router', alert: true },
      ],
      links: [
        { from: 'ISP', to: 'R1', label: 'eBGP 198.51.100.0/30' },
        { from: 'R1', to: 'R2', label: 'iBGP (OSPF)' },
        { from: 'R2', to: 'R3', label: 'iBGP RR-Client', fault: true },
      ],
    },
    terminals: [
      {
        device: 'R3',
        command: 'show ip bgp 203.0.113.0/24',
        clueLines: [5, 7],
        output: `R3#show ip bgp 203.0.113.0/24
BGP routing table entry for 203.0.113.0/24, version 0
Paths: (1 available, no best path)
  Not advertised to any peer
  Refresh Epoch 1
  65200
    198.51.100.1 (inaccessible) from 10.255.0.2 (10.255.0.2)
      Origin IGP, localpref 100, valid, internal
      Originator: 10.255.0.1, Cluster list: 10.255.0.2
      rx pathid: 0, tx pathid: 0`,
      },
      {
        device: 'R2 (RR)',
        command: 'show running-config | section router bgp',
        clueLines: [6, 7],
        output: `R2#show running-config | section router bgp
router bgp 65001
 bgp router-id 10.255.0.2
 bgp log-neighbor-changes
 neighbor 10.255.0.1 remote-as 65001
 neighbor 10.255.0.1 update-source Loopback0
 neighbor 10.255.0.3 remote-as 65001
 neighbor 10.255.0.3 update-source Loopback0
 neighbor 10.255.0.3 route-reflector-client
 neighbor 10.255.0.3 next-hop-self`,
      },
      {
        device: 'R1 (Edge)',
        command: 'show running-config | section router bgp',
        clueLines: [5],
        output: `R1#show running-config | section router bgp
router bgp 65001
 bgp router-id 10.255.0.1
 neighbor 198.51.100.1 remote-as 65200
 neighbor 10.255.0.2 remote-as 65001
 neighbor 10.255.0.2 update-source Loopback0`,
      },
    ],
    hints: [
      '先睇 R3 嘅 Next-Hop 欄位：寫住 198.51.100.1 (inaccessible)。點解 R2 已經設咗 next-hop-self，但 Next-Hop 都冇變成 R2 (10.255.0.2)？',
      '喺 Cisco IOS-XE，Route Reflector 預設唔會對「reflected iBGP routes」套用普通嘅 next-hop-self，以防將 data plane 全部扯去控制面 RR 造成次優路徑或 loop。',
    ],
    options: [
      {
        id: 'a',
        text: 'R2 冇將 R1 (10.255.0.1) 都設做 route-reflector-client，所以冇權改寫 R1 傳過黎嘅 Next-Hop',
        whyWrong: 'R2 已經成功將 R1 (non-client) 嘅路由 reflect 畀 R3 (client)，RR 規則容許 non-client 到 client；問題唔係 reflection 權限，而係 next-hop-self 嘅行為限制。',
      },
      {
        id: 'b',
        text: '標準嘅 neighbor next-hop-self 預設只對 eBGP 學返黎嘅路由生效；RR reflect iBGP 路由時唔會改寫 Next-Hop（需要喺 R1 設 next-hop-self，或者喺 R2 用 next-hop-self all）',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'R3 嘅 Cluster list 包含 10.255.0.2，觸發咗 BGP Route Reflector 防環機制而被標記為 no best path',
        whyWrong: 'R3 自己嘅 BGP Router-ID 係 10.255.0.3，唔係 10.255.0.2；而且觸發 Cluster-List 防環係會直接丟棄路由，唔會喺 BGP table 見到 "valid, internal"。',
      },
      {
        id: 'd',
        text: 'R1 缺少 network 198.51.100.0 mask 255.255.255.252 喺 BGP 入面宣告，所以 BGP 無法遞歸查詢 Next-Hop',
        whyWrong: '雖然將外部連結放進 IGP (如 OSPF passive-interface) 確實可以解決 inaccessible，但單純放進 BGP 係冇用嘅（BGP Next-Hop 遞歸需靠 IGP/Connected，且最佳實踐係喺 Edge R1 做 next-hop-self）。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 最佳實踐：喺 Edge Router (R1) 設 next-hop-self，避免 Data Plane 繞路經 RR
R1(config)# router bgp 65001
R1(config-router)# neighbor 10.255.0.2 next-hop-self

! 或者如果設計上必須由 RR 改寫（較少用，會吸走流量）：
! R2(config-router)# neighbor 10.255.0.3 next-hop-self all`,
    verificationCmd: 'R3# show ip bgp 203.0.113.0/24  ! 應該見到 best path (>) 同 Next-Hop 變為 10.255.0.1',
    explanation:
      '喺 RFC 4456 同 Cisco IOS-XE 實現入面，Route Reflector 唔應該隨便更改 reflected iBGP 路由嘅 NEXT_HOP 屬性，否則所有流量都會被吸去 RR（RR 通常只係 Control Plane）。因此普通 `neighbor <ip> next-hop-self` 只對 eBGP 學到嘅路由生效，對 reflected iBGP routes 無效！正確做法係喺 ASBR Edge Router (R1) 向 RR 設 `next-hop-self`，或者將 external transit 網段以 passive-interface 放入 IGP；如果真係要 RR 強制改寫，必須用 `next-hop-self all`。',
    gotcha:
      'CCIE 經典伏位：見到 `next-hop-self` 喺 RR 上面唔好以為 Next-Hop 一定會變！冇 `all` 關鍵字時，RR 係唔會郁 reflected iBGP 路由嘅 Next-Hop。',
  },

  {
    id: 'bgp-02',
    code: 'TT-BGP-02',
    domain: 'BGP',
    difficulty: 'Core',
    title: 'BGP MED 設好晒但完全唔生效（唔同鄰居 AS 比較規則）',
    tags: ['BGP', 'Best Path', 'MED', 'always-compare-med'],
    symptom:
      '企業雙線接駁 ISP-A (AS 65100) 同 ISP-B (AS 65200) 去往 192.0.2.0/24。兩邊 Weight、Local-Pref、AS-Path 長度同 Origin 都一樣。工程師特登將 ISP-A 嘅 MED 改細做 10，ISP-B 係 100，但 R1 依然揀咗 ISP-B！',
    topology: {
      nodes: [
        { id: 'ISP-A', label: 'ISP-A', sub: 'AS 65100 (MED 10)', x: 110, y: 42, kind: 'cloud' },
        { id: 'ISP-B', label: 'ISP-B', sub: 'AS 65200 (MED 100)', x: 110, y: 122, kind: 'cloud' },
        { id: 'R1', label: 'R1 (Core)', sub: 'AS 65001', x: 320, y: 82, kind: 'router', alert: true },
        { id: 'DST', label: '192.0.2.0/24', sub: 'AS 65900', x: 500, y: 82, kind: 'server' },
      ],
      links: [
        { from: 'ISP-A', to: 'R1', label: '10.1.1.1' },
        { from: 'ISP-B', to: 'R1', label: '10.2.2.1 (Selected)', fault: true },
        { from: 'R1', to: 'DST', label: 'Target Prefix' },
      ],
    },
    terminals: [
      {
        device: 'R1',
        command: 'show ip bgp 192.0.2.0/24',
        clueLines: [5, 7, 9, 11],
        output: `R1#show ip bgp 192.0.2.0/24
BGP routing table entry for 192.0.2.0/24, version 14
Paths: (2 available, best #2, table default)
  Advertised to update-groups: 1
  Refresh Epoch 2
  65100 65900
    10.1.1.1 from 10.1.1.1 (198.18.1.1)
      Origin IGP, metric 10, localpref 100, valid, external
      rx pathid: 0, tx pathid: 0
  65200 65900
    10.2.2.1 from 10.2.2.1 (198.18.2.2)
      Origin IGP, metric 100, localpref 100, valid, external, best
      rx pathid: 0, tx pathid: 0`,
      },
      {
        device: 'R1 (Config)',
        command: 'show running-config | section router bgp',
        clueLines: [2, 3, 4],
        output: `R1#show running-config | section router bgp
router bgp 65001
 bgp log-neighbor-changes
 neighbor 10.1.1.1 remote-as 65100
 neighbor 10.1.1.1 route-map SET_MED_10 in
 neighbor 10.2.2.1 remote-as 65200
 neighbor 10.2.2.1 route-map SET_MED_100 in`,
      },
    ],
    hints: [
      '逐個檢查 BGP Best Path 選路順序（N WLLA OMNI）：Weight(0)、LP(100)、Local Originate(無)、AS-Path 長度(2 vs 2)、Origin(IGP vs IGP)... 下一步就係 MED！',
      '睇清楚兩條 Path 嘅第一個 Neighbor AS：一條係 65100，另一條係 65200。BGP 預設喺咩情況下先會比較 MED？',
    ],
    options: [
      {
        id: 'a',
        text: 'MED 係 Optional Non-Transitive 屬性，唔可以用 inbound route-map 修改，只可以喺對端 ISP outbound 設',
        whyWrong: '錯！雖然 MED 通常由對端 outbound 傳過黎，但本地用 inbound route-map 改 `set metric` 完全有效，CLI output 亦已經清清楚楚顯示 metric 10 同 metric 100。',
      },
      {
        id: 'b',
        text: 'BGP 預設只會比較來自「同一個鄰居 AS」嘅 MED；由於 65100 同 65200 係兩個唔同 AS，R1 直接跳過 MED，跌落去比較 Oldest eBGP Path 而揀咗 Path #2',
        whyWrong: '',
      },
      {
        id: 'c',
        text: '198.18.2.2 嘅 BGP Router-ID 較大，所以覆蓋咗 MED 嘅決定',
        whyWrong: '就算跌落去比較 Router-ID，BGP 係揀「較細」嘅 Router-ID，唔係較大！而且喺 eBGP 情況下會先比 Oldest Path（除非開咗 bestpath compare-routerid）。',
      },
      {
        id: 'd',
        text: '需要開啟 bgp deterministic-med 先可以跨 AS 比較 MED',
        whyWrong: '好多人成日撈亂呢兩個指令！`bgp deterministic-med` 係將「同一 AS」嘅路由分組比較以消除收到先後次序影響；跨唔同 AS 比較 MED 必須用 `bgp always-compare-med`！',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `R1(config)# router bgp 65001
R1(config-router)# bgp always-compare-med
! 實務上通常亦會一併確保 AS 內所有 BGP Router 設定一致，避免選路環路`,
    verificationCmd: 'R1# show ip bgp 192.0.2.0/24  ! 確認 Path #1 (metric 10) 成為 best #1',
    explanation:
      '根據 RFC 4271，MED 原本設計係用黎喺「同一個鄰居 AS 有多條出口」時比較入口成本（例如兩條 link 都連去 AS 65100）。因此 Cisco IOS-XE 預設唔會跨 AS 比較 MED。當兩條路分別來自 AS 65100 同 AS 65200，Step 6 (MED) 會被跳過，最終跌到 Step 10（Oldest eBGP path — 先學到嘅 Path #2 贏出）。要強制跨 AS 比較 MED，必須配置 `bgp always-compare-med`（或改用 Local-Preference 控制出口流量）。',
    gotcha:
      '最易撈亂：`bgp deterministic-med` = 同 AS 內固定分組順序；`bgp always-compare-med` = 跨唔同 AS 強制比較 MED。雙 ISP 控制出口流量，實戰其實更推薦用 Local-Preference！',
  },

  {
    id: 'bgp-03',
    code: 'TT-BGP-03',
    domain: 'BGP',
    difficulty: 'Core',
    title: '雙宿主企業意外變咗 Transit AS（Community 蒸發事件）',
    tags: ['BGP', 'no-export', 'send-community', 'Transit AS'],
    symptom:
      '公司 (AS 65001) 有兩部 Edge Router (R1 連 ISP-A，R2 連 ISP-B)。團隊已經喺 R1 inbound route-map 加咗 `set community no-export`，點解 ISP-B 嘅 Looking Glass 仲係見到我哋幫 ISP-A 轉發路由（變咗 Transit AS）？',
    topology: {
      nodes: [
        { id: 'ISP-A', label: 'ISP-A', sub: 'AS 65100', x: 70, y: 78, kind: 'cloud' },
        { id: 'R1', label: 'R1', sub: 'AS 65001', x: 215, y: 78, kind: 'router', alert: true },
        { id: 'R2', label: 'R2', sub: 'AS 65001', x: 365, y: 78, kind: 'router', alert: true },
        { id: 'ISP-B', label: 'ISP-B', sub: 'AS 65200', x: 510, y: 78, kind: 'cloud' },
      ],
      links: [
        { from: 'ISP-A', to: 'R1', label: 'eBGP + no-export' },
        { from: 'R1', to: 'R2', label: 'iBGP (Community stripped?)', fault: true },
        { from: 'R2', to: 'ISP-B', label: 'Leaked to ISP-B!', fault: true },
      ],
    },
    terminals: [
      {
        device: 'R1',
        command: 'show ip bgp 198.51.100.0/24 & running-config',
        clueLines: [6, 13, 14],
        output: `R1#show ip bgp 198.51.100.0/24
BGP routing table entry for 198.51.100.0/24, version 42
Paths: (1 available, best #1, table default)
  65100
    172.16.1.1 from 172.16.1.1 (172.16.1.1)
      Origin IGP, localpref 100, valid, external, best
      Community: no-export

R1#show running-config | section router bgp
router bgp 65001
 neighbor 172.16.1.1 remote-as 65100
 neighbor 172.16.1.1 route-map TAG_NO_EXPORT in
 neighbor 10.255.0.2 remote-as 65001
 neighbor 10.255.0.2 update-source Loopback0
 neighbor 10.255.0.2 next-hop-self`,
      },
      {
        device: 'R2',
        command: 'show ip bgp 198.51.100.0/24',
        clueLines: [3, 6],
        output: `R2#show ip bgp 198.51.100.0/24
BGP routing table entry for 198.51.100.0/24, version 51
Paths: (1 available, best #1, table default)
  Advertised to update-groups:
     2   (ISP-B eBGP peer!)
  65100
    10.255.0.1 from 10.255.0.1 (10.255.0.1)
      Origin IGP, localpref 100, valid, internal, best
      rx pathid: 0, tx pathid: 0`,
      },
    ],
    hints: [
      '對比一下 R1 同 R2 嘅 `show ip bgp 198.51.100.0/24` 輸出：R1 見到 `Community: no-export`，R2 見唔見到？',
      'Cisco IOS-XE 嘅 BGP 預設會唔會將 Community 屬性傳送畀鄰居（即使係 iBGP 鄰居）？',
    ],
    options: [
      {
        id: 'a',
        text: '應該用 `no-advertise` 而唔係 `no-export`，因為 `no-export` 容許傳給 eBGP 鄰居',
        whyWrong: '`no-export` 正正就係容許喺 AS 內 (iBGP) 傳播但禁止傳畀任何 eBGP 鄰居；如果用 `no-advertise`，連 R2 都收唔到 ISP-A 嘅路由做冗餘！',
      },
      {
        id: 'b',
        text: 'Cisco IOS-XE 預設唔會向鄰居傳送 BGP Community！R1 向 R2 欠缺 `neighbor 10.255.0.2 send-community`，導致 R2 收唔到 `no-export` 標籤而照常宣告去 ISP-B',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'R1 嘅 route-map 缺少 `additive` 關鍵字，導致 `no-export` 被清走',
        whyWrong: 'R1 自己嘅 BGP table 明明已經顯示 `Community: no-export`，冇被清走；`additive` 只影響會唔會覆蓋原本既有嘅 community。',
      },
      {
        id: 'd',
        text: 'R2 冇啟用 `ip bgp-community new-format`，所以無法解析 `no-export` well-known community',
        whyWrong: '`ip bgp-community new-format` 只影響 AA:NN 顯示格式，完全唔影響 well-known community (no-export) 嘅處理同傳遞。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `R1(config)# router bgp 65001
R1(config-router)# neighbor 10.255.0.2 send-community both
! 建議喺 R2 同時加埋 outbound filter (as-path access-list ^$) 做雙重保險！`,
    verificationCmd: 'R2# show ip bgp 198.51.100.0/24  ! 應見到 Community: no-export 及 Not advertised to eBGP peer',
    explanation:
      '喺 Cisco IOS / IOS-XE 入面，**BGP 預設唔會將 Community 屬性發送給任何鄰居（無論 iBGP 定 eBGP）**！所以即使 R1 inbound 成功打上 `no-export`，因為冇配 `neighbor 10.255.0.2 send-community`，R1 傳畀 R2 時會剝走晒所有 Community。R2 收到「乾淨」嘅路由後就會直接 forward 畀 ISP-B，令企業慘變免費 Transit AS。',
    gotcha:
      '每次喺 IOS-XE 玩 Community（無論 `no-export`、RT/SoO 定 ISP Traffic Engineering），一定要條件反射檢查每一跳有冇 `send-community`（或 `send-community both`）！',
  },

  {
    id: 'bgp-04',
    code: 'TT-BGP-04',
    domain: 'BGP',
    difficulty: 'Trap',
    title: 'Loopback eBGP 永遠卡死 Active（TTL-Security vs eBGP-Multihop）',
    tags: ['eBGP', 'TTL-Security', 'ebgp-multihop', 'GTSM'],
    symptom:
      'R1 同 R2 係直連路由器，打算用各自嘅 Loopback0 建立 eBGP Peering。靜態路由已經指好、用 Loopback0 source ping 對端 Loopback0 通晒，但 BGP 永遠卡喺 `Active`！',
    topology: {
      nodes: [
        { id: 'R1', label: 'R1 (AS 65001)', sub: 'Lo0 1.1.1.1', x: 145, y: 78, kind: 'router', alert: true },
        { id: 'R2', label: 'R2 (AS 65002)', sub: 'Lo0 2.2.2.2', x: 435, y: 78, kind: 'router', alert: true },
      ],
      links: [
        { from: 'R1', to: 'R2', label: 'Gi0/0 10.12.0.0/30 · eBGP Stuck Active', fault: true },
      ],
    },
    terminals: [
      {
        device: 'R1',
        command: 'show running-config | section router bgp',
        clueLines: [4, 5],
        output: `R1#show running-config | section router bgp
router bgp 65001
 neighbor 2.2.2.2 remote-as 65002
 neighbor 2.2.2.2 update-source Loopback0
 neighbor 2.2.2.2 ebgp-multihop 2

R1#show ip bgp summary | begin Neighbor
Neighbor        V           AS MsgRcvd MsgSent   TblVer  InQ OutQ Up/Down  State/PfxRcd
2.2.2.2         4        65002       0       0        1    0    0 never    Active`,
      },
      {
        device: 'R2',
        command: 'show running-config | section router bgp',
        clueLines: [4, 5],
        output: `R2#show running-config | section router bgp
router bgp 65002
 neighbor 1.1.1.1 remote-as 65001
 neighbor 1.1.1.1 update-source Loopback0
 neighbor 1.1.1.1 ttl-security hops 2

R2#debug ip tcp transactions
*Dec  8 04:10:12.111: TCP: 1.1.1.1(44219) -> 2.2.2.2(179) dropped due to TTL security (rx TTL=2, min=253)`,
      },
    ],
    hints: [
      '睇清楚 R1 同 R2 用咗兩條唔同嘅指令去處理 multi-hop eBGP：`ebgp-multihop 2` vs `ttl-security hops 2`。',
      '`ebgp-multihop 2` 發出去嘅封包 IP TTL 係幾多？而 `ttl-security hops 2` 要求收到嘅封包 TTL 至少要幾多？',
    ],
    options: [
      {
        id: 'a',
        text: 'Loopback 到 Loopback 需要至少 3 hops，所以 `ebgp-multihop 2` 同 `ttl-security hops 2` 數值都唔夠大',
        whyWrong: '直連路由器之間由 Lo0 去 Lo0 只需要 2 hops（出 R1 到 R2 減 1 變 1，再進 R2 Lo0），數值 2 本身係夠嘅。',
      },
      {
        id: 'b',
        text: '`ebgp-multihop` 同 `ttl-security` 唔相容！R1 發出嘅封包 TTL=2，而 R2 啟用 GTSM (`ttl-security hops 2`) 強制要求收包 TTL >= 253 (255 - 2)，於是直接丟棄 TCP SYN',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'R1 同 R2 都缺少 `disable-connected-check`，所以唔准用 Loopback 建 eBGP',
        whyWrong: '只要開咗 `ebgp-multihop` 或 `ttl-security`，就已經隱含跳過 connected-check；`disable-connected-check` 係用喺保持 TTL=1 嘅直連 Loopback 場景。',
      },
      {
        id: 'd',
        text: '其中一邊應該配 `transport connection-mode passive`，否則兩邊同時發 TCP SYN 會撞死鎖',
        whyWrong: 'BGP 有內建 Connection Collision Resolution 機制（比較 BGP Router-ID 決定保留邊條 TCP session），唔會因此永遠卡死 Active。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 兩邊統一使用 GTSM (ttl-security) 會更安全：
R1(config)# router bgp 65001
R1(config-router)# no neighbor 2.2.2.2 ebgp-multihop 2
R1(config-router)# neighbor 2.2.2.2 ttl-security hops 2`,
    verificationCmd: 'R1# show ip bgp neighbors 2.2.2.2 | include External|TTL|state',
    explanation:
      'GTSM (RFC 5082, `ttl-security hops N`) 嘅防 Spoofing 原理係：發送時將 IP TTL 設為 **255**，接收時檢查 `Received TTL >= 255 - N`。相反，`ebgp-multihop N` 係將發送嘅 IP TTL 設為 **N**（呢度係 2），接收時唔檢查上限。結果 R1 發 TTL=2 過黎，R2 期望 TTL >= 253，所有 TCP SYN 喺控制面被即刻丟棄！兩邊必須統一用 `ttl-security` 或統一用 `ebgp-multihop`。',
    gotcha:
      '唔好以為 `ebgp-multihop 2` 同 `ttl-security hops 2` 可以一邊用一個！順便記埋：同一部 Router 上面兩個指令亦係互斥嘅。',
  },

  // ======================== OSPF (3) ========================
  {
    id: 'ospf-01',
    code: 'TT-OSPF-01',
    domain: 'OSPF',
    difficulty: 'Deep',
    title: 'OSPF Neighbor 已經 FULL，但 Routing Table 一條 OSPF 路都冇！',
    tags: ['OSPF', 'Network Type', 'Broadcast vs P2P', 'SPF'],
    symptom:
      'R1 同 R2 經 Ethernet 直連跑 OSPF Area 0。`show ip ospf neighbor` 顯示兩邊都穩穩陣陣係 `FULL`，LSDB 亦見到對方嘅 Loopback LSA，但 `show ip route ospf` 竟然係空嘅！',
    topology: {
      nodes: [
        { id: 'R1', label: 'R1', sub: 'Lo0 10.1.1.1/32', x: 145, y: 78, kind: 'router', alert: true },
        { id: 'R2', label: 'R2', sub: 'Lo0 10.2.2.2/32', x: 435, y: 78, kind: 'router', alert: true },
      ],
      links: [
        { from: 'R1', to: 'R2', label: 'Gi0/0 10.12.0.0/30 · FULL but No Routes!', fault: true },
      ],
    },
    terminals: [
      {
        device: 'R1',
        command: 'show ip ospf neighbor & show ip ospf interface Gi0/0',
        clueLines: [3, 8, 9],
        output: `R1#show ip ospf neighbor
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.2.2.2          1   FULL/  -        00:00:34    10.12.0.2       GigabitEthernet0/0

R1#show ip ospf interface GigabitEthernet0/0 | include Network Type|Timer
  Process ID 1, Router ID 10.1.1.1, Network Type POINT_TO_POINT, Cost: 1
  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5

R1#show ip route ospf
! (Empty output - no OSPF routes installed)`,
      },
      {
        device: 'R2',
        command: 'show ip ospf interface Gi0/0 & show ip ospf database',
        clueLines: [3, 4, 11],
        output: `R2#show ip ospf interface GigabitEthernet0/0 | include Network Type|Timer|DR
  Process ID 1, Router ID 10.2.2.2, Network Type BROADCAST, Cost: 1
  Transmit Delay is 1 sec, State DR, Priority 1
  Designated Router (ID) 10.2.2.2, Interface address 10.12.0.2
  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5

R2#show ip ospf database
            OSPF Router with ID (10.2.2.2) (Process ID 1)
                Router Link States (Area 0)
Link ID         ADV Router      Age         Seq#       Checksum Link count
10.1.1.1        10.1.1.1        128         0x80000004 0x0041A2 3
10.2.2.2        10.2.2.2        125         0x80000005 0x009B10 2`,
      },
    ],
    hints: [
      '先留意 Hello/Dead timer：兩邊都係 10/40，所以可以建立 FULL adjacency！但睇下兩邊嘅 Network Type 係乜？',
      '一邊係 POINT_TO_POINT（Type-1 LSA 用 Link Type 1 P2P 描述），另一邊係 BROADCAST（選咗自己做 DR，等緊 Type-2 Network LSA，Link Type 2 Transit）。SPF 演算法點樣將兩個唔同拓撲節點駁埋？',
    ],
    options: [
      {
        id: 'a',
        text: 'R1 嘅 GigabitEthernet0/0 配咗 `ip ospf network point-to-point`，但 R2 維持預設 `BROADCAST`。兩邊 Timer 同樣係 10/40 所以會變 FULL，但 Type-1/Type-2 LSA 拓撲圖不對稱，導致 SPF 計唔到對方路徑',
        whyWrong: '',
      },
      {
        id: 'b',
        text: 'OSPF Router-ID 衝突或 Area ID 不一致，所以 LSA 被拒絕寫入 RIB',
        whyWrong: 'Router-ID 分別係 10.1.1.1 同 10.2.2.2，完全冇衝突；Area ID 不一致更加連 Neighbor 都起唔到。',
      },
      {
        id: 'c',
        text: 'R2 冇配置 `ip ospf priority 0`，所以 R1 唔接受由 R2 擔任 DR 發出嘅 LSA',
        whyWrong: 'R1 係 POINT_TO_POINT 模式，根本完全唔參與 DR/BDR 選舉，亦唔會去查 Type-2 Network LSA。',
      },
      {
        id: 'd',
        text: '需要喺兩邊啟用 `ip ospf database-filter all out` 刷新 LSDB',
        whyWrong: '`database-filter all out` 會阻止發送 LSA，反而會令鄰居收唔到任何路由。',
      },
    ],
    correctOptionId: 'a',
    fixCommands: `! 喺 R2 改為 point-to-point（或將 R1 改返做 broadcast，保持兩邊一致）：
R2(config)# interface GigabitEthernet0/0
R2(config-if)# ip ospf network point-to-point`,
    verificationCmd: 'R1# show ip route ospf  ! 應即刻見到 O 10.2.2.2/32 [110/2]',
    explanation:
      '呢個係 CCIE OSPF 嘅超級經典題：**Broadcast 同 Point-to-Point 嘅預設 Hello/Dead Timer 都係 10s/40s**，所以兩部機完全可以交換 DBD、LSR、LSU 去到 **FULL** 狀態！但喺 LSDB 入面，R1 寫自己連去點對點鄰居 10.2.2.2 (Link Type 1)，而 R2 寫自己連去 Transit Network DR 10.12.0.2 (Link Type 2)，而且因為 R2 見唔到有其他 DR 選舉鄰居，根本冇生成對應嘅 Type-2 Network LSA！於是雙方行 SPF 時無法完成雙向拓撲檢查（Two-Way Connectivity Check），所有路由都無法裝入 RIB！',
    gotcha:
      '千祈唔好見到 `FULL` 就以為 OSPF 冇事！記住 `Broadcast` <-> `Point-to-Point` 會到達 FULL 但完全唔裝路；要檢查 `show ip ospf interface` 嘅 Network Type！',
  },

  {
    id: 'ospf-02',
    code: 'TT-OSPF-02',
    domain: 'OSPF',
    difficulty: 'Deep',
    title: 'OSPF LSDB 有 Type-5 External LSA，但 RIB 死活唔裝路（Forwarding Address）',
    tags: ['OSPF', 'NSSA', 'Type-5 LSA', 'Forwarding Address'],
    symptom:
      'Area 10 係 NSSA，ASBR (R4) 將 172.31.100.0/24 注入成 Type-7 LSA，ABR (R2) 成功轉成 Type-5 LSA 傳去 Area 0 嘅 R1。R1 嘅 `show ip ospf database external` 明明見到條 LSA，點解 `show ip route` 搵唔到 172.31.100.0/24？',
    topology: {
      nodes: [
        { id: 'R1', label: 'R1', sub: 'Area 0', x: 95, y: 78, kind: 'router', alert: true },
        { id: 'R2', label: 'R2 (ABR)', sub: 'A0 / A10 NSSA', x: 255, y: 78, kind: 'router', alert: true },
        { id: 'R4', label: 'R4 (ASBR)', sub: 'Area 10 NSSA', x: 420, y: 78, kind: 'router' },
        { id: 'EXT', label: '172.31.100.0/24', sub: 'Redistributed', x: 540, y: 78, kind: 'server' },
      ],
      links: [
        { from: 'R1', to: 'R2', label: 'Area 0' },
        { from: 'R2', to: 'R4', label: '10.24.0.0/30 (NSSA)', fault: true },
        { from: 'R4', to: 'EXT', label: 'Static -> OSPF' },
      ],
    },
    terminals: [
      {
        device: 'R1',
        command: 'show ip ospf database external 172.31.100.0',
        clueLines: [8, 12, 13],
        output: `R1#show ip ospf database external 172.31.100.0

            OSPF Router with ID (10.1.1.1) (Process ID 1)

                Type-5 AS External Link States

  LS age: 214
  Options: (No TOS-capability, DC, Upward)
  LS Type: AS External Link
  Link State ID: 172.31.100.0 (External Network Number )
  Advertising Router: 10.2.2.2
  LS Seq Number: 80000001
  Network Mask: /24
        Metric Type: 2 (Larger than any link state path)
        Forward Address: 10.44.44.4
        External Route Tag: 0

R1#show ip route 10.44.44.4
% Subnet not in table`,
      },
      {
        device: 'R2 (ABR)',
        command: 'show running-config | section router ospf',
        clueLines: [4, 5],
        output: `R2#show running-config | section router ospf
router ospf 1
 router-id 10.2.2.2
 area 10 nssa
 area 10 range 10.44.44.0 255.255.255.0 not-advertise`,
      },
    ],
    hints: [
      '睇 R1 條 Type-5 LSA 入面嘅 `Forward Address: 10.44.44.4`（非 0.0.0.0！），再睇下面 `show ip route 10.44.44.4` 結果。',
      'OSPF 規則：當 Type-5 LSA 嘅 Forwarding Address (FA) 非 0.0.0.0 時，路由器必須喺 OSPF 域內路由表（Intra-Area 或 Inter-Area）去到呢個 FA，先至會安裝條 External Route！',
    ],
    options: [
      {
        id: 'a',
        text: 'R2 冇配置 `area 10 nssa default-information-originate`，所以 Area 0 收唔到 NSSA 路由',
        whyWrong: '`default-information-originate` 係由 ABR 向 NSSA 內部下發預設路由，同 Area 0 收 Type-5 LSA 完全無關。',
      },
      {
        id: 'b',
        text: 'NSSA Type-7 轉 Type-5 時會帶上非零 Forwarding Address (10.44.44.4)，但 R2 用 `area 10 range ... not-advertise` 過濾咗該網段，令 R1 無法經 OSPF 到達 FA 而拒絕將條路裝入 RIB',
        whyWrong: '',
      },
      {
        id: 'c',
        text: '條 LSA 係 Metric Type 2，需要喺 ASBR 改成 Metric Type 1 先可以被 Area 0 安裝',
        whyWrong: 'E1 同 E2 都可以正常安裝入 RIB，兩者只係計算總 Cost 嘅方式唔同。',
      },
      {
        id: 'd',
        text: 'R4 嘅 Type-7 LSA 冇設定 P-bit (Propagate bit)，所以 ABR 冇翻譯',
        whyWrong: '如果冇 P-bit，R1 連 Type-5 LSA 都唔會見到！依家 R1 已經見到 Advertising Router 10.2.2.2 嘅 Type-5 LSA。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 方法一（保留正常 FA 可達性）：移除阻擋 FA 網段嘅 not-advertise
R2(config)# router ospf 1
R2(config-router)# no area 10 range 10.44.44.0 255.255.255.0 not-advertise

! 方法二（如果刻意要隱藏 NSSA 內部網段）：強制 ABR 轉譯時將 FA 壓為 0.0.0.0
! R2(config-router)# area 10 nssa translate type7 suppress-fa`,
    verificationCmd: 'R1# show ip route 172.31.100.0  ! 應該即刻出現 O E2 172.31.100.0/24',
    explanation:
      'OSPF NSSA (RFC 3101) 生成 Type-7 LSA 時**強制需要一個非零 Forwarding Address (FA)**（通常係 ASBR 上最高 IP 嘅 OSPF Loopback 或 Active Interface）。ABR 翻譯做 Type-5 時會保留呢個 FA。根據 RFC 2328，若 Type-5 LSA 嘅 FA ≠ 0.0.0.0，路由器**必須透過 OSPF Intra-Area 或 Inter-Area 路徑可達該 FA**（連 Static 或 External 路徑都唔算數！），否則條 LSA 會靜靜地留喺 LSDB 永遠唔入 RIB。呢度 R2 用 `not-advertise` 過濾咗 FA，解法係放行 FA 或喺 ABR 加 `area 10 nssa translate type7 suppress-fa` 將 FA 歸零。',
    gotcha:
      '見到「OSPF LSDB 有 Type-5 但 `show ip route` 冇路」，第一秒就應該望 `Forward Address`！記住 FA 必須係 OSPF O / O IA 可達（唔可以只係 O E1/E2 或 Static）！',
  },

  {
    id: 'ospf-03',
    code: 'TT-OSPF-03',
    domain: 'OSPF',
    difficulty: 'Core',
    title: 'OSPF 鄰居卡死 EXSTART/EXCHANGE（單邊 mtu-ignore 伏位）',
    tags: ['OSPF', 'EXSTART', 'MTU Mismatch', 'mtu-ignore'],
    symptom:
      '新開一條 WAN MPLS L2VPN 專線接駁 R1 同 R2，OSPF 鄰居長期卡喺 `EXSTART` / `EXCHANGE` 然後 Dead Timer 超時斷線。值班同事已經喺 R1 加咗 `ip ospf mtu-ignore`，點解仲係建立唔到 FULL？',
    topology: {
      nodes: [
        { id: 'R1', label: 'R1', sub: 'MTU 1500 (mtu-ignore)', x: 145, y: 78, kind: 'router', alert: true },
        { id: 'R2', label: 'R2', sub: 'MTU 1400', x: 435, y: 78, kind: 'router', alert: true },
      ],
      links: [
        { from: 'R1', to: 'R2', label: 'Gi0/1 · Stuck EXSTART / Retransmit', fault: true },
      ],
    },
    terminals: [
      {
        device: 'R1',
        command: 'show ip ospf neighbor & debug ip ospf adj',
        clueLines: [3, 6, 8],
        output: `R1#show ip ospf neighbor
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.2.2.2          1   EXSTART/DR      00:00:31    10.12.0.2       GigabitEthernet0/1

R1#debug ip ospf adj
*Dec  8 04:12:01.012: OSPF-1 ADJ Gi0/1: Send DBD to 10.2.2.2 seq 0x1A42 opt 0x52 flag 0x7 len 32
*Dec  8 04:12:01.018: OSPF-1 ADJ Gi0/1: Rcv DBD from 10.2.2.2 seq 0x8F10 opt 0x52 flag 0x7 len 32 mtu 1400 state EXSTART
*Dec  8 04:12:01.018: OSPF-1 ADJ Gi0/1: First DBD and we are not SLAVE (ignoring MTU 1400)`,
      },
      {
        device: 'R2',
        command: 'debug ip ospf adj & show interface Gi0/1 | i MTU',
        clueLines: [3, 4, 7],
        output: `R2#debug ip ospf adj
*Dec  8 04:12:01.015: OSPF-1 ADJ Gi0/1: Rcv DBD from 10.1.1.1 seq 0x1A42 opt 0x52 flag 0x7 len 32 mtu 1500 state EXSTART
*Dec  8 04:12:01.015: OSPF-1 ADJ Gi0/1: Nbr 10.1.1.1 has larger interface MTU
*Dec  8 04:12:06.020: OSPF-1 ADJ Gi0/1: Retransmitting DBD to 10.1.1.1 [1]

R2#show interface GigabitEthernet0/1 | include MTU
  MTU 1400 bytes, BW 1000000 Kbit/sec, DLY 10 usec,`,
      },
    ],
    hints: [
      '留意邊一部機嘅 MTU 較大？R1 係 1500，R2 係 1400。',
      'R1 加咗 `mtu-ignore` 只係令「R1 自己」唔去 reject R2 嘅 DBD；但當 R1 發出寫住 `mtu 1500` 嘅 DBD 畀 R2 時，R2 會點反應？',
    ],
    options: [
      {
        id: 'a',
        text: '因為 R1 嘅 Router-ID 細過 R2，所以喺 EXSTART 做咗 SLAVE 導致無權發起 MTU 協商',
        whyWrong: 'Master/Slave 決定邊個控制 DBD Sequence Number，同拒絕較大 MTU 無直接因果關係。',
      },
      {
        id: 'b',
        text: '`ip ospf mtu-ignore` 喺 R1 (MTU 1500) 係冇用嘅，因為只會拒絕「對方 MTU 大過自己」嘅封包！真正拒絕封包嘅係 MTU 較細嘅 R2 (1400)，所以應該修復兩邊一致嘅 IP MTU（或至少喺 MTU 較細嘅 R2 加 mtu-ignore）',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'OSPF 需要先喺兩邊 `clear ip ospf process` 先會令 `ip ospf mtu-ignore` 生效',
        whyWrong: '`ip ospf mtu-ignore` 設定後唔需要重啟成個 OSPF process，下一個重傳嘅 DBD 已經會忽略檢查。',
      },
      {
        id: 'd',
        text: '兩邊 DR/BDR 選舉失敗，需要改成 point-to-point 先會過到 EXSTART',
        whyWrong: 'Output 已經顯示 `EXSTART/DR`，DR 選舉喺 2-WAY 已經完成，卡死 EXSTART 明確係 R2 debug 所寫嘅 `has larger interface MTU`。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 正本清源（推薦）：將兩邊 IP MTU 調成一致，避免之後大封包 Data Plane 靜默丟包
R1(config)# interface GigabitEthernet0/1
R1(config-if)# ip mtu 1400
R1(config-if)# no ip ospf mtu-ignore

! 若確定底層鏈路支援 1500，則將 R2 改回 1500；切忌胡亂只靠 mtu-ignore 掩蓋實體 MTU 截斷`,
    verificationCmd: 'R1# show ip ospf neighbor  ! 確認兩邊快速經過 EXCHANGE -> LOADING -> FULL',
    explanation:
      'OSPF 喺 EXSTART 交換 DBD 時嘅規則係：**如果收到對方 DBD 入面嘅 Interface MTU > 自己嘅 Interface MTU，就會丟棄該 DBD**（如果對方較細反而會接受）。因此喺 MTU 較大嘅 R1 (1500) 上設 `mtu-ignore` 完全多餘，真正彈回封包嘅係 MTU 較細嘅 R2 (1400)！實戰上應直接對齊兩邊嘅 `ip mtu`，因為如果真實鏈路只有 1400，強行用 `mtu-ignore` 過關後，一旦 LSDB 好大發出超過 1400 bytes 嘅 LSU 封包依然會卡死或 Data Plane 黑洞。',
    gotcha:
      '好多工程師一遇到 EXSTART 就亂喺其中一邊打 `mtu-ignore`。記住：只有「細 MTU 嗰邊」會 reject「大 MTU 嗰邊」，而且最好永遠係對齊真正嘅 `ip mtu`！',
  },

  // ======================== EIGRP (2) ========================
  {
    id: 'eigrp-01',
    code: 'TT-EIGRP-01',
    domain: 'EIGRP',
    difficulty: 'Core',
    title: 'EIGRP 設咗 variance 3，點解備援路徑依然冇做 Unequal-Cost Load Balancing？',
    tags: ['EIGRP', 'Variance', 'Feasibility Condition', 'RD < FD'],
    symptom:
      'R1 去 10.99.99.0/24 有兩條路（經 R2 同經 R3）。工程師想利用 EIGRP 獨有嘅不等價負載平衡，已經配好 `variance 3`，確認 R3 總 Metric 細過 FD × 3，但 `show ip route` 始終得一條路！',
    topology: {
      nodes: [
        { id: 'R1', label: 'R1', sub: 'variance 3', x: 90, y: 78, kind: 'router', alert: true },
        { id: 'R2', label: 'R2 (Primary)', sub: 'RD 128256', x: 280, y: 38, kind: 'router' },
        { id: 'R3', label: 'R3 (Backup)', sub: 'RD 281600', x: 280, y: 120, kind: 'router', alert: true },
        { id: 'DST', label: '10.99.99.0/24', sub: 'Target', x: 485, y: 78, kind: 'server' },
      ],
      links: [
        { from: 'R1', to: 'R2', label: 'FD 256256 (Installed)' },
        { from: 'R1', to: 'R3', label: 'Total 409600 (Not Installed!)', fault: true },
        { from: 'R2', to: 'DST', label: '' },
        { from: 'R3', to: 'DST', label: '' },
      ],
    },
    terminals: [
      {
        device: 'R1',
        command: 'show ip eigrp topology all-links 10.99.99.0/24',
        clueLines: [3, 5, 6],
        output: `R1#show ip eigrp topology all-links 10.99.99.0/24
EIGRP-IPv4 Topology Entry for AS(100)/ID(10.1.1.1) for 10.99.99.0/24
  State is Passive, Query origin flag is 1, 1 Successor(s), FD is 256256
  Descriptor Blocks:
  10.12.0.2 (GigabitEthernet0/0), from 10.12.0.2, Send flag is 0x0
      Composite metric is (256256/128256), route is Internal
  10.13.0.3 (GigabitEthernet0/1), from 10.13.0.3, Send flag is 0x0
      Composite metric is (409600/281600), route is Internal`,
      },
      {
        device: 'R1 (Config & RIB)',
        command: 'show ip route 10.99.99.0 & show running-config | s router eigrp',
        clueLines: [6, 12],
        output: `R1#show ip route 10.99.99.0
Routing entry for 10.99.99.0/24
  Known via "eigrp 100", distance 90, metric 256256, type internal
  Routing Descriptor Blocks:
  * 10.12.0.2, from 10.12.0.2, 00:14:22 ago, via GigabitEthernet0/0
      Route metric is 256256, traffic share count is 1

R1#show running-config | section router eigrp
router eigrp 100
 network 10.0.0.0
 variance 3
 maximum-paths 4`,
      },
    ],
    hints: [
      '留意 `show ip eigrp topology all-links` 嘅兩個括號數字 `(Total Metric / Reported Distance)`：FD 係 `256256`，而經 R3 嘅 RD 係 `281600`！',
      '要參與 `variance` 負載平衡，條備援路徑嘅首要前提係咩？佢首先必須係一個 **Feasible Successor (FS)**！',
    ],
    options: [
      {
        id: 'a',
        text: '經 R3 嘅 Reported Distance (281600) 大過或等於 Successor 嘅 Feasible Distance (256256)，唔滿足 Feasibility Condition (`RD < FD`)，所以 R3 根本唔係 Feasible Successor，`variance` 無法使用佢',
        whyWrong: '',
      },
      {
        id: 'b',
        text: '需要加上 `traffic-share min across-interfaces` 先會將次佳路徑裝入 Routing Table',
        whyWrong: '`traffic-share min` 反而係只用最低成本路徑傳流量（僅將 FS 放進轉發表作快速切換），唔係用來放寬 Feasibility Condition。',
      },
      {
        id: 'c',
        text: 'EIGRP Classic Mode 唔支援 `variance`，必須升級成 EIGRP Named Mode 先可以用',
        whyWrong: 'Classic Mode 同 Named Mode 都完全支援 `variance`。',
      },
      {
        id: 'd',
        text: '`variance 3` 太細，因為 409600 / 128256 > 3，應該改成 `variance 4`',
        whyWrong: 'Multiplier 係乘以 Successor 嘅 FD (`256256 × 3 = 768768`)，唔係乘以 RD；409600 其實已經遠細過 768768，卡關原因純粹係過唔到 FC (`RD < FD`)！',
      },
    ],
    correctOptionId: 'a',
    fixCommands: `! 要令 R3 滿足 Feasibility Condition (RD < FD 256256)：
! 方法一：調低 R3 下游往 10.99.99.0/24 介面嘅 delay（降低 R3 嘅 RD）
! 方法二：喺 R1 調高經 R2 嘅 delay 或用 offset-list 增加 FD（需小心唔好令 R2 變差過 R3）
R3(config)# interface GigabitEthernet0/1
R3(config-if)# delay 100`,
    verificationCmd: 'R1# show ip eigrp topology 10.99.99.0/24  ! 確認出現 2 條路徑（無需 all-links）再查 show ip route',
    explanation:
      'EIGRP `variance` 有兩個必須同時滿足嘅硬性條件：\n1. 備援路徑必須先通過 **Feasibility Condition (`RD < FD`，嚴格小於！)** 成為 Feasible Successor (FS)，確保 100% 無環路。\n2. 該 FS 嘅本地總 Metric 必須 `<= FD × variance`。\n呢題入面，R3 嘅 RD = `281600` > FD `256256`，所以佢只出現喺 `topology all-links` 入面，唔係 FS。就算你設 `variance 128` 都絕對唔會裝入 RIB！',
    gotcha:
      '切記 `RD < FD` 係**嚴格小於**（等於都唔得！）——如果只睇 `show ip eigrp topology` 見唔到條路，即代表佢唔係 FS，`variance` 設幾大都係徒勞。',
  },

  {
    id: 'eigrp-02',
    code: 'TT-EIGRP-02',
    domain: 'EIGRP',
    difficulty: 'Core',
    title: 'DMVPN Phase 2 Hub 上 EIGRP Spoke 之間互相學唔到路由',
    tags: ['EIGRP', 'DMVPN', 'Split-Horizon', 'next-hop-self'],
    symptom:
      'DMVPN Phase 2 網絡（Hub R1，Spoke R2 同 R3）用 EIGRP 100 跑 Tunnel0。R1 見晒 R2 同 R3 嘅 LAN，R2 同 R3 都 ping 到 R1 嘅 LAN，但 R2 同 R3 完全睇唔到對方嘅 LAN 網段！',
    topology: {
      nodes: [
        { id: 'Hub', label: 'R1 (Hub)', sub: 'Tun0 172.16.0.1', x: 290, y: 40, kind: 'router', alert: true },
        { id: 'Spoke1', label: 'R2 (Spoke1)', sub: 'LAN 10.2.0.0/24', x: 115, y: 122, kind: 'router' },
        { id: 'Spoke2', label: 'R3 (Spoke2)', sub: 'LAN 10.3.0.0/24', x: 465, y: 122, kind: 'router' },
      ],
      links: [
        { from: 'Hub', to: 'Spoke1', label: 'mGRE Tun0' },
        { from: 'Hub', to: 'Spoke2', label: 'mGRE Tun0', fault: true },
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
 ip nhrp network-id 100
 tunnel source GigabitEthernet0/0
 tunnel mode gre multipoint`,
      },
      {
        device: 'R1 (Hub)',
        command: 'show ip eigrp interfaces detail Tunnel0',
        clueLines: [4, 5],
        output: `R1#show ip eigrp interfaces detail Tunnel0
EIGRP-IPv4 Interfaces for AS(100)
                              Xmit Queue   PeerQ        Mean   Pacing Time   Multicast    Pending
Interface              Peers  Un/Reliable  Un/Reliable  SRTT   Un/Reliable   Flow Timer   Routes
Tu0                      2        0/0       0/0           14       0/0           50           0
  Hello-interval is 5, Hold-time is 15
  Split-horizon is enabled
  Next xmit serial <none>`,
      },
    ],
    hints: [
      'Spoke1 同 Spoke2 係經 Hub 嘅「同一個介面 Tunnel0」同 Hub 建立 EIGRP 鄰居。',
      '睇 R1 嘅 `show ip eigrp interfaces detail Tunnel0`：`Split-horizon is enabled`！另外，喺 DMVPN Phase 2 仲有一條 EIGRP 必配指令防止 Hub 覆寫 Next-Hop 令 Spoke-to-Spoke 無法直連。',
    ],
    options: [
      {
        id: 'a',
        text: 'Hub Tunnel0 預設啟用 EIGRP Split-Horizon，阻止咗從 Tu0 收到嘅 Spoke 路由再由 Tu0 廣播返出去！修復需加 `no ip split-horizon eigrp 100`，且 Phase 2 必須加 `no ip next-hop-self eigrp 100` 保留 Spoke 原始 Next-Hop',
        whyWrong: '',
      },
      {
        id: 'b',
        text: 'Hub Tunnel0 欠缺 `ip nhrp map multicast dynamic`，所以 EIGRP Hello 同 Update 無法傳出',
        whyWrong: 'Hub 嘅 EIGRP 介面顯示 `Peers: 2`，且 R2/R3 已經學到 R1 嘅 LAN，代表鄰居同單向更新係正常嘅（實務上加 `map multicast dynamic` 係好習慣，但非本題 R2/R3 互學唔到嘅主因）。',
      },
      {
        id: 'c',
        text: '需要喺 Spoke 上設定 `eigrp stub connected` 先會觸發 Hub 反射路由',
        whyWrong: 'Stub 用來限制 Query 範圍，唔會解決 Hub 上嘅 Split-Horizon 阻斷。',
      },
      {
        id: 'd',
        text: 'EIGRP 唔支援 mGRE 介面，DMVPN 必須改用 OSPF Point-to-Multipoint',
        whyWrong: 'EIGRP 係 DMVPN 企業部署最常用嘅 IGP 之一，只要正確關掉 Split-Horizon 及配合 Phase 2/3 嘅 Next-Hop 規則就運作極佳。',
      },
    ],
    correctOptionId: 'a',
    fixCommands: `R1(config)# interface Tunnel0
R1(config-if)# no ip split-horizon eigrp 100
R1(config-if)# no ip next-hop-self eigrp 100
! 若使用 EIGRP Named Mode，以上兩條指令要寫喺 address-family 內嘅 af-interface Tunnel0 下！`,
    verificationCmd: 'R2# show ip route eigrp  ! 應見到 10.3.0.0/24 via 172.16.0.3（直接指去 Spoke2）',
    explanation:
      '喺 NBMA / mGRE 單一介面 (Tunnel0) 上，Hub 同時面向所有 Spoke。Distance-Vector 協議嘅 **Split-Horizon** 預設禁止「從 Tu0 學返黎嘅路由再由 Tu0 傳出去」，令 Spoke 之間互相失聯。同時，喺 **DMVPN Phase 2**，Spoke 要靠路由表內嘅 Next-Hop = 對端 Spoke Tunnel IP 去觸發 NHRP 解析直連，所以 Hub 亦要關掉 EIGRP 預設嘅 `next-hop-self` (`no ip next-hop-self eigrp 100`)！（注意：如果係 Phase 3 則保留 Hub 做 Next-Hop，靠 NHRP Redirect/Shortcut 動態切換。）',
    gotcha:
      '記住 Classic Mode 同 Named Mode 寫法唔同：Named Mode 唔係喺 `interface Tunnel0` 打，而係喺 `router eigrp <NAME>` -> `address-family ipv4` -> `af-interface Tunnel0` 下面打 `no split-horizon` 同 `no next-hop-self`！',
  },

  // ======================== MPLS & L3VPN (3) ========================
  {
    id: 'mpls-01',
    code: 'TT-MPLS-01',
    domain: 'MPLS',
    difficulty: 'Trap',
    title: 'MPLS L3VPN Control Plane 全綠，但 CE1 Ping CE2 徹底黑洞！',
    tags: ['MPLS', 'L3VPN', 'LDP', 'Loopback /32', 'Untagged'],
    symptom:
      'MPLS L3VPN 內 PE1 同 PE2 嘅 MP-BGP VPNv4 鄰居 Established，PE1 嘅 VRF CUST_A 路由表亦齊晒 CE2 嘅 192.168.20.0/24。但 CE1 永遠 Ping 唔通 CE2！查一查 MPLS LFIB 先發現大鑊……',
    topology: {
      nodes: [
        { id: 'CE1', label: 'CE1', sub: '192.168.10.0/24', x: 60, y: 78, kind: 'router' },
        { id: 'PE1', label: 'PE1', sub: 'Lo0 10.0.0.1', x: 195, y: 78, kind: 'router', alert: true },
        { id: 'P1', label: 'P1', sub: 'Core LSR', x: 335, y: 78, kind: 'router' },
        { id: 'PE2', label: 'PE2', sub: 'Lo0 10.0.0.2', x: 475, y: 78, kind: 'router', alert: true },
      ],
      links: [
        { from: 'CE1', to: 'PE1', label: 'VRF CUST_A' },
        { from: 'PE1', to: 'P1', label: 'LDP Broken LSP!', fault: true },
        { from: 'P1', to: 'PE2', label: 'OSPF + LDP' },
      ],
    },
    terminals: [
      {
        device: 'PE1',
        command: 'show ip cef vrf CUST_A 192.168.20.0/24 & show mpls forwarding-table',
        clueLines: [4, 5, 10],
        output: `PE1#show ip cef vrf CUST_A 192.168.20.0/24
192.168.20.0/24
  nexthop 10.12.0.2 GigabitEthernet0/0 label [nolabel|2004](fwd-id/vpn)

PE1#show mpls forwarding-table 10.0.0.2
Local      Outgoing   Prefix           Bytes Label   Outgoing   Next Hop
Label      Label      or Tunnel Id     Switched      interface
1007       No Label   10.0.0.2/24      0             Gi0/0      10.12.0.2

PE1#show bgp vpnv4 unicast vrf CUST_A 192.168.20.0/24 | include next hop|mpls
    10.0.0.2 (metric 3) from 10.0.0.2 (10.0.0.2)
      mpls labels in/out nolabel/2004`,
      },
      {
        device: 'PE2',
        command: 'show running-config interface Loopback0 & show mpls ldp bindings 10.0.0.2 32',
        clueLines: [3, 4, 8],
        output: `PE2#show running-config interface Loopback0
interface Loopback0
 ip address 10.0.0.2 255.255.255.0
 ip ospf network point-to-point
 ip ospf 1 area 0

PE2#show mpls ldp bindings 10.0.0.2 32
  lib entry: 10.0.0.2/32, rev 6
        local binding:  label: imp-null`,
      },
    ],
    hints: [
      '睇 PE1 嘅 `show ip cef vrf CUST_A`：Transport Label 寫住 **`nolabel`**！點解有 VPN Label `2004`，但冇外層 LDP Transport Label？',
      '再對比 PE1 路由表學到嘅 PE2 Loopback Mask (`/24`) 同 LDP 本地派發嘅 Mask (`/32`)！點解 OSPF 會將一個 Loopback 宣告成 `/24`？',
    ],
    options: [
      {
        id: 'a',
        text: 'PE1 同 P1 之間冇開 `mpls ip`，所以完全冇 LDP 鄰居',
        whyWrong: '如果冇開 `mpls ip`，唔止 10.0.0.2，連 Local Label 都唔會正常交換；關鍵係 `show mpls forwarding-table` 清楚寫住 Prefix 係 `10.0.0.2/24` 配 `No Label`！',
      },
      {
        id: 'b',
        text: 'PE2 Loopback0 配咗 `/24` 加 `ip ospf network point-to-point`，令 OSPF 宣告 `10.0.0.0/24`；但 LDP 預設幫 Loopback 綁定 `/32` 標籤，Prefix Mask 唔匹配導致 PE1 配對唔到外層 Transport Label (`nolabel`)，封包冇外層標籤去到 P1 即刻被丟棄',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'PE2 發送 `imp-null` (Implicit Null) 導致標籤被過早彈出，應該改成 `explicit-null`',
        whyWrong: 'PHP (Implicit Null) 係喺最後一跳 P1 -> PE2 先彈出標籤，唔會導致 PE1 去 P1 嗰跳 `nolabel`。',
      },
      {
        id: 'd',
        text: 'MP-BGP 欠缺 `send-label` 指令，導致 VPNv4 唔識派 Transport Label',
        whyWrong: 'VPNv4 Address-Family 已經內建傳遞 VPN Label (2004)；內層 VPN label 係正常嘅，斷咗嘅係底層 IGP+LDP 嘅 Transport LSP！',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 確保 PE Loopback0 係 /32（或移除 point-to-point 令 OSPF 還原成預設 Loopback /32 宣告）：
PE2(config)# interface Loopback0
PE2(config-if)# ip address 10.0.0.2 255.255.255.255
PE2(config-if)# no ip ospf network point-to-point`,
    verificationCmd: 'PE1# show ip cef vrf CUST_A 192.168.20.0/24  ! 確認出現雙層標籤 label [1012|2004]',
    explanation:
      'MPLS L3VPN 需要完整嘅兩層標籤棧：`[外層 LDP Transport Label | 內層 MP-BGP VPN Label]`。LDP 匹配轉發表嘅原則係 **Exact Prefix & Mask Match**！當 PE2 嘅 Loopback0 設成 `/24` 又加咗 `ip ospf network point-to-point`，OSPF 會將佢宣告為 `/24`；但 IOS-XE 嘅 LDP 預設對 Loopback 介面以 `/32` 分配標籤（或當 ABR 做咗 OSPF Summary 令 PE Loopback 變 `/24` 時都會發生同一慘劇）。結果 PE1 嘅 RIB 係 `/24`，LDP LIB 係 `/32`，完全配對唔上 → `No Label` → P Router 冇 VRF 路由表，收到純 IP 包即刻黑洞！',
    gotcha:
      'MPLS L3VPN 三大黑洞鐵律：\n1. PE Loopback 必須 `/32`\n2. 永遠唔好喺 IGP 彙總 (Summarize) PE Loopback 網段\n3. 查 L3VPN 唔通，第一時間用 `show ip cef vrf <VRF> <dst>` 睇齊唔齊兩層 label！',
  },

  {
    id: 'mpls-02',
    code: 'TT-MPLS-02',
    domain: 'MPLS',
    difficulty: 'Core',
    title: 'MPLS L3VPN 同 ASN 分公司學唔到總部路由（CE 靜默丟棄 BGP Update）',
    tags: ['MPLS', 'L3VPN', 'as-override', 'allowas-in', 'BGP Loop'],
    symptom:
      '客戶香港總部 (CE1) 同新加坡分行 (CE2) 都用緊同一個私有 ASN `65100`，經電訊商 MPLS (AS 65000) 互連。PE2 嘅 VRF 路由表已經學到總部 10.10.0.0/16，但 CE2 嘅 BGP Table 竟然係空嘅！',
    topology: {
      nodes: [
        { id: 'CE1', label: 'CE1 (HK)', sub: 'AS 65100', x: 65, y: 78, kind: 'router' },
        { id: 'PE1', label: 'PE1', sub: 'AS 65000', x: 200, y: 78, kind: 'router' },
        { id: 'PE2', label: 'PE2', sub: 'AS 65000', x: 350, y: 78, kind: 'router', alert: true },
        { id: 'CE2', label: 'CE2 (SG)', sub: 'AS 65100', x: 495, y: 78, kind: 'router', alert: true },
      ],
      links: [
        { from: 'CE1', to: 'PE1', label: 'eBGP' },
        { from: 'PE1', to: 'PE2', label: 'MP-iBGP VPNv4' },
        { from: 'PE2', to: 'CE2', label: 'AS_PATH: 65000 65100 (Dropped!)', fault: true },
      ],
    },
    terminals: [
      {
        device: 'PE2',
        command: 'show bgp vpnv4 unicast vrf CORP neighbors 172.16.2.2 advertised-routes',
        clueLines: [6, 7],
        output: `PE2#show bgp vpnv4 unicast vrf CORP neighbors 172.16.2.2 advertised-routes
     Network          Next Hop            Metric LocPrf Weight Path
Route Distinguisher: 65000:100 (default for vrf CORP)
 *>i 10.10.0.0/16     10.0.0.1                 0    100      0 65100 i

Total number of prefixes 1`,
      },
      {
        device: 'CE2',
        command: 'debug ip bgp updates in',
        clueLines: [3, 4],
        output: `CE2#debug ip bgp updates in
*Dec  8 04:22:18.401: BGP(0): 172.16.2.1 rcv UPDATE about 10.10.0.0/16 -- DENIED due to: AS-PATH contains our own AS;
*Dec  8 04:22:18.401: BGP(0): 172.16.2.1 rcvd 10.10.0.0/16, rejected`,
      },
    ],
    hints: [
      'PE2 將 10.10.0.0/16 傳去 CE2 時，AS_PATH 係 `65000 65100`。',
      'CE2 自己就係 AS `65100`！eBGP 防環機制見到自己嘅 ASN 出現喺 AS_PATH 會點處理？有邊兩種標準解法（PE 端 vs CE 端）？',
    ],
    options: [
      {
        id: 'a',
        text: 'PE1 同 PE2 用咗同一個 Route Distinguisher (65000:100)，觸發咗 MP-BGP 防環丟棄',
        whyWrong: '相同 RD 唔會導致 CE2 丟棄路由（相反喺單純同 VRF 下多個 PE 用相同 RD 好常見，只係對 BGP Multipath / RR 有影響）。',
      },
      {
        id: 'b',
        text: 'CE2 收到包含自己 ASN (65100) 嘅 AS_PATH，觸發 eBGP Loop Prevention 直接丟棄！應喺 PE2 面向 CE2 配 `neighbor 172.16.2.2 as-override`（或喺 CE2 配 `neighbor 172.16.2.1 allowas-in`）',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'VRF CORP 欠缺 `route-target import 65000:100`，所以 PE2 冇權將路發給 CE2',
        whyWrong: 'PE2 嘅 `advertised-routes` 已經證實條路成功 import 入 VRF CORP 並且已經發送咗出去。',
      },
      {
        id: 'd',
        text: '應該喺 PE2 配 `remove-private-as` 洗走 65100，CE2 就會收返條路',
        whyWrong: '好陷阱嘅選項！`remove-private-as` 預設只喺 AS_PATH 全屬私有 AS 且唔會喺混合/VRF 複雜場景隨便推薦取代 `as-override`；而且如果將來客戶用公有相同 ASN，`remove-private-as` 完全無效，MPLS L3VPN 標準方案係 `as-override` + Site-of-Origin (SoO) 防環！',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 營運商 PE 端標準做法（客戶無需改機，建議同時配 SoO 防 Dual-Homed 環路）：
PE2(config)# router bgp 65000
PE2(config-router)# address-family ipv4 vrf CORP
PE2(config-router-af)# neighbor 172.16.2.2 as-override
PE2(config-router-af)# neighbor 172.16.2.2 soo 65000:2

! 或者客戶 CE 端做法（若無權改 PE）：
! CE2(config-router)# neighbor 172.16.2.1 allowas-in 1`,
    verificationCmd: 'CE2# show ip bgp 10.10.0.0/16  ! 應見到 Path 變成 65000 65000 i（若用 as-override）',
    explanation:
      '喺企業多點 MPLS VPN 內，所有分點共用同一個 ASN（例如 AS 65100）非常普遍。但標準 eBGP 規定只要 AS_PATH 包含本地 ASN 就即刻拒絕。解決方案有二：\n1. **PE 端 `as-override`**：PE 傳畀 CE 前將 AS_PATH 入面同對端相同嘅 ASN 替換成 PE 自己嘅 ASN (`65000 65100` → `65000 65000`)。\n2. **CE 端 `allowas-in <n>`**：容許本地 ASN 喺 AS_PATH 出現最多 n 次。\n如果分點係 Dual-Homed 駁兩部 PE，必須加配 **BGP Site-of-Origin (`soo`)** 避免路由打回頭形成環路！',
    gotcha:
      'CCIE 實戰補充：用 `as-override` 或 `allowas-in` 打破咗原生 AS_PATH 防環，如果同一個 Site 有兩條 CE-PE link，千祈記得加 `soo` Extended Community 防止路由經另一部 PE 彈返入同一個 Site！',
  },

  {
    id: 'mpls-03',
    code: 'TT-MPLS-03',
    domain: 'MPLS',
    difficulty: 'Deep',
    title: '10Gbps MPLS 專線閒置，流量死都要行 10Mbps OSPF Backdoor！',
    tags: ['MPLS', 'OSPF Superbackbone', 'Sham-Link', 'Backdoor'],
    symptom:
      'Site-A 同 Site-B 之間有一條 10Gbps MPLS L3VPN（兩邊 PE-CE 都跑 OSPF Area 0，一樣嘅 Domain-ID），同時仲有一條舊嘅 10Mbps 點對點 OSPF Backdoor Link（Cost 已刻意調高到 50000）。點解所有流量依然死都要行 10Mbps Backdoor？',
    topology: {
      nodes: [
        { id: 'CE1', label: 'CE1 (Site-A)', sub: 'Area 0', x: 80, y: 80, kind: 'router', alert: true },
        { id: 'PE1', label: 'PE1', sub: 'MPLS 10G', x: 225, y: 38, kind: 'router' },
        { id: 'PE2', label: 'PE2', sub: 'MPLS 10G', x: 370, y: 38, kind: 'router' },
        { id: 'CE2', label: 'CE2 (Site-B)', sub: 'Area 0', x: 510, y: 80, kind: 'router' },
      ],
      links: [
        { from: 'CE1', to: 'PE1', label: 'OSPF Cost 1' },
        { from: 'PE1', to: 'PE2', label: 'MPLS Superbackbone (O IA)' },
        { from: 'PE2', to: 'CE2', label: 'OSPF Cost 1' },
        { from: 'CE1', to: 'CE2', label: '10M Backdoor (O · Cost 50000 - ACTIVE!)', fault: true },
      ],
    },
    terminals: [
      {
        device: 'CE1',
        command: 'show ip route 10.20.0.0 & show ip ospf database',
        clueLines: [2, 3, 10, 14],
        output: `CE1#show ip route 10.20.0.0
Routing entry for 10.20.0.0/24
  Known via "ospf 1", distance 110, metric 50001, type intra area
  * 172.30.0.2, via GigabitEthernet0/2 (10Mbps Backdoor)

CE1#show ip ospf database | begin Router|Summary
                Router Link States (Area 0)
Link ID         ADV Router      Age         Seq#       Link count
10.20.20.2      10.20.20.2      312         0x80000009 3

                Summary Net Link States (Area 0)
Link ID         ADV Router      Age         Seq#
10.20.0.0       10.100.1.1      298         0x80000004`,
      },
    ],
    hints: [
      '望下 CE1 嘅 `show ip ospf database`：經 Backdoor 學返黎係 Type-1 (`O` Intra-Area)，經 MPLS PE1 學返黎係 Type-3 (`O IA` Inter-Area)！',
      'OSPF 選路鐵律：**O (Intra-Area) 永遠優先於 O IA (Inter-Area)**，就算 Cost 係 50001 對 2 都唔會理！點樣令 MPLS Backbone 喺 OSPF 眼中變返一條 Intra-Area Link？',
    ],
    options: [
      {
        id: 'a',
        text: '將 Backdoor Link 嘅 OSPF Cost 調到最大 `65535`，CE1 就會自動切換去 MPLS',
        whyWrong: '錯！OSPF 選路層級係 `O > O IA > E1 > E2`，即使 Backdoor 係 65535 而 MPLS 係 2，OSPF 依然永遠揀 Intra-Area (`O`)！',
      },
      {
        id: 'b',
        text: 'MPLS OSPF Superbackbone 預設將跨 PE 嘅路由變成 Type-3 LSA (`O IA`)，而 Backdoor 係 Type-1 (`O`)，OSPF 永遠無視 Cost 揀 Intra-Area！必須喺 PE1 同 PE2 之間建立 OSPF Sham-Link，令 MPLS 亦以 Type-1 Intra-Area 傳遞並按 Cost 選路',
        whyWrong: '',
      },
      {
        id: 'c',
        text: '喺 PE1 同 PE2 嘅 OSPF 更改成唔同嘅 `domain-id`，強制將路由變成 Type-5 覆蓋 Backdoor',
        whyWrong: '改唔同 `domain-id` 會令 MPLS 路由變 Type-5 (`O E2`)，優先級比 `O IA` 更低，更加唔可能打贏 `O`！',
      },
      {
        id: 'd',
        text: '因為 PE1 冇啟用 `capability vrf-lite`，導致 DN-bit 被置位而拒絕路由',
        whyWrong: 'CE1 已經正常收到 Summary LSA (Type-3)，並非被 DN-bit 丟棄；而且 PE 上絕對唔應該亂開 `capability vrf-lite`（嗰個係畀做 VRF-Lite 嘅 CE 用嘅，喺 PE 開會關咗防環檢查）。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 喺 PE1 同 PE2 各開一個 VRF 專用 /32 Loopback（只經 MP-BGP 宣告，切勿宣告入 OSPF！）
PE1(config)# interface Loopback100
PE1(config-if)# vrf forwarding CUST_A
PE1(config-if)# ip address 10.255.100.1 255.255.255.255

PE1(config)# router bgp 65000
PE1(config-router)# address-family ipv4 vrf CUST_A
PE1(config-router-af)# network 10.255.100.1 mask 255.255.255.255

PE1(config)# router ospf 10 vrf CUST_A
PE1(config-router)# area 0 sham-link 10.255.100.1 10.255.100.2 cost 10`,
    verificationCmd: 'PE1# show ip ospf sham-links  ! 確認 State UP 且 CE1 show ip route 10.20.0.0 變為 via PE1',
    explanation:
      '喺 MPLS L3VPN 環境下，MP-BGP 扮演 OSPF Superbackbone（高於 Area 0 嘅層級），就算兩邊都係 Area 0 且 Domain-ID 相同，路由跨過 MPLS 後都會被重新注入成 **Type-3 Summary LSA (`O IA`)**。如果客戶仲有一條 Area 0 Backdoor 直連，Backdoor 會傳遞 **Type-1/Type-2 (`O`)**，根據 RFC 2328，`O` 永遠壓倒 `O IA`，改幾高 Cost 都冇用！建立 **OSPF Sham-Link** 會喺兩部 PE 之間透過 MPLS 建一條邏輯 Point-to-Point Unnumbered OSPF 鄰居，等 Type-1 LSA 直接穿透 MPLS，之後就可以正常靠 Cost 揀 10Gbps MPLS 而留 Backdoor 做 Backup！',
    gotcha:
      '建 Sham-Link 最大伏位：Sham-Link 嘅 Endpoint `/32` Loopback **必須經 MP-BGP 互相學到，千萬唔好宣告入 VRF OSPF**，否則 Sham-Link 鄰居建立後就會經自己學返自己個 Endpoint 導致不斷 Flap！',
  },
];
