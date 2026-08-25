-- ============================================================================
-- Module 34 fix: /skills-certifications joins employee_skills to
-- skills(name, category) to display each row. skills' only employee-facing
-- select policy is "active only" (members_view_active_company_skills) --
-- once HR deactivates a catalog skill, an employee who already added it
-- loses visibility into the joined row entirely, confirmed live: the
-- Skill/Category columns silently went blank ("—") for a skill the
-- employee still has on their own profile, even though they can still
-- edit its proficiency/notes.
--
-- Same class of bug as Module 23's referrer/candidate visibility gap --
-- deactivating a catalog entry should only stop NEW additions, it should
-- never retroactively hide what an employee already holds. Narrow,
-- additive fix: an employee may see a skill row if they have a matching
-- employee_skills row for it, active or not. One-directional (skills ->
-- employee_skills) -- employee_skills' own select policies don't query
-- skills back, so this can't recurse.
-- ============================================================================

create policy "employees_view_own_added_skills"
  on public.skills for select
  using (
    exists (
      select 1 from public.employee_skills
      where employee_skills.skill_id = skills.id
        and employee_skills.employee_id = auth.uid()
    )
  );
