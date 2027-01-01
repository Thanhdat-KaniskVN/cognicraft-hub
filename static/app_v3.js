// 1. THEME TOGGLE
const themeToggles = document.querySelectorAll('.theme-toggle-btn, #theme-toggle');
const body = document.body;
body.setAttribute('data-theme', localStorage.getItem('theme') || 'dark');
themeToggles.forEach(btn => {
    btn.addEventListener('click', () => {
        const next = body.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        body.setAttribute('data-theme', next);
        localStorage.setItem('theme', next);
    });
});

// 3. MOBILE MENU LOGIC
document.addEventListener('DOMContentLoaded', () => {
    const menuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    if (menuBtn && mobileMenu) {
        menuBtn.addEventListener('click', () => {
            mobileMenu.classList.toggle('active');
        });
    }
});
