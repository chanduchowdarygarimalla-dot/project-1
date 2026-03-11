/**
 * app.js
 * 
 * Main application logic handling View Rendering, Routing, and State.
 */

const AppState = {
    user: null,
    currentPath: '',
    movies: []
};

document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

async function initApp() {
    try {
        // Check if user is logged in
        AppState.user = await api.auth.me();
    } catch (e) {
        AppState.user = null;
    }

    updateNav();
    setupEventListeners();
    handleRoute();
}

function updateNav() {
    const navAuth = document.getElementById('nav-auth');
    if (AppState.user) {
        let adminLink = AppState.user.isAdmin ? `<a href="#admin">Admin Dashboard</a>` : '';
        navAuth.innerHTML = `
            ${adminLink}
            <span style="margin-left: 1.5rem; color: var(--primary-color)">Hi, ${AppState.user.username}</span>
            <a href="#" id="logout-btn">Logout</a>
        `;
        document.getElementById('logout-btn').addEventListener('click', async (e) => {
            e.preventDefault();
            await api.auth.logout();
            AppState.user = null;
            updateNav();
            window.location.hash = '#home';
        });
    } else {
        navAuth.innerHTML = `
            <a href="#login">Login</a>
            <a href="#register" class="btn primary-btn" style="margin-left: 1rem; color: #000;">Sign Up</a>
        `;
    }
}

function setupEventListeners() {
    window.addEventListener('hashchange', handleRoute);

    // Mobile menu toggle
    const menuBtn = document.getElementById('mobile-menu-btn');
    const navLinks = document.getElementById('nav-links');
    const navAuth = document.getElementById('nav-auth');
    
    menuBtn.addEventListener('click', () => {
        const isDisplayed = navLinks.style.display === 'flex';
        const displayStyle = isDisplayed ? 'none' : 'flex';
        
        navLinks.style.display = displayStyle;
        navAuth.style.display = displayStyle;
        
        if (!isDisplayed) {
            navLinks.style.flexDirection = 'column';
            navLinks.style.position = 'absolute';
            navLinks.style.top = '70px';
            navLinks.style.left = '0';
            navLinks.style.width = '100%';
            navLinks.style.background = 'rgba(13, 17, 23, 0.95)';
            navLinks.style.padding = '1rem';
            
            navAuth.style.flexDirection = 'column';
            navAuth.style.position = 'absolute';
            navAuth.style.top = '170px';
            navAuth.style.left = '0';
            navAuth.style.width = '100%';
            navAuth.style.background = 'rgba(13, 17, 23, 0.95)';
            navAuth.style.padding = '1rem';
            navAuth.style.paddingBottom = '2rem';
        } else {
            // reset styles for desktop when toggled off (handled by media queries normally, inline styles are forceful)
            navLinks.style = '';
            navAuth.style = '';
        }
    });
}

// -------------------------------------------------------------------------
// Routing
// -------------------------------------------------------------------------

function handleRoute() {
    const hash = window.location.hash || '#home';
    const appContent = document.getElementById('app-content');
    appContent.innerHTML = ''; // Clear current view
    
    // Parse query params from hash if they exist e.g., #home?sort=latest
    const [pathRaw, queryString] = hash.split('?');
    const path = pathRaw;
    const urlParams = new URLSearchParams(queryString);

    if (path === '#home') {
        renderHome(appContent, urlParams);
    } else if (path.startsWith('#movie/')) {
        const movieId = path.split('/')[1];
        renderMovieDetails(appContent, movieId);
    } else if (path === '#login') {
        if (AppState.user) window.location.hash = '#home';
        else renderTemplate('tpl-login', appContent, setupLogin);
    } else if (path === '#register') {
        if (AppState.user) window.location.hash = '#home';
        else renderTemplate('tpl-register', appContent, setupRegister);
    } else if (path === '#admin') {
        if (!AppState.user || !AppState.user.isAdmin) window.location.hash = '#home';
        else renderAdmin(appContent);
    } else {
        window.location.hash = '#home'; // fallback
    }
}

function renderTemplate(templateId, container, callback) {
    const template = document.getElementById(templateId);
    if (!template) return console.error(`Template ${templateId} not found`);
    const clone = template.content.cloneNode(true);
    container.appendChild(clone);
    if (callback) callback();
}

// -------------------------------------------------------------------------
// View Rendering Logic
// -------------------------------------------------------------------------

// --- Home View ---
async function renderHome(container, urlParams) {
    renderTemplate('tpl-home', container);
    
    const searchInput = document.getElementById('search-input');
    const searchBtn = document.getElementById('search-btn');
    const titleEl = document.getElementById('home-section-title');
    const sort = urlParams.get('sort');
    
    if (sort === 'top-rated') titleEl.textContent = 'Top Rated Movies';
    else if (sort === 'latest') titleEl.textContent = 'Latest Movies';
    else titleEl.textContent = 'All Movies';

    searchBtn.addEventListener('click', () => {
        fetchAndRenderMovies(searchInput.value, sort);
    });
    
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') fetchAndRenderMovies(searchInput.value, sort);
    });

    await fetchAndRenderMovies('', sort);
}

async function fetchAndRenderMovies(searchQuery, sortField) {
    const grid = document.getElementById('movies-grid');
    const loading = document.getElementById('loading');
    
    grid.innerHTML = '';
    loading.style.display = 'block';

    try {
        const movies = await api.movies.getAll(searchQuery, sortField);
        loading.style.display = 'none';
        
        if (movies.length === 0) {
            grid.innerHTML = '<p class="text-secondary">No movies found.</p>';
            return;
        }

        movies.forEach(movie => {
            const card = document.createElement('div');
            card.className = 'movie-card';
            card.onclick = () => window.location.hash = `#movie/${movie.id}`;
            
            card.innerHTML = `
                <img src="${movie.poster}" alt="${movie.title}" onerror="this.src='https://via.placeholder.com/300x450?text=No+Poster'">
                <div class="movie-card-info">
                    <h3>${movie.title}</h3>
                    <div class="movie-card-meta">
                        <span>${movie.release_year}</span>
                        <span>${movie.genre}</span>
                    </div>
                    <div class="movie-card-rating">
                        <i class="fa-solid fa-star"></i> ${Number(movie.average_rating).toFixed(1)}
                    </div>
                </div>
            `;
            grid.appendChild(card);
        });
    } catch (e) {
        loading.style.display = 'none';
        grid.innerHTML = '<p class="error-msg">Failed to load movies.</p>';
    }
}

// --- Movie Details View ---
async function renderMovieDetails(container, movieId) {
    renderTemplate('tpl-movie-details', container);
    
    try {
        const movie = await api.movies.getById(movieId);
        
        // Setup details view
        document.querySelector('.movie-backdrop').style.backgroundImage = `url(${movie.poster})`;
        document.getElementById('detail-poster').src = movie.poster;
        document.getElementById('detail-title').textContent = movie.title;
        document.getElementById('detail-genre').textContent = movie.genre;
        document.getElementById('detail-year').textContent = movie.release_year;
        document.getElementById('detail-rating').textContent = Number(movie.average_rating).toFixed(1);
        document.getElementById('detail-description').textContent = movie.description;
        document.getElementById('detail-director').textContent = movie.director;
        document.getElementById('detail-cast').textContent = movie.cast_members;
        
        if (movie.trailer_url) {
            document.getElementById('detail-trailer-container').style.display = 'block';
            document.getElementById('detail-trailer').src = movie.trailer_url;
        }

        // Setup reviews
        await fetchAndRenderReviews(movieId);
        setupReviewForm(movieId);

    } catch (e) {
        container.innerHTML = `<div class="error-msg" style="text-align:center; padding: 4rem;"><h2>Movie not found.</h2><a href="#home">Go Back</a></div>`;
    }
}

async function fetchAndRenderReviews(movieId) {
    const list = document.getElementById('reviews-list');
    list.innerHTML = '<div class="spinner"></div>';
    
    try {
        const reviews = await api.reviews.getByMovie(movieId);
        list.innerHTML = '';
        
        if (reviews.length === 0) {
            list.innerHTML = '<p style="color: var(--text-secondary)">No reviews yet. Be the first to review!</p>';
            return;
        }

        reviews.forEach(review => {
            const rDiv = document.createElement('div');
            rDiv.className = 'review-card';
            
            let stars = '';
            for(let i=1; i<=5; i++) {
                stars += `<i class="fa-solid fa-star ${i <= review.rating ? 'review-rating' : ''}" style="${i > review.rating ? 'color: var(--text-secondary)' : ''}"></i>`;
            }

            // If user is admin, allow them to delete review
            let deleteBtn = '';
            if (AppState.user && AppState.user.isAdmin) {
                deleteBtn = `<button class="btn danger-btn" style="padding: 0.2rem 0.5rem; font-size: 0.8rem" onclick="deleteReview(${review.id}, ${movieId})"><i class="fa-solid fa-trash"></i></button>`;
            }

            rDiv.innerHTML = `
                <div class="review-header">
                    <div>
                        <strong>${review.username}</strong>
                        <div class="review-date">${review.date}</div>
                    </div>
                    <div>
                        ${stars}
                        ${deleteBtn}
                    </div>
                </div>
                <p>${review.comment}</p>
            `;
            list.appendChild(rDiv);
        });
    } catch(e) {
        list.innerHTML = '<p class="error-msg">Failed to load reviews.</p>';
    }
}

// Global function for onclick binding
window.deleteReview = async function(reviewId, movieId) {
    if(confirm('Are you sure you want to delete this review?')) {
        try {
            await api.reviews.delete(reviewId);
            fetchAndRenderReviews(movieId);
            // Refresh parent view if needed to update average
            const movie = await api.movies.getById(movieId);
            document.getElementById('detail-rating').textContent = Number(movie.average_rating).toFixed(1);
        } catch(e) {
            alert('Failed to delete review');
        }
    }
}

function setupReviewForm(movieId) {
    const btn = document.getElementById('write-review-btn');
    const container = document.getElementById('review-form-container');
    const form = document.getElementById('review-form');
    const cancelBtn = document.getElementById('cancel-review');
    
    // Star interaction logic
    const stars = document.querySelectorAll('.star-select');
    const ratingInput = document.getElementById('review-rating');

    stars.forEach(star => {
        star.addEventListener('click', (e) => {
            const val = e.target.getAttribute('data-val');
            ratingInput.value = val;
            
            stars.forEach(s => {
                if (s.getAttribute('data-val') <= val) {
                    s.classList.add('active');
                    s.style.color = 'var(--primary-color)';
                } else {
                    s.classList.remove('active');
                    s.style.color = 'var(--text-secondary)';
                }
            });
        });
    });

    btn.addEventListener('click', () => {
        if (!AppState.user) {
            alert('Please login to leave a review.');
            window.location.hash = '#login';
            return;
        }
        btn.style.display = 'none';
        container.style.display = 'block';
    });

    cancelBtn.addEventListener('click', () => {
        container.style.display = 'none';
        btn.style.display = 'inline-block';
        form.reset();
        stars.forEach(s => s.style.color = 'var(--text-secondary)');
        ratingInput.value = 0;
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const rating = ratingInput.value;
        const comment = document.getElementById('review-comment').value;

        if (rating == 0) {
            alert('Please select a star rating.');
            return;
        }

        try {
            await api.reviews.add({
                movie_id: movieId,
                rating: rating,
                comment: comment
            });
            form.reset();
            container.style.display = 'none';
            btn.style.display = 'inline-block';
            
            // re-fetch details and reviews to update average rating
             const movie = await api.movies.getById(movieId);
             document.getElementById('detail-rating').textContent = Number(movie.average_rating).toFixed(1);
            fetchAndRenderReviews(movieId);

        } catch (err) {
            alert(err.message || 'Failed to submit review');
        }
    });
}

// --- Auth Views ---
function setupLogin() {
    const form = document.getElementById('login-form');
    const errorDiv = document.getElementById('login-error');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const user = document.getElementById('login-username').value;
        const pass = document.getElementById('login-password').value;

        try {
            const res = await api.auth.login({ username: user, password: pass });
            AppState.user = res.user;
            updateNav();
            window.location.hash = '#home';
        } catch (err) {
            errorDiv.textContent = err.message || 'Login failed';
        }
    });
}

function setupRegister() {
    const form = document.getElementById('register-form');
    const errorDiv = document.getElementById('reg-error');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const user = document.getElementById('reg-username').value;
        const email = document.getElementById('reg-email').value;
        const pass = document.getElementById('reg-password').value;

        try {
            await api.auth.register({ username: user, email: email, password: pass });
            // Auto login after register
            const res = await api.auth.login({ username: user, password: pass });
            AppState.user = res.user;
            updateNav();
            window.location.hash = '#home';
        } catch (err) {
            errorDiv.textContent = err.message || 'Registration failed';
        }
    });
}

// --- Admin View ---
function renderAdmin(container) {
    renderTemplate('tpl-admin', container);
    
    const showBtn = document.getElementById('show-add-movie');
    const formContainer = document.getElementById('movie-form-container');
    const form = document.getElementById('movie-form');
    const cancelBtn = document.getElementById('cancel-movie-form');

    showBtn.addEventListener('click', () => {
        document.getElementById('movie-form-title').textContent = 'Add New Movie';
        document.getElementById('edit-movie-id').value = '';
        form.reset();
        formContainer.style.display = 'block';
    });

    cancelBtn.addEventListener('click', () => formContainer.style.display = 'none');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-movie-id').value;
        const movieData = {
            title: document.getElementById('m-title').value,
            genre: document.getElementById('m-genre').value,
            release_year: document.getElementById('m-year').value,
            director: document.getElementById('m-director').value,
            poster: document.getElementById('m-poster').value,
            trailer_url: document.getElementById('m-trailer').value,
            cast_members: document.getElementById('m-cast').value,
            description: document.getElementById('m-desc').value,
        };

        try {
            if (id) {
                await api.movies.update(id, movieData);
            } else {
                await api.movies.add(movieData);
            }
            formContainer.style.display = 'none';
            loadAdminMovies(); // reload list
        } catch (err) {
            alert(err.message || 'Failed to save movie');
        }
    });

    loadAdminMovies();
}

async function loadAdminMovies() {
    const tbody = document.getElementById('admin-movies-tbody');
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center">Loading...</td></tr>';
    
    try {
        const movies = await api.movies.getAll();
        tbody.innerHTML = '';
        
        movies.forEach(m => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${m.id}</td>
                <td>${m.title}</td>
                <td>${m.release_year}</td>
                <td>
                    <button class="btn primary-btn" style="padding: 0.3rem 0.6rem; margin-right: 0.5rem;" onclick='editMovie(${JSON.stringify(m).replace(/'/g, "&apos;")})'>Edit</button>
                    <button class="btn danger-btn" style="padding: 0.3rem 0.6rem;" onclick="deleteMovie(${m.id})">Delete</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch(err) {
         tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: red;">Failed to load movies.</td></tr>';
    }
}

// Global binding for admin table actions
window.editMovie = function(movie) {
    document.getElementById('movie-form-container').style.display = 'block';
    document.getElementById('movie-form-title').textContent = 'Edit Movie';
    document.getElementById('edit-movie-id').value = movie.id;
    document.getElementById('m-title').value = movie.title;
    document.getElementById('m-genre').value = movie.genre;
    document.getElementById('m-year').value = movie.release_year;
    document.getElementById('m-director').value = movie.director;
    document.getElementById('m-poster').value = movie.poster;
    document.getElementById('m-trailer').value = movie.trailer_url;
    document.getElementById('m-cast').value = movie.cast_members;
    document.getElementById('m-desc').value = movie.description;
    window.location.hash = '#admin'; // Reset hash if needed
    window.scrollTo(0,0);
}

window.deleteMovie = async function(id) {
    if(confirm('Are you sure you want to delete this movie? This will also delete all its reviews.')) {
        try {
            await api.movies.delete(id);
            loadAdminMovies();
        } catch(e) {
            alert('Failed to delete movie');
        }
    }
}
