# Paiements et droits associés

Entrée Nest : PaymentsModule. Contrôleurs publics : /api/v1/payment et /api/v1/payments ; URLs existantes conservées. Les méthodes d'initiation et de statut restent protégées par JWT. Les notifications sont authentifiées par signature et les droits ne sont accordés qu'après interrogation de l'API du fournisseur.

## Responsabilités

- webhook-signature.ts : HMAC sur les octets bruts Wave (timestamp concaténé au corps), ou champs signés CinetPay.
- GatewayVerificationService : GET de session Wave, POST /v2/payment/check CinetPay avec identifiants serveur ; délai maximal de quatre secondes et redirections HTTP refusées.
- PaymentsService : correspondance passerelle/site/identifiant/référence et montant/devise, puis consommation atomique du paiement et activation dans la même transaction Prisma.

Wave utilise client_reference et conserve le checkout ID dans gatewayTransactionId ; les événements sont lus dans data après vérification des octets signés. CinetPay utilise notre UUID de paiement comme transaction_id. Son champ status dans la notification ne décide jamais du succès.

Les doubles notifications retournent un acquittement sans nouveau droit. Un statut intermédiaire reste PENDING. Une erreur réseau, un résultat fournisseur inconnu ou une incohérence financière ne transforme pas le paiement en succès. La prise PENDING conditionnelle empêche les activations multiples entre instances ; le rollback conserve la possibilité de réessayer si une écriture de droit échoue. Aucun verrou en mémoire ni nouveau schéma n'est requis.

Configuration : WAVE_API_KEY, WAVE_WEBHOOK_SECRET, CINETPAY_API_KEY, CINETPAY_SITE_ID, CINETPAY_SECRET. Les secrets ne sont jamais transmis au client. Les clés API doivent autoriser la consultation du paiement. ALLOWED_IPS_* est un filtre supplémentaire optionnel, pas le mécanisme d'authentification principal.

Les deux parcours, abonnement et location, vérifient les clés et le secret de notification avant de créer un paiement. En production, la simulation explicitement activée bloque l’initialisation. Le client HTTP refuse les redirections des requêtes fournisseur et impose un délai de huit secondes à la création. Seuls les liens de paiement HTTPS sans identifiants sont acceptés.

Les tests unitaires simulent les prestataires, y compris les pannes et les annulations de transaction. `test/payments.e2e-spec.ts` vérifie la concurrence et les refus sur PostgreSQL avec une réponse fournisseur simulée. La validation des comptes marchands Wave et CinetPay Checkout v2 reste nécessaire.
