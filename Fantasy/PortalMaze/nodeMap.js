  const mapCanvas = document.getElementById("map-canvas");
  const ctx = mapCanvas.getContext("2d");
  const hoverInfo = document.getElementById("hover-info");
  const arrangeNodesButton = document.getElementById("arrangeNodesButton");
  const nodePositions = {};
  const nodeSize = 35;
  let dragNode = null;
  let offsetX, offsetY;
  let shakeMap = false;
  let shakeTimer = 0;
  let panning = false;
  let panLast = null;
  const view = { x: 0, y: 0, scale: 1 };
  let layoutIter = 0;
  let layoutSeenCount = 0;
  let layoutKey = "";
  const layoutIters = 160;

  function fitCanvas() {
    const rect = mapCanvas.getBoundingClientRect();
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (w < 2 || h < 2) return;
    if (Math.abs(mapCanvas.width - w) < 2 && Math.abs(mapCanvas.height - h) < 2) return;
    const sx = mapCanvas.width ? w / mapCanvas.width : 1;
    const sy = mapCanvas.height ? h / mapCanvas.height : 1;
    mapCanvas.width = w;
    mapCanvas.height = h;
    for (const name in nodePositions) {
      nodePositions[name].x *= sx;
      nodePositions[name].y *= sy;
    }
    view.x *= sx;
    view.y *= sy;
  }

  const parchment = new Image();
  parchment.onload = () => {
    if (!drawingMap) drawMap();
  };

  function drawParchment() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!(parchment.complete && parchment.naturalWidth)) {
      ctx.fillStyle = "#e6d3a8";
      ctx.fillRect(0, 0, mapCanvas.width, mapCanvas.height);
      return;
    }
    const scale = Math.max(mapCanvas.width / parchment.naturalWidth, mapCanvas.height / parchment.naturalHeight);
    const w = parchment.naturalWidth * scale;
    const h = parchment.naturalHeight * scale;
    ctx.drawImage(parchment, (mapCanvas.width - w) / 2, (mapCanvas.height - h) / 2, w, h);
  }

  function drawMap() {
    if (drawingMap) return;
    if (typeof locationNames === "undefined" || typeof visited === "undefined" || typeof maze === "undefined") return;
    drawingMap = true;
    try {
    fitCanvas();
    ensureLayout();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
    drawParchment();
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    // Shafts sit under the rooms. Heads are drawn after the icons so they stay visible.
    const arrowHeads = [];
    visited.forEach(from => {
      maze[from].forEach(to => {
        if (seen.has(to)) {
          const fromPos = nodePositions[from];
          const toPos = nodePositions[to];
		  const color = (blockedPortals[from] && blockedPortals[from][to])?"#f00": "#333";
          if (fromPos && toPos) {
            const walked = typeof traveled !== "undefined" && traveled.has(from + "\t" + to);
            drawArrowShaft(fromPos.x, fromPos.y, toPos.x, toPos.y, color, !walked);
            arrowHeads.push({ x1: fromPos.x, y1: fromPos.y, x2: toPos.x, y2: toPos.y, color: color });
          }
        }
      });
    });

	// Draw nodes
	seen.forEach(name => {
	  const pos = nodePositions[name];

	  if (pos) {
		drawRoomNode(name, pos);

		const items = (roomItems[name] || []).filter((item) => !getParty().includes(item));
		if (items.length > 0 && visited.has(name)) {
		  const token = 32;
		  const overlap = 8;
		  const orbit = nodeSize + token / 2 - overlap;
		  const step = 2 * Math.asin(Math.min(1, (token + 2) / (2 * orbit)));
		  const start = Math.PI / 2 - step * (items.length - 1) / 2;
		  items.forEach((item, index) => {
			const angle = start + step * index;
			const x = pos.x + Math.cos(angle) * orbit;
			const y = pos.y + Math.sin(angle) * orbit;
			drawToken(ctx, tokenImage(item, name), x, y, token, FACE_ZOOM[item]);
		  });
		}

		ctx.font = "bold 11px sans-serif";
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.lineWidth = 3;
		ctx.strokeStyle = "rgba(20, 12, 8, 0.9)";
		ctx.strokeText(name, pos.x, pos.y + nodeSize - 12);
		ctx.fillStyle = "#fff";
		ctx.fillText(name, pos.x, pos.y + nodeSize - 12);
		ctx.lineWidth = 1;
	  }
	});
    arrowHeads.forEach(arrow => drawArrowHead(arrow.x1, arrow.y1, arrow.x2, arrow.y2, arrow.color));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    } finally {
      drawingMap = false;
    }
  }

  const roomShots = {};
  const tokenShots = {};
  let drawingMap = false;
  parchment.src = "assets/map-parchment.jpg";

  // Focus point is a fraction of the picture. Zoom is how far to push in on that point.
  const FACE_ZOOM = {
    Dog: { x: 0.5, y: 0.4, zoom: 1.45 },
    Fairy: { x: 0.5, y: 0.26, zoom: 2 },
    Crow: { x: 0.55, y: 0.26, zoom: 1.75 },
    Wizard: { x: 0.5, y: 0.28, zoom: 1.85 },
    Hero: { x: 0.5, y: 0.22, zoom: 2.1 },
    Princess: { x: 0.46, y: 0.24, zoom: 1.95 },
    Scholar: { x: 0.5, y: 0.26, zoom: 1.9 },
    Carpenter: { x: 0.48, y: 0.2, zoom: 2.05 },
    Castaway: { x: 0.5, y: 0.28, zoom: 1.8 },
    Dragon: { x: 0.2, y: 0.3, zoom: 2.6 },
    "Hairy Ogre": { x: 0.4, y: 0.18, zoom: 2.2 },
    Ghost: { x: 0.5, y: 0.12, zoom: 3.2 }
  };

  function tokenSrc(item, room) {
    if (typeof PARTY_PICTURES !== "undefined" && PARTY_PICTURES[item]) return PARTY_PICTURES[item];
    if (typeof ITEM_PICTURES !== "undefined" && ITEM_PICTURES[item]) return ITEM_PICTURES[item];
    if (typeof obstaclePicture === "function") return obstaclePicture(item, room);
    return "";
  }

  function tokenImage(item, room) {
    const src = tokenSrc(item, room);
    if (!src) return null;
    if (tokenShots[src]) return tokenShots[src];
    const img = new Image();
    img.onload = () => {
      if (!drawingMap) drawMap();
    };
    img.src = src;
    tokenShots[src] = img;
    return img;
  }

  function drawToken(ctx, img, x, y, diameter, crop) {
    const radius = diameter / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#fff";
    ctx.fillRect(x - radius, y - radius, diameter, diameter);
    if (img && img.complete && img.naturalWidth) {
      if (crop) {
        const zoom = crop.zoom || 1;
        const side = Math.min(img.naturalWidth, img.naturalHeight) / zoom;
        const focusX = crop.x == null ? 0.5 : crop.x;
        const focusY = crop.y == null ? 0.5 : crop.y;
        const sx = Math.max(0, Math.min(img.naturalWidth - side, img.naturalWidth * focusX - side / 2));
        const sy = Math.max(0, Math.min(img.naturalHeight - side, img.naturalHeight * focusY - side / 2));
        ctx.drawImage(img, sx, sy, side, side, x - radius, y - radius, diameter, diameter);
      } else {
        const scale = Math.min(diameter / img.naturalWidth, diameter / img.naturalHeight);
        const w = img.naturalWidth * scale;
        const h = img.naturalHeight * scale;
        ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
      }
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "#24180f";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function showRoomContents(name) {
    hoverInfo.replaceChildren();
    if (!name || !visited.has(name)) return;
    const row = document.createElement("div");
    row.className = "hover-contents";
    (roomItems[name] || []).forEach(item => {
      const src = tokenSrc(item, name);
      if (!src) return;
      const token = document.createElement("div");
      token.className = "hover-token";
      const img = document.createElement("img");
      img.alt = "";
      img.draggable = false;
      img.src = src;
      const crop = FACE_ZOOM[item];
      if (crop) {
        token.classList.add("face");
        token.style.setProperty("--fx", crop.x);
        token.style.setProperty("--fy", crop.y);
        token.style.setProperty("--zoom", crop.zoom);
      }
      token.appendChild(img);
      row.appendChild(token);
    });
    hoverInfo.appendChild(row);
  }

  function roomFile(name) {
    const art = name === "Haze" ? "lava" : name;
    return "assets/rooms/room-" + String(art).toLowerCase() + ".jpg";
  }

  function mapRoomShot(name) {
    if (roomShots[name]) return roomShots[name];
    const img = new Image();
    img.onload = () => {
      if (!drawingMap) drawMap();
    };
    img.src = roomFile(name);
    roomShots[name] = img;
    return img;
  }

  function drawRoomNode(name, pos) {
    const img = mapRoomShot(name);
    const ready = img.complete && img.naturalWidth;
    ctx.save();
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, nodeSize, 0, 2 * Math.PI);
    ctx.clip();
    if (ready) {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - side) / 2;
      const sy = (img.naturalHeight - side) / 2;
      ctx.drawImage(img, sx, sy, side, side, pos.x - nodeSize, pos.y - nodeSize, nodeSize * 2, nodeSize * 2);
      if (!visited.has(name)) {
        ctx.fillStyle = "rgba(48, 44, 40, 0.42)";
        ctx.fillRect(pos.x - nodeSize, pos.y - nodeSize, nodeSize * 2, nodeSize * 2);
      }
    } else {
      ctx.fillStyle = name === currentLocation ? "orange" : visited.has(name) ? "lightblue" : "#d5d0c8";
      ctx.fillRect(pos.x - nodeSize, pos.y - nodeSize, nodeSize * 2, nodeSize * 2);
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, nodeSize, 0, 2 * Math.PI);
    if (!visited.has(name)) {
      ctx.save();
      ctx.strokeStyle = "#7a5cff";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.setLineDash([2, 8]);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = "#24180f";
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      ctx.stroke();
    }
    if (name === currentLocation) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, nodeSize + 4, 0, 2 * Math.PI);
      ctx.strokeStyle = "#e07a00";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    if (name === hardestRoom && visited.has(name)) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, nodeSize + (name === currentLocation ? 8 : 4), 0, 2 * Math.PI);
      ctx.strokeStyle = "#c9a227";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.lineWidth = 1;
  }

  function arrowTip(x1, y1, x2, y2) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    return {
      angle: angle,
      x: x2 - Math.cos(angle) * nodeSize,
      y: y2 - Math.sin(angle) * nodeSize
    };
  }

  function drawArrowShaft(x1, y1, x2, y2, color, dashed) {
    const tip = arrowTip(x1, y1, x2, y2);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(tip.x, tip.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash(dashed ? [8, 6] : []);
    ctx.stroke();
    ctx.restore();
  }

  function drawArrowHead(x1, y1, x2, y2, color) {
    const tip = arrowTip(x1, y1, x2, y2);
    const headlen = 12;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(tip.x - headlen * Math.cos(tip.angle - Math.PI / 6), tip.y - headlen * Math.sin(tip.angle - Math.PI / 6));
    ctx.lineTo(tip.x - headlen * Math.cos(tip.angle + Math.PI / 6), tip.y - headlen * Math.sin(tip.angle + Math.PI / 6));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function screenPoint(event) {
    const rect = mapCanvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (mapCanvas.width / rect.width),
      y: (event.clientY - rect.top) * (mapCanvas.height / rect.height)
    };
  }

  function canvasPoint(event) {
    const screen = screenPoint(event);
    return {
      x: (screen.x - view.x) / view.scale,
      y: (screen.y - view.y) / view.scale
    };
  }

  function initMap() {
    layoutKey = "";
    drawMap();
  }

  mapCanvas.addEventListener("mousedown", e => {
    if (e.button !== 0) return;
    e.preventDefault();
    const point = canvasPoint(e);
    const x = point.x;
    const y = point.y;
    for (const name in nodePositions) {
      if (!seen.has(name)) continue;
      const pos = nodePositions[name];
      if ((x - pos.x) ** 2 + (y - pos.y) ** 2 < nodeSize ** 2) {
        dragNode = name;
        offsetX = x - pos.x;
        offsetY = y - pos.y;
        panning = false;
        return;
      }
    }
    panning = true;
    panLast = screenPoint(e);
    mapCanvas.classList.add("panning");
  });

mapCanvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  const screen = screenPoint(event);
  const world = canvasPoint(event);
  const next = Math.min(2.8, Math.max(0.35, view.scale * (event.deltaY < 0 ? 1.12 : 1 / 1.12)));
  view.x = screen.x - world.x * next;
  view.y = screen.y - world.y * next;
  view.scale = next;
  drawMap();
}, { passive: false });
  
mapCanvas.addEventListener("mousemove", (e) => {
  const point = canvasPoint(e);
  const mx = point.x;
  const my = point.y;

  if (dragNode) {
    nodePositions[dragNode].x = mx - offsetX;
    nodePositions[dragNode].y = my - offsetY;
    drawMap();
    return;
  }

  if (panning && panLast) {
    const screen = screenPoint(e);
    view.x += screen.x - panLast.x;
    view.y += screen.y - panLast.y;
    panLast = screen;
    drawMap();
    return;
  }

  // Hover detection for node item info
  let hovering = false;
  for (const name in nodePositions) {
    if (!seen.has(name)) continue;
    const { x, y } = nodePositions[name];
    if (Math.hypot(x - mx, y - my) < nodeSize) {
      showRoomContents(name);
      hovering = true;
      break;
    }
  }
  if (!hovering) hoverInfo.replaceChildren();
});


  function endDrag() {
    dragNode = null;
    panning = false;
    panLast = null;
    mapCanvas.classList.remove("panning");
  }
  mapCanvas.addEventListener("mouseup", endDrag);
  mapCanvas.addEventListener("mouseleave", () => {
    endDrag();
    hoverInfo.replaceChildren();
  });
  
  // Double click to travel if legal
mapCanvas.addEventListener("dblclick", (e) => {
  const point = canvasPoint(e);
  const mx = point.x;
  const my = point.y;

  for (const name in nodePositions) {
    if (!seen.has(name)) continue;
    const { x, y } = nodePositions[name];
    if (Math.hypot(x - mx, y - my) < nodeSize) {
      if (maze[currentLocation]?.includes(name)) {
        let blocker = blockedPortals[currentLocation] && blockedPortals[currentLocation][name]? blockedPortals[currentLocation][name] : undefined;
        if(blocker){
          unblocker = portalUnblockers[blocker+'-'+currentLocation]
        }
        if(!blocker || inventory.includes[unblocker] || roomItems[currentLocation].includes(unblocker)){

          crossPortal(currentLocation, name);
        }
      }
      break;
    }
  }
});

document.getElementById("raiseMap").addEventListener("click", () => {
  const stage = document.getElementById("stage");
  const open = stage.classList.toggle("map-mode");
  document.getElementById("raiseMap").textContent = open ? "Close map" : "Map Mode";
  requestAnimationFrame(() => drawMap());
});

new ResizeObserver(() => drawMap()).observe(document.getElementById("map-dock"));

arrangeNodesButton.addEventListener("click", () => {
	settleFullMap();
	drawMap();
});

	// Linked rooms pull along the portal. Unlinked rooms only push apart when they overlap.
	function layoutPass(names, iter, linkAll) {
		const margin = 72;
		const minGap = nodeSize * 2 + 22;
		const width = mapCanvas.width;
		const height = mapCanvas.height;
		const usableW = Math.max(40, width - margin * 2);
		const usableH = Math.max(40, height - margin * 2);
		const k = Math.sqrt((usableW * usableH) / names.length);
		const heat = Math.pow(1 - iter / layoutIters, 1.15);
		const temperature = 0.2 * k * heat;
		const disp = {};

		names.forEach(name => {
			disp[name] = { x: 0, y: 0 };
		});

		for (let i = 0; i < names.length; i++) {
			for (let j = i + 1; j < names.length; j++) {
				const a = names[i];
				const b = names[j];
				let dx = nodePositions[a].x - nodePositions[b].x;
				let dy = nodePositions[a].y - nodePositions[b].y;
				let dist = Math.hypot(dx, dy);
				if (dist < 0.1) {
					dx = 1;
					dy = 0.15;
					dist = Math.hypot(dx, dy);
				}
				const force = (k * k) / dist;
				const ux = dx / dist;
				const uy = dy / dist;
				disp[a].x += ux * force;
				disp[a].y += uy * force;
				disp[b].x -= ux * force;
				disp[b].y -= uy * force;
			}
		}

		const sources = linkAll ? names : Array.from(visited);
		sources.forEach(from => {
			if (!disp[from] || !maze[from]) return;
			maze[from].forEach(to => {
				if (!disp[to] || to === from) return;
				const dx = nodePositions[to].x - nodePositions[from].x;
				const dy = nodePositions[to].y - nodePositions[from].y;
				const dist = Math.hypot(dx, dy) || 0.1;
				const force = (dist * dist) / k * 0.6;
				const ux = dx / dist;
				const uy = dy / dist;
				disp[from].x += ux * force;
				disp[from].y += uy * force;
				disp[to].x -= ux * force;
				disp[to].y -= uy * force;
			});
		});

		names.forEach(name => {
			const dist = Math.hypot(disp[name].x, disp[name].y) || 1;
			const step = Math.min(dist, temperature);
			nodePositions[name].x += disp[name].x / dist * step;
			nodePositions[name].y += disp[name].y / dist * step;
		});

		for (let i = 0; i < names.length; i++) {
			for (let j = i + 1; j < names.length; j++) {
				const a = names[i];
				const b = names[j];
				let dx = nodePositions[a].x - nodePositions[b].x;
				let dy = nodePositions[a].y - nodePositions[b].y;
				let dist = Math.hypot(dx, dy);
				if (dist < 0.1) {
					dx = 1;
					dy = 0;
					dist = 1;
				}
				if (dist >= minGap) continue;
				const push = (minGap - dist) * 0.35;
				const ux = dx / dist;
				const uy = dy / dist;
				nodePositions[a].x += ux * push;
				nodePositions[a].y += uy * push;
				nodePositions[b].x -= ux * push;
				nodePositions[b].y -= uy * push;
			}
		}

		let minX = Infinity;
		let maxX = -Infinity;
		let minY = Infinity;
		let maxY = -Infinity;
		names.forEach(name => {
			minX = Math.min(minX, nodePositions[name].x);
			maxX = Math.max(maxX, nodePositions[name].x);
			minY = Math.min(minY, nodePositions[name].y);
			maxY = Math.max(maxY, nodePositions[name].y);
		});
		const fits = maxX - minX <= width - margin * 2 && maxY - minY <= height - margin * 2;
		const shiftX = fits ? width / 2 - (minX + maxX) / 2 : 0;
		const shiftY = fits ? height / 2 - (minY + maxY) / 2 : 0;
		names.forEach(name => {
			nodePositions[name].x = Math.max(margin, Math.min(width - margin, nodePositions[name].x + shiftX));
			nodePositions[name].y = Math.max(margin, Math.min(height - margin, nodePositions[name].y + shiftY));
		});
	}

	function graphKey() {
		if (typeof locationNames === "undefined" || !locationNames || !locationNames.length || typeof maze === "undefined" || !maze) return "";
		return locationNames.join("\n") + "\n" + locationNames.map(name => (maze[name] || []).join(",")).join(";");
	}

	function stopShake() {
		shakeMap = false;
		if (shakeTimer) {
			clearTimeout(shakeTimer);
			shakeTimer = 0;
		}
		arrangeNodesButton.textContent = "Shake";
	}

	// Run the shake to completion on every room and portal, then keep the
	// coordinates. Drawing still shows only rooms the player has found.
	function settleFullMap() {
		fitCanvas();
		if (mapCanvas.width < 80 || mapCanvas.height < 80) return false;
		const names = locationNames.slice();
		if (names.length < 2) return false;

		stopShake();
		const keep = new Set(names);
		for (const name in nodePositions) {
			if (!keep.has(name)) delete nodePositions[name];
		}

		const radius = Math.min(mapCanvas.width, mapCanvas.height) * 0.32;
		let angle = 0;
		const step = (2 * Math.PI) / names.length;
		names.forEach(name => {
			nodePositions[name] = {
				x: mapCanvas.width / 2 + radius * Math.cos(angle),
				y: mapCanvas.height / 2 + radius * Math.sin(angle)
			};
			angle += step;
		});

		for (let iter = 0; iter < layoutIters; iter++) {
			layoutPass(names, iter, true);
		}

		layoutKey = graphKey();
		layoutIter = 0;
		layoutSeenCount = 0;
		view.x = 0;
		view.y = 0;
		view.scale = 1;
		return true;
	}

	function ensureLayout() {
		const key = graphKey();
		if (!key || key === layoutKey) return;
		settleFullMap();
	}

	function layoutMap() {
		drawMap();
		if (mapCanvas.width < 80 || mapCanvas.height < 80) {
			if (shakeMap) shakeTimer = setTimeout(layoutMap, 100);
			return;
		}

		const names = Array.from(seen).filter(name => nodePositions[name]);
		if (names.length !== layoutSeenCount) {
			if (layoutSeenCount > 0) layoutIter = Math.min(layoutIter, 100);
			layoutSeenCount = names.length;
		}

		if (names.length >= 2) {
			for (let step = 0; step < 4 && layoutIter < layoutIters; step++) {
				layoutPass(names, layoutIter);
				layoutIter++;
			}
		}

		drawMap();
		if (shakeMap && layoutIter < layoutIters) shakeTimer = setTimeout(layoutMap, 40);
		else shakeTimer = 0;
	}

  const originalShowLocation = showLocation;
  showLocation = function(location, add) {
    originalShowLocation(location, add);
    drawMap();
    if (shakeMap && !shakeTimer) layoutMap();
  };

onArtReady(function () {
  if (typeof seen !== "undefined" && seen && seen.size) drawMap();
});
