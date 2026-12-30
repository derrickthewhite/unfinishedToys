var mazeSeed = "";
var dialogueState = { met: {}, accompanied: {}, variant: {}, used: {}, pending: null };
var everMet = {};

var FEAT_ITEM = {
  "Hole": "Rope",
  "Fire": "Bucket",
  "Tangled Roots": "Axe",
  "High Cliff": "Rope",
  "Mysterious Lock": "Key",
  "Glowing Runes": "Ancient Tome",
  "Enchanted Mirror": "Ancient Tome"
};

var LINES = {
  Dog: {
    first: "*The dog lifts its head as if you stepped out of a dream. It sniffs the air, then your hands, and waits to see what you are.*",
    greet: [
      "Woof! Woof! Woof!",
      "*The dog sees you. The tail hits the floor once. It stays down, and it keeps watching your hands*",
      "*The Dog sniffs your feet and then looks up at you with a curious expression*"
    ],
    again: {
      "Meat Scraps": [
        "*The dog sniffs both your hands, finds no meat, and lies back down*",
        "*Its nose goes to your pockets. Nothing. The tail stops*",
        "*You came back empty. The dog puts its head on its paws and watches the door*"
      ],
      "Whistle": [
        "*The dog's ears come up. You make no sound. The ears go down*",
        "*It waits for a whistle that doesn't come, then scratches and looks away*",
        "*A tilt of the head. Silence. The dog stays where it is*"
      ],
      "Rope": [
        "*The dog looks for a rope, doesn't find one, and will not get up*",
        "*It mouths the air and huffs. No rope. It sits*",
        "*You have nothing to lead it with. The dog lets you walk on*"
      ]
    },
    accept: {
      "Meat Scraps": [
        "*The scraps come out and the dog is up, tail hitting your knee*",
        "*It eats once, then presses against your leg, ready*",
        "*Meat in your hand. The dog is already at the door, looking back*"
      ],
      "Whistle": [
        "*You whistle. The dog comes, whole body wagging*",
        "*One note and it is at your knee, waiting for another*",
        "*The dog answers the whistle with a bark and falls in beside you*"
      ],
      "Rope": [
        "*You tie the rope around the dog's neck and then tie the other end to your belt*",
        "*The dog is unruly, but a simple leash helps keep from wandering off*",
        "*You catch the dog, and lead it with the rope*"
      ]
    },
    ground: {
      "Key": "*The dog noses the key, can't eat it, and loses interest*",
      "Bucket": "*It walks around the bucket, looks in, and finds it empty*",
      "Rope": "*The dog sees the rope and takes one end in its teeth*",
      "Meat Scraps": "*The dog is on the scraps before you've finished looking at them*",
      "Axe": "*It sniffs the axe, flinches at the edge, and keeps its distance*",
      "Sword": "*The dog will not step on the sword. It goes around*",
      "Ancient Tome": "*A sniff of the book. A sneeze. The dog backs off*",
      "staff": "*The dog gnaws the end of the staff, then thinks better of it*",
      "Lantern": "*It stares at the lantern and will not look away from the light*",
      "Diamond Necklace": "*The shine gets a sniff. Not food. The dog moves on*",
      "Berries": "*The dog licks a berry, makes a face, and leaves the rest*",
      "Whistle": "*The whistle on the ground. The dog's ears are up, waiting for it to sing*",
      "Gold": "*It paws the gold once, hears the clink, and startles itself*",
      "Tools": "*The dog sticks its nose in the tools, sneezes at the dust, and withdraws*"
    },
    cant: {
      plain: "*The dog gets close enough to smell it, then sits and will not go nearer*",
      "Thorn Patch": {
        "Crow": "*The dog runs in and out and in, and out again. It seems confused.*"
      },
      "Fog of Darkness": {
        "Fairy": "*The dog sniffs the dark and whines. you'll have to find someone else to lead you through this one*"
      },
      "Hairy Ogre": {
        "Hero": "*The dog barks, but the ogre swings it club and he has to run*",
        "Carpenter": "*The dog circles the ogre, but the big monster doesn't budge*"
      },
      "Waterfall": {
        "Crow": "*The looks up high on the cliff: the passage is out of reach for him*",
        "Carpenter": "*The dog wines at the torrent of falling water amdist the slippery rocks*"
      }
    },
    feats: {
      "Hole": "*You tie the rope around your furry friend and lower them slowly down the hole*",
      "Fire": "*The dog barks, satified as the fire is extinguished*",
      "Tangled Roots": "*The dog does his best to help dig, but you do all work*",
      "High Cliff": "*You climb the rope. The dog scrabbles after you and has to be hauled up the last of the rock*",
      "Mysterious Lock": "*The key turns. The dog shoves its nose at the lock and waits for the door*",
      "Glowing Runes": "*The glow dies when you open the book. The dog shakes itself and follows*",
      "Enchanted Mirror": "*You hold the book to the glass. The dog will not look in it, and goes through at your heel*"
    },
    overcome: {
      "Thorn Patch": [
        "*Your four legged companion bounds into the thorns, somehow finding a path through.",
        "*The dog snuffles here and there, and then goes through right through the thorns.",
        "*The dog goes in, comes back out, and bounds back in, encouring you to follow."
      ],
      "Fog of Darkness": [
        "*You hold tight onto the dog, and he leads you through*",
        "*The Stray Barks a few times at the darkness, then puts its nose down and you follow*",
        "*The fog is thick, but the dog leads you through with ease.*"
      ],
      "Hairy Ogre": [
        "*The dog runs barking at the ogre until the big one steps aside*",
        "*The Ogre chases the dog, swinging it club, and the portal is open... the animal will catch up soon enough*",
        "*Barking, circling, the dog will not quit. The ogre moves*"
      ],
      "Waterfall": [
        "*The dog goes strait hrough the water and shakes on the other side*",
        "*The stray finds a low gap in the fall and runs right through*",
        "*You follow a soaked dog through the waterfall, and there is The portal*"
      ]
    },
    near: {
      "Dragon": "*The dog backs away from the dragon. This fight is beyond him*",
      "Fire": "*The dog barks at the flames, then whines and sits*",
      "Mysterious Lock": "*It sniffs all around the lock, and looks at you with a puzzled expression*",
      "Glowing Runes": "*The light makes the dog sneeze and sit. Wizard, Fairy, Scholar, or the Ancient Tome*"
    },
    left: {
      "Meat Scraps": "*You set the scraps down. The dog stays with them*",
      "Whistle": "*The whistle stays in the room. The dog stays too, listening*",
      "Rope": "*You drop the rope. The dog lies down beside it*"
    },
    master: "*The dog runs in circles around you, barking happily. You've found the gate to the next stage!*",
    scatter: "*The dog spins, barking at the light, and the bark finishes in another room*"
  },
  Fairy: {
    first: "A new human! Right out of nowhere. Let me look at you. Tall, yes. Lost, yes. Those boots, no. I am a fairy, and you have found the worst possible place to need help.",
    greet: [
      "Oh! A Human! Let me circle you. You look tall. You look pretty. Except your boots. Your boots are dumb.",
      "Hello hello hello. you need help. But what kind? Where things are? Where to go? What to wear? yes, you need help.",
      "I have not seen you before! Are you Brave? Strong? Well-Fed? Curious? Lost? Unlucky? Stupid?"
    ],
    again: {
      "Lantern": [
        "Do you see any stars? No? That's becuase there are none. look! I miss the stars. have you found any?",
        "*She is flying loop-de-loops around you, and ignoring anything you say*",
		"Do you have fire? I like fire. Its so bright and warm and cozy. You should bring it."
      ],
      "Diamond Necklace": [
        "You really do lack taste. and fashion. is there fashion here? tell me, what is fashion?.",
        "The Princess brought a diamond necklace. Its suppose to be valuable. it sooo pretty. But the maze doesn't like her having it. So I find it and I wear it. Or sit on it. Its too big for me.",
        "I like shiny things. Do you like shiny things? I think you do. You should bring me some."
      ],
      "Berries": [
        "I'm hungry. I'm really hungry. I'm so hungry I could eat a horse. But I'm not going to. I'm a lady. And a fairy. And a lady fairy. And a lady fairy that doesn't eat horses. or rabbits",
        "*She lands on your shoulder and starts to nibble on your ear*.",
        "I would come for something sweet. You smell like walking."
      ],
      "Key": [
        "There's fairy magic, and they're human magic. No, not the wizard. That's fairy magic. The key! a magical item that opens things just because it has a strange shape! that's magic. You know its magic. You bring your magic, and I'll bring mine.",
        "Do you feel curious today? I feel curious today. there's so much out there. If only we can open it up.",
        "There's a lock. A great big annoying lock. I need to open it. But I don' have the key. but you can get the key. get the key, get the key!"
      ],
      "Ancient Tome": [
        "I don't want to! you can't make me. Unless you have that book. Don't use the book! I'm being lazy on purpose. You can wait.",
        "Have you seen the book? Its a big book with pages and pages of writing on them. Some of them are about me. Its very old and very important. That means I'm important.",
        "That sounds like work. Tell you what, if you catch me I'll help. But only if you catch me. tee-hee! No cheating!"
      ]
    },
    accept: {
      "Lantern": [
        "A baby star! so pretty. I like it. I miss the stars. Did I tell you I miss the stars. No fairy is happy without stars.",
        "You brought a flame. I moving flame! I attach myself to it. You may come along.",
        "Lantern-light, oh so bright, lovely as can be! Latern light oh so bright, I will follow thee."
      ],
      "Diamond Necklace": [
        "The diamond! I have decided to be delighted and the decision is fast. you have fashion and taste now. Except for the way you dress.",
        "Shine at your throat. I will orbit it. I'm orbiting now! Try to deserve the orbit.",
        "Princess Kira's necklace! so pretty, so shiny, so necklace. I like! I like! let me sit on it!"
      ],
      "Berries": [
        "Berrries! Berries Berries Berries! don't look, I'm eating! its rude to look. I'm coming with you until their gone.",
        "Food! I'm so hungry. Much better than horses. I come with you now.",
        "You brought fruit. I forgive the boots. for now. Let's go."
      ],
      "Key": [
        "A key! Tiny, important, mine to follow. its magic you know. Human magic.",
        "A key! we can go anywhere! no doors will stop us! let me see, let me see! yes of course I will come, yes of course!",
        "Mine! the key is mine! carry it for me! its too big!"
      ],
      "Ancient Tome": [
        "The book! the big scary old book with the spells and the traps and the magic and the spells! don't cast them on me, I'm coming!",
        "Oh no! not the book! you're not going to chase me, you're just going to cast a boring spell to catch me. Fine, fine, I'm coming. Boring pants!",
        "You're using Yunarius's book! that's cheating! no fair! Ok, I give up, I give up! just don't cast any spells on me!"
      ]
    },
    ground: {
      "Key": "A key! a peice of human magic. pick it up! pick it up!",
      "Bucket": "A bucket, abandoned. It could have been a hat. It is a bucket. I have notes.",
      "Rope": "Rope, coiled like it gave up. I could wear it. I won't. You should. it won't make you look any worse",
      "Meat Scraps": "Yuck! meat! why don't people just chew their food properly? If you have to cook it, you shouldn't eat it.",
      "Axe": "Look, its a tree-killer! a big heavy tree-killer just waiting for someone to kill a tree with it. are we killing a tree today?",
      "Sword": "Look, its a sword! a big heavy sword just waiting for someone to kill a dragon with it. are we killing a dragon today?",
      "Ancient Tome": "Its the wretched tome of Yunarius Taramax! kick it! I hate that book. And that wizard! this is all his fault. kick it again!",
      "staff": "Renard lost his staff. Oh this is funny. we should take it and hide it right behind him. He'll complain and and complain and then I'll insult him and he'll scowl at me and see the staff behind him the whole time.",
      "Lantern": "The lantern! On the floor! The light is embarrassed and so am I, for whoever left it. Take it! Take it!",
      "Diamond Necklace": "Kira's necklace! ooooo! I found it first, its mine, its mine now! put it on so I can sit on it!",
      "Berries": "Berries! yummy! berries are good. I already ate one. In my mind. but I want more.",
      "Whistle": "A whistle! a magical item that makes sound just because it has a hole in it! its magic you know. Human magic.",
      "Gold": "Money! Shiny Money! you should wear it. It goes in your ears, right?",
      "Tools": "What are those? They look like human magic. What are they for? Can you make a door with them?"
    },
    cant: {
      plain: "{obstacle}. Not even a little bit my business. I have other businesses. They are louder.",
      "Pond": {
        "Wizard": "Not my pond. stubborn grumpy pond. Stubborn Soggy Grumpy Pond. Go ask Wizard Renard.",
        "Scholar": "Oh! I remember this! you have to jump--- you have to circle--- you have to --- you have to ask someone else.",
        "Castaway": "Not this pond. Boring pond. No magic. Just water. Soggy and wet and damp and moist."
      },
      "Fog of Darkness": {
        "Dog": "Dark. Dark Dark Dark. Too Dark. Too Dark for my light. I can't see. Find someone who doesn't need to see."
      },
      "Glowing Runes": {
        "Wizard": "Not Fairy Runes. Wizard Runes. Mean nasty wizard runes. Ugly and stupid. Go ask someone ugly and stupid.",
        "Ancient Tome": "Not these. I know fairy runes, and these are the book's, all tight little letters that think they're clever. Yunarius again. You'll have to bring the tome. Don't open it next to me if you can help it.",
        "Scholar": "I don't know. Not my runes. Not my problem. Find someone who knows them. They open runes on portal."
      },
      "Enchanted Mirror": {
        "Wizard": "So lovely, so bright. But not a good mirror. Grumpy Wizard mirror. Go get Wizard help.",
        "Scholar": "Fancy mirror thinks its smarter than me. Well its ugly. an has bad taste. and dresses poorly.",
        "Ancient Tome": "I saw this! I saw this! I saw it... I forget.",
        "Crow": "Simple mirror. Too simple for me. I only open elegant mirrors. good bye mirror."
      },
      "Ghost": {
        "Scholar": "Stupid Ghost. Wants to talk. Go away ghost. I am fairy! I chase you away. Ghost not chase away. Ghost stay and mope. Blah blah blah."
      }
    },
    feats: {
      "Hole": "I went down already. Then I came back up, because you were still on the rope and I thought you'd gotten stuck, and you hadn't, you were just slow. Nothing to eat at the bottom. I checked.",
      "Fire": "Bucket! You drowned the fire like it had been rude to you. It had. I like.",
      "Tangled Roots": "Swing! Kill Tree! Kill Roots! Don't miss! Don't let the tree fight back. It big and strong!",
      "High Cliff": "Come up cliff. I'm waiting. Human so slow. Rope so slow.",
      "Mysterious Lock": "The key! the key the key! Human magic. Turn the lock! its like magic. Now you cannot open, now you can! show me show me!",
      "Glowing Runes": "Book Runes. That one is tricky. That on is rude. That one means Wizard think he smart..",
      "Enchanted Mirror": "Oh right! that's how that one works. I remember, I remember!"
    },
    overcome: {
      "Pond": [
        "Open up pond! Behave! Yes, open so wide that humans can walk. Is polite pond. not rude pond. not like you",
        "Pond open now. Walk into pond. Don't worry about boots. they already ugly",
        "Sorry Fish. Coming through. Wait, wait. Not your turn. First humans, then fish. Hurry up, you rude to fish."
      ],
      "Fog of Darkness": [
        "Stay close. I see little. and then little more. and then you see me, and then we see portal, and then we go through.",
        "Darkness spell is rude. I tell it to be polite. then It be polite, but just for me.",
        "I am little star in sky. Follow the star. Follow me!"
      ],
      "Glowing Runes": [
        "Runes! I know this one, and that one, and the one that thinks it's clever. Open.",
        "too many circles. I fly this way, and that way, and over there, and then it confused. See, its confused. Open!",
        "Fairy Runes. Good Fairy Runes. Speak to me Runes. Be very very polite. please please let us in."
      ],
      "Enchanted Mirror": [
        "Mirror is fun. I see me. I see me flying! I see me diving. I see you standing. Stop standing. Standing boring. Now go through mirror. Is ready",
        "Shiny! so shiny is not shiny. Oh shiny, let me through. and my big ugly friends. They love you too",
        "This mirror needs dance. I show you. Not matter if you look dumb. You already look dumb. now dance!"
      ],
      "Ghost": [
        "Big Bad Ghost scared of little good fairy. Boo! We can cross now.",
        "I fight ghost. Ghost not like fairy. Ghost run. I win! you win too. because I win.",
        "Ghost not fight fairy. Ghost run from fairy. Fairy chase ghost up and down and up and down. then go home."
      ]
    },
    near: {
      "Dragon": "Dragon! Big Dragon! Big Dragon wants to eat us! stay away! stay away!",
      "Thorn Patch": "You can't just fly over? You big and dumb. and have no taste.",
      "Hole": "Just fly down the hole. No wings? silly humans. need wings. or rope. but wings better.",
      "High Cliff": "Up there! I could fly and abandon you, which is tempting and useless.",
      "Hairy Ogre": "I'm not going near that. Look at the hair. Look at the club. Miles likes things with clubs, he has stories about them. I don't have a story and I don't want one.",
      "Waterfall": "Falling water! So Pretty. But so Wet."
    },
    left: {
      "Lantern": "Don't put star down. I love star. I stay with star. good star, I take care of you.",
      "Diamond Necklace": "Necklace! So shiny! I watch Necklace. Kira no take necklace back. Necklace mind now.",
      "Berries": "I still hungry! I stay with food. You come back. I eat. you work. Go.",
      "Key": "You drop key. I like key. I keep key safe.",
      "Ancient Tome": "I am free! No book! No spells! No Work! Yay! I Play!"
    },
    master: "The Gate! The big Gate that goes next! I found it! yay for me! and you found it too. yay for you!",
    scatter: "Wait wait wait, I was circling! You can't scatter a circle! ...I'm over there now. Come find the circle!"
  },
  Crow: {
    first: "Hello. You are new. I have been watching the doors. They moved you here.",
    greet: [
      "Hello.",
      "*The crow hops twice closer and says hello again*",
      "*It lands a few paces off, head cocked, waiting to see what you will do*"
    ],
    again: {
      "Berries": [
        "*The crow looks in your hand, sees nothing of interest, and stays on its stone*",
        "*It pecks the ground, glances at you, and does not come*",
        "*The crow is preening itself*"
      ],
      "Meat Scraps": [
        "*The crow eyes you for scraps, smells none, and hops away*",
        "*It opens its beak, shuts it, and waits.*",
        "*A hopeful hop. Nothing to eat. It settles back down*"
      ],
      "Diamond Necklace": [
        "*The crow flies around your head, and inspects your gear, but finds nothing worthy of further interest*",
        "*It tilts its head, for something, and does not find it*",
        "*The Crow caws at you from its perch*"
      ]
    },
    accept: {
      "Berries": [
        "*You hold out the berries. The crow takes one and flutters to your shoulder*",
        "*It eats, wipes its beak on your sleeve, and comes along*",
        "*You offer it berries. The crow follows a few paces off, waiting for another*"
      ],
      "Meat Scraps": [
        "*The crow tears at the scraps and then hops after you, still swallowing*",
        "*It claims a shred of meat and follows so you cannot change your mind*",
        "*Meat. The crow comes. It stays a little behind, in case there is more*"
      ],
      "Diamond Necklace": [
        "*The crow sees the necklace and will not look at anything else. It follows the necklace*",
        "*It lands, pecks once at the bright stone, and then keeps pace with you*",
        "*The diamond at your collar. The crow flies from perch to perch alongside*"
      ]
    },
    ground: {
      "Key": "*The crow pecks the key, and hops back*",
      "Bucket": "*It lands on a bucket's rim, looks in, and finds nothing worth stealing*",
      "Rope": "*The crow tugs the rope once, can't carry it, and leaves it*",
      "Meat Scraps": "*The crow is in the scraps, tearing, before you take a step*",
      "Axe": "*It sidesteps the axe. The edge is not for beaks*",
      "Sword": "*The crow walks the length of the sword and stands on the hilt*",
      "Ancient Tome": "*A peck at the cover. Too heavy.*",
      "staff": "*It perches on the staff, decides the perch is bad, and flutters off*",
      "Lantern": "*The crow stares into the lantern and will not blink*",
      "Diamond Necklace": "*The necklace on the ground. The crow's whole attention is the stone*",
      "Berries": "*It takes one berry, then another, and guards the rest*",
      "Whistle": "*The crow pecks the whistle. A thin note. It startles itself*",
      "Gold": "*It picks at the gold, can't lift it, and stays anyway*",
      "Tools": "*The crow sorts the tools with its beak and keeps nothing*"
    },
    cant: {
      plain: "*The crow flies at it once, bounces off the idea, and lands again*",
      "Thorn Patch": {
        "Dog": "*The crow hops at the thorns and won't go under. You'll need a different guide"
      },
      "Enchanted Mirror": {
        "Fairy": "*The crow pecks the glass and nothing happens.*",
        "Wizard": "*The crow taps the mirror and stays outside.*",
        "Scholar": "*The crow looks in and the glass stays glass. *",
        "Ancient Tome": "*The crow hops all around the mirror, and then flies back to you. The mirror doesn't open *"
      },
      "Waterfall": {
        "Dog": "*The water is too heavy for the bird. Perhaps a more robust creature is needed.*",
        "Carpenter": "*The crow shows you a portal behind the waterfall, but you can't reach it*"
      }
    },
    feats: {
      "Hole": "*You climb down the rope. The crow hops from ledge to ledge and beats you to the bottom*",
      "Fire": "*The fire goes out under the bucket. The crow lands where the heat was*",
      "Tangled Roots": "*You cut a gap. The crow slips through it without touching a root*",
      "High Cliff": "*You climb the rope. The crow is already at the top, waiting*",
      "Mysterious Lock": "*The key turns in the lock. The crow is through before you are*",
      "Glowing Runes": "*You open the book on the glow. The crow hops the dead circle*",
      "Enchanted Mirror": "*The book touches the glass. The crow flies through and does not look back*"
    },
    overcome: {
      "Thorn Patch": [
        "*The crow hops a path under the thorns, low and quick*",
        "*Stickers catch nothing. It is through, and it looks back*",
        "*In and out once, to show you, then in again*"
      ],
      "Enchanted Mirror": [
        "*The crow pecks the glass. The glass becomes a door*",
        "*It sees itself, startles, and the way opens*",
        "*A hop, a bright blink, and the crow is on the other side*"
      ],
      "Waterfall": [
        "*The crow flies through the spray and shakes on the far stones*",
        "*It finds the gap behind the water and waits there*",
        "*Over the fall, then through it. The crow is wet and pleased*"
      ]
    },
    near: {
      "Fog of Darkness": "*The crow flies into the dark and comes straight back out, lands, and caws at the darkness.*",
      "Fire": "*The bird soars over the flames, then flies back to you.*",
      "Dragon": "*The crow takes two hops toward the dragon, then a run of hops back, until it is standing on your boot*",
      "Pond": "*It hops the edge of the pond and takes a drink, then looks at the portals sparkeling at the bottom*"
    },
    left: {
      "Berries": "*You set the berries down. The crow stays to finish them*",
      "Meat Scraps": "*The scraps stay. So does the crow, still eating*",
      "Diamond Necklace": "*You leave the shine. The crow will not leave it*"
    },
    master: "*The crow lands on the gold ring, pecks it once, and says hello to the end of the maze*",
    scatter: "*The crow lifts off the ring. One wing clips the light, and the bird is gone through a different door*"
  },
  Wizard: {
    first: "Ah. Another soul dropped into Yunarius's maze. I am Renard the Rambler. The portals brought you, as they brought the rest of us. Try not to lose anything important. The maze is fond of that trick.",
    greet: [
		"So the maze has swallowed another wanderer. Fear not, we can live here. I'm not so sure about getting out again.",
		"Twelve, Thirteen, Seventeen, Fish, Rabbit, Fowl... Don't mind me, I'm working on something.",
		"Hello. I'm Renard the Rambler. I'm sure we'll have all too much time to get to know each other."
   	  ],
    again: {
      "Ancient Tome": [
        "Its no use. I need the book. Where did that book go?",
        "What was that spell again? I can't remember. Tinaneus Tetunius ...",
        "We're stuck without the tome of Yunarius Taramax. We're also stuck with it, but it will get us through the maze at least"
      ],
      "staff": [
        "I lost my staff on the last shuffle of the portals. You haven't seen it, have you?",
        "Kicked out of the Academy, Cast into an endless maze of pocket dimensions, and now Bereft of my staff. Its just too much.",
        "Bring the staff. The maze is already a long joke. I won't add barefoot dignity to it."
      ],
      "Gold": [
        "Yes, I could help. But can you pay me for my expertise?",
        "Oh, I'm too busy right now. .",
        "Gold, or a better reason. I have inspected you. The reason is absent."
      ]
    },
    accept: {
      "Ancient Tome": [
        "The Illustrious Tome of Yunarius Taramax. That's the book. Our one hope of getting out of here",
        "There is is. The curse that keeps me moving. Let me check the index and we'll be off.",
        "And now I've got work to do. You do know this only has a small chance of working?"
      ],
      "staff": [
        "My staff. My source of power, my weakness, and my badge of office. I am ready to fail with dignity. Lead on..",
        "Pull me up, and I'll take that staff. You don't know what you're doing with it.",
        "And my power returns. I can get us into more trouble now. Are you sure you want to give that to me?."
      ],
      "Gold": [
        "Money. The things I'll do for a little gold..",
        "You hired yourself a wizard. for all the good it will do you.",
        "Its strange. Money shouldn't mean anything anymore. But it does, somehow. Old habits die hard."
      ]
    },
    ground: {
      "Key": "There's a key on the gound, tempting us further into the maze. or further out of it.",
      "Bucket": "You should carry the bucket, its too heavy for me.",
      "Rope": "Is that a rope? how ominous.",
      "Meat Scraps": "Something died over there. The carcas might be useful. might",
      "Axe": "An axe. That's Liam's. He gets upset if the edge sits on the stone, something about the stone. I'm not carrying it. I already lose the staff often enough.",
      "Sword": "A sword, as if a sword can cut through dimensions.",
      "Ancient Tome": "Its the Tome of Yunarius! Pick it up, pick it up!",
      "staff": "There's my staff! Go get it for me. stop lazing about like an idiot.",
      "Lantern": "A lantern. Wickity Recalitat, semity vineritat.... no, no, I can't remember the light spell, go ahead and pick it up.",
      "Diamond Necklace": "There's a pretty piece of jewelry. Abanonded and lost, just like the rest of us",
      "Berries": "Ahh, something worth having in this place. Food!.",
      "Whistle": "Is that a whistle? please don't blow it, I'm trying to think.",
      "Gold": "That's money over there. The bane of fools and wise men alike.",
      "Tools": "That is a big bag of tools. I don't know if we can carry all that."
    },
    cant: {
      plain: "{obstacle}. Yet another torment to keep us occupied.",
      "Pond": {
        "Fairy": "Oh, this is a Fairy pond. Of course. I'm not messing with this.",
        "Scholar": "What on earth? Oh bother, its one of those. Get Proxis if you can.",
        "Castaway": "This isn't a mystic pool. Its just an oversized dirty puddle. I can't work with this."
      },
      "Dragon": {
        "Hero": "*There is a quick exchanges of elemental magic and fire, and the wizard scowls and comes back. The dragon is not impressed.*",
        "Princess": "*The Wizard stretches out his staff, and the dragon roars and breathes a gout of flame. The wizard is sheilded, but the flame pushes him steadily back.*"
      },
      "Glowing Runes": {
        "Ancient Tome": "The tanget of Ribyule... or was that Rubyin? I need the book.",
        "Scholar": "This is not magic, this is a riddle. You want the professor, not me.",
        "Fairy": "Fairy magic. intent on some ridiculous joke, I'm sure. you don't want to go though that portal."
      },
      "Enchanted Mirror": {
        "Fairy": "Nothing gives the fae more mirth than my pain. I can't open this one",
        "Scholar": "The third stanza of the cant of ridicule and courage? I don't know that one. Proxis might.",
        "Ancient Tome": "Tiriboncus Tribanculus...  Of course I forgot. do you have Yunarius's tome?",
        "Crow": "I can't figure out the trick on this one. I swear its something simple."
      }
    },
    feats: {
      "Hole": "Down into the hole. I hope you know what you're doing.",
      "Fire": "Careful! you got me wet!",
      "Tangled Roots": "If you think its worth all the effort to cut through...",
      "High Cliff": "Oh my back. Are you sure we have to climb that cliff?",
      "Mysterious Lock": "Ahh, That's what the key goes to. Yunarius, your brains are scrambled.",
      "Glowing Runes": "Open to chapter seven, the one with the diagrams. Yes, there it is. trace the circle like it says.",
      "Enchanted Mirror": "Its all in the book. Don't bother me about it."
    },
    overcome: {
      "Pond": [
        "Aqaritum Paritis Recurritum. And we won't even have to get wet.",
        "The spell will let you hold your breath for three minutes. Yes, its, unpleasant, what part of this did you think would be nice?",
        "Forgus Yeptium Salirasius Petor! Hold your breath and jump!"
      ],
      "Dragon": [
        "Ifrigas Valoret! Back, Beast of Flame! I have bested you, and you best be gone!",
        "A Dragon, eh. I've had enough of dragons in this maze, but what's one more?.",
        "Did he singe anything? that one was closer than I wanted it to be. One of these days he'll get the better of me and then we'll all be sorry."
      ],
      "Glowing Runes": [
        "Yes, Yes, I remember that part. But what's over here...",
        "Ah yes, this is simple. But it won't get us out, just deeper in. There you go, lead on!",
        "I think the maze just insulted me. Either that or its part of the puzzle."
      ],
      "Enchanted Mirror": [
        "Left, then the second mark, and don't meet your own eyes or it starts talking. I missed the mark. It's open anyway. Yunarius writes these for people who enjoy instructions.",
        "With this one, all you have to do is avoid looking at yourself.",
        "Begone, Liar! you are left handed and that is a door, not a mirror! ... Nevermind, I was just talking to myself. the portal is open"
      ]
    },
    near: {
      "Fire": "I can't put that out. you'll need to put in some work.",
      "Hole": "And of course they put it down a hole. What is the maze if not a cause for endless toil.",
      "High Cliff": "I wouldn't want to climb that even if we had a way to do so.",
      "Tangled Roots": "And of course a bunch of roots are blocking the way. Someone will have to cut them. Someone who is not me.",
      "Mysterious Lock": "While you're running around trying to motivate the rest of us, you'll want to keep your eye out of a key... Or I suppose you can give up",
      "Waterfall": "There's a portal behind that waterfall. Somewhere. Somehow you'll talk me into getting wet, I'm sure.",
      "Thorn Patch": "Ouch! what a metaphor for life. a bed of thorns!",
      "Hairy Ogre": "Careful. That's an ogre. whatever you do, don't say anything true about him."
    },
    left: {
      "Ancient Tome": "Hey, I'm going to stay and catch up on my reading while you run around and exhaust yourself.",
      "staff": "I'm not dropping my staff. I'm staying right here with it. The maze steals it from me enough as it is.",
      "Gold": "Hey! that's my payment! I'm not leaving without it!"
    },
    master: "10 of these in a day, and we're free. An impossible task. But here we go...",
    scatter: "Hold still. The count doesn't survive the pull. I'll be behind a door I haven't numbered. Don't wait in this room."
  },
  Hero: {
    first: "A newcomer! Fear not. I am Miles Browsmiter, and I have never left a companion behind. Stick with me and we will cut a way out of this place.",
    greet: [
      "Don't worry, I'll get us out of this. I'm the great Miles Browsmiter. I never give up, and I rarely loose.",
      "Welcome to my camp. Bring the others here, and we'll cut our way out, or my name isn't Miles Browsmiter.",
      "Pull up a seat, and I'lll tell you all about the time I fought four ogres all at once. I got out of that and I'll get us all out of this."
    ],
    again: {
      "Sword": [
        "Have you seen my sword? I can do a lot without it, but if you want to see the true Miles of Legend, I'm going to need a sword. The maze keeps stealing it.",
        "No, I don't usually use a knife. Usually I have my sword. I'm kind of attatched to it. Its the one the king gave me after my first battle, when I smote three opponents with years more experience than me.",
        "This? this is a club I'm carving. Not much use for a warrior without a weapon. If you spot my sword, bring it here, and I'll cut us out of here."
      ],
      "Gold": [
        "If you want to give orders to the Browsmiter, you'd best pay for that privlidge",
        "Grab that pole for me. Yeah, that one. Its for the shelter. I think we're going to be here a while.",
        "Dragons are tricky. Fire and flight is a powerful combination. You've got to look at their weakness. Like their desire for treasure."
      ]
    },
    accept: {
      "Sword": [
        "That's my sword! See the notch? that's from an ogre using a frying pan. Come on, I'll tell it properly while we walk.",
        "Aha! You foun it! The blade of Miles Browsmiter! Nothing can stand before us now!",
        "My Sword. Now I'm whole. Show me what needs smiting."
      ],
      "Gold": [
        "Treasure. Bane of Dragons and Heroes alike. Where do you need me?",
        "You found the purse? I'll come with you, we don't want to loose that again.",
        "Gold. Heavy. That's the honest part. Come on, before I start counting it and forget the ogres."
      ]
    },
    ground: {
      "Key": "A key! I don't think I've seen that shape before. Did I tell you about the time I led a team of four through a hidden entrance to take out an entire castle? We had a spy show us the way in, but...",
      "Bucket": "A bucket! That looks right useful. There's far too much fire in here.",
      "Rope": "Rope. The essential gear of a hero's assistant. Tie it around your waist, I'm sure it will be of use.",
      "Meat Scraps": "Dead meat. that reminds me of... no, you probably don't want to hear that one. have I told you about ogres yet?",
      "Axe": "Oh, its the axe I broke on a lock! looks like Liam replaced the handle again. Good worker, that one. He reminds me of an old artisan I knew when I was a squire...",
      "Sword": "That's my sword! Fantastic! nothing can stand before Miles Browsmiter now!",
      "Ancient Tome": "Its that acursed book. The one that got us here. Well, we may have to risk it to escape. I can't fight every single obstacle.",
      "staff": "Renard's staff. He'll be useless without it. grab it and we'll escort it to him. Did I tell you about when I broke a wizards staff? We fought into his tower, and ...",
      "Lantern": "Do you have a hand free to carry that lantern? If you'll light the way, I'll clear the way.",
      "Diamond Necklace": "Her Highness Kira's necklace. We shall recover it and bring it back to her.",
      "Berries": "If your hungry, have some berries. Or if you're feeling clever. I like it when my assistants are clever. Makes for a better story..",
      "Whistle": "That's the dog's whistle. One blast means come. Two blasts means stay. He's a clever beast. I remember when I first saw him, lounging in the maze...",
      "Gold": "The treasure! pick it up. No use leaving it here. ",
      "Tools": "The Carpenter's box. I'm not sure what they are. He can be more mysterious than the Renard at times. The first time he saw me, he asked if I was wearing a costume. strange fellow"
    },
    cant: {
      plain: "{obstacle}. This isn't a warrior's problem. I'll let you handle it.",
      "Dragon": {
        "Wizard": "That's a tough dragon. I may need some of Reynard's tricks to carry the day. lets find a way around it. Or get the old wizard here.",
        "Princess": "That dragon's very smart. I can't out maneuver it. Not without more time. Maybe Princess Kira can talk some peace into it."
      },
      "Hairy Ogre": {
        "Dog": "Well, I fought to to a stand still, but he knows what he's doing. you'll want someone quicker than me.",
        "Carpenter": "Ouch! that hurts. That's a really quick ogre. Anyone else would be dead by now."
      }
    },
    feats: {
      "Hole": "Good thinking, son! Set it up, and I'll go first and clear the way.",
      "Fire": "Another obstacle extinguished. You're really good at helping me out.",
      "Tangled Roots": "Put your back into it! Aye! Swing! that's the way! This reminds me of the of this one dragon that just wouldn't die...",
      "High Cliff": "You've got the rope attached? Good. Let me go first. Its the place of danger and of glory.",
      "Mysterious Lock": "Ahh, you found the key. you're really very clever. I like clever assistants.",
      "Glowing Runes": "Ahh, this reminds me when we fought the Unsil the blue. He spread those runes everywhere. I had to really keep my eyes open.",
      "Enchanted Mirror": "Before you open it, take a moment and look at us together. Make a good memory of the time you worked with Miles Browsmiter."
    },
    overcome: {
      "Dragon": [
        "That's right! Fly away! You know who's boss! and stay away!",
        "Tell you what, beast. You let us through, and we won't see who kills who. Deal?",
        "Stand back. This one wants to fight. He doesn't know who he's up against. I am the great Miles Browsmiter!"
      ],
      "Hairy Ogre": [
        "Ha! got you! you want to fight some more, ugly, or are you letting us through? That's what I thought.",
        "Hey you! Big Guy! we're going through, wether you like it or not! I'm Miles Browsmiter, and I'm not afraid of you!",
        "My reputation precedes me! He's already running away."
      ]
    },
    near: {
      "Fire": "I think we need a bucket of water. Someone should get one.",
      "Hole": "You need to be careful with holes. I remember I fight I had on the edge of one. its how I won, actually...",
      "High Cliff": "High Ground. I need a squire or someone to get us up there. any ideas?",
      "Mysterious Lock": "The first time I saw one of these locks, I tried to hack my way through it. Didn't work. I eventually switched to the axe, but I broke the handle off. Liam made me a new one. We need the key for this one.",
      "Glowing Runes": "I walked around it. I tapped one with the sword, which did nothing, and Proxis would yell if he saw. Renard can read them when he has the book. The fairy can read the ones that are hers, and these don't look like hers. I'll stand back here.",
      "Enchanted Mirror": "Look at us in that mirror. A merry band of adventurers! What a sight to see!",
      "Tangled Roots": "No, I can't cut past those roots. We'll wreck the edge of the sword, and then we'll be in trouble. This is common work",
      "Pond": "Did I ever tell you about the water serpent I hunted? He lived in pools like this, and ate anything that came too close. So we had to get clever...",
      "Fog of Darkness": "Cursed Wizardry. Don't go in there without a guide. Its a good way to get killed. I once got hit by a spell like this. I was in some old ruins ..."
    },
    left: {
      "Sword": "I'm a hero, not a porter. Let me know when you're done running around carrying baggage and need a first class warrior.",
      "Gold": "Someone needs to stay behind and guard the treasure."
    },
    master: "Victory! We found it together! Onward and through!",
    scatter: "Together, then! The maze disagrees. I'll be cutting toward you. Find the others."
  },
  Princess: {
    first: "You are not of my court, and yet here you stand. I am Kira, Princess of Thaniel. If the maze has taken you as it took me, then we are both strangers to this place. Tell me who you are.",
    greet: [
      "I do not believe we have been introduced. I am Kira, Princess of Thaniel, caught up in this bewildering maze. What is your name and what are your accolades?.",
      "Oh, I did not see you before. I am princess Kira. I believe it is polite for you to bow?",
      "Have you seen any of the others? Let them know I'm here, if you will. I'm her Highness Kira. They'll know who I am."
    ],
    again: {
      "Diamond Necklace": [
        "The maze has stolen my necklace. You'll know it when you see it. Bring it to me.",
        "Everyone is still getting their possesions together. The maze seperates us from our most treasured posessions. I know it took something from me this time.",
        "Where did my necklace go?"
      ],
      "Ancient Tome": [
        "I need old Yunarias's book. It said something about a maze within a maze. Is it possible there is more than one master portal?",
        "Technically, the book belongs to me. Renard and Proxis asked me to get it for them, but it belongs to the crown.",
        "Could you help a princess? I have a quest for you: I need the book that brought us all here. I need to consult it."
      ],
      "Lantern": [
        "Its dark here. We need a light.",
        "The lighting in here is all off. Have you seen a lantern? I would take it as a courtesy.",
        "There is little point moving around in this darkness. Rest yourself, and we'll handle this in the morning."
      ]
    },
    accept: {
      "Diamond Necklace": [
        "You found my necklace. I thank you. you have proved yourself to be a true friend of the crown.",
        "My necklace. with all 32 diamonds. I feel like a princess again.",
        "Ah. I had begun to think the fairy had made a nest of it. Thank you for your service. Can I help with something?"
      ],
      "Ancient Tome": [
        "The book! I'm about two thirds through. Its about a quarter explaination, a quarter random diagrams, and a quarter utter nonsense, and that's before you get to the poetry. I'll read you some",
        "You have brought me the book. Well done. Ask your boon. What is it you need?",
        "The Tome of Yunarius Taramax. you should read it sometime. It doesn't quite say what Proxis says it does."
      ],
      "Lantern": [
        "I suppose its time go now. lead the way!",
        "A light in the dark brings hope to the heart. Did you need me somewhere?",
        "Good thinking. We now have light to move. Hand me that, and lead on!"
      ]
    },
    ground: {
      "Key": "A key. The maze takes anything left on the floor and puts it in a room I have already walked out of. It did that with my necklace. If this one goes missing I will hear about it from Proxis, so have it on you.",
      "Bucket": "There's a bucket in my way. Could you please move it?",
      "Rope": "Is that a rope? That looks useful.",
      "Meat Scraps": "How disguisting. there's a pile of gristle over there. try not to step on it.",
      "Axe": "I see an axe over there. Do we need it?",
      "Sword": "A weapon. now we need a weilder. I believe Miles will be the best choice.",
      "Ancient Tome": "There's that book. Please fetch it for me. I've been trying to read through it.",
      "staff": "Renard's staff. He's not going to grab it himself. Get it to him, and we'll have magic again.",
      "Lantern": "Oh look, a light! that should be useful.",
      "Diamond Necklace": "Go pick up my necklace. I don't properly feel like a princess without it.",
      "Berries": "Sweetness and Color. The maze is not entirely cold and hostile. See, there are berries over there",
      "Whistle": "What's that glinting over there? A whistle?",
      "Gold": "There's the purse. Lighter ever time I see it. Loyalty will serve us better, but some loyalty must be bought.",
      "Tools": "There are the tools, but where is the workman? If you see him, bring him the tools."
    },
    cant: {
      plain: "{obstacle}. Could you figure out a way around it?",
      "Dragon": {
        "Hero": "This Dragon is a stubborn beast who will only respond to violence.",
        "Wizard": "That Dragon lacks the respect due to a princess. I venture a little magic will make it see the error of its ways."
      }
    },
    feats: {
      "Hole": "Well of course you're going to have to lower me. Tie a loop. A little bigger than that... I promise I don't weigh much",
      "Fire": "Did you get it all? Make sure its not going to flare right back up again.",
      "Tangled Roots": "This will take a moment won't it. Well then its a good chance for a princess to take a break. Don't mind me",
      "High Cliff": "No, You're going to have to haul me up. It's not too much trouble, is it?",
      "Mysterious Lock": "Its one of those locks. You found the key, did you not?",
      "Glowing Runes": "Oh, the runes! look in the book, it has everything you need to know.",
      "Enchanted Mirror": "Lead on. Here is a proper door!"
    },
    overcome: {
      "Dragon": [
        "Why yes sir dragon, that would be very noble of you. If you don't mind.",
        "Stand back, flattery takes a while and is very easy to mess up.",
        "Sir Dragon, Noble Beast of the skies, what brings you to this door?"
      ]
    },
    near: {
      "Hairy Ogre": "What a brute. We need someone to help us remove him from our path.",
      "Ghost": "A spirt of some sort. Be careful, they can be quite dangerous.",
      "Mysterious Lock": "There will be a key somewhere. There always is. Have you seen such a key this time around?"
    },
    left: {
      "Diamond Necklace": "If its not safe for the necklace, then its not safe for me. Come back when you've got a safe path.",
      "Ancient Tome": "I will remain with the book. I still have much reading to do.",
      "Lantern": "I will make camp here, with the latern. You will know where to find me."
    },
    master: "Another level complete. The Power of the maze will scatter us all again. Find each other. We can only suceed if we are loyal to one another.",
    scatter: "It is pulling us apart. Stay loyal. I will look for you when the rooms return, and I expect you to look for me."
  },
  Scholar: {
    first: "A new arrival. Sit if you like. I am Proxis. Yunarius built this, or Renard broke it, and either way we are in it. If you want answers, you will have to pay. If you want company, that is cheaper.",
    greet: [
      "So you can argue the nexus was created by Yunarius, but I blame Renard for the mess. We wouldn't be here without him. Tell him he owes old Proxis a hefty sum for messing this all up. No, if you want to ask questions you ought to pay me.",
      "So most of us are from the court of Thaniel, but not all. I'm still figuring that out. Did Yunarius build this as a prison, or as a bridge? Why is the builder here? How long has the madman been wandering around aimlessly? And where are you from?",
      "And so Renard cast the spell, but at the wrong time of day. The stars were out of alignment, and we've scrambled the portals. Either that or Yunarius was a madman who got lucky and anyone who casts the spell gets stuck like this."
    ],
    again: {
      "Gold": [
        "Don't mind me here, I'm just looking for some peace and quiet. Tell me if you find the exit. Otherwise I'll be taking a nap.",
        "So just why are the ogres and dragons in here? They won't tell me where they're from. Suspicious paranoid creatures. If you're the symetry, we shouldn't have them. If they're the symetry, we shouldn't have you. Maybe that's a clue...",
        "Have a seat. Its comfortable here. we can rest a bit and just look at all the details. And maybe figure out what's going on. with my eyes closed."
      ],
      "Key": [
        "Have you seen a key? Yunarius made the locks, and then the stars slipped, or Renard did, and the keys went with them. I'm not as young as I used to be, can you find it for me? The keys seem linked to this whole mess.",
        "So if the stars weren't aligned, then the patterns got all scattered. but this pattern doesn't look like a shattered symetry, its an impossible tangle. Perhaps a single loop turned in on itself. Or two tangled loops. but figuring out if its a loop is key...",
        "You and the woodworker are only sort of from the same place. You know all the same names, but you never met each other. Probably from the spells rebound. Your world must be symetrical from ours. But symetrical around what..."
      ],
      "Ancient Tome": [
        "Will going through the muddling portal ten times in a day really release us? I'm not sure. Yunarius sort of wrote that down, but its more complicated than that. For one, we have no way to know the time. And he didn't either. I need to read the book again.",
        "I'm tired and my brain is fuzzy. I won't be any use to you without the book. I can look everything up in there. What was it Renard said? Telmunius... Termunlus... I'm not sure.",
        "I've got another way out, I think. I'm working it through. I can't check it without the book."
      ]
    },
    accept: {
      "Gold": [
        "You'll pay me? you're that desperate? I suppose I can come along. Where are we going?",
        "Did you know there is always the exact same number of coins in here, but they're different each cycle? let me come and see what's in there this time.",
        "Ahh, an employer. It's been a while since I've had one. Princess Kira isn't really an employer, she's technically a patron. Do you know the difference? An employer is..."
      ],
      "Key": [
        "Ahh, this cycle's key. Can I carry it? I'll come along if you have places to be.",
        "The Key! Such a small item, but with so much power. Lead on! I'll be right behind you.",
        "Another key. Where did you find it? I'm making a study of them. Don't mind me, I'm just trying to figure the keys... I suspect they hold the ahem, key, to our escape."
      ],
      "Ancient Tome": [
        "There is it. The text that led us into this conumdrum. I'm coming along, I need to check some wording.",
        "Yunarius, you old fool. Yes, he's dead. 154 years ago. But here he is, our only hope to get out.",
        "Ah, the tome. we can move around a bit further. Probably not out quite yet, but we'll get there."
      ]
    },
    ground: {
      "Key": "Its strange. Its the same book every time, the same staff, and its always Kira's necklace. But the key is always different. I wonder what that means.",
      "Bucket": "Ah, there's a bucket, if we need one. Looks really heavy. It may be wise to leave it until we need it.",
      "Rope": "There's some rope, if you want it. The maze seems to know just how useful it is, and scatters it each cycle.",
      "Meat Scraps": "Is that a dead animal? I think it smells.",
      "Axe": "So each time we go through a Golden Portal the maze resets. The order we go through --Aah! I almost stepped on the axe! ",
      "Sword": "The Tome of Yunarius says ten layers of the maze gets us out, but... look! Miles's Sword.",
      "Ancient Tome": "There is is! The Tome of Yunarius Taramax, his travels, travails, tall tails and magic.",
      "staff": "Renard's Staff! No, I can't use it. Wizardry is about magic, not knowledge. I suppose that magic is knowledge, but Reynard has actually gone and done the fool things that I read about how to avoid...",
      "Lantern": "The Lantern. Another piece of debris, scattered about. Hmm. Is there a pattern to where these things land?",
      "Diamond Necklace": "Kira's necklace. Bequeathed to her by her grandmother, the queen mother of the neighboring kingdom of ...",
      "Berries": "There are some berries on that bush over there. Yunarius claims they were the hardest part of the maze: he wanted to make sure he didn't starve in it. But he didn't intend to create a maze, so then why...",
      "Whistle": "Oh, its that blasted whistle. Don't blow it, it makes it hard to think.",
      "Gold": "Ahh, the purse. Always an item worth collecting. I'm not completely sure if it will come with us if we don't pick it up.",
      "Tools": "The tools of the stranger. Do you know what they are? I've never seen anything quite like them."
    },
    cant: {
      plain: "{obstacle}. We do not have what we need to cross. Let me think of an alternative way through for a second.",
      "Pond": {
        "Wizard": "Ahah! This pond only reponds to magic. We need Reynard.",
        "Fairy": "Of course! this is a fairy pond! ",
        "Castaway": "There is no magic in this pond. We'll have to carry everything through. we'll need a strong swimmer. Are you a strong swimmer?"
      },
      "Glowing Runes": {
        "Wizard": "I'm stuck on this one. Maybe Reynard can get it.",
        "Ancient Tome": "What was it? The pentangle? no. I'm going to need the book on this one. Do you have it get?",
        "Fairy": "Its those fairy runes again. Look at the wide curves and the lines inside the lines. I don't understand those, and I can't get the fairy to explain them."
      },
      "Enchanted Mirror": {
        "Fairy": "I looked in it. It wanted a wink, and someone small. I gave it a definition. The definition is still in there. I'm not winking on this wage.",
        "Wizard": "The third stanza of the cant of ridicule and courage. 'When you are wrong and time is dire, and men your value doubt'",
        "Ancient Tome": "I started the stanza and got the second line wrong, which is a professional embarrassment I'll be billing someone for. The page is in Yunarius's tome. I don't have the page.",
        "Crow": "I talked at it. It wanted something that looks and doesn't explain. I explained for a while anyway. The glass stayed glass. That's the free sample of being wrong."
      },
      "Ghost": {
        "Fairy": "I supplied a source. It wanted to be shouted at by something bright. I don't shout. I cited. It's still here, and so am I, which is the cheaper outcome."
      }
    },
    feats: {
      "Hole": "You went down on a rope. I was going to describe the bottom. You found it. Resentment would require standing, and you already did that.",
      "Fire": "A bucket. I had a lecture on fire and you brought water. The lecture is ruined. I'm grateful. Don't tell Renard I said grateful.",
      "Tangled Roots": "You cut it. Liam would have measured the cut, and I would have named it. You just cut it. It's a hallway now. I'll take a hallway. Less to explain, which I will explain anyway.",
      "High Cliff": "You climbed. The whole literature of cliffs, and you did it without hiring me. I'm coming. Against policy. If I complain about my knees, that's included.",
      "Mysterious Lock": "The key. You used it and skipped the metaphor. I had a metaphor. The door's open. This is the rare case where I approve of less talk, and I'll be talking about that approval the rest of the way.",
      "Glowing Runes": "You put the tome on it and it opened. I would have taken an hour and a fee. You took neither. I'm offended, and I'm through, and I'll sit on the far side and work out whether Yunarius meant this as a bridge.",
      "Enchanted Mirror": "You held the book up. I would have added three definitions. The door didn't need them. That's annoying. Let's go before I add them anyway."
    },
    overcome: {
      "Pond": [
        "I went in. I regret the legs. The door's under there. Renard would have said a word and stayed dry. I said the word. It was the wrong time of day. We're wet. It's open.",
        "Water, a light, a door. I connected them because standing on the bank was starting to look like work. You're welcome. I'm done with my legs.",
        "In. The citation was wrong and the swimming was right, which I dislike as a method. It's open. If there's a dry stone on the other side, I'm taking it."
      ],
      "Glowing Runes": [
        "I had the clause. The sloppy one. Renard's fingerprint. I initialed the loophole. We may go. I may sit the moment the circle is behind me.",
        "There. I read it. That was the correct amount of labor, and I want that written down. Don't ask me what the next one says. That's another fee.",
        "Simple, once you stop doing it Renard's way. He casts and the stars slip. I read and the door opens. Lead on. I'll tell you why I'm right while you walk."
      ],
      "Enchanted Mirror": [
        "I told it what it was. A door pretending. It believed me, which is more than my last patron managed. Don't linger. Lingering looks like a second stanza, and I haven't priced one.",
        "The cant of ridicule and courage. I had it this time. Third stanza. It opened. If it hadn't, I would have blamed Renard, and I would have been half right.",
        "One explanation. The glass gave up. I'm not discussing how I feel about that. Through. If you want the long version, pay me on the other side, where I intend to be sitting."
      ],
      "Ghost": [
        "A citation with no source. I gave it one. Briefly. She would have shouted boo and called that scholarship. Go on. Brevity was the sample.",
        "I spoke to it about being finished. It agreed too quickly, so it was never going to be a long engagement. The way's clear. Feelings aren't in the rate.",
        "There. It left. Or it finished. Same result, and I did it from as close to a chair as a ghost allows. After you. Slowly."
      ]
    },
    near: {
      "Dragon": "So which Dragon are you? you don't have to use your name, just which kingdoms do you fued with? No? well you don't have to get all hissy about it..",
      "Hairy Ogre": "Noble Ogre, you are standing in our way. May I pass. I see. ... That's how it always goes. They just find a door and stick to it. I can't figure out why.",
      "Fire": "That's not a normal fire. it won't burn itself out, and magic won't cut through it. A bucket of water usually does the trick though. Renard says that's intuative, but I think he's missing the paradox of it.",
      "Tangled Roots": "That looks we need a blade and a young back. Overgrown roots. Its the compliment to the fire, really: they grow impossibly quickly but a simple axe will deal with them.",
    },
    left: {
      "Gold": "Why are you putting the gold here? what are you worried about? I'll stay here until its safe. Might be a good chance to see which coins we have this time around.",
      "Key": "If its not safe for the key, then its not safe for me. I'll take a moment to really inspect it. I suspect the teeth are a coordinate in the six and a half hyper-dimensional layout we're in.",
      "Ancient Tome": "I'm tired. let me watch the book for you. I have some theories I need to check."
    },
    master: "So. One of them. Renard says ten in a day and we're free, and Renard says a great many things at the wrong hour. The index would know, and the index is in the tome. This is a gate. I'm not calling it the last one. I'll sit on the other side and work out the number.",
    scatter: "Write this down, if you still have hands. The gate doesn't advance us. It reseeds us. I'll be complaining from whichever floor I land on."
  },
  Carpenter: {
    first: "Oh thank goodness. Someone who's not from that crazed court of Thaniel. They're all full of themselves and they won't help. I've got at least some schemes we can use to get out of here. We don't have magic, but we have good old fashioned ingenuity. I'm Liam",
    greet: [
      "Oh, you're in the maze this time. stay around and relax for a second. I could use the company.",
      "You know what really drives me up a wall? No one else here knows what an inch is. They do everything with hands and fingers.",
      "I'm Liam, the carpenter. I've been here since before the doors agreed on a number. Not a great joke, but a little humor goes a long way around here."
    ],
    again: {
      "Axe": [
        "I've got some plans, but what I really need is an axe. It's key to everything else.",
        "You haven't seen an axe around, have you? The court keeps handing me things with jewels on them. A jewel doesn't cut a root.",
        "I can get us through the thickets. That's the easy part. The easy part needs an edge. Have you come across one?"
      ],
      "Rope": [
        "Have you seen any rope? The portals keep stealing it from me. Either that or one of our buddies. I need it for structures, not just to climb.",
        "I had a coil of rope. The portals took it with my bag. If I can't find it, I'll have to try an improvise with vines. And we both know how poorly that turns out.",
        "How are you with heights? I'm fine, if something holds. Have you got any rope, or are we looking at the cliff for the exercise?"
      ],
      "Bucket": [
        "We'll hit a fire. I've got the plan for it, and the plan is not heroic. Have you got a bucket?",
        "A lantern starts fires. A bucket ends them. I keep finding the first one. You haven't seen the second, have you?",
        "Hey, you haven't seen anyone with a bucket, have you? I need to test something."
      ],
      "Tools": [
        "My bag walked off in the last shuffle. Ordinary tools. Not a staff, not a book. Have you seen a bag?",
        "I can fix most of what's in front of us. Not without the tools. You haven't got them, have you? I'd have noticed. I look.",
        "If you find a bag of tools, that's mine, or it will be once I see what's missing. There's always one thing missing. Have you seen it?"
      ]
    },
    accept: {
      "Axe": [
        "That's the one. Not a scepter. Good. I can work with this. Come on, before I start improving the plan and we lose the afternoon.",
        "Ha. You found an axe. The thickets just became a job instead of a view. I'll come. Mind your fingers. I'm in a good mood, and that makes me quick.",
        "An edge. That's the piece I was missing. The rest of the plan can wait its turn. Let's go."
      ],
      "Rope": [
        "Rope. Real rope. The hole and the cliff just became jobs, which is a better class of problem. I'll come. Don't coil it around your ankles. I've seen that one. It's short.",
        "You found it. Good. I'll take the knots. You take the walking. Between us that's enough.",
        "There. I was starting to think the maze only shuffled things away and never back. Shows what I know. Come on."
      ],
      "Bucket": [
        "A bucket. The fire plan fits in one hand, which is my favorite size. I'll come. Don't swing it. It isn't a sword, whatever Miles says.",
        "You brought the sensible piece. I appreciate that more than I can say without sounding like the court. I won't. Let's go.",
        "Good. Now if we burn, it'll be because we were careless, not because we were empty-handed. I prefer our mistakes homemade. Walk."
      ],
      "Tools": [
        "The bag. I'm not saying everything in it is the right tool. I'm saying we can start, and starting is the part this place is bad at. I come.",
        "Ha. You found them. Half of these are wrong for the job in front of us, and I'll know which half when I look. That's still better than empty hands. Let's go.",
        "My tools. Or a cousin of them. I'll sort while we walk. If I laugh, it's because the maze packed a spoon. A spoon is not a plan. Come on."
      ]
    },
    ground: {
      "Key": "A key. That's the whole plan for that lock, and it's on the floor. Pick it up. Plans don't work from down there.",
      "Bucket": "The bucket. First step for a fire, lying on its side. Stand it up, then carry it. I'll feel better, and so will anyone who likes not burning.",
      "Rope": "Rope. The cliff and the hole, coiled where someone can trip. I've done that. It's funnier from outside. Take it.",
      "Meat Scraps": "Scraps. Not a joint and not a brace. The dog's material. If he's the next step, leave them where he can find them. Otherwise they go in a hand, not under a boot.",
      "Axe": "An axe. Not the bag. The axe. The floor is not a peg. That's the piece I've been asking after. Pick it up.",
      "Sword": "Miles's sword. He'll tell a story about it. The story doesn't include an edge lying in the walkway. Take it to him. I'm not his squire. I'm just the one looking at the floor.",
      "Ancient Tome": "Yunarius's book. Proxis will talk and Renard will mourn, and neither of them will bend down. The pages will curl. Pick it up. I'm a carpenter, not a press.",
      "staff": "Renard's staff. He'll be glad, in his way, which is to complain and then stand straighter. Don't leave a pole where the walk goes.",
      "Lantern": "A lantern. Kira wants one for the small creatures, and she's right. It shouldn't be on its side. Stand it up.",
      "Diamond Necklace": "Kira's necklace. The maze keeps taking it from her. I'm not going to be the floor that helps. Lift it. She'll say thank you, which is more than the rest of them manage.",
      "Berries": "Berries. Not fasteners. If you're hungry, take a share and leave the rest. I'm not refereeing fruit.",
      "Whistle": "A whistle. One note and the dog comes, which is the simplest plan in this place. Don't leave the simple ones on the ground. We have few enough.",
      "Gold": "Gold. Proxis won't stand up without it, and I wish that weren't true. It is. Soft metal, useless in a joint, and still the thing that gets him out of the chair.",
      "Tools": "The bag. On the floor. That's the plan, insulted. Pick it up. I'll check what's missing either way."
    },
    cant: {
      plain: "{obstacle}. I had a plan. I got as far as the first step, and the first step isn't a thing I can do with empty hands. A sketch doesn't cut.",
      "Hairy Ogre": {
        "Hero": "I walked up and started talking to him the way I talk to a man who won't pay his bill. He wasn't listening to a carpenter. He was looking over me, at Miles. I'm not in that step.",
        "Dog": "I had a speech. He watched the dog the entire time and didn't budge for me. I stepped back. No sense getting clubbed over a speech."
      },
      "Waterfall": {
        "Crow": "I looked for stones. The ones I trust are under more water than I'll wade, and I'm not proud about that. There's a gap in the spray a bird fits. I got wet for nothing.",
        "Dog": "I went in to my knees. The footing I wanted isn't this one. Something heavier than a bird and lighter than me gets through. I came out with my boots full. Plan's paused."
      }
    },
    feats: {
      "Hole": "Down on the rope. That was the plan, and you had the rope, which is the part I usually don't. Watch the footing at the bottom. I'll tell you if it's sound.",
      "Fire": "Bucket on the fire. That's the whole plan, and you had the piece. I would have, if it had been in my hand and not off in a shuffle. It's out. Good work.",
      "Tangled Roots": "You cut on the line. An axe, not the whole bag. The opening's square enough. I'll come through without catching a sleeve, which is the standard.",
      "High Cliff": "Up the rope. I had this plan yesterday, minus the rope. You brought the missing piece and did the climb. The top holds. I checked.",
      "Mysterious Lock": "Key in the lock. A one-step plan, and you took the step. I like a plan that fits in one hand. It's open. Don't linger. A doorway is not a room.",
      "Glowing Runes": "You put the book on the circle. Not my trade. It opened. I checked the frame. It's a door now, which is all I needed it to be.",
      "Enchanted Mirror": "The book against the glass. Odd joint. It seated. I don't own a tool that does that, and I'm glad you didn't ask me to invent one."
    },
    overcome: {
      "Hairy Ogre": [
        "I talked to him the way I talk to a man who won't pay. He thought about it. He moved. Come on, before he thinks again.",
        "Too much hair, not enough post. I told him so. He didn't like it, and he liked the door less, so he left the door. We're good.",
        "First step was don't swing. Miles can swing. I talked. He set the club down. Walk. If he picks it up again, that's a different plan."
      ],
      "Waterfall": [
        "A crossing, not a swim. I found the stones. Use the left one. The right one rocks. I'm only a little wet, which I'll call a success.",
        "I went through and the footing held. The second step lists a bit. Mind it. I'll be on the far side, wringing a sleeve out and pretending that was the joke.",
        "Behind the water. I checked it twice, because the first time I was mostly hoping. It's sound. Go on."
      ]
    },
    near: {
      "High Cliff": "I put a hand on it and took the hand back. This is a rope job, or it's a job for the fellow who's been here long enough to climb on nerve. I don't climb a drawing. I've got the drawing.",
      "Hole": "I looked down. First step is a rope, and the first step isn't in my hand. The plan's correct. It's also useless until there's something to hold. That's the joke. A small one.",
      "Tangled Roots": "I can see the cut from here. It wants an axe. The bag isn't an axe, and a chisel isn't one either. Don't hand me the wrong piece and call it sharp.",
      "Fire": "I got close enough to be sure it's fire. The plan is a bucket. I don't have one. I have a very accurate sense of how hot it is. Bucket first.",
      "Mysterious Lock": "Locked. I tried a chisel in my head and had the sense not to try it in the lock. This wants a key. Pride is how you snap a tool.",
      "Dragon": "I walked up with a measuring eye and walked back with the same one. Not a joint I can brace. I'll check the frame after someone else is finished with it.",
      "Glowing Runes": "I don't carve light. I looked for a joint and found a circle. I checked the floor around it. The floor's fine. The glow isn't my job.",
      "Enchanted Mirror": "I sighted along the frame. The frame's true. The glass isn't a frame. I tapped it, which did nothing, and that was optimism. I deal in wood.",
      "Fog of Darkness": "I can't measure what I can't see. Three paces in, and I came out on the same side, which is a poor result. A pencil isn't a lamp, and it isn't a nose."
    },
    left: {
      "Axe": "You put the axe down. Then the plan sits down with it. I'll stay. Come back when there's an edge in this again.",
      "Rope": "You dropped the rope. Every height I had just turned back into a picture. I'll be here. The rope doesn't walk itself.",
      "Bucket": "The bucket stays. So does the part of me that deals with fire. I'd rather not follow you into a problem I just watched you set down.",
      "Tools": "You set the bag down. I don't walk off from my own tools. The work's in this room. I'll be with it."
    },
    master: "I checked the frame. It's true, and it'll hold. It isn't the last door. Nothing here has been. We'll go through, and I'll start the next plan on the other side. After you.",
    scatter: "Frame's true. It'll hold, and it'll still throw us into different rooms. I'll start the next plan wherever I land. Find the square corners."
  },
  Castaway: {
    first: "You're short for an ogre. So am I! But you say you're not an ogre? wrong! we're all ogres! just little short tiny ogres!.",
    greet: [
      "The Crow can read you know. It pretends its just a smart animal, but I see through its beedy little eyes. Its something else. something.... what was I saying?",
      "Say something. Tell me a joke. I've had to come up with all of my own. You can't tell your own jokes. Its like tickling yourself. Doesn't work. I figured that out though. I can tickle myself now. almsot as good as a joke",
      "Someone new! What a shame. Welcome to a universe all your own and yet not yours at all. some say you can get out of here. I know better. make a hut and wait for the portals to wash you away again."
    ],
    again: {
      "Key": [
        "Have you got a key? I had a key. It opened a lock, or the lock opened me. We talked. The lock won. If you see it, I want to finish the conversation.",
        "A key, a key. I set one down to tell a joke and the joke is still going and the key isn't. Have you seen it? You can tell one too. Mine are worn out.",
        "I argued with a lock until we were both tired. The key was the short version, and I lost the short version. You haven't got it, have you? I'll wait. Waiting's how a joke gets long."
      ],
      "Bucket": [
        "Have you seen a bucket? I put a fire out with one. Or the fire put me out. I remember being wet and cheerful, so it might have worked.",
        "I had a bucket in the hut. The portals washed the hut off and left me the story of the bucket. Have you got one? A story doesn't pour.",
        "There's going to be a fire. There was a fire. I laughed at it and it kept better notes than I did. A bucket would be funnier. Have you got one?"
      ],
      "Rope": [
        "Have you got any rope? I climbed on my hands once. The cliff kept a joke and gave me back the rest. A rope would be a kindness. I don't expect one. I ask anyway.",
        "I followed a rope through a portal and the rope didn't come with me. Or I didn't. Have you seen a coil? I'll know it. It was mine, or it was someone's, and someone was me.",
        "Heights. I tell a joke at the top and the bottom tells it back wrong. A rope makes the telling optional. You haven't got one? Then I'll sit and work on the joke. They're worse every year."
      ],
      "Meat Scraps": [
        "Have you got any meat? I ate something of Kira's once. She was gracious about it. The meat wasn't hers. I think. I'm hungry in a way that remembers.",
        "The dog and I had a treaty. The treaty was scraps. I ate his half and he forgave me, or he wasn't there. Have you any? I'll share. I'll say I'll share.",
        "Food. Real food. I followed a smell through three rooms and the smell was me. Have you got scraps? I'll come if there's something to be cheerful about with my mouth full."
      ],
      "Axe": [
        "Have you seen an axe? My hair is to long. Every time I cut it, it gets longer. I need a tool to cut it. I need an axe.",
        "Chop, Chop, Chop. I chop with this rock. It will take a long time. ",
        "You see that hut? well, its only begun. But I need sticks to finish it. lots and lots of sticks."
      ],
      "Sword": [
        "Have you seen a sword? Miles says he lost his to four ogres. I saw one lost to a doorway. Or that was a different hero. They blur. A blade has an ending. I like to watch for one.",
        "Did you know I'm a great warrior? For a thousand years, I fought ogres and dragons in an infinite maze of mystery and terror.",
        "A sword. I had one for an afternoon. I was magnificent. The afternoon ended. Have you seen it? It might be Miles's. He can have the story. I want the company of the thing."
      ],
      "Ancient Tome": [
        "Have you seen the book? Yunarius's. I yelled at the letters for a season. They yelled a date back, and the date was wrong. If you've got it, I want to be wrong near it again. It's a good wrong.",
        "Renard had the tome. Then the tome had Renard. I followed the book through a portal and came out with a page in my head and no page in my hand. Have you seen it?",
        "Paper outranks courage on the days I can remember. Today's one, I think. Have you got Yunarius's book? I'll come. I can't read it. That hasn't stopped me."
      ],
      "staff": [
        "Have you seen Renard's staff? I followed it through three portals. None of them was the way out. I'd follow it through a fourth. The staff looked sure. I was the part that talked.",
        "I had a stick. Then it was his stick. Then the maze took it, and he complained, which is how I knew it was his. Have you seen it?",
        "My knee remembers a staff. The rest of me remembers the complaint. If you've got Renard's, I'll walk like I meant to last this long. Have you?"
      ],
      "Lantern": [
        "Have you got a light? I followed an unlit man into a wall. The wall was funnier than the man. A lantern makes the joke visible. I like to see the joke.",
        "Kira asked me for a lantern once, for the mice. I gave her a story about a lantern. The mice left. Have you got the real one? I'd like to do that errand over.",
        "Dark. I'm a professional at it. A professional retires if someone brings a flame. Have you got one? I'll retire for a room or two. A nice change of joke."
      ],
      "Diamond Necklace": [
        "Have you seen a diamond? Kira's. I know because I ate too near it, and she didn't raise her voice. The maze takes it from her. If you've found it, I want to see her face when it comes back.",
        "Shine. I followed shine into trouble and named the trouble jewelry. Have you got any? The crow and I agree about shine, which worries me. I want to worry up close.",
        "A necklace. I wore one as a joke. The joke was too heavy, and it wasn't mine. Have you seen Kira's? I won't sit on it. That's someone else's joke. I have my own."
      ],
      "Berries": [
        "Have you got anything sweet? I ate leaves and apologized to the leaves. Berries are the apology that works. You haven't any? Then I'll keep apologizing. I'm good at that one.",
        "Fruit. I had berries in the hut. The hut washed away, and the berries went with the good wall. Have you got some? I'll be cheerful in a specific way.",
        "She eats them in her mind first. I use my mouth, which is the older method. Have you any berries? I'll come if there's a chance of either."
      ],
      "Whistle": [
        "Have you got a whistle? One note and the dog forgives the room. I tried to whistle. It came out a joke. The dog did not forgive the joke. Have you got the real one?",
        "I had a whistle. I think it was a whistle. It might have been a bird. The bird left. Have you got a small thing you blow? I want to see the dog come. I haven't got a good trick left.",
        "Silence. I fill it. A whistle fills it once, and something loyal shows up. Have you got one? I'll stop talking for the note. That's the offer."
      ],
      "Gold": [
        "Have you any gold? I was rich until lunch. Lunch won. Proxis won't get up without a coin, and I like him better standing. He tells a longer joke. Have you got one?",
        "Coins. I buried some under the hut. The portals washed the hut and left the hole, and the hole was a different hole. Have you seen any gold? It was shiny, and then it was gone.",
        "I don't need paying. I've been here too long for a rate. I still like the sound. Have you got a coin? I'll follow a clink. A clink is a small joke, and I collect those."
      ],
      "Tools": [
        "Have you seen a bag of tools? Liam's. Or it was mine, and I built a mess with it, and he's the one who should have it. He's the sane one. Have you seen the bag?",
        "I reached into a bag once and pulled out a nail, a hope, and a mistake. I still have the mistake. Have you got the bag? I want to see if the hope's still in it.",
        "Tools. The portals take the useful things and leave me the talking. Have you found a bag? I'll come. I'll even carry it as far as the joke allows."
      ]
    },
    accept: {
      "Key": [
        "A key! Ha! I'll come. The lock and I can finish it. You can tell a joke on the way. Mine are tired. The key isn't. Look at it. It still believes in locks.",
        "You had it. Wonderful. I set one down to talk, and I talked the key away. This might be that one. If it sticks, that's the punchline. I'll be there for it.",
        "Little key. I've followed smaller reasons. A crust. A shine. A man who said the next portal was the way out. The key's better. You hold the part that works."
      ],
      "Bucket": [
        "A bucket! I'll come. I was wet and cheerful once, and I want the evidence. If we burn anyway, I want it known we owned a container.",
        "You found one. The hut had a bucket. The hut is a story, and the bucket is here, so the story loses. That's my favorite ending. Walk.",
        "Ha! Water's little house. Yes. I'll stop telling the fire joke. The fire joke never put anything out. This might."
      ],
      "Rope": [
        "Rope! I'll come. I gave a cliff my hands once. This time the cliff can have the rope. I'll talk the whole way up. Don't look down. I'll look down for both of us.",
        "You had a coil. I followed a rope into a portal and came out talking to myself. This one stays in a hand. Good. I'm cheerful. That's the warning.",
        "Real rope. The heights can be a choice instead of a lesson. I love a choice. I pick wrong in an interesting way. You'll see."
      ],
      "Meat Scraps": [
        "Scraps! I'll come. I ate near Kira's once, and she forgave it, because she's like that. I won't eat yours. I'll walk next to them. Hunger and I are old friends.",
        "Food. Not a theory. Ha! The dog will have opinions. I have a mouth. Tell a joke. A short one. I'll ruin it.",
        "You brought meat. I followed a smell for three rooms and the smell gave up. This won't. I'm cheerful, and a little feral. That's the good version."
      ],
      "Axe": [
        "An axe! My teeth retire. Tell them. Ha! I'll come. Liam would measure the cut. I'll watch it and say something that isn't helpful. That's the job, and I'm glad to have it.",
        "You found a sharp one. I had a spoon, or an axe, and the names came off in the shuffle. This is sharp. Roots hate sharp. I'll stand on the dull side.",
        "Yes. I'll talk while it swings. The talking is not a safety lecture. I don't have one. I have a joke about teeth. You'll hear it."
      ],
      "Sword": [
        "A sword! I'll come. Miles can have the four ogres. I'll walk behind the blade and not tell the dragon the joke. I told a dragon a joke once. Don't ask.",
        "You brought it. I was magnificent for an afternoon. The afternoon ended in a doorway. I'll count this one out loud so it lasts longer.",
        "Steel. I've been here longer than the shine on it. Lead. I'll mention the dragon before it mentions us. That's the service. It's free. Most of me is."
      ],
      "Ancient Tome": [
        "The book! I'll come. I yelled at those letters for a season and they yelled a wrong date back. I want another season. You hold the pages. I'll hold the argument.",
        "Yunarius's. Renard had it, and then it had him. I'll walk with it anyway. If it opens a door, I'll cheer. If it opens a worse one, I'll cheer at that too.",
        "Heavy as a bad year. Yes. I can't read it. You don't need me to. You need someone who isn't afraid of a wrong date. That's me."
      ],
      "staff": [
        "Renard's staff! I'll come. I followed this, or its brother, through three portals. None of them was out. I'll take a fourth. The staff looks sure. I'm the doubt walking next to it.",
        "You found his stick. He'll complain, and then he'll stand up straighter. I'll be there for both. My knee agrees. The knee has no jokes left. I have plenty.",
        "Ha! Something to lean on that isn't a stranger's bad news. I'll pretend I meant to live this long. I didn't. The staff doesn't care."
      ],
      "Lantern": [
        "A light! I'll come. I gave Kira a story of a lantern, and the mice left. This is the real one. Dark jokes are just screaming. I prefer the ones I can see.",
        "You brought a flame. I walked into a wall beside an unlit man. He wasn't you. I checked. I'll talk toward the flame, so I don't talk toward the teeth.",
        "Glass, and a fire inside it. The mice can have the courtesy, and I'll have the company. I'll retire from the dark. Temporary. I come out of retirement."
      ],
      "Diamond Necklace": [
        "Kira's diamond! I'll come. I won't sit on it. That's spoken for. I want to see her face. The maze takes this from her, and I got too near it once. This is me being better. I'll even be quiet for a step. A step.",
        "Shine. Ha! The crow and I agree again, which is suspicious, so I'll follow at a distance I can narrate. She'll tell you how to carry it. She tells people which.",
        "You found it. I wore one as a joke, and the joke was heavy, and it wasn't mine. This one's hers. I'll be delighted at a respectful distance. Delight travels."
      ],
      "Berries": [
        "Berries! I'll come. Sweet, and only sometimes a cruel joke. Those are my favorite odds. I apologized to leaves once. These won't need it. Probably.",
        "Fruit. The hut's good wall, come back as a handful. I forgive several rooms for this. Not all of them. Walk before I forgive a wall by accident.",
        "Yes. If I'm poisoned I'll announce it. That's manners. She eats them in her head. I use the older method."
      ],
      "Whistle": [
        "A whistle! I'll come. I'll stop talking for the note. That's the rarest thing I own. One breath, and the dog forgives the room. I want to see a forgiveness. Mine are used up.",
        "You brought the little pipe. Blow it when you're brave. I'll be there for the bark. I tried to be the whistle. The dog left. This will go better.",
        "Yes. I talk enough for three. A whistle talks for the loyal. I'll take the talking. I'm practiced. The dog can have the short version."
      ],
      "Gold": [
        "Gold! I'll come. I was rich until lunch, and lunch is undefeated, but a coin before lunch is a fine joke. Proxis will stand up if he sees it. Two talkers, and one clink.",
        "You found coins. I buried some under a hut. The hut left. These might be those. They might be his rate. Either way they shine.",
        "A clink. Yes. I'll narrate the drop it walks toward, cheerfully, a little late. That's the service. Lunch can wait."
      ],
      "Tools": [
        "The bag! I'll come. Liam should have it. He's the sane one. He makes a plan, and the plan has numbers. I want to see if the hope's still in there, between the nail and the mistake.",
        "You found tools. Ha! I'll carry the story of the plan. He can carry the plan. Both can be true. I've seen it. Let's go before the bag shuffles off again.",
        "A bag of maybes. I'm a man of maybes. This is a reunion. If there's a spoon in it, I'll laugh, and Liam will sigh, and that will be the joke. I won't even have to write it."
      ]
    },
    ground: {
      "Key": "A key on the ground. I set one down to tell a joke, and the joke's still going. This might be it. Pick it up before it starts talking. They do, if you leave them.",
      "Bucket": "A bucket. The hut had one. I put a fire out, or I was the wet part. Don't leave it on its side. A bucket on its side is a hut giving up.",
      "Rope": "Rope. I fell beside a coil like this and laughed, so I wouldn't do the other thing. Take it. The cliff doesn't need another story.",
      "Meat Scraps": "Scraps. I bargained with hunger over less. Hunger won, and then we shared. Kira's were better. Don't leave these. Hunger doesn't share twice.",
      "Axe": "An axe. My teeth just flinched. Good axe. Bad memory. Pick it up. Liam will know the right end. I'll know not to use mine.",
      "Sword": "A sword, and no one on the end of it. The floor is winning. Miles will say four ogres. I say a doorway. Take it off the floor before the floor gets a legend.",
      "Ancient Tome": "The book, face down. I yelled at those letters. They look calmer from here, which I don't trust. Pick it up. A calm book is planning something.",
      "staff": "Renard's staff. I followed that through three portals and came out nowhere. Still. Don't leave it. He stands up straighter, and I like a stick that knows the way better than I do.",
      "Lantern": "A lantern on its side. The dark is reading over its shoulder. Stand it up. I gave the mice a story last time. Let's give them a flame.",
      "Diamond Necklace": "Kira's diamond, in the dust. I got too near it once, and she stayed kind. Don't leave it for the crow. He'll make a sermon. Her throat is the right answer.",
      "Berries": "Berries. I've been saved and betrayed by fruit that looked like this. Half and half. Take them. Leave me one. I'll announce which half it was.",
      "Whistle": "A whistle. One breath, and something with paws forgives you. I tried with my mouth. Pick it up. Forgiveness ought to be the real kind.",
      "Gold": "Gold. I was wealthy until lunch. The coins are still pretty. Pick them up before Proxis sees them and starts a rate.",
      "Tools": "The bag. I reached in once and got a nail, a hope, and a mistake, in that order. Hope was in the middle. Pick it up before the order changes."
    },
    cant: {
      plain: "{obstacle}. I threw myself at it. Cheerfully. It kept a piece and gave the joke back wrong. I'll clap anyway. Clapping is free.",
      "Pond": {
        "Wizard": "Ha! I went in. Came out with someone else's stanza in my mouth. Renard's. The water's his. I swallowed half a word and it wasn't mine. I'm not going back.",
        "Fairy": "I went under. The water was waiting on something small and bright. I came up with a lily I don't remember picking. Not my pond. Smaller wings than mine.",
        "Scholar": "I swam it. At the bottom there was a footnote instead of a door. That's Proxis. He drowns with citations. I came back up talking. The door stayed down there with him."
      },
      "High Cliff": {
        "Rope": "I started up. Hands, jokes, the usual. The rock kept a joke and gave me the rest at the bottom. A rope would have been the cheerful choice. I didn't have one."
      }
    },
    feats: {
      "Hole": "Down on a rope! I've fallen that way with nothing. You used it like a person who still has plans. The bottom's there. So are we. Ha! I love a landing.",
      "Fire": "A bucket on a fire. I tried spitting, which is a smaller bucket and a worse joke. Yours worked. I'll retire that joke. Temporary. I'm cheerful about it.",
      "Tangled Roots": "You cut them. I used teeth once, and the thicket still tells it. The path's open. My teeth asked me to say thank you. Thank you.",
      "High Cliff": "Up you go. I climbed one of these on nerve and came down as the lesson. A rope is a better lesson, and you took it. I'll be at the top, if the top will have me. It usually rethinks.",
      "Mysterious Lock": "The key! I argued with a lock until we were both hoarse. You didn't argue. The lock gave up. I love a surrender I didn't have to perform. Tell a joke. A short one. The lock is listening.",
      "Glowing Runes": "You read them out of the book like a person who still trusts a page. They opened. I yelled at those letters for a season. They like you better. I'll allow it. I'm coming before they change their mind.",
      "Enchanted Mirror": "You put the book on the glass. I made faces at that glass for a year. You made it a door. Doors are kinder than reflections. I've been both."
    },
    overcome: {
      "Pond": [
        "Ha! I went in. I've lived in worse water for a year that might have been an afternoon. The door's down there. Don't swallow the words. Some of them are Renard's, and they don't agree with you.",
        "In, and out, and in again. I found it. Or it found me. The portal's at the bottom, which is the usual mercy. I'm damp and delighted. Come on, before I forget which way I turned.",
        "I went first. I always go first. It's open. If I tell you I've seen this pond, don't believe the part where I say it was the way out. The door is real. I just came through it."
      ],
      "High Cliff": [
        "Up. I climbed the last one with my teeth, and the cliff kept a tooth. This one has a top. The portal's the top. I made it. So can we. Come on.",
        "I told a joke at the bottom, and the top told it back right. That means I misremembered a success, which I'll take. It's open. Don't look down. I looked down. The down is still there.",
        "I went up. It let me through. It does that. It isn't the way out. It's the way on. I'll take on. Hurry, before I start the joke."
      ]
    },
    near: {
      "Fire": "I laughed at it. It wrote the laugh down in heat. I came back short a few eyebrows. Water would do this. I haven't got any. Spit is a smaller bucket, and I retire it. Again.",
      "Hole": "I leaned over and told it a joke. The joke fell in and didn't come back. That's a rope's errand. I haven't got a rope. I've got the echo, and the echo is worse.",
      "Tangled Roots": "I went in with teeth. Old method. The thicket has the method now. This wants cutting, the way Liam cuts, with a tool and a measure. I came out. The teeth sent their regrets.",
      "Mysterious Lock": "I argued with the lock. We got hoarse. I tried a story about a key, and the lock wanted the key. I don't have it. The argument can wait. It's patient. I'm the loud half.",
      "Dragon": "I waved. Waving is not a method. I checked again, in case it had grown a sense of humor. It hasn't. I stood where an audience stands. Audiences live. Usually.",
      "Hairy Ogre": "I tried friendship. He tried being an ogre. I got as far as the club and then I got back, which is the clever part. He wasn't watching the joke. The joke survived. I call that a win, and a shut door.",
      "Thorn Patch": "I wore them. Don't. I came out decorated, and the door stayed. Something low and narrow does this. I am a talking coat rack now. The coat rack doesn't fit.",
      "Glowing Runes": "I shouted at the letters in three moods. They shouted a date back, and it was the wrong date again. This is reading. I only have the moods. The moods didn't take.",
      "Enchanted Mirror": "I made every face I own. The glass kept one, and it didn't become a door. It wanted someone it could laugh with, or someone who would apologize. I don't apologize. The faces are used up.",
      "Fog of Darkness": "I walked in. I'm a professional. I came out on the same side, which is a demotion. I thought I knew the dark. The dark knew me better. We're not getting through on reputation.",
      "Ghost": "I talked at it. Halfway to one myself, on the bad days. It didn't grant membership. I told it a joke. It kept the joke and the door. I had a joke. It wanted something else. I have other jokes. They're worse."
    },
    left: {
      "Key": "You dropped the key. Ha! I'll stay and finish it with the lock. We were talking. You started it. Or I did. Same argument.",
      "Bucket": "The bucket stays. So do I. I've been on fire enough for one corridor. The hut can be this room for a while.",
      "Rope": "You dropped the rope. The heights go back to being lessons. I'll sit this one out. I know how it ends.",
      "Meat Scraps": "The scraps stay. I stay. Hunger and I are renewing the lease. Tell Kira I didn't eat hers. This time.",
      "Axe": "You set the axe down. My teeth are back on duty. They've asked me not to follow you. I listen to my teeth. They're older.",
      "Sword": "The sword stays. A hero wanders off. That's what they do. I'll keep it company. I don't wander. I wash up.",
      "Ancient Tome": "You dropped the book. I'll stay and yell at the pages. They know my voice. We have a season to finish.",
      "staff": "The staff stays. So does the part of me that was pretending about the knee. I followed it through three portals. I can follow it as far as this floor.",
      "Lantern": "You left the light. I don't follow people into a dark they just picked. I did that beside a man. The wall was funnier than he was. I'll stay where I can see the joke.",
      "Diamond Necklace": "The shine stays. I stay with it. She'll want it back, and the maze will want it too, and I intend to be on her side of that.",
      "Berries": "You set them down. I'll be here, cheerful, possibly poisoned, finishing the experiment. I'll announce the result.",
      "Whistle": "The whistle stays. No note, no dog, no me. That's three loyal things on the floor. I'll watch them. Loyalty should be supervised.",
      "Gold": "You dropped the gold and the company in one go. Ha! I'll be here for the rest of the joke. Lunch is undefeated. I can wait it out.",
      "Tools": "The bag stays. Every plan in it just sat down. I'll sit with them. Liam would sort it. I'll tell the plans they're doing fine. They like that. It isn't true."
    },
    master: "Ha! A gate. I've walked through these. You build a hut on the other side and the portals wash it off, and someone says the next one is the way out. I know better. I'm coming anyway. It's a good joke, and I didn't have to write it.",
    scatter: "Ha! There goes the hut, and there you go, and here I go, still not out. I'll be the laugh in the wrong room. Walk until you hear it."
  }
};

var ABOUT = {
  Dog: {
    Fairy: "*The dog's nose follows the fairy. The tail goes once. It does not bark*",
    Crow: "*The dog watches the crow, then looks away, as if the bird were weather*",
    Wizard: "*The dog sniffs the wizard's hem, sneezes, and sits on his foot anyway*",
    Hero: "*The dog leans on the hero's leg and stays there, pleased with the size of him*",
    Princess: "*The dog lies down, chin on its paws, and watches the princess as if she were a fire*",
    Scholar: "*The dog puts its head in the scholar's lap. The talking goes on. The dog does not mind*",
    Carpenter: "*The dog brings the carpenter a stick, drops it, and waits with a serious face*",
    Castaway: "*The dog wags at the castaway, then sits on his foot so he cannot wander off*"
  },
  Fairy: {
    Dog: "No! Stay away! Bad Monster! Why is this beast coming with us?",
    Crow: "My Shoulder! Shew! Bad Bird! Send the Bird away. We don't need the bird. All it does is fly and I can fly too!",
    Wizard: "Renard is doing numbers again. I like numbers when they are stars. These are not stars. Tell him.",
    Hero: "Miles is very large and very sure. I sat on his shoulder. He did not notice. I am still deciding if that is rude.",
    Princess: "Kira has the pretty things. I will sit near the pretty things. She may keep the crown. I am only borrowing the shine.",
    Scholar: "Proxis talks and talks and the air gets full. I flew through the words. They did not stop. I think he likes that.",
    Carpenter: "Liam says put that down. I put it down. Then I put it somewhere better. He will see. It is better.",
    Castaway: "He laughs at his own doors. I laughed once and he looked so happy I did it again. Do not tell him."
  },
  Crow: {
    Dog: "*The Crow squawks loudly and flaps its wings at the Dog.*",
    Fairy: "*The crow watches the fairy, hops closer, and offers her a bright bit of nothing*",
    Wizard: "*The crow lands where the wizard's staff should be, and waits*",
    Hero: "*The crow rides the hero's shoulder for three steps, then leaves, satisfied*",
    Princess: "*The crow turns its head until the princess's shine is in one eye. It does not steal. Yet.*",
    Scholar: "*The crow pecks the scholar's book, gently, as if checking the pages are real*",
    Carpenter: "*The Birds Crows agreessively at Liam. Maybe it doesn't trust his saw*",
    Castaway: "*The crow drops a small stolen thing at the castaway's feet and looks terribly innocent*"
  },
  Wizard: {
    Dog: "No Dog! Go away, I don't like you. Smelly Beast!",
    Fairy: "The fairy has been in my ink. I would be angry if the ink were not improved.",
    Crow: "That bird has my button. I am prepared to negotiate, and I am prepared to lose.",
    Hero: "Miles will charge a door that needs a syllable. I have the syllable. He has the charge. We are a poor committee and a working one.",
    Princess: "Her Highness asked for a light. I can do light. I would like it known that I can do light.",
    Scholar: "No Praxis, this wasn't a mistake. Yunarius just lied. I can just feel it.",
    Carpenter: "Liam measures twice and asks me not to set the measure on fire. A fair request. I have not promised.",
    Castaway: "The hairy fellow has been in here longer than the spell that put me here, and he will not just say so. He wants to tell the joke first. I have counting to do. He can keep the joke."
  },
  Hero: {
    Dog: "Good dog. Better than some squires I've had. Don't tell the squires. There weren't any.",
    Fairy: "Tiny thing keeps landing on the plan. The plan was fine. She can stay if she doesn't edit it.",
    Crow: "The bird's with us. I fought beside worse allies. A few of them were knights.",
    Wizard: "Renard, if your counting includes fish, count me as the one with the sword. We'll get on.",
    Princess: "So, Princess Kira, was I worth my fee?",
    Scholar: "Can you ask Praxis to be a little quiter? Do you know what its like to travel with someone who won't shut up?",
    Carpenter: "Liam builds what I can't boast into shape. I'd hire him. I'd pay him too, if the maze would leave the gold alone.",
    Castaway: "He's been lost longer than I've been legendary. That's a long time. I almost believe him."
  },
  Princess: {
    Dog: "The dog is muddy and entirely sincere. I have accepted worse courtiers.",
    Fairy: "The fairy has opinions about my boots. She is not wrong, which is the annoying part. She may stay.",
    Crow: "If the bird takes my necklace I will be cross. If it only looks, it may look. Looking is free.",
    Wizard: "Renard got us into this with a spell and a wrong hour. He will get us a step further. I have decided to be gracious about it.",
    Hero: "Miles asks if he was worth his fee. He is loud, and he is still here. For a maze, that is a kind of worth.",
    Scholar: "Proxis may talk as long as some of it is useful. He does, occasionally, find the useful part.",
    Carpenter: "Liam is the first person today who has offered a plan with measurements. I am in favor of measurements.",
    Castaway: "He told me a joke with no ending. I smiled anyway. Please do not encourage him. The rooms are long."
  },
  Scholar: {
    Dog: "The dog has no theory and an excellent sense of who is about to leave. I respect one of those.",
    Fairy: "The fairy interrupts my sentences and finishes them wrong. I have started leaving room for her. The wrong ending is sometimes shorter.",
    Crow: "The bird stole a page corner. I still had the argument. Theft of margins is not the worst edit I have had.",
    Wizard: "Renard owes me a hefty sum and a correct hour of the day. He knows. I will say it once more and then I will nap.",
    Hero: "Miles calls me Praxis when he wants quiet. My name is Proxis. The quiet will not be arriving.",
    Princess: "Her Highness holds the book as if the crown could read it. She asks the right question. I can work with a right question.",
    Carpenter: "Liam, how did they make that saw? I've never seen anything quite like it.",
    Castaway: "He says the next portal is not the way out. I have a proof that is less cheerful and says the same thing. I like him for it."
  },
  Carpenter: {
    Dog: "That dog will carry a rope in its mouth if you ask plain. Best apprentice in the maze.",
    Fairy: "Hey Fairy! I'm working here! put that down!",
    Crow: "The crow wants the shiny nail. The nail stays in the board. We've discussed it.",
    Wizard: "Renard, if you're going to count, count the spans. Fish doesn't hold a roof.",
    Hero: "Miles will hold the beam if I tell him it's heroic. It is. Holding is the whole job.",
    Princess: "Your Highness, the door doesn't care about a bow. It cares about a square corner. I'll make you one.",
    Scholar: "Proxis can talk a joint loose. I let him. Then I tighten it. We both go home tired.",
    Castaway: "He laughs while I measure. The measuring still works. I don't ask him to stop."
  },
  Castaway: {
    Dog: "The dog believes in the next room. I used to. He kept the belief and I kept the joke. Fair trade. Ha!",
    Fairy: "She sat on the joke and it got lighter. That's a good edit. Most of mine need one.",
    Crow: "I see you theif! Yes, the bird is a theif. A skilled one. Watch it closely, you'll see.",
    Wizard: "Renard counts fish and still finds the door. I count jokes and find the same door. We're a faculty.",
    Hero: "Miles is going to smite the maze. I told the maze. The maze was not worried. I like him anyway.",
    Princess: "Her Highness smiled at a joke with no ending. That's patronage. I'll be insufferable about it.",
    Scholar: "Proxis has the long version of my bad news. I have the short one. His is better annotated. Mine gets the laugh.",
    Carpenter: "Liam builds a thing and the portals wash it off and he builds the next one square. I just narrate. He is the better joke."
  }
};

var ITEM_SEEN = {
  "Key": "A key lies here. It weighs nothing, and it will open one lock in this maze.",
  "Bucket": "A wooden bucket, empty. It takes both hands, and a fire would rather you left it.",
  "Rope": "A coil of rope. Long enough for a hole or a cliff, and light enough to carry.",
  "Meat Scraps": "Scraps of meat. Something hungry would follow the smell.",
  "Axe": "An axe on the ground. The edge is keen enough for roots.",
  "Sword": "A sword, left where anyone could take it. It wants a hand, and a hero would know the balance.",
  "Ancient Tome": "A heavy book. The writing is beyond you. Someone else could read it.",
  "staff": "A wooden staff, smooth from use. It is waiting for a hand that knows magic.",
  "Lantern": "A lantern. The glass is whole. Darkness would notice it.",
  "Diamond Necklace": "A necklace in the dust, still bright. It costs no hands to carry.",
  "Berries": "Berries, still on the stem. Sweet enough that a small creature might come for them.",
  "Whistle": "A wooden whistle. One breath, and anything with ears would turn its head.",
  "Gold": "A pile of gold. It clinks when you touch it, and the right company would follow the sound.",
  "Tools": "A bundle of tools. Hammer, saw, chisel. A carpenter would know which piece the work wants."
};

var OBSTACLE_DONE = {
  "Hole": "You fix the rope and climb down. The portal is at the bottom.",
  "Fire": "The bucket goes onto the fire. When it dies, the portal is clear.",
  "Pond": "You get through the water. The portal is under there.",
  "Tangled Roots": "You cut the roots back. The portal is open.",
  "Thorn Patch": "A way through the thorns opens. The portal is beyond it.",
  "Fog of Darkness": "You get through the dark. The portal is on the other side.",
  "Dragon": "The dragon gives way. The portal is yours.",
  "Hairy Ogre": "The ogre steps aside. The portal is clear.",
  "High Cliff": "You climb the rope. The portal is at the top.",
  "Mysterious Lock": "The key turns. The portal opens.",
  "Glowing Runes": "The book meets the circle. The runes fail, and the way is open.",
  "Enchanted Mirror": "The book touches the glass. It becomes a door.",
  "Waterfall": "You find the way through the water. The portal is behind it.",
  "Ghost": "The ghost lets you pass. The portal is open."
};

function dialogueHash(text) {
  var h = 0;
  var s = String(text);
  var i;
  for (i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0;
  return h;
}

function resetEverMet() {
  everMet = {};
}

function markMet(name) {
  if (!name || !LINES[name]) return;
  dialogueState.met[name] = true;
  everMet[name] = true;
}

function meetingLine(name) {
  if (!LINES[name]) return null;
  if (!everMet[name] && typeof LINES[name].first === "string" && LINES[name].first) {
    return LINES[name].first;
  }
  if (LINES[name].greet && LINES[name].greet.length) {
    return cycle(name, "greet", LINES[name].greet);
  }
  return null;
}

function resetDialogue(seed) {
  mazeSeed = seed || "";
  dialogueState = { met: {}, accompanied: {}, variant: {}, used: {}, pending: null };
}

function exportDialogue() {
  return {
    seed: mazeSeed,
    met: Object.assign({}, dialogueState.met),
    everMet: Object.assign({}, everMet),
    accompanied: Object.assign({}, dialogueState.accompanied),
    variant: Object.assign({}, dialogueState.variant),
    used: Object.assign({}, dialogueState.used),
    pending: dialogueState.pending
  };
}

function importDialogue(data) {
  if (!data) {
    resetDialogue(mazeSeed);
    Object.keys(LINES).forEach(function (name) {
      dialogueState.met[name] = true;
      everMet[name] = true;
    });
  } else {
    if (data.seed) mazeSeed = data.seed;
    dialogueState = {
      met: data.met || {},
      accompanied: data.accompanied || {},
      variant: data.variant || {},
      used: data.used || {},
      pending: data.pending || null
    };
    everMet = Object.assign({}, data.everMet || data.met || {});
  }
  if (typeof getParty === "function") {
    getParty().forEach(function (name) {
      if (LINES[name]) dialogueState.accompanied[name] = true;
    });
  }
}

function say(text, vars) {
  if (!vars) return text;
  return text
    .replace(/\{item\}/g, vars.item || "it")
    .replace(/\{obstacle\}/g, vars.obstacle || "that");
}

function cycle(speaker, bucket, list) {
  var key = speaker + "|" + bucket;
  if (dialogueState.variant[key] == null) {
    dialogueState.variant[key] = dialogueHash(mazeSeed + "|" + key) % list.length;
  }
  var i = dialogueState.variant[key] % list.length;
  dialogueState.variant[key] = i + 1;
  return list[i];
}

function lureText(name, bucket) {
  var item = typeof creatureFollowTarget !== "undefined" && creatureFollowTarget[name];
  var pack = LINES[name] && LINES[name][bucket];
  var chosen = pack && item && pack[item];
  if (!chosen) return null;
  if (typeof chosen === "string") return chosen;
  return cycle(name, bucket + "|" + item, chosen);
}

function acceptLine(name) {
  var text = lureText(name, "accept");
  if (!text) return null;
  var item = typeof creatureFollowTarget !== "undefined" && creatureFollowTarget[name];
  var line = { icon: name, text: text };
  if (item) line.about = item;
  return line;
}

function joinLine(name) {
  var line = acceptLine(name);
  if (line) return line;
  var item = typeof creatureFollowTarget !== "undefined" && creatureFollowTarget[name];
  var meeting = meetingLine(name);
  if (meeting) {
    line = { icon: name, text: meeting };
    if (item) line.about = item;
    return line;
  }
  return null;
}

// ask order: opener, cant, stuck, near. The catalog blurb follows if this returns null.
function companionObstacleLine(obstacle, unblocker, room) {
  var party = (typeof getParty === "function" ? getParty() : []).filter(function (name) {
    return LINES[name];
  });
  var i;
  if (unblocker) {
    for (i = 0; i < party.length; i++) {
      if (party[i] !== unblocker) continue;
      var over = LINES[party[i]].overcome && LINES[party[i]].overcome[obstacle];
      if (over && over.length) {
        return { icon: party[i], text: cycle(party[i], "ask|" + obstacle, over), about: obstacle, aboutRoom: room };
      }
    }
  }
  for (i = 0; i < party.length; i++) {
    var specific = unblocker && LINES[party[i]].cant && LINES[party[i]].cant[obstacle] && LINES[party[i]].cant[obstacle][unblocker];
    if (specific) return { icon: party[i], text: specific, about: obstacle, aboutRoom: room };
  }
  for (i = 0; i < party.length; i++) {
    var could = LINES[party[i]].overcome && LINES[party[i]].overcome[obstacle] && LINES[party[i]].overcome[obstacle].length;
    var plain = could && party[i] !== unblocker && LINES[party[i]].cant && LINES[party[i]].cant.plain;
    if (plain) return { icon: party[i], text: say(plain, { obstacle: obstacle }), about: obstacle, aboutRoom: room };
  }
  for (i = 0; i < party.length; i++) {
    var near = LINES[party[i]].near && LINES[party[i]].near[obstacle];
    if (near) return { icon: party[i], text: near, about: obstacle, aboutRoom: room };
  }
  return null;
}

// Click a companion who is with you. Names match DIALOGUE.md.
function companionRoomLine(name, room) {
  if (!LINES[name] || !room) return null;
  var doors = ((typeof maze !== "undefined" && maze[room]) || []).map(function (dest) {
    return portalAccess(room, dest);
  }).filter(function (access) { return access.blocked; });
  var d, remark;
  for (d = 0; d < doors.length; d++) {
    remark = companionDoorRemark(name, doors[d], room, true);
    if (remark) return remark;
  }
  var here = (typeof roomItems !== "undefined" && roomItems[room]) || [];
  var loose = here.filter(function (item) {
    return typeof objectItems !== "undefined" && objectItems.indexOf(item) !== -1 && LINES[name].ground && LINES[name].ground[item];
  });
  if (loose.length) return { icon: name, text: LINES[name].ground[loose[0]], about: loose[0] };
  for (d = 0; d < doors.length; d++) {
    remark = companionDoorRemark(name, doors[d], room, false);
    if (remark) return remark;
  }
  return null;
}

// named=true: only "I open this" or "that person, or that item, opens this."
function companionDoorRemark(name, access, room, named) {
  var obstacle = access.blocked;
  var who = access.unblocker;
  if (who === name) {
    var over = LINES[name].overcome && LINES[name].overcome[obstacle];
    if (over && over.length) {
      return { icon: name, text: cycle(name, "ask|" + obstacle, over), about: obstacle, aboutRoom: room };
    }
  }
  var specific = who && LINES[name].cant && LINES[name].cant[obstacle] && LINES[name].cant[obstacle][who];
  if (specific) return { icon: name, text: specific, about: obstacle, aboutRoom: room };
  if (named) return null;
  var options = typeof unblockingOptions !== "undefined" && unblockingOptions[obstacle];
  var many = options && options.length > 1;
  if (access.open && !many) {
    var feat = LINES[name].feats && LINES[name].feats[obstacle];
    if (feat) return { icon: name, text: feat, about: obstacle, aboutRoom: room };
  }
  var near = LINES[name].near && LINES[name].near[obstacle];
  if (near) return { icon: name, text: near, about: obstacle, aboutRoom: room };
  if (!access.open && LINES[name].cant && LINES[name].cant.plain) {
    return { icon: name, text: say(LINES[name].cant.plain, { obstacle: obstacle }), about: obstacle, aboutRoom: room };
  }
  return null;
}

function hideSpeech() {
  var speech = document.getElementById("speech");
  if (speech) speech.classList.add("hidden");
}

// door order: opener, feat, narration. Not part of IDLE_PRIORITY.
function doorComment(from, to, access, cameWith) {
  if (!from || !access || !access.blocked || !access.open) return null;
  var key = "door|" + from + ">" + to;
  if (dialogueState.used[key]) return null;
  var opener = access.unblocker;
  var obstacle = access.blocked;
  dialogueState.used[key] = true;

  if (LINES[opener] && LINES[opener].overcome && LINES[opener].overcome[obstacle] && LINES[opener].overcome[obstacle].length) {
    return {
      icon: opener,
      text: cycle(opener, "over|" + obstacle, LINES[opener].overcome[obstacle]),
      about: obstacle,
      aboutRoom: from
    };
  }

  var speakers = [];
  function addSpeaker(name) {
    if (!LINES[name] || !LINES[name].feats || !LINES[name].feats[obstacle]) return;
    if (speakers.indexOf(name) === -1) speakers.push(name);
  }
  (cameWith || []).forEach(addSpeaker);
  var here = (typeof roomItems !== "undefined" && roomItems[from]) || [];
  here.forEach(addSpeaker);
  if (speakers.length) {
    var speaker = speakers[dialogueHash(mazeSeed + key) % speakers.length];
    return { icon: speaker, text: LINES[speaker].feats[obstacle], about: obstacle, aboutRoom: from };
  }

  return { text: OBSTACLE_DONE[obstacle] || "The way through is open.", about: obstacle, aboutRoom: from };
}

// Names and order match DIALOGUE.md. First match speaks. Join and left sit above this list.
var IDLE_PRIORITY = ["pending", "greet", "seen", "ground", "cant", "near", "stuck", "again", "banter"];

function idleRoom(room) {
  var here = roomItems[room] || [];
  var people = here.filter(function (name) { return LINES[name]; });
  var party = getParty().filter(function (name) { return LINES[name]; });
  var loose = here.filter(function (name) { return objectItems.indexOf(name) !== -1; });
  var stranger = null;
  people.forEach(function (name) {
    if (!stranger && party.indexOf(name) === -1) stranger = name;
  });
  var shut = (maze[room] || []).map(function (dest) {
    return { dest: dest, access: portalAccess(room, dest) };
  }).filter(function (door) {
    return door.access.blocked && !door.access.open && !visited.has(door.dest);
  });
  var present = party.slice();
  people.forEach(function (name) {
    if (present.indexOf(name) === -1) present.push(name);
  });
  return { room: room, people: people, party: party, loose: loose, stranger: stranger, shut: shut, present: present };
}

var IDLE_RULES = {
  pending: function (ctx) {
    if (!dialogueState.pending || ctx.party.indexOf(dialogueState.pending) === -1 || !LINES[dialogueState.pending]) return null;
    var pendingLine = acceptLine(dialogueState.pending);
    if (!pendingLine) return null;
    dialogueState.pending = null;
    return pendingLine;
  },
  greet: function (ctx) {
    if (!ctx.stranger || dialogueState.met[ctx.stranger]) return null;
    var text = meetingLine(ctx.stranger);
    markMet(ctx.stranger);
    return { icon: ctx.stranger, text: text };
  },
  seen: function (ctx) {
    if (!ctx.loose.length || ctx.party.length) return null;
    var seenItem = null;
    ctx.loose.forEach(function (item) {
      if (seenItem || dialogueState.used["seen|" + ctx.room + "|" + item] || !ITEM_SEEN[item]) return;
      seenItem = item;
    });
    if (!seenItem) return null;
    dialogueState.used["seen|" + ctx.room + "|" + seenItem] = true;
    return { text: ITEM_SEEN[seenItem], about: seenItem };
  },
  ground: function (ctx) {
    if (!ctx.loose.length || !ctx.party.length) return null;
    var unspoken = null;
    var groundSpeaker = null;
    ctx.loose.forEach(function (item) {
      if (unspoken || dialogueState.used["ground|" + ctx.room + "|" + item]) return;
      var owner = null;
      ctx.people.forEach(function (name) {
        if (!owner && ctx.party.indexOf(name) === -1 && creatureFollowTarget[name] === item && LINES[name].ground[item]) owner = name;
      });
      if (owner) {
        unspoken = item;
        groundSpeaker = owner;
        return;
      }
      var candidates = ctx.party.filter(function (name) { return LINES[name].ground[item]; });
      if (!candidates.length) return;
      unspoken = item;
      groundSpeaker = candidates[dialogueHash(mazeSeed + item) % candidates.length];
    });
    if (!unspoken) return null;
    dialogueState.used["ground|" + ctx.room + "|" + unspoken] = true;
    return { icon: groundSpeaker, text: LINES[groundSpeaker].ground[unspoken], about: unspoken };
  },
  cant: function (ctx) {
    if (!ctx.shut.length || !ctx.present.length) return null;
    var s;
    for (s = 0; s < ctx.shut.length; s++) {
      var obstacle = ctx.shut[s].access.blocked;
      var unblocker = ctx.shut[s].access.unblocker;
      var hinted = null;
      ctx.present.forEach(function (name) {
        var specific = LINES[name].cant[obstacle] && LINES[name].cant[obstacle][unblocker];
        var mark = "cant|" + ctx.room + "|" + ctx.shut[s].dest + "|" + name;
        if (!hinted && specific && !dialogueState.used[mark]) hinted = name;
      });
      if (hinted) {
        dialogueState.used["cant|" + ctx.room + "|" + ctx.shut[s].dest + "|" + hinted] = true;
        return { icon: hinted, text: LINES[hinted].cant[obstacle][unblocker], about: obstacle, aboutRoom: ctx.room };
      }
    }
    return null;
  },
  near: function (ctx) {
    if (!ctx.shut.length || !ctx.present.length) return null;
    var s;
    for (s = 0; s < ctx.shut.length; s++) {
      var missedObstacle = ctx.shut[s].access.blocked;
      var miss = null;
      ctx.present.forEach(function (name) {
        var mark = "near|" + ctx.room + "|" + ctx.shut[s].dest + "|" + name;
        if (!miss && LINES[name].near[missedObstacle] && !dialogueState.used[mark]) miss = name;
      });
      if (miss) {
        dialogueState.used["near|" + ctx.room + "|" + ctx.shut[s].dest + "|" + miss] = true;
        return { icon: miss, text: LINES[miss].near[missedObstacle], about: missedObstacle, aboutRoom: ctx.room };
      }
    }
    return null;
  },
  stuck: function (ctx) {
    if (!ctx.shut.length || !ctx.present.length) return null;
    var cantKey = "cant|" + ctx.room + "|" + ctx.shut[0].dest;
    if (dialogueState.used[cantKey]) return null;
    dialogueState.used[cantKey] = true;
    var cantSpeaker = ctx.present[dialogueHash(mazeSeed + cantKey) % ctx.present.length];
    return { icon: cantSpeaker, text: say(LINES[cantSpeaker].cant.plain, { obstacle: ctx.shut[0].access.blocked }), about: ctx.shut[0].access.blocked, aboutRoom: ctx.room };
  },
  again: function (ctx) {
    if (!ctx.stranger) return null;
    var lure = creatureFollowTarget[ctx.stranger];
    var lureHere = lure && ctx.loose.indexOf(lure) !== -1;
    if (lureHere || !lure || !LINES[ctx.stranger].again[lure]) return null;
    return { icon: ctx.stranger, text: cycle(ctx.stranger, "again|" + lure, LINES[ctx.stranger].again[lure]) };
  },
  banter: function (ctx) {
    var remarks = [];
    ctx.people.forEach(function (speaker) {
      if (!ABOUT[speaker]) return;
      Object.keys(ABOUT[speaker]).forEach(function (other) {
        if (ctx.people.indexOf(other) === -1) return;
        var aboutKey = "about|" + speaker + "|" + other;
        if (dialogueState.used[aboutKey]) return;
        remarks.push({ speaker: speaker, other: other, key: aboutKey });
      });
    });
    if (!remarks.length) return null;
    var remark = remarks[dialogueHash(mazeSeed + "|" + ctx.room + "|" + ctx.people.slice().sort().join(",")) % remarks.length];
    dialogueState.used[remark.key] = true;
    return { icon: remark.speaker, text: ABOUT[remark.speaker][remark.other], about: remark.other, aboutRoom: ctx.room };
  }
};

function idleComment(room) {
  var ctx = idleRoom(room);
  var i, line;
  for (i = 0; i < IDLE_PRIORITY.length; i++) {
    line = IDLE_RULES[IDLE_PRIORITY[i]](ctx);
    if (line) return line;
  }
  return null;
}

function roomComment(ctx) {
  ctx = ctx || {};
  var leftBehind = ctx.leftBehind || [];
  var joined = ctx.joined || [];
  var cameWith = ctx.cameWith || [];
  leftBehind.forEach(function (name) { delete dialogueState.accompanied[name]; });
  joined.forEach(function (name) {
    dialogueState.accompanied[name] = true;
  });
  cameWith.forEach(function (name) {
    if (LINES[name]) dialogueState.accompanied[name] = true;
  });

  // join, then left. Either one skips IDLE_PRIORITY for this arrival. Names match DIALOGUE.md.
  var queued = [];
  joined.forEach(function (name) {
    var line = joinLine(name);
    if (line) queued.push(line);
    markMet(name);
    if (dialogueState.pending === name) dialogueState.pending = null;
  });

  if (leftBehind.length && LINES[leftBehind[0]]) {
    var leftText = lureText(leftBehind[0], "left");
    if (leftText) queued.push({ icon: leftBehind[0], text: leftText });
  }

  if (queued.length) return queued;
  var idle = idleComment(ctx.to || currentLocation);
  return idle ? [idle] : [];
}

// Spoken when an item is set down in the current room. Someone who stops following
// says their leave line. Otherwise the item on the ground gets a comment.
function dropComment(room, item, stayed) {
  var lines = [];
  (stayed || []).forEach(function (name) {
    if (!LINES[name]) return;
    delete dialogueState.accompanied[name];
    if (dialogueState.pending === name) dialogueState.pending = null;
    var leftText = lureText(name, "left");
    if (leftText) lines.push({ icon: name, text: leftText, about: item });
  });
  if (lines.length) return lines;

  var ctx = idleRoom(room);
  var owner = null;
  ctx.people.forEach(function (name) {
    if (owner || ctx.party.indexOf(name) !== -1) return;
    if (creatureFollowTarget[name] === item && LINES[name].ground[item]) owner = name;
  });
  if (owner) {
    dialogueState.used["ground|" + room + "|" + item] = true;
    return [{ icon: owner, text: LINES[owner].ground[item], about: item }];
  }
  var candidates = ctx.party.filter(function (name) { return LINES[name].ground[item]; });
  if (candidates.length) {
    var speaker = candidates[dialogueHash(mazeSeed + "|drop|" + item) % candidates.length];
    dialogueState.used["ground|" + room + "|" + item] = true;
    return [{ icon: speaker, text: LINES[speaker].ground[item], about: item }];
  }
  if (!ctx.party.length && ITEM_SEEN[item]) {
    dialogueState.used["seen|" + room + "|" + item] = true;
    return [{ text: ITEM_SEEN[item], about: item }];
  }
  return [];
}

// If more than three companions came through, keep the first three in this order.
var SCATTER_CAST = ["Princess", "Hero", "Wizard", "Scholar", "Carpenter", "Castaway", "Fairy", "Crow", "Dog"];

var SCATTER_OPEN = "The Master Portal opens. The light takes the room, and everyone with you is pulled through a different door.";
var SCATTER_CLOSE = "You come to alone. The next maze is already here. They are in it, somewhere apart from you.";
var SCATTER_CLOSE_LAST = "The last pull goes through you and lets go. The maze is finished.";

function scatterScript() {
  var party = (typeof getParty === "function" ? getParty() : []).filter(function (name) {
    return LINES[name] && LINES[name].scatter;
  });
  var speakers = SCATTER_CAST.filter(function (name) {
    return party.indexOf(name) !== -1;
  }).slice(0, 3);
  var lines = [{ text: SCATTER_OPEN }];
  speakers.forEach(function (name) {
    lines.push({ icon: name, text: LINES[name].scatter });
  });
  var last = typeof level !== "undefined" && typeof LEVELS !== "undefined" && level >= LEVELS.length;
  lines.push({ text: last ? SCATTER_CLOSE_LAST : SCATTER_CLOSE });
  return lines;
}

function masterLine() {
  var party = getParty().filter(function (name) {
    return LINES[name] && !dialogueState.used["master|" + name];
  });
  if (!party.length) {
    return { text: "The Master Portal answers. This was the hardest room.", icon: "Master Portal" };
  }
  var name = party[0];
  dialogueState.used["master|" + name] = true;
  return { icon: name, text: LINES[name].master };
}

(function auditDialogue() {
  var errors = [];
  var speakers = Object.keys(LINES);
  var count = 0;
  var feats = Object.keys(FEAT_ITEM);
  var overcomeCount = 0;
  var nearCount = 0;
  if (speakers.length !== 9) errors.push("expected 9 speakers");
  speakers.forEach(function (name) {
    var pack = LINES[name];
    if (typeof pack.first !== "string" || !pack.first) errors.push(name + " first");
    else count += 1;
    if (!pack.greet || pack.greet.length !== 3) errors.push(name + " greet");
    else count += 3;
    var lures = (typeof followOptions !== "undefined" && followOptions[name]) || [];
    lures.forEach(function (item) {
      ["again", "accept"].forEach(function (bucket) {
        if (!pack[bucket] || !pack[bucket][item] || pack[bucket][item].length !== 3) errors.push(name + " " + bucket + " " + item);
        else count += 3;
      });
      if (!pack.left || typeof pack.left[item] !== "string") errors.push(name + " left " + item);
      else count += 1;
    });
    (typeof objectItems !== "undefined" ? objectItems : []).forEach(function (item) {
      if (!pack.ground || typeof pack.ground[item] !== "string") errors.push(name + " ground " + item);
      else count += 1;
    });
    if (JSON.stringify({ again: pack.again, accept: pack.accept, ground: pack.ground, left: pack.left }).indexOf("{item}") !== -1) {
      errors.push(name + " still has {item}");
    }
    if (!pack.cant || typeof pack.cant.plain !== "string") errors.push(name + " cant plain");
    else count += 1;
    if (typeof unblockingOptions !== "undefined") {
      Object.keys(unblockingOptions).forEach(function (obstacle) {
        var options = unblockingOptions[obstacle];
        if (options.indexOf(name) === -1) return;
        options.forEach(function (other) {
          if (other === name) return;
          if (!pack.cant[obstacle] || typeof pack.cant[obstacle][other] !== "string") errors.push(name + " cant " + obstacle + " / " + other);
          else count += 1;
        });
      });
    }
    feats.forEach(function (obstacle) {
      if (!pack.feats[obstacle]) errors.push(name + " feat " + obstacle);
      else count += 1;
    });
    if (Object.keys(pack.feats).length !== feats.length) errors.push(name + " feat count");
    Object.keys(pack.overcome).forEach(function (obstacle) {
      if (!pack.overcome[obstacle] || pack.overcome[obstacle].length !== 3) errors.push(name + " overcome " + obstacle);
      else { count += 3; overcomeCount += 1; }
      if (typeof unblockingOptions !== "undefined" && unblockingOptions[obstacle].indexOf(name) === -1) {
        errors.push(name + " cannot open " + obstacle);
      }
    });
    Object.keys(pack.near).forEach(function (obstacle) {
      if (!pack.near[obstacle]) errors.push(name + " empty near " + obstacle);
      else { count += 1; nearCount += 1; }
      if (typeof unblockingOptions !== "undefined" && unblockingOptions[obstacle].indexOf(name) !== -1) {
        errors.push(name + " near-misses a door they can open: " + obstacle);
      }
    });
    if (!pack.master) errors.push(name + " master");
    else count += 1;
    if (typeof pack.scatter !== "string" || !pack.scatter) errors.push(name + " scatter");
    else count += 1;
  });
  if (SCATTER_CAST.length !== speakers.length) errors.push("scatter cast " + SCATTER_CAST.length);
  SCATTER_CAST.forEach(function (name) {
    if (!LINES[name] || typeof LINES[name].scatter !== "string") errors.push("scatter cast " + name);
  });
  if (typeof objectItems !== "undefined") {
    objectItems.forEach(function (item) {
      if (!ITEM_SEEN[item]) errors.push("seen " + item);
      else count += 1;
    });
  }
  if (typeof blockingItems !== "undefined") {
    blockingItems.forEach(function (obstacle) {
      if (!OBSTACLE_DONE[obstacle]) errors.push("done " + obstacle);
      else count += 1;
    });
    Object.keys(unblockingOptions).forEach(function (obstacle) {
      unblockingOptions[obstacle].forEach(function (opener) {
        if (!LINES[opener]) return;
        var pack = LINES[opener].overcome && LINES[opener].overcome[obstacle];
        if (!pack || pack.length !== 3) errors.push(opener + " missing overcome " + obstacle);
      });
    });
  }
  var aboutCount = 0;
  speakers.forEach(function (name) {
    speakers.forEach(function (other) {
      if (other === name) return;
      var line = ABOUT[name] && ABOUT[name][other];
      if (typeof line !== "string" || !line) errors.push(name + " about " + other);
      else { count += 1; aboutCount += 1; }
    });
  });
  if (aboutCount !== speakers.length * (speakers.length - 1)) errors.push("about " + aboutCount);
  if (overcomeCount !== 27) errors.push("overcome bonds " + overcomeCount);
  if (nearCount !== 58) errors.push("near " + nearCount);
  if (count < 340) errors.push("line count " + count);
  if (typeof console !== "undefined") {
    if (errors.length) console.error("dialogue audit", errors);
    else console.log("dialogue lines", count);
  }
  var root = typeof globalThis !== "undefined" ? globalThis : this;
  root.dialogueAudit = { ok: errors.length === 0, count: count, errors: errors };
})();
