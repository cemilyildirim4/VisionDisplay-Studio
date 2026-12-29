/*
 * ASİSTAN KONULARININ ALMANCASI (Rabia, 29 Ara 2026).
 * Konu kimliğine göre soru (q), cevap (a) ve arama sözcükleri (keys);
 * helpTopics.js bunları konulara ekliyor. Yeni konu eklenince buraya da.
 */

export const DE_YARDIM = {
  "topics": {
    "greeting": {
      "q": "Was können Sie für mich tun?",
      "a": "Ich bin der Assistent von Masaüstü Bilişim Teknolojileri.\n\nFragen Sie mich gerne alles über unser Unternehmen, unsere Produkte und LED-Bildschirmlösungen.\n\nFür Themen wie Preise, Garantie und Installation wenden Sie sich bitte direkt an uns:\n\n☎ +90 216 415 52 52\n📱 +90 532 451 99 00\n✉ info@masaustutasarim.com.tr",
      "keys": [
        "hallo",
        "guten tag",
        "hi",
        "wer bist du",
        "wer sind sie",
        "was kannst du",
        "was können sie",
        "hilfe",
        "was koennen sie"
      ]
    },
    "pitch": {
      "q": "Was ist der Pixelabstand?",
      "a": "Das ist der Abstand zwischen den Mittelpunkten zweier LED-Dioden in Millimetern. P1.25 bedeutet 1,25 mm.\n\nJe kleiner die Zahl, desto dichter die Pixel und desto schärfer das Bild – Sie können also näher herantreten, allerdings steigen die Kosten. Wählen Sie einen kleinen Pixelabstand für die Nahbetrachtung, einen größeren für die Betrachtung aus der Ferne.",
      "keys": [
        "pixelabstand",
        "pixel pitch",
        "pitch",
        "pixel",
        "pixeldichte",
        "p1.25",
        "schärfe",
        "schaerfe",
        "rastermaß"
      ]
    },
    "viewdist": {
      "q": "Wie wird der Betrachtungsabstand berechnet?",
      "a": "Es gilt jeweils der GRÖSSERE Wert aus zwei Regeln:\n\n1) Pixelabstand-Regel – kommt man näher als dieser Wert, werden einzelne Pixel sichtbar. Unabhängig von der Bildschirmgröße.\n\n2) Bildschirmgrößen-Regel – der Abstand, der nötig ist, um den ganzen Bildschirm bequem zu überblicken; entspricht der Bildschirmdiagonale.\n\nBei kleinen Bildschirmen überwiegt Regel 1, sodass eine leichte Vergrößerung des Bildschirms den Abstand nicht verändert. Sobald der Bildschirm groß genug ist, greift Regel 2 und der Abstand wächst mit.",
      "keys": [
        "betrachtungsabstand",
        "sehabstand",
        "abstand",
        "entfernung",
        "wie weit",
        "wie nah",
        "mindestabstand",
        "betrachtungsentfernung"
      ]
    },
    "cabinet": {
      "q": "Was ist ein Kabinett und wie groß ist es?",
      "a": "Ein Kabinett ist ein einzelnes LED-Modul, aus dem der Bildschirm zusammengesetzt wird. In diesem Konfigurator misst das Standard-Kabinett 320 × 160 × 100 mm.\n\nDie Bildschirmgröße ergibt sich aus der Anzahl der Kabinette: Weitere Spalten machen ihn breiter, weitere Zeilen höher. Die Kabinettgröße selbst ändert sich NIE – nur die Anzahl.\n\nBeispiel: 6 Spalten × 3 Zeilen = 1,92 × 0,48 m.",
      "keys": [
        "kabinett",
        "cabinet",
        "modul",
        "panelgröße",
        "panelgroesse",
        "kabinettgröße",
        "kabinettgroesse",
        "größe",
        "groesse",
        "abmessungen"
      ]
    },
    "fit": {
      "q": "Was macht \"An Wand anpassen\"?",
      "a": "Diese Funktion berechnet die maximale Anzahl an Kabinetten, die auf die Wand passt, und übernimmt sie:\n\n• Spalten = Wandbreite ÷ Kabinettbreite (ganze Zahl)\n• Zeilen = Wandhöhe ÷ Kabinetthöhe (ganze Zahl)\n\nBeispiel: Auf einer Wand von 1 × 1 m mit einem Kabinett von 320 × 160 mm ergeben sich 3 Spalten × 6 Zeilen. Der Rest bleibt frei, da er für ein weiteres Kabinett zu klein ist.",
      "keys": [
        "an wand anpassen",
        "wand anpassen",
        "an wand",
        "einpassen",
        "maximal",
        "passend machen",
        "automatisch anpassen",
        "wand füllen",
        "wand fuellen"
      ]
    },
    "curve": {
      "q": "Konvex oder konkav – was ist der Unterschied?",
      "a": "• Konvex: Die Bildschirmmitte wölbt sich zum Betrachter hin. Geeignet für Schaufenster oder zum Ummanteln einer Säule.\n\n• Konkav: Der Bildschirm umschließt den Betrachter, die Mitte tritt zurück. Ideal für Kinos, Simulatoren und Besprechungsräume, die von einem Punkt aus betrachtet werden.\n\nIn beiden Fällen bleibt die Kabinettgröße unverändert; der Bildschirm erscheint lediglich gebogen.",
      "keys": [
        "gebogen",
        "krümmung",
        "kruemmung",
        "konvex",
        "konkav",
        "curved",
        "rund",
        "biegung",
        "gewölbt",
        "gewoelbt"
      ]
    },
    "curveAmount": {
      "q": "Was misst der Prozentwert der Krümmung?",
      "a": "Der Prozentwert misst die TIEFE (Wölbung) der Krümmung, nicht den Winkel; der Winkel wird daraus abgeleitet.\n\n• Tiefe = Prozentwert × Bildschirmbreite × Typfaktor (konvex 0,16 – konkav 0,13)\n• Da die Tiefe proportional zur Bildschirmbreite ist, wirken eine Wand aus 3 und eine aus 12 Kabinetten beim gleichen Prozentwert gleich stark gebogen.\n• 100 % ist kein Halbkreis: Der Gesamtbogen beträgt ≈71° bei konvex und ≈58° bei konkav.\n\nKonvexe Entsprechungen: 25 % ≈ 18°, 50 % ≈ 36°, 60 % ≈ 43°, 100 % ≈ 71°. Der aktuelle Winkel wird unter dem Schieberegler angezeigt.",
      "keys": [
        "krümmungsgrad",
        "kruemmungsgrad",
        "krümmung prozent",
        "kruemmung prozent",
        "krümmungswinkel",
        "bogenwinkel",
        "wie viel grad",
        "winkel",
        "prozent",
        "grad"
      ]
    },
    "lshape": {
      "q": "Was ist der Typ \"L-Form innen\"?",
      "a": "Zwei Bildschirme, die zu einer 90°-Ecke verbunden sind – für Bildschirme, die in einer Raumecke installiert werden.\n\nDas Bild wird auf beide Flügel aufgeteilt und läuft an der Ecke ohne Unterbrechung weiter. Jeder Flügel kann eine eigene Spaltenanzahl haben, die Ecke muss also nicht in der Mitte liegen.",
      "keys": [
        "l-form",
        "l form",
        "l-typ",
        "l typ",
        "eckbildschirm",
        "ecke",
        "raumecke",
        "90 grad",
        "eck"
      ]
    },
    "ledvswall": {
      "q": "LED-Bildschirm oder Videowand?",
      "a": "• LED-Bildschirm: Die Kabinette fügen sich zu einer einzigen, nahtlosen Fläche zusammen. Keine Rahmenlinien.\n\n• Videowand: LCD-Panels werden nebeneinander gesetzt. Jedes hat einen schmalen Rahmen (Bezel), der das Bild teilt. Je schmaler der Rahmen (z. B. 0,88 mm), desto besser.\n\nHinweis: In der Vorschau werden die Rahmen 10× dicker gezeichnet, da sie im echten Maßstab unsichtbar wären; das Verhältnis zwischen den Modellen bleibt erhalten.",
      "keys": [
        "videowand",
        "video wall",
        "led oder videowand",
        "unterschied",
        "bezel",
        "rahmen",
        "lcd",
        "led-wand",
        "led wand"
      ]
    },
    "resolution": {
      "q": "Welche Auflösung hat mein Bildschirm?",
      "a": "Die Auflösung Ihres Bildschirms ist keine Einstellung, die Sie wählen – sie wird aus der Kabinettanordnung berechnet: die Pixelzahl jedes Kabinetts multipliziert mit der Anzahl der verwendeten Spalten und Zeilen.\n\nDas Feld \"Auflösung\" im rechten Bereich zeigt den Gesamtwert (z. B. 318 × 318 Pixel) und aktualisiert sich, sobald Sie eine Spalte oder Zeile hinzufügen. Derselbe Wert erscheint unter Technische Daten → Optische Parameter.\n\nVerwechseln Sie dies nicht mit FHD (1920 × 1080) oder UHD (3840 × 2160): Das sind Standards für das Signal, das an den Bildschirm gesendet wird. Die eigene Pixelzahl eines LED-Bildschirms ist davon unabhängig und wächst mit jedem weiteren Kabinett.",
      "keys": [
        "auflösung",
        "aufloesung",
        "pixelzahl",
        "fhd",
        "uhd",
        "4k",
        "full hd",
        "wie viele pixel"
      ]
    },
    "brightness": {
      "q": "Was bedeutet Helligkeit (Nit)?",
      "a": "Nit ist das Maß dafür, wie viel Licht der Bildschirm abgibt. Als grobe Orientierung:\n\n• 500–800 Nits – Innenbereich, kontrollierte Beleuchtung\n• 1.000–1.500 Nits – Innenbereich mit Blick zum Fenster, Tageslicht\n• 2.000+ Nits – Außenbereich, direkte Sonne\n\nEin unnötig heller Bildschirm kostet mehr und ermüdet die Augen; passen Sie ihn an das Umgebungslicht an.",
      "keys": [
        "helligkeit",
        "nit",
        "nits",
        "candela",
        "sonnenlicht",
        "sonne",
        "hell",
        "leuchtstärke",
        "leuchtstaerke"
      ]
    },
    "sbox": {
      "q": "Was ist S-Box-Redundanz?",
      "a": "Die S-Box ist die Steuereinheit, die den Bildschirm ansteuert. Wenn Sie bei Redundanz \"Ja\" wählen, wird eine Ersatz-S-Box hinzugefügt.\n\nFällt die Haupteinheit aus, übernimmt die Ersatzeinheit und der Bildschirm bleibt an. Bevorzugt dort, wo Ausfälle nicht akzeptabel sind – Flughäfen, Krankenhäuser, Live-Übertragungen. Das verursacht Mehrkosten.",
      "keys": [
        "s-box",
        "sbox",
        "redundanz",
        "ersatz",
        "ausfallsicherheit",
        "backup",
        "steuereinheit",
        "reserve"
      ]
    },
    "refresh": {
      "q": "Warum ist die Bildwiederholrate wichtig?",
      "a": "Sie gibt an, wie oft pro Sekunde der Bildschirm aktualisiert wird (Hz). Für das bloße Auge reichen 1.920 Hz aus.\n\nWird der Bildschirm jedoch gefilmt, ist ein hoher Wert unerlässlich: Bei niedrigen Bildwiederholraten nehmen Kameras horizontale Streifen und Flimmern auf. Für Live-Übertragungen, Studios und virtuelle Produktion wählt man 3.840 Hz oder mehr.",
      "keys": [
        "bildwiederholrate",
        "bildwiederholfrequenz",
        "refresh rate",
        "hz",
        "hertz",
        "filmen",
        "kamera",
        "flimmern",
        "streifen"
      ]
    },
    "power": {
      "q": "Was bedeuten Leistung und Anzahl der Stromkreise?",
      "a": "Unter Technische Daten sehen Sie zwei Werte:\n\n• Maximum – Verbrauch, wenn der gesamte Bildschirm weiß ist. Danach wird die Verkabelung ausgelegt.\n• Typisch – durchschnittlicher Verbrauch bei normalen Inhalten, meist etwa ein Drittel des Maximums.\n\nDie Anzahl der Stromkreise gibt an, wie viele separate Stromleitungen benötigt werden (berechnet mit 20 % Sicherheitsreserve). Der Wärmewert (BTU) hilft bei der Planung der Klimatisierung.",
      "keys": [
        "leistung",
        "strom",
        "watt",
        "verbrauch",
        "stromverbrauch",
        "stromkreis",
        "stromkreise",
        "wärme",
        "waerme",
        "btu"
      ]
    },
    "model": {
      "q": "Welches Modell soll ich wählen?",
      "a": "Das wichtigste Kriterium ist der BETRACHTUNGSABSTAND. Als grobe Orientierung:\n\n• 2–3 m (Besprechungsraum, Lobby) → P1.25\n• 3–4 m (Einzelhandel, mittelgroße Halle) → P1.6\n• 5 m und mehr (große Halle, Bühne) → P2.0 oder größer\n\nEin feinerer Pixelabstand als nötig ist verschwendetes Geld – der Betrachter sieht keinen Unterschied.\n\nFür eine verbindliche Empfehlung wenden Sie sich an den Vertrieb; auch Umgebungslicht und Budget spielen eine Rolle.",
      "keys": [
        "welches modell",
        "modell wählen",
        "modell waehlen",
        "empfehlung",
        "vorschlag",
        "besprechungsraum",
        "welches",
        "beratung",
        "empfehlen"
      ]
    },
    "weight": {
      "q": "Wie schwer ist der Bildschirm?",
      "a": "Gesamtgewicht = Anzahl der Kabinette × Kabinettgewicht. Siehe \"Gewicht (nur Kabinette)\" unter Technische Daten.\n\nHinweis: Dies umfasst NUR die Kabinette. Montagerahmen, Aufhängung und Verkabelung sind nicht enthalten, die tatsächliche Last ist also höher.\n\nPrüfen Sie immer, ob die Wand das tragen kann – insbesondere Trockenbauwände müssen verstärkt werden.",
      "keys": [
        "gewicht",
        "wie schwer",
        "schwer",
        "kg",
        "kilogramm",
        "traglast",
        "tragfähigkeit",
        "tragfaehigkeit",
        "belastung"
      ]
    },
    "quote": {
      "q": "Wie erhalte ich Preise und ein Angebot?",
      "a": "Die Preise werden projektbezogen festgelegt – abhängig von Modell, Menge, Installationsbedingungen und aktuellen Wechselkursen. Bitte nehmen Sie Kontakt mit uns auf:\n\n☎ +90 216 415 52 52\n📱 +90 532 451 99 00\n✉ info@masaustutasarim.com.tr\n\nSie können auch Ihre Konfiguration abschließen und über \"Als PDF exportieren\" eine Angebotsanfrage senden.",
      "keys": [
        "angebot",
        "preis",
        "preise",
        "kosten",
        "wie viel kostet",
        "was kostet",
        "kaufen",
        "bestellen",
        "bestellung"
      ]
    },
    "contact": {
      "q": "Wie kann ich Sie erreichen?",
      "a": "Masaüstü Bilişim Teknolojileri\n\n☎ +90 216 415 52 52\n📱 +90 532 451 99 00\n✉ info@masaustutasarim.com.tr\n\n📍 İnönü Mah., Kayışdağı Cd. No: 198/A\n    34750 Ataşehir / İstanbul\n\n🌐 masaustubilisim.com.tr",
      "keys": [
        "kontakt",
        "telefon",
        "e-mail",
        "email",
        "adresse",
        "wo sind sie",
        "büro",
        "buero",
        "erreichen",
        "anrufen"
      ]
    },
    "company": {
      "q": "Welche Produkte und Dienstleistungen bieten Sie an?",
      "a": "Masaüstü Bilişim Teknolojileri – \"Das digitale Gesicht Ihres Unternehmens\".\n\nProdukte:\n• LED-Bildschirme (LED-Würfel, LED-Tunnel, Standposter-LED)\n• Videowand\n• Digital Signage\n• Digitale Menütafel\n• Kiosk\n\nDienstleistungen:\n• Beratung\n• Systeminstallation\n• Überwachung und Verwaltung\n• Technischer Support\n• Schulung\n• Softwarelösungen\n\nMehr unter masaustubilisim.com.tr",
      "keys": [
        "über uns",
        "ueber uns",
        "unternehmen",
        "firma",
        "wer sind sie firma",
        "dienstleistungen",
        "produkte",
        "was verkaufen sie",
        "leistungen",
        "angebot produkte"
      ]
    },
    "usage": {
      "q": "Wo erhalte ich die PDF-Ausgaben?",
      "a": "Verwenden Sie \"PDF-Bericht erhalten\" unten im rechten Bereich. Er enthält das Angebot/die Zusammenfassung, die Tabelle mit den technischen Daten (Leistung, Gewicht, RJ45, Prozessor) und eine bemaßte Konfigurationszeichnung; Aufnahmen, die Sie im Kamera- oder AR-Modus gespeichert haben, werden ebenfalls angehängt.",
      "keys": [
        "pdf",
        "herunterladen",
        "download",
        "exportieren",
        "export",
        "wo ist",
        "bericht",
        "pdf ausgabe",
        "ausdrucken"
      ]
    },
    "install": {
      "q": "Installation und Garantie?",
      "a": "Installations-, Service- und Garantiebedingungen werden projektbezogen festgelegt. Bitte nehmen Sie dazu Kontakt mit uns auf:\n\n☎ +90 216 415 52 52\n📱 +90 532 451 99 00\n✉ info@masaustutasarim.com.tr\n\nEin Hinweis: Das Merkmal \"Service\" (Front-/Rückzugang) gibt an, von welcher Seite die Wartung erfolgt; Modelle mit Frontservice eignen sich für enge Räume.",
      "keys": [
        "installation",
        "montage",
        "wer installiert",
        "aufbau",
        "service",
        "garantie",
        "gewährleistung",
        "gewaehrleistung",
        "wartung"
      ]
    },
    "camera": {
      "q": "Wie sehe ich den Bildschirm an meiner eigenen Wand?",
      "a": "\"So wird es aussehen\" öffnet Ihre Kamera und legt den Bildschirm über das Live-Bild.\n\nSo funktioniert es:\n1) Richten Sie die Kamera auf die Wand.\n2) Tippen Sie auf die Stelle, an der der Bildschirm sein soll – das Design wird dort platziert.\n3) Mit einem Finger ziehen Sie es, mit zwei Fingern ändern Sie die Größe. Oder verwenden Sie die Pfeiltasten unter \"Position\".\n4) \"Zurücksetzen\" stellt den Ausgangszustand wieder her.\n5) \"Speichern\" lädt diese Aufnahme auf Ihr Telefon herunter UND fügt sie dem PDF-Bericht hinzu.\n\nDie Maßangaben liegen außerhalb des Designs und verdecken den Bildschirm daher nie.",
      "keys": [
        "kamera",
        "so sieht es aus",
        "an meiner wand",
        "in meinem raum",
        "live-vorschau",
        "live vorschau",
        "vorschau",
        "foto",
        "handy"
      ]
    },
    "ar": {
      "q": "Wie funktioniert AR?",
      "a": "Die Schaltfläche \"In AR ansehen\" in der \"3D-Ansicht\" platziert den Bildschirm IN ECHTER GRÖSSE in Ihrem Raum. Anders als in der Kameraansicht ist er im Raum verankert – Sie können um ihn herumgehen und ihn von der Seite oder von hinten betrachten.\n\nSo funktioniert es:\n1) Tippen Sie auf die Stelle, an der der Bildschirm stehen soll.\n2) Mit einem Finger ziehen, mit zwei Fingern drehen und zoomen; Pfeiltasten und \"Zurücksetzen\" stehen ebenfalls zur Verfügung.\n3) \"Speichern\" lädt die Aufnahme herunter und fügt sie dem PDF-Bericht hinzu.\n\nWenn Ihr Telefon AR nicht unterstützt, funktioniert die 3D-Ansicht trotzdem und lässt sich frei drehen.\n\nFür beste Ergebnisse: gute Beleuchtung und ein ebener Boden oder eine ebene Wand.",
      "keys": [
        "ar",
        "augmented reality",
        "erweiterte realität",
        "erweiterte realitaet",
        "in ar ansehen",
        "ar-modus",
        "ar modus",
        "in meinem raum platzieren",
        "echte größe",
        "echte groesse"
      ]
    },
    "view3d": {
      "q": "Wofür ist die 3D-Ansicht?",
      "a": "Sie zeigt Ihr Design als drehbares 3D-Modell – drehen und zoomen Sie es mit der Maus oder mit den Fingern.\n\nAm nützlichsten ist sie bei gebogenen Bildschirmen: Die flache Vorschau kann nicht vollständig vermitteln, wie stark der Bildschirm tatsächlich gebogen ist.\n\nIm selben Fenster platziert \"In AR ansehen\" den Bildschirm in echter Größe in Ihrem Raum.",
      "keys": [
        "3d",
        "3d-ansicht",
        "3d ansicht",
        "drehen",
        "von der seite",
        "seitenansicht",
        "3d modell",
        "rotieren"
      ]
    },
    "content": {
      "q": "Kann ich mein eigenes Bild auf dem Bildschirm zeigen?",
      "a": "Ja. Verwenden Sie den Bereich \"Inhalt\" im rechten Bereich:\n\n• LED-BILDSCHIRM – reine Paneltextur (um den Bildschirm selbst zu zeigen)\n• BEISPIELBILD / BEISPIELVIDEO – fertige Inhalte\n• Bild hinzufügen / Video hinzufügen – Ihre eigene Datei\n• Kein Bild – leerer Rahmen\n\nBilder: JPG oder PNG, bis zu 60 MB.\n\nIhre Auswahl erscheint auch in der 3D-Ansicht und in AR – im Mehrbildschirm-Modus erstreckt sich ein Bild über die gesamte Wand.",
      "keys": [
        "inhalt",
        "bild hinzufügen",
        "bild hinzufuegen",
        "video hinzufügen",
        "video hinzufuegen",
        "bild hochladen",
        "eigenes bild",
        "beispielbild",
        "beispielvideo",
        "logo"
      ]
    },
    "venue": {
      "q": "Was macht die Option \"Umgebung\"?",
      "a": "Sie zeigt den Bildschirm in einer Beispielumgebung – \"Innenbereich\" (Halle/Lobby) oder \"Außenbereich\" – statt vor einer schlichten weißen Wand. \"Aus\" kehrt zur weißen Wand zurück.\n\nDer Zweck ist ein Gefühl für den Maßstab: Sie sehen, wie viel Platz der Bildschirm in einem echten Raum einnimmt. Die Maße bleiben in jedem Fall korrekt.\n\nUm ihn in Ihrem EIGENEN Raum zu sehen, verwenden Sie die Kamera- oder AR-Funktion.",
      "keys": [
        "umgebung",
        "ort",
        "innen",
        "außen",
        "aussen",
        "hintergrund",
        "szene",
        "veranstaltungsort",
        "einkaufszentrum",
        "platz"
      ]
    },
    "human": {
      "q": "Was ist die menschliche Figur neben dem Bildschirm?",
      "a": "Sie dient als Größenreferenz: eine 1,80 m große Person, im gleichen Maßstab wie die Wand gezeichnet, damit Sie die tatsächliche Größe des Bildschirms auf einen Blick einschätzen können.\n\nIst die Wand niedriger als 1,80 m, wird die Figur ausgeblendet – sie würde nicht mehr passen und den Maßstab verfälschen.\n\nDieselbe Figur erscheint im gleichen Maßstab auf der Konfigurationsseite des PDF-Berichts.",
      "keys": [
        "mensch",
        "silhouette",
        "figur",
        "person",
        "größenreferenz",
        "groessenreferenz",
        "maßstab",
        "massstab",
        "männchen",
        "maennchen"
      ]
    },
    "measures": {
      "q": "Kann ich die Maßangaben ausblenden?",
      "a": "Ja. \"Maße ausblenden\" in der oberen Leiste entfernt alle Maßangaben und Hilfslinien; dieselbe Schaltfläche heißt dann \"Maße anzeigen\".\n\nPraktisch für eine aufgeräumte Ansicht bei Präsentationen oder Screenshots. Das Ausblenden ändert nichts am Design selbst.",
      "keys": [
        "maße ausblenden",
        "masse ausblenden",
        "maße anzeigen",
        "masse anzeigen",
        "maßlinien",
        "masslinien",
        "bemaßung",
        "bemassung",
        "beschriftung",
        "maßangaben"
      ]
    },
    "reset": {
      "q": "Wie setze ich das Design zurück?",
      "a": "Die Schaltfläche \"Zurücksetzen\" in der oberen Leiste stellt alles auf den Ausgangszustand zurück und fragt vorher nach einer Bestätigung.\n\nAuch das NEULADEN der Seite setzt das Design zurück. Die Zurück-Taste des Browsers löscht Ihre Arbeit hingegen nicht – kehren Sie zurück, ist Ihr Design noch da.",
      "keys": [
        "zurücksetzen",
        "zuruecksetzen",
        "reset",
        "neu anfangen",
        "von vorne",
        "löschen",
        "loeschen",
        "neues design",
        "neustart"
      ]
    },
    "account": {
      "q": "Brauche ich ein Konto?",
      "a": "Für das Gestalten, den PDF-Bericht und die Kamera-/AR-Funktionen benötigen Sie KEIN Konto – alles funktioniert auch als Gast.\n\nMit einem Konto werden Ihre Projekte und Angebote gespeichert, sodass Sie sie wieder öffnen und dort weitermachen können, wo Sie aufgehört haben.\n\nSo legen Sie eines an: Profilmenü → \"Registrieren\" → E-Mail und Passwort → \"Konto erstellen\". Es wird als Händlerkonto angelegt, und nur Sie sehen Ihre eigenen Einträge.",
      "keys": [
        "konto",
        "registrieren",
        "anmelden",
        "einloggen",
        "login",
        "passwort",
        "händler",
        "haendler",
        "benutzerkonto",
        "account"
      ]
    },
    "myquotes": {
      "q": "Wie setze ich ein früheres Design fort?",
      "a": "Öffnen Sie \"Meine Angebote\" im Profilmenü. Jeder Eintrag bietet zwei Optionen:\n\n• Ansehen – die Angebotsdetails lesen.\n• Bearbeiten – stellt das Design GENAU so wieder her, wie es war, und kehrt zum Konfigurator zurück, damit Sie weitermachen können.\n\nModell, Wandgröße, Bildschirmtyp, Krümmung, Mehrbildschirm-Anordnung – alles kommt identisch zurück. Nur Ihr selbst hochgeladenes Bild/Video wird nicht wiederhergestellt; fügen Sie es erneut hinzu.",
      "keys": [
        "meine angebote",
        "gespeichertes projekt",
        "früheres design",
        "frueheres design",
        "fortsetzen",
        "weitermachen",
        "bearbeiten",
        "verlauf",
        "gespeichert"
      ]
    },
    "pdfcontent": {
      "q": "Was steht im PDF-Bericht?",
      "a": "Der Bericht umfasst mindestens zwei Seiten:\n\n1) Angebot/Zusammenfassung + Tabelle mit technischen Daten (Leistung, Gewicht, RJ45, Prozessor).\n2) Konfigurationszeichnung – die Bildschirmanordnung, ihre Maße und daneben eine 1,80 m große menschliche Figur.\n\nZusätzlich wird jede Aufnahme, die Sie im Kamera- oder AR-Modus \"Speichern\", als eigene Seite \"In Ihrem Raum\" hinzugefügt (bis zu 6 Aufnahmen).\n\nSind bereits Aufnahmen vorhanden, werden Sie beim Speichern einer weiteren gefragt: alle behalten · nur diese behalten · nicht hinzufügen.\n\nSie erhalten ihn über die Schaltfläche \"PDF-Bericht erhalten\".",
      "keys": [
        "was steht im bericht",
        "pdf inhalt",
        "inhalt pdf",
        "wie viele seiten",
        "seiten",
        "foto im pdf",
        "bericht inhalt",
        "pdf-bericht"
      ]
    },
    "lang": {
      "q": "Kann ich die Sprache ändern?",
      "a": "Ja. Mit der Flaggen-/Sprachschaltfläche in der oberen Leiste wechseln Sie zwischen Türkisch, Englisch, Arabisch und Deutsch. Auf Arabisch wird die Oberfläche von rechts nach links dargestellt.\n\nIhre Wahl wird gespeichert, und dieser Assistent antwortet in der von Ihnen gewählten Sprache.",
      "keys": [
        "sprache",
        "sprache ändern",
        "sprache aendern",
        "deutsch",
        "englisch",
        "arabisch",
        "türkisch",
        "tuerkisch",
        "übersetzung",
        "uebersetzung"
      ]
    },
    "theme": {
      "q": "Gibt es ein dunkles Design?",
      "a": "Ja. Die Mond-/Sonnen-Schaltfläche in der oberen Leiste wechselt zwischen hell und dunkel, und Ihre Wahl wird gespeichert.\n\nDer Dunkelmodus schont die Augen in abgedunkelten Räumen und bei Präsentationen. Vorschau und Maße sind in beiden Modi gleich gut lesbar.",
      "keys": [
        "dunkelmodus",
        "dark mode",
        "dunkles design",
        "dunkel",
        "hellmodus",
        "hell",
        "design",
        "farbschema",
        "nachtmodus"
      ]
    },
    "wizard": {
      "q": "Ich weiß nicht, welches Modell ich wählen soll – wo fange ich an?",
      "a": "Der Assistent \"Unsicher, welches Modell Sie wählen sollen?\" auf dem Startbildschirm grenzt die Liste mit ein paar Fragen ein (Einsatzort, Betrachtungsabstand).\n\nDer Katalog bietet außerdem Filter: Pixelabstand, Helligkeit, Innen-/Außeneinsatz, Installation, Schutzart, Betrachtungsabstand. Mit der Vergleichen-Schaltfläche stellen Sie zwei Modelle nebeneinander.\n\nNach der Auswahl ermittelt \"An Wand anpassen\" automatisch die beste Spalten-/Zeilenanzahl für Ihre Wandgröße.",
      "keys": [
        "assistent",
        "ich weiß nicht welches modell",
        "ich weiss nicht welches modell",
        "hilfe bei der auswahl",
        "wo fange ich an",
        "filter",
        "vergleichen",
        "vergleich",
        "auswahlhilfe"
      ]
    },
    "ledtype": {
      "q": "Was bedeuten SMD, COB und GOB?",
      "a": "Das ist die Art, wie die LED-Dioden auf dem Panel montiert sind; Sie finden sie beim Modell unter \"LED-Typ\".\n\n• SMD – das verbreitete Verfahren: Dioden einzeln auf die Oberfläche gelötet. Wirtschaftlich, leicht zu warten.\n• COB – Dioden direkt in die Platine eingebettet und beschichtet. Robuster, geschützt gegen Stöße und Staub, bevorzugt bei sehr feinem Pixelabstand.\n• GOB – klares Harz, das über ein SMD-Panel gegossen wird: SMD-Kosten mit nahezu COB-Robustheit.\n\nWo Menschen den Bildschirm berühren können (Einzelhandel, Messen, Durchgänge), wird COB oder GOB empfohlen.",
      "keys": [
        "smd",
        "cob",
        "gob",
        "led-typ",
        "led typ",
        "bauform",
        "diodentyp",
        "gehäuse",
        "gehaeuse"
      ]
    },
    "ip": {
      "q": "Was ist die IP-Schutzart?",
      "a": "Sie gibt an, wie gut das Panel gegen Staub und Wasser geschützt ist. Die erste Ziffer steht für Staub, die zweite für Wasser; höher ist besser.\n\n• IP54 – Innenbereich, teilweise staubgeschützt\n• IP65 – staubdicht und geschützt gegen Strahlwasser aus allen Richtungen → Außenbereich\n\nAußenbildschirme können getrennte Werte für Vorder- und Rückseite angeben (z. B. vorne IP65, hinten IP54).\n\nJedes Modell zeigt dies unter \"Schutzart\", und Sie können den Katalog danach filtern.",
      "keys": [
        "ip-schutzart",
        "schutzart",
        "ip65",
        "ip54",
        "wasserdicht",
        "regen",
        "staub",
        "außenbereich",
        "aussenbereich",
        "schutzklasse"
      ]
    },
    "control": {
      "q": "Woran wird der Bildschirm angeschlossen und wie wird er gesteuert?",
      "a": "Die Kette lautet: Inhaltsquelle (PC/Player) → Videoprozessor oder Sendekarte → RJ45-Verkabelung (CAT6) → Empfangskarten in den Kabinetten.\n\nJede RJ45-Leitung überträgt eine feste Anzahl von Pixeln, ein größerer Bildschirm braucht also mehr Leitungen und mehr Verarbeitung. Die Tabelle Technische Daten berechnet bereits die benötigte Anzahl an RJ45-Leitungen und Prozessoren.\n\nFür die richtige Wahl von Prozessor und Redundanz (S-Box) wenden Sie sich an das Vertriebsteam.",
      "keys": [
        "steuerung",
        "controller",
        "prozessor",
        "sendekarte",
        "empfangskarte",
        "kabel",
        "rj45",
        "anschließen",
        "anschliessen",
        "wie anschließen"
      ]
    },
    "lifetime": {
      "q": "Wie lange hält ein LED-Bildschirm?",
      "a": "Die Lebensdauer von LED-Dioden wird allgemein mit etwa 100.000 Stunden angegeben – das ist der Punkt, an dem die Helligkeit auf die Hälfte des ursprünglichen Werts gesunken ist, nicht der Punkt, an dem der Bildschirm ausfällt.\n\nBei 12 Stunden pro Tag sind das deutlich über 20 Jahre. Was die Lebensdauer wirklich verkürzt: ständiger Betrieb mit voller Helligkeit, hohe Temperaturen, Feuchtigkeit und Staub.\n\nEine an den Raum angepasste Helligkeit verlängert die Lebensdauer und senkt zugleich den Energieverbrauch.\n\nFür Garantie- und Wartungsbedingungen Ihres Projekts wenden Sie sich an das Vertriebsteam.",
      "keys": [
        "lebensdauer",
        "haltbarkeit",
        "wie viele jahre",
        "wie lange hält",
        "wie lange haelt",
        "stunden",
        "24/7",
        "dauerbetrieb",
        "jahre"
      ]
    },
    "heat": {
      "q": "Wird er heiß? Ist Kühlung nötig?",
      "a": "Ja. Ein LED-Bildschirm erzeugt Wärme – fast die gesamte aufgenommene Leistung wird zu Wärme. Siehe \"Wärmeabgabe\" (BTU/h) unter Technische Daten.\n\nKleine Bildschirme kommen mit normaler Raumlüftung aus. Große Bildschirme, eingelassene Nischen und Installationen ohne Luftzirkulation dahinter brauchen eine geplante Kühlung: Wärme senkt die Helligkeit und verkürzt die Lebensdauer.\n\nDie richtige Lösung hängt vom Projekt ab – teilen Sie die Wärmelast Ihrem Klima-/Lüftungsplaner mit.",
      "keys": [
        "wärme",
        "waerme",
        "heiß",
        "heiss",
        "temperatur",
        "kühlung",
        "kuehlung",
        "klimaanlage",
        "lüftung",
        "lueftung",
        "lüfter"
      ]
    },
    "audio": {
      "q": "Hat der Bildschirm Ton?",
      "a": "LED-Bildschirme und Videowand-Panels haben keine eingebauten Lautsprecher; Bild und Ton sind getrennte Systeme.\n\nDer Ton geht von der Inhaltsquelle (Player/PC) an ein separates Tonsystem – Deckenlautsprecher, eine Bühnenanlage oder eine unter dem Bildschirm versteckte Soundbar, je nach Raum.\n\nWenden Sie sich an den Vertrieb, wenn der Ton gemeinsam mit dem Bildschirm geplant werden soll.",
      "keys": [
        "ton",
        "lautsprecher",
        "audio",
        "sound",
        "verstärker",
        "verstaerker",
        "soundbar",
        "musik",
        "lautstärke"
      ]
    },
    "cms": {
      "q": "Kann ich die Inhalte aus der Ferne ändern?",
      "a": "Ja. Der an den Bildschirm angeschlossene Player läuft mit einer Content-Management-Software (CMS): Sie laden Inhalte aus der Ferne hoch, erstellen Playlists und Zeitpläne und verwalten mehrere Bildschirme über ein Panel.\n\nDafür ist eine Internetverbindung nötig. Lokale Wiedergabe per USB funktioniert ebenfalls, dann werden Inhalte jedoch von Hand gewechselt.\n\nFür die richtige Software und Lizenzbedingungen wenden Sie sich an den Vertrieb – Installation und Schulung gehören zu unseren Leistungen.",
      "keys": [
        "fernzugriff",
        "aus der ferne",
        "inhaltsverwaltung",
        "cms",
        "software",
        "internet",
        "wlan",
        "wifi",
        "usb",
        "zeitplan",
        "playlist"
      ]
    },
    "repair": {
      "q": "Was passiert, wenn ein Modul ausfällt?",
      "a": "Das ist der große Vorteil von LED: Ein Defekt legt nicht die ganze Wand lahm. Das defekte Modul oder Kabinett wird einzeln ausgebaut und ersetzt, während der Rest weiterläuft.\n\nDas Merkmal \"Service\" des Modells gibt an, von welcher Seite (Front- oder Rückzugang); Modelle mit Frontservice eignen sich für enge Räume.\n\nReinigung: Bildschirm ausgeschaltet und abgekühlt, trockenes oder kaum feuchtes Mikrofasertuch. Keine Chemikalien, Sprays oder Druckluft.\n\nFür Ersatzteile, Störungen und Servicezeiten nehmen Sie Kontakt mit uns auf.",
      "keys": [
        "kaputt",
        "defekt",
        "störung",
        "stoerung",
        "ersatzteil",
        "modul ersetzen",
        "reparatur",
        "reparieren",
        "reinigung",
        "reinigen"
      ]
    },
    "mounting": {
      "q": "Wie wird der Bildschirm montiert?",
      "a": "Drei gängige Varianten:\n\n• Wandmontage – die übliche: ein Stahl-Unterrahmen an einer tragenden Wand, die Kabinette werden daran eingehängt.\n• Rigging – von der Decke abgehängt, für Bühnen und Messen. Die Traglast der Decke muss berechnet werden; eine abgehängte Gipskartondecke kann das allein nicht tragen.\n• Ständer oder mobiles Case – transportable Aufbauten, die zwischen Veranstaltungen wandern.\n\nPersonal und Ausrüstung (wie viele Personen, Hebebühne oder Kran) hängen von Höhe und Gewicht des Bildschirms ab und werden nach einer Besichtigung vor Ort festgelegt.\n\nUnser Team übernimmt die Installation – kontaktieren Sie uns für Details.",
      "keys": [
        "montage",
        "wandmontage",
        "kran",
        "wie viele personen",
        "abgehängte decke",
        "abgehaengte decke",
        "aufhängen",
        "aufhaengen",
        "ständer",
        "staender",
        "bodenaufstellung",
        "mobil"
      ]
    },
    "delivery": {
      "q": "Wie sieht es mit Lieferzeit und Lagerbestand aus?",
      "a": "Die Lieferzeit hängt von Modell, Menge und aktuellem Lagerbestand ab; Miete, Export und Versand werden projektbezogen geprüft. Verbindliche Auskünfte kann nur das Vertriebsteam geben:\n\n☎ +90 216 415 52 52\n📱 +90 532 451 99 00\n✉ info@masaustutasarim.com.tr\n\nWenn Sie Ihre Konfiguration abschließen und das PDF-Angebot senden, kann man Ihnen mit genauem Modell und Menge antworten.",
      "keys": [
        "lieferung",
        "lieferzeit",
        "lager",
        "lagerbestand",
        "vorrätig",
        "vorraetig",
        "miete",
        "mieten",
        "gebraucht",
        "export",
        "versand"
      ]
    },
    "payment": {
      "q": "Wie funktionieren Zahlung und Rechnungsstellung?",
      "a": "Die Preise werden projektbezogen festgelegt; MwSt., Zahlungsplan, Ratenzahlung und Rechnungsstellung werden mit dem Angebot geklärt. Bitte wenden Sie sich an den Vertrieb:\n\n☎ +90 216 415 52 52\n📱 +90 532 451 99 00\n✉ info@masaustutasarim.com.tr",
      "keys": [
        "mwst",
        "mehrwertsteuer",
        "steuer",
        "ratenzahlung",
        "raten",
        "zahlung",
        "bezahlen",
        "rechnung",
        "kreditkarte",
        "währung",
        "waehrung"
      ]
    },
    "specialled": {
      "q": "Haben Sie transparente, flexible oder individuell geformte LED?",
      "a": "Ja. Neben flachen und gebogenen Wänden bauen wir individuell geformte LED: LED-Würfel, LED-Tunnel, Standposter-LED und transparente Lösungen für Schaufenster.\n\nDiese sind nicht in diesem Konfigurator enthalten; ihre Größe und Form werden projektbezogen konstruiert.\n\nBeschreiben Sie die gewünschte Form, und das Vertriebsteam prüft sie.",
      "keys": [
        "transparent",
        "flexibel",
        "boden-led",
        "boden led",
        "würfel",
        "wuerfel",
        "tunnel",
        "zylinder",
        "sonderform",
        "individuelle form"
      ]
    },
    "autobright": {
      "q": "Kann die Helligkeit nachts gedimmt werden?",
      "a": "Ja. Die Helligkeit wird in der Steuerungssoftware als Prozentwert eingestellt und kann einem Zeitplan folgen. Installationen mit Lichtsensor passen sich selbst an das Umgebungslicht an.\n\nAußenbildschirme sind für Tageslicht hell ausgelegt (ab 5.000 Nits); nachts blendet das die Betrachter und verschwendet Energie. Dimmen verlängert außerdem die Lebensdauer.",
      "keys": [
        "automatische helligkeit",
        "dimmen",
        "gedimmt",
        "nachthelligkeit",
        "nachts",
        "lichtsensor",
        "helligkeitssensor",
        "zu hell",
        "blendet"
      ]
    },
    "orientation": {
      "q": "Was ist der Unterschied zwischen Hochformat und Querformat?",
      "a": "Videowand-Panels lassen sich um 90° drehen. \"Querformat\" bedeutet, dass das Panel waagerecht liegt, \"Hochformat\" senkrecht.\n\nDurch das Drehen werden Breite/Höhe und Pixelzahlen des Panels vertauscht; Vorschau, Kabinettanzahl und technische Daten werden entsprechend neu berechnet.\n\nHochformat eignet sich für Aufzugsbereiche, Ladeneingänge und senkrechte Posterinhalte. Die Option gibt es nur bei Videowand-Panels – LED-Kabinette lassen sich ohnehin aus Modulen in jedem Seitenverhältnis aufbauen.",
      "keys": [
        "hochformat",
        "querformat",
        "ausrichtung",
        "senkrecht",
        "waagerecht",
        "vertikaler bildschirm",
        "hochkant",
        "drehen",
        "portrait"
      ]
    },
    "seam": {
      "q": "Was sind die Linien in der Vorschau?",
      "a": "Das sind Panelfugen.\n\n• Bei einer Videowand gibt es zwischen den Panels einen echten Rahmen (Bezel), daher wird das Bild durch diese dünne Linie geteilt. Die Rahmenbreite des Modells steht unter Technische Daten und lässt sich im Katalog filtern – 0,88 mm wirkt deutlich nahtloser als 1,74 mm.\n• Bei einer LED-Wand gibt es keinen Rahmen: Die Kabinette liegen Fläche an Fläche und das Bild ist durchgehend. Die sehr feine Linie in der Vorschau deutet nur die Kabinettkante an.\n\nFür ein wirklich nahtloses Bild wählen Sie eine LED-Wand; für Inhalte mit mehreren Fenstern (Büros, Leitstände) ist eine Videowand üblich.",
      "keys": [
        "fuge",
        "naht",
        "linie",
        "linien",
        "spalt zwischen panels",
        "geteiltes bild",
        "rahmen",
        "nahtlos",
        "stoß"
      ]
    },
    "accountmore": {
      "q": "Passwort vergessen / Konto löschen",
      "a": "Sie können sich von jedem Gerät mit Ihrer E-Mail-Adresse und Ihrem Passwort anmelden; Ihre gespeicherten Angebote gehören zum Konto, nicht zum Gerät.\n\nPasswort zurücksetzen und Konto löschen sind noch nicht selbst möglich – kontaktieren Sie uns, und ein Administrator kümmert sich darum.\n\nZum Abmelden verwenden Sie das Sitzungsmenü unter Ihrem Profil.",
      "keys": [
        "passwort vergessen",
        "konto löschen",
        "konto loeschen",
        "anderer computer",
        "anderes gerät",
        "anderes geraet",
        "abmelden",
        "ausloggen",
        "passwort zurücksetzen"
      ]
    },
    "wallinput": {
      "q": "Wo gebe ich die Wandgröße ein?",
      "a": "Im Bereich \"Wand\" im linken Bereich: Geben Sie BREITE und HÖHE in Metern ein (z. B. 4 und 2,5) oder verwenden Sie die Schaltflächen +/−.\n\nDie Bildschirmgröße ist davon unabhängig – sie ergibt sich aus der Spalten- und Zeilenanzahl unter \"Bildschirm\". Die Schaltfläche \"An Wand anpassen\" ermittelt die größte passende Kabinettanzahl.\n\nDie Beschriftungen in der Vorschau zeigen die tatsächliche Breite/Höhe des Bildschirms und die verbleibenden Ränder auf der Wand.",
      "keys": [
        "wandgröße",
        "wandgroesse",
        "wandmaße",
        "wandmasse",
        "maße eingeben",
        "masse eingeben",
        "größe ändern",
        "groesse aendern",
        "breite höhe",
        "breite hoehe"
      ]
    },
    "multi": {
      "q": "Wofür ist der Mehrbildschirm-Modus?",
      "a": "Damit richten Sie mehrere separate Bildschirme auf derselben Wand ein, jeder mit eigener Spalten-/Zeilenanzahl und eigenem Typ.\n\nDer Inhalt wird als EIN Bild behandelt, das sich über die gesamte Wand erstreckt und auf die Bildschirme aufgeteilt wird – sie zeigen Teile desselben Bildes.",
      "keys": [
        "mehrbildschirm",
        "mehrere bildschirme",
        "multi screen",
        "multiscreen",
        "mehrere displays",
        "zwei bildschirme",
        "bildschirme kombinieren",
        "mehrfach"
      ]
    }
  },
  "fallback": {
    "offTopic": "Dazu liegen mir im Moment leider keine Informationen vor.\n\nIch kann Fragen zu LED-Bildschirmen, unseren Produkten und zur Bedienung dieses Konfigurators beantworten. Wie kann ich Ihnen sonst helfen?",
    "related": "Diese Frage kann ich hier nicht vollständig beantworten. Versuchen Sie es mit einer anderen Formulierung, oder fragen Sie uns einfach direkt:\n\n☎ +90 216 415 52 52\n📱 +90 532 451 99 00\n✉ info@masaustutasarim.com.tr"
  }
}
