(function(){
    // === ELEMENTOS DOM ===
    const square = document.getElementById('square');
    const canvas = document.getElementById('distortionCanvas');
    const ctx = canvas.getContext('2d');
    const cursorSphere = document.getElementById('cursorSphere');
  
    // === ESTADO DO MOUSE ===
    let mouse = { x: -10000, y: -10000 };
    let mouseInside = false;
    let rect = square.getBoundingClientRect();
    let lastMousePos = { x: 0, y: 0 };
  
    // === CONFIGURAÇÕES DA GRADE ===
    const gridSize = 24;
  
    // === PARÂMETROS DO EFEITO MAGNÉTICO (DENTRO) ===
    const magnetic = {
        effectStrength: 80,
        effectRadius: 180
    };
  
    // === PARÂMETROS DO EFEITO PUSH/PULL (FORA) ===
    const pushPull = {
        maxPushStrength: 80,
        maxPullStrength: 80,
        influenceRadius: 200,
        edgeBoost: 1.0,
        smoothness: 0.5
    };
  
    // === DPR PARA CANVAS NITIDO ===
    const dpr = window.devicePixelRatio || 1;
  
    // === FUNÇÕES DE FORÇA ===
  
    // Força magnética: puxa os pontos em direção ao mouse (quando dentro)
    function calcMagneticForce(worldX, worldY) {
        if (!mouseInside) return { dx: 0, dy: 0 };
  
        const dx = worldX - mouse.x;
        const dy = worldY - mouse.y;
        const dist = Math.hypot(dx, dy);
  
        if (dist > magnetic.effectRadius) return { dx: 0, dy: 0 };
  
        const forceFactor = 1 - (dist / magnetic.effectRadius);
        const smooth = Math.pow(forceFactor, 2);
  
        // Fator de borda: centro tem mais força
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const dxc = worldX - centerX;
        const dyc = worldY - centerY;
        const distToCenter = Math.hypot(dxc, dyc);
        const edgeFactor = 1 - Math.min(1, distToCenter / (rect.width / 2));
  
        const pull = smooth * magnetic.effectStrength * (1 - edgeFactor);
  
        const angle = Math.atan2(mouse.y - worldY, mouse.x - worldX);
        return {
            dx: Math.cos(angle) * pull,
            dy: Math.sin(angle) * pull
        };
    }
  
    // Força push/pull: quando mouse está fora do quadrado
    function calcPushPullForce(worldX, worldY) {
        if (mouseInside) return { dx: 0, dy: 0 };
  
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
  
        const dxToMouse = worldX - mouse.x;
        const dyToMouse = worldY - mouse.y;
        const distToMouse = Math.hypot(dxToMouse, dyToMouse);
  
        const dxToCenter = worldX - centerX;
        const dyToCenter = worldY - centerY;
        const distToCenter = Math.hypot(dxToCenter, dyToCenter);
  
        const maxDist = rect.width / 2;
        const normDistCenter = Math.min(1, distToCenter / maxDist);
        const normDistMouse = Math.min(1, distToMouse / pushPull.influenceRadius);
  
        let mouseForce = 0;
        if (distToMouse < pushPull.influenceRadius) {
            // PUSH: afasta do mouse
            mouseForce = (1 - normDistMouse);
            mouseForce = Math.pow(mouseForce, 2);
            mouseForce *= pushPull.maxPushStrength;
        } else {
            // PULL: puxa suavemente quando longe
            const overshoot = normDistMouse - 1;
            mouseForce = -Math.min(overshoot * 0.5, 1) * pushPull.maxPullStrength;
        }
  
        const edgeFactor = 0.5 + normDistCenter * pushPull.edgeBoost;
        const angle = Math.atan2(dyToMouse, dxToMouse);
        const force = mouseForce * edgeFactor * 0.7;
  
        return {
            dx: Math.cos(angle) * force,
            dy: Math.sin(angle) * force
        };
    }
  
    // Força unificada: escolhe automático baseado em mouseInside
    function computeForce(worldX, worldY) {
        if (mouseInside) {
            return calcMagneticForce(worldX, worldY);
        } else {
            return calcPushPullForce(worldX, worldY);
        }
    }
  
    // === ATUALIZA TAMANHO DO CANVAS ===
    function resizeCanvas() {
        rect = square.getBoundingClientRect();
        const w = rect.width;
        const h = rect.height;
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  
    // === VERIFICA SE MOUSE ESTÁ DENTRO DO QUADRADO ===
    function updateMouseInside() {
        const inside = (
            mouse.x >= rect.left &&
            mouse.x <= rect.right &&
            mouse.y >= rect.top &&
            mouse.y <= rect.bottom
        );
        if (inside !== mouseInside) {
            rect = square.getBoundingClientRect();
            canvas.style.width = `${rect.width}px`;
            canvas.style.height = `${rect.height}px`;
        }
        mouseInside = inside;
    }
  
    // === DESENHO PRINCIPAL ===
    function draw() {
        const w = rect.width;
        const h = rect.height;
        const cellW = w / gridSize;
        const cellH = h / gridSize;
  
        // Limpeza do canvas
        if (!mouseInside) {
            // Efeito de rastro suave para Push/Pull
            ctx.fillStyle = 'rgba(10, 10, 10, 0.08)';
            ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
        } else {
            ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
        }
  
        // Matriz de pontos deformados
        const points = [];
        for (let y = 0; y <= gridSize; y++) {
            points[y] = [];
            for (let x = 0; x <= gridSize; x++) {
                const origX = x * cellW;
                const origY = y * cellH;
                const worldX = rect.left + origX;
                const worldY = rect.top + origY;
                const force = computeForce(worldX, worldY);
                const smoothFactor = mouseInside ? 1 : pushPull.smoothness;
                points[y][x] = {
                    x: origX + force.dx * smoothFactor,
                    y: origY + force.dy * smoothFactor
                };
            }
        }
  
        // Desenha cada célula da grade
        for (let y = 0; y < gridSize; y++) {
            for (let x = 0; x < gridSize; x++) {
                const p1 = points[y][x];
                const p2 = points[y][x + 1];
                const p3 = points[y + 1][x + 1];
                const p4 = points[y + 1][x];
  
                // Calcula distorção para variar cor
                const origX = x * cellW;
                const origY = y * cellH;
                const distortion = Math.hypot(p1.x - origX, p1.y - origY);
  
                // Cores diferentes para modo magnético (dentro) e push/pull (fora)
                let hue, saturation, lightness;
                if (mouseInside) {
                    hue = 350;
                    saturation = Math.min(90, 65 + distortion * 4);
                    lightness = Math.min(70, 50 + distortion * 0.8);
                } else {
                    hue = 30;
                    saturation = Math.min(90, 60 + Math.abs(distortion) * 3);
                    lightness = Math.min(70, 45 + distortion * 0.6);
                }
  
                ctx.fillStyle = `hsl(${hue}, ${saturation}%, ${lightness}%)`;
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.lineTo(p3.x, p3.y);
                ctx.lineTo(p4.x, p4.y);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.08)';
                ctx.lineWidth = 0.5;
                ctx.stroke();
            }
        }
  
        // Desenha borda externa suave
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x <= gridSize; x++) {
            const p = points[0][x];
            if (x === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
        }
        for (let y = 1; y <= gridSize; y++) {
            const p = points[y][gridSize];
            ctx.lineTo(p.x, p.y);
        }
        for (let x = gridSize - 1; x >= 0; x--) {
            const p = points[gridSize][x];
            ctx.lineTo(p.x, p.y);
        }
        for (let y = gridSize - 1; y > 0; y--) {
            const p = points[y][0];
            ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();
        ctx.stroke();
    }
  
    // === ANIMAÇÃO CONTÍNUA ===
    function animate() {
        draw();
        requestAnimationFrame(animate);
    }
  
    // === EVENTOS DO MOUSE ===
    function onMouseMove(e) {
        let clientX, clientY;
        if (e.touches) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
            e.preventDefault();
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }
  
        mouse.x = clientX;
        mouse.y = clientY;
        updateMouseInside();
  
        // Animação da esfera do cursor
        cursorSphere.style.left = `${clientX}px`;
        cursorSphere.style.top = `${clientY}px`;
        cursorSphere.classList.add('visible');
  
        const dx = clientX - lastMousePos.x;
        const dy = clientY - lastMousePos.y;
        const speed = Math.hypot(dx, dy);
        const size = 40 + Math.min(speed, 20);
        cursorSphere.style.width = `${size}px`;
        cursorSphere.style.height = `${size}px`;
        lastMousePos.x = clientX;
        lastMousePos.y = clientY;
    }
  
    function onMouseLeave() {
        cursorSphere.classList.remove('visible');
        mouse.x = -10000;
        mouse.y = -10000;
        updateMouseInside();
    }
  
    function onResize() {
        resizeCanvas();
        rect = square.getBoundingClientRect();
    }
  
    // === EFEITO DE BRILHO NO QUADRADO ===
    let glowIntensity = 0;
    function updateGlow() {
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const dx = mouse.x - centerX;
        const dy = mouse.y - centerY;
        const distance = Math.hypot(dx, dy);
        const maxDist = 300;
        glowIntensity = Math.max(0, 1 - distance / maxDist);
  
        if (mouseInside) {
            square.style.background = 'linear-gradient(135deg, #ff8a9b 0%, #ff5a6e 100%)';
            square.style.boxShadow = `0 0 ${30 + glowIntensity * 20}px rgba(255,90,110,${0.25 + glowIntensity * 0.25})`;
        } else {
            square.style.background = 'linear-gradient(135deg,#ffc27d 0%,#ffa726 100%)';
            square.style.boxShadow = `0 0 ${20 + glowIntensity * 50}px rgba(255,194,125,${0.08 + glowIntensity * 0.18})`;
        }
        requestAnimationFrame(updateGlow);
    }
  
    // === INICIALIZAÇÃO ===
    function init() {
        resizeCanvas();
        window.addEventListener('resize', onResize);
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('touchmove', onMouseMove, { passive: false });
        document.addEventListener('mouseleave', onMouseLeave);
        animate();
        updateGlow();
    }
  
    init();
})();