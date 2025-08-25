# KushKerkonGjen – Firebase Live (Railway + Express + Ads + Comments)

- Express server për prod → s’ka më allowedHosts errors.
- Admin login me email/password, roli verifikohet me `admins/{uid}`.
- Publiku mund të POSTOJE, por sheh vetëm të miratuarat (`approved`).
- Reklama me targetim (role/category/qarku), placements, prioritete dhe intervale kohore.
- Komente me moderim.
- Import Excel/CSV për publik & admin.

## Hapat
1) Plotëso `public/firebase-config.json` (projektin tënd).  
2) `npm install`  
3) `npm run build`  
4) Railway përdor `npm start` (Express shërben `dist/`).  
5) Shto adminin: krijo user në Auth, pastaj në Firestore krijo dokument bosh `admins/{uid}` për atë user.

## Firestore Rules
Shiko `firestore.rules`, dhe lëri live me:
```bash
firebase deploy --only firestore:rules
```

## Domain
Lidhe `vecadopune.online` te Railway → Domains. Prod shërbehet nga Express.

