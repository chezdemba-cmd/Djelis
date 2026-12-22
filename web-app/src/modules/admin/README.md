# Module administration

Périmètre : indicateurs et gestion des contenus. Entrée publique : index.js (AdminPage).

Le formulaire DjeliSon charge les choix de `GET /admin/djelison/sections`. Pour publier, choisir une rubrique puis une catégorie. Clips et Live demandent un lien YouTube. Pour un direct, sélectionner Live puis Concerts, Émissions, Festivals, Débats, Conférences ou Autres. Le bouton « Classer » permet de modifier le classement d’une fiche existante via `PATCH /admin/contents/:id/classification`. Le changement de rubrique réinitialise la catégorie.

Accès : /admin via le transport partagé Bearer. Dépendances : shared/session et shared/auth. Le composant et le CSS sont internes.

La page conserve ses conditions isAuthenticated/currentProfile/isAdmin et sa redirection vers /browse ; le serveur conserve JwtAuthGuard et RolesGuard pour ADMIN/SUPERADMIN. Le contrôle d'interface ne remplace pas le contrôle serveur.
