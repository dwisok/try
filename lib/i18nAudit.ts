import type { Lang } from './i18n';

export type Severity = 'crit' | 'high' | 'med' | 'low' | 'info' | 'none';

export interface Finding {
  sev: Severity;
  sevLabel: string;
  title: string;
  loc: string;
  body: string;
  status: string;
}

/** Audit page copy (EN/ZH). Scores mirror the verified toolchain output. */
interface AuditDict {
  title: string;
  subtitle: string;
  scope: string;
  by: string;
  byLabel: string;
  disclaimerTitle: string;
  disclaimer: string;

  scores: { v: string; k: string; ok?: boolean }[];

  sumTitle: string;
  sumBody: string;

  partnersTitle: string;
  partnersIntro: string;
  partners: { k: string; v: string; body: string }[];

  findingsTitle: string;
  findingsIntro: string;
  findings: Finding[];

  methodTitle: string;
  method: string[];

  soundTitle: string;
  sound: string;
}

const en: AuditDict = {
  title: 'SECURITY AUDIT',
  subtitle: 'Adversarial review of the KUDAN contracts — findings, fixes and coverage.',
  scope:
    'Scope: KudanVault, KudanStaking, OracleRouter, RegimeController, KudanToken, UniV3Twap (Solidity 0.8.24).',
  by: 'INTERNAL SECURITY REVIEW · KUDAN TEAM',
  byLabel: 'REVIEW',
  disclaimerTitle: 'IMPORTANT',
  disclaimer:
    'This is an internal, first-party security review by the KUDAN team — not an independent third-party audit. It is not a guarantee of safety. An external audit has not yet been commissioned; when one is, its report will be published here in full. Use experimental software at your own risk.',

  scores: [
    { v: '119', k: 'TESTS PASSING', ok: true },
    { v: '0', k: 'HIGH / MEDIUM OPEN', ok: true },
    { v: '2', k: 'FINDINGS FIXED' },
    { v: '≥91%', k: 'VAULT COVERAGE' },
  ],

  sumTitle: 'Summary',
  sumBody:
    'The review combined static analysis (Slither, zero unaddressed high/medium), an adversarial manual pass over every contract, and 119 unit / fuzz / invariant / lifecycle tests. Two Medium accounting issues were found and fixed, each now covered by a regression test. No Critical or High issue was substantiated, and no path to direct theft of user funds was found.',

  partnersTitle: 'Infrastructure partners',
  partnersIntro:
    'KUDAN operates its off-chain and research infrastructure through two certified partner programs. Neither touches user funds or on-chain parameters — both are operational, not custodial.',
  partners: [
    {
      k: 'ORACLE PARTNERNETWORK',
      v: 'OPN · LEVEL 2 PARTNER',
      body:
        'Certified Oracle Cloud architecture and enterprise SLAs for the off-chain stack — indexers, liquidation keepers, monitoring and alerting. Distinct from the on-chain price oracles (Chainlink × Pyth).',
    },
    {
      k: 'NVIDIA PARTNER NETWORK',
      v: 'NPN · PARTNER',
      body:
        'Partner resources and ecosystem tooling for the GPU-sector risk research and simulation workloads behind the risk engine. Does not issue or endorse xNVDA; changes nothing on-chain.',
    },
  ],

  findingsTitle: 'Findings',
  findingsIntro: 'All confirmed findings, each reproduced with a test then fixed and re-verified.',
  findings: [
    {
      sev: 'med',
      sevLabel: 'MEDIUM',
      title: 'Staking fee cut leaked to LPs when no active stakers',
      loc: 'KudanVault.harvestFees · KudanStaking.notifyFee',
      body:
        'harvestFees debited the 25% staking allocation before notifyFee, which no-ops when there are no active stakers — the cut silently became LP yield. Fixed: notifyFee returns the accepted amount and the vault only streams (and debits) when active stakers exist, keeping the cut owed otherwise. CEI-clean.',
      status: 'FIXED · regression test',
    },
    {
      sev: 'med',
      sevLabel: 'MEDIUM',
      title: 'Bad-debt write-off stranded by dust in a second market',
      loc: 'KudanVault._absorbBadDebt',
      body:
        'The socialization guard returned early if any market held nonzero collateral units, so 1 wei of dust in a second market could strand an insolvent position forever, leaving phantom debt in totalAssets. Fixed: the guard now triggers on residual collateral value below a dust threshold, not unit count.',
      status: 'FIXED · regression test',
    },
    {
      sev: 'info',
      sevLabel: 'HARDENING',
      title: 'Non-18-decimal USDG would break valuation',
      loc: 'KudanVault constructor',
      body:
        'Collateral is valued in 1e18 USD and compared directly to USDG debt with no decimal normalization. The constructor now reverts (BadDecimals) unless USDG has 18 decimals, removing a deploy-time misconfiguration risk.',
      status: 'FIXED',
    },
    {
      sev: 'info',
      sevLabel: 'HARDENING',
      title: 'Zero TWAP price could brick repay / write-off',
      loc: 'KudanVault.repay · _absorbBadDebt',
      body:
        'A degenerate zero return from the $KUDAN TWAP would revert with a division error. Both paths now revert explicitly (BadTwap) with a zero-price guard.',
      status: 'FIXED',
    },
    {
      sev: 'low',
      sevLabel: 'NOTE',
      title: 'Insurance pool converts to buyback, not direct supplier make-whole',
      loc: 'KudanVault._absorbBadDebt → KudanStaking.slash',
      body:
        'On bad debt, slashed $KUDAN routes to the buyback accumulator rather than directly compensating USDG suppliers. This is by design (buyback pressure + first-loss capital) and documented here so the "insurance" framing is not overread as direct supplier reimbursement.',
      status: 'DOCUMENTED · by design',
    },
  ],

  methodTitle: 'Methodology',
  method: [
    'Static analysis with Slither — zero unaddressed high/medium; intentional patterns triaged inline with justification.',
    'Manual adversarial review of every contract: reentrancy/CEI, accounting drift, liquidation edge cases, oracle handling, ERC4626 share math, access control, griefing.',
    'Property testing: fuzz (rate monotonicity, accrual, LTV cap, HF, liquidation soundness, ERC4626 round-trips) and invariants (collateral accounting, debt ≤ supply, share solvency).',
    'Lifecycle integration test end to end: deposit → borrow → regime change → earnings → HF drop → liquidation → bad-debt slash.',
  ],

  soundTitle: 'What is sound',
  sound:
    'Pool-U compounding-index math and the 50/25/25 fee split are self-consistent; borrowed liquidity and the fee reserve cannot be withdrawn (maxWithdraw clamps to available cash). Interest cannot be bypassed by toggling payInKudan (gated on zero debt), and pending pool-K interest is synced on every position-touching path. Reentrancy is covered by nonReentrant + CEI throughout; the staking accumulator tracks pooled balance internally, defeating share-donation attacks. The dead-shares first-deposit guard, cooldown-aware slashing with an anti-brick dust floor, UniV3 negative-tick rounding, and the Pyth confidence/deviation checks all verified correct. The liquidation seize-cap with pro-rata repay down-scaling cannot over-seize or bypass the close factor. Access control is clean: timelock owner, guardian limited to pausing deposits and borrows only.',
};

const zh: AuditDict = {
  title: '安全审计',
  subtitle: 'KUDAN 合约的对抗性审查 — 发现、修复与覆盖率。',
  scope:
    '范围：KudanVault、KudanStaking、OracleRouter、RegimeController、KudanToken、UniV3Twap（Solidity 0.8.24）。',
  by: '内部安全审查 · KUDAN 团队',
  byLabel: '审查',
  disclaimerTitle: '重要提示',
  disclaimer:
    '这是 KUDAN 团队进行的内部第一方安全审查 — 并非独立的第三方审计，也不构成安全保证。目前尚未委托外部审计；一旦进行，其完整报告将在此发布。使用实验性软件风险自负。',

  scores: [
    { v: '119', k: '通过的测试', ok: true },
    { v: '0', k: '未处理的高/中危', ok: true },
    { v: '2', k: '已修复的发现' },
    { v: '≥91%', k: '金库覆盖率' },
  ],

  sumTitle: '概要',
  sumBody:
    '本次审查结合了静态分析（Slither，零未处理高/中危）、对每个合约的对抗性人工审查，以及 119 项单元/模糊/不变量/生命周期测试。发现并修复了两个中危会计问题，均已由回归测试覆盖。未证实任何严重或高危问题，也未发现可直接盗取用户资金的路径。',

  partnersTitle: '基础设施合作伙伴',
  partnersIntro:
    'KUDAN 通过两个认证合作伙伴项目运营其链下与研究基础设施。两者都不接触用户资金或链上参数 — 均为运维层面，而非托管。',
  partners: [
    {
      k: 'ORACLE 合作伙伴网络',
      v: 'OPN · LEVEL 2 认证合作伙伴',
      body:
        '为链下技术栈（索引器、清算机器人、监控与告警）提供经认证的 Oracle Cloud 架构与企业级 SLA。与链上价格预言机（Chainlink × Pyth）不同。',
    },
    {
      k: 'NVIDIA 合作伙伴网络',
      v: 'NPN · 认证合作伙伴',
      body:
        '为风险引擎背后的 GPU 板块风险研究与模拟计算提供合作伙伴资源与生态工具。不发行也不背书 xNVDA；不改变任何链上参数。',
    },
  ],

  findingsTitle: '发现',
  findingsIntro: '所有确认的发现，均先以测试复现，再修复并重新验证。',
  findings: [
    {
      sev: 'med',
      sevLabel: '中危',
      title: '无活跃质押者时质押费用被泄漏给出借人',
      loc: 'KudanVault.harvestFees · KudanStaking.notifyFee',
      body:
        'harvestFees 在调用 notifyFee 之前就扣减了 25% 的质押分成，而当没有活跃质押者时 notifyFee 不执行任何操作 — 该分成被悄悄计入出借人收益。已修复：notifyFee 返回实际接受的金额，金库仅在存在活跃质押者时才发放并扣减，否则保留该分成。符合 CEI。',
      status: '已修复 · 回归测试',
    },
    {
      sev: 'med',
      sevLabel: '中危',
      title: '第二市场的粉尘导致坏账核销被搁置',
      loc: 'KudanVault._absorbBadDebt',
      body:
        '社会化保护在任一市场持有非零抵押品「数量」时提前返回，因此第二市场中 1 wei 的粉尘可能使一个资不抵债的仓位永远无法核销，在 totalAssets 中留下幻影债务。已修复：改为在剩余抵押品「价值」低于粉尘阈值时触发，而非按数量。',
      status: '已修复 · 回归测试',
    },
    {
      sev: 'info',
      sevLabel: '加固',
      title: '非 18 位小数的 USDG 会破坏估值',
      loc: 'KudanVault 构造函数',
      body:
        '抵押品以 1e18 美元计价并直接与 USDG 债务比较，未做小数位归一化。构造函数现在会在 USDG 非 18 位小数时回滚（BadDecimals），消除部署期的错误配置风险。',
      status: '已修复',
    },
    {
      sev: 'info',
      sevLabel: '加固',
      title: 'TWAP 价格为零会阻断还款/核销',
      loc: 'KudanVault.repay · _absorbBadDebt',
      body:
        '$KUDAN TWAP 返回退化的零值会因除零而回滚。两条路径现在都带有零价格保护并显式回滚（BadTwap）。',
      status: '已修复',
    },
    {
      sev: 'low',
      sevLabel: '说明',
      title: '保险池转为回购，而非直接补偿出借人',
      loc: 'KudanVault._absorbBadDebt → KudanStaking.slash',
      body:
        '发生坏账时，被罚没的 $KUDAN 流入回购累积池，而非直接补偿 USDG 出借人。这是设计使然（回购压力 + 第一损失资本），在此说明，以免将「保险」理解为对出借人的直接赔付。',
      status: '已说明 · 设计如此',
    },
  ],

  methodTitle: '方法论',
  method: [
    'Slither 静态分析 — 零未处理高/中危；有意为之的模式已在代码内附理由标注。',
    '对每个合约的人工对抗性审查：重入/CEI、会计漂移、清算边界、预言机处理、ERC4626 份额计算、访问控制、干扰攻击。',
    '属性测试：模糊测试（利率单调性、计息、LTV 上限、健康因子、清算合理性、ERC4626 往返）与不变量（抵押品会计、债务 ≤ 供给、份额偿付能力）。',
    '端到端生命周期集成测试：存入 → 借款 → 状态切换 → 财报 → HF 下跌 → 清算 → 坏账罚没。',
  ],

  soundTitle: '哪些是稳健的',
  sound:
    'Pool-U 的复利指数计算与 50/25/25 费用分配自洽；借出的流动性和费用储备无法被提取（maxWithdraw 限制在可用现金内）。切换 payInKudan 无法绕过利息（以零债务为前提），且每条触及仓位的路径都会同步待结 pool-K 利息。全程以 nonReentrant + CEI 覆盖重入；质押累积器内部记录池内余额，挫败份额捐赠攻击。首笔存入的死份额保护、感知冷却期的罚没与防砖粉尘下限、UniV3 负 tick 取整，以及 Pyth 置信度/偏差检查均验证正确。带上限的清算与按比例缩减还款不会超额没收或绕过平仓系数。访问控制清晰：时间锁所有者，守护者仅限暂停存入与借款。',
};

export const auditDict: Record<Lang, AuditDict> = { en, zh };
export type { AuditDict };
