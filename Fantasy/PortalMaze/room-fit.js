(function (root) {
  // Which room names suit a thing found in the maze.
  // Names are the game's names. Beached is the whale on the sand, Haze is the lava
  // field, Claw is the bone pasture, Howl is the dark wood, Nest is the canopy.
  // prefer is a good home. avoid is a bad one. Anything unlisted is neutral.
  // A thing that can go almost anywhere still has a short avoid list.

  function row(prefer, avoid) {
    return {
      prefer: prefer.split(", "),
      avoid: avoid.split(", ")
    };
  }

  root.roomFit = {
    "Hole": row(
      "Cave, Hollow, Burrow, Glint, Crag, Spire, Boulder, Echo, Ice, Root, Groove, Ridge, Peak, Fang",
      "Pond, Tide, River, Cloud, Drift, Dusk, Vale, Leaf, Glade, Mist, Stalk, Nest, Whisper, Glow"
    ),
    "Fire": row(
      "Fire, Flame, Blaze, Ember, Cinder, Haze, Ash, Dust",
      "Pond, Ice, Tide, River, Frost, Wolf, Peak, Mist, Glade, Leaf, Vale, Stalk, Cloud, Nest, Branch"
    ),
    "Pond": row(
      "Pond, River, Tide, Mist, Stalk, Vale, Glade, Leaf, Nest, Fog, Wisp, Groove, Moon",
      "Fire, Flame, Blaze, Ember, Cinder, Haze, Ash, Dust, Drift, Dusk, Ice, Peak, Wolf, Frost, Cave"
    ),
    "Tangled Roots": row(
      "Root, Burrow, Howl, Nest, Branch, Leaf, Glade, Thorn, Stalk, Cave, Hollow, Ash, Fog, Groove",
      "Cloud, Peak, Ice, Drift, Dusk, Tide, Beached, Moon, Spire, Blaze, Haze, Cinder, Flame, Dust, Boulder"
    ),
    "Thorn Patch": row(
      "Thorn, Leaf, Howl, Glade, Nest, Branch, Vale, Stalk, Ash, Fog, Root, Groove",
      "Ice, Peak, Cloud, Tide, Beached, Haze, Flame, Fire, Blaze, Cinder, Ember, Drift, Dusk, Moon, Hollow"
    ),
    "Fog of Darkness": row(
      "Fog, Mist, Howl, Shadow, Wisp, Cave, Burrow, Hollow, Dusk, Moon, Ash, Storm, Glint, Echo",
      "Glade, Vale, Cloud, Peak, Blaze, Fire, Flame, Tide, Leaf, Stalk, Nest, Ridge, Spire, Dust, Boulder"
    ),
    "Dragon": row(
      "Cave, Crag, Haze, Cinder, Blaze, Flame, Fire, Ember, Fang, Spire, Peak, Boulder, Tiger, Ridge, Hollow, Glint",
      "Pond, Tide, River, Vale, Glade, Leaf, Nest, Cloud, Stalk, Mist, Fog, Whisper, Glow, Moon, Beached"
    ),
    "Hairy Ogre": row(
      "Howl, Cave, Burrow, Crag, Boulder, Ash, Thorn, Root, Ridge, Tiger, Hollow, Fog, Branch, Groove",
      "Whisper, Glow, Moon, Cloud, Vale, Tide, Pond, Shadow, Spire, Peak, Ice, Nest, Glade, Stone, Echo"
    ),
    "High Cliff": row(
      "Crag, Ridge, Spire, Peak, Boulder, Tiger, Echo, Fang, Blaze, Cinder, Haze, Storm, Moon, Dusk",
      "Burrow, Cave, Hollow, Root, Pond, Tide, River, Glade, Leaf, Nest, Stalk, Vale, Mist, Fog, Whisper"
    ),
    "Mysterious Lock": row(
      "Shadow, Hollow, Root, Stone, Whisper, Glow, Glint, Echo, Spire, Cave, Burrow, Ice, Moon",
      "River, Tide, Pond, Cloud, Drift, Peak, Blaze, Fire, Flame, Haze, Leaf, Nest, Stalk, Mist, Storm"
    ),
    "Glowing Runes": row(
      "Whisper, Glow, Shadow, Hollow, Moon, Wisp, Glint, Cave, Echo, Stone, Ice, Dusk, Ember",
      "River, Tide, Pond, Leaf, Nest, Stalk, Vale, Fire, Flame, Blaze, Haze, Thorn, Howl, Ash, Fog"
    ),
    "Enchanted Mirror": row(
      "Shadow, Whisper, Glow, Moon, Hollow, Ice, Pond, Tide, Root, Stone, Cave, Wisp, Dusk",
      "Fire, Flame, Blaze, Haze, Cinder, Ember, Storm, Thorn, Howl, Ash, Boulder, Crag, Peak, Ridge, Burrow"
    ),
    "Waterfall": row(
      "River, Tide, Crag, Ridge, Spire, Cave, Ice, Mist, Fog, Stalk, Vale, Groove, Echo, Peak",
      "Dust, Drift, Dusk, Ash, Fire, Flame, Blaze, Ember, Cinder, Haze, Hollow, Whisper, Shadow, Moon, Cloud"
    ),
    "Ghost": row(
      "Howl, Ash, Shadow, Moon, Dusk, Cave, Hollow, Burrow, Fog, Mist, Wisp, Fang, Claw, Echo, Ice",
      "Glade, Vale, Nest, Leaf, Stalk, Blaze, Fire, Flame, Cloud, Tide, Pond, River, Peak, Ridge, Spire"
    ),

    "Dog": row(
      "Glade, Howl, Wolf, Leaf, Ash, Thorn, Vale, Groove, Fog, Ridge, Burrow, River, Stalk, Nest, Branch",
      "Whisper, Glow, Shadow, Moon, Haze, Flame, Fire, Blaze, Cinder, Ice, Hollow, Spire, Cloud, Fang, Claw"
    ),
    "Fairy": row(
      "Glade, Nest, Thorn, Leaf, Vale, Stalk, Moon, Wisp, Whisper, Glow, Mist, Branch, Pond, Fog",
      "Haze, Fire, Flame, Blaze, Cinder, Ember, Ash, Claw, Fang, Cave, Burrow, Dust, Crag, Boulder, Ice"
    ),
    "Crow": row(
      "Ash, Claw, Fang, Howl, Beached, Dusk, Storm, Peak, Ridge, Crag, Branch, Leaf, Spire, Boulder",
      "Tide, Pond, River, Ice, Cave, Hollow, Burrow, Whisper, Glow, Shadow, Vale, Nest, Stalk, Mist, Cloud"
    ),
    "Wizard": row(
      "Whisper, Glow, Shadow, Hollow, Root, Cave, Glint, Moon, Wisp, Echo, Stone, Ice, Ember",
      "Tide, River, Pond, Fire, Flame, Blaze, Haze, Thorn, Howl, Peak, Drift, Beached, Stalk, Vale, Nest"
    ),
    "Hero": row(
      "Ridge, Crag, Peak, Glade, Vale, Storm, Tiger, Boulder, Spire, Echo, Stone, Drift, Groove, Fang",
      "Whisper, Glow, Burrow, Hollow, Pond, Tide, Nest, Thorn, Mist, Fog, Wisp, Shadow, Root, Ice, Cave"
    ),
    "Princess": row(
      "Vale, Thorn, Moon, Glade, Nest, Whisper, Glow, Tide, Pond, Cloud, Leaf, Stalk, Stone, Shadow",
      "Ash, Claw, Fang, Howl, Haze, Fire, Flame, Blaze, Cinder, Ember, Burrow, Cave, Dust, Crag, Boulder"
    ),
    "Scholar": row(
      "Root, Hollow, Shadow, Whisper, Glow, Stone, Cave, Glint, Echo, Ice, Moon, Spire",
      "Fire, Flame, Blaze, Haze, Storm, Thorn, Howl, Tide, River, Peak, Drift, Beached, Ash, Claw, Fang"
    ),
    "Carpenter": row(
      "Branch, Nest, Root, Leaf, Howl, Ash, Glade, Thorn, Stalk, Vale, Burrow, Hollow, Fog",
      "Ice, Peak, Haze, Fire, Flame, Blaze, Cinder, Tide, Cloud, Drift, Dusk, Moon, Fang, Claw, Whisper"
    ),
    "Castaway": row(
      "Beached, Tide, Drift, Dusk, River, Pond, Mist, Fog, Stalk, Groove, Crag, Spire, Peak, Storm, Cloud",
      "Burrow, Cave, Hollow, Whisper, Glow, Shadow, Haze, Flame, Fire, Blaze, Ember, Root, Glint, Fang, Ice"
    ),
    "Beast": row(
      "Howl, Cave, Burrow, Wolf, Thorn, Ash, Fang, Claw, Crag, Ridge, Hollow, Root, Fog, Tiger",
      "Whisper, Glow, Vale, Moon, Cloud, Shadow, Stone, Tide, Pond, Spire, Peak, Nest, Glade, Stalk, Leaf"
    ),

    "Key": row(
      "Shadow, Root, Hollow, Stone, Whisper, Glow, Cave, Burrow, Glint, Echo, Vale, Spire, Moon, Dust, Ridge",
      "River, Tide, Cloud, Blaze, Haze, Flame, Fire, Storm, Mist, Peak, Drift, Leaf, Nest, Stalk, Pond"
    ),
    "Bucket": row(
      "Pond, River, Tide, Fire, Flame, Blaze, Ember, Haze, Cinder, Hollow, Cave, Mist, Stalk, Vale, Groove",
      "Cloud, Peak, Moon, Whisper, Glow, Dusk, Drift, Fang, Claw, Spire, Echo, Shadow, Wolf, Frost, Dust"
    ),
    "Rope": row(
      "Crag, Ridge, Spire, Peak, Cave, Burrow, Hollow, Boulder, Tiger, Echo, Ice, Branch, Nest, Groove, Root",
      "Pond, Tide, River, Cloud, Whisper, Glow, Vale, Leaf, Stalk, Mist, Fog, Moon, Shadow, Dust, Drift"
    ),
    "Meat Scraps": row(
      "Howl, Cave, Burrow, Wolf, Glade, Ash, Thorn, Ridge, Crag, Vale, Groove, River, Beached, Fang, Claw",
      "Whisper, Glow, Moon, Cloud, Shadow, Ice, Hollow, Spire, Tide, Pond, Haze, Flame, Fire, Blaze, Cinder"
    ),
    "Axe": row(
      "Howl, Branch, Nest, Root, Leaf, Ash, Glade, Thorn, Stalk, Burrow, Vale, Groove, Hollow, Fog",
      "Ice, Peak, Tide, Cloud, Haze, Flame, Fire, Blaze, Cinder, Drift, Dusk, Moon, Fang, Whisper, Glow"
    ),
    "Sword": row(
      "Ridge, Crag, Stone, Shadow, Spire, Echo, Tiger, Vale, Glade, Storm, Peak, Boulder, Hollow, Root",
      "Pond, Tide, River, Nest, Leaf, Stalk, Mist, Cloud, Thorn, Burrow, Whisper, Glow, Wisp, Fog, Branch"
    ),
    "Ancient Tome": row(
      "Root, Hollow, Shadow, Whisper, Glow, Cave, Stone, Moon, Glint, Echo, Ice, Spire",
      "Fire, Flame, Blaze, Haze, Tide, River, Storm, Thorn, Peak, Drift, Beached, Ash, Howl, Nest, Stalk"
    ),
    "staff": row(
      "Whisper, Glow, Wisp, Moon, Shadow, Hollow, Cave, Root, Glint, Ember, Ice, Echo, Stone",
      "Tide, River, Fire, Flame, Blaze, Haze, Thorn, Peak, Drift, Beached, Vale, Nest, Stalk, Leaf, Howl"
    ),
    "Lantern": row(
      "Cave, Burrow, Hollow, Howl, Fog, Mist, Shadow, Glint, Ash, Dusk, Moon, Wisp, Root, Ice",
      "Glade, Vale, Cloud, Peak, Blaze, Fire, Flame, Tide, Leaf, Stalk, Nest, Ridge, Spire, Dust, Boulder"
    ),
    "Diamond Necklace": row(
      "Moon, Vale, Thorn, Whisper, Glow, Tide, Pond, Shadow, Stone, Nest, Cloud, Spire, Glade, Echo",
      "Ash, Claw, Fang, Howl, Haze, Fire, Flame, Blaze, Cinder, Ember, Burrow, Dust, Crag, Boulder, Groove"
    ),
    "Berries": row(
      "Glade, Leaf, Thorn, Nest, Branch, Vale, Stalk, Howl, Fog, Mist, Groove, River, Ash",
      "Ice, Peak, Haze, Fire, Flame, Blaze, Cinder, Ember, Drift, Dusk, Cave, Hollow, Whisper, Glow, Cloud"
    ),
    "Whistle": row(
      "Glade, Ridge, Vale, Peak, Wolf, Howl, Leaf, Stalk, Fog, Mist, Drift, Dusk, Storm, Cloud, Spire",
      "Cave, Burrow, Hollow, Whisper, Glow, Shadow, Haze, Flame, Fire, Blaze, Ice, Glint, Root, Fang, Claw"
    ),
    "Gold": row(
      "Cave, Hollow, Shadow, Spire, Echo, Stone, Glint, Moon, Whisper, Glow, Crag, Tiger, Root, Fang, Ember",
      "River, Tide, Pond, Cloud, Storm, Leaf, Nest, Stalk, Mist, Fog, Blaze, Fire, Flame, Haze, Drift"
    ),
    "Tools": row(
      "Root, Hollow, Branch, Nest, Burrow, Stone, Glint, Vale, Howl, Ash, Leaf, Shadow, Spire, Cave",
      "Cloud, Peak, Ice, Tide, Pond, River, Moon, Whisper, Glow, Haze, Flame, Fire, Blaze, Drift, Dusk"
    )
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
