import {it,expect} from 'vitest';
import {destinationGroups} from '@/components/connectyhub-os/development-directory';
import {maxAllows} from '@/lib/max-internal';
it('agrupa nomes sem perder destinos, destaca vínculo e busca identificador',()=>{
 const a={id:'01',name:'Ângelo',slug:'old-slug'},b={id:'02',name:'ÂNGELO ',linked:true};
 expect(destinationGroups([a,b,b],'angelo')).toEqual([[b,a]]);
 expect(destinationGroups([a,b],'old-slug')).toEqual([[a]]);
});
it('distingue leitura de código, revisão e catálogo',()=>{
 const device={operations_enabled:true,allowed_actions:['project_audit']};
 expect(maxAllows(device,'project_read')).toBe(false);
 expect(maxAllows(device,'project_audit')).toBe(true);
 expect(maxAllows({...device,operations_enabled:false},'project_audit')).toBe(false);
 expect(maxAllows({...device,full_access:true},'project_read')).toBe(true);
});