// Optional tutorial. Remove the tutorial.js script tag in DoorMaze.html to take this out.
(function () {
  const pages = [
    {
      title: "The goal",
      body: "There are two ways to win. Visit every place, or reach the hardest room and use the Master Portal there. The room you are in fills the page. The map along the bottom is only what you have found, and the move count is how many portals you have taken."
    },
    {
      title: "One-way portals",
      body: "A portal only goes one direction. Don't count on walking back the way you came. The map remembers rooms you have visited. Drag the circles apart when they pile up."
    },
    {
      title: "Blocked portals",
      body: "Some portals are shut by an obstacle in the room. Click the obstacle to read what is in the way. The right item or person opens it, and you keep what you used. Unblocking Options lists every match."
    },
    {
      title: "Hands",
      body: "You have two hands. A few things take a hand, and a few take both. Zero-hand things are free to carry. Drop something in the room you are in if you need the space."
    },
    {
      title: "Company",
      body: "Some people and animals will follow you if you carry what they want. A few of them lend you extra hands. They only come along while you still have that thing. Follow Options lists every lure."
    }
  ];

  const style = document.createElement("style");
  style.textContent = `
    #tutorial-open {
      position: fixed;
      left: 12px;
      bottom: 12px;
      z-index: 1001;
      padding: 8px 12px;
      border-radius: 999px;
      border: 1px solid #6d5a8e;
      background: #f7f3ea;
      cursor: pointer;
    }
    #tutorial-panel {
      position: fixed;
      left: 12px;
      bottom: 56px;
      z-index: 1001;
      width: min(420px, calc(100vw - 24px));
      background: #fffdf8;
      border: 1px solid #6d5a8e;
      border-radius: 12px;
      padding: 16px 16px 12px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
    }
    #tutorial-panel.hidden { display: none; }
    #tutorial-panel h2 { margin: 0 0 8px; font-size: 18px; }
    #tutorial-panel p { margin: 0 0 14px; line-height: 1.4; }
    #tutorial-nav { display: flex; justify-content: space-between; gap: 8px; }
    #tutorial-nav button { cursor: pointer; }
  `;
  document.head.appendChild(style);

  const open = document.createElement("button");
  open.id = "tutorial-open";
  open.type = "button";
  open.textContent = "How to play";

  const panel = document.createElement("div");
  panel.id = "tutorial-panel";
  panel.className = "hidden";
  const title = document.createElement("h2");
  const body = document.createElement("p");
  const nav = document.createElement("div");
  nav.id = "tutorial-nav";
  const prev = document.createElement("button");
  prev.type = "button";
  prev.textContent = "Back";
  const pageLabel = document.createElement("span");
  const next = document.createElement("button");
  next.type = "button";
  next.textContent = "Next";
  nav.append(prev, pageLabel, next);
  panel.append(title, body, nav);

  let page = 0;

  function render() {
    title.textContent = pages[page].title;
    body.textContent = pages[page].body;
    pageLabel.textContent = (page + 1) + " / " + pages.length;
    prev.disabled = page === 0;
    next.textContent = page === pages.length - 1 ? "Close" : "Next";
  }

  function setOpen(isOpen) {
    panel.classList.toggle("hidden", !isOpen);
    if (isOpen) {
      page = 0;
      render();
    }
  }

  open.addEventListener("click", () => {
    setOpen(panel.classList.contains("hidden"));
  });
  prev.addEventListener("click", () => {
    if (page > 0) {
      page -= 1;
      render();
    }
  });
  next.addEventListener("click", () => {
    if (page === pages.length - 1) {
      setOpen(false);
      return;
    }
    page += 1;
    render();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") setOpen(false);
  });

  document.body.append(open, panel);
})();
