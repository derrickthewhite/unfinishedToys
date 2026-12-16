/* Additions on top of the view copy. Generation is unchanged. */
(function () {
	function canvasPoint(event) {
		var canvas = event.target && event.target.tagName === "CANVAS"
			? event.target
			: event.currentTarget.querySelector("canvas");
		if (!canvas) return null;
		var rect = canvas.getBoundingClientRect();
		var scaleX = rect.width ? canvas.width / rect.width : 1;
		var scaleY = rect.height ? canvas.height / rect.height : 1;
		return {
			x: (event.clientX - rect.left) * scaleX,
			y: (event.clientY - rect.top) * scaleY,
			scaleX: scaleX,
			scaleY: scaleY
		};
	}

	function fingerRadius(base, scale) {
		if (scale <= 1.05) return base;
		return Math.max(base, 22 * scale);
	}

	function openSystem(system) {
		root.currentSystem(system);
		root.currentStar(system.stars()[0]);
		if (system.planets()[0]) root.currentPlanet(system.planets()[0]);
		draw();
	}

	function looseSector(p) {
		var systems = root.cosmos.systems();
		var slop = Math.max(4, 14 * p.scaleX);
		var best = null;
		var bestD = slop;
		for (var i = 0; i < systems.length; i++) {
			var system = systems[i];
			var d = distance(p.x, p.y, system.location.x() * 5, system.location.y() * 5);
			if (d <= bestD) {
				bestD = d;
				best = system;
			}
		}
		if (best) openSystem(best);
	}

	function looseSystem(p) {
		var planets = root.currentSystem().planets();
		for (var i = 0; i < planets.length; i++) {
			var planet = planets[i];
			if (!planet.orbit().center().displayPosition) continue;
			var radius = planet.type() == "asteroid" ? 15 : planet.drawnRadius();
			var displayPosition = planet.orbit().center().displayPosition(planet.orbit().distance());
			var starIndex = root.currentSystem().stars().indexOf(planet.orbit().center());
			if (distance(p.x, p.y, displayPosition, 50 + starIndex * 100) <= fingerRadius(radius, p.scaleX)) {
				root.currentPlanet(planet);
				draw();
				return;
			}
		}
	}

	function loosePlanet(p) {
		var planets = root.currentSystem().planets();
		for (var i = 0; i < planets.length; i++) {
			var planet = planets[i];
			if (planet.orbit().center().displayPosition) continue;
			if (planet.orbit().center() != root.currentPlanet()) continue;
			var radius = planet.type() == "asteroid" ? 15 : planet.drawnRadius();
			if (distance(p.x, p.y, planet.orbit().distance() * 30 + 15, 200) <= fingerRadius(radius * 5, p.scaleX)) {
				root.currentPlanet(planet);
				draw();
				return;
			}
		}
	}

	sectorCanvasClick = function (koContext, event) {
		if (sectorChart.suppress) {
			sectorChart.suppress = false;
			return;
		}
		var p = canvasPoint(event);
		if (!p) return;
		var systems = root.cosmos.systems();
		for (var i = 0; i < systems.length; i++) {
			var system = systems[i];
			if (distance(p.x, p.y, system.location.x() * 5, system.location.y() * 5) <= 4) {
				openSystem(system);
				return;
			}
		}
		looseSector(p);
	};

	systemCanvasClick = function (koContext, event) {
		var p = canvasPoint(event);
		if (!p) return;
		var beforePlanet = root.currentPlanet();
		var beforeStar = root.currentStar();
		handleSystemSelection(p.x, p.y);
		if (root.currentPlanet() !== beforePlanet || root.currentStar() !== beforeStar) return;
		if (p.scaleX <= 1.05) return;
		looseSystem(p);
	};

	planetCanvasClick = function (koContext, event) {
		var p = canvasPoint(event);
		if (!p) return;
		var before = root.currentPlanet();
		handlePlanetSelection(p.x, p.y);
		if (root.currentPlanet() !== before) return;
		if (p.scaleX <= 1.05) return;
		loosePlanet(p);
	};

	var baseLoad = load;
	load = function () {
		var apply = ko.applyBindings;
		ko.applyBindings = function (vm, node) {
			vm.catalogQuery = ko.observable("");
			vm.visibleSystems = ko.pureComputed(function () {
				var q = vm.catalogQuery().trim().toLowerCase();
				var all = vm.cosmos.systems();
				var list = !q ? all.slice() : all.filter(function (system) {
					return String(system.name() || "").toLowerCase().indexOf(q) !== -1;
				});
				return list;
			});
			installSort(vm);
			vm.onRowKey = function (data, event) {
				if (event.key === "Enter" || event.key === " ") {
					event.preventDefault();
					vm.events.systemClick(data);
					return false;
				}
				return true;
			};
			var prevClick = vm.events.systemClick;
			vm.events.systemClick = function (data) {
				prevClick(data);
				if (window.matchMedia("(max-width: 800px)").matches) {
					var maps = document.getElementById("maps");
					if (maps) maps.scrollIntoView({ behavior: "smooth", block: "start" });
				}
			};
			ko.applyBindings = apply;
			return apply(vm, node);
		};
		baseLoad();
	};

	function installSort(vm) {
		var key = ko.observable("");
		var dir = ko.observable(1);
		function num(value) {
			var n = Number(value);
			return n === n ? n : 0;
		}
		function starSize(system) {
			var star = system.stars()[0];
			return star ? num(star.mass()) : 0;
		}
		function apply(name, compare) {
			return function () {
				if (key() === name) dir(-dir());
				else {
					key(name);
					dir(name === "name" ? 1 : -1);
				}
				var sign = dir();
				vm.cosmos.systems(vm.cosmos.systems().slice().sort(function (a, b) {
					return sign * compare(a, b);
				}));
				draw();
			};
		}
		vm.sorting.key = key;
		vm.sorting.dir = dir;
		vm.sorting.label = function (id, title) {
			return ko.pureComputed(function () {
				if (key() !== id) return title;
				return title + (dir() > 0 ? " ↑" : " ↓");
			});
		};
		vm.sorting.extraLabel = ko.pureComputed(function () {
			if (key() === "size") return "Mass";
			if (key() === "resource") return "Res";
			if (key() === "habitability") return "Hab";
			return "";
		});
		vm.sorting.extraText = function (system) {
			if (key() === "size") {
				var star = system.stars()[0];
				return star ? sigFigs(star.mass(), 2) : "";
			}
			if (key() === "resource") return sigFigs(num(system.resourceValue()), 2);
			if (key() === "habitability") return sigFigs(num(system.habitability()), 2);
			return "";
		};
		vm.sorting.sortByName = apply("name", function (a, b) {
			return String(a.name()).localeCompare(String(b.name()));
		});
		vm.sorting.sortBySize = apply("size", function (a, b) {
			return starSize(a) - starSize(b);
		});
		vm.sorting.sortByHabitability = apply("habitability", function (a, b) {
			return num(a.habitability()) - num(b.habitability());
		});
		vm.sorting.sortByAffinity = apply("affinity", function (a, b) {
			return num(a.affinity()) - num(b.affinity());
		});
		vm.sorting.sortByPopulation = apply("population", function (a, b) {
			return num(a.population()) - num(b.population());
		});
		vm.sorting.sortByResource = apply("resource", function (a, b) {
			return num(a.resourceValue()) - num(b.resourceValue());
		});
	}

	var sectorChart = {
		scale: 1,
		x: 0,
		y: 0,
		suppress: false
	};

	function sectorFrame() { return document.getElementById("sectorFrame"); }
	function sectorCanvasEl() { return document.getElementById("sectorCanvas"); }

	function clampSectorChart() {
		var frame = sectorFrame();
		if (!frame) return;
		var w = frame.clientWidth * sectorChart.scale;
		var h = frame.clientHeight * sectorChart.scale;
		var fw = frame.clientWidth;
		var fh = frame.clientHeight;
		if (w <= fw + 1) sectorChart.x = (fw - w) / 2;
		else sectorChart.x = Math.min(0, Math.max(fw - w, sectorChart.x));
		if (h <= fh + 1) sectorChart.y = (fh - h) / 2;
		else sectorChart.y = Math.min(0, Math.max(fh - h, sectorChart.y));
	}

	function applySectorChart() {
		var canvas = sectorCanvasEl();
		if (!canvas) return;
		canvas.style.transformOrigin = "0 0";
		canvas.style.transform = "translate(" + sectorChart.x + "px," + sectorChart.y + "px) scale(" + sectorChart.scale + ")";
	}

	function fitSectorChart() {
		sectorChart.scale = 1;
		sectorChart.x = 0;
		sectorChart.y = 0;
		applySectorChart();
	}

	function zoomSectorChart(cx, cy, factor) {
		var next = Math.min(8, Math.max(1, sectorChart.scale * factor));
		var layoutX = (cx - sectorChart.x) / sectorChart.scale;
		var layoutY = (cy - sectorChart.y) / sectorChart.scale;
		sectorChart.scale = next;
		sectorChart.x = cx - layoutX * next;
		sectorChart.y = cy - layoutY * next;
		clampSectorChart();
		applySectorChart();
	}

	function bindSectorChart() {
		var frame = sectorFrame();
		if (!frame) return;
		var pointers = {};
		var drag = null;
		frame.addEventListener("wheel", function (event) {
			event.preventDefault();
			var rect = frame.getBoundingClientRect();
			var factor = event.deltaY < 0 ? 1.18 : 1 / 1.18;
			zoomSectorChart(event.clientX - rect.left, event.clientY - rect.top, factor);
		}, { passive: false });
		frame.addEventListener("pointerdown", function (event) {
			if (event.button !== 0 && event.pointerType === "mouse") return;
			pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
			frame.setPointerCapture(event.pointerId);
			drag = { x: event.clientX, y: event.clientY, moved: false };
		});
		frame.addEventListener("pointermove", function (event) {
			if (!pointers[event.pointerId]) return;
			var ids = Object.keys(pointers);
			if (ids.length >= 2) {
				var oldA = pointers[ids[0]];
				var oldB = pointers[ids[1]];
				var prev = Math.hypot(oldA.x - oldB.x, oldA.y - oldB.y) || 1;
				pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
				var a = pointers[ids[0]];
				var b = pointers[ids[1]];
				var next = Math.hypot(a.x - b.x, a.y - b.y) || 1;
				var rect = frame.getBoundingClientRect();
				zoomSectorChart((a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, next / prev);
				if (drag) drag.moved = true;
				return;
			}
			if (!drag || sectorChart.scale <= 1) return;
			var dx = event.clientX - drag.x;
			var dy = event.clientY - drag.y;
			if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
			if (!drag.moved) return;
			sectorChart.x += dx;
			sectorChart.y += dy;
			drag.x = event.clientX;
			drag.y = event.clientY;
			clampSectorChart();
			applySectorChart();
		});
		function endPointer(event) {
			delete pointers[event.pointerId];
			if (drag && drag.moved) sectorChart.suppress = true;
			if (Object.keys(pointers).length === 0) drag = null;
		}
		frame.addEventListener("pointerup", endPointer);
		frame.addEventListener("pointercancel", endPointer);
		frame.addEventListener("click", function (event) {
			if (!sectorChart.suppress) return;
			sectorChart.suppress = false;
			event.preventDefault();
			event.stopImmediatePropagation();
		}, true);
		document.getElementById("chartZoomIn").addEventListener("click", function () {
			zoomSectorChart(frame.clientWidth / 2, frame.clientHeight / 2, 1.4);
		});
		document.getElementById("chartZoomOut").addEventListener("click", function () {
			zoomSectorChart(frame.clientWidth / 2, frame.clientHeight / 2, 1 / 1.4);
		});
		document.getElementById("chartZoomFit").addEventListener("click", fitSectorChart);
		window.addEventListener("resize", function () {
			clampSectorChart();
			applySectorChart();
		});
		fitSectorChart();
	}

	bindSectorChart();

	document.getElementById("copySeed").addEventListener("click", function () {
		var input = document.getElementById("seed");
		var value = input.value;
		var button = document.getElementById("copySeed");
		var previous = button.textContent;
		function mark() {
			button.textContent = "Copied";
			setTimeout(function () { button.textContent = previous; }, 1200);
		}
		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(value).then(mark).catch(function () {
				input.focus();
				input.select();
			});
		} else {
			input.focus();
			input.select();
		}
	});
})();
