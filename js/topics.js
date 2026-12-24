/*
 * Temes i paraules d'El penjat, amb l'ortografia correcta.
 * Mínim 5 lletres en total i màxim 12 per paraula (perquè càpiga en una línia).
 */
const TOPICS = Object.fromEntries(Object.entries({
  'Animals': 'elefant, girafa, cocodril, papallona, esquirol, tortuga, guineu, cargol, ratpenat, pingüí, formiga, balena, eriçó, senglar, abella, camell, mussol, granota',
  'Cuina catalana': 'pa amb tomàquet, escudella, botifarra, crema catalana, calçots, escalivada, panellets, allioli, canelons, romesco, coca de recapte, mel i mató, trinxat, suquet, fricandó, esqueixada',
  'Fruites i verdures': 'albergínia, carbassó, préssec, maduixa, síndria, pastanaga, carxofa, espinacs, llimona, magrana, cirera, albercoc, enciam, plàtan, pebrot, mandarina',
  'Oficis': 'fuster, forner, infermera, bombera, advocat, cuiner, mestra, perruquer, pagès, lampista, paleta, periodista, arquitecta, jardiner, cambrer, farmacèutica, dentista, electricista',
  'Esports': 'bàsquet, futbol, natació, escalada, ciclisme, gimnàstica, atletisme, handbol, hoquei, tennis, esgrima, rugbi, patinatge, waterpolo, voleibol, piragüisme',
  'Pobles i ciutats': 'Barcelona, Girona, Tarragona, Lleida, Figueres, Manresa, Sabadell, Terrassa, Sitges, Cadaqués, Igualada, Tortosa, Berga, Puigcerdà, Mataró, Banyoles',
  'A casa': 'nevera, coixí, cadira, armari, llençol, rentadora, escombra, mirall, finestra, cortina, paella, forquilla, ganivet, catifa, prestatge, tovallola, aixeta, matalàs',
  'El cos': 'genoll, orella, espatlla, turmell, esquena, canell, colze, estómac, pulmó, cervell, melic, parpella, ungla, llengua, clatell, aixella, cintura',
  'Festes i tradicions': 'castellers, sardana, correfoc, caga tió, Sant Jordi, gegants, capgrossos, Patum, diables, revetlla, Sant Joan, castanyada, cavalcada, Festa Major, havaneres, pessebre, Carnestoltes, pastorets',
  'Natura': 'muntanya, cascada, tempesta, arc de Sant Martí, volcà, llampec, boira, platja, riera, alzina, congost, eclipsi, marinada, tramuntana, glacera, estrella',
  'Música': 'guitarra, violí, tambor, orquestra, acordió, flauta, bateria, cançó, concert, clarinet, trompeta, melodia, partitura, gralla, tenora, flabiol, castanyoles',
  'Transports': 'bicicleta, avioneta, tramvia, furgoneta, helicòpter, autobús, vaixell, patinet, camió, motocicleta, ambulància, tractor, ferrocarril, submarí, funicular, telefèric',
}).map(([topic, words]) => [topic, words.split(', ')]));
