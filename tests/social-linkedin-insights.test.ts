import {afterEach,beforeEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/social/publishers',()=>({socialToken:vi.fn()}));
import {socialToken} from '@/lib/social/publishers';
import {extendedInsights} from '@/lib/social/extended-content';

const fetcher=vi.fn();
const accountId='urn:li:organization:145550136';
beforeEach(()=>{
  fetcher.mockReset();
  vi.stubGlobal('fetch',fetcher);
  vi.mocked(socialToken).mockResolvedValue({token:'fixture',accountId,connectionId:'connection',scopes:['r_organization_social','rw_organization_admin']});
});
afterEach(()=>vi.unstubAllGlobals());

it.each(['ugcPost','share'] as const)('reads %s metrics using a Rest.li list rather than an encoded scalar',async(kind)=>{
  const id=`urn:li:${kind}:7537184940719755264`;
  fetcher.mockImplementation(async(raw)=>{
    const url=new URL(raw);
    if(url.pathname.startsWith('/rest/posts/'))return Response.json({id,author:accountId});
    const field=kind==='ugcPost'?'ugcPosts':'shares';
    // The provider parses these structural delimiters before percent decoding.
    if(!url.search.includes(`&${field}=List(urn%3Ali%3A${kind}%3A7537184940719755264)`))return Response.json({message:'Invalid value type'},{status:400});
    expect(url.searchParams.get('organizationalEntity')).toBe(accountId);
    return Response.json({elements:[{totalShareStatistics:{impressionCount:7,uniqueImpressionsCount:5,likeCount:0,commentCount:1,shareCount:0}}]});
  });
  const result=(await extendedInsights({} as never,'internal','linkedin',[id]))[id];
  expect(result.unavailableReason).toBeUndefined();
  expect(result.values).toMatchObject({views:7,reach:5,likes:0,comments:1,shares:0,commonInteractions:1});
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('keeps a successful empty report pending instead of manufacturing zero metrics',async()=>{
  const id='urn:li:ugcPost:7537184940719755264';
  fetcher.mockResolvedValueOnce(Response.json({id,author:accountId})).mockResolvedValueOnce(Response.json({elements:[]}));
  const result=(await extendedInsights({} as never,'internal','linkedin',[id]))[id];
  expect(result.unavailableReason).toContain('ainda não retornou');
  expect(result.values.views).toBeNull();
  expect(result.values.likes).toBeNull();
});

it('does not request statistics for a post belonging to another Page',async()=>{
  const id='urn:li:ugcPost:7537184940719755264';
  fetcher.mockResolvedValue(Response.json({id,author:'urn:li:organization:999'}));
  const result=(await extendedInsights({} as never,'internal','linkedin',[id]))[id];
  expect(result.values.views).toBeNull();
  expect(result.unavailableReason).toBeDefined();
  expect(fetcher).toHaveBeenCalledOnce();
});
