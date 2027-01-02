/** Französische Oberfläche für das Auto-Spiel: Wörterbuch + Muster + ein kleiner DOM-Übersetzer (Texte, aria-label, title, placeholder). */

export type RaceLang = 'de' | 'fr'

/** Exakte Sätze/Wörter (ohne Leerraum an den Rändern). */
export const FR: Record<string, string> = {
  // Update 271
  'Die Polizei schießt auf deine Reifen!': 'La police tire sur tes pneus !',
  'Der Streifenwagen bleibt liegen. Den bist du los!': 'La voiture de police est en panne. Tu en es débarrassé !',
  'Zielhilfe:': 'Aide à la visée :',
  // Update 270
  'Leben auf dem Mars': 'La vie sur Mars',
  'Dorf am Südpol': 'Le village du pôle Sud',
  'Stadt über den Wolken': 'La ville au-dessus des nuages',
  'Das Meer unter dem Eis': 'La mer sous la glace',
  'Staubsturm': 'Tempête de poussière',
  'Meteoritenschauer': 'Pluie de météorites',
  'Säuregewitter': 'Orage acide',
  'Eisbeben': 'Séisme de glace',
  'AUFZUG: HOCH ZUR KABINE (G)': 'ASCENSEUR : MONTER À LA CABINE (G)',
  'AUFZUG: RUNTER (G)': 'ASCENSEUR : DESCENDRE (G)',
  'RETTUNGSKORB: RUNTER (G)': 'NACELLE DE SECOURS : DESCENDRE (G)',
  'Startrampe: Der Aufzug ist außen am Turm': 'Pas de tir : l\'ascenseur est à l\'extérieur de la tour',
  'Kopftreffer!': 'Touché à la tête !',
  'Treffer am Bein!': 'Touché à la jambe !',
  'Kopftreffer durch die Scheibe!': 'Touché à la tête à travers la vitre !',
  'Du wurdest im Auto getroffen!': 'Tu as été touché dans la voiture !',
  'Hier bist du geschützt.': 'Ici, tu es à l\'abri.',
  'Lauf zur Station oder steig in den Rover!': 'Cours à la station ou monte dans le rover !',
  'Bleib hier stehen, bis es fertig ist.': 'Reste ici jusqu\'à la fin.',
  // Update 269
  'Motorhaube öffnen (G)': 'Ouvrir le capot (G)',
  'Motorhaube schließen (G)': 'Fermer le capot (G)',
  'Motor ansehen (G)': 'Regarder le moteur (G)',
  'Haube zu': 'Fermer le capot',
  'Leistung': 'Puissance',
  'Zylinder': 'Cylindres',
  'Hubraum': 'Cylindrée',
  'Lichthupe von hinten! Der Bohrfix-Kombi will vorbei.': 'Appels de phares derrière toi ! Le break Bohrfix veut passer.',
  '100 Autos überholt: Der Bohrfix-Kombi gehört dir! Du findest ihn bei deinen Autos.': '100 voitures doublées : le break Bohrfix est à toi ! Il est avec tes voitures.',
  // Update 268
  'Flugzeug löschen': 'Éteindre l\'avion',
  'Notrutsche öffnen (G)': 'Ouvrir le toboggan (G)',
  'Piloten herausholen (G)': 'Sortir le pilote (G)',
  'Notlandung! Triebwerk brennt.': 'Atterrissage d\'urgence ! Le réacteur brûle.',
  'Abstand halten, bis es steht!': 'Garde tes distances jusqu\'à l\'arrêt !',
  'Fahr mit dem Löschzug an die Landebahn': 'Conduis le camion jusqu\'à la piste',
  'Warte, bis das Flugzeug steht': 'Attends que l\'avion s\'arrête',
  'Öffne die Notrutsche': 'Ouvre le toboggan',
  'Hol den Piloten heraus': 'Sors le pilote',
  'Trag ihn zum Krankenwagen': 'Porte-le jusqu\'à l\'ambulance',
  'Melde dich bei der Flughafenfeuerwehr': 'Présente-toi aux pompiers de l\'aéroport',
  'Lösch das Flugzeug und rette alle an Bord': 'Éteins l\'avion et sauve tout le monde à bord',
  'Ein Flugzeug landet mit brennendem Triebwerk. Lösch es und rette alle an Bord.': 'Un avion atterrit avec un réacteur en feu. Éteins-le et sauve tout le monde à bord.',
  // Update 265
  'Zur ISS hinüber (G)': 'Passer dans l\'ISS (G)',
  'Astronautennudeln essen (G)': 'Manger des nouilles d\'astronaute (G)',
  'In die Koje legen (G)': 'S\'allonger dans la couchette (G)',
  'Reaktor ansehen (G)': 'Regarder le réacteur (G)',
  'Zurück in dein Raumschiff (G)': 'Retourner dans ton vaisseau (G)',
  'Zurück in die Aurora (G)': 'Retourner dans l\'Aurora (G)',
  'Hoch in die „Hummel“ (G)': 'Monter dans le « Bourdon » (G)',
  'Raumanzug an und hinaus (G)': 'Enfiler la combinaison et sortir (G)',
  'Hinunter in die Cupola (G)': 'Descendre dans la Cupola (G)',
  'Wieder hinauf (G)': 'Remonter (G)',
  'Hinunter ins Labor Nauka (G)': 'Descendre au laboratoire Nauka (G)',
  'Zurück nach Swesda (G)': 'Retourner à Zvezda (G)',
  'Roboterarm ERA steuern (G)': 'Piloter le bras robotisé ERA (G)',
  'Bordcomputer (G)': 'Ordinateur de bord (G)',
  'Mondproben untersuchen (G)': 'Analyser les échantillons lunaires (G)',
  'Durchs Labormikroskop schauen (G)': 'Regarder dans le microscope (G)',
  'Aus dem Bodenfenster schauen (G)': 'Regarder par le hublot du sol (G)',
  'Salat ernten (G)': 'Récolter la salade (G)',
  'Salat gießen (G)': 'Arroser la salade (G)',
  'Chili ernten (G)': 'Récolter les piments (G)',
  'Pflanzenlabor: Licht einstellen (G)': 'Labo des plantes : régler la lumière (G)',
  'Aus dem Fenster schauen (G)': 'Regarder par la fenêtre (G)',
  'Aufs Laufband (G)': 'Courir sur le tapis (G)',
  'Essen warm machen (G)': 'Réchauffer le repas (G)',
  'In die Schlafkabine (G)': 'Aller dans la cabine (G)',
  'Vorräte durchsuchen (G)': 'Fouiller les réserves (G)',
  'Gegen die Wand klopfen (G)': 'Taper contre la paroi (G)',
  'Antenne reparieren (G)': 'Réparer l\'antenne (G)',
  'Andocken (X)': 'S\'amarrer (X)',
  'An der ISS andocken (X)': 'S\'amarrer à l\'ISS (X)',
  'Feuer löschen (G)': 'Éteindre le feu (G)',
  'Sicherungen tauschen (G)': 'Changer les fusibles (G)',
  'Kurs neu berechnen (G)': 'Recalculer le cap (G)',
  'Kühlmittel nachfüllen (G)': 'Remettre du liquide de refroidissement (G)',
  'Scheibe abkleben (G)': 'Réparer la vitre (G)',
  'Antenne neu ausrichten (G)': 'Réorienter l\'antenne (G)',
  'Mondmission': 'Mission lunaire',
  // Update 261
  'Servicewagen fahren (G)': 'Conduire la dépanneuse (G)',
  // Update 260
  'Fahrrad aufladen (G)': 'Charger le vélo (G)',
  'Fahrrad abladen (G)': 'Décharger le vélo (G)',
  'Fahrradträger ist leer (G)': 'Le porte-vélo est vide (G)',
  'Fahrradträger': 'Porte-vélo',
  'Ziel erreicht.': 'Destination atteinte.',
  'Autopilot aus.': 'Pilote automatique désactivé.',
  'Flugmodus an: E steigt, R sinkt, P landet.': 'Mode vol : E monte, R descend, P atterrit.',
  'Spiel hängt kurz …': 'Le jeu rame un instant …',
  // Update 259
  'In dein Versteck (G)': 'Aller dans ta cachette (G)',
  'Nach oben ins Autohaus (G)': 'Remonter au garage (G)',
  'Nottreppe nach oben (G)': 'Escalier de secours (G)',
  'Geheimes Regal öffnen (G)': 'Ouvrir l’étagère secrète (G)',
  'Geheimes Regal': 'Étagère secrète',
  'Im Regal': 'Dans l’étagère',
  'Das Regal ist leer. Tippe links auf etwas, um es zu verstecken.': 'L’étagère est vide. Touche quelque chose à gauche pour le cacher.',
  'Autobahn-Ring! Links überholen, rechts geht es raus.': 'Anneau d’autoroute ! Double à gauche, sors à droite.',
  // Update 258
  'Wer darf rein und Autos holen?': 'Qui peut entrer et prendre des voitures ?',
  'Nur Ausgewählte': 'Seulement les personnes choisies',
  'Hier erscheinen alle, die gerade mitspielen.': 'Ici apparaissent tous ceux qui jouent en ce moment.',
  'Gilt für das Autohaus, die Tuner-Box und den Fahrradladen. Du und die Admins kommen immer rein.': 'Valable pour le garage, le box de tuning et le magasin de vélos. Toi et les admins pouvez toujours entrer.',
  'Karosserie': 'Carrosserie',
  'Gratis einbauen': 'Monter gratuitement',
  '+15 % Haltbarkeit je Stufe: weniger Schaden bei Unfällen, Schüssen und Explosionen': '+15 % de solidité par niveau : moins de dégâts lors des accidents, tirs et explosions',
  // Update 257
  'kostenlos': 'gratuit',
  'Das ist dein Laden: Alle Räder sind für dich kostenlos.': 'C’est ton magasin : tous les vélos sont gratuits pour toi.',
  // Update 256
  'Auto abholen (G)': 'Récupérer une voiture (G)',
  'Fahrräder ansehen (G)': 'Voir les vélos (G)',
  'Autohaus an der Villa': 'Garage près de la villa',
  'Autohaus an der Villa verschenken': 'Offrir le garage près de la villa',
  'Zurücknehmen': 'Reprendre',
  // Update 255
  'Ins U-Boot steigen (G)': 'Monter dans le sous-marin (G)',
  'Mit dem Beiboot zum U-Boot fahren (G)': 'Rejoindre le sous-marin en canot (G)',
  'Hinausgehen (G)': 'Sortir (G)',
  'Hinaufklettern (G)': 'Remonter (G)',
  'Raus aus dem Boot! (G)': 'Quitter le bateau ! (G)',
  'Ans Steuer setzen (G)': 'Prendre la barre (G)',
  'Durchs Sehrohr schauen (G)': 'Regarder dans le périscope (G)',
  'Sonar-Ping senden (G)': 'Envoyer un ping sonar (G)',
  'Volle Kraft voraus! (G)': 'En avant toute ! (G)',
  'Leck abdichten (G)': 'Colmater la fuite (G)',
  'Jagd auf Schmuggler starten (G)': 'Lancer la chasse aux contrebandiers (G)',
  'Selbst schwimmen (X)': 'Nager soi-même (X)',
  'MELDEN': 'SIGNALER',
  'Kiste rufen': 'Appeler la caisse',
  'LICHTHUPE': 'APPEL DE PHARES',
  'Miniaturwelt betreten (G)': 'Entrer dans le monde miniature (G)',
  'Unter Deck gehen (G)': 'Descendre sous le pont (G)',
  'In den Hangar hinunter (G)': 'Descendre au hangar (G)',
  'In den Schiffsbauch steigen (G)': 'Descendre dans la cale (G)',
  // Update 254
  'Selbst aufstellen': 'Installer soi-même',
  'Fischbrötchen essen (G)': 'Manger un sandwich au poisson (G)',
  'Aufzug zur Plaza (G)': 'Ascenseur vers la Plaza (G)',
  'Aufzug nach unten (G)': 'Ascenseur vers le bas (G)',
  'Flamingos füttern (G)': 'Nourrir les flamants roses (G)',
  'Marshmallow grillen (G)': 'Griller un marshmallow (G)',
  'In den Whirlpool setzen (G)': 'Entrer dans le jacuzzi (G)',
  'Billardkugeln anstoßen (G)': 'Casser les billes de billard (G)',
  'Die Gartenparty': 'La fête au jardin',
  'Der Einbrecher': 'Le cambrioleur',
  'Der vergessene Code': 'Le code oublié',
  'Die Geister im Schlosspark': 'Les fantômes du parc du château',
  'Das Ringturnier': 'Le tournoi des anneaux',
  'Das verlorene Siegel': 'Le sceau perdu',
  // Update 253
  'Kofferraum öffnen (G)': 'Ouvrir le coffre (G)',
  'Deine Sachen aufheben (G)': 'Ramasser tes affaires (G)',
  'Tasche aufheben (G)': 'Ramasser le sac (G)',
  'Du hast deine Sachen wieder.': 'Tu as récupéré tes affaires.',
  'Du hast die Sachen aufgehoben.': 'Tu as ramassé les affaires.',
  'Der Kofferraum ist voll.': 'Le coffre est plein.',
  'Alles einladen': 'Tout charger',
  'Alles nehmen': 'Tout prendre',
  'Im Auto': 'Dans la voiture',
  'Feuerwerk als Kiste neben das Auto stellen': 'Poser les feux d’artifice en caisse à côté de la voiture',
  'Im Kofferraum liegt noch etwas!': 'Il y a encore quelque chose dans le coffre !',
  'Deine Sachen liegen jetzt hier im Kofferraum.': 'Tes affaires sont maintenant dans ce coffre.',
  // Update 250
  'Tür von innen öffnen (G)': 'Ouvrir la porte de l’intérieur (G)',
  'In 30 Sekunden kommen neue Ritter ins Schloss, und die Schatzkammer wird wieder gefüllt.': 'Dans 30 secondes, de nouveaux chevaliers arrivent au château et la salle du trésor est de nouveau remplie.',
  'Das Schloss ist wieder voll bewacht.': 'Le château est de nouveau bien gardé.',
  // Update 249
  'Fallgitter hochstemmen (G)': 'Soulever la herse (G)',
  'Fallgitter hochstemmen': 'Soulever la herse',
  'Fallgitter hochwinden (G)': 'Actionner le treuil de la herse (G)',
  'Bleib am Gitter stehen und halte durch!': 'Reste près de la herse et tiens bon !',
  'Das Fallgitter ist oben!': 'La herse est levée !',
  'Das Fallgitter ist oben. Hinein!': 'La herse est levée. Entre !',
  'Das Fallgitter ist aufgesprengt!': 'La herse a explosé !',
  'Schloss Falkenstein: Das Fallgitter ist unten. Stemm es hoch, spreng es auf, oder such einen anderen Weg hinein.': 'Château Falkenstein : la herse est baissée. Soulève-la, fais-la sauter ou trouve un autre chemin.',
  'Die Alarmglocke läutet! Aus dem Ritterhaus kommt Nachschub, bis der Burgvogt im oberen Hof besiegt ist.': 'La cloche d’alarme sonne ! Des renforts arrivent jusqu’à ce que le bailli, dans la cour haute, soit vaincu.',
  'Er holt zum Erdstoß aus: Spring oder lauf weg!': 'Il va frapper le sol : saute ou éloigne-toi !',
  'Der Schwarze Ritter ruft seine Garde zurück!': 'Le Chevalier noir rappelle sa garde !',
  'Diebe im Schloss! Das Fallgitter fällt, und neue Wachen sind da. Kämpf dich hinaus!': 'Des voleurs au château ! La herse tombe et de nouveaux gardes arrivent. Bats-toi pour sortir !',
  'Komm am Fallgitter vorbei': 'Passe la herse',
  'Burgvogt im oberen Hof: erster Schlüssel': 'Bailli dans la cour haute : première clé',
  'Schwarzer Ritter im Thronsaal: zweiter Schlüssel': 'Chevalier noir dans la salle du trône : deuxième clé',
  'Zwei Schlösser: Ein Schlüssel fehlt noch': 'Deux serrures : il manque une clé',
  'Zwei Schlösser: Burgvogt und Schwarzer Ritter haben die Schlüssel': 'Deux serrures : le bailli et le Chevalier noir ont les clés',
  // Update 248
  'Aufzug: Etage wählen (G)': 'Ascenseur : choisir l’étage (G)',
  'Etage wählen': 'Choisir l’étage',
  'Aufzug': 'Ascenseur',
  'Lobby und Hallenbad': 'Hall et piscine',
  'Hotelzimmer': 'Chambres',
  'Himmelsbar': 'Bar du ciel',
  'Dach: Wingsuit': 'Toit : wingsuit',
  'Wingsuit anziehen (G)': 'Mettre la wingsuit (G)',
  'Wingsuit ausziehen (G)': 'Enlever la wingsuit (G)',
  'Wingsuit ausgezogen.': 'Wingsuit enlevée.',
  'Wingsuit an! Lauf über das Brett und spring. Vor = stürzen, zurück = abfangen, Leertaste = Fallschirm.': 'Wingsuit mise ! Cours sur la planche et saute. Avant = plonger, arrière = redresser, espace = parachute.',
  'Du fliegst! Vor = stürzen, zurück = abfangen, Leertaste = Fallschirm.': 'Tu voles ! Avant = plonger, arrière = redresser, espace = parachute.',
  'Fallschirm offen! Lenk zum Landeplatz.': 'Parachute ouvert ! Dirige-toi vers un endroit pour atterrir.',
  'Autsch! Du bist gegen ein Hindernis geflogen. Der Notschirm ist offen.': 'Aïe ! Tu as heurté un obstacle. Le parachute de secours est ouvert.',
  'Mit dem Empfang reden (G)': 'Parler à la réception (G)',
  'Etwas trinken (G)': 'Boire quelque chose (G)',
  'Im Hotelbett schlafen (G)': 'Dormir dans le lit de l’hôtel (G)',
  'Hier darfst du nicht bauen': 'Tu ne peux pas construire ici',
  'Schlüssel aufheben (G)': 'Ramasser la clé (G)',
  'Schatzkammer aufschließen (G)': 'Ouvrir la salle du trésor (G)',
  'Verschlossen: Der Schwarze Ritter hat den Schlüssel': 'Fermé : le Chevalier noir a la clé',
  'Die Schatzkammer ist offen!': 'La salle du trésor est ouverte !',
  'Schloss Falkenstein: Ritter bewachen den Schatz. Der Schwarze Ritter im Thronsaal hat den Schlüssel.': 'Château Falkenstein : des chevaliers gardent le trésor. Le Chevalier noir, dans la salle du trône, a la clé.',
  'Du hast deine Beute verloren.': 'Tu as perdu ton butin.',
  'Geschafft! Der Schatz ist in Sicherheit.': 'Réussi ! Le trésor est en sécurité.',
  'Alle Ritter sind besiegt. Das Schloss gehört euch!': 'Tous les chevaliers sont vaincus. Le château est à vous !',
  'Besiege den Schwarzen Ritter': 'Bats le Chevalier noir',
  'Schließ die Schatzkammer auf': 'Ouvre la salle du trésor',
  'Bring den Schatz hinaus': 'Sors le trésor du château',
  'Lkw übernehmen (G)': 'Prendre le camion (G)',
  'Container aufbrechen (G)': 'Forcer le conteneur (G)',
  'Container aufbrechen': 'Forcer le conteneur',
  'Bleib an der Tür stehen.': 'Reste près de la porte.',
  'Der Container ist offen! Nimm die Sachen einzeln heraus.': 'Le conteneur est ouvert ! Prends les objets un par un.',
  'Mit Kalle reden (G)': 'Parler à Kalle (G)',
  'Ware aus dem Hafen': 'Marchandise du port',
  'Du hast den Lkw! Fahr ihn an eine ruhige Stelle und brich hinten den Container auf.': 'Tu as le camion ! Conduis-le dans un endroit calme et force le conteneur à l’arrière.',
  // Update 247
  'Glück auf! Mit dem Fluganzug fliegst du auch hier. Schießen sprengt den Fels weg.': 'Bonne chance ! Avec la combinaison volante, tu voles aussi ici. Tirer fait sauter la roche.',
  'Fels wegsprengen (G)': 'Faire sauter la roche (G)',
  'Hier ist Fels im Weg': 'La roche bloque le passage',
  // Update 246
  'Zwillingsbohrer': 'Perforateur double', 'Plasmabohrer': 'Foreuse plasma', 'Zwei Meißel nebeneinander: baut zwei Stücke auf einmal ab.': 'Deux burins côte à côte : casse deux blocs à la fois.', 'Geht tief hinein und baut drei Stücke auf einmal ab.': 'Creuse profond et casse trois blocs à la fois.', 'Das Beste, was es gibt: drei mal drei Stücke, sofort.': 'Le meilleur : trois blocs sur trois, tout de suite.', 'Kletterschuhe': 'Chaussons d’escalade',
  // Update 245
  'Bergladen': 'Boutique de la mine', 'Grubenmarken': 'jetons de mine', 'Berta tauscht dein Erz gegen Grubenmarken. Eine Marke ist so viel wert wie ein Coin.': 'Berta échange ton minerai contre des jetons. Un jeton vaut un Coin.', 'Kein Erz im Rucksack': 'Pas de minerai dans le sac', 'Werkzeug': 'Outils', 'Ausrüstung': 'Équipement', 'In der Hand': 'En main',
  'Hammer und Meißel': 'Marteau et burin', 'Spitzhacke': 'Pioche', 'Schlagbohrer': 'Perforateur', 'Presslufthammer': 'Marteau-piqueur', 'Diamantbohrer': 'Foreuse à diamant', 'Rucksack': 'Sac à dos', 'Stirnlampe': 'Lampe frontale', 'Spürgerät': 'Détecteur',
  'Damit fängt jeder an. Langsam, aber es geht durch alles.': 'Tout le monde commence avec. Lent, mais ça passe partout.', 'Deutlich schneller, vor allem in Lehm und Schiefer.': 'Bien plus rapide, surtout dans l’argile et le schiste.', 'Der Klassiker unter Tage.': 'Le classique sous terre.', 'Fast doppelt so schnell wie der Schlagbohrer.': 'Presque deux fois plus rapide que le perforateur.', 'Rasend schnell und bricht gleich zwei Meter tiefer durch.': 'Ultra-rapide, et creuse deux mètres plus loin.',
  'Neu graben': 'Creuser à nouveau', 'Danach ist der Fels wieder zu. Werkzeug, Marken und Erz behältst du.': 'La roche se referme. Tu gardes tes outils, tes jetons et ton minerai.', 'Erzgrube zurücksetzen': 'Réinitialiser la mine de minerai', 'Stollen zurücksetzen': 'Réinitialiser le tunnel', 'Wirklich? Noch einmal drücken': 'Vraiment ? Appuie encore', 'Laden verlassen': 'Quitter la boutique',
  'Im Bergladen einkaufen (G)': 'Acheter à la boutique de la mine (G)', 'Erzgrube zurücksetzen (G)': 'Réinitialiser la mine (G)', 'Wirklich zurücksetzen? (G)': 'Vraiment réinitialiser ? (G)', 'Fels abschlagen (G)': 'Casser la roche (G)', 'Werkzeug nehmen (G)': 'Prendre l’outil (G)', 'Werkzeug weglegen (G)': 'Ranger l’outil (G)', 'Hol dein Werkzeug vom Regal': 'Prends ton outil sur l’étagère', 'Dafür brauchst du dein Werkzeug': 'Il te faut ton outil',
  'Im Spiel ist ein Fehler passiert': 'Une erreur est survenue dans le jeu', 'Das Spiel hat gehangen': 'Le jeu s’est figé', 'Letztes Mal ist das Spiel abgestürzt': 'Le jeu a planté la dernière fois', 'Bericht über ein Problem': 'Signaler un problème', 'Schick den Bericht ab, dann lässt sich der Fehler finden. Darin steht nur, wo du im Spiel warst und was du zuletzt gemacht hast.': 'Envoie le rapport pour qu’on trouve l’erreur. Il indique seulement où tu étais dans le jeu et ce que tu as fait en dernier.',
  'Bericht ansehen': 'Voir le rapport', 'Bericht abschicken': 'Envoyer le rapport', 'Wird geschickt …': 'Envoi …', 'Bericht ist verschickt. Danke!': 'Rapport envoyé. Merci !', 'Text kopieren': 'Copier le texte', 'Kopiert': 'Copié', 'Ich stecke fest: zurück auf die Straße': 'Je suis coincé : retour à la rue', 'Weiterspielen': 'Continuer', 'Hilfe': 'Aide', 'Du bist wieder frei.': 'Tu es de nouveau libre.',
  // Update 243
  'Alles bereit machen': 'Tout installer', 'Wieder einpacken': 'Tout ranger', 'Kiste anzünden': 'Allumer la caisse', 'Feuerzeug werfen': 'Lancer le briquet', 'Dein Feuerwerk steht bereit.': 'Ton feu d’artifice est prêt.', 'Zündschnur anzünden (G)': 'Allumer la mèche (G)',
  'Der ganze Wagen brennt! Lauf weg!': 'Tout le chariot brûle ! Cours !', 'Die ganze Kiste brennt! Lauf weg!': 'Toute la caisse brûle ! Cours !', 'Die Zündschnur brennt! Geh ein Stück zurück und schau zu.': 'La mèche brûle ! Recule un peu et regarde.', 'Alles wieder in der Kiste.': 'Tout est de nouveau dans la caisse.',
  'Hier ist zu wenig Platz. Geh auf eine freie Fläche, zum Beispiel in einen Park.': 'Il n’y a pas assez de place ici. Va dans un endroit dégagé, par exemple un parc.', 'Du bist weit weg. Dein aufgebautes Feuerwerk liegt wieder in der Kiste.': 'Tu es loin. Ton feu d’artifice est de nouveau dans la caisse.',
  // Update 241
  'Kasse': 'Caisse', 'Bezahlen (gratis)': 'Payer (gratuit)', 'Kassiere …': 'Encaissement …', 'Übertragung auf diesem Gerät': 'Transmission sur cet appareil', 'Automatisch': 'Automatique', 'Datenbank (Supabase)': 'Base de données (Supabase)', 'Direkt': 'Directe', 'Schmuggler-U-Boot fahren (G)': 'Conduire le sous-marin des contrebandiers (G)', 'Stille Fracht': 'Cargaison silencieuse', 'Großbrand im Hafen': 'Grand incendie au port', 'Eingeklemmt': 'Coincé', 'Das Spenderherz': 'Le cœur du donneur', 'Busunfall': 'Accident de bus', 'Sonderaufträge der Feuerwehr': 'Missions spéciales des pompiers', 'Sonderaufträge des Rettungsdienstes': 'Missions spéciales des secours', 'Container brennen! Lösch alles, bevor das Feuer übergreift.': 'Des conteneurs brûlent ! Éteins tout avant que le feu ne se propage.', 'Mit dem Rettungsspreizer den Fahrer befreien.': 'Libérer le conducteur avec l’écarteur.', 'Schnell ins Krankenhaus, aber ohne Rempler.': 'Vite à l’hôpital, mais sans choc.', 'Vier Verletzte: Wem hilfst du zuerst?': 'Quatre blessés : qui aides-tu en premier ?', 'Goldrausch': 'Ruée vers l’or', 'Urgestein': 'Roche mère', 'Neues Grubenfeld öffnen (G)': 'Ouvrir un nouveau champ de mine (G)', 'Erz wiegen und verkaufen (G)': 'Peser et vendre le minerai (G)', 'Rettungsspreizer nehmen (G)': 'Prendre l’écarteur (G)', 'Fahrer herausziehen (G)': 'Sortir le conducteur (G)', 'Kühlbox nehmen (G)': 'Prendre la glacière (G)', 'Verletzten versorgen (G)': 'Soigner le blessé (G)', 'Auf die Trage legen (G)': 'Mettre sur le brancard (G)', 'Bugleine losmachen (G)': 'Détacher l’amarre avant (G)', 'Heckleine losmachen (G)': 'Détacher l’amarre arrière (G)', 'Frachter klauen': 'Voler le cargo', 'Auftrag abbrechen (X)': 'Abandonner la mission (X)', 'Fischerhafen': 'Port de pêche', 'Leuchtturm': 'Phare', 'Erzgrube': 'Mine de minerai',
  // Update 240
  'Feuerwerk': 'Feu d’artifice', 'Erbsen': 'Pétards pois', 'Kerzen': 'Cierges', 'Böller': 'Pétards', 'Kette': 'Mitraille', 'Kreisel': 'Toupie', 'Vulkan': 'Volcan', '16 Schuss': '16 coups', '49 Schuss': '49 coups', 'Goldweide': 'Saule doré', 'Farbkugel': 'Boule colorée', 'Blinkstern': 'Étoile', 'ANZÜNDEN': 'ALLUMER', 'WERFEN': 'LANCER', 'HINSTELLEN': 'POSER', 'WEG-LEGEN': 'RANGER', 'FALLEN LASSEN': 'LÂCHER', 'KREISEN': 'TOURNER', 'Flamme an die Lunte': 'La flamme sur la mèche', 'Gut so, dranbleiben!': 'Bien, continue !', 'Maustaste halten und Maus bewegen': 'Garde le clic et bouge la souris', 'Finger halten und ziehen': 'Garde le doigt et glisse', 'Kurz drücken wirft nah, lange halten wirft weit': 'Appui court : près, appui long : loin', 'Feuerzeug weg! Es blinkt rot am Boden.': 'Briquet perdu ! Il clignote en rouge au sol.', 'Kein Feuerwerk hier. Im Supermarkt gibt es alles umsonst.': 'Pas de feu d’artifice ici. Tout est gratuit au supermarché.', 'Einkaufswagen nehmen (G)': 'Prendre un chariot (G)', 'Wagen loslassen (G)': 'Lâcher le chariot (G)', 'Wagen schieben (G)': 'Pousser le chariot (G)', 'Feuerwerk ausladen (G)': 'Décharger (G)', 'In den Kofferraum laden (G)': 'Charger dans le coffre (G)', 'Feuerwerk aus dem Kofferraum holen (G)': 'Sortir du coffre (G)', 'Raketenglas aufstellen (G)': 'Poser la bouteille (G)', 'Orange Abdeckung abziehen (G)': 'Retirer le capuchon orange (G)', 'Rakete ins Glas stellen (G)': 'Mettre la fusée dans la bouteille (G)', 'Feuerzeug ranhalten (G)': 'Approcher le briquet (G)', 'Feuerzeug aufheben (G)': 'Ramasser le briquet (G)', 'Fallen lassen (G)': 'Lâcher (G)', 'Feuerwerkskiste hochheben (G)': 'Soulever le carton (G)', 'Kiste abstellen (G)': 'Poser le carton (G)', 'Kiste in den Kofferraum legen (G)': 'Mettre le carton dans le coffre (G)', 'Silvester in der Stadt': 'Le Nouvel An en ville', 'Auftrag starten': 'Commencer la mission', 'Später': 'Plus tard', 'Frohes neues Jahr!': 'Bonne année !', 'Hol dir im Supermarkt Böller, Raketen und Batterien. Alles ist umsonst. Pack den Einkaufswagen voll und fahr hin, wo du feiern willst.': 'Prends des pétards, des fusées et des batteries au supermarché. Tout est gratuit. Remplis ton chariot et va où tu veux faire la fête.', 'Im echten Leben: erst ab 18, mit Abstand, und nie einen Blindgänger noch mal anzünden.': 'Dans la vraie vie : à partir de 18 ans, à distance, et ne rallume jamais un pétard raté.', 'Nimm im Supermarkt einen Wagen und pack fünf Packungen Feuerwerk ein': 'Prends un chariot au supermarché et mets-y cinq paquets', 'Bring alles zu deinem Platz: Wagen schieben oder ins Auto laden, dann ausladen': 'Apporte tout à ton endroit : pousse le chariot ou charge la voiture, puis décharge', 'Stell das Raketenglas auf und lass eine Rakete steigen': 'Pose la bouteille et lance une fusée', 'Zünde eine Batterie, einen Vulkan oder einen Kreisel': 'Allume une batterie, un volcan ou une toupie', 'Zünde drei Böller oder Knallketten': 'Allume trois pétards ou mitrailles',
  // Update 239
  'Deine Gang': 'Ton gang', 'Gang gründen': 'Créer le gang', 'Gang verlassen': 'Quitter le gang', 'Wirklich verlassen?': 'Vraiment quitter ?', 'Weg zur Hütte zeigen': 'Montrer le chemin de la cabane', 'Einladen': 'Inviter', 'Gefragt': 'Demandé', 'Ablehnen': 'Refuser', 'verletzt': 'blessé', 'Chef': 'Chef', 'Gründe eine Gang, lade Freunde ein und verteidigt zusammen eure Holzhütte vor der Stadt gegen Angriffe.': 'Crée un gang, invite des amis et défendez ensemble votre cabane en bois près de la ville.', 'Gangs gehen nur, wenn du online bist.': 'Les gangs ne marchent qu’en ligne.', 'Auf die Liege legen und versorgen (G)': 'Poser sur le lit et soigner (G)', 'Absetzen (G)': 'Poser (G)', 'Verbinden (G)': 'Se soigner (G)', 'Waffen und Munition nehmen (G)': 'Prendre armes et munitions (G)', 'Versorgen': 'Soigner', 'Verletzt': 'Blessé', 'Bleib an der Liege.': 'Reste près du lit.', 'Warte auf Hilfe aus deiner Gang.': 'Attends l’aide de ton gang.', 'Du wirst getragen …': 'On te porte …', 'Du bist verletzt! Jemand aus deiner Gang muss dich in die Hütte tragen und versorgen.': 'Tu es blessé ! Quelqu’un de ton gang doit te porter à la cabane et te soigner.', 'DUCKEN': 'BAISSER', 'Ducken (Strg)': 'Se baisser (Ctrl)', 'Nach vorn': 'Vers l’avant', 'Dein Selfie': 'Ton selfie', 'Wem willst du es schicken?': 'À qui veux-tu l’envoyer ?', 'Frachter klauen (G)': 'Voler le cargo (G)', 'Schiff den Schmugglern übergeben (G)': 'Donner le navire aux contrebandiers (G)', 'Frachthafen': 'Port de fret',
  // Update 236
  'Das geht nur, wenn du online bist.': 'Possible seulement si tu es en ligne.', 'Gerade ist niemand sonst da.': 'Personne d’autre n’est là pour l’instant.', 'Alle auf der Website anrufen': 'Appeler tous ceux qui sont sur le site',
  // Update 235
  'Öffnung': 'Ouverture', 'Fenster': 'Fenêtre', 'Tür': 'Porte', 'Schießscharte': 'Meurtrière', 'Alles weg': 'Tout enlever', 'Sicher?': 'Sûr ?', 'ART': 'TYPE', 'EINBAUEN': 'INSTALLER',
  'Alles löschen, was ich gebaut habe': 'Supprimer tout ce que j’ai construit', 'Art der Öffnung wechseln (R)': 'Changer le type d’ouverture (R)', 'Schau auf eine deiner Wände': 'Regarde un de tes murs', 'Das ist nicht deine Wand': 'Ce n’est pas ton mur', 'Du hast gerade nichts gebaut.': 'Tu n’as rien construit pour l’instant.',
  'Linksklick: einbauen oder wieder zumachen · R: Art wechseln · E: fertig': 'Clic gauche : installer ou refermer · R : changer de type · E : fini', 'Linksklick: setzen · Rechtsklick: Form · R: drehen · Entf: alles löschen · E: fertig': 'Clic gauche : poser · clic droit : forme · R : tourner · Suppr : tout effacer · E : fini',
  'Die Polizei kommt nicht hoch und schießt dir den Boden weg!': 'La police ne peut pas monter et tire sur ton sol !', 'Waffenschrank': 'Armoire à armes', 'Waffenschrank öffnen (G)': 'Ouvrir l’armoire à armes (G)', 'Alles ablegen': 'Tout ranger', 'Ablegen': 'Ranger', 'Nehmen': 'Prendre', 'Bei dir': 'Sur toi', 'Im Schrank': 'Dans l’armoire', 'in der Hand': 'en main',
  'Du trägst keine Waffen.': 'Tu ne portes pas d’arme.', 'Der Schrank ist leer. Tippe links auf eine Waffe, um sie abzulegen.': 'L’armoire est vide. Touche une arme à gauche pour la ranger.', 'Live verfolgen': 'Suivre en direct', 'Nicht mehr verfolgen': 'Ne plus suivre', 'Verfolgung beendet.': 'Suivi terminé.', 'Voller Bargeld, mit Begleitschutz': 'Plein d’argent, avec escorte',
  'Blaulicht': 'Gyrophare', 'Blaulicht an oder aus (K)': 'Gyrophare marche ou arrêt (K)', 'Blaulicht an.': 'Gyrophare allumé.', 'Blaulicht aus.': 'Gyrophare éteint.',
  // Update 234
  'Baumodus (E)': 'Mode construction (E)', 'Baumodus': 'Mode construction', 'Platte': 'Plaque', 'Schräge': 'Rampe',
  'Wand': 'Mur', 'übrig': 'restants', 'FORM': 'FORME', 'DREHEN': 'TOURNER',
  'SETZEN': 'POSER', 'Teil setzen': 'Poser la pièce', 'Nächste Form': 'Forme suivante', 'Teil drehen (R)': 'Tourner la pièce (R)',
  'Baumodus beenden (E)': 'Quitter la construction (E)', 'Linksklick: setzen · Rechtsklick: Form · R: drehen · E: fertig': 'Clic gauche : poser · clic droit : forme · R : tourner · E : fini', 'Limit erreicht: zerstöre erst alte Teile': 'Limite atteinte : détruis d’abord d’anciennes pièces', 'Hier steht schon etwas': 'Il y a déjà quelque chose ici',
  'Hier fehlt der Halt': 'Il manque un appui ici', 'Hier ist kein Platz': 'Pas de place ici', 'In der Schule wird nicht gebaut': 'On ne construit pas à l’école', 'Beifahrer': 'Passager',
  'Hinten': 'Arrière', 'Hinten rein': 'Monter à l’arrière', 'Ans Steuer': 'Au volant', 'Du sitzt jetzt am Steuer.': 'Tu es maintenant au volant.',
  'Geklaut, und keiner hat es gemerkt. Der Hehler kauft das Auto.': 'Volée, et personne n’a rien vu. Le receleur achète la voiture.', 'Die Alarmanlage geht los! Die Polizei weiß Bescheid.': 'L’alarme se déclenche ! La police est prévenue.', 'Dein Mikrofon ist noch an. Leute in der Nähe hören dich.': 'Ton micro est encore allumé. Les gens autour de toi t’entendent.', 'Dein Mikrofon ist noch an. Alle im Stadt-Anruf hören dich.': 'Ton micro est encore allumé. Tout le monde dans l’appel de la ville t’entend.',
  'Sprechen ist noch an, dein Mikrofon ist stumm.': 'La voix est encore active, ton micro est coupé.', 'Türen offen': 'Portes ouvertes', 'Tippe dein Ziel an, dann steigst du dort von selbst aus.': 'Touche ta destination, tu y descendras tout seul.', 'Du steigst dort von selbst aus.': 'Tu y descendras tout seul.',
  'Die Türen sind zu. Warte, bis der Zug hält.': 'Les portes sont fermées. Attends l’arrêt du train.', 'Du schießt auf einen Zug!': 'Tu tires sur un train !', 'Der Zug ist entgleist! Du wurdest hinausgeschleudert.': 'Le train a déraillé ! Tu as été éjecté.', 'Stadtplan': 'Plan de la ville',
  'Tippe auf eine freie Stelle für ein Ziel': 'Touche un endroit libre pour une destination', 'Ziel gesetzt': 'Destination choisie', 'Mitspieler': 'Joueurs', 'Orte': 'Lieux',
  'Bahnen': 'Trains', 'Ganze Karte zeigen': 'Voir toute la carte', 'Zu mir': 'Vers moi', 'Karte schließen (M)': 'Fermer la carte (M)',
  'Ort außerhalb der Stadt': 'Lieu hors de la ville', 'Ein Auftrag': 'Une mission', 'steht da': 'à quai', 'jetzt': 'maintenant',
  // Update 232
  'Clip der letzten Minute speichern (F9). Ziehen verschiebt den Knopf.': 'Enregistrer le clip de la dernière minute (F9). Glisser pour déplacer le bouton.', 'Clip speichern (F9), ziehen zum Verschieben': 'Enregistrer le clip (F9), glisser pour déplacer',
  // Update 231
  'Alle Waffen nehmen (G)': 'Prendre toutes les armes (G)', 'Scan': 'Scan', 'Befehle': 'Commandes', 'Lumi hört zu': 'Lumi écoute', 'Verfolger scannen': 'Scanner les poursuivants',
  // Update 230
  'Körper': 'Corps', 'Gesicht': 'Visage', 'Bart, Brille': 'Barbe, lunettes', 'Mann': 'Homme', 'Frau': 'Femme', 'Divers': 'Non binaire', 'Figur': 'Silhouette', 'Schlank': 'Mince', 'Kräftig': 'Robuste', 'Kopfform': 'Forme de tête', 'Hautfarbe': 'Couleur de peau', 'Augenfarbe': 'Couleur des yeux', 'Haarfarbe': 'Couleur des cheveux', 'Frisur': 'Coiffure', '🎲 Zufall': '🎲 Au hasard', 'Glatze': 'Chauve', 'Pferdeschwanz': 'Queue de cheval', 'Locken': 'Boucles', 'Zwei Zöpfe': 'Deux nattes', 'Rastas': 'Dreadlocks', 'Kopftuch': 'Foulard', 'Vollbart': 'Barbe complète', 'Schnurrbart': 'Moustache', 'Sonnenbrille': 'Lunettes de soleil', 'Jogginghose': 'Jogging', 'Weite Hose': 'Pantalon large', '🎮 Der Admin steuert mit': "🎮 L'admin prend les commandes", 'Herunterladen': 'Télécharger', 'An den Stadt-Chat schicken': 'Envoyer dans le chat de la ville', 'Dein Clip': 'Ton clip',
  // Update 228 und 229
  'Sprechen': 'Parler', 'In der Nähe': 'À proximité', 'Stadt-Anruf': 'Appel de la ville', 'Mikrofon': 'Micro', 'Beitreten': 'Rejoindre', 'Man kann dich hören.': "On peut t'entendre.", 'Du hörst nur zu.': 'Tu écoutes seulement.', 'Mit allen in der Stadt sprechen.': 'Parler avec toute la ville.', 'Alle, die nah bei dir sind, hören dich.': "Tous ceux qui sont près de toi t'entendent.", 'Andere hören': 'Entendre les autres', 'Leute in deiner Nähe, auch wenn du nicht sprichst.': "Les gens près de toi, même si tu ne parles pas.", 'Zusehen': 'Regarder', 'Wem zuschauen?': 'Regarder qui ?', 'Zuschauen beenden': 'Arrêter', 'Den Stein ansehen und putzen (G)': 'Examiner et nettoyer la pierre (G)', 'Drehen': 'Tourner', 'Putzen': 'Nettoyer', 'Zurücklegen': 'Reposer',
  // Update 227
  'Haus kostenlos reparieren (G)': 'Réparer la maison gratuitement (G)', 'Durchs Fenster klettern (G)': 'Passer par la fenêtre (G)', 'Route planen': "Planifier l'itinéraire", '▼ rückwärts': '▼ marche arrière',
  // Update 225
  'Mit dem Lift nach unten (G)': "Descendre en ascenseur (G)", 'Mit dem Lift nach oben (G)': "Monter en ascenseur (G)", 'Geheimtür öffnen (G)': 'Ouvrir la porte secrète (G)', 'Tresortür öffnen (G)': 'Ouvrir la porte blindée (G)', 'Den Kern der Stadt klauen (G)': 'Voler le cœur de la ville (G)', 'Der Kern der Stadt': 'Le cœur de la ville',
  'Mine Maulwurf': 'Mine « La Taupe »', 'In der Mine arbeiten (G)': 'Travailler à la mine (G)', 'Schicht beenden (G)': 'Finir le service (G)', 'Schlagbohrer nehmen (G)': 'Prendre le perforateur (G)', 'Schlagbohrer ansetzen (G)': 'Percer la roche (G)', 'Sprengstoff einsetzen (G)': 'Placer les explosifs (G)', 'Zünden (G)': 'Faire exploser (G)', 'In den Maulwurf steigen (G)': 'Monter dans la Taupe (G)', 'Neuen Stollen graben (G)': 'Creuser une nouvelle galerie (G)',
  // Update 224
  'Einsame Insel': 'Île déserte', 'Überleb fünf Minuten auf einer einsamen Insel, ganz ohne Waffen.': 'Survis cinq minutes sur une île déserte, sans aucune arme.', 'Geh zu Käpt\'n Piet am Stadthafen': 'Va voir le capitaine Piet au port de la ville', 'Überleb fünf Minuten auf der Palmeninsel': "Survis cinq minutes sur l'île aux palmiers",
  'Der Schatz der Insel': "Le trésor de l'île", 'Finde die Kartenteile und grab den Piratenschatz aus.': 'Trouve les morceaux de carte et déterre le trésor des pirates.', 'Finde den Schatz auf der Palmeninsel': "Trouve le trésor sur l'île aux palmiers",
  'Floß bauen': 'Construire un radeau', 'Bau ein Floß und segle an den Haien vorbei nach Hause.': 'Construis un radeau et rentre en évitant les requins.', 'Bau ein Floß und segle zur Boje': "Construis un radeau et navigue jusqu'à la bouée",
  'Als Bauarbeiter arbeiten (G)': 'Travailler comme maçon (G)', 'Aufs Gerüst klettern (G)': "Monter sur l'échafaudage (G)", 'Vom Gerüst steigen (X)': "Descendre de l'échafaudage (X)", 'Farbe rollen (G)': 'Peindre (G)', 'Rollläden öffnen (G)': 'Ouvrir les volets (G)', 'Rollläden schließen (G)': 'Fermer les volets (G)',
  // Update 223
  'Flüssig': "Fluide", 'Einfaches Licht ohne Schatten und Spiegelungen. Am besten für ältere iPads.': "Lumière simple, sans ombres ni reflets. Idéal pour les iPads plus anciens.",
  // Update 222
  'Gold am Grund': "L'or des profondeurs", 'Leih dir eine Taucherausrüstung und birg fünf Goldbarren.': "Emprunte un équipement de plongée et remonte cinq lingots d'or.", 'Birg fünf Goldbarren und bring sie ins Tauchzentrum': "Remonte cinq lingots et apporte-les au centre de plongée", 'Jäger der Tiefe': "Chasseur des profondeurs", 'Starte vom Flugzeugträger und spür Drogen-U-Boote auf.': "Décolle du porte-avions et repère les sous-marins de la drogue.", 'Orte und versenk drei Drogen-U-Boote': "Localise et coule trois sous-marins de la drogue", 'Flugzeugträger': "Porte-avions", 'Taucherausrüstung leihen (G)': "Emprunter l'équipement de plongée (G)", 'Ausrüstung zurückgeben (G)': "Rendre l'équipement (G)", 'Goldbarren bergen (G)': "Récupérer le lingot (G)", 'Aufzug zum Flugdeck (G)': "Ascenseur vers le pont d'envol (G)", 'Aufzug zum Wasser (G)': "Ascenseur vers l'eau (G)", 'Aufzug zur Brücke (G)': "Ascenseur vers la passerelle (G)", 'Aufzug zum Deck (G)': "Ascenseur vers le pont (G)", 'Drogen-U-Boote suchen (G)': "Chercher les sous-marins (G)", 'Geschütz fernsteuern (G)': "Commander le canon (G)", 'Marine-Jet klauen (X)': "Voler le jet de la marine (X)", 'Mit dem Jet starten (X)': "Décoller avec le jet (X)", 'Das Fangseil hat dich!': "Le brin d'arrêt t'a stoppé !", 'Katapult gespannt. Festhalten!': "Catapulte armée. Accroche-toi !", 'Du rollst zum Katapult …': "Tu roules vers la catapulte …",
  // Update 221
  'Militärhafen': 'Port militaire', 'Leinen los!': 'Larguez les amarres !', 'Fahr auf der Fregatte mit und beschütz sie am Geschütz.': 'Embarque sur la frégate et protège-la au canon.', 'Melde dich im Militärhafen': 'Présente-toi au port militaire', 'Geh an Bord der Fregatte und überstehe die Patrouille': 'Monte à bord de la frégate et termine la patrouille',
  'Heiße Quellen': 'Sources chaudes', 'Fahr mit dem Forschungsschiff hinaus und steuere den Tauchroboter.': 'Pars avec le navire de recherche et pilote le robot sous-marin.', 'Hol fünf Proben aus der Tiefsee': 'Remonte cinq échantillons des profondeurs', 'Freie Fahrt': 'Voie libre', 'Räum fünf Seeminen aus dem Weg.': 'Élimine cinq mines marines.', 'Schalte fünf Seeminen aus': 'Neutralise cinq mines marines',
  'Piratenjagd': 'Chasse aux pirates', 'Vier Schnellboote der Banditen müssen weg.': 'Quatre vedettes de bandits doivent disparaître.', 'Versenk die vier Schnellboote': 'Coule les quatre vedettes', 'Lautlose Jagd': 'Chasse silencieuse', 'Versenk mit dem U-Boot drei Schmuggler-Frachter.': 'Coule trois cargos de contrebande avec le sous-marin.', 'Versenk drei Frachter mit dem U-Boot': 'Coule trois cargos avec le sous-marin',
  'U-Boot steuern (G)': 'Piloter le sous-marin (G)', 'U-Boot verlassen (X)': 'Quitter le sous-marin (X)', 'Patrouille starten (G)': 'Commencer la patrouille (G)', 'Ans Geschütz (G)': 'Au canon (G)', 'Ans Ruder (G)': 'À la barre (G)', 'Mine entschärfen (G)': 'Désamorcer la mine (G)', 'Schatztruhe öffnen (G)': 'Ouvrir le coffre (G)', 'Tiefsee-Forschung starten (G)': 'Commencer la recherche (G)',
  'Looping!': 'Looping !', 'Schraube!': 'Tonneau !', 'Aufgesetzt! Schubhebel ganz nach unten: Das bremst.': 'Atterri ! Manette des gaz tout en bas : ça freine.', 'Rechts der Schubhebel, links der Steuerknüppel. Ziehen = Nase hoch.': 'À droite la manette des gaz, à gauche le manche. Tirer = nez vers le haut.',
  'Geiselnahme! Dein Polizeiauto steht am Straßenrand. Fahr zum markierten Haus und kletter aufs Dach.': "Prise d'otages ! Ta voiture de police t'attend au bord de la route. Va à la maison marquée et grimpe sur le toit.", 'Dein Polizeiauto steht am Straßenrand bereit.': "Ta voiture de police t'attend au bord de la route.",
  // Update 219
  'Die Druckwelle hat dich getroffen!': "L'onde de choc t'a touché !", 'Du brennst! Raus aus dem Feuer!': "Tu brûles ! Sors du feu !", 'Das Wasser hat dich gelöscht.': "L'eau a éteint les flammes.",
  // Update 218
  'Stadtmuseum': "Musée de la ville", 'Nachts im Museum': "Une nuit au musée", 'Schalte die Laser aus, hol den Blauen Diamanten aus der Schatzkammer und bring alles zum Hehler. Bis zu 2000 Coins.': "Coupe les lasers, prends le Diamant bleu dans la salle du trésor et apporte tout au receleur. Jusqu'à 2000 coins.",
  'Schalte im Technikraum des Museums die Laser aus (G am Kasten)': "Coupe les lasers dans la salle technique du musée (G au boîtier)", 'Nimm mindestens zwei Stücke mit': "Emporte au moins deux pièces", 'Bring die Beute zu Rudi, dem Hehler': "Apporte le butin à Rudi, le receleur",
  'Laser und Gitter abschalten (G)': "Couper les lasers et la grille (G)", 'Zum Technikraum hinten in der Mitte': "Vers la salle technique, au fond au milieu", 'Pass auf die Laser auf': "Attention aux lasers", 'Raus aus dem Museum': "Sors du musée",
  'Willkommen im Stadtmuseum! Schau dich um – oder schalte im Technikraum die Laser aus.': "Bienvenue au musée ! Regarde autour de toi – ou coupe les lasers dans la salle technique.", 'Das Museum wurde ausgeraubt und wird gerade neu bestückt.': "Le musée a été cambriolé et se remplit à nouveau.",
  'Strom weg! Das Gitter ist offen, die Laser sind 60 Sekunden aus.': "Plus de courant ! La grille est ouverte, les lasers sont coupés pendant 60 secondes.", 'Noch 10 Sekunden, dann gehen die Laser wieder an!': "Encore 10 secondes, puis les lasers se rallument !",
  'Glasbruch! Der Alarm geht los.': "Vitre brisée ! L'alarme se déclenche.", 'Die Schranke am Ausgang piept – Alarm! Bring die Beute zum Hehler.': "Le portique de sortie sonne – alarme ! Apporte le butin au receleur.", 'Raus hier! Bring die Beute zum Hehler.': "Sors d'ici ! Apporte le butin au receleur.",
  'Alarm im Museum! Die Polizei ist unterwegs.': "Alarme au musée ! La police arrive.", 'Deine Beute aus dem Museum ist weg.': "Ton butin du musée est perdu.", 'Voll bepackt! Raus aus dem Museum und ab zum Hehler.': "Chargé à bloc ! Sors du musée et file chez le receleur.", 'Mehr kannst du nicht tragen. Raus hier!': "Tu ne peux pas porter plus. Sors d'ici !",
  // Update 217, Teil 5
  '🎯 Zielen (Z)': "🎯 Viser (Z)", 'Pausenraum: etwas essen (Leben auffüllen)': "Salle de pause : manger (récupérer la vie)", 'Kurz hinsetzen (Leben auffüllen)': "S'asseoir un moment (récupérer la vie)",
  'Trainieren (90 Sekunden schneller rennen)': "S'entraîner (courir plus vite pendant 90 secondes)", 'Dienst-App am Rechner öffnen': "Ouvrir l'appli de service sur l'ordinateur", 'Bereitschaft: Polizei-Dienst': "Permanence : service de police",
  'Kantine: etwas essen (Leben auffüllen)': "Cantine : manger (récupérer la vie)", 'Funkraum: Alarm abschalten (Sterne weg)': "Salle radio : couper l'alarme (étoiles effacées)", 'Kleiderkammer: andere Kleidung': "Vestiaire : changer de tenue",
  'Du bist schon aufgewärmt.': "Tu es déjà échauffé.", 'Der Trainings-Schub ist vorbei.': "L'effet de l'entraînement est terminé.", 'Gut trainiert! 90 Sekunden rennst du schneller.': "Bel entraînement ! Tu cours plus vite pendant 90 secondes.",
  // Update 217, Teil 4
  'Küchenbrand': "Feu de cuisine", 'Verkehrsunfall': "Accident de la route", 'Person bewusstlos': "Personne inconsciente",
  'In einer Küche hat der Herd Feuer gefangen.': "Dans une cuisine, la cuisinière a pris feu.", 'Zwei Autos sind zusammengestoßen.': "Deux voitures sont entrées en collision.", 'Jemand liegt auf dem Gehweg.': "Quelqu'un est allongé sur le trottoir.",
  'Annehmen (Enter)': "Accepter (Entrée)", 'Fahr zum Einsatz': "Va à l'intervention", 'Hol den Löschzug an der Wache oder lauf hin': "Prends le camion à la caserne ou vas-y à pied",
  'Brandherde löschen': "Éteindre les foyers", 'Unfallstelle sichern und löschen': "Sécuriser l'accident et éteindre", 'Fahr zum Patienten': "Va voir le patient",
  'Hol den Krankenwagen am Krankenhaus': "Prends l'ambulance à l'hôpital", 'Patient versorgen und einladen': "Soigner et charger le patient", 'Ins Krankenhaus bringen': "Emmener à l'hôpital",
  'Fahr zur Unfallstelle': "Va sur le lieu de l'accident", 'Straße gesperrt halten': "Garder la route fermée", 'Patient versorgen (G)': "Soigner le patient (G)",
  'Patient einladen (G)': "Charger le patient (G)", 'Dienst beginnen': "Commencer le service", 'Dienst beenden': "Finir le service",
  'Herzdruckmassage': "Massage cardiaque", 'Drücke, wenn der Strich im grünen Feld ist.': "Appuie quand le trait est dans la zone verte.", 'Drücken (Leertaste)': "Appuyer (espace)",
  'Merk dir die Reihenfolge:': "Retiens l'ordre :",
  // Update 217, Teil 3
  'Dein Auto brennt! Steig aus (X), gleich explodiert es.': 'Ta voiture brûle ! Sors (X), elle va exploser.', 'Ein Rad ist ab! Das Auto zieht zur Seite.': 'Une roue est partie ! La voiture tire sur le côté.', 'Schleudersitz!': 'Siège éjectable !', 'Der Fallschirm trägt dich nach unten.': 'Le parachute te porte vers le bas.',
  'Q oder Klick: Maschinengewehr · F: Rakete': 'Q ou clic : mitrailleuse · F : missile',
  // Update 217, Teil 2
  'Optionen': "Options", 'Stadt-Chat': "Chat de la ville", 'niemand sonst da': "personne d’autre ici",
  'Schreib etwas an alle in der Stadt. Nachrichten werden nicht gespeichert.': "Écris à tout le monde en ville. Les messages ne sont pas enregistrés.", 'Nachricht an alle': "Message à tous", 'ruft dich an': "t'appelle",
  'ruft an und hört nur zu': "appelle, écoute seulement", 'Es klingelt …': "Ça sonne …", 'Verbinden …': "Connexion …",
  'Tippe auf Apps: Bis zu 4 kommen unten in die Leiste.': "Touche des applis : jusqu’à 4 vont dans la barre du bas.", 'Orte in der Stadt': "Lieux en ville", 'Alle in der Stadt': "Toute la ville",
  'Nachrichten gehen nur an Leute, die online sind, und werden nicht gespeichert.': "Les messages ne vont qu’aux personnes en ligne et ne sont pas enregistrés.", 'Gerade ist niemand sonst in der Stadt.': "Personne d’autre en ville pour le moment.", 'Noch keine Nachrichten.': "Pas encore de messages.",
  'Blockieren': "Bloquer", 'Wieder zulassen': "Débloquer", 'Du hast diese Person blockiert.': "Tu as bloqué cette personne.",
  'Diese Person ist nicht mehr online.': "Cette personne n’est plus en ligne.", 'Gerade ist niemand da, den du anrufen kannst.': "Personne à appeler pour le moment.", 'Grün: anrufen und sprechen. Grau: anrufen ohne Mikrofon, du hörst nur zu.': "Vert : appeler et parler. Gris : appeler sans micro, tu écoutes seulement.",
  'Das geht nur, wenn du online in der Stadt bist.': "Possible seulement en ligne dans la ville.",
  // Update 217
  'Jetzt nicht – häng erst die Polizei ab! Das Handy geht aber (Tab).': "Pas maintenant – sème d'abord la police ! Le téléphone marche quand même (Tab).",
  // Update 216
  'Ziel gesetzt – der Pfeil am Tacho zeigt den Weg.': 'Destination définie – la flèche au compteur montre le chemin.', 'links abbiegen': 'tourner à gauche', 'rechts abbiegen': 'tourner à droite', 'geradeaus': 'tout droit', 'bitte wenden': 'faire demi-tour', 'gleich am Ziel': 'bientôt arrivé', 'Richtung Ziel': 'vers la destination',
  'Festgenommen! Deine Waffen und deine Tasche liegen in der Asservatenkammer: Brich aus und hol sie dir.': 'Arrêté ! Tes armes et ton sac sont dans la salle des scellés : évade-toi et récupère-les.',
  'Strafe abgesessen: Du bist frei. Beute und Waffen behält die Polizei, die Waffen bekommst du in 10 Minuten zurück.': 'Peine purgée : tu es libre. La police garde le butin et les armes, tu récupères les armes dans 10 minutes.',
  'Die Polizei hat deine Waffen freigegeben. Sie liegen unter deinem Bett und im Schließfach im Waffenladen.': "La police a rendu tes armes. Elles sont sous ton lit et dans le casier de l'armurerie.", 'Tasche und Waffen zurück! Jetzt raus hier.': 'Sac et armes récupérés ! Maintenant, dehors.',
  'Jagdgewehr': 'Fusil de chasse', 'Schweres Scharfschützengewehr': 'Fusil de précision lourd', 'Die Grafik wird neu geladen …': 'Les graphismes se rechargent …', 'Dein Gerät hatte zu wenig Speicher.': "Ton appareil n'avait plus assez de mémoire.", 'Spiel neu starten': 'Redémarrer le jeu',
  // Update 214
  'Verbindung prüfen': 'Vérifier la connexion', 'Mehr Infos': "Plus d'infos", 'Jetzt prüfen': 'Vérifier maintenant', 'Neu verbinden': 'Se reconnecter', 'Bericht kopieren': 'Copier le rapport', 'Zuletzt passiert': 'Derniers événements', 'Bisher keine Unterbrechung.': "Aucune coupure jusqu'ici.", 'Dein Internet': 'Ta connexion internet', 'Spiel-Server (Supabase)': 'Serveur de jeu (Supabase)', 'Spiel-Kanal': 'Canal de jeu', 'Alles verbunden': 'Tout est connecté', 'Der Spiel-Server antwortet.': 'Le serveur de jeu répond.',
  // Update 213
  'Salto (W)': 'Salto avant (W)', 'Rückwärtssalto (S)': 'Salto arrière (S)', 'Schraube (D)': 'Vrille (D)', 'Arschbombe (Leertaste)': 'Bombe (Espace)', 'Kopfsprung (Q)': 'Plongeon (Q)', 'Abtauchen (Q)': 'Plonger (Q)', 'Auftauchen (Leertaste)': 'Remonter (Espace)',
  'Kurvenrutsche (G)': 'Toboggan à virages (G)', 'Schwarzes Loch (G)': 'Trou noir (G)', 'Wellenrutsche (G)': 'Toboggan à vagues (G)', 'Freifall (G)': 'Chute libre (G)', 'Adler-Rutsche (G)': "Toboggan de l'aigle (G)",
  'Keine Luft mehr – du tauchst auf!': "Plus d'air – tu remontes !", 'Ohne Schlagstock kannst du 4 Waffen tragen.': 'Sans matraque, tu peux porter 4 armes.', 'Leg erst eine Waffe weg, dann passt der Schlagstock wieder an den Gürtel.': "Pose d'abord une arme, puis la matraque reprendra sa place.",
  'Spring ab und drück in der Luft: W Salto, S Rückwärtssalto, A oder D Schraube, Leertaste Arschbombe, Q Kopfsprung.': "Saute et appuie en l'air : W salto avant, S salto arrière, A ou D vrille, Espace bombe, Q plongeon.",
  // Update 212
  'Hecktür auf und rausschießen (G)': 'Ouvrir la porte arrière et tirer (G)', 'Wieder hinsetzen (G)': 'Se rasseoir (G)', 'Du setzt dich wieder auf die Bank.': 'Tu te rassieds sur le banc.', 'An der Hecktür knien schon zwei.': 'Deux personnes sont déjà à genoux à la porte arrière.',
  'Du brauchst eine Schusswaffe. Die gibt es im Waffenladen.': "Il te faut une arme à feu. Tu en trouves à l'armurerie.", 'Hecktüren auf! Umschauen und schießen wie zu Fuß, R lädt nach, G setzt dich wieder hin.': "Portes arrière ouvertes ! Regarde et tire comme à pied, R recharge, G pour te rasseoir.",
  'Für dich sind die Sterne aus: Die Polizei verfolgt dich nicht.': 'Les étoiles sont désactivées pour toi : la police ne te poursuit pas.', 'Die Sterne sind für dich wieder an.': 'Les étoiles sont de nouveau actives pour toi.',
  'Alarm! Dich verfolgt aber niemand – pack alles ein und geh.': "Alarme ! Mais personne ne te poursuit – prends tout et pars.", '😎 Niemand verfolgt dich – nimm die Beute und geh': '😎 Personne ne te poursuit – prends le butin et pars',
  // Update 211
  'Rutschen (G)': 'Glisser (G)', 'Eis und Pommes holen (G)': 'Prendre une glace et des frites (G)', 'Der nächste Snack ist gleich fertig.': 'Le prochain en-cas est bientôt prêt.', 'Lecker! Pommes und ein Eis: +40 Leben.': 'Miam ! Des frites et une glace : +40 vie.', 'Platsch! Sprung vom Fünfer!': 'Plouf ! Saut des cinq mètres !', 'Platsch! Sprung vom Dreier!': 'Plouf ! Saut des trois mètres !', 'Freibad': 'Piscine',
  // Update 210
  'Hinten rein in den SWAT-Wagen …': 'On monte à l’arrière du fourgon SWAT …', 'Der Schütze': 'Le tireur', 'Überfahren': 'Écrasé', 'ERWISCHT': 'TOUCHÉ',
  // Update 209
  'Der Scharfschütze hat dich durch die Scheibe erwischt!': 'Le sniper t’a touché à travers la vitre !', 'Der Scharfschütze trifft deine Panzerung!': 'Le sniper touche ton blindage !', 'Du hast auf eine Streife geschossen! Sie ist hinter dir her.': 'Tu as tiré sur une patrouille ! Elle est à tes trousses.', 'Streifenwagen zerstört! Die Polizei jagt dich.': 'Voiture de police détruite ! La police te poursuit.', 'Streifenwagen zerstört!': 'Voiture de police détruite !',
  // Update 207
  'Klamotten aussuchen (G)': 'Choisir des vêtements (G)', 'Klamotten aussuchen': 'Choisir des vêtements', 'Klamottenladen': 'Magasin de vêtements', 'Alles ist gratis. Mitspieler sehen deine Kleidung auch.': 'Tout est gratuit. Les autres joueurs voient aussi tes vêtements.', 'Du trägst gerade deinen eigenen Skin. Mit „Anziehen“ siehst du stattdessen diese Kleidung.': 'Tu portes ton propre skin. Avec « Enfiler », tu verras ces vêtements à la place.',
  'Anziehen': 'Enfiler', 'Ausziehen': 'Enlever', 'Oberteil': 'Haut', 'Hose': 'Pantalon', 'Schuhe': 'Chaussures',
  'Maske': 'Masque', 'Ohne': 'Sans', 'Shirt': 'T-shirt', 'Kapuzenpulli': 'Sweat à capuche', 'Lederjacke': 'Veste en cuir',
  'Trainingsjacke': 'Veste de sport', 'Motorradhelm': 'Casque de moto', 'Fahrradhelm': 'Casque de vélo', 'Kappe': 'Casquette', 'Strickmütze': 'Bonnet',
  'Sturmhaube': 'Cagoule', 'Halstuch': 'Foulard', 'Gasmaske': 'Masque à gaz', 'Fuchsmaske': 'Masque de renard', 'Totenkopf': 'Tête de mort',
  'Deine Figur, ziehen zum Drehen': 'Ton personnage, glisse pour tourner', '🎯 Scharfschütze zielt auf dich!': '🎯 Un sniper te vise !', 'Achtung: Ein Scharfschütze im Hubschrauber sucht dich! Bleib in Bewegung oder hinter Häusern.': 'Attention : un sniper en hélico te cherche ! Reste en mouvement ou derrière les maisons.', 'Knapp daneben! Der Scharfschütze lädt nach.': 'Raté de peu ! Le sniper recharge.',
  'Wiederholung': 'Ralenti', 'Überspringen': 'Passer', 'Scharfschütze': 'Sniper', 'Die Kugel': 'La balle', 'Treffer': 'Touché',
  'Festgenommen': 'Arrêté', 'GEFASST': 'ARRÊTÉ',
  // Update 205
  'WAFFENKAMMER AUFBRECHEN (G)': 'FORCER L’ARMURERIE (G)', 'Paintball spielen (G)': 'Jouer au paintball (G)', 'Lasertag spielen (G)': 'Jouer au laser game (G)', 'Eigene Akte löschen (Sterne weg) (G)': 'Effacer son dossier (étoiles) (G)', '🗂️ Akte löschen': '🗂️ Effacer le dossier',
  'In deiner Akte steht gerade nichts.': 'Ton dossier est vide.', 'Deine Akte ist leer.': 'Ton dossier est vide maintenant.', 'Du löschst deine Akte – bleib am Rechner stehen!': 'Tu effaces ton dossier : reste devant l’ordinateur !', 'Abgebrochen – die Akte ist noch da.': 'Annulé : le dossier est toujours là.',
  'Paintball & Lasertag: Deine Waffen liegen im Spind. Hier gibt es nur die Ausrüstung der Halle.': 'Paintball et laser game : tes armes sont au casier. Ici, seul l’équipement de la salle est permis.',
  // Update 204
  'Garage betreten (G)': 'Entrer dans le garage (G)', 'Garage betreten': 'Entrer dans le garage', 'In die Garage fahren (G)': 'Rentrer la voiture au garage (G)',
  // Update 202
  '📱 Handy (Tab)': '📱 Téléphone (Tab)', 'Bankschalter: Aktien (G)': 'Guichet : actions (G)', 'Shop und Boutique öffnen (G)': 'Ouvrir la boutique (G)', 'Duelle, Sprint und Rangliste (G)': 'Duels, sprint et classement (G)', 'Autos kaufen, Tuning und Rennen (G)': 'Acheter des voitures, tuning et courses (G)', 'Chips und alle Glücksspiele (G)': 'Jetons et tous les jeux (G)', 'Arcade-Spiele spielen (G)': 'Jouer aux jeux d’arcade (G)', 'Online-Spiele mit Freunden (G)': 'Jeux en ligne entre amis (G)', 'Parkour spielen (G)': 'Jouer au parkour (G)', 'Deathrun spielen (G)': 'Jouer au deathrun (G)', 'Loot Drop öffnen (G)': 'Ouvrir le Loot Drop (G)', 'Jetzt nicht – häng erst die Polizei ab!': 'Pas maintenant : sème d’abord la police !', 'Hier dürfen nur Mods und Admins rein.': 'Réservé aux mods et admins.', '🎯 Tagesquests vom Vokabeltrainer': '🎯 Quêtes du jour', 'Lieber zur normalen Website': 'Plutôt le site normal',
  // Update 201
  'Der Casino-Raub': 'Le casse du casino', 'Triff Rudi, plane den Raub und räum den Tresor im Casino aus. Bis zu 3000 Coins.': 'Retrouve Rudi, prépare le casse et vide le coffre du casino. Jusqu’à 3000 coins.', 'Fahr zu Rudi, dem Hehler': 'Va voir Rudi, le receleur', 'Plane den Raub an Rudis Tisch (aussteigen, G)': 'Prépare le casse à la table de Rudi (descends, G)', 'Hol dir im Casino die Schlüsselkarte vom Sicherheitschef': 'Prends la carte d’accès du chef de la sécurité au casino', 'Knack den Tresor und pack die Beute ein': 'Force le coffre et ramasse le butin', 'Flieg mit der Beute zu Rudi': 'Rejoins Rudi en hélico avec le butin',
  'Neuer Auftrag: Rudi, der Hehler, plant den Casino-Raub. Der Pfeil am Tacho zeigt den Weg. (J = Aufträge)': 'Nouvelle mission : Rudi, le receleur, prépare le casse du casino. La flèche au compteur montre le chemin. (J = missions)',
  'Schlüsselkarte nehmen (G)': 'Prendre la carte d’accès (G)', 'Du brauchst die Schlüsselkarte vom Chef': 'Il te faut la carte du chef', 'Schlüsselkarte eingesteckt! Jetzt ans Schloss neben der Tresortür.': 'Carte récupérée ! Va à la serrure près du coffre.', 'Ohne Schlüsselkarte bleibt das Schloss tot. Schalte den Sicherheitschef aus.': 'Sans la carte, la serrure ne marche pas. Neutralise le chef de la sécurité.', 'Zeitschloss läuft! Halte durch – die Wachen bekommen Verstärkung.': 'Serrure à retardement ! Tiens bon, les gardes reçoivent des renforts.',
  'Der Chef ist ausgeschaltet! Nimm seine Schlüsselkarte.': 'Le chef est neutralisé ! Prends sa carte.', 'Wache ausgeschaltet.': 'Garde neutralisé.', 'Treffer! Noch einmal!': 'Touché ! Encore une fois !', 'Der Sicherheitschef hat dich gesehen!': 'Le chef de la sécurité t’a vu !', 'Eine Wache hat dich gesehen! Schalte sie aus, bevor sie Alarm schlägt.': 'Un garde t’a vu ! Neutralise-le avant qu’il donne l’alarme.', 'Die Wache hat Alarm geschlagen!': 'Le garde a donné l’alarme !', 'Die Polizei sprengt die Personaltür auf!': 'La police fait sauter la porte du personnel !',
  'Hubschrauber gerufen! Halte den Hof, bis er landet.': 'Hélico appelé ! Tiens la cour jusqu’à l’atterrissage.', 'Der Hubschrauber ist da! Schnell einsteigen (X).': 'L’hélico est là ! Monte vite (X).', 'Mehr kannst du nicht tragen. Raus auf den Hof!': 'Tu ne peux pas porter plus. Sors dans la cour !', 'Steig in den Hubschrauber (X)': 'Monte dans l’hélico (X)', 'Raus auf den Hof hinter dem Casino': 'Sors dans la cour derrière le casino', 'Bring die Beute zum Hehler': 'Apporte le butin au receleur', 'Heb die Schlüsselkarte auf': 'Ramasse la carte d’accès', 'Schalte den Sicherheitschef vor dem Tresor aus': 'Neutralise le chef de la sécurité devant le coffre', 'bis 3.000 Coins': 'jusqu’à 3 000 coins',
  'Meide die Laser und schalte die Wachen schnell aus, dann bleibt es still.': 'Évite les lasers et neutralise vite les gardes, tout restera calme.', 'An den Wachen im Spielsaal vorbei und die Tür sprengen. Dafür ist die Polizei sofort da.': 'Passe les gardes de la salle et fais sauter la porte. Mais la police arrive aussitôt.',
  'Blackjack spielen (G)': 'Jouer au blackjack (G)', 'Roulette spielen (G)': 'Jouer à la roulette (G)', 'Spielautomat spielen (G)': 'Jouer à la machine à sous (G)', 'Spielautomat': 'Machine à sous', 'Chips tauschen': 'Changer des jetons', 'Zurück zum Tisch': 'Retour à la table', 'Karte': 'Carte', 'Halten': 'Rester', 'Verdoppeln': 'Doubler', 'Gerade': 'Pair', 'Ungerade': 'Impair', 'Karten kommen …': 'Distribution …', 'Läuft …': 'Ça tourne …', 'Nichts geht mehr …': 'Rien ne va plus …', 'Tippe Felder an, um zu setzen': 'Touche des cases pour miser', 'GEWONNEN!': 'GAGNÉ !', 'UNENTSCHIEDEN': 'ÉGALITÉ', 'GEBER GEWINNT': 'LA BANQUE GAGNE', 'ÜBERKAUFT': 'DÉPASSÉ', 'Leider nichts': 'Perdu', 'Einsatz zurück': 'Mise rendue', 'Dafür fehlen dir Chips. Oben kannst du welche tauschen.': 'Il te manque des jetons. Tu peux en changer en haut.', 'Die Tische sind gerade geschlossen. Der Admin hat das Gambling abgeschaltet.': 'Les tables sont fermées. L’admin a désactivé les jeux d’argent.',
  'Tuner-Box öffnen (G)': 'Ouvrir l’atelier tuning (G)', '🎨 Lack': '🎨 Peinture', '💡 Unterboden': '💡 Néons', '⚙️ Leistung': '⚙️ Puissance', 'Einbauen': 'Installer', 'An dieses Fahrzeug passt kein Unterbodenlicht.': 'Pas de néons possibles sur ce véhicule.', 'Leistung gibt es nur für dein eigenes Auto.': 'La puissance, c’est seulement pour ta propre voiture.', 'Das ist nicht dein eigenes Auto: Die Farbe hält nur, solange du es fährst.': 'Ce n’est pas ta voiture : la couleur ne reste que tant que tu la conduis.', 'Mia: „Steht dir! Gute Fahrt.“': 'Mia : « Ça te va bien ! Bonne route. »', 'Mia: „An so was schraube ich nicht.“': 'Mia : « Je ne touche pas à ça. »', 'Mia: „Mit der Polizei im Nacken? Komm wieder, wenn die Luft rein ist.“': 'Mia : « Avec la police aux trousses ? Reviens plus tard. »',
  'Gold-Turbo': 'Turbo doré', 'SPRUNG': 'SAUT', 'Alle Münzen gefunden!': 'Toutes les pièces trouvées !', 'Rechts wischen dreht die Figur': 'Glisser à droite tourne le personnage', 'Der Joystick läuft dann auch nach links und rechts (Tablet und Handy)': 'Le joystick va alors aussi à gauche et à droite (tablette et téléphone)',
  // Update 200
  'Casino-Raub planen (G)': 'Préparer le casse du casino (G)', 'Casino-Raub abblasen (G)': 'Annuler le casse du casino (G)', 'Zurück durch die Lüftung (G)': 'Ressortir par la ventilation (G)', 'Sprengladung anbringen (G)': 'Poser l’explosif (G)', 'Personaltür öffnen (G)': 'Ouvrir la porte du personnel (G)', 'Tresorschloss knacken (G)': 'Forcer la serrure du coffre (G)', 'Mehr kannst du nicht tragen (G)': 'Tu ne peux pas porter plus (G)',
  '🎰 Der große Casino-Raub': '🎰 Le grand casse du casino', 'Leise durch die Lüftung': 'En silence par la ventilation', 'Laut durch die Personaltür': 'En force par la porte du personnel', 
  'Drin! Pass auf die Laser auf: Lauf los, wenn der Weg frei ist.': 'Tu y es ! Attention aux lasers : fonce quand la voie est libre.', 'Laser berührt – Alarm!': 'Laser touché – alarme !', 'Alarm im Casino! Die Polizei ist unterwegs.': 'Alarme au casino ! La police arrive.', 'Drück G, wenn der Zeiger im grünen Feld ist.': 'Appuie sur G quand l’aiguille est dans la zone verte.', 'Der Plan steht! Ab zum Casino.': 'Le plan est prêt ! En route pour le casino.', 'Mehr kannst du nicht tragen. Ab zum Hubschrauber!': 'Tu ne peux pas porter plus. Vite, à l’hélicoptère !',
  // Update 199
  'Als Schütze einsteigen (X)': 'Monter comme tireur (X)', 'Schütze': 'Tireur', 'Dein Schütze schießt – du fährst.': 'Ton tireur tire – toi, tu conduis.', 'Zwei Taschen – hau ab! (G)': 'Deux sacs – file ! (G)',
  'Du bist der Schütze! Schau dich um, der Turm folgt dir. Klick, F oder FEUER schießt.': 'Tu es le tireur ! Regarde autour de toi, la tourelle te suit. Clic, F ou FEU pour tirer.', 'Du bist der Schütze! Ziel mit dem Fadenkreuz. Klick, F oder FEUER schießt.': 'Tu es le tireur ! Vise avec le réticule. Clic, F ou FEU pour tirer.',
  '💰 Ein Geldtransporter fährt durch die Stadt! Du siehst ihn auf der Karte.': '💰 Un fourgon blindé traverse la ville ! Tu le vois sur la carte.', 'Der Geldtransporter steht! Hol dir hinten die Taschen.': 'Le fourgon est arrêté ! Prends les sacs à l’arrière.', 'Überfall auf den Geldtransporter! Die Polizei ist unterwegs.': 'Attaque du fourgon blindé ! La police arrive.',
  'Der Transporter ist leer.': 'Le fourgon est vide.', 'Mehr kannst du nicht tragen. Der Rest ist für deine Freunde.': 'Tu ne peux pas porter plus. Le reste est pour tes amis.', 'Zwei Taschen – mehr geht nicht. Häng die Polizei ab!': 'Deux sacs, c’est le maximum. Sème la police !', 'Eine Tasche! Nimm noch eine oder hau ab.': 'Un sac ! Prends-en un autre ou file.', 'Die Geldtaschen sind weg.': 'Les sacs sont perdus.', 'Entkommen! Das Geld aus den Taschen kommt gleich.': 'Échappé ! L’argent des sacs arrive bientôt.', 'Wache ausgeschaltet!': 'Garde neutralisé !',
  // Update 198
  'Rauf ins Cockpit …': 'En route pour le cockpit …', 'Rein in das Waffenauto …': 'Tu montes dans le véhicule armé …', 'Granate – weich aus!': 'Obus – esquive !', 'Schüsse von dort': 'Tirs venant de là',
  // Update 197
  'Panzer klauen (X)': 'Voler le char (X)', 'Panzer kapern (X)': 'Capturer le char (X)', 'Hubschrauber klauen (X)': 'Voler l’hélicoptère (X)', 'Waffenauto klauen (X)': 'Voler le véhicule armé (X)', 'Rauf auf den Panzer!': 'Monte sur le char !', 'Du kletterst in den Panzer …': 'Tu grimpes dans le char …', 'Panzer gekapert! Maus zielt mit dem Turm, Klick oder F feuert, WASD fährt.': 'Char capturé ! La souris oriente la tourelle, clic ou F pour tirer, WASD pour rouler.', 'Kanone abfeuern (F)': 'Tirer au canon (F)',
  // Update 196
  'Deine Beute liegt in der Asservatenkammer.': 'Ton butin est à la salle des pièces à conviction.',
  'Stift setzen (G)': 'Placer la goupille (G)', 'Luft ist rein: G drücken, wenn der Zeiger im grünen Feld ist': 'La voie est libre : appuie sur G quand l’aiguille est dans la zone verte', 'Deine Tasche holen (G)': 'Prendre ton sac (G)', 'Jetzt! (G)': 'Maintenant ! (G)', 'Fabrik: Teil auswählen (G)': 'Usine : choisir une pièce (G)', 'Anderes Teil wählen (G)': 'Choisir une autre pièce (G)', 'Material nehmen (G)': 'Prendre le matériau (G)', 'Abschicken (G)': 'Expédier (G)', 'Pressen (G)': 'Presser (G)', 'Schweißen (G)': 'Souder (G)', 'Sprühen (G)': 'Peindre (G)', 'Erst am Auftragspult ein Teil wählen': 'Choisis d’abord une pièce au pupitre',
  'Fabrik: Was baust du?': 'Usine : que veux-tu construire ?', 'Bauen': 'Construire', 'Voll': 'Plein', 'Autoteil': 'Pièce auto', 'Dietrich': 'Crochet', 'Reparatur-Set': 'Kit de réparation', 'Erste-Hilfe-Koffer': 'Trousse de secours', 'Fabrik-Auftrag abgebrochen.': 'Travail à l’usine annulé.', 'Reparatur-Set benutzen (R)': 'Utiliser le kit de réparation (R)',
  // Update 195
  'Verbindung: Supabase': 'Connexion : Supabase', 'Verbindung: Peer · niemand sonst da': 'Connexion : Peer · personne d’autre',
  // Update 194
  'Laden ausrauben (G)': 'Braquer le magasin (G)', '💰 Geld einpacken': '💰 Tu ramasses l’argent', 'Tipp: Nimm eine Waffe in die Hand, dann kannst du den Laden mit G ausrauben.': 'Astuce : prends une arme en main, puis braque le magasin avec G.', '„Hände hoch!“ – Bleib im Laden, bis die Tasche voll ist.': '« Haut les mains ! » – Reste dans le magasin jusqu’à ce que le sac soit plein.', 'Überfall abgebrochen – du hast den Laden verlassen.': 'Braquage annulé : tu as quitté le magasin.', 'Du bist mit der Beute entkommen!': 'Tu t’es échappé avec le butin !',
  'Runter vom Motorrad!': 'Descends de la moto !', 'Das Motorrad gehört jetzt dir. Fahr los!': 'La moto est à toi. Démarre !', 'Eine Streife hat deinen Wheelie gesehen – sie ist hinter dir her!': 'Une patrouille a vu ton wheelie : elle te poursuit !', 'Auto suchen': 'Chercher une voiture', '🔍 Auto suchen, z. B. Bus oder Motorrad': '🔍 Chercher, p. ex. bus ou moto', 'Kein Auto gefunden.': 'Aucune voiture trouvée.', 'In deiner Garage': 'Dans ton garage',
  // Update 193
  '🏍 Wheelie (Leertaste)': '🏍 Wheelie (Espace)', 'Halten = oben bleiben · kurz loslassen oder S = senken': 'Maintenir = rester en l’air · relâcher ou S = baisser', 'Zielfernrohr': 'Lunette de visée', 'Gesundheitspaket benutzen (B)': 'Utiliser un kit de soin (B)',
  'Gesundheitspaket': 'Kit de soin', 'Zum Mitnehmen: füllt jederzeit alle Leben auf (Taste B), höchstens 5': 'À emporter : remplit toute ta vie à tout moment (touche B), 5 au maximum', 'Du hast schon volle Leben.': 'Ta vie est déjà pleine.', 'Kein Gesundheitspaket dabei. Im Shop an der Theke gibt es welche.': 'Pas de kit de soin. Tu en trouves au comptoir du magasin.',
  // Update 192
  'Fortschritt': 'Progression',
  // Update 191
  '🗺 Karte (M)': '🗺 Carte (M)', 'Gas hebt · Bremse senkt': 'Gaz : lève · Frein : baisse', 'Verbindung unterbrochen – verbinde neu …': 'Connexion interrompue – reconnexion …', 'Zu weit nach hinten – du bist gestürzt!': 'Trop en arrière – tu es tombé !',
  'Aussehen': 'Apparence', 'Aussehen des Anzugs wechseln': 'Changer l’apparence de l’armure', '🗺 Karte – tippe auf einen Punkt als Ziel (M schließt)': '🗺 Carte – touche un point pour le choisir (M ferme)',
  // Update 190: Raketenwerfer, Schießen aus dem Auto
  'Raketenwerfer': 'Lance-roquettes',
  'Aus dem Fenster schießen (F)': 'Tirer par la fenêtre (F)',
  'Sofort wiederbeleben (G) – gratis': 'Réanimer tout de suite (G) – gratuit',
  'Sofort wiederbeleben (G) – 10 Coins': 'Réanimer tout de suite (G) – 10 pièces',
  'Waffenkammer: Ausrüstung nehmen (G)': 'Armurerie : prendre l’équipement (G)',
  'Im Quartier ausruhen (G)': 'Se reposer au quartier (G)',
  // Update 189: Tunnelraub, Autohaus
  'Eigenes Auto abholen (G)': 'Prendre ta voiture (G)',
  'Fahrer rausziehen (G)': 'Sortir le conducteur (G)',
  'Wand zum Tresor anbohren (G)': 'Percer le mur du coffre (G)',
  'In die Lüftung klettern (G)': 'Entrer dans l’aération (G)',
  'Durch die Lüftung zurück (G)': 'Repartir par l’aération (G)',
  'Welches deiner Autos möchtest du abholen? Höchstens 2 in 10 Minuten, mit Autoschlüssel-Paket 5.': 'Quelle voiture veux-tu prendre ? 2 au maximum en 10 minutes, 5 avec le pack clés.',
  'TRESOR AUFBOHREN (G) – die Polizei kommt': 'PERCER LE COFFRE (G) – la police arrive',
  // Update 188: Aufträge, Autoklau, Gefängnis, Maus
  '📋 Aufträge': '📋 Missions',
  'Aufträge': 'Missions',
  'Auftrag': 'Mission',
  'Aufträge von Toni': 'Missions de Toni',
  'Erledige einen Auftrag und bekomme Coins. Die gelbe Markierung zeigt dir den Weg.': 'Termine une mission et gagne des coins. Le repère jaune te montre le chemin.',
  'Eilige Pakete': 'Colis urgents',
  'Heiße Ware': 'Marchandise volée',
  'Kassensturz': 'La caisse',
  'Ladenrunde': 'Tournée des magasins',
  'Katz und Maus': 'Chat et souris',
  'Pistenkurier': 'Coursier des pistes',
  'Funkelnde Beute': 'Butin brillant',
  'Der große Coup': 'Le grand coup',
  'Mit Toni reden (G)': 'Parler à Toni (G)',
  'Kasse ausrauben (G)': 'Braquer la caisse (G)',
  'Auto klauen (X)': 'Voler la voiture (X)',
  'Schloss knacken (G)': 'Crocheter la serrure (G)',
  'Warte, der Wärter! (G)': 'Attends, le gardien ! (G)',
  'Der Wärter schaut – nichts anfassen!': 'Le gardien regarde – ne touche à rien !',
  'Schritte … gleich schaut er': 'Des pas … il va regarder',
  'Luft ist rein: Schloss mit G knacken': 'La voie est libre : crochète avec G',
  'Klick ins Bild: Maus steuern · Esc: Maus frei': 'Clique dans l’image : souris · Échap : libérer',
  'Maus-Tempo': 'Vitesse de la souris',
  // Update 187: Waffen, Raub, Fahndung
  'Ton': 'Son',
  'Ton ausschalten': 'Couper le son',
  'Ton einschalten': 'Activer le son',
  'Waffen': 'Armes',
  'Waffe wählen': 'Choisir l\'arme',
  'SCHLAGEN': 'FRAPPER',
  'SCHIESSEN': 'TIRER',
  'Schlagen (Q)': 'Frapper (Q)',
  'Schießen (F)': 'Tirer (F)',
  'Fäuste': 'Poings',
  'Revolver': 'Revolver',
  'Maschinenpistole': 'Pistolet-mitrailleur',
  'Schrotflinte': 'Fusil à pompe',
  '· Q schlägt': '· Q frappe',
  '· lädt nach …': '· recharge…',
  'Fäuste: Q schlägt.': 'Poings : Q frappe.',
  'Schlagstock: Q schlägt, dreimal so viel Schaden.': 'Matraque : Q frappe, trois fois plus de dégâts.',
  'Tresor aufbohren': 'Percer le coffre',
  'TRESOR AUFBOHREN (G) – die Polizei kommt sofort': 'PERCER LE COFFRE (G) – la police arrive tout de suite',
  'Bohrer klemmt – weiter (G)': 'La perceuse est bloquée – relancer (G)',
  'Glas einschlagen (G)': 'Casser la vitre (G)',
  'Der Bohrer läuft – das dauert. Die Polizei ist schon unterwegs, halte sie auf!': 'La perceuse tourne – ça prend du temps. La police est en route, retiens-la !',
  'Der Bohrer klemmt! Drück G am Tresor, damit er weiterläuft.': 'La perceuse est bloquée ! Appuie sur G au coffre pour la relancer.',
  'Der Bohrer läuft wieder.': 'La perceuse tourne à nouveau.',
  'Der Tresor ist offen! Schnapp dir Gold, Geld und den Schmuck aus den Vitrinen.': 'Le coffre est ouvert ! Prends l\'or, l\'argent et les bijoux des vitrines.',
  'Alarm beim Juwelier! Pack den Schmuck ein und hau ab, bevor die Polizei da ist.': 'Alarme chez le bijoutier ! Prends les bijoux et file avant la police.',
  'Sie haben dich aus den Augen verloren. Bleib versteckt, bis der Balken voll ist!': 'Ils t\'ont perdu de vue. Reste caché jusqu\'à ce que la barre soit pleine !',
  'Die Polizei hat dich wieder entdeckt!': 'La police t\'a retrouvé !',
  'Entkommen! Die Polizei sucht dich nicht mehr.': 'Échappé ! La police ne te cherche plus.',
  'Festgenommen! Deine Beute ist weg – die Wache hat dich wieder laufen lassen.': 'Arrêté ! Ton butin est perdu – le poste t\'a relâché.',
  'Eine Streife hat dich erkannt – hau ab und versteck dich!': 'Une patrouille t\'a reconnu – file et cache-toi !',
  '🚨 Alarm! Die Polizei ist unterwegs': '🚨 Alarme ! La police arrive',
  '👁 Die Polizei sieht dich – häng sie ab!': '👁 La police te voit – sème-la !',
  '🫥 Außer Sicht – bleib versteckt': '🫥 Hors de vue – reste caché',
  '🚨 Du wirst festgenommen – beweg dich!': '🚨 On t\'arrête – bouge !',
  'Festgenommen!': 'Arrêté !',
  'Du bist entkommen!': 'Tu t\'es échappé !',
  'Die Sterne sind weg.': 'Plus aucune étoile.',
  'Die Beute ist weg.': 'Le butin est perdu.',
  'Juwelier': 'Bijoutier',
  'Zur Kasse': 'À la caisse',
  // Update 186: neue Bedienung
  'Mehr': 'Plus',
  'Weniger': 'Moins',
  'Kamera': 'Caméra',
  'Außen': 'Extérieur',
  'Reparieren': 'Réparer',
  'Anzug': 'Armure',
  'Teleport': 'Téléport',
  'Weltraum': 'Espace',
  'Jagd': 'Poursuite',
  'Versteckt': 'Caché',
  'Assistent': 'Assistant',
  '⚙ Einstellungen': '⚙ Réglages',
  '🗺 Karte': '🗺 Carte',
  'FPS anzeigen': 'Afficher les FPS',
  'Knöpfe verschieben': 'Déplacer les boutons',
  'Absteigen (X)': 'Descendre (X)',
  'Aufstehen (X)': 'Se lever (X)',
  'Abspringen (X)': 'Sauter (X)',
  'Schleudersitz (X)': 'Siège éjectable (X)',
  'ANGRIFF': 'ATTAQUE',
  'FEUER': 'TIR',
  'TURBO': 'TURBO',
  'HOCH': 'MONTER',
  'SCHUB +': 'GAZ +',
  'SCHUB −': 'GAZ −',
  'Höhe m': 'Altitude m',
  'Steigen m/s': 'Montée m/s',
  'Fahrwerk': 'Train',
  'ein': 'rentré',
  'ZU LANGSAM – Schub geben, Nase runter!': 'TROP LENT – mets les gaz, baisse le nez !',
  '🛬 LANDEN (L)': '🛬 ATTERRIR (L)',
  '🛬 AUTOPILOT-LANDUNG (L)': '🛬 ATTERRISSAGE AUTO (L)',
  'ROVER FAHREN (G)': 'CONDUIRE LE ROVER (G)',
  'TRAKTOR FAHREN (G)': 'CONDUIRE LE TRACTEUR (G)',
  'RAUMANZUG ANZIEHEN (G)': 'METTRE LA COMBINAISON (G)',
  'RAUMANZUG AUSZIEHEN (G)': 'ENLEVER LA COMBINAISON (G)',
  // Seiten, Tabs, Autohaus
  Showroom: 'Salon', Kaufen: 'Acheter', Tuning: 'Tuning', Rennen: 'Course', Rangliste: 'Classement', Autobahn: 'Autoroute', Autohaus: 'Concession',
  'Kaufe Autos mit deinen Coins und sammle sie in deiner Garage': 'Achète des voitures avec tes pièces et collectionne-les dans ton garage',
  'In der Garage': 'Dans le garage', 'Meine Garage': 'Mon garage',
  'Du brauchst erst ein Auto. Kaufe eins unter „Kaufen“.': 'Il te faut d’abord une voiture. Achètes-en une sous « Acheter ».',
  'Dein Auto:': 'Ta voiture :', '· Fahrassistent mit F oder dem Knopf im Rennen': '· Assistant de conduite avec F ou le bouton en course',
  'Online-Rennen mit Freunden starten →': 'Lancer une course en ligne avec des amis →',
  Höchstgeschwindigkeit: 'Vitesse maximale', 'Höchstgeschwindigkeit im Rennen': 'Vitesse maximale en course', 'Höchstgeschw.': 'Vit. max', Max: 'Max', Maximal: 'Maximum',
  '✈ kann fliegen': '✈ peut voler', 'kann fliegen': 'peut voler', '· ✈ kann fliegen': '· ✈ peut voler',
  'Vorheriges Auto': 'Voiture précédente', 'Nächstes Auto': 'Voiture suivante', 'Drehbares 3D-Bild des Autos': 'Image 3D rotative de la voiture',
  '3D-Ansicht nicht verfügbar': 'Vue 3D indisponible', 'Keine Autos verfügbar.': 'Aucune voiture disponible.', '← zurück zum Showroom': '← retour au salon',
  'Preis:': 'Prix :', Farbe: 'Couleur', eigene: 'perso', 'Eigene Farbe': 'Couleur perso', Originalfarbe: 'Couleur d’origine',
  'Die Farbe wird auf diesem Gerät gemerkt und gilt im Rennen und online.': 'La couleur est mémorisée sur cet appareil et vaut en course et en ligne.',
  'Kaufe das Auto, um damit zu fahren.': 'Achète la voiture pour la conduire.', '(Admin-Auto)': '(voiture admin)',
  'Wirklich verkaufen? Du bekommst die Hälfte des Kaufpreises zurück, das Tuning geht verloren. Nochmal tippen zum Bestätigen.': 'Vraiment vendre ? Tu récupères la moitié du prix, le tuning est perdu. Appuie encore pour confirmer.',
  '+4 % Lenkung': '+4 % direction', '+6 % Bremsen': '+6 % freins', 'Sitzplätze pro Auto': 'Places par voiture',
  'Lauftempo in Metern pro Sekunde': 'Vitesse de marche en mètres par seconde', 'Sprinttempo in Metern pro Sekunde': 'Vitesse de sprint en mètres par seconde',
  Gespeichert: 'Enregistré', 'Gespeichert.': 'Enregistré.', 'Mitfahren und Laufen (Admin)': 'Passagers et marche (admin)',
  'Wie viele Leute in ein Auto passen (der Erste fährt, die anderen fahren mit) und wie schnell die Figur läuft und sprintet.': 'Combien de personnes tiennent dans une voiture (le premier conduit, les autres sont passagers) et à quelle vitesse le personnage marche et sprinte.',
  Sitzplätze: 'Places', Laufen: 'Marche', Sprint: 'Sprint',
  'Verbessern': 'Améliorer', 'Verkaufen': 'Vendre',
  // Tuning
  '+4 % Höchstgeschwindigkeit, +8 % Beschleunigung je Stufe': '+4 % de vitesse max, +8 % d’accélération par niveau', '+4 % Lenkung und Grip je Stufe': '+4 % de direction et d’adhérence par niveau', '+6 % Bremskraft je Stufe': '+6 % de freinage par niveau',
  // Rangliste
  'Die Rangliste konnte nicht geladen werden.': 'Impossible de charger le classement.', 'Schnellste Fahrer (beste Runde)': 'Pilotes les plus rapides (meilleur tour)', 'Lädt …': 'Chargement…',
  'Noch keine Zeit. Fahre eine Runde!': 'Pas encore de temps. Fais un tour !', 'Schnellste Autos (beste Runde)': 'Voitures les plus rapides (meilleur tour)', 'Noch kein Auto hat hier eine Zeit.': 'Aucune voiture n’a encore de temps ici.',
  'Alle Autos nach Höchstgeschwindigkeit': 'Toutes les voitures par vitesse maximale',
  // Streckeneditor
  'Eigene Strecke': 'Circuit perso', 'Gib der Strecke einen Namen (mindestens 2 Zeichen).': 'Donne un nom au circuit (au moins 2 caractères).', 'Zeichenfläche für die Strecke': 'Zone de dessin du circuit', 'Name der Strecke': 'Nom du circuit',
  'Strecke malen': 'Dessiner un circuit', Zurück: 'Retour',
  'Male mit dem Finger oder der Maus eine Runde. Sie wird automatisch geschlossen, geglättet und auf die gewählte Länge gebracht. Der Start liegt am Anfang deiner Linie.': 'Dessine un tour avec le doigt ou la souris. Il est fermé, lissé et ajusté à la longueur choisie. Le départ est au début de ta ligne.',
  'Hier eine Runde malen': 'Dessine un tour ici', 'So wird deine Strecke:': 'Voici ton circuit :', '. Der türkise Punkt ist der Start.': '. Le point turquoise est le départ.', 'Länge:': 'Longueur :',
  'Fläche ausfüllen (komplett Straße, ohne Ziel und Barriere, zum Üben und Driften)': 'Remplir la surface (tout en route, sans arrivée ni barrière, pour s’entraîner et driffer)', 'Breite:': 'Largeur :', 'für alle sichtbar': 'visible par tous',
  'Neu malen': 'Redessiner', Probefahrt: 'Essai', Speichern: 'Enregistrer',
  'Male eine längere Linie – am besten eine Runde, die wieder beim Start ankommt.': 'Dessine une ligne plus longue – idéalement un tour qui revient au départ.', 'Die Linie ist zu kurz.': 'La ligne est trop courte.',
  'Der Anfang und das Ende liegen zu weit auseinander. Male eine Runde, die fast wieder am Start ankommt.': 'Le début et la fin sont trop éloignés. Dessine un tour qui revient presque au départ.',
  'Die Strecke kreuzt sich selbst. Male eine Runde ohne Überschneidung.': 'Le circuit se croise lui-même. Dessine un tour sans croisement.',
  'Eine Kurve ist zu eng. Male sie weiter und runder, oder wähle eine größere Strecke.': 'Un virage est trop serré. Dessine-le plus large et plus rond, ou choisis un circuit plus grand.',
  'Zwei Teile der Strecke liegen zu dicht beieinander. Male sie weiter auseinander.': 'Deux parties du circuit sont trop proches. Écarte-les davantage.',
  'Aus der Linie lässt sich keine befahrbare Strecke machen. Versuche es mit weicheren Kurven.': 'Cette ligne ne donne pas de circuit praticable. Essaie avec des virages plus doux.',
  // Vokabel-Shop
  'Autoschlüssel-Paket': 'Pack clés de voiture', 'Im Autohaus 5 statt 2 Autos holen, 30 Min': 'À la concession : 5 voitures au lieu de 2, 30 min', '40 % schneller laufen, 30 Min': 'Courir 40 % plus vite, 30 min', 'Höher springen, 30 Min': 'Sauter plus haut, 30 min',
  'Nur halber Schaden (Autos, Schläge, Unfälle), 30 Min': 'Moitié des dégâts (voitures, coups, accidents), 30 min', 'Sofort volle Leben': 'Vie pleine tout de suite', '+10 Leben (höchstens +100)': '+10 vies (maximum +100)',
  'Richtig!': 'Juste !', 'Gekauft!': 'Acheté !', 'Shop – Theke': 'Boutique – comptoir', 'Admin: alles gratis.': 'Admin : tout est gratuit.', Prüfen: 'Vérifier', Schließen: 'Fermer', 'Vokabeln lernen': 'Apprendre du vocabulaire',
  'Lade Vokabeln …': 'Chargement du vocabulaire…', 'Du hast noch keine Vokabeln zum Abfragen.': 'Tu n’as pas encore de vocabulaire à réviser.',
  // Waffenladen
  Waffenladen: 'Armurerie', 'Gekauft – du trägst es jetzt!': 'Acheté – tu le portes maintenant !', 'Deine Coins:': 'Tes pièces :', 'Besitz ✓': 'Possédé ✓',
  Schussweste: 'Gilet pare-balles', Helm: 'Casque', Schlagstock: 'Matraque', Pistole: 'Pistolet',
  'Schläge, Schüsse und Rammen tun etwa halb so viel weh.': 'Les coups, les tirs et les chocs font environ moitié moins mal.', 'Noch ein bisschen weniger Schaden – und du siehst richtig taff aus.': 'Encore un peu moins de dégâts – et tu as vraiment l’air costaud.',
  'Schläge machen fast dreimal so viel Schaden und der Stock ist in deiner Hand zu sehen.': 'Les coups font presque trois fois plus de dégâts et la matraque est visible dans ta main.',
  'Zu Fuß schießen: Maus/Tippen zielt, auch über weite Strecken. Polizisten brauchen 3 Treffer.': 'Tirer à pied : la souris/le toucher vise, même de loin. Les policiers encaissent 3 tirs.',
  // Rennmenü
  'Dein Auto': 'Ta voiture', 'Du hast noch kein Auto – du fährst mit einem Leihwagen. Im Autohaus kannst du eins kaufen.': 'Tu n’as pas encore de voiture – tu conduis une voiture de location. Tu peux en acheter une à la concession.',
  'Üben starten': 'Commencer l’entraînement', 'Rennen starten': 'Lancer la course', 'Offene Stadt-Lobby: sofort mitfahren': 'Lobby ville ouverte : rejoindre tout de suite', Strecke: 'Circuit', 'Eigene Strecken': 'Circuits perso', 'Gemalte Strecken': 'Circuits dessinés',
  'Noch keine. Male deine eigene Strecke – allein oder online fahrbar.': 'Aucun pour l’instant. Dessine ton propre circuit – jouable seul ou en ligne.', Löschen: 'Supprimer', 'Modus:': 'Mode :', 'Gegen Bots': 'Contre des bots', 'Training allein': 'Entraînement seul',
  'Bots:': 'Bots :', 'Schwierigkeit:': 'Difficulté :', 'Profi fährt starke Autos exakt auf der Ideallinie.': 'Le pro conduit des voitures puissantes exactement sur la trajectoire idéale.', 'Runden:': 'Tours :',
  'Steuerung: links ◀ ▶, rechts Gas und Bremse (am iPad mit den Fingern, am Computer Pfeiltasten oder WASD, Leertaste bremst, R repariert und setzt das Auto zurück). Driften: Bremse und Lenken gleichzeitig. Wände und andere Autos machen Schaden. Online gegen Freunde: unter Mehrspieler → Rennen.': 'Commandes : à gauche ◀ ▶, à droite accélérateur et frein (sur iPad avec les doigts, sur ordinateur flèches ou WASD, la barre d’espace freine, R répare et remet la voiture en place). Drift : frein et direction en même temps. Les murs et les autres voitures font des dégâts. En ligne avec des amis : sous Multijoueur → Course.',
  'Auto konnte nicht gewählt werden.': 'Impossible de choisir la voiture.', 'Auf der Startaufstellung': 'Sur la grille de départ', 'wählt …': 'choisit…', 'Mit Bots starten': 'Démarrer avec des bots', Mitmachen: 'Participer', Nein: 'Non',
  'Offene Lobby': 'Lobby ouverte', Einfach: 'Facile', Mittel: 'Moyen', Schwer: 'Difficile', Profi: 'Pro',
  // Polizeijagd
  'Einladung zur Polizeijagd': 'Invitation à la chasse policière', 'der Bandit': 'le bandit', 'den Bandit': 'le bandit', '🚔 Du wurdest gefangen – die anderen Banditen laufen noch': '🚔 Tu as été attrapé – les autres bandits courent encore',
  '🏴‍☠️ Du bist Bandit: entkomme der Polizei!': '🏴‍☠️ Tu es bandit : échappe à la police !', 'Ergebnis der Polizeijagd': 'Résultat de la chasse policière', 'Die Polizei hat alle Banditen gefangen!': 'La police a attrapé tous les bandits !', 'Die Banditen sind entkommen!': 'Les bandits se sont échappés !',
  'Ihr habt gewonnen.': 'Vous avez gagné.', 'Diesmal verloren.': 'Perdu cette fois.', 'Anzahl Polizei-Bots': 'Nombre de bots de police', 'Zugesagt – warte auf den Start …': 'Accepté – en attente du départ…', 'Tageslimit für Jagd-Coins erreicht.': 'Limite quotidienne de pièces de chasse atteinte.',
  '🚓 Polizeijagd': '🚓 Chasse policière', 'Jagd starten': 'Lancer la chasse', Abbrechen: 'Annuler', 'Startet mit allen, die zugesagt haben, sobald mindestens ein Bandit und ein Polizist oder Bot dabei ist.': 'Démarre avec tous ceux qui ont accepté dès qu’il y a au moins un bandit et un policier ou un bot.',
  'Wen einladen? (nur wer gerade in der Stadt ist)': 'Qui inviter ? (seulement ceux qui sont en ville)', 'Gerade ist niemand sonst in der Stadt. Du kannst trotzdem mit Polizei-Bots spielen.': 'Personne d’autre n’est en ville. Tu peux quand même jouer avec des bots de police.',
  'Wer sind die Banditen? (mehrere möglich, der Rest ist Polizei)': 'Qui sont les bandits ? (plusieurs possibles, les autres sont la police)', 'Polizei-Bots': 'Bots de police',
  'Banditen fahren ein schnelleres, fliegendes Auto und sind immer auf der Karte zu sehen. Die Polizei hat Blaulicht und ist etwas langsamer. Rammt ein Polizist einen Banditen, ist er gefangen; sind alle gefangen, gewinnt die Polizei. Nach 6 Minuten gewinnen die Banditen.': 'Les bandits conduisent une voiture plus rapide qui vole et sont toujours visibles sur la carte. La police a un gyrophare et est un peu plus lente. Si un policier percute un bandit, il est capturé ; si tous sont capturés, la police gagne. Après 6 minutes, les bandits gagnent.',
  // Feuerwehr
  'Ankleidezimmer: Feuerwehr-Dienst': 'Vestiaire : service des pompiers', 'Rutschstange: runter in die Fahrzeughalle': 'Perche de descente : vers le garage des véhicules', 'Im Bett ausruhen (Leben auffüllen)': 'Se reposer au lit (refaire le plein de vie)', 'Küche: etwas essen (Leben auffüllen)': 'Cuisine : manger quelque chose (refaire le plein de vie)',
  '🚒 Im Dienst: Feuerwehr': '🚒 En service : pompiers', Feuerwehr: 'Pompiers', Feuerwache: 'Caserne de pompiers',
  'Du bist jetzt Feuerwehrmann! Bei einem Brand ertönt der Alarm – du rutschst die Stange runter und fährst mit dem Löschzug los (Coins für jedes gelöschte Feuer).': 'Tu es maintenant pompier ! En cas d’incendie, l’alarme retentit – tu glisses le long de la perche et pars avec le camion de pompiers (des pièces pour chaque feu éteint).',
  '🔥 Brand! Ein Haus steht in Flammen – die Feuerwehr rückt aus.': '🔥 Incendie ! Une maison est en flammes – les pompiers interviennent.', '🚨 ALARM! Brand in der Stadt – ab zur Rutschstange!': '🚨 ALARME ! Incendie en ville – direction la perche !', 'Du rutschst die Stange runter …': 'Tu glisses le long de la perche…',
  'Los! Zum Brand – der Pfeil am Tacho zeigt den Weg. Q/Tippen spritzt Wasser.': 'Allez ! Vers l’incendie – la flèche au compteur montre le chemin. Q/toucher projette de l’eau.', 'Feuer gelöscht! Gut gemacht.': 'Feu éteint ! Bien joué.', 'Das Feuer ist gelöscht.': 'Le feu est éteint.',
  'Du ruhst dich aus – volle Leben.': 'Tu te reposes – vie pleine.', 'Du isst etwas – volle Leben.': 'Tu manges quelque chose – vie pleine.', 'Streifenwagen explodiert!': 'Voiture de patrouille explosée !', 'SWAT-Wagen explodiert!': 'Fourgon SWAT explosé !',
  'Der Admin hat dir den Iron-Man-Anzug gegeben! (I)': 'L’admin t’a donné l’armure d’Iron Man ! (I)', 'Der Admin hat dir den Iron-Man-Anzug wieder genommen.': 'L’admin t’a repris l’armure d’Iron Man.', 'Iron Man vergeben.': 'Iron Man donné.', 'Iron Man genommen.': 'Iron Man retiré.', 'Niemand sonst ist gerade in der Stadt.': 'Personne d’autre n’est en ville.', 'Teleport (T)': 'Téléportation (T)',
  '↻ Auf Updates prüfen / Seite neu laden': '↻ Vérifier les mises à jour / recharger la page',
  // Hauptspiel: HUD / Buttons
  'Vollbild beenden': 'Quitter le plein écran', '⤢ Vollbild aus': '⤢ Plein écran off', '⤢ Vollbild': '⤢ Plein écran', 'Reichweite der Karte': 'Portée de la carte', 'Größe der Karte': 'Taille de la carte', Groß: 'Grand',
  'Fliegen: Taste halten (E)': 'Voler : maintenir la touche (E)', 'Flug bereit (E)': 'Vol prêt (E)', '◀◀ Linkskurve': '◀◀ Virage à gauche', 'Rechtskurve ▶▶': 'Virage à droite ▶▶', 'TRESOR ÖFFNEN (G) – danach 6 Min Polizeijagd': 'OUVRIR LE COFFRE (G) – puis 6 min de chasse',
  'SWAT-WAGEN KLAUEN (G) – 6 Min Polizeijagd': 'VOLER LE FOURGON SWAT (G) – 6 min de chasse',
  'Sofort wiederbeleben (gratis)': 'Réanimer tout de suite (gratuit)', 'Sofort wiederbeleben (10 Coins)': 'Réanimer tout de suite (10 pièces)', 'Ego: AN (V)': 'Vue subjective : ON (V)', 'Ego (V)': 'Vue subjective (V)', 'Iron Man: AN (I)': 'Iron Man : ON (I)', 'Iron Man (I)': 'Iron Man (I)',
  '👮 Im Dienst: Polizei': '👮 En service : police', '🚑 Im Dienst: Sanitäter': '🚑 En service : secouriste', 'Auto zum Spawnen wählen': 'Choisir la voiture à faire apparaître', 'Von unten': 'Par en dessous', Außenansicht: 'Vue extérieure',
  'Reparieren (R)': 'Réparer (R)', 'Zurücksetzen / Reparieren (R)': 'Remettre en place / Réparer (R)', 'Höchstgeschwindigkeit in km/h': 'Vitesse maximale en km/h', 'Einsteigen (X)': 'Monter (X)', 'Aussteigen (X)': 'Descendre (X)',
  'Im Gebüsch: Name versteckt': 'Dans les buissons : nom caché', 'Name versteckt – zeigen (H)': 'Nom caché – montrer (H)', 'Namen verstecken (H)': 'Cacher le nom (H)', Steuerknüppel: 'Manette', 'Nach links': 'À gauche', 'Nach rechts': 'À droite',
  '⚙ Karte & Steuerung': '⚙ Carte et commandes', 'Karte anzeigen': 'Afficher la carte', Reichweite: 'Portée', 'nah, groß': 'proche, grand', 'weit, klein': 'loin, petit', Größe: 'Taille', 'Joystick-Drehung': 'Rotation du joystick', 'Farbe der Figur': 'Couleur du personnage', Auto: 'Voiture',
  'Nur im Umkreis rendern': 'Afficher seulement alentour', 'PNG wählen': 'Choisir un PNG', Entfernen: 'Retirer', 'Mit Pro kannst du deinen Minecraft-Skin importieren.': 'Avec Pro, tu peux importer ton skin Minecraft.',
  'DRIFT!': 'DRIFT !', 'Totalschaden! R = Werkstatt (3 s Pause)': 'Perte totale ! R = garage (pause de 3 s)', 'Du bist bewusstlos – Hilfe ist unterwegs': 'Tu es inconscient – les secours arrivent', '🔭 Zoom (Z)': '🔭 Zoom (Z)',
  'Welches Auto spawnen? (Schnellstes = 1, auch N dann Ziffer)': 'Quelle voiture faire apparaître ? (La plus rapide = 1, aussi N puis un chiffre)', 'Überfahren!': 'Écrasé !', 'Falsche Richtung! (R = zurücksetzen)': 'Mauvais sens ! (R = remettre en place)', 'Neben der Strecke – langsamer': 'Hors piste – plus lent',
  'LOS!': 'GO !', 'In der Stadt fliegen erlauben': 'Autoriser le vol en ville', Beschleunigung: 'Accélération', RENNEN: 'COURSE', RUNTER: 'DESCENDRE', SCHLAG: 'COUP', SPRINGEN: 'SAUTER', RAKETE: 'MISSILE', FLIEGEN: 'VOLER', BREMSE: 'FREIN', GAS: 'GAZ',
  'Im Ziel!': 'Arrivé !', 'Tageslimit für Renn-Coins erreicht.': 'Limite quotidienne de pièces de course atteinte.', Nochmal: 'Encore', 'Drift-Punkte': 'Points de drift', 'km/h': 'km/h',
  'Die Datei ist zu groß für einen Skin.': 'Le fichier est trop grand pour un skin.', 'Bitte eine PNG-Datei wählen.': 'Choisis un fichier PNG.', 'Ein Minecraft-Skin ist 64×64 (oder 64×32) Pixel groß.': 'Un skin Minecraft fait 64×64 (ou 64×32) pixels.', 'Das Bild konnte nicht gelesen werden.': 'L’image n’a pas pu être lue.',
  'Die 3D-Ansicht konnte nicht geladen werden. Prüfe die Verbindung und lade die Seite neu.': 'La vue 3D n’a pas pu être chargée. Vérifie la connexion et recharge la page.',
  // Meldungen
  'Du wurdest geschlagen!': 'On t’a frappé !', 'Die Sanitäter haben dich aufgeladen – ab ins Krankenhaus!': 'Les secouristes t’ont chargé – direction l’hôpital !', 'Der Admin hat dich wiederbelebt!': 'L’admin t’a réanimé !',
  'Polizist ausgeschaltet – die Polizei ruft SWAT!': 'Policier neutralisé – la police appelle le SWAT !', 'Die Polizei jagt dich – 6 Minuten durchhalten!': 'La police te poursuit – tiens 6 minutes !', 'Du bist nicht mehr gesucht.': 'Tu n’es plus recherché.',
  'Du hast einen Streifenwagen gerammt! Die Polizei verfolgt dich – 6 Minuten durchhalten!': 'Tu as percuté une voiture de patrouille ! La police te poursuit – tiens 6 minutes !', 'Passant getötet!': 'Passant tué !', 'Zeugen haben die Polizei gerufen – 6 Minuten durchhalten!': 'Des témoins ont appelé la police – tiens 6 minutes !',
  'Ein Passant schlägt dich!': 'Un passant te frappe !', 'Du trägst schon eine Schutzweste.': 'Tu portes déjà un gilet pare-balles.', 'Schutzweste genommen – sie hält bis zu deinem nächsten Tod.': 'Gilet pris – il tient jusqu’à ta prochaine mort.',
  'Soldat ausgeschaltet!': 'Soldat neutralisé !', 'Panzerfaust! Weich aus!': 'Lance-roquette ! Esquive !', 'Du kletterst aus dem Gelände.': 'Tu sors du terrain en escaladant.', 'Du kletterst über den Zaun!': 'Tu escalades la clôture !', 'Das Fahrzeug ist weg – es kommt bald ein neues.': 'Le véhicule est parti – un nouveau arrive bientôt.',
  'Hubschrauber geklaut! W/S fliegen, A/D drehen, E hoch, R runter, Q/Tippen schießt.': 'Hélicoptère volé ! W/S pour avancer, A/D pour tourner, E monter, R descendre, Q/toucher tire.', 'Panzer geklaut! Pfeile/Wischen drehen, W/S fahren, Q/Tippen schießt.': 'Char volé ! Flèches/glisser pour tourner, W/S pour rouler, Q/toucher tire.',
  'Die KSK rückt an – Elitesoldaten mit Sturmgewehren und Panzerfäusten!': 'Le KSK arrive – des soldats d’élite avec fusils d’assaut et lance-roquettes !', 'KSK-Soldat ausgeschaltet!': 'Soldat du KSK neutralisé !', 'Im Bunker wird nicht geschossen.': 'On ne tire pas dans le bunker.',
  'Quad: Auto-Schuss an.': 'Quad : tir automatique activé.', 'Quad: Auto-Schuss aus – schieße selbst mit der Schuss-Taste.': 'Quad : tir automatique désactivé – tire toi-même avec la touche de tir.',
  'Auto-Schuss: AN (tippen = aus)': 'Tir auto : ON (toucher = off)', 'Auto-Schuss: AUS (tippen = an)': 'Tir auto : OFF (toucher = on)',
  'Fäuste.': 'Poings.', 'Schlagstock in der Hand.': 'Matraque en main.', 'Pistole in der Hand.': 'Pistolet en main.', 'Sturmgewehr in der Hand.': 'Fusil d’assaut en main.', 'Scharfschützengewehr in der Hand.': 'Fusil de précision en main.',
  'Das Tor schließt sich – hier findet dich die Polizei nicht.': 'La porte se ferme – ici, la police ne te trouve pas.', 'Du verlässt die Garage.': 'Tu quittes le garage.', 'Dein Auto steht vor der Garage – steig ein.': 'Ta voiture est devant le garage – monte.', 'Die Garage ist voll.': 'Le garage est plein.', 'In der Luft geht das nicht.': 'Impossible en l’air.',
  'Auftrag angenommen – das Ziel ist auf der Karte (blinkender Punkt).': 'Mission acceptée – la cible est sur la carte (point clignotant).', 'Auftrag abgebrochen.': 'Mission annulée.', 'Auftrag erfüllt! Der Auftraggeber überweist …': 'Mission accomplie ! Le commanditaire vire l’argent …', 'Gerade lässt sich keine Zielperson finden – versuch es gleich nochmal.': 'Aucune cible pour l’instant – réessaie bientôt.',
  'Auftrag gescheitert: Die Zeit ist abgelaufen.': 'Mission échouée : le temps est écoulé.', 'Auftrag gescheitert: Die Zielperson ist verschwunden.': 'Mission échouée : la cible a disparu.', 'Auftrag gescheitert: Das Zielauto ist weg.': 'Mission échouée : la voiture cible a disparu.',
  'Du bist im Flugzeug über dem Bunker – es fliegt zum Ziel und wirft dich mit dem Fallschirm ab.': 'Tu es dans l’avion au-dessus du bunker – il vole vers la cible et te largue en parachute.', 'Absprung! Der Fallschirm öffnet sich – steuere zum Ziel.': 'Saut ! Le parachute s’ouvre – dirige-toi vers la cible.', 'Gelandet.': 'Atterri.',
  'Gerade sieht keine Kamera jemanden – du siehst die nächsten Kameras.': 'Aucune caméra ne voit personne – voici les caméras les plus proches.', 'Das Haus gehört jetzt dir! Du kannst es einrichten und hast eine Garage.': 'La maison est à toi ! Tu peux l’aménager, et tu as un garage.',
  'Aufträge gibt es nur für die KSK.': 'Les missions sont réservées au KSK.', 'Das Flugzeug ist nur für die KSK.': 'L’avion est réservé au KSK.',
  'Waffenauto geklaut!': 'Voiture armée volée !', 'Armee-Fahrzeug geklaut – die Polizei und die Armee jagen dich!': 'Véhicule militaire volé – la police et l’armée te poursuivent !', 'Iron Mans greifen an – sie halten einiges aus und ihre Raketen zerstören sogar Panzer!': 'Des Iron Man attaquent – ils encaissent beaucoup et leurs missiles détruisent même les chars !',
  'Ein Iron Man ist abgestürzt!': 'Un Iron Man s’est écrasé !', 'Die Armee rückt an – Kampfhubschrauber und Panzer!': 'L’armée arrive – hélicoptères de combat et chars !', 'Einsatz! Du wurdest zur Wache gebracht – verfolge den Gangster (blaue Linie).': 'Intervention ! Tu as été amené au poste – poursuis le gangster (flèche au compteur).',
  'Das Auto ist explodiert!': 'La voiture a explosé !', 'In der Luft kannst du nicht aussteigen.': 'Tu ne peux pas descendre en l’air.', 'Der Fahrer ist weg – du steigst aus.': 'Le conducteur est parti – tu descends.', 'Das Auto ist explodiert – du hast es nicht überlebt und wachst im Krankenhaus auf.': 'La voiture a explosé – tu n’as pas survécu et tu te réveilles à l’hôpital.',
  'Du hast die Fahrt nicht überlebt – du wachst im Krankenhaus auf.': 'Tu n’as pas survécu au trajet – tu te réveilles à l’hôpital.', 'Kein Auto in der Nähe zum Einsteigen.': 'Aucune voiture à proximité pour monter.', 'Ein Sanitäter ist auf dem Weg zu dir!': 'Un secouriste est en route vers toi !',
  'Hilfe ist unterwegs …': 'Les secours arrivent…', 'Du wurdest ins Krankenhaus gebracht und liegst im Bett.': 'Tu as été amené à l’hôpital et tu es alité.', 'Du wachst im Krankenhaus auf.': 'Tu te réveilles à l’hôpital.', 'Wiederbelebt!': 'Réanimé !',
  'Ein Rettungshubschrauber fliegt zu dir.': 'Un hélicoptère de secours vole vers toi.', 'Ein Krankenwagen fährt zu dir.': 'Une ambulance roule vers toi.', 'Die Sanitäter legen dich auf die Trage …': 'Les secouristes te couchent sur le brancard…', 'Du liegst im Krankenwagen – es geht ins Krankenhaus.': 'Tu es dans l’ambulance – direction l’hôpital.',
  'Der Sanitäter ist nicht angekommen – ein Krankenwagen fährt zu dir.': 'Le secouriste n’est pas arrivé – une ambulance roule vers toi.', 'Du bist nicht mehr im Dienst.': 'Tu n’es plus en service.',
  'Du bist jetzt Polizist! Bei Bankraub, Autodiebstahl und Waffenkammer-Einbruch wirst du zur Wache gebracht – dafür gibt es Coins.': 'Tu es maintenant policier ! Lors d’un braquage, d’un vol de voiture ou d’un cambriolage d’armurerie, tu es amené au poste – ça rapporte des pièces.',
  'Du bist jetzt Sanitäter! Wenn jemand stirbt, wirst du mit dem Krankenwagen losgeschickt – dafür gibt es Coins.': 'Tu es maintenant secouriste ! Quand quelqu’un meurt, on t’envoie en ambulance – ça rapporte des pièces.', 'Der Einsatz ist beendet.': 'L’intervention est terminée.',
  'Patient aufgeladen! Bring ihn zum Krankenhaus.': 'Patient chargé ! Amène-le à l’hôpital.', 'Dein Auto ist explodiert – du wachst im Krankenhaus auf.': 'Ta voiture a explosé – tu te réveilles à l’hôpital.', 'Dein Auto ist explodiert – du bekommst ein neues.': 'Ta voiture a explosé – tu en reçois une nouvelle.',
  'Hier ist kein Platz zum Spawnen.': 'Il n’y a pas de place pour faire apparaître une voiture ici.', 'Du bist wieder auf den Beinen.': 'Tu es de nouveau sur pied.', 'Treffer – er geht zu Boden!': 'Touché – il tombe !', 'Schlag ins Leere.': 'Coup dans le vide.', 'Du bist gestorben – du wachst im Krankenhaus auf.': 'Tu es mort – tu te réveilles à l’hôpital.',
  'Kampfhubschrauber abgeschossen!': 'Hélicoptère de combat abattu !', 'Panzer zerstört!': 'Char détruit !', 'Raketen laden nach …': 'Rechargement des missiles…', 'Lenkrakete gestartet!': 'Missile guidé lancé !', 'Rakete ohne Ziel gestartet.': 'Missile lancé sans cible.',
  'Du wirst beschossen!': 'On te tire dessus !', 'Dein Auto wird beschossen!': 'On tire sur ta voiture !', 'Iron-Man-Anzug an! W/S fliegen, A/D drehen, E hoch, R runter, Klick/Tippen schießt. Tippe auf die Minimap: Bombe!': 'Armure d’Iron Man enfilée ! W/S voler, A/D tourner, E monter, R descendre, clic/toucher lance des missiles. Touche la minicarte : bombe !',
  'Bombe lädt nach …': 'La bombe recharge…', 'Zugang nur für die KSK.': 'Accès réservé au KSK.', 'Die Bunker-Luke fährt auf …': 'La trappe du bunker s’ouvre…', 'Die Bunker-Luke schließt sich.': 'La trappe du bunker se referme.', 'Die Luke ist noch nicht offen.': 'La trappe n’est pas encore ouverte.', 'Der Fahrstuhl fährt nach unten …': 'L’ascenseur descend…', 'Der Fahrstuhl fährt nach oben …': 'L’ascenseur monte…',
  'Willkommen im KSK-Bunker! Computer, Quad-Schmiede und Iron-Man-Werkstatt.': 'Bienvenue dans le bunker KSK ! Ordinateurs, forge à quad et atelier Iron Man.', 'Du bist oben. Dein Quad steht neben der Luke bereit.': 'Tu es en haut. Ton quad est prêt à côté de la trappe.', 'Du bist wieder oben.': 'Tu es de nouveau en haut.',
  'Der Bauarm setzt hier die Iron-Man-Anzüge zusammen – alle 16 Sekunden ein neuer.': 'Le bras robotisé assemble ici les armures d’Iron Man – une nouvelle toutes les 16 secondes.', 'Strategietisch: Hologramm der Stadt.': 'Table stratégique : hologramme de la ville.', 'Bombe unterwegs!': 'Bombe en approche !',
  'Der Admin hat dich zur KSK befördert! Knopf „KSK“, dann Quad rufen.': 'L’admin t’a promu au KSK ! Bouton « KSK », puis appelle ton quad.', 'Der Admin hat dir die KSK-Rechte genommen.': 'L’admin t’a retiré les droits KSK.',
  'KSK-Spezialausrüstung an: Sturmgewehr, Spezialpanzerung, Nachtsicht. Knopf „Quad rufen“ holt dein Quad.': 'Équipement spécial KSK activé : fusil d’assaut, blindage, vision nocturne. Le bouton « Quad rufen » amène ton quad.', 'KSK-Ausrüstung aus.': 'Équipement KSK retiré.',
  'Dein Quad steht bereit. X = aufsteigen (nur KSK, höchstens 2 Personen).': 'Ton quad est prêt. X = monter (KSK uniquement, 2 personnes maximum).', 'Das Quad ist nur für die KSK.': 'Le quad est réservé au KSK.', 'KSK vergeben.': 'KSK attribué.', 'KSK genommen.': 'KSK retiré.',
  'Iron-Man-Anzug wird angelegt …': 'L’armure d’Iron Man se met en place…', 'Anzug aus.': 'Armure retirée.', 'Scharfschützengewehr! Z = Zoom, Tippen/Klick schießt (ein Treffer reicht).': 'Fusil de précision ! Z = zoom, toucher/clic tire (un tir suffit).', 'Sturmgewehr! Es schießt viel schneller als die Pistole.': 'Fusil d’assaut ! Il tire beaucoup plus vite que le pistolet.',
  'Klirr! Die Scheibe ist kaputt.': 'Clac ! La vitre est brisée.', 'Geschafft! Du hast einen Schlagstock – er macht mehr Schaden (Q).': 'Réussi ! Tu as une matraque – elle fait plus de dégâts (Q).', 'Das geht nur im Online-Spiel.': 'Ça ne marche qu’en jeu en ligne.', 'Die Waffenkammer ist leer – komm später wieder.': 'L’armurerie est vide – reviens plus tard.',
  'Waffenkammer offen! Schnapp dir den Schlagstock-Ruhm: überlebe 6 Minuten – die Polizei steht vor der Tür!': 'Armurerie ouverte ! Tiens 6 minutes – la police est à la porte !', 'Du sitzt im SWAT-Wagen! 6 Minuten Polizeijagd – die SWAT-Wagen fliegen auch.': 'Tu es dans le fourgon SWAT ! 6 minutes de chasse – les fourgons SWAT volent aussi.',
  'Geldautomaten knacken geht nur im Online-Spiel.': 'Forcer un distributeur ne marche qu’en jeu en ligne.', 'Der Automat war leer.': 'Le distributeur était vide.', 'Die Bank kann nur im Online-Spiel ausgeraubt werden.': 'La banque ne peut être braquée qu’en jeu en ligne.', 'Der Tresor ist offen! Lauf zu Fuß nach draußen zu den Fluchtautos!': 'Le coffre est ouvert ! Cours dehors jusqu’aux voitures de fuite !',
  'Ein Polizist schlägt dich!': 'Un policier te frappe !', 'Mit über 300 km/h eingeschlagen – das war tödlich! Das Auto explodiert.': 'Impact à plus de 300 km/h – mortel ! La voiture explose.', 'Du hast den Unfall nicht überlebt – das Auto explodiert.': 'Tu n’as pas survécu à l’accident – la voiture explose.', 'Schwerer Aufprall – das Auto explodiert!': 'Violent impact – la voiture explose !', 'Das brennende Auto ist explodiert!': 'La voiture en feu a explosé !',
  // Orte / Aktionen
  'Armee-Gelände': 'Base militaire', 'Tresor öffnen': 'Ouvrir le coffre', 'Geldautomat knacken': 'Forcer le distributeur', 'Zur Theke': 'Au comptoir', 'Waffenkammer aufbrechen': 'Forcer l’armurerie', 'SWAT-Wagen klauen': 'Voler le fourgon SWAT', 'Ankleidezimmer: Polizei-Dienst': 'Vestiaire : service de police',
  'Schutzweste nehmen': 'Prendre le gilet', 'Sturmgewehr nehmen': 'Prendre le fusil d’assaut', 'Scharfschützengewehr nehmen': 'Prendre le fusil de précision', 'Panzer holen (Schlüsselbrett)': 'Prendre un char (tableau de clés)', 'Hubschrauber holen (Schlüsselbrett)': 'Prendre un hélicoptère (tableau de clés)',
  'Waffenauto holen (Schlüsselbrett)': 'Prendre une voiture armée (tableau de clés)', 'Zaun überklettern': 'Escalader la clôture', 'Panzer klauen': 'Voler un char', 'Hubschrauber klauen': 'Voler un hélicoptère', 'Waffenauto klauen': 'Voler une voiture armée', 'Waffenladen öffnen': 'Ouvrir l’armurerie', 'Ankleidezimmer: Sanitäter-Dienst': 'Vestiaire : service de secours',
  // Strecken-Beschreibungen
  'Breiter Oval-Kurs mit sanften Kurven – ideal zum Einstieg.': 'Grand ovale aux virages doux – idéal pour débuter.', 'Viele S-Kurven hintereinander. Früh abbremsen und die Kurve vorausschauen.': 'Beaucoup de virages en S à la suite. Freine tôt et anticipe le virage.', 'Enge Spitzkehren und lange Gerade. Wer bremst, gewinnt.': 'Épingles serrées et longue ligne droite. Celui qui freine gagne.',
  'Rechte Winkel zwischen Häuserblocks – kurze Geraden, harte Ecken.': 'Angles droits entre les pâtés de maisons – lignes droites courtes, coins durs.', Wüstenschleife: 'Boucle du désert', 'Weite Bögen und eine lange Zielgerade, Staub und Felsen am Rand.': 'Larges courbes et longue ligne d’arrivée, poussière et rochers au bord.',
  'Verschlungene Strecke bei Nacht mit Leuchtstreifen am Rand.': 'Circuit sinueux de nuit avec bandes lumineuses sur les bords.', 'Rund 9 km mit zwei kilometerlangen Geraden – hier zeigt sich, was ein Auto kann.': 'Environ 9 km avec deux lignes droites d’un kilomètre – ici on voit ce qu’une voiture vaut.',
  'Über 10 km, Geraden von 5 km Länge mit sanften Bögen. Für Höchstgeschwindigkeit.': 'Plus de 10 km, lignes droites de 5 km avec des courbes douces. Pour la vitesse maximale.', 'Rund 8 km: eine lange Gerade, dann Berg-Kurven bis zur Haarnadel.': 'Environ 8 km : une longue ligne droite, puis des virages de montagne jusqu’à l’épingle.',
  'Die Königsstrecke: rund 15 km, 6-km-Gerade, Bögen und lange Kurven.': 'Le circuit roi : environ 15 km, ligne droite de 6 km, courbes et longs virages.', 'Extrabreite Fahrbahn (48 m) mit weiten, langen Bögen – zum Quer-Driften, ohne anzuecken.': 'Chaussée extra-large (48 m) avec de grandes courbes – pour driffer en travers sans toucher.',
  'Unendlich großes Feld zum Driften-Üben: kein Ziel, keine Wände, nur Asphalt mit Übungskreisen.': 'Champ infini pour s’entraîner au drift : pas d’arrivée, pas de murs, seulement de l’asphalte avec des cercles d’entraînement.',
  'Riesige runde Asphaltfläche, die Mitte ist komplett Straße, ohne Barrieren: Kreise driften, quer durchfahren, Runden sammeln.': 'Immense surface d’asphalte ronde, le centre est entièrement route, sans barrières : drifter en cercles, traverser, collectionner des tours.',
  'Große offene Stadt mit Häuserblöcken, Gassen, Tunneln, fünf Brücken und Wäldchen zum Verstecken. Mit Stadtkarte, Namen-Verstecken und Polizeijagd (Bandit gegen Polizei, auch mit Bots). Frei herumfahren, kein Ziel.': 'Grande ville ouverte avec pâtés de maisons, ruelles, tunnels, cinq ponts et bosquets pour se cacher. Avec carte, noms cachés et chasse policière (bandit contre police, aussi avec des bots). Conduis librement, pas d’arrivée.',
  'Looping (ab 100 km/h), Hügel, Schanzen mit Landerampen und eine riesige Sprungrampe auf offener Fläche. Kein Ziel.': 'Looping (dès 100 km/h), collines, tremplins avec rampes d’atterrissage et une énorme rampe de saut en terrain ouvert. Pas d’arrivée.', 'Eigene Fläche': 'Surface perso',
  // Autobahn-Spiel
  'Weiche den langsameren Autos aus.': 'Évite les voitures plus lentes.', 'Pfeil hoch/runter oder W/S · am iPad obere/untere Hälfte antippen': 'Flèche haut/bas ou W/S · sur iPad, touche la moitié haute/basse', '▲ Spur hoch': '▲ Voie du haut', '▼ Spur runter': '▼ Voie du bas',
  // Admin-Bau
  'Anweisung kopiert – in die KI einfügen, das JSON-Ergebnis unten einfügen.': 'Instruction copiée – colle-la dans l’IA, puis colle le résultat JSON ci-dessous.', 'Kopieren nicht möglich – markiere den Text unten von Hand.': 'Copie impossible – sélectionne le texte ci-dessous à la main.',
  'Bauplan (JSON)': 'Plan de construction (JSON)', '＋ Neues Auto per KI-Bauplan (Admin)': '＋ Nouvelle voiture par plan IA (admin)', 'Neues Auto (Admin)': 'Nouvelle voiture (admin)', 'Beschreibe das Auto und kopiere die Anweisung für die KI.': 'Décris la voiture et copie l’instruction pour l’IA.',
  'Füge die Antwort der KI (JSON) unten ein – das Auto erscheint sofort.': 'Colle la réponse de l’IA (JSON) ci-dessous – la voiture apparaît tout de suite.', 'Stelle Fliegen, Tempo und Preis ein und speichere.': 'Règle le vol, la vitesse et le prix, puis enregistre.', 'Anweisung kopieren': 'Copier l’instruction', 'Beispiel einfügen': 'Insérer un exemple',
  // See, Schwimmen, Boote (Update 160)
  'Dein Fahrzeug geht im See unter – raus hier!': 'Ton véhicule coule dans le lac – sors de là !', 'Das Fahrzeug ist versunken – schwimm ans Ufer!': 'Le véhicule a coulé – nage vers la rive !',
  'Du wirst müde – schwimm zum Ufer oder zu einem Steg!': 'Tu te fatigues – nage vers la rive ou un ponton !', 'Du gehst gleich unter!': 'Tu vas bientôt couler !',
  'Du gehst unter! Die Seewache ist alarmiert …': 'Tu coules ! Les sauveteurs du lac sont alertés …', 'Die Seewache ist unterwegs zu dir!': 'Les sauveteurs du lac arrivent !',
  'Die Seewache zieht dich aus dem Wasser.': 'Les sauveteurs te sortent de l’eau.', 'Die Seewache hat dich gerettet. Bleib lieber am Ufer!': 'Les sauveteurs t’ont sauvé. Reste plutôt sur la rive !',
  'Du gehst unter – Seewache kommt!': 'Tu coules – les sauveteurs arrivent !', 'Seewache': 'Sauveteurs du lac', 'Polizeihafen': 'Port de la police', 'SWAT-Hafen': 'Port du SWAT', 'Armeehafen': 'Port de l’armée', Bootsverleih: 'Location de bateaux',
  'Schwimmen: Kraft': 'Nage : force',
  // Haustypen (Update 161)
  Haustyp: 'Type de maison', Stadthaus: 'Maison de ville', Landhaus: 'Maison de campagne', 'Glas-Villa': 'Villa en verre', 'Das normale Haus mit Garten, Zaun und Balkonen.': 'La maison normale avec jardin, clôture et balcons.',
  'Rotes Satteldach mit Schornstein, Fensterläden, Holzzaun.': 'Toit rouge à deux pans avec cheminée, volets, clôture en bois.', 'Glasfassade, Pool im Garten, Terrasse, Marmor und Luxus-Möbel.': 'Façade en verre, piscine, terrasse, marbre et meubles de luxe.',
  'Ab 1 Billion Koins (oder Admin).': 'À partir de 1 billion de Koins (ou admin).', 'Die Glas-Villa gibt es ab 1 Billion Koins.': 'La villa en verre est disponible à partir de 1 billion de Koins.',
  'Deine Glas-Villa mit Pool steht!': 'Ta villa en verre avec piscine est prête !', 'Dein Landhaus steht.': 'Ta maison de campagne est prête.', 'Wieder ein Stadthaus.': 'De nouveau une maison de ville.',
  '✨ Luxus einrichten (dieses Stockwerk)': '✨ Meubler en luxe (cet étage)', Erdgeschoss: 'Rez-de-chaussée', 'Möbel hier': 'meubles ici', gesamt: 'au total',
  'Kingsize-Bett': 'Lit king size', Ecksofa: 'Canapé d’angle', Kleiderschrank: 'Armoire', Flügel: 'Piano à queue', Bar: 'Bar', Whirlpool: 'Jacuzzi', Kamin: 'Cheminée', Billardtisch: 'Table de billard', Weinschrank: 'Cave à vin', Marmorstatue: 'Statue en marbre', Aquarium: 'Aquarium', Kochinsel: 'Îlot de cuisine', Badewanne: 'Baignoire', Schreibtisch: 'Bureau', Kronleuchter: 'Lustre',
  // Fahrradlädle
  'Fahrradlädle': 'Magasin de vélos', 'Fahrradlädle öffnen': 'Ouvrir le magasin de vélos', 'Gekauft! Wähle es im Fahrzeugmenü zum Fahren.': 'Acheté ! Choisis-le dans le menu des véhicules pour rouler.',
  'Robustes Mountainbike mit Federgabel vorn, hinten starr.': 'VTT robuste avec fourche suspendue à l’avant, rigide à l’arrière.', 'Leicht und schnell auf Asphalt – Rennlenker, dünne Reifen.': 'Léger et rapide sur route – guidon course, pneus fins.',
  'Allrounder für Straße und Feldweg mit Rennlenker.': 'Polyvalent pour route et chemin, avec guidon course.', 'Voll gefedertes Mountainbike für Trails und Abfahrten.': 'VTT tout suspendu pour sentiers et descentes.',
  ' · Fahrrad': ' · Vélo', Rot: 'Rouge', Blau: 'Bleu', Grün: 'Vert', Schwarz: 'Noir', Gelb: 'Jaune',
  // Skigebiet
  'Seilbahn fahren': 'Prendre le téléphérique', 'Ski leihen': 'Louer des skis', 'Mountainbike leihen': 'Louer un VTT',
  'Die Seilbahn fährt zur Bergstation …': 'Le téléphérique monte à la station du sommet …', 'Die Seilbahn fährt ins Tal …': 'Le téléphérique descend dans la vallée …',
  'Bergstation erreicht. Ski oder Mountainbike leihen und talwärts!': 'Station du sommet atteinte. Loue des skis ou un VTT et descends !',
  'Ski geschnallt! Die Piste führt vom Berg ins Tal – W gibt Schub, A/D lenken, S bremst.': 'Skis aux pieds ! La piste descend vers la vallée – W pousse, A/D dirigent, S freine.',
  'Mountainbike geliehen! Der braune Trail führt den Berg hinunter.': 'VTT loué ! Le sentier brun descend la montagne.',
  // Update 164
  'Du startest in deinem Haus. Dein Auto steht vor der Garage.': 'Tu commences dans ta maison. Ta voiture est garée devant le garage.', 'Raketen-Ziel: automatisch': 'Cible des missiles : automatique', 'Ziel verloren – Raketen suchen automatisch.': 'Cible perdue – les missiles cherchent automatiquement.',
  'Du bist jetzt KSK! Knopf „KSK“, dann Quad rufen.': 'Tu es maintenant KSK ! Bouton « KSK », puis appelle le quad.', 'Du hast jetzt den Iron-Man-Anzug! (I)': 'Tu as maintenant l’armure d’Iron Man ! (I)',
  'Probefahrt: Rad ausleihen': 'Essai : emprunter un vélo', 'Probefahrt! Fahr eine Runde – zum Aussteigen X. Kaufen kannst du das Rad an der Theke.': 'Essai ! Fais un tour – X pour descendre. Tu peux acheter le vélo au comptoir.',
  'Im Bett schlafen': 'Dormir dans le lit', 'Klavier spielen': 'Jouer du piano', 'Im Whirlpool baden': 'Se baigner dans le jacuzzi', Aufstehen: 'Se lever',
  'Du legst dich ins Bett. Schlafen mehr als die Hälfte, wird die Nacht übersprungen. G = aufstehen.': 'Tu te couches. Si plus de la moitié dort, la nuit est passée. G = se lever.',
  'Du badest im Whirlpool – Leben füllt sich auf. G = aufstehen.': 'Tu te baignes dans le jacuzzi – ta vie se remplit. G = se lever.',
  'Guten Morgen! Mehr als die Hälfte hat geschlafen – die Nacht ist vorbei.': 'Bonjour ! Plus de la moitié a dormi – la nuit est finie.',
  '💤 Du schläfst … (G oder Bewegen = aufstehen)': '💤 Tu dors … (G ou bouger = se lever)', '🎹 Flügel – tippe die Tasten (oder A S D F G H J K)': '🎹 Piano – touche les touches (ou A S D F G H J K)', Fertig: 'Terminé',
  'Aktion (G)': 'Action (G)', Werkzeuge: 'Outils', Lenken: 'Diriger', 'Gas / Bremse': 'Gaz / Frein', 'Ziehe die Felder an die gewünschte Stelle.': 'Fais glisser les champs à l’endroit voulu.', 'Bedienelemente verschieben': 'Déplacer les commandes',
  Zurücksetzen: 'Réinitialiser',
  'Mein Haus': 'Ma maison',
  'Wand 3 m': 'Mur 3 m',
  'Wand 5 m': 'Mur 5 m',
  'Hier darf keine Wand stehen (Treppe, Haustür oder feste Wand im Weg).': 'Un mur ne peut pas être ici (escalier, porte d’entrée ou mur fixe).',
  'So gedreht steht die Wand im Weg.': 'Ainsi tourné, le mur gêne.',
  'Ein Bett ist Pflicht: Es muss mindestens eines im Haus stehen (dort wachst du auf).': 'Un lit est obligatoire : il faut au moins un lit dans la maison (tu t’y réveilles).',
  'Du wachst neben deinem Bett auf. Dein Auto steht vor der Garage.': 'Tu te réveilles à côté de ton lit. Ta voiture est devant le garage.',
  'Das Haus gehört jetzt dir – mit einem Bett, in dem du aufwachst. Du kannst es einrichten und hast eine Garage.': 'La maison est à toi – avec un lit où tu te réveilles. Tu peux l’aménager et tu as un garage.',
  '❄ Es schneit! Der Schnee bleibt eine Weile liegen.': '❄ Il neige ! La neige reste un moment.',
  'Der Schnee ist weggetaut.': 'La neige a fondu.',
  '❄ Der See ist zugefroren – Schlittschuhlaufen und Schliddern!': '❄ Le lac est gelé – patinage et dérapages !',
  'Das Eis schmilzt – runter vom See!': 'La glace fond – quittez le lac !',
  'Rakete trifft deinen Anzug!': 'Un missile touche ta combinaison !', 'Rakete trifft dein Quad!': 'Un missile touche ton quad !',
  'Kampfjets starten vom Flughafen – sie jagen dich mit Raketen!': "Des avions de chasse décollent de l'aéroport – ils te poursuivent avec des missiles !",
  'Star-Wars-Schiffe fallen aus dem Hyperraum – Laserfeuer!': "Des vaisseaux Star Wars sortent de l'hyperespace – tirs laser !",
  'Kampfjet abgeschossen!': 'Avion de chasse abattu !', 'X-Flügler abgeschossen!': 'X-Wing abattu !', 'TIE-Jäger abgeschossen!': 'Chasseur TIE abattu !', 'Sternzerstörer abgeschossen!': 'Destroyer stellaire abattu !',
  'Du bist ein Schwarzes Loch! Klick/Tippen: Laserstrahlen auf alles in der Nähe – auch Iron Man und KSK-Quad.': 'Tu es un trou noir ! Clic/toucher : rayons laser sur tout ce qui est proche – même Iron Man et le quad KSK.',
  'Du bist wieder ein Mensch.': 'Tu es de nouveau humain.', 'Kein Ziel in Reichweite.': 'Aucune cible à portée.',
  'Das Schwarze Loch des Admins hat dich verschluckt!': "Le trou noir de l'admin t'a avalé !",
  'Bergstation erreicht. Ski anziehen oder Mountainbike leihen und talwärts!': 'Station du sommet atteinte. Mets les skis ou loue un VTT et descends !', 'Talstation erreicht.': 'Station de la vallée atteinte.',
  'Schaden je Autotyp (Admin)': 'Dégâts par type de voiture (admin)', 'Pro Autotyp festlegen, ob solche Autos bei Aufprall und/oder durch Beschuss Schaden nehmen. Gilt für alle Autos dieses Typs.': 'Définir par type si ces voitures subissent des dégâts lors des chocs et/ou des tirs. Vaut pour toutes les voitures de ce type.', 'Aufprallschaden': 'Dégâts de choc', 'Schussschaden': 'Dégâts de tir', 'Gespeichert (andere Spieler sehen es nach dem nächsten Laden).': 'Enregistré (les autres joueurs le voient après rechargement).',
  'PILOTENJOB annehmen (G)': 'ACCEPTER le job de pilote (G)', 'Pilotenjob beenden (G)': 'Terminer le job de pilote (G)', 'FLUG STARTEN (G)': 'DÉCOLLER (G)', 'Du fliegst schon': 'Tu voles déjà', 'Cockpit – erst Pilotenjob annehmen': "Cockpit – accepte d'abord le job de pilote", 'Pilotenjob beendet.': 'Job de pilote terminé.', 'Flug abgebrochen.': 'Vol interrompu.', 'Sicher gelandet! Gut gemacht.': 'Atterrissage réussi ! Bien joué.', 'Sicher gelandet!': 'Atterrissage réussi !', '🗺 Große Karte': '🗺 Grande carte', 'Ziel gesetzt – folge der blauen Linie.': 'Destination définie – suis la ligne bleue.', 'Ziel erreicht!': 'Destination atteinte !', '🏍 Wheelie (B)': '🏍 Wheelie (B)',
  'In der Schule wird nicht geschossen.': "On ne tire pas à l'école.", 'Erst landen – dann aussteigen!': "Atterris d'abord, puis descends !", 'Du bist ausgestiegen.': 'Tu es descendu.', 'Aussteigen': 'Descendre', 'KAMPFJET KLAUEN (X) – Flugwache rückt an': 'VOLER LE CHASSEUR (X) – la garde arrive', 'X-FLÜGLER KLAUEN (X) – Flugwache rückt an': "VOLER LE X-WING (X) – la garde arrive", 'TIE-JÄGER KLAUEN (X) – Flugwache rückt an': 'VOLER LE TIE (X) – la garde arrive', 'Welches Buch möchtest du lernen?': 'Quel livre veux-tu réviser ?', 'Alle Bücher': 'Tous les livres', 'Anderes Buch': 'Autre livre',
  Loch: 'Trou',
  'Laserstrahl ausgelöst!': 'Rayon laser déclenché !', 'Alarm am Flughafen! Die Flugwache rückt an!': "Alerte à l'aéroport ! La sécurité arrive !",
  'Hier ist nichts mehr zu holen – die Flugwache ist schon wachsam.': "Il n'y a plus rien à prendre – la sécurité est déjà en alerte.",
  'FRACHT STEHLEN (G) – Flugwache rückt an': 'VOLER DU FRET (G) – la sécurité arrive', 'BORDRAKETEN STEHLEN (G) – Flugwache rückt an': 'VOLER DES MISSILES (G) – la sécurité arrive',
  'Wer explodiert?': 'Qui explose ?', 'Niemand online.': 'Personne en ligne.', 'Wen?': 'Qui ?',
  Name: 'Nom', 'Preis (Coins)': 'Prix (pièces)', Grundfarbe: 'Couleur de base', 'Höchstgeschw. km/h': 'Vit. max km/h', Lenkung: 'Direction', Bremsen: 'Freins', Motorrad: 'Moto',
}

/** Sätze mit eingebauten Zahlen/Namen. */
export const PATTERNS: Array<[RegExp, (...m: string[]) => string]> = [
  [/^Ware an Kalle verkaufen: (\d+) Coins \(G\)$/, (_, n) => `Vendre à Kalle : ${n} coins (G)`], [/^Ritter übrig: (\d+)$/, (_, n) => `Chevaliers restants : ${n}`], [/^(.+) herausnehmen \(G\)$/, (_, n) => `Prendre ${n} (G)`],
  [/^Alles bereit: (\d+) Teile an einer Zündschnur\. Zünde sie vorn an \(G\)\.$/, (_, n) => `Tout est prêt : ${n} pièces sur une mèche. Allume-la devant (G).`],
  [/^(\d+)× Erz herausgesprengt\. Im Rucksack: (\d+) von (\d+)\.$/, (_, a, b, c) => `${a}× minerai dégagé. Dans le sac : ${b} sur ${c}.`], [/^Rucksack voll: Berta sammelt (\d+)× Erz für dich ein, \+(\d+) Marken\.$/, (_, a, b) => `Sac plein : Berta ramasse ${a}× minerai pour toi, +${b} jetons.`],
  [/^(.+) in den Wagen legen \(G\)$/, (_, n) => `Mettre ${n} dans le chariot (G)`], [/^Erz eintauschen: (\d+) Marken$/, (_, n) => `Échanger le minerai : ${n} jetons`], [/^(\d+) Marken$/, (_, n) => `${n} jetons`], [/^Gekauft: (.+)\.$/, (_, n) => `Acheté : ${n}.`], [/^(.+) abbauen \(G\)$/, (_, n) => `Extraire : ${n} (G)`], [/^Erz verkaufen: (\d+) Coins \(G\)$/, (_, n) => `Vendre le minerai : ${n} Coins (G)`], [/^Es fehlen noch (\d+) Vokabeln$/, (_, n) => `Il manque encore ${n} mots`], [/^(\d+) Vokabeln bezahlen$/, (_, n) => `Payer ${n} mots`], [/^Tür aufspreizen (\d)\/3 \(G\)$/, (_, n) => `Écarter la porte ${n}/3 (G)`],
  [/^Welle (\d+) starten: (\d+) Gegner \(G\)$/, (_, n, g) => `Lancer la vague ${n} : ${g} ennemis (G)`], [/^(.+) hochheben \(G\)$/, (_, n) => `Porter ${n} (G)`], [/^Versorg (.+) in der Hütte$/, (_, n) => `Soigne ${n} dans la cabane`], [/^Gegner (\d+) · Hütte (\d+) %$/, (_, n, h) => `Ennemis ${n} · Cabane ${h} %`],
  [/^Alle (\d+) Teile gelöscht\.$/, (_, n) => `Les ${n} pièces sont supprimées.`], [/^Live: (.+)$/, (_, n) => `En direct : ${n}`], [/^(.+) ist nicht mehr auf der Karte\.$/, (_, n) => `${n} n’est plus sur la carte.`],
  [/^nach (.+)$/, (_, n) => `vers ${n}`], [/^(\d+) Aufträge(.*)$/, (_, n, r) => `${n} missions${r}`], [/^Nächster Halt: (.+)\.$/, (_, n) => `Prochain arrêt : ${n}.`], [/^Ausgestiegen: (.+)\.$/, (_, n) => `Descendu : ${n}.`],
  [/^(Eisenbahn|Straßenbahn|U-Bahn) nach (.+): einsteigen \(G\)$/, (_, l, n) => `${l === 'Eisenbahn' ? 'Train' : l === 'U-Bahn' ? 'Métro' : 'Tram'} vers ${n} : monter (G)`],
  [/^(.+) fährt zur Bank …$/, (_, n) => `${n} se rend à la banque …`],
  [/^(.+) überfällt die Bank!$/, (_, n) => `${n} braque la banque !`],
  [/^(.+) hat die Bank ausgeraubt und flüchtet!$/, (_, n) => `${n} a braqué la banque et prend la fuite !`],
  [/^(.+) klaut (einen Panzer|einen Armeehubschrauber)!$/, (_, n, k) => `${n} vole ${k === 'einen Panzer' ? 'un char' : 'un hélicoptère militaire'} !`],
  [/^(.+) rückt als Feuerwehrmann zum Brand aus!$/, (_, n) => `${n} part au feu en pompier !`],
  [/^(.+) hat den Brand gelöscht\.$/, (_, n) => `${n} a éteint l’incendie.`],
  [/^(.+) fährt als Arzt zu einem Verletzten\.$/, (_, n) => `${n} se rend chez un blessé en tant que médecin.`],
  [/^(.+) hat einen Patienten gerettet\.$/, (_, n) => `${n} a sauvé un patient.`],
  [/^(.+) greift dich an!$/, (_, n) => `${n} t’attaque !`],
  [/^(.+) wurde ausgeschaltet\.$/, (_, n) => `${n} a été éliminé.`],
  [/^Fahndungsstufe: (★+)$/, (_, s) => `Niveau de recherche : ${s}`],
  [/^Die Polizei sucht weniger: (★+)$/, (_, s) => `La police te recherche moins : ${s}`],
  [/^Fahndungsstufe (\d+) von (\d+)$/, (_, a, b) => `Niveau de recherche ${a} sur ${b}`],
  [/^(.+) getötet – die Polizei sucht dich!$/, (_, n) => `${n} a été tué – la police te recherche !`],
  [/^Polizei-Bot (\d+)$/, (_, n) => `Bot de police ${n}`],
  [/^Panzer (\d+)$/, (_, n) => `Char ${n}`],
  [/^Kampfheli (\d+)$/, (_, n) => `Hélico de combat ${n}`],
  [/^Schlagstock auf (.+)!$/, (_, n) => `Coup de matraque sur ${n} !`],
  [/^Schlag auf (.+)!$/, (_, n) => `Coup sur ${n} !`],
  [/^Das Auto ist voll \((\d+)\/(\d+)\)\.$/, (_, a, b) => `La voiture est pleine (${a}/${b}).`],
  [/^Du fährst bei (.+) mit \((\d+)\/(\d+)\)\. X = aussteigen\.$/, (_, n, a, b) => `Tu voyages avec ${n} (${a}/${b}). X = descendre.`],
  [/^(.+) liegt weit weg! Flieg mit dem Rettungshubschrauber hin \(E hoch, R runter\) und lande neben ihm\.$/, (_, n) => `${n} est très loin ! Vole jusqu’à lui en hélicoptère de secours (E monter, R descendre) et pose-toi à côté.`],
  [/^(.+) braucht Hilfe! Fahr mit dem Krankenwagen hin \(Pfeil am Tacho\)\.$/, (_, n) => `${n} a besoin d’aide ! Rends-toi sur place en ambulance (flèche au compteur).`],
  [/^Einsatz abgeschlossen: \+(\d+) Coins$/, (_, n) => `Intervention terminée : +${n} pièces`],
  [/^Einsatz beendet: \+(\d+) Coins$/, (_, n) => `Intervention terminée : +${n} pièces`],
  [/^Spawn-Limit erreicht \((\d+)\)\. Lerne Vokabeln in einem Shop \(S auf der Karte\) für bis zu 5\.$/, (_, n) => `Limite d’apparitions atteinte (${n}). Apprends du vocabulaire dans une boutique (S sur la carte) pour en avoir jusqu’à 5.`],
  [/^Du hast kein Auto Nr\. (\d+)\.$/, (_, n) => `Tu n’as pas de voiture n° ${n}.`],
  [/^Der Automat ist noch leer – warte (\d+) s\.$/, (_, n) => `Le distributeur est encore vide – attends ${n} s.`],
  [/^Geldautomat geknackt: \+(\d+) Coins!$/, (_, n) => `Distributeur forcé : +${n} pièces !`],
  [/^Crash nach (\d+) m( – neuer Rekord!)?$/, (_, n, r) => `Accident après ${n} m${r ? ' – nouveau record !' : ''}`],
  [/^Schaden (\d+) Prozent$/, (_, n) => `Dégâts ${n} pour cent`],
  [/^Höhe (\d+) m$/, (_, n) => `Altitude ${n} m`],
  [/^FLUG ([\d.]+) s$/, (_, n) => `VOL ${n} s`],
  [/^Laden (\d+) s$/, (_, n) => `Recharge ${n} s`],
  [/^Serie \+([\d.,]+)$/, (_, n) => `Série +${n}`],
  [/^Bank ruht noch (\d+) Min$/, (_, n) => `Banque fermée encore ${n} min`],
  [/^Werkstatt: noch (\d+) s$/, (_, n) => `Garage : encore ${n} s`],
  [/^Reparieren \(R\) in (\d+) s$/, (_, n) => `Réparer (R) dans ${n} s`],
  [/^Falsch – richtig: (.+)$/, (_, a) => `Faux – juste : ${a}`],
  [/^(\d+) Vok\.$/, (_, n) => `${n} mots`],
  [/^Du hast (\d+) richtige Vokabeln gesammelt\. Beantworte unten Vokabeln, um mehr zu sammeln\.$/, (_, n) => `Tu as collecté ${n} mots justes. Réponds ci-dessous à des mots pour en collecter plus.`],
  [/^Du hast$/, () => 'Tu as'],
  [/^richtige Vokabeln gesammelt\. Beantworte unten Vokabeln, um mehr zu sammeln\.$/, () => 'mots justes collectés. Réponds ci-dessous à des mots pour en collecter plus.'],
  [/^Dazu (\d+) Polizei-Bots\.$/, (_, n) => `Plus ${n} bots de police.`],
  [/^🚓 Du bist Polizei: ramme (.+)!$/, (_, n) => `🚓 Tu es la police : percute ${n} !`],
  [/^„(.+)“ löschen\?(.*)$/, (_, n, x) => `Supprimer « ${n} » ?${x ? ' (Admin : circuit d’un autre utilisateur)' : ''}`],
  [/^Strecke (.+)$/, (_, n) => `Circuit ${n}`],
  [/^„(.+)“ ist im Autohaus\.$/, (_, n) => `« ${n} » est à la concession.`],
  [/^(.+) steht jetzt in deiner Garage\.$/, (_, n) => `${n} est maintenant dans ton garage.`],
  [/^(.+) ist jetzt auf Stufe (\d+)\.$/, (_, n, l) => `${n} est maintenant au niveau ${l}.`],
  [/^Verbessern · ([\d.,]+) Coins$/, (_, n) => `Améliorer · ${n} pièces`],
  [/^Verbessern · ([\d.,]+)$/, (_, n) => `Améliorer · ${n}`],
  [/^Kaufen · ([\d.,]+) Coins$/, (_, n) => `Acheter · ${n} pièces`],
  [/^Verkaufen · ca\. ([\d.,]+) Coins$/, (_, n) => `Vendre · env. ${n} pièces`],
  [/^Einsatz abgeschlossen: \+(\d+) Coins$/, (_, n) => `Intervention terminée : +${n} pièces`],
  [/^Teleport zu (.+)!$/, (_, n) => `Téléportation vers ${n} !`],
  [/^Iron Man von (.+) nehmen$/, (_, n) => `Retirer Iron Man à ${n}`],
  [/^(.+) Iron Man geben$/, (_, n) => `Donner Iron Man à ${n}`],
  [/^Farbe (.+)$/, (_, c) => `Couleur ${c}`],
  [/^An den Hehler verkaufen: (\d+) Coins \(G\)$/, (_, n) => `Vendre au receleur : ${n} pièces (G)`],
  [/^Goldene Münze (\d+) von 200 · noch (\d+) bis zur nächsten Belohnung$/, (_, n, m) => `Pièce d’or ${n} sur 200 · encore ${m} avant la prochaine récompense`],
  [/^Halte den Hof: Hubschrauber in (\d+) s$/, (n) => `Tiens la cour : hélico dans ${n} s`], [/^Zeitschloss: noch (\d+) s – halte durch!$/, (n) => `Serrure : encore ${n} s – tiens bon !`], [/^Austeilen · (.+) Chips$/, (n) => `Distribuer · ${n} jetons`], [/^Drehen · (.+) Chips$/, (n) => `Lancer · ${n} jetons`], [/^([+−].+) Chips$/, (n) => `${n} jetons`],
  [/^Geldtasche nehmen \(noch (\d)\) \(G\)$/, (_, n) => `Prendre un sac (reste ${n}) (G)`],
  [/^Meine Garage \((\d+)\)$/, (_, n) => `Mon garage (${n})`],
]

const ATTRS = ['aria-label', 'title', 'placeholder'] as const

export function translate(s: string): string | null {
  const core = s.trim()
  if (!core) return null
  const lead = s.slice(0, s.length - s.trimStart().length), trail = s.slice(s.trimEnd().length)
  const hit = FR[core]
  if (hit !== undefined) return lead + hit + trail
  for (const [re, fn] of PATTERNS) { const m = re.exec(core); if (m) return lead + fn(...(m as unknown as string[])) + trail }
  return null
}

// ---- DOM-Übersetzer (läuft nur im Französisch-Modus) ----
const LS_KEY = 'vt-race-lang'
let lang: RaceLang = 'de'
const subs = new Set<() => void>()
const origText = new WeakMap<Text, string>(), lastText = new WeakMap<Text, string>()
const touched = new Set<Text>()
const origAttr = new WeakMap<Element, Record<string, string>>(), touchedEl = new Set<Element>()
let obs: MutationObserver | null = null
const pending = new Set<Node>()
let raf = 0

function doText(n: Text): void {
  const cur = n.nodeValue ?? ''
  if (lastText.get(n) === cur) return
  const t = translate(cur)
  origText.set(n, cur)
  if (t !== null && t !== cur) { n.nodeValue = t; lastText.set(n, t); touched.add(n) } else lastText.delete(n)
}
function doEl(e: Element): void {
  for (const a of ATTRS) {
    const v = e.getAttribute(a); if (!v) continue
    const o = origAttr.get(e) ?? {}
    if (o[a] !== undefined && translate(o[a]) === v) continue // schon übersetzt
    const t = translate(v)
    if (t !== null && t !== v) { o[a] = v; origAttr.set(e, o); e.setAttribute(a, t); touchedEl.add(e) }
  }
}
function walk(root: Node): void {
  if (root.nodeType === 3) { doText(root as Text); return }
  if (root.nodeType !== 1) return
  const el = root as Element
  if (['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT'].includes(el.tagName)) return
  doEl(el)
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (n.nodeType === 3) { if (!['SCRIPT', 'STYLE', 'TEXTAREA'].includes((n.parentElement?.tagName ?? ''))) doText(n as Text) } else doEl(n as Element)
  }
}
function flush(): void {
  raf = 0
  for (const n of pending) if (n.isConnected) walk(n)
  pending.clear()
  for (const n of touched) if (!n.isConnected) touched.delete(n)
}
function start(): void {
  if (obs || typeof document === 'undefined') return
  walk(document.body)
  obs = new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'childList') m.addedNodes.forEach((n) => pending.add(n))
      else pending.add(m.target)
    }
    if (!raf) raf = requestAnimationFrame(flush)
  })
  obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] })
}
function stop(): void {
  obs?.disconnect(); obs = null; pending.clear()
  if (raf) { cancelAnimationFrame(raf); raf = 0 }
  for (const n of touched) { const o = origText.get(n); if (o !== undefined && n.nodeValue === lastText.get(n)) n.nodeValue = o }
  touched.clear()
  for (const e of touchedEl) { const o = origAttr.get(e); if (o) for (const a of Object.keys(o)) e.setAttribute(a, o[a]) }
  touchedEl.clear()
}

export function getLang(): RaceLang { return lang }
export function setLang(l: RaceLang): void {
  if (l === lang) return
  lang = l
  try { localStorage.setItem(LS_KEY, l) } catch { /* ignorieren */ }
  if (l === 'fr') start(); else stop()
  subs.forEach((f) => f())
}
export function subscribeLang(f: () => void): () => void { subs.add(f); return () => { subs.delete(f) } }
/** Beim ersten Einbinden die gemerkte Sprache wiederherstellen. */
export function initLang(): void {
  if (obs || lang === 'fr') return
  let saved: string | null = null
  try { saved = localStorage.getItem(LS_KEY) } catch { /* ignorieren */ }
  if (saved === 'fr') { lang = 'fr'; start(); subs.forEach((f) => f()) }
}
