import {expect,it} from "vitest";
import * as crypto from "node:crypto";
import {serverModuleHarness} from "./helpers/server-module-harness";
const cloud=serverModuleHarness<typeof import('../src/lib/meta/whatsapp-cloud')>('src/lib/meta/whatsapp-cloud.ts',{'node:crypto':crypto},[],{Error});
it('honors Meta retry delay and business-usage estimate without promising an unblock time',()=>{
 expect(cloud.metaRetryDelay(new Headers())).toBe(300);
 expect(cloud.metaRetryDelay(new Headers({'retry-after':'90'}))).toBe(90);
 expect(cloud.metaRetryDelay(new Headers({'retry-after':'90','x-business-use-case-usage':JSON.stringify({waba:[{estimated_time_to_regain_access:10}]})}))).toBe(600);
 expect(cloud.metaRetryDelay(new Headers({'retry-after':'bad','x-business-use-case-usage':'bad'}))).toBe(300);
 expect(cloud.metaRetryDelay(new Headers({'retry-after':'999999'}))).toBe(86400);
 expect(cloud.metaRetryDelay(new Headers({'retry-after':new Date(180000).toUTCString()}),60000)).toBe(120);
});
it('management throttling has a specific actionable message',()=>{
 expect(new cloud.MetaCloudError('80008').message).toContain('limitou temporariamente');
 expect(new cloud.MetaCloudError('80008').uncertain).toBe(false);
});
