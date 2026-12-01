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

- Keep partner commission tiers in a pure shared helper and mirror them in database-side approval logic so the published balance cannot be client-forged.
- Create partner records from validated affiliate signup metadata with an auth lifecycle trigger, and keep quote leads separate from payout records so referral attribution stays auditable.
- Serve partner-only pricing from an RLS-protected settings row rather than bundling its value into public page code, so anonymous visitors cannot inspect it.
