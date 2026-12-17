-- Stop new offers only. Keep prior purchases, service grants, invoices and cancellation.
update public.video_service_settings set enabled=false,publishing_enabled=false where id=true;
update public.platform_products set status='draft'
where owner_type='connectyhub' and status='active' and product_code in ('VIDEO_EDIT','VIDEO_CLONE','SOCIAL_PUBLISHING');
