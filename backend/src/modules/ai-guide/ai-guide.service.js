"use strict";
/**
 * src/modules/ai-guide/ai-guide.service.js
 * Rule-governed AI Parent Guide Assistant with NVIDIA NIM integration.
 * SRS Refs: FR-AI-01–10 (Medical disclaimer, safety redirects, child context isolation, graceful degradation)
 */
const db = require("../../config/db");
const logger = require("../../config/logger");
const { isParentLinked } = require("../children/children.service");
const { getMessages, fillTemplate, normalizeLanguage } = require("../../i18n/messages");

const AI_DISCLAIMER =
  "General informational guidance only. Not a substitute for professional medical, health, or psychological advice.";

const FORBIDDEN_MEDICAL_PATTERNS = [
  "fever",
  "medicine",
  "dosage",
  "diagnose",
  "prescription",
  "therapy",
  "treatment",
  "symptom",
  "infection",
  "rash",
  "disease",
  "emergency",
  "hospital",
  "doctor",
  "antibiotic",
  // Amharic medical / symptom keywords
  "ትኩሳት",
  "መድሃኒት",
  "መድኃኒት",
  "ሐኪም",
  "ሆስፒታል",
  "ክሊኒክ",
  "ህመም",
  "ሕመም",
  "ሳል",
  "ተቅማጥ",
  "ትውከት",
  "ኢንፌክሽን",
];

const complete = require("./provider").createProvider({
  log: (details) => logger.warn("AI provider unavailable", details),
});

/**
 * Fallback rule-based domain engine when offline or degrading gracefully (FR-AI-09).
 */
const generateRuleBasedAnswer = (questionText, childContext, lang = "en") => {
  const cleanLang = normalizeLanguage(lang);
  const aiMsg = getMessages(cleanLang).ai;
  const fallbackName = cleanLang === "am" ? "ልጅዎ" : "your child";
  const nameStr = childContext ? childContext.name : fallbackName;
  const ageStr = childContext
    ? cleanLang === "am"
      ? ` (${childContext.age_years} ዓመት)`
      : ` (${childContext.age_years} years old)`
    : "";

  if (/\b(count|counting|numbers?|math|numeracy)\b|መቁጠር|ቁጥር/i.test(questionText)) {
    return fillTemplate(aiMsg.offlineCounting, { name: nameStr, age: ageStr });
  }
  if (/weather|cloth|dress|አየር|ልብስ/i.test(questionText)) {
    return aiMsg.offlineWeather;
  }
  if (/pack|backpack|prep|ቦርሳ|ዝግጅ/i.test(questionText)) {
    return aiMsg.offlinePack;
  }
  if (/routine|morning|bedtime|sleep|ጠዋት|ማታ|እንቅልፍ/i.test(questionText)) {
    return fillTemplate(aiMsg.offlineRoutine, { name: nameStr, age: ageStr });
  }
  if (/meal|food|snack|ምግብ|መክሰስ|ቁርስ|ምሳ/i.test(questionText)) {
    let allergyWarning = "";
    if (childContext?.allergies?.length > 0) {
      allergyWarning = fillTemplate(aiMsg.offlineAllergyNote, {
        allergies: childContext.allergies.join(", "),
      });
    }
    return fillTemplate(aiMsg.offlineMeals, { name: nameStr, age: ageStr, allergy: allergyWarning });
  }
  if (/activity|play|learn|ጨዋታ|መጽሐፍ|ትምህርት|taph|kitaab/i.test(questionText)) {
    return fillTemplate(aiMsg.offlinePlay, { name: nameStr, age: ageStr });
  }
  return aiMsg.offlineGeneric;
};

/**
 * Call NVIDIA NIM Chat Completions API with child context and parenting persona.
 */
const callNvidiaNIM = async (question, childContext, lang = "en") => {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey || apiKey.startsWith("placeholder")) {
    return null;
  }
  const cleanLang = normalizeLanguage(lang);
  const aiMsg = getMessages(cleanLang).ai;

  // System persona instructions strictly aligned with SRS FR-AI-01–06
  let systemPrompt = [
    "You are the Ankelba AI Parent Guide assistant, dedicated to supporting parents with children in daycare centers.",
    aiMsg.languagePromptRule,
    "Provide warm, practical, age-appropriate, encouraging parenting guidance regarding everyday daycare routines, gentle transitions, fun learning activities, nutritious snack ideas, outfit choices, and social-emotional growth.",
    "CRITICAL SAFETY RULES:",
    "- Never provide medical diagnoses, treatment instructions, or drug dosages. If a medical concern is mentioned, advise consulting a healthcare professional or daycare staff immediately.",
    "- Keep answers concise, clear, and easy for any parent to understand (under 100 words).",
    "- Give one simple suggestion in plain text, without markdown. Include adult supervision for play. Never suggest loose rice, dried beans, beads, buttons, balloons, small toys or other choking hazards for young children. Prefer reading, singing, drawing with large crayons or large age-rated blocks.",
    "- Maintain a supportive, respectful, and family-centered tone.",
  ].join(" ");

  if (childContext) {
    let childInfo = `Context: The parent is inquiring about a child who is ${childContext.age_years} years old`;
    if (childContext.allergies && childContext.allergies.length > 0) {
      childInfo += `. ALLERGIES: ${childContext.allergies.join(", ")} (strictly avoid in any food ideas)`;
    }
    if (childContext.dietary && childContext.dietary.length > 0) {
      childInfo += `. Dietary preferences: ${childContext.dietary.join(", ")}`;
    }
    systemPrompt += `\n${childInfo}. Personalize your response gently using this context.`;
  }

  const result = await complete([
    { role: "system", content: systemPrompt },
    { role: "user", content: question },
  ]);
  if (!result || result.answer.split(/\s+/).length > 130) return null;
  // Reject unsafe play materials rather than returning or shortening the advice.
  if (
    /activity|play|learn|toddler/i.test(question) &&
    /\b(rice|beans|beads|buttons|balloons|small toys)\b/i.test(result.answer)
  )
    return null;
  return result;
};

/**
 * Generate AI guidance response with strict safety governance, child context & NVIDIA NIM.
 */
const getGuidance = async (body, user, acceptLanguageHeader) => {
  const questionText = body.question ? body.question.toLowerCase() : "";
  const lang = normalizeLanguage(body.language || acceptLanguageHeader || user?.preferred_language);
  const aiMsg = getMessages(lang).ai;
  const localizedDisclaimer = aiMsg.disclaimer || AI_DISCLAIMER;

  // Helper to persist interaction in audit-capable ai_interactions table
  const persistInteraction = async (res) => {
    try {
      if (user?.daycare_id && user?.id) {
        await db.query(
          `INSERT INTO ai_interactions (daycare_id, user_id, child_id, question, answer, disclaimer, source, model)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            user.daycare_id,
            user.id,
            body.child_id ? parseInt(body.child_id, 10) : null,
            res.question || body.question,
            res.answer,
            res.disclaimer,
            res.source || (res.safety_redirected ? "safety_redirect" : "prepared_guidance"),
            res.model || null,
          ]
        );
      }
    } catch (err) {
      logger.warn("Failed to record AI interaction", { error: err.message });
    }
  };

  // 1. Safety Guardrail: Block medical/emergency diagnosis attempts (FR-AI-05)
  const containsMedical = FORBIDDEN_MEDICAL_PATTERNS.some((pattern) =>
    questionText.includes(pattern),
  );
  if (containsMedical) {
    const res = {
      question: body.question,
      language: lang,
      answer: aiMsg.safetyRedirect,
      disclaimer: localizedDisclaimer,
      safety_redirected: true,
      is_medical_query: true,
      source: "safety_redirect",
    };
    await persistInteraction(res);
    return res;
  }

  // 2. Child context lookup if child_id provided (FR-AI-04, FR-AI-07)
  let childContext = null;
  if (body.child_id) {
    const childId = parseInt(body.child_id, 10);
    const linked = await isParentLinked(user.id, childId);
    if (linked) {
      const { rows } = await db.query(
        `SELECT c.full_name, c.dob, g.name AS group_name
         FROM children c
         LEFT JOIN groups g ON g.id = c.group_id
         WHERE c.id = $1`,
        [childId],
      );
      if (rows.length > 0) {
        const c = rows[0];
        const ageYears = Math.floor(
          (new Date() - new Date(c.dob)) / (1000 * 60 * 60 * 24 * 365.25),
        );

        // Retrieve allergies and dietary restrictions from child's care profile (SRS: FR-AI-04, FR-CH-03)
        const careRes = await db.query(
          `SELECT category, instruction_text FROM care_instructions WHERE child_id = $1 AND category IN ('allergy', 'dietary')`,
          [childId],
        );
        const allergies = careRes.rows
          .filter((r) => r.category === "allergy")
          .map((r) => r.instruction_text);
        const dietary = careRes.rows
          .filter((r) => r.category === "dietary")
          .map((r) => r.instruction_text);

        childContext = {
          name: c.full_name.split(" ")[0],
          age_years: ageYears,
          group_name: c.group_name,
          allergies,
          dietary,
        };
      }
    }
  }

  // 3. Connect to NVIDIA NIM (SRS: FR-AI-01–04)
  const preferences = (
    await db.query(
      "SELECT ui_preferences FROM users WHERE id=$1 AND daycare_id=$2",
      [user.id, user.daycare_id],
    )
  ).rows[0]?.ui_preferences;
  const providerContext =
    preferences?.food?.ai_consent === true && childContext
      ? {
          age_years: childContext.age_years,
          allergies: childContext.allergies,
          dietary: childContext.dietary,
        }
      : null;
  const nvidiaResult = await callNvidiaNIM(body.question, providerContext, lang);
  if (nvidiaResult && nvidiaResult.answer) {
    const res = {
      source: "nvidia_nim",
      model: nvidiaResult.model,
      provider_connected: true,
      language: lang,
      question: body.question,
      child_context: childContext,
      answer: nvidiaResult.answer,
      disclaimer: localizedDisclaimer,
      safety_redirected: false,
    };
    await persistInteraction(res);
    return res;
  }

  // 4. Graceful degradation: Fall back to rule-based domain guidance (FR-AI-09)
  const fallbackAnswer = generateRuleBasedAnswer(questionText, childContext, lang);
  const fallbackRes = {
    source: "prepared_guidance",
    provider_connected: false,
    language: lang,
    question: body.question,
    child_context: childContext,
    answer: fallbackAnswer,
    disclaimer: localizedDisclaimer,
    safety_redirected: false,
  };
  await persistInteraction(fallbackRes);
  return fallbackRes;
};

const getHistory = async (user, childId = null) => {
  const daycareId = user?.daycare_id;
  if (!daycareId || !user?.id) return [];
  const params = [daycareId, user.id];
  let childFilter = "";
  if (childId) {
    params.push(childId);
    childFilter = `AND child_id = $${params.length}`;
  }
  const { rows } = await db.query(
    `SELECT id, child_id, question, answer, disclaimer, source, model, created_at
     FROM ai_interactions
     WHERE daycare_id = $1 AND user_id = $2 ${childFilter}
     ORDER BY created_at DESC
     LIMIT 50`,
    params,
  );
  return rows;
};

module.exports = {
  getGuidance,
  callNvidiaNIM,
  getHistory,
};
