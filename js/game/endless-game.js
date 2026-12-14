(function () {
  "use strict";

  var canvas = document.getElementById("gameCanvas");
  var ctx = canvas.getContext("2d");
  var W = canvas.width;
  var H = canvas.height;

  var panel = document.getElementById("gamePanel");
  var panelTitle = document.getElementById("panelTitle");
  var panelText = document.getElementById("panelText");
  var startButton = document.getElementById("startButton");
  var pauseButton = document.getElementById("pauseButton");
  var muteButton = document.getElementById("muteButton");
  var scare = document.getElementById("scare");

  var hudHearts = document.getElementById("hudHearts");
  var hudStage = document.getElementById("hudStage");
  var hudLanterns = document.getElementById("hudLanterns");
  var hudTime = document.getElementById("hudTime");
  var hudBest = document.getElementById("hudBest");
  var stageBanner = document.getElementById("stageBanner");

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var keys = Object.create(null);
  var pointer = { active: false, x: 0, y: 0 };
  var state = "menu";
  var stage = 1;
  var score = 0;
  var elapsed = 0;
  var totalElapsed = 0;
  var spawnTimer = 1;
  var lastTime = performance.now();
  var player;
  var zombies;
  var lanterns;
  var particles;
  var walls;
  var gate;
  var scareTimer;
  var bannerTimer;
  var audioContext;
  var muted = false;
  var bestStage = Number(localStorage.getItem("bluestain-best-stage") || 1);
  var bestScore = Number(localStorage.getItem("bluestain-best-score") || 0);

  function makeAudio() {
    if (!audioContext) {
      var Audio = window.AudioContext || window.webkitAudioContext;
      if (Audio) audioContext = new Audio();
    }
    if (audioContext && audioContext.state === "suspended") audioContext.resume();
  }

  function tone(frequency, duration, volume, type) {
    if (muted) return;
    makeAudio();
    if (!audioContext) return;
    var now = audioContext.currentTime;
    var oscillator = audioContext.createOscillator();
    var gain = audioContext.createGain();
    oscillator.type = type || "triangle";
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume || 0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  function growl() {
    if (muted) return;
    makeAudio();
    if (!audioContext) return;
    var now = audioContext.currentTime;
    var oscillator = audioContext.createOscillator();
    var gain = audioContext.createGain();
    var filter = audioContext.createBiquadFilter();
    oscillator.type = "sawtooth";
    oscillator.frequency.setValueAtTime(150, now);
    oscillator.frequency.exponentialRampToValueAtTime(38, now + 1.1);
    filter.type = "lowpass";
    filter.frequency.value = 240;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.28, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 1.24);
  }

  function showScare(line) {
    if (reduceMotion) return;
    var label = scare.querySelector("h2");
    if (label) label.textContent = line || "BLUESTAIN";
    growl();
    scare.classList.add("on");
    clearTimeout(scareTimer);
    scareTimer = setTimeout(function () { scare.classList.remove("on"); }, 1050);
  }

  function randomSeeded(seed) {
    var value = seed % 2147483647;
    if (value <= 0) value += 2147483646;
    return function () {
      value = value * 16807 % 2147483647;
      return (value - 1) / 2147483646;
    };
  }

  function overlapsRect(x, y, radius, rect) {
    var nearestX = Math.max(rect.x, Math.min(x, rect.x + rect.w));
    var nearestY = Math.max(rect.y, Math.min(y, rect.y + rect.h));
    return Math.hypot(x - nearestX, y - nearestY) < radius;
  }

  function validPoint(x, y, radius) {
    if (x < 28 || y < 28 || x > W - 28 || y > H - 28) return false;
    for (var i = 0; i < walls.length; i++) {
      if (overlapsRect(x, y, radius + 8, walls[i])) return false;
    }
    return true;
  }

  function makeLevel(level) {
    var rand = randomSeeded(7127 + level * 104729);
    walls = [];

    var wallCount = Math.min(12, 3 + Math.floor(level / 2));
    for (var i = 0; i < wallCount; i++) {
      var horizontal = rand() > 0.42;
      var w = horizontal ? 100 + rand() * 150 : 24 + rand() * 28;
      var h = horizontal ? 24 + rand() * 28 : 90 + rand() * 150;
      var x = 110 + rand() * (W - 220 - w);
      var y = 70 + rand() * (H - 140 - h);

      if (Math.abs(y + h / 2 - H / 2) < 82 && x > W - 220) continue;
      if (Math.hypot(x + w / 2 - 90, y + h / 2 - H / 2) < 120) continue;
      walls.push({ x: x, y: y, w: w, h: h, style: rand() > 0.5 ? "stone" : "iron" });
    }

    gate = { x: W - 54, y: H / 2, w: 28, h: 176 };

    lanterns = [];
    var attempts = 0;
    while (lanterns.length < 5 && attempts < 1000) {
      attempts++;
      var lx = 100 + rand() * (W - 220);
      var ly = 70 + rand() * (H - 140);
      if (!validPoint(lx, ly, 22)) continue;
      if (Math.hypot(lx - 90, ly - H / 2) < 100) continue;
      if (Math.hypot(lx - gate.x, ly - gate.y) < 130) continue;
      if (lanterns.some(function (item) { return Math.hypot(item.x - lx, item.y - ly) < 90; })) continue;
      lanterns.push({ x: lx, y: ly, taken: false, phase: rand() * 6.28 });
    }

    player = player || { x: 90, y: H / 2, r: 13, vx: 0, vy: 0, angle: 0 };
    player.x = 90;
    player.y = H / 2;
    player.vx = 0;
    player.vy = 0;
    player.hp = 3;
    player.invulnerable = 0;
  }

  function resetRun() {
    stage = 1;
    score = 0;
    elapsed = 0;
    totalElapsed = 0;
    zombies = [];
    particles = [];
    spawnTimer = 1;
    player = null;
    makeLevel(stage);
    updateHud();
  }

  function startRun() {
    resetRun();
    state = "playing";
    panel.hidden = true;
    makeAudio();
    showStage();
  }

  function showStage() {
    stageBanner.textContent = "Stage " + stage;
    stageBanner.classList.add("show");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { stageBanner.classList.remove("show"); }, 1600);
  }

  function updateHud() {
    var hp = player ? player.hp : 3;
    hudHearts.textContent = "♥".repeat(Math.max(0, hp)) + (hp < 3 ? "♥".repeat(3 - hp).replace(/♥/g, "♡") : "");
    hudStage.textContent = String(stage);
    var picked = lanterns ? lanterns.filter(function (item) { return item.taken; }).length : 0;
    hudLanterns.textContent = picked + "/5";
    var seconds = Math.floor(totalElapsed + elapsed);
    hudTime.textContent = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
    hudBest.textContent = String(Math.max(bestStage, stage));
  }

  function saveRecords() {
    if (stage > bestStage) {
      bestStage = stage;
      localStorage.setItem("bluestain-best-stage", String(bestStage));
    }
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem("bluestain-best-score", String(bestScore));
    }
  }

  function spawnZombie() {
    var side = Math.floor(Math.random() * 4);
    var x;
    var y;
    if (side === 0) { x = 28; y = 70 + Math.random() * (H - 140); }
    if (side === 1) { x = W - 28; y = 70 + Math.random() * (H - 140); }
    if (side === 2) { x = 80 + Math.random() * (W - 160); y = 28; }
    if (side === 3) { x = 80 + Math.random() * (W - 160); y = H - 28; }

    if (!validPoint(x, y, 17) || Math.hypot(x - player.x, y - player.y) < 170) return;
    var small = Math.random() < 0.48;
    zombies.push({
      x: x,
      y: y,
      r: small ? 12 : 17,
      speed: (small ? 78 : 58) + stage * 6,
      phase: Math.random() * 6.28,
      tall: !small,
      hit: 0
    });
  }

  function burst(x, y, color, count) {
    for (var i = 0; i < count; i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = 40 + Math.random() * 160;
      particles.push({ x: x, y: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .5 + Math.random() * .6, color: color, r: 2 + Math.random() * 3 });
    }
  }

  function moveCircle(entity, dx, dy, radius) {
    var nextX = entity.x + dx;
    if (nextX - radius >= 18 && nextX + radius <= W - 18) {
      var blockedX = false;
      for (var i = 0; i < walls.length; i++) {
        if (overlapsRect(nextX, entity.y, radius, walls[i])) { blockedX = true; break; }
      }
      if (!blockedX) entity.x = nextX;
    }

    var nextY = entity.y + dy;
    if (nextY - radius >= 18 && nextY + radius <= H - 18) {
      var blockedY = false;
      for (var j = 0; j < walls.length; j++) {
        if (overlapsRect(entity.x, nextY, radius, walls[j])) { blockedY = true; break; }
      }
      if (!blockedY) entity.y = nextY;
    }
  }

  function nextStage() {
    totalElapsed += elapsed;
    score += 500 + stage * 100;
    stage++;
    elapsed = 0;
    zombies = [];
    particles = [];
    spawnTimer = 1;
    makeLevel(stage);
    saveRecords();
    updateHud();
    showStage();
    tone(440, .18, .12, "triangle");
  }

  function endRun() {
    state = "dead";
    saveRecords();
    updateHud();
    panel.hidden = false;
    panelTitle.textContent = "THE NIGHT WON";
    panelText.textContent = "You reached stage " + stage + " and scored " + score + ". Best stage: " + bestStage + " · Best score: " + bestScore + ".";
    startButton.textContent = "Run again";
    showScare("YOU SHOULD HAVE RUN");
  }

  function update(dt) {
    elapsed += dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;

    var mx = 0;
    var my = 0;
    if (keys.ArrowLeft || keys.a) mx -= 1;
    if (keys.ArrowRight || keys.d) mx += 1;
    if (keys.ArrowUp || keys.w) my -= 1;
    if (keys.ArrowDown || keys.s) my += 1;

    if (!mx && !my && pointer.active) {
      var dx = pointer.x - player.x;
      var dy = pointer.y - player.y;
      var distance = Math.hypot(dx, dy);
      if (distance > 10) { mx = dx / distance; my = dy / distance; }
    }

    var magnitude = Math.hypot(mx, my);
    if (magnitude) {
      mx /= magnitude;
      my /= magnitude;
      player.angle = Math.atan2(my, mx);
    }

    var speed = 205;
    player.vx += (mx * speed - player.vx) * Math.min(1, dt * 13);
    player.vy += (my * speed - player.vy) * Math.min(1, dt * 13);
    moveCircle(player, player.vx * dt, player.vy * dt, player.r);

    lanterns.forEach(function (lantern) {
      if (lantern.taken) return;
      if (Math.hypot(lantern.x - player.x, lantern.y - player.y) < 30) {
        lantern.taken = true;
        score += 100;
        burst(lantern.x, lantern.y, "#bdff72", 18);
        tone(660, .28, .11, "triangle");
      }
    });

    spawnTimer -= dt;
    var maxZombies = Math.min(24, 4 + stage * 2);
    if (spawnTimer <= 0 && zombies.length < maxZombies) {
      spawnZombie();
      spawnTimer = Math.max(.38, 2.1 - stage * .08);
    }

    zombies.forEach(function (zombie) {
      zombie.phase += dt * 4;
      var dx = player.x - zombie.x;
      var dy = player.y - zombie.y;
      var distance = Math.hypot(dx, dy) || 1;
      var wobble = Math.sin(zombie.phase) * .24;
      var nx = dx / distance + wobble * (dy / distance);
      var ny = dy / distance - wobble * (dx / distance);
      var norm = Math.hypot(nx, ny) || 1;
      moveCircle(zombie, nx / norm * zombie.speed * dt, ny / norm * zombie.speed * dt, zombie.r);

      if (player.invulnerable <= 0 && Math.hypot(zombie.x - player.x, zombie.y - player.y) < zombie.r + player.r) {
        player.hp -= 1;
        player.invulnerable = 1.5;
        burst(player.x, player.y, "#ff3448", 20);
        var angle = Math.atan2(player.y - zombie.y, player.x - zombie.x);
        player.vx = Math.cos(angle) * 260;
        player.vy = Math.sin(angle) * 260;
        showScare(player.hp <= 1 ? "ONE BREATH LEFT" : "TOUCHING YOU");
        if (player.hp <= 0) endRun();
      }
    });

    for (var i = particles.length - 1; i >= 0; i--) {
      var particle = particles[i];
      particle.life -= dt;
      if (particle.life <= 0) particles.splice(i, 1);
      else { particle.x += particle.vx * dt; particle.y += particle.vy * dt; particle.vx *= .96; particle.vy *= .96; }
    }

    var picked = lanterns.filter(function (lantern) { return lantern.taken; }).length;
    if (picked === lanterns.length) {
      if (player.x > gate.x - 70 && Math.abs(player.y - gate.y) < gate.h / 2) nextStage();
    }

    updateHud();
  }

  function drawGround(time) {
    ctx.fillStyle = "#09100c";
    ctx.fillRect(0, 0, W, H);
    var glow = ctx.createRadialGradient(W * .45, H * .42, 20, W * .45, H * .42, W * .65);
    glow.addColorStop(0, "#182019");
    glow.addColorStop(1, "#05070a");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(140,160,120,.045)";
    ctx.lineWidth = 1;
    for (var i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(-20, i * 64);
      ctx.bezierCurveTo(W * .25, i * 31 + Math.sin(time) * 5, W * .72, i * 82, W + 20, i * 51);
      ctx.stroke();
    }
  }

  function drawWalls() {
    walls.forEach(function (wall) {
      ctx.fillStyle = "rgba(0,0,0,.52)";
      ctx.fillRect(wall.x + 5, wall.y + 8, wall.w, wall.h);
      ctx.fillStyle = wall.style === "stone" ? "#3f493d" : "#263039";
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = wall.style === "stone" ? "#69705e" : "#53616b";
      ctx.lineWidth = 2;
      ctx.strokeRect(wall.x + 1, wall.y + 1, wall.w - 2, wall.h - 2);

      ctx.fillStyle = "rgba(0,0,0,.26)";
      if (wall.w > wall.h) {
        for (var x = wall.x + 20; x < wall.x + wall.w; x += 38) ctx.fillRect(x, wall.y + 5, 3, wall.h - 10);
      } else {
        for (var y = wall.y + 20; y < wall.y + wall.h; y += 38) ctx.fillRect(wall.x + 5, y, wall.w - 10, 3);
      }
    });
  }

  function drawGate(time) {
    var open = lanterns.filter(function (lantern) { return lantern.taken; }).length === lanterns.length;
    var x = gate.x;
    var top = gate.y - gate.h / 2;
    if (open) {
      var glow = ctx.createRadialGradient(x, gate.y, 8, x, gate.y, 145);
      glow.addColorStop(0, "rgba(225,255,184,.5)");
      glow.addColorStop(1, "rgba(225,255,184,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, gate.y, 145, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#252d25";
    ctx.fillRect(x - 42, top - 12, 18, gate.h + 24);
    ctx.fillRect(x + 24, top - 12, 18, gate.h + 24);
    ctx.strokeStyle = open ? "rgba(190,255,114,.75)" : "rgba(150,160,140,.38)";
    ctx.lineWidth = 4;
    for (var y = top + 8; y < top + gate.h; y += 28) {
      ctx.beginPath(); ctx.moveTo(x - 28, y); ctx.lineTo(x + 28, y); ctx.stroke();
    }
  }

  function drawLanterns(time) {
    lanterns.forEach(function (lantern) {
      if (lantern.taken) return;
      var pulse = .7 + Math.sin(time * 3 + lantern.phase) * .25;
      var glow = ctx.createRadialGradient(lantern.x, lantern.y, 4, lantern.x, lantern.y, 76);
      glow.addColorStop(0, "rgba(190,255,114," + (.42 * pulse) + ")");
      glow.addColorStop(1, "rgba(190,255,114,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lantern.x, lantern.y, 76, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#303a28"; ctx.fillRect(lantern.x - 8, lantern.y - 12, 16, 22);
      ctx.fillStyle = "#bfff70"; ctx.fillRect(lantern.x - 5, lantern.y - 9, 10, 14);
    });
  }

  function drawZombie(zombie, time) {
    ctx.save();
    ctx.translate(zombie.x, zombie.y);
    ctx.fillStyle = "rgba(0,0,0,.48)";
    ctx.beginPath(); ctx.ellipse(0, zombie.r, zombie.r, 7, 0, 0, Math.PI * 2); ctx.fill();
    var body = ctx.createRadialGradient(-5, -7, 3, 0, 0, zombie.r * 1.4);
    body.addColorStop(0, zombie.tall ? "#9ba888" : "#a09370");
    body.addColorStop(1, zombie.tall ? "#3d4632" : "#463929");
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 0, zombie.r, zombie.r * (zombie.tall ? 1.24 : 1), 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff3448";
    ctx.shadowColor = "#ff3448"; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(-zombie.r * .32, -3, 2.5, 0, Math.PI * 2); ctx.arc(zombie.r * .32, -3, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawPlayer(time) {
    ctx.save();
    ctx.translate(player.x, player.y);
    if (player.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) { ctx.restore(); return; }
    ctx.fillStyle = "rgba(0,0,0,.55)";
    ctx.beginPath(); ctx.ellipse(0, player.r, player.r, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ccd4bc";
    ctx.beginPath(); ctx.arc(0, 0, player.r, 0, Math.PI * 2); ctx.fill();
    var lx = Math.cos(player.angle) * 17;
    var ly = Math.sin(player.angle) * 17;
    ctx.fillStyle = "#bfff70";
    ctx.shadowColor = "#bfff70"; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(lx, ly, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawParticles() {
    particles.forEach(function (particle) {
      ctx.globalAlpha = Math.max(0, particle.life * 1.4);
      ctx.fillStyle = particle.color;
      ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawDarkness(time) {
    var darkness = document.createElement("canvas");
    darkness.width = W; darkness.height = H;
    var dc = darkness.getContext("2d");
    dc.fillStyle = "rgba(2,3,7,.86)";
    dc.fillRect(0, 0, W, H);
    dc.globalCompositeOperation = "destination-out";

    var playerLight = dc.createRadialGradient(player.x, player.y, 12, player.x, player.y, 178);
    playerLight.addColorStop(0, "rgba(0,0,0,.95)");
    playerLight.addColorStop(1, "rgba(0,0,0,0)");
    dc.fillStyle = playerLight;
    dc.beginPath(); dc.arc(player.x, player.y, 178, 0, Math.PI * 2); dc.fill();

    lanterns.forEach(function (lantern) {
      if (lantern.taken) return;
      var light = dc.createRadialGradient(lantern.x, lantern.y, 5, lantern.x, lantern.y, 100);
      light.addColorStop(0, "rgba(0,0,0,.78)");
      light.addColorStop(1, "rgba(0,0,0,0)");
      dc.fillStyle = light;
      dc.beginPath(); dc.arc(lantern.x, lantern.y, 100, 0, Math.PI * 2); dc.fill();
    });

    dc.globalCompositeOperation = "source-over";
    ctx.drawImage(darkness, 0, 0);
  }

  function draw(time) {
    ctx.clearRect(0, 0, W, H);
    drawGround(time);
    drawWalls();
    drawGate(time);
    drawLanterns(time);
    zombies.forEach(function (zombie) { drawZombie(zombie, time); });
    if (player) drawPlayer(time);
    drawParticles();
    if (player && state !== "menu") drawDarkness(time);
  }

  function loop(time) {
    var dt = Math.min(.04, (time - lastTime) / 1000 || 0);
    lastTime = time;
    if (state === "playing") update(dt);
    draw(time / 1000);
    requestAnimationFrame(loop);
  }

  window.addEventListener("keydown", function (event) {
    var key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys[key] = true;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].indexOf(event.key) !== -1) event.preventDefault();
    if ((event.key === "p" || event.key === "P" || event.key === "Escape") && state === "playing") pauseRun();
    else if ((event.key === "p" || event.key === "P" || event.key === "Escape") && state === "paused") resumeRun();
  });
  window.addEventListener("keyup", function (event) {
    var key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys[key] = false;
  });

  function setPointer(event) {
    var rect = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - rect.left) * W / rect.width;
    pointer.y = (event.clientY - rect.top) * H / rect.height;
  }

  canvas.addEventListener("pointerdown", function (event) { canvas.setPointerCapture(event.pointerId); pointer.active = true; setPointer(event); });
  canvas.addEventListener("pointermove", function (event) { if (pointer.active) setPointer(event); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (name) { canvas.addEventListener(name, function () { pointer.active = false; }); });

  document.querySelectorAll(".touch-btn").forEach(function (button) {
    var direction = button.dataset.key;
    function press(event) { event.preventPrevent ? event.preventPrevent() : event.preventDefault(); button.classList.add("pressed"); keys[direction] = true; }
    function release(event) { event.preventDefault(); button.classList.remove("pressed"); keys[direction] = false; }
    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("pointerleave", release);
  });

  function pauseRun() {
    if (state !== "playing") return;
    state = "paused";
    pointer.active = false;
    panel.hidden = false;
    panelTitle.textContent = "THE NIGHT IS WAITING";
    panelText.textContent = "Pause protected you. Continue when the dark feels quiet enough.";
    startButton.textContent = "Continue";
  }

  function resumeRun() {
    if (state !== "paused") return;
    state = "playing";
    panel.hidden = true;
    lastTime = performance.now();
  }

  startButton.addEventListener("click", function () {
    if (state === "paused") resumeRun();
    else if (state === "dead") startRun();
    else startRun();
  });

  pauseButton.addEventListener("click", function () {
    if (state === "paused") resumeRun();
    else pauseRun();
  });

  muteButton.addEventListener("click", function () {
    muted = !muted;
    muteButton.textContent = muted ? "×" : "♪";
  });

  scare.addEventListener("click", function () { scare.classList.remove("on"); });

  resetRun();
  updateHud();
  requestAnimationFrame(loop);
})();
