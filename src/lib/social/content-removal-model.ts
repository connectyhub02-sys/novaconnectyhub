import type { Target } from './publishing-policy';

export type RemovalAbility = { network: Target; can: boolean; /** unsupported: the network has no deletion for applications. permission: the authorization does not include it. */ reason?: 'unsupported' | 'permission' | 'connection' };
export type RemovalResult = { key: string; network: Target; removed: boolean; message?: string };
export const removableNetworks: readonly Target[] = ['facebook', 'instagram', 'threads', 'youtube', 'linkedin'];
export const maxRemovals = 7;
export const removalNotes = { unsupported: 'Esta rede só deixa apagar por ela.', permission: 'Falta uma permissão da rede. Apague por ela.', connection: 'Confira a conexão desta conta ou apague pela rede.' } as const;
