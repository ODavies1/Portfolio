import '../css/variables.css';
import '../css/global.css';
import '../css/globe.css';
import '../css/gallery.css';
import '../css/hardcover.css';
import { gsap } from 'gsap';
import { createIcons, ArrowLeft, ArrowRight, Expand, ChevronLeft, ChevronRight, X } from 'lucide';
import { trips, photos, imageURL } from './covers.js';

import { setupLightbox } from './lightbox.js';
import { turnPage } from './pageTurn.js';
import { setupCover } from './hardcover.js';
import { makePages } from './journal.js';

createIcons({ icons: { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, X } });

// 1. Read the destination from the address, for example ?destination=rome.
const params = new URLSearchParams(location.search);
const id = params.get('destination');
const fromLibrary = params.get('from') === 'journals';
const tripIndex = trips.findIndex(trip => trip.id === id);
const place = trips[tripIndex];
const pictures = photos[id];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function twoDigits(value) {
    return String(value).padStart(2, '0');
}

function photoURL(photo) {
    return imageURL(place, photo);
}

function fade(element) {
    if (!reduced.matches) {
        gsap.fromTo(element, { opacity: 0 }, { opacity: 1, duration: 0.45, overwrite: true });
    }
}

function linkTrip(selector, trip) {
    const link = document.querySelector(selector);
    // Keep the original route back through the whole reading session.
    const query = new URLSearchParams(params);
    query.set('destination', trip.id);
    link.href = 'gallery.html?' + query;
    link.querySelector('span').textContent = trip.name;
}

// 2. Journal controls and reading position.
const main = document.querySelector('main');
const book = document.querySelector('#book');
const paper = document.querySelector('#pages');
const overview = document.querySelector('#overview');
const thumbs = document.querySelector('#thumbs');
let single;
const showPhoto = setupLightbox(pictures, photoURL);
const back = document.querySelector('#prevPage');
const next = document.querySelector('#nextPage');
const left = document.querySelector('#left');
const right = document.querySelector('#right');
const counter = document.querySelector('output');
let pages = [];
let current = 0;
let animation;

// 3. Each page is a real piece of HTML, including the text and clickable prints.
function coordinates() {
    const lat = Math.abs(place.latitude).toFixed(2);
    const lon = Math.abs(place.longitude).toFixed(2);
    return lat + '° ' + (place.latitude < 0 ? 'S' : 'N') + ' · ' +
        lon + '° ' + (place.longitude < 0 ? 'W' : 'E');
}

function titleHTML() {
    const dates = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
    const visit = dates.formatRange(new Date(place.startDate), new Date(place.endDate));
    return `
        <small>Photographic journal &nbsp; / &nbsp; Vol. ${twoDigits(tripIndex + 1)}</small>
        <div>
            <small>${place.country}</small>
            <h1>${place.name}</h1>
            <p>${visit}</p>
            <small class="coordinates">${coordinates()}</small>
        </div>
        <img class="logo" alt="OD" src="${import.meta.env.BASE_URL}logos/logo-primary.svg">
    `;
}

function photoButton(index) {
    const photo = pictures[index];
    const button = document.createElement('button');
    button.className = 'print';
    button.innerHTML = `
        <span class="frame"><img alt=""><i data-lucide="expand"></i></span>
        <span class="caption"><span></span><small></small></span>
    `;
    const image = button.querySelector('img');
    button.querySelector('.caption span').textContent = photo.title || '';
    button.querySelector('.caption small').textContent = 'Fig. ' + twoDigits(index + 1);
    image.alt = photo.alt;
    image.src = photoURL(photo);
    button.onclick = () => showPhoto(index);
    return button;
}

function makePage(layout, side) {
    const page = document.createElement('article');
    page.className = 'page ' + layout.style + (side ? ' verso' : ' recto');
    if (layout.style === 'title' || layout.style === 'opening') {
        page.innerHTML = titleHTML();
    }

    for (const index of layout.ids) {
        const print = photoButton(index);
        // A wide photo spans two pages but only needs one keyboard stop.
        if (layout.style === 'wide' && side === 1) print.tabIndex = -1;
        page.append(print);
    }
    createIcons({ icons: { Expand }, root: page });
    return page;
}

function display(index) {
    return pages[index].map(makePage);
}

// 4. A spread can contain several photos. The first is also its thumbnail.
function photoNumbers(group) {
    return group.flatMap(page => page.ids);
}

function preload(group) {
    if (!group) return;
    for (const number of photoNumbers(group)) {
        const image = new Image();
        image.fetchPriority = 'low';
        image.src = photoURL(pictures[number]);
    }
}

function updateControls() {
    const firstPage = current === 0;
    const lastPage = current === pages.length - 1;
    left.disabled = firstPage;
    back.disabled = firstPage;
    right.disabled = lastPage;
    next.disabled = lastPage;

    counter.textContent = twoDigits(current + 1) + ' / ' + twoDigits(pages.length);
    document.querySelector('#progress').style.width = (current + 1) / pages.length * 100 + '%';
    fade(counter);

    if (main.dataset.state !== 'open') return;
    preload(pages[current - 1]);
    preload(pages[current + 1]);
}

// Pages and the bookmark are available only when the book is open and still.
function canTurn() {
    return main.dataset.state === 'open' && !animation;
}

function go(index) {
    if (!canTurn()) return;
    if (index === current || !pages[index]) return;

    const incoming = display(index);
    const forward = index > current;
    current = index;
    function finish() {
        paper.replaceChildren(...incoming);
        paper.inert = false;
        animation = null;
        updateControls();
    }
    if (reduced.matches) return finish();
    paper.inert = true;
    animation = turnPage(paper, [...paper.children], incoming, forward, finish);
}

// Keep the same photograph in view when changing between one and two pages.
function resizeBook() {
    if (!place) return;
    if (animation) animation.progress(1);

    // The CSS breakpoints decide how many pages fit.
    const onePage = getComputedStyle(paper).getPropertyValue('--pages').trim() === '1';
    if (onePage === single) return;
    single = onePage;
    book.classList.toggle('single', single);

    const photo = pages.length ? photoNumbers(pages[current])[0] : 0;
    pages = makePages(pictures, single);
    current = pages.findIndex(group => photoNumbers(group).includes(photo));
    paper.replaceChildren(...display(current));
    updateControls();
    if (overview.open) showContents();
}

// 5. Bookmark. Request thumbnails only as their rows enter the open contents panel.
const visibleThumbs = new IntersectionObserver(entries => {
    for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.src = entry.target.dataset.src;
        visibleThumbs.unobserve(entry.target);
    }
}, { root: overview });

function showContents() {
    if (!canTurn()) return;
    visibleThumbs.disconnect();
    thumbs.replaceChildren();
    pages.forEach(addThumbnail);
    if (!overview.open) overview.showModal();
    thumbs.querySelector('[aria-current]').focus();
}

function addThumbnail(group, index) {
    const button = document.createElement('button');
    button.textContent = twoDigits(index + 1);
    button.setAttribute('aria-label', 'Open page ' + (index + 1));
    if (current === index) button.setAttribute('aria-current', 'page');
    const image = new Image();
    image.loading = 'lazy';
    image.alt = '';
    image.dataset.src = photoURL(pictures[photoNumbers(group)[0]]);
    button.prepend(image);
    visibleThumbs.observe(image);
    button.onclick = () => {
        overview.close();
        go(index);
    };
    thumbs.append(button);
}

document.querySelector('#bookmark').onclick = showContents;
overview.onclose = () => {
    visibleThumbs.disconnect();
    thumbs.replaceChildren();
};

// 6. Buttons, corners and arrow keys use the same two functions.
function previousPage() { go(current - 1); }
function nextPage() { go(current + 1); }

back.onclick = previousPage;
left.onclick = previousPage;
next.onclick = nextPage;
right.onclick = nextPage;
document.addEventListener('keydown', event => {
    if (document.querySelector('dialog[open]') || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') previousPage();
    if (event.key === 'ArrowRight') nextPage();
});

// Leave vertical gestures to the browser.
let start;
paper.ontouchstart = event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
};
paper.ontouchend = event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (dx < 0) nextPage();
        else previousPage();
    }
};

// 7. Return to the collection that opened this journal.
if (fromLibrary) {
    const backLink = document.querySelector('.back');
    const query = new URLSearchParams(params);
    query.delete('destination');
    query.delete('from');
    backLink.href = 'journals.html?' + query;
    backLink.lastChild.textContent = ' Back to journals';
}
document.querySelector('.back').addEventListener('click', event => {
    if (reduced.matches || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const url = event.currentTarget.href;
    gsap.to('main', { opacity: 0, duration: 0.24, onComplete: () => location.assign(url) });
});
window.addEventListener('pageshow', event => {
    if (event.persisted) gsap.set('main', { opacity: 1 });
});

// Open the destination after all controls are ready.
if (place) {
    document.title = place.name + ' | In Transit';
    linkTrip('#previous', trips[tripIndex - 1] || trips.at(-1));
    linkTrip('#next', trips[tripIndex + 1] || trips[0]);
    const volume = twoDigits(tripIndex + 1);
    setupCover(place, volume, photoURL(pictures[0]), updateControls);
    resizeBook();
    window.addEventListener('resize', resizeBook);
    fade(main);
} else {
    main.textContent = 'Exhibition unavailable';
}

