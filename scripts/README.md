# scripts/

| Script | Rôle |
|---|---|
| `dev.mjs` | orchestration Vite + API Express |
| `build-android.sh` | build web + `cap sync` + Gradle |
| `sync-version.mjs` | propage la version vers Android / iOS |

> `seed.mjs` / `supabase/seed.sql` ont été supprimés : l'application ne doit
> contenir ni charger aucune donnée métier prédéfinie. La base de référence
> est alimentée par les applications terrain et administration existantes.
