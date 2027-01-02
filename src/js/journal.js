// Each entry in the journal is one screen. Photo numbers start at zero.
export function makePages(pictures, single) {
    const pages = [];
    const title = { style: 'title', ids: [] };

    if (single) {
        pages.push([{ style: 'opening', ids: [0] }]);
    } else {
        pages.push([title, { style: 'cover', ids: [0] }]);
    }

    // Collect portraits until we reach a landscape or the end of the trip.
    const portraits = [];
    let row = 0;

    function addPortraits() {
        while (portraits.length > 0) {
            const count = portraits.length;
            const first = portraits.shift();
            let left;
            let right;

            if (count === 1) {
                left = title;
                right = { style: 'full', ids: [first] };
            } else if (count === 3 || (count > 4 && row % 3 === 1)) {
                left = { style: 'double', ids: [first, portraits.shift()] };
                right = { style: 'full', ids: [portraits.shift()] };
            } else if (row % 3 === 2) {
                left = { style: 'full', ids: [first] };
                right = { style: 'inset', ids: [portraits.shift()] };
            } else {
                left = { style: 'paired', ids: [first] };
                right = { style: 'paired', ids: [portraits.shift()] };
            }

            if (single) {
                if (left !== title) pages.push([left]);
                pages.push([right]);
            } else {
                pages.push([left, right]);
            }
            row++;
        }
    }

    for (let i = 1; i < pictures.length; i++) {
        const photo = pictures[i];
        if (photo.width > photo.height) {
            addPortraits();
            // The two halves of a wide image meet at the spine.
            const wide = { style: 'wide', ids: [i] };
            pages.push(single ? [wide] : [wide, wide]);
        } else {
            portraits.push(i);
        }
    }
    addPortraits();
    return pages;
}
