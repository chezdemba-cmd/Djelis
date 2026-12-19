# Module catalogue et lecture

Périmètre : sélection audio/vidéo, catalogue, recherche, favoris, détails, audio/vidéo, historique et initiation de location.

Quand le catalogue ou l’historique renvoie `requiresPlaybackToken`, le lecteur DjeliSon appelle `getPlaybackUrl(contentId, episodeId)`. Une erreur de droits ou de lecture interrompt ce titre et affiche un message. Seuls les titres sans cette indication gardent le repli de démonstration. La politique de sécurité des médias web autorise l’origine du site et `https://api.djelis.com`.

Entrée UI : index.js (pages). Entrée données : data.js (fonctions explicitement exportées). components, hooks et data/catalog.js sont internes.

Accès : /catalog, /favorites, /stream et /payments/rent via Nest. Dépendances : API publique account pour ProfileSelector ; services shared. IDs de profil et de contenu conservés ; URLs de lecture résolues par le serveur. Les données de démonstration et les replis audio actuels sont conservés et signalés dans l'audit.
