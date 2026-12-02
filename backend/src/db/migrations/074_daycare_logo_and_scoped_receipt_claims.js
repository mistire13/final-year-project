'use strict';

exports.up = async (knex) => {
  await knex.raw(`
    ALTER TABLE daycares ADD COLUMN IF NOT EXISTS logo_url text;

    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ankelba_tenant') THEN
        EXECUTE 'GRANT UPDATE (logo_url) ON daycares TO ankelba_tenant';
      END IF;
    END $$;

    ALTER TABLE payment_reference_claims DISABLE TRIGGER protect_global_claim;

    ALTER TABLE payment_reference_claims ADD COLUMN IF NOT EXISTS ledger_scope text;

    UPDATE payment_reference_claims c
    SET ledger_scope = CASE
      WHEN c.owner_kind IN ('subscription', 'subscription_event') THEN 'platform'
      WHEN c.owner_kind = 'daycare' THEN COALESCE(
        (SELECT 'daycare:' || dpr.daycare_id::text FROM public.daycare_payment_requests dpr WHERE dpr.id::text = c.owner_id LIMIT 1),
        'daycare:' || c.owner_id
      )
      WHEN c.owner_kind = 'legacy_care' THEN COALESCE(
        (SELECT 'daycare:' || cp.daycare_id::text FROM public.child_payments cp WHERE cp.id::text = c.owner_id LIMIT 1),
        'daycare:legacy_care:' || c.owner_id
      )
      WHEN c.owner_kind = 'legacy_shop' THEN COALESCE(
        (SELECT 'daycare:' || o.daycare_id::text
         FROM public.payments p
         JOIN public.orders o ON o.id = p.order_id
         WHERE p.id::text = c.owner_id
         LIMIT 1),
        'daycare:legacy_shop:' || c.owner_id
      )
      ELSE c.owner_kind
    END
    WHERE c.ledger_scope IS NULL;

    ALTER TABLE payment_reference_claims ALTER COLUMN ledger_scope SET NOT NULL;

    ALTER TABLE payment_reference_claims DROP CONSTRAINT IF EXISTS payment_reference_claims_pkey;
    ALTER TABLE payment_reference_claims ADD CONSTRAINT payment_reference_claims_pkey PRIMARY KEY (ledger_scope, reference_key);

    ALTER TABLE payment_reference_claims ENABLE TRIGGER protect_global_claim;

    CREATE OR REPLACE FUNCTION public.claim_subscription_reference_globally()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = pg_catalog, public
    AS $$
    DECLARE
      owner_type text;
      owner text;
      found_kind text;
      found_owner text;
      ref_key text;
    BEGIN
      owner_type := CASE WHEN NEW.intent_id IS NOT NULL THEN 'subscription' ELSE 'subscription_event' END;
      owner := COALESCE(NEW.intent_id::text, NEW.subscription_event_id::text);
      ref_key := public.payment_reference_key(NEW.reference, NEW.provider);
      PERFORM pg_advisory_xact_lock(71956, 1);
      SELECT owner_kind, owner_id
      INTO found_kind, found_owner
      FROM public.payment_reference_claims c
      WHERE c.ledger_scope = 'platform'
        AND (
          c.reference_key = ref_key
          OR (NEW.reference !~* '^https?://' AND c.provider = 'legacy' AND c.reference_key = upper(regexp_replace(NEW.reference, '\\s', '', 'g')))
          OR (NEW.provider = 'legacy' AND NEW.reference !~* '^https?://' AND upper(c.reference_key) = upper(regexp_replace(NEW.reference, '\\s', '', 'g')))
        )
      LIMIT 1;
      IF FOUND AND (found_kind IS DISTINCT FROM owner_type OR found_owner IS DISTINCT FROM owner) THEN
        RAISE EXCEPTION 'Payment reference is already registered' USING ERRCODE = '23505';
      END IF;
      INSERT INTO public.payment_reference_claims (reference_key, ledger_scope, owner_kind, owner_id, provider)
      VALUES (ref_key, 'platform', owner_type, owner, COALESCE(NEW.provider, 'legacy'))
      ON CONFLICT (ledger_scope, reference_key) DO NOTHING;
      SELECT owner_kind, owner_id
      INTO found_kind, found_owner
      FROM public.payment_reference_claims
      WHERE ledger_scope = 'platform' AND reference_key = ref_key;
      IF found_kind IS DISTINCT FROM owner_type OR found_owner IS DISTINCT FROM owner THEN
        RAISE EXCEPTION 'Payment reference is already registered' USING ERRCODE = '23505';
      END IF;
      RETURN NEW;
    END $$;

    CREATE OR REPLACE FUNCTION public.daycare_payment_reference_available(request_id uuid, reference text)
    RETURNS boolean
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = pg_catalog, public
    AS $$
    DECLARE
      tenant integer;
      scope text;
      r public.daycare_payment_requests%ROWTYPE;
      claim public.payment_reference_claims%ROWTYPE;
    BEGIN
      tenant := NULLIF(current_setting('app.daycare_id', true), '')::integer;
      SELECT * INTO r FROM public.daycare_payment_requests WHERE id = request_id AND daycare_id = tenant;
      IF tenant IS NULL OR NOT FOUND THEN RETURN false; END IF;
      scope := 'daycare:' || tenant::text;
      SELECT * INTO claim
      FROM public.payment_reference_claims c
      WHERE c.ledger_scope = scope
        AND (
          c.reference_key = public.payment_reference_key(reference, r.provider)
          OR (reference !~* '^https?://' AND c.provider = 'legacy' AND c.reference_key = upper(regexp_replace(reference, '\\s', '', 'g')))
        )
      LIMIT 1;
      RETURN NOT FOUND OR (claim.owner_kind = 'daycare' AND claim.owner_id = request_id::text);
    END $$;

    CREATE OR REPLACE FUNCTION public.claim_daycare_payment_reference(request_id uuid, reference text)
    RETURNS boolean
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = pg_catalog, public
    AS $$
    DECLARE
      tenant integer;
      scope text;
      ref_key text;
      r public.daycare_payment_requests%ROWTYPE;
      claim public.payment_reference_claims%ROWTYPE;
    BEGIN
      tenant := NULLIF(current_setting('app.daycare_id', true), '')::integer;
      SELECT * INTO r FROM public.daycare_payment_requests WHERE id = request_id AND daycare_id = tenant;
      IF tenant IS NULL OR NOT FOUND OR r.status NOT IN ('checking', 'review_pending', 'verified_unapplied') OR NOT (jsonb_exists(r.verified_aliases, reference)) THEN
        RETURN false;
      END IF;
      scope := 'daycare:' || tenant::text;
      ref_key := public.payment_reference_key(reference, r.provider);
      PERFORM pg_advisory_xact_lock(71956, 1);
      SELECT * INTO claim
      FROM public.payment_reference_claims c
      WHERE c.ledger_scope = scope
        AND (
          c.reference_key = ref_key
          OR (reference !~* '^https?://' AND c.provider = 'legacy' AND c.reference_key = upper(regexp_replace(reference, '\\s', '', 'g')))
        )
      LIMIT 1;
      IF FOUND AND (claim.owner_kind <> 'daycare' OR claim.owner_id <> request_id::text) THEN
        RETURN false;
      END IF;
      INSERT INTO public.payment_reference_claims (reference_key, ledger_scope, owner_kind, owner_id, provider)
      VALUES (ref_key, scope, 'daycare', request_id::text, r.provider)
      ON CONFLICT (ledger_scope, reference_key) DO NOTHING;
      SELECT * INTO claim
      FROM public.payment_reference_claims
      WHERE ledger_scope = scope AND reference_key = ref_key;
      RETURN claim.owner_kind = 'daycare' AND claim.owner_id = request_id::text;
    END $$;
  `);
};

exports.down = async () => {};

