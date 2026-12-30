(function (root) {
  // After the maze exists, name each room from what is inside it.
  // Count matches and unmatches against each possible name.
  // Fewest unmatches wins. Ties go to the most matches.
  // Names that are still tied are an even draw.
  // A name with neither is a valid result.

  function validateRoomFit() {
    const pool = root.namePool || [];
    const known = new Set(pool);
    const fit = root.roomFit || {};
    const problems = [];
    Object.keys(fit).forEach(thing => {
      const row = fit[thing];
      ["prefer", "avoid"].forEach(side => {
        const list = row[side] || [];
        const bounds = side === "prefer" ? [5, 20] : [5, 15];
        if (list.length < bounds[0] || list.length > bounds[1]) {
          problems.push(thing + " " + side + " has " + list.length);
        }
        const seen = new Set();
        list.forEach(name => {
          if (!known.has(name)) problems.push(thing + " " + side + " unknown room " + name);
          if (seen.has(name)) problems.push(thing + " " + side + " repeats " + name);
          seen.add(name);
        });
      });
      (row.prefer || []).forEach(name => {
        if ((row.avoid || []).indexOf(name) !== -1) problems.push(thing + " lists " + name + " both ways");
      });
    });
    if (problems.length) throw new Error("room fit:\n" + problems.join("\n"));
  }

  function contentsOf(world, room) {
    const seen = new Set();
    (world.roomItems[room] || []).forEach(item => seen.add(item));
    return Array.from(seen);
  }

  function tally(fit, contents, name) {
    let matches = 0;
    let unmatches = 0;
    contents.forEach(item => {
      const row = fit[item];
      if (!row) return;
      if (row.prefer.indexOf(name) !== -1) matches += 1;
      if (row.avoid.indexOf(name) !== -1) unmatches += 1;
    });
    return { matches: matches, unmatches: unmatches };
  }

  function better(next, prev) {
    if (next.unmatches !== prev.unmatches) return next.unmatches < prev.unmatches;
    return next.matches > prev.matches;
  }

  function same(a, b) {
    return a.unmatches === b.unmatches && a.matches === b.matches;
  }

  function pick(names) {
    return names[Math.floor(Math.random() * names.length)];
  }

  function combined(a, b) {
    return { matches: a.matches + b.matches, unmatches: a.unmatches + b.unmatches };
  }

  function bestAvailable(fit, contents, pool, used) {
    let best = null;
    let tied = [];
    pool.forEach(name => {
      if (used[name]) return;
      const value = tally(fit, contents, name);
      if (!best || better(value, best)) {
        best = value;
        tied = [name];
      } else if (same(value, best)) {
        tied.push(name);
      }
    });
    return tied.length ? pick(tied) : null;
  }

  function assignRoomNames(world) {
    const fit = root.roomFit;
    if (!fit) throw new Error("room fit is missing");
    const rooms = world.locationNames.slice();
    const pool = root.namePool.slice();
    const held = {};
    rooms.forEach(room => { held[room] = contentsOf(world, room); });

    const order = rooms.slice().sort((a, b) => {
      const peak = (room) => {
        let best = null;
        pool.forEach(name => {
          const value = tally(fit, held[room], name);
          if (!best || better(value, best)) best = value;
        });
        return best || { matches: 0, unmatches: 0 };
      };
      const left = peak(a);
      const right = peak(b);
      if (left.unmatches !== right.unmatches) return left.unmatches - right.unmatches;
      return right.matches - left.matches;
    });

    const used = {};
    const assigned = {};
    order.forEach(room => {
      const name = bestAvailable(fit, held[room], pool, used);
      assigned[room] = name;
      used[name] = true;
    });

    let improved = true;
    let guard = 0;
    while (improved && guard < 50) {
      improved = false;
      guard += 1;
      for (let i = 0; i < rooms.length; i++) {
        for (let j = i + 1; j < rooms.length; j++) {
          const a = rooms[i];
          const b = rooms[j];
          const before = combined(tally(fit, held[a], assigned[a]), tally(fit, held[b], assigned[b]));
          const after = combined(tally(fit, held[a], assigned[b]), tally(fit, held[b], assigned[a]));
          if (better(after, before)) {
            const swap = assigned[a];
            assigned[a] = assigned[b];
            assigned[b] = swap;
            improved = true;
          }
        }
        const room = rooms[i];
        let best = tally(fit, held[room], assigned[room]);
        let tied = [];
        pool.forEach(name => {
          if (used[name]) return;
          const value = tally(fit, held[room], name);
          if (better(value, best)) {
            best = value;
            tied = [name];
          } else if (tied.length && same(value, best)) {
            tied.push(name);
          }
        });
        if (tied.length) {
          const name = pick(tied);
          used[assigned[room]] = false;
          used[name] = true;
          assigned[room] = name;
          improved = true;
        }
      }
    }

    renameWorld(world, assigned);
    return world;
  }

  function renameWorld(world, mapping) {
    function mapName(name) {
      return mapping[name] || name;
    }

    const maze = {};
    Object.keys(world.maze).forEach(from => {
      maze[mapName(from)] = world.maze[from].map(mapName);
    });

    const roomItems = {};
    Object.keys(world.roomItems).forEach(room => {
      roomItems[mapName(room)] = world.roomItems[room];
    });

    const blockedPortals = {};
    Object.keys(world.blockedPortals).forEach(from => {
      const next = {};
      Object.keys(world.blockedPortals[from]).forEach(to => {
        next[mapName(to)] = world.blockedPortals[from][to];
      });
      blockedPortals[mapName(from)] = next;
    });

    const portalUnblockers = {};
    Object.keys(world.portalUnblockers).forEach(key => {
      const dash = key.lastIndexOf("-");
      const blocker = key.slice(0, dash);
      const room = key.slice(dash + 1);
      portalUnblockers[blocker + "-" + mapName(room)] = world.portalUnblockers[key];
    });

    world.maze = maze;
    world.roomItems = roomItems;
    world.blockedPortals = blockedPortals;
    world.portalUnblockers = portalUnblockers;
    world.locationNames = world.locationNames.map(mapName);
    world.currentLocation = mapName(world.currentLocation);
  }

  function rankRoomNames(contents, pool) {
    const fit = root.roomFit || {};
    const names = (pool && pool.length) ? pool.slice() : (root.namePool || []).slice();
    const held = contents || [];
    return names.map(name => {
      const value = tally(fit, held, name);
      return { name: name, matches: value.matches, unmatches: value.unmatches };
    }).sort((a, b) => {
      if (a.unmatches !== b.unmatches) return a.unmatches - b.unmatches;
      if (a.matches !== b.matches) return b.matches - a.matches;
      return a.name.localeCompare(b.name);
    });
  }

  function possibleRoomNames(contents, pool) {
    const ranked = rankRoomNames(contents, pool);
    if (!ranked.length) return [];
    const best = ranked[0];
    return ranked.filter(row => row.unmatches === best.unmatches && row.matches === best.matches);
  }

  if (root.namePool && root.roomFit) validateRoomFit();

  root.assignRoomNames = assignRoomNames;
  root.validateRoomFit = validateRoomFit;
  root.rankRoomNames = rankRoomNames;
  root.possibleRoomNames = possibleRoomNames;
})(typeof globalThis !== "undefined" ? globalThis : this);
