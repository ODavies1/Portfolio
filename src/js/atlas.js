import places from '../data/destinations.json';

// UTC keeps the trip dates the same in every visitor's time zone.
const dateFormat = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
});

export function getCaption(place) {
    if (place.type === 'design') return 'Graphic design portfolio';

    const start = new Date(place.startDate);
    const end = new Date(place.endDate);
    return place.country + ' · ' + dateFormat.formatRange(start, end);
}

// Dates are saved as YYYY-MM-DD, so they can be sorted like text.
export function sortPhotos(photos, order) {
    if (order === 'az' || order === 'za') {
        photos.sort((a, b) => a.name.localeCompare(b.name, 'en'));
    } else {
        photos.sort((a, b) => a.startDate.localeCompare(b.startDate));
    }

    if (order === 'za' || order === 'recent') photos.reverse();
}

export function setupAtlas(selectPlace, highlight) {
    const list = document.querySelector('#trips');
    const sort = document.querySelector('#sort-trips');
    const photos = places.filter(place => place.type === 'photography');
    const design = places.find(place => place.type === 'design');
    const buttons = new Map();

    function makeButton(place) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.id = place.id;
        button.dataset.type = place.type;
        button.setAttribute('aria-pressed', 'false');

        // Each row has a number on the left and a name above a caption.
        const number = document.createElement('span');
        number.textContent = '✦';
        const name = document.createElement('span');
        name.textContent = place.name;
        const caption = document.createElement('small');
        caption.textContent = getCaption(place);
        name.append(caption);
        button.append(number, name);

        button.onclick = () => selectPlace(place);
        button.onmouseenter = () => highlight(place);
        button.onmouseleave = () => highlight(null);
        button.onfocus = button.onmouseenter;
        button.onblur = button.onmouseleave;

        buttons.set(place.id, button);
        return button;
    }

    // The design button stays outside the list, so it never moves.
    document.querySelector('#design').append(makeButton(design));
    document.querySelector('#trip-count').textContent = photos.length + ' photography destinations';
    for (const photo of photos) makeButton(photo);

    function showTrips() {
        sortPhotos(photos, sort.value);
        photos.forEach((photo, index) => {
            const button = buttons.get(photo.id);
            button.firstElementChild.textContent = String(index + 1).padStart(2, '0');
            list.append(button); // Move the existing button to its new position.
        });
        list.scrollTop = 0;
    }

    showTrips();
    sort.onchange = () => {
        showTrips();
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            list.animate([{ opacity: 0.45 }, { opacity: 1 }], 200);
        }
    };

    // globe.js also calls this when someone clicks a pin or resets the view.
    function setSelected(place) {
        for (const button of buttons.values()) {
            button.setAttribute('aria-pressed', 'false');
        }
        if (!place) return;

        const button = buttons.get(place.id);
        button.setAttribute('aria-pressed', 'true');
        button.scrollIntoView({ block: 'nearest' });
    }

    return setSelected;
}
