/** Update-Protokoll: was in welchem Update neu dazugekommen ist (neueste zuerst). Bei jedem Update hier oben einen Eintrag ergänzen. */
export interface UpdateEntry { nr: number; title: string; items: string[] }

export const UPDATE_LOG: UpdateEntry[] = [
  {
    nr: 192,
    title: 'Offene Stadt: Straßen wieder gerade, ruhiger Start mit Prozent-Anzeige',
    items: [
      'Die Straßen sind wieder gerade und die großen Hügel weg, genau wie vor Update 191. Straßennamen, Schilder und die Karte mit M bleiben.',
      'Beim Start siehst du groß in Prozent, wie viel schon aufgebaut ist.',
      'Der Ladebildschirm bleibt jetzt, bis die ganze Stadt steht und das Spiel ruhig läuft. Erst dann geht es los.',
    ],
  },
  {
    nr: 191,
    title: 'Offene Stadt: gebogene Straßen, Hügel, Straßennamen, Wheelies',
    items: [
      'Die Stadt ist kein gerades Raster mehr: Straßen biegen ab, Kreuzungen sind schräg, und es gibt richtige Hügel.',
      'Jede Straße hat einen Namen: auf blauen Schildern an den Kreuzungen, auf der Karte und unter der Minimap.',
      'Mit M öffnest und schließt du die Karte. Sie startet bei dir und zeigt die Straßennamen. (Raketen vom Fluganzug liegen jetzt auf U.)',
      'Neue Motorräder mit Speichen, Gabel, Motor und Auspuff. Der Fahrer sitzt richtig drauf und lehnt sich beim Wheelie zurück.',
      'Wheelie zum Ausbalancieren: B zieht hoch, Gas hebt, Bremse senkt. Im grünen Bereich gibt es mehr Punkte. Zu weit nach hinten, und du stürzt.',
      'Zu Fuß kommst du durch jedes Garagentor in die Tunnel und kannst auch von der Seite in die Rampe springen.',
      'Bei selbst gebauten Autos lehnt sich die Figur jetzt aus dem echten Seitenfenster.',
      'Neuer Fluganzug „Sturmfalke“ mit ausklappbaren Flügeln. Mit „Aussehen“ wechselst du zum alten Anzug.',
      'Weniger Verbindungsabbrüche: Das Spiel sendet viel weniger Nachrichten und verbindet sich nach einer Störung schneller neu.',
    ],
  },
  {
    nr: 190,
    title: 'Offene Stadt: Schießen aus dem Auto, Raketenwerfer, neuer KSK-Bunker',
    items: [
      'Aus dem Auto schießen: Wer eine Waffe hat, lehnt sich aus dem Fenster und schießt dorthin, wo er hinschaut (Klick, F oder der Knopf SCHIESSEN). Je nach Richtung geht es links oder rechts raus, auch als Mitfahrer.',
      'Neuer Raketenwerfer im Waffenladen (5000 Coins): riesige Explosion, aber nur ein Schuss, dann lange nachladen.',
      'Autos im Verkehr kann man jetzt beschießen: Der Fahrer gibt Gas, nach vielen Treffern explodiert der Wagen.',
      'Der KSK-Bunker ist ausgebaut: Waffenkammer, Schießstand mit Klappscheiben, Serverschränke, Fahrzeughalle, Quartier und Besatzung.',
      'Wiederbeleben geht wieder: Die Maus wird frei, sobald du bewusstlos bist, oder du drückst G.',
      'Das Quad schießt nur noch von selbst, wenn der Auto-Schuss an ist.',
    ],
  },
  {
    nr: 189,
    title: 'Offene Stadt: fairer Bankraub, Tunnel in den Tresor, Autohaus',
    items: [
      'Bankraub fairer: Die Polizei hält vor der Bank und geht langsam in Stellung. Hinein kommt sie erst, wenn der Tresor offen ist und du das erste Stück genommen hast.',
      'Heimlicher Weg: Aus dem Tunnel hinter der Bank bohrst du die Wand an und kletterst durch die Lüftung in den Tresor. Alarm gibt es erst, wenn du etwas nimmst.',
      'Die Bank ruht nach einem Raub nur noch 2 Minuten, und die Beute wird auch bei schneller Flucht ausgezahlt.',
      'Die Polizei fährt jetzt immer von der Wache los.',
      'Autos holen geht nur noch im neuen Autohaus neben der Bank (A auf der Karte): Dort bekommst du deine gekauften Autos, höchstens 2 in 10 Minuten. Ist dein Auto explodiert oder untergegangen, musst du laufen oder eins klauen.',
      'Auch Mitspieler und Bots kann man mit G aus langsamen oder stehenden Autos ziehen. Im Park ist man davor sicher.',
      'Beim Springen bleibt die Figur aufrecht.',
      'Am Hafen versinkt man nicht mehr im Boden.',
    ],
  },
  {
    nr: 188,
    title: 'Offene Stadt: Aufträge, Autos klauen, Gefängnis, schneller Start',
    items: [
      'Schneller Start: Zuerst wird nur die Umgebung in einfacher Grafik gezeigt, danach wächst die Stadt weiter und die Grafik wird besser.',
      'Straßen sind gerade und haben sanfte Mini-Hügel. Autos verziehen sich nicht mehr, auch nicht im Flug.',
      'Neue Häuser: Altbauten mit Dachgauben und Erkern, Reihenhäuser mit Giebeln, Klinkerhäuser, Neubauten und Hochhäuser mit Balkonen. Fenster gibt es jetzt auf jeder Etage.',
      'Aufträge von Toni (Knopf „Aufträge“ oder J): Pakete liefern, Autos klauen, Läden ausrauben, die Polizei abhängen, Juwelier und Bank. Eine gelbe Markierung zeigt den Weg, am Ende gibt es Coins.',
      'Kassen in Supermarkt, Fahrradladen, Fitnessstudio und Waffenladen kann man ausrauben (Waffe ziehen, dann G an der Kasse).',
      'Viel mehr Verkehr, und jedes Auto hat ein eigenes Ziel. Mit X klaust du ein fahrendes Auto: Tür auf, Fahrer raus, einsteigen.',
      'Wer erwischt wird, landet im Gefängnis: Strafe absitzen oder das Schloss knacken, wenn der Wärter nicht schaut.',
      'Maussteuerung am PC: Ein Klick ins Bild fängt die Maus. Sie dreht dann Figur und Kamera, gezielt wird mit dem Fadenkreuz in der Mitte. Rechte Maustaste zielt genauer, A und D gehen seitwärts, Esc gibt die Maus frei. Das Maus-Tempo steht in den Einstellungen.',
      'Auf den Ski steht jetzt deine eigene Figur mit deinem Skin, und in der Gondel steht man.',
    ],
  },
  {
    nr: 187,
    title: 'Offene Stadt: flüssiger, echte Läden, Tresor-Raub, neue Berge',
    items: [
      'Viel flüssiger: Gezeichnet wird nur noch, was du wirklich siehst. Alles hinter Häusern fällt weg. Auf „Automatik“ passt sich auch die Schärfe an dein Gerät an.',
      'Die Stadt ist nicht mehr flach: Straßen gehen sanft bergauf und bergab.',
      'Supermärkte, Fitnessstudios, Waffenladen und Fahrradlädle sind jetzt eigene Gebäude mit Glasfront und richtiger Einrichtung.',
      'Bankraub neu: Erst den Tresor aufbohren (die Polizei kommt schon), dann Vitrinen einschlagen und Diamanten, Krone, Schmuck, Gold und Geld einpacken. Ab 5 Stücken gibt es Coins, wenn du entkommst.',
      'Neuer Juwelier neben der Bank: Glas einschlagen, Schmuck einstecken, abhauen.',
      'Polizei neu: Die Sterne verschwinden erst, wenn du außer Sicht bist und lange genug versteckt bleibst. Das Suchgebiet siehst du auf der Minimap. Steht ein Polizist zu lange direkt neben dir, wirst du festgenommen und die Beute ist weg.',
      'Klare Tasten: Q schlägt immer, F oder Klick schießt, 1 bis 9 wählt die Waffe, R lädt nach.',
      'Fünf neue Waffen im Waffenladen: Revolver, Maschinenpistole, Schrotflinte, Sturmgewehr und Scharfschützengewehr. Jede hat einen Vorteil und einen Nachteil.',
      'Waffen liegen richtig in den Händen, mit Rückstoß, Mündungsfeuer, Hülsen und Ton. Schläge wechseln zwischen links, rechts, Haken und Tritt.',
      'Die drei Berge sind neu: mit Graten, Felswänden, Wald und Schnee. Die Pisten sind mal steil, mal flach, mit Slalom und Bestzeit.',
      'Neue Seilbahnstationen: Du läufst einfach in die Gondel hinein und fährst los.',
    ],
  },
  {
    nr: 186,
    title: 'Die offene Stadt: großes Rundum-Upgrade',
    items: [
      'Neue Grafik: Himmel mit Sonne und Wolken, echte Schatten, Hauswände aus Putz und Klinker, spiegelnde Fenster, neue Autos, Flugzeuge, Züge und Menschen. Die Stufe stellst du unter „Einstellungen“ ein.',
      'Flugzeuge fliegen jetzt wie echte: Schub geben, abheben, Kurven mit Schräglage, Strömungsabriss, Fahrwerk, Schleudersitz. Mit L landet der Autopilot.',
      'Fehler behoben: Beim Klauen eines Jets saß man plötzlich im Auto statt im Flugzeug.',
      'Rover und Traktor fahren mit Gas, Bremse und Lenken wie ein Auto.',
      'Neue Knöpfe: Es steht immer drauf, was passiert, und ein Druck genügt. X und G steigen beide ein, aus oder benutzen etwas.',
      'Hügelige Landschaft und offenes Meer mit Strand: keine Sperre und kein Zurücksetzen mehr. See, Meer und Hafen haben passende Ufer und Hitboxen.',
      'Die Eisenbahn fährt neben der Stadt statt mittendurch. Züge haben Hitboxen – Vorsicht an den Gleisen!',
      'Löschzüge fahren immer zur Wache zurück, auch wenn du deinen irgendwo stehen lässt.',
      'Neue Schule auf der Minimap und der großen Karte, mit Fassaden, Klassenzimmern, Bäumen und Laternen.',
      'Aliens laufen richtig, weichen sich aus und lassen sich abschießen. Planeten sind fest: Das Raumschiff prallt ab.',
      'Der Raumanzug legt sich Teil für Teil an (Taste K). Der Fluganzug fliegt mit Schwung und hat einen Fallschirm.',
      'Wachen gehen Streife, alarmieren sich gegenseitig, weichen aus und laden nach.',
    ],
  },
  {
    nr: 185,
    title: 'Kamera-Fixes und mehr verschiebbare Knöpfe',
    items: [
      'Beim Wechsel der Ansicht (Cockpit / Von unten / Außenansicht) wird die verschobene Kamera jetzt zurückgesetzt – das Auto fährt nicht mehr „nach rechts“.',
      'Auch die Knöpfe links (Ansicht, Reparieren, Auto spawnen …), das Ziel-Feld und die Kamera-Leiste lassen sich mit ✥ verschieben.',
      'Verschobene Felder wie das Raketen-Menü (Raumschiff: wohin fliegen) rutschen nicht mehr aus dem Bild, sondern bleiben sichtbar und scrollbar.',
    ],
  },
  {
    nr: 184,
    title: 'Arbeitsregel: Protokoll und Version',
    items: [
      'Ab jetzt kommt jedes Update ins Update-Protokoll und die Versionsnummer wird erhöht.',
    ],
  },
  {
    nr: 183,
    title: 'Verkehr, Blick hoch/runter und Raketen-Menü',
    items: [
      'NPC-Autos fahren jetzt durch die Stadt – im Rechtsverkehr, mit Abstand zum Vordermann und mit Hitbox: Man kann mit ihnen zusammenstoßen, und sie bremsen für dich und andere Autos.',
      'Zu Fuß kann man jetzt hoch und runter schauen: auf dem iPad/Handy rechts auf dem Bildschirm wischen (links ist laufen), am Computer mit gedrückter rechter Maustaste ziehen oder mit Bild↑/Bild↓.',
      'Wer auf Mond, Mars, Venus, Jupiter oder der Raumstation aussteigt, wird nicht mehr zurückteleportiert (die Weltgrenze der Erde gilt im All nicht).',
      'Das Raketen-Ziel-Menü (Ziel wählen, z. B. Mond) lässt sich jetzt wie die anderen Bedienelemente verschieben (✥-Knopf).',
    ],
  },
  {
    nr: 182,
    title: 'Alle Planeten begehbar',
    items: [
      'Auf Mars, Venus und Jupiter gibt es jetzt wie auf dem Mond eine begehbare Platte mit Forschungsproben und Rover.',
      'Die Platte wird erst sichtbar, wenn die Rakete gelandet ist.',
      'Raumstation: Im Deck gibt es ein Glasfenster, durch das man nach unten auf die Erde sieht.',
      'Die Minimap zeigt auf den Planeten und der Raumstation den jeweiligen Planeten.',
      'Im Weltall ist der Hintergrund jetzt schwarz statt blau.',
    ],
  },
  {
    nr: 181,
    title: 'Bahnen und Flugzeug-Steuerung',
    items: [
      'Update-Protokoll: Diese Seite zeigt, was in jedem Update neu ist.',
      'Flugzeuge (Kampfjet, X-Flügler, TIE-Jäger, Passagierflugzeug) haben jetzt die Taste RUNTER (auf dem Handy als Knopf, am Computer R), um zu sinken.',
      'Neu im Parkour/in der Stadt: Eisenbahn, Straßenbahn und U-Bahn. Man kann einsteigen und zum Beispiel zur Schule fahren.',
      'Man kann auch auf einen fahrenden Zug springen.',
    ],
  },
  {
    nr: 180,
    title: 'Zugefrorener See',
    items: [
      'Der See friert bei Schnee zu: Man kann darauf laufen und rutschen (Schlittschuhlaufen).',
      'Editor: Türen und Fenster lassen sich gemeinsam skalieren oder auf feste Maße setzen.',
    ],
  },
  {
    nr: 179,
    title: 'Map-Editor und Auto-Editor',
    items: [
      'Map-Editor mit Touch-/Stift-Bedienung, Mehrfachauswahl, Möbeln und Vergleichsspieler.',
      'Auto-Editor und Verwaltung eigener Autos im Admin-Bereich.',
    ],
  },
  {
    nr: 178,
    title: 'Schaden je Autotyp',
    items: ['Admin kann je Autotyp Aufprall- und Schussschaden ausschalten.'],
  },
]
