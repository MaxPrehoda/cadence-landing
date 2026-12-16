// The bar turns dark once the page moves under it, as on the homepage.
(() => {
    const nav = document.getElementById('nav');
    if (!nav) return;
    const set = () => nav.classList.toggle('solid', scrollY > 40);
    addEventListener('scroll', set, { passive: true }); set();
})();
