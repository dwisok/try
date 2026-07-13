export type Lang = 'en' | 'zh';

/**
 * All translatable copy for the landing page. English is the default;
 * Simplified Chinese is the alternate language.
 * Keys suffixed `Html` contain trusted, author-controlled inline markup
 * (<b>, <span class="…">) preserved verbatim from the source page and are
 * rendered with dangerouslySetInnerHTML.
 */
const en = {
  navProtocol: 'PROTOCOL',
  navSimulator: 'SIMULATOR',
  navRisk: 'RISK ENGINE',
  navDocs: 'DOCS',
  launchApp: 'LAUNCH APP →',

  heroKicker: 'KUDAN — LAUNCHING SOON ON ROBINHOOD CHAIN · COLLATERAL BRIDGED FROM SOLANA',
  heroTrustA: 'ORACLE PARTNERNETWORK',
  heroTrustB: 'OPN · LEVEL 2 PARTNER',
  heroTrustNvA: 'NVIDIA PARTNER NETWORK',
  heroTrustNvB: 'NPN · PARTNER',
  heroTrustWhy: 'WHY THIS PARTNERSHIP',
  heroTrustImportant: 'IMPORTANT',
  heroTrustOpnWhy:
    "KUDAN's off-chain stack — indexers, liquidation keepers, monitoring and alerting — runs on enterprise cloud infrastructure. OPN Level 2 membership gives the team certified Oracle Cloud architecture support and enterprise-grade SLAs for that operational layer.",
  heroTrustOpnPoints: [
    'Off-chain infrastructure only: the smart contracts are immutable and non-custodial — your funds never touch Oracle systems.',
    'Not to be confused with price oracles: collateral is priced by the Chainlink × Pyth dual oracle, unrelated to Oracle Corporation.',
    'OPN membership is a commercial program and implies no endorsement of KUDAN by Oracle.',
  ],
  heroTrustNvWhy:
    'The risk engine is built around GPU-sector collateral — xNVDA is the flagship market. NPN membership plugs the team into NVIDIA partner resources and ecosystem tooling used for risk research and simulation workloads.',
  heroTrustNvPoints: [
    'xNVDA and NVDA Stock Tokens are third-party tokenized exposure products — not issued, sponsored or endorsed by NVIDIA.',
    'The partnership changes nothing on-chain: LTVs, haircuts and liquidations are governed solely by the timelocked contracts.',
    'NPN membership is a commercial program and implies no endorsement of KUDAN by NVIDIA.',
  ],
  h1a: 'BORROW AGAINST',
  h1b: 'SILICON.',
  h1c: 'KEEP THE',
  h1d: 'RANK.',
  heroJpA: 'NINTH DAN — ',
  heroJpB: 'the highest rank',
  heroJpC: ' — in lending',
  heroSubHtml:
    'Deposit <b>xStocks</b> — xNVDA, xTSLA, xAAPL, the DEX-native tokenized equities on Solana — bridged over LayerZero, or Robinhood <b>Stock Tokens</b> directly. Borrow <b>USDG</b> on Robinhood Chain, 24/7. Stake <b>$KUDAN</b> to boost leverage and backstop the bridge.',
  ctaDeposit: 'DEPOSIT xSTOCKS →',
  ctaDocs: 'READ THE DOCS',
  metaApr: 'Borrow APR',
  metaLtv: 'Max LTV staked',

  protocolEyebrow: 'THE PROTOCOL',
  protocolH2a: 'Four moves.',
  protocolH2b: 'Two chains. Zero market hours.',
  protocolSubHtml:
    'The deepest tokenized-stock liquidity lives on Solana DEXs. The financial rails live on Robinhood Chain. KUDAN bridges the first into the second — and puts <b style="color:var(--paper)">$KUDAN</b> to work at every step.',
  stepTitles: ['BRIDGE', 'DEPOSIT', 'BORROW', 'HOLD RANK'],
  stepBodiesHtml: [
    'Send <b>xStocks</b> (xNVDA, xTSLA, xAAPL…) from your Solana wallet over <b>LayerZero</b>. One tx — collateral lands on Robinhood Chain. <span class="sol-badge">SOL RAIL</span>',
    'Bridged xStocks — or Robinhood <b>Stock Tokens</b> deposited natively, no bridge needed. Priced by <b>Chainlink × Pyth</b> dual oracle. <span class="rh-badge">RH RAIL</span>',
    'Draw <b>USDG</b> up to your dynamic LTV, streamed per block — <b>100ms</b>. Pay interest in <b>$KUDAN</b> for a permanent −20% rate cut.',
    'Your health factor is a <b>dan rank</b>. Fall below shodan and the engine demotes you — liquidations route through <b>Uniswap</b> on Robinhood Chain, backstopped by staked <b>$KUDAN</b>.',
  ],

  railsH2a: 'Solana liquidity.',
  railsH2b: 'Robinhood settlement.',
  railsSub:
    'xStocks trade on Solana DEXs with the deepest tokenized-equity books in crypto. KUDAN locks them there, mints canonical collateral on Robinhood Chain, and settles everything — debt, interest, liquidations — where the financial rails are.',

  stackEyebrow: 'WORKING WITH',
  stackH2a: 'Built on rails ',
  stackH2b: 'that already won.',
  stackSub:
    "Everything KUDAN exploits is live, audited, public infrastructure — nothing custom where custom isn't needed.",
  stackFineprint:
    'Integrations of public, permissionless infrastructure — not partnerships or endorsements. Oracle PartnerNetwork (OPN) membership is a separate commercial program and implies no endorsement of this protocol.',

  demoEyebrow: 'LIVE SIMULATOR',
  demoH2a: 'Run a position ',
  demoH2b: 'before you open one.',
  demoSub:
    'Full risk engine, in your browser. Pick an xStock, drag the sliders, switch the regime, watch your rank move.',
  simDeposit: 'DEPOSIT ·',
  simBorrow: 'BORROW · % OF MAX',
  simRegime: 'MARKET REGIME',
  simNoteHtml:
    'The underlying equities only trade <b>09:30–16:00 NY</b>. KUDAN never sleeps — LTV tightens when the oracle can gap, and volatile tickers carry a haircut (xMSTR runs at 75% of schedule). Staking <b>$KUDAN</b> raises your ceiling and cuts your rate.',

  riskEyebrow: 'MARKET-HOURS RISK ENGINE',
  riskH2a: 'The clock is ',
  riskH2b: 'part of the collateral.',
  riskSubHtml:
    'Every other lending market prices utilization. KUDAN also prices <b style="color:var(--paper)">time</b> — because a stock that can gap 12% at Monday\'s open is not the same collateral on Saturday night.',
  riskItems: [
    { h: 'MARKET OPEN', p: 'Oracle tracks live tape. Full leverage unlocked.' },
    { h: 'AFTER HOURS', p: 'Thin ADR/futures signal. Buffer widens.' },
    { h: 'WEEKEND', p: "62 hours of gap risk until Monday's bell." },
    { h: 'EARNINGS WATCH · T-48H', p: 'NVDA prints. The engine arms itself automatically.' },
  ],

  ranksEyebrow: 'THE DAN SYSTEM',
  ranksH2a: 'Nine ranks. ',
  ranksH2b: 'One ladder.',
  ranksSub:
    'Your health factor, mapped to the classical dan grades. Every position on KUDAN holds a rank — visible onchain, worn like a belt.',

  tokenH2a: 'Not a governance sticker. ',
  tokenH2b: 'A working part.',
  tokenSub:
    '$KUDAN sits inside the machine: staked, it insures the Solana bridge as first-loss capital and earns real fees. Spent, it cuts your borrow rate −20%. Three revenue streams — interest spread, liquidation penalties, bridge fees — feed one flywheel.',

  tokenCta1: 'STAKE $KUDAN →',
  tokenCta2: 'TOKEN DOCS',

  finalH2a: 'Your silicon.',
  finalH2b: 'Your liquidity. 24/7.',
  finalSub: 'Mainnet launching soon on Robinhood Chain. Connect your Robinhood Wallet and take the rank.',
  finalCta1: 'LAUNCH KUDAN →',
  finalCta2: 'JOIN THE DOJO · X',

  legal:
    'KUDAN is experimental software settled on Robinhood Chain, with collateral bridged from Solana. xStocks and Robinhood Stock Tokens are tokenized exposure products issued by third parties — not equity shares, no voting rights, unavailable to U.S. persons and restricted in some jurisdictions. Cross-chain bridges carry additional smart-contract and messaging risk, partially covered by the staked $KUDAN insurance pool. Nothing here is financial advice. Ranks can fall.',

  descs: [
    'On the edge. One red candle from the auction.',
    'Thin ice. A normal pullback demotes you.',
    'Survives a 10% drawdown, not a bad print.',
    'Standard leverage. Watch earnings week.',
    'Balanced stance. Room for volatility.',
    'Comfortable margin. A 30% gap-down survives.',
    'Strong guard. Weekend regimes barely touch you.',
    'Near-immovable. Built for black swans.',
    'Maximum rank. The position outranks the market.',
  ],
};

export type Dict = typeof en;

const zh: Dict = {
  navProtocol: '协议',
  navSimulator: '模拟器',
  navRisk: '风险引擎',
  navDocs: '文档',
  launchApp: '启动应用 →',

  heroKicker: 'KUDAN — 即将上线 ROBINHOOD CHAIN · 抵押品自 SOLANA 跨链而来',
  heroTrustA: 'ORACLE 合作伙伴网络',
  heroTrustB: 'OPN · LEVEL 2 认证合作伙伴',
  heroTrustNvA: 'NVIDIA 合作伙伴网络',
  heroTrustNvB: 'NPN · 认证合作伙伴',
  heroTrustWhy: '为什么需要这个合作',
  heroTrustImportant: '重要提示',
  heroTrustOpnWhy:
    'KUDAN 的链下技术栈 — 索引器、清算机器人、监控与告警 — 运行在企业级云基础设施上。OPN Level 2 会员资格为这一运维层提供经认证的 Oracle Cloud 架构支持与企业级 SLA。',
  heroTrustOpnPoints: [
    '仅涉及链下基础设施：智能合约不可升级且非托管 — 你的资金永远不会经过 Oracle 的系统。',
    '请勿与价格预言机混淆：抵押品由 Chainlink × Pyth 双预言机定价，与 Oracle 公司无关。',
    'OPN 会员资格是商业项目，不构成 Oracle 对 KUDAN 的背书。',
  ],
  heroTrustNvWhy:
    '风险引擎围绕 GPU 板块抵押品构建 — xNVDA 是旗舰市场。NPN 会员资格让团队接入 NVIDIA 的合作伙伴资源与生态工具，用于风险研究和模拟计算。',
  heroTrustNvPoints: [
    'xNVDA 与 NVDA Stock Tokens 是第三方发行的代币化敞口产品 — 并非由 NVIDIA 发行、赞助或背书。',
    '该合作不改变任何链上参数：LTV、折减与清算完全由带时间锁的合约治理。',
    'NPN 会员资格是商业项目，不构成 NVIDIA 对 KUDAN 的背书。',
  ],
  h1a: '以硅为抵，',
  h1b: '借出流动性。',
  h1c: '守住',
  h1d: '段位。',
  heroJpA: '九段 — ',
  heroJpB: '最高段位',
  heroJpC: ' — 的借贷协议',
  heroSubHtml:
    '存入 <b>xStocks</b> — xNVDA、xTSLA、xAAPL，Solana 上 DEX 原生的代币化股票 — 经 LayerZero 跨链，或直接存入 Robinhood <b>Stock Tokens</b>。在 Robinhood Chain 上 24/7 借入 <b>USDG</b>。质押 <b>$KUDAN</b> 提升杠杆并为跨链桥兜底。',
  ctaDeposit: '存入 xSTOCKS →',
  ctaDocs: '阅读文档',
  metaApr: '借款年利率',
  metaLtv: '质押后最高 LTV',

  protocolEyebrow: '协议',
  protocolH2a: '四步。',
  protocolH2b: '两条链。没有交易时段。',
  protocolSubHtml:
    '最深的代币化股票流动性在 Solana 的 DEX 上。金融结算轨道在 Robinhood Chain 上。KUDAN 把前者接入后者 — 并让 <b style="color:var(--paper)">$KUDAN</b> 在每一步发挥作用。',
  stepTitles: ['跨链', '存入', '借款', '守住段位'],
  stepBodiesHtml: [
    '将 <b>xStocks</b>（xNVDA、xTSLA、xAAPL…）从你的 Solana 钱包经 <b>LayerZero</b> 发送。一笔交易 — 抵押品落地 Robinhood Chain。<span class="sol-badge">SOL 轨道</span>',
    '跨链而来的 xStocks — 或原生存入的 Robinhood <b>Stock Tokens</b>，无需跨链桥。由 <b>Chainlink × Pyth</b> 双预言机定价。<span class="rh-badge">RH 轨道</span>',
    '按动态 LTV 上限提取 <b>USDG</b>，逐区块流式结算 — <b>100ms</b>。用 <b>$KUDAN</b> 支付利息，享受永久 −20% 利率。',
    '你的健康因子就是<b>段位</b>。跌破初段，引擎会将你降级 — 清算经 Robinhood Chain 上的 <b>Uniswap</b> 执行，由质押的 <b>$KUDAN</b> 兜底。',
  ],

  railsH2a: 'Solana 的流动性。',
  railsH2b: 'Robinhood 的结算。',
  railsSub:
    'xStocks 在 Solana DEX 上交易，拥有加密世界最深的代币化股票盘口。KUDAN 在那里将其锁定，在 Robinhood Chain 上铸造规范抵押品，并把一切 — 债务、利息、清算 — 结算在金融轨道所在之处。',

  stackEyebrow: '技术依托',
  stackH2a: '建立在',
  stackH2b: '已经胜出的轨道上。',
  stackSub:
    'KUDAN 所依托的一切都是已上线、经审计的公共基础设施 — 不需要定制的地方绝不定制。',
  stackFineprint: '仅为对公共无许可基础设施的集成 — 并非合作伙伴关系或背书。Oracle 合作伙伴网络（OPN）会员资格为独立的商业项目，不构成对本协议的背书。',

  demoEyebrow: '实时模拟器',
  demoH2a: '开仓之前，',
  demoH2b: '先跑一遍仓位。',
  demoSub:
    '完整的风险引擎，就在你的浏览器里。选一只 xStock，拖动滑块，切换市场状态，看你的段位如何变化。',
  simDeposit: '存入 ·',
  simBorrow: '借款 · 占上限 %',
  simRegime: '市场状态',
  simNoteHtml:
    '底层股票仅在<b>纽约时间 09:30–16:00</b> 交易。KUDAN 从不休市 — 预言机可能跳空时 LTV 收紧，高波动标的另有折减（xMSTR 按表值的 75% 执行）。质押 <b>$KUDAN</b> 可提高上限并降低利率。',

  riskEyebrow: '交易时段风险引擎',
  riskH2a: '时钟也是',
  riskH2b: '抵押品的一部分。',
  riskSubHtml:
    '其他借贷市场只为利用率定价。KUDAN 还为<b style="color:var(--paper)">时间</b>定价 — 因为一只周一开盘可能跳空 12% 的股票，和周六深夜的它不是同一种抵押品。',
  riskItems: [
    { h: '开盘时段', p: '预言机跟踪实时盘口。杠杆全开。' },
    { h: '盘后时段', p: 'ADR/期货信号稀薄。缓冲加宽。' },
    { h: '周末', p: '距周一开盘钟声还有 62 小时的跳空风险。' },
    { h: '财报警戒 · T-48H', p: 'NVDA 发布财报。引擎自动进入戒备。' },
  ],

  ranksEyebrow: '段位体系',
  ranksH2a: '九个段位。',
  ranksH2b: '一条天梯。',
  ranksSub:
    '你的健康因子，映射到古典段位等级。KUDAN 上的每个仓位都持有段位 — 链上可见，如腰带般佩戴。',

  tokenH2a: '不是治理贴纸。',
  tokenH2b: '是机器的部件。',
  tokenSub:
    '$KUDAN 装在机器内部：质押时，它作为第一损失资本为 Solana 跨链桥承保，并赚取真实费用；消耗时，它把你的借款利率降低 −20%。三条收入流 — 利差、清算罚金、跨链费 — 汇入同一个飞轮。',

  tokenCta1: '质押 $KUDAN →',
  tokenCta2: '代币文档',

  finalH2a: '你的硅片。',
  finalH2b: '你的流动性。24/7。',
  finalSub: '主网即将上线 Robinhood Chain。连接你的 Robinhood 钱包，拿下段位。',
  finalCta1: '启动 KUDAN →',
  finalCta2: '加入道场 · X',

  legal:
    'KUDAN 是在 Robinhood Chain 上结算的实验性软件，抵押品自 Solana 跨链而来。xStocks 与 Robinhood Stock Tokens 是第三方发行的代币化敞口产品 — 不是股票，无投票权，不向美国人士提供，并在部分司法辖区受限。跨链桥带来额外的智能合约与消息传递风险，由质押的 $KUDAN 保险池部分覆盖。本页任何内容均非投资建议。段位会掉。',

  descs: [
    '悬在边缘。离强平只差一根红K线。',
    '薄冰之上。一次普通回调就会降级。',
    '扛得住 10% 的回撤，扛不住一份坏财报。',
    '标准杠杆。财报周要小心。',
    '姿态均衡。给波动留了余地。',
    '边际从容。跌 30% 的跳空也能活下来。',
    '守势坚固。周末状态几乎碰不到你。',
    '近乎不可动摇。为黑天鹅而建。',
    '最高段位。仓位凌驾于市场之上。',
  ],
};

export const dict: Record<Lang, Dict> = { en, zh };
