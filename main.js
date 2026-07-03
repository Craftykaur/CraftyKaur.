// --- Three.js 3D Previewer Setup ---

let scene, camera, renderer, controls;
let activeMesh = null;
let textures = {};
let geometries = {};
let materials = {};
const canvas = document.getElementById('three-canvas');
const loaderElement = document.getElementById('loader');

// Define materials, geometries, and metadata for each piece
const piecesConfig = {
  photo_block: {
    title: 'Family Photo Keepsake Block',
    desc: 'Preserve your cherished family memories inside a crystal-clear, high-gloss resin block, framed with gold flakes and delicate dried flowers.',
    geomType: 'box_vertical', // Standing photo keepsake block
    texturePath: 'assets/family_photo_resin.jpg',
  },
  garland_block: {
    title: 'Wedding Garland Square Block',
    desc: 'A heavy, optical-grade square resin block preserving actual wedding flowers, garlands, and gold leaf shards forever.',
    geomType: 'box_square', // Chunky square keepsake block
    texturePath: 'assets/resin_mk_plaque.jpg',
  },
  rose_plaque: {
    title: 'Rose & Pearl Round Plaque',
    desc: 'Elegant tabletop plaque preserving wedding roses, gold accents, and pearls with custom date lettering.',
    geomType: 'rose_plaque', // Tabletop round plaque
    texturePath: 'assets/resin_ad_plaque.jpg',
  },
  geode: {
    title: 'Amethyst Geode Canvas',
    desc: 'Textured raw crystal points, sparkling amethyst color gradients, and rich veins of shimmering gold leaf under a glass finish.',
    geomType: 'cylinder', // Thin disc for circular wall canvas
    texturePath: 'assets/geode_art.jpg',
  }
};

let currentPieceId = 'photo_block';

function initThree() {
  // 1. Scene & Camera
  scene = new THREE.Scene();
  
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
  camera.position.set(0, 3, 5); // Angled view

  // 2. Renderer
  renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  // 3. Controls
  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.minDistance = 3;
  controls.maxDistance = 8;
  controls.maxPolarAngle = Math.PI / 2.1; // Don't go below table level

  // 4. Lights
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.85); // Brighter ambient light for clean light theme
  scene.add(ambientLight);

  // Directional Light for reflections (moves with mouse)
  const dirLight = new THREE.DirectionalLight(0xfff8f0, 2.8); // Brighter, warmer light
  dirLight.position.set(5, 5, 2);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  dirLight.shadow.bias = -0.001;
  scene.add(dirLight);

  // Soft spot light from top-left for ambiance
  const spotLight = new THREE.SpotLight(0xd4af37, 2, 10, Math.PI / 4, 0.5, 1);
  spotLight.position.set(-4, 5, 4);
  scene.add(spotLight);

  // Save lights reference to animate them
  window.dirLight = dirLight;

  // 5. Load Textures & Build Meshes
  loadAssetsAndBuild();

  // 6. Event Listeners
  window.addEventListener('resize', onWindowResize);
  canvas.addEventListener('mousemove', onCanvasMouseMove);

  // Start Loop
  animate();
}

// Custom function to create textures and geometries
function loadAssetsAndBuild() {
  showLoader(true);
  const textureLoader = new THREE.TextureLoader();
  let loadedCount = 0;
  const totalPieces = Object.keys(piecesConfig).length;

  Object.entries(piecesConfig).forEach(([key, config]) => {
    textureLoader.load(
      config.texturePath,
      (texture) => {
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        textures[key] = texture;
        loadedCount++;
        
        if (loadedCount === totalPieces) {
          showLoader(false);
          buildPiece(currentPieceId);
        }
      },
      undefined,
      (err) => {
        console.error(`Error loading texture for ${key}:`, err);
        // Fallback color texture if file loading fails (CORS locally)
        const canvasFallback = document.createElement('canvas');
        canvasFallback.width = 256;
        canvasFallback.height = 256;
        const ctx = canvasFallback.getContext('2d');
        ctx.fillStyle = key === 'ocean' ? '#065f46' : key === 'geode' ? '#c59a27' : '#5c3c24';
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = '#d4af37';
        ctx.font = '16px serif';
        ctx.fillText(config.title, 20, 128);
        
        const fallbackTexture = new THREE.CanvasTexture(canvasFallback);
        textures[key] = fallbackTexture;
        loadedCount++;
        if (loadedCount === totalPieces) {
          showLoader(false);
          buildPiece(currentPieceId);
        }
      }
    );
  });
}

function buildPiece(id) {
  if (activeMesh) {
    scene.remove(activeMesh);
    // Dispose geometry and materials
    activeMesh.traverse((child) => {
      if (child.isMesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach(m => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
  }

  const texture = textures[id];
  const config = piecesConfig[id];

  // Premium glossy epoxy material config
  const epoxyMaterial = new THREE.MeshPhysicalMaterial({
    map: texture,
    roughness: 0.05,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    ior: 1.5, // Refraction index of epoxy resin
    envMapIntensity: 1.5
  });

  // Gorgeous glass-clear resin material
  const clearResinMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transmission: 0.9, // Gives it that refractive glass depth
    thickness: 0.5,
    ior: 1.5
  });

  const woodMaterial = new THREE.MeshStandardMaterial({
    color: 0x5c3c24, // Warm wood color for base stand
    roughness: 0.8,
    metalness: 0.0
  });

  const goldMaterial = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.2,
    metalness: 0.9
  });

  let group = new THREE.Group();

  if (config.geomType === 'box_vertical') {
    // Standing photo keepsake block (vertical rectangle slab)
    const geom = new THREE.BoxGeometry(1.8, 2.4, 0.35);
    
    // Order of materials in Three.js Box: right, left, top, bottom, front, back
    const materialsArray = [
      clearResinMaterial, // right
      clearResinMaterial, // left
      clearResinMaterial, // top
      clearResinMaterial, // bottom
      epoxyMaterial,      // front (texture map with photo)
      clearResinMaterial  // back
    ];
    
    const mesh = new THREE.Mesh(geom, materialsArray);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Elegant thin wooden base stand at the bottom
    const baseGeom = new THREE.BoxGeometry(2.0, 0.15, 0.7);
    const baseMesh = new THREE.Mesh(baseGeom, woodMaterial);
    baseMesh.position.y = -1.275;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);
    
    group.position.y = 0.2;

  } else if (config.geomType === 'box_square') {
    // Chunky square keepsake block (Garland Preservation)
    const geom = new THREE.BoxGeometry(2.0, 2.0, 0.5);
    
    const materialsArray = [
      clearResinMaterial, // right
      clearResinMaterial, // left
      clearResinMaterial, // top
      clearResinMaterial, // bottom
      epoxyMaterial,      // front (texture map)
      clearResinMaterial  // back
    ];
    
    const mesh = new THREE.Mesh(geom, materialsArray);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    
    // Slanted display orientation for premium presentation
    group.rotation.y = Math.PI / 8;
    group.rotation.x = Math.PI / 16;
    group.position.y = 0.1;

  } else if (config.geomType === 'rose_plaque') {
    // Round tabletop plaque with gold rim and back stand pins
    const geom = new THREE.CylinderGeometry(1.3, 1.3, 0.1, 64);
    
    const materialsArray = [
      goldMaterial,       // gorgeous gold trim rim
      epoxyMaterial,      // top resin
      clearResinMaterial  // bottom / back
    ];
    
    const plaque = new THREE.Mesh(geom, materialsArray);
    plaque.castShadow = true;
    plaque.receiveShadow = true;
    group.add(plaque);
    
    // Wire stand pegs at the back
    const standGeom = new THREE.CylinderGeometry(0.04, 0.04, 1.0);
    const stand1 = new THREE.Mesh(standGeom, goldMaterial);
    stand1.position.set(-0.5, -0.5, -0.5);
    stand1.rotation.x = Math.PI / 4;
    group.add(stand1);
    
    const stand2 = new THREE.Mesh(standGeom, goldMaterial);
    stand2.position.set(0.5, -0.5, -0.5);
    stand2.rotation.x = Math.PI / 4;
    group.add(stand2);
    
    group.rotation.x = Math.PI / 8;
    group.position.y = 0.15;

  } else if (config.geomType === 'cylinder') {
    // Round Wall Canvas Geode
    const geom = new THREE.CylinderGeometry(1.5, 1.5, 0.08, 64);
    
    // Materials: sides, top, bottom
    const materialsArray = [
      goldMaterial,  // gold leaf side edge
      epoxyMaterial, // top resin art
      woodMaterial   // canvas back
    ];
    
    const mesh = new THREE.Mesh(geom, materialsArray);
    mesh.rotation.x = Math.PI / 6; // Angled display
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  activeMesh = group;
  scene.add(activeMesh);

  // Reset controls
  controls.target.set(0, 0, 0);
  controls.update();

  // Update DOM descriptors
  document.getElementById('viewer-title').innerText = config.title;
  document.getElementById('viewer-desc').innerText = config.desc;
}

function showLoader(show) {
  if (show) {
    loaderElement.classList.remove('hidden');
  } else {
    loaderElement.classList.add('hidden');
  }
}

function onWindowResize() {
  const width = canvas.parentElement.clientWidth;
  const height = canvas.parentElement.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

function onCanvasMouseMove(event) {
  // Move the light source slightly with the mouse to create moving specular reflections
  if (window.dirLight) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    
    window.dirLight.position.x = x * 4 + 3;
    window.dirLight.position.y = y * 4 + 5;
  }
}

function animate() {
  requestAnimationFrame(animate);
  
  if (activeMesh && !controls.state === -1) {
    // Idle rotation when not interacting
    activeMesh.rotation.y += 0.003;
  }
  
  controls.update();
  renderer.render(scene, camera);
}

// Toggle Live Viewer Pieces
document.querySelectorAll('.viewer-toggle').forEach(btn => {
  btn.addEventListener('click', (e) => {
    document.querySelectorAll('.viewer-toggle').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    
    const pieceId = e.target.getAttribute('data-piece');
    currentPieceId = pieceId;
    buildPiece(pieceId);
  });
});

// Scroll to viewer and select piece when "View in 3D" or "Interactive 3D" is clicked
document.querySelectorAll('.view-3d-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    const card = e.target.closest('.gallery-card');
    const pieceId = card.getAttribute('data-piece');
    
    // Toggle active state in buttons
    document.querySelectorAll('.viewer-toggle').forEach(b => {
      if (b.getAttribute('data-piece') === pieceId) {
        b.classList.add('active');
      } else {
        b.classList.remove('active');
      }
    });
    
    currentPieceId = pieceId;
    buildPiece(pieceId);
    
    // Smooth scroll to hero section (where viewer resides)
    document.getElementById('home').scrollIntoView({ behavior: 'smooth' });
  });
});


// --- Fluid Resin Art Effect Background (Resin Stream & Gold Veins & Sparkles Simulation) ---

const bgCanvas = document.getElementById('bg-canvas');
const bgCtx = bgCanvas.getContext('2d');

let streams = [];
let goldVeins = [];
let sparkles = [];

class ResinStream {
  constructor(yOffset, color, speed, amplitude, frequency) {
    this.yOffset = yOffset;
    this.color = color;
    this.speed = speed;
    this.amplitude = amplitude;
    this.frequency = frequency;
    this.time = Math.random() * 100;
  }
  
  update() {
    this.time += this.speed;
  }
  
  draw() {
    bgCtx.beginPath();
    bgCtx.strokeStyle = this.color;
    bgCtx.lineWidth = 140 + Math.sin(this.time) * 40; // Thick fluid pour width
    bgCtx.lineCap = 'round';
    bgCtx.lineJoin = 'round';
    
    // Add canvas blur filter for soft liquid resin look
    bgCtx.filter = 'blur(40px)';
    
    const steps = 10;
    const stepSize = bgCanvas.width / steps;
    const points = [];
    
    for (let i = 0; i <= steps; i++) {
      const x = i * stepSize;
      const y = this.yOffset + Math.sin(i * this.frequency + this.time) * this.amplitude;
      points.push({ x, y });
    }
    
    bgCtx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const xc = (points[i].x + points[i + 1].x) / 2;
      const yc = (points[i].y + points[i + 1].y) / 2;
      bgCtx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
    }
    bgCtx.stroke();
    
    // Reset filter for other drawings
    bgCtx.filter = 'none';
  }
}

class GoldVein {
  constructor(stream) {
    this.stream = stream;
    this.offsetY = (Math.random() - 0.5) * 50;
  }
  
  draw() {
    bgCtx.beginPath();
    bgCtx.strokeStyle = 'rgba(212, 175, 55, 0.22)'; // Elegant metallic gold vein
    bgCtx.lineWidth = 1.5 + Math.sin(this.stream.time * 2) * 0.8;
    
    const steps = 15;
    const stepSize = bgCanvas.width / steps;
    
    for (let i = 0; i <= steps; i++) {
      const x = i * stepSize;
      const y = this.stream.yOffset + Math.sin(i * this.stream.frequency + this.stream.time) * this.stream.amplitude + this.offsetY + Math.cos(i + this.stream.time) * 10;
      if (i === 0) {
        bgCtx.moveTo(x, y);
      } else {
        bgCtx.lineTo(x, y);
      }
    }
    bgCtx.stroke();
  }
}

class GoldSparkle {
  constructor() {
    this.reset();
  }
  reset() {
    this.x = Math.random() * bgCanvas.width;
    this.y = Math.random() * bgCanvas.height;
    // Tiny flakes with occasional slightly larger shards
    this.size = Math.random() > 0.85 ? (Math.random() * 2.5 + 1.8) : (Math.random() * 1.2 + 0.6);
    this.speedX = (Math.random() - 0.5) * 0.12;
    this.speedY = -Math.random() * 0.22 - 0.05; // slowly floats upwards
    this.opacity = Math.random() * 0.65 + 0.35; // semi-transparent
    this.angle = Math.random() * Math.PI * 2;
    this.spin = (Math.random() - 0.5) * 0.025; // slow spin
    
    // Generate irregular polygon vertices to represent gold leaf shards
    this.vertices = [];
    const numVertices = 4 + Math.floor(Math.random() * 3); // 4 to 6 vertices
    for (let i = 0; i < numVertices; i++) {
      const angle = (i / numVertices) * Math.PI * 2;
      const r = 0.5 + Math.random() * 0.6; // irregular radius offset
      this.vertices.push({
        x: Math.cos(angle) * r,
        y: Math.sin(angle) * r
      });
    }
  }
  update() {
    this.x += this.speedX;
    this.y += this.speedY;
    this.angle += this.spin;
    // Reset if it floats off screen
    if (this.y < -15 || this.x < -15 || this.x > bgCanvas.width + 15) {
      this.reset();
      this.y = bgCanvas.height + 10; // start from bottom
    }
  }
  draw() {
    bgCtx.save();
    bgCtx.translate(this.x, this.y);
    bgCtx.rotate(this.angle);
    bgCtx.scale(this.size, this.size);
    
    // Twinkling shimmer effect using angle and spin
    const shimmer = 0.4 + Math.sin(this.angle * 2) * 0.6;
    // Premium warm gold color
    bgCtx.fillStyle = `rgba(212, 175, 55, ${this.opacity * (0.3 + shimmer * 0.7)})`;
    
    bgCtx.beginPath();
    bgCtx.moveTo(this.vertices[0].x, this.vertices[0].y);
    for (let i = 1; i < this.vertices.length; i++) {
      bgCtx.lineTo(this.vertices[i].x, this.vertices[i].y);
    }
    bgCtx.closePath();
    bgCtx.fill();
    bgCtx.restore();
  }
}

function initBgCanvas() {
  resizeBgCanvas();
  
  // Define streams with y-offsets and speeds - Pure light theme (Milky, Pearl, Cream, Soft Gold)
  streams = [
    new ResinStream(bgCanvas.height * 0.22, 'rgba(255, 255, 255, 0.22)', 0.0012, 100, 0.25),   // Milky White pour
    new ResinStream(bgCanvas.height * 0.48, 'rgba(247, 245, 240, 0.28)', 0.0014, 120, 0.2),    // Cream/Alabaster pour
    new ResinStream(bgCanvas.height * 0.75, 'rgba(197, 154, 39, 0.06)', 0.001, 140, 0.15),     // Warm Champagne Gold pour
    new ResinStream(bgCanvas.height * 0.38, 'rgba(255, 253, 247, 0.24)', 0.0016, 90, 0.3)      // Soft Ivory pour
  ];
  
  // Attach metallic gold leaf veins running along the streams
  goldVeins = streams.map(stream => new GoldVein(stream));
  
  // Create more gold sparkles for rich texture (increased from 65 to 110)
  sparkles = Array.from({ length: 110 }, () => new GoldSparkle());
  
  animateBg();
}

function resizeBgCanvas() {
  bgCanvas.width = window.innerWidth;
  bgCanvas.height = window.innerHeight;
}

function animateBg() {
  // Clear with a trail smudge using light theme background color #fbfbfa
  bgCtx.fillStyle = 'rgba(251, 251, 250, 0.08)';
  bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
  
  streams.forEach(stream => {
    stream.update();
    stream.draw();
  });
  
  goldVeins.forEach(vein => {
    vein.draw();
  });
  
  sparkles.forEach(sparkle => {
    sparkle.update();
    sparkle.draw();
  });
  
  requestAnimationFrame(animateBg);
}

window.addEventListener('resize', () => {
  resizeBgCanvas();
});


// Initialize everything on window load
window.addEventListener('load', () => {
  initThree();
  initBgCanvas();
});

// --- Contact Form redirection to WhatsApp ---
document.getElementById('commission-form').addEventListener('submit', (e) => {
  e.preventDefault();
  
  const name = document.getElementById('name').value;
  const email = document.getElementById('email').value;
  const interestSelect = document.getElementById('interest');
  const interestText = interestSelect.options[interestSelect.selectedIndex].text;
  const details = document.getElementById('message').value;
  
  // Format WhatsApp message with formatting
  const text = `Hi Crafty Kaur,\n\nI would like to make an inquiry:\n\n*Name:* ${name}\n*Email:* ${email}\n*Interested In:* ${interestText}\n*Details:* ${details}`;
  const encodedText = encodeURIComponent(text);
  
  // Open WhatsApp direct link with message
  const whatsappUrl = `https://wa.me/917015353872?text=${encodedText}`;
  
  window.open(whatsappUrl, '_blank');
});

// --- Gallery Filtering Logic ---
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    // Set active class
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    
    const filterValue = e.target.getAttribute('data-filter');
    
    document.querySelectorAll('.gallery-card').forEach(card => {
      if (filterValue === 'all') {
        card.style.display = 'block';
        card.style.animation = 'slideUpFade 0.5s ease forwards';
      } else {
        const category = card.getAttribute('data-category');
        if (category === filterValue) {
          card.style.display = 'block';
          card.style.animation = 'slideUpFade 0.5s ease forwards';
        } else {
          card.style.display = 'none';
        }
      }
    });
  });
});
