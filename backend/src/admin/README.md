# Administration du catalogue

Les routes sous `/api/v1/admin` exigent une session valide et le rôle ADMIN ou SUPERADMIN. La liste de `GET /admin/djelison/sections` fournit les couples autorisés pour la création et le reclassement.

`PATCH /admin/contents/:id/classification` reçoit le champ `section` avec l’identifiant de rubrique et le champ `category` avec le libellé de la catégorie. Par exemple, `{"section":"live","category":"Émissions"}` classe un contenu DjeliSon lié à YouTube. Le serveur vérifie la source pour Clips et Live, associe le genre à la catégorie DjeliSon, puis invalide le cache du catalogue. Le test HTTP figure dans `test/auth.e2e-spec.ts`.
