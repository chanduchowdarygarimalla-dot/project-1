const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const cors = require('cors');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: 'super-secret-key-movie-review-app',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 24 } // 24 hours
}));

// Serve Static Frontend Files
app.use(express.static(path.join(__dirname, 'public')));

// Authentication Middleware
function isAuthenticated(req, res, next) {
    if (req.session.userId) return next();
    res.status(401).json({ error: 'Unauthorized: Please log in' });
}

function isAdmin(req, res, next) {
    if (req.session.userId && req.session.isAdmin) return next();
    res.status(403).json({ error: 'Forbidden: Admin access only' });
}

// -------------------------------------------------------------
// USER AUTHENTICATION API
// -------------------------------------------------------------
app.post('/api/auth/register', async (req, res) => {
    const { username, email, password } = req.body;
    
    if (!username || !email || !password) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    try {
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        
        db.run('INSERT INTO users (username, email, password) VALUES (?, ?, ?)', [username, email, hashedPassword], function(err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(400).json({ error: 'Username or Email already exists' });
                }
                return res.status(500).json({ error: 'Database error' });
            }
            res.status(201).json({ message: 'User registered successfully!' });
        });
    } catch (error) {
        res.status(500).json({ error: 'Server error during registration' });
    }
});

app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password required' });
    }

    db.get('SELECT * FROM users WHERE username = ? OR email = ?', [username, username], async (err, user) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        if (!user) return res.status(401).json({ error: 'Invalid credentials' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(401).json({ error: 'Invalid credentials' });

        req.session.userId = user.id;
        req.session.username = user.username;
        req.session.isAdmin = user.is_admin === 1;

        res.json({ message: 'Logged in successfully', user: { id: user.id, username: user.username, isAdmin: req.session.isAdmin } });
    });
});

app.post('/api/auth/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) return res.status(500).json({ error: 'Could not log out' });
        res.json({ message: 'Logged out successfully' });
    });
});

app.get('/api/auth/me', (req, res) => {
    if (req.session.userId) {
        res.json({ id: req.session.userId, username: req.session.username, isAdmin: req.session.isAdmin });
    } else {
        res.status(401).json({ error: 'Not authenticated' });
    }
});

// -------------------------------------------------------------
// MOVIES API
// -------------------------------------------------------------
// Get all movies (supports search and sorting via query params)
app.get('/api/movies', (req, res) => {
    const { search, sort } = req.query;
    
    let query = `
        SELECT m.*, IFNULL(AVG(r.rating), 0) as average_rating 
        FROM movies m 
        LEFT JOIN reviews r ON m.id = r.movie_id 
    `;
    let params = [];

    if (search) {
        query += ` WHERE m.title LIKE ? OR m.genre LIKE ? `;
        params.push(`%${search}%`, `%${search}%`);
    }

    query += ` GROUP BY m.id `;

    if (sort === 'top-rated') {
        query += ` ORDER BY average_rating DESC `;
    } else if (sort === 'latest') {
        query += ` ORDER BY m.release_year DESC `;
    } else {
        query += ` ORDER BY m.id DESC `;
    }

    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        res.json(rows);
    });
});

// Get a single movie
app.get('/api/movies/:id', (req, res) => {
    const query = `
        SELECT m.*, IFNULL(AVG(r.rating), 0) as average_rating 
        FROM movies m 
        LEFT JOIN reviews r ON m.id = r.movie_id 
        WHERE m.id = ? 
        GROUP BY m.id
    `;
    db.get(query, [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        if (!row) return res.status(404).json({ error: 'Movie not found' });
        res.json(row);
    });
});

// Admin: Add a new movie
app.post('/api/movies', isAdmin, (req, res) => {
    const { title, genre, description, release_year, poster, director, cast_members, trailer_url } = req.body;
    
    if (!title) return res.status(400).json({ error: 'Title is required' });

    const sql = `INSERT INTO movies (title, genre, description, release_year, poster, director, cast_members, trailer_url) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
                 
    db.run(sql, [title, genre, description, release_year, poster, director, cast_members, trailer_url], function(err) {
        if (err) return res.status(500).json({ error: 'Failed to add movie' });
        res.status(201).json({ message: 'Movie added successfully', movieId: this.lastID });
    });
});

// Admin: Edit a movie
app.put('/api/movies/:id', isAdmin, (req, res) => {
    const { title, genre, description, release_year, poster, director, cast_members, trailer_url } = req.body;
    
    const sql = `UPDATE movies SET title=?, genre=?, description=?, release_year=?, poster=?, director=?, cast_members=?, trailer_url=? WHERE id=?`;
                 
    db.run(sql, [title, genre, description, release_year, poster, director, cast_members, trailer_url, req.params.id], function(err) {
        if (err) return res.status(500).json({ error: 'Failed to update movie' });
        res.json({ message: 'Movie updated successfully' });
    });
});

// Admin: Delete a movie
app.delete('/api/movies/:id', isAdmin, (req, res) => {
    db.run('DELETE FROM movies WHERE id=?', [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: 'Failed to delete movie' });
        db.run('DELETE FROM reviews WHERE movie_id=?', [req.params.id]); // trigger cascade logic manually mapped here
        res.json({ message: 'Movie deleted successfully' });
    });
});

// -------------------------------------------------------------
// REVIEWS API
// -------------------------------------------------------------
// Get reviews for a specific movie
app.get('/api/reviews/:movieId', (req, res) => {
    const query = `
        SELECT r.*, u.username as username 
        FROM reviews r 
        JOIN users u ON r.user_id = u.id 
        WHERE r.movie_id = ? 
        ORDER BY r.date DESC
    `;
    db.all(query, [req.params.movieId], (err, rows) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        res.json(rows);
    });
});

// Add a review
app.post('/api/reviews', isAuthenticated, (req, res) => {
    const { movie_id, rating, comment } = req.body;
    
    if (!movie_id || !rating) return res.status(400).json({ error: 'Movie ID and rating are required' });
    
    const date = new Date().toISOString().split('T')[0]; // simple YYYY-MM-DD
    
    const sql = `INSERT INTO reviews (movie_id, user_id, rating, comment, date) VALUES (?, ?, ?, ?, ?)`;
    db.run(sql, [movie_id, req.session.userId, rating, comment, date], function(err) {
        if (err) return res.status(500).json({ error: 'Failed to add review' });
        res.status(201).json({ message: 'Review added successfully!', reviewId: this.lastID });
    });
});

// Admin: Delete a review
app.delete('/api/reviews/:id', isAdmin, (req, res) => {
    db.run('DELETE FROM reviews WHERE id=?', [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: 'Failed to delete review' });
        res.json({ message: 'Review deleted successfully' });
    });
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
