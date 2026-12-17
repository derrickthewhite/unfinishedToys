(function (root) {
  root.namePool = [
    "Pond", "Tiger", "Fire", "Stone", "Ash", "Leaf", "Storm", "Echo", "Fang", "River",
    "Flame", "Wolf", "Cave", "Mist", "Shadow", "Thorn", "Ice", "Drift", "Claw", "Root",
    "Moon", "Blaze", "Dust", "Hollow", "Ridge", "Glade", "Frost", "Vale", "Spire", "Ember",
    "Groove", "Boulder", "Howl", "Branch", "Cloud", "Beached", "Peak", "Cinder", "Glow", "Whisper",
    "Burrow", "Tide", "Stalk", "Crag", "Fog", "Wisp", "Dusk", "Glint", "Haze", "Nest"
  ];

  root.objectItems = [
    "Key", "Bucket", "Rope", "Meat Scraps", "Axe", "Sword", "Ancient Tome", "staff",
    "Lantern", "Diamond Necklace", "Berries", "Whistle", "Gold", "Tools"
  ];

  root.handsRequired = {
    "Key": 0,
    "Bucket": 2,
    "Rope": 0,
    "Meat Scraps": 1,
    "Axe": 1,
    "Sword": 1,
    "Ancient Tome": 1,
    "staff": 1,
    "Lantern": 1,
    "Diamond Necklace": 0,
    "Berries": 1,
    "Whistle": 0,
    "Gold": 0,
    "Tools": 2
  };

  root.featureAndCreatureItems = [
    "Hole", "Fire", "Pond", "Dog", "Crow", "Ghost",
    "Fog of Darkness", "Tangled Roots", "Thorn Patch", "Dragon", "Hairy Ogre",
    "High Cliff", "Mysterious Lock", "Enchanted Mirror", "Glowing Runes", "Waterfall",
    "Wizard", "Hero", "Scholar", "Princess", "Beast", "Carpenter", "Fairy", "Castaway"
  ];

  root.followOptions = {
    "Dog": ["Meat Scraps", "Whistle", "Rope"],
    "Fairy": ["Lantern", "Diamond Necklace", "Berries", "Key", "Ancient Tome"],
    "Ghost": ["Key", "Axe", "Sword", "Ancient Tome", "Lantern", "staff"],
    "Crow": ["Berries", "Meat Scraps", "Diamond Necklace"],
    "Wizard": ["Ancient Tome", "staff", "Gold"],
    "Hero": ["Sword", "Gold"],
    "Princess": ["Diamond Necklace", "Ancient Tome", "Lantern"],
    "Scholar": ["Gold", "Key", "Ancient Tome"],
    "Carpenter": ["Axe", "Rope", "Bucket", "Tools"],
    "Castaway": root.objectItems.slice()
  };

  root.followHands = {
    "Dog": 0,
    "Fairy": 0,
    "Ghost": 0,
    "Crow": 0,
    "Wizard": 1,
    "Hero": 2,
    "Princess": 1,
    "Scholar": 1,
    "Carpenter": 2,
    "Castaway": 2
  };

  root.creaturesThatFollow = Object.keys(root.followOptions);

  root.unblockingOptions = {
    "Hole": ["Rope"],
    "Fire": ["Bucket"],
    "Pond": ["Wizard", "Fairy", "Scholar", "Castaway"],
    "Tangled Roots": ["Axe"],
    "Thorn Patch": ["Dog", "Crow"],
    "Fog of Darkness": ["Dog", "Fairy"],
    "Dragon": ["Hero", "Wizard", "Princess"],
    "Hairy Ogre": ["Hero", "Dog", "Carpenter"],
    "High Cliff": ["Rope", "Castaway"],
    "Mysterious Lock": ["Key"],
    "Glowing Runes": ["Wizard", "Ancient Tome", "Scholar", "Fairy"],
    "Enchanted Mirror": ["Fairy", "Wizard", "Scholar", "Ancient Tome", "Crow"],
    "Waterfall": ["Crow", "Dog", "Carpenter"],
    "Ghost": ["Fairy", "Scholar"]
  };

  root.blockingItems = Object.keys(root.unblockingOptions);

  root.blockingMessages = {
    "Hole": "You find a portal, but its at the bottom of a deep hole. How to get down safely?",
    "Fire": "The portal is surrounded by a raging fire. How to make it through?",
    "Pond": "You think you can see a shining portal at the bottom of the pond. ",
    "Tangled Roots": "Behind a thick tangle of roots shines the light of a portal. Maybe you could cut your way througn?",
    "Thorn Patch": "A tangled maze of brambles obscures the portal. Its in the right place, but you'll need to find a way through.",
    "Fog of Darkness": "There's a portal in their somewhere. You just know it. But A magical darkness surrounds it, so you'll need som sense other than sight",
    "Dragon": "A Scaley Dragon guards the portal. You don't even need to ask to know you won't be allowed through",
    "Hairy Ogre": "A large ugly Ogre covered in hair has camped out near the portal",
    "High Cliff": "The portal is at the top of a high Cliff. How can you possibly get up there?",
    "Mysterious Lock": "A mysterious lock holds the portal shut. You'll need the key",
    "Glowing Runes": "A circle of magical runes surrounds to portal, creating a barrier keeping you out. You'll need magic of your own",
    "Enchanted Mirror": "Its a portal, but its not open yet. Must be some sort of magic",
    "Waterfall": "Their might be a portal behind that waterfall. But you'll need a way to find it and cross the water",
    "Ghost": "A forboding ghost hangs out near the portal. You'll need help to cross it"
  };

  root.followerMessages = {
    "Dog": "\"Woof Woof!\" ... the dog seems freindly enough ",
    "Fairy": "A dainty fairy approaches you and circles around you a few times in a judging manner",
    "Crow": "A strangly Friendly crow follows you from a few paces away... did you just hear him say 'hello'?",
    "Wizard": "The Old Man waves you off when you approach: 'I'm busy trying to solve this maze.' To you it just looks like he's sitting there.",
    "Hero": "The Warrior is busily making a campsite. As he works, he's happy to tell you about all his mighty exploits",
    "Princess": "The Princess seems to have a way with the small forest animals. How do they know she won't hurt them?",
    "Scholar": "The man is happy to talk 'This portal nexus was created by confluence of magic and artistry, but they never expected the intricacy we got.'",
    "Carpenter": "The man is working hard shaping what used to be a log into something useful.",
    "Castaway": "A big hairy man, with his skin bronzed from time in the sun and his wild hair long and unkept."
  };

  root.fearOptions = {
    "Dog": ["Ghost"],
    "Fairy": ["Dog", "Crow"],
    "Ghost": ["Fairy", "Scholar"],
    "Crow": ["Dog", "Carpenter"],
    "Wizard": ["Dog"],
    "Hero": ["Scholar", "Princess"],
    "Princess": [],
    "Scholar": [],
    "Carpenter": ["Ghost", "Fairy"],
    "Castaway": ["Ghost", "Crow"],
    "Dragon": ["Hero"]
  };

  root.numLocations = 20;
  root.connectionsPerLocation = 2;
  root.percentBlockedPortals = 0.4;
  root.itemsPerLocation = 0;

  // Ten levels. The maze grows from 15 rooms to 30. A fair maze is kept only
  // when the farthest room is at least minCrossings away and the shortest
  // walk there uses at least minGear items and companions together.
  root.LEVELS = [
    { rooms: 15, minCrossings: 8, minGear: 2 },
    { rooms: 17, minCrossings: 9, minGear: 2 },
    { rooms: 18, minCrossings: 10, minGear: 2 },
    { rooms: 20, minCrossings: 11, minGear: 2 },
    { rooms: 22, minCrossings: 12, minGear: 2 },
    { rooms: 23, minCrossings: 13, minGear: 3 },
    { rooms: 25, minCrossings: 14, minGear: 3 },
    { rooms: 27, minCrossings: 15, minGear: 3 },
    { rooms: 28, minCrossings: 16, minGear: 3 },
    { rooms: 30, minCrossings: 17, minGear: 3 }
  ];
})(typeof globalThis !== "undefined" ? globalThis : this);
