-- Smoke test: proves the pgTAP pipeline runs. Real RLS tests arrive with each schema task.
begin;
select plan(2);

select has_extension('pgtap', 'pgTAP is installed');
select has_schema('auth', 'Supabase auth schema exists');

select * from finish();
rollback;
