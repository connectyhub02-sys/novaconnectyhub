import {it,expect,vi} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {validSocialId} from '../src/lib/social/insights-model';
import {SocialPostInsights} from '../src/components/connectyhub-os/social-post-insights';
vi.mock('recharts',()=>({LineChart:()=>null,Line:()=>null,XAxis:()=>null,YAxis:()=>null,Tooltip:()=>null,Legend:()=>null,ResponsiveContainer:()=>null,CartesianGrid:()=>null}));
it('keeps a confirmed private TikTok post published and explains unavailable metrics without treating its receipt as a video ID',()=>{
 const receipt='v_pub_url~v2-1.7715279165033007125';
 expect(validSocialId('tiktok',receipt)).toBe(false);
 expect(validSocialId('tiktok','7715279165033007125')).toBe(true);
 const html=renderToStaticMarkup(createElement(SocialPostInsights,{companyId:'own',shell:'client',destinations:[{network:'tiktok',id:receipt,status:'published',caption:'teste',media:[],permalink:null,timestamp:'2026-12-04T03:04:13Z'}]}));
 expect(html).toContain('Publicação confirmada.');
 expect(html).toContain('vídeo privado');
 expect(html).toContain('Publicada');
 expect(html).not.toContain('Identificadores de publicação inválidos');
});
