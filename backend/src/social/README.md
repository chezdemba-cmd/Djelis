# Module réseaux sociaux

Annonce chaque nouveau titre DjeliSon sur la page Facebook et le compte TikTok, par [Buffer](https://developers.buffer.com). Aucune route HTTP.

- **Activation** : `BUFFER_API_KEY` sur le service API, avec les droits de lecture des comptes, de publication et d’envoi de médias (`assets:write`). Sans elle, le module ne fait rien. Retirer la variable et redéployer suffit à tout arrêter.
- **Moment** : contrôle chaque minute, envoi cinq minutes après le début de la diffusion. Une date de diffusion future est respectée. Un titre publié depuis plus de 48 heures n’est plus annoncé.
- **Contenu** : Facebook reçoit un texte et l’adresse de la fiche. TikTok reçoit l’affiche `/djelison/<titre>/affiche` créée par le site. Les vidéos DjaaSoo et les titres réservés aux adultes sont exclus, faute de page publique.
- **Une seule fois** : `social_posts` contient une ligne unique par titre et par réseau, réservée avant l’envoi. Un échec antérieur à la publication est repris trois fois au plus. Une réponse perdue ou un refus n’est jamais repris, pour éviter un doublon. Les titres présents à la migration portent `SKIPPED`.

Modifier ou retirer un titre ne modifie pas les publications déjà faites. Buffer prévient par e-mail quand un compte doit être reconnecté.
