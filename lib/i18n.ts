export type Lang = 'en' | 'fr';

/**
 * All translatable copy for the landing page. English is the default;
 * French is the alternate language, extracted verbatim from the source
 * page's inline T array.
 * Keys suffixed `Html` contain trusted, author-controlled inline markup
 * (<b>, <span class="…">) preserved verbatim from the source page and are
 * rendered with dangerouslySetInnerHTML.
 */
const en = {
  navProtocol: 'PROTOCOL',
  navSimulator: 'SIMULATOR',
  navRisk: 'RISK ENGINE',
  launchApp: 'LAUNCH APP →',

  heroKicker: 'LIVE ON ROBINHOOD CHAIN · COLLATERAL BRIDGED FROM SOLANA',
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
    'Integrations of public, permissionless infrastructure — not partnerships or endorsements.',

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

  finalH2a: 'Your silicon.',
  finalH2b: 'Your liquidity. 24/7.',
  finalSub: 'Mainnet live on Robinhood Chain. Connect your Robinhood Wallet and take the rank.',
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

const fr: Dict = {
  navProtocol: 'PROTOCOLE',
  navSimulator: 'SIMULATEUR',
  navRisk: 'MOTEUR DE RISQUE',
  launchApp: "LANCER L'APP →",

  heroKicker: 'EN LIGNE SUR ROBINHOOD CHAIN · COLLATÉRAL BRIDGÉ DEPUIS SOLANA',
  h1a: 'EMPRUNTE SUR',
  h1b: 'LE SILICIUM.',
  h1c: 'GARDE LE',
  h1d: 'RANG.',
  heroJpA: 'NEUVIÈME DAN — ',
  heroJpB: 'le rang suprême',
  heroJpC: ' — du lending',
  heroSubHtml:
    "Dépose des <b>xStocks</b> — xNVDA, xTSLA, xAAPL, les actions tokenisées DEX-natives de Solana — bridgées via LayerZero, ou des <b>Stock Tokens</b> Robinhood en direct. Emprunte de l'<b>USDG</b> sur Robinhood Chain, 24/7. Stake du <b>$KUDAN</b> pour booster ton levier et assurer le bridge.",
  ctaDeposit: 'DÉPOSER DES xSTOCKS →',
  ctaDocs: 'LIRE LA DOC',
  metaApr: "APR d'emprunt",
  metaLtv: 'LTV max staké',

  protocolEyebrow: 'LE PROTOCOLE',
  protocolH2a: 'Quatre gestes.',
  protocolH2b: 'Deux chaînes. Zéro horaires de marché.',
  protocolSubHtml:
    'La liquidité la plus profonde des actions tokenisées vit sur les DEX Solana. Les rails financiers vivent sur Robinhood Chain. KUDAN relie les deux — et met le <b style="color:var(--paper)">$KUDAN</b> au travail à chaque étape.',
  stepTitles: ['BRIDGE', 'DÉPÔT', 'EMPRUNT', 'TIENS TON RANG'],
  stepBodiesHtml: [
    'Envoie tes <b>xStocks</b> (xNVDA, xTSLA, xAAPL…) depuis ton wallet Solana via <b>LayerZero</b>. Une tx — le collatéral atterrit sur Robinhood Chain. <span class="sol-badge">RAIL SOL</span>',
    'xStocks bridgés — ou <b>Stock Tokens</b> Robinhood déposés en natif, sans bridge. Prix par double oracle <b>Chainlink × Pyth</b>. <span class="rh-badge">RAIL RH</span>',
    "Tire de l'<b>USDG</b> jusqu'à ton LTV dynamique, streamé par bloc — <b>100ms</b>. Paie les intérêts en <b>$KUDAN</b> pour −20% de taux à vie.",
    'Ton health factor est un <b>rang dan</b>. Passe sous le shodan et le moteur te rétrograde — liquidations via <b>Uniswap</b> sur Robinhood Chain, assurées par le <b>$KUDAN</b> staké.',
  ],

  railsH2a: 'Liquidité Solana.',
  railsH2b: 'Règlement Robinhood.',
  railsSub:
    "Les xStocks s'échangent sur les DEX Solana avec les carnets d'actions tokenisées les plus profonds de la crypto. KUDAN les verrouille là-bas, mint le collatéral canonique sur Robinhood Chain, et règle tout — dette, intérêts, liquidations — là où sont les rails financiers.",

  stackEyebrow: 'KUDAN EXPLOITE',
  stackH2a: 'Construit sur des rails ',
  stackH2b: 'qui ont déjà gagné.',
  stackSub:
    "Tout ce que KUDAN exploite est de l'infrastructure publique, live et auditée — rien de custom là où le custom n'est pas nécessaire.",
  stackFineprint:
    "Intégrations d'infrastructure publique et permissionless — pas des partenariats ni des endorsements.",

  demoEyebrow: 'SIMULATEUR LIVE',
  demoH2a: 'Teste ta position ',
  demoH2b: "avant de l'ouvrir.",
  demoSub:
    'Le moteur de risque complet, dans ton navigateur. Choisis un xStock, bouge les sliders, change le régime, regarde ton rang évoluer.',
  simDeposit: 'DÉPÔT ·',
  simBorrow: 'EMPRUNT · % DU MAX',
  simRegime: 'RÉGIME DE MARCHÉ',
  simNoteHtml:
    "Les actions sous-jacentes ne cotent que <b>09:30–16:00 NY</b>. KUDAN ne dort jamais — le LTV se resserre quand l'oracle peut gapper, et les tickers volatils prennent un haircut (xMSTR tourne à 75% du barème). Staker du <b>$KUDAN</b> monte ton plafond et baisse ton taux.",

  riskEyebrow: 'MOTEUR DE RISQUE HORAIRE',
  riskH2a: "L'horloge fait ",
  riskH2b: 'partie du collatéral.',
  riskSubHtml:
    "Tous les autres marchés de lending pricent l'utilisation. KUDAN price aussi <b style=\"color:var(--paper)\">le temps</b> — parce qu'une action qui peut gapper de 12% à l'ouverture du lundi n'est pas le même collatéral un samedi soir.",
  riskItems: [
    { h: 'MARCHÉ OUVERT', p: "L'oracle suit le carnet en direct. Levier max débloqué." },
    { h: 'APRÈS CLÔTURE', p: "Signal ADR/futures mince. Le buffer s'élargit." },
    { h: 'WEEK-END', p: "62 heures de risque de gap jusqu'à la cloche du lundi." },
    { h: 'ALERTE RÉSULTATS · T-48H', p: "NVDA publie. Le moteur s'arme automatiquement." },
  ],

  ranksEyebrow: 'LE SYSTÈME DAN',
  ranksH2a: 'Neuf rangs. ',
  ranksH2b: 'Une échelle.',
  ranksSub:
    'Ton health factor, mappé sur les grades dan classiques. Chaque position sur KUDAN porte un rang — visible onchain, porté comme une ceinture.',

  tokenH2a: 'Pas un sticker de gouvernance. ',
  tokenH2b: 'Une pièce du moteur.',
  tokenSub:
    "Le $KUDAN vit dans la machine : staké, il assure le bridge Solana en capital first-loss et touche des fees réelles. Dépensé, il coupe ton taux d'emprunt de −20%. Trois sources de revenus — spread d'intérêts, pénalités de liquidation, fees de bridge — alimentent un seul flywheel.",

  finalH2a: 'Ton silicium.',
  finalH2b: 'Ta liquidité. 24/7.',
  finalSub: 'Mainnet en ligne sur Robinhood Chain. Connecte ton Robinhood Wallet et prends le rang.',
  finalCta1: 'LANCER KUDAN →',
  finalCta2: 'REJOINDRE LE DOJO · X',

  legal:
    "KUDAN est un logiciel expérimental réglé sur Robinhood Chain, avec du collatéral bridgé depuis Solana. Les xStocks et Stock Tokens Robinhood sont des produits d'exposition tokenisés émis par des tiers — pas des actions, pas de droits de vote, indisponibles aux personnes U.S. et restreints dans certaines juridictions. Les bridges cross-chain portent un risque additionnel de smart contract et de messaging, partiellement couvert par le pool d'assurance $KUDAN staké. Rien ici n'est un conseil financier. Les rangs peuvent tomber.",

  descs: [
    'Sur le fil. Une bougie rouge de la vente forcée.',
    'Glace fine. Un simple repli te rétrograde.',
    'Survit à -10%, pas à un mauvais print.',
    'Levier standard. Attention aux earnings.',
    'Position équilibrée. De la marge pour la volatilité.',
    'Marge confortable. Un gap de -30% passe.',
    'Garde solide. Le régime week-end te touche à peine.',
    'Quasi inébranlable. Conçu pour les cygnes noirs.',
    'Rang maximum. La position domine le marché.',
  ],
};

export const dict: Record<Lang, Dict> = { en, fr };
