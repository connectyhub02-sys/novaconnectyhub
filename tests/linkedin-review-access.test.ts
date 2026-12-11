import {describe,it,expect} from 'vitest';
import {readLinkedinReviewAccess,isLinkedinReviewPath,linkedinReviewPublishingAllowed} from '../src/lib/auth/linkedin-review-access';
const organization_id='bf240c2b-1be2-4d73-955e-528eec184bd0';
describe('LinkedIn reviewer boundary',()=>{
 it('ignores untrusted user metadata and fails closed for malformed or expired grants',()=>{
  const metadata={linkedin_review:{organization_id,expires_at:'2099-01-01'}};
  expect(readLinkedinReviewAccess({user_metadata:metadata} as object)).toBeNull();
  expect(readLinkedinReviewAccess({app_metadata:metadata})?.active).toBe(true);
  for(const grant of [{organization_id},{organization_id,expires_at:'2000-01-01'},{organization_id:'invalid',expires_at:'2099-01-01'}])expect(readLinkedinReviewAccess({app_metadata:{linkedin_review:grant}})?.active).toBe(false);
 });
 it('denies admin, credentials, billing, other providers and server actions',()=>{
  for(const path of ['/admin','/api/account/security','/api/dashboard/social/x','/api/dashboard/social/threads/callback','/api/dashboard/account','/dashboard/integracoes','/api/dashboard/social/whatsapp-share'])expect(isLinkedinReviewPath(path,'POST')).toBe(false);
  expect(isLinkedinReviewPath('/dashboard/redes-sociais/publicacoes','POST')).toBe(false);
  expect(isLinkedinReviewPath('/api/dashboard/social/groups','POST')).toBe(false);
  expect(isLinkedinReviewPath('/api/dashboard/social/linkedin/callback','GET')).toBe(true);
 });
 it('blocks paid analysis and mixed publishing destinations',()=>{
  expect(linkedinReviewPublishingAllowed({action:'analyze'},false)).toBe(false);
  expect(linkedinReviewPublishingAllowed({action:'save',draft:{targets:['linkedin','facebook']}},false)).toBe(false);
  expect(linkedinReviewPublishingAllowed({action:'save',draft:{targets:['linkedin']}},false)).toBe(true);
  expect(linkedinReviewPublishingAllowed({action:'approve'},false)).toBe(true);
 });
});
