(() => {
  'use strict';

  const hero = document.querySelector('.hero');
  const stage = document.querySelector('#stage');
  const canvas = document.querySelector('#cat');
  const ctx = canvas.getContext('2d');
  const hit = document.querySelector('#cat-hit');
  const shadow = document.querySelector('#shadow');
  const fallback = document.querySelector('#fallback');
  const liftButton = document.querySelector('#lift');
  const status = document.querySelector('#cat-status');
  const selectors = [...document.querySelectorAll('[data-cat]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const art = window.catArt;
  const size = 600;
  const artworkHeight = art[0].poses[1].aspectHeight;
  const clamp = (n, lo, hi) => Math.min(Math.max(lo, n), Math.max(lo, hi));
  const approach = (current, target, rate, dt) => target + (current - target) * Math.exp(-rate * dt);
  const nearly = (a, b, tolerance = .02) => Math.abs(a - b) < tolerance;

  let selected = 0, poseIndex = -1;
  let pointer = null, drag = null;
  let liftedByButton = false;
  let width = 0, base = {x:0,y:0}, topLimit = 0;
  let x = 0, y = 0, tilt = 0, gazeX = 0, gazeY = 0;
  let pivot = [50,38];
  let visible = true, frameID = 0, lastFrame = 0;
  let lastShape = '';
  let lastRender = '';

  for (const cat of art) {
    for (const asset of [...cat.poses,cat.pupils]) {
      asset.image = new Image();
      asset.image.src = asset.file;
      asset.image.decode().then(() => {
        asset.loaded = true;
        lastRender = '';
        schedule();
      }).catch(() => {
        if (asset === cat.poses[0] && cat === art[selected]) {
          status.textContent = 'The cat artwork could not be loaded.';
        }
      });
    }
  }

  function schedule() {
    if (!frameID && visible) frameID = requestAnimationFrame(draw);
  }

  function measure() {
    const h = stage.clientHeight;
    if (!h) return;
    stage.style.setProperty('--stage-height',h + 'px');
    width = hit.offsetWidth;
    const bounds = stage.getBoundingClientRect();
    const groundOffset = parseFloat(getComputedStyle(stage).getPropertyValue('--ground'));
    base = {x:bounds.width / 2 - width / 2,y:bounds.height - width - groundOffset - Math.min(35,width*.085)};
    topLimit = hero.querySelector('header').getBoundingClientRect().bottom - bounds.top + 6;
    const pixels = Math.max(1,Math.round(width * Math.min(window.devicePixelRatio || 1,2)));
    canvas.width = pixels;
    canvas.height = Math.round(pixels * artworkHeight / size);
    canvas.style.height = width * artworkHeight / size + 'px';
    canvas.style.top = hit.style.top = fallback.style.top = base.y + 'px';
    lastRender = lastShape = '';
    schedule();
  }

  function synchronizeControls() {
    const armed = !!drag || liftedByButton;
    liftButton.textContent = armed ? 'Set down' : 'Lift';
    liftButton.setAttribute('aria-pressed',String(armed));
    hit.classList.toggle('held',!!drag);
  }

  function release() {
    const active = drag;
    drag = null;
    liftedByButton = false;
    if (active && hit.hasPointerCapture(active.id)) hit.releasePointerCapture(active.id);
    synchronizeControls();
    schedule();
  }

  function select(index) {
    if (selected === index) return;
    release();
    selected = index;
    poseIndex = -1;
    x = y = tilt = gazeX = gazeY = 0;
    lastRender = lastShape = '';
    selectors.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index)));
    status.textContent = art[index].name + ' selected';
    schedule();
  }

  selectors.forEach((button,i) => button.addEventListener('click',() => select(i)));
  liftButton.addEventListener('click',() => {
    if (drag || liftedByButton) release();
    else {
      pivot = [50,38];
      liftedByButton = true;
      synchronizeControls();
      schedule();
    }
  });

  hero.addEventListener('pointermove',event => {
    if (event.pointerType !== 'touch') pointer = {x:event.clientX,y:event.clientY};
    if (drag?.id === event.pointerId) {
      const dt = clamp((event.timeStamp - drag.sampleTime) / 1000,.008,.10);
      const velocity = (event.clientX - drag.sampleX) / dt;
      drag.speed = approach(drag.speed,clamp(velocity,-1000,1000),21,dt);
      drag.sampleX = event.clientX;
      drag.sampleTime = event.timeStamp;
      drag.dx = event.clientX - drag.startX;
      drag.dy = event.clientY - drag.startY;
    }
    schedule();
  });
  hero.addEventListener('pointerleave',() => {
    pointer = null;
    schedule();
  });

  hit.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    const rect = stage.getBoundingClientRect();
    pivot = [
      clamp((event.clientX - rect.left - base.x - x) / width * 100,14,86),
      clamp((event.clientY - rect.top - base.y - y) / width * 100,12,93)
    ];
    drag = {
      id:event.pointerId,startX:event.clientX,startY:event.clientY,
      fromX:x,fromY:y,dx:0,dy:0,sampleX:event.clientX,
      sampleTime:event.timeStamp,speed:0
    };
    hit.setPointerCapture(event.pointerId);
    synchronizeControls();
    schedule();
  });
  for (const name of ['pointerup','pointercancel','lostpointercapture']) {
    hit.addEventListener(name,event => {
      if (drag?.id === event.pointerId) release();
    });
  }
  window.addEventListener('blur',() => {
    pointer = null;
    release();
  });
  window.addEventListener('keydown',event => {
    if (event.key === 'Escape' && (drag || liftedByButton)) release();
  });
  reduced.addEventListener('change',schedule);

  function drawEyes(pupils, index) {
    const strength = clamp(Math.hypot(gazeX,gazeY) * 2,0,1);
    if (!pupils.loaded || strength < .025) return;
    const {image,tile} = pupils;
    const points = pupils.points[index];
    ctx.globalAlpha = strength;
    for (let i = 0; i < points.length; i++) {
      const [cx,cy,rx,ry,travelX,travelY] = points[i];
      const left = cx - tile / 2;
      const top = cy - tile / 2;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx,cy+.65,rx+travelX*.83,ry+travelY*.7,0,0,Math.PI*2);
      ctx.clip();
      ctx.drawImage(image,i*2*tile,index*tile,tile,tile,left,top,tile,tile);
      ctx.drawImage(image,(i*2+1)*tile,index*tile,tile,tile,left + gazeX*travelX,top + gazeY*travelY,tile,tile);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function render(cat, index) {
    const frame = cat.poses[index];
    if (!ctx) {
      fallback.hidden = false;
      canvas.hidden = true;
      if (!fallback.src.endsWith(frame.file)) fallback.src = frame.file;
      fallback.alt = canvas.getAttribute('aria-label');
      return;
    }
    const key = [selected,index,gazeX.toFixed(2),gazeY.toFixed(2)].join('/');
    if (key === lastRender) return;
    lastRender = key;
    ctx.setTransform(canvas.width / size,0,0,canvas.height / artworkHeight,0,0);
    ctx.clearRect(0,0,size,artworkHeight);
    ctx.drawImage(frame.image,0,0);
    drawEyes(cat.pupils,index);
  }

  function draw(now) {
    frameID = 0;
    const dt = clamp((now-lastFrame)/1000,.008,.04);
    lastFrame = now;
    const cat = art[selected];
    const [rest,lifted] = cat.poses;
    if (!rest.loaded || !width) return;
    const rect = stage.getBoundingClientRect();
    const targetX = drag ? drag.fromX + drag.dx : 0;
    const targetY = drag ? Math.min(0,drag.fromY + drag.dy) : liftedByButton ? -Math.min(221,width*.57) : 0;
    const sourceBounds = poseIndex === 1 ? lifted.bounds : rest.bounds;
    const [l,t,r] = sourceBounds;
    const goalX = clamp(targetX,14 - base.x - l * width,rect.width - base.x - r * width - 14);
    const highest = Math.min(0,topLimit - base.y - t * width);
    const goalY = clamp(targetY,highest,0);
    x = drag || reduced.matches || nearly(x,goalX) ? goalX : approach(x,goalX,13,dt);
    y = reduced.matches || nearly(y,goalY) ? goalY : approach(y,goalY,drag ? 39 : 14,dt);

    const height = -y / width;
    const clearance = lifted.bounds[3] - rest.bounds[3];
    const threshold = clearance - (poseIndex === 1 ? .19 : .168);
    const airborne = Boolean(lifted.loaded) && height > threshold;
    const index = Number(airborne);
    const wantTilt = drag && !reduced.matches
      ? drag.speed*.0066*Math.exp(-Math.max(0,now-drag.sampleTime)/110)*clamp(height/.23,0,1)
      : 0;
    tilt = reduced.matches || nearly(tilt,wantTilt,.008) ? wantTilt : approach(tilt,wantTilt,12,dt);

    const [leftEye,rightEye] = cat.pupils.points[index];
    const aimX = (leftEye[0]+rightEye[0]) / (2*size);
    const aimY = (leftEye[1]+rightEye[1]) / (2*size);
    const dx = pointer ? pointer.x - (rect.left + base.x + x + width*aimX) : 0;
    const dy = pointer ? pointer.y - (rect.top + base.y + y + width*aimY) : 0;
    const angle = tilt * Math.PI / 180;
    const lookX = clamp((dx*Math.cos(angle) + dy*Math.sin(angle)) / 146,-1,1);
    const lookY = clamp((dy*Math.cos(angle) - dx*Math.sin(angle)) / 124,-1,1);
    gazeX = nearly(gazeX,lookX,.002) ? lookX : approach(gazeX,lookX,13,dt);
    gazeY = nearly(gazeY,lookY,.002) ? lookY : approach(gazeY,lookY,13,dt);

    const transform = 'translate(' + (x - width / 2) + 'px,' + y + 'px) rotate(' + tilt + 'deg)';
    const origin = pivot[0] + '% ' + (pivot[1] * width / 100) + 'px';
    for (const node of [canvas,hit,fallback]) {
      node.style.transform = transform;
      node.style.transformOrigin = origin;
    }
    shadow.style.top = (base.y + rest.bounds[3] * width - 16) + 'px';
    shadow.style.transform = 'translateX(calc(-50% + ' + x + 'px)) scale(' + (1 + clamp(-y / 620,0,.28)) + ')';
    shadow.style.opacity = String(.76 - clamp(-y / 305,0,.57));
    shadow.style.filter = 'blur(' + (7 + clamp(-y / 20,0,10)) + 'px)';

    const hitKey = selected + ':' + index;
    if (lastShape !== hitKey) {
      lastShape = hitKey;
      hit.style.height = width * (airborne ? artworkHeight / size : 1) + 'px';
      hit.style.clipPath = cat.poses[index].clip;
      hit.classList.add('ready');
    }
    if (poseIndex !== index) {
      poseIndex = index;
      canvas.setAttribute('aria-label',cat.name + (airborne ? ' cat, lifted' : ' cat, seated'));
    }
    render(cat,index);
    if (!nearly(x,goalX) || !nearly(y,goalY) || !nearly(tilt,0,.008) ||
        !nearly(gazeX,lookX,.002) || !nearly(gazeY,lookY,.002) || Math.abs(wantTilt) > .008) {
      schedule();
    }
  }

  new ResizeObserver(measure).observe(stage);
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) schedule();
  }).observe(hero);
  measure();
})();
