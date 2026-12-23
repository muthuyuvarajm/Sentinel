export type VoiceActionId =
  | 'nav:overview'
  | 'nav:executive'
  | 'nav:fingerprints'
  | 'nav:honey_traps'
  | 'nav:drift_toolkit'
  | 'nav:vault'
  | 'nav:webhooks'
  | 'nav:ai_studio'
  | 'nav:architecture'
  | 'modal:breach_drill'
  | 'modal:security_chat'
  | 'modal:notifications'
  | 'modal:attacker_link'
  | 'modal:accessibility'
  | 'action:refresh_alerts'
  | 'action:start_demo'
  | 'action:toggle_theme'
  | 'action:set_dark_theme'
  | 'action:set_light_theme'
  | 'filter:severity_critical'
  | 'filter:severity_high'
  | 'filter:status_open'
  | 'filter:reset'
  | 'portal:admin'
  | 'portal:attacker'
  | 'portal:home';

export interface VoiceCommandCatalogItem {
  id: VoiceActionId;
  label: string;
  description: string;
  category: 'Navigation' | 'Incident Action' | 'Alert Filter' | 'Workspace';
  examplePhrase: string;
  requiresAdminPortal: boolean;
  keywords: string[];
  phrases: string[];
}

export interface ParsedVoiceCommand {
  item: VoiceCommandCatalogItem;
  score: number;
  matchedQuery: string;
}

export const VOICE_COMMAND_CATALOG: VoiceCommandCatalogItem[] = [
  {
    id: 'modal:breach_drill',
    label: 'Run Breach Drill',
    description: 'Open the controlled multi-system breach drill sandbox launcher',
    category: 'Incident Action',
    examplePhrase: 'Run a breach drill',
    requiresAdminPortal: true,
    phrases: ['run breach drill', 'start breach drill', 'launch breach drill', 'open breach drill', 'simulate breach'],
    keywords: ['breach', 'drill', 'sandbox', 'simulate', 'exercise'],
  },
  {
    id: 'action:refresh_alerts',
    label: 'Sync Live Alerts',
    description: 'Fetch the latest telemetry snapshot and verify SHA-256 vault integrity',
    category: 'Incident Action',
    examplePhrase: 'Refresh alerts now',
    requiresAdminPortal: true,
    phrases: ['refresh alerts', 'sync alerts', 'reload alerts', 'update telemetry', 'sync now'],
    keywords: ['refresh', 'sync', 'reload', 'poll', 'latest'],
  },
  {
    id: 'filter:severity_critical',
    label: 'Filter Critical Alerts',
    description: 'Jump to Overview and isolate critical-severity security incidents',
    category: 'Alert Filter',
    examplePhrase: 'Show critical alerts',
    requiresAdminPortal: true,
    phrases: ['show critical alerts', 'filter critical alerts', 'only critical', 'critical incidents'],
    keywords: ['critical', 'urgent', 'severe', 'filter'],
  },
  {
    id: 'filter:severity_high',
    label: 'Filter High Severity Alerts',
    description: 'Jump to Overview and isolate high-severity incidents',
    category: 'Alert Filter',
    examplePhrase: 'Filter high severity alerts',
    requiresAdminPortal: true,
    phrases: ['show high alerts', 'filter high alerts', 'high severity'],
    keywords: ['high', 'severity', 'filter'],
  },
  {
    id: 'filter:status_open',
    label: 'Show Open Alerts',
    description: 'Filter the alert queue to active open incidents awaiting triage',
    category: 'Alert Filter',
    examplePhrase: 'Show open alerts',
    requiresAdminPortal: true,
    phrases: ['show open alerts', 'filter open alerts', 'open incidents', 'unresolved alerts'],
    keywords: ['open', 'unresolved', 'active', 'queue'],
  },
  {
    id: 'filter:reset',
    label: 'Reset Alert Filters',
    description: 'Clear all active alert search, severity, IP, and hour filters',
    category: 'Alert Filter',
    examplePhrase: 'Clear alert filters',
    requiresAdminPortal: true,
    phrases: ['reset filters', 'clear filters', 'clear alert filters', 'show all alerts'],
    keywords: ['reset', 'clear', 'all', 'filters'],
  },
  {
    id: 'nav:overview',
    label: 'Overview & Alerts',
    description: 'Open the SecOps triage queue, hourly anomaly heatmap, and inspector',
    category: 'Navigation',
    examplePhrase: 'Go to overview alerts',
    requiresAdminPortal: true,
    phrases: ['go to overview', 'open overview', 'show alerts', 'alert queue', 'heatmap'],
    keywords: ['overview', 'alerts', 'triage', 'heatmap', 'dashboard'],
  },
  {
    id: 'nav:executive',
    label: 'Executive & Board Portal',
    description: 'Open CFO payment holds, breach clocks, and board governance view',
    category: 'Navigation',
    examplePhrase: 'Open executive portal',
    requiresAdminPortal: true,
    phrases: ['open executive', 'executive portal', 'board view', 'cfo view', 'payment holds'],
    keywords: ['executive', 'board', 'cfo', 'legal', 'payment', 'holds'],
  },
  {
    id: 'nav:fingerprints',
    label: 'Machine Fingerprints',
    description: 'Inspect API key behavioral baselines, off-hours spikes, and known IPs',
    category: 'Navigation',
    examplePhrase: 'Show machine fingerprints',
    requiresAdminPortal: true,
    phrases: ['show fingerprints', 'open fingerprints', 'machine identity', 'behavioral baselines'],
    keywords: ['fingerprint', 'fingerprints', 'machine', 'baseline', 'behavior'],
  },
  {
    id: 'nav:honey_traps',
    label: 'Stealth Honey Traps',
    description: 'Manage decoy credentials, ERP honey vendors, and intruder lockouts',
    category: 'Navigation',
    examplePhrase: 'Open honey traps',
    requiresAdminPortal: true,
    phrases: ['open honey traps', 'show honey traps', 'decoy keys', 'stealth traps'],
    keywords: ['honey', 'trap', 'traps', 'decoy', 'bait'],
  },
  {
    id: 'nav:drift_toolkit',
    label: 'Control Drift & Evidence',
    description: 'Review compliance assertions, ticket secret scanner, and 72h evidence packs',
    category: 'Navigation',
    examplePhrase: 'Open control drift',
    requiresAdminPortal: true,
    phrases: ['open control drift', 'show control drift', 'compliance audit', 'evidence pack', 'scan ticket'],
    keywords: ['drift', 'compliance', 'audit', 'evidence', 'ticket', 'scanner'],
  },
  {
    id: 'nav:vault',
    label: 'Hash-Chained Log Vault',
    description: 'Inspect tamper-evident SHA-256 audit log entries and edge redaction ingest',
    category: 'Navigation',
    examplePhrase: 'Open log vault',
    requiresAdminPortal: true,
    phrases: ['open log vault', 'open vault', 'show audit log', 'hash chain', 'inspect logs'],
    keywords: ['vault', 'log', 'logs', 'sha256', 'chain', 'ingest'],
  },
  {
    id: 'nav:webhooks',
    label: 'Webhooks & Push Alerts',
    description: 'Configure HMAC-SHA256 webhook receivers and live notification preferences',
    category: 'Navigation',
    examplePhrase: 'Open webhooks',
    requiresAdminPortal: true,
    phrases: ['open webhooks', 'show webhooks', 'webhook deliveries', 'push settings'],
    keywords: ['webhook', 'webhooks', 'slack', 'pagerduty', 'delivery'],
  },
  {
    id: 'nav:ai_studio',
    label: 'AI Command Studio',
    description: 'Open multimodal Voice Live, Audio Transcription, Maps, Image, and Video tools',
    category: 'Navigation',
    examplePhrase: 'Open AI studio',
    requiresAdminPortal: true,
    phrases: ['open ai studio', 'ai command studio', 'voice briefing', 'maps grounding', 'transcribe audio'],
    keywords: ['studio', 'multimodal', 'maps', 'transcribe', 'video', 'image'],
  },
  {
    id: 'nav:architecture',
    label: 'Architecture & BYOK',
    description: 'View regional data-plane separation, edge HMAC redaction, and KMS keys',
    category: 'Navigation',
    examplePhrase: 'Show architecture',
    requiresAdminPortal: true,
    phrases: ['show architecture', 'open architecture', 'byok kms', 'data residency'],
    keywords: ['architecture', 'byok', 'kms', 'residency', 'integration'],
  },
  {
    id: 'modal:security_chat',
    label: 'Open Security Analyst AI',
    description: 'Launch the telemetry-grounded Sentinel Security & Governance chat drawer',
    category: 'Incident Action',
    examplePhrase: 'Ask security analyst',
    requiresAdminPortal: true,
    phrases: ['open security chat', 'ask security analyst', 'open analyst ai', 'start chat'],
    keywords: ['chat', 'analyst', 'ask', 'assistant'],
  },
  {
    id: 'modal:notifications',
    label: 'Open Push Notification Drawer',
    description: 'View recent real-time WebSocket security push notifications',
    category: 'Incident Action',
    examplePhrase: 'Open notifications',
    requiresAdminPortal: true,
    phrases: ['open notifications', 'show notifications', 'push alerts', 'notification drawer'],
    keywords: ['notification', 'notifications', 'push', 'bell', 'unread'],
  },
  {
    id: 'modal:attacker_link',
    label: 'Connect Phone Attacker',
    description: 'Open QR / direct link modal to launch the live red-team attacker simulator',
    category: 'Incident Action',
    examplePhrase: 'Connect phone attacker',
    requiresAdminPortal: true,
    phrases: ['connect phone', 'open attacker link', 'phone attacker', 'red team link'],
    keywords: ['phone', 'attacker', 'red', 'team', 'qr'],
  },
  {
    id: 'action:start_demo',
    label: 'Start 3-Minute Guided Demo',
    description: 'Launch the interactive Harbor & Finch incident response walkthrough',
    category: 'Incident Action',
    examplePhrase: 'Start guided demo',
    requiresAdminPortal: true,
    phrases: ['start demo', 'launch demo', 'guided demo', 'presenter mode'],
    keywords: ['demo', 'walkthrough', 'presenter', 'tour'],
  },
  {
    id: 'action:set_dark_theme',
    label: 'Switch to Dark Mode',
    description: 'Activate the Obsidian Slate high-contrast dark theme',
    category: 'Workspace',
    examplePhrase: 'Switch to dark mode',
    requiresAdminPortal: false,
    phrases: ['dark mode', 'switch to dark', 'enable dark theme', 'night mode'],
    keywords: ['dark', 'night', 'obsidian'],
  },
  {
    id: 'action:set_light_theme',
    label: 'Switch to Light Mode',
    description: 'Activate the Porcelain & Electric Cobalt light theme',
    category: 'Workspace',
    examplePhrase: 'Switch to light mode',
    requiresAdminPortal: false,
    phrases: ['light mode', 'switch to light', 'enable light theme', 'day mode'],
    keywords: ['light', 'day', 'porcelain'],
  },
  {
    id: 'action:toggle_theme',
    label: 'Toggle Color Theme',
    description: 'Switch between Light Mode and Dark Mode',
    category: 'Workspace',
    examplePhrase: 'Toggle theme',
    requiresAdminPortal: false,
    phrases: ['toggle theme', 'switch theme', 'change theme'],
    keywords: ['theme', 'toggle', 'appearance'],
  },
  {
    id: 'modal:accessibility',
    label: 'Accessibility & Display Settings',
    description: 'Configure WCAG AAA high contrast, text size scale, and reduced motion',
    category: 'Workspace',
    examplePhrase: 'Open accessibility settings',
    requiresAdminPortal: false,
    phrases: ['open accessibility', 'accessibility settings', 'high contrast', 'text size', 'reduce motion'],
    keywords: ['accessibility', 'contrast', 'motion', 'font', 'a11y'],
  },
  {
    id: 'portal:admin',
    label: 'Enter Admin Portal',
    description: 'Open or sign in to the unified Sentinel Admin Management Portal',
    category: 'Workspace',
    examplePhrase: 'Open admin portal',
    requiresAdminPortal: false,
    phrases: ['open admin portal', 'enter admin', 'sign in admin'],
    keywords: ['admin', 'console', 'portal'],
  },
  {
    id: 'portal:attacker',
    label: 'Enter Demo Attacker Portal',
    description: 'Open the interactive Red-Team Demo Attacker simulator',
    category: 'Workspace',
    examplePhrase: 'Open demo attacker',
    requiresAdminPortal: false,
    phrases: ['open demo attacker', 'enter attacker portal', 'launch attacker'],
    keywords: ['attacker', 'simulate', 'probe'],
  },
  {
    id: 'portal:home',
    label: 'Return to Landing Page',
    description: 'Navigate back to the Sentinel start and portal overview screen',
    category: 'Workspace',
    examplePhrase: 'Go back home',
    requiresAdminPortal: false,
    phrases: ['go home', 'landing page', 'start page', 'back to home'],
    keywords: ['home', 'landing', 'start'],
  },
];

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Matches a spoken or typed natural-language phrase against Sentinel's command catalog.
 * Returns ranked matches sorted by descending relevance score.
 */
export function matchVoiceCommands(
  rawQuery: string,
  options?: { isInAdminPortal?: boolean; limit?: number },
): ParsedVoiceCommand[] {
  const isInAdminPortal = options?.isInAdminPortal ?? true;
  const limit = options?.limit ?? 8;
  const normalized = normalizeText(rawQuery);

  const eligibleCatalog = VOICE_COMMAND_CATALOG.filter(
    (item) => isInAdminPortal || !item.requiresAdminPortal,
  );

  if (!normalized) {
    return eligibleCatalog.slice(0, limit).map((item) => ({
      item,
      score: 1,
      matchedQuery: '',
    }));
  }

  const tokens = normalized.split(' ').filter((t) => t.length > 0);
  const scored: ParsedVoiceCommand[] = [];

  for (const item of eligibleCatalog) {
    let score = 0;
    const labelNorm = normalizeText(item.label);
    const descNorm = normalizeText(item.description);

    // Exact or substring phrase match (highest precision)
    for (const phrase of item.phrases) {
      const pNorm = normalizeText(phrase);
      if (normalized === pNorm) {
        score = Math.max(score, 100);
      } else if (normalized.includes(pNorm) || pNorm.includes(normalized)) {
        score = Math.max(score, 78);
      }
    }

    if (labelNorm.includes(normalized)) {
      score = Math.max(score, 72);
    }

    // Token-level overlap across keywords, label, phrases, and description
    let tokenHits = 0;
    for (const token of tokens) {
      if (token.length < 2) continue;
      if (item.keywords.some((k) => k === token)) {
        score += 26;
        tokenHits += 1;
      } else if (item.keywords.some((k) => k.startsWith(token) || token.startsWith(k))) {
        score += 18;
        tokenHits += 1;
      } else if (labelNorm.includes(token)) {
        score += 15;
        tokenHits += 1;
      } else if (descNorm.includes(token)) {
        score += 7;
        tokenHits += 1;
      }
    }

    // Bonus when all meaningful tokens matched
    const meaningfulCount = tokens.filter((t) => t.length >= 2).length;
    if (meaningfulCount > 0 && tokenHits >= meaningfulCount) {
      score += 16;
    }

    if (score >= 18) {
      scored.push({ item, score, matchedQuery: normalized });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label));
  return scored.slice(0, limit);
}

/**
 * Returns the single best high-confidence action for a natural-language utterance, or null if ambiguous.
 */
export function resolveTopVoiceCommand(
  rawQuery: string,
  options?: { isInAdminPortal?: boolean },
): ParsedVoiceCommand | null {
  const matches = matchVoiceCommands(rawQuery, { ...options, limit: 1 });
  if (matches.length === 0) return null;
  return matches[0].score >= 28 ? matches[0] : null;
}
