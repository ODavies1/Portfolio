import '../css/variables.css';
import '../css/global.css';
import '../css/globe.css';
import '../css/hardcover.css';
import '../css/journals.css';

import { gsap } from 'gsap';
import { createIcons, ArrowRight, RotateCcw } from 'lucide';
import { getCaption, sortPhotos } from './atlas.js';
import { trips, photos, fillCover, imageURL } from './covers.js';

const shelf = document.querySelector('#shelf');
const sort = document.querySelector('#sort');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const query = new URLSearchParams(location.search);

// 1. Create each book once, before sorting changes its position.
function makeBook(place, index) {
    const volume = String(index + 1).padStart(2, '0');
    const caption = getCaption(place);
    const firstPhoto = photos[place.id][0];
    const item = document.createElement('li');

    item.innerHTML = `
        <a class="volume">
            <span class="binding" aria-hidden="true">
                <span class="front-art"></span>
                <span class="view">View Journal <i data-lucide="arrow-right"></i></span>
            </span>
            <span class="details"></span>
        </a>`;

    const link = item.querySelector('a');
    link.classList.toggle('long', place.name.length > 13);
    link.setAttribute('aria-label', `Volume ${volume}, ${place.name}, ${caption}`);
    item.querySelector('.details').textContent = caption;

    const cover = item.querySelector('.front-art');
    fillCover(cover, place, volume, imageURL(place, firstPhoto), true);

    // Remember how far down the visitor was when they opened this book.
    link.onclick = () => {
        const url = new URL(link.href);
        url.searchParams.set('scroll', Math.round(window.scrollY));
        link.href = url.href;
    };

    // Sort a copy so the viewer keeps its original volume numbers.
    return { ...place, item, link };
}

const books = trips.map(makeBook);

// 2. Reuse the atlas sorting rules and move the existing books.
function showBooks() {
    sortPhotos(books, sort.value);
    for (const book of books) {
        const id = encodeURIComponent(book.id);
        book.link.href = `gallery.html?destination=${id}&from=journals&sort=${sort.value}`;
        shelf.append(book.item);
    }
}

// 3. Animate each book from its old position to its new one.
function changeOrder() {
    history.replaceState(null, '', '?sort=' + sort.value);

    for (const book of books) {
        book.before = book.item.getBoundingClientRect();
    }

    gsap.killTweensOf(shelf.children);
    gsap.set(shelf.children, { clearProps: 'transform' });
    showBooks();
    if (reduced.matches) return;

    for (const book of books) {
        const after = book.item.getBoundingClientRect();
        gsap.from(book.item, {
            x: book.before.left - after.left,
            y: book.before.top - after.top,
            duration: 0.46,
            ease: 'power2.inOut',
            clearProps: 'transform'
        });
    }
}

// 4. Restore the sort order and scroll position on return.
sort.value = query.get('sort');
if (!sort.value) sort.value = 'recent';
showBooks();
sort.onchange = changeOrder;
createIcons({ icons: { ArrowRight, RotateCcw } });

// Browser Back and Forward already restore scroll position.
const navigation = performance.getEntriesByType('navigation')[0];
if (query.has('scroll') && navigation?.type !== 'back_forward') {
    window.scrollTo({ top: Number(query.get('scroll')), behavior: 'instant' });
}
