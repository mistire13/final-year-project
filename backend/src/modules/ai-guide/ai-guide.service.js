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
const { classifySafetyIntent } = require("./safety-classifier");

const AI_DISCLAIMER =
  "General informational guidance only. Not a substitute for professional medical, health, or psychological advice.";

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

const deriveSessionTitle = (question, fallback = "New Chat") => {
  const normalized = String(question || "").replace(/\s+/g, " ").trim();
  if (!normalized) return fallback;
  return normalized.length > 72 ? `${normalized.slice(0, 69).trimEnd()}...` : normalized;
};

/**
 * Call NVIDIA NIM Chat Completions API with child context and parenting persona.
 */
const callNvidiaNIM = async (question, childContext, lang = "en", historyTurns = []) => {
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
    "- STRICT BREVITY LIMIT: Reply in 2 to 3 short sentences, strictly under 85 words. Never exceed 100 words.",
    "- Give one simple suggestion in plain text, without markdown or bullet lists. Include adult supervision for play. Never suggest loose rice, dried beans, beads, buttons, balloons, small toys or other choking hazards for young children. Prefer reading, singing, drawing with large crayons or large age-rated blocks.",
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

  const chatMessages = [{ role: "system", content: systemPrompt }];
  if (Array.isArray(historyTurns) && historyTurns.length > 0) {
    for (const turn of historyTurns.slice(-5)) {
      if (turn?.question) chatMessages.push({ role: "user", content: String(turn.question) });
      if (turn?.answer) chatMessages.push({ role: "assistant", content: String(turn.answer) });
    }
  }
  chatMessages.push({ role: "user", content: question });

  const result = await complete(chatMessages);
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
  const requestedChildId = body.child_id ? parseInt(body.child_id, 10) : null;
  const linkedChildId =
    requestedChildId && user?.id && (await isParentLinked(user.id, requestedChildId))
      ? requestedChildId
      : null;
  const requestedSessionId = body.session_id ? parseInt(body.session_id, 10) : null;

  let activeSession = null;
  let priorTurns = [];
  if (user?.daycare_id && user?.id) {
    if (requestedSessionId) {
      const { rows: sessionRows } = await db.query(
        `SELECT id, child_id, title, created_at, updated_at
         FROM ai_sessions
         WHERE id = $1 AND daycare_id = $2 AND user_id = $3`,
        [requestedSessionId, user.daycare_id, user.id],
      );
      if (sessionRows.length === 0) {
        const err = new Error("Chat session not found");
        err.statusCode = 404;
        throw err;
      }
      activeSession = { ...sessionRows[0], id: Number(sessionRows[0].id) };
      if (!activeSession.title || activeSession.title === "New Chat") {
        const updatedTitle = deriveSessionTitle(body.question);
        const { rows: renamedRows } = await db.query(
          `UPDATE ai_sessions SET title = $1, updated_at = NOW() WHERE id = $2 AND daycare_id = $3 AND user_id = $4 RETURNING id, child_id, title, created_at, updated_at`,
          [updatedTitle, activeSession.id, user.daycare_id, user.id],
        );
        if (renamedRows.length > 0) activeSession = { ...renamedRows[0], id: Number(renamedRows[0].id) };
      }
      const { rows: turnRows } = await db.query(
        `SELECT question, answer
         FROM ai_interactions
         WHERE daycare_id = $1 AND user_id = $2 AND session_id = $3
         ORDER BY created_at DESC, id DESC
         LIMIT 5`,
        [user.daycare_id, user.id, activeSession.id],
      );
      priorTurns = turnRows.reverse();
    } else {
      const { rows: createdRows } = await db.query(
        `INSERT INTO ai_sessions (daycare_id, user_id, child_id, title)
         VALUES ($1, $2, $3, $4)
         RETURNING id, child_id, title, created_at, updated_at`,
        [user.daycare_id, user.id, linkedChildId, deriveSessionTitle(body.question)],
      );
      activeSession = createdRows[0] ? { ...createdRows[0], id: Number(createdRows[0].id) } : null;
    }
  }

  // Helper to persist interaction in audit-capable ai_interactions table
  const persistInteraction = async (res) => {
    try {
      if (user?.daycare_id && user?.id) {
        await db.query(
          `INSERT INTO ai_interactions (daycare_id, user_id, child_id, session_id, question, answer, disclaimer, source, model)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            user.daycare_id,
            user.id,
            linkedChildId,
            activeSession ? activeSession.id : null,
            res.question || body.question,
            res.answer,
            res.disclaimer,
            res.source || (res.safety_redirected ? "safety_redirect" : "prepared_guidance"),
            res.model || null,
          ]
        );
        if (activeSession?.id) {
          const { rows: touched } = await db.query(
            `UPDATE ai_sessions
             SET updated_at = NOW(), child_id = COALESCE(child_id, $4)
             WHERE id = $1 AND daycare_id = $2 AND user_id = $3
             RETURNING id, child_id, title, created_at, updated_at`,
            [activeSession.id, user.daycare_id, user.id, linkedChildId],
          );
          if (touched.length > 0) activeSession = { ...touched[0], id: Number(touched[0].id) };
        }
      }
    } catch (err) {
      logger.warn("Failed to record AI interaction", { error: err.message });
    }
  };

  // 1. Safety Guardrail: Bilingual intent/symptom classifier (FR-AI-05)
  const safety = classifySafetyIntent(body.question || "");
  if (safety.blocked) {
    const res = {
      question: body.question,
      language: lang,
      answer: aiMsg.safetyRedirect,
      disclaimer: localizedDisclaimer,
      safety_redirected: true,
      safety_category: safety.category,
      is_medical_query: true,
      source: "safety_redirect",
    };
    await persistInteraction(res);
    return {
      ...res,
      session_id: activeSession ? Number(activeSession.id) : null,
      session: activeSession,
    };
  }

  // 2. Child context lookup if linked child_id provided (FR-AI-04, FR-AI-07)
  let childContext = null;
  if (linkedChildId) {
    const childId = linkedChildId;
    {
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
  const nvidiaResult = await callNvidiaNIM(body.question, providerContext, lang, priorTurns);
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
    return {
      ...res,
      session_id: activeSession ? Number(activeSession.id) : null,
      session: activeSession,
    };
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
  return {
    ...fallbackRes,
    session_id: activeSession ? Number(activeSession.id) : null,
    session: activeSession,
  };
};

const listSessions = async (user, childId = null) => {
  const daycareId = user?.daycare_id;
  if (!daycareId || !user?.id) return [];
  const params = [daycareId, user.id];
  let childFilter = "";
  if (childId) {
    params.push(childId);
    childFilter = `AND (s.child_id = $${params.length} OR s.child_id IS NULL)`;
  }
  const { rows } = await db.query(
    `SELECT s.id, s.child_id, s.title, s.created_at, s.updated_at,
            COALESCE(stats.message_count, 0)::int AS message_count,
            stats.last_preview
     FROM ai_sessions s
     LEFT JOIN LATERAL (
       SELECT COUNT(*) AS message_count,
              (ARRAY_AGG(question ORDER BY created_at DESC, id DESC))[1] AS last_preview
       FROM ai_interactions i
       WHERE i.session_id = s.id AND i.daycare_id = s.daycare_id AND i.user_id = s.user_id
     ) stats ON TRUE
     WHERE s.daycare_id = $1 AND s.user_id = $2 ${childFilter}
     ORDER BY s.updated_at DESC, s.id DESC
     LIMIT 50`,
    params,
  );
  return rows.map((row) => ({ ...row, id: Number(row.id) }));
};

const createSession = async (body = {}, user) => {
  const daycareId = user?.daycare_id;
  if (!daycareId || !user?.id) {
    const err = new Error("Authentication required");
    err.statusCode = 401;
    throw err;
  }
  const childId = body.child_id ? parseInt(body.child_id, 10) : null;
  if (childId) {
    const linked = await isParentLinked(user.id, childId);
    if (!linked) {
      const err = new Error("Child not found for this guardian");
      err.statusCode = 403;
      throw err;
    }
  }
  const title = deriveSessionTitle(body.title, "New Chat");
  const { rows } = await db.query(
    `INSERT INTO ai_sessions (daycare_id, user_id, child_id, title)
     VALUES ($1, $2, $3, $4)
     RETURNING id, child_id, title, created_at, updated_at`,
    [daycareId, user.id, childId, title],
  );
  const created = rows[0];
  return { ...created, id: Number(created.id), message_count: 0, last_preview: null };
};

const deleteSession = async (sessionId, user) => {
  const id = parseInt(sessionId, 10);
  if (!Number.isSafeInteger(id) || id <= 0) {
    const err = new Error("Invalid chat session");
    err.statusCode = 422;
    throw err;
  }
  const { rows } = await db.query(
    `DELETE FROM ai_sessions
     WHERE id = $1 AND daycare_id = $2 AND user_id = $3
     RETURNING id`,
    [id, user.daycare_id, user.id],
  );
  if (rows.length === 0) {
    const err = new Error("Chat session not found");
    err.statusCode = 404;
    throw err;
  }
  return { deleted: true, id: Number(rows[0].id) };
};

const getHistory = async (user, childId = null, sessionId = null) => {
  const daycareId = user?.daycare_id;
  if (!daycareId || !user?.id) return [];
  const params = [daycareId, user.id];
  const filters = [];
  if (sessionId) {
    params.push(parseInt(sessionId, 10));
    filters.push(`session_id = $${params.length}`);
  } else if (childId) {
    params.push(childId);
    filters.push(`child_id = $${params.length}`);
  }
  const extraWhere = filters.length ? `AND ${filters.join(" AND ")}` : "";
  const orderSql = sessionId ? "ORDER BY created_at ASC, id ASC LIMIT 100" : "ORDER BY created_at DESC, id DESC LIMIT 50";
  const { rows } = await db.query(
    `SELECT id, child_id, session_id, question, answer, disclaimer, source, model, created_at
     FROM ai_interactions
     WHERE daycare_id = $1 AND user_id = $2 ${extraWhere}
     ${orderSql}`,
    params,
  );
  return rows.map((row) => ({
    ...row,
    id: Number(row.id),
    session_id: row.session_id ? Number(row.session_id) : null,
  }));
};

module.exports = {
  getGuidance,
  callNvidiaNIM,
  getHistory,
  listSessions,
  createSession,
  deleteSession,
  classifySafetyIntent,
};
