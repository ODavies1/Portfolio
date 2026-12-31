// Draw one soft cloud using a few curves. CSS moves the three layers.
function drawCloud(ctx, x, y, width, height, opacity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width / 100, height / 100);

    const colour = ctx.createLinearGradient(0, 0, 0, 100);
    colour.addColorStop(0, '#fffaff');
    colour.addColorStop(1, '#e1dafb');
    ctx.fillStyle = colour;
    ctx.globalAlpha = opacity;

    // Start on the left, curve over the top, then return along the base.
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.bezierCurveTo(4, 35, 18, 48, 29, 21);
    ctx.bezierCurveTo(40, -6, 51, 22, 62, 9);
    ctx.bezierCurveTo(80, -8, 84, 37, 94, 39);
    ctx.bezierCurveTo(110, 53, 91, 83, 73, 82);
    ctx.bezierCurveTo(44, 90, 8, 114, 0, 64);
    ctx.fill();
    ctx.restore();
}

export function drawClouds(intro) {
    // All layers use the same drawing area. CSS stretches it to fit the screen.
    function getLayer(selector) {
        const canvas = intro.querySelector(selector);
        canvas.width = 650;
        canvas.height = 500;
        const ctx = canvas.getContext('2d');
        ctx.filter = 'blur(13px)';
        return ctx;
    }

    const back = getLayer('.cloud-back');
    const middle = getLayer('.cloud-middle');
    const front = getLayer('.cloud-front');

    // Layer, left, top, width, height, opacity
    drawCloud(back, -160, -50, 390, 125, 0.75);
    drawCloud(middle, 375, 53, 320, 100, 0.76);
    drawCloud(middle, -120, 195, 290, 105, 0.4);
    drawCloud(front, 20, 455, 390, 125, 0.55);
    drawCloud(front, 315, 405, 445, 145, 0.65);
}
