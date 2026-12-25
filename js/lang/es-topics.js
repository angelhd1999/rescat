/* El penjat: topics and their words, one line for each length from 3 to 9 letters. */
const TOPICS = Object.fromEntries(Object.entries({
  'Animales': `
    oso pez ave boa res
    gato lobo león mono pato vaca toro rana foca puma topo
    zorro erizo abeja oveja cabra araña tigre
    jirafa jabalí conejo paloma águila halcón medusa ciervo nutria
    ardilla tortuga caracol hormiga ballena camello caballo gallina ternera gorrión gaviota cigüeña tiburón calamar canguro
    elefante mariposa pingüino flamenco avestruz cangrejo langosta mosquito libélula leopardo
    cocodrilo lagartija escorpión mariquita chimpancé`,
  'Cocina': `
    sal ajo pan col uva
    sopa flan olla vino miel atún pavo nata puré
    migas pisto arroz queso caldo salsa huevo
    paella fabada turrón tomate pepino
    churros chorizo bacalao cebolla lenteja
    gazpacho lentejas empanada morcilla torrijas natillas menestra buñuelos pestiños garbanzo
    croquetas salmorejo garbanzos pimientos calamares ajoblanco aceitunas espinacas caldereta escabeche mermelada`,
  'Naturaleza': `
    sol mar río luz ola
    luna lago flor rosa isla pino roca nube hoja rayo
    playa cueva valle olivo musgo
    bosque volcán romero encina trébol ortiga arroyo laguna niebla raíces
    montaña cascada glaciar pradera eclipse girasol amapola tomillo castaño helecho pantano granizo semilla corteza lavanda nenúfar sendero
    arcoíris desierto tormenta amanecer escarcha almendro
    relámpago manantial terremoto margarita eucalipto hojarasca`,
  'En casa': `
    luz gas bol wok
    sofá cama mesa sala vaso taza olla baño piso
    horno manta jabón cajón grifo
    sartén nevera sábana espejo toalla escoba timbre percha mantel bañera butaca
    cuchara tenedor cortina cepillo lámpara armario fregona plancha tijeras enchufe felpudo llavero florero colador colchón
    cuchillo lavadora alfombra almohada bombilla persiana batidora delantal mecedora
    tostadora abrelatas televisor aspirador recibidor cubiertos`,
  'Cuerpo y salud': `
    pie ojo tos sed voz uña
    mano cara boca codo dedo piel ceja nuca pelo
    riñón talón venda mareo
    cabeza hombro muñeca hígado huesos sangre fiebre vacuna jarabe tirita receta pulgar
    rodilla tobillo espalda corazón cerebro pestaña mejilla ombligo columna músculo bostezo alergia moratón meñique
    pulmones estómago garganta barbilla costilla agujetas dentista cirujano picadura cicatriz
    resfriado estornudo enfermera antebrazo mandíbula bronceado`,
  'Deportes y juegos': `
    gol red set rey oca mus
    golf judo dado polo meta surf vela remo
    boxeo comba bolos bingo
    dominó peonza cometa dardos billar brisca empate
    esgrima maratón ajedrez parchís rayuela canicas petanca árbitro penalti
    natación ciclismo gimnasia escalada patinaje voleibol triatlón futbolín portería prórroga
    balonmano atletismo waterpolo escondite delantero vestuario`,
  'Viajes y transporte': `
    bus vía ida mar
    taxi moto tren nave ruta mapa bici yate
    avión canoa andén peaje hotel
    camión maleta aduana puerto escala
    autobús tranvía crucero tractor mochila billete brújula rotonda retraso camping volante
    estación semáforo equipaje embarque albergue cinturón
    bicicleta submarino furgoneta monopatín funicular pasaporte autopista excursión matrícula`,
  'Ciudades y países': `
    Fez Vic Goa Pau Ulm
    Roma Cuba Perú Lugo León Lima Oslo Vigo Jaén
    Japón París Cádiz Soria China Ávila
    Madrid Toledo Málaga Bilbao Italia Grecia Egipto Suecia México Bogotá Canadá
    Sevilla Granada Córdoba Francia Turquía Noruega Polonia Irlanda Uruguay Ecuador Bolivia Londres
    Valencia Zaragoza Pamplona Mallorca Tenerife Portugal Alemania Islandia Colombia Paraguay
    Barcelona Salamanca Santander Tarragona Marruecos Finlandia Dinamarca Argentina Venezuela Australia`,
}).map(([topic, words]) => [topic, words.trim().split(/\s+/)]));
