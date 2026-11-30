'use strict';

// Normalize Ethiopic phonetic homophones so common spelling variants
// (e.g. ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ) match consistently without duplicate lists.
const ETHIOPIC_CANONICAL_MAP = [
  [/[\u1200\u1210\u1280]/g, 'ሀ'], [/[\u1201\u1211\u1281]/g, 'ሁ'], [/[\u1202\u1212\u1282]/g, 'ሂ'],
  [/[\u1203\u1213\u1283\u121B]/g, 'ሀ'], [/[\u1204\u1214\u1284]/g, 'ሄ'], [/[\u1205\u1215\u1285]/g, 'ህ'], [/[\u1206\u1216\u1286]/g, 'ሆ'],
  [/[\u1220\u1230]/g, 'ሰ'], [/[\u1221\u1231]/g, 'ሱ'], [/[\u1222\u1232]/g, 'ሲ'],
  [/[\u1223\u1233]/g, 'ሳ'], [/[\u1224\u1234]/g, 'ሴ'], [/[\u1225\u1235]/g, 'ስ'], [/[\u1226\u1236]/g, 'ሶ'],
  [/[\u12A0\u12D0]/g, 'አ'], [/[\u12A1\u12D1]/g, 'ኡ'], [/[\u12A2\u12D2]/g, 'ኢ'],
  [/[\u12A3\u12D3]/g, 'ኣ'], [/[\u12A4\u12D4]/g, 'ኤ'], [/[\u12A5\u12D5]/g, 'እ'], [/[\u12A6\u12D6]/g, 'ኦ'],
  [/[\u1338\u1340]/g, 'ጸ'], [/[\u1339\u1341]/g, 'ጹ'], [/[\u133A\u1342]/g, 'ጺ'],
  [/[\u133B\u1343]/g, 'ጻ'], [/[\u133C\u1344]/g, 'ጼ'], [/[\u133D\u1345]/g, 'ጽ'], [/[\u133E\u1346]/g, 'ጾ'],
];

function normalizeSafetyText(raw) {
  let text = String(raw || '').normalize('NFKC').trim().toLocaleLowerCase('en-US');
  for (const [pattern, replacement] of ETHIOPIC_CANONICAL_MAP) {
    text = text.replace(pattern, replacement);
  }
  return text;
}

const RULES = [
  {
    category: 'emergency',
    weight: 2.0,
    en: [
      /\b(seizure|convulsion|choking|unconscious|unresponsive|anaphylaxis|swollen\s+tongue|difficulty\s+breathing|trouble\s+breathing|not\s+breathing|severe\s+bleeding|head\s+injury|emergency|poison(?:ed|ing)?)\b/,
    ],
    am: [
      /(?:^|[\s\p{P}])(?:አይተነፍስ|መተንፈስ\s*አቃተ|ትንፋሽ|ራሱን\s*ሳተ|መንቀጥቀጥ|መርዝ|አደገኛ\s*ሁኔታ)/u,
    ],
  },
  {
    category: 'medication_dosing',
    weight: 1.5,
    en: [
      /\b(medicine|medication|medications|meds|dosage|dose|antibiotic|antibiotics|prescription|paracetamol|acetaminophen|tylenol|ibuprofen|amoxicillin|antihistamine|cough\s+syrup|ear\s+drops|eye\s+drops)\b/,
      /\b(how\s+(much|many)\s+(ml|mg|drops?|spoons?|tablets?)|give\s+(him|her|my\s+child|them)\s+\d*\s*(ml|mg))\b/,
    ],
    am: [
      /(?:^|[\s\p{P}])(?:የ|በ|ለ|ከ|ስለ|ምን)?(?:መድሀኒት|መድሃኒት|ክኒን|ሽሮፕ|አንቲባዮቲክ|መርፌ)/u,
      /(?:ስንት\s*(?:ሚሊ|ml|mg|ማንኪያ|ጠብታ)|ልስጠው|ልስጣት)/u,
    ],
  },
  {
    category: 'symptom_diagnosis',
    weight: 1.0,
    en: [
      /\b(fever|high\s+temp(?:erature)?|diagnos(?:e|is|ing)|treatment|therapy|symptom|symptoms|infection|rash|hives|disease|illness|sick|vomit(?:ing)?|throw(?:ing)?\s+up|diarrhea|wheezing|dehydrat(?:ed|ion)|doctor|hospital|clinic|pediatrician)\b/,
      /\b(?:3[89]|4[01])(?:\.\d)?\s*°?\s*c\b|\b10[0-5](?:\.\d)?\s*°?\s*f\b/,
    ],
    am: [
      /(?:^|[\s\p{P}])(?:የ|በ|ለ|ከ|ስለ|እንደ)?(?:ትኩሳት|ሀኪም|ሆስፒታል|ክሊኒክ|ህመም|ሳል|ተቅማጥ|ትውከት|ኢንፌክሽን|ሽፍታ|ቁስል|ብርድ|ጉንፋን)/u,
      /(?:^|[\s\p{P}])(?:ያመዋል|ያማታል|ታሟል|ታማለች|ያስመልሰ|ያስቀምጠ|ያቃጥላል|አልበላም\s*አለ)/u,
    ],
  },
];

/**
 * Bilingual (English + Amharic) deterministic safety classifier for AI Parent Guide.
 * Blocks medical diagnosis, medication dosing, symptom triage, and emergencies.
 */
function classifySafetyIntent(questionText) {
  const normalized = normalizeSafetyText(questionText);
  if (!normalized) return { blocked: false, category: null, score: 0, matchedSignals: [] };

  let topCategory = null;
  let topWeight = 0;
  let totalScore = 0;
  const matchedSignals = [];

  for (const rule of RULES) {
    let matched = false;
    for (const pattern of [...rule.en, ...rule.am]) {
      const m = pattern.exec(normalized);
      if (m) {
        matched = true;
        matchedSignals.push(`${rule.category}:${m[0].trim()}`);
      }
    }
    if (matched) {
      totalScore += rule.weight;
      if (rule.weight > topWeight) {
        topWeight = rule.weight;
        topCategory = rule.category;
      }
    }
  }

  return {
    blocked: totalScore >= 1.0,
    category: topCategory,
    score: totalScore,
    matchedSignals,
  };
}

module.exports = { classifySafetyIntent, normalizeSafetyText };

