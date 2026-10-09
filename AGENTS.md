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

## Architecture
- App state lives in a single React context persisted to localStorage (src/lib/me/store.tsx) — MVP has no backend by design.
- Scoring is pure deterministic code in src/lib/me/scoring.ts; never use AI or impute missing data there — transparency is the product's core promise.
