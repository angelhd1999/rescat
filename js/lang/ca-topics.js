/* El penjat: topics and their words, one line for each length from 3 to 9 letters. */
const TOPICS = Object.fromEntries(Object.entries({
  'Animals': `
    gos gat ase bou cuc duc ant
    lleó llop porc mona ànec gall mico foca puça corb
    eriçó cabra colom falcó lloro tauró cranc dragó isard teixó tigre coala zebra hiena
    girafa guineu cargol pingüí balena abella camell mussol cavall conill ovella pardal gavina àguila estruç medusa gripau aranya cérvol cangur
    elefant tortuga formiga senglar granota gallina vedella oreneta cigonya flamenc calamar escorpí mosquit marieta llagost cabirol goril·la
    cocodril esquirol ratpenat llagosta llúdriga lleopard ximpanzé
    papallona libèl·lula escarabat hipopòtam`,
  'Cuina catalana': `
    all sal oli nap col rap mel xai
    flam fuet brou coca mató most peix
    xuixo arròs sípia faves llard neula
    suquet neules paella bolets recuit
    calçots allioli romesco trinxat torrons bunyols cigrons ratafia
    canelons fricandó samfaina empedrat espinacs mongetes borregos formatge rossejat
    escudella botifarra panellets ensaïmada rovellons orelletes`,
  'Fruites i verdures': `
    nap col all nou api
    meló pera poma figa raïm mora coco lima
    pinya caqui mango móres gerds kiwis bleda faves pomes peres
    cirera enciam plàtan pebrot prunes figues nespra codony nabius aranja papaia porros patata pèsols fonoll
    préssec maduixa síndria carxofa llimona magrana taronja alvocat bròquil moniato endívia xirivia
    carbassó espinacs albercoc tomàquet coliflor escarola cogombre carbassa julivert créixens
    pastanaga mandarina groselles remolatxa espàrrecs`,
  'Esports': `
    gol rem set joc arc
    surf judo golf polo salt vela
    rugbi pàdel dards cursa pista xarxa equip
    futbol hoquei tennis karate lluita marató trineu escacs billar
    bàsquet natació handbol esgrima triatló relleus beisbol petanca bitlles esquaix
    escalada ciclisme voleibol parapent
    atletisme patinatge waterpolo alpinisme equitació bàdminton`,
  'Pobles i ciutats': `
    Vic Alp Das Ger Pau
    Reus Olot Salt Rubí Roda Pals Tona
    Berga Valls Tremp Roses Palma Dénia
    Girona Lleida Sitges Mataró Ripoll Besalú Vielha Blanes Falset Xàtiva Gandia
    Manresa Tortosa Amposta Tàrrega Cervera Solsona Cardona Palamós Calella Gandesa Alacant Eivissa Morella
    Figueres Sabadell Terrassa Cadaqués Igualada Banyoles Badalona Cornellà Vilanova Calafell Cambrils Balaguer Perpinyà València Castelló
    Barcelona Tarragona Puigcerdà Martorell Montblanc Camprodon Ulldecona`,
  'A casa': `
    got pot pis bol gas
    llit sofà llum clau sala olla plat pica
    coixí plats gerra dutxa porta balcó gerro
    nevera cadira armari mirall paella catifa aixeta planxa lavabo butaca calaix endoll clauer timbre escala quadre
    llençol cortina ganivet matalàs cullera cassola tisores galleda fregall banyera làmpada bombeta telèfon tovalló
    escombra finestra cafetera batedora flassada rellotge terrassa persiana radiador xemeneia penjador paperera
    rentadora forquilla prestatge tovallola microones torradora aspirador televisor paraigüer ordinador`,
  'El cos': `
    cap nas ull peu cor dit pit
    coll boca dent braç sang pell cama
    colze pulmó melic ungla front cella galta llavi melsa fetge ronyó maluc natja cuixa tendó venes crani fèmur tíbia barba timpà
    genoll orella canell cabell geniva bufeta budell artell múscul ròtula bigoti retina esòfag
    turmell esquena estómac cervell llengua clatell aixella cintura barbeta queixal panxell palmell artèria columna omòplat pupil·la laringe
    espatlla parpella pestanya costella pàncrees vèrtebra
    mandíbula clavícula avantbraç`,
  'Natura': `
    sol mar riu neu roc cel foc
    vent llac flor bosc roca font illa cova duna
    volcà boira riera avenc illot badia delta roure molsa heura lliri pluja gebre onada marea sorra
    platja alzina estany desert xiprer plàtan romaní rosada huracà cometa fageda pineda
    cascada llampec congost eclipsi glacera olivera ginesta rosella corrent planeta galàxia
    muntanya tempesta marinada estrella farigola falguera orquídia
    serralada península aiguamoll castanyer pollancre margarida calamarsa`,
  'Música': `
    veu rap pop cor arc duo
    jazz rock nota lira gong arpa solo vals tuba
    violí cançó viola fagot orgue llaüt ritme negra acord tenor òpera
    tambor flauta gralla tenora trombó trompa compàs blanca semitò sonata
    acordió bateria concert melodia flabiol saxofon xilòfon ukulele altaveu corxera tornada estrofa soprano baríton
    guitarra clarinet trompeta timbales triangle maraques micròfon harmonia director sarsuela simfonia
    orquestra partitura violoncel platerets pandereta mandolina harmònica`,
  'Transports': `
    bus nau via vol rai iot
    tren taxi moto bici port
    camió metro carro veler canoa caiac
    trineu globus creuer llanxa tàndem
    tramvia autobús vaixell patinet tractor submarí autocar góndola piragua pesquer
    avioneta caravana tricicle monopatí planador parapent ascensor limusina
    bicicleta furgoneta funicular telefèric carruatge dirigible petrolier`,
  'Roba i complements': `
    fil xal tul lli vel
    roba bata bota seda llaç peto capa
    abric gorra boina botes anell
    camisa vestit jersei guants barret mitges calces pijama barnús agulla màniga texans anorac
    jaqueta armilla corbata corbatí bufanda mitjons sabates biquini cinturó tirants cartera polsera fermall caputxa butxaca xandall mocador diadema
    faldilla banyador davantal paraigua motxilla rellotge collaret
    samarreta pantalons americana sandàlies xancletes calçotets arracades gavardina`,
}).map(([topic, words]) => [topic, words.trim().split(/\s+/)]));
