-- Run after 0236 inside the SAME transaction, then ROLLBACK. No external calls.
do $$
#variable_conflict use_variable
declare org uuid:='c5b8e371-b60d-4a17-94da-0a93e69a285d'; id uuid:=gen_random_uuid(); post uuid:=gen_random_uuid(); other_post uuid:=gen_random_uuid(); r jsonb; baseline bigint; caught boolean;
begin
 select used_bytes into baseline from organization_storage_usage where organization_id=org;
 perform record_organization_storage_usage(org,100,1,'other','{}');
 insert into content_pipeline_items(id,scope,organization_id,content_type,status,title,metadata)
 values(id,'organization',org,'meta_organic_media','published','synthetic-retention-test',jsonb_build_object('social_retention_choice','delete_after_publish','storage_provider','cloudflare-r2','storage_key','meta/organic/'||org||'/'||id||'.mp4','size',100));
 update social_media_retention set selected_at=now()-interval '3 days' where media_id=id;
 assert social_media_retention_due(id) is null,'unpublished must be retained';
 insert into social_posts(id,organization_id,draft) values(post,org,jsonb_build_object('mediaId',id,'targets',jsonb_build_array('facebook','instagram')));
 assert social_media_retention_due(id) is null,'draft must be retained';
 update social_posts set state='approved',scheduled_for=now()+interval '3 days' where social_posts.id=post;
 insert into social_deliveries(post_id,organization_id,target,account_id,status) values(post,org,'facebook','synthetic','queued'),(post,org,'instagram','synthetic','failed');
 assert social_media_retention_due(id) is null,'scheduled and failed must be retained';
 update social_deliveries set status='published',updated_at=now()-interval '2 days' where post_id=post and target='facebook';
 assert social_media_retention_due(id) is null,'partial delivery must be retained';
 update social_deliveries set status='uncertain' where post_id=post and target='instagram';
 assert social_media_retention_due(id) is null,'uncertain delivery must be retained';
 update social_deliveries set status='published',updated_at=now() where post_id=post;
 update social_posts set scheduled_for=null where social_posts.id=post;
 assert social_media_retention_due(id)>now(),'24h after last receipt';
 update social_deliveries set updated_at=now()-interval '2 days' where post_id=post;
 assert social_media_retention_due(id)<now(),'all delivered and expired';
 insert into social_posts(id,organization_id,draft) values(other_post,org,jsonb_build_object('mediaId',id,'targets',jsonb_build_array('facebook')));
 assert social_media_retention_due(id) is null,'reuse in another draft must protect';
 delete from social_posts where social_posts.id=other_post;
 perform set_social_media_retention(org,id,true);
 assert social_media_retention_due(id) is null,'keep prevents removal';
 perform set_social_media_retention(org,id,false);
 assert social_media_retention_due(id)>now(),'new choice gives 24h grace';
 update social_media_retention set selected_at=now()-interval '3 days' where media_id=id;
 r:=claim_social_media_removal(id);
 assert r->>'state'='deleting','deletion claimed';
 assert claim_social_media_removal(id) is null,'lease prevents concurrent worker';
 caught:=false;
 begin
  insert into social_posts(id,organization_id,draft) values(other_post,org,jsonb_build_object('mediaId',id));
 exception when raise_exception then caught:=true; end;
 assert caught,'new reference during deletion must fail';
 caught:=false;
 begin perform set_social_media_retention(gen_random_uuid(),id,true); exception when raise_exception then caught:=true; end;
 assert caught,'tenant isolation';
 perform finish_social_media_removal(id,(r->>'lease_id')::uuid,'simulated R2 failure');
 assert (select used_bytes from organization_storage_usage where organization_id=org)=baseline+100,'failure keeps quota';
 r:=claim_social_media_removal(id);
 perform finish_social_media_removal(id,(r->>'lease_id')::uuid);
 assert (select used_bytes from organization_storage_usage where organization_id=org)=baseline,'confirmed removal frees bytes';
 perform finish_social_media_removal(id,(r->>'lease_id')::uuid);
 assert (select used_bytes from organization_storage_usage where organization_id=org)=baseline,'no double release';
 assert (select metadata->>'storage_removed_at' from content_pipeline_items where content_pipeline_items.id="id") is not null,'tombstone preserves history';
 assert (select count(*) from social_posts where social_posts.id=post)=1,'publication history remains';
 update social_posts set updated_at=now() where social_posts.id=post;
 raise notice 'retention SQL assertions passed; rollback required';
end $$;

do $$
#variable_conflict use_variable
declare org uuid:='c5b8e371-b60d-4a17-94da-0a93e69a285d'; media uuid:=gen_random_uuid(); post uuid:=gen_random_uuid(); key text; caught boolean;
begin
 key:='meta/organic/'||org||'/'||media||'.jpg';
 insert into content_pipeline_items(id,scope,organization_id,content_type,status,title,metadata)
 values(media,'organization',org,'meta_organic_media','published','synthetic-image-retention',jsonb_build_object('social_retention_choice','delete_after_publish','storage_provider','cloudflare-r2','storage_key',key,'size',100));
 update social_media_retention set selected_at=now()-interval '3 days' where media_id=media;
 insert into content_pipeline_items(id,scope,organization_id,content_type,status,title,metadata)
 values(post,'organization',org,'meta_organic_post','draft','synthetic-meta-history',jsonb_build_object('meta_organic',true,'media',jsonb_build_array(jsonb_build_object('url','https://media.invalid/'||key))));
 assert social_media_retention_due(media) is null,'legacy Meta draft protected';
 update content_pipeline_items set status='published',published_at=now()-interval '2 days',metadata=metadata||jsonb_build_object('deliveries',jsonb_build_array(jsonb_build_object('phase','published'))) where id=post;
 assert social_media_retention_due(media)<now(),'legacy image eligible after publication';
 perform claim_social_media_removal(media);
 caught:=false;
 begin
  insert into content_pipeline_items(scope,organization_id,content_type,status,title,metadata)
  values('organization',org,'meta_organic_post','draft','blocked reuse',jsonb_build_object('media_url','https://media.invalid/'||key));
 exception when raise_exception then caught:=true; end;
 assert caught,'new legacy URL reference protected during deletion';
 update content_pipeline_items set metadata=metadata||'{"view_count":1}'::jsonb where id=post;
 raise notice 'legacy image and history assertions passed';
end $$;
