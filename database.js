const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcrypt');

const dbPath = path.resolve(__dirname, 'movies.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error("Error opening database:", err.message);
    } else {
        console.log("Connected to the SQLite database.");
        initTables();
    }
});

function initTables() {
    db.serialize(() => {
        // Users Table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            is_admin BOOLEAN DEFAULT 0
        )`);

        // Movies Table
        db.run(`CREATE TABLE IF NOT EXISTS movies (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            genre TEXT,
            description TEXT,
            release_year INTEGER,
            poster TEXT,
            director TEXT,
            cast_members TEXT,
            trailer_url TEXT
        )`);

        // Reviews Table
        db.run(`CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            movie_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            rating INTEGER NOT NULL,
            comment TEXT,
            date TEXT NOT NULL,
            FOREIGN KEY (movie_id) REFERENCES movies(id),
            FOREIGN KEY (user_id) REFERENCES users(id)
        )`);

        seedData();
    });
}

async function seedData() {
    // Check if movies already exist
    db.get("SELECT COUNT(*) as count FROM movies", async (err, row) => {
        if (err) return console.error(err.message);
        
        if (row.count === 0) {
            console.log("Seeding Database with Telugu Movies...");
            
            // Generate Admin User
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash("admin123", salt);
            
            const insertUser = db.prepare("INSERT INTO users (username, email, password, is_admin) VALUES (?, ?, ?, ?)");
            insertUser.run("admin", "admin@moviereviews.local", hashedPassword, 1);
            insertUser.finalize();

            // Seed Movies (Popular Telugu Movies)
            const movies = [
                {
                    title: "Baahubali: The Conclusion",
                    genre: "Action/Epic",
                    description: "When Shiva, the son of Bahubali, learns about his heritage, he begins to look for answers. His story is juxtaposed with past events that unfolded in the Mahishmati Kingdom.",
                    release_year: 2017,
                    poster: "https://image.tmdb.org/t/p/w500/bga3i5jCE4CEp1Eshl31x84aL4P.jpg",
                    director: "S.S. Rajamouli",
                    cast_members: "Prabhas, Rana Daggubati, Anushka Shetty",
                    trailer_url: "https://www.youtube.com/embed/qD-6d8Wo3do"
                },
                {
                    title: "RRR (Rise Roar Revolt)",
                    genre: "Action/Drama",
                    description: "A fictitious story about two legendary revolutionaries and their journey away from home before they started fighting for their country in 1920's.",
                    release_year: 2022,
                    poster: "https://image.tmdb.org/t/p/w500/nEufeZlyAUKcLEzqcT4008m9DGl.jpg",
                    director: "S.S. Rajamouli",
                    cast_members: "N.T. Rama Rao Jr., Ram Charan, Alia Bhatt",
                    trailer_url: "https://www.youtube.com/embed/NgBoIQ33240"
                },
                {
                    title: "Pushpa: The Rise - Part 1",
                    genre: "Action/Crime",
                    description: "A labourer rises through the ranks of a red sandalwood smuggling syndicate, making powerful enemies.",
                    release_year: 2021,
                    poster: "https://image.tmdb.org/t/p/w500/1X159i5fJj5iE6XAKvQdC1F6Ioh.jpg",
                    director: "Sukumar",
                    cast_members: "Allu Arjun, Fahadh Faasil, Rashmika Mandanna",
                    trailer_url: "https://www.youtube.com/embed/pKctjlxbFDQ"
                },
                {
                    title: "Ala Vaikunthapurramuloo",
                    genre: "Action/Comedy",
                    description: "Fate plays a vital role in the life of Bantu, a guy who is hated and neglected by his father Valmiki. What happens when Bantu learns the truth?",
                    release_year: 2020,
                    poster: "https://image.tmdb.org/t/p/w500/vQvjEPRg40kUUXjT2oYd91hLhYw.jpg",
                    director: "Trivikram Srinivas",
                    cast_members: "Allu Arjun, Pooja Hegde, Tabu",
                    trailer_url: "https://www.youtube.com/embed/teo-nSQXybc"
                },
                {
                    title: "Arjun Reddy",
                    genre: "Drama/Romance",
                    description: "Arjun Reddy, a successful young medical surgeon, sets out on the path of self-destruction when his lady-love is forced to marry another man.",
                    release_year: 2017,
                    poster: "https://image.tmdb.org/t/p/w500/A0M2p5jC5x00e12vP86c4Vn4hJp.jpg",
                    director: "Sandeep Reddy Vanga",
                    cast_members: "Vijay Deverakonda, Shalini Pandey",
                    trailer_url: "https://www.youtube.com/embed/aozExqrtNNU"
                },
                {
                    title: "Eega",
                    genre: "Action/Fantasy",
                    description: "A murdered man is reincarnated as a housefly and seeks to avenge his death.",
                    release_year: 2012,
                    poster: "https://image.tmdb.org/t/p/w500/sN0p0d2Vq9W3oR2vXh1J8P9W4qP.jpg",
                    director: "S.S. Rajamouli",
                    cast_members: "Nani, Samantha Ruth Prabhu, Sudeep",
                    trailer_url: "https://www.youtube.com/embed/ZzE4p3gJ9uU"
                },
                {
                    title: "Kalki 2898 AD",
                    genre: "Sci-Fi/Action",
                    description: "A modern-day avatar of Vishnu descends on earth to protect the world from evil forces in a dystopian future.",
                    release_year: 2024,
                    poster: "https://image.tmdb.org/t/p/w500/oO7W4HlIKa9E0wX2p94e6V53G6e.jpg",
                    director: "Nag Ashwin",
                    cast_members: "Prabhas, Amitabh Bachchan, Kamal Haasan",
                    trailer_url: "https://www.youtube.com/embed/y1Q85w-tYJ8"
                },
                {
                    title: "Hanu-Man",
                    genre: "Action/Fantasy",
                    description: "An imaginary place called Anjanadri where the protagonist gets the powers of Hanuman and fights for Anjanadri.",
                    release_year: 2024,
                    poster: "https://image.tmdb.org/t/p/w500/x5Zq5d4p6y0e2i0dY4S6mS9o0rS.jpg",
                    director: "Prasanth Varma",
                    cast_members: "Teja Sajja, Amritha Aiyer",
                    trailer_url: "https://www.youtube.com/embed/Oia2XOh0v6A"
                }
            ];

            const insertMovie = db.prepare("INSERT INTO movies (title, genre, description, release_year, poster, director, cast_members, trailer_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
            
            movies.forEach(movie => {
                insertMovie.run(
                    movie.title, 
                    movie.genre, 
                    movie.description, 
                    movie.release_year, 
                    movie.poster, 
                    movie.director, 
                    movie.cast_members, 
                    movie.trailer_url
                );
            });
            insertMovie.finalize();
            
            console.log("Database seeded successfully with Telugu movies!");
        } else {
            console.log("Database is already seeded.");
        }
    });
}

module.exports = db;
