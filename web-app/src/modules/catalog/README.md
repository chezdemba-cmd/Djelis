# Module catalogue et lecture

Périmètre : sélection audio/vidéo, catalogue, recherche, favoris, détails, audio/vidéo, historique et initiation de location.

Sur `/djelison`, `getDjelisonLibrary` fournit les rubriques et les titres à l’écran. Sons, Clips, Récits, Podcasts et Live ont chacun leurs filtres. Changer de rubrique revient à « Tout ». `CatalogMenu` affiche ces choix, ainsi que les catalogues DjaaSoo, en menus déroulants jusqu’à 790 px de large et en boutons au-delà. Le carrousel, la grille et la reprise de lecture respectent le même filtre. Une catégorie vide permet de revenir à l’ensemble de la rubrique. Les titres YouTube utilisent le lecteur intégré, y compris les directs.

Sans session, `DjelisonPage` affiche la présentation publique reçue de `app/djelison`. `TrackListening` propose de créer un compte aux visiteurs et ouvre `LibraryPage` pour un profil connecté. `getPublicTracks` et `getPublicTrack` s’exécutent sur le serveur Next et écartent les titres interdits au profil Jeunesse.

`LibraryPage` protège les pages de recherche, de favoris et l’écran DjeliSon connecté. Le changement de profil réinitialise leur lecteur. `visibleToProfile` écarte les vidéos pendant le lancement et applique le filtre jeunesse à la recherche, aux favoris, au catalogue et à l’historique. Ces contrôles d’affichage complètent les autorisations du serveur.

`getAudioCatalog` expose le classement et le type. `getPublicTracks` ajoute l’adresse de la fiche et une clé de pochette pour la sélection de l’accueil. Les clips utilisent la vignette du même identifiant YouTube. La recherche normalise aussi les champs `youtube_id`, `poster_url` et `age_rating`. Le lecteur attend le lien signé du titre demandé. Une réponse tardive ne remplace jamais une sélection plus récente.

La bibliothèque demande `getFavorites(profileId, { reportError: true })` et distingue les échecs des listes vides. Les boutons d’ajout et de retrait attendent la confirmation `success` du serveur puis relisent les favoris. La page conserve son accès par `/mylist`.

Quand le catalogue ou l’historique renvoie `requiresPlaybackToken`, le lecteur DjeliSon appelle `getPlaybackUrl(contentId, episodeId)`. Une erreur de droits ou de lecture interrompt ce titre et affiche un message. La politique de sécurité des médias web autorise l’origine du site et `https://api.djelis.com`.

`ShareButton` partage l’adresse de la fiche publique, sans fichier ni lien de lecture : menu du téléphone s’il existe, sinon copie du lien. `publicPath` renvoie `null` pour un titre sans fiche publique (vidéo ou réservé aux adultes) et le bouton n’apparaît pas.

Entrée UI : index.js (pages, `Cover`, `ShareButton`, `TrackLinks` et `TrackListening`). Entrée données : data.js (fonctions explicitement exportées). components, hooks et data/catalog.js sont internes.

Le module utilise /catalog, /favorites, /stream et /payments/rent via Nest, l’API publique account pour ProfileSelector et les services shared. Les identifiants de profil et de contenu sont conservés. Le serveur résout les URL de lecture. `getCatalog` et `getAudioCatalog` renvoient un tableau éventuellement vide. Une panne rejette la promesse et le catalogue propose une nouvelle tentative. Les démos et la substitution audio ont été retirées de l’interface et de ses exports.
