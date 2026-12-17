import { classifyScore, resolveThresholds } from "./config";
import { analyzeMessage } from "./engine";
import { analyzeRegionalText, detectLanguages } from "./regional";
import type {
  AnalysisResult,
  Finding,
  InputType,
  RecommendationKey,
  RiskLevel,
  ScamType,
  Thresholds,
} from "./types";

export interface ConversationMessage {
  id: string;
  text: string;
  timestamp?: string;
}

export type ConversationStageNumber = 1 | 2 | 3 | 4 | 5 | 6;

export interface ConversationStageHit {
  stage: ConversationStageNumber;
  messageIndex: number;
  messageId: string;
  points: number;
  evidence: string[];
}

export interface ConversationTimelineItem {
  index: number;
  messageId: string;
  timestamp?: string;
  text: string;
  stages: ConversationStageNumber[];
  messageRiskScore: number;
  messageLevel: RiskLevel;
}

export type ConversationExplanationKey =
  | "conversation.explain.credential"
  | "conversation.explain.payment"
  | "conversation.explain.urgency"
  | "conversation.explain.impersonation"
  | "conversation.explain.paymentGeneric"
  | "conversation.explain.low";

export interface ConversationAnalysis {
  id: string;
  inputType: InputType;
  analysedAt: string;
  messageCount: number;
  score: number;
  level: RiskLevel;
  thresholds: Thresholds;
  scamType: ScamType;
  stages: ConversationStageHit[];
  detectedStages: ConversationStageNumber[];
  timeline: ConversationTimelineItem[];
  evidence: Array<{ messageIndex: number; quote: string; stage?: ConversationStageNumber }>;
  explanationKey: ConversationExplanationKey;
  explanationParams?: Record<string, string | number>;
  recommendationKeys: RecommendationKey[];
  messageResults: Array<{
    index: number;
    score: number;
    level: RiskLevel;
    scamType: ScamType;
    ruleIds: string[];
    evidence: string[];
  }>;
  inputText: string;
  originalPreserved: boolean;
  notDefinitive: true;
}

const STAGE_POINTS: Record<ConversationStageNumber, number> = {
  1: 10,
  2: 8,
  3: 14,
  4: 35,
  5: 18,
  6: 30,
};

interface StageDef {
  stage: ConversationStageNumber;
  patterns: RegExp[];
}

const STAGE_DEFS: StageDef[] = [
  {
    stage: 1,
    patterns: [
      /(?:calling from|i am from|i am calling|this is|speaking from|representative|executive|officer|official|support team|customer (?:care|support)|helpdesk).{0,45}(?:sbi|state bank|hdfc|icici|axis|kotak|pnb|bank|upi|paytm|phonepe|gpay|google pay|rbi|income tax|government|govt|electricity|police|court|amazon|flipkart)/iu,
      /(?:sbi|hdfc|icici|axis|kotak|pnb|bank|rbi|income tax|government|electricity|police|court|paytm|phonepe).{0,35}(?:customer (?:care|support)|official|executive|officer|representative|team|department)/iu,
      /(?:मैं|यहाँ|यहां|నేను|ఇక్కడి|நான்|ಞಾನು|ನಾನು|ഞാൻ|আমি|मी).{0,30}(?:बैंक|बैंक से|एसबीआई|बिजली विभाग|పోలీస్|బ్యాంక్|కస్టమర్ కేర్|విద్యుత్|வங்கி|ಬ್ಯಾಂಕ್|ബാങ്ക്|ব্যাংক|बँक|सरकार|ప్రభుత్వం|போலீஸ்|ಪೊಲೀಸ್|পুলিশ|पोलीस)/iu,
    ],
  },
  {
    stage: 2,
    patterns: [
      /\bkyc\b.{0,35}(?:pending|expired|incomplete|not updated|verification|verify|update|required|needed)/iu,
      /(?:pending|incomplete|expired|verify|update|complete).{0,25}\bkyc\b/iu,
      /(?:employee id|employee code|case number|complaint number|reference number|registration number|badge|verification code).{0,30}(?:is|:|-)?\s*[a-z0-9-]+/iu,
      /(?:केवाईसी|केवायसी).{0,30}(?:लंबित|अपूर्ण|समाप्त|सत्यापन|अपडेट)/iu,
      /(?:కేవైసీ|కెవైసీ).{0,30}(?:పెండింగ్|అసంపూర్ణ|నవీకరణ|ధృవీకరణ)/iu,
      /(?:கேஒய்சி|கே.ஒய்.சி).{0,30}(?:நிலுவை|சரிபார்ப்பு|புதுப்பிக்க)/iu,
      /(?:ಕೆವೈಸಿ).{0,30}(?:ಬಾಕಿ|ಪರಿಶೀಲನೆ|ನವೀಕರಿಸಿ)/iu,
      /(?:കെവൈസി).{0,30}(?:തീർപ്പാക്കാത്ത|പരിശോധന|അപ്ഡേറ്റ്)/iu,
      /(?:কেওয়াইসি|কেওয়াইসি).{0,30}(?:বাকি|যাচাই|আপডেট)/iu,
      /(?:केवायसी|केवाईसी).{0,30}(?:प्रलंबित|पडताळणी|अपडेट)/iu,
      /kyc.{0,25}(?:pending|update|verify|cheyyandi|karo|kijiye)/iu,
    ],
  },
  {
    stage: 3,
    patterns: [
      /(?:account|a\/c|card|service|connection|electricity|power).{0,35}(?:will be|is going to be|has been|may be|will get|going to be).{0,20}(?:blocked|suspended|deactivated|frozen|closed|disconnected|cut off)/iu,
      /(?:blocked|suspended|deactivated|frozen|closed|disconnected|cut off).{0,30}(?:tonight|today|within \d+ (?:hours|minutes)|immediately)/iu,
      /(?:tonight|within \d+ (?:hours|minutes)|last warning|last chance|final notice|immediately|urgent|act now|else your|otherwise your)/iu,
      /(?:account|kyc|card|electricity).{0,25}(?:block|suspend|disconnect|freeze|close)/iu,
      /(?:खाता|बिजली|कनेक्शन).{0,30}(?:बंद|ब्लॉक|सस्पेंड|काट|निलंबित|आज रात|तुरंत)/iu,
      /(?:ఖాతా|ఖాతా|కరెంట్|విద్యుత్).{0,30}(?:బ్లాక్|నిలిపివే|కట్|నిలిచిపో|ఈరోజే|రాత్రికే|వెంటనే)/iu,
      /(?:கணக்கு|மின்சாரம்).{0,30}(?:முடக்க|நிறுத்த|துண்டிக்க|இன்றே|இன்று இரவு|உடனே)/iu,
      /(?:ಖಾತೆ|ವಿದ್ಯುತ್).{0,30}(?:ಬ್ಲಾಕ್|ನಿರ್ಬಂಧ|ನಿಲ್ಲಿಸ|ಇಂದೇ|ಇಂದು ರಾತ್ರಿ|ತಕ್ಷಣ)/iu,
      /(?:അക്കൗണ്ട്|വൈദ്യുതി).{0,30}(?:ബ്ലോക്ക്|നിർത്ത|വിച്ഛേദ|ഇന്ന് തന്നെ|ഇന്ന് രാത്രി|ഉടൻ)/iu,
      /(?:অ্যাকাউন্ট|বিদ্যুৎ).{0,30}(?:ব্লক|বন্ধ|বিচ্ছিন্ন|আজই|আজ রাতে|এখনই)/iu,
      /(?:खाते|वीज).{0,30}(?:ब्लॉक|बंद|तोड|आजच|आज रात्री|लगेच)/iu,
      /(?:account|kyc).{0,25}(?:block\s*(?:avutundi|avuthundi|agutte|aagum|avum|hobe|ho jayega|ho jayegi|hoil)|suspend\s*ho)/iu,
      /(?:tonight|aaj raat|ee roje|inniki|indhu raatri|innu raatri|aj raatri).{0,30}(?:block|suspend|close|disconnect|band)/iu,
    ],
  },
  {
    stage: 4,
    patterns: [
      /\b(?:otp|one[- ]time password|verification code|upi[\s-]?pin|m-?pin|cvv|atm pin|card pin|net ?banking password|internet banking password|banking password)\b.{0,35}(?:share|send|tell|give|forward|provide|read|enter|type|submit|bhejo|batao|karo|daalo|cheppandi|pampandi|kodi|helu|parayu|ayakkuka|karo|kijiye)/iu,
      /(?:share|send|tell|give|forward|provide|bhejo|batao|cheppandi|pampandi|kodi|parayu|ayakkuka|भेजें|बताएं|शेअर|सांगा).{0,30}\b(?:otp|upi[\s-]?pin|m-?pin|cvv|atm pin|password|verification code|पिन|ओटीपी|పిన్)\b/iu,
      /\b(?:otp|upi[\s-]?pin|pin|pincode)\b.{0,20}(?:பகிர|சொல்ல|ಅನುಪ|ಹಂಚಿಕೊ|പങ്കിട|পেয়ার|শেয়ার|शेअर|सांगा)/iu,
      /\b(?:otp|pin)\b.{0,25}(?:भेजें|बताएं|शेअर|साझा|पाठवा|सांगा|द्या)/iu,
    ],
  },
  {
    stage: 5,
    patterns: [
      /(?:scan|स्कैन|స్కాన్|ஸ்கேன்|ಸ್ಕ್ಯಾನ್|സ്കാൻ|স্ক্যান|स्कॅन).{0,30}\b(?:qr|code|क्यूआर|క్యూఆర్|कोड)\b/iu,
      /\b(?:payment link|pay link|upi link|link to pay|link to complete|click this link|open this link|click here to (?:pay|verify|complete|update))/iu,
      /\b(?:payment|pay|refund|kyc)\b.{0,20}\b(?:link|लिंक|లింక్)\b/iu,
      /(?:collect request|payment request|upi request|send money to|transfer (?:money|amount) to|google pay number|google pay this number|gpay number|pay to this number|phonepe number)/iu,
      /\bupi:\/\//iu,
      /(?:पेमेंट लिंक|भुगतान लिंक|లింక్|పేమెంట్ లింక్|லிங்க்|ಲಿಂಕ್|ലിങ്ക്|লিংক|लिंक).{0,25}(?:भेजा|పంపారు|செலுத்த|పంప|அனுப்ப|ಕಳುಹಿಸ|നൽകി|পাঠানো|पाठवा)/iu,
      /(?:scan this qr|scan the qr|scan qr).{0,40}(?:receive|refund|get money|pay|payment)/iu,
    ],
  },
  {
    stage: 6,
    patterns: [
      /(?:approve|accept|authorize|allow).{0,45}(?:collect request|payment request|request|collect).{0,55}(?:receive|refund|get money|money back|credit|cancel|decline|reverse|reject)/iu,
      /(?:enter|type|submit|share).{0,25}(?:upi[\s-]?pin|m-?pin|pin).{0,45}(?:receive|refund|credit|get money|cancel|approve|collect|reverse)/iu,
      /(?:receive|refund|credit|get money|cancel).{0,45}(?:enter|type|submit|share).{0,25}(?:upi[\s-]?pin|m-?pin|pin)/iu,
      /(?:collect request).{0,45}(?:approve|accept).{0,40}(?:cancel|decline|reject|reverse|refund|receive)/iu,
      /(?:स्वीकार|मंजूर|अप्रूव).{0,40}(?:कलेक्ट|भुगतान|अनुरोध).{0,45}(?:रिफंड|पैसे|रद्द|कैंसिल|वापस)/iu,
      /(?:ఆమోదించ|అంగీకరించ).{0,40}(?:కలెక్ట్|పేమెంట్|రిక్వెస్ట్).{0,45}(?:రీఫండ్|డబ్బు|రద్దు|తిరిగి)/iu,
      /(?:collect request|payment request).{0,40}(?:pin).{0,30}(?:receive|refund|cancel|reverse)/iu,
    ],
  },
];

const CREDENTIAL_RULE_IDS = new Set([
  "credential_otp_request",
  "credential_upi_pin_share",
  "credential_upi_pin_enter",
  "credential_bank_details_request",
  "payment_pin_for_receiving",
]);

const PAYMENT_APPROVAL_RULE_IDS = new Set([
  "payment_collect_refund",
  "payment_collect_cancel_trick",
  "payment_refund_approve",
  "payment_pin_for_receiving",
]);

const MAX_MESSAGES = 20;
const MAX_CHARS = 5000;

function makeId(): string {
  const part =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `rakshak-conv-${part}`;
}

/**
 * Splits pasted conversation text into ordered messages. One line is one
 * message. A leading time such as "[10:30]", "10:30 -" or "10:30 AM:" is kept
 * as the approximate timestamp.
 */
export function parseConversationText(raw: string): ConversationMessage[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const messages: ConversationMessage[] = [];
  for (const line of lines) {
    let timestamp: string | undefined;
    let text = line;
    const bracket = /^\[([^\]]{1,24})\]\s*[-–:]?\s*(.*)$/.exec(line);
    const prefix = /^(\d{1,2}[:.]\d{2}\s*(?:am|pm)?)\s*(?:[-–]|:)\s*(.+)$/i.exec(line);
    if (bracket && bracket[2]) {
      timestamp = bracket[1].trim();
      text = bracket[2].trim();
    } else if (prefix) {
      timestamp = prefix[1].trim();
      text = prefix[2].trim();
    }
    if (!text) continue;
    messages.push({
      id: `msg-${messages.length + 1}-${Math.random().toString(36).slice(2, 8)}`,
      text: text.slice(0, 1000),
      timestamp,
    });
  }
  return messages;
}

function cleanMessages(messages: ConversationMessage[]): ConversationMessage[] {
  return messages
    .map((message, index) => ({
      id: message.id || `msg-${index + 1}`,
      text: (message.text ?? "").trim().slice(0, 1000),
      timestamp: message.timestamp?.trim().slice(0, 24) || undefined,
    }))
    .filter((message) => message.text.length > 0)
    .slice(0, MAX_MESSAGES);
}

function collectStageEvidence(patterns: RegExp[], text: string): string[] {
  const normalized = text.normalize("NFC").toLowerCase();
  const found: string[] = [];
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    const match = pattern.exec(normalized);
    if (!match) continue;
    const originalIndex = normalized.indexOf(match[0]);
    const original = text.slice(
      Math.max(0, originalIndex),
      Math.max(0, originalIndex) + match[0].length,
    );
    const cleaned = (original || match[0]).trim().replace(/\s+/g, " ").slice(0, 200);
    if (cleaned && !found.includes(cleaned)) found.push(cleaned);
    if (found.length >= 3) break;
  }
  return found;
}

function stagePointsFor(stage: ConversationStageNumber): number {
  return STAGE_POINTS[stage];
}

function classifyConversationScamType(
  stages: Set<ConversationStageNumber>,
  messageResults: ConversationAnalysis["messageResults"],
  text: string,
): ScamType {
  if (stages.has(4) || messageResults.some((r) => r.ruleIds.some((id) => id === "credential_otp_request"))) {
    return "otp_pin_theft";
  }
  if (stages.has(6)) return "fake_refund_qr";
  if (stages.has(2) && stages.has(3)) return "fake_kyc";
  if (/refund|cashback|ரீஃபண்ட்|రీఫండ్|रिफंड/i.test(text) && stages.has(5)) return "fake_refund_qr";
  if (stages.has(3) && /electricity|power|बिजली|కరెంట్|மின்சாரம்|ವಿದ್ಯುತ್|വൈദ്യുതി|বিদ্যুৎ|वीज/i.test(text)) {
    return "electricity_scam";
  }
  if (stages.has(5)) return "suspicious_payment_request";
  if (stages.has(1)) return "impersonation";
  if (messageResults.length > 0) {
    const top = [...messageResults].sort((a, b) => b.score - a.score)[0];
    if (top && top.score > 0) return top.scamType;
  }
  return "normal_or_unclear";
}

function buildRecommendations(
  level: RiskLevel,
  stages: Set<ConversationStageNumber>,
  scamType: ScamType,
  text: string,
): RecommendationKey[] {
  const recs: RecommendationKey[] = [];
  const add = (key: RecommendationKey) => {
    if (!recs.includes(key)) recs.push(key);
  };
  add("rec.never_share");
  if (stages.has(4) || stages.has(6)) add("rec.credential_if_shared");
  if (stages.has(5) || stages.has(6) || level !== "low") add("rec.pause_payment");
  if (stages.has(6) || scamType === "fake_refund_qr") add("rec.no_qr_or_collect");
  if (stages.has(2) || stages.has(3) || scamType === "fake_kyc") add("rec.verify_official");
  if (stages.has(1) || stages.has(3)) add("rec.use_official_number");
  if (/https?:\/\/|bit\.ly|tinyurl|\.xyz|\.top|link/i.test(text)) add("rec.dont_click_link");
  if (level === "high" || level === "suspicious") add("rec.emergency_1930");
  if (level === "low" && stages.size === 0) add("rec.low_risk");
  return recs;
}

/**
 * Analyses several ordered messages as one conversation. It reports possible
 * social-engineering stages and never labels an ordinary chat as fraud.
 */
export function analyzeConversation(rawMessages: ConversationMessage[]): ConversationAnalysis {
  const messages = cleanMessages(rawMessages);
  if (messages.length < 2) {
    throw new Error("CONVERSATION_TOO_SHORT");
  }
  const combinedLength = messages.reduce((sum, message) => sum + message.text.length, 0);
  if (combinedLength > MAX_CHARS) {
    throw new Error("CONVERSATION_TOO_LONG");
  }

  const thresholds = resolveThresholds();
  const stageHits: ConversationStageHit[] = [];
  const hitStages = new Set<ConversationStageNumber>();
  const messageResults: ConversationAnalysis["messageResults"] = [];
  const timeline: ConversationTimelineItem[] = [];
  const evidence: ConversationAnalysis["evidence"] = [];

  messages.forEach((message, index) => {
    let result: AnalysisResult | null = null;
    let findings: Finding[] = [];
    try {
      result = analyzeMessage(message.text);
      findings = result.findings;
    } catch {
      findings = [];
    }
    const regional = analyzeRegionalText(message.text, findings);
    findings = regional.findings;

    const stageSet = new Set<ConversationStageNumber>();
    for (const def of STAGE_DEFS) {
      const matches = collectStageEvidence(def.patterns, message.text);
      const ruleIds = new Set(findings.map((finding) => finding.ruleId));
      let matched = matches.length > 0;
      if (!matched && def.stage === 4 && Array.from(ruleIds).some((id) => CREDENTIAL_RULE_IDS.has(id))) {
        matched = true;
      }
      if (!matched && def.stage === 6 && Array.from(ruleIds).some((id) => PAYMENT_APPROVAL_RULE_IDS.has(id))) {
        matched = true;
      }
      if (!matched) continue;
      if (hitStages.has(def.stage)) {
        stageSet.add(def.stage);
        continue;
      }
      const fallbackEvidence = findings
        .filter((f) =>
          def.stage === 4
            ? CREDENTIAL_RULE_IDS.has(f.ruleId)
            : def.stage === 6
              ? PAYMENT_APPROVAL_RULE_IDS.has(f.ruleId)
              : false,
        )
        .flatMap((f) => f.matches)
        .slice(0, 3);
      const stageEvidence = (matches.length > 0 ? matches : fallbackEvidence).slice(0, 3);
      if (stageEvidence.length === 0) stageEvidence.push(message.text.slice(0, 180));
      stageHits.push({
        stage: def.stage,
        messageIndex: index + 1,
        messageId: message.id,
        points: stagePointsFor(def.stage),
        evidence: stageEvidence,
      });
      hitStages.add(def.stage);
      stageSet.add(def.stage);
    }

    const score = result?.score ?? 0;
    const level = result?.level ?? "low";
    messageResults.push({
      index: index + 1,
      score,
      level,
      scamType: result?.primaryScamType ?? "normal_or_unclear",
      ruleIds: findings.map((finding) => finding.ruleId),
      evidence: findings.flatMap((finding) => finding.matches).slice(0, 6),
    });
    timeline.push({
      index: index + 1,
      messageId: message.id,
      timestamp: message.timestamp,
      text: message.text,
      stages: Array.from(stageSet).sort((a, b) => a - b),
      messageRiskScore: score,
      messageLevel: level,
    });
    for (const stage of stageSet) {
      if (stageHits.some((hit) => hit.messageIndex === index + 1 && hit.stage === stage)) {
        evidence.push({ messageIndex: index + 1, quote: message.text.slice(0, 200), stage });
      }
    }
    if (result && result.score > 0) {
      for (const finding of findings) {
        for (const quote of finding.matches.slice(0, 2)) {
          if (evidence.length < 30 && !evidence.some((item) => item.quote === quote && item.messageIndex === index + 1)) {
            evidence.push({ messageIndex: index + 1, quote });
          }
        }
      }
    }
  });

  const detectedStages = Array.from(hitStages).sort((a, b) => a - b);
  const stageScore = stageHits.reduce((sum, hit) => sum + hit.points, 0);
  let escalationBonus = 0;
  if (detectedStages.length >= 3) escalationBonus += 6;
  if (detectedStages.length >= 5) escalationBonus += 8;
  if (hitStages.has(4) && (hitStages.has(1) || hitStages.has(2) || hitStages.has(3) || hitStages.has(5))) {
    escalationBonus += 6;
  }
  const maxMessageScore = messageResults.reduce((max, item) => Math.max(max, item.score), 0);
  const rawScore = Math.max(stageScore + escalationBonus, maxMessageScore);
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));
  const level = classifyScore(score, thresholds);
  const combinedText = messages.map((message) => message.text).join("\n");
  const scamType = classifyConversationScamType(hitStages, messageResults, combinedText);

  let explanationKey: ConversationExplanationKey = "conversation.explain.low";
  if (hitStages.has(4)) explanationKey = "conversation.explain.credential";
  else if (hitStages.has(6) || (hitStages.has(5) && scamType === "fake_refund_qr")) {
    explanationKey = "conversation.explain.payment";
  } else if (hitStages.has(3)) explanationKey = "conversation.explain.urgency";
  else if (hitStages.has(1)) explanationKey = "conversation.explain.impersonation";
  else if (hitStages.has(5)) explanationKey = "conversation.explain.paymentGeneric";

  const inputText = messages
    .map(
      (message, index) =>
        `${message.timestamp ? `[${message.timestamp}] ` : ""}${index + 1}. ${message.text}`,
    )
    .join("\n")
    .slice(0, 5000);

  return {
    id: makeId(),
    inputType: "message",
    analysedAt: new Date().toISOString(),
    messageCount: messages.length,
    score,
    level,
    thresholds,
    scamType,
    stages: stageHits,
    detectedStages,
    timeline,
    evidence: evidence.slice(0, 25),
    explanationKey,
    explanationParams: {
      stageCount: detectedStages.length,
      messageCount: messages.length,
    },
    recommendationKeys: buildRecommendations(level, hitStages, scamType, combinedText),
    messageResults,
    inputText,
    originalPreserved: true,
    notDefinitive: true,
  };
}

/** Language summary for the conversation overall (used in the report). */
export function conversationLanguages(messages: ConversationMessage[]): string {
  const detected = new Set<string>();
  for (const message of messages) {
    for (const hit of detectLanguages(message.text).detected) detected.add(hit.name);
  }
  return detected.size > 0 ? Array.from(detected).join(", ") : "English";
}
