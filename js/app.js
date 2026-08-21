/* =========================================================
   VIROMA MAKER — Motor de catálogo dinámico
   Lee /data/config.json, /data/sections.json y /data/products.json
   y arma el sitio completo. Agregar una sección o producto nuevo
   NUNCA requiere tocar este archivo: solo edita los JSON
   (o usa el panel /admin).
   ========================================================= */

let CONFIG = null;
let SECTIONS = [];
let PRODUCTS = [];

/* ---------- Utilidades de temporada ---------- */

// Convierte "MM-DD" a un número comparable (día del año aprox, sin bisiestos)
function mmddToDayNum(mmdd) {
    const [m, d] = mmdd.split('-').map(Number);
    return m * 31 + d; // suficiente para comparar orden, no para cálculos exactos de fecha
}

// ¿La fecha de hoy cae dentro de un rango { start: "MM-DD", end: "MM-DD" }?
// Soporta rangos que cruzan fin de año (ej: 12-15 a 01-15)
function isTodayInRange(range) {
    const today = new Date();
    const todayMMDD = `${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const todayNum = mmddToDayNum(todayMMDD);
    const startNum = mmddToDayNum(range.start);
    const endNum = mmddToDayNum(range.end);

    if (startNum <= endNum) {
        return todayNum >= startNum && todayNum <= endNum;
    } else {
        // El rango cruza de un año a otro (ej: Dic -> Ene)
        return todayNum >= startNum || todayNum <= endNum;
    }
}

// Un item (sección o producto) es visible si:
// - está marcado como "active": true, Y
// - no tiene temporadas definidas (siempre visible) O hoy cae en alguna de sus temporadas
function isVisible(item) {
    if (!item.active) return false;
    if (!item.seasons || item.seasons.length === 0) return true;
    return item.seasons.some(isTodayInRange);
}

/* ---------- Carga de datos ---------- */

async function loadData() {
    const [configRes, sectionsRes, productsRes] = await Promise.all([
        fetch('data/config.json'),
        fetch('data/sections.json'),
        fetch('data/products.json')
    ]);
    CONFIG = await configRes.json();
    const sectionsData = await sectionsRes.json();
    const productsData = await productsRes.json();
    SECTIONS = sectionsData.sections || [];
    PRODUCTS = productsData.products || [];
}

/* ---------- Render: cabecera / config global ---------- */

function renderGlobalConfig() {
    document.title = `${CONFIG.businessName} - Tienda Oficial`;
    document.querySelectorAll('[data-business-name]').forEach(el => el.textContent = CONFIG.businessName);
    document.querySelectorAll('[data-logo]').forEach(el => el.src = CONFIG.logo);
    document.querySelectorAll('[data-qr]').forEach(el => el.src = CONFIG.qrImage);
    document.querySelectorAll('[data-hero-title]').forEach(el => el.textContent = CONFIG.heroTitle);
    document.querySelectorAll('[data-hero-subtitle]').forEach(el => el.textContent = CONFIG.heroSubtitle);
    document.querySelectorAll('[data-footer-location]').forEach(el => el.textContent = CONFIG.footerLocation);
    document.querySelectorAll('[data-whatsapp-link]').forEach(el => {
        el.href = `https://wa.me/${CONFIG.whatsappNumber}`;
    });
}

function waLink(text) {
    return `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`;
}

/* ---------- Render: navegación ---------- */

function renderNav() {
    const nav = document.getElementById('nav-links');
    nav.innerHTML = '';
    const homeLink = document.createElement('span');
    homeLink.className = 'nav-link';
    homeLink.textContent = 'Inicio';
    homeLink.onclick = () => showSection('home');
    nav.appendChild(homeLink);

    SECTIONS.filter(isVisible).forEach(sec => {
        const link = document.createElement('span');
        link.className = 'nav-link';
        link.textContent = sec.name;
        link.onclick = () => showSection(sec.id);
        nav.appendChild(link);
    });
}

/* ---------- Render: categorías en Inicio ---------- */

function renderHomeCategories() {
    const wrap = document.getElementById('home-categories');
    wrap.innerHTML = '';
    const visibleSections = SECTIONS.filter(isVisible);

    if (visibleSections.length === 0) {
        wrap.innerHTML = '<p class="text-center text-gray-400 py-12">Muy pronto nuevas colecciones. ¡Vuelve pronto!</p>';
        return;
    }

    visibleSections.forEach(sec => {
        const card = document.createElement('div');
        card.className = 'cat-card group shadow-2xl';
        card.onclick = () => showSection(sec.id);
        card.innerHTML = `
            <img src="${sec.heroImage}" alt="Colección ${sec.name}" loading="lazy">
            <div class="cat-overlay">
                <span class="gold-text font-bold tracking-widest text-[9px] mb-2 uppercase">${sec.tagline || ''}</span>
                <h2 class="serif text-3xl mb-2 text-white">${sec.name}</h2>
                <div class="w-fit border-b border-gold pb-1 font-bold text-[10px] uppercase tracking-widest">${sec.ctaText || 'Ver Detalles'}</div>
            </div>`;
        wrap.appendChild(card);
    });
}

/* ---------- Render: secciones de producto (grid) ---------- */

function renderProductSections() {
    const container = document.getElementById('dynamic-sections');
    container.innerHTML = '';

    SECTIONS.filter(isVisible).forEach(sec => {
        const secProducts = PRODUCTS.filter(p => p.section === sec.id && isVisible(p));

        const section = document.createElement('section');
        section.id = `section-${sec.id}`;
        section.className = 'hidden-section max-w-7xl mx-auto px-6 py-16';

        const grid = document.createElement('div');
        grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8';

        if (secProducts.length === 0) {
            grid.innerHTML = '<p class="col-span-full text-center text-gray-400 py-12">No hay productos disponibles en esta sección por ahora.</p>';
        }

        secProducts.forEach(p => {
            const card = document.createElement('div');
            card.className = 'card-shadow';

            if (p.gallery.length > 1) {
                // Producto con galería -> abre vista de detalle (collage)
                card.onclick = () => showDetail(p.id);
                card.innerHTML = `
                    <div class="img-container">
                        <img src="${p.gallery[0]}" alt="${p.name}" loading="lazy">
                        <div class="zoom-overlay"><i class="fas fa-search-plus text-white text-2xl"></i></div>
                    </div>
                    <div class="p-6 text-center">
                        <h3 class="font-bold text-base uppercase mb-1">${p.name}</h3>
                        <p class="text-gray-400 text-[13px] mb-3 leading-relaxed">${p.description}</p>
                        <p class="text-gold font-black text-lg mb-4">${p.price}</p>
                        <span class="text-[9px] gold-text font-bold uppercase tracking-widest border border-gold/30 py-2 px-4 rounded">Ver Detalles</span>
                    </div>`;
            } else {
                // Producto con una sola imagen -> lightbox directo + pedir ya
                card.onclick = () => openLightbox(p.gallery[0]);
                card.innerHTML = `
                    <div class="img-container">
                        <img src="${p.gallery[0]}" alt="${p.name}" loading="lazy">
                        <div class="zoom-overlay"><i class="fas fa-search-plus text-white text-2xl"></i></div>
                    </div>
                    <div class="p-6 text-center">
                        <h3 class="font-bold text-base uppercase mb-1">${p.name}</h3>
                        <p class="text-gray-400 text-[13px] mb-3 leading-relaxed">${p.description}</p>
                        <p class="text-gold font-black text-lg mb-4">${p.price}</p>
                        <button class="btn-premium w-full">Pedir ahora</button>
                    </div>`;
                card.querySelector('button').onclick = (e) => {
                    e.stopPropagation();
                    window.open(waLink(p.whatsappText), '_blank');
                };
            }
            grid.appendChild(card);
        });

        section.innerHTML = `
            <button onclick="showSection('home')" class="mb-6 text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 hover:text-gold transition-colors">
                <i class="fas fa-arrow-left"></i> Volver al Inicio
            </button>
            <div class="flex flex-col items-center mb-12 text-center">
                <h2 class="serif text-4xl mb-3">${sec.name}</h2>
                <div class="w-16 h-1 gold-bg"></div>
            </div>`;
        section.appendChild(grid);
        container.appendChild(section);

        // Vistas de detalle (para productos con galería múltiple)
        secProducts.filter(p => p.gallery.length > 1).forEach(p => {
            container.appendChild(renderDetailView(p, sec));
        });
    });
}

function renderDetailView(p, sec) {
    const detail = document.createElement('section');
    detail.id = `detail-${p.id}`;
    detail.className = 'hidden-section max-w-5xl mx-auto px-6 py-8';

    const mainImg = p.gallery[0];
    const sideImgs = p.gallery.slice(1, 3); // hasta 2 imágenes secundarias en el collage

    const collageItems = [
        `<div class="collage-item collage-main" onclick="openLightbox('${mainImg}')"><img src="${mainImg}" alt="${p.name}" loading="lazy"></div>`,
        ...sideImgs.map(img => `<div class="collage-item" onclick="openLightbox('${img}')"><img src="${img}" alt="${p.name}" loading="lazy"></div>`)
    ].join('');

    detail.innerHTML = `
        <button onclick="showSection('${sec.id}')" class="mb-6 text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 hover:text-gold transition-colors">
            <i class="fas fa-arrow-left"></i> Volver
        </button>
        <div class="text-center mb-10"><h2 class="serif text-4xl md:text-5xl mt-2 mb-4">${p.name}</h2><div class="w-12 h-0.5 gold-bg mx-auto mb-6"></div></div>
        <div class="collage-container shadow-2xl mb-12">${collageItems}</div>
        <div class="max-w-sm mx-auto text-center">
            <p class="text-3xl font-black text-dark mb-6">${p.price}</p>
            <a href="${waLink(p.whatsappText)}" target="_blank" class="btn-premium py-5">Pedir por WhatsApp</a>
        </div>`;
    return detail;
}

/* ---------- Navegación entre secciones ---------- */

function showSection(sectionId) {
    document.querySelectorAll('section[id^="section-"], section[id^="detail-"]').forEach(s => {
        s.classList.remove('visible-section');
        s.classList.add('hidden-section');
    });
    const target = document.getElementById('section-' + sectionId);
    if (target) {
        target.classList.remove('hidden-section');
        target.classList.add('visible-section');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        history.replaceState(null, '', sectionId === 'home' ? location.pathname : `#${sectionId}`);
    }
}

function showDetail(detailId) {
    document.querySelectorAll('section[id^="section-"], section[id^="detail-"]').forEach(s => {
        s.classList.remove('visible-section');
        s.classList.add('hidden-section');
    });
    const target = document.getElementById('detail-' + detailId);
    if (target) {
        target.classList.remove('hidden-section');
        target.classList.add('visible-section');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        history.replaceState(null, '', `#${detailId}`);
    }
}

/* ---------- Lightbox ---------- */

function openLightbox(imgSrc) {
    document.getElementById('lightbox-img').src = imgSrc;
    document.getElementById('lightbox').style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeLightbox() {
    document.getElementById('lightbox').style.display = 'none';
    document.body.style.overflow = 'auto';
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
});

/* ---------- Enrutamiento inicial por hash (permite compartir links directos) ---------- */

function routeFromHash() {
    const hash = location.hash.replace('#', '');
    if (!hash) { showSection('home'); return; }
    if (document.getElementById('section-' + hash)) { showSection(hash); return; }
    if (document.getElementById('detail-' + hash)) { showDetail(hash); return; }
    showSection('home');
}

/* ---------- Arranque ---------- */

async function init() {
    try {
        await loadData();
        renderGlobalConfig();
        renderNav();
        renderHomeCategories();
        renderProductSections();
        routeFromHash();
    } catch (err) {
        console.error('Error cargando el catálogo:', err);
        document.getElementById('dynamic-sections').innerHTML =
            '<p class="text-center text-red-500 py-20">No se pudo cargar el catálogo. Intenta recargar la página.</p>';
    }
}

document.addEventListener('DOMContentLoaded', init);
