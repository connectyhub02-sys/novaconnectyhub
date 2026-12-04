import {describe,it,expect} from 'vitest';
import {contentMatches,contentStatus,monthDays,localDay,youtubeFormat,legacyContent,type ContentPost,type ContentDelivery} from '../src/lib/social/content-view';
import type {ClientMetaOrganicPost} from '../src/lib/meta/organic-publishing';
const now=Date.parse('2026-11-24T12:00:00Z');
const post={id:'p',state:'approved',scheduled_for:'2026-11-25T12:00:00Z'} as ContentPost;
const delivery=(status:string)=>({post_id:'p',status}) as ContentDelivery;
describe('content states and calendar',()=>{
 it('keeps immediate deliveries visible from approval through provider confirmation',()=>{
  const immediate={...post,scheduled_for:null};
  for(const status of ['queued','processing']){
   expect(contentMatches(immediate,[delivery(status)],'all',now)).toBe(true);
   expect(contentMatches(immediate,[delivery(status)],'processing',now)).toBe(true);
   expect(contentMatches(immediate,[delivery(status)],'published',now)).toBe(false);
  }
  expect(contentMatches(immediate,[delivery('published')],'processing',now)).toBe(false);
  expect(contentMatches(immediate,[delivery('published')],'published',now)).toBe(true);
 });
 it('separates future schedules and cancelled posts from work in progress, including partial deliveries',()=>{
  expect(contentMatches(post,[delivery('queued')],'processing',now)).toBe(false);
  expect(contentMatches({...post,scheduled_for:null,state:'cancelled'},[delivery('queued')],'processing',now)).toBe(false);
  expect(contentMatches({...post,scheduled_for:null},[delivery('published'),delivery('processing')],'processing',now)).toBe(true);
  expect(contentMatches({...post,scheduled_for:'2026-11-23T00:00:00Z'},[delivery('queued')],'processing',now)).toBe(true);
 });
 it('does not hide failed destinations behind a partially published result',()=>{const ds=[delivery('published'),delivery('failed')];expect(contentMatches(post,ds,'published',now)).toBe(true);expect(contentMatches(post,ds,'attention',now)).toBe(true);expect(contentStatus(post,ds,now)).toBe('Publicação parcial');});
 it('only labels future queued approved posts as scheduled',()=>{expect(contentStatus(post,[delivery('queued')],now)).toBe('Agendada');expect(contentStatus({...post,state:'cancelled'},[delivery('queued')],now)).toBe('Cancelada');expect(contentStatus({...post,scheduled_for:'2026-11-23T00:00:00Z'},[delivery('queued')],now)).toBe('Na fila');expect(contentMatches({...post,state:'draft'},[delivery('queued')],'scheduled',now)).toBe(false);});
 it('covers six Monday-based weeks including month and year boundaries without duplicate days',()=>{const days=monthDays(new Date(2026,11,1));expect(days).toHaveLength(42);expect(days[0].getDay()).toBe(1);expect(new Set(days.map(localDay)).size).toBe(42);expect(days.some(d=>localDay(d)==='2027-01-01')).toBe(true);});
 it('distinguishes Shorts-compatible files without claiming to transform them',()=>{expect(youtubeFormat({duration:180,width:1080,height:1080})).toMatch(/Shorts/);expect(youtubeFormat({duration:181,width:1080,height:1920})).toMatch(/convencional/);expect(youtubeFormat({duration:60,width:1920,height:1080})).toMatch(/convencional/);expect(youtubeFormat(null)).toMatch(/verificar/);});
 it('keeps legacy partial delivery and uncertain results visible without making them editable video drafts',()=>{const item={id:'legacy',status:'review',lastError:'Conferir resultado',surfaces:['facebook_page','instagram_feed'],deliveryStatus:[{surface:'facebook_page',phase:'published',id:'fb1'},{surface:'instagram_feed',phase:'sending'}],title:'Carrossel',caption:'Fotos',createdAt:'2026-11-24T00:00:00Z',scheduledFor:null} as ClientMetaOrganicPost;const result=legacyContent([item]);expect(result.posts[0].legacy).toBe(item);expect(result.posts[0].id).toBe('meta:legacy');expect(result.posts[0].state).toBe('approved');expect(result.deliveries.map(d=>d.status)).toEqual(['published','uncertain']);expect(contentMatches(result.posts[0],result.deliveries,'attention',now)).toBe(true);});
});
