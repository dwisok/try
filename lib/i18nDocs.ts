import type { Lang } from './i18n';

/** Docs page copy (EN/ZH). Tables pull their numbers from riskEngine. */
const en = {
  title: 'DOCUMENTATION',
  subtitle: 'Everything the engine does, on one page.',
  tocTitle: 'CONTENTS',

  s1h: 'Overview',
  s1p1:
    'KUDAN is a lending protocol on Robinhood Chain. You deposit tokenized stocks — xStocks bridged from Solana over LayerZero, or Robinhood Stock Tokens natively — and borrow USDG against them, 24/7.',
  s1p2:
    'Unlike other money markets, KUDAN prices time: the maximum loan-to-value follows the NY trading clock, because a stock that can gap at Monday\'s open is not the same collateral on Saturday night.',

  s2h: 'Collateral & rails',
  s2p1:
    'Two rails feed the vault. The SOL RAIL carries xStocks (xNVDA, xTSLA, xAAPL, xMSTR) from your Solana wallet over LayerZero — one transaction, collateral lands on Robinhood Chain. The RH RAIL takes Robinhood Stock Tokens natively, no bridge needed.',
  s2p2:
    'Every asset is priced by a Chainlink × Pyth dual oracle. A stale primary (heartbeat 3600s) or a divergence above 200 bps between the two sources freezes pricing rather than serving a bad number.',
  colAsset: 'ASSET',
  colRail: 'RAIL',
  colHaircut: 'HAIRCUT',
  haircutNote:
    'The haircut is the fraction of the regime LTV schedule the asset receives. Volatile tickers run below 100%.',

  s3h: 'The market-hours risk engine',
  s3p1:
    'The base LTV schedule follows the New York trading calendar (DST-aware). An EARNINGS window can be armed per asset around a print and expires automatically.',
  colRegime: 'REGIME',
  colWhen: 'WHEN (NY TIME)',
  colBaseLtv: 'BASE LTV',
  regimeRows: [
    { r: 'MARKET OPEN', w: 'Mon–Fri · 09:30–16:00' },
    { r: 'AFTER HOURS', w: 'Mon–Fri · outside market hours' },
    { r: 'WEEKEND', w: 'Saturday & Sunday' },
    { r: 'EARNINGS WATCH', w: 'Armed around a print · auto-expires' },
  ],
  formulaLabel: 'EFFECTIVE LTV',
  formula: 'effective LTV = regime schedule × asset haircut + staking boost   (cap 80%)',
  formula2: 'liquidation threshold = effective LTV + 10 pts',

  s4h: 'Borrowing & interest',
  s4p1:
    'Draw USDG up to your effective LTV. Interest accrues per second on a kinked utilization curve, starting at a 4.21% base APR; above 80% utilization the slope steepens sharply.',
  s4p2:
    'Pay interest in $KUDAN and the rate is permanently cut by 20% — the $KUDAN is pulled at the Uniswap v3 30-minute TWAP and routed to the buyback accumulator. Staking tiers shave further basis points off.',
  rateLabel: 'BORROW APR',
  rateCode:
    'APR = 4.21% + 4% × (util / 80%)                    <i>util ≤ 80%</i>\nAPR = 4.21% + 4% + 60% × (util − 80%) / 20%        <i>util > 80%</i>\n× 0.80 if paid in $KUDAN · − tier discount',

  s5h: 'The dan ladder',
  s5p1:
    'Your health factor maps to the nine classical dan grades. HF = (collateral × liquidation threshold) / debt. Below 1.00 the position is liquidatable.',
  colRank: 'RANK',
  colName: 'NAME',
  colHf: 'HEALTH FACTOR',

  s6h: 'Liquidations',
  s6p1:
    'When HF crosses below 1.00, liquidation is permissionless: a keeper repays up to 50% of the debt (close factor) and seizes collateral with an 8% bonus, transferred directly — no in-contract swap.',
  s6p2:
    'If a position is left with debt and no collateral, the residue is written off against the staked $KUDAN insurance pool (pro-rata slash, routed to the buyback accumulator).',
  liqLabel: 'PARAMETERS',
  liqRows: [
    { k: 'Trigger', v: 'HF < 1.00' },
    { k: 'Close factor', v: '50% of debt per liquidation' },
    { k: 'Keeper bonus', v: '+8% on seized collateral' },
    { k: 'Bad debt', v: 'Slashed from staked $KUDAN' },
  ],

  s7h: '$KUDAN & staking',
  s7p1:
    'Staked $KUDAN is working capital: it insures the protocol as first-loss capital, earns a USDG fee stream (25% of interest), and unlocks tiers. Unstaking takes a 7-day cooldown — and stays slashable until claimed.',
  colTier: 'TIER',
  colThreshold: 'THRESHOLD',
  colBoost: 'LTV BOOST',
  colDiscount: 'RATE DISCOUNT',
  feeSplit: 'Interest split: 50% USDG suppliers · 25% buyback accumulator · 25% staking stream.',

  s8h: 'Contracts & security',
  s8p1:
    'The contracts are immutable — no upgradeable proxy. Every parameter change goes through a 24-hour TimelockController. A guardian can pause deposits and borrows only; repay and withdraw can never be paused.',
  s8rows: [
    { k: 'KudanVault', v: 'Markets, ERC4626 USDG side, borrowing, liquidations' },
    { k: 'OracleRouter', v: 'Chainlink primary + Pyth secondary, staleness & deviation guards' },
    { k: 'RegimeController', v: 'Weekly schedule as UTC offsets, earnings windows' },
    { k: 'KudanStaking', v: 'Tiers, 7-day cooldown, insurance pool, fee stream' },
    { k: 'KudanToken', v: 'ERC20 + Permit, fixed 1B supply, no mint' },
  ],
  s8note:
    'Experimental software. xStocks and Stock Tokens are tokenized exposure products issued by third parties. Cross-chain bridges carry additional risk. Ranks can fall.',
};

export type DocsDict = typeof en;

const zh: DocsDict = {
  title: '协议文档',
  subtitle: '引擎的一切，尽在一页。',
  tocTitle: '目录',

  s1h: '概览',
  s1p1:
    'KUDAN 是 Robinhood Chain 上的借贷协议。存入代币化股票 — 经 LayerZero 从 Solana 跨链而来的 xStocks，或原生的 Robinhood Stock Tokens — 即可 24/7 以其为抵押借入 USDG。',
  s1p2:
    '与其他货币市场不同，KUDAN 为时间定价：最高借贷比率跟随纽约交易时钟 — 因为一只周一开盘可能跳空的股票，和周六深夜的它不是同一种抵押品。',

  s2h: '抵押品与轨道',
  s2p1:
    '两条轨道通向金库。SOL 轨道将 xStocks（xNVDA、xTSLA、xAAPL、xMSTR）经 LayerZero 从你的 Solana 钱包送达 — 一笔交易，抵押品落地 Robinhood Chain。RH 轨道原生接收 Robinhood Stock Tokens，无需跨链桥。',
  s2p2:
    '每个资产由 Chainlink × Pyth 双预言机定价。主源过期（心跳 3600 秒）或两源偏差超过 200 个基点时，宁可冻结定价也不给出坏数字。',
  colAsset: '资产',
  colRail: '轨道',
  colHaircut: '折减',
  haircutNote: '折减是该资产在市场状态 LTV 表中所占的比例。高波动标的低于 100%。',

  s3h: '交易时段风险引擎',
  s3p1: '基础 LTV 表跟随纽约交易日历（自动处理夏令时）。财报窗口可按资产临时布防，到期自动解除。',
  colRegime: '市场状态',
  colWhen: '时间（纽约时间）',
  colBaseLtv: '基础 LTV',
  regimeRows: [
    { r: '开盘时段', w: '周一至周五 · 09:30–16:00' },
    { r: '盘后时段', w: '周一至周五 · 开盘时段之外' },
    { r: '周末', w: '周六与周日' },
    { r: '财报警戒', w: '财报前后布防 · 自动到期' },
  ],
  formulaLabel: '有效 LTV',
  formula: '有效 LTV = 市场状态表值 × 资产折减 + 质押加成   （上限 80%）',
  formula2: '清算阈值 = 有效 LTV + 10 个百分点',

  s4h: '借款与利息',
  s4p1:
    '按有效 LTV 上限提取 USDG。利息按秒累积，采用拐点利用率曲线：基础年利率 4.21%，利用率超过 80% 后斜率急剧变陡。',
  s4p2:
    '用 $KUDAN 支付利息可永久降低 20% 利率 — $KUDAN 按 Uniswap v3 的 30 分钟 TWAP 计价，流入回购累积池。质押层级可再减去若干基点。',
  rateLabel: '借款年利率',
  rateCode:
    'APR = 4.21% + 4% × (util / 80%)                    <i>util ≤ 80%</i>\nAPR = 4.21% + 4% + 60% × (util − 80%) / 20%        <i>util > 80%</i>\n用 $KUDAN 支付 × 0.80 · 再减层级折扣',

  s5h: '段位天梯',
  s5p1:
    '你的健康因子映射到九个古典段位。HF =（抵押品 × 清算阈值）/ 债务。低于 1.00 即可被清算。',
  colRank: '段位',
  colName: '名称',
  colHf: '健康因子',

  s6h: '清算',
  s6p1:
    'HF 跌破 1.00 后，任何人都可以发起清算：清算人最多偿还 50% 的债务（平仓系数），并以 8% 的奖励直接取得抵押品 — 合约内不做任何兑换。',
  s6p2: '若仓位只剩债务没有抵押品，残余坏账由质押的 $KUDAN 保险池按比例承担（罚没后流入回购累积池）。',
  liqLabel: '参数',
  liqRows: [
    { k: '触发条件', v: 'HF < 1.00' },
    { k: '平仓系数', v: '每次清算最多偿还 50% 债务' },
    { k: '清算奖励', v: '所得抵押品 +8%' },
    { k: '坏账', v: '从质押的 $KUDAN 中罚没' },
  ],

  s7h: '$KUDAN 与质押',
  s7p1:
    '质押的 $KUDAN 是运转中的资本：作为第一损失资本为协议承保，赚取 USDG 费用流（利息的 25%），并解锁层级。解除质押需 7 天冷却期 — 期间仍可被罚没。',
  colTier: '层级',
  colThreshold: '门槛',
  colBoost: 'LTV 加成',
  colDiscount: '利率折扣',
  feeSplit: '利息分配：50% USDG 出借人 · 25% 回购累积池 · 25% 质押费用流。',

  s8h: '合约与安全',
  s8p1:
    '合约不可升级 — 没有代理。所有参数变更都经过 24 小时 TimelockController。守护者只能暂停存入与借款；还款和提取永远不会被暂停。',
  s8rows: [
    { k: 'KudanVault', v: '市场、ERC4626 USDG 端、借款、清算' },
    { k: 'OracleRouter', v: 'Chainlink 主源 + Pyth 副源，过期与偏差防护' },
    { k: 'RegimeController', v: '以 UTC 偏移存储的周计划、财报窗口' },
    { k: 'KudanStaking', v: '层级、7 天冷却期、保险池、费用流' },
    { k: 'KudanToken', v: 'ERC20 + Permit，固定 10 亿总量，无增发' },
  ],
  s8note:
    '实验性软件。xStocks 与 Stock Tokens 是第三方发行的代币化敞口产品。跨链桥带来额外风险。段位会掉。',
};

export const docsDict: Record<Lang, DocsDict> = { en, zh };
