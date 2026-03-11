/**
 * api.js
 * 
 * Provides a clean abstraction layer over the backend REST APIs.
 * Uses the modern Fetch API.
 */

const API_BASE = '/api';

async function fetchAPI(endpoint, options = {}) {
    const defaultHeaders = {
        'Content-Type': 'application/json'
    };
    
    // Only set default content type if not explicitly overridden (useful for FormData in future)
    const finalOptions = {
        ...options,
        headers: {
            ...defaultHeaders,
            ...options.headers
        }
    };
    
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, finalOptions);
        
        // Try parsing JSON, fallback for empty successful responses
        let data = {};
        try {
            data = await response.json();
        } catch(e) { }

        if (!response.ok) {
            throw new Error(data.error || `HTTP error! status: ${response.status}`);
        }
        
        return data;
    } catch (error) {
        console.error(`API calls to ${endpoint} failed:`, error);
        throw error;
    }
}

const api = {
    auth: {
        register: (data) => fetchAPI('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
        login: (data) => fetchAPI('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
        logout: () => fetchAPI('/auth/logout', { method: 'POST' }),
        me: () => fetchAPI('/auth/me') // Used to verify if session is active
    },
    movies: {
        getAll: (search = '', sort = '') => {
            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (sort) params.append('sort', sort);
            const query = params.toString() ? `?${params.toString()}` : '';
            return fetchAPI(`/movies${query}`);
        },
        getById: (id) => fetchAPI(`/movies/${id}`),
        add: (data) => fetchAPI('/movies', { method: 'POST', body: JSON.stringify(data) }),
        update: (id, data) => fetchAPI(`/movies/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
        delete: (id) => fetchAPI(`/movies/${id}`, { method: 'DELETE' })
    },
    reviews: {
        getByMovie: (movieId) => fetchAPI(`/reviews/${movieId}`),
        add: (data) => fetchAPI('/reviews', { method: 'POST', body: JSON.stringify(data) }),
        delete: (id) => fetchAPI(`/reviews/${id}`, { method: 'DELETE' })
    }
};
