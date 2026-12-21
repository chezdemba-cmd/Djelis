# Module catalogue et lecture

Périmètre : sélection audio/vidéo, catalogue, recherche, favoris, détails, audio/vidéo, historique et initiation de location.

Quand le catalogue ou l’historique renvoie `requiresPlaybackToken`, le lecteur DjeliSon appelle `getPlaybackUrl(contentId, episodeId)`. Une erreur de droits ou de lecture interrompt ce titre et affiche un message. La politique de sécurité des médias web autorise l’origine du site et `https://api.djelis.com`.

Entrée UI : index.js (pages). Entrée données : data.js (fonctions explicitement exportées). components, hooks et data/catalog.js sont internes.

Le module utilise /catalog, /favorites, /stream et /payments/rent via Nest, l’API publique account pour ProfileSelector et les services shared. Les identifiants de profil et de contenu sont conservés. Le serveur résout les URL de lecture. `getCatalog` et `getAudioCatalog` renvoient un tableau éventuellement vide. Une panne rejette la promesse et le catalogue propose une nouvelle tentative. Les démos et la substitution audio ont été retirées de l’interface et de ses exports.
