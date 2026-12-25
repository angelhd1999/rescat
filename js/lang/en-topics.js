/* El penjat: topics and their words, one line for each length from 3 to 9 letters. */
const TOPICS = Object.fromEntries(Object.entries({
  'Animals': `
    cat dog cow pig bat fox hen ant owl
    bear wolf lion duck frog goat seal deer
    snail whale camel horse sheep eagle stork shark squid otter tiger koala zebra hyena
    badger rabbit pigeon falcon parrot lizard spider
    giraffe penguin chicken swallow sparrow seagull ostrich lobster leopard gorilla
    elephant squirrel tortoise hedgehog flamingo scorpion mosquito ladybird kangaroo
    crocodile butterfly bumblebee jellyfish dragonfly blackbird`,
  'Food and drink': `
    pie egg ham tea jam nut
    soup cake rice milk beef plum
    bread pizza cream apple honey toast salad
    pickle potato muesli butter trifle scones
    mustard vinegar avocado lettuce spinach lentils yoghurt cheddar custard
    pancakes sandwich cinnamon cucumber broccoli mushroom porridge lemonade espresso smoothie
    chocolate spaghetti meatballs hamburger marmalade raspberry pineapple aubergine`,
  'Nature': `
    sea sky sun bay ice mud
    rain wind tree lake moon leaf wave
    cliff beach poppy daisy thyme maple marsh frost acorn roots
    forest desert meadow spring cavern valley willow clover nettle stream lagoon
    rainbow volcano glacier sunrise eclipse drizzle blossom
    mountain rosemary chestnut lavender footpath bluebell
    waterfall lightning sunflower snowflake hurricane`,
  'Around the house': `
    bed rug mug pan cup key
    lamp sofa door bath oven sink
    spoon towel broom sieve apron duvet
    teapot fridge carpet pillow mirror drawer bucket napkin ladder candle kettle
    blanket doormat toaster blender bathtub chimney cushion
    curtains wardrobe scissors doorbell armchair mattress saucepan
    microwave bookshelf corkscrew bannister`,
  'Body and health': `
    eye ear arm leg toe hip
    hand foot nose neck knee chin back
    ankle wrist elbow heart lungs brain liver cheek spine blood fever nurse scars thumb
    kidney throat muscle sneeze tickle bruise suntan sprain
    stomach eyelash eyebrow hiccups vaccine bandage plaster dentist surgeon allergy forearm jawbone nostril knuckle
    shoulder skeleton headache crutches pharmacy
    dizziness toothache`,
  'Jobs': `
    vet spy nun cop ref
    chef cook maid poet monk king
    baker judge pilot actor clown
    doctor lawyer waiter farmer sailor dancer tailor
    plumber butcher teacher builder painter chemist postman cobbler florist
    gardener shepherd mechanic sculptor musician jeweller magician
    carpenter architect scientist astronaut librarian lifeguard detective plasterer`,
  'Sports and games': `
    net bat gym ski tag box
    golf judo goal polo dive ball
    chess darts bingo rugby
    rowing boxing jigsaw
    cycling fencing archery marbles snooker bowling cricket referee penalty
    handball swimming canoeing marathon draughts dominoes
    athletics triathlon wrestling hopscotch crossword badminton`,
  'Travel': `
    bus car van cab map jet
    taxi ship road boat ride trip
    lorry canoe delay hotel ferry
    ticket runway tunnel
    bicycle tramway tractor compass airport customs harbour luggage landing
    suitcase backpack passport platform motorway campsite postcard
    aeroplane motorbike submarine ambulance excursion`,
  'Cities and countries': `
    Rio Goa Fez Ulm
    Rome Cuba Peru Iran Oslo Lima York Bath
    Paris Egypt China Spain Italy Japan
    London Oxford Dublin Berlin Lisbon Venice Athens Vienna Prague Sydney Canada Greece Turkey Norway Sweden Poland
    Cardiff Belfast Bristol Chicago Toronto Ireland Germany Morocco Finland Denmark Iceland
    Brighton Istanbul Scotland Portugal
    Edinburgh Liverpool Newcastle Cambridge Barcelona Amsterdam Stockholm Melbourne Australia Argentina`,
  'Clothes': `
    hat cap tie bra bow
    coat shoe sock belt vest robe
    scarf socks skirt dress shirt jeans beret
    jacket gloves blouse jumper hoodie bikini tights brooch pocket braces
    sandals necktie pyjamas buttons uniform handbag mittens
    trousers overcoat slippers swimsuit raincoat trainers earrings necklace bracelet cardigan umbrella
    waistcoat tracksuit dungarees shoelaces`,
}).map(([topic, words]) => [topic, words.trim().split(/\s+/)]));
