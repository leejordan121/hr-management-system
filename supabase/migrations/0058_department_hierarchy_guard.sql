-- ============================================================================
-- QA finding: a department's parent_department_id can be set to itself, or
-- to a cycle (D1 -> D2 -> D1), via any direct write that bypasses the one
-- app-layer check in updateDepartment. Add a real DB-level guard so this
-- can't happen no matter how the row is written.
-- ============================================================================

create or replace function public.guard_department_hierarchy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current_id uuid;
  v_depth int := 0;
begin
  if new.parent_department_id is null then
    return new;
  end if;

  if new.parent_department_id = new.id then
    raise exception 'A department cannot be its own parent.';
  end if;

  v_current_id := new.parent_department_id;
  while v_current_id is not null loop
    v_depth := v_depth + 1;
    if v_depth > 50 then
      raise exception 'Department hierarchy is too deep or contains a cycle.';
    end if;
    if v_current_id = new.id then
      raise exception 'This would create a circular department hierarchy.';
    end if;
    select parent_department_id into v_current_id
    from public.departments where id = v_current_id;
  end loop;

  return new;
end;
$$;

drop trigger if exists guard_department_hierarchy on public.departments;
create trigger guard_department_hierarchy
  before insert or update of parent_department_id on public.departments
  for each row execute function public.guard_department_hierarchy();
