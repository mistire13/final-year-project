"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { withCurrentDatabase } = require("./helpers/auth-test-database.cjs");

test("AI saved sessions persist threads, feed multi-turn context, enforce parent isolation, and support deletion", async () => {
  await withCurrentDatabase(async ({ db, pool }) => {
    await db("roles").insert([{ id: 1, name: "admin" }, { id: 3, name: "parent" }]).onConflict("id").ignore();
    const [center] = await db("daycares")
      .insert({ name: "Sessions Center", slug: "sessions-center", contact_email: "sessions@example.invalid", status: "active" })
      .returning("*");
    const [admin, parentA, parentB] = await db("users")
      .insert([
        { name: "Admin", role_id: 1, email: "sess-admin@example.invalid", daycare_id: center.id, password_hash: "unused" },
        { name: "Parent A", role_id: 3, email: "sess-a@example.invalid", daycare_id: center.id, password_hash: "unused" },
        { name: "Parent B", role_id: 3, email: "sess-b@example.invalid", daycare_id: center.id, password_hash: "unused" },
      ])
      .returning("*");
    const [group] = await db("groups").insert({ name: "Sunflowers", daycare_id: center.id }).returning("*");
    const [childA] = await db("children")
      .insert({ full_name: "Lina A", dob: "2023-05-01", group_id: group.id, daycare_id: center.id })
      .returning("*");
    await db("guardian_links").insert({ child_id: childA.id, user_id: parentA.id, created_by: admin.id, relationship: "Mother" });

    const dbKey = require.resolve("../src/config/db");
    require.cache[dbKey] = { id: dbKey, filename: dbKey, loaded: true, exports: pool };
    const svc = require("../src/modules/ai-guide/ai-guide.service");

    const oldFetch = global.fetch;
    const oldKey = process.env.NVIDIA_API_KEY;
    const seenPayloads = [];
    process.env.NVIDIA_API_KEY = "synthetic-session-key";
    global.fetch = async (url, options) => {
      const body = JSON.parse(options.body);
      seenPayloads.push(body);
      return {
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "Try banana slices with soft oat porridge today." }, finish_reason: "stop" }],
        }),
      };
    };

    const actorA = { id: parentA.id, daycare_id: center.id, role: "parent" };
    const actorB = { id: parentB.id, daycare_id: center.id, role: "parent" };

    try {
      // 1. Asking without session_id automatically starts a saved session
      const turn1 = await svc.getGuidance(
        { question: "What healthy snacks can I pack?", child_id: childA.id, language: "en" },
        actorA,
      );
      assert.equal(turn1.source, "nvidia_nim");
      assert.ok(turn1.session_id > 0);
      assert.equal(turn1.session.title, "What healthy snacks can I pack?");

      // 2. Continuing in same session passes turn 1 as context
      const turn2 = await svc.getGuidance(
        { question: "Can we make that nut-free?", child_id: childA.id, session_id: turn1.session_id, language: "en" },
        actorA,
      );
      assert.equal(turn2.session_id, turn1.session_id);
      assert.equal(seenPayloads.length, 2);
      const secondMessages = seenPayloads[1].messages;
      assert.ok(secondMessages.some((m) => m.role === "user" && m.content.includes("healthy snacks")));
      assert.ok(secondMessages.some((m) => m.role === "assistant" && m.content.includes("banana slices")));

      // 3. Listing & reading session history preserves chronological order for parent A
      const sessionsA = await svc.listSessions(actorA);
      assert.equal(sessionsA.length, 1);
      assert.equal(sessionsA[0].message_count, 2);

      const threadHistory = await svc.getHistory(actorA, null, turn1.session_id);
      assert.equal(threadHistory.length, 2);
      assert.equal(threadHistory[0].question, "What healthy snacks can I pack?");
      assert.equal(threadHistory[1].question, "Can we make that nut-free?");

      // 4. Parent B cannot list, append to, create for unlinked child, or delete Parent A's session
      assert.deepEqual(await svc.listSessions(actorB), []);
      assert.deepEqual(await svc.getHistory(actorB, null, turn1.session_id), []);
      await assert.rejects(
        () => svc.getGuidance({ question: "Hijack?", session_id: turn1.session_id }, actorB),
        (err) => err.statusCode === 404,
      );
      await assert.rejects(
        () => svc.createSession({ child_id: childA.id }, actorB),
        (err) => err.statusCode === 403,
      );
      await assert.rejects(
        () => svc.deleteSession(turn1.session_id, actorB),
        (err) => err.statusCode === 404,
      );

      // 5. Starting a fresh explicit "New Chat" session creates an empty session that auto-renames on first turn
      const blank = await svc.createSession({ child_id: childA.id }, actorA);
      assert.equal(blank.title, "New Chat");
      const renamedTurn = await svc.getGuidance(
        { question: "Bedtime song ideas please?", child_id: childA.id, session_id: blank.id },
        actorA,
      );
      assert.equal(renamedTurn.session.title, "Bedtime song ideas please?");
      assert.equal((await svc.listSessions(actorA)).length, 2);

      // 6. Deleting the first session cascades and leaves only the second session
      const del = await svc.deleteSession(turn1.session_id, actorA);
      assert.equal(del.deleted, true);
      assert.deepEqual(await svc.getHistory(actorA, null, turn1.session_id), []);
      assert.equal((await svc.listSessions(actorA)).length, 1);
    } finally {
      global.fetch = oldFetch;
      if (oldKey === undefined) delete process.env.NVIDIA_API_KEY;
      else process.env.NVIDIA_API_KEY = oldKey;
    }
  });
});

