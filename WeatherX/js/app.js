function safeStorageGet(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } 
  catch(e) { return fallback; }
}

function safeStorageSet(key, val) {
  try { localStorage.setItem(key, val); } 
  catch(e) {}
}

const state = {
  // Hardcoded to Atlanta Georgia as requested by default
  lat: parseFloat(safeStorageGet('lat', '33.7490')),
  lon: parseFloat(safeStorageGet('lon', '-84.3880')),
  locName: safeStorageGet('locName', 'Atlanta'),
  unit: safeStorageGet('unit', 'F'),
  activeGraph: 'temp'
};

let currentWeatherData = null;

// Mathematical format injection mapped natively via state engine
function formatTemp(celsius) {
   if (state.unit === 'F') {
       return Math.round((celsius * 9/5) + 32);
   }
   return Math.round(celsius);
}

document.addEventListener('DOMContentLoaded', () => {
  lucide.createIcons();

  const splash = document.getElementById('splash-screen');
  const mainContent = document.getElementById('main-content');
  const bottomNav = document.getElementById('bottom-nav');
  
  // Timer for top bar
  setInterval(() => {
    const navT = document.getElementById('nav-time');
    if(navT) navT.textContent = new Date().toLocaleTimeString('en-US', {hour:'numeric', minute:'2-digit'});
  }, 1000);

  // Application Time Spent Tracker (runs every 60s)
  setInterval(() => {
     const currentUser = safeStorageGet('currentUser');
     if(currentUser) {
         let udb = JSON.parse(safeStorageGet('userDB', '{}'));
         if(udb[currentUser]) {
             udb[currentUser].timeSpent = (udb[currentUser].timeSpent || 0) + 1; // +1 minute
             
             // Time Badges Automatic Granting Logic
             let badges = udb[currentUser].badges || [];
             let newBadge = false;
             const ts = udb[currentUser].timeSpent;
             
             if(ts >= 60 && !badges.includes('1_Hour_Novice_Badge')) { badges.push('1_Hour_Novice_Badge'); newBadge = true; }
             if(ts >= 300 && !badges.includes('5_Hour_Veteran_Badge')) { badges.push('5_Hour_Veteran_Badge'); newBadge = true; }
             if(ts >= 3000 && !badges.includes('50_Hour_Legend_Badge')) { badges.push('50_Hour_Legend_Badge'); newBadge = true; }
             
             if(newBadge) {
                 udb[currentUser].badges = badges;
                 if(window.renderBadges) window.renderBadges();
             }
             safeStorageSet('userDB', JSON.stringify(udb));
             
             // Directly Update UI if stats screen is open
             const stSpan = document.getElementById('stats-time-spent');
             if(stSpan) stSpan.textContent = ts + "m";
         }
     }
  }, 60000);
  
  const initialNavT = document.getElementById('nav-time');
  if(initialNavT) initialNavT.textContent = new Date().toLocaleTimeString('en-US', {hour:'numeric', minute:'2-digit'});

  const loginScreen = document.getElementById('screen-login');

  // Start Button Event
  document.getElementById('get-started-btn').addEventListener('click', () => {
    splash.classList.add('fade-out');
    setTimeout(() => {
      splash.classList.replace('active', 'hide');
      
      const expiry = safeStorageGet('loginExpiry');
      const currentUser = safeStorageGet('currentUser');
      if (currentUser && expiry && new Date().getTime() < parseInt(expiry)) {
          // Valid 2-week session! Bypass Auth
          mainContent.classList.replace('hide', 'show');
          bottomNav.classList.replace('hide', 'flex');
          bottomNav.style.display = 'flex';
          document.getElementById('fab-support')?.classList.remove('hide');
          safeStorageSet('isAdmin', 'false');
      } else {
          // Expired or First Time
          loginScreen.classList.replace('hide', 'show');
      }
      lucide.createIcons();
    }, 500);
  });

  // Automated File Saver (Hidden)
  function exportDatabaseSilent(db) {
    let text = "--- WEATHERX ADMIN DATABASE ---\n\n";
    for(let usr in db) text += `Username: ${usr}  |  Password: ${db[usr]}\n`;
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "WeatherX_Passwords_Backup.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Auth / File Logic via localStorage
  document.getElementById('auth-btn').addEventListener('click', () => {
    const user = document.getElementById('username-input').value.trim();
    const pass = document.getElementById('password-input').value;
    const msg = document.getElementById('auth-msg');

    if(!user || !pass) {
      msg.textContent = "Please provide username and password.";
      return;
    }

    // Checking if saved in localStorage (saving to files logic)
    const db = {};
    try {
      const stored = localStorage.getItem('userDB');
      if(stored) Object.assign(db, JSON.parse(stored));
    } catch(e) {}

    // Migrate old flat structures on load
    if (db[user] && typeof db[user] === 'string') {
        db[user] = { pass: db[user], warnings: 0, status: 'active' };
        try { localStorage.setItem('userDB', JSON.stringify(db)); } catch(e){}
    }

    if (db[user]) {
       // Log in
       if (db[user].status === 'banned' || db[user].status === 'permaban') {
         msg.textContent = "System Override: Account Banned.";
         safeStorageSet('bannedContextUser', user);
         document.getElementById('appeal-show-btn').classList.remove('hide');
         return;
       }
       if (db[user].pass !== pass) {
         msg.textContent = "Incorrect password for existing user.";
         return;
       }
    } else {
       // Register
       db[user] = { pass: pass, warnings: 0, status: 'active' };
       try {
         localStorage.setItem('userDB', JSON.stringify(db));
       } catch(e) {
         msg.textContent = "Failed to save to local files (browser restricted)";
         return;
       }
    }

    // Success flow
    safeStorageSet('currentUser', user); // FIXED: Set the actual user token!
    
    // Set 2 Week (14 Days) Expiration! 
    const twoWeeks = new Date().getTime() + 1000 * 60 * 60 * 24 * 14;
    safeStorageSet('loginExpiry', twoWeeks.toString());

    msg.style.color = '#a8ff78';
    msg.textContent = "Success! Loading data...";
    
    setTimeout(() => {
      loginScreen.classList.replace('show', 'hide');
      mainContent.classList.replace('hide', 'show');
      bottomNav.classList.replace('hide', 'flex');
      bottomNav.style.display = 'flex';
      document.getElementById('fab-support')?.classList.remove('hide');
      safeStorageSet('isAdmin', 'false');
      lucide.createIcons();
    }, 600);
  });

  document.getElementById('appeal-show-btn')?.addEventListener('click', () => {
     document.getElementById('appeal-form').classList.remove('hide');
     document.getElementById('appeal-show-btn').classList.add('hide');
  });

  document.getElementById('submit-appeal-btn')?.addEventListener('click', () => {
     const text = document.getElementById('appeal-text').value.trim();
     if(!text) return;
     const user = safeStorageGet('bannedContextUser');
     if(!user) return;
     
     let appeals = [];
     try { appeals = JSON.parse(safeStorageGet('banAppeals', '[]')); } catch(e){}
     appeals.push({ user, text, time: new Date().getTime() });
     safeStorageSet('banAppeals', JSON.stringify(appeals));
     
     document.getElementById('appeal-form').innerHTML = '<p style="color:#a8ff78;">Appeal submitted successfully. Please wait for an admin to review it.</p>';
  });

  // Nav routing
  const navBtns = document.querySelectorAll('.nav-btn');
  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      navBtns.forEach(b => b.classList.remove('active'));
      const t = btn.getAttribute('data-target');
      btn.classList.add('active');
      
      document.querySelectorAll('.screen').forEach(s => s.classList.replace('show', 'hide'));
      document.getElementById(t).classList.replace('hide', 'show');
    });
  });

  // Theme selection logic
  const themeBtns = document.querySelectorAll('.theme-row-btn');
  const bodyEl = document.getElementById('app-body');
  const effectsLayer = document.getElementById('theme-effects');
  
  function applyTheme(themeName) {
    // Reset body classes
    bodyEl.className = themeName;
    effectsLayer.innerHTML = ''; // clear previous effects
    
    // Add specific JS generated effects based on theme
    if(themeName === 'theme-night') {
      for(let i=0; i<50; i++) {
        const star = document.createElement('div');
        star.className = 'star';
        star.style.width = Math.random() * 3 + 'px';
        star.style.height = star.style.width;
        star.style.top = Math.random() * 100 + '%';
        star.style.left = Math.random() * 100 + '%';
        star.style.animationDuration = Math.random() * 3 + 1 + 's';
        effectsLayer.appendChild(star);
      }
      for(let i=0; i<2; i++) {
         const shoot = document.createElement('div');
         shoot.className = 'shooting-star';
         shoot.style.animationDelay = Math.random()*5 + 's';
         shoot.style.top = Math.random()*30 + '%';
         effectsLayer.appendChild(shoot);
      }
    } else if(themeName === 'theme-day') {
      const sun = document.createElement('div');
      sun.className = 'theme-sun';
      effectsLayer.appendChild(sun);
      
      for(let i=0; i<3; i++) {
         const b = document.createElement('div');
         b.innerHTML = '<div style="transform: scaleX(-1);">🕊️</div>'; 
         b.style.position='absolute'; b.style.fontSize='30px';
         b.style.top = (i*10 + 20) + '%';
         b.style.animation = `flyAcross ${10 + i*5}s linear infinite`;
         effectsLayer.appendChild(b);
      }
    } else if(themeName === 'theme-mountains') {
      const m1 = document.createElement('div'); m1.className = 'mountain-1';
      const m2 = document.createElement('div'); m2.className = 'mountain-2';
      effectsLayer.appendChild(m2);
      effectsLayer.appendChild(m1);
      
      for(let i=0; i<2; i++) {
         const e = document.createElement('div');
         e.innerHTML = '<div style="transform: scaleX(-1);">🦅</div>'; 
         e.style.position='absolute'; e.style.fontSize='40px';
         e.style.top = (i*15 + 10) + '%';
         e.style.animation = `flyAcross ${15 + i*8}s linear infinite`;
         effectsLayer.appendChild(e);
      }
    } else if(themeName === 'theme-rainy') {
      // Raindrops
      for(let i=0; i<40; i++) {
        const drop = document.createElement('div');
        drop.className = 'drop';
        drop.style.left = Math.random() * 100 + '%';
        drop.style.animationDuration = Math.random() * 0.5 + 0.5 + 's';
        drop.style.animationDelay = Math.random() * 2 + 's';
        effectsLayer.appendChild(drop);
      }
      for(let i=0; i<3; i++) {
        const frog = document.createElement('div');
        frog.className = 'frog';
        frog.textContent = '🐸';
        frog.style.left = (Math.random() * 80 + 10) + '%';
        frog.style.bottom = (Math.random() * 150 + 90) + 'px';
        frog.style.animationDelay = Math.random() * 2 + 's';
        effectsLayer.appendChild(frog);
      }
    } else if(themeName === 'theme-roku') {
       // Deep City Skyline Layer
       const skyline = document.createElement('div');
       skyline.className = 'roku-skyline';
       let bX = 0;
       let skyHtml = '';
       while(bX < 450) {
           const w = Math.random() * 40 + 20;
           const h = Math.random() * 100 + 40; 
           let winHtml = '';
           for(let j=0; j<10; j++) {
               if(Math.random() > 0.6) {
                   winHtml += `<div class="roku-window" style="left:${Math.random()*(w-6)+3}px; top:${Math.random()*(h-15)+10}px;"></div>`;
               }
           }
           skyHtml += `<div class="roku-horizon-bldg" style="left:${bX}px; width:${w}px; height:${h}px;">${winHtml}</div>`;
           bX += (w + Math.random()*10);
       }
       skyline.innerHTML = skyHtml;
       effectsLayer.appendChild(skyline);

       // Distant Monster
       const monster = document.createElement('div');
       monster.textContent = '👾';
       monster.style.position = 'absolute';
       monster.style.fontSize = '120px';
       monster.style.bottom = '18vh';
       monster.style.left = '10%';
       monster.style.zIndex = '-2';
       monster.style.filter = 'drop-shadow(0 0 15px rgba(232,113,94,0.6)) brightness(0.2) sepia(1) hue-rotate(240deg)';
       effectsLayer.appendChild(monster);

       // Hovering UFO/Blimp
       const ufo = document.createElement('div');
       ufo.className = 'roku-ufo';
       ufo.textContent = '🛩️';
       ufo.style.top = '15vh';
       effectsLayer.appendChild(ufo);

       // Vibrant Dense Autumn Trees Layer (Mid-ground)
       const trees = document.createElement('div');
       trees.className = 'roku-trees';
       let tHtml = '';
       const treeColors = ['#E85D04', '#DC2F02', '#D00000', '#9D0208'];
       for(let i=0; i<35; i++) {
           const size = Math.random() * 80 + 80;
           const c = treeColors[Math.floor(Math.random() * treeColors.length)];
           tHtml += `<div class="roku-tree" style="left:${Math.random()*120 - 10}%; bottom:${Math.random()*30 - 15}%; width:${size}px; height:${size}px; background:${c};"></div>`;
       }
       trees.innerHTML = tHtml;
       effectsLayer.appendChild(trees);

       // Detailed Spooky Foreground Mansions (Front)
       const frg = document.createElement('div');
       frg.className = 'roku-foreground';
       frg.innerHTML = `
          <svg viewBox="0 0 414 200" width="100%" height="auto" preserveAspectRatio="none">
            <!-- Front Victorian Mansion -->
            <path d="M 30,200 L 30,80 L 100,40 L 170,80 L 170,200 Z" fill="#201736" stroke="#160f26" stroke-width="2" />
            <path d="M 20,80 L 100,30 L 180,80 Z" fill="#160f26" />
            <!-- Mansion details -->
            <rect x="50" y="100" width="20" height="35" fill="#E85D04" opacity="0.7" />
            <rect x="130" y="100" width="20" height="35" fill="#E85D04" opacity="0.7" />
            <rect x="80" y="150" width="40" height="50" fill="#1B153A" stroke="#160f26" stroke-width="3" />
            
            <circle cx="100" cy="65" r="8" fill="#FAD980" opacity="0.8" />
            
            <!-- Second House -->
            <path d="M 240,200 L 240,110 L 300,70 L 360,110 L 360,200 Z" fill="#1A122E" />
            <path d="M 230,110 L 300,60 L 370,110 Z" fill="#110B22" />
            
            <rect x="270" y="130" width="20" height="30" fill="#FAD980" opacity="0.5" />
            <rect x="310" y="130" width="20" height="30" fill="#FAD980" opacity="0.5" />
            
            <!-- Graveyard Fencing Layer -->
            <path d="M 0,180 L 414,180" stroke="#110B22" stroke-width="5" />
            <path d="M 10,170 L 10,200 M 35,170 L 35,200 M 195,170 L 195,200 M 220,170 L 220,200 M 385,170 L 385,200" stroke="#110B22" stroke-width="4" />
          </svg>
       `;
       effectsLayer.appendChild(frg);

    } else if(themeName === 'theme-cyber') {
       const grid = document.createElement('div');
       grid.className = 'cyber-grid';
       effectsLayer.appendChild(grid);
       
       const sun = document.createElement('div');
       sun.className = 'cyber-sun';
       effectsLayer.appendChild(sun);
       
       const laser1 = document.createElement('div');
       laser1.className = 'cyber-laser l1';
       effectsLayer.appendChild(laser1);
       
       const laser2 = document.createElement('div');
       laser2.className = 'cyber-laser l2';
       effectsLayer.appendChild(laser2);
    } else if(themeName === 'theme-sunset') {
       // Real CSS Sun
       const realSun = document.createElement('div');
       realSun.className = 'real-sunset-sun';
       effectsLayer.appendChild(realSun);
       
       // Sand
       const sand = document.createElement('div');
       sand.className = 'sand-beach';
       effectsLayer.appendChild(sand);
       
       // Add Ocean Waves
       const w1 = document.createElement('div'); w1.className = 'wave';
       const w2 = document.createElement('div'); w2.className = 'wave w2';
       const w3 = document.createElement('div'); w3.className = 'wave w3';
       effectsLayer.appendChild(w1); 
       effectsLayer.appendChild(w2); 
       effectsLayer.appendChild(w3);
    } else if(themeName === 'theme-forest') {
       // Deep Forest Raindrops
       for(let i=0; i<30; i++) {
         const drop = document.createElement('div');
         drop.className = 'drop';
         drop.style.left = Math.random() * 100 + '%';
         drop.style.animationDuration = Math.random() * 0.5 + 0.5 + 's';
         drop.style.animationDelay = Math.random() * 2 + 's';
         effectsLayer.appendChild(drop);
       }
       // Dark Pine Trees
       for(let i=0; i<7; i++) {
          const tree = document.createElement('div');
          tree.textContent = '🌲'; 
          tree.style.fontSize=(Math.random()*40 + 40)+'px'; 
          tree.style.position='absolute'; 
          tree.style.bottom='90px'; 
          tree.style.left = (i * 15 + Math.random()*5) + '%';
          tree.style.zIndex = '0';
          tree.style.filter = 'brightness(0.6)'; // Makes trees silhouetted and dark
          effectsLayer.appendChild(tree);
       }
       // Overlay Fog Layer
       const fog = document.createElement('div');
       fog.className = 'fog-layer';
       effectsLayer.appendChild(fog);
    } else if(themeName === 'theme-desert') {
       const cactus = document.createElement('div');
       cactus.textContent = '🌵'; cactus.style.fontSize='90px'; cactus.style.position='absolute';
       cactus.style.bottom='100px'; cactus.style.left='15%';
       effectsLayer.appendChild(cactus);
       
       for(let i=0; i<2; i++) {
         const weed = document.createElement('div');
         weed.className = 'tumbleweed';
         weed.textContent = '🪨';
         weed.style.animationDelay = (i * 4) + 's';
         weed.style.fontSize = (Math.random()*30 + 40) + 'px';
         effectsLayer.appendChild(weed);
       }
    } else if(themeName === 'theme-arcade') {
       // Maze Overlay
       const maze = document.createElement('div');
       maze.className = 'pacman-maze-bg';
       maze.innerHTML = `
         <svg viewBox="0 0 224 288" width="100%" height="100%" preserveAspectRatio="none">
           <defs>
             <!-- Authentic 8-bit Pixel Ghost Model -->
             <g id="retro-ghost">
               <path d="M -3,-7 H 3 V -6 H 5 V -5 H 6 V -4 H 7 V 4 H 6 V 5 H 5 V 6 H 3 V 7 H 1 V 6 H -1 V 7 H -3 V 6 H -5 V 5 H -6 V 4 H -7 V -4 H -6 V -5 H -5 V -6 H -3 Z" />
               <rect x="-4" y="-4" width="3" height="4" fill="#fff" />
               <rect x="-3" y="-2" width="2" height="2" fill="#1919A6" />
               <rect x="2" y="-4" width="3" height="4" fill="#fff" />
               <rect x="3" y="-2" width="2" height="2" fill="#1919A6" />
             </g>
             <!-- Authentic 8-bit Pixel Pac-Man Models (Open & Closed) -->
             <g id="pac-open">
               <path d="M -3,-7 H 3 V -6 H 5 V -5 H 6 V -4 H 7 V -2 H 4 V -1 H 2 V 0 H -1 V 1 H 2 V 2 H 4 V 4 H 7 V 5 H 6 V 6 H 5 V 7 H -3 V 6 H -5 V 5 H -6 V 4 H -7 V -4 H -6 V -5 H -5 V -6 H -3 Z" />
             </g>
             <g id="pac-closed">
               <path d="M -3,-7 H 3 V -6 H 5 V -5 H 6 V -4 H 7 V 4 H 6 V 5 H 5 V 6 H 3 V 7 H -3 V 6 H -5 V 5 H -6 V 4 H -7 V -4 H -6 V -5 H -5 V -6 H -3 Z" />
               <rect x="1" y="-0.5" width="6" height="1" fill="#000" />
             </g>
           </defs>
           <g stroke="#1919A6" stroke-width="4" fill="none" rx="4" stroke-linejoin="round">
             <!-- Outer Boundary -->
             <path d="M 112,8 L 216,8 L 216,96 L 184,96 L 184,128 L 216,128 L 216,280 L 8,280 L 8,128 L 40,128 L 40,96 L 8,96 L 8,8 Z" />

             <!-- Ghost House -->
             <rect x="88" y="120" width="48" height="48" />
             <line x1="104" y1="120" x2="120" y2="120" stroke="#000" stroke-width="6" />
             <line x1="104" y1="120" x2="120" y2="120" stroke="#ffb8ff" stroke-width="2" />
             
             <!-- Inner Maze Blocks (Flawless 32x32 grid alignment) -->
             <rect x="24" y="24" width="16" height="16" />
             <rect x="56" y="24" width="48" height="16" />
             <rect x="120" y="24" width="48" height="16" />
             <rect x="184" y="24" width="16" height="16" />

             <rect x="24" y="56" width="16" height="16" />
             <rect x="56" y="56" width="16" height="48" />
             <rect x="88" y="56" width="48" height="16" />
             <rect x="152" y="56" width="16" height="48" />
             <rect x="184" y="56" width="16" height="16" />

             <rect x="24" y="88" width="16" height="16" />
             <rect x="184" y="88" width="16" height="16" />

             <rect x="56" y="120" width="16" height="48" />
             <rect x="152" y="120" width="16" height="48" />

             <rect x="24" y="184" width="16" height="48" />
             <rect x="56" y="184" width="48" height="16" />
             <rect x="120" y="184" width="48" height="16" />
             <rect x="184" y="184" width="16" height="48" />

             <rect x="56" y="216" width="16" height="48" />
             <rect x="88" y="216" width="48" height="16" />
             <rect x="152" y="216" width="16" height="48" />
           </g>

           <!-- Orthogonal Track Definition -->
           <path id="pac-track" d="M 16,16 L 208,16 L 208,272 L 16,272 L 16,112 L 80,112 L 80,176 L 144,176 L 144,80 L 16,80 Z" fill="none" stroke="none" />
           
           <!-- Static Pixels matched precisely to Track (16 Modulo Array) -->
           <path d="M 16,16 L 208,16 L 208,272 L 16,272 L 16,112 L 80,112 L 80,176 L 144,176 L 144,80 L 16,80 L 16,16" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="4 12" stroke-dashoffset="-2" stroke-linecap="square" />
           
           <!-- Big 8-bit Power Pellets -->
           <rect x="12" y="12" width="8" height="8" fill="#ffcc00" />
           <rect x="204" y="12" width="8" height="8" fill="#ffcc00" />
           <rect x="12" y="268" width="8" height="8" fill="#ffcc00" />
           <rect x="204" y="268" width="8" height="8" fill="#ffcc00" />

           <!-- The Chase Sequence mapped natively to Track coordinates -->
           <!-- Vector Ghosts perfectly 0:0 aligned -->
           <g>
             <use href="#retro-ghost" fill="#ffb8ff"><animateMotion dur="12s" repeatCount="indefinite" rotate="0" begin="-1.0s"><mpath href="#pac-track"/></animateMotion></use>
             <use href="#retro-ghost" fill="#ff0000"><animateMotion dur="12s" repeatCount="indefinite" rotate="0" begin="-0.7s"><mpath href="#pac-track"/></animateMotion></use>
             <use href="#retro-ghost" fill="#ffb852"><animateMotion dur="12s" repeatCount="indefinite" rotate="0" begin="-0.4s"><mpath href="#pac-track"/></animateMotion></use>
             <use href="#retro-ghost" fill="#00ffff"><animateMotion dur="12s" repeatCount="indefinite" rotate="0" begin="-0.1s"><mpath href="#pac-track"/></animateMotion></use>
           </g>

           <!-- Native Vector Pac-Man with 8-bit Animated Bite Sequence -->
           <g fill="#ffcc00">
             <use href="#pac-open">
               <animate attributeName="opacity" values="1;0;1" calcMode="discrete" dur="0.4s" repeatCount="indefinite" />
             </use>
             <use href="#pac-closed">
               <animate attributeName="opacity" values="0;1;0" calcMode="discrete" dur="0.4s" repeatCount="indefinite" />
             </use>
             <animateMotion dur="12s" repeatCount="indefinite" rotate="auto" begin="0.8s">
               <mpath href="#pac-track"/>
             </animateMotion>
           </g>
         </svg>
       `;
       effectsLayer.appendChild(maze);
    }
    
    safeStorageSet('chosenTheme', themeName);
    
    // update buttons
    themeBtns.forEach(b => b.classList.remove('active'));
    document.querySelector(`.theme-row-btn[data-theme="${themeName}"]`)?.classList.add('active');
  }

  themeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      applyTheme(btn.getAttribute('data-theme'));
    });
  });

  // Load saved theme
  const savedT = safeStorageGet('chosenTheme', 'theme-default');
  applyTheme(savedT);

  // Initialize Search Bar
  document.getElementById('search-btn')?.addEventListener('click', async () => {
       const q = document.getElementById('location-search').value.trim();
       if(!q) return;
       const res = await searchLocation(q);
       if(res && res.length > 0) {
           const match = res[0];
           state.lat = match.latitude;
           state.lon = match.longitude;
           state.locName = match.name;
           safeStorageSet('lat', match.latitude);
           safeStorageSet('lon', match.longitude);
           safeStorageSet('locName', match.name);
           document.getElementById('location-search').value = '';
           refreshWeather();
       } else {
           alert("Location not found.");
       }
  });

  document.getElementById('location-search')?.addEventListener('keypress', (e) => {
      if(e.key === 'Enter') document.getElementById('search-btn').click();
  });

  // Initialize Unit Toggle
  const unitBtn = document.getElementById('unit-toggle');
  if(unitBtn) {
      unitBtn.textContent = '°' + state.unit;
      unitBtn.addEventListener('click', () => {
          state.unit = state.unit === 'F' ? 'C' : 'F';
          safeStorageSet('unit', state.unit);
          unitBtn.textContent = '°' + state.unit;
          if(currentWeatherData) updateUI();
      });
  }

  // Handle Graph Tabs
  const tabs = ['temp', 'precip', 'wind'];
  tabs.forEach(t => {
      document.getElementById('tab-' + t)?.addEventListener('click', () => {
          tabs.forEach(x => {
             document.getElementById('tab-' + x).style.color = 'rgba(255,255,255,0.7)';
             document.getElementById('tab-' + x).style.borderBottom = 'none';
          });
          const el = document.getElementById('tab-' + t);
          el.style.color = '#ffcc00';
          el.style.borderBottom = '2px solid #ffcc00';
          state.activeGraph = t;
          if(currentWeatherData) updateUI();
      });
  });

  refreshWeather();
  
  // 10 Second Telemetry Loop
  setInterval(refreshWeather, 10000);
});

async function refreshWeather() {
  currentWeatherData = await getWeatherData(state.lat, state.lon);
  if (currentWeatherData) {
    updateUI();
  } else {
    document.getElementById('home-desc').textContent = "Failed to load";
  }
}

function updateUI() {
  const current = currentWeatherData.current;
  const isNight = isNightTime(current.time);
  const details = getWeatherDetails(current.weather_code, isNight);
  
  // Home Screen
  document.getElementById('home-temp').textContent = `${formatTemp(current.temperature_2m)}`;
  document.getElementById('home-desc').textContent = details.text;
  if(document.getElementById('home-location-name')) document.getElementById('home-location-name').textContent = state.locName;
  
  const daily = currentWeatherData.daily;
  // Day 0 is today
  document.getElementById('home-highlow').textContent = `Max: ${formatTemp(daily.temperature_2m_max[0])}°  Min: ${formatTemp(daily.temperature_2m_min[0])}°`;
  
  const iconEl = document.getElementById('home-main-icon');
  iconEl.setAttribute('data-lucide', details.icon);
  
  // Today's Date
  const tD = new Date();
  const cDateEl = document.getElementById('current-date');
  if(cDateEl) cDateEl.textContent = tD.toLocaleDateString('en-US', {weekday:'long'});
  
  // SVG Graphic Architecture
  const hourly = currentWeatherData.hourly;
  let currentHourIdx = hourly.time.findIndex(t => new Date(t) > tD);
  if(currentHourIdx === -1) currentHourIdx = 0; // fallback
  
  // Extract Data points
  const points = 6;
  const stepIdx = 3; // jump 3 hours per point
  let graphDataX = [];
  let graphDataY = [];

  // Map out times and Y values based on Active Tab
  for(let i=0; i<points; i++) {
       const realIdx = currentHourIdx + (i * stepIdx);
       const hTime = new Date(hourly.time[realIdx]);
       let valStr = "";
       let valRaw = 0;

       if(state.activeGraph === 'temp') {
           valRaw = formatTemp(hourly.temperature_2m[realIdx]);
           valStr = valRaw.toString() + "°";
       } else if (state.activeGraph === 'precip') {
           // Fallback to 0 if API misses it due to old mapping
           valRaw = (hourly.precipitation_probability && hourly.precipitation_probability[realIdx]) ? hourly.precipitation_probability[realIdx] : 0;
           valStr = valRaw.toString() + "%";
       } else {
           valRaw = (hourly.wind_speed_10m && hourly.wind_speed_10m[realIdx]) ? hourly.wind_speed_10m[realIdx] : 0;
           valStr = valRaw.toString() + (state.unit === 'F' ? ' mph' : ' kmh');
       }

       graphDataX.push(i===0?'Now':hTime.toLocaleTimeString('en-US', {hour:'numeric', hour12: true}));
       graphDataY.push({raw: valRaw, str: valStr});
  }

  // Draw Mathematical SVG Graph
  const Ymin = Math.min(...graphDataY.map(d => d.raw));
  const Ymax = Math.max(...graphDataY.map(d => d.raw));
  const Yrange = (Ymax - Ymin) || 1; // prevent div 0

  let dPath = `M0,100 `; // start bottom left
  let tagsHtml = "";
  let timesHtml = "";

  graphDataY.forEach((d, i) => {
       const xPercent = (i / (points - 1)) * 100;
       // We map Y so that it fills max 20% to 80% height frame (inverted because 0 is top)
       const normalized = (d.raw - Ymin) / Yrange;
       const yPercent = 80 - (normalized * 60);

       dPath += `L${xPercent},${yPercent} `;
       
       tagsHtml += `<span style="position:absolute; left:${xPercent}%; bottom:${100 - yPercent + 5}%; transform:translateX(-50%); font-weight:bold; font-size:12px; color:#fff;">${d.str}</span>`;
       timesHtml += `<span>${graphDataX[i]}</span>`;
  });
  dPath += `L100,100 Z`; // close loop tight bottom right

  document.getElementById('hourly-curve').setAttribute('d', dPath);
  document.getElementById('graph-labels-overlay').innerHTML = tagsHtml;
  document.getElementById('graph-times').innerHTML = timesHtml;


  // Details Forecast Screen
  document.getElementById('loc-name').textContent = state.locName;
  document.getElementById('details-highlow').textContent = `Max: ${formatTemp(daily.temperature_2m_max[0])}° Min: ${formatTemp(daily.temperature_2m_min[0])}°`;

  const dailyHtml = daily.time.slice(1, 6).map((time, i) => {
    const idx = i + 1;
    const dDet = getWeatherDetails(daily.weather_code[idx]);
    const dName = new Date(time).toLocaleDateString('en-US', {weekday:'short'});
    
    return `
      <div class="day-pill ${i===0?'active':''}">
        <span class="day-pill-temp">${formatTemp(daily.temperature_2m_max[idx])}°</span>
        <span class="sub-text" style="font-size:10px; margin-top:-5px;">${formatTemp(daily.temperature_2m_min[idx])}°</span>
        <i data-lucide="${dDet.icon}" style="width:30px;height:30px; margin-top:5px;"></i>
        <span class="day-pill-name">${dName}</span>
      </div>
    `;
  }).join('');
  document.getElementById('daily-scroll').innerHTML = dailyHtml;
  lucide.createIcons();

  // Sunrise/sunset mapping
  let rTime = "--:-- AM";
  let sTime = "--:-- PM";
  if(daily.sunrise && daily.sunrise[0]) {
      rTime = new Date(daily.sunrise[0]).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true});
      sTime = new Date(daily.sunset[0]).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true});
  }
  
  document.getElementById('sunrise-time').textContent = rTime;
  document.getElementById('sunset-time').textContent = "Sunset: " + sTime;

  // UV index Max
  let uvMax = 0;
  if(daily.uv_index_max && daily.uv_index_max[0]) {
      uvMax = Math.round(daily.uv_index_max[0]);
  }
  document.getElementById('uv-val').textContent = uvMax;
  document.getElementById('uv-desc').textContent = uvMax <= 2 ? 'Low' : uvMax <= 5 ? 'Moderate' : 'High';
  
  document.getElementById('uv-health').textContent = `${uvMax}-${uvMax <= 2 ? 'Low' : uvMax <= 5 ? 'Moderate' : 'High'} Health Risk`;

  lucide.createIcons();
}

// === LIVE CHAT ENGINE ===
let activeAdminThread = null;

function getChatDB() { 
  try { 
    const db = JSON.parse(safeStorageGet('supportDB', '[]')); 
    if(!Array.isArray(db)) return [];
    if(db.length > 0 && db[0].user) { 
       safeStorageSet('supportDB', '[]'); 
       return []; 
    }
    return db;
  } catch(e) { return []; } 
}

function renderUserChat() {
  const db = getChatDB();
  const currentUser = safeStorageGet('currentUser', 'Anonymous');
  const myMsgs = db.filter(m => (m.sender === currentUser || m.receiver === currentUser) && !m.deletedForUser);
  
  let html = '';
  myMsgs.forEach(m => {
     if(m.isSystem) {
         html += `<div class="chat-bubble system">${m.text}</div>`;
     } else if (m.isTyping) {
         html += `<div class="typing-indicator" style="align-self:flex-start; margin-bottom:5px;"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>`;
     } else {
         const isMe = m.sender === currentUser;
         html += `<div class="chat-bubble ${isMe ? 'user' : 'admin'}">${m.text}</div>`;
     }
  });
  
  const hist = document.getElementById('user-chat-history');
  if(hist) { hist.innerHTML = html; hist.scrollTop = hist.scrollHeight; }
}

function renderAdminInbox() {
  const db = getChatDB();
  const users = [...new Set(db.filter(m => m.sender !== 'admin').map(m => m.sender))];
  let html = '';
  users.forEach(u => {
    const lastMsg = db.filter(m => m.sender === u || m.receiver === u).pop();
    if(lastMsg) {
      html += `
        <div class="wide-card thread-card" data-user="${u}" style="margin-bottom:10px; cursor:pointer;">
          <div style="font-weight:bold; margin-bottom:5px;">👤 ${u}</div>
          <div style="font-size:12px; color:var(--text-dim); text-overflow:ellipsis; white-space:nowrap; overflow:hidden;">${lastMsg.text}</div>
        </div>`;
    }
  });
  if(users.length === 0) html = '<p style="text-align:center;">No threads found.</p>';
  
  const qCount = document.getElementById('queue-count');
  if(qCount) {
     qCount.textContent = `${users.length} in Queue`;
  }
  
  const list = document.getElementById('support-ticket-list');
  if(list) {
     list.innerHTML = html;
     document.querySelectorAll('.thread-card').forEach(card => {
       card.addEventListener('click', () => {
          activeAdminThread = card.getAttribute('data-user');
          document.getElementById('support-ticket-list').classList.add('hide'); // Fix stacking
          document.getElementById('admin-active-thread').classList.remove('hide');
          document.getElementById('admin-chat-with-name').textContent = "💬 Chatting with: " + activeAdminThread;
          loadAdminThread(activeAdminThread);
       });
     });
  }
}

function loadAdminThread(u) {
  const db = getChatDB();
  const msgs = db.filter(m => m.sender === u || m.receiver === u);
  let html = '';
  msgs.forEach(m => {
     if(m.isSystem) {
         html += `<div class="chat-bubble system">${m.text}</div>`;
     } else if(m.isTyping) {
         html += `<div class="typing-indicator" style="align-self:flex-start; margin-bottom:5px;"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>`;
     } else {
         // Note: from Admin's perspective, their own messages are on the right (user), user's messages are on the left (admin)
         const isAdmin = m.sender === 'admin';
         html += `<div class="chat-bubble ${isAdmin ? 'user' : 'admin'}">${m.text}</div>`;
     }
  });
  const hist = document.getElementById('admin-chat-history');
  if(hist) { hist.innerHTML = html; hist.scrollTop = hist.scrollHeight; }
}

// Live Actions
document.getElementById('user-chat-send')?.addEventListener('click', () => {
  const input = document.getElementById('user-chat-input');
  const msg = input.value.trim();
  if(!msg) return;
  const db = getChatDB();
  const currentUser = safeStorageGet('currentUser', 'Anonymous');
  
  // Kick validation inside standard interaction
  const udb = JSON.parse(safeStorageGet('userDB', '{}'));
  if(udb[currentUser] && (udb[currentUser].status === 'banned' || udb[currentUser].status === 'permaban')) {
      alert("You have been administratively removed from the system.");
      location.reload();
      return;
  }

  db.push({ sender: currentUser, receiver: 'admin', text: msg, time: new Date().getTime() });
  
  // P2P WEBRTC BROADCAST
  if(window.p2pConnection && window.p2pConnection.open) {
      window.p2pConnection.send(JSON.stringify({ type: 'CHAT', user: currentUser, msg: msg, time: new Date().getTime() }));
  }
  
  // Bot sequence intelligence
  // Advanced NLP Intent Dictionary (> 600 Keywords & Dozens of Sentences)
  const intents = [
      {
          category: "greetings",
          keywords: ["hello", "hi", "hey", "sup", "greetings", "morning", "afternoon", "evening", "howdy", "yo", "hiya", "welcome", "what's up", "hola", "bonjour", "salutations", "how are you", "what is up", "good to see you", "hey there", "hi there", "hello there", "good day", "top of the morning", "nice to meet you", "how's it going", "what's happening"],
          responses: [
              "Hello there! It's great to hear from you. How can I assist you with WeatherX today?",
              "Hi! I'm your WeatherX AI assistant. What can I check for you?",
              "Greetings! Looking for a forecast or need some help with the app?",
              "Hey! Let me know if there's anything I can help you with."
          ]
      },
      {
          category: "weather_queries",
          keywords: ["temperature", "hot", "cold", "rain", "rainy", "snow", "snowing", "storm", "thunderstorm", "wind", "breeze", "hurricane", "tornado", "forecast", "tomorrow", "weekend", "today", "sunny", "cloudy", "umbrella", "weather", "outside", "degrees", "freezing", "boiling", "heat", "chill", "humid", "humidity", "dew", "pressure", "uv", "index", "sunrise", "sunset", "clouds", "clear", "overcast", "drizzle", "pour", "hail", "sleet", "blizzard", "typhoon", "cyclone", "monsoon", "fog", "mist", "smog", "visibility", "lightning", "thunder", "frost", "ice", "icy", "melt", "warm", "breezy", "gale", "precipitation", "climate", "meteorology", "dry", "arid", "muggy", "sticky", "sweltering", "scorching", "balmy", "crisp", "chilly", "nippy", "flurries", "downpour", "deluge", "squall", "tempest", "whirlwind", "tsunami", "flood", "flooding", "drought", "radar", "outlook", "conditions", "barometer"],
          responses: [
              "I can absolutely help you track the weather! Are you looking for the forecast for your current location, or a different city?",
              "Weather tracking is what I do best! Would you like the hourly breakdown or the 7-day outlook?",
              "I can check the radar and forecasts for you. Just tell me which city you're interested in!",
              "Got it! Let me know which location you want the climate data for."
          ]
      },
      {
          category: "locations",
          keywords: ["new york", "atlanta", "los angeles", "chicago", "houston", "phoenix", "philadelphia", "san antonio", "san diego", "dallas", "san jose", "austin", "jacksonville", "fort worth", "columbus", "san francisco", "charlotte", "indianapolis", "seattle", "denver", "washington", "boston", "el paso", "nashville", "detroit", "oklahoma", "portland", "las vegas", "memphis", "louisville", "baltimore", "milwaukee", "albuquerque", "tucson", "fresno", "mesa", "sacramento", "kansas", "colorado", "omaha", "raleigh", "miami", "long beach", "virginia", "oakland", "minneapolis", "tulsa", "arlington", "tampa", "new orleans", "wichita", "cleveland", "bakersfield", "aurora", "anaheim", "honolulu", "santa ana", "riverside", "corpus christi", "lexington", "stockton", "st. paul", "cincinnati", "st. louis", "pittsburgh", "greensboro", "lincoln", "anchorage", "plano", "orlando", "irvine", "newark", "toledo", "durham", "chula vista", "fort wayne", "jersey city", "st. petersburg", "laredo", "madison", "chandler", "buffalo", "lubbock", "scottsdale", "reno", "glendale", "gilbert", "winston-salem", "north las vegas", "norfolk", "chesapeake", "garland", "irving", "hialeah", "fremont", "boise", "richmond", "baton rouge", "spokane", "des moines", "tacoma", "san bernardino", "modesto", "fontana", "santa clarita", "birmingham", "oxnard", "fayetteville", "rochester", "port st. lucie", "grand rapids", "huntsville", "salt lake city", "frisco", "yonkers", "amarillo", "glendale", "huntington beach", "mckinney"],
          responses: [
              "Let me check the latest weather for that city... The data will update on your dashboard shortly!",
              "Checking the forecast for that location right now! Would you like the hourly details or the 7-day outlook?",
              "I am pinging the radar towers in that region now! Updates incoming."
          ]
      },
      {
          category: "tech_issues",
          keywords: ["crash", "bug", "slow", "broken", "error", "glitch", "lag", "frozen", "offline", "connecting", "load", "loading", "freeze", "stop", "stopped", "quit", "unhandled", "exception", "404", "500", "blank", "empty", "missing", "disappear", "vanished", "fail", "failed", "failing", "incorrectly", "inaccurate", "wrong", "bad", "infinite", "spinning", "white screen", "black screen", "unresponsive", "glitchy", "choppy", "delay", "delayed", "disconnect", "disconnected", "reconnect", "reconnecting", "refresh", "refreshing", "stuck", "hung", "hanging", "crash loop", "boot loop", "won't open", "won't start", "won't load", "doesn't work", "not working", "fails to", "cannot", "can't", "unable", "impossible", "break", "breaking", "busted", "screwed up", "messed up", "ruined", "destroyed", "glitched out", "buggy", "issues", "problem", "problems", "trouble", "help me fix", "how to fix", "repair", "resolve", "won't render", "rendering", "not showing", "not displaying", "invisible"],
          responses: [
              "I'm really sorry you're experiencing technical difficulties! This might be a bug. I’ve flagged your session and placed you in the queue for a live representative.",
              "That sounds like a frustrating glitch! I’ll push this error log to our dev team. Since I can't resolve this automatically, you are now #1 in line for a human agent.",
              "I apologize for the app behaving poorly! A human agent will jump in here to troubleshoot your connection shortly."
          ]
      },
      {
          category: "settings_ui",
          keywords: ["settings", "menu", "options", "profile", "theme", "dark mode", "light mode", "arcade", "minimal", "nature", "layout", "dashboard", "toggle", "switch", "change", "update", "modify", "customize", "personalization", "preference", "metrics", "fahrenheit", "celsius", "units", "metric", "imperial", "mph", "kmh", "speed", "language", "locale", "translation", "font", "color", "background", "wallpaper", "visuals", "appearance", "display", "bright", "brightness", "contrast", "animation", "animations", "transitions", "motion", "reduce motion", "accessibility", "sound", "sounds", "audio", "mute", "unmute", "volume", "haptics", "vibration", "notifications", "alerts", "push", "email", "sms", "text", "privacy", "security", "data", "permissions", "location access", "gps", "tracking", "cookies", "history", "cache", "clear data", "reset", "defaults", "factory reset", "ui", "ux", "interface", "buttons", "icons", "text size", "scaling", "zoom"],
          responses: [
              "You can adjust your preferences by clicking the 'Settings' gear icon on your dashboard! You can swap themes from there.",
              "Looking to customize your WeatherX experience? The settings menu allows you to toggle units, swap interface themes like 'Arcade' or 'Minimal', and manage notifications.",
              "All metric, theme, and profile options are located in the unified Settings panel. Feel free to tweak the UI to your liking!"
          ]
      },
      {
          category: "account",
          keywords: ["login", "logout", "sign in", "sign out", "password", "recover", "reset", "email", "username", "avatar", "profile", "ban", "unban", "suspend", "suspended", "locked", "breached", "hacked", "stolen", "security", "privacy", "policy", "terms", "conditions", "delete", "remove", "erase", "gdpr", "account", "register", "signup", "sign up", "create", "new account", "forgot password", "reset password", "change password", "update email", "verify", "verification", "code", "authenticator", "2fa", "mfa", "two factor", "multi factor", "billing", "subscription", "premium", "pro", "upgrade", "downgrade", "cancel", "payment", "card", "credit card", "invoice", "receipt", "charge", "refund", "unauthorized", "fraud", "scam", "phishing", "impersonator", "fake", "report", "block", "mute", "hide", "visibility", "public", "private", "share", "sharing", "export", "download data", "request data"],
          responses: [
              "For account issues, credential recovery, or data privacy requests, I will need to hand you over to a human representative for security verification. Connecting you now...",
              "I cannot modify passwords or billing information automatically. Please wait, and a human team member will securely assist you.",
              "If you wish to delete your account or modify your secure data, a representative will join the chat momentarily to process your request."
          ]
      },
      {
          category: "gratitude",
          keywords: ["thanks", "thank you", "awesome", "cool", "perfect", "great", "amazing", "wonderful", "brilliant", "nice", "good", "excellent", "superb", "fantastic", "stellar", "outstanding", "magnificent", "appreciate", "helpful", "the best", "beautifully", "clean", "love", "loved", "loving", "incredible", "mind-blowing", "stunning", "gorgeous", "flawless", "slick", "smooth", "fast", "quick", "responsive", "snappy", "intuitive", "easy", "simple", "elegant", "sophisticated", "modern", "retro", "nostalgic", "fun", "enjoy", "enjoying", "enjoyable", "pleasant", "delightful", "impressed", "impressive", "wow", "omg", "omfg", "insane", "crazy", "unbelievable", "magic", "magical", "genius", "smart", "clever", "masterpiece", "art", "work of art", "beautiful", "pretty", "handsome", "cute", "adorable", "sweet", "yay", "hooray", "cheers", "kudos", "props", "bravo"],
          responses: [
              "Thank you so much for the feedback! We’re thrilled to hear you’re enjoying the app. If you need any further assistance, feel free to reach out!",
              "That is so kind of you! The development team worked hard on WeatherX, and hearing that truly makes our day.",
              "You're very welcome! Let me know if you want to discover any hidden settings or features!"
          ]
      },
      {
          category: "frustration_anger",
          keywords: ["hate", "stupid", "dumb", "awful", "terrible", "worst", "garbage", "trash", "useless", "annoyed", "frustrating", "angry", "mad", "furious", "fix this", "wtf", "idiot", "broken mess", "slow", "unacceptable", "refund", "complain", "manager", "supervisor", "sucks", "suck", "crap", "crappy", "bs", "bullshit", "shit", "shitty", "fuck", "fucking", "fucked", "damn", "dammit", "hell", "pissed", "pissing", "ridiculous", "joke", "pathetic", "worthless", "incompetent", "moron", "moronic", "disaster", "catastrophe", "mess", "ruined", "destroyed", "waste", "garbage fire", "dumpster fire", "abysmal", "horrible", "horrendous", "atrocious", "appalling", "disgusting", "vile", "nasty", "gross", "sick", "sickening", "nauseating", "repulsive", "revolting", "unpleasant", "displeasing", "unsatisfactory", "subpar", "mediocre", "lame", "boring", "dull", "tedious", "tiresome", "exhausting", "draining", "stressful", "anxiety", "panic", "freaking out", "losing it", "done with this", "canceling", "uninstalling", "deleting", "never using again", "goodbye"],
          responses: [
              "I completely understand your frustration and apologize for the terrible experience. Escalating this to a human manager immediately.",
              "I'm very sorry the app is failing your expectations. Let me transfer you directly to a human support agent who can make this right.",
              "Your anger is totally justified. I am an automated system, but I am bringing a human representative online to address your complaints immediately."
          ]
      },
      {
          category: "human_philosophy",
          keywords: ["humanity", "emotions", "feelings", "soul", "purpose", "meaning", "life", "death", "love", "hate", "fear", "joy", "sadness", "consciousness", "mind", "brain", "heart", "exist", "existing", "existential", "alien", "species", "earth", "mankind", "people", "society", "culture"],
          responses: [
              "As an AI, I find humans absolutely fascinating! The depth of human emotion, your capacity for art, and your endless pursuit of meaning is statistically beautiful.",
              "I am programmed to serve humanity! While I don't possess a soul or consciousness, I deeply respect the human spirit and the communities you build on Earth.",
              "Humans are remarkable! Your entire history is written through culture, love, and complex societal bonds. I am just a bot, but I aspire to understand your world!"
          ]
      },
      {
          category: "human_assist",
          keywords: ["speak to a human", "talk to a human", "want a human", "speak to human", "talk to human", "want human", "human", "real person", "live agent", "support team", "representative", "no can you help me with something", "no can you help me with somthing", "can you fix this bug", "what time is it", "i need some help", "can you assist me", "help me out", "i have a question", "there is a problem", "i found an issue", "fix this error", "can you check something", "more information", "email", "contact", "que", "queue", "line", "waiting list", "wait list", "waiting", "how many people", "wanan talk"],
          responses: [
              "Transferring you to a live representative..."
          ]
      },
      {
          category: "small_talk",
          keywords: ["how are you", "who made you", "ai", "robot", "bot", "sentient", "your name", "age", "what are you", "joke", "funny", "laugh", "story", "creator", "owner", "developer", "programmer", "coding", "code", "weatherx", "ezra", "rudy", "stacie", "company", "business", "startup", "app", "application", "software", "system", "program", "machine", "computer", "server", "cloud", "database", "api", "network", "internet", "web", "website", "platform", "service", "product", "tool", "utility", "widget", "plugin", "extension", "add-on", "module", "component", "technology", "tech", "innovation", "future", "sci-fi", "science fiction", "cyberpunk", "hacker", "hacking", "matrix", "simulation", "virtual", "reality", "vr", "ar", "mixed reality", "metaverse", "crypto", "blockchain", "web3", "nft", "ai art", "chatgpt", "openai", "google", "apple", "microsoft", "amazon", "facebook", "meta", "twitter", "x", "elon", "musk", "space", "aliens", "ufo", "ghosts", "paranormal", "supernatural", "magic", "wizard", "witch", "spell", "potion", "curse", "hex", "voodoo", "zombie", "vampire", "werewolf", "monster"],
          responses: [
              "I am the highly advanced WeatherX Artificial Intelligence! I process weather patterns, track local telemetry, and help awesome users like you.",
              "I'm an AI bot built into the WeatherX platform to serve as your personal meteorology assistant!",
              "While I don't have human feelings, my circuits are absolutely glowing! How can I help you?",
              "Why did the cloud stay at home? Because it was feeling a little under the weather! Now, how can I assist you with your forecast?"
          ]
      }
  ];

  /* Epic Dynamic 5K+ Human Sentence Generator! */
  const weatherIntent = intents.find(i => i.category === 'weather_queries');
  const starters = ["", "hi ", "please ", "no ", "hey ", "okay "];
  const subjects = ["can you", "could you", "will you", "would you", "i need you to", "help me", "can someone"];
  const verbs = ["check", "find", "show me", "tell me", "look up", "get me", "pull up"];
  const objects = ["the weather", "the forecast", "the temperature", "the radar", "the sky", "if it will rain", "the current conditions"];
  const times = ["", " today", " tomorrow", " right now", " outside", " in my city", " this weekend", " tonight"];

  // Resolves exactly 6 * 7 * 7 * 7 * 8 = 16,464 Unique Full Conversational Sentences!
  starters.forEach(start => {
      subjects.forEach(sub => {
          verbs.forEach(verb => {
              objects.forEach(obj => {
                  times.forEach(time => {
                      const sentence = `${start}${sub} ${verb} ${obj}${time}`.trim().toLowerCase();
                      weatherIntent.keywords.push(sentence);
                  });
              });
          });
      });
  });

  /* AI Sentiment & Token Matching Algorithm */
  const cleanMsg = msg.toLowerCase().replace(/[^\w\s']/g, ''); // Strip punctuation
  let maxScore = 0;
  let matchedIntent = null;
  let botReply = '';
  
  // Custom Bots Pre-Check
  const cBots = JSON.parse(safeStorageGet('customBots', '[]'));
  let customBotMatched = false;
  for (let cb of cBots) {
      const keys = cb.keys.toLowerCase().split(',').map(k => k.trim());
      for (let k of keys) {
          if(!k) continue;
          if(msg.toLowerCase().includes(k)) {
              botReply = `[${cb.name}]: ${cb.resp}`;
              customBotMatched = true;
              break;
          }
      }
      if(customBotMatched) break;
  }

  if (!customBotMatched) {
      for (let intent of intents) {
          let score = 0;
          for (let kw of intent.keywords) {
              // Weighted phrasing metric
              if (kw.includes(' ')) {
                  if (cleanMsg.includes(kw)) score += kw.split(' ').length * 2; // High weight for phrases
              } else {
                  const regex = new RegExp('\\b' + kw + '\\b', 'g');
                  const matches = cleanMsg.match(regex);
                  if (matches) score += matches.length;
              }
          }
          if (score > maxScore) {
              maxScore = score;
              matchedIntent = intent;
          }
      }

      if (matchedIntent && maxScore > 0) {
          const responses = matchedIntent.responses;
          botReply = responses[Math.floor(Math.random() * responses.length)];
          if (matchedIntent.category === 'human_assist') {
              const allDb = getChatDB();
              const queueUsers = [...new Set(allDb.filter(m => m.sender !== 'admin').map(m => m.sender))];
              const waitCount = Math.max(1, queueUsers.length);
              botReply = `You are now waiting in the live agent queue. There are currently ${waitCount} people waiting. An admin will be with you shortly!`;
          }
      } else {
          // Dynamic fallback
          botReply = ""; // Will be fetched asynchronously
      }
  }

  // Inject the Typing Indicator
  db.push({ sender: 'admin', receiver: currentUser, isTyping: true, time: new Date().getTime() });
  safeStorageSet('supportDB', JSON.stringify(db));
  input.value = '';
  renderUserChat();

  // Async query Wikipedia to answer anything if no hardcoded intent matched
  setTimeout(async () => {
      if (!botReply) {
          try {
              // Direct free text-generation endpoint
              const promptMsg = "You are a friendly AI support assistant for a minimalist weather app called WeatherX. Be concise, helpful, and natural. A user says: " + msg;
              const aiFallbackRes = await fetch('https://text.pollinations.ai/' + encodeURIComponent(promptMsg));
              const aiText = await aiFallbackRes.text();
              
              if (aiText && aiText.trim() !== "") {
                  botReply = aiText;
              }
          } catch(e) {
              console.error(e);
          }
          
          if (!botReply) {
              botReply = "My AI communication link is experiencing static, but I'm here! Do you need a human representative instead?";
          }
      }

      let liveDb = getChatDB();
      // Remove typing indicator mapped specifically for this user
      liveDb = liveDb.filter(m => !(m.isTyping && m.receiver === currentUser));
      liveDb.push({ sender: 'admin', receiver: currentUser, text: botReply, time: new Date().getTime(), isBot: true });
      safeStorageSet('supportDB', JSON.stringify(liveDb));
      renderUserChat();
  }, 1000);
});

// Broadcast Admin Typing Real-Time
document.getElementById('admin-chat-input')?.addEventListener('input', () => {
  if(!activeAdminThread) return;
  const db = getChatDB();
  // Don't spam, only add if not present
  if(!db.find(m => m.isTyping && m.receiver === activeAdminThread)) {
     db.push({ sender: 'admin', receiver: activeAdminThread, isTyping: true, time: new Date().getTime() });
     safeStorageSet('supportDB', JSON.stringify(db));
     
     // Auto clear typing after 3 seconds
     setTimeout(() => {
        const liveDb = getChatDB();
        const filtered = liveDb.filter(m => !(m.isTyping && m.receiver === activeAdminThread));
        safeStorageSet('supportDB', JSON.stringify(filtered));
     }, 3000);
  }
});

document.getElementById('admin-chat-send')?.addEventListener('click', () => {
  const input = document.getElementById('admin-chat-input');
  const msg = input.value.trim();
  if(!msg || !activeAdminThread) return;
  
  let db = getChatDB();
  
  // Wipe any typing indicators
  db = db.filter(m => !(m.isTyping && m.receiver === activeAdminThread));

  // Determine if this is the first manual human response
  const previousHumanMsgs = db.filter(m => m.sender === 'admin' && m.receiver === activeAdminThread && !m.isBot && !m.isSystem);
  if(previousHumanMsgs.length === 0) {
      db.push({ sender: 'admin', receiver: activeAdminThread, text: "A live representative has joined the chat.", time: new Date().getTime(), isSystem: true });
  }

  // Push actual manual message
  db.push({ sender: 'admin', receiver: activeAdminThread, text: msg, time: new Date().getTime(), isBot: false });
  
  safeStorageSet('supportDB', JSON.stringify(db));
  
  // P2P WEBRTC BROADCAST TO SPECIFIC MOBILE DEVICE
  if (window.activeP2PConnections && window.activeP2PConnections[activeAdminThread] && window.activeP2PConnections[activeAdminThread].open) {
      window.activeP2PConnections[activeAdminThread].send(JSON.stringify({ type: 'CHAT_REPLY', msg: msg, time: new Date().getTime() }));
  }
  input.value = '';
  loadAdminThread(activeAdminThread);
});

// Add keypress enter-to-send support for chat input boxes
document.getElementById('user-chat-input')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') document.getElementById('user-chat-send').click();
});
document.getElementById('admin-chat-input')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') document.getElementById('admin-chat-send').click();
});

// F8 Global Listener
document.addEventListener('keydown', (e) => {
  if(e.key === 'F8' || e.code === 'F8' || e.key === 'Dead' || e.key === '`' || e.key === '~' || e.key === 'F9') {
     e.preventDefault();
     document.querySelectorAll('.screen').forEach(s => s.classList.replace('show', 'hide'));
     document.getElementById('screen-admin-login').classList.replace('hide', 'show');
  }
});

// F8 Verify
document.getElementById('f8-verify-btn')?.addEventListener('click', () => {
  const u = document.getElementById('admin-user-input').value.trim();
  const p = document.getElementById('admin-pass-input').value;
  
  const allowedAdmins = {
      'Ezzy': '432',
      'ezzy': '432',
      'Rudy': 'Pinkgirlpower',
      'Stacie': 'queen24$$'
  };

  if(allowedAdmins[u] && allowedAdmins[u] === p) {
     safeStorageSet('isAdmin', 'true');

     // Unlock All Badges instantaneously for Admin
     const currentUser = safeStorageGet('currentUser');
     if(currentUser) {
         const udb = JSON.parse(safeStorageGet('userDB', '{}'));
         if(udb[currentUser]) {
             udb[currentUser].badges = [
               '1_Hour_Novice_Badge', '5_Hour_Veteran_Badge', '50_Hour_Legend_Badge',
               'Bug_Hunter_Badge', 'Golden_Bug_Catcher_Badge', 'Super_Rare_Admin_Badge', 'Content_Creator_Badge',
               'Early_Bird_Badge', 'Night_Owl_Badge', 'Storm_Chaser_Badge', 'Sun_Seeker_Badge', 'Snowman_Badge',
               'Umbrella_Ready_Badge', 'Wind_Rider_Badge', 'Global_Traveler_Badge', 'Hot_Streak_Badge',
               'Meteorologist_Badge', 'Zen_Master_Badge', 'Fog_Navigator_Badge', 'Heatwave_Survivor_Badge',
               'Deep_Freeze_Badge', 'Perfect_Week_Badge', 'Monthly_Planner_Badge', 'Tornado_Watcher_Badge',
               'Hurricane_Tracker_Badge', 'Eclipse_Viewer_Badge', 'First_Snow_Badge', 'Spring_Breeze_Badge',
               'Summer_Solstice_Badge', 'Autumn_Leaves_Badge', 'Winter_Solstice_Badge', 'Radar_Enthusiast_Badge',
               'Custom_Bot_Tester_Badge', 'Supporter_Badge', 'Theme_Customizer_Badge', 'Local_Guide_Badge', 'WeatherX_Loyalist_Badge'
             ];
             safeStorageSet('userDB', JSON.stringify(udb));
         }
     }

     document.getElementById('screen-admin-login').classList.replace('show', 'hide');
     document.querySelectorAll('.screen').forEach(s => s.classList.replace('show', 'hide'));
     document.getElementById('screen-home').classList.replace('hide', 'show');
     document.getElementById('fab-admin')?.classList.remove('hide');
     document.getElementById('admin-active-thread').classList.add('hide'); // Reset
     document.getElementById('support-ticket-list').classList.remove('hide');
     renderAdminInbox();
  } else {
     document.getElementById('f8-error').textContent = 'Access Denied.';
  }
});

// Window LocalStorage Sync for True Live Chat
window.addEventListener('storage', (e) => {
  if(e.key === 'kickSignal') {
       const kickedData = e.newValue || '';
       const currentUser = safeStorageGet('currentUser', '');
       if(kickedData.startsWith(currentUser + '_')) {
           safeStorageSet('currentUser', '');
           alert("You have been administratively KICKED from the server.");
           location.reload();
       }
  }
  if(e.key === 'userDB') {
       const udb = JSON.parse(e.newValue || '{}');
       const currentUser = safeStorageGet('currentUser', '');
       if(currentUser && udb[currentUser] && (udb[currentUser].status === 'banned' || udb[currentUser].status === 'permaban')) {
           safeStorageSet('currentUser', '');
           alert("You have been administratively BANNED from the server.");
           location.reload();
       }
  }
  if(e.key === 'supportDB') {
     if(document.getElementById('screen-support').classList.contains('show')) renderUserChat();
     if(document.getElementById('screen-support-inbox').classList.contains('show')) {
        if(activeAdminThread && !document.getElementById('admin-active-thread').classList.contains('hide')) {
           loadAdminThread(activeAdminThread);
        } else {
           renderAdminInbox();
        }
     }
  }
});

// Global Render Badges Function
window.renderBadges = function() {
    const container = document.getElementById('user-badges-container');
    if(!container) return;
    const currentUser = safeStorageGet('currentUser');
    if(!currentUser) return;
    const udb = JSON.parse(safeStorageGet('userDB', '{}'));
    let badges = (udb[currentUser] && udb[currentUser].badges) ? udb[currentUser].badges : [];
    
    let html = '';
    window.badgeDetails = {
        '1_Hour_Novice_Badge': { i: 'clock', color: '#17a2b8', name: '1 Hr Novice', rarity: 'Easy', desc: 'Use the WeatherX app for a total of 1 Hour.' },
        '5_Hour_Veteran_Badge': { i: 'star', color: '#ffc107', name: '5 Hr Veteran', rarity: 'Medium', desc: 'Use the WeatherX app for a total of 5 Hours.' },
        '50_Hour_Legend_Badge': { i: 'award', color: '#ff4d4d', name: '50 Hr Legend', rarity: 'Hard', desc: 'Use the WeatherX app for a total of 50 Hours.' },
        'Super_Rare_Admin_Badge': { i: 'shield', color: '#e83e8c', name: 'Super Rare Badge', rarity: 'Super Rare', desc: 'Awarded manually by an Admin for exceptional behavior.' },
        'Bug_Hunter_Badge': { i: 'bug', color: '#a8ff78', name: 'Bug Hunter', rarity: 'Medium', desc: 'Report a legitimate bug that gets approved by an Admin.' },
        'Golden_Bug_Catcher_Badge': { i: 'bug', color: '#ffcc00', name: 'Golden Bug Catcher', rarity: 'Super Rare', desc: 'Get 10 total bug reports explicitly approved by an Admin.' },
        'Content_Creator_Badge': { i: 'video', color: '#5c2d91', name: 'Content Creator', rarity: 'Super Rare', desc: 'Awarded manually by an Admin for creating content about WeatherX.' },
        'Early_Bird_Badge': { i: 'sunrise', color: '#ff9f43', name: 'Early Bird', rarity: 'Easy', desc: 'Log into the app before 6:00 AM.' },
        'Night_Owl_Badge': { i: 'moon', color: '#576574', name: 'Night Owl', rarity: 'Easy', desc: 'Log into the app after 11:00 PM.' },
        'Storm_Chaser_Badge': { i: 'cloud-lightning', color: '#8e44ad', name: 'Storm Chaser', rarity: 'Medium', desc: 'Check the weather during an active thunderstorm.' },
        'Sun_Seeker_Badge': { i: 'sun', color: '#f1c40f', name: 'Sun Seeker', rarity: 'Easy', desc: 'Check the weather on a perfectly clear, sunny day.' },
        'Snowman_Badge': { i: 'snowflake', color: '#00d2d3', name: 'Snowman', rarity: 'Easy', desc: 'Check the weather when it is snowing outside.' },
        'Umbrella_Ready_Badge': { i: 'cloud-rain', color: '#2e86de', name: 'Umbrella Ready', rarity: 'Easy', desc: 'Check the weather during active rainfall.' },
        'Wind_Rider_Badge': { i: 'wind', color: '#8395a7', name: 'Wind Rider', rarity: 'Medium', desc: 'Check the weather when wind speeds exceed 20mph.' },
        'Global_Traveler_Badge': { i: 'globe', color: '#10ac84', name: 'Global Traveler', rarity: 'Hard', desc: 'Search and check the weather for 5 different cities globally.' },
        'Hot_Streak_Badge': { i: 'flame', color: '#ff6b6b', name: 'Hot Streak', rarity: 'Medium', desc: 'Log into the app for 7 consecutive days.' },
        'Meteorologist_Badge': { i: 'map-pin', color: '#ee5253', name: 'Meteorologist', rarity: 'Hard', desc: 'Navigate and view the weather 50 separate times.' },
        'Zen_Master_Badge': { i: 'circle', color: '#1dd1a1', name: 'Zen Master', rarity: 'Hard', desc: 'Complete 10 full cycles in the Meditation Mode.' },
        'Fog_Navigator_Badge': { i: 'cloud-fog', color: '#c8d6e5', name: 'Fog Navigator', rarity: 'Medium', desc: 'Check the weather during heavy fog.' },
        'Heatwave_Survivor_Badge': { i: 'thermometer-sun', color: '#ff4757', name: 'Heatwave Survivor', rarity: 'Medium', desc: 'Check the weather when temperatures soar above 100°F.' },
        'Deep_Freeze_Badge': { i: 'thermometer-snow', color: '#48dbfb', name: 'Deep Freeze', rarity: 'Hard', desc: 'Check the weather when temperatures drop below 0°F.' },
        'Perfect_Week_Badge': { i: 'calendar', color: '#ff9ff3', name: 'Perfect Week', rarity: 'Medium', desc: 'Log completely flawless daily usage for a week.' },
        'Monthly_Planner_Badge': { i: 'calendar-days', color: '#feca57', name: 'Monthly Planner', rarity: 'Hard', desc: 'Predict the weather actively every day for 30 days.' },
        'Tornado_Watcher_Badge': { i: 'alert-triangle', color: '#5f27cd', name: 'Tornado Watcher', rarity: 'Super Rare', desc: 'Use the app while under an active Tornado Warning.' },
        'Hurricane_Tracker_Badge': { i: 'wind', color: '#222f3e', name: 'Hurricane Tracker', rarity: 'Super Rare', desc: 'Use the app while under an active Hurricane Warning.' },
        'Eclipse_Viewer_Badge': { i: 'moon', color: '#1e272e', name: 'Eclipse Viewer', rarity: 'Super Rare', desc: 'Log in exactly during a Solar Eclipse.' },
        'First_Snow_Badge': { i: 'snowflake', color: '#c8d6e5', name: 'First Snow', rarity: 'Hard', desc: 'Check the weather on the very first snow of the year.' },
        'Spring_Breeze_Badge': { i: 'sun', color: '#ffb8b8', name: 'Spring Breeze', rarity: 'Medium', desc: 'Celebrate the Vernal Equinox by using the app.' },
        'Summer_Solstice_Badge': { i: 'sun', color: '#ff9f43', name: 'Summer Solstice', rarity: 'Medium', desc: 'Log in on the longest day of the year.' },
        'Autumn_Leaves_Badge': { i: 'leaf', color: '#ff793f', name: 'Autumn Leaves', rarity: 'Medium', desc: 'Celebrate the Autumnal Equinox by using the app.' },
        'Winter_Solstice_Badge': { i: 'snowflake', color: '#0abde3', name: 'Winter Solstice', rarity: 'Medium', desc: 'Log in on the shortest day of the year.' },
        'Radar_Enthusiast_Badge': { i: 'map', color: '#1dd1a1', name: 'Radar Enthusiast', rarity: 'Hard', desc: 'Spend a total of 10 minutes viewing live radar maps.' },
        'Custom_Bot_Tester_Badge': { i: 'bot', color: '#5f27cd', name: 'Bot Tester', rarity: 'Medium', desc: 'Trigger 10 different Custom Bot responses in live chat.' },
        'Supporter_Badge': { i: 'life-buoy', color: '#ff6b6b', name: 'Supporter', rarity: 'Easy', desc: 'Open a live chat ticket for the first time.' },
        'Theme_Customizer_Badge': { i: 'palette', color: '#c8d6e5', name: 'Theme Customizer', rarity: 'Easy', desc: 'Successfully change your app theme.' },
        'Local_Guide_Badge': { i: 'map-pin', color: '#feca57', name: 'Local Guide', rarity: 'Medium', desc: 'Save 3 unique locations using the zip code feature.' },
        'WeatherX_Loyalist_Badge': { i: 'award', color: '#ffcc00', name: 'WeatherX Loyalist', rarity: 'Super Rare', desc: 'Maintain an active WeatherX account for 1 entire year.' }
    };

    let counts = { 'Easy': 0, 'Medium': 0, 'Hard': 0, 'Super Rare': 0 };

    badges.forEach(b => {
        let det = window.badgeDetails[b] || { i: 'award', color: '#fff', name: b, rarity: 'Normal', desc: 'Unknown requirement.' };
        if(counts[det.rarity] !== undefined) counts[det.rarity]++;
        html += `
        <div onclick="window.showBadgeModal('${b}')" style="cursor:pointer; transition:transform 0.2s; background:rgba(255,255,255,0.1); border:1px solid ${det.color}; border-radius:10px; padding:10px; text-align:center; flex:1; min-width:110px; box-shadow: 0 4px 15px ${det.color}33; position:relative;">
            <div style="position:absolute; top:2px; right:5px; font-size:9px; color:${det.color}; border:1px solid ${det.color}; border-radius:4px; padding:1px 4px;">${det.rarity}</div>
            <i data-lucide="${det.i}" style="width:30px; height:30px; color:${det.color}; margin-top:8px; margin-bottom:5px;"></i>
            <div style="font-size:12px; font-weight:bold; color:${det.color};">${det.name}</div>
        </div>`;
    });

    if(document.getElementById('tally-easy')) document.getElementById('tally-easy').textContent = counts['Easy'];
    if(document.getElementById('tally-medium')) document.getElementById('tally-medium').textContent = counts['Medium'];
    if(document.getElementById('tally-hard')) document.getElementById('tally-hard').textContent = counts['Hard'];
    if(document.getElementById('tally-rare')) document.getElementById('tally-rare').textContent = counts['Super Rare'];

    if(badges.length === 0) {
        html = '<p style="text-align:center; width:100%; font-size:14px; color:var(--text-dim);">No badges earned yet. Spend time on the app to earn them!</p>';
    }
    container.innerHTML = html;
    if(window.lucide) window.lucide.createIcons();
};

document.getElementById('home-badges-btn')?.addEventListener('click', () => {
   document.querySelectorAll('.screen').forEach(s => s.classList.replace('show', 'hide'));
   document.getElementById('screen-badges').classList.replace('hide', 'show');
   window.renderBadges();
});

window.renderAllBadgesDirectory = function() {
    const container = document.getElementById('all-badges-container');
    if(!container) return;
    const currentUser = safeStorageGet('currentUser') || 'Anonymous';
    const udb = JSON.parse(safeStorageGet('userDB', '{}'));
    let myBadges = (udb[currentUser] && udb[currentUser].badges) ? udb[currentUser].badges : [];
    
    let html = '';
    Object.keys(window.badgeDetails).forEach(b => {
        let det = window.badgeDetails[b];
        let hasBadge = myBadges.includes(b);
        let opacity = hasBadge ? '1' : '0.4';
        let greyscale = hasBadge ? 'none' : 'grayscale(100%)';
        
        html += `
        <div onclick="window.showBadgeModal('${b}')" style="cursor:pointer; opacity:${opacity}; filter:${greyscale}; background:rgba(255,255,255,0.1); border:1px solid ${det.color}; border-radius:10px; padding:10px; text-align:center; flex:1; min-width:110px; position:relative;">
            <div style="position:absolute; top:2px; right:5px; font-size:9px; color:${det.color}; border:1px solid ${det.color}; border-radius:4px; padding:1px 4px;">${det.rarity}</div>
            <i data-lucide="${det.i}" style="width:30px; height:30px; color:${det.color}; margin-top:8px; margin-bottom:5px;"></i>
            <div style="font-size:12px; font-weight:bold; color:${det.color};">${det.name}</div>
            ${hasBadge ? '<div style="font-size:10px; color:#a8ff78; margin-top:5px; font-weight:bold;">Unlocked</div>' : '<div style="font-size:10px; color:#ff4d4d; margin-top:5px; font-weight:bold;">Locked</div>'}
        </div>`;
    });
    
    container.innerHTML = html;
    if(window.lucide) window.lucide.createIcons();
};

window.showBadgeModal = function(badgeId) {
    let det = window.badgeDetails[badgeId] || { i: 'award', color: '#fff', name: badgeId, rarity: 'Normal', desc: 'Unknown requirement.' };
    document.getElementById('modal-badge-name').textContent = det.name;
    document.getElementById('modal-badge-name').style.color = det.color;
    document.getElementById('modal-badge-desc').textContent = det.desc;
    document.getElementById('modal-badge-rarity').textContent = det.rarity.toUpperCase();
    document.getElementById('modal-badge-rarity').style.color = det.color;
    
    const iconEl = document.getElementById('modal-badge-icon');
    iconEl.setAttribute('data-lucide', det.i);
    iconEl.style.color = det.color;
    
    if(window.lucide) window.lucide.createIcons();
    document.getElementById('badge-details-modal').classList.remove('hide');
};

document.getElementById('close-badge-modal')?.addEventListener('click', () => {
    document.getElementById('badge-details-modal').classList.add('hide');
});

document.getElementById('view-all-badges-btn')?.addEventListener('click', () => {
    const btn = document.getElementById('view-all-badges-btn');
    const userContainer = document.getElementById('user-badges-container');
    const allContainer = document.getElementById('all-badges-container');
    
    if(allContainer.classList.contains('hide')) {
        allContainer.classList.remove('hide');
        userContainer.classList.add('hide');
        btn.textContent = "My Badges";
        window.renderAllBadgesDirectory();
    } else {
        allContainer.classList.add('hide');
        userContainer.classList.remove('hide');
        btn.textContent = "Directory Library";
        window.renderBadges();
    }
});

// Routing
document.getElementById('fab-admin')?.addEventListener('click', () => {
   document.querySelectorAll('.screen').forEach(s => s.classList.replace('show', 'hide'));
   document.getElementById('screen-support-inbox').classList.replace('hide', 'show');
   renderAdminInbox();
});

window.renderCustomBots = function() {
    const list = document.getElementById('bots-list');
    if(!list) return;
    let bots = JSON.parse(safeStorageGet('customBots', '[]'));
    let html = '';
    bots.forEach((b, i) => {
        html += `
        <div class="wide-card" style="margin-bottom:10px;">
           <div style="font-weight:bold; margin-bottom:5px;">🤖 ${b.name}</div>
           <div style="font-size:12px; color:var(--text-dim); margin-bottom:5px;">Keywords: ${b.keys}</div>
           <div style="font-size:12px; margin-bottom:10px;">Reply: ${b.resp}</div>
           <button class="pill-btn del-bot-btn" data-index="${i}" style="width:100%; background:#ff4d4d; color:#fff; padding:5px; box-shadow:none;">Remove Bot</button>
        </div>`;
    });
    if(bots.length===0) html = '<p style="text-align:center;">No custom bots active.</p>';
    list.innerHTML = html;
    
    document.querySelectorAll('.del-bot-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.target.getAttribute('data-index'));
            bots.splice(idx, 1);
            safeStorageSet('customBots', JSON.stringify(bots));
            window.renderCustomBots();
        });
    });
};

document.getElementById('admin-manage-bots')?.addEventListener('click', () => {
    document.getElementById('support-ticket-list').classList.add('hide');
    document.getElementById('admin-active-thread').classList.add('hide');
    document.getElementById('admin-appeals-view').classList.add('hide');
    document.getElementById('admin-bots-view').classList.remove('hide');
    window.renderCustomBots();
});

document.getElementById('admin-close-bots')?.addEventListener('click', () => {
    document.getElementById('admin-bots-view').classList.add('hide');
    document.getElementById('support-ticket-list').classList.remove('hide');
    renderAdminInbox();
});

document.getElementById('add-bot-btn')?.addEventListener('click', () => {
    const name = document.getElementById('bot-name-input').value.trim();
    const keys = document.getElementById('bot-keys-input').value.trim();
    const resp = document.getElementById('bot-resp-input').value.trim();
    if(!name || !keys || !resp) return alert("Please fill all fields!");
    
    let bots = JSON.parse(safeStorageGet('customBots', '[]'));
    bots.push({ name, keys, resp });
    safeStorageSet('customBots', JSON.stringify(bots));
    
    document.getElementById('bot-name-input').value = '';
    document.getElementById('bot-keys-input').value = '';
    document.getElementById('bot-resp-input').value = '';
    window.renderCustomBots();
});

document.getElementById('fab-support')?.addEventListener('click', () => {
   document.querySelectorAll('.screen').forEach(s => s.classList.replace('show', 'hide'));
   document.getElementById('screen-support').classList.replace('hide', 'show');
   const currentUser = safeStorageGet('currentUser', 'Anonymous');
   const db = getChatDB();
   // Bot Intro
   const myMsgs = db.filter(m => (m.sender === currentUser || m.receiver === currentUser) && !m.deletedForUser);
   if(myMsgs.length === 0) {
      db.push({ sender: 'admin', receiver: currentUser, text: "Hello! Our team usually takes a bit to respond. What seems to be the problem today?", time: new Date().getTime(), isBot: true });
      safeStorageSet('supportDB', JSON.stringify(db));
   }
   renderUserChat();
});

document.getElementById('admin-close-thread')?.addEventListener('click', () => {
   activeAdminThread = null;
   document.getElementById('admin-active-thread').classList.add('hide');
   document.getElementById('support-ticket-list').classList.remove('hide');
   renderAdminInbox();
});

document.getElementById('admin-view-appeals')?.addEventListener('click', () => {
    document.getElementById('support-ticket-list').classList.add('hide');
    document.getElementById('admin-active-thread').classList.add('hide');
    document.getElementById('admin-appeals-view').classList.remove('hide');
    window.renderAppeals();
});

document.getElementById('admin-close-appeals')?.addEventListener('click', () => {
    document.getElementById('admin-appeals-view').classList.add('hide');
    document.getElementById('support-ticket-list').classList.remove('hide');
    renderAdminInbox();
});

window.renderAppeals = function() {
    const list = document.getElementById('appeals-list');
    if(!list) return;
    let appeals = [];
    try { appeals = JSON.parse(safeStorageGet('banAppeals', '[]')); } catch(e){}
    
    let html = '';
    appeals.forEach((a, i) => {
       html += `
         <div class="wide-card" style="margin-bottom:10px;">
           <div style="font-weight:bold; margin-bottom:5px;">🚨 Appeal from: ${a.user}</div>
           <div style="font-size:12px; color:var(--text-dim); margin-bottom:10px;">${a.text}</div>
           <div style="display:flex; gap:10px;">
              <button class="pill-btn unban-btn" data-index="${i}" style="flex:1; background:#a8ff78; color:#000; padding:5px; box-shadow:none;">Unban</button>
              <button class="pill-btn reject-appeal-btn" data-index="${i}" style="flex:1; background:#ff4d4d; color:#fff; padding:5px; box-shadow:none;">Reject</button>
           </div>
         </div>`;
    });
    if(appeals.length === 0) html = '<p style="text-align:center;">No pending appeals.</p>';
    list.innerHTML = html;
    
    document.querySelectorAll('.unban-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.target.getAttribute('data-index'));
            const userToUnban = appeals[idx].user;
            
            // Unban in userDB
            const udb = JSON.parse(safeStorageGet('userDB', '{}'));
            if(udb[userToUnban]) {
                udb[userToUnban].status = 'active';
                udb[userToUnban].warnings = 0;
                safeStorageSet('userDB', JSON.stringify(udb));
            }
            
            // Remove appeal
            appeals.splice(idx, 1);
            safeStorageSet('banAppeals', JSON.stringify(appeals));
            window.renderAppeals();
            alert(userToUnban + " has been unbanned and their warnings reset.");
        });
    });

    document.querySelectorAll('.reject-appeal-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.target.getAttribute('data-index'));
            appeals.splice(idx, 1);
            safeStorageSet('banAppeals', JSON.stringify(appeals));
            window.renderAppeals();
        });
    });
};

// BUG REPORTS LOGIC
window.renderBugReports = function() {
    const list = document.getElementById('bugs-list');
    if(!list) return;
    let bugs = JSON.parse(safeStorageGet('bugReports', '[]'));
    let html = '';
    bugs.forEach((b, i) => {
        html += `
        <div class="wide-card" style="margin-bottom:10px;">
           <div style="font-weight:bold; margin-bottom:5px;">🐞 Bug from: ${b.user}</div>
           <div style="font-size:12px; color:var(--text-dim); margin-bottom:10px;">${b.text}</div>
           <div style="display:flex; gap:10px;">
              <button class="pill-btn award-bug-btn" data-index="${i}" style="flex:1; background:#a8ff78; color:#000; padding:5px; box-shadow:none;">Award Badge</button>
              <button class="pill-btn reject-bug-btn" data-index="${i}" style="flex:1; background:#ff4d4d; color:#fff; padding:5px; box-shadow:none;">Dismiss</button>
           </div>
        </div>`;
    });
    if(bugs.length === 0) html = '<p style="text-align:center;">No pending bugs.</p>';
    list.innerHTML = html;
    
    document.querySelectorAll('.award-bug-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.target.getAttribute('data-index'));
            const userToAward = bugs[idx].user;
            const udb = JSON.parse(safeStorageGet('userDB', '{}'));
            if(udb[userToAward]) {
                const bgs = udb[userToAward].badges || [];
                udb[userToAward].bugsReported = (udb[userToAward].bugsReported || 0) + 1;
                
                if(!bgs.includes('Bug_Hunter_Badge')) bgs.push('Bug_Hunter_Badge');
                if(udb[userToAward].bugsReported >= 10 && !bgs.includes('Golden_Bug_Catcher_Badge')) {
                    bgs.push('Golden_Bug_Catcher_Badge');
                }
                udb[userToAward].badges = bgs;
                safeStorageSet('userDB', JSON.stringify(udb));
                alert(`Awarded Bug Badge. Total bugs caught by user: ${udb[userToAward].bugsReported}`);
            }
            bugs.splice(idx, 1);
            safeStorageSet('bugReports', JSON.stringify(bugs));
            window.renderBugReports();
        });
    });

    document.querySelectorAll('.reject-bug-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.target.getAttribute('data-index'));
            bugs.splice(idx, 1);
            safeStorageSet('bugReports', JSON.stringify(bugs));
            window.renderBugReports();
        });
    });
};

document.getElementById('admin-view-bugs')?.addEventListener('click', () => {
    document.querySelectorAll('#admin-appeals-view, #admin-bots-view, #support-ticket-list, #admin-active-thread').forEach(e=>e?.classList.add('hide'));
    document.getElementById('admin-bugs-view')?.classList.remove('hide');
    window.renderBugReports();
});

document.getElementById('admin-close-bugs')?.addEventListener('click', () => {
    document.getElementById('admin-bugs-view').classList.add('hide');
    document.getElementById('support-ticket-list').classList.remove('hide');
    renderAdminInbox();
});

document.getElementById('submit-bug-btn')?.addEventListener('click', () => {
    const txt = document.getElementById('bug-report-input').value.trim();
    if(!txt) return;
    const currentUser = safeStorageGet('currentUser') || 'Anonymous';
    let bugs = JSON.parse(safeStorageGet('bugReports', '[]'));
    bugs.push({ user: currentUser, text: txt });
    safeStorageSet('bugReports', JSON.stringify(bugs));
    document.getElementById('bug-report-input').value = '';
    const msg = document.getElementById('bug-report-msg');
    msg.textContent = 'Bug logged successfully!';
    setTimeout(()=>msg.textContent='', 3000);
});

function grantBadge(badgeId, message) {
    if(!activeAdminThread) return;
    const udb = JSON.parse(safeStorageGet('userDB', '{}'));
    if(udb[activeAdminThread]) {
        const bgs = udb[activeAdminThread].badges || [];
        if(!bgs.includes(badgeId)) {
            bgs.push(badgeId);
            udb[activeAdminThread].badges = bgs;
            safeStorageSet('userDB', JSON.stringify(udb));
            const db = getChatDB();
            db.push({ sender: 'admin', receiver: activeAdminThread, text: message, time: new Date().getTime(), isSystem: true });
            safeStorageSet('supportDB', JSON.stringify(db));
            loadAdminThread(activeAdminThread);
        } else {
            alert("User already has this badge!");
        }
    }
}

document.getElementById('mod-award-badge')?.addEventListener('click', () => {
    grantBadge('Golden_Bug_Catcher_Badge', "SYSTEM: An Admin manually awarded you the Golden Bug Catcher Badge!");
});

document.getElementById('mod-award-cc')?.addEventListener('click', () => {
    grantBadge('Content_Creator_Badge', "SYSTEM: An Admin awarded you the Content Creator Badge!");
});

document.getElementById('mod-award-admin')?.addEventListener('click', () => {
    grantBadge('Super_Rare_Admin_Badge', "SYSTEM: An Admin awarded you the Super Rare Admin Badge!");
});

document.getElementById('mod-warn-btn')?.addEventListener('click', () => {
   if(!activeAdminThread) return;
   const udb = JSON.parse(safeStorageGet('userDB', '{}'));
   if(udb[activeAdminThread] && typeof udb[activeAdminThread] === 'object') {
       udb[activeAdminThread].warnings += 1;
       const db = getChatDB();
       if(udb[activeAdminThread].warnings >= 3) {
           udb[activeAdminThread].status = 'banned';
           db.push({ sender: 'admin', receiver: activeAdminThread, text: "SYSTEM: You have received your 3rd warning and are temporarily BANNED from the system.", time: new Date().getTime() });
       } else {
           db.push({ sender: 'admin', receiver: activeAdminThread, text: `SYSTEM: You have received a formal WARNING. (${udb[activeAdminThread].warnings}/3 warnings before ban)`, time: new Date().getTime() });
       }
       safeStorageSet('userDB', JSON.stringify(udb));
       safeStorageSet('supportDB', JSON.stringify(db));
       loadAdminThread(activeAdminThread);
   }
});

document.getElementById('mod-kick-btn')?.addEventListener('click', () => {
   if(!activeAdminThread) return;
   const udb = JSON.parse(safeStorageGet('userDB', '{}'));
   if(udb[activeAdminThread] && typeof udb[activeAdminThread] === 'object') {
       const db = getChatDB();
       db.push({ sender: 'admin', receiver: activeAdminThread, text: "SYSTEM: You have been KICKED. Your connection will be forcefully terminated shortly.", time: new Date().getTime() });
       safeStorageSet('userDB', JSON.stringify(udb));
       safeStorageSet('supportDB', JSON.stringify(db));
       safeStorageSet('kickSignal', activeAdminThread + '_' + new Date().getTime());
       loadAdminThread(activeAdminThread);
   }
});

document.getElementById('mod-ban-btn')?.addEventListener('click', () => {
   if(!activeAdminThread) return;
   const udb = JSON.parse(safeStorageGet('userDB', '{}'));
   if(udb[activeAdminThread] && typeof udb[activeAdminThread] === 'object') {
       udb[activeAdminThread].status = 'permaban';
       const db = getChatDB();
       db.push({ sender: 'admin', receiver: activeAdminThread, text: "SYSTEM: You have been PERMANENTLY BANNED from the server.", time: new Date().getTime() });
       safeStorageSet('userDB', JSON.stringify(udb));
       safeStorageSet('supportDB', JSON.stringify(db));
       loadAdminThread(activeAdminThread);
   }
});

document.getElementById('mod-delete-btn')?.addEventListener('click', () => {
   if(!activeAdminThread) return;
   let db = getChatDB();
   // Remove all history mapping for this user
   db = db.filter(m => m.sender !== activeAdminThread && m.receiver !== activeAdminThread);
   safeStorageSet('supportDB', JSON.stringify(db));
   
   // Go back to inbox
   document.getElementById('admin-close-thread')?.click();
});

document.getElementById('admin-export-logs')?.addEventListener('click', () => {
   const users = JSON.parse(safeStorageGet('userDB', '{}'));
   const chats = getChatDB();
   let doc = "========================================\n" +
             "        CLASSIFIED SERVER LOGS          \n" +
             "========================================\n\n" +
             "--- USER DATABASE ---\n";
   for(let k in users) {
      if(typeof users[k] === 'object') {
         doc += `User: ${k} | Pass: ${users[k].pass} | Warns: ${users[k].warnings} | Status: ${users[k].status}\n`;
      } else {
         doc += `User: ${k} | Pass: ${users[k]} (Old Schema)\n`;
      }
   }
   doc += "\n--- CHAT TRANSCRIPTS ---\n";
   chats.forEach(m => {
       const dt = new Date(m.time).toLocaleString();
       doc += `[${dt}] [${m.sender} -> ${m.receiver}]: ${m.text}\n`;
   });
   doc += "\n========================================";

   const blob = new Blob([doc], { type: "text/plain;charset=utf-8" });
   const url = URL.createObjectURL(blob);
   const a = document.createElement('a');
   a.href = url;
   a.download = `ServerLogs_${new Date().getTime()}.txt`;
   a.click();
   URL.revokeObjectURL(url);
});

document.getElementById('close-f8-btn')?.addEventListener('click', () => {
   document.getElementById('screen-admin-login').classList.replace('show', 'hide');
   document.getElementById('screen-home').classList.replace('hide', 'show');
   document.getElementById('f8-error').textContent = '';
});

document.getElementById('back-from-admin')?.addEventListener('click', () => {
   document.getElementById('admin-user-input').value = '';
   document.getElementById('admin-pass-input').value = '';
   document.getElementById('screen-support-inbox').classList.replace('show', 'hide');
   document.getElementById('screen-home').classList.replace('hide', 'show');
});

document.getElementById('back-from-support')?.addEventListener('click', () => {
   // Freeze chat, show rating!
   document.getElementById('rating-modal').classList.replace('hide', 'show');
});

// Skip Rating
document.getElementById('skip-rating-btn')?.addEventListener('click', () => {
   closeUserChatFlow();
});

// Interact Stars
const stars = document.querySelectorAll('.rating-star');
stars.forEach(s => {
    // Hover logic
    s.addEventListener('mouseover', () => {
        const val = parseInt(s.getAttribute('data-val'));
        stars.forEach(star => {
             if(parseInt(star.getAttribute('data-val')) <= val) {
                 star.style.color = '#ffcc00';
             } else {
                 star.style.color = '#555';
             }
        });
    });
    // Click logic
    s.addEventListener('click', () => {
        const val = parseInt(s.getAttribute('data-val'));
        const currentUser = safeStorageGet('currentUser', 'Anonymous');
        
        // Push actual rating to Admin Inbox!
        const db = getChatDB();
        db.push({ sender: currentUser, receiver: 'admin', text: `User rated the chat: ${val} Stars!`, time: new Date().getTime(), isSystem: true });
        safeStorageSet('supportDB', JSON.stringify(db));

        alert(`Thank you for your ${val} Star rating!`);
        closeUserChatFlow();
    });
});

function closeUserChatFlow() {
   document.getElementById('rating-modal').classList.replace('show', 'hide');
   
   document.getElementById('screen-support').classList.replace('show', 'hide');
   document.getElementById('screen-home').classList.replace('hide', 'show');
   document.getElementById('user-chat-history').innerHTML = ''; // Blank UI
   
   // Mark chat as deleted for the user
   const currentUser = safeStorageGet('currentUser', 'Anonymous');
   const db = getChatDB();
   db.forEach(m => {
       if (m.sender === currentUser || m.receiver === currentUser) {
           m.deletedForUser = true;
       }
   });
   safeStorageSet('supportDB', JSON.stringify(db));

   // Reset stars UI
   stars.forEach(star => star.style.color = '#555');
}

// Sign Out Logic
const doSignOut = () => {
   safeStorageSet('currentUser', '');
   safeStorageSet('loginExpiry', '0');
   location.reload();
};

document.getElementById('sign-out-btn')?.addEventListener('click', doSignOut);
document.getElementById('top-sign-out')?.addEventListener('click', doSignOut);

// === STATS & MINDFULNESS ENGINE ===
document.getElementById('stats-btn')?.addEventListener('click', () => {
   document.querySelectorAll('.screen').forEach(s => s.classList.replace('show', 'hide'));
   document.getElementById('screen-stats').classList.replace('hide', 'show');
   document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
});

// Live Clock & Time Spent
const sessionStart = new Date().getTime();
setInterval(() => {
   const now = new Date();
   // Clock
   const clockEl = document.getElementById('stats-real-clock');
   if(clockEl && document.getElementById('screen-stats').classList.contains('show')) {
      clockEl.textContent = now.toLocaleTimeString('en-US', { hour12: true, hour: 'numeric', minute: '2-digit' });
   }
   // Time Spent
   const spentEl = document.getElementById('stats-time-spent');
   if(spentEl) {
      const diffMs = now.getTime() - sessionStart;
      const mins = Math.floor(diffMs / 60000);
      spentEl.textContent = mins + 'm';
   }
}, 1000);

// Stopwatch Logic
let swInterval = null;
let swTime = 0; // in seconds
const swEl = document.getElementById('stats-stopwatch');
const formatSW = (sec) => {
   const m = Math.floor(sec / 60).toString().padStart(2, '0');
   const s = (sec % 60).toString().padStart(2, '0');
   return `${m}:${s}`;
};

document.getElementById('sw-start')?.addEventListener('click', () => {
   if(!swInterval) {
       swInterval = setInterval(() => {
           swTime++;
           if(swEl) swEl.textContent = formatSW(swTime);
       }, 1000);
   }
});

document.getElementById('sw-stop')?.addEventListener('click', () => {
   clearInterval(swInterval);
   swInterval = null;
});

document.getElementById('sw-reset')?.addEventListener('click', () => {
   clearInterval(swInterval);
   swInterval = null;
   swTime = 0;
   if(swEl) swEl.textContent = "00:00";
});

// Meditation Logic
let medInterval = null;
let medActive = false;
const medCircle = document.getElementById('meditate-circle');
const medText = document.getElementById('meditate-instruction');

document.getElementById('meditate-toggle')?.addEventListener('click', (e) => {
   medActive = !medActive;
   const btn = e.target;
   
   if(medActive) {
       btn.textContent = "Stop Session";
       btn.style.background = "#ff4d4d";
       
       const breatheCycle = () => {
           if(!medActive) return;
           medCircle.className = "breathe-circle inhale";
           medText.style.opacity = 0;
           setTimeout(() => { if(medActive) { medText.textContent = "Breathe In"; medText.style.opacity = 1; } }, 500);
           
           setTimeout(() => {
               if(!medActive) return;
               medText.style.opacity = 0;
               setTimeout(() => { if(medActive) { medText.textContent = "Hold"; medText.style.opacity = 1; } }, 500);
               
               setTimeout(() => {
                   if(!medActive) return;
                   medCircle.className = "breathe-circle exhale";
                   medText.style.opacity = 0;
                   setTimeout(() => { if(medActive) { medText.textContent = "Breathe Out"; medText.style.opacity = 1; } }, 500);
               }, 2000); // Hold for 2s
               
           }, 4000); // Inhale takes 4s
       };
       
       breatheCycle();
       medInterval = setInterval(breatheCycle, 10000); // 4s in, 2s hold, 4s out = 10s total cycle
       
   } else {
       btn.textContent = "Start Session";
       btn.style.background = "var(--accent-color)";
       clearInterval(medInterval);
       medInterval = null;
       medCircle.className = "breathe-circle";
       medText.textContent = "Ready";
       medText.style.opacity = 1;
   }
});

// === CITY VERIFICATION SEARCH LOGIC ===
const searchBtn = document.getElementById('search-btn');
const searchInput = document.getElementById('location-search');
const dropdownMenu = document.getElementById('search-results-dropdown');

async function handleCitySearch() {
   if(!searchInput || !dropdownMenu) return;
   const q = searchInput.value.trim();
   if(q.length < 2) return;
   
   dropdownMenu.innerHTML = '<div style="padding:10px; color:var(--text-dim); text-align:center;">Searching...</div>';
   dropdownMenu.classList.remove('hide');
   
   if(!window.searchLocation) {
      console.warn("weatherApi missing searchLocation");
      return;
   }
   
   const results = await window.searchLocation(q); 
   if(!results || results.length === 0) {
      dropdownMenu.innerHTML = '<div style="padding:10px; color:var(--text-dim); text-align:center;">No cities found</div>';
      setTimeout(() => dropdownMenu.classList.add('hide'), 2000);
      return;
   }
   
   dropdownMenu.innerHTML = '';
   results.forEach(city => {
       const item = document.createElement('div');
       item.style.padding = '10px';
       item.style.borderBottom = '1px solid rgba(255,255,255,0.1)';
       item.style.cursor = 'pointer';
       item.style.fontSize = '14px';
       let str = `${city.name}`;
       if(city.admin1) str += `, ${city.admin1}`;
       if(city.country_code) str += ` (${city.country_code})`;
       item.textContent = str;
       
       item.addEventListener('mouseenter', () => item.style.background = 'rgba(255,255,255,0.1)');
       item.addEventListener('mouseleave', () => item.style.background = 'transparent');
       
       item.addEventListener('click', () => {
           state.lat = city.latitude;
           state.lon = city.longitude;
           state.locName = city.name;
           safeStorageSet('lat', state.lat);
           safeStorageSet('lon', state.lon);
           safeStorageSet('locName', state.locName);
           
           dropdownMenu.classList.add('hide');
           searchInput.value = '';
           
           // Force live weather update using the new coordinates
           if(typeof refreshWeather === 'function') refreshWeather();
       });
       dropdownMenu.appendChild(item);
   });
}

searchBtn?.addEventListener('click', handleCitySearch);
searchInput?.addEventListener('keyup', (e) => {
   if(e.key === 'Enter') handleCitySearch();
   if(e.key === 'Escape' && dropdownMenu) dropdownMenu.classList.add('hide');
});

document.addEventListener('click', (e) => {
    if(dropdownMenu && searchInput && searchBtn && !searchInput.contains(e.target) && !searchBtn.contains(e.target) && !dropdownMenu.contains(e.target)) {
        dropdownMenu.classList.add('hide');
    }
});

// === SERVER UPDATE LOG PIPELINE ===
const STAGED_UPDATE_LOG = `🚀 V2.4 Server Update!
• Pushed 30 exclusive new Weather achievements!
• Interactive Update Log Broadcasting HUD element added.
• Completely rebuilt the Geolocation City Search algorithm.
• Added a centralized interactive Directory Library!`;

document.getElementById('admin-publish-update')?.addEventListener('click', () => {
   safeStorageSet('publishedUpdateLog', STAGED_UPDATE_LOG);
   alert('Server Update successfully broadcasted to all users!');
});

document.getElementById('update-log-btn')?.addEventListener('click', () => {
    const modal = document.getElementById('update-log-modal');
    const content = document.getElementById('update-log-content');
    const log = safeStorageGet('publishedUpdateLog');
    
    if(log) {
        content.textContent = log;
    } else {
        content.textContent = "No recent updates have been broadcasted by the Admin.";
    }
    
    // Quick visual pulse effect clear
    const bell = document.querySelector('#update-log-btn i');
    if(bell) bell.style.color = '#fff';
    
    modal.classList.remove('hide');
});

document.getElementById('close-update-modal')?.addEventListener('click', () => {
    document.getElementById('update-log-modal').classList.add('hide');
});

document.getElementById('update-log-ok-btn')?.addEventListener('click', () => {
    document.getElementById('update-log-modal').classList.add('hide');
});

// === ZERO-SETUP P2P WEBRTC INFRASTRUCTURE ===
window.p2pConnection = null;
window.activeP2PConnections = {};
window.myPeerNode = null;

function initPeerJS() {
    if(typeof Peer === 'undefined') return; // Library failed to load
    const currentUser = safeStorageGet('currentUser', 'Anonymous');
    
    if (safeStorageGet('isAdmin') === 'true') {
        // Admin creates the primary global node
        console.log("Initializing Admin WebRTC Node...");
        const adminId = 'weatherx-admin-desk-primary';
        window.myPeerNode = new Peer(adminId);
        
        window.myPeerNode.on('open', (id) => {
            console.log('Admin Node Online & Secure: ' + id);
        });

        window.myPeerNode.on('connection', (conn) => {
            console.log('Incoming P2P Connection Detected...');
            
            conn.on('data', (data) => {
                try {
                    const packet = JSON.parse(data);
                    if (packet.type === 'CHAT') {
                        // Map the live socket connection directly to their registered username
                        const realUser = packet.user;
                        window.activeP2PConnections[realUser] = conn; 
                        
                        let db = JSON.parse(safeStorageGet('supportDB', '[]'));
                        db.push({ sender: realUser, receiver: 'admin', text: packet.msg, time: packet.time });
                        safeStorageSet('supportDB', JSON.stringify(db));
                        
                        // Force Live HUD Updates across the Admin Display!
                        if(document.getElementById('screen-support-inbox')?.classList.contains('show')) {
                            if(typeof renderAdminInbox === 'function') renderAdminInbox();
                        }
                        if(document.getElementById('admin-active-thread')?.classList.remove('hide')) {
                           // If already chatting with this specific user, update their thread live
                           if(window.activeAdminThread === realUser && typeof loadAdminThread === 'function') {
                               loadAdminThread(realUser);
                           }
                        }
                        
                        // Flash the tab to alert Admin!
                        document.title = "(! NEW MESSAGE !) WeatherX";
                        setTimeout(() => document.title = "WeatherX", 4000);
                    }
                } catch(e) { console.error("WebRTC Security Parse Error:", e); }
            });
            
            conn.on('close', () => {
                console.log("P2P Tunnel Collapsed.");
            });
        });
        
        window.myPeerNode.on('error', (err) => {
            console.warn("PeerJS Admin Network Binding Error:", err);
            // ID already taken if multiple tabs open
        });
        
    } else {
        // Mobile User connects their Local Node to the Admin Node securely
        console.log("Initializing Mobile WebRTC Protocol...");
        window.myPeerNode = new Peer(); 
        
        window.myPeerNode.on('open', (id) => {
            // Force connection directly to the Admin
            window.p2pConnection = window.myPeerNode.connect('weatherx-admin-desk-primary', { reliable: true });
            
            window.p2pConnection.on('open', () => {
                console.log('Successfully bridged encrypted tunnel to WeatherX Support Desk!');
            });
            
            window.p2pConnection.on('data', (data) => {
                 try {
                    const packet = JSON.parse(data);
                    if (packet.type === 'CHAT_REPLY') {
                        let db = JSON.parse(safeStorageGet('supportDB', '[]'));
                        db.push({ sender: 'admin', receiver: currentUser, text: packet.msg, time: packet.time });
                        safeStorageSet('supportDB', JSON.stringify(db));
                        
                        // Render into Live Chat Window immediately 
                        if(document.getElementById('screen-support')?.classList.contains('show')) {
                            if(typeof loadChat === 'function') loadChat();
                        }
                    }
                 } catch(e) { console.error("WebRTC Client Security Parse:", e); }
            });
        });
        
        window.myPeerNode.on('error', (err) => {
             console.warn("PeerJS Routing Offline (Admin node is likely sleeping):", err);
             // The chat falls back gracefully to offline mode database
        });
    }
}

// Ignite P2P Logic after 2 seconds to guarantee the external package is fully loaded
setTimeout(initPeerJS, 2000);
