(function(){
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  let width, height;
  let animationId = null;
  let gameRunning = false;
  let score = 0;
  let highScore = localStorage.getItem('spiderHuntHighScore') ? parseInt(localStorage.getItem('spiderHuntHighScore')) : 0;
  let lives = 3;
  const maxLives = 3;
  let spiders = [];
  let particles = [];
  let spawnTimer = 0;
  let baseSpawnDelay = 70;
  const frightRadius = 130;
  let gameOverFlag = false;

  const scoreSpan = document.getElementById('scoreValue');
  const livesSpan = document.getElementById('livesValue');
  const highScoreSpan = document.getElementById('highScoreValue');
  const gameOverlay = document.getElementById('gameOverlay');
  const finalScoreSpan = document.getElementById('finalScore');
  const restartBtn = document.getElementById('restartButton');
  const startHintDiv = document.getElementById('startHint');

  highScoreSpan.innerText = highScore;
  livesSpan.innerText = lives;

  class Spider {
    constructor(x, y, angle, speed) {
      this.x = x;
      this.y = y;
      this.radius = 28 + Math.random() * 12;
      this.speed = speed;
      this.angle = angle;
      this.frightTimer = 0;
      this.frightAngle = 0;
      this.legPhase = Math.random() * Math.PI * 2;
    }

    draw(ctx, tick) {
      ctx.save();
      ctx.translate(this.x, this.y);
      let displayAngle = this.angle;
      if (this.frightTimer > 0) displayAngle = this.frightAngle;
      ctx.rotate(displayAngle + Math.PI/2);

      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;

      const abdomenRadius = this.radius * 0.8;
      const cephaloRadius = this.radius * 0.55;

      const abdomenGrad = ctx.createRadialGradient(0, -abdomenRadius*0.5, abdomenRadius*0.1, 0, -abdomenRadius*0.5, abdomenRadius);
      abdomenGrad.addColorStop(0, '#4a2e1e');
      abdomenGrad.addColorStop(0.8, '#1e0f08');
      ctx.fillStyle = abdomenGrad;
      ctx.beginPath();
      ctx.ellipse(0, -abdomenRadius*0.7, abdomenRadius*0.9, abdomenRadius*1.1, 0, 0, Math.PI*2);
      ctx.fill();

      const cephaloGrad = ctx.createRadialGradient(0, cephaloRadius*0.4, cephaloRadius*0.1, 0, cephaloRadius*0.4, cephaloRadius);
      cephaloGrad.addColorStop(0, '#5c3a24');
      cephaloGrad.addColorStop(1, '#2d1a10');
      ctx.fillStyle = cephaloGrad;
      ctx.beginPath();
      ctx.arc(0, cephaloRadius*0.2, cephaloRadius, 0, Math.PI*2);
      ctx.fill();

      const eyePositions = [
        {x: -0.45, y: -0.25},
        {x: 0.45, y: -0.25},
        {x: -0.55, y: -0.6},
        {x: 0.55, y: -0.6}
      ];
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      eyePositions.forEach(pos => {
        ctx.beginPath();
        ctx.arc(pos.x * cephaloRadius*1.8, pos.y * cephaloRadius*1.8 + cephaloRadius*0.2, cephaloRadius*0.25, 0, 2*Math.PI);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pos.x * cephaloRadius*1.8 + 1, pos.y * cephaloRadius*1.8 + cephaloRadius*0.2, cephaloRadius*0.12, 0, 2*Math.PI);
        ctx.fillStyle = '#000';
        ctx.fill();
      });
      if (this.frightTimer > 0) {
        eyePositions.forEach(pos => {
          ctx.beginPath();
          ctx.arc(pos.x * cephaloRadius*1.8, pos.y * cephaloRadius*1.8 + cephaloRadius*0.2, cephaloRadius*0.32, 0, 2*Math.PI);
          ctx.fillStyle = 'rgba(255,0,0,0.7)';
          ctx.fill();
        });
      }

      const legCount = 8;
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#1f1008';
      ctx.shadowColor = '#00000040';
      ctx.shadowBlur = 3;
      for (let i=0; i<legCount; i++) {
        const side = i < 4 ? -1 : 1;
        const baseOff = (i % 4) * 0.8 - 1.2;
        const legSwing = Math.sin(tick * 0.15 + i * 0.8 + this.legPhase) * 0.3;
        const angle1 = baseOff + legSwing * side;
        const angle2 = baseOff - 0.6 * side + legSwing * 0.7 * side;
        const joint1X = Math.sin(angle1) * cephaloRadius * 1.3 * side;
        const joint1Y = Math.cos(angle1) * cephaloRadius * 1.2 + cephaloRadius*0.3;
        const joint2X = Math.sin(angle2) * cephaloRadius * 2.1 * side + joint1X;
        const joint2Y = Math.cos(angle2) * cephaloRadius * 1.4 + joint1Y;
        ctx.beginPath();
        ctx.moveTo(0, cephaloRadius*0.2);
        ctx.lineTo(joint1X, joint1Y);
        ctx.lineTo(joint2X, joint2Y);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(joint2X, joint2Y, 1.8, 0, Math.PI*2);
        ctx.fillStyle = '#0a0502';
        ctx.fill();
      }
      ctx.restore();
    }

    update() {
      let moveAngle, moveSpeed;
      if (this.frightTimer > 0) {
        moveAngle = this.frightAngle;
        moveSpeed = this.speed * 2.8;
        this.frightTimer--;
        if (this.frightTimer === 0) this.angle = this.frightAngle;
      } else {
        moveAngle = this.angle;
        moveSpeed = this.speed;
      }
      this.x += Math.cos(moveAngle) * moveSpeed;
      this.y += Math.sin(moveAngle) * moveSpeed;
      this.legPhase += 0.06;
    }

    applyFright(tapX, tapY) {
      const dx = this.x - tapX;
      const dy = this.y - tapY;
      const dist = Math.hypot(dx, dy);
      if (dist < frightRadius && this.frightTimer <= 0) {
        this.frightTimer = 25;
        this.frightAngle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.8;
      }
    }

    isOffScreen() {
      return (this.x < -60 || this.x > width + 60 || this.y < -60 || this.y > height + 60);
    }
  }

  class Particle {
    constructor(x, y, vx, vy, size, color, life=1.0) {
      this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.size = size; this.color = color; this.life = life;
    }
    draw(ctx) {
      ctx.save();
      ctx.globalAlpha = this.life;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI*2);
      ctx.fill();
      ctx.restore();
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.vy += 0.15;
      this.life -= 0.02;
      this.size *= 0.98;
      return this.life <= 0;
    }
  }

  function resizeCanvas() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
  }

  function spawnSpider() {
    const edge = Math.floor(Math.random() * 4);
    const margin = 40;
    let x, y, angle;
    switch(edge) {
      case 0: x = Math.random() * width; y = -margin; angle = Math.PI/2 + (Math.random()-0.5)*1.2; break;
      case 1: x = width + margin; y = Math.random()*height; angle = Math.PI + (Math.random()-0.5)*1.2; break;
      case 2: x = Math.random() * width; y = height + margin; angle = -Math.PI/2 + (Math.random()-0.5)*1.2; break;
      case 3: x = -margin; y = Math.random()*height; angle = 0 + (Math.random()-0.5)*1.2; break;
    }
    let speed = 1.2 + Math.random() * 1.8 + (score * 0.03);
    spiders.push(new Spider(x, y, angle, speed));
  }

  function createSplat(x, y) {
    for (let i=0; i<35; i++) {
      const angle = Math.random()*Math.PI*2;
      const speed = 3 + Math.random()*7;
      particles.push(new Particle(x, y, Math.cos(angle)*speed, Math.sin(angle)*speed-2, 2+Math.random()*7, `rgb(20,${50+Math.random()*100},10)`, 0.9));
    }
    for (let i=0; i<10; i++) {
      particles.push(new Particle(x, y, (Math.random()-0.5)*3, (Math.random()-0.5)*3, 1.5+Math.random()*3, '#c0c0c0', 0.7));
    }
  }

  function drawBackground(tick) {
    const grad = ctx.createLinearGradient(0, 0, width*0.5, height);
    grad.addColorStop(0, '#0a120a');
    grad.addColorStop(0.7, '#030803');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    const cx = width/2, cy = height/2;
    const maxR = Math.hypot(width, height)*0.7;
    for (let i=0; i<12; i++) {
      const angle = (i/12)*Math.PI*2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle)*maxR, cy + Math.sin(angle)*maxR);
      ctx.stroke();
    }
    for (let r=40; r<maxR; r+=55) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI*2);
      ctx.stroke();
    }
    for (let i=0; i<50; i++) {
      const dx = (i*137)%width;
      const dy = (i*263 + tick*0.5)%height;
      ctx.fillStyle = 'rgba(200,255,200,0.15)';
      ctx.beginPath();
      ctx.arc(dx, dy, 1+ i%2, 0, Math.PI*2);
      ctx.fill();
    }
  }

  function handleTap(e) {
    e.preventDefault();
    if (!gameRunning) {
      if (gameOverFlag) restartGame();
      else startGame();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    let tx, ty;
    if (e.touches) {
      tx = (e.touches[0].clientX - rect.left) * scaleX;
      ty = (e.touches[0].clientY - rect.top) * scaleY;
    } else {
      tx = (e.clientX - rect.left) * scaleX;
      ty = (e.clientY - rect.top) * scaleY;
    }

    let hitIndex = -1;
    for (let i=0; i<spiders.length; i++) {
      if (Math.hypot(tx - spiders[i].x, ty - spiders[i].y) < spiders[i].radius + 16) {
        hitIndex = i;
        break;
      }
    }
    if (hitIndex !== -1) {
      const s = spiders[hitIndex];
      createSplat(s.x, s.y);
      spiders.splice(hitIndex,1);
      score += 10;
      scoreSpan.innerText = score;
      if (score > highScore) {
        highScore = score;
        highScoreSpan.innerText = highScore;
        localStorage.setItem('spiderHuntHighScore', highScore);
      }
      if (score % 50 === 0) baseSpawnDelay = Math.max(20, baseSpawnDelay - 5);
    } else {
      spiders.forEach(s => s.applyFright(tx, ty));
    }
  }

  function startGame() {
    gameRunning = true;
    gameOverFlag = false;
    score = 0;
    lives = maxLives;
    baseSpawnDelay = 70;
    spawnTimer = 0;
    spiders = [];
    particles = [];
    scoreSpan.innerText = '0';
    livesSpan.innerText = lives;
    gameOverlay.style.display = 'none';
    startHintDiv.style.display = 'none';
    if (animationId) cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(gameLoop);
  }

  function endGame() {
    if (!gameRunning) return;
    gameRunning = false;
    gameOverFlag = true;
    cancelAnimationFrame(animationId);
    finalScoreSpan.innerText = score;
    gameOverlay.style.display = 'flex';
    startHintDiv.style.display = 'block';
  }

  function restartGame() {
    endGame();
    startGame();
  }

  function gameLoop(timestamp) {
    if (!gameRunning) return;
    const tick = timestamp || 0;

    if (spawnTimer <= 0) {
      spawnSpider();
      spawnTimer = baseSpawnDelay;
    } else spawnTimer--;

    for (let i=spiders.length-1; i>=0; i--) {
      spiders[i].update();
      if (spiders[i].isOffScreen()) {
        spiders.splice(i,1);
        lives--;
        livesSpan.innerText = lives;
        if (lives <= 0) { endGame(); return; }
      }
    }

    for (let i=particles.length-1; i>=0; i--) {
      if (particles[i].update()) particles.splice(i,1);
    }

    drawBackground(tick);
    spiders.forEach(s => s.draw(ctx, tick));
    particles.forEach(p => p.draw(ctx));

    animationId = requestAnimationFrame(gameLoop);
  }

  function attachEvents() {
    canvas.addEventListener('touchstart', handleTap, {passive: false});
    canvas.addEventListener('mousedown', handleTap);
    restartBtn.addEventListener('click', () => restartGame());
    window.addEventListener('resize', () => {
      resizeCanvas();
      if (!gameRunning) drawBackground(0);
    });
  }

  function init() {
    resizeCanvas();
    attachEvents();
    drawBackground(0);
    startHintDiv.style.display = 'block';
    gameOverlay.style.display = 'none';
  }
  init();
})();
