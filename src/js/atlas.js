import places from '../data/destinations.json';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
});

function details(place) {
    if (place.type === 'design') return 'Graphic design portfolio';
    const start = new Date(place.startDate);
    const end = new Date(place.endDate);
    const dates = dateFormat.formatRange(start, end);
    const note = place.provisionalEndDate ? ' (end provisional)' : '';
    return place.country + ' · ' + dates + note;
}

export function setupAtlas(selectPlace, highlight) {
    const list = document.querySelector('#trips');
    const sort = document.querySelector('#sort-trips');
    const photos = places.filter(place => place.type === 'photography');
    const design = places.find(place => place.type === 'design');
    const rows = new Map();

    function makeRow(place) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.id = place.id;
        button.dataset.type = place.type;
        button.setAttribute('aria-pressed', 'false');
        const number = document.createElement('span');
        number.textContent = '✦';
        const label = document.createElement('span');
        label.textContent = place.name;
        const caption = document.createElement('small');
        caption.textContent = details(place);
        label.append(caption);
        button.append(number, label);
        button.onclick = () => selectPlace(place);
        button.onmouseenter = button.onfocus = () => highlight(place);
        button.onmouseleave = button.onblur = () => highlight(null);
        rows.set(place.id, button);
        return button;
    }

    document.querySelector('#design').append(makeRow(design));
    document.querySelector('#trip-count').textContent = photos.length + ' photography destinations';
    for (const place of photos) makeRow(place);

    // ISO dates sort in calendar order. Only the list changes, never the globe.
    function sortTrips() {
        photos.sort((a, b) => {
            switch (sort.value) {
                case 'az': return a.name.localeCompare(b.name, 'en');
                case 'za': return b.name.localeCompare(a.name, 'en');
                case 'oldest': return a.startDate.localeCompare(b.startDate);
                default: return b.startDate.localeCompare(a.startDate);
            }
        });
        photos.forEach((place, index) => {
            const row = rows.get(place.id);
            row.firstChild.textContent = String(index + 1).padStart(2, '0');
            list.append(row);
        });
        list.scrollTop = 0;
    }
    sortTrips();
    sort.onchange = () => {
        sortTrips();
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            list.animate([{ opacity: 0.45 }, { opacity: 1 }], 200);
        }
    };

    return function setSelected(place) {
        for (const [id, row] of rows) {
            row.setAttribute('aria-pressed', String(id === place?.id));
        }
        if (place) rows.get(place.id).scrollIntoView({ block: 'nearest' });
    };
}
