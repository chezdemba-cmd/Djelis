# Module administration

Périmètre : indicateurs et gestion des contenus. Entrée publique : index.js (AdminPage).

Accès : /admin via le transport partagé Bearer. Dépendances : shared/session et shared/auth. Le composant et le CSS sont internes.

La page conserve ses conditions isAuthenticated/currentProfile/isAdmin et sa redirection vers /browse ; le serveur conserve JwtAuthGuard et RolesGuard pour ADMIN/SUPERADMIN. Le contrôle d'interface ne remplace pas le contrôle serveur.
