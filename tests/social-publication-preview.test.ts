import { expect,it } from 'vitest';
import { publicationEmbed } from '../src/lib/social/publication-preview';
it('uses official players only for real public identifiers, never upload receipts or arbitrary URLs',()=>{
 expect(publicationEmbed('youtube','abcdefghijk')).toBe('https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0');
 expect(publicationEmbed('tiktok','7715279165033007125')).toContain('/player/v1/7715279165033007125?');
 for(const id of ['v_pub_url~v2-1.7715279165033007125','https://example.com','123"><script>',null])expect(publicationEmbed('tiktok',id)).toBeNull();
 expect(publicationEmbed('instagram','123')).toBeNull();
});
