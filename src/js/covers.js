import destinations from '../data/destinations.json';
import photos from '../data/photos.json';

export { photos };

// Only show destinations that have at least one photograph.
export const trips = destinations.filter(place => {
    const pictures = photos[place.id];
    return pictures && pictures.length > 0;
});

export function imageURL(place, photo) {
    const folder = import.meta.env.BASE_URL + 'images/photography/' + place.folder;
    return folder + '/' + encodeURIComponent(photo.name);
}

// On the shelf, wait until the image is within 200px of the screen.
const nearby = new IntersectionObserver(entries => {
    for (const entry of entries) {
        if (entry.isIntersecting) {
            const image = entry.target;
            image.src = image.dataset.src;
            nearby.unobserve(image);
        }
    }
}, { rootMargin: '200px' });

// Both the overview and the journal viewer use this cover.
export function fillCover(front, place, volume, photo, lazy = false) {
    const year = place.startDate.slice(0, 4);
    const logo = import.meta.env.BASE_URL + 'logos/logo-white.svg';

    front.classList.add('jacket');
    front.innerHTML = `
        <span class="imprint">
            <em>In Transit.</em>
            <small>Vol. ${volume}</small>
        </span>
        <small>Photographic journal</small>
        <span class="cover-name"></span>
        <img class="jacket-photo" alt="">
        <span class="imprint">
            <small>${place.country}  ·  ${year}</small>
            <img src="${logo}" alt="OD">
        </span>`;

    front.querySelector('.cover-name').textContent = place.name;
    const image = front.querySelector('.jacket-photo');

    if (lazy) {
        image.loading = 'lazy';
        image.decoding = 'async';
        image.dataset.src = photo;
        nearby.observe(image);
    } else {
        image.src = photo;
    }
}
