'use strict';

exports.up = async (knex) => {
  await knex.raw(`
    DO $$
    DECLARE c_name text;
    BEGIN
      FOR c_name IN
        SELECT con.conname FROM pg_constraint con
        JOIN pg_class rel ON rel.oid = con.conrelid
        WHERE rel.relname = 'push_activity_deliveries' AND con.contype = 'c'
          AND pg_get_constraintdef(con.oid) LIKE '%event_type%'
      LOOP
        EXECUTE format('ALTER TABLE push_activity_deliveries DROP CONSTRAINT %I', c_name);
      END LOOP;

      FOR c_name IN
        SELECT con.conname FROM pg_constraint con
        JOIN pg_class rel ON rel.oid = con.conrelid
        WHERE rel.relname = 'push_activity_deliveries' AND con.contype = 'u'
          AND pg_get_constraintdef(con.oid) LIKE '%event_type%'
          AND pg_get_constraintdef(con.oid) LIKE '%event_id%'
      LOOP
        EXECUTE format('ALTER TABLE push_activity_deliveries DROP CONSTRAINT %I', c_name);
      END LOOP;
    END $$;

    ALTER TABLE push_activity_deliveries
      ADD COLUMN IF NOT EXISTS dedupe_key text;

    UPDATE push_activity_deliveries
    SET dedupe_key = event_type || ':' || event_id::text
    WHERE dedupe_key IS NULL OR dedupe_key = '';

    ALTER TABLE push_activity_deliveries
      ALTER COLUMN dedupe_key SET NOT NULL;

    ALTER TABLE push_activity_deliveries
      ADD CONSTRAINT push_activity_deliveries_dedupe_unique
      UNIQUE (daycare_id, dedupe_key, device_id);

    ALTER TABLE push_activity_deliveries
      ADD CONSTRAINT push_activity_deliveries_event_type_check
      CHECK (event_type IN (
        'announcement',
        'report',
        'checkin',
        'pickup',
        'absent',
        'health_record',
        'alert',
        'event',
        'order',
        'invoice',
        'payment_due',
        'care_receipt'
      ));

    CREATE OR REPLACE FUNCTION public.fill_push_activity_dedupe() RETURNS trigger
      LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
    BEGIN
      IF NEW.dedupe_key IS NULL OR NEW.dedupe_key = '' THEN
        NEW.dedupe_key := NEW.event_type || ':' || NEW.event_id::text;
      END IF;
      RETURN NEW;
    END $$;

    DROP TRIGGER IF EXISTS push_activity_fill_dedupe ON push_activity_deliveries;
    CREATE TRIGGER push_activity_fill_dedupe
      BEFORE INSERT ON push_activity_deliveries
      FOR EACH ROW EXECUTE FUNCTION public.fill_push_activity_dedupe();

    CREATE OR REPLACE FUNCTION public.enqueue_child_activity_push() RETURNS trigger
      LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
    DECLARE kind text;
    BEGIN
      IF TG_TABLE_NAME = 'daily_reports' THEN
        kind := 'report';
      ELSIF TG_TABLE_NAME = 'health_records' THEN
        kind := 'health_record';
      ELSIF NEW.event_type = 'checkin' THEN
        kind := 'checkin';
      ELSIF NEW.event_type = 'checkout' THEN
        kind := 'pickup';
      ELSIF NEW.event_type = 'absent' THEN
        kind := 'absent';
      ELSE
        RETURN NEW;
      END IF;

      INSERT INTO public.push_activity_deliveries(daycare_id, user_id, device_id, event_type, event_id, child_id, dedupe_key)
        SELECT NEW.daycare_id, u.id, d.id, kind, NEW.id, NEW.child_id, kind || ':' || NEW.id::text
        FROM public.guardian_links gl
        JOIN public.users u ON u.id = gl.user_id AND u.daycare_id = NEW.daycare_id
        JOIN public.roles r ON r.id = u.role_id AND r.name = 'parent'
        JOIN public.push_devices d ON d.user_id = u.id AND d.daycare_id = u.daycare_id AND d.active
        WHERE gl.child_id = NEW.child_id AND gl.daycare_id = NEW.daycare_id AND u.status = 'active'
        ON CONFLICT (daycare_id, dedupe_key, device_id) DO NOTHING;
      RETURN NEW;
    END $$;

    DROP TRIGGER IF EXISTS push_health_record ON health_records;
    CREATE TRIGGER push_health_record AFTER INSERT ON health_records
      FOR EACH ROW EXECUTE FUNCTION public.enqueue_child_activity_push();

    CREATE OR REPLACE FUNCTION public.enqueue_alert_push() RETURNS trigger
      LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
    BEGIN
      INSERT INTO public.push_activity_deliveries(daycare_id, user_id, device_id, event_type, event_id, dedupe_key)
        SELECT NEW.daycare_id, u.id, d.id, 'alert', NEW.id, 'alert:' || NEW.id::text
        FROM public.users u
        JOIN public.roles r ON r.id = u.role_id
        JOIN public.push_devices d ON d.user_id = u.id AND d.daycare_id = u.daycare_id AND d.active
        WHERE u.daycare_id = NEW.daycare_id
          AND u.status = 'active'
          AND u.id <> NEW.author_id
          AND r.name IN ('admin', 'caregiver', 'parent')
        ON CONFLICT (daycare_id, dedupe_key, device_id) DO NOTHING;
      RETURN NEW;
    END $$;

    DROP TRIGGER IF EXISTS push_alert ON alerts;
    CREATE TRIGGER push_alert AFTER INSERT ON alerts
      FOR EACH ROW EXECUTE FUNCTION public.enqueue_alert_push();

    CREATE OR REPLACE FUNCTION public.enqueue_event_push() RETURNS trigger
      LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
    BEGIN
      IF COALESCE(NEW.cancelled, false) THEN
        RETURN NEW;
      END IF;
      INSERT INTO public.push_activity_deliveries(daycare_id, user_id, device_id, event_type, event_id, dedupe_key)
        SELECT NEW.daycare_id, u.id, d.id, 'event', NEW.id, 'event:' || NEW.id::text
        FROM public.users u
        JOIN public.roles r ON r.id = u.role_id
        JOIN public.push_devices d ON d.user_id = u.id AND d.daycare_id = u.daycare_id AND d.active
        WHERE u.daycare_id = NEW.daycare_id
          AND u.status = 'active'
          AND r.name IN ('admin', 'caregiver', 'parent')
        ON CONFLICT (daycare_id, dedupe_key, device_id) DO NOTHING;
      RETURN NEW;
    END $$;

    DROP TRIGGER IF EXISTS push_event ON events;
    CREATE TRIGGER push_event AFTER INSERT ON events
      FOR EACH ROW EXECUTE FUNCTION public.enqueue_event_push();

    CREATE OR REPLACE FUNCTION public.enqueue_care_receipt_push() RETURNS trigger
      LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
    DECLARE inv record;
    BEGIN
      SELECT id, daycare_id, parent_id, child_id INTO inv
      FROM public.child_invoices
      WHERE id = NEW.invoice_id AND daycare_id = NEW.daycare_id;
      IF NOT FOUND THEN
        RETURN NEW;
      END IF;

      INSERT INTO public.push_activity_deliveries(daycare_id, user_id, device_id, event_type, event_id, child_id, dedupe_key)
        SELECT NEW.daycare_id, u.id, d.id, 'care_receipt', NEW.id, inv.child_id, 'care_receipt:' || NEW.id::text
        FROM public.users u
        JOIN public.roles r ON r.id = u.role_id AND r.name = 'parent'
        JOIN public.push_devices d ON d.user_id = u.id AND d.daycare_id = u.daycare_id AND d.active
        WHERE u.daycare_id = NEW.daycare_id
          AND u.status = 'active'
          AND (u.id = inv.parent_id OR EXISTS (
            SELECT 1 FROM public.guardian_links gl
            WHERE gl.daycare_id = NEW.daycare_id AND gl.child_id = inv.child_id AND gl.user_id = u.id
          ))
        ON CONFLICT (daycare_id, dedupe_key, device_id) DO NOTHING;
      RETURN NEW;
    END $$;

    DROP TRIGGER IF EXISTS push_care_payment ON child_payments;
    CREATE TRIGGER push_care_payment AFTER INSERT ON child_payments
      FOR EACH ROW EXECUTE FUNCTION public.enqueue_care_receipt_push();

    CREATE OR REPLACE FUNCTION public.enqueue_order_push() RETURNS trigger
      LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
    BEGIN
      IF TG_OP = 'UPDATE'
        AND NEW.order_status IS NOT DISTINCT FROM OLD.order_status
        AND NEW.payment_status IS NOT DISTINCT FROM OLD.payment_status THEN
        RETURN NEW;
      END IF;
      INSERT INTO public.push_activity_deliveries(daycare_id, user_id, device_id, event_type, event_id, dedupe_key)
        SELECT NEW.daycare_id, u.id, d.id, 'order', NEW.id,
               'order:' || NEW.id::text || ':' || NEW.order_status || ':' || NEW.payment_status
        FROM public.users u
        JOIN public.roles r ON r.id = u.role_id AND r.name = 'parent'
        JOIN public.push_devices d ON d.user_id = u.id AND d.daycare_id = u.daycare_id AND d.active
        WHERE u.daycare_id = NEW.daycare_id
          AND u.id = NEW.parent_id
          AND u.status = 'active'
        ON CONFLICT (daycare_id, dedupe_key, device_id) DO NOTHING;
      RETURN NEW;
    END $$;

    DROP TRIGGER IF EXISTS push_order ON orders;
    CREATE TRIGGER push_order AFTER INSERT OR UPDATE OF order_status, payment_status ON orders
      FOR EACH ROW EXECUTE FUNCTION public.enqueue_order_push();

    CREATE OR REPLACE FUNCTION public.enqueue_child_invoice_push() RETURNS trigger
      LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
    BEGIN
      INSERT INTO public.push_activity_deliveries(daycare_id, user_id, device_id, event_type, event_id, child_id, dedupe_key)
        SELECT NEW.daycare_id, u.id, d.id, 'invoice', NEW.id, NEW.child_id, 'invoice:' || NEW.id::text
        FROM public.users u
        JOIN public.roles r ON r.id = u.role_id AND r.name = 'parent'
        JOIN public.push_devices d ON d.user_id = u.id AND d.daycare_id = u.daycare_id AND d.active
        WHERE u.daycare_id = NEW.daycare_id AND u.status = 'active'
          AND (u.id = NEW.parent_id OR EXISTS (
            SELECT 1 FROM public.guardian_links gl
            WHERE gl.daycare_id = NEW.daycare_id AND gl.child_id = NEW.child_id AND gl.user_id = u.id
          ))
        ON CONFLICT (daycare_id, dedupe_key, device_id) DO NOTHING;
      RETURN NEW;
    END $$;

    CREATE OR REPLACE FUNCTION public.enqueue_announcement_push() RETURNS trigger
      LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
    BEGIN
      INSERT INTO public.push_activity_deliveries(daycare_id, user_id, device_id, event_type, event_id, dedupe_key)
      SELECT NEW.daycare_id, u.id, d.id, 'announcement', NEW.id, 'announcement:' || NEW.id::text
      FROM public.users u
      JOIN public.roles r ON r.id = u.role_id
      JOIN public.push_devices d ON d.user_id = u.id AND d.daycare_id = u.daycare_id AND d.active
      WHERE u.daycare_id = NEW.daycare_id AND u.status = 'active' AND u.id <> NEW.author_id AND
        (r.name = 'admin' OR (r.name = 'parent' AND NEW.audience IN ('all', 'parents', 'group') AND
          (NEW.target_group_id IS NULL OR EXISTS(SELECT 1 FROM public.guardian_links gl JOIN public.children c ON c.id = gl.child_id AND c.daycare_id = gl.daycare_id
             WHERE gl.user_id = u.id AND gl.daycare_id = NEW.daycare_id AND c.group_id = NEW.target_group_id))) OR
         (r.name = 'caregiver' AND NEW.audience IN ('all', 'caregivers', 'staff', 'group') AND
          (NEW.target_group_id IS NULL OR EXISTS(SELECT 1 FROM public.children c WHERE c.daycare_id = NEW.daycare_id AND c.caregiver_id = u.id AND c.group_id = NEW.target_group_id)
           OR EXISTS(SELECT 1 FROM public.groups g WHERE g.id = NEW.target_group_id AND g.daycare_id = NEW.daycare_id AND g.lead_caregiver_id = u.id)
           OR EXISTS(SELECT 1 FROM public.front_desk_assignments f WHERE f.daycare_id = NEW.daycare_id AND f.staff_id = u.id AND f.status = 'active' AND (f.group_id IS NULL OR f.group_id = NEW.target_group_id)))))
      ON CONFLICT (daycare_id, dedupe_key, device_id) DO NOTHING;
      RETURN NEW;
    END $$;
  `);
};

exports.down = async () => {};

