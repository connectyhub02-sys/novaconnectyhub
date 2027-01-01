import {readFileSync} from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { metaPilotPath, metaReviewPilot, reviewCatalogAction, threadsOnly } from "../src/lib/auth/meta-review-access";

afterEach(()=>vi.unstubAllEnvs());
it("requires a matching active Meta grant, organization and explicit pilot setting",()=>{
 const org="bf240c2b-1be2-4d73-955e-528eec184bd0";
 const user={app_metadata:{meta_review:{organization_id:org,expires_at:"2099-01-01"}}};
 vi.stubEnv('META_REVIEW_TEST_ORGANIZATION',undefined);
 expect(metaReviewPilot(user,org)).toBe(false);
 vi.stubEnv('META_REVIEW_TEST_ORGANIZATION',org);
 expect(metaReviewPilot(user,org)).toBe(true);
 expect(metaReviewPilot(user,'other')).toBe(false);
 expect(metaReviewPilot({},org)).toBe(false);
 user.app_metadata.meta_review.expires_at="2000-01-01";
 expect(metaReviewPilot(user,org)).toBe(false);
});
it("limits methods, exact paths, networks and product codes",()=>{
 const base="/api/dashboard/social/";
 expect(metaPilotPath(base+"threads","POST")).toBe(true);
 expect(metaPilotPath(base+"threads/callback","GET")).toBe(true);
 expect(metaPilotPath(base+"threads/callback","POST")).toBe(false);
 expect(metaPilotPath(base+"x","POST")).toBe(false);
 expect(metaPilotPath(base+"publishing","DELETE")).toBe(false);
 expect(metaPilotPath(base+"uploads/extra","POST")).toBe(false);
 expect(metaPilotPath("/api/dashboard/integrations/meta/whatsapp/measurement","GET")).toBe(true);
 expect(threadsOnly({targets:["threads"]})).toBe(true);
 for(const targets of [null,[],["threads","instagram"],["x"],"threads"]) expect(threadsOnly({targets})).toBe(false);
 expect(reviewCatalogAction("upsert_products",[{id:"CH-DEMO-01"}])).toBe(true);
 for(const action of ["delete_products","set_measurement","record_conversion"]) expect(reviewCatalogAction(action,[])).toBe(false);
 for(const items of [[],[{id:"real"}],[{id:"CH-DEMO-01"},{id:"real"}]]) expect(reviewCatalogAction('upsert_products',items)).toBe(false);
});

it("limits the review feed to a connected Threads profile and routes connection to the dedicated panel",()=>{
 const consoleSource = readFileSync("src/components/connectyhub-os/social-publishing-console.tsx","utf8");
 expect(consoleSource).toContain("allowedTargets={data?.threadsReview?(data.accounts?.threads?.ready?threadsFeed:disconnectedFeed):undefined}");
 expect(consoleSource).toContain("threadsFeed:readonly Target[]=['threads']");
 expect(consoleSource).toContain("data?.threadsReview&&<Link className={buttonClass} href=\"/dashboard/integracoes\">");
});
