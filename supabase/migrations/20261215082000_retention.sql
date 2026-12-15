select cron.schedule('tl-shopping-cleanup','30 3 * * *',$job$
 delete from cron.job_run_details where jobid in
 (select jobid from cron.job where jobname in ('tl-shopping-cleanup','tl-shopping-resume','tl-shopping-warsaw'))
 and end_time<now()-interval '14 days'
$job$);
