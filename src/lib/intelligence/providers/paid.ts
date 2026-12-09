import type {IntelligenceServiceDefinition} from '../catalog';
// Retired adapters keep an explicit failure for old internal callers; never dispatch.
export async function executePaidProvider(_service:IntelligenceServiceDefinition,_input:Record<string,unknown>,_onDispatch:()=>void):Promise<{result:Record<string,unknown>|null;warnings:string[]}>{
 void _service;void _input;void _onDispatch;
 throw Error('INTELLIGENCE_PROVIDER_RETIRED');
}
