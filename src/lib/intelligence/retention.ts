import { inngest } from '@/lib/inngest/client';
import { createServiceClient } from '@/lib/supabase/service';
import { loadR2Config } from '@/lib/storage/r2';
import { r2Request } from '@/lib/storage/r2-multipart';

export const intelligenceRetention = inngest.createFunction({
  id: 'connectyhub-intelligence-retention', retries: 2,
  triggers: [{ cron: '17 3 * * *' }],
}, async ({ step }) => step.run('expire-private-inputs-and-results', async () => {
  const client = createServiceClient();
  const now = new Date().toISOString();
  const {error:cacheError}=await client.from('intelligence_source_cache').delete().lt('expires_at',now);
  if(cacheError)throw cacheError;
  const { data: batches, error } = await client.from('intelligence_batches').select('id,object_key,status')
    .lt('expires_at', now).not('input_cipher', 'is', null).limit(500);
  if (error) throw error;
  for (const batch of batches ?? []) {
    if (batch.object_key) {
      const config = await loadR2Config(client);
      if (!config.ok || !process.env.INTELLIGENCE_PRIVATE_R2_BUCKET) throw new Error('INTELLIGENCE_STORAGE_UNAVAILABLE');
      const response = await r2Request({ ...config.config, bucket: process.env.INTELLIGENCE_PRIVATE_R2_BUCKET }, batch.object_key, 'DELETE', {});
      if (!response.ok && response.status !== 404) throw new Error('INTELLIGENCE_STORAGE_UNAVAILABLE');
    }
    const { error: clear } = await client.from('intelligence_batches').update({ input_cipher: null, object_key: null,
      ...(['draft','queued','processing','paused'].includes(batch.status) ? { status: 'cancelled', error_code: 'INTELLIGENCE_FILE_EXPIRED' } : {}),
    }).eq('id', batch.id);
    if (clear) throw clear;
  }
  const { error: results } = await client.from('intelligence_requests').update({ response_cipher: null })
    .lt('expires_at', now).eq('status', 'completed').not('response_cipher', 'is', null);
  if (results) throw results;
  const { error: rows } = await client.from('intelligence_batch_results').delete().lt('created_at', new Date(Date.now()-30*86400000).toISOString());
  if (rows) throw rows;
  // Keep request fingerprints and ledger references: expiry must never enable a second charge.
  return { expiredInputs: batches?.length ?? 0 };
}));
