'use strict';

/**
 * Migration 070: AI Parent Guide Saved Chat Sessions
 * SRS Refs: FR-AI-01–10, FR-DB-02
 * Persists named ChatGPT-style conversation threads per parent/tenant and links ai_interactions rows.
 */
const scope = "daycare_id=COALESCE(NULLIF(current_setting('app.current_daycare_id',true),''),NULLIF(current_setting('app.daycare_id',true),''))::integer";

exports.up = async (knex) => {
  await knex.raw(`
    CREATE TABLE ai_sessions (
      id bigserial PRIMARY KEY,
      daycare_id integer NOT NULL REFERENCES daycares(id),
      user_id integer NOT NULL,
      child_id integer REFERENCES children(id) ON DELETE SET NULL,
      title varchar(160) NOT NULL DEFAULT 'New Chat',
      created_at timestamptz NOT NULL DEFAULT NOW(),
      updated_at timestamptz NOT NULL DEFAULT NOW(),
      FOREIGN KEY(daycare_id, user_id) REFERENCES users(daycare_id, id)
    );

    CREATE INDEX idx_ai_sessions_user_updated ON ai_sessions(daycare_id, user_id, updated_at DESC, id DESC);

    ALTER TABLE ai_sessions ENABLE ROW LEVEL SECURITY;
    ALTER TABLE ai_sessions FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_scope ON ai_sessions TO ankelba_tenant USING(${scope}) WITH CHECK(${scope});
    GRANT SELECT, INSERT, UPDATE, DELETE ON ai_sessions TO ankelba_tenant;
    GRANT USAGE, SELECT ON SEQUENCE ai_sessions_id_seq TO ankelba_tenant;

    ALTER TABLE ai_interactions
      ADD COLUMN session_id bigint REFERENCES ai_sessions(id) ON DELETE CASCADE;

    CREATE INDEX idx_ai_interactions_session
      ON ai_interactions(daycare_id, user_id, session_id, created_at ASC, id ASC);
  `);
};

exports.down = async (knex) => {
  await knex.raw(`
    DROP INDEX IF EXISTS idx_ai_interactions_session;
    ALTER TABLE ai_interactions DROP COLUMN IF EXISTS session_id;
    DROP TABLE IF EXISTS ai_sessions CASCADE;
  `);
};

