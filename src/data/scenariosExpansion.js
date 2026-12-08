export const EXPANSION_SCENARIOS = [
  // ======================== WIRELESS (4) ========================
  {
    id: 'wifi-01',
    code: 'TT-WIFI-01',
    domain: 'Wireless',
    difficulty: 'Trap',
    title: 'Catalyst 9800 建好新 SSID，但全場 AP 完全唔廣播！（Policy Tag 伏位）',
    tags: ['C9800 WLC', 'Policy Tag', 'WLAN', 'IOS-XE Wireless'],
    symptom:
      '剛從舊 AireOS 遷移上 Catalyst 9800 WLC。工程師已經建好新 WLAN `CORP-WIFI`（Status Enabled）、建好對應嘅 Policy Profile `CORP-POLICY`（Status Enabled），AP 亦已經成功 Join 晒 WLC。但手機同筆電完全掃唔到 `CORP-WIFI`！',
    topology: {
      nodes: [
        { id: 'AP', label: 'C9120 AP', sub: 'default-policy-tag', x: 110, y: 78, kind: 'router', alert: true },
        { id: 'SW', label: 'Cat9300', sub: 'CAPWAP', x: 295, y: 78, kind: 'router' },
        { id: 'WLC', label: 'C9800 WLC', sub: 'CORP-WIFI (Enabled)', x: 485, y: 78, kind: 'server', alert: true },
      ],
      links: [
        { from: 'AP', to: 'SW', label: 'No CORP-WIFI Beacon!', fault: true },
        { from: 'SW', to: 'WLC', label: 'CAPWAP Joined OK' },
      ],
    },
    terminals: [
      {
        device: 'C9800-WLC',
        command: 'show wlan summary & show ap tag summary',
        clueLines: [4, 9, 10],
        output: `C9800#show wlan summary
Number of WLANs: 1
ID  Profile Name   SSID        Status  Security
------------------------------------------------------------------------
1   CORP-WIFI      CORP-WIFI   UP      [WPA2][802.1x][AES]

C9800#show ap tag summary
AP Name        AP Mac          Site Tag Name      Policy Tag Name     RF Tag Name
------------------------------------------------------------------------------------
AP-HK-F10-01   aabb.cc01.1000  default-site-tag   default-policy-tag  default-rf-tag`,
      },
      {
        device: 'C9800 (Config)',
        command: 'show running-config | section wireless tag policy',
        clueLines: [2, 3, 5],
        output: `C9800#show running-config | section wireless tag policy
wireless tag policy HK-OFFICE-POLICY-TAG
 wlan CORP-WIFI policy CORP-POLICY
!
! Note: default-policy-tag has NO wlan mappings!`,
      },
    ],
    hints: [
      'AireOS 以前建好 WLAN 就會自動喺全部 AP 廣播，但 **Catalyst 9800 (IOS-XE)** 採用全新嘅 **3-Tag 架構（Policy Tag / Site Tag / RF Tag）**！',
      '望下 `show ap tag summary`：部 AP 仲用緊邊個 Policy Tag？而 `CORP-WIFI` 又綁咗去邊個 Policy Tag？',
    ],
    options: [
      {
        id: 'a',
        text: 'WLAN 欠缺開啟 `broadcast-ssid` 指令，所以手機掃唔到',
        whyWrong: 'Catalyst 9800 預設就係開啟 Broadcast SSID；真正問題係 AP 根本未分配到包含呢個 WLAN 嘅 Policy Tag。',
      },
      {
        id: 'b',
        text: 'Catalyst 9800 唔會自動廣播新 WLAN！`CORP-WIFI` 只綁咗喺 `HK-OFFICE-POLICY-TAG`，但 AP 仍掛緊 `default-policy-tag`（入面冇任何 WLAN 映射）。必須將 AP 綁定到 `HK-OFFICE-POLICY-TAG`（或透過 Policy Tag Filter/Static Mapping）',
        whyWrong: '',
      },
      {
        id: 'c',
        text: '因為 AP 嘅 RF Tag 仲係 `default-rf-tag`，所以 2.4GHz 同 5GHz Radio 預設關閉',
        whyWrong: '`default-rf-tag` 預設係會啟用 Radio 嘅，唔廣播某個 SSID 係 Policy Tag 決定。',
      },
      {
        id: 'd',
        text: '802.1X WLAN 必須先連通 ISE RADIUS Server，AP 先會開始發出 SSID Beacon',
        whyWrong: '就算 RADIUS 斷線，只要 Policy Tag 綁定正確，AP 依然會照常發出 SSID Beacon（只係 Client 認證時先會失敗）。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 將 AP 綁定到正確嘅 Policy Tag（會觸發該 AP CAPWAP 短暫重置套用 Tag）：
C9800(config)# ap aabb.cc01.1000
C9800(config-ap-tag)# policy-tag HK-OFFICE-POLICY-TAG

! 大規模部署建議用 Tag Filter（按 AP Name Regex 自動分配 Policy/Site/RF Tag）！`,
    verificationCmd: 'C9800# show ap tag summary  &  show ap name AP-HK-F10-01 wlan  ! 確認見到 CORP-WIFI',
    explanation:
      '呢個係由 AireOS 轉用 **Catalyst 9800 IOS-XE** 最常踩嘅第一號伏位！C9800 取消咗舊有 AP Group，改用三個獨立 Tag：\n- **Policy Tag**：決定「廣播邊啲 WLAN + 每個 WLAN 套用邊個 Policy Profile（VLAN / QoS / Central vs Local Switching）」\n- **Site Tag**：決定「Central Mode 定 FlexConnect Mode + AP Join Profile」\n- **RF Tag**：決定「2.4/5/6GHz RF Profile」\n建好 WLAN 同 Policy Profile 之後，如果唔將 `wlan -> policy` 映射入 Policy Tag **並且將該 Policy Tag 派發畀 AP**，AP 係完全唔會廣播嗰個 SSID！',
    gotcha:
      'C9800 排錯黃金指令：`show ap tag summary` 同 `show ap name <AP> tag detail`！每次見到「AP 已 Join 但冇 SSID」，第一秒就查 Policy Tag！',
  },

  {
    id: 'wifi-02',
    code: 'TT-WIFI-02',
    domain: 'Wireless',
    difficulty: 'Core',
    title: 'FlexConnect Local Switching — Client 連到 Wi-Fi 但永遠攞唔到 IP（IP_LEARN）',
    tags: ['C9800 WLC', 'FlexConnect', 'Local Switching', 'Switch Trunk'],
    symptom:
      '分行用 Catalyst 9800 FlexConnect Local Switching（AP 管理係 VLAN 10，員工 Wi-Fi 係 VLAN 20）。員工連到 `CORP-WIFI` 並通過 802.1X 認證，但永遠卡喺 `IP_LEARN` 攞唔到 DHCP IP！',
    topology: {
      nodes: [
        { id: 'CLI', label: 'Laptop', sub: 'VLAN 20 (No IP)', x: 65, y: 78, kind: 'server', alert: true },
        { id: 'AP', label: 'Flex AP', sub: 'Mgmt V10 / Data V20', x: 215, y: 78, kind: 'router', alert: true },
        { id: 'SW', label: 'Access SW', sub: 'Gi1/0/12', x: 375, y: 78, kind: 'router', alert: true },
        { id: 'WLC', label: 'HQ C9800', sub: 'WAN CAPWAP', x: 525, y: 78, kind: 'server' },
      ],
      links: [
        { from: 'CLI', to: 'AP', label: '802.1X OK' },
        { from: 'AP', to: 'SW', label: 'VLAN 20 Dropped!', fault: true },
        { from: 'SW', to: 'WLC', label: 'CAPWAP Ctrl Only' },
      ],
    },
    terminals: [
      {
        device: 'C9800-WLC',
        command: 'show wireless client summary & show running-config | s wireless profile policy',
        clueLines: [4, 8, 9, 10],
        output: `C9800#show wireless client summary
MAC Address    AP Name        Type  ID  State      Protocol  Method
----------------------------------------------------------------------
0050.56aa.1122 AP-BR-01       WLAN  1   IP_LEARN   11ax(5)   Dot1x

C9800#show running-config | section wireless profile policy BR-FLEX-POLICY
wireless profile policy BR-FLEX-POLICY
 no central switching
 no central dhcp
 vlan 20
 no shutdown`,
      },
      {
        device: 'Branch-SW',
        command: 'show running-config interface Gi1/0/12',
        clueLines: [3, 4],
        output: `Branch-SW#show running-config interface GigabitEthernet1/0/12
interface GigabitEthernet1/0/12
 description Link-to-AP-BR-01
 switchport access vlan 10
 switchport mode access
 spanning-tree portfast`,
      },
    ],
    hints: [
      'Policy Profile 設咗 `no central switching` 同 `no central dhcp`，代表 Client 嘅 VLAN 20 流量會由 AP **直接喺本地加上 802.1Q Tag 20 送去 Switch**，唔會封裝入 CAPWAP！',
      '再睇下 Branch-SW 接住部 AP 嘅介面 `Gi1/0/12` 係咩 switchport mode！',
    ],
    options: [
      {
        id: 'a',
        text: 'Policy Profile 應該開啟 `central dhcp` 先可以幫 FlexConnect Local Switching 派 IP',
        whyWrong: 'Local Switching 嘅分行用戶通常係用本地 VLAN 20 嘅 DHCP Server/Relay；而且就算開咗 `central dhcp`，後續所有 VLAN 20 數據依然過唔到 Access Port！',
      },
      {
        id: 'b',
        text: 'FlexConnect Local Switching 會由 AP 直接打上 802.1Q VLAN 20 Tag 傳出本地交換器，但 `Branch-SW Gi1/0/12` 配咗 `switchport mode access`（只收 Untagged VLAN 10），導致所有 Tagged VLAN 20 DHCP 封包被 Switch 靜默丟棄！必須改為 Trunk（Native VLAN 10，允許 VLAN 10,20）',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'AP 嘅 Site Tag 缺少 `no local-site`，導致 AP 無法發送 DHCP Discover',
        whyWrong: 'FlexConnect 正正就需要 `no local-site`（即啟用 FlexConnect），而 AP 已經行緊 FlexConnect 並完成 802.1X 認證，問題係底層 Switch Port 冇 Trunk。',
      },
      {
        id: 'd',
        text: '需要喺 `Branch-SW Gi1/0/12` 啟用 `ip dhcp snooping trust` 先可以過 DHCP',
        whyWrong: 'DHCP Snooping 係用來放行 DHCP Server 回傳嘅 Offer/ACK，唔係用來令 Access Port 接受 Tagged VLAN 20 封包。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 將連接 FlexConnect AP 嘅 Switchport 改為 Trunk（Native VLAN = AP Management VLAN 10）：
Branch-SW(config)# interface GigabitEthernet1/0/12
Branch-SW(config-if)# switchport trunk native vlan 10
Branch-SW(config-if)# switchport trunk allowed vlan 10,20
Branch-SW(config-if)# switchport mode trunk
Branch-SW(config-if)# spanning-tree portfast trunk`,
    verificationCmd: 'C9800# show wireless client summary  ! 確認 Client State 由 IP_LEARN 轉為 RUN 並取得 VLAN 20 IP',
    explanation:
      '喺 **Central Switching (Local Mode)**，所有用戶流量都包喺 CAPWAP 隧道內用 AP 管理 IP 傳去 WLC，所以 Switchport 可以用普通 `access vlan 10`。\n但轉用 **FlexConnect Local Switching (`no central switching`)** 後，AP 自己就係一台 L2 交換器：AP 管理流量走 **Untagged Native VLAN (VLAN 10)**，而用戶 SSID 流量會由 AP 打上 **802.1Q Tag (VLAN 20)** 落地！如果接 AP 嘅 Switchport 仲係 `mode access`，Switch 會直接丟棄所有 Tagged VLAN 20 封包（包括 DHCP Discover），導致 Client 永遠卡死 `IP_LEARN`！',
    gotcha:
      '記住鐵律：**FlexConnect Local Switching = AP Switchport 必配 Trunk + Native VLAN (AP Mgmt) + Allowed User VLANs**，仲記得喺 C9800 Flex Profile 內同步做好 Native VLAN 同 VLAN Mapping！',
  },

  {
    id: 'wifi-03',
    code: 'TT-WIFI-03',
    domain: 'Wireless',
    difficulty: 'Deep',
    title: '新裝 AP 永遠 Join 唔到 Catalyst 9800（CAPWAP Join 被拒：Country Code / Regulatory Domain）',
    tags: ['C9800 WLC', 'CAPWAP', 'Regulatory Domain', 'Country Code'],
    symptom:
      '香港新開辦公室買咗批新 Cisco C9120AXI-H AP（`-H` 代表香港/亞太區 Regulatory Domain）。AP 攞到 IP、Ping 通 WLC、DHCP Option 43 亦指啱 WLC IP，但 `show ap summary` 永遠見唔到佢哋！',
    topology: {
      nodes: [
        { id: 'AP', label: 'C9120AXI-H', sub: 'Domain: -H (HK)', x: 135, y: 78, kind: 'router', alert: true },
        { id: 'WLC', label: 'C9800 WLC', sub: 'Country: US only!', x: 445, y: 78, kind: 'server', alert: true },
      ],
      links: [
        { from: 'AP', to: 'WLC', label: 'CAPWAP Join Rejected (Country Mismatch)', fault: true },
      ],
    },
    terminals: [
      {
        device: 'C9800-WLC',
        command: 'show wireless stats ap join summary & show wireless country configured',
        clueLines: [4, 5, 10, 11],
        output: `C9800#show wireless stats ap join summary
AP Name        Ethernet MAC    Status      Last Failure Reason
----------------------------------------------------------------------------
AP-HK-NEW01    cc11.2233.4455  Not Joined  Invalid country code / Reg domain

C9800#show wireless country configured
Configured Country.............................: US  - United States
  802.11a Regulatory Domain....................: -B
  802.11b/g Regulatory Domain..................: -B`,
      },
      {
        device: 'C9800 (AP Join Profile)',
        command: 'show ap join stats detail cc11.2233.4455 | include Disconnect|Country',
        clueLines: [2, 3],
        output: `C9800#show ap join stats detail cc11.2233.4455 | include Disconnect|Country
  Last AP disconnect reason                    : Regulatory domain mismatch (AP -H not in WLC country list)
  AP Country code                              : HK`,
      },
    ],
    hints: [
      '睇 `show wireless stats ap join summary` 嘅 `Last Failure Reason`：`Invalid country code / Reg domain`！',
      '新 AP 係 `-H`（香港 HK），但 WLC `show wireless country configured` 只得 `US` (`-B`)！點樣喺 Catalyst 9800 加入 `HK`？',
    ],
    options: [
      {
        id: 'a',
        text: 'DHCP Option 43 嘅 Hex 格式少咗 `f104` 前綴，所以 AP 搵唔到 WLC',
        whyWrong: '如果 Option 43 錯，WLC 根本收唔到呢部 AP 嘅 Join Request，更加唔會喺 `show wireless stats ap join summary` 記低佢嘅 MAC 同斷線原因！',
      },
      {
        id: 'b',
        text: 'WLC 只啟用咗美國 (`US` / `-B`) Country Code，唔包含香港 (`HK` / `-H`)！必須喺 C9800 設定 `ap country HK`（注意：需先暫時 shut 802.11a/b network 或於 Global 加入支援多國碼），AP 先會通過 CAPWAP Join 檢查',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'WLC 欠缺 `wireless management interface` 憑證，導致 DTLS 握手失敗',
        whyWrong: 'DTLS 已經通過先會去到 CAPWAP Join Request 階段檢查 Country Code！',
      },
      {
        id: 'd',
        text: '只要喺 AP CLI 打 `capwap ap country US` 就可以強行將 `-H` 硬件改成 `-B`',
        whyWrong: 'Cisco AP 嘅 Regulatory Domain (`-H`, `-B`, `-E` 等) 係燒死喺硬件射頻法規入面，絕對唔可以靠 CLI 亂改成唔同區域硬件碼！',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 喺 Catalyst 9800 加入香港 (HK) 國家碼（可與 US 並存支援跨國多區部署）：
C9800(config)# ap dot11 5ghz shutdown
C9800(config)# ap dot11 24ghz shutdown
C9800(config)# wireless country HK
C9800(config)# no ap dot11 5ghz shutdown
C9800(config)# no ap dot11 24ghz shutdown`,
    verificationCmd: 'C9800# show wireless country configured  &  show ap summary  ! 確認 AP-HK-NEW01 成功 Registered',
    explanation:
      '喺 Catalyst 9800 上，AP 通過 DTLS 握手發出 CAPWAP Join Request 時，WLC 會嚴格核對 AP 硬件內置嘅 **Regulatory Domain**（例如香港/新加坡常用 `-H` 或 `-S`）有冇匹配 WLC 上 `wireless country` 清單入面嘅國家碼。跨國企業總部 WLC 通常預設只得 `US` (`-B`)，所以香港新 AP 一插上去就會被 WLC 以 `Regulatory domain mismatch` 即刻踢走！記得更改 `wireless country` 時（視版本而定）要配合 shut/no shut dot11 射頻或喺 Site 內指派正確國碼。',
    gotcha:
      '查 AP 點解 Join 唔到 C9800，唔使盲目開 debug，第一時間打：`show wireless stats ap join summary` 同 `show ap join stats detail <AP-MAC>`，WLC 會直接話你知死喺 Discovery、DTLS、Country Code 定 Image Download！',
  },

  {
    id: 'wifi-04',
    code: 'TT-WIFI-04',
    domain: 'Wireless',
    difficulty: 'Core',
    title: '辦公室行路講 Teams / VoIP 每次轉 AP 必斷聲 3 秒！（802.1X 漫遊欠缺 802.11r FT）',
    tags: ['C9800 WLC', 'Roaming', '802.11r', 'Fast Transition', '802.1X'],
    symptom:
      '辦公室 Wi-Fi 用 WPA2-Enterprise (802.1X + Cisco ISE)。員工喺走廊一邊行一邊講 Teams / VoIP，每次手機由 AP-1 漫遊去 AP-2 都會窒機斷聲 3-4 秒！檢查 WLC Client 詳情搵出原因。',
    topology: {
      nodes: [
        { id: 'PH', label: 'iPhone / Teams', sub: 'Roaming AP1 -> AP2', x: 90, y: 78, kind: 'server', alert: true },
        { id: 'AP1', label: 'AP-1', sub: 'Ch 36', x: 250, y: 38, kind: 'router' },
        { id: 'AP2', label: 'AP-2', sub: 'Ch 44', x: 250, y: 120, kind: 'router', alert: true },
        { id: 'ISE', label: 'Cisco ISE', sub: 'Full EAP Round-Trip!', x: 470, y: 78, kind: 'server', alert: true },
      ],
      links: [
        { from: 'PH', to: 'AP1', label: 'Old AP' },
        { from: 'PH', to: 'AP2', label: 'Re-Assoc (No FT!)', fault: true },
        { from: 'AP2', to: 'ISE', label: 'Full 802.1X Auth ~3s', fault: true },
      ],
    },
    terminals: [
      {
        device: 'C9800-WLC',
        command: 'show wlan name CORP-WIFI | include Fast Transition|AKM|FT',
        clueLines: [3, 4, 5],
        output: `C9800#show wlan name CORP-WIFI | include Fast Transition|AKM|FT|802.1x
  802.1x                                         : Enabled
  FT Support                                     : Disabled
  FT Reassociation Timeout (secs)                : 20
  FT Over-The-DS mode                            : Disabled
  FT Adaptive                                    : Disabled`,
      },
      {
        device: 'C9800 (Client Trace)',
        command: 'show wireless client mac-address 4455.6677.8899 detail | i Roam|AKM|FT',
        clueLines: [2, 3],
        output: `C9800#show wireless client mac-address 4455.6677.8899 detail | include Roam|AKM|FT
  AKM                                            : Dot1x (Full EAP on every roam)
  Fast Transition                                : Disabled`,
      },
    ],
    hints: [
      '每次漫遊去新 AP 都要重跑一次完整 802.1X EAP-TLS/PEAP 認證（經過 WAN 去 ISE 來回十幾個封包），語音封包點頂得住幾百 ms 至幾秒嘅中斷？',
      '睇 `show wlan name CORP-WIFI`：`FT Support: Disabled`、`FT Adaptive: Disabled`！點解現代企業環境特別推薦 **Adaptive 802.11r (FT)**？',
    ],
    options: [
      {
        id: 'a',
        text: '應該將 AP 1 同 AP 2 設成同一個 5GHz Channel 36，Client 漫遊就唔使切換頻道',
        whyWrong: '千祈唔好！相鄰 AP 同頻會造成嚴重 Co-Channel Interference (CCI)，令通話質素更加崩潰。',
      },
      {
        id: 'b',
        text: 'WLAN 關閉咗 802.11r Fast Transition (FT)，導致每次轉 AP 都要重做完整 802.1X RADIUS 認證（耗時數秒）！開啟 `security ft` + `security ft adaptive`（配合 802.11k/v）可令漫遊認證縮短至 < 50ms，同時兼容唔支援 11r 嘅舊裝置',
        whyWrong: '',
      },
      {
        id: 'c',
        text: '必須關閉 802.1X 改用 WPA2-PSK 先可以做到無縫語音漫遊',
        whyWrong: '企業網無需犧牲 802.1X 安全性；啟用 802.11r (FT) 或 OKC 就可以喺 802.1X 下實現毫秒級無縫漫遊。',
      },
      {
        id: 'd',
        text: '只係因為 `FT Reassociation Timeout` 係 20 秒太長，改成 1 秒就解決',
        whyWrong: 'FT 根本係 Disabled，調 Timeout 完全無效。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `C9800(config)# wlan CORP-WIFI 1 CORP-WIFI
C9800(config-wlan)# shutdown
! 企業最佳實踐：Adaptive FT（支援 iOS/macOS/Windows/Android 11r 快速漫遊，又不影響唔識 11r 嘅舊設備）
C9800(config-wlan)# security ft adaptive
! 順手開埋 802.11k (Neighbor List) + 802.11v (BSS Transition) 幫 Client 更聰明揀 AP：
C9800(config-wlan)# assisted-roaming neighbor-list
C9800(config-wlan)# bss-transition
C9800(config-wlan)# no shutdown`,
    verificationCmd: 'C9800# show wireless client mac-address <MAC> detail | include AKM|Fast Transition  ! 應見 FT-Dot1x / Enabled',
    explanation:
      '喺標準 802.1X WLAN 下，如果冇開 Fast Roaming，Client 轉去新 AP 時會觸發完整嘅 **EAP 4-way + RADIUS 往返**，語音要求漫遊延遲 `< 150ms` 必然爆音或斷線！開啟 **802.11r Fast BSS Transition (FT)** 後，WLC 預先派發 PMK-R1 金鑰，漫遊握手縮短到 ~20-50ms。另外記住：**`security ft adaptive`** 係 Cisco + Apple/Microsoft 合作嘅黃金設定，唔會令唔支援 11r 嘅舊 Windows 網卡連唔上線！',
    gotcha:
      '改 WLAN Security 參數（包括 `security ft`）時，C9800 要求先 `shutdown` 該 WLAN 改完再 `no shutdown`！實戰切忌直接用硬性 `security ft` 唔開 `adaptive`，以免現場舊筆電集體斷網。',
  },

  // ======================== QoS (4) ========================
  {
    id: 'qos-01',
    code: 'TT-QOS-01',
    domain: 'QoS',
    difficulty: 'Trap',
    title: 'WAN 出口設好 LLQ priority 保護語音，但備份一跑 VoIP 依然窒到爆！（欠缺 Parent Shaper）',
    tags: ['QoS', 'HQoS', 'Shape Average', 'LLQ', 'Sub-Rate Ethernet'],
    symptom:
      '公司買咗一條 100Mbps 電訊商以太網專線，駁落 Router 嘅 1Gbps `GigabitEthernet0/0`。工程師已經喺 `Gi0/0` 掛好 `service-policy output VOICE_QOS`（入面有 `priority percent 30`）。但每次有人做大檔案備份，語音依然嚴重斷續，而且 `show policy-map interface Gi0/0` 竟然顯示 **0 drops**！',
    topology: {
      nodes: [
        { id: 'LAN', label: 'VoIP + Backup', sub: '1G LAN', x: 75, y: 78, kind: 'server' },
        { id: 'R1', label: 'R1 Edge', sub: 'Gi0/0 (1Gbps)', x: 265, y: 78, kind: 'router', alert: true },
        { id: 'ISP', label: 'ISP PE', sub: '100Mbps Policer!', x: 490, y: 78, kind: 'cloud', alert: true },
      ],
      links: [
        { from: 'LAN', to: 'R1', label: '300Mbps Burst' },
        { from: 'R1', to: 'ISP', label: 'ISP blindly drops >100M!', fault: true },
      ],
    },
    terminals: [
      {
        device: 'R1',
        command: 'show running-config interface Gi0/0 & show policy-map interface Gi0/0',
        clueLines: [4, 11, 14],
        output: `R1#show running-config interface GigabitEthernet0/0
interface GigabitEthernet0/0
 bandwidth 100000
 ip address 203.0.113.2 255.255.255.252
 service-policy output VOICE_QOS

R1#show policy-map interface GigabitEthernet0/0
 GigabitEthernet0/0
  Service-policy output: VOICE_QOS
    Class-map: VOICE (match-any)
      14210 packets, 2842000 bytes
      Queueing: Strict Priority, Output Queue: 0/0 (drops/taildrops)
    Class-map: class-default (match-any)
      982400 packets, 1410290000 bytes
      Queueing: Output Queue: 0/0 (drops/taildrops)   <-- 0 drops on R1!`,
      },
    ],
    hints: [
      '點解大檔案衝緊 300Mbps 出去，但 R1 嘅 `class-default` 竟然係 **0 drops**？',
      '實體介面 `Gi0/0` 嘅速率係 **1000Mbps**！就算你打咗 `bandwidth 100000`（只影響 IGP Metric 同百分比參考，唔會限速！），1G 網卡嘅 TX-Ring 根本冇塞車，LLQ/CBWFQ 根本冇啟動過！結果 300Mbps 一股腦衝去 ISP，被 ISP 喺 100Mbps 盲目亂斬（連 VoIP 一齊斬）！',
    ],
    options: [
      {
        id: 'a',
        text: '應該將 `priority percent 30` 改成 `priority 30000`，因為百分比模式唔識跟 `bandwidth 100000` 計數',
        whyWrong: '改絕對值一樣冇用——只要實體 1G 網卡冇塞車（TX-Ring 未滿），扁平嘅 CBWFQ/LLQ 排隊機制根本唔會觸發！',
      },
      {
        id: 'b',
        text: 'Sub-rate Ethernet (1G 介面行 100M 電路) 必須用 **HQoS (Hierarchical QoS)**：外層 Parent Policy 用 `shape average 100000000` 人為製造 100M 樽頸，內層掛 Child Policy (`VOICE_QOS`) 啟動 LLQ 優先保護語音，避免流量衝到 ISP 被盲目 Police 亂斬',
        whyWrong: '',
      },
      {
        id: 'c',
        text: '將 `Gi0/0` 強制改成 `speed 100` 同 `duplex full` 係電訊商專線最佳做法',
        whyWrong: '現代 ISP 光口/1G 交接（例如 SFP 1000BASE-LX）通常唔支援降速 100M，而且若電路係 200M/300M/500M 根本冇對應實體速率，標準解法永遠係 HQoS Shaper！',
      },
      {
        id: 'd',
        text: '欠缺喺 `class-default` 加 `random-detect` (WRED)，所以語音被尾丟棄',
        whyWrong: 'WRED 只喺介面發生排隊擁塞時先起作用；R1 依家連 1 個排隊封包都冇，加 WRED 完全無效。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 建立 HQoS Parent Shaper（設為合約頻寬 ~95-100%，如 98Mbps 留緩衝空間）：
R1(config)# policy-map PARENT_100M_SHAPE
R1(config-pmap)# class class-default
R1(config-pmap-c)# shape average 98000000
R1(config-pmap-c)# service-policy VOICE_QOS

R1(config)# interface GigabitEthernet0/0
R1(config-if)# no service-policy output VOICE_QOS
R1(config-if)# service-policy output PARENT_100M_SHAPE`,
    verificationCmd: 'R1# show policy-map interface Gi0/0  ! 備份時應見到 Parent shape 啟動、class-default drops 增加，而 VOICE 維持 0 drops！',
    explanation:
      '呢個係企業網實戰排第一名嘅 QoS 伏位！CBWFQ 同 LLQ 屬於 **Congestion Management（擁塞管理）**，只有當底層發送佇列（TX-Ring）塞滿時先會介入排隊。當 1Gbps 實體介面只買咗 100Mbps 電路，`bandwidth 100000` 並唔會真正限速——R1 會以 1Gbps 線速將封包全數倒出去，自己顯示 `0 drops`，但 ISP 端一過 100Mbps 就用無差別 Policer 連 VoIP 一齊斬！用 **HQoS（Parent `shape average` + Child `VOICE_QOS`）** 將樽頸拉返入自己 Router 控制，LLQ 先會真正生效。',
    gotcha:
      '記實：**1G Port 買 Sub-rate 電路（50M/100M/300M）＝ 必配 HQoS Parent Shaper**！另外 `bandwidth` 指令唔會限速，只影響路由 Metric 同百分比計算。',
  },

  {
    id: 'qos-02',
    code: 'TT-QOS-02',
    domain: 'QoS',
    difficulty: 'Core',
    title: 'QoS Class-Map 配好晒，點解 100% 流量全部跌晒入 class-default？（match-all 伏位）',
    tags: ['QoS', 'MQC', 'match-all', 'match-any', 'DSCP'],
    symptom:
      '工程師想將 VoIP 語音 (`DSCP EF`) 同語音信令 (`DSCP CS3 / AF31`) 歸入同一個 `VOICE_TRAFFIC` Class 做優先轉發。設定推上去之後，查 `show policy-map interface` 竟然顯示 `VOICE_TRAFFIC` **0 packets matched**！',
    topology: {
      nodes: [
        { id: 'PH', label: 'IP Phone', sub: 'EF (46) + CS3 (24)', x: 115, y: 78, kind: 'server' },
        { id: 'R1', label: 'R1 Router', sub: 'MQC Policy', x: 320, y: 78, kind: 'router', alert: true },
        { id: 'WAN', label: 'WAN', sub: 'All in class-default!', x: 500, y: 78, kind: 'cloud', alert: true },
      ],
      links: [
        { from: 'PH', to: 'R1', label: 'Tagged EF & CS3' },
        { from: 'R1', to: 'WAN', label: '0 matched in VOICE_TRAFFIC', fault: true },
      ],
    },
    terminals: [
      {
        device: 'R1',
        command: 'show running-config | section class-map|policy-map',
        clueLines: [2, 3, 4, 5],
        output: `R1#show running-config | section class-map|policy-map
class-map match-all VOICE_TRAFFIC
 match ip dscp ef
 match ip dscp cs3
 match ip dscp af31
!
policy-map WAN_OUT
 class VOICE_TRAFFIC
  priority percent 25
 class class-default
  fair-queue`,
      },
      {
        device: 'R1',
        command: 'show policy-map interface Gi0/0 | include Class-map|packets',
        clueLines: [3, 5],
        output: `R1#show policy-map interface Gi0/0 | include Class-map|packets
    Class-map: VOICE_TRAFFIC (match-all)
      0 packets, 0 bytes
    Class-map: class-default (match-any)
      458120 packets, 312900412 bytes`,
      },
    ],
    hints: [
      '睇清楚 `class-map` 第一行預設或者寫死咗邊個關鍵字：`match-all`！',
      '一個單一 IP 封包嘅 DSCP 欄位可唔可以**同時**等於 `ef` **而且** 等於 `cs3` **而且** 等於 `af31`？',
    ],
    options: [
      {
        id: 'a',
        text: '應該用 `match dscp` 而唔係 `match ip dscp`，因為 `match ip dscp` 只匹配 IPv6',
        whyWrong: '剛好相反！`match ip dscp` 係匹配 IPv4（`match dscp` 先同時匹配 IPv4+IPv6）；唔係唔 match 嘅主因。',
      },
      {
        id: 'b',
        text: '`class-map` 預設係 `match-all`（邏輯 AND），一個封包永遠唔可能同時具備 EF、CS3 同 AF31 三個互斥嘅 DSCP 值！應改為 `class-map match-any VOICE_TRAFFIC`（或者單行寫 `match dscp ef cs3 af31`）',
        whyWrong: '',
      },
      {
        id: 'c',
        text: '`priority percent 25` 唔可以同 `class-default` 嘅 `fair-queue` 一齊用',
        whyWrong: 'LLQ `priority` 配合 `class-default` 嘅 `fair-queue` 係標準常見組合，完全合法。',
      },
      {
        id: 'd',
        text: '必須先喺介面打 `mls qos` 先會開始計算 MQC 封包數',
        whyWrong: 'IOS-XE 路由器並無 `mls qos`（嗰個係舊 Catalyst 3750 交換器指令），`class-default` 明明已經計緊 458120 packets。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 刪除舊 class-map 並改用 match-any（邏輯 OR），或者實務上建議把語音 EF 同信令 CS3 分開兩個 class！
R1(config)# no class-map match-all VOICE_TRAFFIC
R1(config)# class-map match-any VOICE_TRAFFIC
R1(config-cmap)# match dscp ef cs3 af31`,
    verificationCmd: 'R1# show policy-map interface Gi0/0  ! 確認 VOICE_TRAFFIC 開始正常遞增封包數',
    explanation:
      '喺 Cisco MQC 入面，如果你打 `class-map NAME` 而冇寫 `match-any`，IOS 預設就係 **`match-all`（邏輯 AND）**！多行 `match dscp ef`、`match dscp cs3` 寫喺 `match-all` 下面代表「呢個封包要同時係 EF 又係 CS3」，數學上永遠係 False → 100% 封包跌落 `class-default`！（順帶一提：單行寫 `match dscp ef cs3 af31` 喺同一行內屬 OR 關係，但如果加多行 `match protocol rtp` 就必須係 `match-any`。）',
    gotcha:
      'CCIE Lab / 實戰極高頻手誤：打 `class-map` 唔記得寫 `match-any`！另外順便提一提設計原則：**EF (RTP 語音) 放 `priority`，CS3/AF31 (SIP 信令) 最好另開一個 `bandwidth` class**，唔好將信令混入 LLQ 搶語音低延遲通道。',
  },

  {
    id: 'qos-03',
    code: 'TT-QOS-03',
    domain: 'QoS',
    difficulty: 'Deep',
    title: 'DMVPN / IPsec 出口 QoS 無法識別內層語音 ACL（欠缺 qos pre-classify！）',
    tags: ['QoS', 'DMVPN', 'IPsec', 'qos pre-classify'],
    symptom:
      '總部去分行行 DMVPN over IPsec。工程師喺實體出口介面 `Gi0/0` 掛咗 QoS Policy，用 ACL 匹配內網語音伺服器 `10.10.50.0/24` 嘅 RTP 流量做優先轉發。但 `show policy-map interface Gi0/0` 顯示 `VOICE_ACL` 永遠係 **0 packets**！',
    topology: {
      nodes: [
        { id: 'PBX', label: 'VoIP PBX', sub: '10.10.50.10', x: 75, y: 78, kind: 'server' },
        { id: 'R1', label: 'R1 Hub', sub: 'Tu0 IPsec -> Gi0/0', x: 280, y: 78, kind: 'router', alert: true },
        { id: 'BR', label: 'Spoke WAN', sub: 'ESP Encrypted', x: 495, y: 78, kind: 'cloud' },
      ],
      links: [
        { from: 'PBX', to: 'R1', label: 'Inner IP 10.10.50.10' },
        { from: 'R1', to: 'BR', label: 'Gi0/0 sees ESP only! (0 match)', fault: true },
      ],
    },
    terminals: [
      {
        device: 'R1',
        command: 'show running-config interface Tunnel0 & class-map VOICE_ACL',
        clueLines: [5, 6, 12, 13],
        output: `R1#show running-config interface Tunnel0
interface Tunnel0
 ip address 172.16.0.1 255.255.255.0
 tunnel source GigabitEthernet0/0
 tunnel mode gre multipoint
 tunnel protection ipsec profile DMVPN_PROF

R1#show running-config | section class-map|ip access-list extended VOICE_ACL
class-map match-any VOICE_ACL
 match access-group name VOICE_ACL
ip access-list extended VOICE_ACL
 permit udp 10.10.50.0 0.0.0.255 any range 16384 32767`,
      },
      {
        device: 'R1',
        command: 'show policy-map interface Gi0/0 | include Class-map|packets',
        clueLines: [3],
        output: `R1#show policy-map interface Gi0/0 | include Class-map|packets
    Class-map: VOICE_ACL (match-any)
      0 packets, 0 bytes
    Class-map: class-default (match-any)
      841200 packets, 712041120 bytes`,
      },
    ],
    hints: [
      '封包順序係點？封包先經過 `Tunnel0` 做 GRE + IPsec 加密，**之後**先去到實體介面 `Gi0/0` 執行 Outbound QoS！',
      '去到 `Gi0/0` 嗰刻，原本嘅 `10.10.50.10` 同 `UDP 16384-32767` 早已被加密成 ESP Payload，外層只剩公網 IP 同 Protocol 50 (ESP)！邊條指令會叫 Router 喺加密前先偷睇並記低內層 Header？',
    ],
    options: [
      {
        id: 'a',
        text: '應該將 `service-policy output` 直接掛喺 `Tunnel0` 介面，而唔係實體介面 `Gi0/0`',
        whyWrong: 'Tunnel0 係邏輯虛擬介面，本身唔識控制實體 WAN 鏈路擁塞（除非配 QoS for DMVPN Per-Tunnel QoS 配合實體出口）；而且題目嘅根因係加密後遺失內層 L3/L4 資訊。',
      },
      {
        id: 'b',
        text: '封包喺離開實體介面 `Gi0/0` 前已經被 GRE + IPsec 加密，外層只見公網 IP 同 ESP，令 ACL 永遠配對唔到內網 IP/UDP Port！必須喺 `Tunnel0` 啟用 `qos pre-classify`，讓 IOS 喺加密前先暫存內層 Header 供出口 QoS 分類',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'IPsec 會清零外層 ToS/DSCP 欄位，所以所有封包無法分類',
        whyWrong: 'Cisco IOS GRE + IPsec 預設會自動將內層 IP ToS/DSCP 複製到外層 Header（ToS Byte Preservation）；真正喺加密後消失嘅係內層 IP 地址同 TCP/UDP Port（ACL / NBAR 用唔到）！',
      },
      {
        id: 'd',
        text: '改用 `match protocol rtp` (NBAR) 就可以唔使 `qos pre-classify` 穿透 IPsec',
        whyWrong: 'NBAR 要睇 L4/L7 Payload，加密成 ESP 後 NBAR 一樣完全睇唔到，一樣必須開 `qos pre-classify`！',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `R1(config)# interface Tunnel0
R1(config-if)# qos pre-classify
! （如果係用舊式 Crypto Map，則寫喺 crypto map <NAME> <SEQ> 下面）`,
    verificationCmd: 'R1# show policy-map interface Gi0/0  ! 確認 VOICE_ACL 開始正常匹配封包',
    explanation:
      'IOS 封包處理順序係：**Routing → GRE/IPsec 加密封裝 → 實體介面 Outbound QoS**。\n- 如果你嘅 QoS 只靠 **DSCP** 分類：其實**唔需要** `qos pre-classify`，因為 IOS 預設會將內層 DSCP Copy 去外層 Header！\n- 但只要你嘅 QoS Class-Map 用咗 **內網 IP ACL、TCP/UDP Port 或 NBAR**，加密後呢啲資訊全部被封入 ESP Payload！喺 `Tunnel0` 開咗 **`qos pre-classify`** 後，IOS 會喺加密前喺記憶體複製一份內層 Header 參考畀實體介面 QoS 使用。',
    gotcha:
      'CCIE 經典辨析：只 Match DSCP 需唔需要 `qos pre-classify`？**唔需要**（DSCP 預設已複製到外層）。Match 內層 IP / Port / NBAR 需唔需要？**必須要！**',
  },

  {
    id: 'qos-04',
    code: 'TT-QOS-04',
    domain: 'QoS',
    difficulty: 'Deep',
    title: 'Inbound Policer 限速 50Mbps，點解單條 TCP 傳檔只去到 8Mbps 就狂丟包？（Bc Burst 太細）',
    tags: ['QoS', 'Policer', 'Bc Burst', 'TCP Microburst', 'CIR'],
    symptom:
      '邊界 Router 對客戶介面限速 50Mbps (`police 50000000`)。客戶投訴明明合約有 50Mbps，但用 TCP 傳大檔案速度死活卡喺 8-12Mbps，而且 `show policy-map interface` 見到大量 `exceeded` 丟包！',
    topology: {
      nodes: [
        { id: 'CUST', label: 'Customer', sub: '1G Port · TCP Burst', x: 115, y: 78, kind: 'server' },
        { id: 'PE', label: 'PE Router', sub: 'police 50M bc 8000!', x: 335, y: 78, kind: 'router', alert: true },
        { id: 'CORE', label: 'WAN Core', sub: '50Mbps Contract', x: 515, y: 78, kind: 'cloud' },
      ],
      links: [
        { from: 'CUST', to: 'PE', label: 'TCP Drops -> Sawtooth 8Mbps!', fault: true },
        { from: 'PE', to: 'CORE', label: 'Underutilized' },
      ],
    },
    terminals: [
      {
        device: 'PE',
        command: 'show running-config policy-map CUST_50M & show policy-map interface Gi0/1',
        clueLines: [4, 11, 13, 14],
        output: `PE#show running-config policy-map CUST_50M
policy-map CUST_50M
 class class-default
  police cir 50000000 bc 8000
   conform-action transmit
   exceed-action drop

PE#show policy-map interface GigabitEthernet0/1
  Service-policy input: CUST_50M
    Class-map: class-default (match-any)
      police:
          cir 50000000 bps, bc 8000 bytes
        conformed 41200 packets, 58120000 bytes; actions: transmit
        exceeded 6890 packets, 10335000 bytes; actions: drop
        conformed 9420000 bps, exceeded 1680000 bps`,
      },
    ],
    hints: [
      '睇清楚 `police cir 50000000 bc 8000` 嘅 **`bc 8000` (bytes)**！8000 bytes 只夠容納大約 **5 個 1500-byte TCP 封包**！',
      '客戶係用 1Gbps 網卡傳 TCP（瞬時 Microburst 隨時連續發幾十個 1500-byte 封包）。當 Token Bucket 只有 8KB，第 6 個封包即刻被 `exceed-action drop` 斬掉 → 觸發 TCP Congestion Avoidance 砍半 cwnd → 吞吐量永遠上唔到 50Mbps！',
    ],
    options: [
      {
        id: 'a',
        text: 'Policer 唔可以用喺 `input` 方向，必須改掛去 `output` 方向',
        whyWrong: 'Policing 喺 Input 同 Output 方向都完全支援（Shaping 先至只支援 Output 方向）。',
      },
      {
        id: 'b',
        text: 'Normal Burst (`bc 8000 bytes`) 設得極度過細（只容納約 5 個 MTU 封包），完全吸收唔到 1Gbps 介面上嘅 TCP Microburst，導致每輪 TCP 視窗剛放大就被 Policer 斬斷並砍半速度！按 Cisco 黃金公式 `Bc ≈ CIR(bps) / 8 × 1.5s`（或至少 `CIR / 8 × 0.1~0.25s`，如 ~1.5MB–9MB）調大 Bc（並可配 Be）即可跑到足 50Mbps',
        whyWrong: '',
      },
      {
        id: 'c',
        text: '應該將 `exceed-action drop` 改成 `exceed-action transmit`，TCP 就唔會跌速',
        whyWrong: '改 `exceed-action transmit` 即係完全唔限速，徹底違反 50Mbps 合約策略！',
      },
      {
        id: 'd',
        text: '`cir 50000000` 嘅單位係 kbps 而唔係 bps，所以設大咗一千倍',
        whyWrong: 'MQC `police cir` 單位係 **bps**（bits per second），50,000,000 bps 正確等於 50 Mbps。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 按 Cisco 實戰建議調大 Bc（例：50Mbps × 1.5s / 8 ≈ 9,375,000 bytes，或 200ms–500ms burst = 1,250,000–3,125,000 bytes）：
PE(config)# policy-map CUST_50M
PE(config-pmap)# class class-default
PE(config-pmap-c)# police cir 50000000 bc 3125000 be 3125000
PE(config-pmap-c-police)# conform-action transmit
PE(config-pmap-c-police)# exceed-action drop`,
    verificationCmd: 'PE# show policy-map interface Gi0/1  ! 重測 iPerf TCP，應能穩定跑到 ~48-50Mbps 且 conformed 接近 CIR',
    explanation:
      'Policer 唔會 Buffer 排隊（唔似 Shaper），超過 Token Bucket 嘅封包會即時丟棄。當高線速介面（1G/10G）用細 `Bc`（例如 8000 bytes）去 Police 較低 CIR（50Mbps）時，TCP 連續發出嘅一個小 Burst（10-30 個 1500B 封包）會喺幾十微秒內耗盡 Bucket 而觸發尾丟棄，令 TCP Global Synchronization / 持續砍半 cwnd，平均速度只剩合約 15-20%！實戰上必須合理配置 `Bc`（Cisco 官方建議單桶/雙桶 TCP 參考 `Bc = CIR / 8 * 1.5` 或至少 `100ms-500ms` 嘅 bytes）。',
    gotcha:
      '見到「平均流量遠低於 CIR，但 Policer 依然瘋狂 exceed drop + TCP 極慢」，100% 係 **`Bc` Burst 設得太細**！同時記得 `police` 單位係 **bps**，`bc` 單位係 **bytes**！',
  },

  // ======================== MPLS EXPANSION (+3) ========================
  {
    id: 'mpls-04',
    code: 'TT-MPLS-04',
    domain: 'MPLS',
    difficulty: 'Core',
    title: 'MPLS L3VPN — MP-BGP 全綠，但 PE2 VRF 路由表完全收唔到 PE1 路由（RT Filter 伏位）',
    tags: ['MPLS', 'L3VPN', 'Route-Target', 'bgp default route-target filter'],
    symptom:
      'PE1 同 PE2 之間嘅 MP-BGP VPNv4 Established。PE1 嘅 `VRF FIN` 成功學到 CE1 嘅 `10.88.0.0/24` 並發咗去 VPNv4。但去到 PE2，唔單止 `show ip route vrf FIN` 冇路，連 `show bgp vpnv4 unicast all` 都完全見唔到 `10.88.0.0/24`！',
    topology: {
      nodes: [
        { id: 'CE1', label: 'CE1', sub: '10.88.0.0/24', x: 65, y: 78, kind: 'router' },
        { id: 'PE1', label: 'PE1', sub: 'Export 65000:101', x: 215, y: 78, kind: 'router', alert: true },
        { id: 'PE2', label: 'PE2', sub: 'Import 65000:100!', x: 375, y: 78, kind: 'router', alert: true },
        { id: 'CE2', label: 'CE2', sub: 'No Route', x: 515, y: 78, kind: 'router' },
      ],
      links: [
        { from: 'CE1', to: 'PE1', label: 'VRF FIN' },
        { from: 'PE1', to: 'PE2', label: 'RT 65000:101 Dropped by PE2!', fault: true },
        { from: 'PE2', to: 'CE2', label: 'VRF FIN' },
      ],
    },
    terminals: [
      {
        device: 'PE1',
        command: 'show running-config vrf FIN & show bgp vpnv4 unicast vrf FIN 10.88.0.0/24',
        clueLines: [4, 5, 11],
        output: `PE1#show running-config vrf FIN
vrf definition FIN
 rd 65000:100
 address-family ipv4
  route-target export 65000:101
  route-target import 65000:100

PE1#show bgp vpnv4 unicast vrf FIN 10.88.0.0/24 | include Extended
      Extended Community: RT:65000:101`,
      },
      {
        device: 'PE2',
        command: 'show running-config vrf FIN & debug bgp vpnv4 unicast updates',
        clueLines: [5, 8],
        output: `PE2#show running-config vrf FIN
vrf definition FIN
 rd 65000:100
 address-family ipv4
  route-target export 65000:100
  route-target import 65000:100

PE2#debug bgp vpnv4 unicast updates
*BGP(4): 10.0.0.1 rcv UPDATE 65000:100:10.88.0.0/24 -- DENIED due to: extended community not supported;`,
      },
    ],
    hints: [
      '先睇點解連 PE2 嘅 `show bgp vpnv4 unicast all` 都見唔到條路？因為 IOS-XE PE 預設啟用 **`bgp default route-target filter`**，任何唔匹配本地 VRF `route-target import` 嘅 VPNv4 路由會喺收包時即刻丟棄以節省記憶體！',
      '再對比 PE1 嘅 `route-target export` (`65000:101`) 同 PE2 嘅 `route-target import` (`65000:100`)！',
    ],
    options: [
      {
        id: 'a',
        text: 'PE1 同 PE2 用咗相同嘅 Route Distinguisher (`rd 65000:100`)，必須改成唔同 RD 先會 import',
        whyWrong: 'RD 只係幫 prefix 喺 VPNv4 內變唯一（唔決定 import/export 政策），真正決定邊個 VRF 收路嘅係 Route-Target (RT)！',
      },
      {
        id: 'b',
        text: 'PE1 手誤將 `route-target export` 寫成 `65000:101`，而 PE2 只 `import 65000:100`！加上 PE2 預設啟用 Automatic Route-Target Filtering，直接喺 BGP 入口丟棄不匹配嘅 VPNv4 路由（`DENIED due to: extended community not supported`）',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'PE1 向 PE2 漏咗 `send-community extended` 喺 VPNv4 address-family 下面',
        whyWrong: 'Cisco IOS-XE 喺 `address-family vpnv4` 啟用鄰居時會**自動預設加入** `send-community extended`；而且 PE2 debug 明確話收到唔匹配嘅 Extended Community。',
      },
      {
        id: 'd',
        text: '喺 PE2 加上 `no bgp default route-target filter` 就可以令條路裝入 VRF FIN',
        whyWrong: '加 `no bgp default route-target filter` 只係令 PE2 肯留條路喺全局 VPNv4 表（Route Reflector 先需要咁做），唔會令 VRF FIN import 一條 RT 唔啱嘅路由！',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `PE1(config)# vrf definition FIN
PE1(config-vrf)# address-family ipv4
PE1(config-vrf-af)# no route-target export 65000:101
PE1(config-vrf-af)# route-target export 65000:100`,
    verificationCmd: 'PE2# show ip route vrf FIN 10.88.0.0  ! 確認即時出現 B 10.88.0.0/24',
    explanation:
      'MPLS L3VPN 新手同老手都成日睇漏嘅細節：\n1. **RD ≠ RT**：RD 唔控制路由導入；**Export RT 必須匹配對端 Import RT**。\n2. 喺 PE Router 上，IOS 預設啟用 **`bgp default route-target filter`**，即係如果收過黎嘅 VPNv4 路由帶住嘅 RT 冇任何本地 VRF import，PE 連 BGP Table 都唔會留低佢，直接 `DENIED`！（唯有 **VPNv4 Route Reflector** 先會自動關閉呢個 Filter，因為 RR 本身通常冇設客戶 VRF。）',
    gotcha:
      '見 `debug bgp vpnv4 unicast updates` 寫 `DENIED due to: extended community not supported`，唔係唔支援功能，而係**本地冇任何 VRF Import 呢個 RT**！',
  },

  {
    id: 'mpls-05',
    code: 'TT-MPLS-05',
    domain: 'MPLS',
    difficulty: 'Deep',
    title: 'MPLS Core 收到 LDP Hello (`xmit/recv`)，但 LDP Neighbor 永遠起唔到！',
    tags: ['MPLS', 'LDP', 'Transport Address', 'TCP 646'],
    symptom:
      '新開一條 Core Link 連通 P1 同 P2，兩邊介面已經加好 `mpls ip`，`show mpls ldp discovery` 亦見到互相收到 LDP UDP Hello，但 `show mpls ldp neighbor` 永遠係空嘅！',
    topology: {
      nodes: [
        { id: 'P1', label: 'P1', sub: 'LDP ID: 10.0.0.1', x: 145, y: 78, kind: 'router', alert: true },
        { id: 'P2', label: 'P2', sub: 'LDP ID: 192.168.255.2!', x: 435, y: 78, kind: 'router', alert: true },
      ],
      links: [
        { from: 'P1', to: 'P2', label: 'UDP 646 Hello OK · TCP 646 Unreachable!', fault: true },
      ],
    },
    terminals: [
      {
        device: 'P1',
        command: 'show mpls ldp discovery detail & show ip route 192.168.255.2',
        clueLines: [5, 6, 9, 10],
        output: `P1#show mpls ldp discovery detail
 Local LDP Identifier: 10.0.0.1:0
 Discovery Sources:
   Interfaces:
     GigabitEthernet0/0 (ldp): xmit/recv
       LDP Id: 192.168.255.2:0; no route to transport addr
         Transport IP addr: 192.168.255.2

P1#show ip route 192.168.255.2
% Network not in table`,
      },
      {
        device: 'P2',
        command: 'show running-config | include mpls ldp|Loopback',
        clueLines: [2, 3, 5],
        output: `P2#show running-config | include mpls ldp|Loopback|interface Lo
interface Loopback0
 ip address 10.0.0.2 255.255.255.255
interface Loopback99
 ip address 192.168.255.2 255.255.255.255
! (Loopback99 is NOT advertised in OSPF!)`,
      },
    ],
    hints: [
      'LDP 分兩個階段：1) **Discovery** 用直連 Multicast `224.0.0.2` UDP 646（所以即使冇路由都見到 `xmit/recv`）；2) **Session** 用 TCP 646 連去對方嘅 **Transport IP Address**！',
      '點解 P2 揀咗 `192.168.255.2` (Loopback99) 做 LDP Router-ID 同 Transport Address？而 P1 嘅路由表點解冇 `192.168.255.2`？',
    ],
    options: [
      {
        id: 'a',
        text: 'LDP 必須喺兩邊同時配 `mpls ldp autoconfig` 先會建立 TCP Session',
        whyWrong: '`mpls ldp autoconfig` 只係幫 OSPF 介面自動開 `mpls ip`；介面已經開咗 `mpls ip` 並收到 Hello。',
      },
      {
        id: 'b',
        text: 'P2 未鎖定 `mpls ldp router-id Loopback0 force`，自動揀咗最高 IP 嘅 `Loopback99` (`192.168.255.2`) 做 LDP Transport Address，但 Loopback99 冇宣告入 IGP！導致 P1 查唔到路由連去 TCP 646 (`no route to transport addr`)',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'P1 嘅 IP 地址細過 P2，所以 P1 無權主動發起 LDP TCP 連線',
        whyWrong: '雖然 LDP 係由 Transport IP 較大嗰邊主動發起 TCP SYN，但重點係 P1 連回程路由都冇去唔到 `192.168.255.2`，TCP 3-way 永遠唔會成！',
      },
      {
        id: 'd',
        text: '需要喺 `Gi0/0` 啟用 `mpls ldp discovery targeted-hello accept`',
        whyWrong: '直連鏈路用 Link Hello，唔需要 Targeted Hello。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 最佳實踐：鎖定 LDP Router-ID 用已宣告入 IGP 嘅核心 Loopback0：
P2(config)# mpls ldp router-id Loopback0 force

! （或者若必須保留該 LDP ID，則改用介面 IP 作傳輸地址：mpls ldp discovery transport-address interface）`,
    verificationCmd: 'P1# show mpls ldp neighbor  ! 確認見到 Peer LDP Ident: 10.0.0.2:0, State: Oper',
    explanation:
      'LDP 選舉 Router-ID（同時作為預設 TCP 646 Transport Address）嘅規則同 OSPF 一樣：**揀最高 IP 嘅 Loopback**！當工程師喺 P2 開咗一個高 IP 嘅 `Loopback99`（例如做 Management 或測試）而冇宣告入 IGP，LDP 就會拎佢做 Transport Address。結果 UDP Hello 通晒，但 TCP 646 永遠 `no route to transport addr`！永遠養成習慣配 **`mpls ldp router-id Loopback0 force`**。',
    gotcha:
      '見 LDP Discovery 有 `xmit/recv` 但 Neighbor 係空：即打 `show mpls ldp discovery detail`！一眼就見到 `no route to transport addr` 或 ACL 擋咗 TCP 646！',
  },

  {
    id: 'mpls-06',
    code: 'TT-MPLS-06',
    domain: 'MPLS',
    difficulty: 'Trap',
    title: 'MPLS L3VPN + OSPF — PE2 發咗 LSA 出去，但行 VRF-Lite 嘅 CE2 一條路都唔裝！（DN-Bit）',
    tags: ['MPLS', 'OSPF', 'DN-Bit', 'capability vrf-lite', 'VRF-Lite'],
    symptom:
      '客戶分店 CE2 係一部行 VRF-Lite 嘅 Router（`router ospf 10 vrf DEPT_A`）接去電訊商 PE2。PE2 已經正常將總部路由轉成 Type-3 Summary LSA 發去 CE2；CE2 嘅 OSPF LSDB 見到晒條 LSA，但 Routing Table 一條都唔裝！',
    topology: {
      nodes: [
        { id: 'PE1', label: 'PE1', sub: 'MPLS Core', x: 100, y: 78, kind: 'router' },
        { id: 'PE2', label: 'PE2', sub: 'Sets DN-bit=1', x: 290, y: 78, kind: 'router' },
        { id: 'CE2', label: 'CE2 (VRF-Lite)', sub: 'ospf 10 vrf DEPT_A', x: 485, y: 78, kind: 'router', alert: true },
      ],
      links: [
        { from: 'PE1', to: 'PE2', label: 'MP-BGP VPNv4' },
        { from: 'PE2', to: 'CE2', label: 'Type-3 LSA (DN-bit) Ignored!', fault: true },
      ],
    },
    terminals: [
      {
        device: 'CE2 (VRF-Lite)',
        command: 'show ip ospf 10 database summary 10.10.0.0 & show running-config | s router ospf',
        clueLines: [4, 5, 11],
        output: `CE2#show ip ospf 10 database summary 10.10.0.0
  LS age: 92
  Options: (No TOS-capability, DC, Downward)
  LS Type: Summary Links(Network)
  Link State ID: 10.10.0.0 (summary Network Number)
  Advertising Router: 10.200.0.2
  Network Mask: /16

CE2#show running-config | section router ospf 10
router ospf 10 vrf DEPT_A
 router-id 10.2.2.2
 network 172.16.2.0 0.0.0.3 area 0

CE2#show ip route vrf DEPT_A 10.10.0.0
% Network not in table`,
      },
    ],
    hints: [
      '睇 CE2 條 Summary LSA 嘅 `Options` 欄位寫住 **`Downward`**（即係 **DN-bit = 1**）！',
      '點解普通 CE 收到 `Downward (DN-bit)` LSA 會正常裝入 RIB，但**行 VRF-Lite (`router ospf 10 vrf DEPT_A`)** 嘅 CE2 會無視佢？因為 IOS 見到 OSPF 綁咗 VRF 就當自己係 MPLS PE Router，啟動咗防環規則無視所有 DN-bit LSA！',
    ],
    options: [
      {
        id: 'a',
        text: 'PE2 應該加上 `capability vrf-lite` 令發出去嘅 LSA 唔好帶 DN-bit',
        whyWrong: '大忌！絕對唔應該喺真實 MPLS PE 上開 `capability vrf-lite`，否則會關閉 PE 之間嘅防環保護！應該開喺 **CE2** 上面！',
      },
      {
        id: 'b',
        text: 'CE2 因為行緊 `router ospf 10 vrf DEPT_A` (VRF-Lite)，IOS 自動將佢當作 MPLS PE 而忽略所有帶 **DN-bit (`Downward`)** 嘅 LSA！必須喺 **CE2** 嘅 VRF OSPF 下加上 `capability vrf-lite` 關閉 PE 防環檢查',
        whyWrong: '',
      },
      {
        id: 'c',
        text: 'CE2 欠缺 `area 0 range` 宣告，導致唔接受 Summary LSA',
        whyWrong: '`area range` 係 ABR 做彙總用嘅，同收唔收 Type-3 LSA 無關。',
      },
      {
        id: 'd',
        text: 'PE2 嘅 `domain-id` 同 CE2 唔一致，導致 DN-bit 被置位',
        whyWrong: '只要係由 MPLS PE 經 MP-BGP 轉發落 OSPF 嘅 Type-3/5/7 LSA，無論 Domain-ID 係乜，PE 都會（亦應該）打上 DN-bit 或 Route Tag 防環！',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 喺行 VRF-Lite 嘅客戶端 CE2 啟用 capability vrf-lite（切勿加喺 PE！）：
CE2(config)# router ospf 10 vrf DEPT_A
CE2(config-router)# capability vrf-lite`,
    verificationCmd: 'CE2# show ip route vrf DEPT_A 10.10.0.0  ! 確認即時裝入 O IA 10.10.0.0/16',
    explanation:
      '喺 MPLS L3VPN + OSPF 內，為防止 Dual-Homed 客戶網站將 PE1 發出嘅路由經客戶內網又傳返入 PE2 造成環路，RFC 4576 規定 PE 發落 CE 嘅 Type-3/5/7 LSA 會置位 **Down-Bit (`Downward`)**，而任何 PE 收到 DN-bit=1 嘅 LSA 都會忽略唔做 SPF。\nCisco IOS 判斷一部機係咪 PE 嘅方式好簡單：**只要 `router ospf <id> vrf <NAME>` 就當你係 PE！** 所以當客戶喺 CE2 用 VRF-Lite 時會被誤殺，必須喺 **CE2** 加上 **`capability vrf-lite`** 明確話畀 IOS 知「我只係 VRF-Lite CE，唔係 MPLS PE，請正常行 SPF！」。',
    gotcha:
      'CCIE MPLS + OSPF 必背經典：見 LSDB 有 `Options: (... Downward)` 但 VRF-Lite CE 唔裝路 → 喺 **CE** 打 `capability vrf-lite`！',
  },

  // ======================== DMVPN EXPANSION (+3) ========================
  {
    id: 'dmvpn-03',
    code: 'TT-DMVPN-03',
    domain: 'DMVPN',
    difficulty: 'Core',
    title: 'DMVPN over IPsec 細包 Ping 通，但開網頁 / HTTPS / RDP 全部 Hang 死！（PMTUD 黑洞）',
    tags: ['DMVPN', 'IPsec', 'MTU 1400', 'TCP MSS 1360', 'PMTUD'],
    symptom:
      '新起好一條 DMVPN over IPsec 連去分行。喺分行 Ping 總部 Server (`ping 10.10.1.50`) 100% 通、連 SSH 登入畫面都彈到出黎，但一打開內部 HTTPS 網站、SMB 檔案分享或打 `show running-config` 大量輸出就即刻 Hang 死！',
    topology: {
      nodes: [
        { id: 'PC', label: 'Branch PC', sub: 'MSS 1460 (1500B)', x: 75, y: 78, kind: 'server' },
        { id: 'SPK', label: 'Spoke R2', sub: 'Tu0 MTU 1476 (Default)', x: 265, y: 78, kind: 'router', alert: true },
        { id: 'ISP', label: 'Internet', sub: 'Drops ICMP Too Big!', x: 485, y: 78, kind: 'cloud', alert: true },
      ],
      links: [
        { from: 'PC', to: 'SPK', label: '1500B DF=1' },
        { from: 'SPK', to: 'ISP', label: 'GRE+IPsec >1500B Blackhole!', fault: true },
      ],
    },
    terminals: [
      {
        device: 'Spoke-R2',
        command: 'show running-config interface Tunnel0 & ping 10.10.1.50 size 1450 df-bit',
        clueLines: [3, 4, 11, 12],
        output: `Spoke-R2#show running-config interface Tunnel0
interface Tunnel0
 ip address 172.16.0.12 255.255.255.0
 ! (No ip mtu / No ip tcp adjust-mss configured!)
 ip nhrp network-id 100
 ip nhrp nhs 172.16.0.1 nbma 203.0.113.1 multicast
 tunnel source GigabitEthernet0/0
 tunnel mode gre multipoint
 tunnel protection ipsec profile DMVPN_PROF

Spoke-R2#ping 10.10.1.50 size 1450 df-bit
Type escape sequence to abort.
Sending 5, 1450-byte ICMP Echos to 10.10.1.50, timeout is 2 seconds:
.....
Success rate is 0 percent (0/5)`,
      },
    ],
    hints: [
      '點解細封包（100 bytes Ping、TCP SYN/ACK 握手）全部通，但 1450 bytes `df-bit` 封包 0% 成功？',
      'GRE (24B) + IPsec ESP (約 50-60B) 加埋後，原本 1500B 帶 DF=1 嘅 TCP 封包會脹過 1500B！加上互聯網防火牆成日封 ICMP Type 3 Code 4 (Fragmentation Needed)，點樣喺 `Tunnel0` 一次過從根源解決？',
    ],
    options: [
      {
        id: 'a',
        text: '改大實體介面 `Gi0/0` 嘅 MTU 去 9000 (Jumbo Frame) 就可以穿越互聯網',
        whyWrong: '公網 Internet 嘅最大 MTU 永遠係 1500 bytes（PPPoE 更只得 1492），改大自己介面完全冇用。',
      },
      {
        id: 'b',
        text: 'Tunnel0 冇調整 `ip mtu 1400` 同 `ip tcp adjust-mss 1360`！GRE + IPsec 額外標頭令 1500B 嘅 TCP 數據包脹大超過 Underlay 1500B 上限，而中段設備封鎖 ICMP Fragmentation Needed 造成 PMTUD 黑洞。加 `ip mtu 1400` 同 `ip tcp adjust-mss 1360` 即可徹底解決',
        whyWrong: '',
      },
      {
        id: 'c',
        text: '應該開啟 `tunnel path-mtu-discovery` 就保證 100% 唔會再遇 PMTUD 黑洞',
        whyWrong: '`tunnel path-mtu-discovery` 依賴中段設備回傳 ICMP Type 3 Code 4；一旦公網防火牆擋咗 ICMP Unreachable 依然會黑洞，所以 `ip mtu 1400` + `ip tcp adjust-mss 1360` 先係最穩陣實戰標準！',
      },
      {
        id: 'd',
        text: '因為 `ip nhrp holdtime` 太短導致 HTTPS 連線斷開',
        whyWrong: '同 NHRP Holdtime 無關，1450B `df-bit` ping 0% 直接證明係 MTU / MSS 截斷問題。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 喺 Hub 同所有 Spoke 嘅 Tunnel0 統一套用 DMVPN over IPsec 黃金參數：
Spoke-R2(config)# interface Tunnel0
Spoke-R2(config-if)# ip mtu 1400
Spoke-R2(config-if)# ip tcp adjust-mss 1360
! （如 Underlay 係 PPPoE MTU 1492，可進一步調低至 ip mtu 1380 / adjust-mss 1340）`,
    verificationCmd: 'Spoke-R2# ping 10.10.1.50 size 1400 df-bit  ! 1400 通、HTTPS/RDP/大輸出即時流暢！',
    explanation:
      '「細包通、大包死（Ping 通但 HTTPS / SMB / `show run` Hang 死）」係網絡工程師生涯最經典症狀！GRE + IPsec ESP (AES-GCM / SHA256) 大約增加 60–80 bytes Overhead，若客戶端以 MSS 1460 送出 1500B + DF=1 封包，封裝後即超過公網 1500B MTU。喺 `Tunnel0` 設 **`ip mtu 1400`**（讓 IP 層預先知曉較細 MTU）加 **`ip tcp adjust-mss 1360`**（喺 TCP SYN 握手時主動將兩端 MSS 壓到 1360 = 1400 - 40，從源頭避免分片），即可 100% 根治！',
    gotcha:
      '記實 DMVPN over IPsec 黃金組合：**`ip mtu 1400` + `ip tcp adjust-mss 1360`**（永遠比 IP MTU 細 40 bytes，預留 20B IP + 20B TCP Header）！',
  },

  {
    id: 'dmvpn-04',
    code: 'TT-DMVPN-04',
    domain: 'DMVPN',
    difficulty: 'Deep',
    title: 'DMVPN 加咗 IPsec Protection 後，IKE Phase 1 UP 但 Phase 2 永遠起唔到！（Transport vs Tunnel Mode）',
    tags: ['DMVPN', 'IPsec', 'mode transport', 'Transform-Set', 'Phase 2'],
    symptom:
      'DMVPN 冇開 IPsec 時完全正常，但加上 `tunnel protection ipsec profile` 之後，Spoke 同 Hub 嘅 IKEv1/IKEv2 Phase 1 狀態係 `QM_IDLE / READY`，但 `show crypto ipsec sa` 永遠係 0 encaps / 0 decaps，成條 DMVPN 斷晒！',
    topology: {
      nodes: [
        { id: 'HUB', label: 'R1 Hub', sub: 'mode transport', x: 145, y: 78, kind: 'router', alert: true },
        { id: 'SPK', label: 'Spoke R2', sub: 'mode tunnel (default!)', x: 435, y: 78, kind: 'router', alert: true },
      ],
      links: [
        { from: 'HUB', to: 'SPK', label: 'Phase 1 OK · Phase 2 Mode Mismatch!', fault: true },
      ],
    },
    terminals: [
      {
        device: 'R1 (Hub)',
        command: 'show running-config | section crypto ipsec transform-set & debug crypto isakmp',
        clueLines: [3, 7, 8],
        output: `R1#show running-config | section crypto ipsec transform-set
crypto ipsec transform-set TS_DMVPN esp-aes 256 esp-sha256-hmac
 mode transport

R1#debug crypto isakmp
*ISAKMP (1004): processing SA payload. message ID = 184290112
*ISAKMP (1004): Encapsulation mode mismatch (local=Transport, remote=Tunnel)
*ISAKMP (1004): IPSec policy invalidated proposal with error 32 (ATTRIBUTES_NOT_SUPPORTED)`,
      },
      {
        device: 'Spoke-R2',
        command: 'show running-config | section crypto ipsec transform-set',
        clueLines: [2, 3],
        output: `Spoke-R2#show running-config | section crypto ipsec transform-set
crypto ipsec transform-set TS_DMVPN esp-aes 256 esp-sha256-hmac
 ! (Default encapsulation mode is 'mode tunnel'!)`,
      },
    ],
    hints: [
      '望下 Hub debug 嗰句直接開估嘅 Error：`Encapsulation mode mismatch (local=Transport, remote=Tunnel)`！',
      '點解 DMVPN 官方最佳實踐推薦 `mode transport` 而唔係預設嘅 `mode tunnel`？如果 Spoke 喺 NAT 後面又會點？',
    ],
    options: [
      {
        id: 'a',
        text: 'DMVPN 只能使用 `mode tunnel`，絕對唔可以用 `mode transport`',
        whyWrong: '錯！GRE 已經封裝咗外層 IP Header，DMVPN 官方最佳實踐正正推薦 **`mode transport`**，可以慳返多餘嘅 20-byte 外層 IP Header！',
      },
      {
        id: 'b',
        text: 'Hub 嘅 IPsec Transform-Set 設咗 `mode transport`，而 Spoke 留咗預設 `mode tunnel`，兩邊 Phase 2 封裝模式不匹配導致 IPsec SA 協商失敗！兩邊必須統一（DMVPN 推薦兩邊都用 `mode transport` 節省 20B 標頭）',
        whyWrong: '',
      },
      {
        id: 'c',
        text: '需要喺 `tunnel protection ipsec profile DMVPN_PROF` 後面加上 `shared` 關鍵字先起得到 Phase 2',
        whyWrong: '`shared` 係用喺同一部機有多個 mGRE Tunnel 共用同一個實體 `tunnel source` 介面時先需要，唔會修復 Transport/Tunnel mode mismatch。',
      },
      {
        id: 'd',
        text: '改用 IKEv2 就會自動忽略 Transport 同 Tunnel Mode 差異',
        whyWrong: 'IKEv2 一樣要求兩邊 IPsec 封裝模式一致（不過若遇雙端均支援且配 `mode transport` + NAT-T 需留意 NAT 環境差異）。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 統一 Spoke 嘅 Transform-Set 為 mode transport（與 Hub 一致，慳 20 bytes Overhead）：
Spoke-R2(config)# crypto ipsec transform-set TS_DMVPN esp-aes 256 esp-sha256-hmac
Spoke-R2(cfg-crypto-trans)# mode transport`,
    verificationCmd: 'R1# show crypto ipsec sa | include encaps|mode  &  show dmvpn  ! 確認 SA 建立且封包開始遞增',
    explanation:
      'Cisco IOS 建立 `crypto ipsec transform-set` 時預設係 **`mode tunnel`**（會再包多一層 20-byte IP Header）。由於 DMVPN 本身已經有 GRE 外層 IP Header，工程師喺 Hub 通常會按 Best Practice 改成 **`mode transport`** 慳 20 bytes。一旦 Spoke 漏打 `mode transport`，IKE Phase 1 會正常建立，但 Phase 2 會即時以 `Encapsulation mode mismatch` 失敗，令所有 DMVPN 流量卡死！',
    gotcha:
      '仲有一個超實用伏位記埋：如果同一個 Hub 起兩條唔同 DMVPN Cloud（例如 `Tunnel0` 同 `Tunnel1`）共用同一個實體 `tunnel source Gi0/0`，記得加 **`tunnel protection ipsec profile <PROF> shared`**！',
  },

  {
    id: 'dmvpn-05',
    code: 'TT-DMVPN-05',
    domain: 'DMVPN',
    difficulty: 'Core',
    title: '新 Spoke 永遠註冊唔到 Hub：`show dmvpn` 一片空白（NHRP NBMA Mapping / Authentication）',
    tags: ['DMVPN', 'NHRP', 'NBMA Mapping', 'ip nhrp nhs'],
    symptom:
      '新分店 Spoke-R3 起好 `Tunnel0`，Underlay 公網 `Gi0/0` 可以直接 Ping 通 Hub 公網 IP `203.0.113.1`，但 Hub 上嘅 `show dmvpn` 完全見唔到 Spoke-R3，Tunnel IP `172.16.0.1` 亦 Ping 唔通！',
    topology: {
      nodes: [
        { id: 'SPK', label: 'Spoke-R3', sub: 'Tun 172.16.0.13', x: 135, y: 78, kind: 'router', alert: true },
        { id: 'HUB', label: 'R1 Hub', sub: 'NBMA 203.0.113.1', x: 445, y: 78, kind: 'router' },
      ],
      links: [
        { from: 'SPK', to: 'HUB', label: 'NHRP Reg Failed (No NBMA Map!)', fault: true },
      ],
    },
    terminals: [
      {
        device: 'Spoke-R3',
        command: 'show running-config interface Tunnel0 & debug nhrp',
        clueLines: [5, 6, 11],
        output: `Spoke-R3#show running-config interface Tunnel0
interface Tunnel0
 ip address 172.16.0.13 255.255.255.0
 ip nhrp authentication DMVPNKEY
 ip nhrp network-id 100
 ip nhrp nhs 172.16.0.1
 tunnel source GigabitEthernet0/0
 tunnel mode gre multipoint

Spoke-R3#debug nhrp
*NHRP: Send Registration Request via Tunnel0 vrf 0, packet size: 100
*NHRP: Encapsulation failed for 172.16.0.1 -- no NBMA mapping found`,
      },
      {
        device: 'R1 (Hub)',
        command: 'show dmvpn',
        clueLines: [4],
        output: `R1#show dmvpn
Interface: Tunnel0, IPv4 NHRP Details
Type:Hub, NHRP Peers:0,
# (No spokes registered)`,
      },
    ],
    hints: [
      'Spoke 用 `tunnel mode gre multipoint`（冇寫死 `tunnel destination`），佢只知 Hub 嘅 Tunnel IP 係 `172.16.0.1`，咁佢點知要將 NHRP Registration Request 封包寄去邊個**公網 NBMA IP (`203.0.113.1`)**？',
      '睇 `debug nhrp`：`Encapsulation failed for 172.16.0.1 -- no NBMA mapping found`！Spoke 漏咗邊條關鍵靜態映射指令？',
    ],
    options: [
      {
        id: 'a',
        text: 'Hub 漏咗寫 `ip nhrp map 172.16.0.13 <Spoke-Public-IP>` 靜態指向 Spoke-R3',
        whyWrong: 'DMVPN 嘅賣點就係 Hub 唔需要靜態寫任何 Spoke IP！Spoke 主動註冊後 Hub 會動態學習。',
      },
      {
        id: 'b',
        text: 'Spoke 嘅 mGRE 介面冇 `tunnel destination`，淨係寫咗 `ip nhrp nhs 172.16.0.1` 而漏咗靜態映射 Hub 嘅公網 NBMA 地址（`ip nhrp map 172.16.0.1 203.0.113.1` + `ip nhrp map multicast 203.0.113.1`，或用整合語法 `ip nhrp nhs 172.16.0.1 nbma 203.0.113.1 multicast`）',
        whyWrong: '',
      },
      {
        id: 'c',
        text: '`ip nhrp authentication DMVPNKEY` 超過咗 8 個字元上限導致被拒',
        whyWrong: '`DMVPNKEY` 剛好係 8 個字元（合法上限）；而且 debug 係喺 Spoke 發包前已報 `no NBMA mapping found`，封包根本未離機！',
      },
      {
        id: 'd',
        text: 'Spoke 欠缺 `ip nhrp shortcut`，所以無法向 Hub 註冊',
        whyWrong: '`ip nhrp shortcut` 只係 Phase 3 動態建 Spoke-to-Spoke 隧道用，同初始向 Hub 註冊無關。',
      },
    ],
    correctOptionId: 'b',
    fixCommands: `! 方法一（傳統分開寫法）：
Spoke-R3(config)# interface Tunnel0
Spoke-R3(config-if)# ip nhrp map 172.16.0.1 203.0.113.1
Spoke-R3(config-if)# ip nhrp map multicast 203.0.113.1

! 方法二（IOS-XE 現代簡潔一行寫法，支援直接寫 FQDN 域名！）：
! Spoke-R3(config-if)# ip nhrp nhs 172.16.0.1 nbma 203.0.113.1 multicast`,
    verificationCmd: 'Spoke-R3# show dmvpn  ! 確認見到 Peer 203.0.113.1 / 172.16.0.1 State UP，且 Hub 見到 Dynamic Spoke',
    explanation:
      '喺 mGRE (Multipoint GRE) 下，Spoke 冇固定 `tunnel destination`。因此 Spoke 向 NHS (Hub) 發送第一條 NHRP Registration Request 之前，**必須有一條靜態 `Tunnel IP → Public NBMA IP` 映射**（如果之後要跑 EIGRP/OSPF 等 Multicast 協議，亦必加 `map multicast`）。IOS-XE 現代寫法 `ip nhrp nhs <Hub-Tun-IP> nbma <Hub-Public-IP-or-FQDN> multicast` 一行過搞掂晒三樣嘢，最唔易漏！',
    gotcha:
      '另外順便記住個經典小坑：**`ip nhrp authentication` 密碼最多只支援 8 個字元**，而且 Hub/Spoke 嘅 `ip nhrp network-id` 可以唔同（只係本地意義），但 `authentication` 字串必須完全一致！',
  },
];
