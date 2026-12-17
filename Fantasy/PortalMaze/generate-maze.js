(function (root) {
  function random() {
    return Math.random();
  }

  function generateMaze(seed) {
    Math.seedrandom(seed);

    const numLocations = root.numLocations;
    const connectionsPerLocation = root.connectionsPerLocation;
    const percentBlockedPortals = root.percentBlockedPortals;
    const itemsPerLocation = root.itemsPerLocation;
    const totalConnections = numLocations * connectionsPerLocation;
    const totalBlocks = Math.floor(totalConnections * percentBlockedPortals);
    const totalLooseItems = numLocations * itemsPerLocation;

    const namePool = root.namePool;
    const unblockingOptions = root.unblockingOptions;
    const blockingItems = root.blockingItems;
    const followOptions = root.followOptions;
    const allItems = root.objectItems.concat(root.featureAndCreatureItems);
    const creaturesThatFollow = root.creaturesThatFollow;

    const shuffledNames = namePool.slice().sort(() => random() - 0.5);
    const locationNames = shuffledNames.slice(0, numLocations);

    const maze = {};
    const roomItems = {};
    const blockedPortals = {};
    const portalUnblockers = {};
    const creatureFollowTarget = {};
    const usedItems = [];

    locationNames.forEach(name => {
      maze[name] = [];
      roomItems[name] = [];
    });

    for (let i = 0; i < locationNames.length - 1; i++) {
      maze[locationNames[i]].push(locationNames[i + 1]);
    }
    maze[locationNames[locationNames.length - 1]].push(locationNames[0]);

    let addedConnections = locationNames.length - 1;
    let guard = 0;
    while (addedConnections < totalConnections) {
      if (++guard > 100000) return null;
      const from = locationNames[Math.floor(random() * numLocations)];
      const to = locationNames[Math.floor(random() * numLocations)];
      if (from !== to && !maze[from].includes(to)) {
        maze[from].push(to);
        addedConnections++;
      }
    }

    for (const room in maze) {
      maze[room].sort();
    }

    function placeItemRandomly(item, notHere) {
      const legalLocations = locationNames.filter(name => name !== notHere);
      const name = legalLocations[Math.floor(random() * legalLocations.length)];
      roomItems[name].push(item);

      if (creaturesThatFollow.includes(item)) {
        const options = followOptions[item];
        const chosenItem = options[Math.floor(random() * options.length)];
        creatureFollowTarget[item] = chosenItem;
        if (!usedItems.includes(chosenItem)) {
          placeItemRandomly(chosenItem, name);
          usedItems.push(chosenItem);
        }
      }
    }

    let blockedPortalCount = 0;
    guard = 0;
    while (blockedPortalCount < totalBlocks) {
      if (++guard > 100000) return null;
      const from = locationNames[Math.floor(random() * locationNames.length)];
      const destinations = maze[from].filter(location => !blockedPortals[from] || !blockedPortals[from][location]);
      if (destinations.length > 1) {
        const to = destinations[Math.floor(random() * destinations.length)];
        const blocker = blockingItems[Math.floor(random() * blockingItems.length)];
        if (!blockedPortals[from]) blockedPortals[from] = {};
        blockedPortals[from][to] = blocker;
        roomItems[from].push(blocker);

        const unblockOptions = unblockingOptions[blocker];
        const unblocker = unblockOptions[Math.floor(random() * unblockOptions.length)];
        if (!usedItems.includes(unblocker)) {
          placeItemRandomly(unblocker, from);
          usedItems.push(unblocker);
        }
        portalUnblockers[blocker + "-" + from] = unblocker;
        blockedPortalCount++;
      }
    }

    let looseItems = 0;
    while (totalLooseItems > looseItems) {
      const item = allItems[Math.floor(random() * allItems.length)];
      placeItemRandomly(item);
      looseItems++;
    }

    const distances = analyzeDistancesFrom(locationNames[0], maze);
    const blockedEntrances = Object.keys(blockedPortals)
      .map(to => blockedPortals[to])
      .map(portals => Object.keys(portals))
      .flat()
      .reduce((counts, element) => {
        counts[element] = (counts[element] || 0) + 1;
        return counts;
      }, {});
    const entrances = Object.keys(maze)
      .map(to => maze[to])
      .flat()
      .reduce((counts, element) => {
        counts[element] = (counts[element] || 0) + 1;
        return counts;
      }, {});

    const analysis = Object.keys(distances).map(key => ({
      room: key,
      distance: distances[key],
      entrances: entrances[key],
      blockedEntrances: blockedEntrances[key] ? blockedEntrances[key] : 0,
      unblockedEntrances: entrances[key] - (blockedEntrances[key] ? blockedEntrances[key] : 0),
      exits: maze[key].length,
      blockedExits: Object.keys(blockedPortals[key] ? blockedPortals[key] : []).length,
      unblockedExits: maze[key].length - Object.keys(blockedPortals[key] ? blockedPortals[key] : []).length
    }));

    analysis.sort((a, b) =>
      Math.sqrt(a.unblockedEntrances) + Math.sqrt(a.unblockedExits) -
      Math.sqrt(b.unblockedEntrances) - Math.sqrt(b.unblockedExits)
    );

    const currentLocation = analysis.pop().room;

    const world = {
      seed,
      maze,
      locationNames,
      roomItems,
      blockedPortals,
      portalUnblockers,
      creatureFollowTarget,
      currentLocation,
      objectItems: root.objectItems,
      handsRequired: root.handsRequired,
      followHands: root.followHands,
      creaturesThatFollow: root.creaturesThatFollow
    };
    if (typeof root.assignRoomNames === "function") root.assignRoomNames(world);
    return world;
  }

  function analyzeDistancesFrom(start, graph) {
    const distances = {};
    const queue = [[start, 0]];
    const sofar = new Set();
    while (queue.length > 0) {
      const [node, dist] = queue.shift();
      if (sofar.has(node)) continue;
      sofar.add(node);
      distances[node] = dist;
      for (const neighbor of graph[node]) {
        if (!sofar.has(neighbor)) {
          queue.push([neighbor, dist + 1]);
        }
      }
    }
    return distances;
  }

  function analyzeDistances(start) {
    return analyzeDistancesFrom(start, maze);
  }

  root.generateMaze = generateMaze;
  root.analyzeDistances = analyzeDistances;
})(typeof globalThis !== "undefined" ? globalThis : this);
