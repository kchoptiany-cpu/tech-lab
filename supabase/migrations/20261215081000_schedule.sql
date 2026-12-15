select cron.schedule('tl-shopping-warsaw','0 5,6 * * *','select tech_lab_private.tl_daily()');
select cron.schedule('tl-shopping-resume','*/3 * * * *','select tech_lab_private.tl_dispatch()');
