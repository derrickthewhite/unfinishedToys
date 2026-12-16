(function (root) {
  const CONFIG_LIMIT = 80000;

  // The generator is unchanged. A maze is fair when one walk visits every room,
  // and every way of arriving somewhere — carrying what you can — can still
  // reach any room that walk has not already been to.
  function verifyMaze(world) {
    const rooms = world.locationNames;
    const roomIndex = new Map(rooms.map((name, index) => [name, index]));
    const roomCount = rooms.length;
    const fullVisit = (1 << roomCount) - 1;
    const objectSet = new Set(world.objectItems);
    const followerSet = new Set(world.creaturesThatFollow);
    const itemHome = new Map();
    const creatureHome = new Map();

    rooms.forEach(room => {
      (world.roomItems[room] || []).forEach(item => {
        if (objectSet.has(item) && !itemHome.has(item)) itemHome.set(item, roomIndex.get(room));
        if (followerSet.has(item) && !creatureHome.has(item)) creatureHome.set(item, roomIndex.get(room));
      });
    });

    const heavies = [...itemHome.keys()].filter(name => (world.handsRequired[name] || 0) > 0);
    const lights = [...itemHome.keys()].filter(name => (world.handsRequired[name] || 0) === 0);
    const creatures = [...creatureHome.keys()];
    const heavyIndex = new Map(heavies.map((name, index) => [name, index]));
    const creatureIndex = new Map(creatures.map((name, index) => [name, index]));
    const lightsInRoom = rooms.map(() => 0);
    lights.forEach((name, index) => {
      lightsInRoom[itemHome.get(name)] |= 1 << index;
    });

    function holds(name, lightMask, heavy) {
      const heavyBit = heavyIndex.get(name);
      if (heavyBit !== undefined) return (heavy & (1 << heavyBit)) !== 0;
      const lightBit = lights.indexOf(name);
      if (lightBit !== -1) return (lightMask & (1 << lightBit)) !== 0;
      return false;
    }

    function weight(heavy) {
      let total = 0;
      heavies.forEach((name, index) => {
        if (heavy & (1 << index)) total += world.handsRequired[name];
      });
      return total;
    }

    function capacity(recruited) {
      let hands = 2;
      creatures.forEach((name, index) => {
        if (recruited & (1 << index)) hands += world.followHands[name] || 0;
      });
      return hands;
    }

    function lureName(creature) {
      return world.creatureFollowTarget[creature];
    }

    function withParty(room, lightMask, heavy, recruited) {
      let next = recruited;
      creatures.forEach((name, index) => {
        const lure = lureName(name);
        const here = (next & (1 << index)) !== 0 || creatureHome.get(name) === room;
        if (here && lure && holds(lure, lightMask, heavy)) next |= 1 << index;
      });
      return next;
    }

    function creaturePresent(name, room, recruited) {
      const index = creatureIndex.get(name);
      if (index === undefined) return false;
      if (recruited & (1 << index)) return true;
      return creatureHome.get(name) === room;
    }

    function itemStillHere(name, room, lightMask, heavy, discarded) {
      if (itemHome.get(name) !== room) return false;
      if (holds(name, lightMask, heavy)) return false;
      const heavyBit = heavyIndex.get(name);
      if (heavyBit !== undefined && (discarded & (1 << heavyBit))) return false;
      return true;
    }

    function canPass(from, to, lightMask, heavy, discarded, recruited) {
      const blocker = world.blockedPortals[rooms[from]] && world.blockedPortals[rooms[from]][rooms[to]];
      if (!blocker) return true;
      const need = world.portalUnblockers[blocker + "-" + rooms[from]];
      if (!need) return false;
      if (holds(need, lightMask, heavy)) return true;
      if (creaturePresent(need, from, recruited)) return true;
      if (itemStillHere(need, from, lightMask, heavy, discarded)) return true;
      return false;
    }

    function keepsFollower(heavyBit, recruited) {
      const name = heavies[heavyBit];
      return creatures.some((creature, index) => {
        if ((recruited & (1 << index)) === 0) return false;
        return lureName(creature) === name;
      });
    }

    const configs = [];
    const forward = [];
    const configKey = new Map();
    const seenEdge = new Set();

    function intern(room, heavy, discarded, recruited, lightMask) {
      recruited = withParty(room, lightMask, heavy, recruited);
      if (weight(heavy) > capacity(recruited)) return -1;
      const key = room + "|" + heavy + "|" + discarded + "|" + recruited + "|" + lightMask;
      const existing = configKey.get(key);
      if (existing !== undefined) return existing;
      if (configs.length >= CONFIG_LIMIT) return -2;
      const id = configs.length;
      configKey.set(key, id);
      configs.push({ room, heavy, discarded, recruited, lightMask });
      forward.push([]);
      return id;
    }

    function link(from, to) {
      if (to < 0) return to;
      const mark = from * 1000003 + to;
      if (seenEdge.has(mark)) return to;
      seenEdge.add(mark);
      forward[from].push(to);
      return to;
    }

    function expand(id) {
      const state = configs[id];
      const hands = capacity(state.recruited);
      const load = weight(state.heavy);
      let overflow = false;

      heavies.forEach((name, index) => {
        const bit = 1 << index;
        if (state.heavy & bit) return;
        if (state.discarded & bit) return;
        if (itemHome.get(name) !== state.room) return;
        const cost = world.handsRequired[name];
        if (load + cost <= hands) {
          const next = link(id, intern(state.room, state.heavy | bit, state.discarded, state.recruited, state.lightMask));
          if (next === -2) overflow = true;
          return;
        }
        heavies.forEach((dropName, dropIndex) => {
          const dropBit = 1 << dropIndex;
          if ((state.heavy & dropBit) === 0) return;
          if (keepsFollower(dropIndex, state.recruited)) return;
          const nextHeavy = (state.heavy & ~dropBit) | bit;
          if (weight(nextHeavy) > hands) return;
          const next = link(id, intern(state.room, nextHeavy, state.discarded | dropBit, state.recruited, state.lightMask));
          if (next === -2) overflow = true;
        });
      });

      (world.maze[rooms[state.room]] || []).forEach(destName => {
        const dest = roomIndex.get(destName);
        if (!canPass(state.room, dest, state.lightMask, state.heavy, state.discarded, state.recruited)) return;
        const next = link(id, intern(dest, state.heavy, state.discarded, state.recruited, state.lightMask | lightsInRoom[dest]));
        if (next === -2) overflow = true;
      });

      return overflow;
    }

    const startRoom = roomIndex.get(world.currentLocation);
    const startId = intern(startRoom, 0, 0, 0, lightsInRoom[startRoom]);
    if (startId < 0) return { ok: false, reason: "gave up while checking", states: 0 };

    const built = [startId];
    for (let cursor = 0; cursor < built.length; cursor++) {
      if (expand(built[cursor])) {
        return { ok: false, reason: "gave up while checking", states: configs.length };
      }
      while (built.length < configs.length) built.push(built.length);
    }

    const reach = descendantRooms(configs, forward);
    const intersection = arrivalIntersection(configs, forward, startId);
    if ((intersection[startId] | reach[startId]) !== fullVisit) {
      return { ok: false, reason: "no route visits every room", states: configs.length };
    }
    for (let id = 0; id < configs.length; id++) {
      if ((intersection[id] | reach[id]) !== fullVisit) {
        return {
          ok: false,
          reason: "a path gets stuck",
          states: configs.length,
          where: rooms[configs[id].room]
        };
      }
    }

    if (!hasCoveringWalk(configs, forward, startId, fullVisit)) {
      return { ok: false, reason: "no route visits every room", states: configs.length };
    }

    return { ok: true, reason: "fair", states: configs.length };
  }

  function descendantRooms(configs, forward) {
    const count = configs.length;
    const index = new Array(count).fill(-1);
    const low = new Array(count).fill(0);
    const stack = [];
    const onStack = new Array(count).fill(false);
    const component = new Array(count).fill(-1);
    let stamp = 0;
    let componentCount = 0;

    function visit(node) {
      index[node] = low[node] = stamp++;
      stack.push(node);
      onStack[node] = true;
      forward[node].forEach(next => {
        if (index[next] === -1) {
          visit(next);
          low[node] = Math.min(low[node], low[next]);
        } else if (onStack[next]) {
          low[node] = Math.min(low[node], index[next]);
        }
      });
      if (low[node] === index[node]) {
        while (true) {
          const member = stack.pop();
          onStack[member] = false;
          component[member] = componentCount;
          if (member === node) break;
        }
        componentCount++;
      }
    }

    for (let node = 0; node < count; node++) {
      if (index[node] === -1) visit(node);
    }

    const componentRooms = new Array(componentCount).fill(0);
    const componentNext = Array.from({ length: componentCount }, () => new Set());
    configs.forEach((config, id) => {
      componentRooms[component[id]] |= 1 << config.room;
      forward[id].forEach(next => {
        if (component[next] !== component[id]) componentNext[component[id]].add(component[next]);
      });
    });

    const componentReach = componentRooms.slice();
    for (let id = 0; id < componentCount; id++) {
      componentNext[id].forEach(next => {
        componentReach[id] |= componentReach[next];
      });
    }

    return configs.map((config, id) => componentReach[component[id]]);
  }

  function arrivalIntersection(configs, forward, startId) {
    const known = new Array(configs.length).fill(false);
    const intersection = new Array(configs.length).fill(0);
    const queued = new Array(configs.length).fill(false);
    known[startId] = true;
    intersection[startId] = 1 << configs[startId].room;
    const queue = [startId];
    queued[startId] = true;

    while (queue.length) {
      const id = queue.pop();
      queued[id] = false;
      forward[id].forEach(next => {
        const via = intersection[id] | (1 << configs[next].room);
        if (!known[next]) {
          known[next] = true;
          intersection[next] = via;
          queue.push(next);
          queued[next] = true;
        } else if ((intersection[next] & via) !== intersection[next]) {
          intersection[next] &= via;
          if (!queued[next]) {
            queue.push(next);
            queued[next] = true;
          }
        }
      });
    }

    return intersection;
  }

  function hasCoveringWalk(configs, forward, startId, fullVisit) {
    const best = configs.map(() => []);
    const queue = [];

    function consider(id, visited) {
      if (visited === fullVisit) return true;
      const list = best[id];
      for (let i = 0; i < list.length; i++) {
        if ((list[i] & visited) === visited) return false;
      }
      for (let i = list.length - 1; i >= 0; i--) {
        if ((visited & list[i]) === list[i]) list.splice(i, 1);
      }
      list.push(visited);
      queue.push(id, visited);
      return false;
    }

    if (consider(startId, 1 << configs[startId].room)) return true;
    let cursor = 0;
    while (cursor < queue.length) {
      const id = queue[cursor++];
      const visited = queue[cursor++];
      const nexts = forward[id];
      for (let i = 0; i < nexts.length; i++) {
        const next = nexts[i];
        if (consider(next, visited | (1 << configs[next].room))) return true;
      }
    }
    return false;
  }

  root.verifyMaze = verifyMaze;
})(typeof globalThis !== "undefined" ? globalThis : this);
