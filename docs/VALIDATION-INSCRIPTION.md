# Validation des inscriptions à Dar Lektab

L’inscription en ligne crée un compte inactif et une demande. Le tarif affiché vient des paramètres de la bibliothèque. La demande conserve le tarif en vigueur lors du dépôt. La durée de l’abonnement est celle configurée le jour de l’approbation.

## Scénario de démonstration

1. Dans **Administration → Paramètres**, vérifier le prix et la durée de l’adhésion. Pour présenter le virement, renseigner des coordonnées bancaires de démonstration. L’option devient disponible sur le formulaire.
2. Dans une fenêtre privée, ouvrir **Inscription**, saisir une identité fictive et choisir **Espèces au guichet** ou **Virement bancaire**. Pour un virement, joindre un justificatif PDF, JPEG ou PNG de 512 Ko maximum.
3. Soumettre et conserver le lien personnel de suivi. Le bouton **Actualiser** consulte les deux statuts. Une tentative de connexion avec les bons identifiants explique que la validation est en attente.
4. Dans la session du bibliothécaire ou de l’administrateur, ouvrir **Adhérents → Demandes d’inscription**. Pour des espèces, attendre la remise de la somme. Pour un virement, télécharger le justificatif et vérifier la réception du montant.
5. Cliquer sur **Confirmer le paiement**. Actualiser le suivi du lecteur pour montrer le paiement confirmé et la demande encore en attente. Cliquer ensuite sur **Approuver**.
6. Connecter le lecteur et ouvrir **Ma carte**. Le numéro unique et le QR code correspondent à la nouvelle fiche. L’abonnement commence le jour de l’activation. La notification est disponible dans l’espace adhérent et par e-mail selon la configuration.
7. Pour présenter un refus, créer une seconde demande, cliquer sur **Refuser**, saisir le motif et confirmer. Le lecteur retrouve le motif par son lien ou à la connexion. Après un refus sans paiement confirmé, il peut déposer à nouveau avec les mêmes identifiants. Si le paiement était confirmé, le guichet traite le dossier.

## Inscription directe au guichet

Dans **Adhérents → Inscrire un adhérent**, saisir les coordonnées, recevoir le paiement puis cocher la confirmation avant d’inscrire. L’activation et l’enregistrement du paiement sont réalisés ensemble.

## Données et contrôle d’accès

La table `registrations` contient le montant, le moyen de paiement, les statuts, le responsable et la date de confirmation ainsi que le responsable de la décision. Le justificatif est conservé en base et téléchargé par une route réservée au personnel. Le lien personnel de suivi ne donne accès qu’aux statuts et au motif. Garder ce lien privé.

La confirmation et l’approbation utilisent des transactions et verrouillent la demande. Le serveur refuse une deuxième confirmation, une deuxième décision et toute approbation avant paiement. Les actions sont inscrites dans le journal d’activité. La migration ajoute une table sans modifier les anciens adhérents.

En local, appliquer les migrations avec `php artisan migrate` depuis `backend`.
