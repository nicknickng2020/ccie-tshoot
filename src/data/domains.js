export const DOMAINS = [
  {
    id: 'all',
    label: '全部領域',
    shortLabel: '全部',
    description: 'CCIE Enterprise Infrastructure 全範疇故障排除',
  },
  {
    id: 'BGP',
    label: 'BGP',
    shortLabel: 'BGP',
    description: '選路屬性、RR、Next-Hop、Communities、TTL-Security',
  },
  {
    id: 'OSPF',
    label: 'OSPF',
    shortLabel: 'OSPF',
    description: '鄰居狀態機、LSA 類型、NSSA FA、Network Type',
  },
  {
    id: 'EIGRP',
    label: 'EIGRP',
    shortLabel: 'EIGRP',
    description: 'Feasibility Condition、Variance、Split-Horizon、Named Mode',
  },
  {
    id: 'MPLS',
    label: 'MPLS / L3VPN',
    shortLabel: 'MPLS',
    description: 'LDP、MP-BGP VPNv4、RT、AS-Override、Sham-Link、DN-Bit',
  },
  {
    id: 'DMVPN',
    label: 'DMVPN / IPsec',
    shortLabel: 'DMVPN',
    description: 'Phase 2/3 NHRP、Recursive Routing、MTU/MSS、IPsec Transport',
  },
  {
    id: 'Wireless',
    label: 'Wireless (C9800)',
    shortLabel: 'Wireless',
    description: 'Catalyst 9800 WLC、CAPWAP、Policy Tags、FlexConnect、802.11r',
  },
  {
    id: 'QoS',
    label: 'QoS',
    shortLabel: 'QoS',
    description: 'HQoS Shaper、LLQ/CBWFQ、Policer Bc、match-all/any、qos pre-classify',
  },
  {
    id: 'SD-WAN',
    label: 'Catalyst SD-WAN',
    shortLabel: 'SD-WAN',
    description: 'DTLS Control Connections、OMP、TLOC Color 與 BFD',
  },
  {
    id: 'Infra & Auto',
    label: 'Infra & Automation',
    shortLabel: 'Infra/Auto',
    description: 'uRPF、CoPP、RESTCONF/NETCONF、YANG 與 Python 自動化',
  },
];

export const DIFFICULTY_META = {
  Core: { label: 'CCIE Core', tone: 'teal' },
  Deep: { label: 'CCIE Deep Dive', tone: 'amber' },
  Trap: { label: '經典伏位', tone: 'red' },
};
