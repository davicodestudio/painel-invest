<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Backend
- Use the Supabase clients in `src/integrations/supabase/` only; never hardcode a project URL or key, so the app always follows the connected project.
- Roles live in `public.user_roles` and are checked with `has_role()`, never in a column on `profiles`, so no one can promote themselves.
- Privileged account work runs in server functions under `src/lib/*.functions.ts` (bearer via `attachSupabaseBearer` + `requireSupabaseAuth`), not Supabase Edge Functions, which this stack does not use.
