'use strict';

// PostgreSQL releases NOTIFY only on commit. Foreground delivery also works
// when the parent has no Expo device token. Never send names or message text.
exports.up = async knex => {
  await knex.raw(`
    ALTER TABLE push_activity_deliveries DROP CONSTRAINT push_activity_deliveries_event_type_check,
      ADD CONSTRAINT push_activity_deliveries_event_type_check CHECK(event_type IN
        ('announcement','report','checkin','pickup','absent','health_record','alert','event',
         'order','invoice','payment_due','care_receipt','pickup_request'));

    CREATE FUNCTION public.parent_activity_notice() RETURNS trigger
    LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
    DECLARE kind text; kid integer; recipient integer; target integer; state text; payment text;
    BEGIN
      IF TG_TABLE_NAME='orders' THEN
        IF TG_OP='UPDATE' AND OLD.order_status IS NOT DISTINCT FROM NEW.order_status
          AND OLD.payment_status IS NOT DISTINCT FROM NEW.payment_status THEN RETURN NEW; END IF;
        kind:='order'; target:=NEW.parent_id; state:=NEW.order_status; payment:=NEW.payment_status;
      ELSIF TG_TABLE_NAME='announcements' THEN
        IF NEW.audience NOT IN ('all','parents','group') OR NEW.expires_at<=now() THEN RETURN NEW; END IF;
        kind:='announcement';
      ELSE
        kid:=NEW.child_id;
        IF TG_TABLE_NAME='pickup_guardians' THEN
          IF NEW.status<>'pending' THEN RETURN NEW; END IF;
          kind:='pickup_request';
        ELSIF TG_TABLE_NAME='daily_reports' THEN kind:='report';
        ELSE
          kind:=CASE NEW.event_type WHEN 'checkout' THEN 'pickup' WHEN 'checkin' THEN 'checkin' WHEN 'absent' THEN 'absent' END;
          IF kind IS NULL THEN RETURN NEW; END IF;
        END IF;
      END IF;
      FOR recipient IN
        SELECT u.id FROM users u JOIN roles r ON r.id=u.role_id AND r.name='parent'
        WHERE u.daycare_id=NEW.daycare_id AND u.status='active'
          AND (target IS NULL OR u.id=target)
          AND (kid IS NULL OR EXISTS(SELECT FROM guardian_links gl
            WHERE gl.daycare_id=NEW.daycare_id AND gl.child_id=kid AND gl.user_id=u.id
              AND (kind<>'pickup_request' OR gl.can_review_pickups)))
      LOOP
        IF kind='announcement' THEN
          IF recipient=NEW.author_id OR (NEW.target_group_id IS NOT NULL AND NOT EXISTS(
            SELECT FROM guardian_links gl JOIN children c ON c.id=gl.child_id AND c.daycare_id=gl.daycare_id
            WHERE gl.daycare_id=NEW.daycare_id AND gl.user_id=recipient AND c.group_id=NEW.target_group_id
          )) THEN CONTINUE; END IF;
        ELSIF kind='pickup_request' THEN
          INSERT INTO push_activity_deliveries(daycare_id,user_id,device_id,event_type,event_id,child_id,dedupe_key)
          SELECT NEW.daycare_id,recipient,d.id,kind,NEW.id,kid,kind||':'||NEW.id
          FROM push_devices d WHERE d.user_id=recipient AND d.daycare_id=NEW.daycare_id AND d.active
          ON CONFLICT(daycare_id,dedupe_key,device_id) DO NOTHING;
        END IF;
        PERFORM pg_notify('ankelba_realtime',json_build_object('daycareId',NEW.daycare_id,'userIds',ARRAY[recipient],
          'event',json_build_object('type','parent.activity','kind',kind,'childId',kid,'eventId',NEW.id,
            'orderStatus',state,'paymentStatus',payment))::text);
      END LOOP;
      RETURN NEW;
    END $$;
    CREATE TRIGGER parent_activity_notice AFTER INSERT OR UPDATE OF order_status,payment_status ON orders
      FOR EACH ROW EXECUTE FUNCTION public.parent_activity_notice();
  `);
  for (const table of ['attendance','daily_reports','announcements','pickup_guardians']) {
    await knex.raw('CREATE TRIGGER parent_activity_notice AFTER INSERT ON ?? FOR EACH ROW EXECUTE FUNCTION public.parent_activity_notice()', [table]);
  }
};
exports.down = async knex => {
  await knex.raw('DROP FUNCTION public.parent_activity_notice() CASCADE');
  // Keep the expanded constraint so queued requests and their history survive.
};
