'use strict';

exports.up = async knex => {
  await knex.raw(`
    DO $$
    DECLARE c_name text;
    BEGIN
      FOR c_name IN
        SELECT con.conname FROM pg_constraint con
        JOIN pg_class rel ON rel.oid = con.conrelid
        WHERE rel.relname = 'messages' AND con.contype = 'c'
          AND pg_get_constraintdef(con.oid) LIKE '%push_event_type%'
      LOOP
        EXECUTE format('ALTER TABLE messages DROP CONSTRAINT %I', c_name);
      END LOOP;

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
        WHERE rel.relname = 'billing_automation_reminders' AND con.contype = 'c'
          AND pg_get_constraintdef(con.oid) LIKE '%kind%'
      LOOP
        EXECUTE format('ALTER TABLE billing_automation_reminders DROP CONSTRAINT %I', c_name);
      END LOOP;
    END $$;

    ALTER TABLE messages
      ADD CONSTRAINT messages_push_event_type_check
      CHECK (push_event_type IS NULL OR push_event_type IN ('health','billing'));

    ALTER TABLE push_activity_deliveries
      ADD CONSTRAINT push_activity_deliveries_event_type_check
      CHECK (event_type IN ('announcement','report','checkin','pickup','invoice','payment_due'));

    ALTER TABLE billing_automation_reminders
      ADD CONSTRAINT billing_automation_reminders_kind_check
      CHECK (kind IN ('before','due','after'));

    CREATE OR REPLACE FUNCTION public.enqueue_child_invoice_push() RETURNS trigger
      LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
    BEGIN
      INSERT INTO public.push_activity_deliveries(daycare_id,user_id,device_id,event_type,event_id,child_id)
        SELECT NEW.daycare_id, u.id, d.id, 'invoice', NEW.id, NEW.child_id
        FROM public.users u
        JOIN public.roles r ON r.id=u.role_id AND r.name='parent'
        JOIN public.push_devices d ON d.user_id=u.id AND d.daycare_id=u.daycare_id AND d.active
        WHERE u.daycare_id=NEW.daycare_id AND u.status='active'
          AND (u.id=NEW.parent_id OR EXISTS (
            SELECT 1 FROM public.guardian_links gl
            WHERE gl.daycare_id=NEW.daycare_id AND gl.child_id=NEW.child_id AND gl.user_id=u.id
          ))
        ON CONFLICT(daycare_id,event_type,event_id,device_id) DO NOTHING;
      RETURN NEW;
    END $$;

    DROP TRIGGER IF EXISTS push_child_invoice ON child_invoices;
    CREATE TRIGGER push_child_invoice AFTER INSERT ON child_invoices
      FOR EACH ROW EXECUTE FUNCTION public.enqueue_child_invoice_push();

    CREATE OR REPLACE FUNCTION public.due_invoice_tenants(p_day date) RETURNS TABLE(daycare_id integer)
      LANGUAGE sql SECURITY DEFINER STABLE SET search_path=pg_catalog,public AS $$
        SELECT DISTINCT i.daycare_id
        FROM public.child_invoices i
        JOIN public.daycares d ON d.id=i.daycare_id
        WHERE d.deleted_at IS NULL AND d.status='active'
          AND i.status<>'cancelled' AND i.amount>i.amount_paid
          AND i.due_date<=p_day
      $$;
    REVOKE ALL ON FUNCTION public.due_invoice_tenants(date) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.due_invoice_tenants(date) TO ankelba_control;
  `);
};

exports.down = async () => {
  throw new Error('Billing push schema migration cannot be rolled back; use a forward migration.');
};

