import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

/** The agenda on a real in-memory Postgres, with every migration it depends on. */
export async function agendaDatabase() {
  const db = new PGlite();
  await db.exec(
    "create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create table organizations(id uuid primary key);create table leads(id uuid primary key,organization_id uuid,status text default 'active',last_message_at timestamptz default now());create table conversations(id uuid primary key,organization_id uuid,lead_id uuid);create table agent_registry(id uuid primary key,organization_id uuid);create table agent_runs(id uuid primary key);create table sales_catalog_orders(id uuid primary key);",
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/0114_intelligent_automation_dispatch.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/0115_customer_agenda_and_returns.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/0116_customer_agenda_notifications.sql",
      "utf8",
    ),
  );
  await db.exec(
    "create table intelligence_events(scope text,organization_id uuid,source_type text,source_id text,event_type text,title text,summary text,visibility text,tags text[],payload jsonb)",
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/0117_lead_relationship_profiles.sql",
      "utf8",
    ),
  );
  await db.exec(
    "create table whatsapp_instances(id uuid primary key,organization_id uuid)",
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/0118_automation_destination_discovery.sql",
      "utf8",
    ),
  );
  await db.exec(`alter table agent_registry add column metadata jsonb;
    create table intelligence_memory(id uuid primary key,organization_id uuid,scope text,memory_type text,metadata jsonb,title text);
    create table sales_catalog_import_jobs(default_sales_destination text);
    create table sales_catalog_import_items(id uuid primary key,organization_id uuid,sales_destination text,status text,metadata jsonb,source_evidence jsonb,fulfillment jsonb,warnings text[]);
    create table sales_catalog_order_items(order_id uuid,organization_id uuid,catalog_item_id uuid);
    create table sales_catalog_payment_sessions(order_id uuid,organization_id uuid,status text);
    create table sales_catalog_card_attempts(order_id uuid,organization_id uuid,state text);`);
  await db.exec(readFileSync("supabase/migrations/0130_catalog_item_appointments.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/0131_explicit_agenda_activation.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/0136_direct_customer_agenda.sql", "utf8"));
  await db.exec("alter table whatsapp_instances add column metadata jsonb");
  await db.exec(readFileSync("supabase/migrations/0137_agenda_item_context_and_notices.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/0330_agenda_shared_capacity.sql", "utf8"));
  await db.exec("alter table leads add column if not exists metadata jsonb; alter table organizations add column slug text, add column plan_code text; alter table agent_registry add column status text, add column scope text;alter table whatsapp_instances add column status text;");
  await db.exec(readFileSync("supabase/migrations/0333_agenda_store_channels.sql","utf8"));
  await db.exec(readFileSync("supabase/migrations/0334_agenda_google_and_reminders.sql","utf8"));
  await db.exec(readFileSync("supabase/migrations/0335_agenda_internal_channel.sql","utf8"));
  await db.exec(readFileSync("supabase/migrations/0339_agenda_periods_and_channels.sql","utf8"));
  await db.exec(readFileSync("supabase/migrations/0353_agenda_buttons_survive_confirmation.sql","utf8"));
  await db.exec(readFileSync("supabase/migrations/0376_agenda_many_tables.sql","utf8"));
  await db.exec(readFileSync("supabase/migrations/0382_agenda_holidays_and_presence.sql","utf8"));
  await db.exec(readFileSync("supabase/migrations/0383_agenda_waitlist.sql","utf8"));
  await db.exec(readFileSync("supabase/migrations/0384_agenda_series.sql","utf8"));
  await db.exec(readFileSync("supabase/migrations/0385_agenda_charges.sql","utf8"));
  await db.exec(readFileSync("supabase/migrations/0386_agenda_remove_and_restart.sql","utf8"));
  return db;
}
