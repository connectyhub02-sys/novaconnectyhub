import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
it('grants bounded social storage only to the paid company without changing general storage',async()=>{
 const db=new PGlite();try{
 const migration=readFileSync('supabase/migrations/0246_publishing_service_storage.sql','utf8');
 const signature=migration.slice(migration.indexOf('returns table('),migration.indexOf('language plpgsql'));
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
 create function auth.uid() returns uuid language sql as $$select null::uuid$$;
 create function is_platform_admin() returns boolean language sql as $$select false$$;
 create function is_organization_member(uuid) returns boolean language sql as $$select false$$;
 create function has_social_publishing_service(p_org uuid) returns boolean language sql as $$select p_org='11111111-1111-4111-8111-111111111111'::uuid$$;
 create function get_organization_storage_entitlement(p_organization_id uuid) ${signature} language sql as $$select p_organization_id,'services'::text,'Services'::text,0::bigint,0,0::bigint,0::bigint,0::bigint,0::bigint,0,0::bigint,0$$;`);
 await db.exec(migration.slice(migration.indexOf('create function public.get_social_storage_entitlement'),migration.indexOf('create or replace function public.start_social_upload')));
 const own='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
 expect((await db.query<{n:number}>('select total_storage_limit_bytes n from get_social_storage_entitlement($1)',[own])).rows[0].n).toBe(2147483648);
 expect((await db.query<{n:number}>('select total_storage_limit_bytes n from get_social_storage_entitlement($1)',[other])).rows[0].n).toBe(0);
 expect((await db.query<{n:number}>('select total_storage_limit_bytes n from get_organization_storage_entitlement($1)',[own])).rows[0].n).toBe(0);
 }finally{await db.close();}
});
