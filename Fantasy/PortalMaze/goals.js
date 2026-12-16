(function (root) {
  // The hardest room takes the most portal crossings to enter, including the
  // walk to pick up gear and bring a companion. A tie goes to fewer open entrances.
  function findHardestRoom(world) {
    const rooms = world.locationNames;
    const index = new Map(rooms.map((name, i) => [name, i]));
    const followerList = (world.creaturesThatFollow && world.creaturesThatFollow.length)
      ? world.creaturesThatFollow
      : (root.creaturesThatFollow || []);
    const followers = new Set(followerList);
    const keyItems = [];
    const party = [];
    const seenName = new Set();
    Object.values(world.portalUnblockers || {}).forEach(need => {
      if (!need || seenName.has(need)) return;
      seenName.add(need);
      if (followers.has(need)) party.push(need);
      else keyItems.push(need);
    });
    party.forEach(creature => {
      const lure = world.creatureFollowTarget[creature];
      if (lure && !followers.has(lure) && !keyItems.includes(lure)) keyItems.push(lure);
    });

    const itemBit = new Map(keyItems.map((name, i) => [name, 1 << i]));
    const partyBit = new Map(party.map((name, i) => [name, 1 << i]));
    const itemHome = new Map();
    const partyHome = new Map();
    rooms.forEach((room, ri) => {
      (world.roomItems[room] || []).forEach(item => {
        if (itemBit.has(item) && !itemHome.has(item)) itemHome.set(item, ri);
        if (partyBit.has(item) && !partyHome.has(item)) partyHome.set(item, ri);
      });
    });
    const roomItemsMask = rooms.map(() => 0);
    const roomPartyMask = rooms.map(() => 0);
    itemHome.forEach((ri, name) => { roomItemsMask[ri] |= itemBit.get(name); });
    partyHome.forEach((ri, name) => { roomPartyMask[ri] |= partyBit.get(name); });
    const lureBit = party.map(creature => itemBit.get(world.creatureFollowTarget[creature]) || 0);
    const edges = rooms.map(room => (world.maze[room] || []).map(dest => {
      const blocker = world.blockedPortals[room] && world.blockedPortals[room][dest];
      if (!blocker) return { to: index.get(dest), need: null };
      return { to: index.get(dest), need: world.portalUnblockers[blocker + "-" + room] || null };
    }));
    const openEntrances = {};
    rooms.forEach(name => { openEntrances[name] = 0; });
    rooms.forEach(from => {
      (world.maze[from] || []).forEach(to => {
        if (!(world.blockedPortals[from] && world.blockedPortals[from][to])) openEntrances[to]++;
      });
    });

    function canPass(from, edge, items, recruited) {
      if (!edge.need) return true;
      const bit = itemBit.get(edge.need);
      if (bit && (items & bit)) return true;
      const creature = partyBit.get(edge.need);
      if (creature !== undefined) {
        if (recruited & creature) return true;
        if (partyHome.get(edge.need) === from) return true;
      }
      if (itemHome.get(edge.need) === from) return true;
      return false;
    }

    function arrive(room, items, recruited) {
      const nextItems = items | roomItemsMask[room];
      let nextParty = recruited;
      party.forEach((creature, i) => {
        const bit = 1 << i;
        if (nextParty & bit) return;
        if ((roomPartyMask[room] & bit) && (!lureBit[i] || (nextItems & lureBit[i]))) nextParty |= bit;
      });
      return [nextItems, nextParty];
    }

    const start = index.get(world.currentLocation);
    const dist = new Array(rooms.length).fill(Infinity);
    dist[start] = 0;
    const [items0, party0] = arrive(start, 0, 0);
    const queue = [[start, items0, party0, 0]];
    const seen = new Set([start + ":" + items0 + ":" + party0]);
    while (queue.length) {
      const [room, held, withYou, steps] = queue.shift();
      const nextDist = steps + 1;
      edges[room].forEach(edge => {
        if (edge.to === undefined || !canPass(room, edge, held, withYou)) return;
        const [nextHeld, nextParty] = arrive(edge.to, held, withYou);
        if (nextDist < dist[edge.to]) dist[edge.to] = nextDist;
        const sig = edge.to + ":" + nextHeld + ":" + nextParty;
        if (seen.has(sig)) return;
        seen.add(sig);
        queue.push([edge.to, nextHeld, nextParty, nextDist]);
      });
    }

    let best = null;
    rooms.forEach((name, i) => {
      if (!Number.isFinite(dist[i])) return;
      const candidate = { room: name, dist: dist[i], entrances: openEntrances[name] || 0 };
      if (!best) {
        best = candidate;
        return;
      }
      const farther = candidate.dist > best.dist;
      const sameDistance = candidate.dist === best.dist;
      const fewerDoors = candidate.entrances < best.entrances;
      const sameDoors = candidate.entrances === best.entrances && candidate.room.localeCompare(best.room) < 0;
      if (farther || (sameDistance && (fewerDoors || sameDoors))) best = candidate;
    });
    return best || { room: world.currentLocation, dist: 0, entrances: openEntrances[world.currentLocation] || 0 };
  }

  function popcount(n) {
    let count = 0;
    let x = n;
    while (x) {
      x &= x - 1;
      count++;
    }
    return count;
  }

  // Fewest items and companions on a shortest walk to one room.
  // Pickup is optional and costs no crossing. A companion counts when they
  // join, or when they open a portal while standing in their own room.
  function gearToFarthest(world, targetName) {
    const rooms = world.locationNames;
    const index = new Map(rooms.map((name, i) => [name, i]));
    const followerList = (world.creaturesThatFollow && world.creaturesThatFollow.length)
      ? world.creaturesThatFollow
      : (root.creaturesThatFollow || []);
    const followers = new Set(followerList);
    const keyItems = [];
    const party = [];
    const seenName = new Set();
    Object.values(world.portalUnblockers || {}).forEach(need => {
      if (!need || seenName.has(need)) return;
      seenName.add(need);
      if (followers.has(need)) party.push(need);
      else keyItems.push(need);
    });
    party.forEach(creature => {
      const lure = world.creatureFollowTarget[creature];
      if (lure && !followers.has(lure) && !keyItems.includes(lure)) keyItems.push(lure);
    });

    const itemBit = new Map(keyItems.map((name, i) => [name, 1 << i]));
    const partyBit = new Map(party.map((name, i) => [name, 1 << i]));
    const itemHome = new Map();
    const partyHome = new Map();
    rooms.forEach((room, ri) => {
      (world.roomItems[room] || []).forEach(item => {
        if (itemBit.has(item) && !itemHome.has(item)) itemHome.set(item, ri);
        if (partyBit.has(item) && !partyHome.has(item)) partyHome.set(item, ri);
      });
    });
    const roomItemsMask = rooms.map(() => 0);
    const roomPartyMask = rooms.map(() => 0);
    itemHome.forEach((ri, name) => { roomItemsMask[ri] |= itemBit.get(name); });
    partyHome.forEach((ri, name) => { roomPartyMask[ri] |= partyBit.get(name); });
    const lureBit = party.map(creature => itemBit.get(world.creatureFollowTarget[creature]) || 0);
    const edges = rooms.map(room => (world.maze[room] || []).map(dest => {
      const blocker = world.blockedPortals[room] && world.blockedPortals[room][dest];
      if (!blocker) return { to: index.get(dest), need: null };
      return { to: index.get(dest), need: world.portalUnblockers[blocker + "-" + room] || null };
    }));

    function homeBit(from, edge, items, recruited) {
      if (!edge.need) return 0;
      const bit = itemBit.get(edge.need);
      if (bit && (items & bit)) return 0;
      const creature = partyBit.get(edge.need);
      if (creature !== undefined) {
        if (recruited & creature) return 0;
        if (partyHome.get(edge.need) === from) return creature;
      }
      if (itemHome.get(edge.need) === from) return 0;
      return -1;
    }

    function withParty(room, items, recruited) {
      let next = recruited;
      for (let i = 0; i < party.length; i++) {
        const bit = 1 << i;
        if (next & bit) continue;
        if ((roomPartyMask[room] & bit) && (!lureBit[i] || (items & lureBit[i]))) next |= bit;
      }
      return next;
    }

    const target = index.get(targetName);
    const start = index.get(world.currentLocation);
    if (target === undefined || start === undefined) return null;
    const seen = new Set();
    let layer = [];

    function add(into, room, items, recruited, home) {
      const key = room + ":" + items + ":" + recruited + ":" + home;
      if (seen.has(key)) return;
      seen.add(key);
      into.push(room, items, recruited, home);
    }

    add(layer, start, 0, withParty(start, 0, 0), 0);
    let best = null;

    while (layer.length) {
      const next = [];
      for (let i = 0; i < layer.length; i += 4) {
        const room = layer[i];
        const items = layer[i + 1];
        const recruited = layer[i + 2];
        const home = layer[i + 3];
        if (room === target) {
          const itemCount = popcount(items);
          const companionCount = popcount(recruited | home);
          const betterItems = best === null || itemCount < best.items;
          const sameItems = best !== null && itemCount === best.items && companionCount < best.companions;
          if (betterItems || sameItems) best = { items: itemCount, companions: companionCount };
          continue;
        }
        let rest = roomItemsMask[room] & ~items;
        while (rest) {
          const bit = rest & -rest;
          rest ^= bit;
          const nextItems = items | bit;
          add(layer, room, nextItems, withParty(room, nextItems, recruited), home);
        }
        edges[room].forEach(edge => {
          if (edge.to === undefined) return;
          const used = homeBit(room, edge, items, recruited);
          if (used < 0) return;
          add(next, edge.to, items, withParty(edge.to, items, recruited), home | used);
        });
      }
      if (best !== null) {
        return { items: best.items, companions: best.companions, total: best.items + best.companions };
      }
      layer = next;
    }
    return null;
  }

  root.findHardestRoom = findHardestRoom;
  root.gearToFarthest = gearToFarthest;
})(typeof globalThis !== "undefined" ? globalThis : this);
