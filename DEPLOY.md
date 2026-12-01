# Déploiement — SOR-AB

## 1. GitHub Pages (web)
Push sur `main` → `deploy-web.yml` construit `dist/` et publie sur
`https://<compte>.github.io/<repo>/`. Activer : **Settings → Pages → Source = GitHub Actions**.

## 2. Netlify / Vercel (web + fonctions)
- Netlify : `netlify.toml` est prêt (`pnpm build`, publish `dist`, functions `netlify/functions`).
  `npx netlify-cli deploy --prod` ou CI avec `NETLIFY_AUTH_TOKEN`.
- Vercel : importer le repo, build `pnpm build`, output `dist` (le routage `#/` ne nécessite aucun rewrite).
- Drop instantané : glisser `dist/index.html` sur https://app.netlify.com/drop.

## 3. Docker (app + API)
```bash
docker build -t sor-ab . && docker run -p 8787:8787 sor-ab
```

## 4. Android (APK / AAB)
1. Pousser un tag : `git tag v1.0.0 && git push origin v1.0.0`
2. `android-apk.yml` construit l'APK/AAB et crée la **GitHub Release** avec le `.apk`.
3. Signing : ajouter les secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
   `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Sans keystore, l'APK est signé en debug (installable).
4. Local : `pnpm android:release` → `build-artifacts/app-release.apk`.

## 5. iOS
`pnpm cap:add:ios` (macOS + Xcode), puis archive via Xcode. La CI iOS demande un runner macOS
et un certificat de signature.

## 6. Supabase
```bash
supabase link --project-ref <ref>
supabase db push      # migrations
pnpm seed             # données de démonstration
supabase functions deploy health
```
