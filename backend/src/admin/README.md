# Administration du catalogue

Les routes sous `/api/v1/admin` exigent une session valide et le rôle ADMIN ou SUPERADMIN. La liste de `GET /admin/djelison/sections` fournit les couples autorisés pour la création et le reclassement.

`PATCH /admin/contents/:id/classification` reçoit le champ `section` avec l’identifiant de rubrique et le champ `category` avec le libellé de la catégorie. Par exemple, `{"section":"live","category":"Émissions"}` classe un contenu DjeliSon lié à YouTube. Le serveur vérifie la source pour Clips et Live, associe le genre à la catégorie DjeliSon, puis invalide le cache du catalogue. Le test HTTP figure dans `test/auth.e2e-spec.ts`.

## Envoi de fichiers

`POST /admin/uploads` reçoit `kind` (`media` ou `cover`) et `size` en octets, puis renvoie `id` et `chunkSize`. Le client envoie chaque morceau en `application/octet-stream` avec `PUT /admin/uploads/:id?offset=N`. Renvoyer un morceau est sans effet. Le dernier renvoie `path`, à transmettre dans `mediaPath` ou `coverPath`. Les morceaux évitent la limite d’une minute par requête du proxy sur les connexions lentes.

Le type est reconnu d’après le contenu : MP3, M4A, WAV et MP4 jusqu’à 500 Mo, JPG, PNG et WebP jusqu’à 10 Mo. Un envoi est refusé s’il laisse moins de 3 Go libres sur le disque. Un envoi abandonné est effacé après un jour. Supprimer une fiche ne supprime pas ses fichiers.

`PATCH /admin/contents/:id` modifie `title`, `artist`, `synopsis` et `coverPath`. Seuls les champs présents changent. L’adresse publique du titre reste la même. Un artiste déjà connu est réutilisé sans tenir compte des majuscules, un artiste vide est retiré. Les tests figurent dans `test/uploads.e2e-spec.ts`.
