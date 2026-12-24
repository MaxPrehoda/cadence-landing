/* The harbour and lighthouse loops.
   Both are 3D scenes sculpted for ink-studio (art/ink/harbour.js, art/ink/lighthouse.js) and rendered as seamless
   12-second loops: lossless animated pictures at their own pixel size. Each <img data-loop="..."> starts as a still;
   when it is about to scroll into view this swaps in the loop. A loop is 2 MB and more, so it waits until the page
   itself is there. With reduced motion, a slow connection or one that saves data the still stays. */
(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const net = navigator.connection;
    if (net && (net.saveData || /[23]g/.test(net.effectiveType))) return;
    const io = new IntersectionObserver((entries) => {
        for (const e of entries) {
            if (!e.isIntersecting) continue;
            io.unobserve(e.target);
            const img = e.target, loop = new Image();
            loop.onload = () => { img.src = loop.src; };
            loop.src = img.dataset.loop;
        }
    }, { rootMargin: '700px' });
    const start = () => document.querySelectorAll('img[data-loop]').forEach(img => io.observe(img));
    if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();
